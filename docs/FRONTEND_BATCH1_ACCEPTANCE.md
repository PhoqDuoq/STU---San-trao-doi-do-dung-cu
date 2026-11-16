# STU Marketplace — Nghiệm thu Đợt 1

Ngày: 15/11/2026. **Đã hoàn tất Frontend Foundation, Design System và chuyển đổi TypeScript trong phạm vi Đợt 1; chờ người dùng nghiệm thu. Không bắt đầu Đợt 2.**

## 1. Phạm vi và bảo toàn baseline

Đã đọc sáu tài liệu Đợt 0 và hai skill cục bộ `frontend-design`, `ui-ux-pro-max`; áp dụng thiết kế đã duyệt. Rà soát hướng dẫn modal/focus của skill và hướng dẫn React; không áp tính năng React 19 cho React 18.

Đã lưu và đối chiếu SHA-256 của 22 file: sáu tài liệu Đợt 0, AuthContext/useAuth, toàn bộ api/*.js, AppRoutes/ProtectedRoute và các trang JSX hiện tại. **Không file nào trong nhóm này thay đổi.** Backend, API Gateway, SQL/database không có diff. Không thêm tài khoản, hóa đơn, tin đăng hoặc dữ liệu Dashboard vào Backend.

Phiên bản khóa trước/sau:

| Package | Trước | Sau |
|---|---|---|
| React / React DOM | 18.3.1 | 18.3.1 |
| Vite | 5.4.21 | 5.4.21 |
| Tailwind | 3.4.19 | 3.4.19 |

## 2. Danh sách thay đổi

| Nhóm | File/phạm vi |
|---|---|
| TypeScript | tsconfig.json, tsconfig.node.json, tsconfig.browser-tests.json, vite-env.d.ts; jsconfig extends tsconfig |
| Packages/scripts | package.json, package-lock.json: bổ sung typecheck/test/test:browser; build chạy typecheck trước Vite |
| Design System | src/index.css, tailwind.config.js; font tự host từ package; license trong public/fonts/Be-Vietnam-Pro-OFL.txt |
| UI cũ chuyển TSX | Button, Input, Card, Badge, Spinner; thay file JSX bằng TSX cùng tên module/import |
| UI mới | Field, Textarea, Select, Dialog, Drawer, Tabs, Table, Pagination, Skeleton, EmptyState, ErrorState, Toast |
| Toast/utilities | ToastContext.tsx, useToast.ts, lib/utils.ts; giữ cách gọi cũ |
| Layout | AuthLayout, StudentLayout, ModeratorLayout, AdminLayout chuyển TSX; thêm Brand và StaffLayout |
| Type bridge | types/api.ts, types/identity.ts, hooks/useAuth.d.ts; chỉ khai báo kiểu cho consumer, không chuyển Auth runtime |
| Assets | index.html dùng favicon STU mới, bỏ body style cũ để lấy token; public/favicon.svg |
| Kiểm thử | Vitest config/setup, 3 test files, UiPreview; Playwright config/tests và fixture HTML; .gitignore cho test artifacts |
| Bàn giao | Tài liệu này, thư mục docs/evidence/batch1 gồm 21 PNG, README, accessibility.json và verification.json |

Danh mục từng đường dẫn ở cuối báo cáo. Không xóa dữ liệu mẫu trong HomePage/AdminDashboard; các file trang đó giữ nguyên. Đổi màu/font toàn cục có ảnh hưởng hình thức của trang cũ nhưng chưa phải thiết kế lại các trang nghiệp vụ.

## 3. TypeScript foundation

- TypeScript **5.7.3**, @types/node **22.10.2**, giữ @types/react và @types/react-dom major 18. Dependencies mới được pin và có lockfile.
- App dùng strict/noEmit/isolatedModules, ES2020/DOM, moduleResolution Bundler, react-jsx. allowJs=true và checkJs=false cho migration từng phần: **JS cũ chưa được coi là kiểm tra strict hoàn chỉnh**.
- Node config riêng cho Vite/Vitest/Playwright; browser tests có lib DOM riêng để typecheck page.evaluate. Script typecheck kiểm tra cả ba config.
- Alias `@/* → src/*` tương ứng Vite hiện có; không thay proxy/cổng/gateway. Main/App vẫn JSX; không đổi entry chỉ để ép migration.
- API wire types cơ sở và identity phân biệt VerificationStatus với StudentVerificationStatus. useAuth.d.ts là cầu nối có giới hạn, không thêm runtime validation hoặc thay storage. Các type miền nghiệp vụ đầy đủ sẽ chuyển cùng đợt tương ứng.
- Không dùng any hoặc ts-ignore trong TS/TSX mới để vượt typecheck. Không thay AuthContext, client/interceptor, authApi, studentApi, ProtectedRoute hoặc AppRoutes.

## 4. Design tokens và font

Triển khai ba lớp primitive → semantic → component bằng CSS variables; Tailwind 3 đọc các token. Primary `#0056B3`, hover `#003D82`; accent `#C2410C`, hover `#9A3412`; canvas/surface/ink/muted; info/success/warning/danger; border-control riêng với divider.

Spacing 4/8/12/16/24/32/48/64px, control 44px/CTA 48px; radius 8/12/16px; shadow control/overlay; motion 120/160/200ms, reduced motion. Grid utility 4/8/12 cột; breakpoint 640/768/1024/1280/1536, container 1280. Global overflow-wrap bảo vệ chữ/URL dài khi phóng chữ.

Be Vietnam Pro **5.2.5** tự host, latin + vietnamese, weights 400/500/600/700, font-display theo CSS Fontsource; không phụ thuộc Google Fonts request ở runtime. Metadata package xác nhận Vietnamese và license OFL-1.1, license được copy vào public để đi cùng build.

Tương phản token giữ đúng baseline: trắng/xanh 7.04:1; trắng/cam 5.18:1; ink/surface 17.85:1. Divider 1.48:1 chỉ trang trí, không làm dấu hiệu duy nhất của input.

## 5. Shared UI và compatibility

Đủ 16 component yêu cầu, thêm Field dùng chung:

- Button giữ variant/size/isLoading/leftIcon/rightIcon, native props và forwardRef; pending ngăn gửi lặp, aria-busy; icon pending không làm tràn label.
- Input giữ label/error/helperText/icon slots/forwardRef; id duy nhất bằng useId, lỗi nối aria-describedby/aria-invalid. Password slot của trang cũ có tên, tab stop và focus rõ mà không sửa logic trang.
- Textarea/Select dùng control native, label, required, disabled và validation. Không dựng select giả bằng div.
- Card/Badge/Spinner giữ export cũ; chữ/icon trạng thái không phụ thuộc màu. Spinner và skeleton tôn trọng reduced motion.
- Dialog/Drawer dùng Radix có title/description, focus trap/return, Escape, close button; modal nằm trong viewport và cuộn nội dung khi thấp.
- Tabs dùng Radix: keyboard arrows, selected/panel và disabled. Table có caption, th scope, vùng cuộn bàn phím; sorting là controlled/native aria-sort do consumer cung cấp.
- Pagination dùng page 0-based, hiển thị 1-based, chặn boundary/empty/loading.
- EmptyState/ErrorState tách rỗng/lỗi, retry có phản hồi. Toast giữ success/error/warning/info/custom/remove và addToast/removeToast; timer được cleanup, tạm dừng khi hover/focus, live region không cướp focus.

Đổi min-height của size sm/md từ bộ cũ lên 44px là thay đổi trình bày chủ đích. Không đổi payload/cách submit của form cũ.

## 6. Bốn layout

| Layout | Kết quả |
|---|---|
| AuthLayout | Nhận diện xanh STU, minh họa sách/dụng cụ bằng vector, một cột mobile/hai cột desktop; form qua children/Outlet như cũ |
| StudentLayout | Header tìm kiếm, khám phá, account drawer, footer trường; không sidebar dashboard cho sinh viên |
| ModeratorLayout | Shell STU dùng chung, sidebar desktop từ 1024px, drawer mobile, active navigation |
| AdminLayout | Cùng nền token, điều hướng quản trị và liên kết portal kiểm duyệt; route/guard ADMIN giữ nguyên |

Giữ nguyên URL đang đăng ký trong AppRoutes. Header không tạo link chức năng chưa có: nút đăng tin ở trạng thái chưa khả dụng đến Đợt 4; không thêm route tạo tin/chat ở Đợt 1. Search giữ query `search` của layout cũ, chưa đổi sang API keyword trước Đợt 3. `/profile` vẫn là trang xác minh hiện có, chưa chuyển nghiệp vụ của Đợt 2.

## 7. Kết quả kiểm thử

Môi trường: Windows PowerShell, Node 26.13.0; dùng npm.cmd vì execution policy không cho chạy npm.ps1. Không thay execution policy.

| Kiểm tra | Kết quả | Phạm vi |
|---|---|---|
| npm run typecheck | **PASS** | App strict + tooling + browser tests; JS cũ checkJs=false |
| npm run build | **PASS** | Vite 5 production build, font/assets self-host |
| npm run lint | **N/A** | Chưa thiết lập lint trong Đợt 1, không báo lint PASS |
| npm test | **26/26 PASS** | 11 UI, 12 Auth/RBAC, 3 Axios refresh queue; mocked API/transport |
| npm run test:browser | **23/23 PASS** | Edge: responsive, axe, keyboard/focus, reduced motion, reflow và session/denied/logout với API fixture |
| Git diff --check | **PASS** | Kiểm tra tracked diff và từng file text mới; không staging/commit |
| Baseline hashes | **22/22 giữ nguyên** | Sáu docs + Auth/API/routes/pages |

Đã chạy trực tiếp npm.cmd; tên script tương ứng npm run như bảng. Browser test dùng Vite tại 127.0.0.1:5175 đã khởi động riêng trong lần nghiệm thu cuối, rồi test runner tái sử dụng server. Cách chạy lại ở [evidence README](evidence/batch1/README.md).

Build còn cảnh báo annotation comment từ Zod và chunk JS khoảng 507kB trước gzip. Không phải lỗi type/build; chưa code-split route trong đợt foundation. React Router phát cảnh báo future flags; không bật cờ thay hành vi router trong Đợt 1.

## 8. Responsive và accessibility

- [21 ảnh và chỉ mục](evidence/batch1/README.md): fixture component + bốn layout tại 375/768/1024/1440, thêm phóng chữ 200% ở 375px. Đã xem ảnh Auth desktop, Student mobile, Admin desktop và fixture phóng chữ; giữ nét chữ tiếng Việt, không tràn ngang trong assertions.
- 20 lượt axe: **0 violations** trong scope đã chọn; có **20 incomplete** cần đánh giá kết hợp. Incomplete quan sát trên fixture liên quan trigger Radix có target unmounted khi đóng và textarea resize handle che vùng đo màu. Keyboard tests kiểm tra target/focus khi mở; token màu được đo riêng.
- Scope axe: full component fixture; header/aside/footer của layout mới. **Không kết luận toàn bộ trang JSX cũ đạt WCAG**, không bỏ qua violation của component mới để lấy kết quả PASS.
- Browser kiểm tra tab/arrow, focus indicator, Escape/focus trap/restore, nút ẩn/hiện password, pagination, toast, reduced motion và màn ngang 667×375. Chưa có kiểm tra screen reader thủ công hoặc audit toàn bộ nghiệp vụ.

## 9. Authentication/RBAC và giới hạn runtime

Unit/integration với API giả lập đã kiểm chứng: login payload và return destination; register payload chuẩn hóa và đi xác minh; session restoration; logout xóa accessToken/refreshToken/user; role STUDENT/MODERATOR/ADMIN đúng guard; LOCKED/SUSPENDED bị chặn; không thêm gate VERIFIED.

Interceptor thật với transport giả lập đã kiểm chứng: ba request 401 dùng một refresh `/auth/refresh`, retry bằng token mới, xoay refresh token; refresh fail reject queue và xóa storage; login/register 401 không tự refresh. Không thay queue/storage/endpoints để làm test đạt.

Browser với fixture đã kiểm chứng session sinh viên PENDING vào profile, bị từ chối /admin và /moderator, logout về /login. Staff fixtures kiểm chứng layout các role được phép.

Probe GET `http://localhost:8080/actuator/health` hết thời gian 3 giây trong môi trường hiện tại. **Chưa chạy E2E tích hợp Backend/MySQL thật; không báo E2E PASS.** Không dùng báo cáo 48/48 cũ làm bằng chứng Đợt 1. Luồng xác minh sinh viên và form logic không đổi, nhưng cần runtime thật ở đợt kế tiếp để kiểm chứng đầy đủ.

## 10. Vấn đề còn tồn tại

1. Auth risk baseline: nhánh thiếu refresh token có thể giữ isRefreshing=true; context và storage có thể khác sau rotate. Chưa sửa, chưa tuyên bố khắc phục. Cần tái hiện riêng trước sửa Auth ở Đợt 2.
2. Email reset delivery, thiếu verification rejectionReason, upload/storage URL, review/invoice ownership liên service vẫn như Đợt 0; không mở rộng Backend.
3. HomePage/AdminDashboard và các trang khung còn dữ liệu/tuyên bố cũ; giữ nguyên file để bảo toàn phạm vi. Không coi chúng là màn nghiệp vụ mới đã nghiệm thu.
4. Audit dependency online báo **8 vấn đề: 5 moderate, 1 high, 2 critical**. Có nhóm nền hiện hữu Vite/esbuild/router và nhóm dev tooling mới Vitest/mocker/vite-node/tinypool. Script dùng vitest run, không mở Vitest UI server; điều này không có nghĩa các advisory đã được khắc phục. Không chạy audit fix --force; các hướng fix được npm đề xuất có nâng major, cần quyết định riêng.
5. Chưa lint, screen reader thực, Backend runtime E2E hoặc kiểm chứng production payment. Type bridge không thay thế migration Auth thực sự. Không coi Đợt 1 là chứng nhận production readiness.

## 11. Git safety và bàn giao

Trạng thái đầu: `.agents/` và sáu tài liệu Đợt 0 untracked từ trước. Bảo toàn toàn bộ; không stage chúng. Mọi thay đổi tracked thuộc frontend/. File mới của đợt này thuộc frontend/, báo cáo này và docs/evidence/batch1/. Node_modules/dist/test-results/tmp được loại theo ignore; không đưa env, secrets, SQL dump hoặc token thật vào thay đổi.

**Chưa commit; không có commit hash mới.** Người dùng có thể review diff và nghiệm thu trước khi quyết định commit. Dừng tại Đợt 1, không chuyển sang Đợt 2.

Nguồn kỹ thuật đã đối chiếu: [Vitest v2 yêu cầu Vite 5+](https://v2.vitest.dev/guide/), [Radix Dialog và keyboard/focus](https://www.radix-ui.com/primitives/docs/components/dialog), [Be Vietnam Pro/Fontsource](https://fontsource.org/fonts/be-vietnam-pro). Kết quả kiểm thử và giới hạn ở trên đến từ workspace hiện tại.

## Phụ lục: đường dẫn thay đổi Đợt 1

| Status | Path |
|---|---|
| A | `docs/FRONTEND_BATCH1_ACCEPTANCE.md` |
| A | `docs/evidence/batch1/README.md` |
| A | `docs/evidence/batch1/accessibility.json` |
| A | `docs/evidence/batch1/admin-1024.png` |
| A | `docs/evidence/batch1/admin-1440.png` |
| A | `docs/evidence/batch1/admin-375.png` |
| A | `docs/evidence/batch1/admin-768.png` |
| A | `docs/evidence/batch1/auth-1024.png` |
| A | `docs/evidence/batch1/auth-1440.png` |
| A | `docs/evidence/batch1/auth-375.png` |
| A | `docs/evidence/batch1/auth-768.png` |
| A | `docs/evidence/batch1/moderator-1024.png` |
| A | `docs/evidence/batch1/moderator-1440.png` |
| A | `docs/evidence/batch1/moderator-375.png` |
| A | `docs/evidence/batch1/moderator-768.png` |
| A | `docs/evidence/batch1/student-1024.png` |
| A | `docs/evidence/batch1/student-1440.png` |
| A | `docs/evidence/batch1/student-375.png` |
| A | `docs/evidence/batch1/student-768.png` |
| A | `docs/evidence/batch1/ui-1024.png` |
| A | `docs/evidence/batch1/ui-1440.png` |
| A | `docs/evidence/batch1/ui-375.png` |
| A | `docs/evidence/batch1/ui-768.png` |
| A | `docs/evidence/batch1/ui-zoom200.png` |
| A | `docs/evidence/batch1/verification.json` |
| A | `frontend/.gitignore` |
| M | `frontend/index.html` |
| M | `frontend/jsconfig.json` |
| M | `frontend/package-lock.json` |
| M | `frontend/package.json` |
| A | `frontend/playwright.config.ts` |
| A | `frontend/public/favicon.svg` |
| A | `frontend/public/fonts/Be-Vietnam-Pro-OFL.txt` |
| D (replaced with TS/TSX) | `frontend/src/components/ui/Badge.jsx` |
| A | `frontend/src/components/ui/Badge.tsx` |
| D (replaced with TS/TSX) | `frontend/src/components/ui/Button.jsx` |
| A | `frontend/src/components/ui/Button.tsx` |
| D (replaced with TS/TSX) | `frontend/src/components/ui/Card.jsx` |
| A | `frontend/src/components/ui/Card.tsx` |
| A | `frontend/src/components/ui/Dialog.tsx` |
| A | `frontend/src/components/ui/Drawer.tsx` |
| A | `frontend/src/components/ui/EmptyState.tsx` |
| A | `frontend/src/components/ui/ErrorState.tsx` |
| A | `frontend/src/components/ui/Field.tsx` |
| D (replaced with TS/TSX) | `frontend/src/components/ui/Input.jsx` |
| A | `frontend/src/components/ui/Input.tsx` |
| A | `frontend/src/components/ui/Pagination.tsx` |
| A | `frontend/src/components/ui/Select.tsx` |
| A | `frontend/src/components/ui/Skeleton.tsx` |
| D (replaced with TS/TSX) | `frontend/src/components/ui/Spinner.jsx` |
| A | `frontend/src/components/ui/Spinner.tsx` |
| A | `frontend/src/components/ui/Table.tsx` |
| A | `frontend/src/components/ui/Tabs.tsx` |
| A | `frontend/src/components/ui/Textarea.tsx` |
| A | `frontend/src/components/ui/Toast.tsx` |
| D (replaced with TS/TSX) | `frontend/src/contexts/ToastContext.jsx` |
| A | `frontend/src/contexts/ToastContext.tsx` |
| A | `frontend/src/hooks/useAuth.d.ts` |
| D (replaced with TS/TSX) | `frontend/src/hooks/useToast.js` |
| A | `frontend/src/hooks/useToast.ts` |
| M | `frontend/src/index.css` |
| D (replaced with TS/TSX) | `frontend/src/layouts/AdminLayout.jsx` |
| A | `frontend/src/layouts/AdminLayout.tsx` |
| D (replaced with TS/TSX) | `frontend/src/layouts/AuthLayout.jsx` |
| A | `frontend/src/layouts/AuthLayout.tsx` |
| A | `frontend/src/layouts/Brand.tsx` |
| D (replaced with TS/TSX) | `frontend/src/layouts/ModeratorLayout.jsx` |
| A | `frontend/src/layouts/ModeratorLayout.tsx` |
| A | `frontend/src/layouts/StaffLayout.tsx` |
| D (replaced with TS/TSX) | `frontend/src/layouts/StudentLayout.jsx` |
| A | `frontend/src/layouts/StudentLayout.tsx` |
| D (replaced with TS/TSX) | `frontend/src/lib/utils.js` |
| A | `frontend/src/lib/utils.ts` |
| A | `frontend/src/test/UiPreview.tsx` |
| A | `frontend/src/test/auth-regression.test.tsx` |
| A | `frontend/src/test/refresh-regression.test.ts` |
| A | `frontend/src/test/setup.ts` |
| A | `frontend/src/test/ui.test.tsx` |
| A | `frontend/src/types/api.ts` |
| A | `frontend/src/types/identity.ts` |
| A | `frontend/src/vite-env.d.ts` |
| M | `frontend/tailwind.config.js` |
| A | `frontend/tests/fixtures/ui.html` |
| A | `frontend/tests/foundation.spec.ts` |
| A | `frontend/tsconfig.browser-tests.json` |
| A | `frontend/tsconfig.json` |
| A | `frontend/tsconfig.node.json` |
| A | `frontend/vitest.config.ts` |
