package com.khanhpham.financetracker.service.impl;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.khanhpham.financetracker.config.RateLimitConfig;
import com.khanhpham.financetracker.service.RateLimiterService;
import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.ConsumptionProbe;
import org.springframework.stereotype.Service;

import java.time.Duration;

@Service
public class RateLimiterServiceImpl implements RateLimiterService {

    private final RateLimitConfig rateLimitConfig;
    private final Cache<String, Bucket> loginBuckets;
    private final Cache<String, Bucket> registerBuckets;
    private final Cache<String, Bucket> authBuckets;
    private final Cache<String, Bucket> apiBuckets;
    private final Cache<String, Bucket> adminBuckets;
    private final Cache<String, Bucket> webhookBuckets;

    public RateLimiterServiceImpl(RateLimitConfig rateLimitConfig) {
        this.rateLimitConfig = rateLimitConfig;
        this.loginBuckets = buildCache(rateLimitConfig);
        this.registerBuckets = buildCache(rateLimitConfig);
        this.authBuckets = buildCache(rateLimitConfig);
        this.apiBuckets = buildCache(rateLimitConfig);
        this.adminBuckets = buildCache(rateLimitConfig);
        this.webhookBuckets = buildCache(rateLimitConfig);
    }

    private Cache<String, Bucket> buildCache(RateLimitConfig config) {
        long maxSize = Math.max(1L, config.getMaxEntriesPerBucketType());
        long ttlMinutes = Math.max(1L, config.getBucketIdleTtlMinutes());
        return Caffeine.newBuilder()
                .maximumSize(maxSize)
                .expireAfterAccess(Duration.ofMinutes(ttlMinutes))
                .build();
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

        Cache<String, Bucket> bucketCache = switch (type) {
            case LOGIN -> loginBuckets;
            case REGISTER -> registerBuckets;
            case AUTH -> authBuckets;
            case ADMIN -> adminBuckets;
            case API -> apiBuckets;
            case WEBHOOK -> webhookBuckets;
        };

        Bucket bucket = bucketCache.get(key, k -> createNewBucket(limitProps));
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
        loginBuckets.invalidateAll();
        registerBuckets.invalidateAll();
        authBuckets.invalidateAll();
        apiBuckets.invalidateAll();
        adminBuckets.invalidateAll();
        webhookBuckets.invalidateAll();
    }
}
