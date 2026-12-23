package com.khanhpham.financetracker.service.impl;

import com.khanhpham.financetracker.config.EmailProperties;
import com.khanhpham.financetracker.dto.request.LoginRequest;
import com.khanhpham.financetracker.dto.request.ResetPasswordRequest;
import com.khanhpham.financetracker.exception.AccountLockedException;
import com.khanhpham.financetracker.model.SecurityAuditLog;
import com.khanhpham.financetracker.model.UserVerificationToken;
import com.khanhpham.financetracker.model.Users;
import com.khanhpham.financetracker.model.enums.SecurityAuditEventType;
import com.khanhpham.financetracker.model.enums.UserRole;
import com.khanhpham.financetracker.model.enums.VerificationTokenType;
import com.khanhpham.financetracker.repository.RefreshTokensRepository;
import com.khanhpham.financetracker.repository.SecurityAuditLogRepository;
import com.khanhpham.financetracker.repository.UserVerificationTokenRepository;
import com.khanhpham.financetracker.repository.UsersRepository;
import com.khanhpham.financetracker.security.JwtUtils;
import com.khanhpham.financetracker.service.EmailService;
import com.khanhpham.financetracker.service.SecurityAuditService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SecurityHardeningAuthTest {

    @Mock private UsersRepository usersRepository;
    @Mock private RefreshTokensRepository refreshTokensRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private AuthenticationManager authenticationManager;
    @Mock private JwtUtils jwtUtils;
    @Mock private LoginAttemptService loginAttemptService;
    @Mock private SecurityAuditService securityAuditService;
    @Mock private UserVerificationTokenRepository verificationTokenRepository;
    @Mock private EmailService emailService;
    @Mock private SecurityAuditLogRepository securityAuditLogRepository;

    private AuthServiceImpl authService;
    private Users activeUser;

    @BeforeEach
    void setUp() {
        authService = new AuthServiceImpl(
                usersRepository,
                refreshTokensRepository,
                passwordEncoder,
                authenticationManager,
                jwtUtils
        );
        ReflectionTestUtils.setField(authService, "refreshExpirationMs", 604800000L);
        ReflectionTestUtils.setField(authService, "loginAttemptService", loginAttemptService);
        ReflectionTestUtils.setField(authService, "securityAuditService", securityAuditService);
        ReflectionTestUtils.setField(authService, "verificationTokenRepository", verificationTokenRepository);
        ReflectionTestUtils.setField(authService, "emailService", emailService);
        ReflectionTestUtils.setField(authService, "emailProperties", new EmailProperties());

        activeUser = Users.builder()
                .id(10L)
                .username("alice")
                .email("alice@example.com")
                .password("encoded")
                .role(UserRole.USER)
                .isActive(true)
                .emailVerified(false)
                .failedLoginAttempts(0)
                .build();
    }

    @Test
    void login_whenAccountLocked_throwsAccountLockedException() {
        activeUser.setLockedUntil(LocalDateTime.now().plusMinutes(10));
        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(activeUser));

        LoginRequest request = new LoginRequest();
        request.setUsernameOrEmail("alice");
        request.setPassword("secret");

        assertThatThrownBy(() -> authService.login(request, "1.2.3.4", "UA", "Chrome"))
                .isInstanceOf(AccountLockedException.class);
    }

    @Test
    void login_whenBadCredentials_recordsFailedAttemptAndAuditLog() {
        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(activeUser));
        when(authenticationManager.authenticate(any())).thenThrow(new BadCredentialsException("Bad credentials"));
        when(loginAttemptService.recordFailedAttempt(10L, 5, 15)).thenReturn(true);

        LoginRequest request = new LoginRequest();
        request.setUsernameOrEmail("alice");
        request.setPassword("wrong");

        assertThatThrownBy(() -> authService.login(request, "1.2.3.4", "UA", "Chrome"))
                .isInstanceOf(BadCredentialsException.class);

        verify(loginAttemptService).recordFailedAttempt(10L, 5, 15);
        verify(securityAuditService).recordEvent(eq(10L), eq(10L), eq(SecurityAuditEventType.ACCOUNT_LOCKED), eq("1.2.3.4"), eq("UA"), any());
    }

    @Test
    void verifyEmail_whenValidToken_marksEmailVerifiedAndConsumesToken() {
        String rawToken = "valid-email-token";
        String tokenHash = AuthServiceImpl.sha256Hex(rawToken);
        UserVerificationToken token = UserVerificationToken.builder()
                .id(1L)
                .user(activeUser)
                .tokenHash(tokenHash)
                .tokenType(VerificationTokenType.EMAIL_VERIFICATION)
                .expiresAt(LocalDateTime.now().plusHours(1))
                .build();

        when(verificationTokenRepository.findByTokenHashAndTokenType(tokenHash, VerificationTokenType.EMAIL_VERIFICATION))
                .thenReturn(Optional.of(token));

        authService.verifyEmail(rawToken, "1.2.3.4", "UA");

        assertThat(activeUser.getEmailVerified()).isTrue();
        assertThat(token.getUsedAt()).isNotNull();
        verify(usersRepository).save(activeUser);
        verify(verificationTokenRepository).save(token);
        verify(securityAuditService).recordEvent(eq(10L), eq(10L), eq(SecurityAuditEventType.EMAIL_VERIFIED), eq("1.2.3.4"), eq("UA"), any());
    }

    @Test
    void resetPassword_whenValidToken_updatesPasswordClearsLockoutAndRevokesSessions() {
        activeUser.setFailedLoginAttempts(4);
        activeUser.setLockedUntil(LocalDateTime.now().plusMinutes(5));
        String rawToken = "valid-reset-token";
        String tokenHash = AuthServiceImpl.sha256Hex(rawToken);
        UserVerificationToken token = UserVerificationToken.builder()
                .id(2L)
                .user(activeUser)
                .tokenHash(tokenHash)
                .tokenType(VerificationTokenType.PASSWORD_RESET)
                .expiresAt(LocalDateTime.now().plusMinutes(15))
                .build();

        when(verificationTokenRepository.findByTokenHashAndTokenType(tokenHash, VerificationTokenType.PASSWORD_RESET))
                .thenReturn(Optional.of(token));
        when(passwordEncoder.encode("newSecret123")).thenReturn("hashedNewSecret");

        ResetPasswordRequest request = new ResetPasswordRequest();
        request.setToken(rawToken);
        request.setNewPassword("newSecret123");
        request.setConfirmPassword("newSecret123");

        authService.resetPassword(request, "1.2.3.4", "UA");

        assertThat(activeUser.getPassword()).isEqualTo("hashedNewSecret");
        assertThat(activeUser.getFailedLoginAttempts()).isEqualTo(0);
        assertThat(activeUser.getLockedUntil()).isNull();
        assertThat(token.getUsedAt()).isNotNull();
        verify(refreshTokensRepository).deleteByUserId(10L);
        verify(securityAuditService).recordEvent(eq(10L), eq(10L), eq(SecurityAuditEventType.PASSWORD_RESET_COMPLETED), eq("1.2.3.4"), eq("UA"), any());
    }

    @Test
    void securityAuditService_persistsEvent() {
        SecurityAuditServiceImpl auditService = new SecurityAuditServiceImpl(securityAuditLogRepository);
        auditService.recordEvent(10L, 10L, SecurityAuditEventType.LOGIN_SUCCESS, "1.2.3.4", "UA", "ok");

        ArgumentCaptor<SecurityAuditLog> captor = ArgumentCaptor.forClass(SecurityAuditLog.class);
        verify(securityAuditLogRepository).save(captor.capture());
        assertThat(captor.getValue().getEventType()).isEqualTo(SecurityAuditEventType.LOGIN_SUCCESS);
        assertThat(captor.getValue().getUserId()).isEqualTo(10L);
    }
}
