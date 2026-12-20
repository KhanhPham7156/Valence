package com.khanhpham.financetracker;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest
@EnabledIfEnvironmentVariable(named = "DB_URL", matches = ".+")
class FinanceManagerApplicationTests {

    @Test
    void contextLoadsAndValidatesFlywaySchema() {
        // Bootstraps full Spring context, applies Flyway migrations (V1__baseline.sql+),
        // and verifies Hibernate ddl-auto=validate matches all JPA entities.
    }
}
