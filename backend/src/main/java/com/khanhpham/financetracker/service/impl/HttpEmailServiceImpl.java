package com.khanhpham.financetracker.service.impl;

import com.khanhpham.financetracker.config.EmailProperties;
import com.khanhpham.financetracker.service.EmailService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;

@Slf4j
@Service
public class HttpEmailServiceImpl implements EmailService {

    private final EmailProperties emailProperties;
    private final RestClient restClient;

    @Autowired
    public HttpEmailServiceImpl(EmailProperties emailProperties) {
        this(emailProperties, RestClient.builder().build());
    }

    HttpEmailServiceImpl(EmailProperties emailProperties, RestClient restClient) {
        this.emailProperties = emailProperties;
        this.restClient = restClient;
    }

    @Override
    public void sendEmailVerification(String toEmail, String displayName, String verificationLink) {
        String safeName = escapeHtml(StringUtils.hasText(displayName) ? displayName : "there");
        String subject = "Verify your Valence email address";
        String html = "<p>Hi " + safeName + ",</p>"
                + "<p>Please verify your email address by clicking the link below:</p>"
                + "<p><a href=\"" + escapeHtml(verificationLink) + "\">Verify Email</a></p>"
                + "<p>If you did not create a Valence account, you can safely ignore this email.</p>";
        send(toEmail, subject, html, "email_verification");
    }

    @Override
    public void sendPasswordReset(String toEmail, String displayName, String resetLink) {
        String safeName = escapeHtml(StringUtils.hasText(displayName) ? displayName : "there");
        String subject = "Reset your Valence password";
        String html = "<p>Hi " + safeName + ",</p>"
                + "<p>We received a request to reset your password. Click the link below to set a new password:</p>"
                + "<p><a href=\"" + escapeHtml(resetLink) + "\">Reset Password</a></p>"
                + "<p>This link expires shortly. If you did not request this, you can safely ignore this email.</p>";
        send(toEmail, subject, html, "password_reset");
    }

    private void send(String toEmail, String subject, String html, String templateType) {
        if (!"resend".equalsIgnoreCase(emailProperties.getProvider())
                || !StringUtils.hasText(emailProperties.getResendApiKey())) {
            log.info("Email provider in noop mode; skipped sending {} email to {}", templateType, maskEmail(toEmail));
            return;
        }

        String baseUrl = emailProperties.getResendBaseUrl().replaceAll("/+$", "");
        Map<String, Object> body = Map.of(
                "from", emailProperties.getFrom(),
                "to", List.of(toEmail),
                "subject", subject,
                "html", html
        );

        restClient.post()
                .uri(baseUrl + "/emails")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + emailProperties.getResendApiKey().trim())
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .toBodilessEntity();

        log.info("Sent {} email via Resend HTTP API to {}", templateType, maskEmail(toEmail));
    }

    private String escapeHtml(String input) {
        if (input == null) {
            return "";
        }
        return input
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#39;");
    }

    private String maskEmail(String email) {
        if (!StringUtils.hasText(email) || !email.contains("@")) {
            return "***";
        }
        int at = email.indexOf('@');
        String local = email.substring(0, at);
        String domain = email.substring(at);
        return (local.length() <= 2 ? "**" : local.substring(0, 2) + "***") + domain;
    }
}
