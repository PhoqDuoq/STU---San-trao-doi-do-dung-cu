# Đợt 3 — Listing Detail, Create, Edit & My Listings

**ĐỀ XUẤT — CHỜ PHÊ DUYỆT. Chưa triển khai mã nguồn.**

Phạm vi này theo yêu cầu mới: gộp chi tiết, tạo, sửa và quản lý tin vào Đợt 3. Nó thay cho cách chia cũ (chi tiết Đợt 3, đăng/quản lý Đợt 4); không đồng nghĩa đã duyệt các chức năng của đợt kế tiếp.

## 1. Nền tảng và giới hạn

Giữ React 18, Vite 5, Tailwind 3, strict TypeScript với allowJs, React Router, Axios client/AuthContext/ProtectedRoute hiện hành. Tiếp tục dùng frontend-design và ui-ux-pro-max cùng Design System đã duyệt: #0056B3, #C2410C, Be Vietnam Pro, Lucide, shared UI TSX và StudentLayout. Trước triển khai phải đọc lại tài liệu và skills theo trạng thái repo lúc đó.

Không thay Backend, database, API contract, JWT storage, refresh queue hoặc RBAC. Không tạo dữ liệu giả trong ứng dụng; test fixtures chỉ ở tests. Không tự bật requireVerifiedStudent hoặc ngăn người chưa xác minh khi Backend/route hiện hành chưa yêu cầu. Quyền cuối cùng vẫn do Backend kiểm tra; UI ownership chỉ hỗ trợ trải nghiệm.

Không mở rộng sang chat, yêu thích, transaction, payment, moderation/admin dashboard hoặc recommendation cá nhân hóa. Nút giao dịch/liên hệ chưa có luồng được duyệt sẽ không được hiển thị như chức năng đã hoạt động. Lỗi LISTING-RBAC-001 được theo dõi riêng, không sửa ngầm trong đợt frontend.

## 2. Routes đề xuất và dữ liệu

| Route đề xuất | Mục đích / quyền UI | API |
|---|---|---|
| `/listings/:id` | Chi tiết công khai của PUBLISHED; owner/staff xem tin không công khai khi Backend cho phép | GET listings/{id}; GET users/{sellerId}/public |
| `/listings/create` | Tạo tin; đăng nhập với vai trò đang được dùng STUDENT/MODERATOR/ADMIN | GET categories; POST listings |
| `/listings/:id/edit` | Đăng nhập và là chủ tin, trạng thái được sửa | GET listings/{id}; GET categories; PUT listings/{id} |
| `/my-listings` | Tin của tài khoản hiện tại, có phân trang | GET listings/my-listings?page&size |

Các URL hiện tại giữ nguyên. Route create là static, cần kiểm tra không bị coi là ID; validate ID hợp lệ trước gọi detail. Mở card Đợt 2 tới detail, bật CTA đăng tin và thêm liên kết tin của tôi chỉ sau khi các route thực sự được triển khai và kiểm thử.

Guest chuyển sang login bằng cơ chế hiện hành và được trả về đích sau đăng nhập. Không đổi query redirect hoặc luồng Auth để phục vụ route mới. Quyền owner lấy từ user hiện hành đối chiếu sellerId; không tải hồ sơ riêng tư của người bán. Thiếu quyền/không tìm thấy phải tôn trọng mã Backend, không tiết lộ tin ngoài quyền.

## 3. Bố cục và màn hình

### Chi tiết tin

Desktop: breadcrumb; khu vực ảnh/placeholder bên trái; tiêu đề, giá, tình trạng, danh mục, thời điểm và public seller bên phải; mô tả bên dưới. Mobile: một cột, tên/giá và thao tác chủ tin dễ tiếp cận, không che nội dung bằng thanh fixed lớn.

Chỉ dùng fullName/avatar/department/faculty/verification từ public profile khi có dữ liệu phù hợp. Không hiển thị email, điện thoại, mã sinh viên, địa điểm tự suy đoán, online status hoặc tỷ lệ phản hồi. Lỗi public profile không làm mất nội dung tin.

statusHistory hiện chỉ được Backend trả cho owner/staff; chỉ hiển thị vùng lịch sử khi đúng quyền và response có dữ liệu. Không tự tạo lý do từ chối hoặc tên người xử lý từ actorId. Không đưa lịch sử nội bộ vào vùng detail công khai.

### Tạo và sửa tin

Form chia nhóm: danh mục → thông tin đồ dùng → tình trạng/giá → xem lại → lưu hoặc gửi duyệt. Dùng React Hook Form/Zod sẵn có và typed DTO; tránh wizard buộc nhiều bước khi form còn ít trường. Xem lại chỉ trình bày dữ liệu người dùng đang nhập, không tạo listing giả trong feed.

| Field | Ràng buộc theo Backend |
|---|---|
| categoryId | Bắt buộc khi tạo; chọn từ categories API |
| title | Bắt buộc khi tạo, tối đa 200 ký tự; trim, không cho tiêu đề chỉ khoảng trắng |
| description | Bắt buộc khi tạo; không tự áp giới hạn 1.500 ký tự của ảnh tham khảo |
| price | Bắt buộc khi tạo, >=0; cho phép 0. Không âm hoặc làm tròn âm thầm sai giá |
| itemCondition | NEW / LIKE_NEW / USED |
| conditionPercent | Tùy chọn, số nguyên 1–100 khi nhập |
| submitForReview | Chỉ request tạo: false -> DRAFT, true -> PENDING_REVIEW |
| images | Chưa triển khai thao tác ảnh khi chưa duyệt kiến trúc |

Hai hành động tạo: “Lưu nháp” và “Gửi kiểm duyệt”, không gọi “Đăng ngay” vì tạo chưa là PUBLISHED. Thông báo kết quả dựa vào trạng thái response. Không giả định miễn phí hoặc bắt trả phí nếu create contract không yêu cầu.

Khi edit: tải giá trị thật, cảnh báo sửa PUBLISHED/HIDDEN sẽ gửi kiểm duyệt lại. PUT không có submitForReview; tin DRAFT/REJECTED có thể lưu rồi dùng endpoint submit-review riêng. Update hiện bỏ qua null của conditionPercent và blank title/description: không hứa xóa giá trị bằng null/chuỗi rỗng. Giữ giá trị cũ khi chưa có thao tác xóa được contract hỗ trợ.

Giữ dữ liệu khi validation/API lỗi, khóa submit khi đang gửi, phân biệt lỗi field với lỗi chung. Không tự retry POST tạo khi kết quả mạng không chắc chắn vì Backend chưa có idempotency key; hướng người dùng kiểm tra tin của tôi trước gửi lại. Chỉ reset sau thành công; cảnh báo khi rời form có thay đổi theo khả năng router hiện tại, không đổi router stack. Không tự lưu thông tin cá nhân/ảnh/base64 vào localStorage.

### Quản lý tin cá nhân

Danh sách có title, giá, trạng thái, ngày và menu thao tác tương ứng; desktop hàng/card dễ quét, mobile card một cột. Phân trang theo page/totalPages thật. Không hiển thị badge số lượng từng trạng thái từ dữ liệu một trang.

`my-listings` chỉ có page/size, chưa hỗ trợ status filter. Phương án cơ sở: danh sách tất cả trạng thái với badge và thao tác, không có tabs lọc giả. Nếu muốn lọc trong trang hiện tại phải được duyệt và ghi rõ phạm vi; không tải toàn bộ vô hạn hoặc sửa Backend để dựng tabs.

## 4. Ma trận thao tác theo API thực tế

| Trạng thái hiện tại | Thao tác owner được đề xuất | Request / kết quả |
|---|---|---|
| DRAFT | Sửa; gửi kiểm duyệt | PUT; POST /{id}/submit-review -> PENDING_REVIEW |
| REJECTED | Sửa; gửi lại kiểm duyệt | PUT; POST /{id}/submit-review -> PENDING_REVIEW |
| PENDING_REVIEW | Sửa theo service hiện tại; không gửi duyệt lần nữa | PUT; giữ phản hồi thực tế, không tự giả đã duyệt |
| PUBLISHED | Sửa có cảnh báo; ẩn; đánh dấu đã bán | PUT -> PENDING_REVIEW; PATCH status HIDDEN hoặc SOLD |
| HIDDEN | Sửa có cảnh báo; hiện lại khi publishedAt còn hợp lệ; đánh dấu đã bán | PUT -> PENDING_REVIEW; PATCH status PUBLISHED hoặc SOLD |
| SOLD / REMOVED | Chỉ đọc | Không cho edit hoặc mở lại |

`PATCH /api/v1/listings/{id}/status` nhận `{status, reason?}`. Confirmation dialog cho hành động đổi trạng thái; disable khi chờ; lỗi giữ dữ liệu, thành công refetch và cập nhật badge. Không optimistic publish/sold trước response. Không cho owner gọi endpoint moderate/boost/sold-sync; không có chức năng xóa tin, rút duyệt hoặc clone giả khi contract chưa hỗ trợ.

Nếu tin đổi trạng thái từ thiết bị khác trong khi form đang mở, dùng lỗi Backend để yêu cầu tải lại. Không khẳng định đã giải quyết lost update hoàn toàn: hiện chưa có version/ETag trong contract.

## 5. Gate ảnh bắt buộc

**Đợt 3 cơ sở không xây upload, resolver, gallery ảnh thật hoặc editor ảnh khi chưa có phê duyệt riêng.** Chi tiết tiếp tục placeholder trung tính. Việc dựng khung bố cục không được nghiệm thu thành chức năng ảnh.

- Tạo tin có thể gửi không có images vì contract hiện tại cho phép; giao diện giải thích ngắn rằng chưa hỗ trợ thêm ảnh, không dựng dropzone hoạt động giả.
- Sửa thông tin phải **omit trường images**, không gửi `images: []` hoặc null thay ảnh hiện hữu. UpdateListingRequest chỉ thay toàn bộ ảnh khi images khác null; mảng rỗng sẽ xóa ảnh. Cần có regression test payload giữ ảnh.
- Không cho nhập storageKey/URL kỹ thuật để lách gate; không dùng dữ liệu giả hoặc ảnh tham khảo làm ảnh tin.
- Chỉ khi kiến trúc, endpoints, quyền media, giới hạn và resolver được phê duyệt mới mở sub-batch ảnh riêng. Max 10 ảnh hiện do service kiểm tra, không tự lấy giới hạn từ website tham khảo. Chưa nâng cấp dependencies/hạ tầng.

Các quyết định upload/resolver được đề xuất tại báo cáo Backend Verification; kế hoạch này không phê duyệt thay contract đó.

## 6. Component và tổ chức mã dự kiến

Tái sử dụng ProductCard/Grid, condition labels, Category DTO, Axios client và toàn bộ shared UI. Mở rộng marketplaceApi hoặc tách listingApi theo phạm vi, không tạo Axios instance mới. Thêm types ListingDetail, ListingStatus, Create/UpdateListingRequest, ListingStatusHistory và PublicSeller theo DTO, không any đại trà.

Các phần dự kiến: ListingDetailPage, CreateListingPage, EditListingPage, MyListingsPage; ListingForm dùng chung create/edit; ListingStatusBadge, ListingActions, PublicSellerCard, ListingHistory và ConfirmStatusDialog. Hook dữ liệu tách khỏi UI: detail/my-listings fetch, mutations và refetch có hủy request cũ. Không tạo hai form tạo/sửa trùng nhau.

Chỉ chuyển TSX các trang/component mới trong phạm vi; không chuyển toàn bộ Auth, Context hoặc ProtectedRoute. Không thay public API của shared component cũ tùy tiện.

## 7. Các sub-batch để nghiệm thu

| Mốc | Phạm vi | Gate |
|---|---|---|
| 3A | Types/API detail + public seller, trang detail và link card | Dữ liệu thật, quyền xem, 404, seller lỗi độc lập; placeholder |
| 3B | Form tạo tin, lưu nháp/gửi duyệt, route và CTA header | Validation/payload đúng, không gửi trùng, không fake publish, không ảnh |
| 3C | My listings + form sửa dùng chung | Owner-only, phân trang thật, PUT omit images, cảnh báo re-review |
| 3D | Submit review/hide/unhide/sold, history và hồi quy tổng | State machine đúng, không moderate từ student UI, lỗi mạng giữ dữ liệu |
| 3E — chưa bao gồm | Upload/resolver/gallery/editor ảnh | Chỉ sau phê duyệt kiến trúc và phạm vi riêng |

Mỗi mốc bàn giao diff, test và giới hạn. Phê duyệt kế hoạch không đồng nghĩa cho phép sửa Backend hoặc triển khai 3E. Nếu người dùng muốn duyệt từng mốc riêng thì dừng sau mỗi mốc; chưa thực hiện bất kỳ mốc nào lúc lập tài liệu này.

## 8. Kiểm thử và tiêu chí hoàn thành

- Typecheck/build, Vitest liên quan; lint nếu có cấu hình. Không coi JS checkJs=false là được kiểm tra strict đầy đủ.
- Tests payload: trường enum/giá 0/title 200/conditionPercent, submitForReview, PUT omit images; state transitions và gửi trùng/mạng lỗi. Tests kiểm chứng nghiệp vụ, không chỉ sao chép implementation.
- UI: 375/768/1024/1440, zoom/reflow, không overflow; labels/error summary, focus khi lỗi, Tab/Escape/focus return dialog, loading/disabled/reduced motion, alt khi ảnh được duyệt.
- Empty/404/403/401/network/server error; dữ liệu tin có nhưng public seller lỗi; session hết hiệu lực; đổi route khi request còn chờ.
- Auth/RBAC: giữ login/logout/restore/refresh queue, staff routing và owner khác người xem; không dùng khóa nội bộ hoặc gán role giả để thay kiểm thử Backend thật.
- Runtime CRUD/status cần **dataset test có thể thay đổi được người dùng duyệt**: POST/PUT/PATCH sẽ ghi dữ liệu nghiệp vụ dù không đổi schema. Không dùng tin hiện hữu của người dùng hoặc tạo/xóa dữ liệu để lấp khoảng trống mà chưa được duyệt. Không tự dọn dữ liệu sau test. Tests mock và Backend thật ghi ở các bảng riêng.
- Có tài khoản test hợp lệ, fixture nghiệp vụ ở nhiều trạng thái do môi trường được duyệt cung cấp; nếu thiếu thì báo NOT RUN/BLOCKED, không báo E2E PASS. Chưa có ADMIN, chưa có UI multi-page thật vẫn là điều kiện kế thừa Đợt 2.
- Lưu bằng chứng mới vào thư mục riêng của Đợt 3, không ghi đè docs/evidence Đợt 1–2. Báo cáo acceptance khi thực sự hoàn thành; không tạo acceptance giả ở giai đoạn kế hoạch.

Hoàn thành phạm vi cơ sở khi các mốc 3A–3D được nghiệm thu, dữ liệu thật/validation/quyền và trạng thái đúng, không hồi quy Đợt 2/Auth, mọi giới hạn được ghi rõ. Ảnh vẫn có thể là phụ thuộc chưa triển khai nếu được người dùng chấp nhận phạm vi không ảnh; không gọi toàn bộ trải nghiệm ảnh đã hoàn thiện.

## 9. Các điểm chờ phê duyệt

1. Phạm vi mở rộng Đợt 3 (chi tiết + tạo + sửa + quản lý + chuyển trạng thái) và bốn URL đề xuất.
2. Triển khai 3A–3D trước, tạo/sửa không có thao tác ảnh, bảo toàn images hiện có; 3E chờ riêng.
3. Giữ danh sách quản lý theo tất cả trạng thái, không dựng tabs status chưa có API.
4. Dataset/tài khoản cho runtime POST/PUT/PATCH và cách lưu dữ liệu kiểm thử; không tự sửa quyền hoặc xóa dữ liệu.
5. Phương án commit được duyệt trước khi làm Git write; lỗi Backend 401/403 vẫn xử lý bằng phê duyệt riêng.

Dừng tại kế hoạch, chưa chỉnh mã nguồn hoặc chuyển sang mốc 3A.
