package com.khanhpham.financetracker.service.impl;

import com.khanhpham.financetracker.config.CacheConfig;
import com.khanhpham.financetracker.config.EmailProperties;
import com.khanhpham.financetracker.dto.request.LoginRequest;
import com.khanhpham.financetracker.dto.request.RegisterRequest;
import com.khanhpham.financetracker.dto.request.ResetPasswordRequest;
import com.khanhpham.financetracker.dto.request.TokenRefreshRequest;
import com.khanhpham.financetracker.dto.response.AuthResponse;
import com.khanhpham.financetracker.dto.response.SessionResponse;
import com.khanhpham.financetracker.dto.response.UserResponse;
import com.khanhpham.financetracker.exception.AccountLockedException;
import com.khanhpham.financetracker.exception.ResourceNotFoundException;
import com.khanhpham.financetracker.exception.TokenRefreshException;
import com.khanhpham.financetracker.exception.UserAlreadyExistsException;
import com.khanhpham.financetracker.exception.UserDisabledException;
import com.khanhpham.financetracker.exception.UsernameNotFoundException;
import com.khanhpham.financetracker.model.RefreshTokens;
import com.khanhpham.financetracker.model.UserVerificationToken;
import com.khanhpham.financetracker.model.Users;
import com.khanhpham.financetracker.model.enums.SecurityAuditEventType;
import com.khanhpham.financetracker.model.enums.UserRole;
import com.khanhpham.financetracker.model.enums.VerificationTokenType;
import com.khanhpham.financetracker.repository.RefreshTokensRepository;
import com.khanhpham.financetracker.repository.UserVerificationTokenRepository;
import com.khanhpham.financetracker.repository.UsersRepository;
import com.khanhpham.financetracker.security.JwtUtils;
import com.khanhpham.financetracker.service.AuthService;
import com.khanhpham.financetracker.service.EmailService;
import com.khanhpham.financetracker.service.SecurityAuditService;
import com.khanhpham.financetracker.util.UserMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
public class AuthServiceImpl implements AuthService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final UsersRepository usersRepository;
    private final RefreshTokensRepository refreshTokensRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtUtils jwtUtils;

    @Autowired(required = false)
    private LoginAttemptService loginAttemptService;

    @Autowired(required = false)
    private SecurityAuditService securityAuditService;

    @Autowired(required = false)
    private UserVerificationTokenRepository verificationTokenRepository;

    @Autowired(required = false)
    private EmailService emailService;

    @Autowired(required = false)
    private EmailProperties emailProperties;

    @Value("${app.jwt.refresh-expiration-ms}")
    private Long refreshExpirationMs;

    @Value("${app.security.lockout.max-failed-attempts:5}")
    private int maxFailedAttempts = 5;

    @Value("${app.security.lockout.duration-minutes:15}")
    private int lockoutDurationMinutes = 15;

    @Autowired
    public AuthServiceImpl(UsersRepository usersRepository,
                           RefreshTokensRepository refreshTokensRepository,
                           PasswordEncoder passwordEncoder,
                           AuthenticationManager authenticationManager,
                           JwtUtils jwtUtils) {
        this.usersRepository = usersRepository;
        this.refreshTokensRepository = refreshTokensRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.jwtUtils = jwtUtils;
    }

    @Override
    @Transactional
    public UserResponse register(RegisterRequest request) {
        if (usersRepository.existsByUsernameAndDeletedAtIsNull(request.getUsername())) {
            throw new UserAlreadyExistsException("Username already exists");
        }

        if (usersRepository.existsByEmailAndDeletedAtIsNull(request.getEmail())) {
            throw new UserAlreadyExistsException("Email already exists");
        }

        Users user = Users.builder()
                .username(request.getUsername())
                .email(request.getEmail())
                .password(passwordEncoder.encode(request.getPassword()))
                .fullName(request.getFullName())
                .phoneNumber(request.getPhoneNumber())
                .defaultCurrency(request.getDefaultCurrency() != null ? request.getDefaultCurrency() : "VND")
                .language(request.getLanguage() != null ? request.getLanguage() : "vi")
                .timezone(request.getTimezone() != null ? request.getTimezone() : "Asia/Ho_Chi_Minh")
                .role(UserRole.USER)
                .emailVerified(false)
                .isActive(true)
                .build();

        Users savedUser = usersRepository.save(user);
        sendVerificationEmailSafely(savedUser);
        return UserMapper.mapToUserResponse(savedUser);
    }

    @Override
    @Transactional
    public AuthResponse login(LoginRequest request, String ipAddress, String userAgent, String deviceName) {
        Users user = usersRepository.findByUsernameAndDeletedAtIsNull(request.getUsernameOrEmail())
                .or(() -> usersRepository.findByEmailAndDeletedAtIsNull(request.getUsernameOrEmail()))
                .orElseThrow(() -> {
                    recordAudit(null, null, SecurityAuditEventType.LOGIN_FAILED, ipAddress, userAgent, "Unknown account");
                    return new BadCredentialsException("Username or password is not correct");
                });

        if (!Boolean.TRUE.equals(user.getIsActive())) {
            recordAudit(user.getId(), user.getId(), SecurityAuditEventType.LOGIN_FAILED, ipAddress, userAgent, "Account disabled");
            throw new UserDisabledException("Your account is disabled. Please contact admin for more information.");
        }

        LocalDateTime now = LocalDateTime.now();
        if (user.getLockedUntil() != null && user.getLockedUntil().isAfter(now)) {
            recordAudit(user.getId(), user.getId(), SecurityAuditEventType.LOGIN_FAILED, ipAddress, userAgent, "Account temporarily locked");
            throw new AccountLockedException("Your account is temporarily locked due to too many failed login attempts. Please try again later.");
        }

        Authentication authentication;
        try {
            authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(request.getUsernameOrEmail(), request.getPassword())
            );
        } catch (BadCredentialsException ex) {
            boolean lockedNow = false;
            if (loginAttemptService != null && user.getId() != null) {
                lockedNow = loginAttemptService.recordFailedAttempt(user.getId(), maxFailedAttempts, lockoutDurationMinutes);
            }
            recordAudit(user.getId(), user.getId(),
                    lockedNow ? SecurityAuditEventType.ACCOUNT_LOCKED : SecurityAuditEventType.LOGIN_FAILED,
                    ipAddress, userAgent,
                    lockedNow ? "Account locked after failed attempts" : "Bad credentials");
            throw ex;
        }

        SecurityContextHolder.getContext().setAuthentication(authentication);

        user.setLastLoginAt(now);
        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        usersRepository.save(user);

        String accessToken = jwtUtils.generateJwtToken(authentication);

        String refreshTokenString = UUID.randomUUID().toString();
        RefreshTokens refreshToken = RefreshTokens.builder()
                .user(user)
                .token(refreshTokenString)
                .ipAddress(ipAddress)
                .userAgent(userAgent)
                .deviceName(deviceName)
                .expiresAt(now.plus(refreshExpirationMs, ChronoUnit.MILLIS))
                .isRevoked(false)
                .build();

        refreshTokensRepository.save(refreshToken);
        recordAudit(user.getId(), user.getId(), SecurityAuditEventType.LOGIN_SUCCESS, ipAddress, userAgent, "Device: " + deviceName);

        return AuthResponse.builder()
                .accessToken(accessToken)
                .refreshToken(refreshTokenString)
                .user(UserMapper.mapToUserResponse(user))
                .build();
    }

    @Override
    @Transactional
    public AuthResponse refreshToken(TokenRefreshRequest request, String ipAddress, String userAgent, String deviceName) {
        String requestRefreshToken = request.getRefreshToken();

        RefreshTokens token = refreshTokensRepository.findByTokenAndIsRevokedFalse(requestRefreshToken)
                .orElseThrow(() -> new TokenRefreshException(requestRefreshToken, "Refresh token not found or revoked"));

        if (token.getExpiresAt().isBefore(LocalDateTime.now())) {
            refreshTokensRepository.delete(token);
            throw new TokenRefreshException(requestRefreshToken, "Refresh token expired. Please login again.");
        }

        Users user = token.getUser();
        if (!Boolean.TRUE.equals(user.getIsActive()) || user.getDeletedAt() != null) {
            refreshTokensRepository.delete(token);
            throw new UserDisabledException("Your account is disabled. Please contact admin for more information.");
        }

        String accessToken = jwtUtils.generateJwtTokenFromUsername(user.getUsername());
        String newRefreshTokenString = UUID.randomUUID().toString();

        RefreshTokens newRefreshToken = RefreshTokens.builder()
                .user(user)
                .token(newRefreshTokenString)
                .ipAddress(ipAddress)
                .userAgent(userAgent)
                .deviceName(deviceName)
                .expiresAt(LocalDateTime.now().plus(refreshExpirationMs, ChronoUnit.MILLIS))
                .isRevoked(false)
                .build();

        refreshTokensRepository.delete(token);
        refreshTokensRepository.save(newRefreshToken);

        return AuthResponse.builder()
                .accessToken(accessToken)
                .refreshToken(newRefreshTokenString)
                .user(UserMapper.mapToUserResponse(user))
                .build();
    }

    @Override
    @Transactional
    public void logout(String refreshTokenString) {
        refreshTokensRepository.findByToken(refreshTokenString)
                .ifPresent(token -> {
                    Long userId = token.getUser() != null ? token.getUser().getId() : null;
                    refreshTokensRepository.delete(token);
                    recordAudit(userId, userId, SecurityAuditEventType.LOGOUT, token.getIpAddress(), token.getUserAgent(), "User logged out");
                });
    }

    @Override
    @Transactional(readOnly = true)
    public List<SessionResponse> getActiveSessions(String username) {
        Users user = usersRepository.findByUsernameAndDeletedAtIsNull(username)
                .orElseThrow(() -> new UsernameNotFoundException("User not found: " + username));

        List<RefreshTokens> activeTokens = refreshTokensRepository
                .findByUserIdAndIsRevokedFalseAndExpiresAtAfter(user.getId(), LocalDateTime.now());

        return activeTokens.stream()
                .map(token -> SessionResponse.builder()
                        .id(token.getId())
                        .deviceName(token.getDeviceName())
                        .userAgent(token.getUserAgent())
                        .ipAddress(token.getIpAddress())
                        .createdAt(token.getCreatedAt())
                        .expiresAt(token.getExpiresAt())
                        .build())
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    public void revokeSession(String username, Long sessionId) {
        Users user = usersRepository.findByUsernameAndDeletedAtIsNull(username)
                .orElseThrow(() -> new UsernameNotFoundException("User not found: " + username));

        RefreshTokens token = refreshTokensRepository.findById(sessionId)
                .orElseThrow(() -> new ResourceNotFoundException("Session not found with id: " + sessionId));

        if (!token.getUser().getId().equals(user.getId())) {
            throw new ResourceNotFoundException("Session not found with id: " + sessionId);
        }

        refreshTokensRepository.delete(token);
        recordAudit(user.getId(), user.getId(), SecurityAuditEventType.SESSION_REVOKED, null, null, "Revoked session id=" + sessionId);
    }

    @Override
    @Transactional
    @CacheEvict(cacheNames = CacheConfig.USER_DETAILS_CACHE, allEntries = true)
    public void verifyEmail(String rawToken, String ipAddress, String userAgent) {
        if (verificationTokenRepository == null) {
            throw new IllegalStateException("Email verification is not configured");
        }
        String tokenHash = sha256Hex(rawToken);
        UserVerificationToken token = verificationTokenRepository
                .findByTokenHashAndTokenType(tokenHash, VerificationTokenType.EMAIL_VERIFICATION)
                .orElseThrow(() -> new IllegalArgumentException("Invalid or expired verification token"));

        LocalDateTime now = LocalDateTime.now();
        if (token.getUsedAt() != null || token.getExpiresAt().isBefore(now)) {
            throw new IllegalArgumentException("Invalid or expired verification token");
        }

        Users user = token.getUser();
        user.setEmailVerified(true);
        usersRepository.save(user);

        token.setUsedAt(now);
        verificationTokenRepository.save(token);

        recordAudit(user.getId(), user.getId(), SecurityAuditEventType.EMAIL_VERIFIED, ipAddress, userAgent, "Email verified");
    }

    @Override
    @Transactional
    public void resendVerificationEmail(String email, String ipAddress, String userAgent) {
        usersRepository.findByEmailAndDeletedAtIsNull(email).ifPresent(user -> {
            if (!Boolean.TRUE.equals(user.getEmailVerified()) && Boolean.TRUE.equals(user.getIsActive())) {
                sendVerificationEmailSafely(user);
            }
        });
    }

    @Override
    @Transactional
    public void requestPasswordReset(String email, String ipAddress, String userAgent) {
        if (verificationTokenRepository == null || emailService == null) {
            return;
        }
        usersRepository.findByEmailAndDeletedAtIsNull(email).ifPresent(user -> {
            if (!Boolean.TRUE.equals(user.getIsActive())) {
                return;
            }
            verificationTokenRepository.deleteByUserIdAndTokenType(user.getId(), VerificationTokenType.PASSWORD_RESET);
            String rawToken = generateSecureToken();
            long ttlMinutes = emailProperties != null ? emailProperties.getPasswordResetTokenTtlMinutes() : 30L;
            UserVerificationToken token = UserVerificationToken.builder()
                    .user(user)
                    .tokenHash(sha256Hex(rawToken))
                    .tokenType(VerificationTokenType.PASSWORD_RESET)
                    .expiresAt(LocalDateTime.now().plusMinutes(ttlMinutes))
                    .build();
            verificationTokenRepository.save(token);

            String baseUrl = (emailProperties != null ? emailProperties.getFrontendBaseUrl() : "https://valenceapp.dev")
                    .replaceAll("/+$", "");
            String link = baseUrl + "/reset-password?token=" + URLEncoder.encode(rawToken, StandardCharsets.UTF_8);
            try {
                emailService.sendPasswordReset(user.getEmail(), user.getFullName(), link);
            } catch (Exception ex) {
                log.warn("Failed to dispatch password reset email for userId={}: {}", user.getId(), ex.getMessage());
            }
            recordAudit(user.getId(), user.getId(), SecurityAuditEventType.PASSWORD_RESET_REQUESTED, ipAddress, userAgent, "Password reset requested");
        });
    }

    @Override
    @Transactional
    @CacheEvict(cacheNames = CacheConfig.USER_DETAILS_CACHE, allEntries = true)
    public void resetPassword(ResetPasswordRequest request, String ipAddress, String userAgent) {
        if (verificationTokenRepository == null) {
            throw new IllegalStateException("Password reset is not configured");
        }
        if (!request.getNewPassword().equals(request.getConfirmPassword())) {
            throw new IllegalArgumentException("New password and confirm password do not match");
        }

        String tokenHash = sha256Hex(request.getToken());
        UserVerificationToken token = verificationTokenRepository
                .findByTokenHashAndTokenType(tokenHash, VerificationTokenType.PASSWORD_RESET)
                .orElseThrow(() -> new IllegalArgumentException("Invalid or expired password reset token"));

        LocalDateTime now = LocalDateTime.now();
        if (token.getUsedAt() != null || token.getExpiresAt().isBefore(now)) {
            throw new IllegalArgumentException("Invalid or expired password reset token");
        }

        Users user = token.getUser();
        user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        usersRepository.save(user);

        token.setUsedAt(now);
        verificationTokenRepository.save(token);

        refreshTokensRepository.deleteByUserId(user.getId());
        recordAudit(user.getId(), user.getId(), SecurityAuditEventType.PASSWORD_RESET_COMPLETED, ipAddress, userAgent, "Password reset completed; all sessions revoked");
    }

    private void sendVerificationEmailSafely(Users user) {
        if (verificationTokenRepository == null || emailService == null || user.getId() == null) {
            return;
        }
        try {
            verificationTokenRepository.deleteByUserIdAndTokenType(user.getId(), VerificationTokenType.EMAIL_VERIFICATION);
            String rawToken = generateSecureToken();
            long ttlMinutes = emailProperties != null ? emailProperties.getVerificationTokenTtlMinutes() : 1440L;
            UserVerificationToken token = UserVerificationToken.builder()
                    .user(user)
                    .tokenHash(sha256Hex(rawToken))
                    .tokenType(VerificationTokenType.EMAIL_VERIFICATION)
                    .expiresAt(LocalDateTime.now().plusMinutes(ttlMinutes))
                    .build();
            verificationTokenRepository.save(token);

            String baseUrl = (emailProperties != null ? emailProperties.getFrontendBaseUrl() : "https://valenceapp.dev")
                    .replaceAll("/+$", "");
            String link = baseUrl + "/verify-email?token=" + URLEncoder.encode(rawToken, StandardCharsets.UTF_8);
            emailService.sendEmailVerification(user.getEmail(), user.getFullName(), link);
        } catch (Exception ex) {
            log.warn("Failed to send verification email for userId={}: {}", user.getId(), ex.getMessage());
        }
    }

    private void recordAudit(Long userId, Long actorUserId, SecurityAuditEventType type, String ip, String ua, String details) {
        if (securityAuditService != null) {
            securityAuditService.recordEvent(userId, actorUserId, type, ip, ua, details);
        }
    }

    static String generateSecureToken() {
        byte[] bytes = new byte[32];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    static String sha256Hex(String rawToken) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hashed = digest.digest(rawToken.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hashed);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 algorithm unavailable", ex);
        }
    }
}
