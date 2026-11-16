# Phân loại Git và phương án commit chờ phê duyệt

Nhánh kiểm tra: `experiment/marketplace-ui`. Working tree chưa sạch; `git diff --cached --stat` rỗng, chưa có thay đổi staged. Không thực hiện reset, stash, clean, stage, commit, checkout hoặc đổi lịch sử trong bước lập kế hoạch này.

**Cập nhật thực thi 16/11/2026:** người dùng đã duyệt hai commit. Commit 1 hoàn tất: `22d10b6b527f4b118bc4a585f6e1f4551eefbcc8`. Regression fixture listings được sửa trước Commit 2: targeted 1/1, browser 31/31, Vitest 29/29, typecheck/build đạt. Chỉ bổ sung sửa fixture trong file foundation.spec.ts vốn đã thuộc whitelist. Giữ nguyên lịch sử bằng chứng. Các phần “chờ phê duyệt” dưới đây là kế hoạch tại thời điểm lập; quyền thực thi mới nhất do người dùng cấp trong cuộc trò chuyện.

## 1. Phân loại theo nguồn thay đổi

| Đợt | File/phạm vi | Ghi chú |
|---|---|---|
| 0 | docs/FRONTEND_DESIGN_SYSTEM.md, FRONTEND_WIREFRAMES.md, FRONTEND_API_CONTRACT_MATRIX.md, FRONTEND_ROUTE_MATRIX.md, FRONTEND_TYPESCRIPT_MIGRATION.md, FRONTEND_BATCH0_ACCEPTANCE.md | Sáu baseline chưa tracked; giữ nội dung lịch sử |
| 1 | frontend/package.json, package-lock.json, jsconfig.json, tsconfig.json, tsconfig.node.json, tsconfig.browser-tests.json, src/vite-env.d.ts | Toolchain, strict TS và scripts; không nâng React/Vite/Tailwind |
| 1 | frontend/src/index.css, tailwind.config.js, index.html, public/favicon.svg, public/fonts/Be-Vietnam-Pro-OFL.txt | Tokens, font license, nhận diện |
| 1 | frontend/src/components/ui/*.tsx | Bộ UI TSX, gồm cả các file thay JSX cũ |
| 1 | frontend/src/contexts/ToastContext.tsx, hooks/useToast.ts, hooks/useAuth.d.ts, lib/utils.ts, types/api.ts, types/identity.ts | Toast, utils và type bridge; không đổi Auth runtime |
| 1 | frontend/src/layouts/AuthLayout.tsx, AdminLayout.tsx, ModeratorLayout.tsx, Brand.tsx, StaffLayout.tsx | Layouts foundation |
| 1 + 2 | frontend/src/layouts/StudentLayout.tsx | Foundation từ Đợt 1, tích hợp SearchBar và landmark ở Đợt 2; không thể tách bằng tên file |
| 1 | frontend/.gitignore, vitest.config.ts, playwright.config.ts | Cấu hình kiểm thử, bỏ qua artifacts |
| 1 | frontend/src/test/setup.ts, UiPreview.tsx, ui.test.tsx, auth-regression.test.tsx, refresh-regression.test.ts | Tests/fixture foundation |
| 1 | frontend/tests/foundation.spec.ts, tests/fixtures/ui.html | Browser tests foundation |
| 1 | docs/FRONTEND_BATCH1_ACCEPTANCE.md, docs/evidence/batch1/ | Báo cáo và bằng chứng lịch sử |
| 2 | frontend/src/routes/AppRoutes.jsx | Chỉ đổi element của `/` và `/listings`; không đổi quyền |
| 2 | frontend/src/api/marketplaceApi.ts | API thật danh mục/tin |
| 2 | frontend/src/components/marketplace/{SearchBar,CategoryNavigation,ProductGrid,ListingFilters,ActiveFilters}.tsx | Components nghiệp vụ |
| 2 | frontend/src/pages/student/{MarketplacePage.tsx,marketplaceQuery.ts} | Home/Discovery và query boundary |
| 2 | frontend/src/test/marketplace-query.test.ts, frontend/tests/marketplace.spec.ts | Kiểm thử Đợt 2 |
| 2 | docs/FRONTEND_BATCH2_ACCEPTANCE.md, FRONTEND_BATCH2_BACKEND_VERIFICATION.md, evidence/batch2/, evidence/batch2-integration/ | Tách mock và Backend thật; giữ nguyên bằng chứng |
| Cập nhật sau nghiệm thu 2 | docs/FRONTEND_KNOWN_ISSUES.md, FRONTEND_GIT_COMMIT_PLAN.md, FRONTEND_BATCH3_PLAN.md; phần cập nhật ở hai báo cáo Đợt 2 | Chỉ tài liệu, Đợt 3 chưa triển khai |
| Chưa gán tự động vào commit | .agents/ (174 file untracked tại lúc kiểm tra), hinh anh/ (40 ảnh tham khảo) | Skill/tooling và tài sản tham khảo; cần duyệt nguồn, quyền phân phối và phạm vi trước đưa vào Git |

Git đang đánh dấu D cho 12 module JSX/JS cũ: UI Badge/Button/Card/Input/Spinner; ToastContext; useToast; AuthLayout/AdminLayout/ModeratorLayout/StudentLayout; lib/utils. Các bản TSX/TS tương ứng đang untracked. Đây là migration Đợt 1; phải stage cả bản thay thế và xóa bản cũ cùng commit, không commit riêng phần xóa. Các glob trong bảng chỉ mô tả, **không phải lệnh git add được chạy**.

AuthContext.jsx, ProtectedRoute.jsx, authApi.js, studentApi.js, client.js, các trang Auth và Backend/SQL không có thay đổi thuộc công việc này. HomePage.jsx cũ được giữ nguyên; không stage/xóa để dọn dẹp.

## 2. Phương án khuyến nghị — hai commit theo trạng thái hiện tại

Chỉ thực hiện khi người dùng xác nhận phương án và phạm vi file:

1. `docs(frontend): record batch 0 design and contract baseline`: chỉ sáu tài liệu Đợt 0 được liệt kê phía trên.
2. `feat(frontend): add foundation and marketplace discovery (batches 1-2)`: toàn bộ whitelist frontend Đợt 1–2, migrations theo cặp, báo cáo Đợt 1–2, bằng chứng được duyệt và ba tài liệu quản lý/kế hoạch mới. Nội dung commit phải ghi nghiệm thu có điều kiện và lỗi LISTING-RBAC-001 còn mở.

Lý do gộp mã Đợt 1–2: working tree hiện là trạng thái đã kiểm thử tích hợp. Nếu stage StudentLayout hiện tại vào commit foundation nhưng bỏ SearchBar/Marketplace của Đợt 2, commit trung gian sẽ có import thiếu. Gộp tránh tạo một commit trung gian không build được và không cần ghi đè file để dựng lại lịch sử. Tài liệu vẫn phân biệt nguồn thay đổi từng đợt.

Nếu muốn tách riêng commit Đợt 1 và Đợt 2, phương án thay thế là dựng snapshot trong worktree/nhánh cô lập từ checkpoint `tmp/batch2-checkpoint`, kiểm tra hash và đầy đủ file, kiểm thử từng snapshot. Không chép bản cũ đè working tree chính, không dùng stash/reset. Cách này nhiều bước và chỉ được làm sau khi người dùng duyệt cụ thể; không mặc định checkpoint là Git commit hoặc đã đủ để tái dựng mà chưa đối chiếu.

## 3. Các bước an toàn trước khi commit được phép

- Kiểm tra lại branch, HEAD, status và staged diff; nếu xuất hiện thay đổi mới ngoài inventory, dừng phân loại lại phần mới, không ghi đè.
- Chụp manifest SHA-256 và sao lưu nội dung file cần thiết ở vị trí được duyệt; checkpoint hiện có là bản sao cục bộ ignored, chưa bảo vệ bằng remote Git.
- Lập whitelist từng đường dẫn thực; không dùng `git add .`, `git add -A` ở root hoặc stage cả .agents/hinh anh/frontend mà chưa rà từng file.
- Rà secrets/PII và quyền phân phối trong ảnh/JSON/assets. Không stage .env, session tokens, password, logs, SQL dump, tmp, node_modules, target, dist hoặc test-results.
- Trước commit 2: typecheck/build và tests phù hợp trên nội dung sẽ commit. Chạy browser tests có thể ghi đè evidence cũ; khi kiểm tra lại phải dùng bản sao/worktree và thư mục output mới, giữ nguyên 52 file bằng chứng hiện có. Kết quả lịch sử không được viết lại để mang ngày mới.
- Kiểm tra `git diff --cached --check`, danh sách staged và nội dung diff; xác nhận các file không thuộc whitelist chưa được stage. Kiểm tra diff thường không bao phủ file untracked.
- Commit đúng phạm vi được duyệt, ghi hash rồi kiểm tra status còn lại; không xóa phần chưa commit và không tự push.

Không cần sửa .gitignore hoặc đường dẫn runtime chỉ để commit. Cảnh báo LF/CRLF hiện hữu không phải lý do để normalize toàn dự án.

## 4. Quyết định đang chờ

Người dùng cần xác nhận: dùng hai commit khuyến nghị hay tách snapshot cô lập; có đưa bộ skill/ảnh tham khảo vào commit riêng hay tiếp tục để ngoài whitelist. Chưa có phép stage hoặc commit từ yêu cầu cập nhật tài liệu này.
