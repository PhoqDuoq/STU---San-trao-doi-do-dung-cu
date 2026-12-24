Làm lại trang đăng tin (`/listings/new`, dùng chung cho `/listings/:id/edit`) cho giống màn `#post` của bản demo.

## Tham chiếu
- Demo: mở `demo/marketplace/index.html#post`. HTML là `<section id="v-post">` trong `demo/marketplace/index.html`, CSS là `.post-layout`, `.post-tips`, `.post-form`, `.uploads`, `.upload-add`, `.upload-thumb`, `.radio-row`, `.price-row.two`, `.post-actions` trong `demo/marketplace/styles.css` (khoảng dòng 324–345, responsive khoảng dòng 507–513), logic là phần "Đăng tin" (`renderUploads`, `postErrors`, submit của `#postForm`) trong `demo/marketplace/app.js`.
- App thật: `ListingEditor` trong `frontend-rebuild/src/features/listings/OwnerPages.tsx` (dùng cho cả `NewListingPage` và `EditListingPage`), schema `listingSchema` trong `features/listings/ownerApi.ts`, CSS trong `features/listings/owner.css`.

## Bố cục cần đạt
1. **Khung chung:** container hẹp, lưới 2 cột `260px 1fr`, cách đầu trang 20px. Bỏ breadcrumb và khối tiêu đề "Đăng tin / Tin của tôi" phía trên.
2. **Cột trái, thẻ mẹo:** nền `--tone-2`, dính khi cuộn (`sticky`, `top: 90px`). Tiêu đề "Đăng tin nhanh, bán được giá", 3 gạch đầu dòng, câu nhỏ "Tin sẽ được kiểm duyệt trước khi hiển thị." Thay khối `seller-guide` hiện tại; giữ link `/safety` thành một dòng nhỏ cuối thẻ.
3. **Cột phải, thẻ form** (lưới dọc, khoảng cách 12px), tiêu đề `h1` "Đăng tin" (sửa tin thì "Sửa tin"), thứ tự trường như demo:
   - **Hình ảnh \*** dạng `fieldset` + `legend`, chú thích xám "(tối đa 8 ảnh, mỗi ảnh ≤ 5MB)". Ô ảnh vuông 104px bo 12px. Ô "Thêm ảnh" viền đứt `--brand`, nền `--brand-soft`, icon ảnh. Ảnh đầu có nhãn "Ảnh bìa". Mỗi ảnh có nút xoá tròn đen mờ góc trên phải, `aria-label="Xóa ảnh n"`. Đủ ảnh thì ẩn ô thêm. Bỏ phần tiêu đề, gợi ý và khung xem ảnh lớn hiện tại nếu chỉ còn là trang trí.
   - **Danh mục \*** (select).
   - **Tiêu đề \*** với placeholder "VD: Giáo trình Giải tích 1 – NXB ĐHQG".
   - **Tình trạng \*** đổi từ select sang hàng radio dạng pill (`.radio-row`), mặc định "Đã sử dụng".
   - **Giá bán (đ) \*** và **Mức độ còn (%)** cùng một hàng 2 cột. Gợi ý giá 0 = cho tặng đặt làm placeholder.
   - **Mô tả chi tiết \*** textarea 5 dòng, dưới có bộ đếm "n/1500 ký tự".
   - Ô nhập cao 44px, viền `--control`, bo `--radius-control`; ô lỗi viền màu `--price`. Lỗi hiện ngay dưới từng trường.
4. **Nút cuối form:** một hàng căn phải, có viền trên: "Lưu nháp" (nút thường) và "Đăng tin" (nút chính). Sửa tin thì là "Lưu thay đổi" và "Lưu & gửi duyệt". Bỏ nút "Xem trước" và modal "Xem lại tin đăng" nếu không ai dùng; giữ link "Quay lại Tin của tôi" thành link nhỏ hoặc bỏ nếu header đã có.
5. Cảnh báo "sửa tin đang hiển thị sẽ phải duyệt lại" và lỗi gửi giữ nguyên, đặt ngay trên hàng nút.
6. **Mobile (≤ 768px):** một cột, thẻ mẹo nằm trên và hết dính. Ô ảnh chia 3 cột vuông (`width: calc(33.3% - 7px)`, `aspect-ratio: 1`). Thanh điều hướng dưới không che hàng nút.

## Giữ nguyên logic
- Không đổi luật nghiệp vụ của app: vẫn tối đa 8 ảnh, nén ảnh về 1200px như hiện tại, giữ `listingSchema` (tiêu đề tối đa 200 ký tự, giá ≥ 0, phần trăm 1–100). Không lấy giới hạn 6 ảnh / 80 ký tự / mô tả ≥ 20 ký tự của demo. Nếu thêm `maxLength={1500}` cho mô tả thì kiểm tra backend chấp nhận được trước.
- Giữ `save(true)` / `save(false)`, khoá chống gửi trùng, tóm tắt lỗi có `role="alert"` và focus vào trường lỗi đầu tiên, câu báo "kiểm tra Tin của tôi trước khi gửi lại", và điều hướng về `/my-listings` kèm thông báo sau khi lưu.
- Danh mục không còn hoạt động vẫn hiện khi đang sửa tin thuộc danh mục đó (như bộ lọc hiện tại).
- Không thêm trường địa chỉ hay vị trí (xem `PROMPT-tich-hop.md` mục 8).

## Ràng buộc
- Chỉ sửa frontend: `OwnerPages.tsx` (phần `ListingEditor`), `owner.css`, `locales/vi.json` (và các file ngôn ngữ khác nếu có khoá mới). Không đổi backend, API, schema hay route.
- Không thêm dependency. Dùng lucide-react cho icon, chuỗi hiển thị đi qua `t()`. Chuyển các `style={{...}}` inline trong phần ảnh sang class trong `owner.css`.
- Giữ accessibility: radio tình trạng nằm trong `fieldset` có `legend`, ô thêm ảnh focus được bằng bàn phím (input file ẩn kiểu `sr-only`, không `display: none`), ảnh có alt, trường lỗi có `aria-invalid` và `aria-describedby`.

## Kiểm tra
- `npm run typecheck`, `npm test`, `npm run build` đều qua. `ownerApi.test.ts` không được đổi kết quả.
- Mở song song demo `#post` và app `/listings/new` ở 1920px, 1366px và 390px, rồi liệt kê chỗ còn khác.
- Thử 5 trường hợp: bấm "Đăng tin" khi form trống (thấy lỗi từng trường, focus về trường đầu), thêm 8 ảnh rồi xoá ảnh bìa, chọn file không phải ảnh hoặc lớn hơn 5MB, lưu nháp thành công, và mở `/listings/<id>/edit` của một tin đang hiển thị.
