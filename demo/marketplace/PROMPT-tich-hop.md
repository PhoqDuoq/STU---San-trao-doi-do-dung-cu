Áp dụng giao diện demo trang Mua sắm vào app React thật.

## Bối cảnh
- Bản demo tĩnh đã được duyệt nằm ở `demo/marketplace/` (index.html, styles.css, app.js, assets/). Mở `index.html` bằng trình duyệt để xem. Đây là bản thiết kế chuẩn về bố cục, màu, chuyển động và hành vi.
- App thật: `frontend-rebuild/` (React 18 + Vite + TypeScript, react-router-dom 6, react-i18next, lucide-react, Radix Dialog/Tabs, react-hook-form + zod). Route nằm trong `src/app/App.tsx`.
- Các trang tương ứng ĐÃ TỒN TẠI và đã nối API. Nhiệm vụ là đổi giao diện cho giống demo, KHÔNG viết lại logic, route hay lời gọi API.

| Demo (hash) | App thật (route → file) |
|---|---|
| #home, #search | `/`, `/listings` → `features/marketplace/*` (component Marketplace) |
| #detail | `/listings/:id` → `features/listings/Pages.tsx` |
| #post | `/listings/new` → `features/listings/OwnerPages.tsx` |
| #manage | `/my-listings` → `features/listings/OwnerPages.tsx` |
| #seller | `/sellers/:id` → `features/listings/Pages.tsx` |
| #saved | `/favorites` → `features/favorites/Favorites.tsx` |
| #chat | `/chat`, `/chat/:id` → `features/chat/Chat.tsx` |
| Hộp thoại báo cáo | `features/listings/ReportModal.tsx` |
| Nút đổi ngôn ngữ | `shared/LanguageSwitcher.tsx` + `i18n/`, `locales/vi.json` |

## Cần làm
1. Design token: chuyển `:root` trong `demo/marketplace/styles.css` vào stylesheet chung của app (`src/styles.css` hoặc file token đang dùng). Bảng màu theo logo STU: `--brand #2b5fb4`, `--brand-hover #1f4c97`, `--brand-light #8eb7ef`, `--brand-soft #eaf2fd`, `--brand-deep #1f3f76`, `--accent #e75031`, `--price #e2482a`, font Be Vietnam Pro (đã có `@fontsource/be-vietnam-pro`). Thay hẳn bảng màu vàng `#ffb800` cũ.
2. Asset: chép `demo/marketplace/assets/` (logo.png, logo-header.png, favicon.png, hero/1-6.jpg, cats/*.jpg, flags/*.png) vào `frontend-rebuild/public/` hoặc `src/assets/`. KHÔNG chép `assets/ads/` và `logo-mark.png` (đã bỏ).
3. Header: logo `logo-header.png` cao 52px, nút ☰ danh mục, ô tìm kiếm, các nút yêu thích, chuông, đổi ngôn ngữ, Trò chuyện, Quản lý tin, Đăng tin, menu tài khoản. Bốn nút chữ có min-width cố định (76/130/102/116px), để đổi ngôn ngữ không làm xê dịch nút. Trên trang chủ header nền trắng.
4. Nút ngôn ngữ: dùng lại `LanguageSwitcher.tsx` và react-i18next sẵn có, chỉ đổi giao diện: nút quả địa cầu kèm mã (VI/EN…), menu bật lên có ảnh cờ 24×16 từ `assets/flags/`. Không thêm thư viện i18n mới.
5. Hero trang chủ: slideshow 6 ảnh `hero/1-6.jpg` tự chạy 5 giây/ảnh, dừng khi rê chuột, tắt khi bật prefers-reduced-motion. Lặp vô hạn bằng bản sao ảnh đầu (không giật ngược về ảnh 1). Giữ `object-position` riêng cho ảnh 2, 4, 5, 6 để thấy mặt người. Có lớp phủ gradient navy, tiêu đề trắng, chấm chỉ báo trắng.
6. Danh mục: một hàng trượt ngang có nút ‹ ›, ô ảnh 64px bo 16px (ảnh lấy từ `cats/<id>.jpg`, chưa có ảnh thì dùng icon). KHÔNG có bộ chọn cơ sở hay khu vực.
7. Thẻ sản phẩm: khi rê chuột hiện khung bóng (box-shadow 0 2px 14px rgba(31,45,61,.16), bo 12px), toàn thẻ bấm được (stretched link), nút tim nằm trên lớp link.
8. KHÔNG hiển thị địa chỉ hay vị trí ở thẻ, trang chi tiết và form đăng tin.
9. Trang chi tiết: thêm hộp "Khoảng giá thị trường" như demo. Demo đang dùng số giả lập. Bản thật cần endpoint trả về khoảng phân vị 25–75 giá của tin cùng loại đã bán trong 90 ngày. Nếu backend chưa có endpoint đó thì ẩn hộp và ghi TODO, không bịa số.
10. Chuyển động: dùng lại khối "Chuyển động" trong demo/styles.css (easing `cubic-bezier(.22,1,.36,1)`, thẻ xuất hiện lần lượt, popover fade). Tắt hết khi bật `prefers-reduced-motion`.
11. Footer: nền gradient xanh nhạt, viền trên `--brand-light`, logo `logo.png` cao 120px, footer luôn nằm dưới đáy trang (body flex column, main flex:1).

## Ràng buộc
- Làm ít nhất có thể: sửa JSX và CSS của component có sẵn, dùng lucide-react thay cho SVG sprite của demo. Không thêm dependency.
- Không đổi API, route, kiểu dữ liệu hay test logic. Nếu test snapshot hoặc test text hỏng vì đổi chữ thì cập nhật test cho khớp.
- Không dùng logo hay nhận diện của Chợ Tốt.
- Giữ accessibility: aria-label cho nút icon, focus ring, alt cho ảnh, điều hướng bằng bàn phím cho menu và slider.

## Kiểm tra trước khi báo xong
- `npm run typecheck`, `npm test`, `npm run build` đều qua.
- Chạy `npm run dev`, mở song song demo và app ở 1366px, 1920px và 390px (điện thoại). So từng trang trong bảng trên, chụp màn hình và liệt kê chỗ còn khác.
- Báo lại: file đã sửa, phần nào chưa làm được (ví dụ hộp giá thị trường thiếu API), và rủi ro nếu có.
