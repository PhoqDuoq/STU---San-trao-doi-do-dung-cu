Làm lại trang lịch sử xem tin (`/history`) cho giống màn `#history` của bản demo, gồm cả CSS và animation.

## Tham chiếu
- Demo: mở `demo/marketplace/index.html#history` (xem vài tin trước để có dữ liệu). HTML là `<section id="v-history">` trong `demo/marketplace/index.html`. Logic là `renderHistory`, nút `#clearHistory` và hàm `row()` trong `demo/marketplace/app.js`; lịch sử được đẩy lên đầu mỗi khi mở trang chi tiết (dòng `viewed.splice(...)`).
- CSS demo cần đối chiếu trong `demo/marketplace/styles.css`:
  - Khung: `.container.narrow`, `.card`, `.crumbs`, `.results-head` (khoảng dòng 218), `.link-btn` (dòng 46).
  - Dòng tin: `.row`, `.row:last-child`, `.r-media`, `.r-body`, `.r-body .p-title`, `.r-seller`, `.r-actions`, `.rate` (khoảng dòng 235–243), `.badge-time`, `.badge-count` (dòng 201–202), `.p-place` (dòng 211–212), `.avatar.xs` (dòng 56), `.fav.plain` (dòng 203–206).
  - Trống: `.empty` (khoảng dòng 244–246).
  - Animation: `@keyframes rise` (dòng 426), `.results > .row { animation: rise .35s var(--ease-out) both; animation-delay: calc(var(--i, 0) * 25ms); }` (dòng 445), phóng ảnh khi rê chuột `.r-media .ph { transition: transform .28s }` + `.row:hover .ph { transform: scale(1.06) }` (dòng 446–447), tim nảy `.fav.pop .icon { animation: heart .39s }` + `@keyframes heart` (dòng 430, 450), nhấn nút `transform: scale(.96)` (dòng 455–456), toast `.toast` + `@keyframes up` (dòng 421–423).
  - Responsive: `.row .badge-time { display: none }` (dòng 487), `.row { grid-template-columns: 96px 1fr }` và `.r-actions` xuống dòng (dòng 495–496).
- App thật: `HistoryPage` trong `frontend-rebuild/src/features/marketplace/ActivityPages.tsx`, dữ liệu từ `views()` / `clearViews()` trong `features/marketplace/userActivity.ts`.
- Trong app, `frontend-rebuild/src/demo-skin.css` **đã có** `.row`, `.r-media`, `.r-body`, `.r-actions`, `.empty`, `.toast`, `@keyframes rise/fade/pop-in` và đang dùng ở `features/listings/ManageListings.tsx`. Đối chiếu với demo, chỉ bổ sung phần còn thiếu (ví dụ `@keyframes heart`, `@keyframes up`, phóng ảnh khi rê chuột, `animation-delay` theo `--i`), không viết lại phần đã có.

## Bố cục cần đạt
1. **Khung giữ nguyên như hiện tại**: `container narrow` → một `card` → breadcrumb "Trang chủ / Lịch sử xem tin" → `.results-head` gồm `h1` "Lịch sử xem tin" và nút chữ gạch chân "Xóa lịch sử" (`.link-btn`, xám, đậm 600, cỡ 13px) đứng ngay sau tiêu đề. Nút chỉ hiện khi có tin.
2. **Danh sách dạng dòng** thay cho lưới `ProductCard` trong `.product-list`: bọc bằng `div.results.list`, mỗi tin là `article.row` với `style={{ '--i': index % 12 }}` để chạy animation `rise` lệch nhau 25ms. Một dòng gồm:
   - **`.r-media`** (140px, vuông, bo 10px, `overflow: hidden`): ảnh bìa, rê chuột vào dòng thì ảnh phóng 1.06 trong 0.28s. Góc dưới phải là `.badge-count` "n 🖼" (số ảnh, bỏ qua video bằng `isDisplayableImageUrl`). Góc dưới trái là `.badge-time`: hiện "Tin ưu tiên" nếu API có cờ tương ứng, nếu không thì bỏ trống (không bịa). Bấm vào ảnh mở `/listings/:id`, có `aria-label="Xem <tên tin>"`.
   - **`.r-body`**: tiêu đề `.p-title` (15px, đậm 600, bấm được) → dòng xám `.p-cond` "Tình trạng · còn n% · Danh mục" (ẩn "còn n%" khi là hàng mới) → giá `.p-price` màu `--price` → `.p-place` có icon đồng hồ + thời gian đăng tương đối (dùng `timeAgo` có sẵn) → `.r-seller` ở đáy (`margin-top: auto`) gồm avatar `xs` chữ cái đầu, tên người bán, điểm ★ và "n đã bán". Phần người bán chỉ hiện những gì đã có trong dữ liệu tin; không gọi thêm API cho từng dòng chỉ để lấy tên/điểm. Thiếu thì bỏ cả dòng `.r-seller`.
   - **`.r-actions`** căn đáy phải: nút nhỏ "Chat" có icon (dẫn tới `/listings/:id` như demo) và nút tim kiểu `.fav.plain` (44px, nền trong suốt, rê chuột nền `--canvas`, đã lưu thì tim đỏ `--price`). Dùng `FavoriteButton` ở chế độ `compact` để vẫn đi qua `FavoritesProvider`; khi vừa bấm lưu thì thêm class `pop` cho tim nảy theo `@keyframes heart`.
3. **Xóa lịch sử**: bấm "Xóa lịch sử" → gọi `clearViews()` → danh sách biến mất, hiện khối trống, và hiện toast "Đã xóa lịch sử xem tin." (dùng `.toast` có sẵn, giữa đáy màn hình, nền `--brand-deep`, tự ẩn sau ~3.2 giây, `role="status"`). Lỗi thì hiện toast lỗi với `role="alert"`. Làm giống cách toast đang làm ở nút "Lưu tìm kiếm" trong `app/App.tsx`.
4. **Trống**: khối `.empty` của demo: icon lịch sử 48px màu `--control`, "Bạn chưa xem tin đăng nào", "Những tin bạn đã xem sẽ hiện ở đây để tiện quay lại.", nút chính "Bắt đầu tìm kiếm".
5. **Đang tải**: thay `SkeletonGrid` bằng 3–4 dòng skeleton cùng khuôn `.row` (ô ảnh 140px + vài vạch xám), để lúc tải xong không bị nhảy bố cục.
6. **Mobile (≤ 768px)**: dòng còn 2 cột `96px 1fr`, `.r-actions` xuống hàng riêng và căn phải, ẩn `.badge-time`.

## Giữ nguyên logic
- Không đổi nguồn dữ liệu: `views()` (đăng nhập thì lấy từ server, khách thì từ localStorage, tối đa `LIMITS.views`), tải từng tin qua `GET /api/v1/listings/{id}` và bỏ qua tin lỗi/đã gỡ.
- Thứ tự giữ đúng như `views()` trả về (mới xem đứng đầu).
- Không hiển thị địa chỉ hay vị trí (xem `PROMPT-tich-hop.md` mục 8).
- Tôn trọng `prefers-reduced-motion`: nếu `demo-skin.css` đã có khối tắt animation thì đảm bảo các animation mới nằm trong phạm vi đó; nếu chưa có thì thêm một khối `@media (prefers-reduced-motion: reduce)` tắt `rise`, `heart`, `up` và phóng ảnh.

## Ràng buộc
- Chỉ sửa frontend: `features/marketplace/ActivityPages.tsx` (phần `HistoryPage`), `demo-skin.css`, `locales/vi.json` (và các file ngôn ngữ khác nếu có khoá mới). Không đổi backend, API hay route.
- Dòng tin ở đây trùng với dòng tin của trang Tin đã lưu (`PROMPT-tin-da-luu.md`) và Quản lý tin. Nếu trang nào đã có component dòng tin dùng chung thì dùng lại; nếu chưa có thì tạo một component nhỏ (ví dụ `ListingRow` trong `features/marketplace/components.tsx`) nhận `listing` và phần hành động, để hai trang Tin đã lưu và Lịch sử dùng chung. Không chép markup.
- Không thêm dependency. Dùng lucide-react cho icon, chuỗi hiển thị đi qua `t()`.
- Giữ accessibility: mỗi dòng là `article`, link ảnh có `aria-label`, nút tim có `aria-pressed` và nhãn "Lưu/Bỏ lưu <tên tin>", nút "Xóa lịch sử" là `button`, toast đọc được qua `role="status"`.

## Kiểm tra
- `npm run typecheck`, `npm test`, `npm run build` đều qua. Nếu tạo component dòng tin dùng chung thì viết một test render nhỏ cho nó.
- Mở song song demo `#history` và app `/history` ở 1920px, 1366px và 390px, rồi liệt kê chỗ còn khác, kể cả: dòng hiện lên lệch nhau khi tải, ảnh phóng khi rê chuột, tim nảy khi bấm, nút co lại khi nhấn, toast trượt lên khi xóa.
- Thử 5 trường hợp: khách chưa đăng nhập có lịch sử trong localStorage, tài khoản chưa xem tin nào, có vài tin, có một tin đã bị gỡ (phải bị bỏ qua), và bấm "Xóa lịch sử" (danh sách mất, hiện khối trống và toast). Bật "giảm chuyển động" trong hệ điều hành và kiểm tra animation đã tắt.
