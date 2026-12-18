# Valence Mobile — Development Plan

**Goal:** Build the React Native (Expo) mobile application in `mobile/` on top of the existing scaffold and integrate all implemented user-facing backend features documented in [`docs/api.md`](./api.md) (Auth & Sessions, Profile, Accounts, Categories, Transactions, Recurring Transactions, Budgets & Alerts, and Dashboard Analytics).

**Architecture:** File-based navigation with **Expo Router** (`mobile/src/app/` with `(auth)` and `(tabs)` route groups), domain modules in `mobile/src/features/<domain>/`, shared UI primitives in `mobile/src/components/ui/`, server state via **TanStack Query**, client auth/theme state via **Zustand**, JWT access + refresh token rotation through `mobile/src/lib/api-client.ts` backed by `expo-secure-store`, and arbitrary-precision monetary arithmetic via `decimal.js` (`mobile/src/lib/money.ts`).

**Current Baseline (`mobile/`):**
- Expo SDK 58 (`expo ~58.1.3`), Expo Router `~58.1.0` (`expo-router/js-tabs`), React `19.3.0`, React Native `0.88.2`, TypeScript `~6.0.3`.
- Clean monorepo scaffold already created with `(auth)` + 5 `(tabs)` routes, `.env.example`, and `npm --prefix mobile run typecheck` passing.

---

## Backend Endpoint Coverage Matrix (`docs/api.md` — Implemented Mobile Scope)

| Domain | Endpoints Covered | Plan Task |
|---|---|---|
| **Auth & Sessions** | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/sessions`, `DELETE /auth/sessions/{id}` | Task 2, Task 4, Task 10 |
| **Users / Profile** | `GET /users/me`, `PATCH /users/me`, `PATCH /users/me/change-password` | Task 4, Task 10 |
| **Accounts** | `POST /accounts`, `GET /accounts`, `GET /accounts/{id}`, `PATCH /accounts/{id}`, `DELETE /accounts/{id}` | Task 5, Task 7 |
| **Categories** | `GET /categories` (`type`, `tree`), `POST /categories`, `PATCH /categories/{id}`, `DELETE /categories/{id}` | Task 7 |
| **Transactions** | `GET /transactions` (JPA Specification filters + pagination), `GET /transactions/{id}`, `POST /transactions`, `PUT /transactions/{id}`, `DELETE /transactions/{id}` | Task 6 |
| **Recurring Transactions** | `GET /recurring-transactions`, `POST /recurring-transactions`, `PUT /recurring-transactions/{id}`, `DELETE /recurring-transactions/{id}` | Task 9 |
| **Budgets & Alerts** | `GET /budgets`, `POST /budgets`, `GET /budgets/{id}/progress`, `PUT /budgets/{id}`, `DELETE /budgets/{id}`, `GET /budgets/alerts` | Task 5, Task 8 |
| **Analytics** | `GET /analytics/summary`, `GET /analytics/categories`, `GET /analytics/balance-history`, `GET /analytics/top-categories`, `GET /analytics/comparison` | Task 5 |

*(Out of scope for initial mobile release: `ROLE_ADMIN` console — desktop web only; and `⏳ Planned` backend endpoints — forgot/reset password, email verification, CSV import/export backend, Receipt OCR, AI Assistant.)*

---

## Mandatory Constraints & Conventions

- **API Client:** Every HTTP request must go through `mobile/src/lib/api-client.ts` (never raw `axios` or `fetch`) so Bearer JWT injection and `401` single-flight refresh token rotation always apply.
- **Money Precision:** Never perform monetary arithmetic with JS `number`. Use `decimal.js` helpers in `mobile/src/lib/money.ts` and render financial amounts with `tabular-nums` + explicit `+`/`-` sign and semantic color.
- **Token Security:** Store access and refresh tokens in `expo-secure-store` (never plain AsyncStorage or unencrypted files).
- **Expo SDK 58 Rules (`mobile/AGENTS.md`):**
  - Confirm before adding new dependencies and always install via `npx expo install <package>` so native module versions match Expo SDK 58.
  - Keep `ios/` and `android/` generated via CNG (configure native settings in `mobile/app.json`, never hand-edit native folders).
  - Use `expo-router/js-tabs` (or `expo-router/native-tabs`) rather than deprecated `Tabs` from `expo-router`.
- **Environment URLs:**
  - iOS Simulator / Web: `http://localhost:8080/api/v1`
  - Android Emulator: `http://10.0.2.2:8080/api/v1`
  - Physical Device (LAN): `http://<your-lan-ip>:8080/api/v1`
  - Production: `https://api.valenceapp.dev/api/v1`

---

### Task 0: Expo Monorepo Scaffold

- [x] **Task 0 Complete**

**Delivered:**
- Cleaned Expo starter demo files, scripts, and unused assets from `mobile/`.
- Configured `mobile/app.json` (`Valence`, slug `valence-mobile`, scheme `valence`), `mobile/package.json` (`typecheck` script), `mobile/.env.example`, and `mobile/README.md`.
- Created Expo Router layout skeleton (`src/app/_layout.tsx`, `(auth)/login`, `(auth)/register`, `(tabs)/index`, `transactions`, `accounts`, `budgets`, `settings`) and domain folders under `src/features/`, `src/lib/`, `src/stores/`, `src/types/`.
- Verified `npm --prefix mobile run typecheck` passes with 0 errors.

---

### Task 1: Core Dependencies, Design Tokens & Theme Store

- [x] **Task 1 Complete**

**Delivered:**
- Installed Expo SDK 58-compatible core dependencies via `npx expo install`: `@tanstack/react-query`, `axios`, `zustand`, `react-hook-form`, `@hookform/resolvers`, `zod`, `decimal.js`, `expo-secure-store` (with config plugin in `mobile/app.json`), `@react-native-async-storage/async-storage`, and `@expo/vector-icons`, plus ESLint (`eslint-config-expo`) and Node unit `test` script in `mobile/package.json`.
- Expanded `mobile/src/constants/tokens.ts` and `mobile/src/constants/theme.ts` with Valence Web-aligned light/dark semantic tokens (`income`, `expense`, `warning`, `transfer`, `danger`, `card`, `muted`, `border`, chart colors), `Radii`, `Spacing`, `Typography` (`tabular-nums`), and `getNavigationTheme()`.
- Created `mobile/src/stores/themeStoreCore.ts` and `mobile/src/stores/themeStore.ts` (`light` | `dark` | `system` persisted via AsyncStorage) and connected `useTheme()` / `useResolvedTheme()` + `RootLayout` `<ThemeProvider>` and `<StatusBar>`.
- Added focused/unfocused Ionicons to all 5 bottom tabs in `mobile/src/app/(tabs)/_layout.tsx`.
- Added 13 unit tests (`tokens.test.ts`, `themeStore.test.ts`) and verified `typecheck`, `lint`, and `test` all pass.

**Dependencies to confirm & install (via `npx expo install` in `mobile/`):**
- Data & State: `@tanstack/react-query`, `axios`, `zustand`
- Forms & Validation: `react-hook-form`, `@hookform/resolvers`, `zod`
- Money & Security: `decimal.js`, `expo-secure-store`, `@react-native-async-storage/async-storage`
- Icons & Visuals: `@expo/vector-icons` (or `lucide-react-native` + `react-native-svg`)

**Files:**
- Modify: `mobile/package.json`
- Modify: `mobile/src/constants/theme.ts`
- Create: `mobile/src/stores/themeStore.ts`
- Modify: `mobile/src/hooks/use-theme.ts`

**Steps:**
1. Confirm and install core packages with `npx expo install`.
2. Expand `mobile/src/constants/theme.ts` with semantic light/dark tokens aligned with Valence Web (`income`, `expense`, `warning`, `transfer`, `danger`, `card`, `muted`, `border`, radii, spacing, typography scale with `tabular-nums`).
3. Create `themeStore.ts` (`light` | `dark` | `system`) persisted via AsyncStorage and connect `useTheme()` so theme changes propagate across navigation headers, tabs, and screens.
4. Add icons to the 5 bottom tabs in `mobile/src/app/(tabs)/_layout.tsx`.

**Verify:**
```bash
npm --prefix mobile run typecheck
npm --prefix mobile run lint
```

---

### Task 2: Shared Core Infrastructure (Money, Secure Storage, API Client & Domain Types)

- [x] **Task 2 Complete**

**Delivered:**
- Created `mobile/src/lib/storage.ts` wrapping `expo-secure-store` (`getAccessToken`, `getRefreshToken`, `setTokens`, `clearTokens`) with a safe web fallback for dev preview.
- Created `mobile/src/lib/money.ts` using `decimal.js` exclusively (`toDecimal`, `parseMoneyInput`, `formatCurrency`/`formatMoney`, `formatSignedAmount`/`formatSignedMoney`, `sumAmounts`/`sumMoney`, `subtractAmount`/`subtractMoney`, `calculatePercentage`/`budgetPercentage`, `largestRemainderPercentages`).
- Created `mobile/src/lib/api-client-core.ts` and `mobile/src/lib/api-client.ts` with Bearer JWT injection, single-flight `401` refresh-token rotation queue (`POST /auth/refresh`), `setAuthExpiredHandler` hook, and `GlobalExceptionHandler` error normalization (`normalizeApiError`, `isApiError`).
- Created `mobile/src/types/api.ts` and `mobile/src/types/domain.ts` covering all mobile-scope DTOs (`User`, `Session`, `AuthResponse`, `Account`, `Category`, `Transaction`, `RecurringTransaction`, `Budget`, `BudgetProgress`, `BudgetAlert`, and all 5 Analytics endpoints).
- Added 12 new unit tests (`money.test.ts`, `api-client.test.ts`; 25/25 total passing) and verified `typecheck`, `lint`, and `test` all pass with 0 errors and 0 warnings.

**Files:**
- Create: `mobile/src/lib/storage.ts`
- Create: `mobile/src/lib/money.ts`
- Create: `mobile/src/lib/money.test.ts`
- Create: `mobile/src/lib/api-client.ts`
- Create: `mobile/src/lib/api-client.test.ts`
- Create: `mobile/src/types/api.ts`
- Create: `mobile/src/types/domain.ts`

**Steps:**
1. Build `storage.ts` wrapping `expo-secure-store` (`getAccessToken`, `getRefreshToken`, `setTokens`, `clearTokens`) with a safe web fallback for dev preview.
2. Port `money.ts` from `frontend/src/lib/money.ts` (`toDecimal`, `formatCurrency`, `formatSignedAmount`, `sumAmounts`, `calculatePercentage`, safe string parsing) using `decimal.js` only.
3. Build `api-client.ts` using Axios pointing to `ENV.apiBaseUrl`:
   - Attach `Authorization: Bearer <accessToken>` on every request.
   - Implement single-flight `401` interceptor calling `POST /api/v1/auth/refresh` (rotation pattern), queueing concurrent requests, updating SecureStore tokens, and triggering an auth-expired callback if refresh fails.
   - Normalize backend `GlobalExceptionHandler` error payloads (`ApiError`).
4. Define `types/api.ts` (`PageResponse<T>`, `ApiError`, `PaginationParams`) and `types/domain.ts` matching all `docs/api.md` DTOs (`User`, `Session`, `Account`, `Category`, `Transaction`, `RecurringTransaction`, `Budget`, `BudgetProgress`, `BudgetAlert`, and the 5 Analytics responses).
5. Write unit tests for `money.ts` and `api-client.ts` refresh/error handling.

**Verify:**
```bash
npm --prefix mobile run typecheck
npm --prefix mobile run test
```

---

### Task 3: Shared Mobile UI Primitives & App Providers

- [x] **Task 3 Complete**

**Delivered:**
- Created `mobile/src/stores/toastStore.ts` (`createToastStore`, `useToastStore`, `toast` helpers with auto-dismiss timers and visible cap) and `mobile/src/lib/query-client.ts` (shared `QueryClient` with `60s` `staleTime` and `5m` `gcTime`).
- Created touch-friendly, theme-aware, accessible shared UI primitives under `mobile/src/components/ui/`: `Button.tsx` (`primary`, `secondary`, `destructive`, `ghost`, loading state), `Card.tsx`, `Badge.tsx` (`income`, `expense`, `warning`, `transfer`, `muted`), `Input.tsx` (label, inline error, `secureToggle`, `numeric` keypad), `AmountText.tsx` (`decimal.js`, `tabular-nums`, explicit `+`/`-` sign, semantic tone), `PickerSheet.tsx` (searchable modal bottom sheet), `EmptyState.tsx`, `Skeleton.tsx` (animated pulse), `Toast.tsx` (`ToastViewport`), and barrel `index.ts`.
- Wired `GestureHandlerRootView`, `QueryClientProvider` (with `focusManager` synced to React Native `AppState`), and `<ToastViewport />` in `mobile/src/app/_layout.tsx`.
- Added 6 unit tests in `mobile/src/stores/toastStore.test.ts` (31/31 total passing) and verified `typecheck`, `lint`, and `test` all pass with 0 errors and 0 warnings.

**Files:**
- Create: `mobile/src/components/ui/Button.tsx`
- Create: `mobile/src/components/ui/Card.tsx`
- Create: `mobile/src/components/ui/Badge.tsx`
- Create: `mobile/src/components/ui/Input.tsx`
- Create: `mobile/src/components/ui/AmountText.tsx`
- Create: `mobile/src/components/ui/PickerSheet.tsx`
- Create: `mobile/src/components/ui/EmptyState.tsx`
- Create: `mobile/src/components/ui/Skeleton.tsx`
- Create: `mobile/src/components/ui/Toast.tsx`
- Create: `mobile/src/stores/toastStore.ts`
- Modify: `mobile/src/app/_layout.tsx`

**Steps:**
1. Build touch-friendly primitives (`minHeight: 44` hit targets, press feedback, dark/light theme support, accessibility labels):
   - `Button` (`primary`, `secondary`, `destructive`, `ghost`, loading spinner state).
   - `Card`, `Badge` (`income`, `expense`, `warning`, `transfer`, `muted`), `Input` (label, inline error, secure toggle, numeric keypad support).
   - `AmountText` enforcing `fontVariant: ['tabular-nums']`, `+`/`-` prefix, and semantic color.
   - `PickerSheet` (modal bottom sheet for selecting accounts, categories, periods, currencies).
   - `EmptyState`, `Skeleton`, and `Toast` + `toastStore`.
2. Wrap `src/app/_layout.tsx` with `QueryClientProvider` (configuring `focusManager` via React Native `AppState` and sensible `staleTime`), `GestureHandlerRootView`, and `<ToastViewport />`.

**Verify:**
```bash
npm --prefix mobile run typecheck
npm --prefix mobile run lint
```

---

### Task 4: Authentication Flow & Route Guards

- [x] **Task 4 Complete**

**Delivered:**
- Created `mobile/src/features/auth/api/authApi.ts` (`login`, `register`, `refresh`, `logout`, `getMe`) through `apiClient` with `X-Device-Name` header from `expo-device`.
- Created `mobile/src/features/auth/schemas/authSchemas.ts` (`loginSchema`, `registerSchema`, `toRegisterRequest`) matching backend `LoginRequest`/`RegisterRequest` validation rules.
- Created `mobile/src/stores/authStoreCore.ts` and `mobile/src/stores/authStore.ts` managing `user`, `status` (`hydrating` | `authenticated` | `unauthenticated`), deduplicated `hydrate()`, `login()`, `register()` (with automatic post-registration login), and `logout()` (server refresh-token revocation, SecureStore cleanup, and React Query cache reset), and wired `setAuthExpiredHandler` to local logout.
- Updated `mobile/src/app/_layout.tsx` to hold the splash screen until theme and auth hydration complete and guard `/(tabs)` vs `/(auth)` routes via `useSegments` + `useRouter().replace`.
- Implemented `mobile/src/app/(auth)/_layout.tsx`, `mobile/src/app/(auth)/login.tsx`, and `mobile/src/app/(auth)/register.tsx` with React Hook Form + Zod, `KeyboardAvoidingView`, inline API error banners, and cross-navigation links.
- Added 14 unit tests (`authSchemas.test.ts`, `authStore.test.ts`; 45/45 total passing) and verified `typecheck`, `lint`, and `test` all pass with 0 errors and 0 warnings.

**Files:**
- Create: `mobile/src/features/auth/api/authApi.ts`
- Create: `mobile/src/features/auth/schemas/authSchemas.ts`
- Create: `mobile/src/stores/authStore.ts`
- Modify: `mobile/src/app/_layout.tsx`
- Modify: `mobile/src/app/(auth)/login.tsx`
- Modify: `mobile/src/app/(auth)/register.tsx`

**Steps:**
1. Implement `authApi.ts` (`login`, `register`, `logout`, `refresh`, `getMe`).
2. Create `authStore.ts` managing `user`, `status` (`hydrating` | `authenticated` | `unauthenticated`), `hydrate()`, `login()`, `register()`, and `logout()` (revoking refresh token, clearing SecureStore, and resetting React Query cache).
3. Wire `api-client.ts` auth-expired callback to `authStore.logout()`.
4. Add route guard in `src/app/_layout.tsx` (using Expo Router `useSegments` + `router.replace` or `Stack.Protected`) so unauthenticated users are directed to `/(auth)/login` and authenticated users land on `/(tabs)`, keeping the splash screen visible until hydration finishes.
5. Build `Login` and `Register` screens with React Hook Form + Zod, `KeyboardAvoidingView`, inline API error display, and navigation links between Sign In / Create Account.

**Verify:**
- Typecheck & lint pass.
- Manual check: Register → Login → Restart app (persists session) → Logout (returns to login).

---

### Task 5: Dashboard Overview & Analytics

- [x] **Task 5 Complete**

**Delivered:**
- Created `mobile/src/features/dashboard/api/analyticsApiCore.ts` and `mobile/src/features/dashboard/api/analyticsApi.ts` covering all 5 backend analytics endpoints (`GET /analytics/summary`, `/analytics/categories`, `/analytics/balance-history`, `/analytics/top-categories`, `/analytics/comparison`) plus supporting dashboard reads (`/accounts`, `/budgets/alerts`, `/transactions`) through `apiClient`.
- Created `mobile/src/features/dashboard/utils/dashboardFormatters.ts` with `decimal.js`-only helpers (`computeNetWorth`, `computePeriodDateRange`, `computeBalanceHistoryInterval`, `formatPeriodRangeLabel`, `formatDeltaPercentage`, `formatSavingsRate`, `buildSpendingMixSegments`, `buildBalanceChartBars`, `formatShortChartDate`).
- Created `mobile/src/features/dashboard/hooks/useDashboardData.ts` orchestrating TanStack Query queries, derived currency/net worth, and pull-to-refresh cache invalidation.
- Built `BudgetAlertsBanner.tsx`, `SummaryHeroCard.tsx`, `PeriodComparisonCard.tsx`, `CategoryBreakdownCard.tsx`, `BalanceHistoryCard.tsx`, and `RecentTransactionsCard.tsx`, and integrated them in `mobile/src/app/(tabs)/index.tsx` with `WEEKLY` / `MONTHLY` / `YEARLY` period selector, quick `+ Add` button, and `RefreshControl`.
- Added 18 unit tests (`dashboardFormatters.test.ts`, `analyticsApi.test.ts`; 63/63 total passing) and verified `typecheck`, `lint`, and `test` all pass with 0 errors and 0 warnings.

**Files:**
- Create: `mobile/src/features/dashboard/api/analyticsApi.ts`
- Create: `mobile/src/features/dashboard/hooks/useDashboardData.ts`
- Create: `mobile/src/features/dashboard/components/SummaryHeroCard.tsx`
- Create: `mobile/src/features/dashboard/components/PeriodComparisonCard.tsx`
- Create: `mobile/src/features/dashboard/components/CategoryBreakdownCard.tsx`
- Create: `mobile/src/features/dashboard/components/BalanceHistoryCard.tsx`
- Create: `mobile/src/features/dashboard/components/BudgetAlertsBanner.tsx`
- Modify: `mobile/src/app/(tabs)/index.tsx`

**Steps:**
1. Implement `analyticsApi.ts` covering all 5 endpoints: `GET /analytics/summary`, `GET /analytics/categories`, `GET /analytics/balance-history`, `GET /analytics/top-categories`, `GET /analytics/comparison`.
2. Build `Overview` screen (`(tabs)/index.tsx`) with:
   - Period selector (`WEEKLY`, `MONTHLY`, `YEARLY`).
   - Total balance / Net cash flow / Income & Expense hero card + savings rate.
   - Active budget alerts banner (`GET /budgets/alerts`) tapping through to Budgets tab.
   - Period comparison badge (this period vs previous period).
   - Category spending breakdown & top categories list (clean bar/donut SVG visualization).
   - Balance history trend chart.
   - Recent transactions preview with "See all" link + quick "+ Add Transaction" button.
   - Pull-to-refresh (`RefreshControl`) invalidating dashboard queries.

**Verify:**
```bash
npm --prefix mobile run typecheck
npm --prefix mobile run lint
```

---

### Task 6: Transactions Ledger, Filters & Quick Entry

- [x] **Task 6 Complete**

**Delivered:**
- Created `mobile/src/features/transactions/api/transactionsApiCore.ts` and `transactionsApi.ts` covering `list` (with sanitized JPA Specification params), `getById`, `create`, `update`, `remove`, plus supporting `getAccounts` and `getCategories` reads through `apiClient`.
- Created `mobile/src/features/transactions/schemas/transactionSchema.ts` (Zod + `decimal.js` validation matching backend `@DecimalMin("0.01")` and `@Digits(16, 2)`, DTO mappers, and edit defaults) and `utils/transactionFilters.ts` (filter state, active-filter badge count, query builder, date/amount validation, date presets, and date grouping).
- Created `mobile/src/features/transactions/hooks/useTransactions.ts` (`useInfiniteTransactions`, `useTransactionDetail`, account/category pickers, and create/update/delete mutations that invalidate `transactions`, `accounts`, `budgets`, and `analytics` queries immediately).
- Built `TransactionRow.tsx`, `TransactionFiltersSheet.tsx` (type, account, category, date range + presets, decimal amount range, sort by/dir), and shared `TransactionForm.tsx` (Create/Edit with segmented type toggle, decimal-safe amount input, searchable pickers, and date steppers).
- Implemented `mobile/src/app/(tabs)/transactions.tsx` (debounced search, active-filter badge, date-grouped infinite `FlatList`, `RefreshControl`, skeleton/empty/error states, floating `+ Add` button, and optional `accountId` deep-link param), `mobile/src/app/transactions/new.tsx` (modal route), and `mobile/src/app/transactions/[id].tsx` (detail, inline edit toggle, and delete confirmation), plus wired Dashboard's `+ Add` button and recent rows to the new routes.
- Added 15 new unit tests (`transactionsApi.test.ts`, `transactionSchema.test.ts`, `transactionFilters.test.ts`; 78/78 total passing) and verified `typecheck`, `lint`, and `test` all pass with 0 errors and 0 warnings.

**Files:**
- Create: `mobile/src/features/transactions/api/transactionsApi.ts`
- Create: `mobile/src/features/transactions/schemas/transactionSchema.ts`
- Create: `mobile/src/features/transactions/components/TransactionRow.tsx`
- Create: `mobile/src/features/transactions/components/TransactionFiltersSheet.tsx`
- Create: `mobile/src/features/transactions/components/TransactionForm.tsx`
- Modify: `mobile/src/app/(tabs)/transactions.tsx`
- Create: `mobile/src/app/transactions/new.tsx` (modal route)
- Create: `mobile/src/app/transactions/[id].tsx` (detail & edit route)

**Steps:**
1. Implement `transactionsApi.ts` (`list` with all JPA Specification params, `getById`, `create`, `update`, `remove`).
2. Build `(tabs)/transactions.tsx` with:
   - Search bar (debounced `search` query) + Filter button with active-filter count badge.
   - Filter sheet supporting `type` (`INCOME`/`EXPENSE`), `accountId`, `categoryId`, `startDate`/`endDate`, `minAmount`/`maxAmount`, and `sortBy`/`sortDir`.
   - `useInfiniteQuery` + `FlatList` grouped or ordered by date with `onEndReached` pagination, `RefreshControl`, and empty/skeleton states.
   - Floating "+ Add" action button opening `/transactions/new`.
3. Build `TransactionForm` (shared by Create & Edit):
   - Type segmented toggle (`EXPENSE` / `INCOME`), decimal-safe amount input, account picker, category picker filtered by type, date picker, merchant & note inputs.
   - On mutation success, invalidate `transactions`, `accounts`, `budgets`, and `analytics` queries so balances & charts update immediately.
4. Build transaction detail/edit screen (`/transactions/[id]`) with delete confirmation dialog.

**Verify:**
```bash
npm --prefix mobile run typecheck
npm --prefix mobile run lint
```

---

### Task 7: Accounts & Categories Management

- [x] **Task 7 Complete**

**Delivered:**
- Created `mobile/src/features/accounts/api/accountsApiCore.ts` and `accountsApi.ts` (`list`, `getById`, `create`, `update` via `PATCH`, `remove`) and `mobile/src/features/categories/api/categoriesApiCore.ts` and `categoriesApi.ts` (`list` with `type` & `tree`, `create`, `update` via `PATCH`, `remove`) through `apiClient`.
- Created `mobile/src/features/accounts/schemas/accountSchema.ts` (Zod + `decimal.js` `initialBalance >= 0` validation, `sumActiveAccountBalances`, `groupAccountsByType`, DTO mappers) and `mobile/src/features/categories/schemas/categorySchema.ts` (Zod schema with `parent_category_id` serialization and `canModifyCategory` protection for system defaults).
- Created TanStack Query hooks (`useAccounts.ts`, `useCategories.ts`) invalidating `accounts`, `categories`, `transactions`, `budgets`, and `analytics` caches on mutation success.
- Built `AccountCard.tsx`, `AccountFormModal.tsx`, and implemented `mobile/src/app/(tabs)/accounts.tsx` with `decimal.js` Net Worth header, type-grouped sections (`BANK`, `E_WALLET`, `CASH`, `CREDIT_CARD`), create/edit modal, soft-delete confirmation, and tap-to-filter navigation to `/(tabs)/transactions?accountId=<id>`.
- Built `CategoryFormModal.tsx` and `mobile/src/app/categories/index.tsx` (linked from `(tabs)/settings.tsx`) with `EXPENSE`/`INCOME` segment switch, parent + nested subcategories tree (`tree=true`), custom category/subcategory CRUD, and `Default` badge protection on system categories (`isDefault === true`).
- Added 11 new unit tests (`accountsApi.test.ts`, `accountSchema.test.ts`, `categoriesApi.test.ts`, `categorySchema.test.ts`; 89/89 total passing) and verified `typecheck`, `lint`, and `test` all pass with 0 errors and 0 warnings.

**Files:**
- Create: `mobile/src/features/accounts/api/accountsApi.ts`
- Create: `mobile/src/features/accounts/schemas/accountSchema.ts`
- Create: `mobile/src/features/accounts/components/AccountCard.tsx`
- Create: `mobile/src/features/accounts/components/AccountFormModal.tsx`
- Modify: `mobile/src/app/(tabs)/accounts.tsx`
- Create: `mobile/src/features/categories/api/categoriesApi.ts`
- Create: `mobile/src/features/categories/schemas/categorySchema.ts`
- Create: `mobile/src/features/categories/components/CategoryFormModal.tsx`
- Create: `mobile/src/app/categories/index.tsx`

**Steps:**
1. Implement `accountsApi.ts` (`list`, `getById`, `create`, `update`, `remove`) and `categoriesApi.ts` (`list` with `type` & `tree`, `create`, `update`, `remove`).
2. Build `(tabs)/accounts.tsx`:
   - Net worth header summed with `decimal.js` across active accounts.
   - Accounts grouped/badged by type (`CASH`, `BANK`, `E_WALLET`, `CREDIT_CARD`).
   - Create / Edit modal (`name`, `type`, `initialBalance`, `currency`, `description`) and soft-delete confirmation.
   - Tapping an account navigates to Transactions pre-filtered by `accountId`.
3. Build `/categories` screen (linked from Settings):
   - `EXPENSE` / `INCOME` segment switch rendering parent categories and nested subcategories (`tree=true`).
   - Create/Edit custom category or subcategory (`parentCategoryId`, icon/color).
   - Protect system default categories (`isDefault === true`) from edit/delete with clear visual badge.

**Verify:**
```bash
npm --prefix mobile run typecheck
npm --prefix mobile run lint
```

---

### Task 8: Budgets, Progress Tracking & Alerts

- [x] **Task 8 Complete**

**Delivered:**
- Created `mobile/src/features/budgets/api/budgetsApiCore.ts` and `budgetsApi.ts` (`list`, `getAlerts`, `getProgress`, `create`, `update`, `remove`, plus `getExpenseCategories` with `type=EXPENSE&tree=true`) through `apiClient`.
- Created `mobile/src/features/budgets/schemas/budgetSchema.ts` (Zod + `decimal.js` `limitAmount >= 0.01` & 16-integer/2-fraction validation, `getBudgetThresholdState`, `summarizeBudgets`, `filterBudgetsByPeriod`, `flattenExpenseCategories`, `formatDaysRemaining`, DTO mappers).
- Created `mobile/src/features/budgets/hooks/useBudgets.ts` (`budgetKeys` preserving `['budgets', 'alerts']` with Dashboard alerts, and invalidating `['budgets']` and `['analytics']` on mutations).
- Built `BudgetCard.tsx`, `BudgetFormModal.tsx`, and implemented `mobile/src/app/(tabs)/budgets.tsx` with active alerts summary banner (`>= 80%` warning, `> 100%` exceeded), Decimal currency summary header, period filter pills (`ALL`, `DAILY`, `WEEKLY`, `MONTHLY`, `YEARLY`), live progress expansion, delete confirmation, and inline `409 Conflict` duplicate-budget error handling.
- Added 9 new unit tests (`budgetsApi.test.ts`, `budgetSchema.test.ts`; 98/98 baseline + Task 8 tests passing) and verified `typecheck`, `lint`, and `test` pass.

**Files:**
- Create: `mobile/src/features/budgets/api/budgetsApi.ts`
- Create: `mobile/src/features/budgets/schemas/budgetSchema.ts`
- Create: `mobile/src/features/budgets/components/BudgetCard.tsx`
- Create: `mobile/src/features/budgets/components/BudgetFormModal.tsx`
- Modify: `mobile/src/app/(tabs)/budgets.tsx`

**Steps:**
1. Implement `budgetsApi.ts` (`list`, `create`, `getProgress`, `update`, `remove`, `getAlerts`).
2. Build `(tabs)/budgets.tsx`:
   - Active alerts summary banner at top (`>= 80%` warning, `> 100%` exceeded).
   - Budget cards displaying category, period (`DAILY`, `WEEKLY`, `MONTHLY`, `YEARLY`), progress bar, `spent / limit`, explicit `$ left` or `$ over` computed with `decimal.js`, percentage, and days remaining.
   - Create / Edit / Delete budget modal with duplicate-budget backend error handling.

**Verify:**
```bash
npm --prefix mobile run typecheck
npm --prefix mobile run lint
```

---

### Task 9: Recurring Transactions

- [x] **Task 9 Complete**

**Delivered:**
- Created `mobile/src/features/recurring/api/recurringApiCore.ts` and `recurringApi.ts` (`list` with optional `isActive`, `create`, `update` via `PUT`, `remove`, plus `getAccounts` and `getCategories`) through `apiClient`.
- Created `mobile/src/features/recurring/schemas/recurringSchema.ts` (Zod + `decimal.js` `amount >= 0.01` & 16-integer/2-fraction validation, calendar & cross-date checks, `endDate: null` clearing on edit, full `UpdateRecurringTransactionRequest` builder for `toToggleRecurringActiveRequest`, and DTO mappers).
- Created `mobile/src/features/recurring/hooks/useRecurringTransactions.ts`, `RecurringFormModal.tsx`, and `mobile/src/app/recurring/index.tsx` with `All` / `Active` / `Paused` filters, schedule cards, quick Pause/Resume toggle, Edit modal, and Delete confirmation.
- Linked `/recurring` from the Transactions header (`mobile/src/app/(tabs)/_layout.tsx`), `mobile/src/app/(tabs)/settings.tsx`, and registered `recurring/index` in `mobile/src/app/_layout.tsx`.
- Added 11 new unit tests (`recurringApi.test.ts`, `recurringSchema.test.ts`; 109/109 baseline + Tasks 8–9 tests passing) and verified `typecheck`, `lint`, and `test` pass.

**Files:**
- Create: `mobile/src/features/recurring/api/recurringApi.ts`
- Create: `mobile/src/features/recurring/schemas/recurringSchema.ts`
- Create: `mobile/src/features/recurring/components/RecurringFormModal.tsx`
- Create: `mobile/src/app/recurring/index.tsx`

**Steps:**
1. Implement `recurringApi.ts` (`list` with optional `isActive`, `create`, `update`, `remove`).
2. Build `/recurring` screen (accessible from Transactions header and Settings):
   - Filter toggle (`All` / `Active` / `Paused`).
   - Schedule cards showing frequency (`WEEKLY` / `MONTHLY`), next execution date, amount, account, and category.
   - Create / Edit / Pause / Delete schedule flows.

**Verify:**
```bash
npm --prefix mobile run typecheck
npm --prefix mobile run lint
```

---

### Task 10: Settings, Profile, Security & Active Sessions

- [x] **Task 10 Complete**

**Delivered:**
- Created `mobile/src/features/settings/api/settingsApiCore.ts` and `settingsApi.ts` (`updateProfile` via `PATCH /users/me`, `changePassword` via `PATCH /users/me/change-password`, `listSessions` via `GET /auth/sessions`, `revokeSession` via `DELETE /auth/sessions/{id}`) through `apiClient`.
- Created `mobile/src/features/settings/schemas/settingsSchemas.ts` (Zod schemas for `profileSchema` and `changePasswordSchema`, curated `CURRENCY_OPTIONS`/`LANGUAGE_OPTIONS`/`TIMEZONE_OPTIONS`, `parseUserAgentSummary`, `isSessionExpiringSoon`, `findCurrentSessionId`, and DTO mappers).
- Created `mobile/src/features/settings/hooks/useSettings.ts` (`useUpdateProfileMutation` syncing `useAuthStore.setUser` and invalidating financial queries, `useChangePasswordMutation`, `useSessionsQuery`, `useRevokeSessionMutation`).
- Built `mobile/src/app/(tabs)/settings.tsx` hub (profile summary header, navigation rows to Profile, Change Password, Active Sessions, Categories, and Recurring Transactions, `System`/`Light`/`Dark` theme selector, and Sign Out confirmation) plus `profile.tsx`, `change-password.tsx` (mapping HTTP `401` to incorrect current password error), and `sessions.tsx` (current device badge & one-tap revocation).
- Registered `/settings/profile`, `/settings/change-password`, and `/settings/sessions` in `mobile/src/app/_layout.tsx`.
- Added 16 new unit tests (`settingsApi.test.ts`, `settingsSchemas.test.ts`; 125/125 total passing across 37 suites) and verified `typecheck`, `lint`, and `test` pass.

**Files:**
- Create: `mobile/src/features/settings/api/settingsApi.ts`
- Create: `mobile/src/features/settings/schemas/settingsSchemas.ts`
- Create: `mobile/src/app/settings/profile.tsx`
- Create: `mobile/src/app/settings/change-password.tsx`
- Create: `mobile/src/app/settings/sessions.tsx`
- Modify: `mobile/src/app/(tabs)/settings.tsx`

**Steps:**
1. Implement `settingsApi.ts` (`updateProfile`, `changePassword`, `listSessions`, `revokeSession`).
2. Build `(tabs)/settings.tsx` hub:
   - User profile summary header.
   - Navigation rows to: Profile, Change Password, Active Sessions, Categories (`/categories`), Recurring Transactions (`/recurring`).
   - Theme preference selector (`System` / `Light` / `Dark`).
   - Sign Out button with confirmation dialog.
3. Build Profile screen (`PATCH /users/me`: full name, phone, avatar URL, preferred currency, language, timezone).
4. Build Change Password screen (`PATCH /users/me/change-password`) with Zod validation.
5. Build Active Sessions screen (`GET /auth/sessions`, `DELETE /auth/sessions/{id}`) highlighting current device and allowing one-tap revocation of other sessions.

**Verify:**
```bash
npm --prefix mobile run typecheck
npm --prefix mobile run lint
```

---

### Task 11: Testing, CI Integration & EAS Build Readiness

- [x] **Task 11 Complete**

**Delivered:**
- Created `mobile/eas.json` with `cli.version >= 15.0.0`, `appVersionSource: "remote"`, and `development` (`developmentClient: true`, `internal`), `preview` (`internal`), and `production` (`autoIncrement: true`, `EXPO_PUBLIC_API_BASE_URL=https://api.valenceapp.dev/api/v1`) profiles.
- Added the `mobile` verification job (`Mobile (Typecheck, Lint & Test)`) to `.github/workflows/ci.yml` running `npm ci`, `npm run typecheck`, `npm run lint`, and `npm run test` under `working-directory: mobile` on Node 22.
- Audited and expanded the Node unit test suite across `money.test.ts`, `api-client.test.ts`, `authStore.test.ts`, `themeStore.test.ts`, `toastStore.test.ts`, and Tasks 4–10 feature modules (`134/134` tests passing across `37` suites with `typecheck` and `lint` clean).
- Executed `npx expo-doctor` in `mobile/` (19/20 checks passing; remaining 1 check reports upstream SDK 58 patch drift on existing dependencies kept pinned per `AGENTS.md`) and updated `docs/roadmap.md`, `docs/README.md`, and `docs/mobile_plan.md`.

**Files:**
- Create: `mobile/eas.json`
- Modify: `mobile/package.json` (add unit `test` script)
- Modify: `.github/workflows/ci.yml` (add `mobile` job)
- Modify: `docs/roadmap.md` & `docs/README.md` (update Mobile App progress)

**Steps:**
1. Add unit test suite covering `money.ts`, `api-client.ts` refresh queue, Zod form schemas, and store transitions (`authStore`, `themeStore`).
2. Add a `mobile` verification job to `.github/workflows/ci.yml` running `npm --prefix mobile ci`, `npm --prefix mobile run typecheck`, `npm --prefix mobile run lint`, and `npm --prefix mobile run test`.
3. Create `mobile/eas.json` with `development`, `preview`, and `production` profiles (pointing `production` to `https://api.valenceapp.dev/api/v1`).
4. Run `npx expo-doctor` inside `mobile/` and test against local backend (`docker compose up -d`) + production API on both Android Emulator and iOS Simulator / Expo Go.

**Verify:**
```bash
npm --prefix mobile run typecheck
npm --prefix mobile run lint
npm --prefix mobile run test
```
