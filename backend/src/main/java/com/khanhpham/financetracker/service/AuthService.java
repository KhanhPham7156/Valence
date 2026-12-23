package com.khanhpham.financetracker.service;

import com.khanhpham.financetracker.dto.request.LoginRequest;
import com.khanhpham.financetracker.dto.request.RegisterRequest;
import com.khanhpham.financetracker.dto.request.ResetPasswordRequest;
import com.khanhpham.financetracker.dto.request.TokenRefreshRequest;
import com.khanhpham.financetracker.dto.response.AuthResponse;
import com.khanhpham.financetracker.dto.response.SessionResponse;
import com.khanhpham.financetracker.dto.response.UserResponse;

import java.util.List;

public interface AuthService {
    UserResponse register(RegisterRequest request);

    AuthResponse login(LoginRequest request, String ipAddress, String userAgent, String deviceName);

    AuthResponse refreshToken(TokenRefreshRequest request, String ipAddress, String userAgent, String deviceName);

    void logout(String refreshToken);

    List<SessionResponse> getActiveSessions(String username);

    void revokeSession(String username, Long sessionId);

    void verifyEmail(String token, String ipAddress, String userAgent);

    void resendVerificationEmail(String email, String ipAddress, String userAgent);

    void requestPasswordReset(String email, String ipAddress, String userAgent);

    void resetPassword(ResetPasswordRequest request, String ipAddress, String userAgent);
}
