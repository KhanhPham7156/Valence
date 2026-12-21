# AGENTS.md

## Project Overview

**Project Name:** Valence

A full-stack monorepo web application (Spring Boot backend + React/TypeScript
frontend) for personal finance management — tracking accounts, income/expenses,
categories, budgets, spending analysis, and (future) AI-based receipt OCR.

---

## Tech Stack

* **Backend (`backend/`):** Java 21, Spring Boot 4.x, Spring Security + JWT,
  Spring Data JPA, PostgreSQL, Docker, Swagger/OpenAPI, JUnit 5 + Mockito.
* **Frontend (`frontend/`):** React 19, TypeScript, Vite, Tailwind CSS v4,
  React Router, TanStack Query, Axios, Zustand, React Hook Form + Zod,
  Recharts, `decimal.js`.
* **Future:** Redis, AWS, OpenAI API.

---

## Setup & Commands

Monorepo layout: `backend/` (Spring Boot / Maven) and `frontend/` (React / Vite).

```bash
# Backend (run from backend/ or with -f backend/pom.xml)
mvn -f backend/pom.xml clean install              # build
mvn -f backend/pom.xml spring-boot:run            # run locally
mvn -f backend/pom.xml test                       # run all tests
mvn -f backend/pom.xml test -Dtest=ClassName      # run one test class

# Frontend (React + TypeScript + Vite)
npm --prefix frontend run dev                     # run dev server (http://localhost:5173)
npm --prefix frontend run build                   # typecheck + production build
npm --prefix frontend run lint                    # run ESLint

# Full stack (from repo root)
docker compose up -d                              # run app + Postgres
```

Env vars: `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`,
`JWT_EXPIRATION` (see `.env.example`, `frontend/.env.example`).

---

## Architecture

* **Backend:** `Controller → Service → Repository → Database` (with domain
  events for decoupled side effects such as account balance recalculation).
  Controllers stay thin; all business logic lives in the service layer.
* **Frontend:** Feature-based SPA calling `/api/v1` via Vite dev proxy
  (`http://localhost:5173` → `http://localhost:8080`).

Details: `docs/reference/architecture.md`.

---

## Project Structure

### Backend (`backend/src/main/java/com/khanhpham/financetracker`)

```text
com.khanhpham.financetracker
├── config        ├── exception     ├── security
├── controller    ├── model         ├── service
├── dto           │   └── enums     │   └── impl
│   ├── request   ├── repository    └── util
│   └── response  └── event
│                     └── listener
```

### Frontend (`frontend/src`)

```text
frontend/src
├── app/          # Root App, TanStack Query provider, React Router
├── components/   # Shared layout (AppLayout, ProtectedRoute) & UI primitives
├── features/     # Domain modules (auth, dashboard, transactions, accounts, budgets, categories, settings)
├── lib/          # api-client.ts (JWT + 401 refresh), money.ts (decimal.js), cn.ts
├── stores/       # Zustand stores (authStore)
└── types/        # Shared API error, pagination, and money types
```

---

## Coding Rules

### Backend
* **Model:** `@Entity`/`@Table`, `IDENTITY` PK, `LocalDateTime` timestamps,
  `BigDecimal` for money — never `double`/`float`.
* **Controller:** return `ResponseEntity`, use DTOs only, never call
  repositories directly.
* **Service:** owns business logic, mutating methods are `@Transactional`.
* **Repository:** data access only, no business logic.

### Frontend
* **API calls:** Always go through `src/lib/api-client.ts` (never raw `axios`
  or `fetch` directly) so JWT Bearer headers and `401` refresh rotation apply.
* **Money:** Never do arithmetic on monetary values with raw JS `number`; use
  `decimal.js` and helpers in `src/lib/money.ts`.
* **Structure:** Keep domain code inside `src/features/<domain>/` and shared
  primitives in `src/components/`.

---

## Database

Tables: `users`, `accounts`, `transactions`, `categories`, `budgets`,
`receipts`, `refresh_tokens`. Columns: `snake_case`. Full schema:
`docs/reference/database.md`.

---

## API

Base URL: `/api/v1` (e.g. `POST /api/v1/transactions`). Full endpoint list:
`docs/reference/api.md`.

---

## Error Handling / Security / Logging

* Global handler: `GlobalExceptionHandler` — never leak raw stack traces.
* Auth: JWT access + refresh token (rotation), passwords via `BCryptPasswordEncoder`.
* Logging: SLF4J only — never `System.out.println()`.

---

## Non-Obvious Constraints

* Do not modify an already-applied DB migration — always add a new one.
* Do not add a new dependency without confirming first.
* Never expose JPA entities directly in API responses — always map to a DTO.
* Don't change the `/api/v1` prefix or existing endpoint signatures silently.
* Money stays `BigDecimal` end-to-end on the backend (including DTOs and JSON)
  and uses `decimal.js` / `Intl.NumberFormat` on the frontend.
* Keep meaningful unit and integration tests in `backend/src/test/` (and frontend tests) committed on `main` for regression testing and CI/CD; only remove throwaway scratch/debug test files.
* Outside of `/superpowers-cycle`, never run `git add .` and `git commit` automatically without explicit user permission — leave changes uncommitted for user review. Inside `/superpowers-cycle`, automatically update progress in `docs/`, commit intended changes on the feature branch, push to `origin` (without creating a PR), and remove the temporary worktree after pushing.
* Whenever `/teamwork` is used for feature implementation, the coordinator must follow the full 7-phase `/superpowers-cycle` workflow (`.agents/workflows/superpowers-cycle.md`) in **FULL AUTONOMY** mode: **skip interactive interviews, clarifying Q&A, and routine phase approvals** (infer minor ambiguities from existing repo conventions, document assumptions in the design spec, and only interrupt for genuine blockers). Only the coordinator manages the feature branch, isolated worktree, `docs/` updates, commit, push (without creating a PR), and worktree cleanup, while workers execute assigned independent tasks in parallel using TDD (`RED-GREEN-REFACTOR`) without modifying overlapping files.
* Always check `graphify-out/` and use the `graphify` skill (`~/.gemini/config/skills/graphify/SKILL.md`) to query codebase structure and relationships before exploring or reading source files directly (including inside workflows like `/superpowers-cycle`).
* OCR/AI features are not implemented — don't scaffold them unless asked
  (see `docs/reference/roadmap.md`).

---

## Reference Docs

* `docs/reference/architecture.md` — layer responsibilities, design rationale
* `docs/reference/database.md` — full schema, migration conventions
* `docs/reference/api.md` — full endpoint list, request/response conventions
* `docs/reference/roadmap.md` — planned/future features
* Global skills: `~/.gemini/config/skills/`
* Project-specific skills (if any): `.agents/skills/`

---

## Development Principles

Keep controllers thin. Prefer composition over inheritance. Maintainability
over premature optimization.
