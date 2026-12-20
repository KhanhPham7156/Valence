package com.khanhpham.financetracker.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.khanhpham.financetracker.exception.ApiException;
import com.khanhpham.financetracker.service.RateLimiterService;
import com.khanhpham.financetracker.service.RateLimiterService.RateLimitResult;
import com.khanhpham.financetracker.service.RateLimiterService.RateLimitType;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.LocalDateTime;

@Slf4j
@Component
public class RateLimitingFilter extends OncePerRequestFilter {

    private final RateLimiterService rateLimiterService;
    private final ObjectMapper objectMapper;

    public RateLimitingFilter(RateLimiterService rateLimiterService) {
        this.rateLimiterService = rateLimiterService;
        this.objectMapper = new ObjectMapper()
                .registerModule(new JavaTimeModule())
                .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        return path.startsWith("/v3/api-docs")
                || path.startsWith("/swagger-ui")
                || path.equals("/swagger-ui.html")
                || path.equals("/favicon.ico");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {

        if (!rateLimiterService.isEnabled()) {
            filterChain.doFilter(request, response);
            return;
        }

        String path = request.getRequestURI();

        RateLimitType type;
        if (path.equals("/api/v1/auth/login")) {
            type = RateLimitType.LOGIN;
        } else if (path.equals("/api/v1/auth/register")) {
            type = RateLimitType.REGISTER;
        } else if (path.startsWith("/api/v1/auth")) {
            type = RateLimitType.AUTH;
        } else if (path.startsWith("/api/v1/admin")) {
            type = RateLimitType.ADMIN;
        } else if (path.startsWith("/api/v1/webhooks/")) {
            type = RateLimitType.WEBHOOK;
        } else if (path.startsWith("/api/")) {
            type = RateLimitType.API;
        } else {
            filterChain.doFilter(request, response);
            return;
        }

        String clientKey = resolveClientKey(request);

        RateLimitResult result = rateLimiterService.tryConsume(clientKey, type);

        response.setHeader("X-RateLimit-Limit", String.valueOf(result.capacity()));
        response.setHeader("X-RateLimit-Remaining", String.valueOf(Math.max(0, result.remainingTokens())));
        response.setHeader("X-RateLimit-Reset", String.valueOf(result.getSecondsToWaitForRefill()));

        if (result.consumed()) {
            filterChain.doFilter(request, response);
        } else {
            log.warn("Rate limit exceeded for key '{}' on endpoint '{}'", clientKey, path);

            response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            response.setHeader("Retry-After", String.valueOf(result.getSecondsToWaitForRefill()));
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);

            ApiException apiException = ApiException.builder()
                    .timestamp(LocalDateTime.now())
                    .status(HttpStatus.TOO_MANY_REQUESTS.value())
                    .error(HttpStatus.TOO_MANY_REQUESTS.getReasonPhrase())
                    .message("Too many requests. Please try again in " + result.getSecondsToWaitForRefill() + " seconds.")
                    .path(path)
                    .build();

            response.getWriter().write(objectMapper.writeValueAsString(apiException));
        }
    }

    private String resolveClientKey(HttpServletRequest request) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated() && !"anonymousUser".equals(auth.getPrincipal())) {
            return "user:" + auth.getName();
        }
        return "ip:" + getClientIp(request);
    }

    private String getClientIp(HttpServletRequest request) {
        String xForwardedFor = request.getHeader("X-Forwarded-For");
        if (xForwardedFor != null && !xForwardedFor.isBlank()) {
            return xForwardedFor.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
