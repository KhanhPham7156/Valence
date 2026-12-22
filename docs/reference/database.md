# Database Schema & Conventions

## Conventions

- **Table names:** plural, snake_case (`users`, `accounts`, `bank_account_mappings`, `categories`, `user_hidden_categories`, `transactions`, `recurring_transactions`, `budgets`, `receipts`, `refresh_tokens`, `idempotency_keys`).
- **Column names:** snake_case (`created_at`, `updated_at`, `deleted_at`, `parent_category_id`).
- **Timestamps:** Every table has `created_at` / `updated_at` (`LocalDateTime`, mapped via `@CreationTimestamp` / `@UpdateTimestamp`). Soft-deleted tables include `deleted_at`.
- **Primary keys:** `IDENTITY` generation strategy (`Long` / `BIGINT`).
- **Money columns:** `NUMERIC(18, 2)` in Postgres (`NUMERIC(19, 4)` for `receipts.ocr_amount`), mapped to `BigDecimal` in Java — never `FLOAT`/`DOUBLE`.

## Table Summary

| Table | Entity | Key Features & Relationships |
|---|---|---|
| `users` | `Users` | Account/auth credentials (`username`, `email`, `password_hash`, `role`). |
| `accounts` | `Accounts` | Financial accounts (`name`, `type`, `initial_balance`, `current_balance`, `currency_code`, `is_active`, `deleted_at`). FK to `users`. |
| `bank_account_mappings` | `BankAccountMappings` | Maps external bank accounts (`provider`, `gateway`, `account_number`, `sub_account`, `sepay_bank_account_id`) to Valence `accounts` with sync cursor (`last_api_transaction_id`), `auto_sync_enabled`, and monotonic `last_reported_balance`. FKs to `users` and `accounts`. |
| `categories` | `Categories` | Spending/income categories. Supports system defaults (`is_default = true`) & user custom categories. Self-referencing FK `parent_category_id` for tree hierarchy. |
| `user_hidden_categories` | `UserHiddenCategories` | Per-user hide list (`user_id`, `category_id`, `hidden_at`) allowing users to hide system default categories for their own account without mutating global defaults. Unique on `(user_id, category_id)`. |
| `transactions` | `Transactions` | Individual income/expense records, including nullable SePay idempotency/reconciliation fields (`external_provider`, `external_webhook_id`, `external_api_id`, `external_reference_code`). Linked to `accounts`, `categories`, and `users`. |
| `recurring_transactions` | `RecurringTransactions` | Weekly/monthly recurring transaction schedules (`frequency`, `start_date`, `end_date`, `next_execution_date`, `is_active`). Linked to `accounts`, `categories`, and `users`. |
| `budgets` | `Budgets` | Category spending limits and active period status. Linked to `categories` and `users`. |
| `receipts` | `Receipts` | *(Schema present, workflow not implemented)* Receipt metadata and OCR fields. Linked to `users` and optionally referenced by `transactions.receipt_id`. |
| `refresh_tokens` | `RefreshTokens` | JWT Refresh token store (`token`, `expiry_date`, `revoked`). Linked to `users`. |
| `idempotency_keys` | `IdempotencyKey` | Per-user HTTP `Idempotency-Key` store (`user_scope`, `idempotency_key`, `request_hash`, `status`, cached response, `expires_at`) for safe retries on mutating API calls. Unique on `(user_scope, idempotency_key)`. |

## Key Relationships & Constraints

- **Soft Delete:** `users`, `accounts`, `bank_account_mappings`, `categories`, `transactions`, `recurring_transactions`, and `budgets` use `deleted_at IS NULL` for active queries instead of hard deletion.
- **Hierarchy:** `categories.parent_category_id` self-references `categories.id` to build subcategories tree.
- **Denormalization:** `accounts.current_balance` is automatically recalculated upon transaction create/update/delete via Spring domain events (`TransactionChangedEvent` → `AccountBalanceEventListener`).

## Migrations & Schema Management

- Managed via **Flyway** (`spring.flyway.enabled: ${FLYWAY_ENABLED:true}`, `baseline-on-migrate: true`, `baseline-version: 1`) with versioned SQL migrations in `backend/src/main/resources/db/migration/` (starting at `V1__baseline.sql`), paired with Hibernate `spring.jpa.hibernate.ddl-auto: ${JPA_DDL_AUTO:validate}`.
- Never modify an already-applied DB migration — always add a new versioned migration script (`V<N>__<description>.sql`) when changing database structure.

For the full ER diagram, column constraints, and cascade/index notes, see [`docs/architecture/database-schema.md`](../architecture/database-schema.md).