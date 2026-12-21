<div align="center">

# Valence

**A modern, full-stack personal finance management monorepo built with Spring Boot 4.2, React 19, React Native (Expo SDK 58), TypeScript, and PostgreSQL 16.**

Track financial accounts, sync Vietnamese bank transactions via SePay, categorize income and expenses, monitor budgets in real time, and manage multi-device sessions with precision arithmetic end-to-end.

[![Java](https://img.shields.io/badge/Java-21-ED8B00?style=flat-square)](https://openjdk.org/)
[![Spring Boot](https://img.shields.io/badge/Spring_Boot-4.2-6DB33F?style=flat-square)](https://spring.io/projects/spring-boot)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square)](https://react.dev/)
[![Expo](https://img.shields.io/badge/Expo_SDK-58-000020?style=flat-square)](https://expo.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square)](https://www.postgresql.org/)
[![Backend Tests](https://img.shields.io/badge/Backend_Tests-597_Passing-2EA44F?style=flat-square)](#testing)
[![Frontend Tests](https://img.shields.io/badge/Frontend_Tests-155_Passing-2EA44F?style=flat-square)](#testing)
[![Mobile Tests](https://img.shields.io/badge/Mobile_Tests-180_Passing-2EA44F?style=flat-square)](#testing)

[Features](#key-features) |
[Architecture](#architecture) |
[Tech Stack](#tech-stack) |
[Quick Start](#quick-start) |
[API Overview](#api-overview) |
[Testing](#testing) |
[Roadmap](#roadmap)

</div>

---

## Key Features

- **Stateless Auth & Session Management** — JWT access tokens paired with rotating refresh tokens, multi-device session tracking (`GET/DELETE /api/v1/auth/sessions`), BCrypt password hashing, and role-based access control (`ROLE_USER`, `ROLE_ADMIN`).
- **Production-Ready API Protection & Observability** — Token-bucket rate limiting via **Bucket4j**, CORS policy (`SecurityConfig`), centralized error responses via `GlobalExceptionHandler`, strict Bean Validation, **Spring Boot Actuator** health probes (`/actuator/health`), **Caffeine** user-details caching, **Flyway** SQL migrations, and interactive **OpenAPI / Swagger UI** documentation.
- **Multi-Account Management & Event-Driven Balance Sync** — Supports `CASH`, `BANK`, `E_WALLET`, and `CREDIT_CARD` accounts. Creating, updating, or soft-deleting a transaction publishes a `TransactionChangedEvent` that automatically recalculates the account's current balance.
- **SePay Personal Bank Sync & Webhooks** — Real-time bank transaction ingestion via `POST /api/v1/webhooks/sepay` (constant-time HMAC-SHA256 with timestamp replay protection or API Key), bank account mappings (`/api/v1/bank-mappings`), balance discrepancy reconciliation, and SePay API v2 manual backfill sync.
- **Hierarchical Categories & Per-User Hiding** — Flat and nested 2-level category trees (`INCOME` / `EXPENSE`), pre-seeded system defaults that users can hide for their own account (`user_hidden_categories`), custom user categories, and cascading soft-delete/restore.
- **Transactions & Recurring Schedules** — Full CRUD with JPA `Specification` queries (date ranges, account/category filters, min/max amount bounds, keyword search, sorting, pagination), formula-safe CSV export on the web frontend, and weekly/monthly recurring transaction schedule CRUD (`/api/v1/recurring-transactions`).
- **Real-Time Budget Tracking & Alerts** — Configurable `DAILY`, `WEEKLY`, `MONTHLY`, and `YEARLY` spending limits with overlap protection, live progress metrics (`spent`, `remaining`, `spentPercentage`, `daysRemaining`, `isOverBudget`), and threshold/overspending alerts (`>= 80%` warning, `> 100%` exceeded).
- **Dashboard Analytics, Profile Avatars, i18n & Admin Console** — 5-endpoint analytics suite (summary, category breakdown, balance history, top categories, period-over-period comparison), validated avatar photo upload & serving, English & Vietnamese (`en`/`vi`) localization synced with user profile across web and mobile, Light/Dark theme support, and a dedicated `ROLE_ADMIN` management console.
- **Web SPA & Mobile App** — React 19 + TypeScript web frontend (`frontend/`) deployed on Cloudflare Workers, plus a full React Native / Expo SDK 58 mobile app (`mobile/`) with EAS builds and automated OTA updates (`expo-updates`).
- **Exact Monetary Precision** — Zero floating-point rounding errors: `BigDecimal` end-to-end across JPA entities, DTOs, and JSON on the backend; `decimal.js` and `Intl.NumberFormat` on both web and mobile frontends.

---

## Architecture

```mermaid
flowchart LR
    subgraph Clients ["Clients"]
        WEB["Web SPA (React 19 + Vite)<br/>Cloudflare Workers"]
        MOB["Mobile App (Expo SDK 58)<br/>iOS & Android"]
    end

    subgraph Backend ["Backend (Spring Boot 4.2)"]
        FILTERS["Security & Rate Limit<br/>(JWT Filter + Bucket4j)"]
        CTRL["REST Controllers<br/>(/api/v1/**)"]
        SVC["Service Layer<br/>(@Transactional Business Logic)"]
        EVT["Domain Events<br/>(TransactionChangedEvent)"]
        REPO["Spring Data JPA + Flyway<br/>(Repositories + Specifications)"]

        FILTERS --> CTRL --> SVC --> REPO
        SVC -.->|publishes| EVT
        EVT -.->|recalculates balance| SVC
    end

    SEPAY["SePay<br/>(Webhooks + API v2)"]
    DB[("PostgreSQL 16")]

    WEB -->|HTTP / JSON + JWT| FILTERS
    MOB -->|HTTP / JSON + JWT| FILTERS
    SEPAY -->|HMAC Webhook / API v2| FILTERS
    REPO --> DB
```

For deeper layer responsibilities and design decisions, see [`docs/README.md`](./docs/README.md) and [`docs/architecture/system-overview.md`](./docs/architecture/system-overview.md).

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Backend** | Java 21, Spring Boot 4.2, Spring Security, Spring Data JPA, Flyway, Spring Boot Actuator, Caffeine Cache, JJWT `0.13.0`, Bucket4j `8.10.1`, Springdoc OpenAPI `3.3.0`, Lombok |
| **Web Frontend** | React 19, TypeScript 5.8, Vite 6, Tailwind CSS v4, React Router 7, TanStack Query, Axios, Zustand, React Hook Form + Zod, Recharts, `decimal.js`, Lucide Icons |
| **Mobile App** | React Native `0.88`, Expo SDK `58`, Expo Router, TypeScript 6, TanStack Query, Axios, Zustand, React Hook Form + Zod 4, `decimal.js`, `expo-secure-store`, `expo-image-picker`, `expo-updates` |
| **Database** | PostgreSQL 16 (Flyway versioned migrations, `ddl-auto: validate`, soft-deletes, `NUMERIC(18, 2)` monetary columns, indexed `snake_case` schema) |
| **Testing** | JUnit 5, Mockito, Spring MockMvc (`@WebMvcTest` + Spring Security), AssertJ, JaCoCo, Node.js native test runner |
| **DevOps & Security** | Docker (multi-stage Eclipse Temurin 21, `amd64`/`arm64`), Docker Compose, GHCR, GitHub Actions CI/CD (auto-rollback, PR previews, EAS OTA), Gitleaks, Trivy, CodeQL, Dependabot, Release Please, Cloudflare Workers, Oracle Cloud ARM + Nginx & Certbot SSL |

---

## Monorepo Structure

```text
Finance-Tracker/
├── .github/
│   ├── dependabot.yml                # Grouped monthly dependency updates
│   └── workflows/                    # ci.yml, security.yml (Gitleaks/Trivy/CodeQL), release-please.yml
├── backend/                          # Spring Boot 4.2 REST API
│   ├── src/main/java/com/khanhpham/financetracker/
│   │   ├── config/                   # SecurityConfig (CORS), OpenApiConfig, RateLimitConfig, SepayProperties, DataLoader
│   │   ├── controller/               # Thin REST controllers (/api/v1/**)
│   │   ├── dto/                      # Request & Response DTOs (never expose entities)
│   │   ├── event/                    # TransactionChangedEvent & AccountBalanceEventListener
│   │   ├── exception/                # Custom exceptions & GlobalExceptionHandler
│   │   ├── model/                    # JPA entities (10 tables) & domain enums
│   │   ├── repository/               # Spring Data JPA repositories & Specifications
│   │   ├── security/                 # JWT utils, filters, UserDetails (Caffeine-cached), RateLimitingFilter
│   │   ├── service/                  # Service interfaces & @Transactional implementations (incl. SePay & Avatar storage)
│   │   └── util/                     # Entity <-> DTO mappers & seed data
│   ├── src/main/resources/db/migration/ # Flyway SQL migrations (V1__baseline.sql, ...)
│   ├── src/test/                     # 597 active unit, MockMvc & integration tests (30 files, 1 @Disabled)
│   └── Dockerfile                    # Multi-stage Java 21 container build (amd64/arm64)
├── frontend/                         # React 19 + TypeScript + Vite SPA
│   ├── wrangler.jsonc                # Cloudflare Workers static assets deployment config
│   └── src/
│       ├── app/                      # Root App, TanStack Query provider, Router
│       ├── components/               # Shared layout & UI primitives
│       ├── features/                 # Domain modules (auth, dashboard, transactions, accounts, bank-sync, budgets, categories, settings, admin)
│       ├── i18n/                     # English & Vietnamese localization dictionaries
│       ├── lib/                      # api-client.ts (JWT refresh), money.ts (decimal.js), avatar.ts, cn.ts
│       ├── stores/                   # Zustand stores (authStore, themeStore, languageStore, toastStore)
│       └── types/                    # Shared API & money types
├── mobile/                           # React Native + Expo SDK 58 mobile app (iOS & Android)
│   ├── app/                          # Expo Router file-based navigation
│   ├── eas.json                      # EAS Build & OTA update profiles
│   └── src/                          # Features, i18n, SecureStore auth, decimal.js, 180 unit tests
├── docs/                             # Architecture, Database, API, Deployment, Security & Roadmap docs
├── docker-compose.yml                # PostgreSQL 16 + Backend API stack
└── AGENTS.md                         # Project conventions & engineering rules
```

---

## Quick Start

### Prerequisites

- **Docker & Docker Compose** (recommended for fastest startup), or
- **Java 21+**, **Maven** (wrapper included), **Node.js 22+**, and **PostgreSQL 16** for local development.

### Option 1: Run Backend + PostgreSQL with Docker Compose

```bash
# Start PostgreSQL 16 and the Spring Boot API
docker compose up -d --build

# Check service status
docker compose ps
```

- **API Base URL:** `http://localhost:8080/api/v1`
- **Health Probe:** `http://localhost:8080/actuator/health`
- **Swagger UI:** `http://localhost:8080/swagger-ui.html`

### Option 2: Run Locally (Backend + Web Frontend + Mobile)

```bash
# 1. Start PostgreSQL (via Docker or local installation)
docker compose up -d postgres

# 2. Run Spring Boot backend (port 8080; Flyway runs migrations automatically)
cd backend
./mvnw spring-boot:run          # Linux / macOS
.\mvnw.cmd spring-boot:run      # Windows

# 3. Run React web frontend (port 5173, proxies /api/v1 -> localhost:8080)
cd ../frontend
npm install
npm run dev

# 4. (Optional) Run Expo mobile app
cd ../mobile
npm install
npm start
```

### Key Environment Variables

| Variable | Default | Description |
|---|---|---|
| `DB_URL` | `jdbc:postgresql://localhost:5432/finance_tracker` | PostgreSQL JDBC connection URL |
| `DB_USERNAME` | `postgres` | Database username |
| `DB_PASSWORD` | `postgres` | Database password |
| `JWT_SECRET` | _(dev fallback in Compose)_ | 256-bit secret key for signing JWTs (**override in production**) |
| `JWT_EXPIRATION` | `900000` | Access token lifetime in milliseconds (15 min) |
| `FLYWAY_ENABLED` | `true` | Enable Flyway SQL migrations on startup |
| `JPA_DDL_AUTO` | `validate` | Hibernate schema validation mode |
| `AVATAR_UPLOAD_DIR` | `./uploads/avatars` | Directory for uploaded user avatar images |
| `SEPAY_ENABLED` | `false` | Master toggle for SePay webhook ingestion |
| `VITE_API_BASE_URL` | `/api/v1` | Web frontend API base URL (`https://api.valenceapp.dev/api/v1` in prod) |
| `EXPO_PUBLIC_API_BASE_URL` | _(local / prod API URL)_ | Mobile app API base URL |

See [`docs/guides/environment-variables.md`](./docs/guides/environment-variables.md) for the complete reference including SePay and HikariCP tuning variables.

---

## API Overview

All endpoints are prefixed with `/api/v1` and return consistent DTOs and structured error payloads.

| Module | Base Path | Key Capabilities |
|---|---|---|
| **Auth & Sessions** | `/api/v1/auth` | Register, login (username/email), refresh rotation, logout, list & revoke sessions |
| **Users / Profile** | `/api/v1/users` | Get & update profile (incl. `language`), change password, upload/delete/serve avatar images |
| **Accounts** | `/api/v1/accounts` | Full CRUD (`CASH`, `BANK`, `E_WALLET`, `CREDIT_CARD`), soft-delete |
| **SePay Bank Sync** | `/api/v1/bank-mappings`, `/api/v1/webhooks/sepay` | Bank account mapping CRUD, HMAC/API-Key webhook ingestion, balance reconciliation, API v2 manual backfill |
| **Categories** | `/api/v1/categories` | Flat & tree listing (`tree=true`, `type`), custom CRUD, cascade soft-delete, per-user default category hiding |
| **Transactions** | `/api/v1/transactions` | Full CRUD, multi-criteria filtering, search, pagination, automatic balance sync |
| **Recurring Transactions** | `/api/v1/recurring-transactions` | Weekly/monthly recurring transaction schedule CRUD |
| **Budgets** | `/api/v1/budgets` | Active budget listing, CRUD (`DAILY`/`WEEKLY`/`MONTHLY`/`YEARLY`), live progress & threshold alerts |
| **Analytics** | `/api/v1/analytics` | Cash-flow summary, category breakdown (%), balance history, top spending categories & period-over-period comparison |
| **Admin** | `/api/v1/admin` | `ROLE_ADMIN` user lifecycle, cross-user accounts, default categories CRUD & seeding |
| **Operations** | `/actuator/health` | Spring Boot Actuator liveness & readiness health probes |

Full endpoint reference and error contract: [`docs/reference/api.md`](./docs/reference/api.md)

---

## Testing

The monorepo includes **932 automated tests** across all three runtimes:
- **Backend (`backend/`):** **597 active tests** (1 `@Disabled` DB-dependent context test) across **30 test files** (JUnit 5, Mockito, Spring MockMvc, AssertJ, JaCoCo).
- **Web Frontend (`frontend/`):** **155 tests** across **62 suites** (22 test files, Node.js test runner).
- **Mobile (`mobile/`):** **180 tests** across **51 suites** (28 test files, Node.js test runner).

```bash
# Backend tests
mvn -f backend/pom.xml test
mvn -f backend/pom.xml test -Dtest=AuthControllerTest

# Web frontend checks & tests
npm --prefix frontend run typecheck
npm --prefix frontend run lint
npm --prefix frontend test
npm --prefix frontend run build

# Mobile checks & tests
npm --prefix mobile run typecheck
npm --prefix mobile run lint
npm --prefix mobile test
```

See [`docs/guides/testing.md`](./docs/guides/testing.md) for the full test suite breakdown.

---

## Roadmap

| Phase | Scope | Status |
|---|---|---|
| **Phase 1** | Auth, JWT Rotation, Sessions, User Profile, Avatar Upload, EN/VI i18n, RBAC, Rate Limiting | Implemented |
| **Phase 2** | Financial Accounts, SePay Bank Sync & Webhooks, Event-Driven Balance Sync, Categories Tree, Seeding & Per-User Hiding | Implemented |
| **Phase 3** | Transactions CRUD, JPA Specification Filters, Search, Pagination & Recurring Transactions CRUD API | Implemented |
| **Phase 4** | Budgets CRUD, Real-Time Progress & Threshold Alerts | Implemented |
| **Phase 5** | Dashboard Analytics API (`/api/v1/analytics`) & Full React 19 Web Frontend | Implemented |
| **Phase 6** | Docker/GHCR, Flyway Migrations, Spring Actuator Probes, Caffeine Cache, CI/CD Auto-Rollback, Security Scanning (Gitleaks/Trivy/CodeQL) (Implemented); Redis, Prometheus/Grafana, Testcontainers (Planned) | In Progress |
| **Phase 7** | Mobile App (`mobile/`, Expo SDK 58 + EAS OTA) (**Implemented**); Receipt OCR, Bank Email Ingestion, AI Financial Assistant (Planned) | In Progress |

See [`docs/reference/roadmap.md`](./docs/reference/roadmap.md) for the complete milestone checklist.

---

## Documentation

- [`docs/README.md`](./docs/README.md) — **Documentation Index** (recommended starting point)
- [`docs/architecture/system-overview.md`](./docs/architecture/system-overview.md) — System architecture, context diagram & layer responsibilities
- [`docs/architecture/database-schema.md`](./docs/architecture/database-schema.md) — Database ER diagram, schema, Flyway migrations & constraints
- [`docs/api/authentication-flow.md`](./docs/api/authentication-flow.md) & [`docs/reference/api.md`](./docs/reference/api.md) — Auth lifecycle & REST API overview
- [`docs/guides/local-setup.md`](./docs/guides/local-setup.md) — Local setup, environment variables & testing
- [`docs/deployment/docker-and-infrastructure.md`](./docs/deployment/docker-and-infrastructure.md) — Docker, GHCR, Oracle Cloud ARM + Nginx/Certbot, Cloudflare Workers, EAS OTA & CI/CD
- [`docs/security/security-overview.md`](./docs/security/security-overview.md) — Security controls, CI security scanning & limitations
- [`docs/reference/roadmap.md`](./docs/reference/roadmap.md) — Feature milestones & current implementation status

---

<div align="center">

Maintained by [KhanhPham7156](https://github.com/KhanhPham7156)

</div>
