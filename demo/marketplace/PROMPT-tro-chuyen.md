Làm lại trang trò chuyện (`/chat`, `/chat/:id`) cho giống màn `#chat` của bản demo.

## Tham chiếu
- Demo: mở `demo/marketplace/index.html#chat`, rồi `#chat?id=1` để xem một cuộc trò chuyện đang mở. HTML là `<section id="v-chat">` trong `demo/marketplace/index.html`, CSS là `.chat`, `.chat-side`, `.chat-find`, `.convos`, `.cv-*`, `.chat-main`, `.chat-head`, `.chat-item`, `.msgs`, `.msg`, `.chat-quick`, `.chat-input`, `.chat-empty` trong `demo/marketplace/styles.css` (khoảng dòng 287–321, phần responsive ở khoảng dòng 503–512), logic là `renderConvos` / `renderChat` trong `demo/marketplace/app.js`.
- App thật: `ChatPage`, `ChatWorkspace`, `Thread`, `ChatListing` trong `frontend-rebuild/src/features/chat/Chat.tsx`, API trong `features/chat/api.ts`, CSS trong `features/chat/chat.css`. Test e2e: `frontend-rebuild/tests/reference-chat.spec.ts`.

## Bố cục cần đạt
1. **Khung chung:** một thẻ trắng bo góc, rộng tối đa 1120px, cao `calc(100dvh - 140px)`, tối thiểu 520px. Chia 2 cột: danh sách 340px bên trái, khung chat bên phải, ngăn bằng viền `--border`. Bỏ kiểu hai thẻ rời như hiện tại.
2. **Cột danh sách:**
   - Tiêu đề "Trò chuyện" (giữ nút làm mới, đặt nhỏ bên phải tiêu đề).
   - Ô tìm kiếm dạng viên thuốc nền `--canvas`, có icon kính lúp, viền focus `--brand-deep`. Tìm theo tên người kia và tên tin.
   - Hai nút lọc dạng pill "Tất cả" / "Chưa đọc" (giữ `aria-pressed`).
   - Mỗi dòng: avatar tròn chữ cái đầu, tên người kia (đậm), tên tin đăng (nhỏ, xám, cắt `…`), tin nhắn cuối có tiền tố "Bạn: " nếu mình gửi. Bên phải là giờ/ngày và số chưa đọc dạng chấm đỏ. Dòng đang mở có nền nhạt.
   - Không có kết quả thì hiện "Không có cuộc trò chuyện phù hợp."
3. **Khung chat:**
   - Đầu khung: nút quay lại (chỉ hiện trên mobile), avatar, tên người kia, dòng phụ trạng thái hoạt động. Nút báo cáo và làm mới giữ lại, dạng icon nhỏ bên phải.
   - Dải tin đăng ngay dưới: ảnh nhỏ, tiêu đề, giá màu giá của demo, nền `#fafafa`, bấm vào sang `/listings/:id`. Tin đã bị gỡ thì hiện như `ChatListing` đang làm.
   - Bong bóng: tin của mình nằm phải, nền `--brand`, chữ trắng, bo `16px 16px 4px 16px`. Tin người kia nằm trái, nền `--canvas`, bo `16px 16px 16px 4px`. Rộng tối đa 72% (mobile 86%). Giờ gửi nhỏ dưới bong bóng, tin của mình thêm "· Đã xem" / "· Đã gửi". Tin mới nhất có hiệu ứng `rise` như demo.
   - Chưa có tin nào thì hiện "Hãy gửi lời chào để bắt đầu trò chuyện." ở giữa.
   - Câu trả lời nhanh: một hàng pill cuộn ngang, không xuống dòng. Làm như demo: bấm là điền vào ô nhập và focus, không gửi luôn như hiện tại.
   - Ô nhập: dạng viên thuốc giống `.ask` của trang chi tiết, nút gửi icon tròn màu `--brand` có `aria-label="Gửi"`. Giữ textarea, Enter gửi, Shift+Enter xuống dòng, giới hạn 4000 ký tự. Bộ đếm ký tự chỉ hiện khi gần chạm giới hạn.
4. **Chưa chọn cuộc trò chuyện:** khung phải hiện icon chat to và câu "Chọn một cuộc trò chuyện để bắt đầu." Bỏ nút "Khám phá" nếu không cần.
5. **Mobile (≤ 768px):** chỉ hiện một cột. Ở `/chat` chỉ thấy danh sách, ở `/chat/:id` chỉ thấy khung chat với nút quay lại. Thanh điều hướng dưới không che ô nhập.

## Dữ liệu
- `Conversation` chỉ trả `buyerId`, `sellerId`, `listingId`. Lấy tên và avatar người kia từ `GET /api/v1/users/{id}/public` (kiểu `PublicSeller` trong `features/listings/Pages.tsx`), lấy tiêu đề, ảnh, giá tin từ `GET /api/v1/listings/{id}`. Gọi theo từng dòng bằng `useResource` như `ChatListing`, không thêm API mới. Chưa tải xong thì hiện "Sinh viên #id" / "Tin #id" như hiện tại.
- Trạng thái hoạt động trong đầu khung: dùng lại `useSellerActivity(id, lastActiveAt)` trong `features/listings/useSellerActivity.ts`, không chép code.
- Giữ nguyên toàn bộ logic: phân trang danh sách và tin nhắn, "Tải tin cũ hơn", đánh dấu đã đọc, sự kiện `stu:chat-unread-changed`, khoá chống gửi trùng, giữ bản nháp khi gửi lỗi, kiểm tra `sessionGeneration`.

## Ràng buộc
- Chỉ sửa frontend: `features/chat/Chat.tsx`, `features/chat/chat.css`, `locales/vi.json` (và các file ngôn ngữ khác nếu có khoá mới). Không đổi backend, API hay route.
- Không thêm dependency. Dùng lucide-react cho icon, chuỗi hiển thị đi qua `t()`.
- Giữ accessibility: khung tin nhắn `role="log"`, dòng đang mở `aria-current`, nút icon có `aria-label`, ô tìm có nhãn ẩn, điều hướng được bằng bàn phím.
- Không hiển thị email, số điện thoại hay mã số sinh viên của người kia.

## Kiểm tra
- `npm run typecheck`, `npm test`, `npm run build` đều qua. Sửa `tests/reference-chat.spec.ts` nếu selector đổi, không xoá test.
- Mở song song demo `#chat?id=1` và app `/chat/<id>` ở 1920px, 1366px và 390px, rồi liệt kê chỗ còn khác.
- Thử 4 trường hợp: chưa có cuộc trò chuyện nào, có tin chưa đọc, gửi tin khi mất mạng (bản nháp phải còn), và tin đăng của cuộc trò chuyện đã bị gỡ.
