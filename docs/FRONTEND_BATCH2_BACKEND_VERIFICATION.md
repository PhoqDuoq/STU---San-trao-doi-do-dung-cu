# Đợt 2 — Backend Integration Verification

Ngày kiểm tra: 15/11/2026, khoảng 22:35–22:50 (UTC+7). Không triển khai Đợt 3.

**Cập nhật quyết định:** người dùng đã nghiệm thu có điều kiện Đợt 2. Kết quả bên dưới được giữ nguyên: API 30/31, browser 23/23; lỗi 401/403 vẫn mở dưới mã [LISTING-RBAC-001](FRONTEND_KNOWN_ISSUES.md). ADMIN, UI nhiều trang thật và upload/resolver ảnh chưa được nghiệm thu. Xem [nghiệm thu hiện hành](FRONTEND_BATCH2_ACCEPTANCE.md). Các PID/port trong tài liệu là trạng thái tại lần xác minh, không phải cam kết dịch vụ đang chạy ở mọi thời điểm sau đó.

## Kết luận

Đã khởi chạy Gateway, Identity và Listing từ JAR hiện có; kiểm tra API thật và giao diện thật thành công trong phạm vi nêu dưới đây. Có một lỗi HTTP status khi STUDENT truy cập hàng đợi kiểm duyệt; chưa sửa Backend. Chưa có tài khoản ADMIN để kiểm thử đăng nhập hợp lệ. Chưa nghiệm thu luồng ảnh thật.

Không thay đổi mã frontend/Backend, schema, quyền hoặc contract. Không nhập DDL, seed dữ liệu, tạo tài khoản hoặc tin đăng. Login/refresh/logout có tạo, xoay và thu hồi bản ghi phiên test theo hành vi API hiện hành; không thực hiện SQL ghi dữ liệu. Tài khoản sử dụng là tài khoản test đã tồn tại từ bộ kiểm thử Backend trước đó.

## 1. Nguyên nhân chưa kết nối ở Đợt 2

- MySQL WampServer đang Running, cổng 3306 mở.
- Khi kiểm tra trực tiếp ngoài sandbox, không có listener 8080–8082; HTTP trả WinError 10061 (connection refused). Một tiến trình Java khác không nghe các cổng này được giữ nguyên.
- Trong sandbox, Get-NetTCPConnection bị Access denied và HTTP timeout. Đã kiểm tra lại ngoài sandbox để phân biệt hạn chế quyền với trạng thái dịch vụ thật.
- Log cũ cho thấy các service từng khởi chạy thành công; không đủ bằng chứng xác định vì sao các tiến trình đó đã dừng. Không kết luận là lỗi crash hoặc lỗi cấu hình.
- Nguyên nhân trực tiếp của lỗi kết nối tại thời điểm kiểm tra: Gateway và các service cần thiết chưa chạy. Sau khi khởi chạy JAR, các health endpoint 8080/8081/8082 đều HTTP 200, status UP.

Đã đọc README.md, root/module pom.xml, application.yml, scripts/manage_services.ps1 và các báo cáo Backend runtime cũ. Báo cáo cũ không được coi là kết quả của lần kiểm tra này.

## 2. Cách khởi chạy đã sử dụng

Java 21 và Maven 3.9.11 có sẵn. Ba JAR hiện có được chạy riêng bằng Start-Process -WindowStyle Hidden, ghi log mới vào tmp/batch2-integration, không đụng logs cũ. Hibernate dùng validate, SQL init tắt. Không rebuild JAR trong lượt xác minh; kết quả runtime áp dụng cho các artifact hiện có, không chứng nhận rebuild sạch toàn bộ Backend.

| Tiến trình đã khởi chạy | Port | PID lúc khởi chạy |
|---|---|---|
| Gateway | 8080 | 28016 |
| Identity | 8081 | 25880 |
| Listing | 8082 | 17076 |
| Vite | 5173 | 22516 |

Để các tiến trình trên chạy phục vụ xem nghiệm thu. Không khởi chạy Interaction/Transaction/Moderation/Billing vì không cần cho danh mục, tìm tin, xác thực và route kiểm duyệt xác minh sinh viên. Không tuyên bố toàn bộ hệ thống 7 service đã UP.

Không dùng scripts/manage_services.ps1 start: hàm start hiện gọi Stop-AllServices trước, có thể dừng tiến trình theo cổng. Không sửa script này.

## 3. API thật

Bằng chứng: [api-results.json](evidence/batch2-integration/api-results.json), 31 checkpoint: **30 đạt, 1 không đạt mã trạng thái kỳ vọng**. Đây là script kiểm tra riêng, không phải chạy lại bộ E2E 48 bước cũ.

| Hạng mục | Kết quả thực tế |
|---|---|
| Health 8080/8081/8082 | UP, HTTP 200 |
| GET categories qua Gateway | 200, 4 danh mục |
| GET listings status=PUBLISHED | 200, 3 tin; tất cả đúng trạng thái công khai |
| Từ khóa | 200, kết quả phù hợp dữ liệu hiện có |
| Danh mục, tình trạng, khoảng giá | 200, giá trị kết quả thỏa điều kiện |
| Giá tăng/giảm | 200, thứ tự giá đúng |
| Phân trang API | size=1, page=0 và page=1 trả ID khác nhau; totalPages=3 |
| Không tìm thấy | 200, totalElements=0 |
| condition không hợp lệ | 400 |
| CORS preflight | 200, đúng allow-origin cho localhost:5173 và 127.0.0.1:5173 |
| STUDENT/MODERATOR login, me | 200, roles đúng |
| Refresh token rotation hai vai trò | 200, refresh token mới khác token cũ |
| Dùng lại refresh token đã xoay | 401 |
| Logout hai vai trò | 200 |
| Anonymous users/me | 401 |
| MODERATOR listings/pending | 200 |
| STUDENT listings/pending | **401, kỳ vọng 403**; dữ liệu không được trả cho student |

Không lưu accessToken, refreshToken, mật khẩu hoặc toàn bộ hồ sơ vào bằng chứng công khai.

### Lỗi RBAC status cần xử lý riêng

[rbac-diagnostic.json](evidence/batch2-integration/rbac-diagnostic.json) xác nhận cùng token STUDENT:

- /listings/my-listings qua Gateway trả 200: token hợp lệ ở Listing.
- /listings/pending qua Gateway trả 401.
- /listings/pending trực tiếp 8082 cũng trả 401: lỗi không chỉ do Gateway.

Đây là lỗi phân biệt chưa xác thực và thiếu quyền, không phải bằng chứng bypass phân quyền. SecurityConfig Listing có hasAnyRole cho pending; chưa có AccessDeniedHandler tùy chỉnh trong filter chain, trong khi ControllerAdvice chỉ xử lý exception vào MVC. Cần kiểm tra luồng AccessDenied/error dispatch và cấu hình phản hồi 403 tại tầng security. Nguyên nhân nội bộ chính xác chưa được chứng minh bằng trace; không khẳng định JWT sai hoặc tự sửa cấu hình.

Đề xuất sau phê duyệt: bổ sung/chuẩn hóa xử lý AccessDenied trả envelope 403, thêm regression test STUDENT token hợp lệ -> 403 và anonymous -> 401, đối chiếu qua Gateway/direct. Mã 401 sai có thể khiến Axios refresh không cần thiết khi gọi endpoint thiếu quyền. Các route frontend hiện tại vẫn chặn STUDENT trước khi vào khu vực staff.

## 4. Giao diện với Backend thật

[browser-results.json](evidence/batch2-integration/browser-results.json): **23/23 checkpoint đạt** trên Edge headless. Không intercept/fulfill API bằng fixture; dữ liệu lấy từ Gateway và MySQL hiện có. Script test tạm ở tmp, không được import vào ứng dụng.

- `/` và `/listings` hiển thị đúng 3 tin ở 375/768/1024/1440 px; không tràn ngang.
- Search gửi keyword và nhận 200; lọc kết hợp danh mục/tình trạng/giá trả 2 tin thỏa điều kiện của lượt kiểm tra.
- Bốn lựa chọn sort gửi request thật thành công. Thứ tự giá được xác nhận riêng ở API.
- UI trang 1/1, Trang sau disabled: dữ liệu chỉ có 3 tin, page size UI=16. **Chưa thử bấm trang tiếp theo trên UI với dữ liệu thật nhiều trang**; không tạo thêm tin hoặc sửa page size để vượt giới hạn này. Phân trang nhiều trang đã kiểm tra ở API size=1; thao tác UI nhiều trang trước đó dùng mock.
- Từ khóa không tồn tại hiển thị empty state.
- Lỗi mạng được tạo bằng context.setOffline(true), không phải lỗi HTTP 5xx phát sinh tự nhiên từ Backend; hiển thị ErrorState. Trở lại online và retry gọi API thật thành công.
- Không có uncaught pageerror. Không đồng nghĩa mọi cảnh báo console của hệ thống đã được loại bỏ.

### Authentication và RBAC trên trình duyệt thật

- Login, reload/khôi phục phiên và logout STUDENT/MODERATOR đạt. Logout xóa ba storage keys như thiết kế hiện hành.
- STUDENT bị chặn `/admin` và `/moderator`; MODERATOR vào `/moderator`, bị chặn `/admin`.
- Axios: cố ý thay accessToken trong context trình duyệt test bằng token không hợp lệ, sau đó gọi đồng thời ba users/me. Backend thật trả lỗi xác thực, refresh token thật được xoay, ba request cuối đều 200. Đây là fault injection token trong phiên test; không phải chờ JWT tự hết hạn và không phải sửa cơ chế Auth.
- Không có tài khoản ADMIN trong thống kê roles hiện có (11 STUDENT, 1 MODERATOR). Không tạo mới, nâng quyền, giả chữ ký hoặc sử dụng internal-service key để thay thế kiểm thử ADMIN. Luồng ADMIN hợp lệ còn chờ tài khoản test do người dùng cung cấp.
- Không thử register, reset password, xác minh/duyệt hồ sơ hoặc các thao tác thay đổi nghiệp vụ trong lượt này.

### Ảnh thật từ môi trường hiện tại

| Width | Home | Discovery |
|---|---|---|
| 375 | [Ảnh thật](evidence/batch2-integration/home-375-live.png) | [Ảnh thật](evidence/batch2-integration/discovery-375-live.png) |
| 768 | [Ảnh thật](evidence/batch2-integration/home-768-live.png) | [Ảnh thật](evidence/batch2-integration/discovery-768-live.png) |
| 1024 | [Ảnh thật](evidence/batch2-integration/home-1024-live.png) | [Ảnh thật](evidence/batch2-integration/discovery-1024-live.png) |
| 1440 | [Ảnh thật](evidence/batch2-integration/home-1440-live.png) | [Ảnh thật](evidence/batch2-integration/discovery-1440-live.png) |

“Thật” nghĩa là dữ liệu được đọc từ Backend/DB đang chạy, gồm các bản ghi test cũ đã có; không có nghĩa đây là tin của người dùng production.

## 5. storageKey — chỉ đề xuất

Ba tin công khai hiện tại có tổng cộng **0 ảnh** trong response. Vì vậy chưa có ảnh thực tế để chứng minh resolver/URL hoạt động. Việc không hiển thị ảnh không thể được quy hết cho resolver: dữ liệu hiện tại cũng không chứa ảnh.

Đã rà các source Java/YAML của bảy service: chưa tìm thấy multipart/upload, presigned URL, S3/MinIO client hoặc resource handler phù hợp. Listing lưu metadata storageKey (tối đa 500 ký tự), mimeType, sortOrder; chưa có quy ước public media URL. Placeholder hiện tại được giữ nguyên.

Phương án đề xuất, cần phê duyệt kiến trúc/API riêng trước triển khai:

1. Object storage tương thích S3; có thể dùng MinIO cho môi trường luận văn nếu được duyệt thêm hạ tầng. Không dùng database blob, không nối đường dẫn tùy ý ở browser.
2. Backend cấp quyền upload theo quyền hiện hành, sinh object key; client upload rồi gắn storageKey vào request tin đăng đang có. Có bước xác nhận đối tượng tồn tại/thuộc người dùng, không tin MIME hoặc key từ client.
3. Phân giải media theo batch hoặc trả URL đọc có thời hạn sau kiểm tra quyền xem tin. Giữ storageKey làm định danh bền vững, không lưu URL ký sẵn sắp hết hạn. Ảnh draft/unpublished không được trở thành public vô điều kiện.
4. Nếu thêm imageUrl vào DTO hoặc endpoint resolver/upload thì coi là thay đổi contract cần duyệt. Không dùng internal-service key ở frontend.
5. Giới hạn số ảnh theo contract tối đa 10; giới hạn dung lượng đề xuất cần chốt riêng, không tự lấy 5 MB từ ảnh Chợ Tốt. Kiểm tra MIME thực, decode ảnh, kích thước ảnh, key/path traversal; xử lý thumbnail, alt text, ảnh lỗi và dọn upload mồ côi theo chính sách được duyệt.

Không triển khai bất kỳ mục nào phía trên trong lượt này.

## 6. Đối chiếu báo cáo nghiệm thu Đợt 2

| Báo cáo FRONTEND_BATCH2_ACCEPTANCE.md | Bổ sung hiện tại |
|---|---|
| Backend chưa kết nối được | Đã xác định chưa có listener; khởi chạy ba service thành công |
| 29 Vitest và 8 browser tests dùng mock/fixture | Giữ nguyên giá trị lịch sử; không đổi thành E2E thật |
| Ảnh evidence/batch2 dùng fixture | Giữ nguyên; ảnh thật nằm riêng batch2-integration |
| Tích hợp runtime còn chờ | Đã kiểm tra danh mục/tin, UI và hai vai trò; còn giới hạn ADMIN và UI nhiều trang |
| Chưa có resolver ảnh | Vẫn chưa có; dữ liệu công khai hiện tại cũng không có ảnh |
| Không thay Auth/RBAC | Giữ nguyên; phát hiện lỗi 401/403 và chỉ đề xuất sửa |

Không chạy lại typecheck/build/Vitest trong lượt xác minh vì không sửa mã ứng dụng. Không dùng kết quả 48/48 của báo cáo Backend cũ thay cho kiểm tra lần này.

## 7. Hướng dẫn PowerShell Windows

Các dịch vụ hiện đang chạy. Chỉ dùng các bước dưới nếu cần khởi chạy lại và cổng tương ứng chưa bị chiếm. Không chạy hai bản cùng port.

```powershell
Set-Location 'D:\Do_an\Luan van\STU\San trao doi do dung cu'
Get-Service wampmysqld64
Test-NetConnection 127.0.0.1 -Port 3306
java -version
mvn.cmd -version
```

Nếu MySQL đang Stopped, khởi động qua WampServer hoặc PowerShell Administrator với `Start-Service wampmysqld64`. Không import lại SQL/DDL vào database hiện có.

Mở ba terminal riêng, tại root dự án, mỗi terminal chạy một dòng:

```powershell
java -jar '.\api-gateway\target\api-gateway-1.0.0-SNAPSHOT.jar' --spring.sql.init.mode=never
```

```powershell
java -jar '.\identity-service\target\identity-service-1.0.0-SNAPSHOT.jar' --spring.jpa.hibernate.ddl-auto=validate --spring.sql.init.mode=never
```

```powershell
java -jar '.\listing-service\target\listing-service-1.0.0-SNAPSHOT.jar' --spring.jpa.hibernate.ddl-auto=validate --spring.sql.init.mode=never
```

Nếu chưa có JAR, build có chọn module (không cần clean hoặc nhập SQL):

```powershell
mvn.cmd -pl 'api-gateway,identity-service,listing-service' -am package '-DskipTests'
```

Các lệnh trên dùng cấu hình/environment hiện hành. File .env không được Spring Boot tự nạp chỉ nhờ tồn tại ở root; nếu cần cấu hình khác, đặt DB_HOST/DB_PORT/DB_USERNAME/DB_PASSWORD và JWT_SECRET trong environment của cả tiến trình tương ứng, giữ secret đồng nhất giữa Identity và Listing. Không ghi secret vào Git hoặc báo cáo. Môi trường kiểm tra này khởi chạy được bằng cấu hình hiện có.

Kiểm tra health và API:

```powershell
8080,8081,8082 | ForEach-Object {
    Invoke-RestMethod "http://localhost:$_/actuator/health"
}
$categories = Invoke-RestMethod 'http://localhost:8080/api/v1/categories'
$categories.data | Select-Object id,name,parentId
$result = Invoke-RestMethod 'http://localhost:8080/api/v1/listings?status=PUBLISHED&sortBy=price&sortDir=ASC&page=0&size=1'
$result.data | Select-Object page,totalElements,totalPages
$result.data.content | Select-Object id,title,price,itemCondition,status
```

Frontend ở terminal riêng:

```powershell
Set-Location '.\frontend'
npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Mở http://127.0.0.1:5173/ và /listings. Không dùng port 5175 cho kiểm tra CORS Backend thật vì Gateway hiện chỉ cho phép 5173 và localhost:3000. Browser tests fixture trước đó dùng 5175 không chứng minh CORS thật.

README mô tả Vite proxy /api, nhưng Axios mặc định dùng URL tuyệt đối http://localhost:8080 nên thường gọi Gateway trực tiếp, cần CORS. Vite proxy vẫn có cấu hình; không phải mọi request Axios đều đi qua proxy.

Đăng nhập bằng tài khoản test hợp lệ được cấp; không sửa roles trong DB để tạo ca ADMIN. Khi cần dừng service do chính terminal đó chạy, dùng Ctrl+C; không chạy script dừng hàng loạt theo cổng.

## 8. File và giới hạn cuối

Thêm tài liệu này, 8 PNG thật và 3 JSON kết quả/diagnostic dưới docs/evidence/batch2-integration. Script kiểm thử/log tạm nằm tmp/batch2-integration (Git ignored), không đưa credentials/log phiên vào Git. Không thay báo cáo nghiệm thu cũ, mã ứng dụng hoặc dependencies; không commit. `git diff --check` không phát hiện lỗi whitespace, có cảnh báo LF/CRLF đã tồn tại.

Các mục còn chờ: duyệt cách xử lý 401/403 ở Backend; tài khoản ADMIN test; dữ liệu đủ nhiều trang để kiểm tra next/previous UI thật; API/hạ tầng ảnh được duyệt; kiểm thử các service ngoài phạm vi nếu cần nghiệm thu toàn hệ thống. Dừng chờ nghiệm thu Đợt 2.
