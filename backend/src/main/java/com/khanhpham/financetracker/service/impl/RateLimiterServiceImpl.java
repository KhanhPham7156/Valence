package com.khanhpham.financetracker.service.impl;

import com.khanhpham.financetracker.config.RateLimitConfig;
import com.khanhpham.financetracker.service.RateLimiterService;
import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.ConsumptionProbe;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class RateLimiterServiceImpl implements RateLimiterService {

    private final RateLimitConfig rateLimitConfig;
    private final Map<String, Bucket> loginBuckets = new ConcurrentHashMap<>();
    private final Map<String, Bucket> registerBuckets = new ConcurrentHashMap<>();
    private final Map<String, Bucket> authBuckets = new ConcurrentHashMap<>();
    private final Map<String, Bucket> apiBuckets = new ConcurrentHashMap<>();
    private final Map<String, Bucket> adminBuckets = new ConcurrentHashMap<>();
    private final Map<String, Bucket> webhookBuckets = new ConcurrentHashMap<>();

    public RateLimiterServiceImpl(RateLimitConfig rateLimitConfig) {
        this.rateLimitConfig = rateLimitConfig;
    }

    @Override
    public boolean isEnabled() {
        return rateLimitConfig.isEnabled();
    }

    @Override
    public RateLimitResult tryConsume(String key, RateLimitType type) {
        RateLimitConfig.LimitProperties limitProps = switch (type) {
            case LOGIN -> rateLimitConfig.getLogin();
            case REGISTER -> rateLimitConfig.getRegister();
            case AUTH -> rateLimitConfig.getAuth();
            case ADMIN -> rateLimitConfig.getAdmin();
            case API -> rateLimitConfig.getApi();
            case WEBHOOK -> rateLimitConfig.getWebhook();
        };

        Map<String, Bucket> bucketMap = switch (type) {
            case LOGIN -> loginBuckets;
            case REGISTER -> registerBuckets;
            case AUTH -> authBuckets;
            case ADMIN -> adminBuckets;
            case API -> apiBuckets;
            case WEBHOOK -> webhookBuckets;
        };

        Bucket bucket = bucketMap.computeIfAbsent(key, k -> createNewBucket(limitProps));
        ConsumptionProbe probe = bucket.tryConsumeAndReturnRemaining(1);

        return new RateLimitResult(
                probe.isConsumed(),
                probe.getRemainingTokens(),
                probe.getNanosToWaitForRefill(),
                limitProps.getCapacity()
        );
    }

    private Bucket createNewBucket(RateLimitConfig.LimitProperties limitProps) {
        Bandwidth limit = Bandwidth.builder()
                .capacity(limitProps.getCapacity())
                .refillGreedy(limitProps.getCapacity(), Duration.ofSeconds(limitProps.getDurationSeconds()))
                .build();

        return Bucket.builder()
                .addLimit(limit)
                .build();
    }

    @Override
    public void clearBuckets() {
        loginBuckets.clear();
        registerBuckets.clear();
        authBuckets.clear();
        apiBuckets.clear();
        adminBuckets.clear();
        webhookBuckets.clear();
    }
}
