# STU Marketplace — R0 và định hướng rebuild

Ngày 16/11/2026. Hướng rebuild thay thế kế hoạch mở rộng Đợt 3; không thay thế frontend chính trong R1. Hai skill `frontend-design` và `ui-ux-pro-max` đã được đọc; đã chạy truy vấn `student secondhand marketplace --design-system`. Áp dụng cấu trúc marketplace tìm kiếm trước, thiết kế phẳng, focus/keyboard, trạng thái phục hồi và mật độ hợp lý. Không dùng nguyên palette/font được script gợi ý khi không phù hợp tiếng Việt và nhận diện riêng.

## Bảo toàn và giới hạn

Nhánh `experiment/marketplace-ui`, HEAD `734b314c5d2ae1b6b03b53e39031380d2c86cace`; Commit 1 `22d10b6b527f4b118bc4a585f6e1f4551eefbcc8`. Staged area rỗng. Bốn file tracked frontend và các file Đợt 3 untracked được giữ nguyên. Không reset, stash, clean, stage, commit hoặc push.

Checkpoint cục bộ: `tmp/rebuild-r0-checkpoint-20261116/workspace-source-docs.zip`, 798 file, 34.118.357 byte. SHA-256 `7fe031ee447e780d2f650b5ee5a2f928c1bf25c3e25712ce424dd8af4cc454c8`. Đã kiểm tra ZIP và hash từng entry. Kèm `manifest.json`, `git-status.txt`, `tracked.diff`. Archive chỉ lưu cục bộ, có thể chứa cấu hình riêng; không đưa vào Git. Không sao lưu node_modules, build, database hoặc toàn bộ Git object: HEAD hiện hữu là mốc lịch sử; ZIP bảo toàn nội dung làm việc chưa commit.

Khôi phục: xác minh hash ZIP, giải nén vào một thư mục mới ngoài cây đang làm, đối chiếu từng file với manifest rồi kiểm tra phần chênh lệch bằng tracked.diff và git-status.txt. Không giải nén đè workspace. Giữ cả frontend cũ, lockfile, tài liệu và bằng chứng. `frontend-rebuild/` là ứng dụng riêng, không import component cũ. R5 mới quyết định cutover/reverse proxy sau nghiệm thu; rollback bằng cách tiếp tục chạy frontend cũ.

## Phân tích trực tiếp 40 ảnh

Đã mở trực tiếp cả 40 PNG trong `hinh anh/`. Tiền tố tên đầy đủ của mỗi hàng là `Screenshot 2026-11-15 `, hậu tố `.png`. Tất cả ảnh là desktop; không có ảnh mobile. Hover, focus trap, Escape, animation và hành vi mạng không thể kết luận chỉ từ ảnh tĩnh. Các tương tác bên dưới là đề xuất triển khai, không phải kết quả kiểm thử website tham khảo. Không nhập ảnh sản phẩm, mascot, logo hay câu chữ của tham khảo vào ứng dụng.

| Ảnh | Quan sát bố cục và phân cấp | Trang STU / component | API và quyết định |
|---|---|---|---|
|214623|Header trên hero thấp; search trắng chồng mép; danh mục ngang; feed 6 cột, ảnh và giá ưu tiên|Home / HeroSearch, CategoryRail, ProductGrid|GET categories, listings; chỉ tin mới, không giả đề xuất|
|214712|Header thu gọn có search; feed dày, card ít viền|Home cuộn / CompactHeader|Cùng GET listings; sticky không che focus|
|214742|Menu danh mục nổi bên trái, icon và nhãn từng hàng|CategoryMenu|categories; click/keyboard, không chỉ hover|
|214848|Flyout hai cột cha/con, hàng active xám|CategoryTree|parentId; mobile chuyển cây một cột|
|214934|Landing theo ngành có search và hàng shortcut|Discovery theo category|categoryId; không sao chép ngành xe|
|214959|Popover khu vực, bán kính, reset/apply|FilterPopover|Không có location/radius filter; không triển khai giả|
|215034|Filter nhiều tab và lựa chọn phụ thuộc, footer áp dụng|FilterDialog|Chỉ category, giá, condition có thật|
|215128|Chat danh sách trái, nội dung phải; strip sản phẩm, composer, bubbles|Chat / ConversationList, MessageThread|REST conversation/messages/read; không presence/video/realtime giả|
|215211|Search suggestion rộng bằng ô nhập, nhấn mạnh từ khóa|SearchBox|Không có suggestions API; không giả gợi ý máy chủ|
|215239|Breadcrumb, count, filter pills, sort và grid/list; hàng tin ngang|Discovery / FilterBar, ViewToggle, ProductRow|GET listings + paging/sort; bỏ lọc video/pro|
|215306|Notification popover có tab, unread màu nhạt|Notifications|Thiếu notification API; không badge giả|
|215326|Popover tin lưu rỗng với chỉ dẫn|SavedMenu|Favorites ở R3; không quota giả|
|215353|Gallery trái, title/price/chat/seller phải; mô tả dưới|Detail / Gallery, Summary, SellerCard|GET listing detail, public seller; MEDIA-001 còn chặn|
|215423|Thanh sản phẩm sticky, thông số label/value, related grid|Detail / StickyActions, RelatedListings|Cùng category query; không tự suy thông số/seller stats|
|215457|Tài khoản tóm tắt, tabs trạng thái và empty CTA|My listings / StatusTabs|GET my-listings; không giả count từng trạng thái|
|215525|Modal chọn danh mục, icon/diễn giải/chevron|Create / CategoryPicker|categories; focus trap, đóng Escape|
|215550|Form dọc hẹp, upload trước, mô tả, nhóm thông tin; CTA cuối|Create/Edit / ListingForm|POST/PUT listing ở R2; metadata tối đa 10 ảnh, không upload/video/AI giả|
|215620|Modal quy tắc ảnh có ví dụ đúng/sai và acknowledge|ImageGuidance|Chờ kiến trúc media; không sao chép giới hạn 5MB|
|215654|Ví và nạp tiền, QR, số dư, giao dịch tài chính|Không ánh xạ ví|Ngoài phạm vi: giao dịch đồ dùng khác ví điện tử|
|215740|Dropdown tài khoản chia nhóm, profile trên, tiện ích dưới|AccountMenu|me/favorites/my-listings/chat; bỏ dịch vụ trả phí không hỗ trợ|
|215810|Trang saved có pill tabs, empty lớn và footer|Favorites|Favorites API, không quota 100 hoặc tab video/article|
|215827|Saved-search rỗng, thông báo theo truy vấn|Không triển khai saved search|Thiếu API, không giả cảnh báo|
|215847|Lịch sử xem dạng hàng, seller và CTA bên phải|History (hoãn)|Thiếu API; không tạo lịch sử thật giả|
|215903|Profile, điểm sao, tab đánh giá nhận/gửi|Reviews|API summary/list; cần xử lý giới hạn validation giao dịch|
|215948|Menu tài khoản cuộn, nhóm settings/help và logout tách cuối|AccountMenu|Logout endpoint hiện hành; bỏ wallet/pro/promo|
|220012|Settings sidebar trái, form profile phải; nhóm công khai/riêng|Profile / AccountShell|PUT users/me chỉ field DTO; không thêm CCCD/slug|
|220030|Password form, tiêu chí, phone toggle, social linking|Account security|Không có API các chức năng này; không đổi auth sang phone/OAuth|
|220049|Delete-account request và footer pháp lý nhiều cột|Footer / SafetyLinks|Không tạo delete account/app QR hoặc chứng nhận giả|
|220106|Thông tin riêng, thuế, ngày sinh, save|Profile fields|Không thu PII ngoài DTO|
|220124|Current device, login history empty|Devices (hoãn)|Không có session management API|
|220147|Help hero/search, hai lối buyer/seller|Safety / HelpSections|Nội dung tĩnh tự viết; không giả search CMS|
|220217|FAQ hai cột, tin tức ba cột, help nổi|Safety / FAQ|Chỉ FAQ có nội dung thật; bỏ news giả|
|220255|Feedback form issue/description có required|Feedback (hoãn)|Không có feedback endpoint; không dùng nhầm report|
|220318|Home guest thay quản lý bằng đăng nhập|Guest navigation|Browse public; không ép đăng nhập để xem feed|
|220334|Guest dropdown có login/register và nhóm tiện ích|GuestMenu|Auth ở R2; unsupported ghi rõ|
|220401|Auth modal ở giữa, field/CTA/social/footer, scrim|AuthShell|Học hierarchy; dùng email/studentCode của STU|
|220421|Auth trạng thái đầu, field focus và CTA disabled|AuthForm states|Không suy focus trap từ ảnh; sẽ test trực tiếp|
|220451|Field đã nhập, CTA bật và nút clear|Form validation|Validation theo DTO, không bê quy tắc điện thoại|
|220509|Bước gửi SMS OTP, back và destination|Không ánh xạ OTP|STU không có SMS auth API|
|220540|6 ô OTP, countdown, resend, đổi số|Không ánh xạ OTP|Không dựng OTP hoạt động giả|

Ảnh không mở được: không có. Các ảnh 36–40 là nhiều trạng thái của một luồng, không phải năm chức năng riêng. Không có ảnh kiểm duyệt/admin hoặc giao dịch đồ dùng hoàn chỉnh: thiết kế staff sẽ dựa nghiệp vụ Backend, không lấy trang ví làm giao dịch.

## Design System mới — Campus Exchange

Điểm nhấn duy nhất: panorama học tập giản lược và thanh tìm kiếm nổi lớn. Nội dung căn trái, card phẳng, phân cấp bằng ảnh/giá/nhịp trắng; tránh bộ card dashboard đồng dạng. Không dùng vàng hay asset Chợ Tốt. So với UI cũ: shell độc lập, bỏ hero dạng card, thay palette, category rail và horizontal filters, tăng mật độ grid.

| Token | Giá trị | Vai trò |
|---|---|---|
|brand|#153E67|Wordmark, navigation, focus|
|accent|#B93B22|Tìm kiếm/CTA, chữ trắng|
|canvas/surface|#F4F5F6 / #FFFFFF|Nền và mặt phẳng nội dung|
|hero|#E6F0EB|Panorama học tập|
|ink/muted|#20252B / #59636E|Chữ chính/phụ, không dùng xám quá nhạt|
|price/error|#B42332|Giá và lỗi có nhãn riêng|
|border|#D5DCE2|Chia vùng; control dùng viền đậm hơn|

Be Vietnam Pro tự host, 400/500/600/700; dùng tiếp font vì hỗ trợ dấu Việt tốt, không tái sử dụng UI. Body 16/24, card 14/21, metadata 13/20, title 24/32, hero 32/40. Giá tabular, 18/26. Spacing 4/8/12/16/24/32/48. Radius: control 8, image 8, surface 12, dialog 16, pill 999. Shadow chỉ search và overlay; card không shadow.

Container 1200px, header tối đa 1440; gutters 16/24/32. Grid 2 cột ở 375, 3 ở 768, 4 ở 1024, 6 ở 1440. Mobile danh mục cuộn trong vùng riêng, filter dạng dialog/drawer; không gây document overflow. Menu có click, Escape, focus return; Radix Dialog làm nền focus trap. 44px mục tiêu chạm, visible focus 3px, skip link, label thật, retry và reduced-motion. Light mode trước; không tuyên bố hỗ trợ dark mode khi chưa thiết kế/test.

```text
Desktop Home                       Mobile Home
[wordmark | khám phá | tiện ích]    [wordmark       tài khoản]
[panorama / đồ dùng học tập]        [tiêu đề ngắn]
     [keyword         tìm kiếm]    [keyword       search]
[danh mục ngang từ Backend]        [danh mục cuộn ngang]
[Tin mới             xem tất cả]   [Tin mới]
[ảnh][ảnh][ảnh][ảnh][ảnh][ảnh]      [ảnh][ảnh]
[tên/giá/tình trạng/thời gian]      [tên/giá][tên/giá]

Discovery
[compact header + search]
[breadcrumb / heading / count]
[category | giá | condition | filter] [sort | grid/list]
[feed]                             Mobile: filter drawer
[pagination]                       [previous / page / next]
```

## Kiến trúc mới và API boundaries

`frontend-rebuild/` có package/lock/config/src/tests riêng; React 18, Vite 5, Tailwind 3, TypeScript strict. Không import `../frontend`. `app` chứa router/shell; `features/marketplace` chứa query parsing, API DTO, hooks và view; `shared` chứa primitives/transport/tokens. Business logic tách khỏi UI, filter và trang được lưu trong URL. Hủy request cũ bằng AbortSignal để tránh ghi đè kết quả mới.

R1 chỉ dùng GET categories và listings qua Axios; không dựng đăng nhập/refresh/RBAC mới khi chưa đến R2. Các đích chưa xây dựng có màn hình ghi rõ giai đoạn, không gọi mutation hay giả thành công. Frontend cũ vẫn là hệ thống có auth hoạt động. R2 chuyển kernel JWT/refresh queue/role guard với regression riêng, không thay token keys hoặc quyền. Phiên bản chạy cổng khác không chia sẻ localStorage với cổng 5173; không sao chép token ngầm.

Development chạy 5176; proxy `/api` tới Gateway 8080 để tránh sửa CORS Backend. Production cần reverse proxy cùng origin ở R5. API authoritative: ListingController, CategoryController, ListingFilterRequest, ListingResponse và PagedResponse trong listing-service. Response phân trang: `data.content/page/size/totalElements/totalPages/last`, không `data: []`. Filter: keyword/categoryId/minPrice/maxPrice/condition/status/page/size/sortBy/sortDir. Public feed luôn gửi PUBLISHED. Không có location/radius/recommendation/suggestion filter.

MEDIA-001: storageKey là định danh storage, không phải URL. Chưa có API upload/presigned/resolver; R1 giữ placeholder trung tính, không nối key vào URL hay dùng ảnh tham khảo. Phương án tương lai: media service cấp upload có xác thực, kiểm MIME/size, metadata trả key; resolver read-only trả URL được phép/cache. Cần duyệt kiến trúc trước triển khai.

## Kế hoạch R1–R5 và nghiệm thu

| Giai đoạn | Màn hình / component | API / điều kiện nghiệm thu |
|---|---|---|
|R1 hiện tại|New shell/header/search/category tree/hero/card/grid-list/filters/paging/states/footer|GET categories/listings; URL state; typecheck/build/unit/browser; 4 viewport; ảnh live phân biệt fixtures|
|R2|Detail/gallery/seller; create/edit/mine/status actions; login/register/verification/profile|Listing detail/public seller/create/update/submit-review/status; me/auth/verification; MEDIA-001 chưa duyệt thì không upload; mock mutation tests chỉ trong tests|
|R3|Favorites, chat 2 cột, transaction/timeline/meetup, reviews|Favorites IDs hydrate; REST chat; transaction lifecycle; reviews có rủi ro validation Backend cần duyệt xử lý riêng|
|R4|Moderator queue/reason/report/penalty/audit; Admin category/billing nghiệp vụ có thật|Không số thống kê, user administration, category edit/delete giả; endpoint thiếu ghi rõ|
|R5|Integration toàn diện, đối chiếu 40 ảnh, auth/RBAC, production proxy, cutover và rollback|Không cutover trước nghiệm thu; không mutation dữ liệu thật nếu chưa được phép; giữ frontend cũ|

Rủi ro: MEDIA-001; LISTING-RBAC-001 STUDENT nhận 401 thay 403 ở pending (không sửa); dữ liệu thật ít và thiếu ảnh làm feed ít phong phú; endpoint thiếu notifications/saved-search/devices/OAuth/wallet; timezone LocalDateTime không offset cần thể hiện ngày chính xác theo hợp đồng thay vì giả khoảng thời gian; CORS cổng mới; auth chỉ được kiểm chứng khi port/session và Backend sẵn sàng. Không giảm bảo mật để giao diện đẹp hơn. Kiểm thử mock chỉ chứng minh UI/contract handling, không chứng minh Backend integration hay auth E2E.
