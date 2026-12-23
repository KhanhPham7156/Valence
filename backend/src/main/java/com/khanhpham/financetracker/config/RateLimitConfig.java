package com.khanhpham.financetracker.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Configuration
@ConfigurationProperties(prefix = "app.rate-limiting")
@Getter
@Setter
public class RateLimitConfig {

    private boolean enabled = true;
    private long maxEntriesPerBucketType = 10_000L;
    private long bucketIdleTtlMinutes = 30L;
    private LimitProperties login = new LimitProperties(5, 60);
    private LimitProperties register = new LimitProperties(3, 60);
    private LimitProperties auth = new LimitProperties(10, 60);
    private LimitProperties api = new LimitProperties(60, 60);
    private LimitProperties admin = new LimitProperties(20, 60);
    private LimitProperties webhook = new LimitProperties(120, 60);


    @Getter
    @Setter
    public static class LimitProperties {
        private long capacity;
        private long durationSeconds;

        public LimitProperties() {
        }

        public LimitProperties(long capacity, long durationSeconds) {
            this.capacity = capacity;
            this.durationSeconds = durationSeconds;
        }
    }
}
