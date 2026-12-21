Thêm header thu gọn khi cuộn trang, giống bản demo. Mở `demo/marketplace/index.html` rồi cuộn xuống để xem.

## Hành vi cần đạt
1. **Trang chủ (`/`):**
   - Lúc đầu trang: header như hiện tại, không có ô tìm kiếm trên header (đã có ô lớn trong hero).
   - Khi ô tìm kiếm lớn trong hero (`.hero-search-wrap` trong `features/marketplace/components.tsx`) cuộn khuất dưới header: header ghim ở đầu trang và thu gọn lại. Ô tìm kiếm trên header (`.top-search`) hiện ra (mờ dần và trượt nhẹ lên 6px trong 0,2 giây), và header có bóng `0 2px 12px rgba(31,45,61,.1)`.
   - Cuộn ngược lên tới hero thì header trở lại như cũ và ẩn ô tìm kiếm.
2. **Các trang khác:** header vốn đã sticky. Khi `scrollY > 8` thì thu gọn và thêm bóng y như trên.
3. **Thu gọn nghĩa là:** padding dọc của `.topbar` còn 5px, logo `.brand-logo` cao 40px thay vì 52px, có transition 0,2s với easing `--ease-out`. Mọi nút (yêu thích, thông báo, ngôn ngữ, chat, quản lý tin, đăng tin, tài khoản) vẫn hiện và bấm được.
4. **Điện thoại (≤ 600px), khi thu gọn ở trang chủ:** chỉ giữ nút ☰ danh mục và ô tìm kiếm trên một hàng. Ẩn logo và cụm nút để thanh mỏng nhất.

## Cách làm (khác demo một chút)
- Ở app thật, hero nằm trong `<main>`, không nằm trong `<header>` như demo. Vì vậy **không cần** mẹo `position: fixed` cho `.topbar` và giữ chỗ bằng `paddingTop` như trong `demo/marketplace/app.js` (`syncHeader`). Chỉ cần cho `.site-header.is-home` sticky như các trang khác (bỏ `position: relative` ở `src/demo-skin.css`, dòng `.site-header.is-home`).
- Trong `src/app/App.tsx`, thêm state `compact` và gắn class `compact` vào `<header className="site-header ...">`:
  - Trang chủ: dùng `IntersectionObserver` theo dõi `.hero-search-wrap` với `rootMargin` âm bằng chiều cao header (72px). Ô đó không còn giao với khung nhìn thì `compact = true`.
  - Trang khác: một listener `scroll` với `{ passive: true }`, `compact = window.scrollY > 8`.
  - Dọn observer và listener khi đổi trang hoặc unmount. Khi đổi route thì tính lại ngay (App đang `scrollTo(0, 0)` khi đổi `pathname`).
  - Dùng mốc cố định 72px, không đo lại chiều cao header sau khi thu gọn, để tránh bật tắt liên tục.
- CSS thêm vào `src/demo-skin.css` cạnh các rule header hiện có. Có thể chép từ khối "Cuộn xuống: header thu gọn" trong `demo/marketplace/styles.css`, nhưng bỏ phần `.is-home.compact .topbar { position: fixed … }` và `@keyframes drop`.
  - `.is-home .top-search` đổi thành ẩn bằng `opacity: 0; visibility: hidden; transform: translateY(6px)` kèm transition. `.is-home.compact .top-search` thì hiện lại.
  - Ở breakpoint 860px, đổi `.is-home .top-search { display: none; }` thành `.is-home:not(.compact) .top-search { display: none; }`.
- Tắt transition khi `prefers-reduced-motion`. Rule chung của project có thể đã lo việc này, cần kiểm tra lại.

## Ràng buộc
- Chỉ sửa `App.tsx` và CSS header. Không thêm dependency, không đổi route hay API.
- Popover (danh mục, thông báo, tài khoản, ngôn ngữ) vẫn mở đúng vị trí khi header đang thu gọn.
- Không để ô tìm kiếm trên header nhận focus bằng phím Tab khi đang ẩn (`visibility: hidden` đã lo việc này).

## Kiểm tra
- `npm run typecheck`, `npm test`, `npm run build` đều qua.
- Trang chủ ở 1920px, 1366px và 390px: cuộn chậm qua hero thì header thu gọn đúng lúc ô tìm kiếm lớn khuất. Trang không bị giật và không bị bật tắt liên tục khi dừng ngay ở mốc đó.
- Trang chi tiết tin: cuộn xuống 10px là thấy bóng và logo nhỏ lại.
- Mở menu tài khoản khi header đang thu gọn: menu hiện đúng chỗ.
