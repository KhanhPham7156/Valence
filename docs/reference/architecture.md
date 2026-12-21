# Architecture

> For the complete architectural overview, Mermaid diagrams, and package-level component breakdown, see [`docs/architecture/system-overview.md`](../architecture/system-overview.md) and [`docs/architecture/component-diagram.md`](../architecture/component-diagram.md).

## Repository Layout (Monorepo)

```text
Finance-Tracker/
├── .github/workflows/  # GitHub Actions CI/CD (ci.yml, security.yml, release-please.yml)
├── backend/            # Spring Boot 4.2 REST API (/api/v1) + Flyway + Dockerfile
├── frontend/           # React 19 + TypeScript + Vite SPA + wrangler.jsonc
├── mobile/             # React Native + Expo SDK 58 mobile app + eas.json
├── docs/               # Architecture, API, database, deployment, roadmap docs
└── docker-compose.yml  # Stack orchestration (PostgreSQL 16 + Backend)
```

## High-Level System Flow

```text
Browser (React SPA) / Mobile (Expo App)
  ↓  HTTP / JSON (/api/v1, JWT Bearer + Refresh Rotation)
Spring Boot 4.2 Backend (backend/)  ◀── SePay Webhooks & API v2
  ↓  Spring Data JPA + Flyway
PostgreSQL 16
```

---

## Backend Architecture (`backend/`)

### Pattern

Monolithic Layered Architecture with internal domain events for decoupled side effects.

```text
Controller
  ↓
Service  ──(domain events)──▶  Event Listener
  ↓
Repository
  ↓
Database
```

### Layer Responsibilities

**Controller**
- Validates incoming requests (via DTO + bean validation).
- Delegates to a service — never contains business logic.
- Maps service results/exceptions to HTTP responses (`ResponseEntity`).

**Service**
- Owns all business logic and orchestration.
- Coordinates multiple repositories when a use case spans entities.
- Publishes domain events (e.g. `TransactionChangedEvent` → `AccountBalanceEventListener`) to keep side effects such as account balance recalculation decoupled.
- Mutating methods are `@Transactional` so partial writes never persist on failure.

**Repository**
- Spring Data JPA interfaces only — no custom business logic.
- Custom queries and dynamic filters (e.g. JPA `Specification`) go here, not in the service layer.

**Database**
- PostgreSQL. Schema managed via migrations (see `docs/reference/database.md`).

---

## Frontend Architecture (`frontend/`)

### Pattern

Feature-based Single Page Application (SPA) built with React 19, TypeScript, Vite, and Tailwind CSS v4.

```text
frontend/src/
├── app/          # Root App, TanStack Query provider, React Router config
├── components/   # Shared layout (AppLayout, ProtectedRoute) & UI primitives
├── features/     # Domain modules (auth, dashboard, transactions, accounts, bank-sync, budgets, categories, settings, admin)
├── i18n/         # English & Vietnamese localization dictionaries
├── lib/          # Axios API client (JWT + 401 refresh), decimal.js money utils, avatar utils, cn()
├── stores/       # Lightweight client state (Zustand authStore, themeStore, languageStore, toastStore)
└── types/        # Shared API error, pagination, and money types
```

### Key Conventions
- **Server state:** Managed with TanStack Query + Axios (`lib/api-client.ts`) against `/api/v1`.
- **Authentication:** `ProtectedRoute` guards authenticated views; Axios interceptors attach `Authorization: Bearer <token>` and handle `401` refresh-token rotation automatically.
- **Monetary values:** Handled with `decimal.js` and `Intl.NumberFormat` (`lib/money.ts`) to stay consistent with backend `BigDecimal` precision.
- **Local dev proxy:** Vite dev server (`http://localhost:5173`) proxies `/api/*` requests to the backend (`http://localhost:8080`).

---

## Why Monorepo + Monolith (for now)

Single team, early-stage product — keeping `backend/` and `frontend/` in one monorepo with a monolithic backend keeps local development, API/DTO synchronization, and deployment simple. Revisit splitting services or repositories only if team size, release cadence, or traffic justifies the overhead.

---

## Production Deployment

```text
Browser
  ├─▶ https://valenceapp.dev      (Cloudflare Workers — React SPA static assets, frontend/wrangler.jsonc)
  └─▶ https://api.valenceapp.dev  (Nginx reverse proxy + Certbot SSL → Spring Boot :8080 + PostgreSQL in Docker Compose on Oracle Cloud ARM)
```

- **Frontend:** Deployed as static assets on Cloudflare Workers (`frontend/wrangler.jsonc`, with `workers_dev: false`, `preview_urls: false`, and SPA fallback), with `VITE_API_BASE_URL` pointing to `https://api.valenceapp.dev/api/v1`.
- **Backend & DB:** Running on an Oracle Cloud ARM (`arm64`) instance via `docker-compose.yml` (`postgres:16-alpine` + `eclipse-temurin:21-jre-alpine`, multi-arch native `arm64` build), fronted by Nginx with Let's Encrypt SSL (`certbot`) and CORS configured in `SecurityConfig.java` for `https://valenceapp.dev` and `http://localhost:5173`.
