# Kế Hoạch Tích Hợp Ngân Hàng Cá Nhân Qua SePay — Valence

**Mục tiêu:** Tự động đồng bộ giao dịch ngân hàng cá nhân thật (tiền vào & tiền ra) vào **Valence** thông qua **SePay (`my.sepay.vn`) Webhook** (kèm tùy chọn đồng bộ thủ công qua **SePay API v2**). Phù hợp cho nhu cầu sử dụng cá nhân (1 người dùng tự liên kết tài khoản ngân hàng của mình trên web SePay — không cần pháp nhân doanh nghiệp hay duyệt OAuth Open Banking).

**Kiến trúc & Nguyên tắc:**
- Siêu gọn nhẹ, không cần luồng OAuth 2.0 hay lưu trữ refresh token phức tạp.
- **Không cần thêm dependency mới** ở backend: dùng `RestClient` có sẵn trong Spring Boot 4.1 (`spring-boot-starter-webmvc`) cho tùy chọn Sync API v2, `javax.crypto.Mac` (`HmacSHA256`) và `MessageDigest.isEqual` (Java 21) để xác thực webhook theo thời gian hằng.
- Tiền tệ giữ nguyên `BigDecimal` (`NUMERIC(18, 2)`) xuyên suốt backend và `decimal.js` trên frontend.
- Tái sử dụng hoàn toàn cơ chế tính số dư hướng sự kiện hiện có (`TransactionChangedEvent` → `AccountBalanceEventListener`).

---

## 1. Kiến Trúc & Luồng Hoạt Động

### 1.1. Thiết Lập 1 Lần Trên Web SePay (`my.sepay.vn`)
1. Đăng ký tài khoản cá nhân trên SePay và liên kết tài khoản ngân hàng thật của bạn.
   > **Lưu ý ngân hàng cá nhân hỗ trợ đủ tài khoản chính + Tiền vào + Tiền ra** (theo [Ngân hàng hỗ trợ webhook](https://developer.sepay.vn/vi/sepay-webhooks/tai-khoan-ngan-hang#ngan-hang-ho-tro)): **ACB, MBBank, Sacombank, TPBank, VietinBank**. (BIDV cá nhân và VPBank NEO cá nhân chỉ nhận qua VA và không có Tiền ra; Vietcombank chỉ hỗ trợ doanh nghiệp/hộ kinh doanh qua VA; Techcombank hiện chưa có trong danh sách webhook SePay).
2. Vào **Webhooks** (`my.sepay.vn`) → **Thêm webhook**:
   - **URL nhận:** `https://api.valenceapp.dev/api/v1/webhooks/sepay` *(khi test local: ưu tiên `sepay webhook listen` hoặc URL Cloudflare Tunnel / ngrok; không dùng `localhost` hay IP nội bộ)*.
   - **Sự kiện bắn webhook:** Chọn **Tất cả** (gồm cả **Tiền vào** và **Tiền ra**) để ghi nhận đủ thu & chi. Không bật **Dùng để xác thực thanh toán** (tùy chọn đó dành cho xác nhận đơn hàng trả `{"success": false}` khi không khớp).
   - **Kiểu chứng thực:** **HMAC-SHA256** *(khuyến nghị — ký `{timestamp}.{raw_body}` và gửi `X-SePay-Signature` + `X-SePay-Timestamp`)* hoặc **API Key** (`Authorization: Apikey <KEY>`). Lưu khóa bí mật vào biến môi trường `.env` (`SEPAY_WEBHOOK_SECRET` hoặc `SEPAY_WEBHOOK_API_KEY`).
   - **Trạng thái phản hồi yêu cầu:** HTTP `200`/`201` với JSON `{"success": true}` trong vòng 30 giây.
   - **Sau khi go-live:** Bật **Tự động gửi lại khi server trả lỗi** (lịch Fibonacci 1, 1, 2, 3, 5, 8, 13 phút — tổng 8 lần ~33 phút) và **Bật cảnh báo khi webhook gặp lỗi liên tiếp**.
3. *(Tùy chọn — nếu muốn có nút "Đồng bộ lịch sử thủ công"):* Tạo **API Key / Token** trên SePay (**Cài đặt công ty → API Keys**) và điền vào `SEPAY_API_TOKEN` trong `.env`. (Sandbox dùng token riêng với `https://userapi-sandbox.sepay.vn/v2`).

### 1.2. Luồng Đồng Bộ Giao Dịch Realtime (SePay Webhook)

```mermaid
sequenceDiagram
    participant Bank as Ngân hàng thật
    participant SePay as SePay (my.sepay.vn)
    participant BE as Valence Backend (Spring Boot)
    participant DB as PostgreSQL
    participant Listener as AccountBalanceEventListener

    Bank->>SePay: Biến động số dư (tiền vào / tiền ra)
    SePay->>BE: POST /api/v1/webhooks/sepay<br/>HMAC-SHA256 (X-SePay-Signature + X-SePay-Timestamp)<br/>hoặc Authorization: Apikey <KEY>
    BE->>BE: Xác thực trên raw body (constant-time)
    alt Sai chữ ký / API Key / Timestamp lệch > 5 phút
        BE-->>SePay: 401 Unauthorized
    else Hợp lệ
        BE->>DB: Tra cứu bank_account_mappings theo account_number (+ gateway)
        BE->>DB: Kiểm tra idempotency (external_provider='SEPAY', external_webhook_id=id)
        BE->>DB: Lưu Transactions (amount > 0, reference_code, category Other Income / Other Expense)
        BE->>Listener: Publish TransactionChangedEvent(accountId)
        Listener->>DB: Tính lại accounts.current_balance
        BE-->>SePay: 200 OK { "success": true }
    end
```

### 1.3. Cấu Trúc Payload Webhook Từ SePay (`developer.sepay.vn`)

```json
{
  "id": 92704,
  "gateway": "Vietcombank",
  "transactionDate": "2024-07-02 11:08:33",
  "accountNumber": "1017588888",
  "subAccount": "",
  "code": "SEVN63DC8E5C",
  "content": "SEVN63DC8E5C chuyen tien",
  "transferType": "in",
  "description": "NGUYEN VAN A chuyen tien",
  "transferAmount": 5000000,
  "accumulated": 105000000,
  "referenceCode": "FT24012345678"
}
```

---

## 2. Thiết Kế Cơ Sở Dữ Liệu

> Tuân thủ quy ước `snake_case`, PK `IDENTITY` (`BIGINT`), `created_at` / `updated_at` / `deleted_at` (`LocalDateTime`) theo [`docs/database.md`](./database.md).

### 2.1. Bảng mới `bank_account_mappings`
Ánh xạ số tài khoản ngân hàng nhận từ SePay sang đúng ví (`Accounts`) trong Valence.

| Cột | Kiểu dữ liệu | Ràng buộc / Ghi chú |
|---|---|---|
| `id` | `BIGINT` | PK, `IDENTITY` |
| `user_id` | `BIGINT` | `NOT NULL`, FK → `users(id)` |
| `account_id` | `BIGINT` | `NOT NULL`, FK → `accounts(id)` (ví `BANK` trong Valence) |
| `provider` | `VARCHAR(30)` | `NOT NULL`, default `'SEPAY'` (enum `BankProvider`: `SEPAY`) |
| `gateway` | `VARCHAR(60)` | Nullable — tên ngân hàng SePay gửi về (VD: `Vietcombank`, `MBBank`, `ACB`, `Techcombank`) |
| `account_number` | `VARCHAR(50)` | `NOT NULL` — số tài khoản ngân hàng (khớp `accountNumber` từ SePay) |
| `sub_account` | `VARCHAR(50)` | Nullable — tài khoản ảo/phụ (nếu có) |
| `auto_sync_enabled` | `BOOLEAN` | `NOT NULL`, default `true` |
| `sepay_bank_account_id` | `VARCHAR(64)` | Nullable — UUID tài khoản trên SePay (`id` từ `GET /v2/bank-accounts`), dùng lọc `bank_account_id` khi sync API v2 |
| `last_synced_at` | `TIMESTAMP` | Nullable — thời điểm nhận giao dịch gần nhất |
| `last_api_transaction_id` | `VARCHAR(64)` | Nullable — lưu UUID giao dịch cuối cùng để truyền `since_id` khi đồng bộ thủ công qua API v2 *(lưu ý: khác với Webhook `id` dạng integer)* |
| `last_reported_balance` | `NUMERIC(18, 2)` | Nullable (`BigDecimal`) — số dư thực tế (`accumulated`) mới nhất ngân hàng báo qua SePay |
| `last_reported_balance_at` | `TIMESTAMP` | Nullable — mốc thời gian của `last_reported_balance` (tránh webhook cũ ghi đè số dư mới hơn) |
| `created_at` | `TIMESTAMP` | `NOT NULL` |
| `updated_at` | `TIMESTAMP` | `NOT NULL` |
| `deleted_at` | `TIMESTAMP` | Nullable (soft delete) |

- **Index & Ràng buộc:**
  - `idx_bank_mappings_account_num (provider, account_number, deleted_at)` — tra cứu nhanh khi Webhook bắn về.
  - `idx_bank_mappings_user_deleted (user_id, deleted_at)`.
  - Mỗi cặp `(provider, account_number, sub_account)` đang hoạt động (`deleted_at IS NULL`) chỉ ánh xạ tới **1** ví Valence duy nhất, và mỗi `account_id` chỉ có tối đa **1** mapping đang hoạt động để tránh định tuyến nhập nhằng.

### 2.2. Mở rộng bảng `transactions` (Idempotency & Đối chiếu)
Thêm các cột nullable vào entity `Transactions`:
- `external_provider` (`VARCHAR(30)`, nullable — `'SEPAY'`)
- `external_webhook_id` (`VARCHAR(64)`, nullable — `String.valueOf(payload.id)` từ Webhook, vốn là **integer**)
- `external_api_id` (`VARCHAR(64)`, nullable — `id` từ API v2 `GET /v2/transactions`, vốn là **UUID string**)
- `external_reference_code` (`VARCHAR(128)`, nullable — `referenceCode` từ Webhook / `reference_number` từ API v2; *không unique và có thể rỗng*, chỉ dùng tra cứu/đối soát với ngân hàng)
- **Unique Constraints:**
  - `uq_transactions_external_webhook_id (account_id, external_provider, external_webhook_id)` — chặn trùng khi Webhook retry hoặc replay.
  - `uq_transactions_external_api_id (account_id, external_provider, external_api_id)` — chặn trùng giữa các lần sync thủ công API v2.
  - *(PostgreSQL cho phép nhiều `NULL` với giao dịch nhập tay).*
  - **Vì sao phải tách 2 cột ID?** Theo tài liệu SePay, Webhook `id` (integer) và API v2 `id` (UUID) là **hai định danh khác nhau** — không được dedupe chéo bằng 1 cột ID duy nhất.

---

## 3. Quy Tắc Nghiệp Vụ Cốt Lõi

1. **Ánh xạ Số Tiền, Chiều Giao Dịch & Danh Mục:**
   - Trong Valence, `Transactions.amount` luôn là **số dương** (`BigDecimal > 0`) và chiều thu/chi được quyết định bởi `Categories.type` (`INCOME` / `EXPENSE`) — xem `AccountsServiceImpl.updateAccountBalance`.
   - Quy tắc chuyển đổi từ SePay:
     - `transferType = "in"` → `amount = transferAmount` (`BigDecimal`), gắn danh mục mặc định hệ thống **`Other Income`** (`CategoryType.INCOME`, đã có sẵn trong `DefaultCategoriesSeedData`).
     - `transferType = "out"` → `amount = transferAmount` (`BigDecimal`), gắn danh mục mặc định hệ thống **`Other Expense`** (`CategoryType.EXPENSE`, đã có sẵn trong `DefaultCategoriesSeedData`).
     - Nếu `transferAmount <= 0` hoặc `transferType` không hợp lệ: bỏ qua an toàn, vẫn trả `200 OK { "success": true }` để tránh SePay retry vô hạn.
   - `transactionDate`: parse chuỗi `yyyy-MM-dd HH:mm:ss` (múi giờ `Asia/Ho_Chi_Minh`) sang `LocalDate`.
   - `merchant`: đặt theo `gateway` (Webhook) hoặc `bank_brand_name` (API v2), tối đa 255 ký tự.
   - `description`: ưu tiên `content` (Webhook) / `transaction_content` (API v2), fallback sang `description`.
   - `external_reference_code`: lưu riêng `referenceCode` (Webhook) / `reference_number` (API v2) để dễ đối chiếu và tra cứu qua `GET /v2/transactions?reference_number=...`.
   - User có thể tự đổi lại `category`, `merchant`, `description` trên giao diện Valence sau khi giao dịch được đồng bộ; các lần sync sau **không ghi đè** bản ghi đã tồn tại.
   - **Khác biệt schema giữa Webhook và API v2** (cần mapper riêng trong `SepayApiClient`):
     - Webhook: `id` (int), `transferAmount`, `content`, `transactionDate`, `accountNumber`, `subAccount`, `gateway`, `referenceCode`.
     - API v2 `/v2/transactions`: `id` (UUID), `amount_in` / `amount_out`, `transaction_content`, `transaction_date`, `account_number`, `va`, `bank_brand_name`, `reference_number`, `bank_account_id` (UUID), `va_id` (UUID).

2. **Đồng Bộ & Đối Chiếu Số Dư (`initialBalance`, `currentBalance` & `accumulated`):**
   - Trước khi bật ánh xạ một tài khoản `BANK` trong Valence, đặt `initialBalance` của ví bằng số dư hiện tại của ngân hàng (có thể lấy sẵn từ `GET /v2/bank-accounts` nếu đã bật `SEPAY_API_TOKEN`, hoặc nhập tay 1 lần).
   - Từ thời điểm đó trở đi, mỗi giao dịch SePay Webhook đổ về sẽ publish `TransactionChangedEvent(accountId)` → `AccountBalanceEventListener` tự động tính lại `currentBalance = initialBalance + sum(INCOME) - sum(EXPENSE)` khớp với số dư thực tế.
   - **Cập nhật `last_reported_balance` an toàn:** Khi Webhook gửi kèm `accumulated` (hoặc khi đồng bộ API v2), chỉ cập nhật `last_reported_balance` và `last_reported_balance_at` khi `accumulated != null` (bỏ qua giá trị `0` bất thường nếu ngân hàng không hỗ trợ trả số dư lũy kế) **và** mốc thời gian giao dịch `>= last_reported_balance_at` (tránh webhook retry đến trễ ghi đè lên số dư mới hơn).
   - **Đối chiếu & Khớp số dư (Reconciliation):** API trả về `balanceDiscrepancy = lastReportedBalance - account.currentBalance` (`BigDecimal`, hoặc `null` nếu ngân hàng không hỗ trợ trả `accumulated` như MBBank). Không bao giờ ghi đè trực tiếp `accounts.current_balance`; khi cần khớp số dư (VD: miss giao dịch, nhập sai ban đầu, hoặc ngân hàng không trả `accumulated`), user bấm **"Khớp số dư"** (`POST /api/v1/bank-mappings/{id}/reconcile-balance` với body tùy chọn `{ "actualBalance": BigDecimal }`): nếu có `actualBalance` thì dùng số user nhập, ngược lại dùng `lastReportedBalance` từ SePay, rồi tính lại `initialBalance = targetBalance - (sumIncome - sumExpense)` và chạy `updateAccountBalance(accountId)`, giữ nguyên toàn vẹn lịch sử giao dịch và báo cáo thu/chi.

3. **Chống Trùng Lặp (Idempotency) & Unmapped Account:**
   - **Webhook:** Kiểm tra `existsByAccountIdAndExternalProviderAndExternalWebhookId(...)` và bắt `DataIntegrityViolationException` nếu 2 request đến cùng lúc → bỏ qua bản ghi trùng và trả `200 OK { "success": true }`.
   - **Sync thủ công API v2:**
     - Chặn trùng lặp lại bằng `external_api_id` (UNIQUE).
     - Vì Webhook `id` (int) ≠ API v2 `id` (UUID), trước khi insert bản ghi mới từ API v2, kiểm tra soft-match đối chiếu các giao dịch đã có của cùng `account_id` (có `external_webhook_id != NULL` nhưng `external_api_id == NULL`) theo bộ `(transactionDate, amount, category.type, external_reference_code, description)`. Nếu khớp → chỉ cập nhật bổ sung `external_api_id` lên bản ghi cũ thay vì tạo giao dịch trùng.
   - Nếu `accountNumber` từ Webhook chưa được ánh xạ (hoặc `auto_sync_enabled = false`), ghi log `INFO`/`WARN` (mask `accountNumber` còn 4 số cuối, không log nội dung/tên) và trả `200 OK { "success": true }` để SePay không retry liên tục.

---

## 4. Thiết Kế REST API (`/api/v1`)

### 4.1. Endpoint Nhận Webhook Từ SePay (Public — Xác thực bằng SePay API Key)

| Method | Endpoint | Mô tả |
|---|---|---|
| `POST` | `/api/v1/webhooks/sepay` | Nhận JSON biến động giao dịch từ SePay. Xác thực **HMAC-SHA256** (`X-SePay-Signature` + `X-SePay-Timestamp` trên raw body, khuyến nghị) hoặc fallback `Authorization: Apikey <KEY>` (constant-time). Trả về `200 OK` với `{"success": true}`. |

### 4.2. Endpoints Quản Lý Ánh Xạ Tài Khoản (Yêu cầu JWT Bearer)

| Method | Endpoint | Mô tả |
|---|---|---|
| `GET` | `/api/v1/bank-mappings` | Danh sách ánh xạ SePay của user hiện tại (kèm `lastReportedBalance`, `lastReportedBalanceAt`, `balanceDiscrepancy`) |
| `POST` | `/api/v1/bank-mappings` | Tạo ánh xạ giữa `accountId` (ví Valence) ↔ `{ accountNumber, gateway, subAccount }` |
| `PATCH` | `/api/v1/bank-mappings/{id}` | Cập nhật `accountNumber`, `gateway`, hoặc bật/tắt `autoSyncEnabled` |
| `DELETE` | `/api/v1/bank-mappings/{id}` | Soft-delete ánh xạ (giữ nguyên toàn bộ lịch sử giao dịch đã lưu) |
| `POST` | `/api/v1/bank-mappings/{id}/reconcile-balance` | Điều chỉnh `initialBalance` của ví Valence để `currentBalance` khớp với `actualBalance` (nếu user nhập) hoặc `lastReportedBalance` từ SePay (không sửa/xóa giao dịch) |
| `GET` | `/api/v1/bank-mappings/remote-accounts` | *(Tùy chọn — khi có `SEPAY_API_TOKEN`)* Gọi `GET https://userapi.sepay.vn/v2/bank-accounts` lấy danh sách TK ngân hàng & `accumulated` từ SePay để chọn ánh xạ nhanh |
| `POST` | `/api/v1/bank-mappings/{id}/sync` | *(Tùy chọn — khi có `SEPAY_API_TOKEN`)* Gọi `GET https://userapi.sepay.vn/v2/transactions` với `since_id=<last_api_transaction_id>&transaction_date_sort=asc&per_page=100` (kèm `bank_account_id` nếu có), đọc hết tất cả trang (`meta.pagination.has_more`), pause/backoff tránh vượt rate limit **3 req/s** (HTTP 429), đối chiếu soft-match tránh trùng giao dịch từ Webhook rồi mới cập nhật `last_api_transaction_id` và `last_reported_balance`. |

---

## 5. Cấu Hình & Bảo Mật

### 5.1. Biến Môi Trường Mới (`.env.example` & `backend/src/main/resources/application.yaml`)

```yaml
app:
  sepay:
    enabled: ${SEPAY_ENABLED:false}
    webhook-auth-mode: ${SEPAY_WEBHOOK_AUTH_MODE:HMAC} # HMAC (khuyến nghị) hoặc API_KEY
    webhook-secret: ${SEPAY_WEBHOOK_SECRET:}           # Dùng khi webhook-auth-mode=HMAC
    webhook-api-key: ${SEPAY_WEBHOOK_API_KEY:}         # Dùng khi webhook-auth-mode=API_KEY
    webhook-max-timestamp-skew-seconds: ${SEPAY_WEBHOOK_MAX_SKEW_SECONDS:300}
    api-base-url: ${SEPAY_API_BASE_URL:https://userapi.sepay.vn/v2} # Sandbox: https://userapi-sandbox.sepay.vn/v2
    api-token: ${SEPAY_API_TOKEN:} # Tùy chọn: chỉ cần nếu dùng nút đồng bộ thủ công qua SePay API v2
```

### 5.2. Checklist Bảo Mật
- **SecurityConfig:** Mở `permitAll()` cho duy nhất `POST /api/v1/webhooks/sepay`; toàn bộ `/api/v1/bank-mappings/**` yêu cầu JWT và kiểm tra sở hữu `mapping.user.id == currentUser.id` và `account.user.id == currentUser.id`.
- **Xác thực Webhook (Fail-closed):**
  - Nếu `app.sepay.enabled=false` hoặc secret/api-key tương ứng rỗng → từ chối request (`503` hoặc `401`).
  - **HMAC-SHA256 (khuyến nghị):** Đọc **raw request body bytes** (trước khi Jackson parse JSON), kiểm tra `X-SePay-Timestamp` lệch ≤ 5 phút (chống replay), tính `HMAC-SHA256("{timestamp}.{raw_body}", webhookSecret)`, so sánh với `X-SePay-Signature` (bóc tiền tố `sha256=`) bằng `MessageDigest.isEqual`.
  - **API Key (fallback):** So sánh header `Authorization` (bóc tiền tố `Apikey `) bằng `MessageDigest.isEqual`.
- **Rate Limiting:** Cấu hình bucket riêng cho `/api/v1/webhooks/sepay` trong `RateLimitingFilter`.
- **Logging & Dữ liệu cá nhân:** Không bao giờ log `SEPAY_WEBHOOK_SECRET`, `SEPAY_WEBHOOK_API_KEY`, `SEPAY_API_TOKEN`, header `Authorization`, `X-SePay-Signature`, nội dung chuyển khoản (`content`/`description`), hay tên chủ tài khoản. Chỉ log định danh (`id`, `amount`, `status`) và mask `accountNumber` còn 4 số cuối.

---

## 6. Lộ Trình Triển Khai Theo Task

### Task 1: Cấu Hình & Schema Database (Backend)
- [x] **Task 1 Complete**
- **Files:**
  - Modify: `backend/src/main/resources/application.yaml`, `.env.example`
  - Create: `backend/src/main/java/com/khanhpham/financetracker/config/SepayProperties.java`
  - Create: `BankProvider.java` (`SEPAY`), `BankAccountMappings.java`, `BankAccountMappingsRepository.java`
  - Modify: `Transactions.java` (thêm `externalProvider`, `externalWebhookId`, `externalApiId`, `externalReferenceCode` và 2 unique constraint `uq_transactions_external_webhook_id`, `uq_transactions_external_api_id`)
  - Modify: `TransactionsRepository.java` (thêm `existsByAccountIdAndExternalProviderAndExternalWebhookId`, `existsByAccountIdAndExternalProviderAndExternalApiId`, và query soft-match khi sync API v2)

### Task 2: Webhook Controller & Transaction Ingestion Service (Backend)
- [x] **Task 2 Complete**
- **Files:**
  - Create: `SepayWebhookPayload.java`, `SepayWebhookResponse.java` (`{"success": true}`)
  - Create: `SepayWebhookService.java`, `SepayWebhookServiceImpl.java`
  - Create: `SepayWebhookController.java` (`POST /api/v1/webhooks/sepay`)
  - Modify: `SecurityConfig.java` (`permitAll()` cho `POST /api/v1/webhooks/sepay`)
  - Modify: `RateLimitingFilter.java` (tách bucket rate-limit cho webhook)
  - Create: Unit tests & MockMvc tests (sai chữ ký HMAC / API Key → `401`, timestamp quá hạn > 5 phút → `401`, secret/key rỗng → fail-closed, đúng xác thực + `in`/`out` → tạo transaction đúng `Other Income`/`Other Expense` + lưu `external_reference_code` + cập nhật số dư + lưu `last_reported_balance`, webhook cũ đến trễ không ghi đè `last_reported_balance` mới hơn, bắn trùng 2 lần → idempotent không tạo trùng, tài khoản chưa map → bỏ qua an toàn trả `200`).

### Task 3: CRUD Ánh Xạ Tài Khoản, Khớp Số Dư & Đồng Bộ Thủ Công API v2 (Backend)
- [x] **Task 3 Complete**
- **Files:**
  - Create: `CreateBankAccountMappingRequest.java`, `UpdateBankAccountMappingRequest.java`, `ReconcileBalanceRequest.java` (optional `actualBalance`), `BankAccountMappingResponse.java`, `RemoteSepayAccountResponse.java`, `BankSyncResponse.java`
  - Create: `BankAccountMappingService.java`, `BankAccountMappingServiceImpl.java`
  - Create: `BankAccountMappingController.java` (`/api/v1/bank-mappings`)
  - Create: `SepayApiClient.java` (dùng `RestClient` gọi `GET /v2/bank-accounts` và `GET /v2/transactions` với `since_id` UUID + `transaction_date_sort=asc` + `per_page=100` + phân trang đầy đủ + pause/backoff cho rate limit 3 req/s; mapper riêng cho schema API v2)
  - Create: Unit tests & MockMvc tests cho CRUD ánh xạ, `reconcile-balance` (khớp `initialBalance` đúng bằng `BigDecimal`), và sync thủ công (gồm case soft-match giao dịch đã vào từ Webhook không bị tạo trùng).

### Task 4: Frontend UI Tích Hợp Trên Trang Accounts (`frontend/`)
- [x] **Task 4 Complete**
- **Files:**
  - Create: `frontend/src/features/bank-sync/api.ts`, `frontend/src/features/bank-sync/types.ts`
  - Create: `frontend/src/features/bank-sync/components/SepayMappingsSection.tsx`
  - Create: `frontend/src/features/bank-sync/components/BankMappingModal.tsx`
  - Modify: `frontend/src/features/accounts/pages/AccountsPage.tsx` (hiển thị khu vực **Đồng bộ ngân hàng (SePay)**: thêm/sửa/xóa ánh xạ số tài khoản ngân hàng → ví Valence, bật/tắt tự động đồng bộ, hiển thị Webhook URL để copy dán vào SePay, hiển thị số dư ngân hàng `lastReportedBalance` + cảnh báo lệch số dư, nút **Khớp số dư** cho phép dùng `lastReportedBalance` hoặc nhập tay `actualBalance` với ngân hàng không trả `accumulated` như MBBank, nút **Đồng bộ ngay** nếu bật API v2)
  - Create: Frontend unit tests cho API hooks, đối chiếu lệch số dư (`decimal.js`) & mapping modal.

### Task 5: Mobile UI Tích Hợp Trên App Expo (`mobile/`)
- [x] **Task 5 Complete**
- **Files:**
  - Create: `mobile/src/features/bank-sync/api.ts`, `mobile/src/features/bank-sync/types.ts` (dùng chung API client & `decimal.js` của `mobile/`)
  - Create: `mobile/src/features/bank-sync/components/SepayMappingsSection.tsx`, `mobile/src/features/bank-sync/components/BankMappingModal.tsx`, `mobile/src/features/bank-sync/components/ReconcileBalanceModal.tsx`
  - Modify: màn hình quản lý ví/tài khoản trong `mobile/src/features/accounts/` (hiển thị khu vực **Đồng bộ ngân hàng (SePay)**: thêm/sửa/xóa ánh xạ, bật/tắt `autoSyncEnabled`, copy Webhook URL, hiển thị `lastReportedBalance` + cảnh báo lệch số dư, nút **Khớp số dư** hỗ trợ dùng `lastReportedBalance` hoặc nhập `actualBalance`, nút **Đồng bộ ngay** nếu bật API v2)
  - Create: Mobile unit tests cho API hooks & logic đối chiếu lệch số dư (`decimal.js`).

### Task 6: Kiểm Thử Thực Tế & Cập Nhật Tài Liệu
- [x] **Task 6 Complete** *(Automated backend/frontend/mobile suites & documentation updates complete; live `my.sepay.vn` Test-mode & 2.000đ production transfer check to be executed by user after deploying env secrets.)*
- **Kiểm thử:**
  - Chạy `mvn -f backend/pom.xml test`, `npm --prefix frontend run lint`, `npm --prefix frontend run build`, frontend tests, `npm --prefix mobile run typecheck`, `npm --prefix mobile run lint`, `npm --prefix mobile test`.
  - Test trước trên **Test mode** (`my.sepay.vn` → **Mô phỏng giao dịch**, API `https://userapi-sandbox.sepay.vn/v2` với token riêng; local có thể dùng `sepay webhook listen` hoặc Cloudflare Tunnel).
  - Sau khi go-live: chuyển khoản thử 2.000đ giữa 2 tài khoản cá nhân trỏ về `https://api.valenceapp.dev/api/v1/webhooks/sepay`, bật **Tự động gửi lại khi server trả lỗi** và **Bật cảnh báo khi webhook gặp lỗi liên tiếp** trên `my.sepay.vn`.
- **Cập nhật docs sau khi hoàn tất code:**
  - Cập nhật [`docs/api.md`](./api.md), [`docs/database.md`](./database.md), [`docs/guides/environment-variables.md`](./guides/environment-variables.md), và [`docs/roadmap.md`](./roadmap.md).

---

## 7. Hướng Mở Rộng (Tùy Chọn Sau Này)
- **Tự động phân loại danh mục theo từ khóa:** Thêm bảng rule (`keyword` → `category_id`, VD: `"GRAB"` → `Transportation`, `"SHOPEE"` → `Shopping`) chạy ngay lúc Webhook nhận giao dịch thay vì luôn gắn `Other Expense`.
- **Hỗ trợ nhiều user (BYOK):** Nếu sau này có thêm người dùng, mở rộng thêm cột `encrypted_webhook_api_key` theo từng user và đổi endpoint sang `/api/v1/webhooks/sepay/{userWebhookToken}`.
