# STU Marketplace — Tồn đọng nghiệm thu Frontend

Trạng thái: theo quyết định nghiệm thu có điều kiện Đợt 2. Chỉ ghi nhận, chưa có phê duyệt sửa Backend/Auth hoặc contract. Danh sách này không thay thế toàn bộ rủi ro ở API Contract Matrix.

## LISTING-RBAC-001 — STUDENT nhận 401 thay vì 403

- Loại: lỗi mã trạng thái authorization; ưu tiên đề xuất P2. Trạng thái: **OPEN — chưa sửa**, đã tái hiện với Backend thật.
- Endpoint: `GET /api/v1/listings/pending`.
- Tiền điều kiện: đăng nhập bằng tài khoản test STUDENT hiện có, access token hợp lệ; không nâng quyền hoặc tạo tài khoản để tái hiện.
- Thực tế: HTTP 401, code 401, message “Full authentication is required to access this resource”; dữ liệu hàng đợi không được trả về.
- Kỳ vọng: HTTP 403 cho người dùng đã xác thực nhưng thiếu quyền; anonymous/token không hợp lệ vẫn là 401. MODERATOR/ADMIN hợp lệ được truy cập theo chính sách hiện hành.
- Đối chứng: cùng token gọi `/api/v1/listings/my-listings` qua Gateway được 200; pending qua Gateway 8080 và trực tiếp Listing 8082 đều 401. MODERATOR gọi pending được 200. Chưa có tài khoản ADMIN để xác minh trường hợp thành công.
- Tác động: Axios có thể refresh không cần thiết khi gặp endpoint thiếu quyền. Không có bằng chứng bypass RBAC; UI vẫn chặn STUDENT khỏi route staff.
- Phạm vi nguyên nhân đã xác định: lỗi có mặt tại Listing, không chỉ Gateway, không phải mọi request với token STUDENT đều thất bại. SecurityConfig khai báo quyền pending; cơ chế AccessDenied ở filter chain/error dispatch cần được trace. **Chưa kết luận nguyên nhân nội bộ cuối cùng**.
- Đề xuất xử lý sau khi được duyệt riêng: chuẩn hóa AccessDeniedHandler/envelope 403 ở tầng security, kiểm tra error dispatch, thêm regression qua Gateway/direct; không sửa refresh queue để che lỗi Backend.
- Điều kiện đóng: STUDENT hợp lệ -> 403; anonymous/token sai -> 401; MODERATOR và ADMIN hợp lệ -> 200; kết quả HTTP và hồi quy được lưu mới, không ghi đè bằng chứng cũ. Chỉ đóng phần ADMIN sau khi có tài khoản hợp lệ.
- Bằng chứng: [API results](evidence/batch2-integration/api-results.json), [diagnostic](evidence/batch2-integration/rbac-diagnostic.json), [báo cáo](FRONTEND_BATCH2_BACKEND_VERIFICATION.md).
- Phạm vi công việc: Backend security riêng, không được tự động thực hiện như một phần Đợt 3 frontend.

## Các điều kiện còn mở

| ID | Loại / trạng thái | Điều kiện hoàn tất |
|---|---|---|
| VERIFY-ADMIN-001 | Khoảng trống kiểm thử, OPEN | Người dùng cung cấp tài khoản ADMIN test được cấp quyền hợp lệ; kiểm tra login/session/routes/API. Không tự tạo/nâng quyền |
| VERIFY-PAGING-001 | Khoảng trống dữ liệu kiểm thử, OPEN | Có hơn 16 tin công khai trong dataset test được duyệt để kiểm tra next/previous UI thật. Hiện API nhiều trang đã đạt; UI fixture đã đạt |
| MEDIA-001 | Phụ thuộc kiến trúc/contract, BLOCKED BY APPROVAL | Duyệt upload/resolver, quyền media và tiêu chí kiểm thử trước triển khai ảnh. Không tạo key giả hoặc nối URL suy đoán |
| A11Y-REVIEW-001 | Giới hạn đánh giá, OPEN | Xem xét axe incomplete và kiểm tra screen reader thủ công; 0 violations tự động không là chứng nhận WCAG |

Không đổi các mục chưa kiểm thử thành lỗi ứng dụng đã chứng minh. Refresh fault injection và offline fault injection đã đạt trong phạm vi mô tả; chưa chứng minh JWT tự hết hạn hoặc mọi loại lỗi 5xx. Không chạy lại các bài test ghi dữ liệu nghiệp vụ chỉ để đóng điều kiện nghiệm thu khi chưa có dataset/môi trường được duyệt.
