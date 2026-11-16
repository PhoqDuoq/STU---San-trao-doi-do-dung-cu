# Đợt 2 — Marketplace Home & Discovery

Ngày: 15/11/2026. Nhánh: `experiment/marketplace-ui`.

## Quyết định nghiệm thu hiện hành

### Bổ sung regression trước Commit 2 — 16/11/2026

Đã tái hiện và xác định lỗi fixture trong `frontend/tests/foundation.spec.ts`: mock listings trả `data: []` thay vì PagedResponse. Console ghi TypeError khi đọc content.length; trace dừng ở `page.getByRole('main').waitFor()` sau khi React unmount. API thật HTTP 200 trả content/page/size/totalElements/totalPages/last đúng contract. Chỉ sửa nhánh fixture listings, không sửa adapter, Auth/RBAC, selector hay tăng timeout.

Kiểm thử sau sửa: test riêng student layout 375px **1/1 PASS**; toàn bộ browser regression **31/31 PASS**, không skip/xfail; Vitest **29/29 PASS**; typecheck/build **PASS**. Có thêm lỗi môi trường test server connection refused/teardown khi dùng server con; chạy Vite độc lập ở 5175 và dùng cùng assertions giải quyết mà không đổi timeout. Bằng chứng mới nằm riêng `tmp/git-finalization/regression-fix`, không đưa vào commit và không ghi đè 52 file evidence cũ. Lần chạy chẩn đoán trước sửa là ca thất bại được giữ riêng, không tính vào kết quả PASS.

**Người dùng đã NGHIỆM THU CÓ ĐIỀU KIỆN Đợt 2**, sau khi xem cả triển khai UI và Backend Integration Verification. Đợt 3 chỉ được lập kế hoạch, chưa được phép triển khai. Quyết định này cập nhật trạng thái nghiệm thu; không thay thế hoặc sửa kết quả kiểm thử lịch sử bên dưới.

| Phạm vi | Trạng thái được ghi nhận |
|---|---|
| Home/Discovery, header/search/category, card/grid, filter/sort/pagination và states | Đạt trong phạm vi Đợt 2 |
| Typecheck/build; 29 Vitest và 8 browser tests với mock/fixture | Đạt theo lần chạy Đợt 2; không đổi thành kết quả Backend thật |
| Backend Gateway/Identity/Listing và API thật | Đã chạy; API 30/31 checkpoint đạt, còn lỗi LISTING-RBAC-001 |
| Giao diện + Auth/RBAC STUDENT/MODERATOR với Backend thật | 23/23 checkpoint đạt theo báo cáo xác minh; có giới hạn bên dưới |
| STUDENT GET /api/v1/listings/pending | Tồn đọng: nhận 401 thay vì 403, không được trả dữ liệu; chưa sửa Backend |
| ADMIN hợp lệ | Chưa kiểm thử runtime do chưa có tài khoản test phù hợp |
| UI next/previous với nhiều trang thật | Chưa kiểm thử: chỉ 3 tin công khai, page size UI=16. API size=1 đã kiểm tra nhiều trang; UI nhiều trang trước đó dùng fixture |
| Ảnh sản phẩm | Chưa nghiệm thu upload/resolver. Ba tin công khai có 0 ảnh; giữ placeholder |
| Lỗi mạng và refresh recovery | Đã kiểm tra bằng offline/token lỗi có chủ đích; không coi là 5xx tự nhiên hoặc JWT tự hết hạn |
| Accessibility | Axe tự động có 0 violations ở các lần quét đã báo cáo; còn incomplete và chưa thử screen reader thực tế |

Nguồn chi tiết: [Backend Verification](FRONTEND_BATCH2_BACKEND_VERIFICATION.md). Các lỗi và điều kiện còn mở được theo dõi tại [Known Issues](FRONTEND_KNOWN_ISSUES.md). Kế hoạch tiếp theo: [Đợt 3](FRONTEND_BATCH3_PLAN.md); Git: [phân loại và phương án commit](FRONTEND_GIT_COMMIT_PLAN.md).

Giữ nguyên toàn bộ PNG/JSON trong docs/evidence/batch1, batch2 và batch2-integration. Không chạy lại hoặc ghi đè bằng chứng để thay đổi số liệu nghiệm thu. Bước cập nhật tài liệu này không thay mã nguồn, Backend, DB, Auth/RBAC; chưa stage/commit.

## Kết quả và giới hạn nghiệm thu

Đã triển khai giao diện `/` và `/listings`, kết nối qua Axios client hiện tại tới endpoint thật. Không có dữ liệu mẫu hoặc fallback giả trong phần ứng dụng mới. **Ở lần kiểm thử triển khai ban đầu**, Backend tại `http://localhost:8080/api/v1/listings?size=1` không kết nối được; khi đó chưa xác nhận tích hợp runtime/E2E với Backend thật. Các kiểm thử trình duyệt trong phần lịch sử bên dưới dùng transport fixtures chỉ trong thư mục tests. Lần xác minh Backend tiếp theo đã được bổ sung ở bảng nghiệm thu hiện hành phía trên.

Không triển khai Đợt 3. Card chưa mở chi tiết tin hoặc lưu yêu thích; không tạo route chết hay thao tác mô phỏng cho hai chức năng này. Không hiện thông tin địa điểm/người bán/xác minh khi ListingResponse không cung cấp. Nút đăng tin sẵn có trong layout tiếp tục bị vô hiệu hóa.

## Thiết kế và components

Áp dụng hai skill trong `.agents/skills/`: frontend-design và ui-ux-pro-max, cùng kết quả phân tích 40 ảnh tại Phase 0. Giữ tokens xanh #0056B3, cam #C2410C, Be Vietnam Pro, Lucide và bộ shared UI đã có. Không thêm/nâng cấp dependency.

- Marketplace Header: tiếp tục StudentLayout, thay ô tìm kiếm cũ bằng SearchBar; giữ nguyên menu tài khoản, logout và liên kết theo vai trò. Thanh giới thiệu có landmark riêng.
- SearchBar: từ khóa có thể xóa, hỗ trợ Enter, giữ các bộ lọc khi tìm trong `/listings`, đặt lại trang kết quả. Hỗ trợ liên kết cũ `search`, request Backend dùng `keyword`.
- CategoryNavigation: danh mục gốc cuộn ngang, liên kết đến categoryId thật. Bộ lọc select cung cấp cả danh mục con; không bịa danh mục khi API lỗi.
- ProductCard/ProductGrid: ảnh placeholder, tên, giá VNĐ, danh mục, tình trạng/phần trăm nếu có, ngày đăng; lưới 2/3/4 cột theo không gian.
- ListingFilters: danh mục, giá tối thiểu/tối đa, tình trạng; kiểm tra khoảng giá; áp dụng rõ ràng. Sidebar desktop và Drawer trên mobile/tablet.
- ActiveFilters: xem và bỏ từng điều kiện; giữ điều kiện còn lại, đặt lại page.
- MarketplacePage: banner sinh viên thấp ở trang chủ, tin mới đăng; trang khám phá có sort và Pagination zero-based theo Backend. Tái sử dụng Skeleton, EmptyState, ErrorState, Input, Select, Button, Card, Drawer và Pagination.

## API đã tích hợp

| Endpoint | Cách dùng |
|---|---|
| GET `/api/v1/categories` | ApiResponse<Category[]>; chỉ danh mục active |
| GET `/api/v1/listings` | ApiResponse<PagedResponse<Listing>> |

Query hỗ trợ: keyword, categoryId, minPrice, maxPrice, condition, page, size=16, sortBy, sortDir. Giao diện công khai gửi status=PUBLISHED kể cả khi tài khoản staff đăng nhập. Sort được whitelist: createdAt ASC/DESC và price ASC/DESC, không chuyển tên sort tùy ý từ URL vào Backend. Giá 0 vẫn là giá trị lọc hợp lệ.

URL là nguồn trạng thái bộ lọc. Đổi tìm kiếm/bộ lọc/sort đặt lại page. Request dùng AbortController, hủy khi thay query hoặc unmount; không để kết quả cũ ghi đè query mới. Lỗi danh mục và lỗi tin đăng được xử lý độc lập, có retry. Không biến lỗi API thành danh sách mẫu hoặc số 0 giả.

## Cơ chế ảnh storageKey

Đã đối chiếu ListingImageDto, ListingImage entity và mapping trong ListingService: response trả storageKey, mimeType, sortOrder; chưa thấy endpoint resolve/presigned URL hoặc API upload tương ứng trong listing-service. Mặc dù thông báo validation có nhắc image URL, chưa có quy tắc URL/CDN thống nhất để client suy diễn đường dẫn từ key.

Hiện dùng placeholder trung tính “Chưa có ảnh hiển thị” cho tất cả card; không tự nối host, không gọi đường dẫn nội bộ, không dùng ảnh Chợ Tốt hoặc ảnh sản phẩm của người khác. Cần xác định public media URL/resolver theo contract riêng trước khi hiển thị ảnh thật; chưa sửa Backend.

## Kiểm thử

| Kiểm tra | Kết quả |
|---|---|
| npm run typecheck | PASS; build cuối cũng chạy lại cả 3 tsconfig |
| npm run build | PASS |
| npm test | 29/29 PASS |
| npm run test:browser -- marketplace.spec.ts | 8/8 PASS, Edge |
| Lint | Chưa có script/config lint; không báo PASS |
| Backend thật | Không kết nối được cổng 8080; tích hợp runtime còn chờ |

Vitest gồm 11 UI, 12 Auth/RBAC, 3 refresh queue và 3 query tests mới. Auth/refresh dùng mocked API/transport, không thay thế kiểm thử Backend thật.

Browser tests kiểm tra hai trang ở 375/768/1024/1440 px; không tràn ngang, không pageerror; tìm kiếm và params API, validation khoảng giá, sort, pagination, browser Back, drawer Escape và focus restoration, empty/error/retry, loading khi request chờ, danh mục lỗi nhưng tin vẫn hiển thị, reflow 200% font với reduced motion.

Axe: 8 lần quét toàn trang, 0 violations; mỗi lần có 2 nhóm incomplete cần xem xét thủ công (aria-controls của dialog đóng và phân biệt link trong text). Không coi đây là chứng nhận WCAG hoàn chỉnh. Đã sửa lỗi landmark thanh giới thiệu và thứ tự heading trước khi chạy lại. Chưa kiểm thử screen reader thực tế.

Build có cảnh báo dependency Zod về pure annotation và chunk JS khoảng 511 kB; không phải lỗi build. Chưa nâng cấp dependency hoặc thay đổi chiến lược bundle ngoài phạm vi.

## Bằng chứng giao diện

**Tất cả ảnh dưới dùng dữ liệu kiểm thử ở transport layer, không phải dữ liệu Backend thật.** Fixtures chỉ tồn tại trong browser test, không được import vào ứng dụng.

| Width | Trang chủ | Khám phá |
|---|---|---|
| 375 | [Ảnh](evidence/batch2/home-375.png) | [Ảnh](evidence/batch2/discovery-375.png) |
| 768 | [Ảnh](evidence/batch2/home-768.png) | [Ảnh](evidence/batch2/discovery-768.png) |
| 1024 | [Ảnh](evidence/batch2/home-1024.png) | [Ảnh](evidence/batch2/discovery-1024.png) |
| 1440 | [Ảnh](evidence/batch2/home-1440.png) | [Ảnh](evidence/batch2/discovery-1440.png) |

[Reflow 200%](evidence/batch2/discovery-zoom200.png). JSON axe tương ứng nằm cùng thư mục với hậu tố `-axe.json`.

## Danh sách file của Đợt 2

Sửa hai file đã tồn tại:

- frontend/src/layouts/StudentLayout.tsx
- frontend/src/routes/AppRoutes.jsx — chỉ thay component cho `/` và `/listings`; không sửa ProtectedRoute hoặc định nghĩa quyền.

Thêm:

- frontend/src/api/marketplaceApi.ts
- frontend/src/components/marketplace/SearchBar.tsx
- frontend/src/components/marketplace/CategoryNavigation.tsx
- frontend/src/components/marketplace/ProductGrid.tsx — xuất ProductCard và ProductGrid
- frontend/src/components/marketplace/ListingFilters.tsx
- frontend/src/components/marketplace/ActiveFilters.tsx
- frontend/src/pages/student/MarketplacePage.tsx
- frontend/src/pages/student/marketplaceQuery.ts
- frontend/src/test/marketplace-query.test.ts
- frontend/tests/marketplace.spec.ts
- docs/FRONTEND_BATCH2_ACCEPTANCE.md
- docs/evidence/batch2/: 9 PNG và 8 JSON axe

HomePage.jsx cũ được bảo toàn nhưng không còn được import bởi hai routes trên. Không xóa dữ liệu mẫu cũ hoặc sửa file ngoài phạm vi để dọn dẹp.

## Git safety

Working tree trước khi sửa chưa sạch do Đợt 1 và tài liệu/ảnh chưa commit. Không reset, stash, stage hoặc commit. Checkpoint cục bộ ở `tmp/batch2-checkpoint/` (Git ignored): hash của 608 file có sẵn và bản sao các mục tiêu sửa dự kiến. Đối chiếu hash sau triển khai xác nhận chỉ StudentLayout.tsx và AppRoutes.jsx thay đổi; Backend, AuthContext, Axios client, ProtectedRoute, dependencies và toàn bộ tài liệu Đợt 0–1 giữ nguyên.

`git diff --check` PASS, có cảnh báo chuẩn hóa LF/CRLF của Git ở các file đã có từ Đợt 1. File untracked không nằm trong git diff thông thường; danh sách phía trên xác định phạm vi Đợt 2. Không có commit hash mới. Checkpoint không phải Git commit.

## Hướng dẫn chạy và nghiệm thu

Trong thư mục frontend, chạy `npm run dev -- --host 127.0.0.1 --port 5173`, mở http://127.0.0.1:5173/ và /listings. Trên PowerShell có ExecutionPolicy chặn npm.ps1, dùng npm.cmd thay npm, không đổi chính sách hệ thống.

Khởi chạy hệ thống Backend theo hướng dẫn hiện có; Axios mặc định gọi http://localhost:8080 (hoặc VITE_API_BASE_URL đã cấu hình). Nếu Backend không sẵn sàng, màn hình phải hiển thị lỗi và retry, không có tin mẫu. Kiểm tra chọn danh mục, tìm từ khóa, khoảng giá, tình trạng, sort, page và Back/Forward. Kiểm tra lại login/logout, khôi phục phiên và quyền ba vai trò bằng tài khoản thật khi môi trường sẵn sàng.

Chạy `npm run typecheck`, `npm run build`, `npm test`, `npm run test:browser -- marketplace.spec.ts`. Browser tests dùng cổng 5175 và Edge theo cấu hình sẵn có.

Dừng sau Đợt 2; chưa bắt đầu Đợt 3.
