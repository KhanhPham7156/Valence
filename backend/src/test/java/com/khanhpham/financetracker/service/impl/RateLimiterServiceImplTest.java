package com.khanhpham.financetracker.service.impl;

import com.khanhpham.financetracker.config.RateLimitConfig;
import com.khanhpham.financetracker.service.RateLimiterService.RateLimitResult;
import com.khanhpham.financetracker.service.RateLimiterService.RateLimitType;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class RateLimiterServiceImplTest {

    @Test
    void tryConsume_enforcesCapacityAndResetsOnClearBuckets() {
        RateLimitConfig config = new RateLimitConfig();
        config.setLogin(new RateLimitConfig.LimitProperties(2, 60));
        config.setMaxEntriesPerBucketType(100);
        config.setBucketIdleTtlMinutes(10);

        RateLimiterServiceImpl service = new RateLimiterServiceImpl(config);

        RateLimitResult first = service.tryConsume("ip:10.0.0.1", RateLimitType.LOGIN);
        RateLimitResult second = service.tryConsume("ip:10.0.0.1", RateLimitType.LOGIN);
        RateLimitResult third = service.tryConsume("ip:10.0.0.1", RateLimitType.LOGIN);

        assertThat(first.consumed()).isTrue();
        assertThat(first.remainingTokens()).isEqualTo(1);
        assertThat(second.consumed()).isTrue();
        assertThat(second.remainingTokens()).isEqualTo(0);
        assertThat(third.consumed()).isFalse();

        service.clearBuckets();

        RateLimitResult afterClear = service.tryConsume("ip:10.0.0.1", RateLimitType.LOGIN);
        assertThat(afterClear.consumed()).isTrue();
        assertThat(afterClear.remainingTokens()).isEqualTo(1);
    }
}
