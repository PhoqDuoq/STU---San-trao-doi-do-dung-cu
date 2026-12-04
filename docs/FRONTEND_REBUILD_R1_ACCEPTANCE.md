# Frontend rebuild — bàn giao R0 và R1

Ngày 16/11/2026. Đã hoàn tất R0 và triển khai R1 trong `frontend-rebuild/`. Chưa triển khai R2–R5 hoặc cutover. Frontend cũ vẫn nguyên vẹn. Kế hoạch mới, bảng phân tích trực tiếp đủ 40 ảnh, mapping/API, kiến trúc, Design System và phương án khôi phục: [FRONTEND_REBUILD_R0.md](FRONTEND_REBUILD_R0.md).

## Giao diện đã xây dựng

- Shell/wordmark riêng, header compact, menu danh mục cha/con, tìm kiếm lớn và panorama học tập SVG tự tạo.
- `/`: danh mục thật, tin mới thật, hướng dẫn an toàn; không có tin nổi bật/đề xuất giả.
- `/listings`: keyword, category, price range, condition, sort, grid/list, URL state, paging, xóa từng filter và reset. Filter drawer trên mobile với focus trap, Escape và return focus.
- ProductCard ưu tiên title/giá/condition/category/ngày thực tế. Không thêm location hoặc xác minh người bán khi response không có dữ liệu.
- Skeleton, empty, error, network retry; điều hướng mobile và footer riêng; trang hướng dẫn an toàn tự viết.
- Các đích detail/đăng tin/tài khoản/chat/favorites ghi rõ chưa kết nối ở giai đoạn này. Không giả thành công hoặc gửi mutation. R1 chưa phải toàn bộ frontend hoàn chỉnh.

## API và dữ liệu thật

Authoritative contract đã đọc từ ListingController, CategoryController, ListingFilterRequest, ListingResponse, ItemCondition và ApiResponse trong source Backend. `code` là number. GET listings trả `ApiResponse<PagedResponse<ListingResponse>>`, giữ đủ các trường phân trang.

Tích hợp GET `/api/v1/categories`, GET `/api/v1/listings` qua Axios mới chỉ đọc public. Params: keyword/categoryId/minPrice/maxPrice/condition/page/size/sortBy/sortDir; feed luôn PUBLISHED. AbortSignal hủy request cũ. Không nối storageKey thành URL; không có upload/resolver trong R1. Không dùng ảnh tham khảo hoặc tin giả trong ứng dụng.

Backend thật qua Vite proxy đạt **9/9 GET checks**: categories, public feed, price ASC/DESC, keyword từ title thật, category+condition+exact price, page 0/1 size 1 và truy vấn empty. Dataset lúc kiểm tra: **4 categories, 3 tin công khai, 0 tin có ảnh**. UI live đã kiểm tra tìm kiếm, category, sort và empty với response thật. Pagination UI và lỗi 401/403/404/500/network dùng fixture vì dataset thật chỉ có 3 tin với page size 24 và không gây lỗi Backend thật để test. Paging API thật kiểm tra size 1, không thêm dữ liệu để làm nhiều trang.

Bằng chứng live: [verification.json](evidence/rebuild-r1-live/2026-11-16T03-22-39-963Z/verification.json). `businessWrites: 0`; không login/logout hoặc business mutation thật. Vite 5176 proxy tới Gateway 8080, không sửa CORS Backend. Không tự khởi động lại, thay cấu hình hoặc sửa dịch vụ Backend.

## Kết quả kiểm thử

| Nhóm | Kết quả và giới hạn |
|---|---|
|Typecheck mới|PASS strict TS, bao gồm src/tests/config|
|Production build mới|PASS Vite 5.4.21; JS entry khoảng 292 kB / gzip 97 kB|
|Unit/component mới|13/13 PASS: URL/query contract, page/price validation, placeholder, pagination, dialog validation, menu Escape|
|Browser mới (fixture)|18/18 PASS, 0 skip/xfail; [JSON](evidence/rebuild-r1-live/2026-11-16T03-22-39-963Z/browser-fixture-results.json)|
|Responsive|Home/discovery 375/768/1024/1440; không document overflow, grid 2/3/4/6 cột; mock 24 tin và live 3 tin|
|Axe|0 violations trên 8 view mock + filter dialog và 8 view live; còn incomplete cần con người đánh giá, không tuyên bố WCAG certification|
|Keyboard|Menu Escape/focus return; dialog focus/close; label/nút có accessible name; reduced motion|
|Backend thật|9 GET checks PASS + 8 ảnh và tương tác UI read-only; console pageerror rỗng|
|Hồi quy frontend cũ|Vitest 38/38 PASS, gồm 12 Auth/RBAC và 3 refresh-queue với HTTP transport giả lập; không báo auth Backend E2E PASS|
|Lint|Chưa có cấu hình lint trong ứng dụng mới, không báo PASS|
|Git|diff --check PASS; staged rỗng, HEAD/branch không thay đổi; không commit/push|

Các lần browser đầu phát hiện accessible name khi ẩn text mobile và region cho notice; đã sửa. Selector test wrapping label chứa options được thay bằng role combobox với tên accessible đúng. Không tăng timeout, không skip test. Browser trace ban đầu gây chậm teardown ở môi trường Node/Edge này; config cuối tắt trace, giữ screenshot lỗi và JSON, không làm yếu assertion. Kết quả trước đó được giữ trong tmp/rebuild-r1. Lần live đầu gặp cùng selector test và dừng sau chụp ảnh; chỉ bộ có verification.json hoàn tất mới được coi PASS.

React Router có future-flag warnings và Node 26 có deprecation warning từ tooling; không phải pageerror. Chưa kiểm thử tất cả trình duyệt, screen reader hoặc browser zoom 200%; responsive và axe không thay thế các kiểm tra thủ công đó.

## Design System đã triển khai

Campus Exchange: brand `#153E67`, accent `#B93B22`, hero `#E6F0EB`, canvas `#F4F5F6`, ink `#20252B`, muted `#59636E`, price/error `#B42332`. Be Vietnam Pro self-host, Lucide, spacing 4–48, radius control 8/surface 12/dialog 16. Search/overlay có shadow, card phẳng. Không dùng palette vàng/mascot/ảnh/nội dung Chợ Tốt.

Tính WCAG relative luminance trên nền trắng: brand 10,96:1; accent 5,66:1; ink 15,43:1; muted 6,11:1; price 6,51:1. Các con số này cho cặp màu token cụ thể; không thay thế kiểm tra mọi trạng thái/asset.

Đã xem ảnh live để tự rà soát và chỉnh safety strip mobile tránh cột chữ hẹp, thu gọn thanh sort và tăng chữ metadata lên 12px. Ảnh desktop ít tin do dữ liệu thực, không phải giả thiếu hàng bằng skeleton sau tải.

## Ảnh bàn giao — dữ liệu Backend thật

| Màn hình | Desktop 1440 | Mobile 375 | Tablet / laptop |
|---|---|---|---|
|Home|[Xem ảnh](evidence/rebuild-r1-live/2026-11-16T03-22-39-963Z/home-1440-LIVE.png)|[Xem ảnh](evidence/rebuild-r1-live/2026-11-16T03-22-39-963Z/home-375-LIVE.png)|[768](evidence/rebuild-r1-live/2026-11-16T03-22-39-963Z/home-768-LIVE.png), [1024](evidence/rebuild-r1-live/2026-11-16T03-22-39-963Z/home-1024-LIVE.png)|
|Discovery|[Xem ảnh](evidence/rebuild-r1-live/2026-11-16T03-22-39-963Z/discovery-1440-LIVE.png)|[Xem ảnh](evidence/rebuild-r1-live/2026-11-16T03-22-39-963Z/discovery-375-LIVE.png)|[768](evidence/rebuild-r1-live/2026-11-16T03-22-39-963Z/discovery-768-LIVE.png), [1024](evidence/rebuild-r1-live/2026-11-16T03-22-39-963Z/discovery-1024-LIVE.png)|

## File mới và bảo toàn Git

Chỉ thêm file mới trong lượt rebuild:

- `docs/FRONTEND_REBUILD_R0.md`, `docs/FRONTEND_REBUILD_R1_ACCEPTANCE.md`, các ảnh/JSON dưới `docs/evidence/rebuild-r1-live/`.
- `frontend-rebuild/.gitignore`, `README.md`, `package.json`, `package-lock.json`, `index.html`, `tsconfig.json`, `vite.config.ts`, `tailwind.config.js`, `postcss.config.js`, `playwright.config.ts`.
- `src/main.tsx`, `src/vite-env.d.ts`, `src/styles.css`, `src/test-setup.ts`, `src/app/App.tsx`.
- `src/shared/api.ts`, `ui.tsx`, `useResource.ts`.
- `src/features/marketplace/query.ts`, `components.tsx`, `marketplace.test.tsx`.
- `tests/marketplace.spec.ts`, `tests/verify-live.mjs`.

Generated node_modules/dist và tmp checkpoint/test results được ignore. Dependencies cài độc lập bằng lockfile của toolchain hiện có, không nâng version React/Vite/Tailwind, không chỉnh package/lock/source frontend cũ.

Đối chiếu manifest checkpoint sau triển khai: **798/798 file cũ không đổi SHA-256**, gồm source, docs, ảnh tham khảo và bằng chứng cũ. Bốn tracked diff cũ vẫn còn nguyên, cùng các file Đợt 3 untracked; không coi chúng là thay đổi rebuild. HEAD vẫn `734b314c5d2ae1b6b03b53e39031380d2c86cace`, branch `experiment/marketplace-ui`. Staged trống, không commit, không push. `git diff --stat` chỉ hiện 4 file cũ vì file rebuild còn untracked; không được suy rằng build mới chỉ thay 4 file.

## Chạy và kiểm tra

```powershell
Set-Location 'D:\Do_an\Luan van\STU\San trao doi do dung cu\frontend-rebuild'
npm.cmd ci
npm.cmd run dev
```

Mở http://127.0.0.1:5176/ và http://127.0.0.1:5176/listings. Nếu phiên Vite đang chạy thì chỉ mở URL, không chạy thêm vào cùng cổng. Test commands và kiểm tra live có trong [README](../frontend-rebuild/README.md). Backend Gateway 8080 và listing-service/MySQL cần sẵn sàng; khi lỗi hiển thị retry, không fallback dữ liệu giả.

## Tồn đọng và bước tiếp theo

R2–R5 hiện là kế hoạch R0, chưa triển khai. Auth/JWT/refresh/RBAC ở frontend cũ không bị thay đổi; frontend mới chưa có auth migration, do vậy chưa đủ điều kiện thay thế frontend chính. R2 cần kiểm thử kernel auth riêng trước các màn hình có quyền. Giữ LISTING-RBAC-001 và MEDIA-001 mở; không sửa Backend hoặc tự triển khai upload. Notifications, saved search, device sessions, wallet, phone OTP và admin analytics chưa có API phù hợp; không dựng chức năng giả.

R5 mới nghiệm thu và quyết định cutover, reverse proxy production và rollback. Chưa xóa frontend cũ, chưa thực hiện mutation nghiệp vụ thật và chưa tự chuyển frontend chính.
