Làm lại giao diện trang Kiểm duyệt (`/moderator`) của app thật cho giống bản demo, chạy bằng dữ liệu thật, kể cả animation và phần tuỳ biến giao diện. Được sửa backend ở những chỗ ghi bên dưới.

Làm **sau** `demo/admin/PROMPT-trang-admin.md`. Prompt đó tạo khung, bảng, biểu đồ và các API thống kê mà trang này dùng lại. Nếu chưa có thì làm phần đó trước.

## Tham chiếu
- Demo: mở `demo/moderator/index.html`. Các màn: `#overview`, `#listings`, `#reports`, `#keywords`, `#logs`; ngăn "Tuỳ biến giao diện" mở từ menu trái.
  - `demo/moderator/app.js`: `SCREENS`, `ACTIONS`, `split()` (hàng chờ và chi tiết), `cleanPrefs()` (tuỳ biến).
  - `demo/moderator/styles.css`, cùng khung ở `demo/admin/styles.css` và `demo/admin/charts.js`.
- App thật: `frontend-rebuild/src/features/moderator/`: `ModeratorWorkspace.tsx`, `moderatorApi.ts`, `mockData.ts`, `types.ts`, `moderator.css`, `components/*Tab.tsx`.
- Dữ liệu trong demo là mẫu. **Không chép số liệu mẫu vào app.**
- Chữ mới đi qua `t(...)` và thêm vào `src/locales/vi.json`, như các khoá `moderator.*` đang có.

## Lỗi phải sửa trước (đã đọc code)
1. **Báo thành công giả.** Trong `moderatorApi.ts`, API lỗi thì hầu hết các hàm chuyển sang dữ liệu giả của `mockData.ts`. Mất mạng hoặc bị từ chối quyền thì kiểm duyệt viên vẫn thấy "đã duyệt", "đã khoá", trong khi server không đổi gì.
   - Bỏ mọi lần gọi `mock*` trong `catch`, sau `if (success)`, và các đoạn ghi song song vào kho giả. Lỗi thì ném ra để giao diện hiện `errorText(...)` và giữ nguyên mục đang xem.
   - `getDisputes` đang nuốt lỗi và trả mảng rỗng: cũng phải ném lỗi.
   - Dữ liệu giả chỉ được dùng khi test bật `setForceMockFallback(true)`.
2. **"Hai bên đã thống nhất" không gọi API nào**: `resolveDispute(..., 'RESOLVE')` chỉ đổi dữ liệu giả. Xem Backend 1.
3. **Khoá tạm không bao giờ hết hạn**: `Penalty.expiresAt` được lưu nhưng không nơi nào đọc, tài khoản khoá 7 ngày bị khoá mãi. Xem Backend 2.
4. **Từ khoá cấm chưa có tác dụng**: ngoài ô thử của trang này, không nơi nào gọi `POST /api/v1/moderation/keywords/check`. Xem Backend 3.
5. **Số "hôm nay" sai trước 7 giờ sáng**: `getMetrics` so ngày theo giờ UTC. Thay bằng API thống kê.
6. **Chân trang mua sắm vẫn hiện ở `/moderator`**: trong `App.tsx`, điều kiện hiện footer thiếu `!isModeratorPage`.

## Frontend

### 1. Khung và màn
- Dùng lại khung, bảng, hộp thoại, ô số liệu và biểu đồ của trang admin. Không viết bản thứ hai.
- Màn đang mở nằm trên URL: `/moderator?tab=reports&id=12`, để tải lại, nút Back và liên kết từ trang admin mở đúng mục.
- **Bỏ tab Xác thực sinh viên và tab Tranh chấp**: xoá `StudentVerificationTab.tsx`, `DisputeResolutionTab.tsx`, các hàm, kiểu, dữ liệu giả và khoá dịch chỉ phục vụ chúng. **Không xoá backend** `StudentVerificationController`.

### 2. Tổng quan
- Sáu ô: Tin chờ duyệt, Báo cáo vi phạm, Quá hạn (chờ hơn 24 giờ), Đã xử lý, Tin đã xét, Báo cáo đã xong. Ba ô sau theo 7, 14 hoặc 30 ngày.
- Bấm vào ô: hai ô đầu mở hàng chờ, "Quá hạn" mở thẳng việc chờ lâu nhất, ba ô sau mở Nhật ký đúng tab và đúng số ngày.
- Các khối: việc đã xử lý theo ngày, danh mục bị từ chối nhiều, danh mục được duyệt nhiều, chờ lâu nhất, hoạt động gần đây.
- Nguồn: `/listings/admin/stats` và `/moderation/reports/stats` (prompt admin). Số đang chờ lấy từ tổng số của server, không đếm trên trang 50 dòng. Danh mục dưới 5 tin đã xét thì không xếp hạng tỉ lệ.

### 3. Duyệt tin đăng
- Bên trái là hàng chờ, cũ nhất lên đầu; bên phải là chi tiết. Tab: Chờ duyệt, Giá bất thường, Đã duyệt, Đã từ chối.
- `GET /api/v1/listings/pending` đang trả mới nhất trước. Dùng `GET /api/v1/listings?status=PENDING_REVIEW&sortBy=createdAt&sortDir=ASC`, API đã hỗ trợ sẵn.
- Kiểm tra nhanh: từ khoá cấm (tô sáng trong mô tả), giá so với mức tham khảo (`getPriceCheck` đang có), số lần bị phạt (`GET /api/v1/moderation/penalties/user/{userId}`).
- Giá chỉ kiểm tra được từng tin một, nên tab "Giá bất thường" chỉ xét các tin đang tải và phải ghi rõ điều đó.
- Từ chối: bắt buộc lý do, có lý do gợi ý. Duyệt xong tự chuyển sang mục kế tiếp.
- Phím `↑` `↓` chuyển mục, `A` duyệt, `R` từ chối. Chỉ nhận khi con trỏ ở trong hàng chờ và không ở ô nhập, không mở hộp thoại, không giữ phím.
- Khoá nút khi đang gửi. Server trả 409 (người khác đã xử lý) thì báo và tải lại hàng chờ.

### 4. Báo cáo vi phạm (gộp cả tranh chấp)
- Một danh sách gồm báo cáo (`/api/v1/moderation/reports`) và giao dịch tranh chấp (`/api/v1/transactions/disputes`). Giao dịch hiện loại "Giao dịch" kèm mã, giá, nơi gặp, diễn biến. Khoá của mỗi mục phải gồm cả loại và id, vì id hai nguồn có thể trùng nhau.
- Tab: Chưa nhận, Đang xử lý, Đã giải quyết, Đã bác bỏ. Giao dịch không có bước nhận: tranh chấp đang mở nằm ở "Đang xử lý".
- Chỉ đưa ra biện pháp mà server làm được thật:

| Loại | Biện pháp |
|---|---|
| Tin đăng | Cảnh cáo, Gỡ nội dung |
| Tài khoản | Cảnh cáo, Khoá tạm thời (1 đến 90 ngày), Khoá vĩnh viễn |
| Giao dịch | Hai bên đã thống nhất, Huỷ giao dịch |
| Bình luận, Tin nhắn | Ghi nhận đã xem (`NO_ACTION`) hoặc Bác bỏ. **Không** có "Gỡ nội dung" và "Cảnh cáo": server chỉ đóng báo cáo mà không gỡ, không phạt. App hiện cũng chỉ gửi báo cáo về tin đăng và tài khoản |

- App chưa có thông báo cho người bị phạt, nên ghi "Ghi nhận một lần cảnh cáo", không ghi "Đã gửi nhắc nhở".
- Hiện tên người báo cáo, người bị báo cáo, ảnh và tên tin thật. Đối tượng đã bị xoá thì ghi "Không còn tồn tại" và vẫn xử lý được báo cáo.

### 5. Từ khoá cấm, Nhật ký
- Từ khoá: bảng, công tắc bật tắt, thêm, sửa, xoá, ô kiểm tra thử như demo.
- Nhật ký: gộp nhật ký của moderation-service với `/listings/admin/moderation-logs`. Tab Tin đăng, Báo cáo, Từ khoá. Hành động viết tiếng Việt, không hiện mã.

### 6. Tuỳ biến giao diện
- Ngăn bên phải như demo: nền (Sáng, Tối, Theo máy), màu chủ đạo (5 màu), khoảng cách, menu trái, bật tắt và đổi thứ tự khối ở Tổng quan, "Về mặc định". Áp dụng ngay.
- Lưu trên server để đổi máy vẫn còn, `localStorage` chỉ là bản đệm. Tách phần đồng bộ trong `useAdminPrefs` thành hook dùng chung cho hai trang, không chép lại.
- Dữ liệu lưu bị hỏng hoặc cũ thì bỏ giá trị lạ và dùng mặc định, theo `cleanPrefs()`.
- Gắn thuộc tính lên `<html>` và **gỡ khi rời trang**, để trang mua sắm không bị nền tối.
- Chữ đạt tương phản 4.5:1 với cả 5 màu, ở nền sáng lẫn tối.

### 7. Animation
Như prompt admin (ô trượt lên, số chạy, biểu đồ vẽ dần, hiệu ứng rê chuột). Thêm: chi tiết hiện dần khi đổi mục, ngăn tuỳ biến trượt từ phải vào, ảnh phóng nhẹ khi rê chuột. Tắt hết khi máy bật giảm chuyển động.

## Backend

1. **transaction-service**
   - `PATCH /api/v1/transactions/{id}/settle` (`ADMIN`, `MODERATOR`), body `{ reason }` bắt buộc: chỉ từ `DISPUTED` sang `COMPLETED`, ghi timeline kèm người xử lý. Trạng thái khác trả lỗi.
   - `GET /disputes` thêm `resolved=true`: giao dịch từng `DISPUTED` (có trong timeline) nay đã `COMPLETED` hoặc `CANCELLED`, để tab "Đã giải quyết" có dữ liệu thật.
   - Huỷ giao dịch dùng `PATCH /{id}/cancel` đang có, nhân sự đã được phép.
2. **Khoá tạm tự hết hạn (identity-service)**
   - Thêm cột `locked_until DATETIME NULL` vào `users` và tham số `days` (1 đến 90) vào `PATCH /api/v1/users/admin/{id}/status`. `ReportService` gửi `days` khi khoá tạm.
   - Một tác vụ định kỳ mở khoá các tài khoản `LOCKED` đã quá `locked_until`, ghi nhật ký tài khoản. Khoá vĩnh viễn và khoá không thời hạn không bị mở. Tác vụ này phải chạy kể cả khi admin tắt dọn dẹp tự động.
   - Mở khoá hoặc khoá lại thì đặt lại `locked_until`. Tin đã ẩn không tự hiện lại, người bán tự bật.
   - Cập nhật `docs/database/stu_identity_db.sql`: cả `CREATE TABLE` lẫn `ALTER TABLE` cho database đang chạy.
3. **Từ khoá cấm có tác dụng thật (listing-service)**
   - Khi tin chuyển sang `PENDING_REVIEW` (tạo, sửa, gửi duyệt), gọi `POST http://localhost:8085/api/v1/moderation/keywords/check` với tiêu đề và mô tả. Địa chỉ đặt trong cấu hình.
   - Có từ mức `AUTO_REJECT` thì trả 400, nêu từ vi phạm, giữ nguyên nội dung người dùng đã nhập. Mức `FLAG_FOR_REVIEW` vẫn vào hàng chờ.
   - moderation-service không trả lời trong 3 giây thì cho tin vào hàng chờ và ghi log, vì vẫn có người duyệt.
4. **Cảnh cáo phải vào hồ sơ (moderation-service)**: `resolveReport` với `WARNING_SENT` hiện chỉ tạo `Penalty` khi báo cáo nhắm vào người dùng. Với báo cáo tin đăng, lấy `sellerId` từ listing-service rồi tạo `Penalty` cho người bán. Không lấy được thì báo lỗi và chưa đóng báo cáo, theo cách `requireSuccess` đang làm.
5. **Tuỳ biến của hai trang không đè nhau (identity-service)**: `users.ui_prefs` chỉ có một bản cho mỗi người, nên admin mở cả hai trang sẽ mất tuỳ biến.
   - Thêm `?area=admin|moderator` cho `GET` và `PUT /api/v1/users/me/ui-prefs`; server lưu `{ "admin": {...}, "moderator": {...} }`, mỗi lần chỉ thay phần của mình.
   - Bản cũ không có hai khoá này được đọc là của admin. Không truyền `area` thì hiểu là `admin`. Giới hạn 2000 ký tự áp dụng cho cả hai phần cộng lại.
6. **Che dữ liệu cá nhân (identity-service)**: `GET /api/v1/users/admin/users` và `/staff` đang trả CCCD, ngày sinh, địa chỉ của mọi người cho cả kiểm duyệt viên. Người gọi không phải `ADMIN` thì để trống `citizenId`, `birthDate`, `permanentAddress`. Nhật ký tài khoản của identity-service có ghi CCCD và địa chỉ trong `details` khi tạo kiểm duyệt viên: bỏ hai thông tin này khỏi nội dung ghi mới, và chỉ cho `ADMIN` xem `/audit-logs`.

## Kiểm tra
- Backend, `mvn test` ở `identity`, `listing`, `moderation`, `transaction-service` đều qua, có test cho:
  - `settle`: người dùng thường 403, sai trạng thái bị chặn, thiếu lý do 400.
  - Khoá 7 ngày quá hạn thì được mở; khoá vĩnh viễn thì không.
  - Từ `AUTO_REJECT` bị chặn; moderation-service tắt thì tin vẫn vào hàng chờ.
  - Lưu tuỳ biến moderator không làm mất tuỳ biến admin; bản cũ vẫn đọc được.
  - Kiểm duyệt viên không nhận được CCCD.
- Frontend: `npm run typecheck`, `npm test`, `npm run build`.
  - Sửa các test đang chờ dữ liệu giả khi mạng lỗi (cuối `ModeratorWorkspace.test.tsx`) thành: lỗi mạng thì **hiện lỗi**, mục không đổi trạng thái.
  - Bỏ test của hai tab đã xoá. `ModeratorWorkspace.m1m3.test.tsx` có 2 test hỏng từ trước; sửa hoặc nói rõ lý do.
  - Thêm test: phím tắt không duyệt khi đang gõ, 409 thì tải lại hàng chờ, báo cáo và giao dịch trùng id không lẫn nhau, tuỳ biến hỏng về mặc định, rời trang thì gỡ nền tối.
- Chạy thật:
  - Tắt listing-service rồi bấm Duyệt: phải báo lỗi, tin vẫn ở hàng chờ.
  - Duyệt một tin thử: hiện ở trang mua sắm và có trong Nhật ký của cả hai trang.
  - Báo cáo một tài khoản thử, khoá tạm: tài khoản đó không đăng nhập được.
  - Đổi nền tối, đăng nhập trình duyệt khác: vẫn còn nền tối; mở trang mua sắm: nền sáng bình thường.
- Mở demo và app cạnh nhau ở 1440, 1024 và 375px, liệt kê chỗ còn khác. Không tràn ngang, không lỗi console, dùng được bằng bàn phím.

## Không làm
- App chưa có màn nào cho người mua, người bán tạo giao dịch hay mở tranh chấp; hiện chỉ tạo được qua API. Không làm phần đó ở đây, chỉ nói rõ trong báo cáo cuối.
- Không thêm thông báo, email hay thư viện mới. Không commit khi chưa được yêu cầu. Cuối cùng ghi rõ phần chưa làm hoặc chưa kiểm tra.
