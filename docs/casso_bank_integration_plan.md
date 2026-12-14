# Kế Hoạch Tích Hợp Ngân Hàng Casso (Multi-User OAuth 2.0) — Valence

**Mục tiêu:** Cho phép từng người dùng (multi-user) trên **Valence** tự liên kết tài khoản ngân hàng Việt Nam của họ thông qua **Casso (`cas.so` / `casso.vn`) OAuth 2.0 Authorization Code Flow**, ánh xạ vào tài khoản (`Accounts`) trong ứng dụng và tự động đồng bộ biến động giao dịch qua **Webhook + Sync API**.

**Kiến trúc & Nguyên tắc:**
- Tuân thủ kiến trúc hiện tại của monorepo: Spring Boot 4.1 (`backend/`), React 19 SPA (`frontend/`), PostgreSQL 16.
- **Không cần thêm dependency mới** ở backend: sử dụng `RestClient` có sẵn trong `spring-boot-starter-webmvc` để gọi Casso API và `javax.crypto` (Java 21) cho mã hóa **AES-256-GCM** / xác thực chữ ký **HMAC-SHA256**.
- Tiền tệ giữ nguyên `BigDecimal` (`NUMERIC(18, 2)`) xuyên suốt backend và `decimal.js` trên frontend.
- Tái sử dụng cơ chế tính số dư hướng sự kiện hiện có (`TransactionChangedEvent` → `AccountBalanceEventListener`).

---

## 1. Kiến Trúc & Luồng Hoạt Động

### 1.1. Luồng Liên Kết Ngân Hàng (OAuth 2.0 Authorization Code)

```mermaid
sequenceDiagram
    actor User
    participant FE as Frontend (React SPA)
    participant BE as Backend (Spring Boot)
    participant Casso as Casso OAuth & API

    User->>FE: Bấm "Liên kết ngân hàng (Casso)"
    FE->>BE: POST /api/v1/bank-connections/casso/authorize-url
    BE->>BE: Tạo state ngẫu nhiên (TTL 10 phút) gắn với user_id
    BE-->>FE: { authorizeUrl }
    FE->>Casso: Redirect tới https://oauth.casso.vn/auth/authorize?...
    User->>Casso: Đăng nhập Casso / Cas ID & xác nhận cấp quyền
    Casso-->>FE: Redirect về /bank-connections/callback?code=...&state=...
    FE->>BE: POST /api/v1/bank-connections/casso/callback { code, state }
    BE->>BE: Xác thực state thuộc đúng user & chưa dùng
    BE->>Casso: POST https://oauth.casso.vn/auth/token (Basic Auth + code)
    Casso-->>BE: { access_token, refresh_token, expires_in }
    BE->>BE: Mã hóa AES-256-GCM & lưu bank_connections
    BE-->>FE: ConnectionResponse (CONNECTED)

    FE->>BE: GET /api/v1/bank-connections/{id}/remote-accounts
    BE->>Casso: GET https://oauth.casso.vn/v2/accounts (Bearer token)
    Casso-->>BE: Danh sách tài khoản ngân hàng của user
    BE-->>FE: RemoteBankAccountResponse[]

    User->>FE: Chọn tài khoản ngân hàng & ví Valence để ánh xạ
    FE->>BE: POST /api/v1/bank-connections/{id}/links
    BE->>Casso: POST https://oauth.casso.vn/v2/webhooks (đăng ký webhook nếu chưa có)
    BE->>BE: Lưu bank_account_links (+ tạo Account BANK nếu chọn tạo mới)
    BE-->>FE: BankAccountLinkResponse
```

### 1.2. Luồng Đồng Bộ Giao Dịch Realtime (Webhook)

```mermaid
sequenceDiagram
    participant Casso as Casso Webhook
    participant BE as Backend (WebhookController)
    participant Service as BankTransactionIngestionService
    participant DB as PostgreSQL
    participant Listener as AccountBalanceEventListener

    Casso->>BE: POST /api/v1/webhooks/casso/{connectionId}<br/>Header: X-Casso-Signature / secure-token
    BE->>Service: Verify chữ ký/token theo connectionId
    alt Sai chữ ký hoặc connection không hợp lệ
        BE-->>Casso: 401 Unauthorized
    else Hợp lệ
        Service->>DB: Tra cứu bank_account_links theo accountNumber / bankAccId
        Service->>DB: Kiểm tra trùng lặp (external_provider, external_transaction_id)
        Service->>DB: Lưu Transactions (amount > 0, default category INCOME/EXPENSE)
        Service->>Listener: Publish TransactionChangedEvent(accountId)
        Listener->>DB: Tính lại accounts.current_balance
        BE-->>Casso: 200 OK
    end
```

---

## 2. Thiết Kế Cơ Sở Dữ Liệu

> **Lưu ý:** Giữ nguyên quy ước `snake_case`, PK `IDENTITY` (`BIGINT`), `created_at` / `updated_at` / `deleted_at` (`LocalDateTime`) theo [`docs/database.md`](./database.md).

### 2.1. Bảng mới `bank_connections`
Lưu trạng thái kết nối OAuth 2.0 giữa 1 user của Valence và nhà cung cấp ngân hàng (Casso).

| Cột | Kiểu dữ liệu | Ràng buộc / Ghi chú |
|---|---|---|
| `id` | `BIGINT` | PK, `IDENTITY` |
| `user_id` | `BIGINT` | `NOT NULL`, FK → `users(id)` |
| `provider` | `VARCHAR(30)` | `NOT NULL` (enum `BankProvider`: `CASSO`) |
| `status` | `VARCHAR(30)` | `NOT NULL` (enum `BankConnectionStatus`: `CONNECTED`, `REAUTH_REQUIRED`, `ERROR`, `DISCONNECTED`) |
| `encrypted_access_token` | `TEXT` | `NOT NULL` (mã hóa AES-256-GCM) |
| `encrypted_refresh_token` | `TEXT` | `NOT NULL` (mã hóa AES-256-GCM) |
| `token_expires_at` | `TIMESTAMP` | `NOT NULL` (Casso mặc định ~6 giờ / `21600s`) |
| `casso_webhook_id` | `VARCHAR(100)` | Nullable — ID webhook đã tạo trên Casso (dùng để xóa khi disconnect) |
| `encrypted_webhook_secret` | `TEXT` | Nullable — secret riêng dùng để xác thực webhook của connection này |
| `last_synced_at` | `TIMESTAMP` | Nullable |
| `last_error` | `TEXT` | Nullable — lưu thông điệp lỗi gần nhất (đã lược bỏ dữ liệu nhạy cảm) |
| `created_at` | `TIMESTAMP` | `NOT NULL` |
| `updated_at` | `TIMESTAMP` | `NOT NULL` |
| `deleted_at` | `TIMESTAMP` | Nullable (soft delete) |

- **Index:** `idx_bank_connections_user_deleted (user_id, deleted_at)`.

### 2.2. Bảng mới `bank_account_links`
Ánh xạ tài khoản ngân hàng phía Casso sang tài khoản (`Accounts`) trong Valence.

| Cột | Kiểu dữ liệu | Ràng buộc / Ghi chú |
|---|---|---|
| `id` | `BIGINT` | PK, `IDENTITY` |
| `connection_id` | `BIGINT` | `NOT NULL`, FK → `bank_connections(id)` |
| `account_id` | `BIGINT` | `NOT NULL`, FK → `accounts(id)` |
| `external_bank_account_id` | `VARCHAR(100)` | `NOT NULL` (ID tài khoản ngân hàng từ Casso) |
| `bank_code` | `VARCHAR(30)` | `NOT NULL` (VD: `VCB`, `TCB`, `MB`, `ACB`...) |
| `account_number` | `VARCHAR(50)` | `NOT NULL` |
| `account_holder_name` | `VARCHAR(150)` | Nullable |
| `auto_sync_enabled` | `BOOLEAN` | `NOT NULL`, default `true` |
| `sync_from_date` | `DATE` | `NOT NULL` — mốc ngày bắt đầu lấy giao dịch |
| `last_synced_at` | `TIMESTAMP` | Nullable |
| `created_at` | `TIMESTAMP` | `NOT NULL` |
| `updated_at` | `TIMESTAMP` | `NOT NULL` |
| `deleted_at` | `TIMESTAMP` | Nullable (soft delete) |

- **Index / Unique:**
  - `idx_bank_links_connection_account_num (connection_id, account_number, deleted_at)`
  - Ràng buộc unique mức service/DB cho cặp đang hoạt động `(connection_id, external_bank_account_id)` khi `deleted_at IS NULL`.

### 2.3. Bảng mới `oauth_states`
Lưu nonce `state` dùng 1 lần để chống tấn công CSRF trong luồng OAuth 2.0 (an toàn khi restart server).

| Cột | Kiểu dữ liệu | Ràng buộc / Ghi chú |
|---|---|---|
| `id` | `BIGINT` | PK, `IDENTITY` |
| `state_token` | `VARCHAR(128)` | `NOT NULL`, `UNIQUE` |
| `user_id` | `BIGINT` | `NOT NULL`, FK → `users(id)` |
| `provider` | `VARCHAR(30)` | `NOT NULL` (`CASSO`) |
| `expires_at` | `TIMESTAMP` | `NOT NULL` (TTL 10 phút) |
| `consumed_at` | `TIMESTAMP` | Nullable (đánh dấu đã sử dụng ngay khi callback) |
| `created_at` | `TIMESTAMP` | `NOT NULL` |

### 2.4. Mở rộng bảng `transactions` (Idempotency)
Thêm 2 cột nullable vào entity `Transactions`:
- `external_provider` (`VARCHAR(30)`, nullable — VD: `CASSO`)
- `external_transaction_id` (`VARCHAR(128)`, nullable — mã `id` / `reference` / `bank_tran_id` duy nhất từ Casso)
- **Unique Constraint / Index:** `uq_transactions_external_id (account_id, external_provider, external_transaction_id)` (PostgreSQL cho phép nhiều giá trị `NULL` cho các giao dịch nhập tay bình thường, nhưng chặn tuyệt đối ghi trùng giao dịch từ Casso).

---

## 3. Quy Tắc Nghiệp Vụ Cốt Lõi

1. **Ánh xạ Số Tiền & Danh Mục (Phù hợp với mô hình `Transactions` hiện tại):**
   - Trong Valence, `Transactions.amount` luôn là **số dương** (`BigDecimal > 0`) và chiều thu/chi được quyết định bởi `Categories.type` (`INCOME` hoặc `EXPENSE`) — xem `AccountsServiceImpl.updateAccountBalance`.
   - `Transactions.category` là **`NOT NULL`**, trong khi dữ liệu ngân hàng từ Casso chưa có danh mục.
   - Quy tắc chuyển đổi:
     - Nếu `cassoAmount > 0` (tiền vào): lưu `amount = cassoAmount.abs()`, gắn danh mục hệ thống mặc định **`Other Income`** (`CategoryType.INCOME`, đã seed sẵn trong `DefaultCategoriesSeedData`).
     - Nếu `cassoAmount < 0` (tiền ra): lưu `amount = cassoAmount.abs()`, gắn danh mục hệ thống mặc định **`Other Expense`** (`CategoryType.EXPENSE`, đã seed sẵn trong `DefaultCategoriesSeedData`).
     - Nếu `cassoAmount == 0`: bỏ qua.
   - Điền `merchant` từ `counterAccountName` (nếu có, cắt tối đa 255 ký tự) và `description` từ nội dung chuyển khoản (`description` / `tDescription`).
   - User có thể tự phân loại lại `category` và chỉnh sửa `merchant`/`description` sau đó; các lần đồng bộ sau **không ghi đè** giao dịch đã tồn tại.

2. **Đồng Bộ Số Dư (`initialBalance` vs `currentBalance`):**
   - Không ghi đè trực tiếp `accounts.current_balance` để tránh phá vỡ công thức `currentBalance = initialBalance + sum(INCOME) - sum(EXPENSE)` của `AccountBalanceEventListener`.
   - Khi user tạo tài khoản `BANK` mới từ Casso:
     - **Mặc định (chỉ đồng bộ từ thời điểm kết nối trở đi):** đặt `initialBalance = runningBalance` hiện tại của ngân hàng (hoặc `0` nếu Casso chưa trả về số dư). Mọi giao dịch phát sinh sau đó đi qua `TransactionChangedEvent` sẽ tự giữ `currentBalance` khớp với ngân hàng.
     - **Tùy chọn đồng bộ lịch sử (backfill theo `syncFromDate`):** nhập các giao dịch trong khoảng thời gian chọn, sau đó điều chỉnh `initialBalance = currentBankBalance - (sumSyncedIncome - sumSyncedExpense)` 1 lần duy nhất rồi kích hoạt `updateAccountBalance`.

3. **Chống Trùng Lặp (Idempotency) & Xử Lý Song Song:**
   - Webhook của Casso có thể retry khi mạng chậm hoặc chạy song song với nút "Đồng bộ ngay".
   - Trước khi insert, kiểm tra `existsByAccountIdAndExternalProviderAndExternalTransactionId(...)`.
   - Bọc thao tác insert trong cơ chế bắt `DataIntegrityViolationException` (nếu 2 request vào cùng mili-giây) và bỏ qua giao dịch đã tồn tại thay vì trả lỗi `500` cho Casso.

4. **Quản Lý Vòng Đời Token OAuth:**
   - Trước mỗi lần gọi Casso API cho user, kiểm tra `tokenExpiresAt`. Nếu còn dưới **5 phút** (hoặc đã hết hạn), tự động gọi `POST https://oauth.casso.vn/auth/token` với `grant_type=refresh_token`.
   - Dùng khóa đồng bộ theo `connectionId` để tránh 2 request đồng thời cùng refresh 1 token.
   - Nếu refresh thất bại với `400`/`401` (user đã thu hồi quyền phía Casso), cập nhật `status = REAUTH_REQUIRED` và hiển thị cảnh báo trên UI để user kết nối lại.

---

## 4. Thiết Kế REST API (`/api/v1`)

### 4.1. Endpoints cho User (Yêu cầu JWT Bearer)

| Method | Endpoint | Mô tả |
|---|---|---|
| `POST` | `/api/v1/bank-connections/casso/authorize-url` | Sinh `state` chống CSRF và trả về URL ủy quyền OAuth 2.0 của Casso |
| `POST` | `/api/v1/bank-connections/casso/callback` | Nhận `{ code, state }`, đổi token với Casso, mã hóa & lưu `bank_connections` |
| `GET` | `/api/v1/bank-connections` | Lấy danh sách kết nối ngân hàng & các tài khoản đã liên kết của user hiện tại |
| `GET` | `/api/v1/bank-connections/{id}/remote-accounts` | Gọi Casso `GET /v2/accounts` trả về danh sách tài khoản ngân hàng user có thể chọn liên kết |
| `POST` | `/api/v1/bank-connections/{id}/links` | Ánh xạ 1 tài khoản ngân hàng Casso với `accountId` có sẵn hoặc tạo mới `Account` (`type = BANK`), đồng thời tự đăng ký Webhook trên Casso (`income_only: false`) |
| `PATCH` | `/api/v1/bank-connections/{id}/links/{linkId}` | Bật/tắt `autoSyncEnabled` cho từng tài khoản |
| `DELETE` | `/api/v1/bank-connections/{id}/links/{linkId}` | Hủy liên kết 1 tài khoản ngân hàng (giữ lại toàn bộ lịch sử giao dịch trong Valence) |
| `POST` | `/api/v1/bank-connections/{id}/sync` | Ép đồng bộ ngay (`POST /v2/sync` + `GET /v2/transactions` từ `lastSyncedAt`/`syncFromDate`) |
| `DELETE` | `/api/v1/bank-connections/{id}` | Ngắt toàn bộ kết nối Casso (gọi xóa Webhook trên Casso, đánh dấu `DISCONNECTED` + xóa token) |

### 4.2. Endpoint Nhận Webhook (Public — Không dùng JWT)

| Method | Endpoint | Mô tả |
|---|---|---|
| `POST` | `/api/v1/webhooks/casso/{connectionId}` | Nhận payload biến động giao dịch realtime từ Casso. Xác thực qua `X-Casso-Signature` (Webhook V2) hoặc `secure-token` bằng so sánh thời gian hằng (`MessageDigest.isEqual`). Trả về `200 OK` nhanh. |

---

## 5. Bảo Mật & Biến Môi Trường

### 5.1. Biến môi trường mới (`.env.example` & `backend/src/main/resources/application.yaml`)

```yaml
app:
  bank-integration:
    token-encryption-key: ${BANK_TOKEN_ENCRYPTION_KEY:} # 32-byte Base64 key cho AES-256-GCM
    casso:
      enabled: ${CASSO_ENABLED:false}
      client-id: ${CASSO_CLIENT_ID:}
      client-secret: ${CASSO_CLIENT_SECRET:}
      authorize-url: ${CASSO_AUTHORIZE_URL:https://oauth.casso.vn/auth/authorize}
      token-url: ${CASSO_TOKEN_URL:https://oauth.casso.vn/auth/token}
      api-base-url: ${CASSO_API_BASE_URL:https://oauth.casso.vn/v2}
      redirect-uri: ${CASSO_REDIRECT_URI:http://localhost:5173/bank-connections/callback}
      webhook-base-url: ${CASSO_WEBHOOK_BASE_URL:https://api.valenceapp.dev}
      scopes: ${CASSO_SCOPES:webhook transaction}
```

### 5.2. Checklist Bảo Mật
- **Mã hóa tại nghỉ (Encryption at Rest):** Toàn bộ `access_token`, `refresh_token`, `webhook_secret` mã hóa bằng **AES-256-GCM** với random 12-byte IV cho mỗi bản ghi (`base64(iv || ciphertext || tag)`).
- **SecurityConfig:** Chỉ mở `permitAll()` cho `POST /api/v1/webhooks/casso/**`; mọi endpoint `/api/v1/bank-connections/**` bắt buộc JWT xác thực và kiểm tra chặt quyền sở hữu `connection.user.id == currentUser.id`.
- **Rate Limiting:** Bổ sung bucket riêng cho webhook endpoint (tránh bị chặn oan khi nhiều giao dịch đổ về cùng lúc nhưng vẫn chống flood).
- **Logging:** Tuyệt đối không ghi `access_token`, `refresh_token`, `client_secret`, `code`, hoặc `secure_token` ra log SLF4J.
- **Nginx Production (`https://api.valenceapp.dev`):** Đảm bảo không strip custom header (`X-Casso-Signature`, `secure-token`) khi reverse proxy vào Spring Boot `:8080`.

---

## 6. Lộ Trình Triển Khai Theo Task

### Task 1: Cấu Hình, Properties & Mã Hóa Token (Backend)
- [ ] **Task 1 Complete**
- **Files:**
  - Modify: `backend/src/main/resources/application.yaml`, `.env.example`
  - Create: `backend/src/main/java/com/khanhpham/financetracker/config/CassoProperties.java`
  - Create: `backend/src/main/java/com/khanhpham/financetracker/util/TokenEncryptionUtil.java`
  - Create: `backend/src/test/java/com/khanhpham/financetracker/util/TokenEncryptionUtilTest.java`
- **Chi tiết:** Cấu hình `@ConfigurationProperties(prefix = "app.bank-integration")`; triển khai `encrypt()`/`decrypt()` dùng AES-256-GCM và unit test round-trip, random IV, sai key/tampered ciphertext.

### Task 2: Entities, Enums & Repositories (Backend)
- [ ] **Task 2 Complete**
- **Files:**
  - Create: `backend/src/main/java/com/khanhpham/financetracker/model/enums/BankProvider.java`
  - Create: `backend/src/main/java/com/khanhpham/financetracker/model/enums/BankConnectionStatus.java`
  - Create: `backend/src/main/java/com/khanhpham/financetracker/model/BankConnections.java`
  - Create: `backend/src/main/java/com/khanhpham/financetracker/model/BankAccountLinks.java`
  - Create: `backend/src/main/java/com/khanhpham/financetracker/model/OAuthStates.java`
  - Modify: `backend/src/main/java/com/khanhpham/financetracker/model/Transactions.java`
  - Create: `BankConnectionsRepository.java`, `BankAccountLinksRepository.java`, `OAuthStatesRepository.java`
  - Modify: `TransactionsRepository.java` (thêm hàm kiểm tra `existsByAccountIdAndExternalProviderAndExternalTransactionId`)
- **Chi tiết:** Đảm bảo đúng chuẩn `IDENTITY`, `LocalDateTime`, soft delete `deleted_at`, index và ràng buộc unique cho idempotency.

### Task 3: Casso API Client (`RestClient`) & Token Manager (Backend)
- [ ] **Task 3 Complete**
- **Files:**
  - Create: `backend/src/main/java/com/khanhpham/financetracker/config/CassoClientConfig.java`
  - Create: `backend/src/main/java/com/khanhpham/financetracker/service/casso/CassoApiClient.java`
  - Create: `backend/src/main/java/com/khanhpham/financetracker/service/casso/CassoTokenService.java`
  - Create: DTOs giao tiếp Casso (`CassoTokenResponse`, `CassoAccountDto`, `CassoTransactionDto`, `CassoWebhookRequest`, `CassoWebhookPayload`)
  - Create: Unit tests với `MockRestServiceServer` / Mockito cho exchange code, refresh token, lỗi 401 → `REAUTH_REQUIRED`.
- **Chi tiết:** Hỗ trợ timeout kết nối/đọc rõ ràng (5s connect, 15s read), tự động refresh token khi sắp hết hạn.

### Task 4: Bank Connection & Account Linking Service + Controller (Backend)
- [ ] **Task 4 Complete**
- **Files:**
  - Create: `BankConnectionService.java`, `BankConnectionServiceImpl.java`
  - Create: `BankConnectionController.java` (`/api/v1/bank-connections`)
  - Create: Request/Response DTOs (`AuthorizeUrlResponse`, `OAuthCallbackRequest`, `BankConnectionResponse`, `RemoteBankAccountResponse`, `CreateBankAccountLinkRequest`, `BankAccountLinkResponse`, `BankSyncResponse`)
  - Modify: `GlobalExceptionHandler.java` (thêm exception cho `BankConnectionNotFoundException`, `InvalidOAuthStateException`, `CassoIntegrationException`)
  - Create: Unit tests & MockMvc tests cho toàn bộ luồng authorize → callback → list remote accounts → link → disconnect.

### Task 5: Webhook Endpoint & Transaction Ingestion Engine (Backend)
- [ ] **Task 5 Complete**
- **Files:**
  - Create: `BankTransactionIngestionService.java`, `BankTransactionIngestionServiceImpl.java`
  - Create: `CassoWebhookController.java` (`/api/v1/webhooks/casso/{connectionId}`)
  - Create: `CassoSignatureVerifier.java` (verify `X-Casso-Signature` / `secure-token` constant-time)
  - Modify: `SecurityConfig.java` (permitAll cho `POST /api/v1/webhooks/casso/**`)
  - Modify: `RateLimitingFilter.java` (tách bucket rate-limit cho webhook)
  - Create: Unit tests & MockMvc tests (verify chữ ký hợp lệ/không hợp lệ, giao dịch tiền vào/tiền ra, idempotency gửi trùng 2 lần chỉ tạo 1 transaction, cập nhật `current_balance` qua `TransactionChangedEvent`).

### Task 6: Frontend UI (`frontend/`)
- [ ] **Task 6 Complete**
- **Files:**
  - Create: `frontend/src/features/bank-connections/api.ts` (đi qua `src/lib/api-client.ts`)
  - Create: `frontend/src/features/bank-connections/types.ts`
  - Create: `frontend/src/features/bank-connections/pages/CassoCallbackPage.tsx`
  - Create: `frontend/src/features/bank-connections/components/BankConnectionsSection.tsx`
  - Create: `frontend/src/features/bank-connections/components/LinkBankAccountModal.tsx`
  - Modify: `frontend/src/app/router.tsx` & `frontend/src/app/routeLoaders.ts` (thêm route `/bank-connections/callback` trong `ProtectedRoute`)
  - Modify: `frontend/src/features/accounts/pages/AccountsPage.tsx` (tích hợp khu vực quản lý kết nối ngân hàng, badge trạng thái `CONNECTED` / `REAUTH_REQUIRED`, nút **Liên kết ngân hàng**, **Đồng bộ ngay**, **Ngắt kết nối**)
  - Create: Frontend unit tests cho API client hooks, mapping modal & callback state handling.
- **Chi tiết:** Hiển thị số tiền qua `src/lib/money.ts` (`decimal.js`), hỗ trợ Light/Dark theme, thông báo trạng thái qua `toastStore`.

### Task 7: Kiểm Thử End-to-End & Cập Nhật Tài Liệu
- [ ] **Task 7 Complete**
- **Kiểm thử local:**
  - Chạy `mvn -f backend/pom.xml test`, `npm --prefix frontend run lint`, `npm --prefix frontend run build`, frontend tests.
  - Dùng Cloudflare Tunnel hoặc ngrok trỏ về `http://localhost:8080` để test luồng OAuth callback & Webhook thật từ Casso Sandbox/Production.
- **Cập nhật docs sau khi hoàn tất code:**
  - Cập nhật trạng thái endpoint trong [`docs/api.md`](./api.md).
  - Cập nhật bảng mới trong [`docs/database.md`](./database.md) và [`docs/architecture/database-schema.md`](./architecture/database-schema.md).
  - Cập nhật biến môi trường trong [`docs/guides/environment-variables.md`](./guides/environment-variables.md) và tiến độ trong [`docs/roadmap.md`](./roadmap.md).

---

## 7. Rủi Ro & Hướng Mở Rộng (Giai Đoạn Sau)

- **Chênh lệch phiên bản Casso API (`v2` vs `Casso Flow v3`):** Sau khi đăng ký `client_id` trên cổng developer của Casso, cần đối chiếu lại exact payload của `GET /accounts`, `GET /transactions` và header chữ ký (`X-Casso-Signature` vs `secure-token`) của gói tài khoản thực tế trước khi bật `CASSO_ENABLED=true`.
- **Chuyển khoản nội bộ (Internal Transfer):** Nếu user liên kết 2 tài khoản ngân hàng và tự chuyển tiền qua lại giữa 2 tài khoản đó, phiên bản đầu sẽ ghi nhận 1 giao dịch `EXPENSE` và 1 giao dịch `INCOME`. Có thể bổ sung thuật toán nhận diện chuyển khoản nội bộ (khớp `counterAccountNumber` thuộc cùng user trong cửa sổ thời gian ngắn) ở giai đoạn sau.
- **Tự động phân loại danh mục (Auto-Categorization):** Sau khi có dữ liệu giao dịch ổn định, có thể thêm bộ quy tắc từ khóa (`keyword → category_id`) hoặc kết hợp AI phân loại thay vì luôn gắn `Other Income` / `Other Expense`.
- **Dọn dẹp định kỳ (`@Scheduled`):** Bổ sung job dọn các bản ghi `oauth_states` quá hạn và tự động chạy fallback sync mỗi ngày để vá các giao dịch bị miss nếu server từng downtime khi webhook bắn tới.
