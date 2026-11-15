# STU Marketplace — Design System, baseline Đợt 0

Ngày: 15/11/2026. Trạng thái: đề xuất để nghiệm thu; chưa áp dụng vào React/CSS.

## 1. Phạm vi và phương pháp

Đọc và áp dụng đồng thời `.agents/skills/frontend-design/SKILL.md` và `.agents/skills/ui-ux-pro-max/SKILL.md`. Skill thứ nhất định hướng hình ảnh theo đời sống sinh viên, bố cục và nội dung; skill thứ hai hỗ trợ token, responsive, accessibility. Đã chạy CLI cục bộ, không dùng `--persist`, với các truy vấn:

```text
student secondhand marketplace trustworthy --design-system
error summary validation --domain ux
routing forms --stack react
```

Kết quả marketplace/search-first và hướng dẫn error summary phù hợp web. Kết quả stack mang nhãn React 19.2.x nên không coi là yêu cầu nâng cấp hoặc thay React Hook Form đang hoạt động trên React 18. Không lấy nguyên palette/font tự động: giữ xanh STU/cam đã được duyệt, chọn typography tiếng Việt. Đây là quyết định thiết kế cho dự án, không phải cam kết phiên bản/thư viện mới.

## 2. Định hướng

**Chợ đồ dùng sinh viên STU: tìm đúng đồ, biết tình trạng, hẹn giao tại trường.** Điểm nhận diện nằm ở tìm kiếm, ảnh đồ dùng học tập, trạng thái đồ và thông tin hẹn gặp STU. Không dùng KPI, biểu đồ tăng trưởng hay hero quảng cáo lớn cho khu vực sinh viên.

- Nội dung căn trái; tiêu đề rõ nghĩa, sentence case; giá nổi bật bằng cỡ/weight thay vì chỉ màu.
- Trang chủ: tìm kiếm → danh mục thật → tin đang công khai → hướng dẫn hẹn gặp.
- Ảnh sản phẩm là trọng tâm; không gradient trang trí, không tự chạy carousel, không gắn badge xác minh từ dữ liệu suy đoán.
- Admin/Moderator ưu tiên hàng đợi và tác vụ thực tế. Không tạo KPI, doanh thu, trạng thái dịch vụ giả.
- Light theme là phạm vi baseline. Dark theme chưa được nghiệm thu; không đảo màu tự động.

## 3. Color tokens

Ba lớp: primitive (`blue-700`) → semantic (`action-primary`) → component (`button-primary-bg`). Component không tự đặt hex ngoài token. Giá trị dưới đây là đặc tả, chưa phải CSS đã triển khai.

| Primitive | Hex | Vai trò |
|---|---|---|
| STU blue | `#0056B3` | Hành động chính, link, focus |
| STU blue strong | `#003D82` | Hover/pressed chính |
| STU orange | `#C2410C` | Đăng tin, accent có chủ đích |
| STU orange strong | `#9A3412` | Hover accent |
| Canvas | `#F8FAFC` | Nền trang |
| Paper | `#FFFFFF` | Surface, chữ trên nút đặc |
| Ink | `#0F172A` | Chữ chính |
| Slate | `#475569` | Chữ phụ |
| Line | `#CBD5E1` | Phân cách trang trí |
| Control line | `#64748B` | Biên control cần nhận biết |

| Semantic token | Giá trị | Quy tắc |
|---|---|---|
| `bg-canvas`, `bg-surface` | Canvas, Paper | Nền trang / nội dung |
| `text-primary`, `text-secondary` | Ink, Slate | Chữ trên nền sáng |
| `action-primary`, `action-primary-hover`, `on-primary` | STU blue, STU blue strong, Paper | Button chính |
| `action-accent`, `action-accent-hover`, `on-accent` | STU orange, STU orange strong, Paper | Đăng tin; mỗi vùng một hành động nổi bật |
| `link`, `focus-ring` | STU blue | Link có underline trong đoạn văn |
| `border-subtle`, `border-control` | Line, Control line | Không dùng Line làm dấu hiệu duy nhất của input |
| `info-fg`, `info-bg` | `#0056B3`, `#EFF6FF` | Thông tin, chờ xử lý |
| `success-fg`, `success-bg` | `#166534`, `#F0FDF4` | Đã xác minh / hoàn tất |
| `warning-fg`, `warning-bg` | `#92400E`, `#FFFBEB` | Cần chú ý |
| `danger-fg`, `danger-bg` | `#B91C1C`, `#FEF2F2` | Lỗi, từ chối, tác vụ nguy hiểm |
| `disabled-fg`, `disabled-bg` | `#475569`, `#E2E8F0` | Kèm thuộc tính disabled; không chỉ giảm opacity |
| `overlay` | `rgba(15,23,42,.48)` | Scrim dialog; phải đo lại trên giao diện thực |

Component mapping: button primary dùng `action-primary/on-primary`, input dùng `bg-surface/text-primary/border-control/focus-ring`, badge dùng cặp semantic theo trạng thái. Hover không đổi kích thước/bố cục.

### Đo tương phản

Các tỷ lệ đo bằng công thức luminance sRGB `(L sáng + .05)/(L tối + .05)`, làm tròn 2 chữ số; kết quả cụ thể ở bảng bên dưới được tính lại từ hex trong kiểm tra Đợt 0. Ngưỡng thiết kế: chữ thường ≥4.5:1; chữ lớn và dấu hiệu control quan trọng ≥3:1. Đây là kiểm tra token, chưa chứng nhận giao diện hoàn chỉnh đạt WCAG.

| Cặp token | Foreground / background | Tỷ lệ | Kết quả |
|---|---|---|---|
| text-primary / surface | `#0F172A` / `#FFFFFF` | 17.85:1 | PASS normal text >=4.5:1 |
| text-secondary / canvas | `#475569` / `#F8FAFC` | 7.24:1 | PASS normal text >=4.5:1 |
| on-primary / primary | `#FFFFFF` / `#0056B3` | 7.04:1 | PASS normal text >=4.5:1 |
| on-primary / primary-hover | `#FFFFFF` / `#003D82` | 10.55:1 | PASS normal text >=4.5:1 |
| on-accent / accent | `#FFFFFF` / `#C2410C` | 5.18:1 | PASS normal text >=4.5:1 |
| on-accent / accent-hover | `#FFFFFF` / `#9A3412` | 7.31:1 | PASS normal text >=4.5:1 |
| info-fg / info-bg | `#0056B3` / `#EFF6FF` | 6.47:1 | PASS normal text >=4.5:1 |
| success-fg / success-bg | `#166534` / `#F0FDF4` | 6.81:1 | PASS normal text >=4.5:1 |
| warning-fg / warning-bg | `#92400E` / `#FFFBEB` | 6.84:1 | PASS normal text >=4.5:1 |
| danger-fg / danger-bg | `#B91C1C` / `#FEF2F2` | 5.91:1 | PASS normal text >=4.5:1 |
| disabled-fg / disabled-bg | `#475569` / `#E2E8F0` | 6.15:1 | PASS normal text >=4.5:1 |
| border-control / surface | `#64748B` / `#FFFFFF` | 4.76:1 | PASS normal text >=4.5:1 |
| focus-ring / canvas | `#0056B3` / `#F8FAFC` | 6.73:1 | PASS normal text >=4.5:1 |
| border-subtle / surface (decorative) | `#CBD5E1` / `#FFFFFF` | 1.48:1 | Decorative only; FAIL text/control |


`#CBD5E1` chỉ dùng divider trang trí, không đủ thay biên control. Focus 2px xanh, offset trắng 2px; kiểm tra cả trên nút xanh/cam. Chưa đo overlay tổng hợp, ảnh nền, font render, keyboard hoặc screen reader vì chưa có giao diện mới.

## 4. Typography tiếng Việt

- Đề xuất **Be Vietnam Pro** cho heading và body; fallback `system-ui, "Segoe UI", sans-serif`. Chưa tải/cài font; khi triển khai kiểm tra license, file có bộ ký tự Vietnamese và chính sách self-host.
- Body 16px/24px, regular 400; label 14px/20px, medium 500; subtitle 20px/28px, 600; h2 24px/32px, 600; h1 mobile 28px/36px, desktop 40px/48px, 700.
- Giá card 20px/28px, 700; giá chi tiết 28px/36px. Số tiền dùng `Intl.NumberFormat('vi-VN')`, tabular figures khi cần so sánh.
- 12px/18px chỉ cho metadata không thiết yếu. Input trên mobile 16px. Đoạn dài tối đa 65–75 ký tự/dòng.
- Chuỗi QA: “Đổi giáo trình Giải tích — Nguyễn Thị Ánh, đồ dùng đã qua sử dụng, 125.000 ₫”; kiểm tra dấu kép, chữ đậm, xuống dòng và fallback.

## 5. Spacing, grid và responsive

| Token | Giá trị CSS px | Dùng |
|---|---|---|
| Space | 4 / 8 / 12 / 16 / 24 / 32 / 48 / 64 | icon gap / control gap / padding / section |
| Radius | 8 / 12 / 16 / 9999 | control / card / dialog / avatar-chip |
| Icon | 16 / 20 / 24 | inline / control / navigation; Lucide thống nhất stroke |
| Control height | 44 mặc định, 48 CTA lớn | Web cảm ứng; icon nhỏ vẫn có hit area 44×44 CSS px |
| Container | max-width 1280px | Căn giữa; nội dung căn trái |
| Gutters | 16 mobile, 24 tablet, 32 desktop | Không cuộn ngang toàn trang |
| Z-index | 0 / 10 / 20 / 40 / 50 / 60 | content / sticky / menu / scrim / dialog / toast |

Breakpoint dự kiến giữ hệ Tailwind 3: base <640; sm 640; md 768; lg 1024; xl 1280; 2xl 1536. Viewport QA: 375, 768, 1024, 1440px và mobile ngang; 320px/zoom kiểm tra reflow. Không nhầm viewport QA với breakpoint cấu hình.

- Desktop: grid 12 cột, gap 24px; listing sidebar 3 cột + kết quả 9 cột, 3 card mỗi hàng.
- Tablet: 8 cột, gap 16–24px; bộ lọc drawer; 2–3 card tùy chiều rộng thực tế.
- Mobile: 4 cột, gap 12–16px; listing 2 card/hàng chỉ khi title/giá đọc đủ, xuống 1 cột khi phóng chữ/màn hẹp. Form và detail một cột.
- Ảnh card tỷ lệ 4:3, detail giới hạn khung; giữ kích thước trước khi tải, `object-fit: contain` cho ảnh cần xem toàn bộ. Ảnh thiếu có placeholder trung tính ghi “Chưa có ảnh”.
- Sticky CTA phải chừa vùng nội dung và safe-area; focus không bị che. Không dùng sidebar dashboard ở khu vực khám phá đồ.

## 6. Component inventory

| Nhóm | Thành phần | Trạng thái/tiêu chí |
|---|---|---|
| Nền hiện có | Button, Input, Card, Badge, Spinner, Toast | Bảo toàn public props/hành vi khi chuyển đổi; thêm kiểu ở đợt sau |
| Form | Select, Textarea, FieldHint, FieldError, ErrorSummary, RadioGroup | label, required, disabled, readonly, invalid, pending; lỗi server vẫn giữ input |
| Điều hướng | StudentHeader, StaffSidebar, Breadcrumb, Tabs, Pagination | active, keyboard, URL/back; không lồng link và button |
| Overlay | Dialog, ConfirmDialog, FilterDrawer, Menu | focus trap, Escape, khôi phục focus, accessible name |
| Async | Skeleton, EmptyState, ErrorState, InlineStatus | Phân biệt rỗng/lỗi/không quyền/mất kết nối; có thử lại |
| Marketplace | ListingCard, Gallery, Price, ConditionBadge, SellerSummary | Giá, trạng thái, ảnh; badge xác minh chỉ từ profile công khai |
| Giao dịch | StatusTimeline, MeetupForm, ConfirmationPanel | Không chỉ dùng màu, thao tác theo trạng thái API |
| Staff | DataTable, QueueFilters, ReviewDialog, AuditList | caption, headers, sort khả dụng theo API, phân trang; mobile có nhãn đầy đủ |

Button: primary/secondary/outline/ghost/danger/accent, sizes 44/48; pending ngăn gửi trùng. Không dùng accent cho mọi nút. Badge phân biệt `verificationStatus=VERIFIED` của tài khoản với `status=APPROVED` của hồ sơ xác minh.

## 7. Accessibility và nội dung

- Mục tiêu WCAG 2.2 AA, cần kiểm tra thực tế ở các đợt triển khai. Dùng semantic HTML, skip link, một h1 chính, focus theo thứ tự đọc.
- Form có label thật; `aria-invalid`, `aria-describedby`; sau submit lỗi nhiều trường, focus error summary có link tới input; giữ lỗi inline. Không thay validation bằng toast.
- Dialog có tên, focus trap/restore, nút đóng; thay `window.prompt` khi được phép sửa UI.
- Icon trang trí `aria-hidden`; nút icon có tên và trạng thái. Badge trạng thái gồm chữ; toast dùng live region không cướp focus.
- Cho phép paste/autofill/password manager trong Auth. Không sửa quy tắc mật khẩu hay cách lưu token trong đợt thiết kế.
- Ảnh có alt theo đồ dùng; nội dung người dùng, URL dài được wrap, không phá grid.
- Reduced motion tắt hiệu ứng không thiết yếu. Motion token dự kiến feedback 120ms, menu 160ms, dialog 200ms, dùng opacity/transform; không gây chờ thao tác.
- Lỗi cụ thể kèm cách phục hồi: “Không tải được tin đăng. Thử lại”; empty: “Chưa có tin phù hợp. Xóa bớt bộ lọc”. Không tự khẳng định “đã xác minh”, “đã thanh toán” khi API chưa xác nhận.

## 8. Kiểm tra tính phù hợp trước triển khai

Đã bỏ phương án hero/KPI và card dashboard đồng loạt cho sinh viên. Giữ tìm kiếm + lưới đồ dùng, ảnh/giá/tình trạng làm trọng tâm; chỉ staff dùng bảng/hàng đợi. Màu cam chỉ dành điểm nhấn, tránh cạnh tranh với ảnh tin đăng. Các wireframe ở [FRONTEND_WIREFRAMES.md](FRONTEND_WIREFRAMES.md) phản ánh giới hạn API.

Đợt 1 phải trình bày component states và kiểm tra tương phản/focus trên bản render. Không coi baseline này là phê duyệt tự động cho Đợt 1.
