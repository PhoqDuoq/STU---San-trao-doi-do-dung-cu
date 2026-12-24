# Prompt: làm trang Quản lý tin (`/my-listings`) giống demo

Repo `San trao doi do dung cu`. Trang thật: `frontend-rebuild/src/features/listings/OwnerPages.tsx` (`MyListingsPage`, `MyListings`, `ListingActions`). Demo chuẩn: `demo/marketplace/` → mở `index.html#manage`, code ở `index.html` (`#v-manage`), `app.js` (`renderManage`, `MINE`, `MSTATUS`), `styles.css` (`.me-head`, `.tabs`, `.row`, `.status`, `.reject-note`, `.m-actions`).

Nguyên tắc: thay đổi nhỏ nhất đủ dùng, dùng lại `useResource`, `ownerApi`, `Modal`, `Button`, `Pagination`, `Feedback`, `statusLabels`, i18n `vi.json`. Không thêm thư viện. Giữ khoá chống bấm 2 lần (`lock`, `busy`) và kiểm tra `sessionGeneration` như hiện tại. Không có luồng giao dịch chính thức: người bán tự bấm "Đã bán".

## 1. Giao diện (giống demo)

- Khung hẹp như `.container.narrow` của demo (1000px), một thẻ trắng chứa tất cả.
- Đầu trang `me-head`: avatar chữ cái đầu + họ tên + "Đã xác thực" (lấy từ session), nút "Đăng tin" bên phải. Bỏ đoạn mô tả và dòng "Tổng n tin", bỏ `owner-filter-hint`.
- Thanh tab trạng thái cuộn ngang, `role="tablist"`, mỗi tab kèm số lượng: `Đang hiển thị (n)`.

  | Tab | Trạng thái backend |
  |---|---|
  | Đang hiển thị | PUBLISHED |
  | Chờ duyệt | PENDING_REVIEW, PENDING_PAYMENT, DRAFT |
  | Bị từ chối | REJECTED, REMOVED |
  | Đã ẩn | HIDDEN |
  | Đã bán | SOLD |

  Tab mặc định: Đang hiển thị. Lưu tab vào URL `?tab=` để F5 không mất. Nếu đến từ trang Đăng tin vừa gửi thì mở tab Chờ duyệt.
- Mỗi tin là một hàng `.row`: ảnh vuông bên trái; giữa là nhãn trạng thái màu (`.status s-*`, ghi đúng trạng thái thật, ví dụ "Nháp", "Chờ thanh toán"), tiêu đề, giá đỏ, dòng "Danh mục · đăng x giờ trước"; dòng cuối:
  - tin bị từ chối/gỡ: hộp đỏ nhạt `reject-note` "Lý do: …" (mục 2.2);
  - tin khác: "n lượt xem · n người nhắn" (mục 2.3).
- Nút bên phải theo trạng thái (nút "Xóa" màu đỏ `danger-btn`):
  - PUBLISHED: Xem, Sửa, Ẩn tin, Đã bán
  - PENDING_REVIEW / PENDING_PAYMENT: Sửa, Xóa
  - DRAFT: Sửa, Gửi duyệt, Xóa
  - REJECTED: Sửa lại, Gửi duyệt lại, Xóa
  - REMOVED: (không nút, chỉ lý do)
  - HIDDEN: Hiện lại (chỉ khi đã từng `publishedAt`), Đã bán, Xóa
  - SOLD: Xem
- Xác nhận bằng `Modal` có sẵn (không dùng `confirm()`); Xóa ghi rõ "Không thể hoàn tác". Xong thì toast/thông báo ngắn như demo ("Đã ẩn tin.", "Đã đánh dấu đã bán.", "Đã xóa tin.") và tải lại danh sách + số đếm.
- Trạng thái trống theo tab: icon, "Không có tin đăng nào", "Bạn hiện tại không có tin đăng nào ở trạng thái này.", nút Đăng tin.
- Giữ banner thông báo tin bị từ chối hiện có (`rejectedNotice`, `markRejectedListingsSeen`) nhưng chuyển sang dùng dữ liệu tab Bị từ chối.
- Mobile ≤600px: ảnh 88px, nút xuống dưới thành hàng ngang cuộn được, vùng bấm ≥44px.

## 2. Backend còn thiếu (listing-service + interaction-service)

### 2.1 Lọc theo tab + đếm (listing-service)
Hiện `GET /api/v1/listings/my-listings` không lọc trạng thái nên tab chỉ lọc trong 1 trang → sai.
- Thêm `@RequestParam(required = false) List<ListingStatus> status` vào `/my-listings`; có thì lọc `sellerId AND status IN (...)`.
- Thêm `GET /api/v1/listings/my-listings/counts` → `Map<ListingStatus, Long>` của chính người gọi (một query `GROUP BY status`). Frontend tự cộng theo bảng tab ở trên.
- Đặt mapping `/my-listings/counts` sao cho không bị `/{id}` bắt nhầm.

### 2.2 Lý do từ chối trong danh sách
`ListingResponse` chưa có lý do; lịch sử chỉ trả ở trang chi tiết. Thêm trường `statusReason` (String, nullable) vào `ListingResponse`, **chỉ điền trong `/my-listings`** cho tin REJECTED/REMOVED: lấy `reason` của dòng `listing_status_history` mới nhất có `to_status` = trạng thái hiện tại. Lấy một lần cho cả trang (query theo danh sách id), không N+1. Bỏ qua lý do mặc định "Moderator decision" (coi như null → hiện "Không có lý do cụ thể").

### 2.3 Lượt xem & người nhắn (interaction-service)
Thêm `GET /api/v1/interactions/listing-stats?ids=1,2,3` (tối đa 50 id, cần đăng nhập) → `[{listingId, views, chats}]`:
- `views` = số dòng `listing_views` theo `listing_id` (người đã đăng nhập đã xem gần đây).
- `chats` = số `conversations` theo `listing_id`.
- Chỉ trả số đếm, không trả ai xem/ai nhắn.
- Ghi comment: `// shortcut: views chỉ đếm người đăng nhập và listing_views giữ 30 tin gần nhất mỗi người nên có thể thấp hơn thực tế; cần đếm chính xác thì thêm cột view_count ở listing-service`.
Gateway đã route `/api/v1/interactions/**`, không cần sửa. Frontend gọi một lần cho các tin trong trang; lỗi thì ẩn dòng thống kê, không chặn trang.

### 2.4 Xóa tin (listing-service)
Chưa có API xóa. Thêm `DELETE /api/v1/listings/{id}`:
- Chỉ chủ tin; người khác → 404 như các API owner hiện có.
- Cho phép khi trạng thái là DRAFT, PENDING_PAYMENT, PENDING_REVIEW, REJECTED, HIDDEN. PUBLISHED phải ẩn trước; SOLD/REMOVED không xóa (giữ để đối chiếu báo cáo) → 400 kèm thông báo.
- Xóa cứng tin + ảnh (đã `cascade = ALL`) + lịch sử trạng thái của tin đó, trong `@Transactional`. Ghi `log.info` id tin và người xóa.
- Lưu ý: favorites/conversations ở interaction-service chỉ tham chiếu logic theo id; không xóa chéo service. Trang Tin đã lưu và Chat phải chịu được tin không còn (hiện "Tin không còn tồn tại") — kiểm tra và sửa nếu đang lỗi.

## 3. Kiểm tra

```
cd frontend-rebuild && npm run typecheck && npm test && npm run build
python scripts/service_manager.py stop
mvn -pl listing-service,interaction-service -am clean package
```
(Phải stop trước vì service đang chạy giữ file jar.) Test cần có:
- listing-service: lọc theo status, counts chỉ của người gọi, `statusReason`, xóa: đúng chủ + đúng trạng thái, người khác 404, PUBLISHED/SOLD 400.
- interaction-service: listing-stats đếm đúng, giới hạn 50 id.
- frontend: ánh xạ trạng thái → tab và → danh sách nút.

Không cần sửa bảng DB (chỉ thêm query). Báo lại phần nào chưa làm được.
