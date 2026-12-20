package com.khanhpham.financetracker.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Configuration
@ConfigurationProperties(prefix = "app.sepay")
@Getter
@Setter
public class SepayProperties {

    public enum WebhookAuthMode {
        HMAC,
        API_KEY
    }

    private boolean enabled = false;
    private WebhookAuthMode webhookAuthMode = WebhookAuthMode.HMAC;
    private String webhookSecret = "";
    private String webhookApiKey = "";
    private long webhookMaxTimestampSkewSeconds = 300L;
    private String apiBaseUrl = "https://userapi.sepay.vn/v2";
    private String apiToken = "";
}
