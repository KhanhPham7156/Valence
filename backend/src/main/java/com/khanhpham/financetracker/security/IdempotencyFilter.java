package com.khanhpham.financetracker.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.khanhpham.financetracker.config.IdempotencyProperties;
import com.khanhpham.financetracker.exception.ApiException;
import com.khanhpham.financetracker.service.IdempotencyService;
import com.khanhpham.financetracker.service.IdempotencyService.IdempotencyDecision;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.util.ContentCachingResponseWrapper;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Set;

@Slf4j
@Component
public class IdempotencyFilter extends OncePerRequestFilter {

    public static final String HEADER_IDEMPOTENCY_KEY = "Idempotency-Key";
    public static final String HEADER_IDEMPOTENCY_REPLAYED = "Idempotency-Replayed";

    private static final Set<String> MUTATING_METHODS = Set.of("POST", "PUT", "PATCH", "DELETE");

    private final ObjectProvider<IdempotencyService> idempotencyServiceProvider;
    private final ObjectProvider<IdempotencyProperties> propertiesProvider;
    private final ObjectMapper objectMapper;

    public IdempotencyFilter(
            ObjectProvider<IdempotencyService> idempotencyServiceProvider,
            ObjectProvider<IdempotencyProperties> propertiesProvider
    ) {
        this.idempotencyServiceProvider = idempotencyServiceProvider;
        this.propertiesProvider = propertiesProvider;
        this.objectMapper = new ObjectMapper()
                .registerModule(new JavaTimeModule())
                .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
    }

    private IdempotencyProperties getProperties() {
        return propertiesProvider.getIfAvailable(IdempotencyProperties::new);
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        if (idempotencyServiceProvider.getIfAvailable() == null || !getProperties().isEnabled()) {
            return true;
        }
        String method = request.getMethod();
        if (method == null || !MUTATING_METHODS.contains(method.toUpperCase(Locale.ROOT))) {
            return true;
        }
        String path = request.getRequestURI();
        if (path == null
                || !path.startsWith("/api/v1/")
                || path.startsWith("/api/v1/auth/")
                || path.startsWith("/api/v1/webhooks/")) {
            return true;
        }
        String contentType = request.getContentType();
        if (contentType != null && contentType.toLowerCase(Locale.ROOT).startsWith("multipart/")) {
            return true;
        }
        return false;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {

        String rawKey = request.getHeader(HEADER_IDEMPOTENCY_KEY);
        if (rawKey == null) {
            filterChain.doFilter(request, response);
            return;
        }

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || "anonymousUser".equals(auth.getPrincipal())) {
            filterChain.doFilter(request, response);
            return;
        }

        IdempotencyService idempotencyService = idempotencyServiceProvider.getIfAvailable();
        if (idempotencyService == null) {
            filterChain.doFilter(request, response);
            return;
        }

        String idempotencyKey = rawKey.trim();
        if (!isValidKey(idempotencyKey)) {
            writeApiError(
                    response,
                    HttpStatus.BAD_REQUEST,
                    "Invalid Idempotency-Key header: must be non-blank printable ASCII up to "
                            + getProperties().getMaxKeyLength() + " characters",
                    request.getRequestURI()
            );
            return;
        }

        String userScope = auth.getName();
        CachedBodyHttpServletRequest cachedRequest = new CachedBodyHttpServletRequest(request);
        String method = cachedRequest.getMethod().toUpperCase(Locale.ROOT);
        String pathWithQuery = buildPathWithQuery(cachedRequest);
        String requestHash = computeRequestHash(method, pathWithQuery, cachedRequest.getCachedBody());

        IdempotencyDecision decision = idempotencyService.begin(
                userScope,
                idempotencyKey,
                method,
                truncatePath(pathWithQuery),
                requestHash
        );

        switch (decision.action()) {
            case REPLAY -> writeReplayResponse(response, decision);
            case PAYLOAD_MISMATCH -> writeApiError(
                    response,
                    HttpStatus.valueOf(422),
                    "Idempotency-Key was already used with a different request payload or endpoint",
                    request.getRequestURI()
            );
            case IN_PROGRESS -> writeApiError(
                    response,
                    HttpStatus.CONFLICT,
                    "A request with this Idempotency-Key is currently in progress",
                    request.getRequestURI()
            );
            case PROCEED -> executeAndRecord(idempotencyService, cachedRequest, response, filterChain, userScope, idempotencyKey);
        }
    }

    private void executeAndRecord(
            IdempotencyService idempotencyService,
            CachedBodyHttpServletRequest cachedRequest,
            HttpServletResponse response,
            FilterChain filterChain,
            String userScope,
            String idempotencyKey
    ) throws ServletException, IOException {
        ContentCachingResponseWrapper responseWrapper = new ContentCachingResponseWrapper(response);
        boolean released = false;
        try {
            filterChain.doFilter(cachedRequest, responseWrapper);

            int status = responseWrapper.getStatus();
            if (status >= 500) {
                idempotencyService.release(userScope, idempotencyKey);
                released = true;
            } else {
                byte[] bodyBytes = responseWrapper.getContentAsByteArray();
                String body = new String(bodyBytes, StandardCharsets.UTF_8);
                idempotencyService.complete(
                        userScope,
                        idempotencyKey,
                        status,
                        responseWrapper.getContentType(),
                        body
                );
            }
        } catch (Throwable ex) {
            if (!released) {
                idempotencyService.release(userScope, idempotencyKey);
            }
            throw ex;
        } finally {
            responseWrapper.copyBodyToResponse();
        }
    }

    private void writeReplayResponse(HttpServletResponse response, IdempotencyDecision decision) throws IOException {
        int status = decision.responseStatus() != null ? decision.responseStatus() : HttpStatus.OK.value();
        response.setStatus(status);
        response.setHeader(HEADER_IDEMPOTENCY_REPLAYED, "true");
        if (decision.responseContentType() != null && !decision.responseContentType().isBlank()) {
            response.setContentType(decision.responseContentType());
        } else if (decision.responseBody() != null && !decision.responseBody().isEmpty()) {
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        }
        if (decision.responseBody() != null && !decision.responseBody().isEmpty()) {
            response.setCharacterEncoding(StandardCharsets.UTF_8.name());
            response.getWriter().write(decision.responseBody());
        }
    }

    private void writeApiError(
            HttpServletResponse response,
            HttpStatus status,
            String message,
            String path
    ) throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());

        ApiException apiException = ApiException.builder()
                .timestamp(LocalDateTime.now())
                .status(status.value())
                .error(status.getReasonPhrase())
                .message(message)
                .path(path)
                .build();

        response.getWriter().write(objectMapper.writeValueAsString(apiException));
    }

    private boolean isValidKey(String key) {
        if (key.isEmpty() || key.length() > getProperties().getMaxKeyLength()) {
            return false;
        }
        return key.chars().allMatch(c -> c >= 0x21 && c <= 0x7E);
    }

    private String buildPathWithQuery(HttpServletRequest request) {
        String uri = request.getRequestURI();
        String query = request.getQueryString();
        return (query != null && !query.isEmpty()) ? uri + "?" + query : uri;
    }

    private String truncatePath(String path) {
        return path.length() <= 512 ? path : path.substring(0, 512);
    }

    private String computeRequestHash(String method, String pathWithQuery, byte[] body) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            digest.update(method.getBytes(StandardCharsets.UTF_8));
            digest.update((byte) '\n');
            digest.update(pathWithQuery.getBytes(StandardCharsets.UTF_8));
            digest.update((byte) '\n');
            if (body != null && body.length > 0) {
                digest.update(body);
            }
            return HexFormat.of().formatHex(digest.digest());
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 algorithm not available", ex);
        }
    }
}
