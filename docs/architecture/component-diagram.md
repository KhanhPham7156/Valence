# Component Diagram

This document maps the runtime components inside `backend/` and `frontend/` directly to their packages and responsibilities.

---

## Container & Component Diagram

```mermaid
flowchart TB
    subgraph Frontend ["Frontend SPA (frontend/src)"]
        ROUTER["app/router.tsx<br/>(ProtectedRoute + AppLayout)"]
        PAGES["features/*<br/>(auth, dashboard, accounts, bank-sync, transactions,<br/>budgets, categories, settings, admin)"]
        STORE["stores/*<br/>(authStore, themeStore, languageStore, toastStore)"]
        CLIENT["lib/api-client.ts<br/>(Axios + 401 Refresh Queue)"]
        MONEY["lib/money.ts<br/>(decimal.js + Intl.NumberFormat)"]

        ROUTER --> PAGES
        PAGES --> CLIENT
        PAGES --> MONEY
        CLIENT <--> STORE
    end

    subgraph Backend ["Backend API (backend/src/.../financetracker)"]
        subgraph SecurityChain ["Security & Filter Chain (SecurityConfig CORS)"]
            JWTF["security/JwtAuthenticationFilter"]
            RLF["security/RateLimitingFilter<br/>(Bucket4j)"]
            AUTHENT["security/AuthEntryPointJwt"]
        end

        CTRL["controller/*<br/>(Auth, Users, Accounts, BankAccountMapping, SepayWebhook,<br/>Categories, Transactions, RecurringTransactions, Budgets, Analytics, Admin)"]
        SVC["service/impl/*<br/>(@Transactional Business Logic)"]
        EVT["event/TransactionChangedEvent<br/>& AccountBalanceEventListener"]
        REPO["repository/*<br/>(Spring Data JPA + Specifications)"]
        ERR["exception/GlobalExceptionHandler"]

        JWTF --> RLF --> CTRL
        CTRL --> SVC
        SVC --> REPO
        SVC -.->|publishes| EVT
        EVT -.->|updates balance| SVC
        CTRL -.->|exceptions| ERR
    end

    DB[("PostgreSQL 16")]

    CLIENT -->|"/api/v1/** (HTTP/JSON)"| JWTF
    REPO -->|"JPA / Hibernate"| DB
```

---

## Backend Package Responsibilities

Package root: `com.khanhpham.financetracker`

| Package | Key Types | Responsibility |
|---|---|---|
| `config` | `SecurityConfig`, `OpenApiConfig`, `RateLimitConfig`, `SepayProperties`, `DefaultCategoryDataLoader` | Spring Security filter chain & CORS (`https://valenceapp.dev`, `http://localhost:5173`), Swagger/OpenAPI bearer scheme, rate-limit properties, SePay config, default category seeding on startup |
| `security` | `JwtUtils`, `JwtAuthenticationFilter`, `RateLimitingFilter`, `AuthEntryPointJwt`, `SecurityUserContext`, `UserDetailsImpl`, `UserDetailsServiceImpl` | JWT signing/validation, request authentication, Caffeine-cached `UserDetails` lookup, per-route Bucket4j throttling, `401` entry point |
| `controller` | `AuthController`, `UsersController`, `AccountsController`, `BankAccountMappingController`, `SepayWebhookController`, `CategoriesController`, `TransactionsController`, `RecurringTransactionsController`, `BudgetsController`, `AnalyticsController`, `AdminController`, `AdminCategoriesController` | Thin REST endpoints under `/api/v1/**`, `@Valid` DTO binding, `@PreAuthorize` admin guards |
| `service` / `service.impl` | `AuthServiceImpl`, `UserServiceImpl`, `LocalAvatarStorageServiceImpl`, `AccountsServiceImpl`, `BankAccountMappingServiceImpl`, `SepayWebhookServiceImpl`, `SepayApiClient`, `CategoriesServiceImpl`, `TransactionsServiceImpl`, `RecurringTransactionsServiceImpl`, `BudgetsServiceImpl`, `AnalyticsServiceImpl`, `AdminServiceImpl`, `AdminCategoriesServiceImpl`, `RateLimiterServiceImpl` | Domain rules, ownership verification, transaction boundaries, avatar validation/storage, SePay webhook/API sync, analytics aggregations, rate-limit buckets |
| `event` / `event.listener` | `TransactionChangedEvent`, `AccountBalanceEventListener` | Decoupled synchronous recalculation of account balances when transactions change |
| `repository` | `UsersRepository`, `RefreshTokensRepository`, `AccountsRepository`, `BankAccountMappingsRepository`, `CategoriesRepository`, `UserHiddenCategoriesRepository`, `TransactionsRepository`, `TransactionSpecifications`, `RecurringTransactionsRepository`, `BudgetsRepository`, `ReceiptsRepository` | JPA persistence, soft-delete (`deletedAt IS NULL`) queries, `Specification`-based dynamic filtering |
| `model` / `model.enums` | `Users`, `Accounts`, `BankAccountMappings`, `Categories`, `UserHiddenCategories`, `Transactions`, `RecurringTransactions`, `Budgets`, `Receipts`, `RefreshTokens`; enums (`AccountType`, `AnalyticsPeriod`, `BankProvider`, `BudgetAlertLevel`, `BudgetPeriod`, `CategoryType`, `OCRStatus`, `RecurringFrequency`, `UserRole`) | JPA entities (10 tables) and PostgreSQL schema mapping |
| `dto.request` / `dto.response` | Request/response records & classes | API input/output contracts decoupled from JPA entities |
| `exception` | `GlobalExceptionHandler`, `ApiException`, domain exceptions | Uniform JSON error responses without leaking stack traces |
| `util` | `*Mapper` (incl. `RecurringTransactionMapper`), `DefaultCategoriesSeedData` | Entity ↔ DTO mapping and default category seed definitions |

---

## Frontend Module Responsibilities

Source root: `frontend/src`

| Path | Responsibility | Implementation Status |
|---|---|---|
| `app/App.tsx`, `app/providers.tsx`, `app/router.tsx` | Root shell, `QueryClientProvider` (TanStack Query), React Router routes (`ProtectedRoute`, `AdminRoute`) | Implemented |
| `components/layout/*` | `AppLayout.tsx`, `ProtectedRoute.tsx`, `AdminRoute.tsx`, `ShortcutsHelpModal.tsx`, `navigation.ts` | Implemented |
| `components/ui/*` | Shared accessible UI primitives (`Button`, `Card`, `Badge`, `Input`, `Select`, `Pagination`, `Modal`, `Toast`, `EmptyState`, `Skeleton`, `ValenceLogo`; legacy `PagePlaceholder.tsx` unused) | Implemented |
| `i18n/*` | English (`en`) and Vietnamese (`vi`) translation dictionaries and helpers | Implemented |
| `lib/api-client.ts` | Axios instance targeting `VITE_API_BASE_URL` (`/api/v1` in dev; `https://api.valenceapp.dev/api/v1` in prod), Bearer header injection, single-flight `401` refresh rotation | Implemented |
| `lib/money.ts`, `lib/avatar.ts`, `lib/cn.ts` | `decimal.js` parsing (`toDecimal`), `Intl.NumberFormat` (`formatMoney`), avatar URL resolution, Tailwind class merging | Implemented |
| `stores/*` | Zustand stores: `authStore.ts` (JWT + user state), `themeStore.ts` (light/dark theme), `languageStore.ts` (EN/VI synced with user profile), `toastStore.ts` (toast & undo state) | Implemented |
| `features/auth/*` | `authApi.ts`, `authSchemas.ts`, `LoginPage.tsx`, `RegisterPage.tsx` (React Hook Form + Zod) | Implemented |
| `features/{dashboard,accounts,bank-sync,transactions,budgets,categories,settings,admin}/*` | Full domain pages, API hooks, SePay bank sync & reconciliation modals, charts, CSV export, avatar upload, and `ROLE_ADMIN` console *(Note: Recurring Transactions UI is not yet built on the web frontend; available on backend API & mobile app)* | Implemented |
