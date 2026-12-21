# System Overview

## Architectural Style

Valence is structured as a **monorepo** containing a **modular monolithic REST API** (`backend/`), a **feature-based Single Page Application** (`frontend/`), and a **React Native / Expo mobile app** (`mobile/`), backed by a single **PostgreSQL 16** database.

- **Backend (`backend/`):** Layered architecture (`Controller → Service → Repository → Database`) augmented with Spring application domain events (`TransactionChangedEvent` → `AccountBalanceEventListener`), Flyway SQL migrations, Spring Boot Actuator health probes, and Caffeine user-details caching.
- **Frontend (`frontend/`):** React 19 SPA with Vite 6, TypeScript, TanStack Query for server state, Zustand for client state (`authStore`, `themeStore`, `languageStore`, `toastStore`), EN/VI i18n, and Axios interceptors for JWT attachment and `401` refresh-token rotation.
- **Mobile (`mobile/`):** React Native `0.88` + Expo SDK `58` app using Expo Router, `expo-secure-store`, TanStack Query, Zustand, EN/VI i18n, `decimal.js`, and EAS OTA updates (`expo-updates`).

---

## System Context Diagram

### Local Development

```mermaid
flowchart LR
    USER["End User / Admin<br/>(Web Browser)"]
    SPA["React 19 SPA<br/>(frontend/ · Vite :5173)"]
    API["Spring Boot 4.2 API<br/>(backend/ · :8080 /api/v1)"]
    DB[("PostgreSQL 16<br/>(finance_tracker)")]

    USER -->|"HTTP / UI"| SPA
    SPA -->|"HTTP/JSON + JWT Bearer<br/>(Vite proxy /api -> :8080)"| API
    API -->|"Spring Data JPA / JDBC"| DB
```

### Production Deployment

```mermaid
flowchart LR
    USER["End User / Admin<br/>(Web Browser)"]
    CF["Cloudflare Workers<br/>(https://valenceapp.dev · Static SPA)"]
    NGINX["Nginx + Certbot SSL<br/>(https://api.valenceapp.dev)"]
    API["Spring Boot 4.2 API<br/>(Oracle Cloud ARM · Docker :8080)"]
    DB[("PostgreSQL 16<br/>(Docker :5432)")]

    USER -->|"HTTPS"| CF
    USER -->|"HTTPS /api/v1 + JWT Bearer<br/>(CORS: https://valenceapp.dev)"| NGINX
    NGINX -->|"proxy_pass 127.0.0.1:8080"| API
    API -->|"Spring Data JPA / JDBC"| DB
```

---

## Monorepo Layout

```text
Finance-Tracker/
├── .github/workflows/        # GitHub Actions CI/CD & Security (ci.yml, security.yml, release-please.yml)
├── backend/                  # Spring Boot 4.2 REST API (Java 21, Maven, Flyway, Dockerfile)
├── frontend/                 # React 19 + TypeScript + Vite 6 SPA (wrangler.jsonc)
├── mobile/                   # React Native + Expo SDK 58 mobile app (eas.json)
├── docs/                     # Project documentation
├── docker-compose.yml        # PostgreSQL 16 + Backend container stack
├── AGENTS.md                 # Engineering rules & AI agent guidelines
└── README.md                 # Project overview & quick start
```

---

## Core Architectural Patterns

### 1. Strict Layered Boundaries (Backend)
- **Controllers (`controller/`):** Handle HTTP routing under `/api/v1/**`, Bean Validation (`@Valid`), and `ResponseEntity` wrapping. Controllers never call repositories directly and never expose JPA entities.
- **Services (`service/` & `service/impl/`):** Own business logic, authorization/ownership checks, and `@Transactional` boundaries. Mutating operations run inside transactions so partial writes roll back on failure.
- **Repositories (`repository/`):** Spring Data JPA interfaces (`JpaRepository`, `JpaSpecificationExecutor`) for persistence and dynamic filtering (e.g., `TransactionSpecifications`).
- **Mappers (`util/`):** Static mapper classes (`UserMapper`, `AccountMapper`, `CategoryMapper`, `TransactionMapper`, `RecurringTransactionMapper`, `BudgetMapper`) convert between JPA entities and request/response DTOs.

### 2. Domain Events for Side-Effect Decoupling
Creating, updating, or soft-deleting a transaction publishes a `TransactionChangedEvent(accountId)` via Spring's `ApplicationEventPublisher`. `AccountBalanceEventListener` listens synchronously (`@EventListener`) and invokes `AccountsService.updateAccountBalance(accountId)` to recalculate `accounts.current_balance` from `initial_balance` plus active transactions.

### 3. Stateless Authentication with Rotating Refresh Tokens
Access tokens are stateless HMAC-SHA JWTs (`JwtUtils`). Refresh tokens are persisted in the `refresh_tokens` table with device metadata (`device_name`, `user_agent`, `ip_address`), allowing multi-device session listing and selective revocation while rotating tokens on every refresh.

### 4. End-to-End Arbitrary-Precision Money
Monetary values use `BigDecimal` (`NUMERIC(18, 2)` in PostgreSQL for accounts, transactions, and budgets) across entities, DTOs, and JSON on the backend, paired with `decimal.js` (`frontend/src/lib/money.ts`) on the frontend to prevent IEEE-754 floating-point rounding errors.

---

## Related Documentation

- [Component Diagram](./component-diagram.md)
- [Database Schema](./database-schema.md)
- [ADR 0001: Monorepo and Modular Monolith](../adr/0001-monorepo-modular-monolith.md)
- [ADR 0003: Domain Events for Account Balance Synchronization](../adr/0003-event-driven-balance-sync.md)
