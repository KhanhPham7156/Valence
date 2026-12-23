package com.khanhpham.financetracker.controller;

import com.khanhpham.financetracker.config.AuthCookieProperties;
import com.khanhpham.financetracker.dto.request.EmailRequest;
import com.khanhpham.financetracker.dto.request.LoginRequest;
import com.khanhpham.financetracker.dto.request.RegisterRequest;
import com.khanhpham.financetracker.dto.request.ResetPasswordRequest;
import com.khanhpham.financetracker.dto.request.TokenRefreshRequest;
import com.khanhpham.financetracker.dto.request.VerifyEmailRequest;
import com.khanhpham.financetracker.dto.response.AuthResponse;
import com.khanhpham.financetracker.dto.response.MessageResponse;
import com.khanhpham.financetracker.dto.response.SessionResponse;
import com.khanhpham.financetracker.dto.response.UserResponse;
import com.khanhpham.financetracker.exception.ApiException;
import com.khanhpham.financetracker.service.AuthService;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private static final String CLIENT_TYPE_HEADER = "X-Client-Type";
    private static final String WEB_CLIENT_TYPE = "web";

    private final AuthService authService;
    private final AuthCookieProperties cookieProperties;

    @Autowired
    public AuthController(AuthService authService, ObjectProvider<AuthCookieProperties> cookiePropertiesProvider) {
        this.authService = authService;
        this.cookieProperties = cookiePropertiesProvider.getIfAvailable(AuthCookieProperties::new);
    }

    @PostMapping("/register")
    public ResponseEntity<UserResponse> register(@Valid @RequestBody RegisterRequest request) {
        UserResponse response = authService.register(request);
        return new ResponseEntity<>(response, HttpStatus.CREATED);
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        String ipAddress = httpRequest.getRemoteAddr();
        String userAgent = httpRequest.getHeader("User-Agent");
        String deviceName = httpRequest.getHeader("X-Device-Name");
        if (deviceName == null) {
            deviceName = "Unknown Device";
        }

        AuthResponse response = authService.login(request, ipAddress, userAgent, deviceName);
        if (isWebClient(httpRequest) && StringUtils.hasText(response.getRefreshToken())) {
            addRefreshCookie(httpResponse, response.getRefreshToken());
            response.setRefreshToken(null);
        }
        return ResponseEntity.ok(response);
    }

    @PostMapping("/refresh")
    public ResponseEntity<?> refreshToken(@RequestBody(required = false) TokenRefreshRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        boolean webClient = isWebClient(httpRequest);
        String resolvedToken = resolveRefreshToken(request, httpRequest, webClient);
        if (!StringUtils.hasText(resolvedToken)) {
            return badRefreshTokenResponse(httpRequest);
        }

        String ipAddress = httpRequest.getRemoteAddr();
        String userAgent = httpRequest.getHeader("User-Agent");
        String deviceName = httpRequest.getHeader("X-Device-Name");
        if (deviceName == null) {
            deviceName = "Unknown Device";
        }

        TokenRefreshRequest effectiveRequest = new TokenRefreshRequest();
        effectiveRequest.setRefreshToken(resolvedToken);

        AuthResponse response = authService.refreshToken(effectiveRequest, ipAddress, userAgent, deviceName);
        if (webClient && StringUtils.hasText(response.getRefreshToken())) {
            addRefreshCookie(httpResponse, response.getRefreshToken());
            response.setRefreshToken(null);
        }
        return ResponseEntity.ok(response);
    }

    @PostMapping("/logout")
    public ResponseEntity<?> logout(@RequestBody(required = false) TokenRefreshRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        boolean webClient = isWebClient(httpRequest);
        String resolvedToken = resolveRefreshToken(request, httpRequest, webClient);
        if (!StringUtils.hasText(resolvedToken)) {
            if (webClient) {
                clearRefreshCookie(httpResponse);
                return ResponseEntity.noContent().build();
            }
            return badRefreshTokenResponse(httpRequest);
        }

        authService.logout(resolvedToken);
        if (webClient) {
            clearRefreshCookie(httpResponse);
        }
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/sessions")
    public ResponseEntity<List<SessionResponse>> getActiveSessions(Authentication authentication) {
        String username = (authentication != null) ? authentication.getName()
                : SecurityContextHolder.getContext().getAuthentication().getName();
        List<SessionResponse> sessions = authService.getActiveSessions(username);
        return ResponseEntity.ok(sessions);
    }

    @DeleteMapping("/sessions/{id}")
    public ResponseEntity<Void> revokeSession(@PathVariable("id") Long id, Authentication authentication) {
        String username = (authentication != null) ? authentication.getName()
                : SecurityContextHolder.getContext().getAuthentication().getName();
        authService.revokeSession(username, id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/verify-email")
    public ResponseEntity<MessageResponse> verifyEmail(@Valid @RequestBody VerifyEmailRequest request,
            HttpServletRequest httpRequest) {
        authService.verifyEmail(request.getToken(), httpRequest.getRemoteAddr(), httpRequest.getHeader("User-Agent"));
        return ResponseEntity.ok(new MessageResponse("Email verified successfully"));
    }

    @PostMapping("/resend-verification")
    public ResponseEntity<MessageResponse> resendVerification(@Valid @RequestBody EmailRequest request,
            HttpServletRequest httpRequest) {
        authService.resendVerificationEmail(request.getEmail(), httpRequest.getRemoteAddr(), httpRequest.getHeader("User-Agent"));
        return ResponseEntity.ok(new MessageResponse("If an unverified account exists for that email, a verification link has been sent."));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<MessageResponse> forgotPassword(@Valid @RequestBody EmailRequest request,
            HttpServletRequest httpRequest) {
        authService.requestPasswordReset(request.getEmail(), httpRequest.getRemoteAddr(), httpRequest.getHeader("User-Agent"));
        return ResponseEntity.ok(new MessageResponse("If an account exists for that email, a password reset link has been sent."));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<MessageResponse> resetPassword(@Valid @RequestBody ResetPasswordRequest request,
            HttpServletRequest httpRequest) {
        authService.resetPassword(request, httpRequest.getRemoteAddr(), httpRequest.getHeader("User-Agent"));
        return ResponseEntity.ok(new MessageResponse("Password has been reset successfully"));
    }

    private boolean isWebClient(HttpServletRequest request) {
        String clientType = request.getHeader(CLIENT_TYPE_HEADER);
        return clientType != null && WEB_CLIENT_TYPE.equalsIgnoreCase(clientType.trim());
    }

    private String resolveRefreshToken(TokenRefreshRequest request, HttpServletRequest httpRequest, boolean webClient) {
        if (request != null && StringUtils.hasText(request.getRefreshToken())) {
            return request.getRefreshToken().trim();
        }
        if (webClient) {
            return extractRefreshCookie(httpRequest);
        }
        return null;
    }

    private String extractRefreshCookie(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return null;
        }
        for (Cookie cookie : cookies) {
            if (cookieProperties.getName().equals(cookie.getName()) && StringUtils.hasText(cookie.getValue())) {
                return cookie.getValue().trim();
            }
        }
        return null;
    }

    private void addRefreshCookie(HttpServletResponse response, String token) {
        ResponseCookie.ResponseCookieBuilder builder = ResponseCookie.from(cookieProperties.getName(), token)
                .httpOnly(true)
                .secure(cookieProperties.isSecure())
                .path(cookieProperties.getPath())
                .sameSite(cookieProperties.getSameSite())
                .maxAge(Duration.ofSeconds(cookieProperties.getMaxAgeSeconds()));
        if (StringUtils.hasText(cookieProperties.getDomain())) {
            builder.domain(cookieProperties.getDomain().trim());
        }
        response.addHeader(HttpHeaders.SET_COOKIE, builder.build().toString());
    }

    private void clearRefreshCookie(HttpServletResponse response) {
        ResponseCookie.ResponseCookieBuilder builder = ResponseCookie.from(cookieProperties.getName(), "")
                .httpOnly(true)
                .secure(cookieProperties.isSecure())
                .path(cookieProperties.getPath())
                .sameSite(cookieProperties.getSameSite())
                .maxAge(Duration.ZERO);
        if (StringUtils.hasText(cookieProperties.getDomain())) {
            builder.domain(cookieProperties.getDomain().trim());
        }
        response.addHeader(HttpHeaders.SET_COOKIE, builder.build().toString());
    }

    private ResponseEntity<ApiException> badRefreshTokenResponse(HttpServletRequest request) {
        ApiException apiException = ApiException.builder()
                .timestamp(LocalDateTime.now())
                .status(HttpStatus.BAD_REQUEST.value())
                .error(HttpStatus.BAD_REQUEST.getReasonPhrase())
                .message("Invalid request data")
                .path(request.getRequestURI())
                .details(Map.of("refreshToken", "Refresh token can not be blank"))
                .build();
        return ResponseEntity.badRequest().body(apiException);
    }
}
