package com.khanhpham.financetracker.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.khanhpham.financetracker.config.SecurityConfig;
import com.khanhpham.financetracker.dto.request.CreateBankAccountMappingRequest;
import com.khanhpham.financetracker.dto.request.ReconcileBalanceRequest;
import com.khanhpham.financetracker.dto.request.UpdateBankAccountMappingRequest;
import com.khanhpham.financetracker.dto.response.BankAccountMappingResponse;
import com.khanhpham.financetracker.dto.response.BankSyncResponse;
import com.khanhpham.financetracker.dto.response.RemoteSepayAccountResponse;
import com.khanhpham.financetracker.exception.AccountNotFoundException;
import com.khanhpham.financetracker.exception.BankAccountMappingAlreadyExistsException;
import com.khanhpham.financetracker.exception.BankAccountMappingNotFoundException;
import com.khanhpham.financetracker.exception.GlobalExceptionHandler;
import com.khanhpham.financetracker.exception.SepayIntegrationException;
import com.khanhpham.financetracker.exception.SepayNotConfiguredException;
import com.khanhpham.financetracker.model.enums.BankProvider;
import com.khanhpham.financetracker.security.AuthEntryPointJwt;
import com.khanhpham.financetracker.security.JwtAuthenticationFilter;
import com.khanhpham.financetracker.security.JwtUtils;
import com.khanhpham.financetracker.security.RateLimitingFilter;
import com.khanhpham.financetracker.security.UserDetailsServiceImpl;
import com.khanhpham.financetracker.service.BankAccountMappingService;
import com.khanhpham.financetracker.service.RateLimiterService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = BankAccountMappingController.class)
@Import({
        SecurityConfig.class,
        AuthEntryPointJwt.class,
        JwtAuthenticationFilter.class,
        RateLimitingFilter.class,
        GlobalExceptionHandler.class
})
class BankAccountMappingControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private BankAccountMappingService bankAccountMappingService;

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

    private BankAccountMappingResponse sampleResponse() {
        return BankAccountMappingResponse.builder()
                .id(1L)
                .userId(1L)
                .accountId(10L)
                .accountName("Vietcombank")
                .accountCurrencyCode("VND")
                .accountCurrentBalance(new BigDecimal("10500000.00"))
                .provider(BankProvider.SEPAY)
                .gateway("Vietcombank")
                .accountNumber("1017588888")
                .autoSyncEnabled(true)
                .lastReportedBalance(new BigDecimal("10500000.00"))
                .balanceDiscrepancy(new BigDecimal("0.00"))
                .apiSyncConfigured(true)
                .createdAt(LocalDateTime.of(2026, 12, 20, 9, 0))
                .updatedAt(LocalDateTime.of(2026, 12, 20, 10, 15))
                .build();
    }

    @Test
    @WithMockUser(username = "alice")
    void getMappings_returns200List() throws Exception {
        when(bankAccountMappingService.getMappings("alice")).thenReturn(List.of(sampleResponse()));

        mockMvc.perform(get("/api/v1/bank-mappings"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(1))
                .andExpect(jsonPath("$[0].accountNumber").value("1017588888"))
                .andExpect(jsonPath("$[0].apiSyncConfigured").value(true));
    }

    @Test
    void getMappings_whenUnauthenticated_returns401() throws Exception {
        mockMvc.perform(get("/api/v1/bank-mappings"))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(bankAccountMappingService);
    }

    @Test
    @WithMockUser(username = "alice")
    void createMapping_whenValid_returns201() throws Exception {
        CreateBankAccountMappingRequest request = CreateBankAccountMappingRequest.builder()
                .accountId(10L)
                .gateway("Vietcombank")
                .accountNumber("1017588888")
                .build();

        when(bankAccountMappingService.createMapping(eq("alice"), any(CreateBankAccountMappingRequest.class)))
                .thenReturn(sampleResponse());

        mockMvc.perform(post("/api/v1/bank-mappings")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.accountId").value(10));
    }

    @Test
    @WithMockUser(username = "alice")
    void createMapping_whenMissingFields_returns400() throws Exception {
        CreateBankAccountMappingRequest request = CreateBankAccountMappingRequest.builder()
                .accountNumber("")
                .build();

        mockMvc.perform(post("/api/v1/bank-mappings")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.details.accountId").exists())
                .andExpect(jsonPath("$.details.accountNumber").exists());

        verifyNoInteractions(bankAccountMappingService);
    }

    @Test
    @WithMockUser(username = "alice")
    void createMapping_whenAccountNotFound_returns404() throws Exception {
        CreateBankAccountMappingRequest request = CreateBankAccountMappingRequest.builder()
                .accountId(999L)
                .accountNumber("1017588888")
                .build();

        when(bankAccountMappingService.createMapping(eq("alice"), any(CreateBankAccountMappingRequest.class)))
                .thenThrow(new AccountNotFoundException("Account not found with id: 999"));

        mockMvc.perform(post("/api/v1/bank-mappings")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isNotFound());
    }

    @Test
    @WithMockUser(username = "alice")
    void createMapping_whenDuplicate_returns409() throws Exception {
        CreateBankAccountMappingRequest request = CreateBankAccountMappingRequest.builder()
                .accountId(10L)
                .accountNumber("1017588888")
                .build();

        when(bankAccountMappingService.createMapping(eq("alice"), any(CreateBankAccountMappingRequest.class)))
                .thenThrow(new BankAccountMappingAlreadyExistsException("Mapping already exists"));

        mockMvc.perform(post("/api/v1/bank-mappings")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isConflict());
    }

    @Test
    @WithMockUser(username = "alice")
    void updateMapping_whenValid_returns200() throws Exception {
        UpdateBankAccountMappingRequest request = UpdateBankAccountMappingRequest.builder()
                .autoSyncEnabled(false)
                .build();

        BankAccountMappingResponse updated = sampleResponse();
        updated.setAutoSyncEnabled(false);

        when(bankAccountMappingService.updateMapping(eq("alice"), eq(1L), any(UpdateBankAccountMappingRequest.class)))
                .thenReturn(updated);

        mockMvc.perform(patch("/api/v1/bank-mappings/1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.autoSyncEnabled").value(false));
    }

    @Test
    @WithMockUser(username = "alice")
    void updateMapping_whenBlankAccountNumberRejectedByService_returns400() throws Exception {
        UpdateBankAccountMappingRequest request = UpdateBankAccountMappingRequest.builder()
                .accountNumber("  ")
                .build();

        when(bankAccountMappingService.updateMapping(eq("alice"), eq(1L), any(UpdateBankAccountMappingRequest.class)))
                .thenThrow(new IllegalArgumentException("accountNumber must not be blank"));

        mockMvc.perform(patch("/api/v1/bank-mappings/1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest());
    }

    @Test
    @WithMockUser(username = "alice")
    void deleteMapping_whenExists_returns204() throws Exception {
        doNothing().when(bankAccountMappingService).deleteMapping("alice", 1L);

        mockMvc.perform(delete("/api/v1/bank-mappings/1"))
                .andExpect(status().isNoContent());

        verify(bankAccountMappingService).deleteMapping("alice", 1L);
    }

    @Test
    @WithMockUser(username = "alice")
    void deleteMapping_whenNotFound_returns404() throws Exception {
        doThrow(new BankAccountMappingNotFoundException("Mapping not found"))
                .when(bankAccountMappingService).deleteMapping("alice", 999L);

        mockMvc.perform(delete("/api/v1/bank-mappings/999"))
                .andExpect(status().isNotFound());
    }

    @Test
    @WithMockUser(username = "alice")
    void reconcileBalance_whenBodyOmitted_returns200() throws Exception {
        when(bankAccountMappingService.reconcileBalance(eq("alice"), eq(1L), isNull()))
                .thenReturn(sampleResponse());

        mockMvc.perform(post("/api/v1/bank-mappings/1/reconcile-balance"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1));
    }

    @Test
    @WithMockUser(username = "alice")
    void reconcileBalance_whenExplicitBodyProvided_returns200() throws Exception {
        ReconcileBalanceRequest request = ReconcileBalanceRequest.builder()
                .actualBalance(new BigDecimal("12000000.00"))
                .build();

        when(bankAccountMappingService.reconcileBalance(eq("alice"), eq(1L), any(ReconcileBalanceRequest.class)))
                .thenReturn(sampleResponse());

        mockMvc.perform(post("/api/v1/bank-mappings/1/reconcile-balance")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk());
    }

    @Test
    @WithMockUser(username = "alice")
    void reconcileBalance_whenTooManyDecimals_returns400() throws Exception {
        ReconcileBalanceRequest request = ReconcileBalanceRequest.builder()
                .actualBalance(new BigDecimal("100.123"))
                .build();

        mockMvc.perform(post("/api/v1/bank-mappings/1/reconcile-balance")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.details.actualBalance").exists());

        verifyNoInteractions(bankAccountMappingService);
    }

    @Test
    @WithMockUser(username = "alice")
    void getRemoteAccounts_returns200AndMapsSepayExceptions() throws Exception {
        when(bankAccountMappingService.getRemoteAccounts("alice"))
                .thenReturn(List.of(RemoteSepayAccountResponse.builder()
                        .sepayBankAccountId("ba-1")
                        .bankBrandName("Vietcombank")
                        .accountNumber("1017588888")
                        .active(true)
                        .build()));

        mockMvc.perform(get("/api/v1/bank-mappings/remote-accounts"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].sepayBankAccountId").value("ba-1"));

        when(bankAccountMappingService.getRemoteAccounts("alice"))
                .thenThrow(new SepayNotConfiguredException("Not configured"));

        mockMvc.perform(get("/api/v1/bank-mappings/remote-accounts"))
                .andExpect(status().isServiceUnavailable());
    }

    @Test
    @WithMockUser(username = "alice")
    void syncMapping_returns200AndMapsUpstreamErrorTo502() throws Exception {
        BankSyncResponse syncResponse = BankSyncResponse.builder()
                .mappingId(1L)
                .fetchedCount(5)
                .importedCount(3)
                .matchedExistingCount(1)
                .skippedCount(1)
                .lastApiTransactionId("tx-5")
                .currentBalance(new BigDecimal("10500000.00"))
                .build();

        when(bankAccountMappingService.syncMapping("alice", 1L)).thenReturn(syncResponse);

        mockMvc.perform(post("/api/v1/bank-mappings/1/sync"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mappingId").value(1))
                .andExpect(jsonPath("$.importedCount").value(3))
                .andExpect(jsonPath("$.matchedExistingCount").value(1));

        when(bankAccountMappingService.syncMapping("alice", 1L))
                .thenThrow(new SepayIntegrationException("SePay rate limit exceeded"));

        mockMvc.perform(post("/api/v1/bank-mappings/1/sync"))
                .andExpect(status().isBadGateway());
    }
}
