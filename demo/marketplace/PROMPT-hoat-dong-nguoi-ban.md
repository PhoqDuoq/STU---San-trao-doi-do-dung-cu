Ở trang chi tiết tin, khối người bán đang hiện "Đã xác minh sinh viên". Đổi thành dòng "Hoạt động 2 giờ trước · Phản hồi 90%" giống bản demo (`demo/marketplace/index.html#detail?id=4`, class `.seller`), dùng dữ liệu thật.

## Hiện trạng (đã kiểm tra)
- `User` trong identity-service chưa có trường nào ghi lần hoạt động cuối.
- interaction-service đã có `Conversation` (listingId, buyerId, sellerId, createdAt) và `Message` (conversation, senderId, createdAt), đủ để tính tỉ lệ phản hồi.

## Backend
1. **Hoạt động gần nhất (identity-service):**
   - Thêm cột `last_active_at` (nullable) vào `User`. Nếu project dùng Flyway hoặc Liquibase thì thêm migration, còn dùng `ddl-auto` thì chỉ cần sửa entity.
   - Cập nhật cột khi đăng nhập thành công và khi refresh token. Không cập nhật ở mọi request.
   - Trả `lastActiveAt` trong API hồ sơ công khai của người dùng mà trang chi tiết hoặc trang người bán đang gọi. Không thêm endpoint mới nếu đã có endpoint hồ sơ công khai.
2. **Tỉ lệ phản hồi (interaction-service):**
   - Thêm endpoint công khai `GET /api/v1/conversations/user/{userId}/response-stats` (cho phép trong SecurityConfig giống các GET công khai khác).
   - Cách tính: lấy các hội thoại trong 90 ngày gần nhất mà người dùng là `sellerId`. Hội thoại được tính là "đã phản hồi" nếu người bán có ít nhất 1 tin nhắn trong đó. Tỉ lệ bằng số đã phản hồi chia tổng số, làm tròn tới phần trăm.
   - Response: `{ total, responded, responseRate }`. Nếu `total < 3` thì `responseRate: null`, vì quá ít hội thoại thì con số không có ý nghĩa.
   - Viết 1 query đếm ở repository, không tải toàn bộ tin nhắn lên bộ nhớ.
   - Unit test: 0 hội thoại, dưới 3 hội thoại, có hội thoại người bán không trả lời.

## Frontend (`ListingDetail` trong `features/listings/Pages.tsx`)
- Bỏ "Đã xác minh sinh viên" khỏi khối người bán **trên trang chi tiết tin**. Trang hồ sơ người bán giữ nguyên.
- Thay bằng dòng: chấm xanh + "Hoạt động {thời gian tương đối}" + " · " + "Phản hồi {x}%".
  - Chấm xanh (`#16a34a`) chỉ hiện khi hoạt động trong 15 phút gần nhất, lúc đó ghi "Đang hoạt động". Quá 15 phút thì chấm xám và ghi "Hoạt động 2 giờ trước", "Hoạt động 3 ngày trước"… Quá 30 ngày thì ghi "Hoạt động hơn 1 tháng trước".
  - Không có `lastActiveAt` thì bỏ phần hoạt động. `responseRate` là null thì bỏ phần phản hồi. Thiếu cả hai thì ẩn cả dòng.
- Dùng lại hàm định dạng thời gian tương đối đang dùng cho "Đăng X phút trước" nếu đã có.
- Chuỗi hiển thị đi qua `t()` và thêm vào `locales/vi.json`.

## Kiểm tra
- `mvn test` cho identity-service và interaction-service, và `npm run typecheck`, `npm test`, `npm run build` cho frontend.
- Build lại jar của các service đã sửa (`mvn -pl identity-service,interaction-service -am clean package -DskipTests`) rồi khởi động lại backend. Script khởi động chỉ chạy jar có sẵn, không tự build.
- Đăng nhập bằng tài khoản người bán rồi mở tin của họ bằng tài khoản khác: phải thấy "Đang hoạt động". Người bán có dưới 3 hội thoại thì không hiện "Phản hồi".
