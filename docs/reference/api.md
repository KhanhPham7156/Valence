# API Documentation

Base URL: `/api/v1` — Organized by phase to align 1:1 with [`docs/reference/roadmap.md`](./roadmap.md).

---

## Phase 1 — Auth, Sessions, User Profile & Admin

### Auth & Sessions (`/api/v1/auth`)
| Method | Endpoint | Description | Status |
|---|---|---|---|
| POST | `/api/v1/auth/register` | Register a new user account | ✅ Implemented |
| POST | `/api/v1/auth/login` | Login (username or email) & return JWT access + refresh tokens | ✅ Implemented |
| POST | `/api/v1/auth/refresh` | Refresh access token using refresh token (rotation pattern) | ✅ Implemented |
| POST | `/api/v1/auth/logout` | Revoke refresh token and logout | ✅ Implemented |
| GET | `/api/v1/auth/sessions` | List active login sessions/devices for current user | ✅ Implemented |
| DELETE | `/api/v1/auth/sessions/{id}` | Revoke a specific active login session/device | ✅ Implemented |
| POST | `/api/v1/auth/forgot-password` | Request password reset token via email (Resend HTTP API / noop) | ✅ Implemented |
| POST | `/api/v1/auth/reset-password` | Reset password using reset token & revoke all active refresh tokens | ✅ Implemented |
| POST | `/api/v1/auth/verify-email` | Verify user email ownership (`email_verified = true`) | ✅ Implemented |
| POST | `/api/v1/auth/resend-verification` | Resend email verification link (anti-enumeration response) | ✅ Implemented |

### Users / Profile (`/api/v1/users`)
| Method | Endpoint | Description | Status |
|---|---|---|---|
| GET | `/api/v1/users/me` | Get current authenticated user profile | ✅ Implemented |
| PATCH | `/api/v1/users/me` | Update profile (full name, phone, avatar, currency, language, timezone) | ✅ Implemented |
| PATCH | `/api/v1/users/me/change-password` | Change password (requires current password verification) | ✅ Implemented |
| POST | `/api/v1/users/me/avatar` | Upload & validate avatar image (`multipart/form-data`, `file` field; JPEG/PNG/WebP, max 2 MB, magic-byte verified) | ✅ Implemented |
| DELETE | `/api/v1/users/me/avatar` | Remove current user avatar and delete stored local file | ✅ Implemented |
| GET | `/api/v1/users/avatars/{filename}` | *(Public)* Serve uploaded avatar image with `nosniff` & cache headers | ✅ Implemented |

### Admin Users (`/api/v1/admin/users`) — Requires `ROLE_ADMIN`
| Method | Endpoint | Description | Status |
|---|---|---|---|
| GET | `/api/v1/admin/users` | List all system users | ✅ Implemented |
| PUT | `/api/v1/admin/users/{id}/disable` | Disable user account and revoke all active refresh tokens | ✅ Implemented |
| PUT | `/api/v1/admin/users/{id}/enable` | Enable a disabled user account (also clears lockout) | ✅ Implemented |
| PUT | `/api/v1/admin/users/{id}/unlock` | Unlock a temporarily locked user account | ✅ Implemented |
| GET | `/api/v1/admin/audit-logs` | Paginated security audit logs (filterable by `userId`, `eventType`) | ✅ Implemented |
| DELETE | `/api/v1/admin/users/{id}` | Soft delete user account and revoke refresh tokens | ✅ Implemented |
| PUT | `/api/v1/admin/users/{id}/restore` | Restore soft-deleted user account | ✅ Implemented |

---

## Phase 2 — Financial Accounts & Categories

### Financial Accounts (`/api/v1/accounts`)
| Method | Endpoint | Query Parameters | Description | Status |
|---|---|---|---|---|
| POST | `/api/v1/accounts` | - | Create financial account (`CASH`, `BANK`, `E_WALLET`, `CREDIT_CARD`) | ✅ Implemented |
| GET | `/api/v1/accounts` | - | List active financial accounts with current balance | ✅ Implemented |
| GET | `/api/v1/accounts/{id}` | - | Get financial account details | ✅ Implemented |
| PATCH | `/api/v1/accounts/{id}` | - | Partial update financial account properties | ✅ Implemented |
| DELETE | `/api/v1/accounts/{id}` | - | Soft delete financial account (cascades soft-delete to active SePay bank mappings so the bank account can be re-linked) | ✅ Implemented |
| GET | `/api/v1/admin/accounts` | `userId`, `includeDeleted` | *(Admin)* List all financial accounts across system | ✅ Implemented |
| PUT | `/api/v1/admin/accounts/{id}/restore` | - | *(Admin)* Restore soft-deleted financial account | ✅ Implemented |

### SePay Bank Sync & Webhooks (`/api/v1/bank-mappings`, `/api/v1/webhooks/sepay`)
| Method | Endpoint | Query Parameters | Description | Status |
|---|---|---|---|---|
| POST | `/api/v1/webhooks/sepay` | - | *(Public — HMAC-SHA256 / Apikey)* Receive realtime SePay bank balance changes, verify raw body constant-time, deduplicate by webhook `id`, create `Transactions`, and recalculate wallet balance | ✅ Implemented |
| GET | `/api/v1/bank-mappings` | - | List active SePay bank account mappings for current user (with `lastReportedBalance` and `balanceDiscrepancy`) | ✅ Implemented |
| POST | `/api/v1/bank-mappings` | - | Map a Valence `Accounts` wallet to a SePay bank `accountNumber` (+ `gateway`, optional `subAccount`) | ✅ Implemented |
| PATCH | `/api/v1/bank-mappings/{id}` | - | Update mapping `gateway`, `accountNumber`, `subAccount`, `sepayBankAccountId`, or `autoSyncEnabled` | ✅ Implemented |
| DELETE | `/api/v1/bank-mappings/{id}` | - | Soft delete bank account mapping (preserves imported transactions) | ✅ Implemented |
| POST | `/api/v1/bank-mappings/{id}/reconcile-balance` | - | Adjust `initialBalance` so wallet `currentBalance` matches `actualBalance` (optional body) or `lastReportedBalance` without altering transactions | ✅ Implemented |
| GET | `/api/v1/bank-mappings/remote-accounts` | - | *(Requires `SEPAY_API_TOKEN`)* Fetch linked bank accounts from SePay API v2 (`GET /v2/bank-accounts`) | ✅ Implemented |
| POST | `/api/v1/bank-mappings/{id}/sync` | - | *(Requires `SEPAY_API_TOKEN`)* Manually backfill transactions via SePay API v2 (`GET /v2/transactions`) with pagination, rate-limit backoff, and soft-match dedup | ✅ Implemented |

### Categories (`/api/v1/categories`)
| Method | Endpoint | Query Parameters | Description | Status |
|---|---|---|---|---|
| GET | `/api/v1/categories` | `type` (`INCOME`/`EXPENSE`), `tree` (`true`/`false`) | List user & default categories (flat or tree hierarchy) | ✅ Implemented |
| POST | `/api/v1/categories` | - | Create custom category or subcategory (`parent_category_id`) | ✅ Implemented |
| PATCH | `/api/v1/categories/{id}` | - | Update custom category properties | ✅ Implemented |
| DELETE | `/api/v1/categories/{id}` | - | Soft delete custom category (cascades subcategories) or hide default system category for the current user's account | ✅ Implemented |
| POST | `/api/v1/admin/categories` | - | *(Admin)* Create system default category (`isDefault = true`) | ✅ Implemented |
| GET | `/api/v1/admin/categories` | `type`, `tree`, `includeDeleted` | *(Admin)* List system default categories | ✅ Implemented |
| PATCH | `/api/v1/admin/categories/{id}` | - | *(Admin)* Update system default category | ✅ Implemented |
| DELETE | `/api/v1/admin/categories/{id}` | - | *(Admin)* Soft delete default category and subcategories | ✅ Implemented |
| PUT | `/api/v1/admin/categories/{id}/restore` | - | *(Admin)* Restore soft-deleted default category and subcategories | ✅ Implemented |
| POST | `/api/v1/admin/categories/seed` | `override` (`true`/`false`) | *(Admin)* Seed / re-seed standard default categories | ✅ Implemented |

---

## Phase 3 — Transactions

### Transactions (`/api/v1/transactions`)
| Method | Endpoint | Query Parameters | Description | Status |
|---|---|---|---|---|
| GET | `/api/v1/transactions` | `startDate`, `endDate`, `accountId`, `categoryId`, `type`, `minAmount`, `maxAmount`, `search`, `page` (`0`), `size` (`20`, max `100`), `sortBy` (`transactionDate`\|`amount`\|`createdAt`\|`updatedAt`\|`merchant`\|`id`), `sortDir` (`desc`\|`asc`) | List transactions with JPA `Specification` filters & `Page<TransactionResponse>` pagination | ✅ Implemented |
| GET | `/api/v1/transactions/{id}` | - | Get transaction details | ✅ Implemented |
| POST | `/api/v1/transactions` | - | Create income/expense transaction (triggers balance sync event) | ✅ Implemented |
| PUT | `/api/v1/transactions/{id}` | - | Update transaction (recalculates balance) | ✅ Implemented |
| DELETE | `/api/v1/transactions/{id}` | - | Soft delete transaction (recalculates balance) | ✅ Implemented |
| POST | `/api/v1/transactions/import` | - | Import transactions from CSV file | ⏳ Planned |
| GET | `/api/v1/transactions/export` | `format` (`csv`/`xlsx`), filter params | Export filtered transactions to CSV/Excel *(client-side formula-safe CSV export is implemented on the frontend)* | ⏳ Planned |
| GET | `/api/v1/recurring-transactions` | `isActive` (`true`\|`false`, optional) | List recurring weekly/monthly transaction schedules | ✅ Implemented |
| POST | `/api/v1/recurring-transactions` | - | Create a recurring transaction schedule | ✅ Implemented |
| PUT | `/api/v1/recurring-transactions/{id}` | - | Update a recurring transaction schedule | ✅ Implemented |
| DELETE | `/api/v1/recurring-transactions/{id}` | - | Delete/deactivate a recurring transaction schedule | ✅ Implemented |

---

## Phase 4 — Budgets & Alerts

### Budgets (`/api/v1/budgets`)
| Method | Endpoint | Description | Status |
|---|---|---|---|
| GET | `/api/v1/budgets` | List active budgets with current period calculation | ✅ Implemented |
| POST | `/api/v1/budgets` | Create budget limit (`DAILY`, `WEEKLY`, `MONTHLY`, `YEARLY`) | ✅ Implemented |
| GET | `/api/v1/budgets/{id}/progress` | Get budget spending progress (`spent`, `remaining`, `%`, days left) | ✅ Implemented |
| PUT | `/api/v1/budgets/{id}` | Update budget limit | ✅ Implemented |
| DELETE | `/api/v1/budgets/{id}` | Soft delete budget limit | ✅ Implemented |
| GET | `/api/v1/budgets/alerts` | Get threshold & overspending alerts (`>= 80%` warning, `> 100%` exceeded) | ✅ Implemented |

---

## Phase 5 — Dashboard Analytics

### Analytics (`/api/v1/analytics`)
| Method | Endpoint | Query Parameters | Description | Status |
|---|---|---|---|---|
| GET | `/api/v1/analytics/summary` | `period` (`DAILY`/`WEEKLY`/`MONTHLY`/`YEARLY`), `startDate`, `endDate` | Total income, expense, net cash flow, and savings rate | ✅ Implemented |
| GET | `/api/v1/analytics/categories` | `type` (`INCOME`/`EXPENSE`), `startDate`, `endDate` | Spending/income breakdown (%) by category (pie/donut chart) | ✅ Implemented |
| GET | `/api/v1/analytics/balance-history` | `accountId`, `startDate`, `endDate`, `interval` | Account balance / net worth history over time (line chart) | ✅ Implemented |
| GET | `/api/v1/analytics/top-categories` | `limit`, `startDate`, `endDate` | Top spending categories ranked by total expense | ✅ Implemented |
| GET | `/api/v1/analytics/comparison` | `period` (`MONTHLY`/`YEARLY`), `date` | Compare current period vs previous period (e.g. this month vs last month) | ✅ Implemented |

---

## Phase 6 — Operations & Observability

| Method | Endpoint | Description | Status |
|---|---|---|---|
| GET | `/actuator/health` | Application & database health check (incl. `/actuator/health/liveness` & `/actuator/health/readiness` probes) | ✅ Implemented |
| GET | `/actuator/prometheus` | Prometheus metrics scrape endpoint | ⏳ Planned |

---

## Phase 7 — Automation & AI (Long-Term / Optional)

### Receipts & OCR (`/api/v1/receipts`)
| Method | Endpoint | Description | Status |
|---|---|---|---|
| POST | `/api/v1/receipts` | Upload receipt image (MinIO/S3) and trigger async OCR | ⏳ Planned |
| GET | `/api/v1/receipts` | List uploaded receipts and OCR statuses | ⏳ Planned |
| GET | `/api/v1/receipts/{id}` | Get receipt details & extracted OCR fields (`amount`, `date`, `merchant`) | ⏳ Planned |
| DELETE | `/api/v1/receipts/{id}` | Delete receipt | ⏳ Planned |

### AI Financial Assistant (`/api/v1/ai`)
| Method | Endpoint | Description | Status |
|---|---|---|---|
| POST | `/api/v1/ai/chat` | Conversational financial assistant (Spring AI Tool Calling + RAG) | ⏳ Planned |

---

## Response Conventions & Error Shape

- **DTO Enforce:** All endpoints return DTOs — JPA entities are never exposed directly.
- **Security:** Authenticated endpoints require header `Authorization: Bearer <JWT_ACCESS_TOKEN>`.
- **Idempotency (`Idempotency-Key`):** Authenticated mutating requests (`POST`, `PUT`, `PATCH`, `DELETE`) under `/api/v1/**` (excluding `/api/v1/auth/**`, `/api/v1/webhooks/**`, and `multipart/*` uploads) support an optional `Idempotency-Key` header (printable ASCII, max 128 chars, scoped per user, 24h TTL).
  - Replays return the original status/body with response header `Idempotency-Replayed: true`.
  - Reusing a key with a different method, path, or body returns `422 Unprocessable Entity`.
  - Concurrent duplicate requests while the first is still running return `409 Conflict`.
  - Transient `5xx` errors automatically release the key so retries succeed.
- **Monetary Amounts:** Serialized from `BigDecimal` — never floating point (`double`/`float`).
- **Error Format:** Handled globally by `GlobalExceptionHandler`:
  ```json
  {
    "timestamp": "2026-08-07T19:30:00",
    "status": 400,
    "error": "Bad Request",
    "message": "Account with name 'Cash' already exists",
    "path": "/api/v1/accounts"
  }
  ```
