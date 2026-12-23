package com.khanhpham.financetracker.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Configuration
@ConfigurationProperties(prefix = "app.mail")
@Getter
@Setter
public class EmailProperties {

    private String provider = "noop";
    private String from = "Valence <no-reply@valenceapp.dev>";
    private String frontendBaseUrl = "https://valenceapp.dev";
    private String resendApiKey = "";
    private String resendBaseUrl = "https://api.resend.com";
    private long verificationTokenTtlMinutes = 1440L;
    private long passwordResetTokenTtlMinutes = 30L;
}
