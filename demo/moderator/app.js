// Demo tĩnh: dữ liệu mẫu trong file này, không gọi API; tải lại trang là về trạng thái ban đầu.
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const money = (n) => n.toLocaleString('vi-VN') + ' đ';
const icon = (id, cls = '') => `<svg class="icon ${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
const hrs = (h) => new Date(Date.now() - h * 36e5);
const day = (d) => d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
const dayTime = (d) => `${d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} · ${day(d)}`;
const fold = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
const waited = (d) => { const h = (Date.now() - d) / 36e5; return h < 1 ? `${Math.max(1, Math.round(h * 60))} phút` : h < 48 ? `${Math.floor(h)} giờ` : `${Math.floor(h / 24)} ngày`; };
const LATE_HOURS = 24;
const isLate = (d) => Date.now() - d > LATE_HOURS * 36e5;

/* ---------- Dữ liệu mẫu ---------- */
const ME = 'Minh Triết';
// [họ tên, MSSV, số tin, các lần bị phạt]
const users = [
  ['Võ Thị Mai', 'DH52104477', 5, []], ['Trần Thị Thu Hà', 'DH52103401', 4, []], ['Lê Tuấn', 'DH51903318', 3, ['Cảnh cáo: đăng nhiều tin trùng nhau']],
  ['Phan Bảo Nam', 'DH51907722', 2, []], ['Phạm Quốc Bảo', 'DH52200871', 12, []], ['Đặng Ngọc Hân', 'DH52202764', 15, []], ['Trịnh Quốc Thắng', 'DH52002222', 6, ['Cảnh cáo: huỷ hẹn nhiều lần']],
  ['Lý Ánh Nguyệt', 'DH52207711', 1, []], ['Huỳnh Gia Bảo', 'DH52003344', 7, []], ['Nguyễn Thành Đạt', 'DH52101111', 3, []],
].map(([name, code, posts, penalties], i) => ({ id: 1 + i, name, code, posts, penalties }));
const userOf = (id) => users.find((u) => u.id === id);
// fair: khoảng giá tham khảo [thấp, cao], null = chưa đủ dữ liệu
const listings = [
  { title: 'Bộ thước vẽ kỹ thuật + compa Ý (dùng 1 học kỳ)', cat: 'Dụng cụ kỹ thuật', img: 'kythuat', price: 120000, fair: [90000, 180000], cond: 'Đã dùng, còn 85%', seller: 1, status: 'PENDING', at: hrs(3), desc: 'Bộ thước T, ê-ke và compa Ý, dùng một học kỳ môn Vẽ kỹ thuật. Compa còn nguyên hộp.\nCần xem thêm ảnh thì inbox zalo mình nhé, gặp ở sảnh khu A.' },
  { title: 'iPhone 11 64GB, pin 86%, máy nguyên zin', cat: 'Điện thoại', img: 'dienthoai', price: 12900000, fair: [4500000, 6500000], cond: 'Đã dùng, còn 90%', seller: 3, status: 'PENDING', at: hrs(26), desc: 'Máy màu đen, Face ID bình thường, màn hình không trầy. Có ốp lưng và cáp sạc đi kèm. Giao dịch tại trường, được kiểm tra máy trước.' },
  { title: 'Áo blouse thực hành phòng thí nghiệm STU, size L', cat: 'Dụng cụ thí nghiệm', img: 'thinghiem', price: 60000, fair: [40000, 90000], cond: 'Như mới, còn 95%', seller: 2, status: 'PENDING', at: hrs(2), desc: 'Áo blouse trắng thêu logo trường, mới mặc 3 buổi thực hành Hoá. Đã giặt sạch, còn đủ cúc.' },
  { title: 'Combo 3 cuốn bài tập Sức bền vật liệu, Cơ học kết cấu', cat: 'Sách & giáo trình', img: 'sach', price: 35000, fair: null, cond: 'Đã dùng, còn 80%', seller: 4, status: 'PENDING', at: hrs(1), desc: 'Ba cuốn bài giải chi tiết do anh chị khoá trước biên soạn, có ghi chú bút chì. Kèm vài bài thi các năm trước để ôn tập.' },
  { title: 'Laptop Dell Inspiron 15 i5, RAM 8GB, SSD 256GB', cat: 'Laptop', img: 'laptop', price: 7900000, fair: [6500000, 9000000], cond: 'Đã dùng, còn 88%', seller: 5, status: 'APPROVED', by: 'Minh Triết', at: hrs(9), desc: 'Máy dùng học lập trình, pin khoảng 4 giờ. Có sạc và túi chống sốc.' },
  { title: 'Bán đề thi cuối kỳ CTDL&GT có đáp án', cat: 'Sách & giáo trình', img: 'sach', price: 50000, fair: null, cond: 'Mới', seller: 3, status: 'REJECTED', by: 'Lê Hoàng', reason: 'Nội dung vi phạm quy định của trường', at: hrs(70), desc: 'Đề thi cuối kỳ có đáp án chi tiết, gửi file qua email.' },
].map((l, i) => ({ id: 2201 + i, ...l }));
const REASON = { PROHIBITED: 'Hàng cấm', FRAUD: 'Lừa đảo', OFFENSIVE: 'Xúc phạm người khác', SPAM: 'Spam', MISMATCH: 'Hàng không đúng mô tả', NOCHECK: 'Không cho kiểm tra hàng' };
const TARGET = { LISTING: 'Tin đăng', USER: 'Tài khoản', COMMENT: 'Bình luận', MESSAGE: 'Tin nhắn', DEAL: 'Giao dịch' };
// deal: chỉ có ở báo cáo về giao dịch; người báo cáo là người mua, người bị báo cáo là người bán
const reports = [
  { type: 'LISTING', target: 'Dao bấm bỏ túi đa năng vỏ kim loại', img: 'khac', user: 9, reason: 'PROHIBITED', from: 'Nguyễn Thành Đạt', status: 'PENDING', at: hrs(6), text: 'Dao nhọn, không được mang vào khuôn viên trường.' },
  { type: 'USER', target: 'Trịnh Quốc Thắng', user: 7, reason: 'FRAUD', from: 'Lý Ánh Nguyệt', status: 'INVESTIGATING', by: 'Minh Triết', at: hrs(28), text: 'Nhận cọc 100.000 đ tiền đồ án rồi chặn Zalo và Facebook của mình.' },
  { type: 'COMMENT', target: 'Bình luận dưới tin “Balo laptop chống sốc”', user: 3, reason: 'OFFENSIVE', from: 'Đặng Ngọc Hân', status: 'PENDING', at: hrs(4), quote: 'Bán giá này thì để đó mà ngắm, đồ tham lam!', text: 'Trả giá không được nên quay sang chửi người bán.' },
  { type: 'MESSAGE', target: 'Tin nhắn của Lê Tuấn', user: 3, reason: 'SPAM', from: 'Võ Thị Mai', status: 'PENDING', at: hrs(1), quote: 'Việc nhẹ lương cao, 500k/ngày, bấm link đăng ký liền tay', text: 'Gửi quảng cáo cho nhiều người dù không hỏi mua gì.' },
  { type: 'LISTING', target: 'Bán đề thi cuối kỳ CTDL&GT có đáp án', img: 'sach', user: 3, reason: 'PROHIBITED', from: 'Phạm Quốc Bảo', status: 'RESOLVED', by: 'Lê Hoàng', result: 'Gỡ nội dung', note: 'Vi phạm quy chế thi cử.', at: hrs(72), text: 'Mua bán đề thi.' },
  { type: 'USER', target: 'Phạm Quốc Bảo', user: 5, reason: 'SPAM', from: 'Lê Tuấn', status: 'DISMISSED', by: 'Minh Triết', note: 'Các tin là sản phẩm khác nhau, không trùng lặp.', at: hrs(96), text: 'Đăng quá nhiều tin.' },
  { type: 'DEAL', target: 'Bộ compa và thước vẽ kỹ thuật Rotring', img: 'kythuat', user: 7, reason: 'MISMATCH', from: 'Nguyễn Thành Đạt', status: 'PENDING', at: hrs(27), text: 'Giao thiếu 2 đầu bút kim 0.5 mm, thước tỷ lệ bị nứt mà không báo trước. Muốn huỷ và nhận lại tiền.',
    deal: { code: 'GD-2412-0087', price: 180000, place: 'Căn tin khu A, 180 Cao Lỗ', reply: 'Lúc giao đã cho kiểm tra, người mua đồng ý mới nhận tiền.', steps: [[52, 'Người mua gửi yêu cầu giao dịch'], [50, 'Người bán xác nhận, hẹn ở căn tin khu A'], [29, 'Hai bên gặp và giao hàng'], [27, 'Người mua báo cáo: hàng không đúng mô tả']] } },
  { type: 'DEAL', target: 'Sách Lập trình hướng đối tượng Java', img: 'sach', user: 9, reason: 'NOCHECK', from: 'Lý Ánh Nguyệt', status: 'PENDING', at: hrs(8), text: 'Người bán trễ hẹn hơn một tiếng rồi không cho xem sách trước khi trả tiền.',
    deal: { code: 'GD-2412-0094', price: 50000, place: 'Sảnh khu G', reply: '', steps: [[30, 'Người mua gửi yêu cầu giao dịch'], [29, 'Người bán xác nhận, hẹn ở sảnh khu G'], [8, 'Người mua báo cáo: không được kiểm tra hàng']] } },
  { type: 'DEAL', target: 'Quạt bàn Senko B1612', img: 'phongtro', user: 6, reason: 'MISMATCH', from: 'Trần Thị Thu Hà', status: 'RESOLVED', by: 'Lê Hoàng', result: 'Hai bên đã thống nhất', note: 'Người bán bớt 20.000 đ, hai bên đồng ý.', at: hrs(100), text: 'Quạt kêu to hơn mô tả.',
    deal: { code: 'GD-2412-0064', price: 150000, place: 'Cổng trường, đường Cao Lỗ', reply: 'Đồng ý bớt tiền.', steps: [[120, 'Người mua gửi yêu cầu giao dịch'], [118, 'Người bán xác nhận'], [100, 'Người mua báo cáo: quạt kêu to']] } },
].map((r, i) => ({ id: 401 + i, ...r }));
const keywords = [
  ['súng điện', 'Hàng cấm', 'REJECT'], ['chất kích thích', 'Hàng cấm', 'REJECT'], ['đề thi có đáp án', 'Gian lận học tập', 'REJECT'], ['tiền giả', 'Lừa đảo', 'REJECT'],
  ['bài thi', 'Gian lận học tập', 'FLAG'], ['inbox zalo', 'Lừa đảo', 'FLAG'], ['chuyển khoản trước', 'Lừa đảo', 'FLAG'], ['hack', 'Khác', 'FLAG'],
].map(([word, cat, level], i) => ({ id: 601 + i, word, cat, level, active: word !== 'hack' }));
const KW_CATS = ['Hàng cấm', 'Lừa đảo', 'Thô tục', 'Gian lận học tập', 'Khác'];
// kind trùng tên màn để lọc nhật ký
const logs = [
  [0.4, ME, 'listings', 'Duyệt tin', 'Laptop Dell Inspiron 15', ''], [26, ME, 'reports', 'Nhận xử lý báo cáo', 'Trịnh Quốc Thắng', ''],
  [69, 'Lê Hoàng', 'listings', 'Từ chối tin', 'Bán đề thi cuối kỳ', 'Nội dung vi phạm quy định của trường'],
  [71, 'Lê Hoàng', 'reports', 'Gỡ nội dung', 'Bán đề thi cuối kỳ', 'Vi phạm quy chế thi cử.'], [95, 'Lê Hoàng', 'reports', 'Hai bên đã thống nhất', 'GD-2412-0064 · Quạt bàn Senko B1612', 'Người bán bớt 20.000 đ, hai bên đồng ý.'], [120, ME, 'keywords', 'Thêm từ khoá', 'inbox zalo', ''],
].map(([h, who, kind, action, target, reason]) => ({ at: hrs(h), who, kind, action, target, reason }));
const log = (kind, action, target, reason = '') => logs.unshift({ at: new Date(), who: ME, kind, action, target, reason });

// Số việc xong mỗi ngày trong 30 ngày [tin, báo cáo]; phần tử cuối là hôm nay và tăng theo thao tác trên trang
const history = Array.from({ length: 30 }, (_, i) => (i === 29 ? [1, 0] : [5 + ((i * 7) % 9), 1 + ((i * 5) % 4)]));
// Tỉ lệ tin được duyệt trong 30 ngày qua
const approval = [['Sách & giáo trình', 'sach', 94], ['Đồ dùng học tập', 'hoctap', 91], ['Dụng cụ kỹ thuật', 'kythuat', 88], ['Dụng cụ thí nghiệm', 'thinghiem', 85], ['Laptop', 'laptop', 76], ['Đồ phòng trọ', 'phongtro', 72], ['Điện thoại', 'dienthoai', 61]].map(([name, img, ok]) => ({ name, img, ok }));

const ST = {
  PENDING: ['wait', 'Chờ xử lý'], INVESTIGATING: ['info', 'Đang xử lý'], APPROVED: ['ok', 'Đã duyệt'], REJECTED: ['bad', 'Đã từ chối'],
  RESOLVED: ['ok', 'Đã giải quyết'], DISMISSED: ['off', 'Đã bác bỏ'],
  REJECT: ['bad', 'Tự động từ chối'], FLAG: ['wait', 'Gắn cờ chờ duyệt'],
};
const status = (s, label = ST[s][1]) => `<span class="status ${ST[s][0]}">${label}</span>`;
const isOpen = (x) => ['PENDING', 'INVESTIGATING'].includes(x.status);
const QUEUES = { listings, reports };

/* ---------- Dò từ khoá cấm: dùng cho cả tin chờ duyệt lẫn ô kiểm tra thử ---------- */
const scan = (text) => keywords.filter((k) => k.active && text.toLowerCase().includes(k.word.toLowerCase()));
function marked(text) {
  const words = scan(text).map((k) => k.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).sort((a, b) => b.length - a.length);
  return words.length ? text.split(new RegExp(`(${words.join('|')})`, 'gi')).map((s, i) => (i % 2 ? `<mark>${esc(s)}</mark>` : esc(s))).join('') : esc(text);
}

/* ---------- Khung dùng chung ---------- */
const view = {}; // trạng thái lọc của từng màn
const NONE = `<div class="empty in">${icon('i-search', 'xl')}<strong>Không có kết quả phù hợp</strong><p>Thử đổi từ khoá hoặc chọn tab khác.</p></div>`;
const tabBar = (tabs, v) => `<div class="tabs scroll" role="group" aria-label="Lọc theo trạng thái">${tabs.map(([k, label, n]) => `<button data-tab="${k}" aria-pressed="${v.tab === k}">${label} (${n})</button>`).join('')}</div>`;
const finder = (v, label) => `<label class="a-find">${icon('i-search', 'sm')}<span class="sr-only">${label}</span><input type="search" data-q value="${esc(v.q)}" placeholder="${label}"></label>`;
// Hàng chờ + chi tiết. tabs: [khoá, nhãn, điều kiện]
function split(key, { rows, tabs, text, find, item, detail, hint = '' }) {
  const v = (view[key] ??= { tab: tabs[0][0], q: '', id: 0, open: false, ids: [] });
  const hit = rows.filter((r) => fold(text(r)).includes(fold(v.q.trim())));
  // Việc còn chờ: cũ nhất lên đầu; việc đã xong: mới nhất lên đầu
  const list = hit.filter(tabs.find(([k]) => k === v.tab)[2]).sort((a, b) => (isOpen(a) && isOpen(b) ? a.at - b.at : b.at - a.at));
  // Mục vừa xử lý đã rời danh sách thì chuyển sang mục kế tiếp
  const next = v.ids.slice(v.ids.indexOf(v.id) + 1);
  const cur = list.find((r) => r.id === v.id) ?? list.find((r) => next.includes(r.id)) ?? list[0];
  v.id = cur?.id ?? 0; v.ids = list.map((r) => r.id);
  const row = (r) => { const x = item(r); return `<li><button class="m-item" data-item="${r.id}" ${r === cur ? 'aria-current="true"' : ''}>${x.img ? `<img src="../marketplace/assets/cats/${x.img}.jpg" alt="" width="52" height="52">` : `<span class="avatar" aria-hidden="true">${esc((x.who ?? x.name).split(' ').pop()[0])}</span>`}<div><strong>${esc(x.name)}</strong><small>${esc(x.sub)}</small><small ${isOpen(r) && isLate(r.at) ? 'class="late"' : ''}>${isOpen(r) ? 'Chờ' : 'Gửi'} ${waited(r.at)}${isOpen(r) ? '' : ' trước'}</small></div></button></li>`; };
  return `<div class="card a-table-card">${tabBar(tabs.map(([k, label, on]) => [k, label, hit.filter(on).length]), v)}
    ${cur || v.q ? `<div class="m-split ${v.open && cur ? 'open' : ''}"><div class="m-list">${finder(v, find)}<ul aria-label="Danh sách">${list.map(row).join('')}</ul>${hint && cur && isOpen(cur) ? `<p class="m-hint">${hint}</p>` : ''}</div>
      ${cur ? `<section class="m-detail" id="detail" tabindex="-1" aria-label="Chi tiết"><button class="btn sm m-back" data-back>${icon('i-left', 'sm')}Danh sách</button>${detail(cur)}</section>` : NONE}</div>`
    : `<div class="empty in">${icon('i-check', 'xl')}<strong>Không có mục nào</strong><p>${tabs[0][0] === v.tab ? 'Bạn đã xử lý hết việc ở đây.' : 'Chưa có dữ liệu ở trạng thái này.'}</p></div>`}</div>`;
}
const PAGE = 8;
function table(key, { rows, tabs, by, text, find, cols, row }) {
  const v = (view[key] ??= { tab: 'ALL', q: '', page: 0 });
  const hit = rows.filter((r) => fold(text(r)).includes(fold(v.q.trim())));
  const list = hit.filter((r) => v.tab === 'ALL' || by(r) === v.tab);
  const pages = Math.max(1, Math.ceil(list.length / PAGE)); v.page = Math.min(v.page, pages - 1);
  const from = v.page * PAGE;
  return `<div class="card a-table-card">${tabBar([['ALL', 'Tất cả', hit.length], ...tabs.map(([k, label]) => [k, label, hit.filter((r) => by(r) === k).length])], v)}
    <div class="a-tools">${finder(v, find)}</div>
    ${list.length ? `<div class="a-scroll" tabindex="0" role="region" aria-label="Bảng dữ liệu"><table class="a-table"><thead><tr>${cols.map((c) => `<th scope="col">${c || '<span class="sr-only">Thao tác</span>'}</th>`).join('')}</tr></thead><tbody>${list.slice(from, from + PAGE).map(row).join('')}</tbody></table></div>
    <div class="a-foot"><span>${from + 1}–${Math.min(from + PAGE, list.length)} trong ${list.length}</span><div><button class="btn sm" data-page="-1" ${v.page ? '' : 'disabled'}>Trước</button><button class="btn sm" data-page="1" ${v.page < pages - 1 ? '' : 'disabled'}>Sau</button></div></div>` : NONE}</div>`;
}
const person = (name, sub) => `<div class="a-who"><span class="avatar" aria-hidden="true">${esc(name.split(' ').pop()[0])}</span><div><strong>${esc(name)}</strong><br><small class="muted">${esc(sub)}</small></div></div>`;
const head = (p, btn = '') => `<div class="a-head"><p>${p}</p>${btn}</div>`;
const act = (a, id, label, cls = '') => `<button class="btn ${cls}" data-act="${a}" data-id="${id}">${label}</button>`;
const facts = (o) => `<dl class="a-facts">${Object.entries(o).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const title = (h, sub, x) => `<div class="m-title"><div><h2>${esc(h)}</h2><p>${sub}</p></div>${status(x.status)}</div>`;
const photo = (img, name) => `<button class="m-photo" data-zoom="${img}" data-name="${esc(name)}" aria-label="Phóng to ảnh ${esc(name)}"><img src="../marketplace/assets/cats/${img}.jpg" alt=""></button>`;
const checks = (list) => `<ul class="m-checks">${list.map(([ok, text]) => `<li class="${ok ? '' : 'warn'}">${icon(ok ? 'i-check' : 'i-alert')}<span>${text}</span></li>`).join('')}</ul>`;
const actions = (html) => `<div class="m-decide">${html}</div>`;
const result = (x) => `<div class="m-result"><strong>${ST[x.status][1]}</strong> bởi ${esc(x.by)}${x.result ? `<br>Biện pháp: ${esc(x.result)}` : ''}${x.reason && !REASON[x.reason] || x.note ? `<br>Lý do: ${esc(x.note ?? x.reason)}` : ''}</div>`;
const past = (u) => (u.penalties.length ? `Đã bị phạt ${u.penalties.length} lần. ${esc(u.penalties[0])}` : 'Chưa từng bị phạt');
const byStatus = (...s) => (x) => s.includes(x.status);
const priceHigh = (l) => l.fair && l.price > l.fair[1];

/* ---------- Tuỳ biến giao diện: lưu trong trình duyệt này ---------- */
const PREFS_KEY = 'stu-moderator-ui';
const BLOCKS = { tiles: 'Số liệu chính', chart: 'Biểu đồ việc đã xử lý', weak: 'Danh mục bị từ chối nhiều', strong: 'Danh mục được duyệt nhiều', waiting: 'Chờ lâu nhất', recent: 'Hoạt động gần đây' };
// Lựa chọn đầu tiên của mỗi mục là mặc định
const LOOK = {
  theme: ['Nền', { light: 'Sáng', dark: 'Tối', auto: 'Theo máy' }],
  accent: ['Màu chủ đạo', { blue: 'Xanh dương', violet: 'Tím', green: 'Xanh lá', orange: 'Cam', pink: 'Hồng' }],
  density: ['Khoảng cách', { cozy: 'Thoải mái', compact: 'Gọn' }],
  nav: ['Menu trái', { full: 'Đầy đủ', mini: 'Chỉ biểu tượng' }],
};
function cleanPrefs(saved) {
  const p = Object.fromEntries(Object.entries(LOOK).map(([k, [, opts]]) => [k, Object.hasOwn(opts, saved?.[k]) ? saved[k] : Object.keys(opts)[0]]));
  const known = (Array.isArray(saved?.blocks) ? saved.blocks : []).filter((b) => Object.hasOwn(BLOCKS, b?.id)).map((b) => [b.id, b.on !== false]);
  // Khối mới thêm sau này chưa có trong bản đã lưu thì xếp cuối và hiện sẵn
  p.blocks = [...new Map([...known, ...Object.keys(BLOCKS).filter((id) => !known.some(([k]) => k === id)).map((id) => [id, true])])].map(([id, on]) => ({ id, on }));
  return p;
}
const readPrefs = () => { try { return JSON.parse(localStorage.getItem(PREFS_KEY)); } catch { return null; } };
let prefs = cleanPrefs(readPrefs());
const systemDark = matchMedia('(prefers-color-scheme: dark)');
function applyPrefs() {
  const root = document.documentElement.dataset;
  root.theme = prefs.theme === 'auto' ? (systemDark.matches ? 'dark' : 'light') : prefs.theme;
  root.accent = prefs.accent; root.density = prefs.density; root.nav = prefs.nav;
  // Menu chỉ còn biểu tượng thì rê chuột phải thấy tên
  $$('.a-nav :is(a, button)').forEach((a) => { a.title = prefs.nav === 'mini' ? $('span', a).textContent : ''; });
}
systemDark.addEventListener('change', applyPrefs);
function setPrefs(next) {
  prefs = next; applyPrefs(); paint();
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { toast('Trình duyệt không cho lưu, tải lại trang sẽ về mặc định.'); }
}
function renderTune() {
  $('#tuneBody').innerHTML = Object.entries(LOOK).map(([k, [label, opts]]) => `<fieldset><legend>${label}</legend><div class="m-seg ${k === 'accent' ? 'dots' : ''}">${Object.entries(opts).map(([v, name]) => `<label><input type="radio" name="${k}" value="${v}" ${prefs[k] === v ? 'checked' : ''}>${k === 'accent' ? `<i class="m-dot" data-accent="${v}"></i>` : ''}<span>${name}</span></label>`).join('')}</div></fieldset>`).join('')
    + `<fieldset><legend>Khối ở trang Tổng quan</legend><ul class="m-blocks">${prefs.blocks.map((b, i) => `<li><label><input type="checkbox" role="switch" class="switch" data-block="${b.id}" ${b.on ? 'checked' : ''}><span>${BLOCKS[b.id]}</span></label><button type="button" class="icon-btn" data-move="-1" data-id="${b.id}" aria-label="Đưa ${BLOCKS[b.id]} lên" ${i ? '' : 'disabled'}>${icon('i-down', 'sm up')}</button><button type="button" class="icon-btn" data-move="1" data-id="${b.id}" aria-label="Đưa ${BLOCKS[b.id]} xuống" ${i < prefs.blocks.length - 1 ? '' : 'disabled'}>${icon('i-down', 'sm')}</button></li>`).join('')}</ul></fieldset>
    <p class="muted">Thay đổi được lưu ngay, chỉ trên trình duyệt này.</p>`;
}

/* ---------- Các màn ---------- */
const SCREENS = {
  overview: { title: 'Tổng quan', render() {
    const open = Object.entries(QUEUES).flatMap(([key, rows]) => rows.filter(isOpen).map((x) => ({ key, x, name: x.title ?? x.target }))).sort((a, b) => a.x.at - b.x.at);
    const late = open.filter(({ x }) => isLate(x.at)), past = history.slice(-range), total = (k) => past.reduce((s, h) => s + h[k], 0);
    const wait = (key) => { const n = late.filter((o) => o.key === key).length; return { href: '#' + key, late: n, sub: n ? `${n} việc quá ${LATE_HOURS} giờ` : 'Đều trong hạn' }; };
    const count = (key) => QUEUES[key].filter(isOpen).length;
    // Mỗi khối là một ô trong lưới; thứ tự và ẩn/hiện do phần Tuỳ biến giao diện quyết định
    const blocks = {
      tiles: () => `<div class="d-tiles">${tile('Tin chờ duyệt', count('listings'), wait('listings'))}${tile('Báo cáo vi phạm', count('reports'), wait('reports'))}${tile('Quá hạn', late.length, { href: `#${late[0]?.key ?? 'reports'}`, go: late[0]?.x.id, of: open.length, late: late.length, sub: `chờ hơn ${LATE_HOURS} giờ` })}
        ${tile('Đã xử lý', total(0) + total(1), { href: '#logs', tab: 'ALL', values: past.map(([a, b]) => a + b) })}${tile('Tin đã xét', total(0), { href: '#logs', tab: 'listings', values: past.map(([a]) => a) })}${tile('Báo cáo đã xong', total(1), { href: '#logs', tab: 'reports', values: past.map(([, b]) => b) })}</div>`,
      chart: () => barChart('Việc đã xử lý theo ngày', past.map(([a, b], i) => ({ d: hrs((past.length - 1 - i) * 24), v: a + b })), (v) => `${v} việc`, String),
      weak: () => meters('Danh mục bị từ chối nhiều nhất', [...approval].reverse().slice(0, 3).map((c) => ({ ...c, pct: 100 - c.ok, label: `${100 - c.ok}% từ chối` })), 'bad'),
      strong: () => meters('Danh mục được duyệt nhiều nhất', approval.slice(0, 3).map((c) => ({ ...c, pct: c.ok, label: `${c.ok}% duyệt` })), 'good'),
      waiting: () => `<section class="card"><div class="a-card-head"><h2>Chờ lâu nhất</h2></div>${open.length ? `<ul class="a-list">${open.slice(0, 5).map(({ key, x, name }) => `<li><a href="#${key}" data-go="${x.id}"><div class="grow"><strong>${esc(name)}</strong><small>${SCREENS[key].title}</small></div><span class="${isLate(x.at) ? 'd-late' : 'muted'} a-nowrap">${waited(x.at)}</span>${icon('i-right', 'sm')}</a></li>`).join('')}</ul>` : '<p class="muted">Bạn đã xử lý hết việc.</p>'}</section>`,
      recent: () => `<section class="card"><div class="a-card-head"><h2>Hoạt động gần đây</h2><a href="#logs">Xem nhật ký</a></div><ul class="a-list">${logs.slice(0, 5).map((l) => `<li><div><span class="avatar" aria-hidden="true">${esc(l.who.split(' ').pop()[0])}</span><div class="grow"><strong>${esc(l.who)}</strong> · ${esc(l.action)}: ${esc(l.target)}<small>${dayTime(l.at)}</small></div></div></li>`).join('')}</ul></section>`,
    };
    const shown = prefs.blocks.filter((b) => b.on);
    return head(`Xin chào, ${ME}. ${open.length ? `Còn ${open.length} việc đang chờ xử lý.` : 'Không còn việc nào đang chờ.'}`, `${rangePick()}<button class="btn" data-tune>${icon('i-sliders', 'sm')}Tuỳ biến</button>`)
      + (shown.length ? `<div class="d-grid">${shown.map((b) => blocks[b.id]()).join('')}</div>` : `<div class="card empty in">${icon('i-sliders', 'xl')}<strong>Bạn đang ẩn hết các khối</strong><p>Mở phần tuỳ biến để hiện lại.</p></div>`);
  } },

  listings: { title: 'Duyệt tin đăng', render: () => head('Tin được duyệt sẽ hiện ngay trên trang mua sắm.') + split('listings', {
    rows: listings, find: 'Tìm tiêu đề, người bán', text: (l) => `${l.title} ${l.id} ${userOf(l.seller).name}`, hint: 'Bấm vào một mục rồi dùng <kbd>↑</kbd> <kbd>↓</kbd> để chuyển, <kbd>A</kbd> duyệt, <kbd>R</kbd> từ chối.',
    tabs: [['PENDING', 'Chờ duyệt', byStatus('PENDING')], ['PRICE', 'Giá bất thường', (l) => l.status === 'PENDING' && priceHigh(l)], ['APPROVED', 'Đã duyệt', byStatus('APPROVED')], ['REJECTED', 'Đã từ chối', byStatus('REJECTED')]],
    item: (l) => ({ img: l.img, name: l.title, sub: `${money(l.price)} · ${userOf(l.seller).name}` }),
    detail(l) {
      const u = userOf(l.seller), words = scan(`${l.title}\n${l.desc}`);
      return title(l.title, `#${l.id} · ${l.cat} · gửi lúc ${dayTime(l.at)}`, l)
        + `<div class="m-top">${photo(l.img, l.title)}<div><p class="m-price">${money(l.price)}</p><p class="muted">${l.cond}</p><h3 style="margin-top:14px">Kiểm tra nhanh</h3>${checks([
          [!words.length, words.length ? `Có từ khoá cần xem: ${words.map((k) => `“${esc(k.word)}”`).join(', ')}` : 'Không có từ khoá cấm'],
          [!priceHigh(l), !l.fair ? 'Chưa đủ dữ liệu giá tham khảo' : `${priceHigh(l) ? 'Giá cao hơn mức tham khảo' : 'Giá hợp lý, tham khảo'} ${money(l.fair[0])} – ${money(l.fair[1])}`],
          [!u.penalties.length, past(u)]])}</div></div>
        <div><h3>Mô tả</h3><p class="m-text">${marked(l.desc)}</p></div><div><h3>Người bán</h3>${person(u.name, `${u.code} · ${u.posts} tin đã đăng`)}</div>`
        + (isOpen(l) ? actions(act('reject', l.id, 'Từ chối', 'danger') + act('approve', l.id, `${icon('i-check', 'sm')}Duyệt tin`, 'primary')) : result(l));
    } }) },

  reports: { title: 'Báo cáo vi phạm', render: () => head('Vi phạm trong tin đăng, tài khoản, trò chuyện và giao dịch. Nhận báo cáo trước khi xử lý để người khác không làm trùng.') + split('reports', {
    rows: reports, find: 'Tìm đối tượng, tên, mã giao dịch', text: (r) => `${r.target} ${r.from} ${userOf(r.user).name} ${r.deal?.code ?? ''}`,
    tabs: [['PENDING', 'Chưa nhận', byStatus('PENDING')], ['INVESTIGATING', 'Đang xử lý', byStatus('INVESTIGATING')], ['RESOLVED', 'Đã giải quyết', byStatus('RESOLVED')], ['DISMISSED', 'Đã bác bỏ', byStatus('DISMISSED')]],
    item: (r) => ({ img: r.img, who: userOf(r.user).name, name: r.target, sub: `${TARGET[r.type]} · ${REASON[r.reason]}` }),
    detail(r) {
      const u = userOf(r.user);
      return title(r.target, `${TARGET[r.type]}${r.deal ? ` ${r.deal.code}` : ''} · báo cáo lúc ${dayTime(r.at)}`, r)
        + facts({ 'Lý do': REASON[r.reason], 'Người báo cáo': esc(r.from), ...(r.deal && { 'Giá đã chốt': money(r.deal.price), 'Nơi gặp': esc(r.deal.place) }) })
        + `<div><h3>Nội dung báo cáo</h3><p class="m-text">${esc(r.text)}</p></div>${r.quote ? `<div><h3>${TARGET[r.type]} bị báo cáo</h3><blockquote class="m-quote">${esc(r.quote)}</blockquote></div>` : ''}${r.deal ? `<div><h3>Người bán phản hồi</h3><p class="m-text ${r.deal.reply ? '' : 'muted'}">${esc(r.deal.reply || 'Chưa phản hồi.')}</p></div><div><h3>Diễn biến giao dịch</h3><ol class="m-time">${r.deal.steps.map(([h, text]) => `<li>${esc(text)}<small>${dayTime(hrs(h))}</small></li>`).join('')}</ol></div>` : ''}${r.img ? `<div style="max-width:260px"><h3>Ảnh trong tin</h3>${photo(r.img, r.target)}</div>` : ''}
        <div><h3>Người bị báo cáo</h3>${person(u.name, `${u.code} · ${u.posts} tin đã đăng`)}<div style="margin-top:10px">${checks([[!u.penalties.length, past(u)]])}</div></div>`
        + (r.status === 'PENDING' ? actions(act('take', r.id, 'Nhận xử lý', 'primary')) : isOpen(r) ? actions(act('dismiss', r.id, 'Bác bỏ') + act('resolve', r.id, 'Chọn biện pháp', 'primary')) : result(r));
    } }) },

  keywords: { title: 'Từ khoá cấm', render: () => head('Tin đăng được dò theo danh sách này trước khi vào hàng chờ.', `<button class="btn primary" data-act="keyword">${icon('i-plus', 'sm')}Thêm từ khoá</button>`)
    + `<section class="card m-scan"><label class="a-field">Kiểm tra thử một đoạn văn<textarea id="scanText" maxlength="1000" placeholder="Dán nội dung tin đăng vào đây">${esc(view.scan ?? '')}</textarea></label><div id="scanOut" role="status">${scanResult(view.scan ?? '')}</div></section>`
    + table('keywords', {
      rows: keywords, by: (k) => k.level, tabs: ['REJECT', 'FLAG'].map((s) => [s, ST[s][1]]), text: (k) => `${k.word} ${k.cat}`, find: 'Tìm từ khoá', cols: ['Từ khoá', 'Nhóm', 'Khi phát hiện', 'Đang bật', ''],
      row: (k) => `<tr><td><strong>${esc(k.word)}</strong></td><td>${esc(k.cat)}</td><td>${status(k.level)}</td><td><input type="checkbox" role="switch" class="switch" data-toggle="${k.id}" aria-label="Bật từ khoá ${esc(k.word)}" ${k.active ? 'checked' : ''}></td><td><div class="a-row">${act('keyword', k.id, 'Sửa', 'sm')}${act('delKeyword', k.id, 'Xoá', 'sm danger')}</div></td></tr>`,
    }) },

  logs: { title: 'Nhật ký', render: () => head('Ai đã làm gì, lúc nào, vì sao. Chỉ xem, không sửa hay xoá được.') + table('logs', {
    rows: logs, by: (l) => l.kind, tabs: [['listings', 'Tin đăng'], ['reports', 'Báo cáo'], ['keywords', 'Từ khoá']], text: (l) => `${l.who} ${l.action} ${l.target} ${l.reason}`, find: 'Tìm người thực hiện, đối tượng',
    cols: ['Thời gian', 'Người thực hiện', 'Hành động', 'Đối tượng', 'Lý do'],
    row: (l) => `<tr><td class="a-nowrap">${dayTime(l.at)}</td><td>${esc(l.who)}</td><td>${esc(l.action)}</td><td>${esc(l.target)}</td><td>${esc(l.reason || '—')}</td></tr>`,
  }) },
};
function scanResult(text) {
  if (!text.trim()) return '';
  const hits = scan(text);
  if (!hits.length) return `${status('APPROVED', 'Không có từ khoá cấm')}`;
  return `${status(hits.some((k) => k.level === 'REJECT') ? 'REJECT' : 'FLAG')}<p class="m-text" style="margin-top:8px">${marked(text)}</p>`;
}

/* ---------- Điều hướng theo #hash ---------- */
const current = () => (SCREENS[location.hash.slice(1)] ? location.hash.slice(1) : 'overview');
function paint() {
  $('#screen').innerHTML = SCREENS[current()].render();
  Object.entries(QUEUES).forEach(([key, rows]) => { $(`[data-count="${key}"]`).textContent = rows.filter(isOpen).length || ''; });
}
function route() {
  const id = current();
  $$('.a-nav a').forEach((a) => (a.hash === '#' + id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  $('.a-nav a[aria-current]').scrollIntoView({ block: 'nearest', inline: 'nearest' });
  document.title = `${SCREENS[id].title} · Kiểm duyệt STU Marketplace (demo)`;
  $('#crumb').textContent = SCREENS[id].title;
  const box = $('#screen'); box.classList.remove('a-screen'); void box.offsetWidth; box.classList.add('a-screen');
  paint(); enter(); scrollTo(0, 0);
}
addEventListener('hashchange', () => { route(); $('#main').focus({ preventScroll: true }); });
// Mở thẳng một mục đang chờ từ trang tổng quan hoặc ô tìm kiếm
function openItem(key, id) {
  const x = QUEUES[key].find((r) => r.id === id);
  view[key] = { tab: x.status, q: '', id, open: true, ids: [] };
  if (current() === key) { paint(); $('#detail').focus(); } else location.hash = key;
}

function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  $('.toast-host').append(t); setTimeout(() => t.remove(), 3200);
}

/* ---------- Hộp thoại dùng chung ---------- */
const dlg = $('#dlg');
let onSave = null;
function dialog(name, body, { ok, danger, save, zoom } = {}) {
  $('#dlgTitle').textContent = name; $('#dlgBody').innerHTML = body;
  $('#dlgOk').hidden = !ok; $('#dlgOk').textContent = ok ?? ''; $('#dlgOk').className = `btn ${danger ? 'solid-danger' : 'primary'}`;
  $('#dlgCancel').textContent = ok ? 'Quay lại' : 'Đóng';
  dlg.classList.toggle('m-zoom', !!zoom);
  onSave = save; dlg.showModal();
}
// save trả về chuỗi = thông báo lỗi, giữ hộp thoại mở
$('#dlgForm').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!onSave) return dlg.close();
  const error = onSave(Object.fromEntries([...new FormData(e.target)].map(([k, v]) => [k, v.trim()])));
  if (error) { $('#dlgError').textContent = error; return; }
  dlg.close(); refresh();
});
dlg.addEventListener('close', () => { $('#dlgError').textContent = ''; });
$$('[data-close]').forEach((b) => b.addEventListener('click', () => dlg.close()));
// Vẽ lại sau một quyết định; đưa con trỏ vào mục kế tiếp để làm tiếp bằng bàn phím
function refresh() { paint(); ($('#detail') ?? $('#main')).focus({ preventScroll: true }); $('.m-split.open')?.scrollIntoView({ block: 'start' }); }

const reasonBox = (list, label = 'Lý do (gửi cho người dùng và lưu nhật ký)') => `<label class="a-field">${label}<textarea name="reason" required maxlength="300"></textarea></label>${list.length ? `<div class="a-chips">${list.map((r) => `<button type="button" class="pill" data-reason>${r}</button>`).join('')}</div>` : ''}`;
const find = (id) => QUEUES[current()].find((x) => x.id === id);
const close = (x, st, more) => { Object.assign(x, { status: st, by: ME, ...more }); history.at(-1)[current() === 'listings' ? 0 : 1]++; };
const needReason = 'Hãy nhập lý do.';

const ACTIONS = {
  approve(id) {
    const l = find(id); close(l, 'APPROVED'); log('listings', 'Duyệt tin', l.title); toast('Đã duyệt, tin đang hiển thị.'); refresh();
  },
  reject(id) {
    const l = find(id);
    dialog('Từ chối tin này?', `<p><strong>${esc(l.title)}</strong></p>` + reasonBox(['Ảnh mờ hoặc không đúng sản phẩm', 'Giá không hợp lý', 'Hàng cấm', 'Có thông tin liên lạc ngoài sàn']), { ok: 'Từ chối', danger: true, save({ reason }) {
      if (!reason) return needReason;
      close(l, 'REJECTED', { reason }); log('listings', 'Từ chối tin', l.title, reason); toast('Đã từ chối và gửi lý do.');
    } });
  },
  take(id) {
    const r = find(id); r.status = 'INVESTIGATING'; r.by = ME; log('reports', 'Nhận xử lý báo cáo', r.target);
    toast('Bạn đã nhận báo cáo này.'); openItem('reports', id);
  },
  dismiss(id) {
    const r = find(id);
    dialog('Bác bỏ báo cáo?', `<p>Đối tượng bị báo cáo không bị xử lý gì.</p>` + reasonBox(['Không có dấu hiệu vi phạm', 'Báo cáo thiếu thông tin', 'Báo cáo trùng'], 'Lý do'), { ok: 'Bác bỏ', save({ reason }) {
      if (!reason) return needReason;
      close(r, 'DISMISSED', { note: reason }); log('reports', 'Bác bỏ báo cáo', r.target, reason); toast('Đã bác bỏ báo cáo.');
    } });
  },
  resolve(id) {
    const r = find(id), u = userOf(r.user);
    // Chỉ báo cáo về tài khoản mới được khoá tài khoản, giống trang thật
    const opts = [...(r.deal ? [['SETTLE', 'Hai bên đã thống nhất', 'Giao dịch được ghi là hoàn tất.'], ['CANCEL', 'Huỷ giao dịch', 'Sàn không giữ tiền; hai bên tự trả lại hàng và tiền.']] : []), ['WARN', 'Cảnh cáo', `Gửi nhắc nhở tới ${u.name}.`], ...(r.type === 'USER' ? [['BAN', 'Khoá tạm thời', 'Không đăng nhập được, tin đang đăng bị ẩn.'], ['PERM', 'Khoá vĩnh viễn', 'Tài khoản và tin bị xoá hẳn khi dọn dẹp sau 30 ngày.']] : r.deal ? [] : [['REMOVE', 'Gỡ nội dung', `${TARGET[r.type]} không còn hiển thị.`]])];
    dialog('Chọn biện pháp', `<fieldset class="m-opts"><legend class="sr-only">Biện pháp</legend>${opts.map(([v, name, sub], i) => `<label><input type="radio" name="how" value="${v}" ${i ? '' : 'checked'}><span><strong>${name}</strong><small>${esc(sub)}</small></span></label>`).join('')}</fieldset>
      <label class="a-field" id="banDays" hidden>Số ngày khoá<input name="days" type="number" min="1" max="90" value="7" required disabled></label>` + reasonBox([]), { ok: 'Xác nhận', danger: true, save({ how, days, reason }) {
      if (!reason) return needReason;
      const name = opts.find(([v]) => v === how)[1] + (how === 'BAN' ? ` ${days} ngày` : '');
      if (['WARN', 'BAN', 'PERM'].includes(how)) u.penalties.unshift(`${name}: ${reason}`);
      close(r, 'RESOLVED', { result: name, note: reason }); log('reports', name, r.deal ? `${r.deal.code} · ${r.target}` : r.target, reason); toast('Đã xử lý báo cáo.');
    } });
  },
  keyword(id) {
    const k = keywords.find((x) => x.id === id), opts = (list, cur) => list.map(([v, t]) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${t}</option>`).join('');
    dialog(k ? 'Sửa từ khoá' : 'Thêm từ khoá', `<label class="a-field">Từ khoá<input name="word" required maxlength="100" autocomplete="off" value="${esc(k?.word ?? '')}"></label><div class="a-pair"><label class="a-field">Nhóm<select name="cat">${opts(KW_CATS.map((c) => [c, c]), k?.cat)}</select></label><label class="a-field">Khi phát hiện<select name="level">${opts([['FLAG', ST.FLAG[1]], ['REJECT', ST.REJECT[1]]], k?.level)}</select></label></div>`, { ok: k ? 'Lưu' : 'Thêm', save({ word, cat, level }) {
      if (!word) return 'Hãy nhập từ khoá.';
      if (keywords.some((x) => x !== k && x.word.toLowerCase() === word.toLowerCase())) return 'Từ khoá này đã có.';
      if (k) Object.assign(k, { word, cat, level }); else keywords.unshift({ id: Math.max(600, ...keywords.map((x) => x.id)) + 1, word, cat, level, active: true });
      log('keywords', k ? 'Sửa từ khoá' : 'Thêm từ khoá', word); toast('Đã lưu từ khoá.');
    } });
  },
  delKeyword(id) {
    const k = keywords.find((x) => x.id === id);
    dialog(`Xoá từ khoá “${k.word}”?`, '<p>Tin mới sẽ không còn bị dò theo từ này. Chỉ muốn tạm ngừng thì tắt công tắc.</p>', { ok: 'Xoá', danger: true, save() { keywords.splice(keywords.indexOf(k), 1); log('keywords', 'Xoá từ khoá', k.word); toast('Đã xoá từ khoá.'); } });
  },
};

/* ---------- Sự kiện ---------- */
function pick(id) {
  Object.assign(view[current()], { id, open: true }); paint();
  // Điện thoại ẩn danh sách khi mở chi tiết nên con trỏ phải vào phần chi tiết
  const item = $(`[data-item="${id}"]`); if (item.offsetParent) item.focus(); else { $('#detail').focus({ preventScroll: true }); $('.m-split').scrollIntoView({ block: 'start' }); }
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-act]'); if (a) return ACTIONS[a.dataset.act](+a.dataset.id);
  const v = view[current()];
  const item = e.target.closest('[data-item]'); if (item) return pick(+item.dataset.item);
  if (e.target.closest('[data-back]')) { v.open = false; paint(); return $(`[data-item="${v.id}"]`).focus(); }
  const z = e.target.closest('[data-zoom]'); if (z) return dialog(z.dataset.name, `<img src="../marketplace/assets/cats/${z.dataset.zoom}.jpg" alt="${esc(z.dataset.name)}">`, { zoom: true });
  const tab = e.target.closest('[data-tab]'); if (tab) { Object.assign(v, { tab: tab.dataset.tab, page: 0, id: 0, ids: [], open: false }); paint(); return $(`[data-tab="${v.tab}"]`).focus(); }
  const pg = e.target.closest('[data-page]'); if (pg) { v.page += +pg.dataset.page; return paint(); }
  const r = e.target.closest('[data-reason]'); if (r) return ($('#dlgBody textarea').value = r.textContent);
  const go = e.target.closest('[data-go]'); if (go) { e.preventDefault(); $('#topQ').value = ''; $('#suggest').hidden = true; return openItem(go.hash.slice(1), +go.dataset.go); }
  $$('[data-pop]').forEach((b) => { const p = document.getElementById(b.dataset.pop), open = b.contains(e.target) ? p.hidden : false; if (!open && p.contains(e.target) && !e.target.closest('a')) return; p.hidden = !open; b.setAttribute('aria-expanded', open); });
  if (!e.target.closest('.a-search')) $('#suggest').hidden = true;
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    $('#suggest').hidden = true;
    $$('[data-pop][aria-expanded="true"]').forEach((b) => { document.getElementById(b.dataset.pop).hidden = true; b.setAttribute('aria-expanded', false); b.focus(); });
    return;
  }
  // Phím tắt chỉ chạy khi con trỏ đang ở trong hàng chờ, để không duyệt nhầm lúc đang gõ
  if (dlg.open || e.ctrlKey || e.metaKey || e.altKey || e.repeat || !e.target.closest('.m-split') || e.target.matches('input')) return;
  const v = view[current()], step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  if (step) { e.preventDefault(); const id = v.ids[v.ids.indexOf(v.id) + step]; if (id) pick(id); return; }
  const go = { a: 'approve', r: 'reject' }[e.key.toLowerCase()], btn = go && $(`#detail [data-act="${go}"]`);
  if (btn) { e.preventDefault(); btn.click(); }
});
$('#screen').addEventListener('input', (e) => {
  if (e.target.id === 'scanText') { view.scan = e.target.value; $('#scanOut').innerHTML = scanResult(view.scan); return; }
  if (!e.target.matches('[data-q]')) return;
  const v = view[current()], pos = e.target.selectionStart; v.q = e.target.value; v.page = 0;
  if (e.isComposing) return; // đang gõ dấu tiếng Việt: chờ gõ xong mới vẽ lại
  paint(); const q = $('[data-q]'); q.focus(); q.setSelectionRange(pos, pos);
});
$('#screen').addEventListener('compositionend', (e) => { if (e.target.matches('[data-q]')) e.target.dispatchEvent(new Event('input', { bubbles: true })); });
$('#screen').addEventListener('change', (e) => {
  if (!e.target.matches('[data-toggle]')) return;
  const k = keywords.find((x) => x.id === +e.target.dataset.toggle); k.active = e.target.checked;
  log('keywords', `${k.active ? 'Bật' : 'Tắt'} từ khoá`, k.word); toast(`Đã ${k.active ? 'bật' : 'tắt'} “${k.word}”.`);
  paint(); $(`[data-toggle="${k.id}"]`)?.focus();
});
$('#dlgBody').addEventListener('change', (e) => {
  if (e.target.name !== 'how') return;
  const box = $('#banDays'); box.hidden = e.target.value !== 'BAN'; $('input', box).disabled = box.hidden;
});

/* ---------- Ngăn tuỳ biến ---------- */
const tune = $('#tune');
document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-tune]')) return;
  $$('[data-pop]').forEach((b) => { document.getElementById(b.dataset.pop).hidden = true; b.setAttribute('aria-expanded', false); });
  renderTune(); tune.showModal();
});
tune.addEventListener('click', (e) => {
  if (e.target === tune || e.target.closest('[data-tune-close]')) return tune.close();
  if (e.target.closest('#tuneReset')) { setPrefs(cleanPrefs(null)); renderTune(); return toast('Đã về giao diện mặc định.'); }
  const mv = e.target.closest('[data-move]'); if (!mv) return;
  const list = [...prefs.blocks], i = list.findIndex((b) => b.id === mv.dataset.id), j = i + +mv.dataset.move;
  [list[i], list[j]] = [list[j], list[i]];
  setPrefs({ ...prefs, blocks: list }); renderTune();
  // Tới đầu hoặc cuối danh sách thì nút vừa bấm bị tắt, chuyển con trỏ sang nút còn lại
  const btns = $$(`[data-id="${mv.dataset.id}"]`, tune); (btns.find((b) => b.dataset.move === mv.dataset.move && !b.disabled) ?? btns.find((b) => !b.disabled)).focus();
});
tune.addEventListener('change', (e) => {
  const { name, value, checked, dataset } = e.target;
  setPrefs(dataset.block ? { ...prefs, blocks: prefs.blocks.map((b) => (b.id === dataset.block ? { ...b, on: checked } : b)) } : { ...prefs, [name]: value });
});

/* ---------- Tìm nhanh trên thanh đầu trang ---------- */
$('#topQ').addEventListener('input', (e) => {
  const q = fold(e.target.value.trim()), box = $('#suggest'); box.hidden = !q; if (!q) return;
  const hits = Object.entries(QUEUES).flatMap(([key, rows]) => rows.map((x) => [key, x.id, x.title ?? x.target, x.deal?.code ?? x.id])).filter(([, , a, b]) => fold(`${a} ${b}`).includes(q)).slice(0, 6);
  box.innerHTML = hits.map(([key, id, name]) => `<li><a href="#${key}" data-go="${id}">${icon('i-search', 'sm')}${esc(name)}<small>${SCREENS[key].title}</small></a></li>`).join('') || '<li class="muted" style="padding:10px 12px">Không tìm thấy.</li>';
});
$('#topSearch').addEventListener('submit', (e) => { e.preventDefault(); $('#suggest [data-go]')?.click(); });

applyPrefs();
route();
