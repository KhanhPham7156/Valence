package com.khanhpham.financetracker.service;

public interface RateLimiterService {

    enum RateLimitType {
        LOGIN,
        REGISTER,
        AUTH,
        API,
        ADMIN,
        WEBHOOK
    }

    record RateLimitResult(
            boolean consumed,
            long remainingTokens,
            long nanosToWaitForRefill,
            long capacity
    ) {
        public long getSecondsToWaitForRefill() {
            if (nanosToWaitForRefill <= 0) {
                return 0;
            }
            return (nanosToWaitForRefill / 1_000_000_000L) + 1;
        }
    }

    boolean isEnabled();
    RateLimitResult tryConsume(String key, RateLimitType type);
    void clearBuckets();
}
