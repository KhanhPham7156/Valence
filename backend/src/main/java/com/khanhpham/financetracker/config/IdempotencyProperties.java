package com.khanhpham.financetracker.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Configuration
@ConfigurationProperties(prefix = "app.idempotency")
@Getter
@Setter
public class IdempotencyProperties {

    private boolean enabled = true;
    private long ttlHours = 24;
    private long lockTimeoutSeconds = 60;
    private int maxKeyLength = 128;
    private int maxResponseBodyBytes = 1048576;
    private String cleanupCron = "0 0 * * * *";
}
