Làm lại trang hồ sơ người bán (`/sellers/:id`) cho giống màn `#seller` của bản demo.

## Tham chiếu
- Demo: mở `demo/marketplace/index.html#seller?name=Quốc%20Bảo`. HTML là `<section id="v-seller">` trong `demo/marketplace/index.html`, CSS là các class `.seller-head`, `.sh-*`, `.tabs`, `.review*` trong `demo/marketplace/styles.css`, logic là `renderSeller` trong `demo/marketplace/app.js`.
- App thật: `SellerProfilePage` / `SellerProfile` trong `frontend-rebuild/src/features/listings/Pages.tsx`, CSS trong `features/listings/r2.css`.

## Bố cục cần đạt
1. **Thẻ đầu trang** (thẻ trắng, bo 12px):
   - Avatar tròn 80px nền `--brand-deep`, chữ cái đầu của tên. Nếu có `avatarUrl` thì dùng ảnh.
   - Tên người bán, chữ to đậm.
   - Một dòng phụ: chấm trạng thái + "Đang hoạt động" hoặc "Hoạt động X trước" · "Tham gia MM/YYYY" · "Đã xác thực" (chỉ hiện khi `verificationStatus === 'VERIFIED'`).
     - Dùng lại `activityState`, `timeAgo` và cách tự cập nhật mỗi 30 giây đang có trong `SellerBox` của trang chi tiết. Tách thành hook dùng chung, ví dụ `useSellerActivity(id)`. Không chép lại code.
   - 3 số liệu: điểm đánh giá ★ (`/api/v1/reviews/user/{id}/summary`), số đã bán (đếm tin `SOLD`, như `SellerBox`), "% Phản hồi chat" (`/api/v1/conversations/user/{id}/response-stats`). Mục nào không có dữ liệu thì hiện "–" hoặc "Chưa có đánh giá", không bịa số.
   - Bên phải là nút "Chat" màu `--brand`. Vì hội thoại phải gắn với một tin, nút này mở chat về tin đang bán mới nhất của người bán (dùng `startConversation` trong `features/chat/api.ts`). Người bán không còn tin nào thì ẩn nút. Chưa đăng nhập thì chuyển sang `/login`.
   - Nếu người xem chính là người bán thì thay nút "Chat" bằng "Sửa hồ sơ" (dẫn tới `/account/profile`).
   - Nút "Báo cáo" (dùng lại `ReportModal`) đặt nhỏ trong menu "⋯" hoặc dạng link nhỏ, không để nổi bật.
2. **Thẻ nội dung có tab:** "Đang bán (n)", "Đã bán (n)", "Đánh giá (n)". Dùng Radix Tabs như các chỗ khác, gạch chân tab đang chọn màu `--accent`.
   - Đang bán / Đã bán: lưới thẻ sản phẩm 5 cột (màn nhỏ thì ít cột hơn). Dùng lại **đúng component thẻ sản phẩm của trang chủ** (`features/marketplace/components.tsx`), có khung bóng khi rê chuột và nút tim. Tin đã bán thì ảnh mờ, có nhãn "Đã bán".
   - Đánh giá: danh sách lấy từ `GET /api/v1/reviews/user/{id}`. Mỗi đánh giá gồm số sao, nội dung, thời gian tương đối, và tên người đánh giá nếu API có trả về. Phía trên danh sách là tóm tắt điểm trung bình và thanh phân bố 5→1 sao (`ratingBreakdown` trong summary).
   - Tab nào rỗng thì hiện câu nhắc ngắn, ví dụ "Người bán chưa có tin nào đang bán".
3. Bỏ breadcrumb, tiêu đề "Hồ sơ người bán" và cột thông tin cũ nếu không còn dùng.
4. Không hiển thị địa chỉ, số điện thoại, email hay mã số sinh viên.

## Ràng buộc
- Chỉ sửa frontend: `Pages.tsx` (phần SellerProfile), `r2.css`, `locales/vi.json`, và tách hook dùng chung. Không đổi backend, API hay route.
- Không thêm dependency. Dùng lucide-react cho icon, chuỗi hiển thị đi qua `t()`.
- Giữ accessibility: tab điều hướng được bằng bàn phím, ảnh có alt, nút icon có aria-label.

## Kiểm tra
- `npm run typecheck`, `npm test`, `npm run build` đều qua. Viết test cho hook dùng chung nếu tách ra.
- Mở song song demo `#seller` và app `/sellers/<id>` ở 1920px, 1366px và 390px, rồi liệt kê chỗ còn khác.
- Thử 3 trường hợp: người bán có đủ tin và đánh giá, người bán mới chưa có gì, và xem trang của chính mình.
