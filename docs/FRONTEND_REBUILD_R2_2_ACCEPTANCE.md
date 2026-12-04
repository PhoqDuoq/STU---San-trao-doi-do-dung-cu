# R2.2 — Session và favorites cache

Đã triển khai cùng lượt chuẩn bị demo 18/11; xem [báo cáo demo](../FRONTEND_DEMO_2026_11_18.md) cho kết quả cuối cùng và ảnh. Không thực hiện auth/business mutation thật, không R3 interactions, commit/push hoặc cutover.

| Lỗi | Nguyên nhân | Sửa |
|---|---|---|
|R21-AUTH-001|Refresh lưu/xóa token không kiểm tra phiên ban đầu|Generation tăng khi login/logout/credentials bên ngoài thay đổi; refresh chỉ rotate/clear khi generation khớp. Flight cũ không xóa flight mới. Logout completion cũng clear có điều kiện.|
|R21-AUTH-002|Request A nhận 401 lấy latest token B rồi replay|Gắn generation ngay trong request interceptor synchronous; kiểm tra trước refresh/retry và cả response thành công. Khác phiên thì CanceledError, không gửi lại bằng B. Retry 401 tối đa một lần cùng phiên; lỗi mạng/5xx không retry mutation.|
|R21-CACHE-001|ID đã cache bị bỏ qua vĩnh viễn, my-favorites không reconcile|Membership theo phiên; seed positive từ trang trả về, chỉ xác nhận absence khi có trọn collection. Version guard ngăn check cũ ghi đè membership; lỗi unknown. Focus/visibility/storage revalidate, gom tín hiệu 100ms, busy dedupe, không polling/auto mutation.|

Diagnostic cũ khẳng định lỗi đã đổi thành assertion yêu cầu từ chối stale request và giữ nguyên B/logout. Bổ sung late refresh failure, GET/POST/PUT/PATCH/DELETE A nhận 401 sau B, ambiguous write failures; giữ concurrency single-flight, thiếu token, lỗi mạng, 403 và retry bound. Browser kiểm tra đồng bộ add/remove card/detail/favorites, đổi A/B khi check chờ, hidden/deleted/not-public, membership và tín hiệu tab/focus. Mọi request ghi đều qua adapter/route mock, fallback chặn API chưa mock.

Không có replay bằng B trong các fixture đã kiểm tra: adapter chỉ nhận một lần `Bearer fixture-A`, request reject và storage vẫn B. Đây là bằng chứng giới hạn theo kịch bản, không phải bảo đảm bảo mật tuyệt đối hay kiểm chứng Backend hai tài khoản thật. Request A đã được Backend nhận trước khi đổi phiên không thể rollback bằng frontend.

File sửa: `client.ts`, `Session.tsx`, `Favorites.tsx`, `r2-1-verification.test.ts`, `tests/r2-1-verification.spec.ts`. Không đổi Backend, contracts hoặc keys JWT storage. Checkpoint 518 file trước sửa và evidence diagnostic R2.1 giữ nguyên; đối chiếu chi tiết ở báo cáo demo. Chưa mở vòng ghi thật; cần phê duyệt tài khoản/tin/ngân sách trước khi chạy.
