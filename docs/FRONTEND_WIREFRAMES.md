# STU Marketplace — Wireframe Desktop/Mobile, Đợt 0

Ngày: 15/11/2026. Wireframe cấu trúc để nghiệm thu, chưa phải giao diện React hoặc dữ liệu thật. `[Ảnh]`, `[Tin API]`, `[Hồ sơ API]` là vùng dữ liệu, không phải bản ghi mẫu mới. Desktop tham chiếu 1440px; mobile 375px. Token ở [Design System](FRONTEND_DESIGN_SYSTEM.md), quyền ở [Route Matrix](FRONTEND_ROUTE_MATRIX.md).

## 1. Homepage

Desktop:

```text
┌─────────────────────────────────────────────────────────────────────┐
│ STU Marketplace   [Tìm đồ dùng…                 Tìm]  [Đăng tin] Tôi │
├─────────────────────────────────────────────────────────────────────┤
│ Đồ dùng cho kỳ học tiếp theo                                         │
│ Tìm giáo trình, thiết bị và đồ dùng từ cộng đồng STU.                  │
│ [Danh mục API] [Danh mục API] [Xem tất cả]                             │
├─────────────────────────────────────────────────────────────────────┤
│ Tin mới đăng                                        [Xem tất cả]     │
│ [Ảnh 4:3]       [Ảnh 4:3]       [Ảnh 4:3]       [Ảnh 4:3]           │
│ [Tên tin API]   [Tên tin API]   [Tên tin API]   [Tên tin API]         │
│ [Giá] [Độ mới]  [Giá] [Độ mới]  [Giá] [Độ mới]  [Giá] [Độ mới]       │
├─────────────────────────────────────────────────────────────────────┤
│ Hẹn gặp tại STU: chọn điểm hẹn → kiểm tra đồ → xác nhận bàn giao       │
│ Hướng dẫn an toàn / Quy định / Liên hệ                                │
└─────────────────────────────────────────────────────────────────────┘
```

Mobile:

```text
┌──────────────────────────────┐
│ STU Marketplace  [Đăng tin] Tôi│
│ [Tìm đồ dùng…           Tìm] │
│ Đồ dùng cho kỳ học tiếp theo │
│ [Danh mục] [Danh mục]        │
│ [Danh mục] [Xem tất cả]      │
│ Tin mới đăng   [Xem tất cả]  │
│ [Ảnh]        [Ảnh]          │
│ [Tên/giá]    [Tên/giá]      │
│ [Tình trạng] [Tình trạng]   │
│ Hướng dẫn hẹn gặp tại STU    │
│ [Khám phá] [Tin nhắn] [Tôi] │
└──────────────────────────────┘
```

Nguồn: GET categories và listings công khai. Không KPI, không carousel tự chạy; không “dành riêng cho bạn” khi chưa có API gợi ý. Mobile nav là đề xuất điều hướng các route dự kiến, chưa đổi nav hiện tại. Anonymous vào tin nhắn được dẫn tới login, không hiện số unread giả.

## 2. Product Listing — danh sách tin đăng

Desktop:

```text
┌─ Header + tìm kiếm + đăng tin ───────────────────────────────────────┐
│ Trang chủ / Tin đăng                                                │
│ Kết quả tìm đồ dùng                         [Sắp xếp ▼]              │
├─────────────────┬───────────────────────────────────────────────────┤
│ Bộ lọc          │ [Bộ lọc đang áp dụng ×] [Xóa bộ lọc]               │
│ Danh mục        │ [Ảnh]          [Ảnh]          [Ảnh]                │
│ [Chọn ▼]        │ [Tên/giá]      [Tên/giá]      [Tên/giá]            │
│ Giá từ / đến    │ [Tình trạng]   [Tình trạng]   [Tình trạng]         │
│ Tình trạng      │                                                   │
│ [Áp dụng]       │ [Ảnh]          [Ảnh]          [Ảnh]                │
│ [Xóa bộ lọc]    │ [Tên/giá]      [Tên/giá]      [Tên/giá]            │
│                 │ [Trước] [Trang API + 1] [Sau]                      │
└─────────────────┴───────────────────────────────────────────────────┘
```

Mobile:

```text
┌──────────────────────────────┐
│ STU   [Tìm đồ dùng…     Tìm] │
│ Tin đăng                    │
│ [Bộ lọc]       [Sắp xếp ▼]   │
│ [Danh mục ×] [Khoảng giá ×]  │
│ [Ảnh]        [Ảnh]          │
│ [Tên/giá]    [Tên/giá]      │
│ [Tình trạng] [Tình trạng]   │
│ [Trước] [Trang] [Sau]       │
├── Drawer khi mở Bộ lọc ─────┤
│ Bộ lọc                [Đóng]│
│ Danh mục / Giá / Tình trạng │
│ [Xóa bộ lọc]     [Áp dụng]  │
└──────────────────────────────┘
```

Query URL: keyword, categoryId, minPrice, maxPrice, **condition**, page, size, sortBy, sortDir. Page API bắt đầu 0; UI hiển thị 1. Không cho sinh viên dùng status để tìm tin chưa công khai. Back giữ query/scroll; hủy response cũ khi đổi bộ lọc. Số kết quả lấy totalElements, không suy từ độ dài trang.

## 3. Product Detail

Desktop:

```text
┌─ Header ────────────────────────────────────────────────────────────┐
│ Trang chủ / Danh mục / Tên tin                                      │
├────────────────────────────────┬────────────────────────────────────┤
│ [Ảnh lớn, xem toàn bộ đồ dùng]  │ [Tiêu đề API]                      │
│                                │ [Giá] [Tình trạng / % nếu có]      │
│ [Ảnh nhỏ] [Ảnh nhỏ] [Xem ảnh]   │ [Trạng thái tin] [Lưu tin]         │
│                                │ Người bán: hồ sơ public / đánh giá │
│                                │ [Đề xuất giao dịch] [Nhắn tin]     │
├────────────────────────────────┴────────────────────────────────────┤
│ Mô tả đồ dùng                                                       │
│ Hẹn giao tại STU — địa điểm chọn trong bước hẹn giao dịch             │
│ Hỏi đáp: [Nội dung] [Gửi câu hỏi] / cây bình luận có phân trang        │
│ [Báo cáo tin]                                                       │
└─────────────────────────────────────────────────────────────────────┘
```

Mobile:

```text
┌──────────────────────────────┐
│ [Quay lại]  Chi tiết  [Lưu]  │
│ [Ảnh lớn]                   │
│ [Ảnh nhỏ] [Ảnh nhỏ] [Xem ảnh]│
│ [Tên tin]                   │
│ [Giá] [Tình trạng]          │
│ [Người bán public / uy tín] │
│ Mô tả / hướng dẫn hẹn gặp   │
│ Hỏi đáp / [Báo cáo]         │
│ (Chừa khoảng cho CTA)       │
│ [Đề xuất giao dịch] [Nhắn]  │
└──────────────────────────────┘
```

Nguồn: listing detail + public user + review summary + comments + favorite. Anonymous xem tin công khai; thao tác ghi yêu cầu login. Chính chủ thấy “Sửa tin”, không tự chat/mua. Với SOLD hoặc không khả dụng, không mời giao dịch mới; server vẫn quyết định quyền. Không lộ email, số điện thoại, mã sinh viên từ profile riêng. Lịch sử kiểm duyệt không tự hiển thị toàn bộ cho khách chỉ vì DTO có trường đó.

## 4. Create Listing

Desktop:

```text
┌─ Header ────────────────────────────────────────────────────────────┐
│ Đăng tin đồ dùng                                                    │
├───────────────────────────────────────┬─────────────────────────────┤
│ Thông tin đồ dùng                     │ Xem trước cấu trúc tin      │
│ Danh mục* [Chọn]                      │ [Ảnh tham chiếu hợp lệ]     │
│ Tiêu đề* [________________________]   │ [Tiêu đề đang nhập]         │
│ Tình trạng* [Mới / Như mới / Đã dùng]│ [Giá đang nhập]             │
│ Độ mới % [___] / Giá* [_______ ₫]    │                             │
│ Mô tả* [__________________________]  │ Tin cần được kiểm duyệt     │
│ Ảnh: [storageKey/tham chiếu hiện có] │ trước khi công khai.        │
│ [Thêm tham chiếu] [Đổi thứ tự]       │                             │
│ [Lưu bản nháp]     [Gửi kiểm duyệt]  │                             │
└───────────────────────────────────────┴─────────────────────────────┘
```

Mobile:

```text
┌──────────────────────────────┐
│ [Quay lại] Đăng tin          │
│ [Tóm tắt lỗi sau submit]    │
│ Danh mục* [Chọn]            │
│ Tiêu đề* [_____________]    │
│ Tình trạng* [Chọn]          │
│ Độ mới % [___] Giá* [____]  │
│ Mô tả* [_______________]    │
│ Ảnh: tham chiếu hiện có     │
│ [Thêm] [Lên] [Xuống] [Xóa] │
│ [Xem trước]                │
│ Tin sẽ được kiểm duyệt.    │
│ [Lưu nháp] [Gửi kiểm duyệt]│
└──────────────────────────────┘
```

Đây là phương án khả thi theo contract JSON hiện tại, chưa phải trải nghiệm upload hoàn chỉnh. Không có dropzone/upload giả. Tối đa ảnh theo service (10), conditionPercent 1–100 nếu nhập, title ≤200, price ≥0. Hai nút lần lượt submitForReview=false/true; preview chỉ phản ánh form người dùng, không ghi dữ liệu mới. Chưa có autosave server: chỉ cảnh báo rời trang khi chưa lưu. Đăng tin không tự thêm yêu cầu VERIFIED.

## 5. Student Profile — hồ sơ của tôi

Desktop:

```text
┌─ Header ────────────────────────────────────────────────────────────┐
│ Hồ sơ của tôi                                                       │
├─────────────────────┬───────────────────────────────────────────────┤
│ [Avatar nếu có]     │ Họ tên [_________________]                    │
│ [Tên API]           │ Điện thoại [______________]                   │
│ [Trạng thái xác minh]│ Avatar URL [_____________]                  │
│ [Xác minh sinh viên]│ Email / Mã sinh viên (chỉ đọc)                │
│                     │ [Lưu thay đổi]                                │
├─────────────────────┴───────────────────────────────────────────────┤
│ [Tin của tôi] [Yêu thích] [Giao dịch] [Hóa đơn]                       │
│ Đánh giá nhận được: summary + danh sách API                          │
└─────────────────────────────────────────────────────────────────────┘
```

Mobile:

```text
┌──────────────────────────────┐
│ Hồ sơ của tôi                │
│ [Avatar] [Tên API]           │
│ [Trạng thái xác minh]        │
│ [Xem / Gửi hồ sơ xác minh]  │
│ Họ tên [_______________]    │
│ Điện thoại [___________]    │
│ Avatar URL [___________]    │
│ Email / MSSV: chỉ đọc       │
│ [Lưu thay đổi]             │
│ Tin của tôi / Giao dịch     │
│ Yêu thích / Hóa đơn         │
│ Đánh giá từ API             │
└──────────────────────────────┘
```

GET/PUT users/me; chỉ fullName, phone, avatarUrl được sửa. Tách hồ sơ khỏi route xác minh đang dùng chung. Không có đổi email, đổi role hoặc upload avatar khi chưa có API. Hồ sơ công khai `/users/:id` là trang khác, dùng DTO đã loại PII; chưa có API lọc toàn bộ tin theo seller cho trang công khai.

## 6. Moderator Dashboard

Desktop:

```text
┌─────────────────┬───────────────────────────────────────────────────┐
│ STU Kiểm duyệt  │ Công việc cần xử lý                    [Tải lại]  │
│ Xác minh        │ [Xác minh] [Tin chờ duyệt] [Báo cáo]               │
│ Tin đăng        │ [Trạng thái/Loại theo API]                        │
│ Báo cáo         │ Đối tượng | Trạng thái | Thời gian | [Xem hồ sơ]   │
│ Từ khóa         │ [Hàng API]                                        │
│ Án phạt         │ [Phân trang nếu API hỗ trợ]                       │
│ Nhật ký         ├───────────────────────────────────────────────────┤
│                 │ Panel hồ sơ: bằng chứng + lịch sử được phép xem  │
│                 │ [Lý do/Ghi chú] [Từ chối] [Phê duyệt]             │
└─────────────────┴───────────────────────────────────────────────────┘
```

Mobile:

```text
┌──────────────────────────────┐
│ [Menu] STU Kiểm duyệt        │
│ [Chọn hàng đợi ▼] [Tải lại] │
│ [Bộ lọc API hỗ trợ]         │
│ [Đối tượng API]             │
│ [Trạng thái / Thời gian]    │
│ [Xem hồ sơ]                 │
│ [Trước] [Sau]              │
├─ Chi tiết khi mở ───────────┤
│ [Đóng] Bằng chứng / lịch sử │
│ Lý do [_______________]    │
│ [Từ chối] [Phê duyệt]      │
└──────────────────────────────┘
```

Xác minh trả List; tin/báo cáo trả PagedResponse: không áp một bộ lọc server giả cho cả ba. Count chỉ lấy totalElements đúng hàng đợi/bộ lọc, hoặc độ dài List ghi rõ phạm vi. Lỗi tải không được biến thành “0 hồ sơ”. Detail/report assign/resolve/dismiss dùng đúng quyền staff. Approval dialog thay prompt khi triển khai, ghi note đúng DTO.

## 7. Admin Dashboard

Desktop:

```text
┌──────────────────┬──────────────────────────────────────────────────┐
│ STU Quản trị     │ Quản trị nền tảng                                │
│ Danh mục         │ [Danh mục] [Gói phí] [Hóa đơn] [Nhật ký]          │
│ Gói phí          │                                                  │
│ Hóa đơn          │ Hóa đơn dịch vụ                                  │
│ Kiểm duyệt       │ [Trạng thái ▼]                         [Tải lại] │
│ Nhật ký          │ Mã | Người dùng ID | Gói | Tiền | Trạng thái      │
│                  │ [Dữ liệu API]                                    │
│ Chưa hỗ trợ API: │ [Phân trang]                                     │
│ Users / Analytics│                                                  │
│                  │ Không có tổng doanh thu/tăng trưởng nếu thiếu API│
└──────────────────┴──────────────────────────────────────────────────┘
```

Mobile:

```text
┌──────────────────────────────┐
│ [Menu] STU Quản trị          │
│ [Danh mục] [Gói phí]        │
│ [Hóa đơn] [Nhật ký]         │
│ Hóa đơn [Trạng thái ▼]      │
│ [Mã hóa đơn API]            │
│ [Gói / Tiền / Trạng thái]   │
│ [Xem chi tiết]              │
│ [Trước] [Sau]              │
│ Users / Analytics:          │
│ Chưa có API hỗ trợ          │
└──────────────────────────────┘
```

Không hiển thị số 128 user, 45 tin hoặc service UP gán cứng từ dashboard cũ trong thiết kế mới. Không gọi actuator để suy diễn tình trạng toàn hệ thống. Danh mục chỉ có đọc/tạo, không dựng nút sửa/xóa. Gói phí có read/create/update; hóa đơn có filter trạng thái. Không cộng trang hiện tại rồi gọi là tổng doanh thu.

## 8. Trạng thái chung và nghiệm thu wireframe

Mỗi màn hình có loading skeleton giữ layout, empty kèm hành động phù hợp, error/retry và 401/403/404 đúng ngữ cảnh. Action ghi có pending, thành công chỉ sau response, thất bại giữ dữ liệu. Profile/detail riêng tư không để dữ liệu cũ của người khác lóe lên khi đổi route/logout.

Desktop/mobile đều phải: keyboard dùng được, drawer/dialog giữ và trả focus, CTA sticky không che input, zoom 200% không mất chức năng, tên đồ dài/dấu tiếng Việt không tràn. Wireframe chưa phải kiểm thử browser hay chứng nhận accessibility; kiểm tra thực tế được lên lịch ở các đợt UI tương ứng.
