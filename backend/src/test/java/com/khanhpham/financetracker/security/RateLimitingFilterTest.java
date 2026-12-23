package com.khanhpham.financetracker.security;

import com.khanhpham.financetracker.service.RateLimiterService;
import com.khanhpham.financetracker.service.RateLimiterService.RateLimitResult;
import com.khanhpham.financetracker.service.RateLimiterService.RateLimitType;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class RateLimitingFilterTest {

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void doFilterInternal_ignoresSpoofedXForwardedForAndUsesRemoteAddr() throws Exception {
        RateLimiterService rateLimiterService = mock(RateLimiterService.class);
        when(rateLimiterService.isEnabled()).thenReturn(true);
        when(rateLimiterService.tryConsume(eq("ip:203.0.113.10"), eq(RateLimitType.LOGIN)))
                .thenReturn(new RateLimitResult(true, 4, 0, 5));

        RateLimitingFilter filter = new RateLimitingFilter(rateLimiterService);
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/v1/auth/login");
        request.setRemoteAddr("203.0.113.10");
        request.addHeader("X-Forwarded-For", "1.2.3.4, 5.6.7.8");
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain filterChain = mock(FilterChain.class);

        filter.doFilter(request, response, filterChain);

        verify(rateLimiterService).tryConsume("ip:203.0.113.10", RateLimitType.LOGIN);
        verify(filterChain).doFilter(request, response);
        assertThat(response.getHeader("X-RateLimit-Limit")).isEqualTo("5");
        assertThat(response.getHeader("X-RateLimit-Remaining")).isEqualTo("4");
    }

    @Test
    void doFilterInternal_returns429WhenRateLimitExceeded() throws Exception {
        RateLimiterService rateLimiterService = mock(RateLimiterService.class);
        when(rateLimiterService.isEnabled()).thenReturn(true);
        when(rateLimiterService.tryConsume(eq("ip:203.0.113.10"), eq(RateLimitType.LOGIN)))
                .thenReturn(new RateLimitResult(false, 0, 30_000_000_000L, 5));

        RateLimitingFilter filter = new RateLimitingFilter(rateLimiterService);
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/v1/auth/login");
        request.setRemoteAddr("203.0.113.10");
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain filterChain = mock(FilterChain.class);

        filter.doFilter(request, response, filterChain);

        assertThat(response.getStatus()).isEqualTo(429);
        assertThat(response.getHeader("Retry-After")).isEqualTo("31");
    }
}
