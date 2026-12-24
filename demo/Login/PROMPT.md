# Prompt dựng lại trang Đăng nhập / Đăng ký — STU Marketplace

> Dán prompt này cho AI (hoặc dùng làm đặc tả) để dựng lại giao diện giống bản demo `demo/Login`, hoặc tích hợp vào `frontend-rebuild` (React).

---

Hãy tạo trang **Đăng nhập / Đăng ký** cho "STU Marketplace", sàn trao đổi đồ dùng dành riêng cho sinh viên Trường ĐH Công nghệ Sài Gòn (STU). Giao diện tiếng Việt, font **Be Vietnam Pro**.

## Phong cách
- Ảnh khuôn viên trường phủ **toàn màn hình** làm nền (`position: fixed; object-fit: cover`), sáng sủa: phủ lớp trắng mỏng `rgba(255,255,255,.18)` và `filter: brightness(1.08) saturate(1.05)`.
  - Trang đăng nhập / quên mật khẩu / đặt lại mật khẩu: ảnh toà nhà + đài phun nước.
  - Trang đăng ký / kiểm tra email / hoàn tất hồ sơ: ảnh sinh viên ngồi trên cỏ. Đổi ảnh bằng hiệu ứng mờ dần (crossfade 0,7s).
- Form là **thẻ kính mờ ở giữa màn hình**: rộng tối đa 460px, nền `rgba(255,255,255,.72)`, `backdrop-filter: blur(24px) saturate(160%)`, viền `1px rgba(255,255,255,.8)`, bo góc 22px, bóng nhẹ `0 24px 60px rgba(10,25,55,.18)`.
- Trong thẻ, từ trên xuống: logo STU Marketplace bên trái và link "‹ Về trang Mua sắm" bên phải; tiêu đề căn trái (28px, đậm 700, `text-wrap: balance`); form; chân trang căn giữa (© 2026 STU Marketplace, nút "Gợi ý thử demo", link Quy định đăng tin · Chính sách bảo mật · Liên hệ hỗ trợ).
- Bảng màu theo logo: xanh `#2b5fb4` (hover `#234f99`), xanh đậm `#1f3f76`, cam nhấn `#e75031`, chữ `#1d2430`, chữ phụ `#5b6573`.
- Ô nhập cao 50px, bo 14px, nền trắng bán trong suốt `rgba(255,255,255,.7)`, có icon bên trái màu xanh; khi focus nền trắng hẳn + viền xanh + vòng sáng `0 0 0 4px rgba(43,95,180,.18)`.
- Nút chính cao 50px, gradient `#2b5fb4 → #5b8def`, bóng xanh. Nút Google trắng bán trong suốt, có logo G nhiều màu. Dòng chia "hoặc" giữa hai nút.
- Không có nút Facebook (chỉ cho dùng email trường). Không có câu trích dẫn, không có phụ đề dưới tiêu đề, không có dòng gợi ý cố định dưới ô email.
- Hiệu ứng: các ô trong form hiện lần lượt từ dưới lên (stagger 50ms) khi đổi trang. Tắt hết hiệu ứng khi `prefers-reduced-motion: reduce`.
- Điện thoại (≤760px): ảnh vẫn làm nền, thẻ form gần full chiều ngang (cách mép 12px).

## Các màn hình (định tuyến bằng hash)
1. `#login` — "Xin chào! Chào mừng trở lại"
   - **Một ô** "MSSV hoặc email sinh viên" (placeholder `VD: DH52001234`): có `@` thì kiểm tra như email trường, không thì kiểm tra như MSSV.
   - Mật khẩu (nút ẩn/hiện), link "Quên mật khẩu?" cạnh nhãn, checkbox "Ghi nhớ đăng nhập", nút "Đăng nhập" → về trang chủ.
   - "Đăng nhập bằng Google" → vào thẳng trang chủ (chỉ chấp nhận tài khoản Google email trường).
   - "Chưa có tài khoản? Đăng ký".
2. `#register` — "Tạo tài khoản STU Marketplace"
   - Ô "Email sinh viên" + nút "Gửi liên kết xác nhận", hoặc "Đăng ký bằng Google". Đều gửi liên kết xác nhận tới email → `#sent`.
   - Chỉ khi nhập sai mới hiện lỗi đỏ "Chỉ chấp nhận email có đuôi @student.stu.edu.vn."
3. `#sent` — "Kiểm tra email": báo đã gửi liên kết tới email (hiệu lực 15 phút), nút mở liên kết (demo), "Gửi lại" có đếm ngược 60s.
4. `#profile` — "Hoàn tất hồ sơ": dải "Đã xác nhận <email>"; **Họ tên** và **MSSV** tự điền từ hồ sơ trường, chỉ đọc (MSSV = phần trước `@`, viết hoa). **Bắt buộc**: số điện thoại, mật khẩu (có thanh độ mạnh), nhập lại mật khẩu, đồng ý điều khoản → tạo tài khoản → trang chủ.
5. `#forgot` — "Quên mật khẩu": nhập email → gửi liên kết → `#sent` → `#reset`.
6. `#reset` — "Tạo mật khẩu mới": mật khẩu cũ, mật khẩu mới, nhập lại mật khẩu mới, checkbox tuỳ chọn "Đăng xuất khỏi tất cả thiết bị" → xong quay về `#login`.
- Hộp thoại "Tài khoản đang bị khoá" khi đăng nhập tài khoản bị khoá.

## Kiểm tra dữ liệu (giống `frontend-rebuild/src/features/session/registerContract.ts`)
- Email: phải kết thúc bằng `@student.stu.edu.vn`.
- MSSV: `/^[A-Z0-9]{5,20}$/i`.
- Mật khẩu: 6–50 ký tự; nhập lại phải khớp.
- Số điện thoại: `/^(0|\+84)[0-9]{9,10}$/`.
- Kiểm tra khi rời ô (blur) và khi gửi; lỗi hiện dưới ô, gắn `aria-invalid` + `aria-describedby`; focus vào ô lỗi đầu tiên.

## Khả năng truy cập
- Link "Đến nội dung chính", nhãn `<label>` cho mọi ô, vùng chạm ≥ 44px, tương phản AA, thông báo dạng `role="status"`, nút đang xử lý có `aria-busy` + vòng quay.

## Khi làm bản thật
- Google OAuth giới hạn domain `student.stu.edu.vn`.
- Họ tên / MSSV lấy từ API tra cứu sinh viên của trường ở phía server, không tin dữ liệu form.
