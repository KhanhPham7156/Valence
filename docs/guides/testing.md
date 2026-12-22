# Testing Guide

---

## Backend Testing (`backend/src/test/`)

The backend uses **JUnit 5**, **Mockito**, **Spring MockMvc** (`@WebMvcTest` with Spring Security test support), **AssertJ**, and **JaCoCo** (**615 active tests passing**, 1 `@Disabled`, across **32 test files**).

### Running Backend Tests

```bash
# Run all tests (from repo root)
mvn -f backend/pom.xml test

# Or with Maven Wrapper
cd backend && ./mvnw test        # Linux / macOS
cd backend && .\mvnw.cmd test    # Windows

# Run a single test class
mvn -f backend/pom.xml test -Dtest=AuthControllerTest
```

### Test Suite Structure (32 Test Files)

| Category | Test Classes | Notes |
|---|---|---|
| **Controller Tests (`@WebMvcTest`)** | `AuthControllerTest`, `UsersControllerTest`, `AccountsControllerTest`, `BankAccountMappingControllerTest`, `SepayWebhookControllerTest`, `CategoriesControllerTest`, `TransactionsControllerTest`, `RecurringTransactionsControllerTest`, `BudgetsControllerTest`, `AnalyticsControllerTest`, `AdminControllerTest`, `AdminCategoriesControllerTest` | Verify HTTP routing, Bean Validation (`400`), security/RBAC (`401`/`403`), webhook auth, avatar upload/serving, and DTO serialization |
| **Service Unit Tests (Mockito)** | `AuthServiceImplTest`, `UserServiceImplTest`, `LocalAvatarStorageServiceImplTest`, `AccountsServiceImplTest`, `BankAccountMappingServiceImplTest`, `SepayWebhookServiceImplTest`, `SepayApiClientTest`, `CategoriesServiceImplTest`, `TransactionsServiceImplTest`, `RecurringTransactionsServiceImplTest`, `BudgetsServiceImplTest`, `AnalyticsServiceImplTest`, `AdminServiceImplTest`, `AdminCategoriesServiceImplTest`, `IdempotencyServiceImplTest` | Verify business rules, ownership checks, SePay sync/dedup, HTTP idempotency key lifecycle, avatar magic-byte validation, edge cases, and exceptions |
| **Security & Caching Tests** | `SecurityUserContextTest`, `UserDetailsServiceImplCachingTest`, `IdempotencyFilterTest` | Verify authenticated user context resolution, Caffeine `UserDetails` cache behavior, and `Idempotency-Key` filter replay/conflict/validation |
| **Domain Event Integration Test** | `AccountBalanceIntegrationTest` | Uses `@SpringJUnitConfig` wiring `TransactionsServiceImpl`, `AccountBalanceEventListener`, and `AccountsServiceImpl` with mocked repositories to verify balance recalculation on transaction updates/deletes |
| **Application Context Test** | `FinanceManagerApplicationTests` | `contextLoads()` is marked `@Disabled("Requires live PostgreSQL database instance")` so the suite runs without a live database |

> **Current Gap:** There are no Testcontainers / live-PostgreSQL integration tests yet (listed under Phase 6 in `docs/reference/roadmap.md`).

---

## Web Frontend Verification (`frontend/`)

`frontend/package.json` defines typechecking, linting, unit testing (`node --experimental-strip-types --test`, **23 test files / 158 tests across 63 suites**), and production build scripts:

```bash
npm --prefix frontend run typecheck   # tsc --noEmit
npm --prefix frontend run lint        # eslint .
npm --prefix frontend test            # node --experimental-strip-types --test "src/**/*.test.ts"
npm --prefix frontend run build       # tsc -b && vite build
```

---

## Mobile App Verification (`mobile/`)

`mobile/package.json` defines TypeScript typechecking, Expo ESLint, and unit testing (`node --experimental-strip-types --test`, **29 test files / 185 tests across 52 suites**):

```bash
npm --prefix mobile run typecheck     # tsc --noEmit
npm --prefix mobile run lint          # expo lint
npm --prefix mobile test              # node --experimental-strip-types --test "src/**/*.test.ts"
```
