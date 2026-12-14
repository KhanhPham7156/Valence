# Kế Hoạch Tích Hợp Ngân Hàng Cá Nhân Qua SePay — Valence

**Mục tiêu:** Tự động đồng bộ giao dịch ngân hàng cá nhân thật (tiền vào & tiền ra) vào **Valence** thông qua **SePay (`my.sepay.vn`) Webhook** (kèm tùy chọn đồng bộ thủ công qua **SePay API v2**). Phù hợp cho nhu cầu sử dụng cá nhân (1 người dùng tự liên kết tài khoản ngân hàng của mình trên web SePay — không cần pháp nhân doanh nghiệp hay duyệt OAuth Open Banking).

**Kiến trúc & Nguyên tắc:**
- Siêu gọn nhẹ, không cần luồng OAuth 2.0 hay lưu trữ refresh token phức tạp.
- **Không cần thêm dependency mới** ở backend: dùng `RestClient` có sẵn trong Spring Boot 4.1 (`spring-boot-starter-webmvc`) cho tùy chọn Sync API v2 và `MessageDigest.isEqual` (Java 21) để xác thực `Authorization: Apikey <KEY>` theo thời gian hằng.
- Tiền tệ giữ nguyên `BigDecimal` (`NUMERIC(18, 2)`) xuyên suốt backend và `decimal.js` trên frontend.
- Tái sử dụng hoàn toàn cơ chế tính số dư hướng sự kiện hiện có (`TransactionChangedEvent` → `AccountBalanceEventListener`).

---

## 1. Kiến Trúc & Luồng Hoạt Động

### 1.1. Thiết Lập 1 Lần Trên Web SePay (`my.sepay.vn`)
1. Đăng ký tài khoản cá nhân trên SePay và liên kết tài khoản ngân hàng thật của bạn (VCB, MB, ACB, Techcombank, TPBank, BIDV, VPBank...).
2. Vào **Tích hợp WebHooks** → **Thêm WebHook**:
   - **URL nhận:** `https://api.valenceapp.dev/api/v1/webhooks/sepay` *(hoặc URL Cloudflare Tunnel / ngrok khi test local)*.
   - **Sự kiện bắn webhook:** Chọn **Tất cả** (gồm cả **Tiền vào** và **Tiền ra**) để ghi nhận đủ thu & chi.
   - **Kiểu chứng thực:** **API Key** → tự tạo 1 chuỗi bí mật mạnh và điền trùng khớp với biến `SEPAY_WEBHOOK_API_KEY` trong `.env`.
   - **Trạng thái phản hồi yêu cầu:** HTTP `200`/`201` với JSON `{"success": true}`.
3. *(Tùy chọn — nếu muốn có nút "Đồng bộ lịch sử thủ công"):* Tạo **API Token** trên SePay và điền vào `SEPAY_API_TOKEN` trong `.env`.

### 1.2. Luồng Đồng Bộ Giao Dịch Realtime (SePay Webhook)

```mermaid
sequenceDiagram
    participant Bank as Ngân hàng thật
    participant SePay as SePay (my.sepay.vn)
    participant BE as Valence Backend (Spring Boot)
    participant DB as PostgreSQL
    participant Listener as AccountBalanceEventListener

    Bank->>SePay: Biến động số dư (tiền vào / tiền ra)
    SePay->>BE: POST /api/v1/webhooks/sepay<br/>Header: Authorization: Apikey <SEPAY_WEBHOOK_API_KEY>
    BE->>BE: Xác thực API Key (constant-time)
    alt Sai API Key
        BE-->>SePay: 401 Unauthorized
    else Hợp lệ
        BE->>DB: Tra cứu bank_account_mappings theo account_number (+ gateway)
        BE->>DB: Kiểm tra idempotency (external_provider='SEPAY', external_transaction_id=id)
        BE->>DB: Lưu Transactions (amount > 0, category Other Income / Other Expense)
        BE->>Listener: Publish TransactionChangedEvent(accountId)
        Listener->>DB: Tính lại accounts.current_balance
        BE-->>SePay: 200 OK { "success": true }
    end
```

### 1.3. Cấu Trúc Payload Webhook Từ SePay (`docs.sepay.vn`)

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
| `last_synced_at` | `TIMESTAMP` | Nullable — thời điểm nhận giao dịch gần nhất |
| `last_sepay_transaction_id` | `BIGINT` | Nullable — lưu `since_id` phục vụ đồng bộ thủ công qua API v2 |
| `last_reported_balance` | `NUMERIC(18, 2)` | Nullable (`BigDecimal`) — số dư thực tế (`accumulated`) mới nhất ngân hàng báo qua SePay |
| `last_reported_balance_at` | `TIMESTAMP` | Nullable — mốc thời gian của `last_reported_balance` (tránh webhook cũ ghi đè số dư mới hơn) |
| `created_at` | `TIMESTAMP` | `NOT NULL` |
| `updated_at` | `TIMESTAMP` | `NOT NULL` |
| `deleted_at` | `TIMESTAMP` | Nullable (soft delete) |

- **Index & Ràng buộc:**
  - `idx_bank_mappings_account_num (provider, account_number, deleted_at)` — tra cứu nhanh khi Webhook bắn về.
  - `idx_bank_mappings_user_deleted (user_id, deleted_at)`.
  - Mỗi cặp `(provider, account_number, sub_account)` đang hoạt động (`deleted_at IS NULL`) chỉ ánh xạ tới **1** ví Valence duy nhất, và mỗi `account_id` chỉ có tối đa **1** mapping đang hoạt động để tránh định tuyến nhập nhằng.

### 2.2. Mở rộng bảng `transactions` (Idempotency)
Thêm 2 cột nullable vào entity `Transactions`:
- `external_provider` (`VARCHAR(30)`, nullable — `'SEPAY'`)
- `external_transaction_id` (`VARCHAR(128)`, nullable — `String.valueOf(payload.id)` từ SePay)
- **Unique Constraint:** `uq_transactions_external_id (account_id, external_provider, external_transaction_id)` (PostgreSQL cho phép nhiều `NULL` với giao dịch nhập tay, nhưng chặn tuyệt đối ghi trùng giao dịch từ SePay khi retry hoặc sync thủ công).

---

## 3. Quy Tắc Nghiệp Vụ Cốt Lõi

1. **Ánh xạ Số Tiền, Chiều Giao Dịch & Danh Mục:**
   - Trong Valence, `Transactions.amount` luôn là **số dương** (`BigDecimal > 0`) và chiều thu/chi được quyết định bởi `Categories.type` (`INCOME` / `EXPENSE`) — xem `AccountsServiceImpl.updateAccountBalance`.
   - Quy tắc chuyển đổi từ SePay:
     - `transferType = "in"` → `amount = transferAmount` (`BigDecimal`), gắn danh mục mặc định hệ thống **`Other Income`** (`CategoryType.INCOME`, đã có sẵn trong `DefaultCategoriesSeedData`).
     - `transferType = "out"` → `amount = transferAmount` (`BigDecimal`), gắn danh mục mặc định hệ thống **`Other Expense`** (`CategoryType.EXPENSE`, đã có sẵn trong `DefaultCategoriesSeedData`).
     - Nếu `transferAmount <= 0` hoặc `transferType` không hợp lệ: bỏ qua an toàn, vẫn trả `200 OK { "success": true }` để tránh SePay retry vô hạn.
   - `transactionDate`: parse chuỗi `yyyy-MM-dd HH:mm:ss` (múi giờ `Asia/Ho_Chi_Minh`) sang `LocalDate`.
   - `merchant`: đặt theo `gateway` (hoặc tên ngân hàng, tối đa 255 ký tự).
   - `description`: ưu tiên `content`, fallback sang `description` (ghép thêm `referenceCode` nếu hữu ích để dễ đối chiếu).
   - User có thể tự đổi lại `category`, `merchant`, `description` trên giao diện Valence sau khi giao dịch được đồng bộ; các lần sync sau **không ghi đè** bản ghi đã tồn tại.

2. **Đồng Bộ & Đối Chiếu Số Dư (`initialBalance`, `currentBalance` & `accumulated`):**
   - Trước khi bật ánh xạ một tài khoản `BANK` trong Valence, đặt `initialBalance` của ví bằng số dư hiện tại của ngân hàng (có thể lấy sẵn từ `GET /v2/bank-accounts` nếu đã bật `SEPAY_API_TOKEN`, hoặc nhập tay 1 lần).
   - Từ thời điểm đó trở đi, mỗi giao dịch SePay Webhook đổ về sẽ publish `TransactionChangedEvent(accountId)` → `AccountBalanceEventListener` tự động tính lại `currentBalance = initialBalance + sum(INCOME) - sum(EXPENSE)` khớp với số dư thực tế.
   - **Cập nhật `last_reported_balance` an toàn:** Khi Webhook gửi kèm `accumulated` (hoặc khi đồng bộ API v2), chỉ cập nhật `last_reported_balance` và `last_reported_balance_at` khi `accumulated != null` (bỏ qua giá trị `0` bất thường nếu ngân hàng không hỗ trợ trả số dư lũy kế) **và** mốc thời gian giao dịch `>= last_reported_balance_at` (tránh webhook retry đến trễ ghi đè lên số dư mới hơn).
   - **Đối chiếu & Khớp số dư (Reconciliation):** API trả về `balanceDiscrepancy = lastReportedBalance - account.currentBalance` (`BigDecimal`). Không bao giờ ghi đè trực tiếp `accounts.current_balance`; khi phát hiện lệch (VD: miss giao dịch hoặc nhập tay sai), user bấm **"Khớp số dư theo ngân hàng"** (`POST /api/v1/bank-mappings/{id}/reconcile-balance`) để backend tính lại `initialBalance = lastReportedBalance - (sumIncome - sumExpense)` rồi chạy `updateAccountBalance(accountId)`, giữ nguyên toàn vẹn lịch sử giao dịch và báo cáo thu/chi.

3. **Chống Trùng Lặp (Idempotency) & Unmapped Account:**
   - Kiểm tra `existsByAccountIdAndExternalProviderAndExternalTransactionId(...)` và bắt `DataIntegrityViolationException` nếu 2 request đến cùng lúc → bỏ qua bản ghi trùng và trả `200 OK { "success": true }`.
   - Nếu `accountNumber` từ Webhook chưa được ánh xạ (hoặc `auto_sync_enabled = false`), ghi log `INFO`/`WARN` (không lộ dữ liệu nhạy cảm) và trả `200 OK { "success": true }` để SePay không retry liên tục.

---

## 4. Thiết Kế REST API (`/api/v1`)

### 4.1. Endpoint Nhận Webhook Từ SePay (Public — Xác thực bằng SePay API Key)

| Method | Endpoint | Mô tả |
|---|---|---|
| `POST` | `/api/v1/webhooks/sepay` | Nhận JSON biến động giao dịch từ SePay. Kiểm tra header `Authorization: Apikey <SEPAY_WEBHOOK_API_KEY>` (constant-time). Trả về `200 OK` với `{"success": true}`. |

### 4.2. Endpoints Quản Lý Ánh Xạ Tài Khoản (Yêu cầu JWT Bearer)

| Method | Endpoint | Mô tả |
|---|---|---|
| `GET` | `/api/v1/bank-mappings` | Danh sách ánh xạ SePay của user hiện tại (kèm `lastReportedBalance`, `lastReportedBalanceAt`, `balanceDiscrepancy`) |
| `POST` | `/api/v1/bank-mappings` | Tạo ánh xạ giữa `accountId` (ví Valence) ↔ `{ accountNumber, gateway, subAccount }` |
| `PATCH` | `/api/v1/bank-mappings/{id}` | Cập nhật `accountNumber`, `gateway`, hoặc bật/tắt `autoSyncEnabled` |
| `DELETE` | `/api/v1/bank-mappings/{id}` | Soft-delete ánh xạ (giữ nguyên toàn bộ lịch sử giao dịch đã lưu) |
| `POST` | `/api/v1/bank-mappings/{id}/reconcile-balance` | Điều chỉnh `initialBalance` của ví Valence để `currentBalance` khớp với `lastReportedBalance` từ SePay (không sửa/xóa giao dịch) |
| `GET` | `/api/v1/bank-mappings/remote-accounts` | *(Tùy chọn — khi có `SEPAY_API_TOKEN`)* Gọi `GET https://userapi.sepay.vn/v2/bank-accounts` lấy danh sách TK ngân hàng & `accumulated` từ SePay để chọn ánh xạ nhanh |
| `POST` | `/api/v1/bank-mappings/{id}/sync` | *(Tùy chọn — khi có `SEPAY_API_TOKEN`)* Gọi `GET https://userapi.sepay.vn/v2/transactions` với `since_id` để kéo bù giao dịch bị miss & cập nhật `lastReportedBalance` |

---

## 5. Cấu Hình & Bảo Mật

### 5.1. Biến Môi Trường Mới (`.env.example` & `backend/src/main/resources/application.yaml`)

```yaml
app:
  sepay:
    enabled: ${SEPAY_ENABLED:false}
    webhook-api-key: ${SEPAY_WEBHOOK_API_KEY:}
    api-base-url: ${SEPAY_API_BASE_URL:https://userapi.sepay.vn/v2}
    api-token: ${SEPAY_API_TOKEN:} # Tùy chọn: chỉ cần nếu dùng nút đồng bộ thủ công qua SePay API v2
```

### 5.2. Checklist Bảo Mật
- **SecurityConfig:** Mở `permitAll()` cho duy nhất `POST /api/v1/webhooks/sepay`; toàn bộ `/api/v1/bank-mappings/**` yêu cầu JWT và kiểm tra sở hữu `mapping.user.id == currentUser.id` và `account.user.id == currentUser.id`.
- **Xác thực Webhook:** Nếu `app.sepay.enabled=false` hoặc `webhook-api-key` rỗng → từ chối request (`503` hoặc `401`). So sánh header `Authorization` (bóc tiền tố `Apikey `) bằng `MessageDigest.isEqual` chống timing attack.
- **Rate Limiting:** Cấu hình bucket riêng cho `/api/v1/webhooks/sepay` trong `RateLimitingFilter`.
- **Logging:** Không bao giờ log `SEPAY_WEBHOOK_API_KEY`, `SEPAY_API_TOKEN`, hoặc header `Authorization`.

---

## 6. Lộ Trình Triển Khai Theo Task

### Task 1: Cấu Hình & Schema Database (Backend)
- [ ] **Task 1 Complete**
- **Files:**
  - Modify: `backend/src/main/resources/application.yaml`, `.env.example`
  - Create: `backend/src/main/java/com/khanhpham/financetracker/config/SepayProperties.java`
  - Create: `BankProvider.java` (`SEPAY`), `BankAccountMappings.java`, `BankAccountMappingsRepository.java`
  - Modify: `Transactions.java` (thêm `externalProvider`, `externalTransactionId`, unique constraint `uq_transactions_external_id`)
  - Modify: `TransactionsRepository.java` (thêm `existsByAccountIdAndExternalProviderAndExternalTransactionId`)

### Task 2: Webhook Controller & Transaction Ingestion Service (Backend)
- [ ] **Task 2 Complete**
- **Files:**
  - Create: `SepayWebhookPayload.java`, `SepayWebhookResponse.java` (`{"success": true}`)
  - Create: `SepayWebhookService.java`, `SepayWebhookServiceImpl.java`
  - Create: `SepayWebhookController.java` (`POST /api/v1/webhooks/sepay`)
  - Modify: `SecurityConfig.java` (`permitAll()` cho `POST /api/v1/webhooks/sepay`)
  - Modify: `RateLimitingFilter.java` (tách bucket rate-limit cho webhook)
  - Create: Unit tests & MockMvc tests (sai API Key → `401`, đúng API Key + `in`/`out` → tạo transaction đúng `Other Income`/`Other Expense` + cập nhật số dư + lưu `last_reported_balance`, webhook cũ đến trễ không ghi đè `last_reported_balance` mới hơn, bắn trùng 2 lần → idempotent không tạo trùng, tài khoản chưa map → bỏ qua an toàn trả `200`).

### Task 3: CRUD Ánh Xạ Tài Khoản, Khớp Số Dư & Đồng Bộ Thủ Công API v2 (Backend)
- [ ] **Task 3 Complete**
- **Files:**
  - Create: `CreateBankAccountMappingRequest.java`, `UpdateBankAccountMappingRequest.java`, `BankAccountMappingResponse.java`, `RemoteSepayAccountResponse.java`, `BankSyncResponse.java`
  - Create: `BankAccountMappingService.java`, `BankAccountMappingServiceImpl.java`
  - Create: `BankAccountMappingController.java` (`/api/v1/bank-mappings`)
  - Create: `SepayApiClient.java` (dùng `RestClient` gọi `GET /v2/bank-accounts` và `GET /v2/transactions`)
  - Create: Unit tests & MockMvc tests cho CRUD ánh xạ, `reconcile-balance` (khớp `initialBalance` đúng bằng `BigDecimal`), và sync thủ công.

### Task 4: Frontend UI Tích Hợp Trên Trang Accounts (`frontend/`)
- [ ] **Task 4 Complete**
- **Files:**
  - Create: `frontend/src/features/bank-sync/api.ts`, `frontend/src/features/bank-sync/types.ts`
  - Create: `frontend/src/features/bank-sync/components/SepayMappingsSection.tsx`
  - Create: `frontend/src/features/bank-sync/components/BankMappingModal.tsx`
  - Modify: `frontend/src/features/accounts/pages/AccountsPage.tsx` (hiển thị khu vực **Đồng bộ ngân hàng (SePay)**: thêm/sửa/xóa ánh xạ số tài khoản ngân hàng → ví Valence, bật/tắt tự động đồng bộ, hiển thị Webhook URL để copy dán vào SePay, hiển thị số dư ngân hàng `lastReportedBalance` + cảnh báo lệch số dư kèm nút **Khớp số dư**, nút **Đồng bộ ngay** nếu bật API v2)
  - Create: Frontend unit tests cho API hooks, đối chiếu lệch số dư (`decimal.js`) & mapping modal.

### Task 5: Kiểm Thử Thực Tế & Cập Nhật Tài Liệu
- [ ] **Task 5 Complete**
- **Kiểm thử:**
  - Chạy `mvn -f backend/pom.xml test`, `npm --prefix frontend run lint`, `npm --prefix frontend run build`, frontend tests.
  - Test Webhook bằng công cụ **Test Webhook** có sẵn trên `my.sepay.vn` (hoặc chuyển khoản thử 2.000đ giữa 2 tài khoản cá nhân) trỏ về `https://api.valenceapp.dev/api/v1/webhooks/sepay` (hoặc Cloudflare Tunnel khi test local).
- **Cập nhật docs sau khi hoàn tất code:**
  - Cập nhật [`docs/api.md`](./api.md), [`docs/database.md`](./database.md), [`docs/guides/environment-variables.md`](./guides/environment-variables.md), và [`docs/roadmap.md`](./roadmap.md).

---

## 7. Hướng Mở Rộng (Tùy Chọn Sau Này)
- **Tự động phân loại danh mục theo từ khóa:** Thêm bảng rule (`keyword` → `category_id`, VD: `"GRAB"` → `Transportation`, `"SHOPEE"` → `Shopping`) chạy ngay lúc Webhook nhận giao dịch thay vì luôn gắn `Other Expense`.
- **Hỗ trợ nhiều user (BYOK):** Nếu sau này có thêm người dùng, mở rộng thêm cột `encrypted_webhook_api_key` theo từng user và đổi endpoint sang `/api/v1/webhooks/sepay/{userWebhookToken}`.
