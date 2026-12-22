package com.khanhpham.financetracker.config;

import com.khanhpham.financetracker.service.IdempotencyService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

@Slf4j
@Configuration
@EnableScheduling
@RequiredArgsConstructor
public class IdempotencyCleanupScheduler {

    private final IdempotencyService idempotencyService;
    private final IdempotencyProperties properties;

    @Scheduled(cron = "${app.idempotency.cleanup-cron:0 0 * * * *}")
    public void cleanupExpiredIdempotencyKeys() {
        if (!properties.isEnabled()) {
            return;
        }
        int deleted = idempotencyService.cleanupExpiredKeys();
        if (deleted > 0) {
            log.info("Cleaned up {} expired idempotency key(s)", deleted);
        }
    }
}
