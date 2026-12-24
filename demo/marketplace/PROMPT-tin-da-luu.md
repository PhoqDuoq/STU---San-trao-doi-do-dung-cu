Làm lại trang tin đã lưu (`/favorites`) cho giống màn `#saved` của bản demo.

## Tham chiếu
- Demo: mở `demo/marketplace/index.html#saved`. HTML là `<section id="v-saved">` trong `demo/marketplace/index.html`, CSS là `.row`, `.r-media`, `.r-body`, `.r-seller`, `.r-actions`, `.empty`, `#v-saved h1` trong `demo/marketplace/styles.css` (khoảng dòng 235–246 và 284, responsive khoảng dòng 487–496), logic là `renderSaved` và hàm `row()` trong `demo/marketplace/app.js`.
- App thật: `FavoritesPage` / `SavedListings` trong `frontend-rebuild/src/features/favorites/Favorites.tsx` (cùng file có `FavoriteButton` và `FavoritesProvider`).
- Kiểu `.row`, `.r-media`, `.r-body`, `.r-actions` **đã có sẵn** trong `frontend-rebuild/src/demo-skin.css` và đang dùng ở `features/listings/ManageListings.tsx`. Dùng lại các class này, không viết CSS mới cho dòng tin.

## Bố cục cần đạt
1. **Khung:** một thẻ trắng duy nhất trong container hẹp (`container narrow` như trang Quản lý tin). Bỏ khối `page-heading` có dòng phụ đề.
2. **Đầu thẻ:** breadcrumb "Trang chủ / Tin đã lưu" kiểu `.crumbs` của demo, rồi `h1` "Tin đã lưu" kèm số đếm xám nhỏ ngay sau, ví dụ `(3/100)`. Số lấy từ `page.totalElements`. Bỏ đoạn `saved-count` riêng.
3. **Danh sách dạng dòng** (thay lưới `ProductCard`): mỗi tin là một `article.row` gồm 3 cột `140px 1fr auto`, ngăn nhau bằng viền dưới, dòng cuối không viền:
   - **Ảnh** vuông bo 10px, bấm vào mở `/listings/:id`. Góc ảnh có nhãn số ảnh. Tin được đẩy (`featured` hoặc trường tương đương mà `ProductCard` đang dùng) thì có nhãn "Tin ưu tiên". Lấy ảnh bìa bằng `isDisplayableImageUrl` như `ProductCard` (để bỏ qua video).
   - **Thân:** tiêu đề (đậm, bấm được), dòng xám "Tình trạng · còn n% · Danh mục" (ẩn "còn n%" khi là hàng mới), giá màu `--price`, thời gian đăng tương đối có icon đồng hồ, và dòng người bán ở đáy. Dòng người bán dùng tên người bán nếu đã có sẵn trong dữ liệu; không gọi thêm API cho từng tin chỉ để lấy tên.
   - **Hành động** căn đáy phải: nút "Chat" nhỏ (dẫn tới `/listings/:id`, giống demo) và nút tim. Nút tim là `FavoriteButton` ở chế độ `compact`, để bỏ lưu vẫn đi qua `FavoritesProvider`.
   - Dòng xuất hiện với hiệu ứng `rise` lệch nhau theo thứ tự (`--i`), như demo.
4. **Tin không còn xem được** (`unavailable`): vẫn hiện thành một dòng cùng kiểu, ảnh thay bằng ô xám có icon, tiêu đề "Tin #id không còn hiển thị", có nút "Tải lại" và nút tim để bỏ lưu.
5. **Bỏ lưu:** khi bấm tim, dòng đó biến khỏi danh sách sau khi gọi API thành công (dựa vào `favorites.revision` đang có, không tự xoá trong state cục bộ).
6. **Trống:** dùng khối `.empty` của demo: icon tim to màu `--control`, "Bạn chưa lưu tin đăng nào", câu "Bấm nút trái tim ở tin đăng để lưu và xem lại sau." và nút chính "Bắt đầu tìm kiếm" về `/`.
7. **Phân trang:** giữ `Pagination` và tham số `?page=` như hiện tại, đặt dưới danh sách.
8. **Mobile (≤ 768px):** dòng còn 2 cột `96px 1fr`, hàng nút xuống dòng riêng và căn phải, ẩn nhãn "Tin ưu tiên".

## Giữ nguyên logic
- Không đổi cách tải: `GET /api/v1/favorites/my-favorites` (12 tin mỗi trang) rồi `GET /api/v1/listings/{id}` cho từng tin, `favorites.reconcile(...)`, kiểm tra `sessionGeneration`.
- Giữ trạng thái đang tải, lỗi có nút thử lại, và màn chưa đăng nhập (`SignInPrompt` với `returnTo="/favorites"`).
- Không hiển thị địa chỉ hay vị trí (xem `PROMPT-tich-hop.md` mục 8).

## Ràng buộc
- Chỉ sửa frontend: `features/favorites/Favorites.tsx`, CSS liên quan (ưu tiên dùng lại `demo-skin.css`), `locales/vi.json` (và các file ngôn ngữ khác nếu có khoá mới). Không đổi backend, API hay route.
- Nếu dòng tin ở đây và ở `ManageListings.tsx` trùng phần lớn markup ảnh + thân, tách phần đó ra một component nhỏ dùng chung thay vì chép code. Không tách nếu chỉ giống một hai dòng.
- Không thêm dependency. Dùng lucide-react cho icon, chuỗi hiển thị đi qua `t()`.
- Giữ accessibility: mỗi dòng là `article`, link ảnh có `aria-label` "Xem <tên tin>", nút tim có `aria-pressed` và nhãn "Lưu/Bỏ lưu <tên tin>", số đếm và trạng thái tải được đọc qua `role="status"`.

## Kiểm tra
- `npm run typecheck`, `npm test`, `npm run build` đều qua.
- Mở song song demo `#saved` và app `/favorites` ở 1920px, 1366px và 390px, rồi liệt kê chỗ còn khác.
- Thử 5 trường hợp: chưa đăng nhập, chưa lưu tin nào, có vài tin, có một tin đã bị gỡ (unavailable), và bỏ lưu một tin ngay trên trang (dòng biến mất, số đếm và chấm đỏ ở icon tim trên header cùng giảm).
