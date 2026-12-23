package com.khanhpham.financetracker.security;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtUtilsTest {

    @Test
    void init_rejectsSecretShorterThan32Bytes() {
        JwtUtils jwtUtils = new JwtUtils();
        ReflectionTestUtils.setField(jwtUtils, "jwtSecret", "short-secret");
        ReflectionTestUtils.setField(jwtUtils, "jwtExpirationMs", 60000);
        ReflectionTestUtils.setField(jwtUtils, "allowDefaultSecret", false);

        assertThatThrownBy(jwtUtils::init)
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("at least 32 bytes");
    }

    @Test
    void init_rejectsDefaultPlaceholderWhenAllowDefaultSecretIsFalse() {
        JwtUtils jwtUtils = new JwtUtils();
        ReflectionTestUtils.setField(jwtUtils, "jwtSecret", "change-this-to-a-secure-256-bit-secret-key-in-production");
        ReflectionTestUtils.setField(jwtUtils, "jwtExpirationMs", 60000);
        ReflectionTestUtils.setField(jwtUtils, "allowDefaultSecret", false);

        assertThatThrownBy(jwtUtils::init)
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("default development placeholder");
    }

    @Test
    void generateAndValidateToken_succeedsWithStrongSecret() {
        JwtUtils jwtUtils = new JwtUtils();
        ReflectionTestUtils.setField(jwtUtils, "jwtSecret", "a9f3c7e1b5d82460f1e2d3c4b5a69788f0e1d2c3b4a59687");
        ReflectionTestUtils.setField(jwtUtils, "jwtExpirationMs", 60000);
        ReflectionTestUtils.setField(jwtUtils, "allowDefaultSecret", false);
        jwtUtils.init();

        String token = jwtUtils.generateJwtTokenFromUsername("alice");
        assertThat(jwtUtils.validateJwtToken(token)).isTrue();
        assertThat(jwtUtils.getUsernameFromJwtToken(token)).isEqualTo("alice");
    }
}
