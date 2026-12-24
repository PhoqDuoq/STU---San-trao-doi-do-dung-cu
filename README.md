# Sàn Trao Đổi Đồ Dùng Cũ Sinh Viên STU

## Giới thiệu

Sàn Trao Đổi Đồ Dùng Cũ STU là dự án cá nhân được xây dựng dành cho sinh viên Trường Đại học Công nghệ Sài Gòn (STU).

Dự án được phát triển nhằm giải quyết nhu cầu trao đổi và mua bán đồ dùng cũ trong cộng đồng sinh viên thông qua một nền tảng trực tuyến tập trung.

Thông qua dự án này, tôi muốn tìm hiểu cách xây dựng hệ thống Backend bằng Java và Spring Boot theo kiến trúc Microservices, đồng thời rèn luyện khả năng thiết kế API, tổ chức dữ liệu và triển khai hệ thống nhiều service.

---

## Những gì tôi đã thực hiện

Dự án được phát triển bởi cá nhân tôi từ giai đoạn phân tích yêu cầu đến triển khai.

Các công việc chính bao gồm:

- Phân tích yêu cầu và xác định các nhóm nghiệp vụ chính
- Thiết kế kiến trúc Microservices
- Xây dựng RESTful API bằng Spring Boot
- Thiết kế cơ sở dữ liệu MySQL cho từng service
- Triển khai JWT Authentication, xác minh email qua SMTP và phân quyền (Student, Moderator, Admin)
- Xây dựng API Gateway bằng Spring Cloud Gateway
- Phát triển giao diện người dùng bằng React + TypeScript
- Tổ chức mã nguồn theo mô hình Monorepo

---

## Công nghệ sử dụng

### Backend
- Java 21
- Spring Boot 3.3.5
- Spring Security
- Spring Data JPA
- Spring Cloud Gateway
- Maven

### Database
- MySQL 8 (WampServer)

### Frontend
- React 18
- TypeScript
- Vite
- Tailwind CSS

### Công cụ
- Git / GitHub
- Docker
- Postman

---

## Một số quyết định kỹ thuật

### Vì sao tôi chọn Microservices?

Ban đầu tôi cân nhắc xây dựng hệ thống theo mô hình Monolithic. Tuy nhiên khi phân tích nghiệp vụ, tôi nhận thấy các chức năng như quản lý người dùng, tin đăng, trò chuyện và giao dịch có thể hoạt động khá độc lập.

Vì vậy tôi lựa chọn Microservices để giảm phụ thuộc giữa các nghiệp vụ, dễ mở rộng hệ thống và có cơ hội tìm hiểu cách xây dựng hệ thống phân tán trong thực tế.

### Vì sao mỗi service có một database riêng?

Tôi muốn mỗi service chịu trách nhiệm quản lý dữ liệu của chính nó thay vì phụ thuộc trực tiếp vào database của service khác.

Do đó các service giao tiếp với nhau thông qua API và chỉ lưu các khóa logic cần thiết thay vì sử dụng Foreign Key hoặc JOIN dữ liệu giữa nhiều database.

---

## Cách tôi sử dụng AI trong dự án

Trong quá trình phát triển, tôi sử dụng ChatGPT, Claude và Cursor để hỗ trợ tra cứu tài liệu, giải thích lỗi, đề xuất hướng triển khai và tạo các đoạn mã khởi tạo.

Tuy nhiên tôi không sử dụng trực tiếp toàn bộ kết quả do AI tạo ra. Trước khi áp dụng vào dự án, tôi luôn kiểm tra lại tài liệu chính thức, chạy thử trên môi trường thực tế và điều chỉnh cho phù hợp với kiến trúc hệ thống.

Nhờ đó tôi vừa tận dụng được tốc độ của AI, vừa hiểu được lý do đằng sau các giải pháp được áp dụng.

---

## Kiến trúc hệ thống

```text
                            ┌─────────────────────────────────────────┐
                            │    Frontend Single Page Application     │
                            │   (React 18 + TypeScript + Vite + TW)   │
                            │          http://127.0.0.1:5176          │
                            └────────────────────┬────────────────────┘
                                                 │ HTTP / REST (/api/*)
                                                 ▼
                            ┌─────────────────────────────────────────┐
                            │      Spring Cloud API Gateway           │
                            │           Port: 8080 (Netty)            │
                            │      CORS, Routing, JWT Validation      │
                            └────┬─────┬─────┬─────┬─────┬──────┬─────┘
                                 │     │     │     │     │      │
             ┌───────────────────┘     │     │     │     │      └──────────────────┐
             ▼                         ▼     ▼     ▼     ▼                         ▼
   ┌──────────────────┐   ┌─────────┐┌─────────┐┌─────────┐┌─────────┐   ┌──────────────────┐
   │ identity-service │   │ listing ││ interact││ transact││ moderate│   │ billing-service  │
   │    Port: 8081    │   │ : 8082  ││ : 8083  ││ : 8084  ││ : 8085  │   │    Port: 8086    │
   └─────────┬────────┘   └───┬─────┘└───┬─────┘└───┬─────┘└───┬─────┘   └────────┬─────────┘
             │                │          │          │          │                   │
             ▼                ▼          ▼          ▼          ▼                   ▼
      stu_identity_db    stu_listing  stu_inter  stu_trans  stu_moder     stu_billing_db
                          _db         action_db  action_db   ation_db
             └───────────────────────────┬─────────────────────────────────────────┘
                                         ▼
                               MySQL 8+ (Port 3306)
```

---

## Các Service Chính

| Service / Module | Port | Chức năng chính | Database |
|---|---|---|---|
| **`frontend-rebuild/`** | `5176` | Giao diện người dùng chính thức (Student, Moderator, Admin) | N/A |
| **`api-gateway`** | `8080` | Cổng tiếp nhận request, định tuyến và cấu hình CORS | N/A |
| **`identity-service`** | `8081` | Đăng ký, đăng nhập JWT, xác minh email, đặt lại mật khẩu, quản lý tài khoản | `stu_identity_db` |
| **`listing-service`** | `8082` | Quản lý danh mục, đăng tin đồ cũ, cập nhật/ẩn/xóa tin và hình ảnh | `stu_listing_db` |
| **`interaction-service`** | `8083` | Trò chuyện giữa người mua - người bán, tin nhắn chưa đọc, bình luận, yêu thích | `stu_interaction_db` |
| **`transaction-service`** | `8084` | Đề nghị giao dịch, lịch hẹn gặp tại trường và trạng thái hoàn tất | `stu_transaction_db` |
| **`moderation-service`** | `8085` | Kiểm duyệt tin đăng, báo cáo vi phạm, xử phạt, từ khóa cấm, nhật ký kiểm toán | `stu_moderation_db` |
| **`billing-service`** | `8086` | Quản lý gói phí đẩy tin và hóa đơn dịch vụ nền tảng | `stu_billing_db` |
| **`stu-common`** | N/A | Thư viện dùng chung (`ApiResponse`, `ErrorCode`, `AppException`) | N/A |

---

## Hướng dẫn cài đặt và khởi chạy

### Yêu cầu môi trường
- Java 21 LTS
- Apache Maven 3.9+
- Node.js 18+
- MySQL 8+ (WampServer, cổng `3306`)

### Bước 1: Tạo tệp cấu hình môi trường
Sao chép `.env.example` thành `.env` tại thư mục gốc và điền thông tin DB, SMTP Gmail (`MAIL_USERNAME`, `MAIL_PASSWORD`) nếu cần gửi email xác minh / đặt lại mật khẩu. Các khoá `JWT_SECRET`, `INTERNAL_SERVICE_KEY` và `VNPAY_TMN_CODE`/`VNPAY_HASH_SECRET` là bắt buộc, không có giá trị mặc định (thiếu thì service không khởi động); xem hướng dẫn tạo ngay trong `.env.example`:

```powershell
Copy-Item .env.example .env
```

Đăng ký và quên mật khẩu dùng mã 6 số gửi tới email (DB đang chạy cần chạy `docs/database/migrations/2026-12-24_email_otps.sql` một lần); MSSV lấy từ email, họ tên tra trong bảng `student_directory`, chưa có thì sinh viên tự nhập (seeder tạo sẵn `DH52200001`–`DH52200003` để thử, danh sách thật do phòng CTSV nhập). Chưa cấu hình SMTP thì mã được in ra log của identity-service. Đăng nhập Google cần `GOOGLE_CLIENT_ID` (backend) và `VITE_GOOGLE_CLIENT_ID` (frontend).

Redis là tuỳ chọn, chỉ cần khi chạy nhiều bản `interaction-service` (để chat báo tin giữa các bản). Chạy Redis bằng Docker rồi đặt `REDIS_HOST=localhost` trong `.env`; để trống thì không dùng:

```powershell
docker run -d --name stu-redis --restart unless-stopped -p 127.0.0.1:6379:6379 redis:7-alpine
```

### Bước 2: Khởi tạo cơ sở dữ liệu MySQL
Đảm bảo MySQL đang chạy ở cổng `3306`, sau đó nạp 6 file SQL trong thư mục `docs/database/`:

```powershell
mysql -u root -p < docs/database/stu_identity_db.sql
mysql -u root -p < docs/database/stu_listing_db.sql
mysql -u root -p < docs/database/stu_interaction_db.sql
mysql -u root -p < docs/database/stu_transaction_db.sql
mysql -u root -p < docs/database/stu_moderation_db.sql
mysql -u root -p < docs/database/stu_billing_db.sql
```

Sau đó nạp 2 stored procedure và 1 function (bắt buộc, kể cả với DB đang chạy; thiếu thì lượt xem tin, tự mở khoá tạm và thống kê tin đăng sẽ báo lỗi):

```powershell
mysql -u root -p < docs/database/migrations/2026-12-24_stored_routines.sql
mysql -u root -p < docs/database/migrations/2026-12-24_listing_newest_index.sql
```

Ảnh tin đăng nằm trong `uploads/listing-media` (không nằm trong database, không lên git): chuyển máy thì chép cả thư mục `uploads`. DB cũ còn ảnh base64 thì chuyển ra file bằng `scripts/MoveListingImages.java` (cách chạy ghi ở đầu file).

### Bước 3: Biên dịch và khởi chạy Backend
Đóng gói các module backend:

```powershell
mvn clean package -DskipTests
```

Khởi chạy toàn bộ 7 service bằng script có sẵn:

```powershell
.\run-all-backend.bat
```

Hoặc kiểm tra / tắt các service qua PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\manage_services.ps1 -Action status
powershell -ExecutionPolicy Bypass -File .\scripts\manage_services.ps1 -Action stop
```

### Bước 4: Khởi chạy Frontend
```powershell
cd frontend-rebuild
npm install
npm run dev
```

Truy cập ứng dụng tại `http://127.0.0.1:5176`.

---

## Các lỗi thường gặp

1. **Gateway trả về `500 Internal Server Error` khi gọi API**
   - Thường do một trong các service con (`8081`–`8086`) chưa khởi động xong hoặc đã tắt.
   - Kiểm tra nhanh trạng thái bằng `.\scripts\manage_services.ps1 -Action status` hoặc xem log trong thư mục `logs/`.

2. **Chạy file `.jar` báo lỗi `no main manifest attribute`**
   - Maven tạo ra cả file `.jar` thường và file thực thi `*-exec.jar`. Cần chạy file có hậu tố `-exec.jar` (script `manage_services.ps1` đã ưu tiên chọn file này).

3. **Không gửi được email xác minh hoặc quên mật khẩu**
   - Kiểm tra lại `MAIL_USERNAME` và `MAIL_PASSWORD` (dùng Google App Password) trong file `.env`, đảm bảo service được khởi chạy với biến môi trường đã nạp từ `.env`.

4. **Lỗi kết nối MySQL khi khởi động service**
   - Kiểm tra WampServer MySQL đã chạy trên cổng `3306` và đã tạo đủ 6 schema từ thư mục `docs/database/`.

5. **Frontend không vào được cổng `5176`**
   - Vite được cấu hình `strictPort: true` trên cổng `5176`. Nếu cổng đang bị chiếm, hãy tắt tiến trình cũ rồi chạy lại `npm run dev`.

---

## Đọc code từ đâu

**Backend.** Mỗi service có cùng cách chia thư mục, một request đi lần lượt qua:

```text
api-gateway → security/ (đọc JWT) → controller/ (nhận request, kiểm tra quyền) → service/ (nghiệp vụ) → repository/ (database)
```

`dto/` là dữ liệu vào/ra của API, `entity/` là bảng trong database, `client/` là nơi gọi sang service khác. Nên bắt đầu từ các lớp trong `service/`: đầu mỗi lớp có ghi vai trò và vòng đời trạng thái.

| Muốn hiểu | Mở tệp |
|---|---|
| Đăng ký, đăng nhập | `identity-service` → `AuthService` |
| Vòng đời tin đăng | `listing-service` → `ListingService` |
| Giao dịch tại trường | `transaction-service` → `TransactionService` |
| Trò chuyện, đánh giá | `interaction-service` → `ConversationService`, `MessageService`, `ReviewService` |
| Báo cáo, xử phạt | `moderation-service` → `ReportService` |
| Phí đăng tin, VNPAY | `billing-service` → `InvoiceService`, `VnPayService` |

**Frontend.** Bắt đầu từ `src/app/App.tsx` (bảng định tuyến ở cuối tệp), rồi mở thư mục tương ứng trong `src/features/`. Phần dùng chung nằm ở `src/shared/`.

---

## Cấu trúc mã nguồn

```text
San trao doi do dung cu/
├── .env.example
├── .gitignore
├── pom.xml
├── README.md
├── run-all-backend.bat
├── run-identity.bat
├── scripts/
│   ├── manage_services.ps1
│   └── run_identity.ps1
├── docs/
│   └── database/
│       ├── stu_identity_db.sql
│       ├── stu_listing_db.sql
│       ├── stu_interaction_db.sql
│       ├── stu_transaction_db.sql
│       ├── stu_moderation_db.sql
│       └── stu_billing_db.sql
├── stu-common/
├── api-gateway/
├── identity-service/
├── listing-service/
├── interaction-service/
├── transaction-service/
├── moderation-service/
├── billing-service/
└── frontend-rebuild/
    └── src/
        ├── app/
        ├── e2e/
        ├── i18n/
        ├── locales/
        ├── shared/
        └── features/
            ├── admin/
            ├── moderator/
            ├── chat/
            ├── listings/
            ├── marketplace/
            ├── favorites/
            ├── reviews/
            └── session/
```
