# R1.1 — UI/UX refinement

Ngày 16/11/2026. Chỉ chỉnh `frontend-rebuild/`, không triển khai R2, không thay frontend chính. Bản xem: http://127.0.0.1:5176/ và /listings. Hai skill `frontend-design` và `ui-ux-pro-max` đã được đọc và áp dụng; truy vấn bổ sung `focus not obscured --domain ux` được dùng cho khoảng hở header/bottom navigation và focus.

## 1. Nguồn tham khảo và đối chiếu

Bộ 40 ảnh đã được mở trực tiếp và phân loại đầy đủ trong [R0](FRONTEND_REBUILD_R0.md). R1.1 đối chiếu lại bộ phân loại đó theo phạm vi marketplace, mở lại trực tiếp chín ảnh trọng tâm: 214623, 214712, 214742, 214848, 214959, 215034, 215211, 215239, 220318. Tên đầy đủ có tiền tố `Screenshot 2026-11-15 ` và đuôi `.png` trong `hinh anh/`. Không tuyên bố đã mở lại cả 40 ảnh trong lượt R1.1. Các ảnh tài khoản/chat/đăng tin vẫn giữ mapping R0, chưa triển khai lại trong đợt này.

Đã truy cập [trang Chợ Tốt](https://www.chotot.com/) bằng công cụ web; lấy được HTML/text nhưng không dùng kết quả đó để tuyên bố đã kiểm chứng giao diện tương tác live hoặc mobile. Căn cứ thị giác chính vẫn là ảnh người dùng cung cấp. Bộ ảnh không có màn hình mobile; responsive STU là phương án tự thiết kế và đã kiểm thử, không phải bản sao mobile Chợ Tốt.

| Thành phần | Ảnh tham khảo | Hiện trạng R1 | Vấn đề | Giải pháp R1.1 | Tiêu chí nghiệm thu |
|---|---|---|---|---|---|
|Header|214712, 215239|Home không có search trong header, discovery có|Không nhất quán, phải cuộn lên để tìm lại ở home|Search chung trong sticky header ở cả hai trang|Search hoạt động sau cuộn; không mất routes hoặc action hiện có|
|Phần đầu home|214623, 220318|Hero + search chồng mép + dòng campus rời|Nhiều tầng trước sản phẩm|Hero ngắn, tiêu đề một thông điệp; search chuyển lên header|Vùng tin lên sớm hơn trên desktop; mobile giữ search luôn thấy|
|Tìm kiếm|215211|Input/clear bị ẩn một phần ở mobile|Khó sửa từ khóa, cỡ chữ nhỏ|Input mobile 16px, placeholder đủ tương phản, nút clear riêng|Enter/submit/clear, URL keyword, focus rõ; không dựng suggestion API giả|
|Danh mục|214742, 214848|Rail giãn cả hàng, trạng thái chọn nhạt|Ít danh mục làm khoảng trống giữa icon lớn|Tile kích thước có giới hạn, underline active, aria-current|Link đúng categoryId; swipe rail không kéo document ngang|
|Product media|214623, 214712|Icon danh mục lớn trên nền gradient|Dễ nhầm thành ảnh đại diện sản phẩm, thiếu thông báo rõ|Khung ImageOff phẳng, nhãn “Chưa có ảnh sản phẩm”|Tỷ lệ 1:1, không suy storageKey thành URL hoặc dùng ảnh giả|
|Title/giá|214712|Condition trước giá, title 14px, giá 17px|Giá chưa nổi, cột không có nhịp chung|Tên hai dòng → giá 19px desktop/17px mobile → condition|Giá VNĐ tabular; title hai dòng, đầy đủ accessible name và title attribute|
|Condition|214712|Ghép nhãn và phần trăm thành chuỗi|Khó quét tình trạng|Nhãn + phần trăm nhỏ riêng từ dữ liệu thật|Không tự suy tình trạng/verification|
|Metadata|214712, 215239|Category/date khá nhỏ, ngày không có ngữ cảnh|Khó hiểu khi đọc nhanh|Category 12px; “Đăng dd/mm/yyyy”|Không suy timezone hoặc địa điểm/seller khi DTO không có|
|Hover/focus card|214623|Ít phản hồi, focus ảnh có nguy cơ bị overflow cắt|Khó thấy vị trí bàn phím|Underline/color title khi hover/focus-within; media overflow visible|Focus outline còn thấy, không thay đổi kích thước card|
|Yêu thích|214623|Nút 32–36px disabled|Mục tiêu chạm nhỏ; chức năng chưa kết nối|Vùng 44px, disabled thật, nhãn lý do và ghi chú chung|Không toggle hoặc giả lưu thành công; không gọi favorites API trong R1.1|
|Grid nhiều tin|214623, 214712|6 cột ngay 1440, chưa test 1280/1920|Card khá nhỏ khi màn hình trung bình|2/3/4/5/5/6 cột ở 6 viewport yêu cầu|60 case count × viewport × page; không overflow; ảnh 125–300px|
|Grid 1/3 tin|215239 + nguyên tắc sparse state|3 card chiếm nửa grid 6 cột|Khoảng trống tạo cảm giác chưa tải hết|3 card + hướng dẫn an toàn trên desktop; 1 tin dạng hàng; mobile guide xuống dưới|Không nhân bản tin, không skeleton sau tải, không thêm thống kê giả|
|Filters/sort|214959, 215034, 215239|Mobile dồn nhiều control trên một hàng|Mục tiêu nhỏ, bố cục dễ gãy|Filter hàng riêng, sort giãn đủ chiều ngang và toggle 44px|Apply/reset, điều kiện giá, URL/query API đúng; không thêm filter thiếu API|
|Bottom navigation|Không có mobile reference|Fixed, padding cuối nằm ở footer|Ảnh dài dễ bị hiểu là overlay lỗi; chưa test cuộn/focus|Body reserve đúng chiều cao nav + safe area; scroll-padding hai đầu|Cuộn/focus đầu/giữa/cuối và footer không bị che; drawer nằm trên nav|
|Footer|215239 và footer ảnh tài khoản|Link nhỏ, reserve khoảng trống chưa thống nhất|Khó chạm link cuối trên mobile|Link có vùng 44px; body giữ khoảng hở cuối|Footer đọc được khi cuộn tới đáy; bottom bar vẫn cố định|
|Console|Kiểm tra thực tế|Thiếu favicon|GET favicon.ico 404 được console ghi nhận|Favicon SVG STU tự tạo và khai báo trong HTML|Không console.error/pageerror ở lượt live cuối|

## 2. Thay đổi và lựa chọn thiết kế

Giữ palette STU của R1: brand #153E67, accent #B93B22, canvas #F4F5F6, hero #E6F0EB, ink #20252B, price #B42332; Be Vietnam Pro và Lucide. Đây là tinh chỉnh có chủ đích trên frontend mới, không quay lại UI cũ. Không dùng logo, mascot, ảnh sản phẩm hoặc câu chữ thương hiệu của tham khảo.

```text
Desktop
[wordmark | danh mục | search luôn có | tiện ích | đăng tin]
[hero thấp: đồ dùng sinh viên + minh họa STU tự tạo]
[category rail có nhịp tile đều]
[heading/count]
[1 tin: hàng ngang] hoặc [3 card + hướng dẫn an toàn]
[6–24 tin: grid theo breakpoint]

Mobile
[wordmark / tài khoản]
[search sticky]
[hero ngắn nếu home]
[rail cuộn ngang]
[filter] [sort rộng / grid-list nếu discovery]
[grid 2 cột / 1 kết quả dạng hàng]
[guide + footer]
[khoảng hở nav + safe area]
[bottom navigation cố định]
```

Hướng dẫn sparse là nội dung tĩnh tự viết, không phải sản phẩm, khuyến mại hoặc tuyên bố đã xác minh. Khi ít tin thì không lặp thêm safety strip cuối trang chủ. Khi nhiều tin, không chiếm chỗ sản phẩm bằng sidebar. Chưa có ảnh thật nên placeholder vẫn tạo diện tích trống thị giác; không bù bằng ảnh hoặc sản phẩm giả.

CSS refinement nằm riêng trong `src/refinements.css`, import sau base R1, có breakpoint và quy tắc single-result rõ ràng. Base UI states được bảo toàn; không tăng dependency. Nếu tiếp tục chỉnh hệ thống ở R2, nên hợp nhất các rule ổn định vào module component để tránh lớp override ngày càng dài.

## 3. Ảnh trước/sau — Backend thật

Ảnh R1 trước vẫn giữ nguyên. Ảnh R1.1 sau dùng dữ liệu thật: 4 danh mục, 3 tin công khai, 0 tin có ảnh. Đây không phải ảnh fixture 24 tin.

| Trang / kích thước | R1 trước | R1.1 sau |
|---|---|---|
|Home desktop 1440|[Trước](evidence/rebuild-r1-live/2026-11-16T03-22-39-963Z/home-1440-LIVE.png)|[Sau](evidence/rebuild-r1-1-live/2026-11-16T03-54-32-463Z/home-1440-LIVE.png)|
|Home mobile 375|[Trước](evidence/rebuild-r1-live/2026-11-16T03-22-39-963Z/home-375-LIVE.png)|[Sau](evidence/rebuild-r1-1-live/2026-11-16T03-54-32-463Z/home-375-LIVE.png)|
|Discovery desktop 1440|[Trước](evidence/rebuild-r1-live/2026-11-16T03-22-39-963Z/discovery-1440-LIVE.png)|[Sau](evidence/rebuild-r1-1-live/2026-11-16T03-54-32-463Z/discovery-1440-LIVE.png)|
|Discovery mobile 375|[Trước](evidence/rebuild-r1-live/2026-11-16T03-22-39-963Z/discovery-375-LIVE.png)|[Sau](evidence/rebuild-r1-1-live/2026-11-16T03-54-32-463Z/discovery-375-LIVE.png)|

Các ảnh sau còn lại: [Home 768](evidence/rebuild-r1-1-live/2026-11-16T03-54-32-463Z/home-768-LIVE.png), [1024](evidence/rebuild-r1-1-live/2026-11-16T03-54-32-463Z/home-1024-LIVE.png), [1280](evidence/rebuild-r1-1-live/2026-11-16T03-54-32-463Z/home-1280-LIVE.png), [1920](evidence/rebuild-r1-1-live/2026-11-16T03-54-32-463Z/home-1920-LIVE.png); [Discovery 768](evidence/rebuild-r1-1-live/2026-11-16T03-54-32-463Z/discovery-768-LIVE.png), [1024](evidence/rebuild-r1-1-live/2026-11-16T03-54-32-463Z/discovery-1024-LIVE.png), [1280](evidence/rebuild-r1-1-live/2026-11-16T03-54-32-463Z/discovery-1280-LIVE.png), [1920](evidence/rebuild-r1-1-live/2026-11-16T03-54-32-463Z/discovery-1920-LIVE.png).

## 4. Kiểm thử và giới hạn bằng chứng

| Nhóm | Kết quả |
|---|---|
|Typecheck|PASS strict TypeScript|
|Production build|PASS React 18 / Vite 5 / Tailwind 3; không nâng dependency|
|Unit/component|13/13 PASS; placeholder expectation cập nhật theo copy mới, không sửa API adapter|
|Browser fixture|85/85 PASS; không skip/xfail; 60 case density + 12 viewport/axe + 13 case tương tác/trạng thái|
|Responsive|375, 768, 1024, 1280, 1440, 1920; home và discovery; 1/3/6/12/24 tin; không horizontal overflow|
|Keyboard|Menu Escape/focus return; filter validation/Escape; focus card không bị cắt hoặc che; search còn dùng được sau cuộn|
|Touch|Viewport có hasTouch/isMobile, CDP touch swipe rail và tap mở/đóng drawer PASS; không kéo document ngang|
|Safe area|Tiêm --safe-bottom 34px để kiểm tra tổng 102px của nav và body clearance; không tuyên bố đã kiểm chứng iPhone/Safari thật|
|Accessibility|Axe 0 violations trên 12 màn hình fixture + drawer và 12 màn hình live; vẫn có incomplete cần đánh giá thủ công; không tuyên bố chứng nhận WCAG|
|Backend thật|9 GET checks PASS; 12 ảnh live; console.error/pageerror rỗng; businessWrites 0|
|Auth/RBAC|Không thay source/transport/session; test sentinel xác nhận không đọc/gửi/sửa token, không gọi auth, chỉ GET; không chạy auth Backend E2E ở R1.1|
|Git|diff --check PASS; staged trống; không commit/push|

Grid card nhiều tin: 2/3/4/5/5/6 cột; sparse 3 tin dùng 3 cột cạnh guide ở desktop, dưới 1024 guide xuống dưới; 1 tin dạng hàng. Test kiểm tra chiều rộng media 125–300px, ảnh vuông và đúng số tin, không chỉ so số cột.

Kiểm tra cuộn dùng scrollIntoView/focus ở tin 1/12/24, mouse wheel tới cuối, đo tọa độ title/footer so với sticky header và nav. Có ảnh viewport ở các mốc, khác với ảnh full-page. Full-page screenshot có thể đặt fixed bar ở vị trí viewport ban đầu rồi ghép nội dung phía dưới, nên một thanh nằm giữa ảnh dài không tự chứng minh lỗi che nội dung. Kiểm tra tọa độ và thao tác cuộn mới là bằng chứng vận hành.

Bằng chứng bàn giao: [GET live và console](evidence/rebuild-r1-1-live/2026-11-16T03-54-32-463Z/verification.json), [kết quả browser fixture](evidence/rebuild-r1-1-live/2026-11-16T03-54-32-463Z/browser-fixture-results.json), [cuộn tới tin 24 — MOCK](evidence/rebuild-r1-1-live/2026-11-16T03-54-32-463Z/scroll-card-24-MOCK.png), [footer sau cuộn — MOCK](evidence/rebuild-r1-1-live/2026-11-16T03-54-32-463Z/footer-scroll-MOCK.png). Các ảnh MOCK chỉ là test fixture, không đại diện dữ liệu Backend thật.

API errors 401/403/404/500, network failure, pagination UI nhiều trang và 1–24 tin dùng fixtures chỉ trong tests. Backend thật chỉ có 3 tin; pagination API được kiểm tra size=1/page=0,1. Không tạo tin/tài khoản hoặc thực hiện POST/PUT/PATCH/DELETE nghiệp vụ thật. Console errors ở các test cố ý trả HTTP lỗi là trạng thái lỗi chủ động; không dùng chúng để tuyên bố Backend thật hỏng.

Các lỗi tìm thấy trong lượt đầu đã sửa: semantic aside nằm trong landmark feed đổi thành note; single-result grid tablet bị breakpoint ghi đè; favicon 404. Không tăng timeout hoặc skip để vượt qua. Kết quả từng lần nằm riêng trong tmp/rebuild-r1/r1-1-*. Các lần live dừng trước verification.json không được tính PASS; bộ bàn giao ở bảng ảnh là lần hoàn tất cuối.

## 5. Danh sách file

Sửa trong frontend mới:

- `index.html`: favicon riêng.
- `src/main.tsx`: import lớp refinement.
- `src/app/App.tsx`: header/search thống nhất, hero gọn, sparse-result composition, active mobile navigation.
- `src/features/marketplace/components.tsx`: card hierarchy, placeholder, aria-current category.
- `src/features/marketplace/marketplace.test.tsx`: xác nhận đúng nhãn placeholder.
- `tests/marketplace.spec.ts`: 6 viewport, count matrix, scroll/safe-area/touch và console checks.
- `tests/verify-live.mjs`: 6 viewport, console.error và thư mục evidence riêng R1.1.

Thêm `src/refinements.css`, `public/favicon.svg`, báo cáo này và `docs/evidence/rebuild-r1-1-live/`. Không sửa frontend cũ, Backend, database, auth/RBAC, API contract hoặc checkpoint cũ.

Trước sửa đã tạo thêm backup R1 source/evidence cục bộ tại `tmp/rebuild-r1-1-before/r1-source-evidence.zip` và manifest. Đối chiếu sau sửa: 798/798 file của checkpoint R0 không đổi, 27/27 file evidence R1 không đổi; bao gồm 52 file evidence Đợt 1–2 đã được checkpoint R0 bảo toàn. Source R1.1 thay đổi đúng phạm vi đã liệt kê. Branch vẫn experiment/marketplace-ui, HEAD `734b314c5d2ae1b6b03b53e39031380d2c86cace`; các thay đổi Đợt 3 cũ còn nguyên, staged rỗng.

## 6. Đánh giá đáp ứng và tồn đọng

Đáp ứng tốt hơn các nguyên tắc trong ảnh: tìm kiếm chủ đạo, header gọn, category dễ quét, ảnh vuông/giá rõ, card ít khung, toolbar filter/sort và mật độ grid. Không tự chấm phần trăm giống ảnh vì không có tiêu chuẩn định lượng khách quan. Sparse layout là điều chỉnh phù hợp dữ liệu STU, không sao chép feed hàng trăm sản phẩm bằng cách bịa dữ liệu.

Chưa thể đạt độ phong phú thị giác như ảnh có sản phẩm thật vì MEDIA-001 chưa duyệt; vẫn thiếu upload/resolver. Yêu thích còn disabled, chi tiết/đăng tin/tài khoản chưa kết nối theo phạm vi R1; không ngầm triển khai R2/R3. Không có dữ liệu hợp lệ cho location/seller verification trong card list, không thêm vào như dữ liệu thật. Các luồng OTP/wallet/saved search/notification trong bộ 40 ảnh không phù hợp API hiện tại và không triển khai trong R1.1.

Chưa kiểm thử Safari/Firefox, thiết bị iOS thật, bàn phím ảo hoặc screen reader đầy đủ. Future warnings của React Router và deprecation warning Node/tooling còn có trong terminal, không phải console.error của trang. Không chạy lint vì chưa có cấu hình lint.

Giữ Vite 5176 đang chạy để xem bản mới. Nếu cần khởi lại: vào frontend-rebuild, chạy `npm.cmd run dev`; không chạy trùng cổng. Các lệnh kiểm thử: `npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run build`, `npm.cmd run test:browser`; GET live: `node tests/verify-live.mjs` khi Backend 8080 sẵn sàng.

Dừng sau R1.1 để nghiệm thu; không bắt đầu R2, không cutover, commit hoặc push.
