# Valence — Documentation

Welcome to the technical documentation for **Valence**, a full-stack monorepo application built with **Spring Boot 4.2 (Java 21)**, **React 19 (TypeScript)**, **React Native / Expo SDK 58 (`mobile/`)**, and **PostgreSQL 16**.

---

## Project Overview

The project provides a REST API (`/api/v1`) for managing financial accounts, hierarchical income/expense categories, transactions with dynamic filtering, budgets with threshold alerts, and spending analytics, paired with a React 19 + TypeScript SPA web frontend and a React Native (Expo) mobile app.

- **Implemented:** Backend REST API (Auth, Sessions, Users & Avatar Upload, Accounts, SePay Bank Sync & Webhooks, Categories & Per-User Default Hiding, Transactions, Recurring Transactions, Budgets, Analytics, Admin), JWT access + refresh token rotation, Caffeine `UserDetails` caching, Bucket4j rate limiting, CORS policy (`SecurityConfig.java`), event-driven account balance recalculation, Flyway SQL migrations (`V1__baseline.sql`, `ddl-auto: validate`), Spring Boot Actuator health probes (`/actuator/health`), full React 19 + TypeScript Web Frontend (EN/VI i18n, Auth, Dashboard & Analytics, Transactions, Budgets, Accounts & SePay Bank Sync, Categories, Settings & Avatar Upload, Admin Console — 155 unit tests), React Native + Expo SDK 58 Mobile App (`mobile/` — EN/VI i18n, Avatar picker, Auth, Dashboard & Analytics, Transactions, Accounts & SePay Bank Sync, Categories, Budgets & Alerts, Recurring Transactions, Settings & Sessions, `eas.json` build profiles & `expo-updates` OTA — 180 unit tests), Backend test suite (597 active tests across 30 files), GitHub Actions CI/CD & Security workflows (`ci.yml` with GHCR + auto-rollback + PR previews + EAS OTA, `security.yml` with Gitleaks/Trivy/CodeQL, `release-please.yml`, `dependabot.yml`), and production deployment (Cloudflare Workers frontend at `https://valenceapp.dev` + Oracle Cloud ARM Docker Compose / Nginx + Certbot SSL backend at `https://api.valenceapp.dev`).
- **Planned:** Receipt upload & OCR processing (entity/enum exist in the data model; service/controller not yet implemented), scheduled auto-execution & web frontend UI for recurring transactions, forgot/reset password & email verification, Redis distributed caching/rate limiting, Prometheus/Grafana metrics, Testcontainers, and AI assistant features.

---

## Recommended Reading Order for New Developers

1. **[Local Setup Guide](./guides/local-setup.md)** — Prerequisites and how to run PostgreSQL, backend, and frontend locally.
2. **[Environment Variables](./guides/environment-variables.md)** — Required and optional configuration variables.
3. **[System Overview](./architecture/system-overview.md)** — High-level architecture, monorepo layout, and request/data flows.
4. **[Component Diagram](./architecture/component-diagram.md)** — Backend and frontend module responsibilities.
5. **[Database Schema](./architecture/database-schema.md)** — Entities, relationships, constraints, decimal precision, and schema management.
6. **[Authentication Flow](./api/authentication-flow.md)** & **[Workflows and Conventions](./api/workflows-and-conventions.md)** — Auth lifecycle, Swagger/OpenAPI, and core business flows.
7. **[Coding Conventions](./guides/coding-conventions.md)** & **[Testing Guide](./guides/testing.md)** — Engineering standards and test suite execution.

---

## Documentation Sections

### Architecture
- [System Overview](./architecture/system-overview.md) — Monorepo/monolith design, system context diagram, and layer responsibilities.
- [Component Diagram](./architecture/component-diagram.md) — Detailed backend/frontend component diagram and module breakdown.
- [Database Schema](./architecture/database-schema.md) — Complete ER diagram, table definitions, precision/scale, soft-delete, and schema management notes.
- *Reference summaries:* [architecture.md](./reference/architecture.md) · [database.md](./reference/database.md) · [optimization.md](./reference/optimization.md)

### Architecture Decision Records (ADRs)
> **Note:** The ADRs below are **reconstructed decisions** inferred from the current codebase and existing repository documentation rather than contemporaneous decision logs.
- [ADR 0001: Monorepo and Modular Monolith](./adr/0001-monorepo-modular-monolith.md)
- [ADR 0002: Stateless JWT with Database-Backed Refresh Token Rotation](./adr/0002-jwt-stateless-with-refresh-rotation.md)
- [ADR 0003: Domain Events for Account Balance Synchronization](./adr/0003-event-driven-balance-sync.md)
- [ADR 0004: End-to-End Arbitrary-Precision Decimal Arithmetic](./adr/0004-end-to-end-decimal-precision.md)

### API
- [Authentication Flow](./api/authentication-flow.md) — Login, JWT validation, refresh token rotation, and session revocation.
- [Error Handling](./api/error-handling.md) — `GlobalExceptionHandler`, `ApiException` payload, validation errors, and HTTP status mapping.
- [Workflows & Conventions](./api/workflows-and-conventions.md) — `/api/v1` versioning, Swagger/OpenAPI usage, and transaction balance-sync sequence.
- *Endpoint catalog & phase status:* [api.md](./reference/api.md)

### Developer Guides
- [Local Setup](./guides/local-setup.md) — Running with Docker Compose or local Maven + Vite.
- [Environment Variables](./guides/environment-variables.md) — Backend and frontend environment variables and defaults.
- [Testing](./guides/testing.md) — Unit, MockMvc, and integration test suites and frontend checks.
- [Coding Conventions](./guides/coding-conventions.md) — Backend/frontend rules, DTO boundaries, money handling, and soft-delete patterns.

### Deployment & Security
- [Docker & Infrastructure](./deployment/docker-and-infrastructure.md) — Current Docker/Compose setup, Oracle Cloud ARM + Nginx/Certbot + Cloudflare Workers production deployment, health checks, and hardening recommendations.
- [Security Overview](./security/security-overview.md) — Security controls matrix (Implemented / Partially Implemented / Not Implemented / Limitations).

### Roadmap
- [Roadmap](./reference/roadmap.md) — Current implementation status across Phases 1–7, distinguishing backend API availability from frontend/mobile UI status.
