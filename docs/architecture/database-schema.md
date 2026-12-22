# Database Schema

All schema details below are derived directly from the JPA entities in `backend/src/main/java/com/khanhpham/financetracker/model/`, `backend/src/main/resources/db/migration/V1__baseline.sql`, and `backend/src/main/resources/application.yaml`.

---

## Schema Management & Conventions

- **Engine:** PostgreSQL 16 (`postgres:16-alpine` in `docker-compose.yml`).
- **Schema Generation & Migrations:** Managed by **Flyway** (`spring.flyway.enabled: ${FLYWAY_ENABLED:true}`, `baseline-on-migrate: true`, `baseline-version: 1`, `locations: classpath:db/migration`, starting with `V1__baseline.sql`), verified at startup via Hibernate `spring.jpa.hibernate.ddl-auto: ${JPA_DDL_AUTO:validate}`. Never modify an already-applied migration — always add a new versioned SQL file.
- **Naming:** Plural `snake_case` table names; `snake_case` column names.
- **Primary Keys:** `BIGINT` with `GenerationType.IDENTITY`.
- **Timestamps:** Every table includes `created_at` (`updatable = false`) and `updated_at` (`@CreationTimestamp` / `@UpdateTimestamp`, non-null `LocalDateTime`).
- **Soft Delete:** `users`, `accounts`, `bank_account_mappings`, `categories`, `transactions`, `recurring_transactions`, `budgets`, and `receipts` have a nullable `deleted_at` column. Active queries filter by `deleted_at IS NULL` in repositories. `refresh_tokens` does not use `deleted_at` (uses `is_revoked` and physical deletion on rotation/expiry).
- **Monetary Columns:** Mapped to `BigDecimal` in Java:
  - `accounts.initial_balance`, `accounts.current_balance`, `bank_account_mappings.last_reported_balance`, `transactions.amount`, `recurring_transactions.amount`, `budgets.limit_amount`: `NUMERIC(18, 2)` (`precision = 18, scale = 2`).
  - `receipts.ocr_amount`: `NUMERIC(19, 4)` (`precision = 19, scale = 4`).
- **JPA Cascade Behavior:** All `@ManyToOne` associations use `fetch = FetchType.LAZY` with **no** JPA `cascade` attributes. Cascading soft-deletes (such as soft-deleting child categories when a parent category is deleted) are performed explicitly in the service layer.

---

## Entity-Relationship Diagram

```mermaid
erDiagram
    users ||--o{ refresh_tokens : "has sessions"
    users ||--o{ accounts : "owns"
    users ||--o{ bank_account_mappings : "configures"
    accounts ||--o{ bank_account_mappings : "synced via"
    users ||--o{ categories : "owns custom (nullable for defaults)"
    users ||--o{ user_hidden_categories : "hides defaults"
    categories ||--o{ user_hidden_categories : "hidden by"
    users ||--o{ transactions : "owns"
    users ||--o{ recurring_transactions : "owns"
    users ||--o{ budgets : "owns"
    users ||--o{ receipts : "owns"
    categories ||--o{ categories : "parent_category_id"
    accounts ||--o{ transactions : "contains"
    accounts ||--o{ recurring_transactions : "schedules"
    categories ||--o{ transactions : "categorizes"
    categories ||--o{ recurring_transactions : "categorizes"
    categories ||--o{ budgets : "limits (nullable)"
    receipts ||--o{ transactions : "attached to (nullable)"

    users {
        bigint id PK
        varchar email UK
        varchar username UK
        varchar password
        varchar role
        boolean email_verified
        boolean is_active
        timestamp deleted_at
    }

    refresh_tokens {
        bigint id PK
        bigint user_id FK
        varchar token UK
        varchar device_name
        text user_agent
        varchar ip_address
        timestamp expires_at
        boolean is_revoked
    }

    accounts {
        bigint id PK
        bigint user_id FK
        varchar name
        varchar type
        varchar currency_code
        numeric initial_balance
        numeric current_balance
        boolean is_active
        timestamp deleted_at
    }

    categories {
        bigint id PK
        bigint user_id FK
        bigint parent_category_id FK
        varchar name
        varchar type
        boolean is_default
        timestamp deleted_at
    }

    user_hidden_categories {
        bigint id PK
        bigint user_id FK
        bigint category_id FK
        timestamp hidden_at
    }

    transactions {
        bigint id PK
        bigint user_id FK
        bigint account_id FK
        bigint category_id FK
        bigint receipt_id FK
        numeric amount
        varchar currency_code
        date transaction_date
        varchar external_provider
        varchar external_webhook_id
        varchar external_api_id
        varchar external_reference_code
        timestamp deleted_at
    }

    bank_account_mappings {
        bigint id PK
        bigint user_id FK
        bigint account_id FK
        varchar provider
        varchar gateway
        varchar account_number
        varchar sub_account
        boolean auto_sync_enabled
        varchar sepay_bank_account_id
        timestamp last_synced_at
        varchar last_api_transaction_id
        numeric last_reported_balance
        timestamp last_reported_balance_at
        timestamp deleted_at
    }

    recurring_transactions {
        bigint id PK
        bigint user_id FK
        bigint account_id FK
        bigint category_id FK
        numeric amount
        varchar currency_code
        varchar frequency
        date start_date
        date end_date
        date next_execution_date
        date last_executed_date
        boolean is_active
        timestamp deleted_at
    }

    budgets {
        bigint id PK
        bigint user_id FK
        bigint category_id FK
        varchar name
        numeric limit_amount
        varchar currency_code
        varchar period
        date start_date
        date end_date
        boolean is_active
        timestamp deleted_at
    }

    receipts {
        bigint id PK
        bigint user_id FK
        varchar file_name
        varchar storage_key
        varchar ocr_status
        numeric ocr_amount
        date ocr_date
        varchar ocr_merchant
        timestamp deleted_at
    }
```

---

## Table Details & Constraints

### 1. `users` (`Users.java`)
| Column | Type / Length | Nullable | Constraints / Notes |
|---|---|---|---|
| `id` | `BIGINT` | No | PK (`IDENTITY`) |
| `email` | `VARCHAR(255)` | No | `UNIQUE` |
| `username` | `VARCHAR(100)` | No | `UNIQUE` |
| `password` | `VARCHAR(255)` | No | BCrypt hash |
| `full_name` | `VARCHAR(255)` | Yes | — |
| `phone_number` | `VARCHAR(20)` | Yes | — |
| `avatar_url` | `VARCHAR(500)` | Yes | — |
| `default_currency` | `VARCHAR(10)` | Yes | Service defaults to `"VND"` on register |
| `language` | `VARCHAR(10)` | Yes | Service defaults to `"vi"` on register |
| `timezone` | `VARCHAR(50)` | Yes | Service defaults to `"Asia/Ho_Chi_Minh"` on register |
| `role` | `VARCHAR(20)` | No | Enum `UserRole` (`USER`, `ADMIN`), default `USER` |
| `email_verified` | `BOOLEAN` | No | Default `false` |
| `is_active` | `BOOLEAN` | No | Default `true` |
| `last_login_at` | `TIMESTAMP` | Yes | Updated on login |
| `created_at`, `updated_at`, `deleted_at` | `TIMESTAMP` | No / No / Yes | Audit & soft-delete timestamps |

### 2. `refresh_tokens` (`RefreshTokens.java`)
- **FK:** `user_id` → `users.id` (`nullable = false`).
- **Unique:** `token` (`VARCHAR(512)`, `unique = true`, `nullable = false`).
- **Metadata:** `device_name` (`VARCHAR(255)`, nullable), `user_agent` (`TEXT`, nullable), `ip_address` (`VARCHAR(45)`, nullable), `expires_at` (`TIMESTAMP`, `nullable = false`), `is_revoked` (`BOOLEAN`, `nullable = false`, default `false`).

### 3. `accounts` (`Accounts.java`)
- **FK:** `user_id` → `users.id` (`nullable = false`).
- **Columns:** `name` (`VARCHAR(100)`, `nullable = false`), `type` (`AccountType`: `CASH`, `BANK`, `E_WALLET`, `CREDIT_CARD`, `VARCHAR(20)`, `nullable = false`), `currency_code` (`VARCHAR(3)`, `nullable = false`, default `"VND"`), `initial_balance` (`NUMERIC(18, 2)`, `nullable = false`, default `0`), `current_balance` (`NUMERIC(18, 2)`, `nullable = false`, default `0`), `icon` (`VARCHAR(50)`), `color` (`VARCHAR(7)`), `is_active` (`BOOLEAN`, `nullable = false`, default `true`), `deleted_at`.
- **Denormalization:** `current_balance` is recalculated via `TransactionChangedEvent` → `AccountBalanceEventListener` → `AccountsService.updateAccountBalance`.

### 4. `categories` (`Categories.java`)
- **FKs:** `user_id` → `users.id` (**nullable** — `NULL` for system default categories where `is_default = true`), `parent_category_id` → `categories.id` (**nullable** self-reference for 2-level hierarchy).
- **Columns:** `name` (`VARCHAR(100)`, `nullable = false`), `type` (`CategoryType`: `INCOME`, `EXPENSE`, `VARCHAR(10)`, `nullable = false`), `icon` (`VARCHAR(50)`), `color` (`VARCHAR(7)`), `is_default` (`BOOLEAN`, `nullable = false`, default `false`), `deleted_at`.

### 4a. `user_hidden_categories` (`UserHiddenCategories.java`)
- **FKs:** `user_id` → `users.id` (`nullable = false`), `category_id` → `categories.id` (`nullable = false`).
- **Columns:** `hidden_at` (`TIMESTAMP`, `nullable = false`).
- **Constraints & Indexes:** Unique constraint `uk_user_hidden_categories_user_category (user_id, category_id)` and index `idx_user_hidden_categories_user (user_id)`. Allows users to hide default system categories from their own view without deleting shared system rows.

### 5. `transactions` (`Transactions.java`)
- **FKs:** `user_id` → `users.id` (`nullable = false`), `account_id` → `accounts.id` (`nullable = false`), `category_id` → `categories.id` (`nullable = false`), `receipt_id` → `receipts.id` (**nullable**).
- **Columns:** `amount` (`NUMERIC(18, 2)`, `nullable = false`), `currency_code` (`VARCHAR(3)`, `nullable = false`, default `"VND"`), `merchant` (`VARCHAR(255)`), `location` (`VARCHAR(255)`), `description` (`TEXT`), `transaction_date` (`DATE`, `nullable = false`), `external_provider` (`BankProvider`: `SEPAY`, `VARCHAR(30)`, nullable), `external_webhook_id` (`VARCHAR(64)`, nullable), `external_api_id` (`VARCHAR(64)`, nullable), `external_reference_code` (`VARCHAR(128)`, nullable), `deleted_at`.
- **Unique Constraints:** `uq_transactions_external_webhook_id (account_id, external_provider, external_webhook_id)` and `uq_transactions_external_api_id (account_id, external_provider, external_api_id)` keep Webhook integer IDs and API v2 UUIDs separate while allowing multiple `NULL` rows for manual transactions.

### 5a. `bank_account_mappings` (`BankAccountMappings.java`)
- **FKs:** `user_id` → `users.id` (`nullable = false`), `account_id` → `accounts.id` (`nullable = false`).
- **Columns:** `provider` (`BankProvider`, `VARCHAR(30)`, `nullable = false`, default `SEPAY`), `gateway` (`VARCHAR(60)`), `account_number` (`VARCHAR(50)`, `nullable = false`), `sub_account` (`VARCHAR(50)`), `auto_sync_enabled` (`BOOLEAN`, `nullable = false`, default `true`), `sepay_bank_account_id` (`VARCHAR(64)`), `last_synced_at` (`TIMESTAMP`), `last_api_transaction_id` (`VARCHAR(64)`), `last_reported_balance` (`NUMERIC(18, 2)`), `last_reported_balance_at` (`TIMESTAMP`), `deleted_at`.
- **Indexes:** `idx_bank_mappings_account_num (provider, account_number, deleted_at)`, `idx_bank_mappings_user_deleted (user_id, deleted_at)`, `idx_bank_mappings_account_id_deleted (account_id, deleted_at)`.

### 6. `recurring_transactions` (`RecurringTransactions.java`)
- **FKs:** `user_id` → `users.id` (`nullable = false`), `account_id` → `accounts.id` (`nullable = false`), `category_id` → `categories.id` (`nullable = false`).
- **Columns:** `amount` (`NUMERIC(18, 2)`, `nullable = false`), `currency_code` (`VARCHAR(3)`, `nullable = false`, default `"VND"`), `merchant` (`VARCHAR(255)`), `location` (`VARCHAR(255)`), `description` (`TEXT`), `frequency` (`RecurringFrequency`: `WEEKLY`, `MONTHLY`, `VARCHAR(20)`, `nullable = false`), `start_date` (`DATE`, `nullable = false`), `end_date` (`DATE`), `next_execution_date` (`DATE`, `nullable = false`), `last_executed_date` (`DATE`), `is_active` (`BOOLEAN`, `nullable = false`, default `true`), `deleted_at`.

### 7. `budgets` (`Budgets.java`)
- **FKs:** `user_id` → `users.id` (`nullable = false`), `category_id` → `categories.id` (**nullable** — supports overall or category-scoped budgets).
- **Columns:** `name` (`VARCHAR(100)`, `nullable = false`), `limit_amount` (`NUMERIC(18, 2)`, `nullable = false`), `currency_code` (`VARCHAR(3)`, `nullable = false`, default `"VND"`), `period` (`BudgetPeriod`: `DAILY`, `WEEKLY`, `MONTHLY`, `YEARLY`, `VARCHAR(10)`, `nullable = false`), `start_date` (`DATE`, `nullable = false`), `end_date` (`DATE`, `nullable = false`), `is_active` (`BOOLEAN`, `nullable = false`, default `true`), `deleted_at`.

### 8. `receipts` (`Receipts.java`) — *Schema Present, Workflow Not Implemented*
- **FK:** `user_id` → `users.id` (`nullable = false`).
- **Columns:** `file_name` (`VARCHAR(255)`, `nullable = false`), `storage_key` (`VARCHAR(500)`, `nullable = false`), `mime_type` (`VARCHAR(100)`), `file_size` (`BIGINT`), `ocr_status` (`OCRStatus`: `PENDING`, `PROCESSING`, `DONE`, `FAILED`, `VARCHAR(20)`, `nullable = false`, default `PENDING`), `ocr_raw_text` (`TEXT`), `ocr_amount` (`NUMERIC(19, 4)`), `ocr_date` (`DATE`), `ocr_merchant` (`VARCHAR(255)`), `deleted_at`.
- **Implementation Status:** `Receipts` entity, `OCRStatus` enum, `ReceiptsRepository`, and `transactions.receipt_id` exist in the codebase, **but** no `ReceiptsService`, `ReceiptsController`, file storage integration (S3/MinIO), or OCR pipeline is implemented.

### 9. `idempotency_keys` (`IdempotencyKey.java`)
- **Columns:** `user_scope` (`VARCHAR(100)`, `nullable = false`), `idempotency_key` (`VARCHAR(128)`, `nullable = false`), `http_method` (`VARCHAR(10)`, `nullable = false`), `request_path` (`VARCHAR(512)`, `nullable = false`), `request_hash` (`VARCHAR(64)`, `nullable = false`), `status` (`IdempotencyStatus`: `IN_PROGRESS`, `COMPLETED`, `VARCHAR(20)`, `nullable = false`), `response_status` (`INTEGER`), `response_content_type` (`VARCHAR(255)`), `response_body` (`TEXT`), `created_at` (`TIMESTAMP`, `nullable = false`), `updated_at` (`TIMESTAMP`, `nullable = false`), `expires_at` (`TIMESTAMP`, `nullable = false`).
- **Constraints & Indexes:** Unique constraint `uq_idempotency_keys_user_key (user_scope, idempotency_key)` and index `idx_idempotency_keys_expires_at (expires_at)` (added in `V3__create_idempotency_keys_table.sql`).

### Indexes Note
Composite indexes are defined across hot query paths in `V1__baseline.sql` and JPA `@Index` annotations, including:
- `accounts`: `idx_accounts_user_deleted (user_id, deleted_at)`
- `bank_account_mappings`: `idx_bank_mappings_account_num (provider, account_number, deleted_at)`, `idx_bank_mappings_user_deleted (user_id, deleted_at)`, `idx_bank_mappings_account_id_deleted (account_id, deleted_at)`
- `budgets`: `idx_budgets_user_deleted_active (user_id, deleted_at, is_active)`
- `categories`: `idx_categories_default_deleted (is_default, deleted_at)`, `idx_categories_user_deleted (user_id, deleted_at)`
- `user_hidden_categories`: `idx_user_hidden_categories_user (user_id)`
- `recurring_transactions`: `idx_recurring_due_active (is_active, deleted_at, next_execution_date)`, `idx_recurring_user_deleted (user_id, deleted_at)`
- `refresh_tokens`: `idx_refresh_tokens_user_revoked (user_id, is_revoked)`
- `transactions`: `idx_transactions_account_deleted (account_id, deleted_at)`, `idx_transactions_category_deleted (category_id, deleted_at)`, `idx_transactions_user_deleted_date (user_id, deleted_at, transaction_date)`
- `idempotency_keys`: `idx_idempotency_keys_expires_at (expires_at)`

Unique constraints enforce uniqueness on `users.email`, `users.username`, `refresh_tokens.token`, `user_hidden_categories (user_id, category_id)`, `transactions` (`uq_transactions_external_webhook_id`, `uq_transactions_external_api_id`), and `idempotency_keys (user_scope, idempotency_key)`.
