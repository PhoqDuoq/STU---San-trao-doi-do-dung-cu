# Frontend bám sát 40 ảnh tham khảo — 16/11/2026

Ứng dụng: `frontend-rebuild/`, chạy tại http://localhost:5176. Giữ nguyên frontend cũ và các thay đổi có sẵn trong workspace. Chưa chuyển production sang ứng dụng mới.

Đã đọc và áp dụng `.agents/skills/frontend-design/SKILL.md` và `.agents/skills/ui-ux-pro-max/SKILL.md`. Ảnh tham khảo quyết định bố cục; không dùng gợi ý hero/testimonials của kết quả tìm kiếm skill vì không phù hợp brief. Các quy tắc keyboard, focus, kích thước chạm và tránh tràn ngang được kiểm tra bằng trình duyệt.

## Thay đổi

- Header 68px, navigation tiện ích, menu tài khoản có nhóm liên kết, Escape và trả focus. Header trang chủ chuyển sang search thu gọn khi cuộn.
- Banner ngang thấp; ô tìm kiếm rộng chồng mép dưới; nội dung chính rộng 1200px; danh mục ngang; card ảnh vuông, giá nổi bật, lưới sáu cột từ 1200px. Dữ liệu ít vẫn giữ kích thước card, không kéo một sản phẩm thành banner.
- Bộ lọc danh mục/giá/tình trạng, sắp xếp, grid/list và phân trang giữ kết nối API sẵn có.
- Chi tiết theo hai cột media/thông tin, mô tả bên dưới; nút chat mở hội thoại qua Backend. Chủ tin không tự tạo hội thoại mua với chính mình.
- Đăng/sửa tin: hướng dẫn trái, form hẹp bên phải, vùng tình trạng ảnh trên đầu. Quản lý tin có tab trạng thái lọc **các tin trên trang hiện tại**, không giả tổng số theo trạng thái toàn bộ tài khoản.
- Chat: sidebar hội thoại, tìm trong nội dung của trang hiện tại, lọc chưa đọc, product strip, message bubbles, câu hỏi nhanh chỉ điền bản nháp, composer và tải tin cũ. Mobile chuyển giữa danh sách và hội thoại bằng nút quay lại.
- Hồ sơ: sidebar trái/form phải; chỉ sửa họ tên và số điện thoại; email/mã sinh viên chỉ đọc. Trạng thái xác minh từ Backend. API không hỗ trợ xóa số điện thoại nên không xác nhận xóa giả.
- Hướng dẫn an toàn có banner, hai lối người mua/người bán và FAQ hai cột theo các ảnh trợ giúp. Nội dung viết riêng cho STU.
- Logo, tên ứng dụng, palette và hình minh họa STU được giữ; không đưa logo, mascot, ảnh sản phẩm hay nội dung thương hiệu Chợ Tốt vào sản phẩm.

## Đối chiếu đủ 40 ảnh

Tiền tố mỗi tên: `hinh anh/Screenshot 2026-11-15 `; hậu tố `.png`. Đã xem cả năm contact sheet bao phủ 40 ảnh, mở riêng ảnh trang chủ và chat để kiểm tra tỷ lệ. Bảng phân tích chi tiết trước đó nằm trong [FRONTEND_REBUILD_R0.md](FRONTEND_REBUILD_R0.md); trạng thái triển khai hiện tại theo bảng dưới đây. Tất cả ảnh nguồn là desktop; mobile là cách chuyển bố cục tương ứng, không phải bản sao ảnh mobile chưa được cung cấp.

| Ảnh | Bố cục / áp dụng hiện tại |
|---|---|
|214623|Home: banner thấp, search chồng mép, danh mục và feed sáu cột|
|214712|Header/search khi cuộn, feed giữ mật độ|
|214742|Danh mục popover, liên kết có keyboard/Escape|
|214848|Cây danh mục cha/con theo dữ liệu categories|
|214934|Khám phá theo danh mục; dùng đồ dùng STU, không dựng ngành xe|
|214959|Học phân vùng filter; không dựng bộ lọc vị trí/bán kính thiếu API|
|215034|Filter có lựa chọn, đặt lại, áp dụng; chỉ field Backend hỗ trợ|
|215128|Chat hai cột, strip sản phẩm, bubbles, quick replies, composer|
|215211|Hình học search; không giả API gợi ý tìm kiếm|
|215239|Breadcrumb, bộ lọc ngang, sort, chế độ danh sách|
|215306|Tham khảo popover; không dựng badge/thông báo thiếu API|
|215326|Saved empty state; liên kết tin đã lưu thực tế|
|215353|Chi tiết media trái, summary/seller/chat phải|
|215423|Mô tả và bảng thông tin phía dưới; không suy thông số sản phẩm|
|215457|Quản lý tin, trạng thái, empty CTA; lọc phạm vi trang được ghi rõ|
|215525|Phân cấp chọn danh mục; form dùng select có dữ liệu thật|
|215550|Form đăng tin hẹp, hướng dẫn trái, vùng ảnh trên đầu|
|215620|Vị trí hướng dẫn media; chưa dựng upload/modal quy tắc không có hợp đồng media|
|215654|Đã đối chiếu; ví/QR/nạp tiền không tương ứng nghiệp vụ hiện tại, không triển khai|
|215740|Menu tài khoản bên phải, hồ sơ ở đầu, tiện ích chia nhóm|
|215810|Trang tin đã lưu, empty CTA và footer|
|215827|Đã đối chiếu; saved search không có API, không dựng tab giả|
|215847|Tham khảo hàng tin; lịch sử xem chưa có API|
|215903|Hồ sơ người dùng; không tạo rating/count giả trên seller card|
|215948|Nhóm settings/help/account trong dropdown|
|220012|Sidebar thiết lập trái và form hồ sơ phải|
|220030|Phân nhóm settings; đổi mật khẩu/social linking thiếu API, không dựng thao tác giả|
|220049|Footer nhiều vùng; không dựng xóa tài khoản/chứng nhận thiếu nghiệp vụ|
|220106|Thông tin hồ sơ phân nhóm; chỉ trường DTO cho phép, không thu thêm giấy tờ/thuế|
|220124|Đã đối chiếu; quản lý thiết bị chưa có API|
|220147|Help banner, hai lối người mua/người bán|
|220217|FAQ hai cột; không dựng tin tức hoặc CMS search giả|
|220255|Đã đối chiếu; feedback thiếu API, không dùng nhầm report để gửi góp ý|
|220318|Home public vẫn xem được khi chưa đăng nhập|
|220334|Menu guest có đăng nhập/đăng ký và các tiện ích hợp lệ|
|220401|Phân cấp auth, trường nhập, CTA; STU dùng email/mã sinh viên|
|220421|Focus và validation form, CTA có trạng thái xử lý|
|220451|Nhập liệu/validation; không áp dụng quy tắc phone login cho STU|
|220509|Đã đối chiếu; SMS OTP không có Backend tương ứng|
|220540|Đã đối chiếu; không dựng countdown/resend/OTP thành công giả|

## API mới được nối

| Tác vụ | API |
|---|---|
|Mở hội thoại từ sản phẩm|POST `/api/v1/conversations`, `{ listingId, sellerId }`|
|Danh sách hội thoại|GET `/api/v1/conversations/my-conversations?page=&size=20`|
|Chi tiết hội thoại|GET `/api/v1/conversations/{id}`|
|Tin nhắn phân trang|GET `/api/v1/conversations/{id}/messages?page=&size=50`|
|Gửi tin|POST `/api/v1/conversations/{id}/messages`, `{ content, messageType: 'TEXT' }`|
|Đã đọc|PATCH `/api/v1/conversations/{id}/read`; chỉ cập nhật sau khi tải tin thành công|
|Hồ sơ|GET/PUT `/api/v1/users/me`; PUT chỉ `fullName`, `phone`|

Dùng protected client sẵn có với JWT/refresh và kiểm tra session generation. Tin nhắn chỉ xuất hiện như đã gửi sau xác nhận máy chủ. Lỗi gửi giữ nguyên bản nháp, không tự gửi lại. Nội dung render dạng text. Chat có nút làm mới; chưa triển khai WebSocket/presence/typing, media attachment hay chia sẻ vị trí. Tin cũ được đảo theo thời gian và gộp theo ID.

## Kiểm chứng và giới hạn

- Build/typecheck đạt. Unit: 73/73.
- Lượt browser đầy đủ: 169/170 đạt; một test cũ vẫn tìm link tài khoản trực tiếp, được sửa để thao tác dropdown mới và chạy lại đạt 1/1. Không hạ tiêu chí kiểm tra đăng xuất/xóa token.
- Sau chỉnh form đăng tin/tab trạng thái: bộ owner + chat/profile/layout đạt 34/34. Các assertion trạng thái owner được giới hạn trong article để không nhầm nhãn tab với trạng thái Backend đã xác nhận.
- Help/FAQ: 5/5 viewport đạt. Có kiểm tra axe, không tràn ngang và mở FAQ.
- Kiểm tra thật `node tests/verify-live.mjs`: 9 kiểm tra GET đạt, 12 screenshot ở 375/768/1024/1280/1440/1920; 4 danh mục, 3 tin công khai; không ghi nghiệp vụ. Chi tiết: [verification.json](evidence/rebuild-r1-1-live/2026-11-16T09-34-31-633Z/verification.json).
- Chat/profile mutations và lifecycle owner được kiểm tra với Playwright fixtures. Chưa xác nhận E2E ghi tin nhắn/cập nhật hồ sơ trên Backend thật trong lần này; không coi fixtures là bằng chứng tích hợp ghi thật.
- Ảnh đối chiếu đã lưu ở [evidence/reference-delivery](evidence/reference-delivery). Tên `FIXTURE` và `LIVE` phân biệt nguồn dữ liệu.

Giới hạn còn lại: Backend hiện trả storageKey nhưng chưa có upload/resolver URL; ảnh thật/gallery/upload chưa hoạt động. Giao diện thể hiện vùng ảnh và trạng thái thiếu ảnh. Chưa thể nghiệm thu độ tương đồng hoàn chỉnh khi các card và gallery chưa có ảnh thật. Không thể suy hover/animation hoặc chức năng mạng từ ảnh tĩnh. Không sao chép ảnh tham khảo làm dữ liệu sản phẩm để che giới hạn này.
