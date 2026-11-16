# Bằng chứng Đợt 1 — STU Marketplace

Ngày: 15/11/2026. Ảnh chụp từ Microsoft Edge qua Playwright. API được intercept bằng fixture trong bộ test; không phải tài khoản/giao dịch Backend thật.

| Phạm vi | 375px | 768px | 1024px | 1440px |
|---|---|---|---|---|
| UI dùng chung | [Ảnh](ui-375.png) | [Ảnh](ui-768.png) | [Ảnh](ui-1024.png) | [Ảnh](ui-1440.png) |
| AuthLayout | [Ảnh](auth-375.png) | [Ảnh](auth-768.png) | [Ảnh](auth-1024.png) | [Ảnh](auth-1440.png) |
| StudentLayout | [Ảnh](student-375.png) | [Ảnh](student-768.png) | [Ảnh](student-1024.png) | [Ảnh](student-1440.png) |
| ModeratorLayout | [Ảnh](moderator-375.png) | [Ảnh](moderator-768.png) | [Ảnh](moderator-1024.png) | [Ảnh](moderator-1440.png) |
| AdminLayout | [Ảnh](admin-375.png) | [Ảnh](admin-768.png) | [Ảnh](admin-1024.png) | [Ảnh](admin-1440.png) |

Thêm [ảnh phóng chữ 200% ở 375px](ui-zoom200.png). Kiểm tra màn ngang 667×375 xác nhận dialog nằm trong viewport. Các viewport chính không cuộn ngang toàn trang. Không dùng screenshot như bằng chứng mọi luồng nghiệp vụ đã hoàn tất.

[accessibility.json](accessibility.json) lưu 20 lượt axe: toàn bộ fixture component tại bốn kích thước, cùng header/aside/footer của bốn layout tại bốn kích thước. Kết quả: **0 violation tự động**, nhưng có **20 mục incomplete** tổng cộng cần kết hợp đánh giá thủ công. Đã kiểm tra bàn phím, focus trap/restore, Escape, tab arrow, password toggle, pagination, toast và reduced motion bằng browser test.

Kiểm tra thêm fixture cho thấy incomplete gồm `aria-controls` của trigger Radix khi dialog/drawer chưa mount và color-contrast của textarea có resize handle. Khi mở, dialog có tên/description, target và focus trap hoạt động; màu textarea lấy ink trên surface đã đo 17.85:1. Đây không phải chứng nhận WCAG đầy đủ; vẫn cần kiểm tra screen reader thực và các trang nghiệp vụ khi thiết kế chúng.

Ảnh StudentLayout vẫn chứa HomePage mẫu cũ; ảnh staff dùng trang khung hiện tại để kiểm tra layout. Các nội dung đó không được đổi hoặc thay bằng dữ liệu giả mới trong Đợt 1. Không dùng ảnh này để kết luận homepage/dashboard đã tích hợp API.

Chạy lại từ `frontend/`:

```text
npm.cmd run typecheck
npm.cmd run build
npm.cmd test
npm.cmd run dev -- --host 127.0.0.1 --port 5175 --strictPort
# Terminal khác:
npm.cmd run test:browser
```

Máy hiện có Microsoft Edge. Cấu hình browser dùng `channel: msedge`; không cài browser toàn hệ thống. Trên Windows, tách Vite sang terminal riêng giúp tránh tiến trình webServer chờ đóng trong phiên shell tự động. Test vẫn hỗ trợ khởi động Vite nếu chưa có server.

Fixture review tại `http://127.0.0.1:5175/tests/fixtures/ui.html` chỉ là entry phục vụ phát triển/kiểm thử, không thêm route vào AppRoutes và không có trong build production. Chi tiết hồi quy ở [báo cáo nghiệm thu](../../FRONTEND_BATCH1_ACCEPTANCE.md).
