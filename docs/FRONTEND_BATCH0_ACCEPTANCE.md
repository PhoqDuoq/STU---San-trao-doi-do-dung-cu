# STU Marketplace — Báo cáo bàn giao Đợt 0

Ngày: 15/11/2026. Trạng thái: **Đã hoàn tất baseline tài liệu; chờ người dùng nghiệm thu. Chưa bắt đầu Đợt 1.**

## 1. File bàn giao

Tạo mới sáu tài liệu, không chỉnh sửa file có sẵn:

| File | Nội dung |
|---|---|
| [FRONTEND_DESIGN_SYSTEM.md](FRONTEND_DESIGN_SYSTEM.md) | Palette, semantic/component tokens, typography tiếng Việt, grid/breakpoint, component inventory và accessibility |
| [FRONTEND_WIREFRAMES.md](FRONTEND_WIREFRAMES.md) | 14 wireframe: desktop/mobile của 7 màn hình, ghi rõ nguồn API và giới hạn |
| [FRONTEND_API_CONTRACT_MATRIX.md](FRONTEND_API_CONTRACT_MATRIX.md) | 100 mapping controller gồm alias, request/response/validation/enum, quyền, trạng thái và mức hỗ trợ FE |
| [FRONTEND_ROUTE_MATRIX.md](FRONTEND_ROUTE_MATRIX.md) | 21 route hiện tại và các route đề xuất, quyền, xác minh, API, trạng thái/đợt |
| [FRONTEND_TYPESCRIPT_MIGRATION.md](FRONTEND_TYPESCRIPT_MIGRATION.md) | Thứ tự, cấu hình dự kiến, dependencies type, Auth risks/regression và tiêu chí hoàn tất |
| [FRONTEND_BATCH0_ACCEPTANCE.md](FRONTEND_BATCH0_ACCEPTANCE.md) | Báo cáo này và gate nghiệm thu |

## 2. Thiết kế đề xuất

Đã áp dụng hai skill cục bộ frontend-design và ui-ux-pro-max. Design System dùng xanh `#0056B3`, cam `#C2410C`, nền `#F8FAFC`, surface trắng, chữ `#0F172A`/`#475569`; Be Vietnam Pro là font đề xuất, chưa tải/cài. Spacing 4–64px, 12-column desktop/4-column mobile, breakpoint theo Tailwind 3. Component quy định trạng thái loading/empty/error/focus/disabled; giữ Lucide và các thư viện hiện có.

Đã tính 14 cặp tương phản sRGB. Trắng trên xanh **7.04:1**, trắng trên cam **5.18:1**, đạt ngưỡng chữ thường 4.5:1. Divider `#CBD5E1` trên trắng **1.48:1** chỉ dùng trang trí; input dùng border-control `#64748B`. Các cặp semantic chữ/nền trong bảng đạt ngưỡng; đây là kiểm tra token, không phải chứng nhận WCAG toàn giao diện. Browser/keyboard/screen reader/font rendering chưa được test vì chưa triển khai UI mới.

## 3. Wireframe

Đủ Homepage, Product Listing, Product Detail, Create Listing, Student Profile, Moderator Dashboard, Admin Dashboard cho desktop 1440px và mobile 375px. Wireframe ASCII trong Markdown giúp review cấu trúc trực tiếp; chưa phải mockup hi-fi hoặc prototype tương tác.

Khu vực sinh viên ưu tiên tìm kiếm, ảnh, giá, tình trạng và hẹn giao tại trường. Staff dùng bảng/hàng đợi. Không có KPI/dữ liệu dashboard mới. Vùng dữ liệu chỉ ghi tên field/API; preview tạo tin chỉ là đề xuất hiển thị dữ liệu người dùng đang nhập. Màn đăng tin tạm dùng image reference theo contract, không giả chức năng upload.

## 4. Contract và route

Backend là nguồn chuẩn: `/auth/refresh`, `PUT /users/me`, search query `condition`, request xét duyệt `note`, register HTTP 201 và password 6–50. Giữ nguyên API/Auth hiện tại; không sửa tài liệu API cũ để che sai lệch.

Ma trận endpoint bao phủ sáu service: Identity 15, Listing 14, Interaction 21, Transaction 10, Moderation 17, Billing 23 mapping sau mở rộng alias. Bảng DTO giữ tên Java/validation để phục vụ migration. Quyền service bổ sung cho SecurityConfig/PreAuthorize; không coi guard client là kiểm soát truy cập cuối cùng.

Route matrix phân biệt hiện tại và đề xuất. Không tự bật requireVerifiedStudent: hiện router chưa dùng tùy chọn true và chưa thấy service listing/transaction/interaction bắt buộc VERIFIED. `/admin` tiếp tục chỉ ADMIN, `/moderator` MODERATOR/ADMIN. Các trang thiếu API không được nghiệm thu là đã hoàn thành.

## 5. TypeScript

Giữ React 18 + Vite 5 + Tailwind CSS 3. Bắt đầu bằng config/type/utilities/UI, rồi chuyển client/API/context/guard/Auth bằng commit tách biệt ở Đợt 2; nghiệp vụ còn lại chuyển từng miền ở Đợt 3–8. allowJs là cầu nối, strict cho file TS; Đợt 9 bỏ cầu nối và typecheck toàn src.

Chưa cài TypeScript/@types/node/test runner; @types React 18 đã có. Phiên bản bổ sung cần xác minh tương thích ở đợt được phép. Kế hoạch hồi quy gồm login/register/logout, session reload, refresh queue song song/failure/missing, RBAC, locked/suspended, verify, return destination và dữ liệu storage lỗi.

## 6. API thiếu và rủi ro cần quản lý

| Mức/đợt liên quan | Phát hiện | Cách xử lý trước khi nghiệm thu chức năng |
|---|---|---|
| Trước Đợt 1 | Chưa có bản render UI/kiểm tra font thực tế; version TS chưa chọn | Nghiệm thu token/wireframe, pin toolchain tương thích; không nâng framework |
| Trước sửa Auth Đợt 2 | Refresh queue thiếu token có nhánh return sau khi đặt isRefreshing; context/storage có thể khác sau rotate | Tái hiện baseline bằng test; tách sửa lỗi nếu cần, không lén thay Auth bằng migration |
| Đợt 2 | Forgot password tạo/log token, chưa thấy gửi email; response verification thiếu lý do | Không hứa luồng delivery/lý do đầy đủ; ghi dependency, không đưa log/token lên UI |
| Đợt 4 | Không upload/URL resolver ảnh | Chốt nguồn storage/reference hợp lệ; không xóa sample hiện tại trước API thay thế |
| Đợt 5 | REST chat, chưa có realtime; favorites chỉ có listingId | Không hứa presence/typing; hydrate detail có giới hạn, xử lý unavailable |
| Đợt 6 | ReviewService chưa xác minh transaction COMPLETED/membership | Ghi rủi ro Backend độc lập; UI gating không là vá bảo mật. Cần quyết định trước nghiệm thu review |
| Đợt 7 | Resolution/penalty không mặc nhiên đồng bộ toàn bộ tác động liên service | Kiểm chứng tác động thực trước diễn đạt thông báo UI |
| Đợt 8 | Tạo invoice chưa xác nhận ownership listing liên service | UI chọn từ tin của mình; ghi rủi ro Backend riêng, không coi FE là biện pháp bảo đảm |
| Đợt 8 | Thiếu analytics/users CRUD/category update-delete/boost fields; payment sandbox | Không số liệu giả, không tính tổng từ một page; giới hạn UI vào API có thật |
| Các đợt tích hợp | LocalDateTime/Long/BigDecimal cần JSON thực tế; các báo cáo E2E là lịch sử | Fixture đã loại PII, kiểm tra serialization/timezone và error behavior trước adapter |

Không có lý do kỹ thuật nào ở trên cho phép tự thay Backend/database hoặc tự mở rộng phạm vi Đợt 0. Các thiếu sót không phụ thuộc Đợt 1 được giữ trong backlog theo miền; có thể làm foundation sau khi người dùng duyệt nhưng không tuyên bố toàn bộ nghiệp vụ đã sẵn sàng production.

## 7. Kiểm tra Git và tài liệu

- Trạng thái đầu lượt: chỉ `.agents/` untracked có sẵn; giữ nguyên.
- Trạng thái cuối: thêm đúng sáu Markdown trong docs; không sửa file tracked hiện hữu, không stage/commit.
- `git diff --name-only` và `git diff --stat` cho file tracked rỗng; `git diff --check` không báo lỗi. Vì file mới còn untracked, các lệnh này riêng lẻ chưa đủ chứng minh nội dung mới: kiểm tra bổ sung từng file bằng `git diff --no-index --check -- NUL <file>` và kiểm tra cấu trúc/link/count bằng script chỉ đọc.
- Không thay `frontend/`, các service, API Gateway, SQL/database, package/config hoặc dữ liệu mẫu. Không cài dependencies, đổi JSX/TSX, chạy migration hay khởi động service.
- Đã tính lại contrast và kiểm tra coverage controller mapping/route, UTF-8, local links, trailing whitespace và code fences của tài liệu. Chưa chạy build/E2E vì không đổi mã nguồn; không dùng kết quả 48/48 cũ làm kết quả kiểm thử mới.

## 8. Gate tiếp theo

| Đợt | Nội dung | Gate |
|---|---|---|
| 0 | Baseline thiết kế/contract/route/migration | Người dùng nghiệm thu các tài liệu này |
| 1 | TypeScript foundation, tokens, UI/layout cơ sở | Typecheck/build, states/accessibility, Auth không hồi quy |
| 2 | UI và typing Auth/verify/profile | Session/refresh/RBAC regression; giới hạn reset delivery rõ |
| 3 | Home/search/detail dùng API | URL filter/page, quyền xem, async states |
| 4 | Tin của tôi/tạo/sửa/trạng thái | Ownership/state transitions và ảnh khả thi |
| 5 | Favorites/comments/conversations | Membership/read/unread, REST behavior |
| 6 | Giao dịch/hẹn/confirm/review | Hai bên xác nhận, SOLD, xử lý rủi ro review |
| 7 | Moderation/reports/keywords/penalties/audit | Quyền và tác động nghiệp vụ có bằng chứng |
| 8 | Admin/billing có API | Không dữ liệu giả; sandbox và thiếu API minh bạch |
| 9 | Hoàn tất TS/accessibility/hồi quy tổng | Không JS/JSX trong src; checks và hành trình chính đạt |

**Dừng tại Đợt 0. Chờ người dùng phê duyệt Đợt 1; chưa triển khai mã nguồn.**
