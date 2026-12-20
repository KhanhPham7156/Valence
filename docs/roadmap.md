# Roadmap — Valence

Single-source-of-truth roadmap for the monorepo (`backend/` Spring Boot 4.x + `frontend/` React 19 / TypeScript / Vite + `mobile/` React Native / Expo SDK 58).

> **Note for agents:** Items marked `[ ]` are **not implemented yet** — do not scaffold them unless explicitly asked.

---

## Current Status

- **Implemented (Backend & Core Infrastructure):** Auth & Sessions, User Profile, RBAC, CORS (`https://valenceapp.dev`, `http://localhost:5173`) & Rate Limiting, Accounts CRUD, SePay Personal Bank Sync (Webhook HMAC-SHA256 / API Key ingestion, Bank Account Mappings CRUD, Balance Reconciliation, & API v2 Manual Sync), Categories CRUD & Tree, Transactions Full CRUD + Filter/Search/Pagination, Recurring Transactions CRUD (`WEEKLY`/`MONTHLY` schedules), Budgets CRUD, Progress & Alerts, Dashboard Analytics API (`/api/v1/analytics`: `summary`, `categories`, `balance-history`, `top-categories`, `comparison`), Event-driven Balance Sync, GitHub Actions CI (`.github/workflows/ci.yml`), and production deployment (Cloudflare Workers `frontend/wrangler.jsonc` at `https://valenceapp.dev` + Oracle Cloud ARM Docker Compose / Nginx + Certbot SSL at `https://api.valenceapp.dev`).
- **Implemented (Web Frontend):** Full React 19 + TypeScript SPA wired to `/api/v1` — Design tokens & Light/Dark theme, accessible UI primitives, Auth flow (Login, Register, Logout, auto-refresh session), Dashboard & 5-endpoint Analytics, Transactions Ledger (filters, search, pagination, modal, formula-safe CSV export), Budgets & Alerts, Accounts (with SePay Bank Sync mappings, balance discrepancy reconciliation & manual sync) & Categories management, User Settings & Active Sessions, and Admin Console (`ROLE_ADMIN`).
- **Implemented (Mobile App):** Full React Native + Expo SDK 58 app (`mobile/`) wired to `/api/v1` — Design tokens & Light/Dark `themeStore`, `decimal.js` money helpers, `expo-secure-store` + `apiClient` single-flight JWT refresh, Auth & Route Guards, Dashboard Overview & 5-endpoint Analytics, Transactions Ledger (filters, search, infinite pagination, create/edit/delete), Accounts (with SePay Bank Sync mappings, balance discrepancy reconciliation & manual sync) & Categories management, Budgets (progress tracking, threshold alerts, duplicate handling), Recurring Transactions (`WEEKLY`/`MONTHLY` schedules), Settings Hub (profile, change password, active sessions, theme, sign out), EAS Build & OTA Updates (`expo-updates` via `deploy-mobile-ota` CI/CD job, `useAppUpdate` in-app update prompt, and `runtimeVersion: appVersion` native rebuild boundary), GitHub Actions CI `mobile` job, and automated unit test suite (`npm --prefix mobile run test`).
- **Planned:** Receipt Upload & OCR pipeline (`Receipts` entity, `OCRStatus` enum, and `ReceiptsRepository` exist in the data layer; service/controller not implemented), Recurring Transactions scheduled auto-execution & web frontend UI, Forgot/Reset password & Email verification, Redis caching, Testcontainers, Observability, automated CD pipeline, optional Frontend Dockerfile, Automation/AI.

---

## Phase 1 — Auth, Security & User Profile (Core)
- [x] Register, Login (username/email), Logout, JWT Access + Refresh Token Rotation
- [x] Active sessions management (`GET /api/v1/auth/sessions`, `DELETE /api/v1/auth/sessions/{id}`)
- [x] User profile (`GET/PATCH /api/v1/users/me`) & change password
- [x] RBAC (`USER`, `ADMIN`) with `@PreAuthorize` & Admin user management
- [x] API Rate Limiting (Bucket4j), `GlobalExceptionHandler`, Swagger/OpenAPI
- [ ] Forgot / Reset password via email
- [ ] Email verification (`email_verified`)

---

## Phase 2 — Financial Accounts & Categories (Core)
- [x] Accounts full CRUD (`CASH`, `BANK`, `E_WALLET`, `CREDIT_CARD`), soft-delete & admin restore
- [x] SePay Personal Bank Integration (`POST /api/v1/webhooks/sepay`, `/api/v1/bank-mappings/**`, balance reconciliation, API v2 manual backfill, Web & Mobile UI)
- [x] Event-driven balance sync (`TransactionChangedEvent` → `AccountBalanceEventListener`)
- [x] Categories full CRUD, flat & tree hierarchy (`parent_category_id`), cascade soft-delete
- [x] Default system categories seeding (`DefaultCategoryDataLoader`) & Admin Categories CRUD

---

## Phase 3 — Transactions (Core)
- [x] Full CRUD (`POST`, `GET`, `GET /{id}`, `PUT /{id}`, `DELETE /{id}` soft-delete)
- [x] Advanced filtering, search & pagination via JPA `Specification` (`startDate`, `endDate`, `accountId`, `categoryId`, `type`, `minAmount`, `maxAmount`, `search`)
- [x] Automatic account balance recalculation on create / update / delete
- [x] Recurring transactions (weekly/monthly schedules CRUD API)
- [ ] Recurring transactions scheduled auto-execution & frontend UI
- [ ] Tags & backend CSV/Excel import-export *(client-side formula-safe CSV export is implemented on the frontend)*

---

## Phase 4 — Budgets & Alerts (Core)
- [x] Budgets full CRUD (`DAILY`, `WEEKLY`, `MONTHLY`, `YEARLY`), duplicate active budget guard
- [x] Budget progress calculation (`GET /api/v1/budgets/{id}/progress`: spent, remaining, `%`, days left)
- [x] Budget threshold alerts (`>= 80%` warning, `> 100%` exceeded via `GET /api/v1/budgets/alerts`)

---

## Phase 5 — Dashboard Analytics & Web Frontend (Completed)
- [x] **Analytics API (`/api/v1/analytics`):**
  - [x] `GET /summary` — total income, expense, net cash flow, savings rate by period
  - [x] `GET /categories` — spending/income breakdown (%) for pie/donut chart
  - [x] `GET /balance-history` — net worth / account balance over time for line chart
  - [x] `GET /top-categories` & `GET /comparison` (this month vs last month)
- [x] **Web Frontend (`frontend/`):**
  - [x] Monorepo setup & Vite + React 19 + TypeScript + Tailwind CSS v4 + TanStack Query + Axios JWT refresh + Zustand + `decimal.js` + Recharts
  - [x] Design tokens (`tokens.css` → Tailwind CSS v4 `@theme inline`), typography (`IBM Plex Sans` + `IBM Plex Mono`), and Light/Dark `themeStore` (10 unit tests)
  - [x] Shared accessible UI primitives (`Button`, `Card`, `Badge`, `Input`, `Select`, `Pagination`, `Modal` with focus trap & `dirtyGuard`, decoupled `Toast`/`toastStore`, `EmptyState`, `Skeleton` — 9 unit tests)
  - [x] Auth flow (Login, Register, Logout, auto-refresh session)
  - [x] Accounts & Categories management pages (8 accounts tests, 12 categories tests)
  - [x] Transactions list (filters, search, pagination) + Create/Edit/Delete modal (6 unit tests, formula-safe CSV export)
  - [x] Budgets management & progress bars (14 unit tests)
  - [x] Dashboard overview & interactive charts (5/5 analytics endpoints)
  - [x] Settings (profile, password, active sessions — 16 unit tests) & Admin Console (7 unit tests)

---

## Phase 6 — Hardening, Caching & DevOps
- [x] `backend/Dockerfile` (multi-stage Temurin 21, `amd64`/`arm64`) & `docker-compose.yml` (`postgres` + `app`)
- [x] Production deployment: Cloudflare Workers frontend (`frontend/wrangler.jsonc` → `https://valenceapp.dev`) & Oracle Cloud ARM (`arm64`) backend with Docker Compose + Nginx + Certbot SSL (`https://api.valenceapp.dev`)
- [x] CORS policy configured in `SecurityConfig.java` (`https://valenceapp.dev`, `http://localhost:5173`)
- [x] Backend test base (JUnit 5 + Mockito — 576 active tests passing across Auth, Users, Accounts, SePay Bank Sync, Categories, Transactions, Recurring Transactions, Budgets, Analytics, Admin & Balance sync; 1 DB-dependent context test disabled)
- [x] Frontend unit test suite (Node test runner — 134 tests across 53 suites passing)
- [x] GitHub Actions CI/CD (`.github/workflows/ci.yml` — Backend Maven tests + `deploy-backend`, Frontend ESLint/unit tests/build + `deploy-frontend`, and Mobile typecheck/lint/unit tests + `deploy-mobile-ota` EAS OTA publish)
- [ ] Frontend `Dockerfile` (Nginx) + full-stack `docker-compose.yml` *(optional; production frontend uses Cloudflare Workers)*
- [ ] Unit & integration tests expansion (Testcontainers for PostgreSQL)
- [ ] Redis caching (dashboard summary, category tree) & distributed rate limiting / lock
- [ ] Scheduled jobs (execute due recurring transactions, clean expired refresh tokens, periodic summaries)
- [ ] Security hardening (secure headers, account lockout, audit logs)
- [ ] Observability (Spring Actuator, Prometheus, Grafana) & automated CD pipeline

---

## Phase 7 — Automation, AI & Mobile (Long-Term / Optional)
- [ ] **Receipt Upload & OCR:** MinIO/S3 storage + OCR pipeline (`Receipts` entity & `OCRStatus` already in DB)
- [ ] **Email Transaction Ingestion:** Gmail/Graph API + bank email parsers + idempotency + Kafka
- [ ] **ML Insights:** Auto-categorization, spending forecasting, anomaly detection
- [ ] **AI Financial Assistant:** Spring AI with Tool Calling (no hallucination) + RAG (`pgvector`)
- [x] **Mobile App (`mobile/`):** React Native + Expo SDK 58 app reusing `/api/v1` (`docs/mobile_plan.md` Tasks 0–11 complete; `mobile/eas.json` & `expo-updates` OTA configured with `useAppUpdate` in-app prompt, `runtimeVersion: appVersion` native rebuild boundary, and `deploy-mobile-ota` CI/CD job; automated unit test suite passing via `npm --prefix mobile run test`)
