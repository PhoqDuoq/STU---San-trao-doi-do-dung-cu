// Demo tĩnh: dữ liệu mẫu trong file này, không gọi API; tải lại trang là về trạng thái ban đầu.
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const money = (n) => n.toLocaleString('vi-VN') + ' đ';
const icon = (id, cls = '') => `<svg class="icon ${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
const ago = (days, hour = 9, min = 0) => { const d = new Date(); d.setDate(d.getDate() - days); d.setHours(hour, min, 0, 0); return d > new Date() ? new Date() : d; };
const day = (d) => d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
const dayTime = (d) => `${d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} · ${day(d)}`;
const fold = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

/* ---------- Dữ liệu mẫu ---------- */
const ME = 'Hoài An';
// [họ tên, MSSV, xác thực, trạng thái, số tin, tham gia (ngày trước)]
const users = [
  ['Nguyễn Minh Triết', 'DH52100123', 'VERIFIED', 'ACTIVE', 8, 210], ['Võ Thị Mai', 'DH52104477', 'VERIFIED', 'ACTIVE', 5, 180],
  ['Ngô Gia Linh', 'DH52301122', 'PENDING', 'ACTIVE', 1, 3], ['Phạm Quốc Bảo', 'DH52200871', 'VERIFIED', 'ACTIVE', 12, 320],
  ['Trần Thị Thu Hà', 'DH52103401', 'VERIFIED', 'ACTIVE', 4, 150], ['Phạm Văn Vũ', 'DH51905560', 'VERIFIED', 'LOCKED', 6, 400],
  ['Trương Minh Khoa', 'DH51904455', 'PENDING', 'ACTIVE', 0, 2], ['Lê Tuấn', 'DH51903318', 'REJECTED', 'LOCKED', 3, 90],
  ['Nguyễn Thành Long', 'DH52002010', 'VERIFIED', 'ACTIVE', 9, 260], ['Đặng Ngọc Hân', 'DH52202764', 'VERIFIED', 'ACTIVE', 15, 300],
  ['Huỳnh Phúc', 'DH52300945', 'PENDING', 'ACTIVE', 0, 1], ['Bùi Thanh Tùng', 'DH51801127', 'VERIFIED', 'DELETED', 0, 700],
].map(([name, code, verify, status, posts, joined], i) => ({ id: 101 + i, name, code, email: `${code.toLowerCase()}@student.stu.edu.vn`, verify, status, posts, joined: ago(joined), penalties: status === 'LOCKED' ? [{ at: ago(4), text: 'Khoá tài khoản: nhận cọc rồi chặn liên lạc' }] : [] }));
const staff = [
  { id: 11, name: 'Minh Triết', email: 'triet.mod@stu.edu.vn', active: true, done: 128, last: ago(0, 8, 40) },
  { id: 12, name: 'Lê Hoàng', email: 'hoang.mod@stu.edu.vn', active: true, done: 96, last: ago(0, 7, 15) },
  { id: 13, name: 'Kim Ngân', email: 'ngan.mod@stu.edu.vn', active: false, done: 41, last: ago(22, 16) },
];
const cats = [
  [1, 'Sách & giáo trình', 'c-book', null, 64], [2, 'Giáo trình đại cương', '', 1, 38], [3, 'Sách chuyên ngành', '', 1, 26],
  [4, 'Laptop, máy tính', 'c-laptop', null, 41], [5, 'Laptop', '', 4, 29], [6, 'Linh kiện', '', 4, 12],
  [7, 'Điện thoại, máy tính bảng', 'c-phone', null, 33], [8, 'Đồ dùng học tập', 'c-calc', null, 52], [9, 'Dụng cụ kỹ thuật', 'c-ruler', null, 18],
  [10, 'Dụng cụ thí nghiệm', 'c-flask', null, 11], [11, 'Đồ dùng phòng trọ', 'c-home', null, 27], [12, 'Đồ điện gia dụng cũ', 'c-home', null, 0],
].map(([id, name, ic, parent, posts]) => ({ id, name, icon: ic, parent, posts, active: id !== 12 }));
const listings = [
  ['Giáo trình Giải tích 1 – NXB ĐHQG, còn sạch', 1, 'sach', 45000, 101, 'PUBLISHED', 1, 86], ['Laptop Dell Inspiron 15 i5, 8GB, SSD 256GB', 4, 'laptop', 7900000, 104, 'PUBLISHED', 2, 412],
  ['Máy tính Casio fx-580VN X chính hãng', 8, 'hoctap', 420000, 110, 'PUBLISHED', 1, 205], ['Bộ thước vẽ kỹ thuật + compa Ý', 9, 'kythuat', 120000, 102, 'PENDING_REVIEW', 0, 0],
  ['Quạt bàn Senko B1612 – chạy êm', 11, 'phongtro', 150000, 109, 'PUBLISHED', 5, 74], ['iPad Gen 9 64GB, kèm bút cảm ứng', 7, 'dienthoai', 5200000, 110, 'SOLD', 14, 530],
  ['Áo blouse phòng thí nghiệm size M', 10, 'thinghiem', 60000, 105, 'PENDING_REVIEW', 0, 0], ['Bán đề thi cuối kỳ CTDL&GT có đáp án', 1, 'sach', 50000, 108, 'REJECTED', 3, 12],
  ['Bộ Arduino Uno R3 + 37 cảm biến', 9, 'kythuat', 350000, 104, 'PUBLISHED', 6, 143], ['Nồi cơm điện Sharp 1.2L', 11, 'phongtro', 220000, 109, 'HIDDEN', 20, 58],
].map(([title, cat, img, price, seller, status, days, views], i) => ({ id: 2201 + i, title, cat, img, price, seller, status, at: ago(days, 10 + (i % 8), 12), views, reason: status === 'REJECTED' ? 'Nội dung vi phạm quy định của trường' : '' }));
const packs = [
  { id: 1, code: 'BOOST_3_DAYS', name: 'Đẩy tin 3 ngày', price: 15000, days: 3, desc: 'Tin lên đầu danh mục trong 3 ngày.', active: true },
  { id: 2, code: 'BOOST_7_DAYS', name: 'Đẩy tin 7 ngày', price: 30000, days: 7, desc: 'Lên đầu danh mục và trang chủ trong 7 ngày.', active: true },
  { id: 3, code: 'VIP_15_DAYS', name: 'Tin nổi bật 15 ngày', price: 55000, days: 15, desc: 'Ghim nổi bật kèm nhãn riêng trên thẻ tin.', active: true },
  { id: 4, code: 'NEW_TERM', name: 'Ưu đãi đầu học kỳ', price: 9000, days: 3, desc: 'Gói giảm giá dịp nhập học.', active: false },
];
const invoices = Array.from({ length: 60 }, (_, i) => {
  const p = packs[[0, 1, 0, 2, 1, 0, 1][i % 7]], status = i < 2 ? 'PENDING' : i % 11 === 5 ? 'FAILED' : i % 13 === 8 ? 'EXPIRED' : 'PAID';
  return { id: 900 - i, code: `INV-${900 - i}`, user: [101, 104, 110, 102, 109, 105][i % 6], listing: 2201 + (i % 6), pack: p.id, packName: p.name, amount: p.price, status, at: ago(Math.floor(i / 2), 8 + (i * 5) % 12, (i * 7) % 60) };
});
// kind: account = tài khoản, content = kiểm duyệt nội dung, config = cấu hình
const CAT_IMG = { 1: 'sach', 4: 'laptop', 7: 'dienthoai', 8: 'hoctap', 9: 'kythuat', 10: 'thinghiem', 11: 'phongtro' };
const logs = [
  [0, 8, 'Minh Triết', 'content', 'Duyệt tin', 'Laptop Dell Inspiron 15', ''],
  [1, 16, ME, 'config', 'Sửa gói đẩy tin', 'BOOST_7_DAYS', 'Giá 35.000 đ thành 30.000 đ'], [3, 14, 'Minh Triết', 'content', 'Từ chối tin', 'Bán đề thi cuối kỳ', 'Nội dung vi phạm quy định của trường'],
  [4, 10, ME, 'account', 'Khoá tài khoản', 'Phạm Văn Vũ', 'Nhận cọc rồi chặn liên lạc'], [4, 9, 'Lê Hoàng', 'content', 'Cảnh cáo', 'Lê Tuấn', 'Đăng nhiều tin trùng nhau'],
  [22, 16, ME, 'account', 'Tắt quyền kiểm duyệt', 'Kim Ngân', 'Nghỉ thực tập'], [30, 9, ME, 'config', 'Thêm danh mục', 'Dụng cụ thí nghiệm', ''],
].map(([d, h, who, kind, action, target, reason]) => ({ at: ago(d, h), who, kind, action, target, reason }));
const queue = [['Tin chờ duyệt', 4, 'listings', 'i-file', 1], ['Báo cáo vi phạm', 6, 'reports', 'i-flag', 3]];

// Mốc bắt đầu bị khoá / ẩn; quá 30 ngày thì vào danh sách chờ xoá
const KEEP_DAYS = 30;
let autoClean = false;
Object.assign(users[5], { off: ago(41), perm: true }); Object.assign(users[7], { off: ago(45) }); // users[7] chỉ tạm khoá nên không bị dọn
Object.assign(listings[9], { off: ago(35) });
const isDue = (x) => x.off && x.off < ago(KEEP_DAYS, 0);
const due = () => [...users.filter((u) => u.status === 'LOCKED' && u.perm && isDue(u)).map((u) => ({ kind: 'USER', item: u, name: u.name, sub: u.code })),
  ...listings.filter((l) => l.status === 'HIDDEN' && isDue(l) && (userOf(l.seller).status !== 'LOCKED' || userOf(l.seller).perm)).map((l) => ({ kind: 'LISTING', item: l, name: l.title, sub: '#' + l.id }))];

const userOf = (id) => users.find((u) => u.id === id);
const catOf = (id) => cats.find((c) => c.id === id);
const log = (kind, action, target, reason = '') => logs.unshift({ at: new Date(), who: ME, kind, action, target, reason });

const ST = {
  ACTIVE: ['ok', 'Hoạt động'], LOCKED: ['bad', 'Đã khoá'], DELETED: ['off', 'Tự ngừng dùng'],
  VERIFIED: ['ok', 'Đã xác thực'], PENDING: ['wait', 'Đang chờ'], REJECTED: ['bad', 'Bị từ chối'],
  PUBLISHED: ['ok', 'Đang hiển thị'], PENDING_REVIEW: ['wait', 'Chờ duyệt'], SOLD: ['info', 'Đã bán'], HIDDEN: ['off', 'Đã ẩn'],
  PAID: ['ok', 'Đã thanh toán'], FAILED: ['bad', 'Thất bại'], EXPIRED: ['off', 'Hết hạn'],
  account: ['info', 'Tài khoản'], content: ['ok', 'Kiểm duyệt'], config: ['wait', 'Cấu hình'],
};
const status = (s, label = ST[s][1]) => `<span class="status ${ST[s][0]}">${label}</span>`;

/* ---------- Bảng dùng chung: tab + ô tìm + phân trang ---------- */
const PAGE = 8;
const view = {}; // trạng thái lọc của từng màn: { tab, q, sel, page }
function table(key, { rows, tabs, by, text, find, cols, row, extra = '', filter = () => true }) {
  const v = (view[key] ??= { tab: 'ALL', q: '', sel: '', page: 0 });
  const hit = rows.filter((r) => fold(text(r)).includes(fold(v.q.trim())) && filter(r, v.sel));
  const list = hit.filter((r) => v.tab === 'ALL' || by(r) === v.tab);
  const pages = Math.max(1, Math.ceil(list.length / PAGE)); v.page = Math.min(v.page, pages - 1);
  const from = v.page * PAGE;
  return `<div class="card a-table-card">
    <div class="tabs scroll" role="group" aria-label="Lọc theo trạng thái">${[['ALL', 'Tất cả'], ...tabs].map(([k, label]) => `<button data-tab="${k}" aria-pressed="${v.tab === k}">${label} (${k === 'ALL' ? hit.length : hit.filter((r) => by(r) === k).length})</button>`).join('')}</div>
    <div class="a-tools"><label class="a-find">${icon('i-search', 'sm')}<span class="sr-only">${find}</span><input type="search" data-q value="${esc(v.q)}" placeholder="${find}"></label>${extra}</div>
    ${list.length ? `<div class="a-scroll" tabindex="0" role="region" aria-label="Bảng dữ liệu"><table class="a-table"><thead><tr>${cols.map((c) => `<th scope="col"${c[0] === '>' ? ' class="num"' : ''}>${c.replace('>', '') || '<span class="sr-only">Thao tác</span>'}</th>`).join('')}</tr></thead><tbody>${list.slice(from, from + PAGE).map(row).join('')}</tbody></table></div>
    <div class="a-foot"><span>${from + 1}–${Math.min(from + PAGE, list.length)} trong ${list.length}</span><div><button class="btn sm" data-page="-1" ${v.page ? '' : 'disabled'}>Trước</button><button class="btn sm" data-page="1" ${v.page < pages - 1 ? '' : 'disabled'}>Sau</button></div></div>`
    : `<div class="empty in">${icon('i-search', 'xl')}<strong>Không có kết quả phù hợp</strong><p>Thử đổi từ khoá hoặc chọn tab khác.</p></div>`}</div>`;
}
const person = (name, sub, off) => `<div class="a-who"><span class="avatar ${off ? 'off' : ''}" aria-hidden="true">${esc(name.split(' ').pop()[0])}</span><div><strong>${esc(name)}</strong><small>${esc(sub)}</small></div></div>`;
const head = (p, btn = '') => `<div class="a-head"><p>${p}</p>${btn}</div>`;
const act = (a, id, label, cls = '') => `<button class="btn sm ${cls}" data-act="${a}" data-id="${id}">${label}</button>`;

/* ---------- Các màn ---------- */
const SCREENS = {
  overview: { title: 'Tổng quan', render() {
    const from = ago(range - 1, 0), inRange = invoices.filter((i) => i.at >= from), paid = inRange.filter((i) => i.status === 'PAID');
    const days = Array.from({ length: range }, (_, i) => { const d = ago(range - 1 - i, 0), on = paid.filter((x) => x.at.toDateString() === d.toDateString()); return { d, v: on.reduce((s, x) => s + x.amount, 0), n: on.length }; });
    const revenue = days.reduce((s, x) => s + x.v, 0), shown = users.filter((u) => u.status !== 'PURGED');
    const roots = cats.filter((c) => !c.parent && c.active).sort((a, b) => b.posts - a.posts), most = Math.max(roots[0]?.posts ?? 0, 1);
    const meter = (c) => ({ name: c.name, img: CAT_IMG[c.id] ?? 'khac', pct: (c.posts / most) * 100, label: `${c.posts} tin` });
    const people = (title, link, rows) => `<section class="card"><div class="a-card-head"><h2>${title}</h2>${link}</div><ul class="a-list">${rows.map(([name, sub], i) => `<li><div><span class="avatar" aria-hidden="true">${esc(name.split(' ').pop()[0])}</span><div class="grow"><strong>${esc(name)}</strong><small>${sub}</small></div><b class="d-rank" aria-label="Hạng ${i + 1}">${i + 1}</b></div></li>`).join('')}</ul></section>`;
    return head(`Xin chào, ${ME}. Đây là tình hình sàn.`, rangePick()) + `<div class="d-grid">
      <div class="d-tiles">
        ${tile('Người dùng hoạt động', shown.filter((u) => u.status === 'ACTIVE').length, { href: '#users', tab: 'ACTIVE', of: shown.length, sub: 'trên tổng tài khoản' })}
        ${tile('Tin đang hiển thị', listings.filter((l) => l.status === 'PUBLISHED').length, { href: '#listings', tab: 'PUBLISHED', of: listings.length, sub: 'trên tổng số tin' })}
        ${tile('Hoá đơn đã trả', paid.length, { href: '#invoices', tab: 'PAID', of: inRange.length, sub: `trong ${range} ngày` })}
        ${tile('Doanh thu', money(revenue), { href: '#invoices', tab: 'PAID', values: days.map((x) => x.v) })}
        ${tile('Lượt mua gói', paid.length, { href: '#packages', values: days.map((x) => x.n) })}
        ${tile('Trung bình/hoá đơn', money(paid.length ? Math.round(revenue / paid.length) : 0), { href: '#invoices', tab: 'PAID', values: days.map((x) => (x.n ? x.v / x.n : 0)) })}
      </div>
      ${barChart('Doanh thu đẩy tin theo ngày', days, money, (v) => (v ? `${v / 1000}k` : '0'))}
      ${meters('Danh mục ít tin nhất', roots.slice(-3).reverse().map(meter), 'bad', '<a href="#categories">Xem danh mục</a>')}
      ${meters('Danh mục nhiều tin nhất', roots.slice(0, 3).map(meter), 'good')}
      ${people('Người bán đăng nhiều nhất', '<a href="#users">Xem người dùng</a>', [...shown].sort((a, b) => b.posts - a.posts).slice(0, 4).map((u) => [u.name, `${u.posts} tin · ${u.code}`]))}
      ${people('Kiểm duyệt viên xử lý nhiều nhất', '<a href="#staff">Xem nhân sự</a>', [...staff].sort((a, b) => b.done - a.done).slice(0, 4).map((s) => [s.name, `${s.done} việc đã xử lý`]))}
      <section class="card"><div class="a-card-head"><h2>Hàng chờ kiểm duyệt</h2><a href="../moderator/index.html">Mở trang kiểm duyệt</a></div>
        <ul class="a-list">${queue.map(([label, n, h, ic, tone]) => `<li><a href="../moderator/index.html#${h}"><i class="a-ico a-t${tone}">${icon(ic)}</i><strong class="grow">${label}</strong><b>${n}</b>${icon('i-right', 'sm')}</a></li>`).join('')}</ul></section>
      <section class="card"><div class="a-card-head"><h2>Hoạt động gần đây</h2><a href="#logs">Xem nhật ký</a></div>
        <ul class="a-list">${logs.slice(0, 4).map((l) => `<li><div><span class="avatar" aria-hidden="true">${esc(l.who.split(' ').pop()[0])}</span><div class="grow"><strong>${esc(l.who)}</strong> · ${esc(l.action)}: ${esc(l.target)}<small>${dayTime(l.at)}</small></div></div></li>`).join('')}</ul></section>
    </div>`;
  } },

  users: { title: 'Người dùng', render: () => head('Xem hồ sơ, tình trạng xác thực, khoá hoặc mở khoá tài khoản sinh viên.') + table('users', {
    rows: users.filter((u) => u.status !== 'PURGED'), by: (u) => u.status, tabs: [['ACTIVE', 'Hoạt động'], ['LOCKED', 'Đã khoá'], ['DELETED', 'Tự ngừng dùng']],
    text: (u) => `${u.name} ${u.code} ${u.email}`, find: 'Tìm tên, MSSV, email', filter: (u, s) => !s || u.verify === s,
    extra: select('users', 'Xác thực', [['VERIFIED', 'Đã xác thực'], ['PENDING', 'Đang chờ'], ['REJECTED', 'Bị từ chối']]),
    cols: ['Sinh viên', 'MSSV', 'Xác thực', 'Trạng thái', '>Tin đăng', 'Tham gia', ''],
    row: (u) => `<tr><td>${person(u.name, u.email, u.status !== 'ACTIVE')}</td><td>${u.code}</td><td>${status(u.verify)}</td><td>${status(u.status)}</td><td class="num">${u.posts}</td><td class="a-nowrap">${day(u.joined)}</td>
      <td><div class="a-row">${act('user', u.id, 'Chi tiết')}${u.status === 'ACTIVE' ? act('lock', u.id, 'Khoá', 'danger') : u.status === 'LOCKED' ? act('unlock', u.id, 'Mở khoá') : '<span class="a-gap"></span>'}</div></td></tr>`,
  }) },

  staff: { title: 'Kiểm duyệt viên', render: () => head('Chỉ quản trị viên được tạo tài khoản và bật, tắt quyền kiểm duyệt.', `<button class="btn primary" data-act="addStaff">${icon('i-plus', 'sm')}Tạo tài khoản</button>`) + table('staff', {
    rows: staff, by: (s) => String(s.active), tabs: [['true', 'Đang làm việc'], ['false', 'Đã tắt']], text: (s) => `${s.name} ${s.email}`, find: 'Tìm tên, email',
    cols: ['Nhân sự', 'Trạng thái', '>Việc đã xử lý', 'Hoạt động gần nhất', ''],
    row: (s) => `<tr><td>${person(s.name, s.email, !s.active)}</td><td>${status(s.active ? 'ACTIVE' : 'DELETED', s.active ? 'Đang làm việc' : 'Đã tắt')}</td><td class="num">${s.done}</td><td class="a-nowrap">${s.last ? dayTime(s.last) : 'Chưa đăng nhập'}</td>
      <td><div class="a-row"><input type="checkbox" role="switch" class="switch" data-toggle="staff" data-id="${s.id}" aria-label="Quyền kiểm duyệt của ${esc(s.name)}" ${s.active ? 'checked' : ''}></div></td></tr>`,
  }) },

  listings: { title: 'Tin đăng', render: () => head('Tra cứu mọi tin trên sàn và gỡ tin vi phạm. Tin mới do kiểm duyệt viên duyệt.', '<a class="btn" href="../moderator/index.html#listings">Duyệt tin mới</a>') + table('listings', {
    rows: listings, by: (l) => l.status, tabs: ['PUBLISHED', 'PENDING_REVIEW', 'SOLD', 'HIDDEN', 'REJECTED'].map((s) => [s, ST[s][1]]),
    text: (l) => `${l.title} ${l.id} ${userOf(l.seller).name}`, find: 'Tìm tiêu đề, mã tin, người bán', filter: (l, s) => !s || l.cat === +s,
    extra: select('listings', 'Danh mục', cats.filter((c) => !c.parent).map((c) => [c.id, c.name])),
    cols: ['Tin đăng', 'Người bán', '>Giá', '>Lượt xem', 'Trạng thái', 'Ngày đăng', ''],
    row: (l) => `<tr><td><div class="a-who"><img src="../marketplace/assets/cats/${l.img}.jpg" alt="" width="48" height="48"><div><strong>${esc(l.title)}</strong><small>#${l.id} · ${esc(catOf(l.cat)?.name ?? 'Danh mục đã xoá')}</small></div></div></td><td>${esc(userOf(l.seller).name)}</td><td class="num price">${money(l.price)}</td><td class="num">${l.views}</td><td>${status(l.status)}${l.reason ? `<small>${esc(l.reason)}</small>` : ''}</td><td class="a-nowrap">${day(l.at)}</td>
      <td><div class="a-row">${l.status === 'PUBLISHED' ? act('takedown', l.id, 'Gỡ tin', 'danger') : ''}</div></td></tr>`,
  }) },

  categories: { title: 'Danh mục', render() {
    // Danh mục con luôn nằm ngay dưới danh mục cha
    const rows = cats.filter((c) => !c.parent).flatMap((c) => [c, ...cats.filter((x) => x.parent === c.id)]);
    return head('Cây danh mục dùng ở trang chủ, bộ lọc và form đăng tin.', `<button class="btn primary" data-act="cat">${icon('i-plus', 'sm')}Thêm danh mục</button>`) + table('categories', {
      rows, by: (c) => String(c.active), tabs: [['true', 'Đang dùng'], ['false', 'Đang tắt']], text: (c) => c.name, find: 'Tìm danh mục', cols: ['Danh mục', '>Số tin', 'Đang dùng', ''],
      row: (c) => { const used = c.posts || cats.some((x) => x.parent === c.id); return `<tr class="${c.parent ? 'a-sub' : ''}"><td><div class="a-who">${c.parent ? '' : `<i class="a-ico a-t${c.id % 4}">${icon(c.icon || 'c-package')}</i>`}<div><strong>${esc(c.name)}</strong>${c.parent ? `<small>Thuộc ${esc(catOf(c.parent).name)}</small>` : ''}</div></div></td><td class="num">${c.posts}</td>
        <td><input type="checkbox" role="switch" class="switch" data-toggle="cat" data-id="${c.id}" aria-label="Dùng danh mục ${esc(c.name)}" ${c.active ? 'checked' : ''}></td>
        <td><div class="a-row">${act('cat', c.id, 'Sửa')}<button class="btn sm danger" data-act="delCat" data-id="${c.id}" ${used ? 'disabled title="Còn tin hoặc danh mục con nên chỉ tắt được, không xoá được"' : ''}>Xoá</button></div></td></tr>`; },
    });
  } },

  packages: { title: 'Gói đẩy tin', render: () => head('Giá và thời hạn các gói người bán mua. Đổi giá không ảnh hưởng hoá đơn đã tạo.', `<button class="btn primary" data-act="pack">${icon('i-plus', 'sm')}Thêm gói</button>`) + `<div class="a-packs">${packs.map((p) => `
    <article class="card a-pack ${p.active ? '' : 'off'}"><div class="a-pack-top">${status(p.active ? 'ACTIVE' : 'HIDDEN', p.active ? 'Đang bán' : 'Ngừng bán')}<input type="checkbox" role="switch" class="switch" data-toggle="pack" data-id="${p.id}" aria-label="Bán gói ${esc(p.name)}" ${p.active ? 'checked' : ''}></div>
      <h2>${esc(p.name)}</h2><p>${esc(p.desc)}</p><strong>${money(p.price)}</strong>
      <dl><div><dt>Thời hạn</dt><dd>${p.days} ngày</dd></div><div><dt>Đã bán</dt><dd>${invoices.filter((i) => i.pack === p.id && i.status === 'PAID').length} lượt</dd></div></dl>${act('pack', p.id, 'Sửa gói')}</article>`).join('')}</div>` },

  invoices: { title: 'Hoá đơn', render: () => head('Tiền người bán trả cho sàn để đẩy tin, thanh toán qua VNPAY. Sàn không giữ tiền mua bán giữa sinh viên.') + table('invoices', {
    rows: invoices, by: (i) => i.status, tabs: ['PAID', 'PENDING', 'FAILED', 'EXPIRED'].map((s) => [s, ST[s][1]]), text: (i) => `${i.code} ${userOf(i.user).name}`, find: 'Tìm mã hoá đơn, người mua', filter: (i, s) => !s || i.pack === +s,
    extra: select('invoices', 'Gói', packs.map((p) => [p.id, p.name])),
    cols: ['Mã hoá đơn', 'Người mua', 'Gói', '>Số tiền', 'Trạng thái', 'Tạo lúc', ''],
    row: (i) => `<tr><td><strong>${i.code}</strong></td><td>${esc(userOf(i.user).name)}</td><td>${esc(i.packName)}</td><td class="num price">${money(i.amount)}</td><td>${status(i.status)}</td><td class="a-nowrap">${dayTime(i.at)}</td><td><div class="a-row">${act('invoice', i.id, 'Chi tiết')}</div></td></tr>`,
  }) },

  cleanup: { title: 'Dọn dẹp dữ liệu', render() {
    const rows = due(), last = logs.find((l) => l.action === 'Dọn dẹp dữ liệu');
    return head('', `<button class="btn solid-danger" data-act="cleanup" ${rows.length ? '' : 'disabled'}>${icon('i-trash', 'sm')}Dọn ngay</button>`)
      + `<section class="card"><div class="a-card-head"><div><h2>Tự động dọn mỗi ngày</h2><p class="muted">${last ? `Lần gần nhất ${dayTime(last.at)}: ${esc(last.target)}` : 'Chưa dọn lần nào.'}</p></div><input type="checkbox" role="switch" class="switch" data-auto aria-label="Tự động dọn mỗi ngày" ${autoClean ? 'checked' : ''}></div></section>`
      + table('cleanup', { rows, by: (r) => r.kind, tabs: [['USER', 'Tài khoản'], ['LISTING', 'Tin đăng']], text: (r) => `${r.name} ${r.sub}`, find: 'Tìm tài khoản, tin đăng', cols: ['Đối tượng', 'Loại', 'Khoá / ẩn từ'],
        row: (r) => `<tr><td><strong>${esc(r.name)}</strong> <small class="muted">${esc(r.sub)}</small></td><td>${r.kind === 'USER' ? 'Tài khoản' : 'Tin đăng'}</td><td class="a-nowrap">${day(r.item.off)}</td></tr>` });
  } },

  logs: { title: 'Nhật ký', render: () => head('Ai đã làm gì, lúc nào, vì sao. Chỉ xem, không sửa hay xoá được.') + table('logs', {
    rows: logs, by: (l) => l.kind, tabs: ['account', 'content', 'config'].map((k) => [k, ST[k][1]]), text: (l) => `${l.who} ${l.action} ${l.target} ${l.reason}`, find: 'Tìm người thực hiện, đối tượng',
    cols: ['Thời gian', 'Người thực hiện', 'Loại', 'Hành động', 'Đối tượng', 'Lý do'],
    row: (l) => `<tr><td class="a-nowrap">${dayTime(l.at)}</td><td>${esc(l.who)}</td><td>${status(l.kind)}</td><td>${esc(l.action)}</td><td>${esc(l.target)}</td><td>${esc(l.reason || '—')}</td></tr>`,
  }) },
};
function select(key, label, opts) {
  const cur = view[key]?.sel ?? '';
  return `<select data-sel aria-label="${label}"><option value="">${label}: tất cả</option>${opts.map(([v, t]) => `<option value="${v}" ${String(v) === cur ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
}

/* ---------- Điều hướng theo #hash ---------- */
const current = () => (SCREENS[location.hash.slice(1)] ? location.hash.slice(1) : 'overview');
const paint = () => { $('#screen').innerHTML = SCREENS[current()].render(); };
function route() {
  const id = current();
  $$('.a-nav a').forEach((a) => (a.hash === '#' + id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  $('.a-nav a[aria-current]').scrollIntoView({ block: 'nearest', inline: 'nearest' });
  document.title = `${SCREENS[id].title} · Quản trị STU Marketplace (demo)`;
  $('#crumb').textContent = SCREENS[id].title;
  const box = $('#screen'); box.classList.remove('a-screen'); void box.offsetWidth; box.classList.add('a-screen');
  paint(); enter(); scrollTo(0, 0);
}
addEventListener('hashchange', () => { route(); $('#main').focus({ preventScroll: true }); });

function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  $('.toast-host').append(t); setTimeout(() => t.remove(), 3200);
}

/* ---------- Hộp thoại dùng chung ---------- */
const dlg = $('#dlg');
let onSave = null;
function dialog(title, body, { ok, danger, save } = {}) {
  $('#dlgTitle').textContent = title;
  $('#dlgBody').innerHTML = body;
  $('#dlgOk').hidden = !ok; $('#dlgOk').textContent = ok ?? '';
  $('#dlgOk').className = `btn ${danger ? 'solid-danger' : 'primary'}`;
  $('#dlgCancel').textContent = ok ? 'Quay lại' : 'Đóng';
  onSave = save; dlg.showModal();
}
// save trả về chuỗi = thông báo lỗi, giữ hộp thoại mở
$('#dlgForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const data = Object.fromEntries([...new FormData(e.target)].map(([k, v]) => [k, v.trim()]));
  const error = onSave?.(data);
  if (error) { $('#dlgError').textContent = error; return; }
  dlg.close(); paint();
});
dlg.addEventListener('close', () => { $('#dlgError').textContent = ''; });
$$('[data-close]').forEach((b) => b.addEventListener('click', () => dlg.close()));

const field = (label, name, attrs = '', hint = '') => `<label class="a-field">${label}<input name="${name}" ${attrs}>${hint && `<small>${hint}</small>`}</label>`;
const facts = (o) => `<dl class="a-facts">${Object.entries(o).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const reasonBox = (list) => `<label class="a-field">Lý do (gửi cho người dùng và lưu nhật ký)<textarea name="reason" required maxlength="300"></textarea></label><div class="a-chips">${list.map((r) => `<button type="button" class="pill" data-reason>${r}</button>`).join('')}</div>`;

const ACTIONS = {
  cleanup() {
    const rows = due(), n = (k) => rows.filter((r) => r.kind === k).length;
    dialog('Dọn dữ liệu ngay?', `<p>Xoá vĩnh viễn ${n('USER')} tài khoản (kèm các tin của họ) và ${n('LISTING')} tin đăng. Không khôi phục được.</p>`, { ok: 'Xoá vĩnh viễn', danger: true, save() {
      let posts = 0;
      // Demo giữ dòng người dùng để hoá đơn cũ còn tên, chỉ đánh dấu đã xoá
      rows.filter((r) => r.kind === 'USER').forEach((r) => { r.item.status = 'PURGED'; });
      for (let i = listings.length - 1; i >= 0; i--) { const l = listings[i]; if (rows.some((r) => r.item === l) || (userOf(l.seller).status === 'PURGED' && l.status !== 'SOLD')) { listings.splice(i, 1); posts++; } }
      log('config', 'Dọn dẹp dữ liệu', `${n('USER')} tài khoản, ${posts} tin đăng`); toast(`Đã xoá ${n('USER')} tài khoản, ${posts} tin đăng.`);
    } });
  },
  user(id) {
    const u = userOf(id);
    dialog('Chi tiết người dùng', person(u.name, u.email, u.status !== 'ACTIVE') + facts({ MSSV: u.code, 'Tham gia': day(u.joined), 'Xác thực': status(u.verify), 'Trạng thái': status(u.status), 'Tin đăng': u.posts, 'Đã chi đẩy tin': money(invoices.filter((i) => i.user === id && i.status === 'PAID').reduce((s, i) => s + i.amount, 0)) })
      + `<div><h3>Lịch sử xử phạt</h3>${u.penalties.length ? `<ul class="a-list">${u.penalties.map((p) => `<li><div class="grow">${esc(p.text)}<small>${dayTime(p.at)}</small></div></li>`).join('')}</ul>` : '<p class="muted">Chưa từng bị xử phạt.</p>'}</div>`);
  },
  lock(id) {
    const u = userOf(id);
    dialog(`Khoá tài khoản ${u.name}?`, '<p class="st-alert">Người này sẽ bị đăng xuất, không đăng nhập được và các tin đang đăng bị ẩn cho tới khi mở khoá.</p>' + reasonBox(['Lừa đảo, nhận cọc rồi chặn liên lạc', 'Đăng hàng cấm', 'Quấy rối người khác']) + `<label class="a-row" style="justify-content:flex-start"><input type="checkbox" name="perm"> Khoá vĩnh viễn (quá ${KEEP_DAYS} ngày thì tài khoản bị xoá khỏi database khi dọn dẹp)</label>`, { ok: 'Khoá tài khoản', danger: true, save({ reason, perm }) {
      if (!reason) return 'Hãy nhập lý do.';
      u.status = 'LOCKED'; u.off = new Date(); u.perm = !!perm; u.penalties.unshift({ at: new Date(), text: `${perm ? 'Khoá vĩnh viễn' : 'Khoá tài khoản'}: ${reason}` });
      listings.forEach((l) => { if (l.seller === id && l.status === 'PUBLISHED') { l.status = 'HIDDEN'; l.off = new Date(); l.byLock = true; } });
      log('account', perm ? 'Khoá vĩnh viễn' : 'Khoá tài khoản', u.name, reason); toast(`Đã khoá ${u.name}.`);
    } });
  },
  unlock(id) {
    const u = userOf(id);
    dialog(`Mở khoá ${u.name}?`, '<p>Người này đăng nhập lại được và các tin bị ẩn do khoá sẽ hiển thị trở lại.</p>', { ok: 'Mở khoá', save() {
      u.status = 'ACTIVE'; listings.forEach((l) => { if (l.seller === id && l.byLock) { l.status = 'PUBLISHED'; l.byLock = false; } });
      log('account', 'Mở khoá tài khoản', u.name); toast(`Đã mở khoá ${u.name}.`);
    } });
  },
  addStaff() {
    dialog('Tạo tài khoản kiểm duyệt viên', field('Họ và tên', 'name', 'required maxlength="150" autocomplete="off"') + field('Email', 'email', 'type="email" required maxlength="120" autocomplete="off"') + field('Mật khẩu tạm', 'password', 'type="password" required minlength="8" maxlength="32" autocomplete="new-password"', 'Từ 8 đến 32 ký tự.') + field('Số CCCD', 'citizenId', 'required inputmode="numeric" pattern="[0-9]{12}" title="12 chữ số" autocomplete="off"') + field('Hộ khẩu thường trú', 'address', 'required maxlength="255" autocomplete="off"'), { ok: 'Tạo tài khoản', save({ name, email }) {
      if (!name) return 'Hãy nhập họ và tên.';
      if ([...staff, ...users].some((s) => s.email.toLowerCase() === email.toLowerCase())) return 'Email này đã có tài khoản.';
      staff.push({ id: Math.max(...staff.map((s) => s.id)) + 1, name, email, active: true, done: 0, last: null }); log('account', 'Tạo kiểm duyệt viên', name); toast(`Đã tạo tài khoản cho ${name}.`);
    } });
  },
  takedown(id) {
    const l = listings.find((x) => x.id === id);
    dialog('Gỡ tin này khỏi sàn?', `<p><strong>${esc(l.title)}</strong><br><span class="muted">Người bán: ${esc(userOf(l.seller).name)}</span></p>` + reasonBox(['Hàng cấm', 'Thông tin sai sự thật', 'Hình ảnh không phù hợp']), { ok: 'Gỡ tin', danger: true, save({ reason }) {
      if (!reason) return 'Hãy nhập lý do.';
      l.status = 'REJECTED'; l.reason = reason; log('content', 'Gỡ tin', l.title, reason); toast('Đã gỡ tin và báo cho người bán.');
    } });
  },
  cat(id) {
    const c = catOf(id), hasKids = cats.some((x) => x.parent === id && id);
    dialog(c ? 'Sửa danh mục' : 'Thêm danh mục', field('Tên danh mục', 'name', `required maxlength="80" value="${esc(c?.name ?? '')}"`) + `<label class="a-field">Danh mục cha<select name="parent" ${hasKids ? 'disabled' : ''}><option value="">Không có (danh mục gốc)</option>${cats.filter((x) => !x.parent && x !== c).map((x) => `<option value="${x.id}" ${c?.parent === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>${hasKids ? '<small>Đang có danh mục con nên không chuyển vào danh mục khác được.</small>' : ''}</label>`, { ok: c ? 'Lưu' : 'Thêm', save({ name, parent }) {
      if (!name) return 'Hãy nhập tên danh mục.';
      if (cats.some((x) => x !== c && fold(x.name) === fold(name))) return 'Tên danh mục này đã có.';
      const next = { name, parent: parent ? +parent : null };
      if (c) Object.assign(c, next); else cats.push({ id: Math.max(...cats.map((x) => x.id)) + 1, icon: '', posts: 0, active: true, ...next });
      log('config', c ? 'Sửa danh mục' : 'Thêm danh mục', name); toast('Đã lưu danh mục.');
    } });
  },
  delCat(id) {
    const c = catOf(id);
    dialog(`Xoá danh mục “${c.name}”?`, '<p>Danh mục chưa có tin nào. Xoá rồi không khôi phục được.</p>', { ok: 'Xoá', danger: true, save() { cats.splice(cats.indexOf(c), 1); log('config', 'Xoá danh mục', c.name); toast('Đã xoá danh mục.'); } });
  },
  pack(id) {
    const p = packs.find((x) => x.id === id), v = (k) => esc(p?.[k] ?? '');
    dialog(p ? 'Sửa gói đẩy tin' : 'Thêm gói đẩy tin', field('Mã gói', 'code', `required maxlength="50" pattern="[A-Z0-9_]+" value="${v('code')}" ${p ? 'readonly' : ''}`, p ? 'Mã gói không đổi được.' : 'Chữ in hoa, số và dấu gạch dưới, ví dụ BOOST_7_DAYS.') + field('Tên gói', 'name', `required maxlength="100" value="${v('name')}"`)
      + `<div class="a-pair">${field('Giá (đ)', 'price', `type="number" required min="1000" step="1000" value="${v('price')}"`)}${field('Thời hạn (ngày)', 'days', `type="number" required min="1" max="90" value="${v('days')}"`)}</div><label class="a-field">Mô tả<textarea name="desc" maxlength="200">${v('desc')}</textarea></label>`, { ok: p ? 'Lưu' : 'Thêm gói', save({ code, name, price, days, desc }) {
      if (!name) return 'Hãy nhập tên gói.';
      if (!p && packs.some((x) => x.code === code)) return 'Mã gói này đã có.';
      const change = p && p.price !== +price ? `Giá ${money(p.price)} thành ${money(+price)}` : '';
      const next = { name, price: +price, days: +days, desc };
      if (p) Object.assign(p, next); else packs.push({ id: Math.max(...packs.map((x) => x.id)) + 1, code, active: true, ...next });
      log('config', p ? 'Sửa gói đẩy tin' : 'Thêm gói đẩy tin', code, change); toast('Đã lưu gói đẩy tin.');
    } });
  },
  invoice(id) {
    const i = invoices.find((x) => x.id === id);
    dialog(`Hoá đơn ${i.code}`, facts({ 'Người mua': esc(userOf(i.user).name), 'Tin được đẩy': '#' + i.listing, Gói: esc(i.packName), 'Số tiền': money(i.amount), 'Trạng thái': status(i.status), 'Tạo lúc': dayTime(i.at) })
      + `<div><h3>Giao dịch VNPAY</h3>${i.status === 'PAID' ? `<p class="muted">Mã giao dịch VNP${14000000 + i.id} · thành công lúc ${dayTime(i.at)}</p>` : i.status === 'FAILED' ? '<p class="muted">Giao dịch bị ngân hàng từ chối, chưa thu tiền.</p>' : '<p class="muted">Chưa có giao dịch thanh toán.</p>'}</div>`);
  },
};

/* ---------- Sự kiện ---------- */
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-act]'); if (a) return ACTIONS[a.dataset.act](+a.dataset.id);
  const v = view[current()];
  const tab = e.target.closest('[data-tab]'); if (tab) { v.tab = tab.dataset.tab; v.page = 0; paint(); return $(`[data-tab="${v.tab}"]`).focus(); }
  const pg = e.target.closest('[data-page]'); if (pg) { v.page += +pg.dataset.page; return paint(); }
  const r = e.target.closest('[data-reason]'); if (r) return ($('#dlgBody textarea').value = r.textContent);
  $$('[data-pop]').forEach((b) => { const p = document.getElementById(b.dataset.pop), open = b.contains(e.target) ? p.hidden : false; if (!open && p.contains(e.target) && !e.target.closest('a')) return; p.hidden = !open; b.setAttribute('aria-expanded', open); });
  if (!e.target.closest('.a-search')) $('#suggest').hidden = true;
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  $('#suggest').hidden = true;
  $$('[data-pop][aria-expanded="true"]').forEach((b) => { document.getElementById(b.dataset.pop).hidden = true; b.setAttribute('aria-expanded', false); b.focus(); });
});
$('#screen').addEventListener('input', (e) => {
  if (!e.target.matches('[data-q]')) return;
  const v = view[current()], pos = e.target.selectionStart; v.q = e.target.value; v.page = 0;
  if (e.isComposing) return; // đang gõ dấu tiếng Việt: chờ gõ xong mới vẽ lại
  paint(); const q = $('[data-q]'); q.focus(); q.setSelectionRange(pos, pos);
});
$('#screen').addEventListener('compositionend', (e) => { if (e.target.matches('[data-q]')) e.target.dispatchEvent(new Event('input', { bubbles: true })); });
$('#screen').addEventListener('change', (e) => {
  const el = e.target;
  if (el.matches('[data-sel]')) { const v = view[current()]; v.sel = el.value; v.page = 0; paint(); return $('[data-sel]').focus(); }
  if (el.matches('[data-auto]')) { autoClean = el.checked; log('config', `${autoClean ? 'Bật' : 'Tắt'} tự động dọn dẹp`, 'Hằng ngày'); return toast(`Đã ${autoClean ? 'bật' : 'tắt'} tự động dọn mỗi ngày.`); }
  if (!el.matches('[data-toggle]')) return;
  const id = +el.dataset.id, on = el.checked, item = { staff, cat: cats, pack: packs }[el.dataset.toggle].find((x) => x.id === id);
  item.active = on;
  log(el.dataset.toggle === 'staff' ? 'account' : 'config', `${on ? 'Bật' : 'Tắt'} ${{ staff: 'quyền kiểm duyệt', cat: 'danh mục', pack: 'gói đẩy tin' }[el.dataset.toggle]}`, item.name);
  toast(`Đã ${on ? 'bật' : 'tắt'} ${item.name}.`);
  paint(); $(`[data-toggle][data-id="${id}"]`)?.focus();
});

/* ---------- Tìm nhanh trên thanh đầu trang ---------- */
const searchAll = (q) => [
  ...users.filter((u) => u.status !== 'PURGED').map((u) => ['users', u.name, u.code, 'Người dùng']), ...listings.map((l) => ['listings', l.title, l.id, 'Tin đăng']), ...invoices.map((i) => ['invoices', i.code, i.packName, 'Hoá đơn']),
].filter(([, a, b]) => fold(`${a} ${b}`).includes(fold(q))).slice(0, 6);
$('#topQ').addEventListener('input', (e) => {
  const q = e.target.value.trim(), box = $('#suggest'); box.hidden = !q; if (!q) return;
  const hits = searchAll(q);
  box.innerHTML = hits.map(([s, a, , kind]) => `<li><a href="#${s}" data-go="${esc(a)}">${icon('i-search', 'sm')}${esc(a)}<small>${kind}</small></a></li>`).join('') || '<li class="muted" style="padding:10px 12px">Không tìm thấy.</li>';
});
$('#suggest').addEventListener('click', (e) => {
  const a = e.target.closest('[data-go]'); if (!a) return;
  e.preventDefault(); view[a.hash.slice(1)] = { tab: 'ALL', q: a.dataset.go, sel: '', page: 0 };
  $('#topQ').value = ''; $('#suggest').hidden = true;
  location.hash === a.hash ? paint() : (location.hash = a.hash);
});
$('#topSearch').addEventListener('submit', (e) => { e.preventDefault(); $('#suggest [data-go]')?.click(); });

route();
