# Prompt: làm app thật giống bản demo Mua sắm (trang chủ + các tính năng còn thiếu)

Bạn đang làm trong repo `San trao doi do dung cu`. Frontend thật nằm ở `frontend-rebuild/` (React 18 + Vite + TS, react-router 6, react-i18next, lucide-react). Bản demo tĩnh nằm ở `demo/marketplace/` (`index.html`, `styles.css`, `app.js`, `assets/`). **Demo là chuẩn giao diện**: mở `demo/marketplace/index.html` trong trình duyệt và đọc code demo trước khi sửa.

Nguyên tắc:
- Thay đổi nhỏ nhất đủ dùng. Dùng lại component, hook và helper có sẵn (`useResource`, `getData`, `protectedApi`, `ProductCard`, `CategoryRail`, `SearchBox`, `Modal`, `Button`, `FavoritesProvider`...). Không thêm thư viện mới.
- Chỉ sửa backend ở mục 9. Lịch sử tìm kiếm, lịch sử xem tin và tìm kiếm đã lưu được **lưu theo tài khoản** qua API ở mục 9. Khách chưa đăng nhập thì lưu tạm bằng `localStorage`. Viết một module `features/marketplace/userActivity.ts`, dùng chung cho cả hai cách lưu, như mô tả ở mục 9.4.
- Mọi chữ hiển thị đều đi qua i18n (`src/locales/vi.json`).
- Giữ nguyên khả năng truy cập: aria-label, focus-visible, vùng bấm ≥ 44px.
- KHÔNG làm lại các phần đã có prompt riêng: trang chi tiết, khoảng giá thị trường, trang người bán, trạng thái hoạt động, header thu gọn.

## 1. Trang chủ (`src/app/App.tsx` → `Marketplace` khi `home`, `features/marketplace/components.tsx`)

1. **Chip lịch sử tìm kiếm dưới ô tìm kiếm ở hero.** Demo: `#recent` và `renderRecent()` trong `app.js`.
   - Mỗi lần tìm thì lưu từ khóa qua `userActivity` (loại `RECENT`): tối đa 5 mục, mới nhất đứng đầu, không trùng.
   - Bấm chip thì đi tới `/listings?keyword=...`. Nút × xóa riêng từng chip.
   - Không có lịch sử thì không hiện gì.
2. **Dãy danh mục.**
   - Giữ dạng slide một hàng có nút ‹ ›, như hiện tại.
   - Ảnh danh mục: dùng 13 ảnh trong `demo/marketplace/assets/cats/*.jpg`, chép sang `public/cats/`.
   - Mở rộng `categoryImage(name)` để ghép tên danh mục với ảnh. Danh mục nào không ghép được thì giữ icon.
   - Danh mục vẫn lấy từ database. Đừng viết cứng danh sách. Chỉ cần ghi chú cho tôi những danh mục demo có mà DB chưa có (tôi sẽ tự thêm qua trang Admin → Danh mục).
3. **Khối tin đăng.** Thay khối "Tin mới đăng" + "Xem tất cả" bằng 2 tab như demo:
   - Hai tab "Dành cho bạn" / "Mới nhất", dùng `role="tablist"`. Tab đang chọn có gạch chân màu accent.
   - "Dành cho bạn" dùng gợi ý theo trình duyệt (xem mục 8). "Mới nhất" dùng `sort=newest`.
   - Mỗi lần tải 12 tin. Nút "Xem thêm" ở giữa tải trang tiếp theo và nối thêm vào danh sách, không dùng phân trang. Hết tin thì ẩn nút.
4. **Thẻ tin (`ProductCard`) giống demo** (`card()` trong `app.js`, `.product` trong `styles.css`):
   - Trên ảnh, góc dưới trái: nhãn thời gian ("2 giờ trước"), hoặc "Tin ưu tiên" nếu tin được đẩy. Góc dưới phải: số ảnh kèm icon ảnh.
   - Dưới ảnh có 3 dòng: tiêu đề (2 dòng), "Tình trạng · còn xx%" bằng chữ nhỏ màu xám, và giá màu đỏ đậm.
   - Bỏ dòng danh mục và dòng "Đăng dd/mm/yyyy".
   - Có hiệu ứng hover viền và bóng như demo.
   - Sửa test nào đang kiểm tra các dòng đã bỏ.
5. **Độ rộng.** `.container` ở trang Mua sắm dùng `max-width: 1120px`, giống demo. Đặt ở `demo-skin.css` để không ảnh hưởng trang Admin hay Moderator.
6. **Badge số trên header.**
   - Tim: số tin đã lưu, lấy từ `FavoritesProvider`.
   - Chuông: dùng số đang có (`useUnseenRejectedListingsCount`).
   - Badge tròn đỏ giống demo. Bằng 0 thì ẩn. Lớn hơn 99 thì hiện "99+".

## 2. Trang tìm kiếm `/listings` (demo: `#v-search`)

- Thanh lọc dạng **chip popover**, thay cho nút modal và 2 thẻ `select`:
  - **"Lọc"** (nền tối) mở modal đầy đủ hiện có.
  - **Danh mục:** danh sách radio.
  - **Giá:** 2 ô min/max kèm nút giá nhanh, gồm "Dưới 100k", "100k–500k", "500k–2 triệu", "Trên 2 triệu". Giữ kiểm tra min ≤ max.
  - **Tình trạng:** danh sách radio.
  - **Xóa lọc:** dạng link.
  - Chip đang có giá trị thì hiện giá trị đó và đổi màu. Popover đóng khi bấm ra ngoài hoặc nhấn Esc.
- Dưới thanh lọc có hàng **nút tình trạng nhanh** (Tất cả, Mới, Như mới, Đã dùng).
- Nút **"Lưu tìm kiếm"** cạnh tiêu đề: xem mục 4.
- Mặc định hiện dạng **danh sách**. Giữ nút chuyển lưới/danh sách và ô sắp xếp.
- Không có kết quả thì hiện khối trống như demo, kèm nút "Xóa bộ lọc".

## 3. Lịch sử xem tin, trang mới `/history` (demo: `#v-history`)

- Khi mở `/listings/:id`, gọi `userActivity.recordView(listingId, categoryId)`: tối đa 30 tin, mới nhất đứng đầu, không trùng. Chủ tin xem tin của chính mình thì không ghi.
- Trang `/history` tải các tin theo id bằng API chi tiết hiện có. Tin lỗi hoặc đã xóa thì bỏ qua. Hiển thị theo dạng danh sách của demo.
- Có nút "Xóa lịch sử" và trạng thái trống "Bạn chưa xem tin đăng nào".

## 4. Tìm kiếm đã lưu, trang mới `/saved-searches` (demo: `#v-searches`)

- Nút "Lưu tìm kiếm" lưu `{ label, query }` qua `userActivity` (loại `SAVED`).
  - Tối đa 10 mục, tiêu đề trang hiện "(n/10)". Khi đã đủ 10 thì báo lỗi, không tự xóa mục cũ.
  - Khách bấm nút này thì chuyển sang trang đăng nhập, vì tìm kiếm đã lưu chỉ dành cho tài khoản.
- Ở trang `/saved-searches`:
  - Bấm một mục thì mở lại `/listings?...` với đúng bộ lọc đã lưu. Mỗi mục có nút xóa.
  - Có trạng thái trống như demo.
  - Bỏ phần "n tin mới" của demo, vì việc này cần backend.

## 5. Menu tài khoản (`features/session/AccountMenu.tsx`)

Thêm link "Lịch sử xem tin" và "Tìm kiếm đã lưu" vào menu, đúng vị trí như trong menu demo. Thêm 2 route mới vào `App.tsx`.

## 6. Ngôn ngữ

Header thật đã có `LanguageSwitcher`. Làm cho nó giống demo:
- Nút có icon quả cầu và mã ngôn ngữ, mở popover gồm cờ dạng ảnh (chép `demo/marketplace/assets/flags/*.png` sang `public/flags/`) cùng tên ngôn ngữ.
- Nút có min-width cố định để header không xê dịch khi đổi ngôn ngữ.
- Chỉ liệt kê những ngôn ngữ đang có file trong `src/locales/`. KHÔNG tự dịch cả app sang ngôn ngữ mới.

## 7. Các trang Trò chuyện, Đăng tin, Quản lý tin, Tin đã lưu

Các trang này đã có trong app thật. So với demo (`#v-chat`, `#v-post`, `#v-manage`, `#v-saved`) và chỉ chỉnh **bố cục và kiểu dáng** cho giống: khoảng cách, thẻ, tab trạng thái, trạng thái trống. Không đổi luồng nghiệp vụ hay API. Lưu ý: không có luồng giao dịch chính thức. Người bán chỉ bấm "Đánh dấu đã bán" để chuyển tin sang trạng thái đã bán.

## 8. Gợi ý "Dành cho bạn" (tính ở frontend, dữ liệu lấy theo tài khoản)

Viết một hàm `recommendListings()`, đặt trong `features/marketplace/` (khoảng 30–40 dòng).

1. **Nguồn dữ liệu.**
   - Lịch sử xem: `userActivity.views()`, trả về kèm `categoryId`.
   - Tin đã lưu: lấy từ `FavoritesProvider`. Nếu provider chưa có `categoryId` thì lấy danh mục từ danh sách tin yêu thích mà trang Tin đã lưu đang tải. Không sửa API favorites.
   - Lịch sử tìm kiếm: `userActivity.searches('RECENT')`.
2. **Chấm điểm danh mục.** Mỗi lượt xem cộng 1 điểm cho danh mục của tin, mỗi tin đã lưu cộng 3 điểm. Lấy 3 danh mục có điểm cao nhất.
3. **Lấy tin.**
   - Gọi API `/api/v1/listings` có sẵn: mỗi danh mục hàng đầu gọi một lần với `categoryId` và `sort=newest`, thêm một lần với từ khóa tìm gần nhất. Gọi song song.
   - Gộp kết quả, bỏ tin trùng, bỏ tin của chính người dùng và tin đã xem.
   - Chưa đủ 12 tin thì bù bằng tin mới nhất.
4. **Người dùng chưa có dữ liệu** thì tab này hiện giống "Mới nhất".
5. **"Xem thêm".** Lần đầu lấy dư (ví dụ mỗi nguồn 24 tin), sau đó cắt dần theo từng 12 tin. Khi hết danh sách gợi ý thì nối tiếp bằng tin mới nhất (bỏ tin trùng).
6. Một request con bị lỗi thì bỏ qua nguồn đó, không làm hỏng cả tab.
7. Viết test cho phần chấm điểm, phần bỏ tin trùng hoặc tin đã xem, và trường hợp người dùng mới.

## 9. Backend: lưu hoạt động theo tài khoản (interaction-service)

Chưa có sẵn, cần tạo mới trong `interaction-service`. Làm theo đúng cách `Favorite*` đang làm: entity, repository, service, controller, dùng `ApiResponse` và `@AuthenticationPrincipal UserPrincipal`. Gateway đã route `/api/v1/interactions/**` sang interaction-service, nên **không cần sửa gateway**. Mọi endpoint đều yêu cầu đăng nhập, và chỉ thao tác trên dữ liệu của chính `principal.getId()`.

### 9.1 Bảng

`ddl-auto: validate` nên phải tạo bảng bằng SQL. Thêm vào cuối `docs/database/stu_interaction_db.sql`, và ghi lệnh SQL vào báo cáo cuối để tôi chạy trên MySQL:

```sql
CREATE TABLE IF NOT EXISTS `listing_views` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `listing_id` BIGINT UNSIGNED NOT NULL,
  `category_id` BIGINT UNSIGNED NULL,
  `viewed_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_view_user_listing` (`user_id`, `listing_id`),
  INDEX `idx_view_user_time` (`user_id`, `viewed_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user_searches` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `kind` VARCHAR(10) NOT NULL COMMENT 'RECENT hoặc SAVED',
  `label` VARCHAR(120) NOT NULL,
  `query` VARCHAR(500) NOT NULL COMMENT 'chuỗi query của /listings, vd keyword=laptop&categoryId=3',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_search_user_kind_query` (`user_id`, `kind`, `query`),
  INDEX `idx_search_user_kind_time` (`user_id`, `kind`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### 9.2 API

| Method | Path | Việc |
|---|---|---|
| POST | `/api/v1/interactions/views` | body `{listingId, categoryId}`. Đã có thì cập nhật `viewed_at`. Sau đó chỉ giữ 30 dòng mới nhất của user. |
| GET | `/api/v1/interactions/views` | Tối đa 30 dòng `{listingId, categoryId, viewedAt}`, mới nhất đứng đầu. |
| DELETE | `/api/v1/interactions/views` | Xóa toàn bộ lịch sử xem của user. |
| GET | `/api/v1/interactions/searches?kind=RECENT\|SAVED` | Danh sách `{id, label, query, createdAt}`, mới nhất đứng đầu. |
| POST | `/api/v1/interactions/searches` | body `{kind, label, query}`. Trùng `query` thì chỉ cập nhật thời gian (đẩy lên đầu). `RECENT`: chỉ giữ 5 mục mới nhất. `SAVED`: đã đủ 10 thì trả 400 kèm thông báo "Chỉ lưu tối đa 10 tìm kiếm". |
| DELETE | `/api/v1/interactions/searches/{id}` | Xóa một mục, chỉ khi mục đó thuộc user. Không thuộc user thì trả 404. |

- Validate đầu vào bằng `@Valid`:
  - `listingId` phải dương.
  - `kind` chỉ nhận `RECENT` hoặc `SAVED`.
  - `label` không được rỗng và dài tối đa 120 ký tự. `query` dài tối đa 500 ký tự.
- Các thao tác "giữ N dòng mới nhất" phải chạy trong `@Transactional`.
- Viết test service, theo kiểu các test hiện có của interaction-service: giới hạn 30/5/10, không trùng, không xóa được mục của người khác.

### 9.3 Không lưu những gì

- Không lưu lượt xem của khách lên server.
- Không ghi lượt xem khi chủ tin xem tin của mình.
- Không lấy thông tin chi tiết của tin từ listing-service. Frontend tự gọi API chi tiết như ở mục 3.

### 9.4 Frontend `features/marketplace/userActivity.ts`

- Các hàm: `recordView`, `views`, `clearViews`, `addSearch`, `searches`, `removeSearch`.
- Đã đăng nhập thì gọi API ở 9.2 qua `protectedApi`. Là khách thì dùng `localStorage`, với cùng giới hạn (30, 5 RECENT). Riêng SAVED thì khách không dùng được.
- **Khi đăng nhập thành công:** đẩy lịch sử xem và RECENT của khách trong `localStorage` lên server (POST từng mục, bỏ qua lỗi), rồi xóa bản trong `localStorage`. Móc vào chỗ `Session.tsx` chuyển sang `authenticated`.
- Gọi API lỗi thì không chặn giao diện. Ví dụ: ghi lượt xem lỗi thì bỏ qua và ghi `console.warn`.
- Viết test cho nhánh khách: giới hạn số mục, không trùng, mới nhất đứng đầu.

## Kiểm tra trước khi báo xong

```
cd frontend-rebuild
npm run typecheck
npm test
npm run build
```

```
mvn -pl interaction-service -am clean package
```

Chạy lệnh trên **có** test. Tôi sẽ tự chạy SQL ở mục 9.1 rồi khởi động lại backend.

- Tự xem bằng mắt ở 3 độ rộng 1920px, 1366px và 390px, đặt cạnh demo.
- Báo lại cho tôi: những danh mục DB còn thiếu so với demo, và phần nào chưa làm được.
