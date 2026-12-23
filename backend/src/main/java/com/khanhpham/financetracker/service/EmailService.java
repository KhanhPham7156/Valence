package com.khanhpham.financetracker.service;

public interface EmailService {
    void sendEmailVerification(String toEmail, String displayName, String verificationLink);

    void sendPasswordReset(String toEmail, String displayName, String resetLink);
}
