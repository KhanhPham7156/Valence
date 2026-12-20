package com.khanhpham.financetracker.controller;

import com.khanhpham.financetracker.config.SecurityConfig;
import com.khanhpham.financetracker.dto.response.SepayWebhookResponse;
import com.khanhpham.financetracker.exception.GlobalExceptionHandler;
import com.khanhpham.financetracker.exception.SepayNotConfiguredException;
import com.khanhpham.financetracker.exception.SepayWebhookAuthException;
import com.khanhpham.financetracker.security.AuthEntryPointJwt;
import com.khanhpham.financetracker.security.JwtAuthenticationFilter;
import com.khanhpham.financetracker.security.JwtUtils;
import com.khanhpham.financetracker.security.RateLimitingFilter;
import com.khanhpham.financetracker.security.UserDetailsServiceImpl;
import com.khanhpham.financetracker.service.RateLimiterService;
import com.khanhpham.financetracker.service.RateLimiterService.RateLimitResult;
import com.khanhpham.financetracker.service.RateLimiterService.RateLimitType;
import com.khanhpham.financetracker.service.SepayWebhookService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.nio.charset.StandardCharsets;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = SepayWebhookController.class)
@Import({
        SecurityConfig.class,
        AuthEntryPointJwt.class,
        JwtAuthenticationFilter.class,
        RateLimitingFilter.class,
        GlobalExceptionHandler.class
})
class SepayWebhookControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private SepayWebhookService sepayWebhookService;

    @MockitoBean
    private UserDetailsServiceImpl userDetailsService;

    @MockitoBean
    private JwtUtils jwtUtils;

    @MockitoBean
    private RateLimiterService rateLimiterService;

    @BeforeEach
    void setUp() {
        when(rateLimiterService.isEnabled()).thenReturn(false);
    }

    @Test
    void handleWebhook_whenValid_isPermittedWithoutJwtAndReturnsCleanSuccessJson() throws Exception {
        byte[] rawBody = "{\"id\":123}".getBytes(StandardCharsets.UTF_8);
        when(sepayWebhookService.processWebhook(eq(rawBody), eq("sha256=abc"), eq("1700000000"), isNull()))
                .thenReturn(SepayWebhookResponse.ok());

        mockMvc.perform(post("/api/v1/webhooks/sepay")
                        .contentType(MediaType.APPLICATION_JSON)
                        .header("X-SePay-Signature", "sha256=abc")
                        .header("X-SePay-Timestamp", "1700000000")
                        .content(rawBody))
                .andExpect(status().isOk())
                .andExpect(content().json("{\"success\":true}", true))
                .andExpect(jsonPath("$.message").doesNotExist());
    }

    @Test
    void handleWebhook_whenNotConfigured_returns503WithWebhookErrorShape() throws Exception {
        when(sepayWebhookService.processWebhook(any(), any(), any(), any()))
                .thenThrow(new SepayNotConfiguredException("SePay webhook integration is disabled"));

        mockMvc.perform(post("/api/v1/webhooks/sepay")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"id\":123}"))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value("SePay webhook integration is disabled"));
    }

    @Test
    void handleWebhook_whenAuthFails_returns401WithWebhookErrorShape() throws Exception {
        when(sepayWebhookService.processWebhook(any(), any(), any(), any()))
                .thenThrow(new SepayWebhookAuthException("Invalid webhook authentication"));

        mockMvc.perform(post("/api/v1/webhooks/sepay")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"id\":123}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value("Invalid webhook authentication"));
    }

    @Test
    void handleWebhook_whenMalformedJson_returns400WithWebhookErrorShape() throws Exception {
        when(sepayWebhookService.processWebhook(any(), any(), any(), any()))
                .thenThrow(new IllegalArgumentException("Invalid webhook JSON payload"));

        mockMvc.perform(post("/api/v1/webhooks/sepay")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{bad"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value("Invalid webhook JSON payload"));
    }

    @Test
    void handleWebhook_whenEmptyBody_forwardsNullOrEmptyToServiceWithoutSpring400() throws Exception {
        when(sepayWebhookService.processWebhook(isNull(), isNull(), isNull(), isNull()))
                .thenThrow(new SepayWebhookAuthException("Invalid webhook authentication"));

        mockMvc.perform(post("/api/v1/webhooks/sepay"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.success").value(false));

        verify(sepayWebhookService).processWebhook(isNull(), isNull(), isNull(), isNull());
    }

    @Test
    void handleWebhook_usesWebhookRateLimitBucketAndReturns429WhenExhausted() throws Exception {
        when(rateLimiterService.isEnabled()).thenReturn(true);
        when(rateLimiterService.tryConsume(anyString(), eq(RateLimitType.WEBHOOK)))
                .thenReturn(new RateLimitResult(false, 0, 5_000_000_000L, 120));

        mockMvc.perform(post("/api/v1/webhooks/sepay")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"id\":1}"))
                .andExpect(status().isTooManyRequests());

        verify(rateLimiterService).tryConsume(anyString(), eq(RateLimitType.WEBHOOK));
        verify(rateLimiterService, never()).tryConsume(anyString(), eq(RateLimitType.API));

        when(rateLimiterService.tryConsume(anyString(), eq(RateLimitType.API)))
                .thenReturn(new RateLimitResult(true, 59, 0, 60));

        mockMvc.perform(get("/api/v1/accounts"))
                .andExpect(status().isUnauthorized());

        verify(rateLimiterService).tryConsume(anyString(), eq(RateLimitType.API));
    }
}
