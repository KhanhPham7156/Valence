package com.khanhpham.financetracker.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.khanhpham.financetracker.config.IdempotencyProperties;
import com.khanhpham.financetracker.config.SecurityConfig;
import com.khanhpham.financetracker.controller.TransactionsController;
import com.khanhpham.financetracker.dto.request.CreateTransactionRequest;
import com.khanhpham.financetracker.dto.response.TransactionResponse;
import com.khanhpham.financetracker.exception.GlobalExceptionHandler;
import com.khanhpham.financetracker.model.enums.CategoryType;
import com.khanhpham.financetracker.service.IdempotencyService;
import com.khanhpham.financetracker.service.IdempotencyService.IdempotencyDecision;
import com.khanhpham.financetracker.service.RateLimiterService;
import com.khanhpham.financetracker.service.TransactionsService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = TransactionsController.class)
@Import({
        SecurityConfig.class,
        AuthEntryPointJwt.class,
        JwtAuthenticationFilter.class,
        RateLimitingFilter.class,
        IdempotencyProperties.class,
        IdempotencyFilter.class,
        GlobalExceptionHandler.class
})
class IdempotencyFilterTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private TransactionsService transactionsService;

    @MockitoBean
    private IdempotencyService idempotencyService;

    @MockitoBean
    private UserDetailsServiceImpl userDetailsService;

    @MockitoBean
    private JwtUtils jwtUtils;

    @MockitoBean
    private RateLimiterService rateLimiterService;

    private ObjectMapper objectMapper;

    @BeforeEach
    void setUp() {
        objectMapper = new ObjectMapper().registerModule(new JavaTimeModule());
        when(rateLimiterService.isEnabled()).thenReturn(false);
    }

    private CreateTransactionRequest validCreateRequest(String amount) {
        return CreateTransactionRequest.builder()
                .accountId(10L)
                .categoryId(20L)
                .amount(new BigDecimal(amount))
                .currencyCode("VND")
                .merchant("Coffee Shop")
                .description("Morning coffee")
                .transactionDate(LocalDate.of(2026, 12, 22))
                .build();
    }

    private TransactionResponse sampleResponse() {
        return TransactionResponse.builder()
                .id(99L)
                .accountId(10L)
                .categoryId(20L)
                .categoryType(CategoryType.EXPENSE)
                .amount(new BigDecimal("50000"))
                .currencyCode("VND")
                .merchant("Coffee Shop")
                .transactionDate(LocalDate.of(2026, 12, 22))
                .build();
    }

    @Test
    @WithMockUser(username = "alice")
    void postWithIdempotencyKey_firstRequest_executesAndCompletes() throws Exception {
        when(idempotencyService.begin(eq("alice"), eq("req-001"), eq("POST"), eq("/api/v1/transactions"), anyString()))
                .thenReturn(IdempotencyDecision.proceed());
        when(transactionsService.createTransaction(eq("alice"), any(CreateTransactionRequest.class)))
                .thenReturn(sampleResponse());

        mockMvc.perform(post("/api/v1/transactions")
                        .header("Idempotency-Key", "req-001")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validCreateRequest("50000"))))
                .andExpect(status().isCreated())
                .andExpect(header().doesNotExist("Idempotency-Replayed"))
                .andExpect(jsonPath("$.id").value(99));

        ArgumentCaptor<String> hashCaptor = ArgumentCaptor.forClass(String.class);
        verify(idempotencyService).begin(eq("alice"), eq("req-001"), eq("POST"), eq("/api/v1/transactions"), hashCaptor.capture());
        assertThat(hashCaptor.getValue()).hasSize(64);

        ArgumentCaptor<String> bodyCaptor = ArgumentCaptor.forClass(String.class);
        verify(idempotencyService).complete(eq("alice"), eq("req-001"), eq(201), anyString(), bodyCaptor.capture());
        assertThat(bodyCaptor.getValue()).contains("\"id\":99");
        verify(idempotencyService, never()).release(anyString(), anyString());
    }

    @Test
    @WithMockUser(username = "alice")
    void postWithIdempotencyKey_replayedRequest_returnsCachedResponseWithoutCallingService() throws Exception {
        String cachedJson = "{\"id\":99,\"amount\":50000}";
        when(idempotencyService.begin(eq("alice"), eq("req-001"), eq("POST"), eq("/api/v1/transactions"), anyString()))
                .thenReturn(IdempotencyDecision.replay(201, MediaType.APPLICATION_JSON_VALUE, cachedJson));

        mockMvc.perform(post("/api/v1/transactions")
                        .header("Idempotency-Key", "req-001")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validCreateRequest("50000"))))
                .andExpect(status().isCreated())
                .andExpect(header().string("Idempotency-Replayed", "true"))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(content().json(cachedJson));

        verifyNoInteractions(transactionsService);
        verify(idempotencyService, never()).complete(anyString(), anyString(), anyInt(), any(), any());
    }

    @Test
    @WithMockUser(username = "alice")
    void postWithIdempotencyKey_payloadMismatch_returns422() throws Exception {
        when(idempotencyService.begin(eq("alice"), eq("req-001"), eq("POST"), eq("/api/v1/transactions"), anyString()))
                .thenReturn(IdempotencyDecision.payloadMismatch());

        mockMvc.perform(post("/api/v1/transactions")
                        .header("Idempotency-Key", "req-001")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validCreateRequest("75000"))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.status").value(422))
                .andExpect(jsonPath("$.message").value("Idempotency-Key was already used with a different request payload or endpoint"));

        verifyNoInteractions(transactionsService);
    }

    @Test
    @WithMockUser(username = "alice")
    void postWithIdempotencyKey_inProgress_returns409() throws Exception {
        when(idempotencyService.begin(eq("alice"), eq("req-001"), eq("POST"), eq("/api/v1/transactions"), anyString()))
                .thenReturn(IdempotencyDecision.inProgress());

        mockMvc.perform(post("/api/v1/transactions")
                        .header("Idempotency-Key", "req-001")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validCreateRequest("50000"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.message").value("A request with this Idempotency-Key is currently in progress"));

        verifyNoInteractions(transactionsService);
    }

    @Test
    @WithMockUser(username = "alice")
    void postWithInvalidIdempotencyKey_returns400() throws Exception {
        mockMvc.perform(post("/api/v1/transactions")
                        .header("Idempotency-Key", "   ")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validCreateRequest("50000"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));

        verifyNoInteractions(idempotencyService);
        verifyNoInteractions(transactionsService);
    }

    @Test
    @WithMockUser(username = "alice")
    void postWithoutIdempotencyKey_bypassesIdempotencyService() throws Exception {
        when(transactionsService.createTransaction(eq("alice"), any(CreateTransactionRequest.class)))
                .thenReturn(sampleResponse());

        mockMvc.perform(post("/api/v1/transactions")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validCreateRequest("50000"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(99));

        verifyNoInteractions(idempotencyService);
    }

    @Test
    @WithMockUser(username = "alice")
    void postWithIdempotencyKey_whenServerError500_releasesLock() throws Exception {
        when(idempotencyService.begin(eq("alice"), eq("req-err"), eq("POST"), eq("/api/v1/transactions"), anyString()))
                .thenReturn(IdempotencyDecision.proceed());
        when(transactionsService.createTransaction(eq("alice"), any(CreateTransactionRequest.class)))
                .thenThrow(new RuntimeException("DB connection lost"));

        mockMvc.perform(post("/api/v1/transactions")
                        .header("Idempotency-Key", "req-err")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validCreateRequest("50000"))))
                .andExpect(status().isInternalServerError());

        verify(idempotencyService).release("alice", "req-err");
        verify(idempotencyService, never()).complete(anyString(), anyString(), anyInt(), any(), any());
    }

    @Test
    @WithMockUser(username = "alice")
    void getWithIdempotencyKey_bypassesIdempotencyService() throws Exception {
        when(transactionsService.getTransactions(eq("alice"), any()))
                .thenReturn(new PageImpl<>(List.of(), PageRequest.of(0, 20), 0));

        mockMvc.perform(get("/api/v1/transactions")
                        .header("Idempotency-Key", "req-get"))
                .andExpect(status().isOk());

        verifyNoInteractions(idempotencyService);
    }
}
