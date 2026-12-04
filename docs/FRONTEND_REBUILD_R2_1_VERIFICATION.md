# R2.1 — Kiểm chứng tích hợp trước R3

Ngày 16/11/2026, Asia/Saigon. Hoàn tất Giai đoạn A và kế hoạch Giai đoạn B; **chưa chạy kiểm thử ghi thật, chưa sửa mã ứng dụng và chưa triển khai R3**.

Kết luận: các luồng thông thường hoạt động bằng fixture, nhưng **chưa đủ điều kiện chạy vòng ghi thật** do hai lỗi phân tách phiên/tài khoản đã tái hiện. Test diagnostic xanh là bằng chứng lỗi tồn tại, không phải chứng nhận bảo mật PASS.

## 1. Phạm vi và bảo toàn

- Chỉ đọc source Backend/database contracts; không sửa Backend, database, source ứng dụng hoặc cấu hình chạy.
- Không gửi POST/PUT/PATCH/DELETE thật, kể cả login/refresh/logout. Login tạo và thu hồi refresh tokens; refresh xoay token; logout thu hồi refresh tokens — đều không phải thao tác read-only.
- Script live chỉ GET, không dùng credentials/token, không gọi interceptor protected để tránh phát sinh refresh tự động.
- Giữ checkpoint `tmp/rebuild-r2-1-before/source-evidence.zip`, manifest và các evidence đã có. Có sẵn các file verification R2.1 khi kiểm tra workspace; đã đọc và chạy lại vào thư mục kết quả mới, không ghi đè kết quả trước.
- Hash đối chiếu **412/412 file trong manifest trước R2.1 không đổi**. Branch `experiment/marketplace-ui`, HEAD `734b314c5d2ae1b6b03b53e39031380d2c86cace`; staged trống. Bốn tracked diff frontend chính vẫn là thay đổi cũ. Không reset/stash/clean/commit/push/cutover.

## 2. API/DTO thực tế đã rà soát

| Endpoint | DTO / hành vi xác nhận từ source | Quyền / hệ quả |
|---|---|---|
|POST `/api/v1/auth/login`|`{emailOrStudentCode,password}` → AuthResponse `{accessToken,refreshToken,tokenType,expiresIn,user}`|Login thu hồi refresh tokens cũ của user rồi tạo token mới; không chạy thật ở A|
|POST `/api/v1/auth/refresh`|`{refreshToken}`; token bắt buộc, kiểm tra revoked/expiry/account ACTIVE; thu hồi token cũ, tạo token mới|Có ghi dữ liệu phiên; kiểm chứng fixture/source, không gọi thật|
|POST `/api/v1/auth/logout`|Không body bắt buộc; principal hiện tại → success envelope/null|Thu hồi toàn bộ refresh tokens của user; không chạy thật|
|GET `/api/v1/users/me`|UserProfileResponse, cần JWT|Không có sẵn authorization được cấp cho A nên chỉ kiểm tra 401 thật|
|POST `/api/v1/favorites`|FavoriteRequest chỉ có `listingId`, `@NotNull`; trả FavoriteResponse, HTTP 201; trùng báo lỗi|User lấy từ JWT principal, không lấy userId của body|
|DELETE `/api/v1/favorites/{listingId}`|Tìm bằng cặp userId hiện tại/listingId; xóa record hoặc báo không tồn tại|Không nhận userId tùy ý từ client|
|POST `/api/v1/favorites/toggle`|Đảo trạng thái, không idempotent|Không dùng trong kế hoạch ghi thật|
|GET `/api/v1/favorites/check/{listingId}`|`data.favorited:boolean`|JWT; guest nhận 401 thật|
|GET `/api/v1/favorites/my-favorites?page&size`|PagedResponse `{content,page,size,totalElements,totalPages,last}`; record `{id,userId,listingId,createdAt}`|JWT; không chứa nội dung tin; frontend hydrate theo ID|
|GET `/api/v1/favorites/count/{listingId}`|`{listingId,count}`|Public; đã kiểm tra 200 thật|

Envelope thống nhất: success/code/message/data/timestamp; code là số. Favorite entity có unique constraint `(user_id,listing_id)`, ID auto increment và createdAt do server tạo. FavoriteService không đối chiếu trạng thái/tồn tại của listing với listing-service; stale favorite là tình huống cần hỗ trợ, không phải lý do tự xóa dữ liệu.

Nguồn: `identity-service/.../AuthController.java`, `service/AuthService.java`, DTO LoginRequest/RefreshTokenRequest/AuthResponse; `interaction-service/.../FavoriteController.java`, FavoriteRequest/FavoriteResponse/FavoriteToggleResponse/FavoriteCountResponse/PagedResponse, FavoriteService, Favorite entity và SecurityConfig. Đã xem JWT filters và public/private profile boundaries. Không thay contract.

## 3. Kết quả Backend thật — GET only

[Readonly evidence mới](evidence/rebuild-r2-1/2026-11-16T08-08-55-397Z/readonly-verification.json).

| Kiểm tra | Kết quả |
|---|---|
|Categories, catalog public, detail #10, public seller #25|HTTP 200 — PASS thật|
|Public profile không có email/phone/studentCode|PASS thật|
|Public favorite count #10|HTTP 200 — PASS thật|
|Favorite check, my-favorites, users/me không có JWT|HTTP 401 — PASS thật cho guest boundary|
|Tin không tồn tại|HTTP 404 — PASS thật|

10 checks đạt, gồm 9 HTTP GET và 1 assertion PII; thêm 5 GET đo detail. **Auth writes=0, business writes=0, request body=0.** Không coi 401 của guest là kiểm chứng quyền giữa hai tài khoản đã đăng nhập.

Năm mẫu GET detail local đã warm: median **14,35ms**, min **13,58ms**, max **22,11ms**. Mẫu nhỏ, cùng môi trường, không phải percentile production hoặc benchmark hydrate 12 favorite có JWT.

Các kết quả login + authenticated favorites GET của R2 vẫn được giữ tại [R2 acceptance](FRONTEND_REBUILD_R2_ACCEPTANCE.md), nhưng không được tính lại thành PASS runtime mới của R2.1. Không tái sử dụng token trong artifact hoặc đăng nhập ngầm để mở rộng A.

## 4. Fixture / diagnostic

[Unit JSON](evidence/rebuild-r2-1/2026-11-16T08-08-55-397Z/unit-fixture-results.json) · [Browser JSON](evidence/rebuild-r2-1/2026-11-16T08-08-55-397Z/browser-fixture-results.json).

- Unit runner: **31/31 assertion đạt**, trong đó 28 kiểm tra hành vi đúng và **3 diagnostic khẳng định hành vi lỗi hiện tại**.
- Browser runner: **129/129 assertion đạt**, 0 skip/xfail; gồm 121 hồi quy R2, 6 case xác minh mới, 1 diagnostic cache lỗi và 1 đo hydrate. Không diễn giải thành “129 chức năng an toàn PASS”.
- Typecheck/build: PASS. Không có lint config nên không báo lint PASS.

| Tình huống | Phân loại |
|---|---|
|Save ở card → detail cùng trạng thái → favorites có record; remove ở favorites → card bỏ lưu|PASS fixture, POST/DELETE bị route mock chặn hoàn toàn|
|Concurrent 401 cùng phiên: một refresh; refresh bị từ chối giải phóng mọi waiter|PASS fixture|
|Retry sau refresh tiếp tục 401: không loop vô hạn|PASS fixture|
|403 không refresh, không logout, không retry write|PASS fixture|
|Thiếu refresh token không làm treo queue; lỗi mạng refresh giữ khả năng phục hồi|PASS fixture, hồi quy R2|
|Đổi A→B khi favorite check A đang chậm: response A bị bỏ, B hiển thị trạng thái của B|PASS fixture cho cache generation; không chứng minh transport an toàn khi đổi phiên|
|Hidden/deleted/not-public saved records không làm mất mục hoặc lộ detail private|PASS fixture cho xử lý cùng response 404; ba nhãn fixture không chứng minh đã chuyển trạng thái/xóa listing thật|
|Public profile whitelist/React escape dữ liệu nhập; safe redirect nội bộ|PASS fixture/source; không phải pentest toàn diện|
|Stale refresh và stale request khác tài khoản|Lỗi đã xác nhận, xem mục 5|
|External update làm cache saved heart cũ|Lỗi đã xác nhận, không PASS đồng bộ đa tab|

Các request ghi trong test đều bị mock HTTP/adapter, không đi tới Backend. Không skip, tăng timeout hoặc đổi adapter production để che lỗi.

## 5. Lỗi thực tế cần sửa trước R3

| ID / ưu tiên | Bằng chứng / nguyên nhân | Hậu quả / sửa đề xuất, chưa triển khai |
|---|---|---|
|**R21-AUTH-001 — chặn nghiệm thu an toàn phiên**|`client.ts` refresh gọi saveSession khi response về mà không kiểm tra generation. Diagnostic: logout local trong lúc refresh chờ → token A được lưu lại; hoặc login B trước khi refresh A trả về → B bị ghi đè bởi A|Phiên cũ sống lại hoặc tài khoản mới bị thay. Bind refresh với session generation/identity ban đầu; logout/đổi tài khoản vô hiệu hóa hoặc hủy refresh; response cũ không được save/clear phiên mới|
|**R21-AUTH-002 — chặn kiểm thử ghi thật**|Nhánh “latest token khác Authorization” tự replay request bằng token mới. Diagnostic POST bắt đầu dưới A, trả 401 trễ sau khi chuyển B → request được gửi lại dưới B|Ý định ghi của A có thể áp lên dữ liệu B. Không phải chứng minh vượt RBAC server; Backend vẫn thấy JWT B hợp lệ. Request phải giữ identity/generation bất biến; khác phiên thì reject/cancel, tuyệt đối không replay mutation bằng tài khoản khác|
|**R21-CACHE-001 — cần xử lý đồng bộ**|`Favorites.load` bỏ qua ID đã cache, không revalidate khi vào saved page. Diagnostic: server fixture đổi false→true từ client khác, my-favorites có record nhưng heart vẫn false|UI mâu thuẫn, bấm có thể gửi add trùng thay vì remove. Reconcile membership từ response list và revalidate theo chính sách focus/TTL; không coi error là false|

[Ảnh diagnostic cache stale — MOCK](evidence/rebuild-r2-1/2026-11-16T08-08-55-397Z/CONFIRMED-DEFECT-stale-heart-MOCK.png).

Chưa sửa production trong R2.1. Các diagnostic hiện assert hành vi lỗi để giữ bằng chứng. Khi được duyệt sửa, phải viết assertion yêu cầu hành vi đúng và giữ evidence trước sửa riêng, không báo diagnostic xanh là fix PASS.

Rủi ro suy ra nhưng chưa có diagnostic riêng: refresh A thất bại trễ có thể clear phiên B vì catch hiện gọi clearSession không có generation guard. Cần bổ sung case này cùng bản sửa AUTH-001; không coi đã kiểm chứng runtime.

## 6. Rà soát bảo mật và dữ liệu riêng tư

- Không thấy source production ghi token/password vào console, URL query, DOM hoặc public seller UI trong các đường đã kiểm tra. Public Axios không đính JWT; private client gửi Bearer cho API cùng cấu hình baseURL.
- Keys localStorage vẫn theo contract cũ. Đây vẫn là dữ liệu JavaScript đọc được nếu xảy ra XSS; không tuyên bố token được bảo vệ khỏi XSS hoặc thay storage/auth architecture trong R2.1.
- DTO user cache có thể chứa dữ liệu riêng của chính user; cần xóa đúng lúc logout/đổi user. Favorites generation có guard UI, nhưng không bảo vệ request transport khỏi AUTH-001/002.
- UserId của favorites lấy từ JWT principal, không nhận body userId; đã xem query theo cặp user/listing. Quyền giữa hai tài khoản thật chưa được kiểm thử vì không có phiên được cấp cho A.
- Logout service thu hồi refresh token. Chưa có bằng chứng rằng nó vô hiệu hóa access JWT đang còn hạn tức thì; không suy “logout thành công = mọi access token lập tức bị thu hồi”. Không sửa Backend để thay quy tắc.
- Không đủ cơ sở kết luận “không còn lỗi bảo mật”. Hai lỗi phiên đã tái hiện là lý do phải chặn bước ghi thật hiện tại.

## 7. Độ trễ hydrate và cải thiện không cần Backend

[Đo bằng fixture](evidence/rebuild-r2-1/2026-11-16T08-08-55-397Z/hydrate-fixture-measurement.json): 1 my-favorites + 12 detail + 12 favorite check = **25 request dữ liệu**, chưa tính users/me/categories hoặc StrictMode development. Khi một detail giữ response, 11 detail còn lại đã có nhưng grid vẫn chưa render vì Promise.all. Fixture chạy này: first-wave khoảng 211,5ms, completion 366,0ms sau khi mở gate; các số này gồm test/browser overhead, **không phải độ trễ Backend thật**.

Đề xuất theo thứ tự, chưa triển khai:

1. Đưa membership từ my-favorites vào cache theo user/session generation; giảm tối đa 12 check lặp trên trang saved, đồng thời sửa CACHE-001. Không seed từ danh sách cũ sau khi session đã đổi.
2. Cache/in-flight dedupe detail theo ID với TTL ngắn; không persist nội dung private vào cache public. Invalidate khi retry hoặc trạng thái tin thay đổi; 404 không bị cache vĩnh viễn.
3. Render từng item/skeleton/error độc lập thay vì chờ detail chậm nhất; giữ thứ tự và số record theo server.
4. Giới hạn concurrency khoảng 4–6, hủy request cũ khi chuyển trang/session, đo lại first-content và total time. Giới hạn concurrency có thể tăng total time nhưng giảm áp lực kết nối; cần đo thay vì hứa luôn nhanh hơn.
5. Revalidate khi tab focus hoặc TTL hết, gom yêu cầu, không polling liên tục; mutation lỗi mơ hồ vẫn GET check trước khi retry.

Sau sửa cần đo 1/3/12 mục, cache cold/warm, detail lỗi/chậm và đổi session. Không yêu cầu batch API hoặc đổi Backend trong kế hoạch này.

## 8. Giai đoạn B — kế hoạch ghi thật cần phê duyệt

**Chưa thực hiện. Gate:** sửa và nghiệm thu AUTH-001/002 trước; không dùng bản client hiện tại để thử ghi thật. CACHE-001 cũng cần xử lý hoặc xác minh trạng thái bằng GET mới trong phiên tách biệt.

Phạm vi phê duyệt đề xuất: một tài khoản test A do người dùng xác nhận, một listing test P đã có và đang PUBLISHED, ban đầu **chưa được A lưu**; tối đa **1 POST add + 1 DELETE cleanup**. Không tạo user/tin, không đổi trạng thái listing hoặc dữ liệu người bán; không dùng toggle, không tự chạy negative writes/retry POST lặp. Tài khoản B nếu cần chỉ dùng GET kiểm tra cô lập, phải được cấp riêng.

### Chuẩn bị và baseline — GET

1. Chốt userId A và listingId P cụ thể trước lượt chạy. Tin #10 hiện đọc công khai được chỉ là ứng viên; chưa xác nhận membership của A trong R2.1, không tự coi nó đủ điều kiện.
2. Dùng tài khoản test riêng, không đang hoạt động ở tab/client khác. Nếu cần login/refresh/logout thật, xin phép riêng cho auth writes: login/logout có thể thu hồi refresh của toàn user, không thể khôi phục các phiên cũ bằng API.
3. GET users/me xác nhận đúng A; GET detail P xác nhận vẫn PUBLISHED; GET check phải false. Nếu true, chọn tin khác và xin chốt lại, **không delete favorite vốn có** để dựng baseline.
4. Ghi snapshot không chứa token: userId, listingId, check=false, favorite listing IDs/count/pages/metadata cần đối chiếu, public count C0, thời điểm và trạng thái tin. Chặn nếu dataset quá lớn để chụp đầy đủ trong giới hạn đã thỏa thuận, hoặc có client khác đang ghi.

### Thêm và xác nhận

5. POST `/api/v1/favorites` body `{listingId:P}` một lần dưới session A đã cố định. Kỳ vọng 201/success và response listingId=P/userId=A. Ghi id/createdAt của **record mới** để phục vụ cleanup, không ghi Authorization.
6. GET check=true; GET my-favorites có đúng một record cho P; UI card→detail→favorites đồng bộ. Public count kỳ vọng C0+1 chỉ dùng làm kiểm tra phụ nếu không có actor khác. B, nếu được cấp, phải không thay đổi membership.
7. Nếu POST timeout/connection lost, GET check/my-favorites trước; không tự POST lại hoặc toggle. Có drift user/session/record thì dừng ghi và báo cáo.

### Cleanup và xác nhận khôi phục

8. Xác nhận vẫn đúng A và record P là record vừa tạo; DELETE `/api/v1/favorites/P` đúng một lần. Nếu check đã false, không gửi DELETE để “chắc chắn”.
9. GET check=false; snapshot favorite listing IDs/count của A trở về baseline, các record vốn có giữ nguyên id/createdAt; listing/seller không đổi. C0 trở về chỉ là kiểm tra phụ nếu không có actor đồng thời.
10. Cleanup lỗi thì chỉ kiểm tra lại bằng GET và báo record/session còn tồn; không tự can thiệp SQL/DB, xóa hàng loạt hoặc chạy retry ghi vô hạn. Thêm DELETE cleanup ngoài ngân sách phải được người dùng cho phép.

Khôi phục ở đây là **trạng thái nghiệp vụ cặp A–P**, không phải rollback transaction/database byte-for-byte. Add/delete có thể làm tăng auto-increment và để lại audit/log; không reset ID sequence. Nếu xóa favorite ban đầu rồi tạo lại sẽ đổi id/createdAt/thứ tự, nên kế hoạch tránh trường hợp đó. Không thể hứa khôi phục refresh sessions bị login/logout thu hồi.

Tiêu chí vòng ghi thật: chỉ đúng cặp được cấp, 201/add + success/delete đã quan sát, GET và UI nhất quán, baseline nghiệp vụ phục hồi, không identity drift, không phát sinh dữ liệu ngoài phạm vi. Kết quả chỉ được gọi PASS sau khi có cả cleanup và đối chiếu.

## 9. Bằng chứng, file và quyết định

Các file verification đã có trong workspace và được sử dụng: `frontend-rebuild/src/features/session/r2-1-verification.test.ts`, `tests/r2-1-verification.spec.ts`, `tests/verify-r2-1-readonly.mjs`. Không ghi đè các file này hoặc production trong lượt rà soát hiện tại. Kết quả mới ở `tmp/rebuild-r1/r2-1-review-20261116/`, `tmp/rebuild-r2-1-before/unit-review-20261116.json` và thư mục evidence mới liên kết phía trên. Thêm báo cáo này; bằng chứng cũ giữ nguyên.

**Chưa kiểm chứng:** POST/DELETE favorites thật; login/refresh/logout thật trong R2.1; quyền A/B thật; hidden/deleted lifecycle thật; latency hydrate authenticated production; bản sửa các lỗi đã tìm thấy.

**Trước R3:** ưu tiên sửa transport session/replay và cache bằng fixture; chỉ sau nghiệm thu mới mở vòng ghi thật theo tài khoản/tin/ngân sách đã chốt. Kế hoạch B không tự cấp quyền thực thi. Dừng tại đây, chờ phê duyệt; không R3, commit/push hoặc cutover.
