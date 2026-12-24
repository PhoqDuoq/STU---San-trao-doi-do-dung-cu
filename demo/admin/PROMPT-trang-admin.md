Làm lại giao diện trang Quản trị (`/admin`) của app thật cho giống bản demo, chạy bằng dữ liệu thật, kể cả animation. Được sửa backend ở những chỗ ghi bên dưới.

Làm prompt này **trước** `demo/moderator/PROMPT-trang-moderator.md`: trang kiểm duyệt dùng lại khung, bảng và biểu đồ làm ở đây.

## Tham chiếu
- Demo: mở `demo/admin/index.html`. Các màn: `#overview`, `#users`, `#staff`, `#listings`, `#categories`, `#packages`, `#invoices`, `#cleanup`, `#logs`.
  - Khung, bảng, hộp thoại, animation: `demo/admin/styles.css` (nút, tab, popover lấy từ `demo/marketplace/styles.css`).
  - Ô số liệu, biểu đồ cột, thanh tiến độ, hiệu ứng vào trang: `demo/admin/charts.js`.
  - Nội dung từng màn: `SCREENS` và `ACTIONS` trong `demo/admin/app.js`.
- App thật: `frontend-rebuild/src/features/admin/`
  - `AdminDashboard.tsx` (khung, menu, `?tab=`), `adminUi.tsx` (nút, bảng, hộp thoại dùng chung), `admin.css`, `useAdminData.ts` (gọi API), `adminPrefs.ts` (tuỳ biến), `panels/*.tsx`.
- Dữ liệu trong demo là mẫu. **Không chép số liệu mẫu vào app.**
- Chữ mới đi qua `t(...)` và thêm vào `src/locales/vi.json`, như các khoá `adminUI.*` đang có.

## Giữ nguyên
- Mọi lời gọi API, kiểm tra quyền, hộp thoại và luồng lỗi đang chạy. Đây là đổi giao diện và bổ sung màn còn thiếu, không viết lại.
- `CleanupPanel` thật đầy đủ hơn demo (lịch tự động theo tháng, ngày, giờ). Chỉ đổi kiểu dáng, không cắt chức năng theo demo.
- Màn Ngôn ngữ và Giao diện (`AppearancePanel`) không có trong demo: giữ lại, đổi kiểu cho khớp.
- Tiền tố class `adm-`. Chép giá trị CSS từ demo sang, **không** chép tên class `.card`, `.btn`, `.d-*`, `.a-*` vì trùng với CSS trang mua sắm.
- Không thêm thư viện biểu đồ. Demo chỉ dùng SVG và CSS.

## Frontend

### 1. Khung
- Menu trái trắng cao hết màn hình, nền xám nhạt, tên màn là `<h1>` ở thanh trên, theo `.d-app`, `.d-side`, `.d-top`.
- Dùng logo thật `public/logo-header.png` thay ô chữ "S". Khi menu thu gọn thì hiện dấu nhỏ.
- Đổi font Fira Sans sang Be Vietnam Pro (đã có sẵn trong app). Bỏ các dòng `@fontsource/fira-*` trong `AdminDashboard.tsx`, và gỡ gói khỏi `package.json` nếu không còn chỗ nào dùng.
- Menu gồm: Tổng quan · Người dùng, Kiểm duyệt viên, Tin đăng, Danh mục · Gói đẩy tin, Hoá đơn · Nhật ký, Dọn dẹp dữ liệu, Ngôn ngữ, Giao diện.
- Thêm khoá `staff`, `listings`, `packages` vào `AdminSectionKey` và `SECTIONS`. Giữ khoá `billing` cho Hoá đơn để đường dẫn và tuỳ biến cũ không hỏng. `parsePrefs` đã tự bổ sung mục mới; thêm test cho việc này.
- Ô tìm nhanh ở thanh trên: gợi ý người dùng, tin đăng, hoá đơn; bấm vào thì mở đúng màn với từ khoá đó.

### 2. Tổng quan
Bố cục `.d-grid`, bộ lọc 7, 14, 30 ngày (mặc định 14).

| Ô | Nguồn | Bấm vào mở |
|---|---|---|
| Người dùng hoạt động / tổng | `users` | Người dùng, tab Hoạt động |
| Tin đang hiển thị / tổng | API thống kê tin (Backend 1) | Tin đăng, tab Đang hiển thị |
| Hoá đơn đã trả / tổng, trong N ngày | `invoices` | Hoá đơn, tab Đã thanh toán, N ngày |
| Doanh thu | hoá đơn `PAID`, tính theo `paidAt` | như trên |
| Lượt mua gói | số hoá đơn `PAID` | Gói đẩy tin |
| Trung bình/hoá đơn | doanh thu chia số hoá đơn | Hoá đơn, tab Đã thanh toán, N ngày |

- Bộ lọc của màn đích nằm trên URL, ví dụ `?tab=billing&status=PAID&days=14`, để nút Back và tải lại trang vẫn đúng. **Số dòng mở ra phải bằng số trên ô** (demo chưa làm được điều này).
- Các khối còn lại: biểu đồ doanh thu theo ngày, danh mục ít và nhiều tin nhất, người bán đăng nhiều nhất, kiểm duyệt viên xử lý nhiều nhất, hàng chờ kiểm duyệt, hoạt động gần đây.
- `useAdminData` đang tải tối đa 500 hoá đơn rồi tính ở trình duyệt. Giữ cách này, ghi chú `shortcut:` là quá 500 hoá đơn trong kỳ thì số sẽ thiếu và cần API thống kê riêng.
- API nào lỗi thì **chỉ khối đó** báo lỗi kèm nút Thử lại. Không hiện số 0 thay cho lỗi.

### 3. Các màn khác
- **Người dùng**: bảng như demo. Số tin lấy từ API thống kê. Tài khoản `DELETED` ghi "Tự ngừng dùng" và chỉ có nút Chi tiết. Khoá: chọn khoá tạm hay vĩnh viễn, bắt buộc nhập lý do (gửi `reason`, `permanent`).
- **Kiểm duyệt viên** (tách từ `UsersPanel`): danh sách `GET /api/v1/users/admin/staff`, chỉ lấy vai trò `MODERATOR`; tạo tài khoản bằng form đang có.
  - Công tắc gọi `PATCH /api/v1/users/admin/{id}/status`. Backend **khoá cả tài khoản** chứ không chỉ gỡ quyền, nên phải hỏi xác nhận và ghi rõ "Người này sẽ không đăng nhập được".
  - "Việc đã xử lý" và "Hoạt động gần nhất" lấy từ hai API thống kê. Không có dữ liệu thì ghi "Chưa có".
- **Tin đăng** (mới): tab trạng thái, tìm theo tiêu đề hoặc mô tả, lọc danh mục, phân trang ở server. Lượt xem lấy từ `GET /api/v1/interactions/listing-stats?ids=` cho đúng các tin đang hiện. Nút Gỡ tin gọi `PATCH /api/v1/listings/{id}/moderate` với `REJECTED` và lý do bắt buộc.
- **Danh mục, Gói đẩy tin, Hoá đơn, Nhật ký**: đổi kiểu theo demo. Danh mục con nằm ngay dưới danh mục cha. Gói đẩy tin tách khỏi tab trong `BillingPanel`.
- **Hoá đơn, Nhật ký**: hiện tên người thay cho `#id` bằng cách tra trong `users`; không tìm thấy thì mới hiện `#id`.
- **Nhật ký** gộp ba nguồn: tài khoản (identity), kiểm duyệt (moderation), duyệt tin (Backend 2). Tên hành động viết bằng tiếng Việt, không hiện mã như `RESOLVE_REPORT`.

### 4. Bảng
- Nút trong một cột rộng bằng nhau, tối thiểu 88px, kể cả "Khoá" và "Mở khoá", "Trước" và "Sau". Dòng thiếu một nút thì chừa chỗ trống để không lệch cột.
- Bảng rộng hơn khung thì cột nút ghim bên phải. Dưới 860px chuyển thành thẻ như demo.

### 5. Animation (theo `enter()` trong `charts.js` và `.d-in` trong CSS)
- Khi mở Tổng quan hoặc đổi số ngày: ô trượt lên lần lượt (cách nhau 0,05 giây), số chạy từ 0 lên trong 0,7 giây, đường biểu đồ vẽ từ trái sang, cột mọc từ dưới, thanh tiến độ chạy từ trái.
- **Không chạy lại** khi dữ liệu tự đồng bộ hoặc component vẽ lại.
- Rê chuột vào ô: nổi lên 3px, viền xanh, hiện mũi tên, đường biểu đồ đậm hơn. Bấm: thu còn 97%.
- Số cuối phải đúng tuyệt đối. Trình đọc màn hình chỉ đọc số cuối, không đọc số đang chạy.
- `prefers-reduced-motion: reduce` thì tắt hết, hiện số cuối ngay.

## Backend

1. **listing-service: thống kê tin** `GET /api/v1/listings/admin/stats?days=14` (`ADMIN`, `MODERATOR`; `days` chỉ nhận 7, 14, 30):
   - `byStatus`: số tin theo trạng thái.
   - `byCategory`: số tin `PUBLISHED` theo danh mục, tính cả danh mục con vào cha.
   - `bySeller`: số tin theo người bán.
   - `daily`: mỗi ngày bao nhiêu tin được duyệt, bao nhiêu bị từ chối; ngày không có vẫn trả 0.
   - `byModerator`: số tin đã xét và lần xét gần nhất của từng người.
   - `approvalByCategory`: số duyệt và số từ chối theo danh mục (trang kiểm duyệt dùng).
   - Ba mục cuối tính từ `ListingStatusHistory` với `fromStatus = PENDING_REVIEW` và `toStatus` là `PUBLISHED` hoặc `REJECTED`. Dùng `GROUP BY`, không tải hết tin về để đếm.
2. **listing-service: nhật ký duyệt tin** `GET /api/v1/listings/admin/moderation-logs?page=&size=`: đọc `ListingStatusHistory` do nhân sự tạo (duyệt, từ chối, gỡ), mới nhất trước, kèm tiêu đề tin. Lý do: `moderateListing` chỉ ghi vào bảng này, không ghi vào nhật ký của moderation-service, nên hiện nhật ký thiếu toàn bộ việc duyệt tin.
3. **listing-service: xem mọi trạng thái**. `searchListings` không có `status` thì luôn chỉ trả `PUBLISHED`, kể cả với admin, nên tab "Tất cả" và tổng số tin hiện bị sai. Thêm tham số `allStatuses=true` chỉ có tác dụng với nhân sự. **Không đổi mặc định**, vì trang mua sắm dùng chung API này.
4. **moderation-service: thống kê báo cáo** `GET /api/v1/moderation/reports/stats?days=14` (`ADMIN`, `MODERATOR`): số báo cáo theo trạng thái, số đã xong mỗi ngày (theo `resolvedAt`), số đã xong và lần gần nhất theo `assignedModeratorId`.
5. **listing-service: chặn chuyển trạng thái sai**. `moderateListing` hiện nhận từ mọi trạng thái, nên có thể đưa tin đã bán về "đang hiển thị", hoặc hai người duyệt đè lên nhau.
   - `PUBLISHED` chỉ từ `PENDING_REVIEW`.
   - `REJECTED` từ `PENDING_REVIEW`, `PUBLISHED`, `HIDDEN`; tin đã `REJECTED` thì trả thành công mà không ghi thêm lịch sử, vì `ReportService` cũng gọi API này khi gỡ nội dung.
   - Còn lại trả 409 với câu tiếng Việt. Tìm mọi nơi gọi `/moderate` trước khi sửa.
6. Khai báo quyền `ADMIN`, `MODERATOR` cho `/api/v1/listings/admin/**` trong `SecurityConfig` của listing-service, như `/api/v1/listings/pending` đang làm. Khách chưa đăng nhập bị 401.
7. Gateway đã có sẵn các đường dẫn trên, **không sửa gateway**. Không đổi cấu trúc bảng nào.

## Kiểm tra
- Backend: test cho từng API mới (người dùng thường bị 403, `days` lạ bị 400, ngày trống trả 0, danh mục con cộng vào cha) và cho quy tắc ở mục 5. `mvn test` ở `listing-service` và `moderation-service` phải qua.
- Frontend: `npm run typecheck`, `npm test`, `npm run build` qua. Sửa `AdminDashboard.test.tsx` theo giao diện mới, không xoá test để cho qua. Thêm test:
  - Bấm từng ô mở đúng màn và đúng bộ lọc; số dòng bằng số trên ô.
  - Một API lỗi thì chỉ khối đó báo lỗi.
  - Bản tuỳ biến cũ không có `staff`, `listings`, `packages` vẫn mở được.
- Chạy thật với tài khoản admin: khoá và mở khoá một tài khoản thử, gỡ một tin thử, xem cả hai việc có trong Nhật ký.
- Mở demo và app cạnh nhau ở 1440, 1240, 1024 và 375px, cả nền sáng và tối. Liệt kê chỗ còn khác. Không tràn ngang, không lỗi console, dùng được bằng bàn phím.

## Không làm
Không thêm chức năng ngoài danh sách trên, không sửa trang mua sắm, không commit khi chưa được yêu cầu. Cuối cùng ghi rõ phần chưa làm hoặc chưa kiểm tra.
