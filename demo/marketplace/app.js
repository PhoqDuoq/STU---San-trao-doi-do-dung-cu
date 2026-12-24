// Demo tĩnh: dữ liệu mẫu trong file này, không gọi API; tải lại trang là về trạng thái ban đầu.
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const money = (n) => n.toLocaleString('vi-VN') + ' đ';
const icon = (id, cls = '') => `<svg class="icon ${cls}"><use href="#${id}"/></svg>`;

/* ---------- Dữ liệu mẫu ---------- */
const CATS = [
  { id: 'sach', name: 'Sách & giáo trình', icon: 'c-book', tone: 0, subs: ['Giáo trình đại cương', 'Sách chuyên ngành', 'Tài liệu ôn thi', 'Truyện, tiểu thuyết'] },
  { id: 'laptop', name: 'Laptop, máy tính', icon: 'c-laptop', tone: 1, subs: ['Laptop', 'Màn hình', 'Bàn phím, chuột', 'Linh kiện'] },
  { id: 'dienthoai', name: 'Điện thoại, máy tính bảng', icon: 'c-phone', tone: 2, subs: ['Điện thoại', 'Máy tính bảng', 'Sạc, cáp, ốp lưng'] },
  { id: 'hoctap', name: 'Đồ dùng học tập', icon: 'c-calc', tone: 3, subs: ['Máy tính Casio', 'Balo, cặp', 'Văn phòng phẩm'] },
  { id: 'kythuat', name: 'Dụng cụ kỹ thuật', icon: 'c-ruler', tone: 0, subs: ['Thước, compa vẽ kỹ thuật', 'Đồ nghề điện tử', 'Arduino, cảm biến'] },
  { id: 'thinghiem', name: 'Dụng cụ thí nghiệm', icon: 'c-flask', tone: 1, subs: ['Áo blouse', 'Kính bảo hộ', 'Dụng cụ thủy tinh'] },
  { id: 'phongtro', name: 'Đồ dùng phòng trọ', icon: 'c-home', tone: 2, subs: ['Quạt, đèn', 'Nồi cơm, bếp', 'Chăn, gối, nệm'] },
  { id: 'noithat', name: 'Nội thất', icon: 'c-armchair', tone: 3, subs: ['Bàn học', 'Ghế', 'Kệ sách, tủ'] },
  { id: 'amthanh', name: 'Tai nghe, loa', icon: 'c-headphones', tone: 0, subs: ['Tai nghe', 'Loa bluetooth'] },
  { id: 'thoitrang', name: 'Thời trang', icon: 'c-shirt', tone: 1, subs: ['Áo đồng phục', 'Giày dép', 'Túi xách'] },
  { id: 'xe', name: 'Xe đạp, xe điện', icon: 'c-bike', tone: 2, subs: ['Xe đạp', 'Xe đạp điện', 'Phụ tùng'] },
  { id: 'thethao', name: 'Thể thao', icon: 'c-ball', tone: 3, subs: ['Bóng, vợt', 'Dụng cụ gym'] },
  { id: 'khac', name: 'Khác', icon: 'c-package', tone: 0, subs: [] },
];
const COND = { NEW: 'Mới', LIKE_NEW: 'Như mới', USED: 'Đã sử dụng' };
const SELLERS = [['Minh Anh', 4.9, 23], ['Hoàng Long', 4.7, 8], ['Thu Trang', 5.0, 15], ['Quốc Bảo', 4.6, 4], ['Ngọc Hân', 4.8, 31]];
// [tiêu đề, danh mục, danh mục con, giá, tình trạng, % còn, khu vực, thời gian, số ảnh, đã đăng (giờ trước)]
const RAW = [
  ['Giáo trình Giải tích 1 – NXB ĐHQG, còn sạch', 'sach', 0, 45000, 'USED', 85, 'Quận 8', 2],
  ['Laptop Dell Inspiron 15 i5-1135G7, 8GB, SSD 256GB', 'laptop', 0, 7900000, 'USED', 90, 'Quận 8', 5],
  ['Máy tính Casio fx-580VN X chính hãng', 'hoctap', 0, 420000, 'LIKE_NEW', 98, 'Ký túc xá', 1],
  ['Quạt bàn Senko B1612 – chạy êm', 'phongtro', 0, 150000, 'USED', 80, 'Quận 8', 7],
  ['Bàn học gấp gọn gỗ thông 80x50', 'noithat', 0, 260000, 'LIKE_NEW', 95, 'Bình Chánh', 20],
  ['Bộ thước vẽ kỹ thuật + compa Staedtler', 'kythuat', 0, 180000, 'LIKE_NEW', 95, 'Quận 8', 3],
  ['Tai nghe Sony WH-CH520 bluetooth', 'amthanh', 0, 650000, 'USED', 88, 'Quận 5', 26],
  ['Nồi cơm điện Sharp 1.2L cho phòng trọ', 'phongtro', 1, 220000, 'USED', 75, 'Ký túc xá', 30],
  ['iPad Gen 9 64GB Wi‑Fi, kèm bút cảm ứng', 'dienthoai', 1, 5200000, 'LIKE_NEW', 96, 'Quận 7', 4],
  ['Áo blouse trắng phòng thí nghiệm size M', 'thinghiem', 0, 60000, 'USED', 90, 'Quận 8', 48],
  ['Xe đạp Giant Escape 3 size S', 'xe', 0, 2800000, 'USED', 82, 'Quận 8', 52],
  ['Kệ sách 5 tầng lắp ráp màu trắng', 'noithat', 2, 190000, 'USED', 85, 'Quận 8', 6],
  ['Bộ Arduino Uno R3 + 37 cảm biến', 'kythuat', 2, 350000, 'LIKE_NEW', 97, 'Ký túc xá', 9],
  ['Đèn học LED chống cận Rạng Đông', 'phongtro', 0, 120000, 'NEW', 100, 'Quận 8', 11],
  ['Sách “Cấu trúc dữ liệu và giải thuật”', 'sach', 1, 70000, 'USED', 80, 'Quận 5', 14],
  ['Balo laptop Xiaomi chống nước 15.6"', 'hoctap', 1, 250000, 'LIKE_NEW', 95, 'Quận 8', 15],
  ['Màn hình LG 24" IPS Full HD', 'laptop', 1, 1650000, 'USED', 90, 'Quận 7', 60],
  ['Áo đồng phục STU size L (2 cái)', 'thoitrang', 0, 80000, 'USED', 85, 'Quận 8', 70],
  ['Bàn phím cơ Akko 3068B, switch Jelly Pink', 'laptop', 2, 990000, 'LIKE_NEW', 95, 'Ký túc xá', 18],
  ['Vợt cầu lông Yonex Astrox 01', 'thethao', 0, 380000, 'USED', 85, 'Quận 8', 80],
  ['Bộ đề ôn thi TOEIC 900+ (4 cuốn)', 'sach', 2, 120000, 'USED', 90, 'Bình Chánh', 22],
  ['Sạc nhanh Anker 65W, cáp USB‑C', 'dienthoai', 2, 390000, 'NEW', 100, 'Quận 5', 13],
  ['Ghế xoay văn phòng lưới, còn chắc', 'noithat', 1, 450000, 'USED', 78, 'Quận 7', 96],
  ['Loa bluetooth JBL Go 3', 'amthanh', 1, 550000, 'LIKE_NEW', 95, 'Ký túc xá', 28],
];
const ITEMS = RAW.map(([title, cat, sub, price, cond, pct, place, hours], i) => {
  const c = CATS.find((x) => x.id === cat);
  const [seller, rate, sold] = SELLERS[i % SELLERS.length];
  return { id: i + 1, title, cat, sub: c.subs[sub] || '', price, cond, pct, place, hours, photos: 2 + (i % 5), seller, rate, sold, featured: i % 7 === 1 };
});
const ago = (h) => (h < 1 ? 'Vừa đăng' : h < 24 ? `${h} giờ trước` : h < 48 ? 'Hôm qua' : `${Math.floor(h / 24)} ngày trước`);
const catOf = (it) => CATS.find((c) => c.id === it.cat);

/* ---------- Trạng thái ---------- */
const saved = new Set([2, 9, 13]);
const recent = ['laptop dell', 'giáo trình giải tích', 'quạt'];
const F = { q: '', cat: '', min: '', max: '', cond: '', sort: 'new', view: 'list' };
let feed = 'for-you', feedSize = 12;

/* ---------- Ảnh giữ chỗ (demo không có ảnh thật) ---------- */
const photo = (it, n = 0) => `<div class="ph tone-${(catOf(it).tone + n) % 4}" role="img" aria-label="Ảnh ${n + 1} của ${esc(it.title)}">${icon(catOf(it).icon)}</div>`;

/* ---------- Thẻ sản phẩm ---------- */
function card(it, i = 0) {
  const on = saved.has(it.id);
  return `<article class="product" style="--i:${i % 12}">
    <div class="p-media">
      <a href="#detail?id=${it.id}" aria-label="Xem ${esc(it.title)}">${photo(it)}</a>
      <span class="badge-time">${it.featured ? 'Tin ưu tiên' : ago(it.hours)}</span>
      <span class="badge-count">${it.photos} ${icon('i-image', 'xs')}</span>
      <button class="fav" data-fav="${it.id}" aria-pressed="${on}" aria-label="${on ? 'Bỏ lưu' : 'Lưu'} ${esc(it.title)}">${icon('i-heart')}</button>
    </div>
    <a class="p-title" href="#detail?id=${it.id}">${esc(it.title)}</a>
    <p class="p-cond">${COND[it.cond]}${it.cond !== 'NEW' ? ` · còn ${it.pct}%` : ''}</p>
    <strong class="p-price">${money(it.price)}</strong>
  </article>`;
}
function row(it, i = 0) {
  const on = saved.has(it.id);
  return `<article class="row" style="--i:${i % 12}">
    <a class="r-media" href="#detail?id=${it.id}" aria-label="Xem ${esc(it.title)}">${photo(it)}<span class="badge-count">${it.photos} ${icon('i-image', 'xs')}</span>${it.featured ? '<span class="badge-time">Tin ưu tiên</span>' : ''}</a>
    <div class="r-body">
      <a class="p-title" href="#detail?id=${it.id}">${esc(it.title)}</a>
      <p class="p-cond">${COND[it.cond]}${it.cond !== 'NEW' ? ` · còn ${it.pct}%` : ''} · ${esc(catOf(it).name)}</p>
      <strong class="p-price">${money(it.price)}</strong>
      <p class="p-place">${icon('i-clock', 'xs')}<span>${ago(it.hours)}</span></p>
      <p class="r-seller"><span class="avatar xs">${esc(it.seller[0])}</span>${esc(it.seller)} <span class="rate">${it.rate} ${icon('i-star', 'xs')}</span> · ${it.sold} đã bán</p>
    </div>
    <div class="r-actions">
      <a class="btn sm" href="#detail?id=${it.id}">${icon('i-chat')}Chat</a>
      <button class="fav plain" data-fav="${it.id}" aria-pressed="${on}" aria-label="${on ? 'Bỏ lưu' : 'Lưu'} ${esc(it.title)}">${icon('i-heart')}</button>
    </div>
  </article>`;
}

/* ---------- Trang chủ ---------- */
$('#catRail').innerHTML = CATS.map((c) => `<a href="#search?cat=${c.id}"><span class="cat-pic tone-${c.tone}">${icon(c.icon)}<img src="assets/cats/${c.id}.jpg" alt="" loading="lazy"></span><span>${esc(c.name)}</span></a>`).join('');
// Dãy danh mục dạng slide: nút trái/phải cuộn 1 trang, ẩn nút ở 2 đầu
const rail = $('#catRail');
// chưa có ảnh cho mục nào thì giữ icon
rail.addEventListener('error', (e) => e.target.remove(), true);
const syncRail = () => { $('#railPrev').hidden = rail.scrollLeft < 4; $('#railNext').hidden = rail.scrollLeft + rail.clientWidth > rail.scrollWidth - 4; };
$('#railPrev').addEventListener('click', () => rail.scrollBy({ left: -rail.clientWidth * 0.8, behavior: 'smooth' }));
$('#railNext').addEventListener('click', () => rail.scrollBy({ left: rail.clientWidth * 0.8, behavior: 'smooth' }));
rail.addEventListener('scroll', syncRail, { passive: true });
addEventListener('resize', syncRail);
function renderFeed() {
  syncRail();
  const list = feed === 'newest' ? [...ITEMS].sort((a, b) => a.hours - b.hours) : ITEMS;
  $('#feedGrid').innerHTML = list.slice(0, feedSize).map(card).join('');
  $('#moreBtn').hidden = feedSize >= list.length;
}
$$('[data-feed]').forEach((b) => b.addEventListener('click', () => {
  feed = b.dataset.feed; feedSize = 12;
  $$('[data-feed]').forEach((x) => x.setAttribute('aria-selected', x === b));
  renderFeed();
}));
$('#moreBtn').addEventListener('click', () => { feedSize += 12; renderFeed(); });

function renderRecent() {
  $('#recent').innerHTML = recent.map((q, i) => `<span class="recent-chip"><a href="#search?q=${encodeURIComponent(q)}">${icon('i-history', 'xs')}${esc(q)}</a><button data-rm="${i}" aria-label="Xóa “${esc(q)}” khỏi lịch sử">${icon('i-x', 'xs')}</button></span>`).join('');
}
$('#recent').addEventListener('click', (e) => { const b = e.target.closest('[data-rm]'); if (b) { recent.splice(+b.dataset.rm, 1); renderRecent(); } });

/* ---------- Slide ảnh nền khu vực tìm kiếm: tự chuyển 5 giây/ảnh, dừng khi rê chuột ---------- */
const track = $('#heroTrack'), slides = track.children.length;
let slide = 0;
$('#heroDots').innerHTML = Array.from({ length: slides }, (_, i) => `<button aria-label="Ảnh ${i + 1}"></button>`).join('');
// bản sao ảnh đầu ở cuối: trượt tiếp sang bản sao (trông y hệt ảnh đầu), lần chuyển sau mới nhảy thầm về ảnh đầu, nên vòng lặp không giật ngược
track.append(track.children[0].cloneNode());
function goSlide(i) {
  const wrap = i === slides;
  if (track.style.transform.includes(`-${slides * 100}%`)) { // đang đứng ở bản sao: nhảy thầm về ảnh đầu trước
    track.style.transition = 'none'; track.style.transform = 'translateX(0%)'; track.offsetWidth;
  }
  slide = wrap ? 0 : (i + slides) % slides;
  track.style.transition = '';
  track.style.transform = `translateX(-${(wrap ? slides : slide) * 100}%)`;
  $$('#heroDots button').forEach((b, k) => b.setAttribute('aria-current', k === slide));
}
$('#heroDots').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) goSlide([...b.parentNode.children].indexOf(b)); });
let heroTimer = 0;
const playHero = () => { clearInterval(heroTimer); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) heroTimer = setInterval(() => !document.hidden && goSlide(slide + 1), 5000); };
$('#hero').addEventListener('mouseenter', () => clearInterval(heroTimer));
$('#hero').addEventListener('mouseleave', playHero);
goSlide(0); playHero();

/* ---------- Header thu gọn khi cuộn ---------- */
// Mốc 72px = chiều cao header lúc chưa thu gọn, dùng số cố định để không bật tắt liên tục khi header co lại.
function syncHeader() {
  const header = $('#header'), home = header.classList.contains('is-home');
  const compact = home ? $('.hero-search').getBoundingClientRect().bottom < 72 : scrollY > 8;
  if (compact === header.classList.contains('compact')) return;
  // Trang chủ: thanh trên cùng rời khỏi luồng trang khi ghim, nên giữ lại đúng chiều cao của nó
  header.style.paddingTop = compact && home ? $('.topbar').offsetHeight + 'px' : '';
  header.classList.toggle('compact', compact);
}
addEventListener('scroll', syncHeader, { passive: true });

/* ---------- Ngôn ngữ ---------- */
// shortcut: chỉ dịch header, hero và tab feed; khi tích hợp thật thì dùng thư viện i18n (vd. react-i18next) cho toàn trang.
const I18N = {
  vi: { chat: 'Trò chuyện', manage: 'Quản lý tin', post: 'Đăng tin', heroH: 'Đồ tốt, gần trường, chốt nhanh!', heroP: 'Mua lại đồ dùng học tập và sinh hoạt từ chính sinh viên STU.', search: 'Tìm kiếm', forYou: 'Dành cho bạn', newest: 'Mới nhất', q: 'Bạn muốn tìm gì?' },
  en: { chat: 'Chat', manage: 'My listings', post: 'Post', heroH: 'Good stuff, near campus, quick deals!', heroP: 'Buy study and daily items from fellow STU students.', search: 'Search', forYou: 'For you', newest: 'Newest', q: 'What are you looking for?' },
  zh: { chat: '聊天', manage: '我的帖子', post: '发布', heroH: '好物就在校园旁，快速成交！', heroP: '从STU同学手中购买学习和生活用品。', search: '搜索', forYou: '为你推荐', newest: '最新', q: '你想找什么？' },
  ko: { chat: '채팅', manage: '내 게시물', post: '등록', heroH: '좋은 물건, 캠퍼스 근처, 빠른 거래!', heroP: 'STU 학생들에게서 학용품과 생활용품을 구매하세요.', search: '검색', forYou: '추천', newest: '최신', q: '무엇을 찾고 있나요?' },
  ja: { chat: 'チャット', manage: '出品管理', post: '出品', heroH: '良い物を、キャンパスの近くで、すぐ取引！', heroP: 'STUの学生から学用品や日用品を買おう。', search: '検索', forYou: 'おすすめ', newest: '新着', q: '何をお探しですか？' },
};
function setLang(l) {
  const t = I18N[l] || I18N.vi;
  document.documentElement.lang = l;
  $$('[data-i18n]').forEach((el) => { el.textContent = t[el.dataset.i18n]; });
  $$('[data-i18n-ph]').forEach((el) => { el.placeholder = t[el.dataset.i18nPh]; });
  $('#langCode').textContent = l.toUpperCase();
  $$('#langPanel [data-lang]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === l));
  localStorage.setItem('lang', l);
}
$$('#langPanel [data-lang]').forEach((b) => b.addEventListener('click', () => { setLang(b.dataset.lang); closePop(); }));
setLang(localStorage.getItem('lang') || 'vi');

/* ---------- Danh mục (menu ☰) ---------- */
$('#catRoots').innerHTML = CATS.map((c, i) => `<li><a href="#search?cat=${c.id}" data-root="${i}">${icon(c.icon)}${esc(c.name)}${c.subs.length ? icon('i-right', 'sm push') : ''}</a></li>`).join('');
function showSubs(i) {
  const c = CATS[i];
  $$('[data-root]').forEach((a) => a.classList.toggle('active', +a.dataset.root === i));
  $('#catChildren').innerHTML = c.subs.map((s) => `<li><a href="#search?cat=${c.id}&q=${encodeURIComponent(s)}">${esc(s)}</a></li>`).join('') || '<li class="muted">Chưa có danh mục con</li>';
}
$('#catRoots').addEventListener('mouseover', (e) => { const a = e.target.closest('[data-root]'); if (a) showSubs(+a.dataset.root); });
$('#catRoots').addEventListener('focusin', (e) => { const a = e.target.closest('[data-root]'); if (a) showSubs(+a.dataset.root); });
showSubs(0);

/* ---------- Popover dùng chung: mở/đóng, click ngoài, Esc ---------- */
let openPop = null;
function closePop() {
  if (!openPop) return;
  openPop.panel.hidden = true;
  openPop.btn?.setAttribute('aria-expanded', 'false');
  openPop = null;
}
function togglePop(btn, panel, place) {
  if (openPop?.panel === panel) { closePop(); return; }
  closePop();
  panel.hidden = false;
  btn.setAttribute('aria-expanded', 'true');
  if (place) place(panel, btn);
  openPop = { btn, panel };
}
[['#langBtn', '#langPanel'], ['#catBtn', '#catPanel'], ['#bellBtn', '#bellPanel'], ['#meBtn', '#mePanel']].forEach(([b, p]) =>
  $(b).addEventListener('click', (e) => { e.stopPropagation(); togglePop($(b), $(p)); $('#bellBtn .dot-count').hidden = b === '#bellBtn' || $('#bellBtn .dot-count').hidden; }));
$$('[data-drop]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); togglePop(b, $('#' + b.dataset.drop)); }));
document.addEventListener('click', (e) => {
  if (openPop && !openPop.panel.contains(e.target)) closePop();
  if (!e.target.closest('.hero-search')) $('#suggest').hidden = true;
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  const btn = openPop?.btn; closePop(); btn?.focus();
  $('#suggest').hidden = true;
});
$$('.popover a').forEach((a) => a.addEventListener('click', closePop));

/* ---------- Tìm kiếm + gợi ý ---------- */
$$('[data-search]').forEach((f) => f.addEventListener('submit', (e) => {
  e.preventDefault();
  const q = f.q.value.trim();
  if (q && !recent.includes(q)) { recent.unshift(q); recent.length = Math.min(recent.length, 5); renderRecent(); }
  location.hash = 'search' + (q ? '?q=' + encodeURIComponent(q) : '');
}));
$('#heroQ').addEventListener('input', (e) => {
  const q = e.target.value.trim().toLowerCase();
  const hits = q ? ITEMS.filter((it) => it.title.toLowerCase().includes(q)).slice(0, 6) : [];
  $('#suggest').innerHTML = hits.map((it) => `<li role="option"><a href="#search?q=${encodeURIComponent(e.target.value.trim())}&cat=${it.cat}">${icon('i-search', 'sm')}<span>${esc(it.title)}</span><small>trong ${esc(catOf(it).name)}</small></a></li>`).join('');
  $('#suggest').hidden = !hits.length;
});

/* ---------- Kết quả tìm kiếm ---------- */
$('#catRadios').innerHTML = [['', 'Tất cả danh mục'], ...CATS.map((c) => [c.id, c.name])].map(([v, n]) => `<label><input type="radio" name="fcat" value="${v}">${esc(n)}</label>`).join('');
$('#condRadios').innerHTML = [['', 'Mọi tình trạng'], ...Object.entries(COND)].map(([v, n]) => `<label><input type="radio" name="fcond" value="${v}">${n}</label>`).join('');
$('#condPills').innerHTML = '<span class="muted">Tình trạng:</span>' + Object.entries(COND).map(([v, n]) => `<button class="pill" data-cond="${v}" aria-pressed="false">${n}</button>`).join('');
const QUICK = [[0, 100000, 'Dưới 100 nghìn'], [100000, 500000, '100 – 500 nghìn'], [500000, 2000000, '500 nghìn – 2 triệu'], [2000000, '', 'Trên 2 triệu']];
$('#quickPrices').innerHTML = QUICK.map(([a, b, n], i) => `<button class="pill" data-qp="${i}">${n}</button>`).join('');
$('#fmCat').innerHTML = [['', 'Tất cả danh mục'], ...CATS.map((c) => [c.id, c.name])].map(([v, n]) => `<option value="${v}">${esc(n)}</option>`).join('');
$('#fmCond').innerHTML = [['', 'Tất cả'], ...Object.entries(COND)].map(([v, n]) => `<label><input type="radio" name="cond" value="${v}">${n}</label>`).join('');

function filtered() {
  const q = F.q.toLowerCase();
  let list = ITEMS.filter((it) =>
    (!q || it.title.toLowerCase().includes(q) || it.sub.toLowerCase().includes(q)) &&
    (!F.cat || it.cat === F.cat) && (!F.cond || it.cond === F.cond) &&
    (F.min === '' || it.price >= +F.min) && (F.max === '' || it.price <= +F.max));
  if (F.sort === 'asc') list = [...list].sort((a, b) => a.price - b.price);
  if (F.sort === 'desc') list = [...list].sort((a, b) => b.price - a.price);
  if (F.sort === 'new') list = [...list].sort((a, b) => a.hours - b.hours);
  return list;
}
function renderResults() {
  const list = filtered();
  const cat = CATS.find((c) => c.id === F.cat);
  const head = F.q ? `Kết quả cho “${F.q}”` : cat ? cat.name : 'Tất cả đồ dùng';
  $('#resultTitle').textContent = head;
  $('#crumbCat').textContent = cat ? cat.name : 'Tất cả đồ dùng';
  $('#resultCount').textContent = `${list.length} tin đăng phù hợp`;
  $('#results').className = 'results ' + F.view;
  $('#results').innerHTML = list.map(F.view === 'list' ? row : card).join('');
  $('#noResults').hidden = !!list.length;
  $('#results').hidden = !list.length;
  // trạng thái chip
  const set = (k, txt) => { const el = $(`[data-chip-label="${k}"]`); el.textContent = txt; el.closest('.chip').classList.toggle('on', txt !== el.dataset.def); };
  $$('[data-chip-label]').forEach((el) => (el.dataset.def ??= el.textContent));
  set('cat', cat ? cat.name : 'Danh mục');
  set('cond', F.cond ? COND[F.cond] : 'Tình trạng');
  set('price', F.min !== '' || F.max !== '' ? `${F.min ? money(+F.min) : '0 đ'} – ${F.max ? money(+F.max) : 'không giới hạn'}` : 'Giá');
  $$('[name=fcat]').forEach((r) => (r.checked = r.value === F.cat));
  $$('[name=fcond]').forEach((r) => (r.checked = r.value === F.cond));
  $$('[data-cond]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.cond === F.cond));
  $$('[data-view]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === F.view));
  $('#minPrice').value = F.min; $('#maxPrice').value = F.max;
  $('#topQ').value = F.q;
}
function setFilter(patch) { Object.assign(F, patch); closePop(); renderResults(); }
$('#catRadios').addEventListener('change', (e) => setFilter({ cat: e.target.value }));
$('#condRadios').addEventListener('change', (e) => setFilter({ cond: e.target.value }));
$('#condPills').addEventListener('click', (e) => { const b = e.target.closest('[data-cond]'); if (b) setFilter({ cond: F.cond === b.dataset.cond ? '' : b.dataset.cond }); });
$('#quickPrices').addEventListener('click', (e) => { const b = e.target.closest('[data-qp]'); if (b) { const [a, z] = QUICK[+b.dataset.qp]; setFilter({ min: String(a || ''), max: String(z) }); } });
$('#priceApply').addEventListener('click', () => {
  const a = $('#minPrice').value, z = $('#maxPrice').value;
  const bad = a !== '' && z !== '' && +a > +z;
  $('#priceErr').hidden = !bad;
  $('#minPrice').setAttribute('aria-invalid', bad);
  if (!bad) setFilter({ min: a, max: z });
});
$('#priceClear').addEventListener('click', () => { $('#priceErr').hidden = true; setFilter({ min: '', max: '' }); });
$('#sort').addEventListener('change', (e) => setFilter({ sort: e.target.value }));
$$('[data-view]').forEach((b) => b.addEventListener('click', () => setFilter({ view: b.dataset.view })));
const clearAll = () => setFilter({ q: '', cat: '', min: '', max: '', cond: '' });
$('#clearAll').addEventListener('click', clearAll);
$('[data-clear]').addEventListener('click', clearAll);

// Hộp thoại Lọc đầy đủ
const fm = $('#filterForm');
$('#filterBtn').addEventListener('click', () => {
  fm.cat.value = F.cat; fm.min.value = F.min; fm.max.value = F.max;
  $$('[name=cond]', fm).forEach((r) => (r.checked = r.value === F.cond));
  $('#fmErr').hidden = true;
  $('#filterModal').showModal();
});
$('#fmReset').addEventListener('click', () => { fm.reset(); $('[name=cond][value=""]', fm).checked = true; $('#fmErr').hidden = true; });
fm.addEventListener('submit', (e) => {
  if (e.submitter?.value !== 'apply') return;
  const bad = fm.min.value !== '' && fm.max.value !== '' && +fm.min.value > +fm.max.value;
  $('#fmErr').hidden = !bad;
  if (bad) { e.preventDefault(); return; }
  setFilter({ cat: fm.cat.value, min: fm.min.value, max: fm.max.value, cond: fm.cond.value });
});

/* ---------- Chi tiết tin ---------- */
let gIndex = 0, dItem = null;
function renderGallery() {
  const n = dItem.photos;
  $('#gMain').querySelector('.ph')?.remove();
  $('#gMain').insertAdjacentHTML('afterbegin', photo(dItem, gIndex));
  $('#gCount').textContent = `${gIndex + 1}/${n}`;
  $('#gThumbs').innerHTML = Array.from({ length: n }, (_, i) => `<button aria-label="Xem ảnh ${i + 1}" aria-current="${i === gIndex}" data-g="${i}">${photo(dItem, i)}</button>`).join('');
}
$('#gPrev').addEventListener('click', () => { gIndex = (gIndex - 1 + dItem.photos) % dItem.photos; renderGallery(); });
$('#gNext').addEventListener('click', () => { gIndex = (gIndex + 1) % dItem.photos; renderGallery(); });
$('#gThumbs').addEventListener('click', (e) => { const b = e.target.closest('[data-g]'); if (b) { gIndex = +b.dataset.g; renderGallery(); } });

function renderDetail(id) {
  dItem = ITEMS.find((it) => it.id === +id) || ITEMS[0];
  gIndex = 0; renderGallery();
  const c = catOf(dItem);
  $('#dCrumbCat').textContent = c.name; $('#dCrumbCat').href = '#search?cat=' + c.id;
  $('#dCrumbTitle').textContent = dItem.title;
  $('#dTitle').textContent = dItem.title;
  $('#dCond').textContent = `${COND[dItem.cond]}${dItem.cond !== 'NEW' ? ` · còn ${dItem.pct}%` : ''}`;
  $('#dPrice').textContent = money(dItem.price);
  renderMarket(dItem);
  $('#dTime').textContent = `Đăng ${ago(dItem.hours).toLowerCase()}`;
  $('#sAvatar').textContent = dItem.seller[0];
  $('#sName').textContent = dItem.seller;
  $('#sLink').href = '#seller?name=' + encodeURIComponent(dItem.seller);
  viewed.splice(0, viewed.length, dItem.id, ...viewed.filter((h) => h !== dItem.id).slice(0, 19));
  $('#sSold').textContent = dItem.sold;
  $('#sRate').innerHTML = `${dItem.rate} ${icon('i-star', 'xs star')}`;
  syncSaveBtn();
  $('#dDesc').textContent = `Mình cần pass lại “${dItem.title}” do đã học xong / không còn dùng tới. Đồ còn hoạt động tốt, ${dItem.cond === 'NEW' ? 'chưa qua sử dụng' : 'có vài vết xước nhẹ do dùng'}. Ưu tiên bạn nào lấy nhanh, có thể xem trực tiếp ở trường giờ nghỉ trưa. Giá có thương lượng nhẹ.`;
  $('#dSpecs').innerHTML = [['Tình trạng', COND[dItem.cond]], ['Mức độ còn', dItem.pct + '%'], ['Danh mục', c.name], ['Loại', dItem.sub || '—'], ['Hình thức', 'Gặp trực tiếp, kiểm tra trước khi trả tiền']].map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('');
  $('#quickAsks').innerHTML = ['Món này còn không bạn?', 'Bạn có bớt giá không?', 'Gửi mình thêm ảnh thực tế nhé', 'Có thể gặp ở trường không?'].map((q) => `<button class="pill">${q}</button>`).join('');
  $('#similar').innerHTML = ITEMS.filter((it) => it.id !== dItem.id).sort((a, b) => (b.cat === dItem.cat) - (a.cat === dItem.cat) || Math.abs(a.price - dItem.price) - Math.abs(b.price - dItem.price)).slice(0, 5).map(card).join('');
}
function syncSaveBtn() {
  const on = saved.has(dItem.id);
  $('#dSave').setAttribute('aria-pressed', on);
  $('#dSave span').textContent = on ? 'Đã lưu' : 'Lưu';
}
$('#dSave').addEventListener('click', () => toggleSave(dItem.id));
$('#dChat').addEventListener('click', () => (location.hash = 'chat?id=' + dItem.id));
$('#quickAsks').addEventListener('click', (e) => { const b = e.target.closest('.pill'); if (b) { $('#askInput').value = b.textContent; $('#askInput').focus(); } });
$('#askForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('#askInput').value.trim();
  if (!v) { $('#askInput').focus(); return; }
  $('#askInput').value = '';
  sendTo(openConvo(dItem.id), v);
  location.hash = 'chat?id=' + dItem.id;
});

/* ---------- Trò chuyện ---------- */
const now = () => new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
const CONVOS = [
  { seller: 'Minh Anh', itemId: 1, unread: 1, msgs: [[1, 'Chào bạn, giáo trình còn không ạ?', '09:12'], [0, 'Còn bạn nhé, sách còn sạch, không ghi chú.', '09:15'], [0, 'Trưa nay mình ở thư viện, bạn qua xem được không?', '09:16']] },
  { seller: 'Hoàng Long', itemId: 2, unread: 0, msgs: [[1, 'Laptop pin còn dùng được bao lâu bạn?', 'Hôm qua'], [0, 'Khoảng 4 tiếng khi lướt web bạn ạ.', 'Hôm qua']] },
  { seller: 'Thu Trang', itemId: 3, unread: 2, msgs: [[0, 'Máy tính Casio mình để giá 420k nha.', 'T2'], [0, 'Có hộp và sách hướng dẫn đầy đủ.', 'T2']] },
];
let convo = null, chatFilter = 'all';
function openConvo(itemId) {
  const it = ITEMS.find((x) => x.id === +itemId);
  if (!it) return null;
  let c = CONVOS.find((x) => x.itemId === it.id);
  if (!c) { c = { seller: it.seller, itemId: it.id, unread: 0, msgs: [] }; CONVOS.unshift(c); }
  return c;
}
function renderConvos() {
  const q = $('#chatFind').value.trim().toLowerCase();
  const list = CONVOS.filter((c) => (chatFilter === 'all' || c.unread) && (!q || (c.seller + ITEMS[c.itemId - 1].title).toLowerCase().includes(q)));
  $('#convos').innerHTML = list.map((c) => {
    const last = c.msgs.at(-1);
    return `<li><a href="#chat?id=${c.itemId}" ${c === convo ? 'aria-current="true"' : ''}>
      <span class="avatar">${esc(c.seller[0])}</span>
      <span class="cv-body"><strong>${esc(c.seller)}</strong><small>${esc(ITEMS[c.itemId - 1].title)}</small><span class="cv-last">${last ? (last[0] ? 'Bạn: ' : '') + esc(last[1]) : 'Chưa có tin nhắn'}</span></span>
      <span class="cv-meta"><small>${last ? last[2] : ''}</small>${c.unread ? `<span class="dot-count static">${c.unread}</span>` : ''}</span></a></li>`;
  }).join('') || '<li class="muted cv-none">Không có cuộc trò chuyện phù hợp.</li>';
}
function renderChat(id) {
  convo = id ? openConvo(id) : null;
  $('#v-chat .chat').classList.toggle('has-convo', !!convo);
  $('#chatMain').hidden = !convo; $('#chatEmpty').hidden = !!convo;
  if (convo) {
    convo.unread = 0;
    const it = ITEMS[convo.itemId - 1];
    $('#cAvatar').textContent = convo.seller[0];
    $('#cName').textContent = convo.seller;
    $('#cItem').href = '#detail?id=' + it.id;
    $('#cItem').innerHTML = `<span class="ci-ph">${photo(it)}</span><span><span class="ci-title">${esc(it.title)}</span><strong class="p-price">${money(it.price)}</strong></span>`;
    $('#msgs').innerHTML = convo.msgs.map(([me, t, time]) => `<div class="msg ${me ? 'me' : ''}"><p>${esc(t)}</p><time>${time}</time></div>`).join('') || '<p class="muted center">Hãy gửi lời chào để bắt đầu trò chuyện.</p>';
    $('#chatQuick').innerHTML = ['Món này còn không bạn?', 'Bạn có bớt giá không?', 'Có thể gặp ở trường không?'].map((q) => `<button class="pill">${q}</button>`).join('');
    requestAnimationFrame(() => ($('#msgs').scrollTop = 1e6));
  }
  renderConvos();
}
function sendTo(c, text) { c.msgs.push([1, text, now()]); }
$('#chatForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('#chatInput').value.trim();
  if (!v) return $('#chatInput').focus();
  sendTo(convo, v); $('#chatInput').value = '';
  renderChat(convo.itemId); $('#chatInput').focus();
});
$('#chatQuick').addEventListener('click', (e) => { const b = e.target.closest('.pill'); if (b) { $('#chatInput').value = b.textContent; $('#chatInput').focus(); } });
$('#chatFind').addEventListener('input', renderConvos);
$$('[data-cf]').forEach((b) => b.addEventListener('click', () => { chatFilter = b.dataset.cf; $$('[data-cf]').forEach((x) => x.setAttribute('aria-pressed', x === b)); renderConvos(); }));

/* ---------- Đăng tin ---------- */
const pf = $('#postForm');
let photos = [];
$('#postCat').innerHTML = '<option value="">Chọn danh mục</option>' + CATS.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
$('#postCond').innerHTML = Object.entries(COND).map(([v, n], i) => `<label><input type="radio" name="cond" value="${v}" ${i === 2 ? 'checked' : ''}>${n}</label>`).join('');
function renderUploads() {
  $$('.upload-thumb', $('#uploads')).forEach((x) => x.remove());
  $('.upload-add').insertAdjacentHTML('beforebegin', photos.map((p, i) => `<div class="upload-thumb"><img src="${p.url}" alt="Ảnh ${i + 1}">${i === 0 ? '<span class="badge-time">Ảnh bìa</span>' : ''}<button type="button" data-rmp="${i}" aria-label="Xóa ảnh ${i + 1}">${icon('i-x', 'sm')}</button></div>`).join(''));
  $('.upload-add').hidden = photos.length >= 6;
}
$('#photoInput').addEventListener('change', (e) => {
  const files = [...e.target.files];
  const bad = files.filter((f) => !f.type.startsWith('image/') || f.size > 5 * 1024 * 1024);
  files.filter((f) => !bad.includes(f)).slice(0, 6 - photos.length).forEach((f) => photos.push({ url: URL.createObjectURL(f) }));
  if (bad.length) toast(`Bỏ qua ${bad.length} file không phải ảnh hoặc lớn hơn 5MB.`);
  e.target.value = '';
  renderUploads(); $('[data-err=photos]').hidden = !!photos.length;
});
$('#uploads').addEventListener('click', (e) => { const b = e.target.closest('[data-rmp]'); if (b) { URL.revokeObjectURL(photos[+b.dataset.rmp].url); photos.splice(+b.dataset.rmp, 1); renderUploads(); } });
pf.desc.addEventListener('input', () => ($('#descCount').textContent = pf.desc.value.length));
function postErrors() {
  const t = pf.title.value.trim(), p = pf.price.value;
  return { photos: !photos.length, cat: !pf.cat.value, title: t.length < 10 || t.length > 80, price: p === '' || +p < 0, desc: pf.desc.value.trim().length < 20 };
}
pf.addEventListener('submit', (e) => {
  e.preventDefault();
  const errs = postErrors();
  Object.entries(errs).forEach(([k, bad]) => { $(`[data-err=${k}]`).hidden = !bad; pf[k]?.setAttribute?.('aria-invalid', bad); });
  const first = Object.keys(errs).find((k) => errs[k]);
  if (first) { (pf[first] || $('#photoInput').closest('label')).focus?.(); $(`[data-err=${first}]`).scrollIntoView({ block: 'center' }); return; }
  MINE.unshift({ title: pf.title.value.trim(), cat: pf.cat.value, price: +pf.price.value, cond: pf.cond.value, pct: +pf.pct.value || 100, hours: 0, status: 'pending', views: 0, chats: 0 });
  pf.reset(); photos = []; renderUploads(); $('#descCount').textContent = 0;
  manageTab = 'pending';
  location.hash = 'manage';
  toast('Đã gửi tin. Tin sẽ hiển thị sau khi kiểm duyệt (thường dưới 24 giờ).');
});
$('#postDraft').addEventListener('click', () => toast('Đã lưu nháp (demo).'));

/* ---------- Quản lý tin ---------- */
const MINE = [
  { title: 'Quạt bàn Senko B1612 – chạy êm', cat: 'phongtro', price: 150000, cond: 'USED', pct: 80, place: 'Quận 8', hours: 7, status: 'active', views: 124, chats: 3 },
  { title: 'Giáo trình Kinh tế vi mô', cat: 'sach', price: 40000, cond: 'USED', pct: 85, place: 'Quận 8', hours: 30, status: 'active', views: 56, chats: 1 },
  { title: 'Ổ cứng SSD 240GB tháo máy', cat: 'laptop', price: 300000, cond: 'USED', pct: 90, place: 'Ký túc xá', hours: 2, status: 'pending', views: 0, chats: 0 },
  { title: 'Bán điện thoại giá rẻ liên hệ zalo', cat: 'dienthoai', price: 1000000, cond: 'USED', pct: 70, place: 'Quận 8', hours: 50, status: 'rejected', reason: 'Tiêu đề chưa rõ sản phẩm và có thông tin liên hệ ngoài nền tảng.', views: 0, chats: 0 },
  { title: 'Nệm đơn 1m2 (đã bán)', cat: 'phongtro', price: 250000, cond: 'USED', pct: 70, place: 'Quận 8', hours: 200, status: 'hidden', views: 88, chats: 4 },
];
const MSTATUS = { active: 'Đang hiển thị', pending: 'Chờ duyệt', rejected: 'Bị từ chối', hidden: 'Đã ẩn' };
let manageTab = 'active';
function renderManage() {
  $('#manageTabs').innerHTML = Object.entries(MSTATUS).map(([k, n]) => `<button role="tab" aria-selected="${k === manageTab}" data-mt="${k}">${n} (${MINE.filter((m) => m.status === k).length})</button>`).join('');
  const list = MINE.map((m, i) => [m, i]).filter(([m]) => m.status === manageTab);
  $('#manageList').innerHTML = list.map(([m, i]) => {
    const c = CATS.find((x) => x.id === m.cat);
    const acts = { active: ['Sửa', 'edit', 'Ẩn tin', 'hide', 'Đã bán', 'sold'], pending: ['Sửa', 'edit', 'Xóa', 'del'], rejected: ['Sửa lại', 'edit', 'Xóa', 'del'], hidden: ['Hiện lại', 'show', 'Xóa', 'del'] }[m.status];
    return `<article class="row">
      <div class="r-media">${photo(m)}</div>
      <div class="r-body">
        <span class="status s-${m.status}">${MSTATUS[m.status]}</span>
        <strong class="p-title">${esc(m.title)}</strong>
        <strong class="p-price">${money(m.price)}</strong>
        <p class="p-cond">${esc(c.name)} · đăng ${ago(m.hours).toLowerCase()}</p>
        ${m.reason ? `<p class="reject-note">${icon('i-flag', 'xs')} Lý do: ${esc(m.reason)}</p>` : `<p class="p-cond">${m.views} lượt xem · ${m.chats} người nhắn</p>`}
      </div>
      <div class="r-actions m-actions">${acts.reduce((h, a, j) => (j % 2 ? h : h + `<button class="btn sm${acts[j + 1] === 'del' ? ' danger-btn' : ''}" data-ma="${acts[j + 1]}" data-i="${i}">${a}</button>`), '')}</div>
    </article>`;
  }).join('');
  $('#manageEmpty').hidden = !!list.length;
}
$('#manageTabs').addEventListener('click', (e) => { const b = e.target.closest('[data-mt]'); if (b) { manageTab = b.dataset.mt; renderManage(); } });
$('#manageList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-ma]'); if (!b) return;
  const m = MINE[+b.dataset.i], a = b.dataset.ma;
  if (a === 'edit') return toast('Mở form sửa tin (dùng lại màn hình Đăng tin).');
  if (a === 'del' && !confirm(`Xóa tin “${m.title}”? Không thể hoàn tác.`)) return;
  if (a === 'del') MINE.splice(+b.dataset.i, 1);
  if (a === 'hide' || a === 'sold') m.status = 'hidden';
  if (a === 'show') m.status = 'pending';
  renderManage();
  toast({ del: 'Đã xóa tin.', hide: 'Đã ẩn tin.', sold: 'Đã đánh dấu đã bán và ẩn tin.', show: 'Tin đã gửi duyệt lại.' }[a]);
});

/* ---------- Trang người bán ---------- */
const REVIEWS = [['Ngọc Hân', 5, 'Đồ đúng mô tả, bạn bán dễ thương, hẹn gặp đúng giờ.'], ['Quốc Bảo', 5, 'Giao dịch nhanh, có bớt giá cho sinh viên năm nhất.'], ['Thu Trang', 4, 'Hàng ổn, có vài vết xước nhưng đã báo trước.']];
let spName = '';
function renderSeller(name) {
  spName = SELLERS.some((s) => s[0] === name) ? name : SELLERS[0][0];
  const [, rate, sold] = SELLERS.find((s) => s[0] === spName);
  const items = ITEMS.filter((it) => it.seller === spName);
  $('#spAvatar').textContent = spName[0];
  $('#spName').textContent = spName;
  $('#spRate').innerHTML = `${rate} ${icon('i-star', 'xs star')}`;
  $('#spSold').textContent = sold;
  $('#spChat').href = '#chat?id=' + items[0].id;
  $('#spItems').innerHTML = items.map(card).join('');
  $('#spReviews').innerHTML = REVIEWS.filter((r) => r[0] !== spName).map(([n, s, t]) => `<li><span class="avatar">${n[0]}</span><div><strong>${esc(n)}</strong><span class="stars" aria-label="${s} trên 5 sao">${'★'.repeat(s)}${'☆'.repeat(5 - s)}</span><p>${esc(t)}</p></div></li>`).join('');
  document.querySelector('[data-sp=items]').click();
}
$$('[data-sp]').forEach((b) => b.addEventListener('click', () => {
  $$('[data-sp]').forEach((x) => x.setAttribute('aria-selected', x === b));
  $('#spItems').hidden = b.dataset.sp !== 'items'; $('#spReviews').hidden = b.dataset.sp !== 'reviews';
}));

/* ---------- Lịch sử xem tin ---------- */
const viewed = [5, 3];
function renderHistory() {
  const list = viewed.map((id) => ITEMS[id - 1]);
  $('#historyList').innerHTML = list.map(row).join('');
  $('#historyEmpty').hidden = !!list.length; $('#clearHistory').hidden = !list.length;
}
$('#clearHistory').addEventListener('click', () => { viewed.length = 0; renderHistory(); toast('Đã xóa lịch sử xem tin.'); });

/* ---------- Tìm kiếm đã lưu ---------- */
const SEARCHES = [{ q: 'laptop', cat: '', label: 'laptop', newCount: 3 }];
function searchLabel() { const c = CATS.find((x) => x.id === F.cat); return [F.q && `“${F.q}”`, c?.name, F.cond && COND[F.cond], (F.min || F.max) && `${F.min || 0}–${F.max || '∞'} đ`].filter(Boolean).join(' · ') || 'Tất cả đồ dùng'; }
$('#saveSearch').addEventListener('click', () => {
  const label = searchLabel();
  if (SEARCHES.some((s) => s.label === label)) return toast('Tìm kiếm này đã được lưu.');
  if (SEARCHES.length >= 10) return toast('Bạn chỉ lưu được tối đa 10 tìm kiếm.');
  SEARCHES.unshift({ q: F.q, cat: F.cat, label, newCount: 0 });
  toast('Đã lưu tìm kiếm. Bạn sẽ được báo khi có tin mới phù hợp.');
});
function renderSearches() {
  $('#searchesCount').textContent = `(${SEARCHES.length}/10)`;
  $('#searchesList').innerHTML = SEARCHES.map((s, i) => `<li><a href="#search?${new URLSearchParams({ q: s.q, cat: s.cat })}">${icon('i-search')}<span><strong>${esc(s.label)}</strong><small>${s.newCount ? `${s.newCount} tin mới` : 'Chưa có tin mới'}</small></span></a><button class="icon-btn" data-rs="${i}" aria-label="Xóa tìm kiếm ${esc(s.label)}">${icon('i-x')}</button></li>`).join('');
  $('#searchesEmpty').hidden = !!SEARCHES.length;
}
$('#searchesList').addEventListener('click', (e) => { const b = e.target.closest('[data-rs]'); if (b) { SEARCHES.splice(+b.dataset.rs, 1); renderSearches(); } });

/* ---------- Đánh giá từ tôi ---------- */
// role: vai trò của người kia ('seller' = tôi mua của họ, 'buyer' = họ mua của tôi); stars 0 = chờ đánh giá.
const MYREVIEWS = [
  { role: 'seller', who: 'Minh Anh', itemId: 1, when: '2 ngày trước', stars: 0 },
  { role: 'seller', who: 'Thu Trang', itemId: 3, when: '5 ngày trước', stars: 0 },
  { role: 'buyer', who: 'Hoàng Long', itemId: 4, when: 'hôm qua', stars: 0 },
  { role: 'seller', who: 'Quốc Bảo', itemId: 2, when: '2 tuần trước', stars: 5, note: 'Laptop đúng mô tả, bạn bán nhiệt tình, hẹn gặp đúng giờ ở thư viện.' },
  { role: 'buyer', who: 'Ngọc Hân', itemId: 6, when: '3 tuần trước', stars: 4, note: 'Bạn mua dễ thương, trả đúng giá đã thỏa thuận.' },
];
const STAR_WORDS = ['Chọn số sao', 'Rất tệ', 'Chưa tốt', 'Bình thường', 'Tốt', 'Tuyệt vời'];
const RATE_TAGS = ['Đúng mô tả', 'Đúng hẹn', 'Thân thiện', 'Giá hợp lý', 'Phản hồi nhanh'];
let rvDone = false, rvRole = 'seller', rvCurrent = null, rvFresh = null, rvLastCounts = '';
const rvStars = (n) => `<span class="stars" aria-label="${n} trên 5 sao">${'★'.repeat(n)}${'☆'.repeat(5 - n)}</span>`;
// Chạy lại một animation CSS trên phần tử (gỡ class, ép reflow, gắn lại).
const replay = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
function renderReviews() {
  const count = (done) => MYREVIEWS.filter((r) => !!r.stars === done).length;
  $('#rvTabs').dataset.on = rvRole;
  const inMode = MYREVIEWS.filter((r) => !!r.stars === rvDone);
  $('#rvTitle').textContent = `${rvDone ? 'Đã đánh giá' : 'Chờ đánh giá'} (${count(rvDone)})`;
  $('#rvSwitch').textContent = `${rvDone ? 'Chờ đánh giá' : 'Đã đánh giá'} (${count(!rvDone)})`;
  $$('[data-rv]').forEach((b) => {
    b.textContent = `${b.dataset.rv === 'seller' ? 'Người bán' : 'Người mua'} (${inMode.filter((r) => r.role === b.dataset.rv).length})`;
    b.setAttribute('aria-selected', b.dataset.rv === rvRole);
  });
  const list = inMode.filter((r) => r.role === rvRole);
  $('#rvList').innerHTML = list.map((r, i) => {
    const it = ITEMS[r.itemId - 1];
    const meta = `${r.role === 'seller' ? 'Người bán' : 'Người mua'}: <strong>${esc(r.who)}</strong> · ${r.stars ? 'Đánh giá' : 'Giao dịch'} ${r.when}`;
    return `<li class="rv-item${r === rvFresh ? ' fresh' : ''}" style="--i:${i}">
      <a class="rv-ph" href="#detail?id=${it.id}" aria-label="Xem ${esc(it.title)}">${photo(it)}</a>
      <div class="rv-body"><a class="p-title" href="#detail?id=${it.id}">${esc(it.title)}</a><small>${meta}</small>
        ${r.stars ? `<p class="rv-given">${rvStars(r.stars)}</p>${r.note ? `<p class="rv-note">${esc(r.note)}</p>` : ''}` : `<strong class="p-price">${money(it.price)}</strong>`}</div>
      ${r.stars ? '' : `<button class="btn primary sm" data-rate="${MYREVIEWS.indexOf(r)}">Đánh giá</button>`}
    </li>`;
  }).join('');
  $('#rvEmpty').hidden = !!list.length;
  if (!list.length) replay($('#rvEmpty'), 'in');
  const counts = `${count(false)}/${count(true)}`;
  if (rvLastCounts && counts !== rvLastCounts) { replay($('#rvTitle'), 'bump'); replay($('#rvSwitch'), 'bump'); }
  rvLastCounts = counts;
  if (list.includes(rvFresh)) rvFresh = null; // tô sáng một lần, khi dòng vừa đánh giá thực sự hiện ra
}
$('#rvSwitch').addEventListener('click', () => { rvDone = !rvDone; renderReviews(); });
$$('[data-rv]').forEach((b) => b.addEventListener('click', () => { rvRole = b.dataset.rv; renderReviews(); }));

const rateForm = $('#rateForm');
// Thứ tự 5→1 để CSS (row-reverse + ~) tô sáng các sao bên trái sao đang rê/chọn.
$('#ratePick').innerHTML = [5, 4, 3, 2, 1].map((n) => `<input type="radio" name="stars" id="star${n}" value="${n}" class="sr-only"><label for="star${n}" title="${STAR_WORDS[n]}"><svg class="icon"><use href="#i-star"/></svg><span class="sr-only">${n} sao – ${STAR_WORDS[n]}</span></label>`).join('');
$('#rateTags').innerHTML = RATE_TAGS.map((t) => `<button type="button" class="pill" aria-pressed="false">${t}</button>`).join('');
rateForm.addEventListener('change', (e) => { if (e.target.name === 'stars') { $('#rateWord').textContent = STAR_WORDS[+e.target.value]; $('#rateErr').hidden = true; } });
$('#rateTags').addEventListener('click', (e) => {
  const b = e.target.closest('.pill'); if (!b) return;
  b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
  // Gợi ý đứng đầu ô nhận xét; phần người dùng tự gõ được giữ lại phía sau.
  const tags = $$('#rateTags .pill[aria-pressed="true"]').map((x) => x.textContent);
  const free = rateForm.note.value.split('. ').filter((s) => !RATE_TAGS.includes(s)).join('. ');
  rateForm.note.value = [...tags, free].filter(Boolean).join('. ');
});
$('#rvList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-rate]'); if (!b) return;
  rvCurrent = MYREVIEWS[+b.dataset.rate];
  const it = ITEMS[rvCurrent.itemId - 1];
  rateForm.reset(); $('#rateErr').hidden = true; $('#rateWord').textContent = STAR_WORDS[0];
  $$('#rateTags .pill').forEach((x) => x.setAttribute('aria-pressed', false));
  $('#rateTitle').textContent = `Đánh giá ${rvCurrent.role === 'seller' ? 'người bán' : 'người mua'} ${rvCurrent.who}`;
  $('#rateItem').innerHTML = `<span class="rv-ph">${photo(it)}</span><div class="rv-body"><span class="p-title">${esc(it.title)}</span><strong class="p-price">${money(it.price)}</strong></div>`;
  $('#rateModal').showModal();
});
rateForm.addEventListener('submit', (e) => {
  if (e.submitter?.value !== 'send') return;
  if (!rateForm.stars.value) { e.preventDefault(); $('#rateErr').hidden = false; $('#star5').focus(); return; }
  Object.assign(rvCurrent, { stars: +rateForm.stars.value, note: rateForm.note.value.trim(), when: 'vừa xong' });
  rvFresh = rvCurrent;
  // Dòng trượt ra rồi mới vẽ lại; không có animation (reduced motion) thì vẽ ngay.
  const row = $(`[data-rate="${MYREVIEWS.indexOf(rvCurrent)}"]`)?.closest('.rv-item');
  const leaving = row && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (leaving) { row.classList.add('leaving'); setTimeout(renderReviews, 320); } else renderReviews();
  toast(`Cảm ơn bạn đã đánh giá ${rvCurrent.who}!`);
});

/* ---------- Cài đặt tài khoản ---------- */
const ST_TITLES = { profile: 'Cá nhân, trang người bán', account: 'Cài đặt tài khoản', logins: 'Lịch sử đăng nhập' };
const LOGINS = [
  { device: 'Chrome · Windows', place: 'TP. Hồ Chí Minh', when: 'Đang hoạt động', me: true },
  { device: 'Safari · iPhone', place: 'TP. Hồ Chí Minh', when: '2 giờ trước' },
  { device: 'Edge · Windows', place: 'Thư viện STU', when: '3 ngày trước' },
  { device: 'Chrome · Android', place: 'Bình Dương', when: '2 tuần trước' },
];
const SOCIAL = [
  { name: 'Google', linked: true, color: '#ea4335' },
  { name: 'Facebook', linked: false, color: '#1877f2' },
];
const PW_RULES = { len: (v) => v.length >= 8 && v.length <= 32, upper: (v) => /[A-Z]/.test(v), lower: (v) => /[a-z]/.test(v), digit: (v) => /\d/.test(v) };
const words = (s) => s.trim().split(/\s+/).filter(Boolean).length;
const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/;
console.assert(SLUG_RE.test('minh-triet') && !SLUG_RE.test('Minh Triết') && !SLUG_RE.test('-ab') && !SLUG_RE.test('ab'), 'SLUG_RE');
console.assert(Object.values(PW_RULES).every((f) => f('Abcdef12')) && !PW_RULES.upper('abcdef12'), 'PW_RULES');

function moveStPill() {
  const a = $('.st-nav [aria-current]'), nav = $('.st-nav'); if (!a) return;
  nav.style.setProperty('--px', a.offsetLeft + 'px'); nav.style.setProperty('--py', a.offsetTop + 'px');
  nav.style.setProperty('--pw', a.offsetWidth + 'px'); nav.style.setProperty('--ph', a.offsetHeight + 'px');
  if (nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: a.offsetLeft - 16, behavior: 'smooth' }); // hàng tab ngang trên điện thoại
}
addEventListener('resize', () => current === 'settings' && moveStPill());
function renderSettings(tab) {
  if (!ST_TITLES[tab]) tab = 'account';
  $$('[data-st]').forEach((a) => (a.dataset.st === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  const wasTab = $('.st-panel:not([hidden])')?.dataset.panel;
  $$('.st-panel').forEach((p) => (p.hidden = p.dataset.panel !== tab));
  if (wasTab !== tab) $$(`.st-panel[data-panel="${tab}"] > *`).forEach((el, i) => { el.style.setProperty('--i', i); replay(el, 'st-in'); });
  requestAnimationFrame(moveStPill);
  $('#stCrumb').textContent = ST_TITLES[tab];
  $('#stPhoneAlert').hidden = !!$('#stProfile').phone.value.trim();
  $('#stSocial').innerHTML = SOCIAL.map((s, i) => `<div class="st-link"><span class="st-logo" style="background:${s.color}" aria-hidden="true">${s.name[0]}</span><span>${s.linked ? `Đã liên kết ${s.name}` : s.name}</span><button class="link-btn" type="button" data-social="${i}">${s.linked ? 'Hủy liên kết' : 'Liên kết'}</button></div>`).join('');
  $('#stLogins').innerHTML = LOGINS.map((l, i) => `<li style="--i:${i}"><span class="st-dev"><svg class="icon"><use href="#${/iPhone|Android/.test(l.device) ? 'c-phone' : 'i-monitor'}"/></svg></span>
    <div><strong>${l.device}</strong>${l.me ? ' <span class="badge-ok">Thiết bị này</span>' : ''}<small class="muted">${l.place} · ${l.when}</small></div>
    ${l.me ? '' : `<button class="btn sm" type="button" data-out="${i}">Đăng xuất</button>`}</li>`).join('');
  $('#stOutAll').hidden = LOGINS.length < 2;
}

// Hồ sơ
const stProfile = $('#stProfile');
const stShowErr = (form, key, bad) => { form.querySelector(`[data-err="${key}"]`).hidden = !bad; const f = form[key]; if (f) f.setAttribute('aria-invalid', bad); return bad; };
stProfile.addEventListener('input', (e) => {
  if (e.target.name === 'bio') $('#stBioCount').textContent = words(e.target.value);
  if (e.target.name === 'slug') $('#stSlug').textContent = e.target.value || 'ten-goi-nho';
});
stProfile.addEventListener('reset', () => setTimeout(() => { avError(''); if (avDraft !== avSaved) setAvDraft(avSaved); $('#stBioCount').textContent = 0; $('#stSlug').textContent = 'ten-goi-nho'; $$('[data-err]', stProfile).forEach((x) => (x.hidden = true)); $$('[aria-invalid]', stProfile).forEach((x) => x.removeAttribute('aria-invalid')); }));
stProfile.addEventListener('submit', (e) => {
  e.preventDefault();
  const v = Object.fromEntries(new FormData(stProfile));
  const bad = [
    stShowErr(stProfile, 'name', v.name.trim().length < 2),
    stShowErr(stProfile, 'phone', !!v.phone.trim() && !/^0\d{9}$/.test(v.phone.replace(/\s/g, ''))),
    stShowErr(stProfile, 'bio', words(v.bio) > 60),
    stShowErr(stProfile, 'slug', !!v.slug && !SLUG_RE.test(v.slug)),
  ];
  const first = ['name', 'phone', 'bio', 'slug'][bad.indexOf(true)];
  if (first) { $$('[aria-invalid="true"]', stProfile).forEach((x) => replay(x, 'shake')); stProfile[first].focus(); return; }
  $('#stPhoneAlert').hidden = !!v.phone.trim();
  const sv = $('.st-save'); sv.lastChild.textContent = 'Đã lưu'; replay(sv, 'done');
  clearTimeout(sv.t); sv.t = setTimeout(() => { sv.classList.remove('done'); sv.lastChild.textContent = 'Lưu thay đổi'; }, 1800);
  avSaved = avDraft; $$('[data-me]').forEach((el) => { paintAv(el, avSaved); replay(el, 'pop'); });
  toast('Đã lưu hồ sơ.');
});


// Ảnh đại diện: xem trước ngay, chỉ áp vào header/menu khi bấm "Lưu thay đổi".
const AV_TYPES = ['image/jpeg', 'image/png', 'image/webp'], AV_MAX = 2 * 1024 * 1024;
let avSaved = '', avDraft = '';
const paintAv = (el, url) => { el.classList.toggle('has-img', !!url); el.style.backgroundImage = url ? `url("${url}")` : ''; };
const avError = (msg) => { const e = $('[data-err="avatar"]'); e.textContent = msg; e.hidden = !msg; };
function setAvDraft(url) {
  avDraft = url; paintAv($('#stAv'), url); $('#stAvRemove').hidden = !url;
  replay($('#stAv'), 'pop');
}
$('#stAvInput').addEventListener('change', (e) => {
  const file = e.target.files[0]; e.target.value = ''; // cho phép chọn lại cùng một file
  if (!file) return;
  if (!AV_TYPES.includes(file.type)) return avError('Chỉ nhận ảnh JPG, PNG hoặc WebP.');
  if (file.size > AV_MAX) return avError('Ảnh vượt quá 2MB, hãy chọn ảnh nhỏ hơn.');
  avError('');
  const r = new FileReader();
  r.onload = () => setAvDraft(r.result);
  r.readAsDataURL(file);
});
$('#stAvRemove').addEventListener('click', () => { setAvDraft(''); $('#stAvInput').focus(); });

// Mật khẩu
const stPass = $('#stPass');
const passOk = () => {
  const v = stPass.next.value;
  const rules = Object.entries(PW_RULES).map(([k, f]) => { const ok = f(v); $(`[data-rule="${k}"]`).classList.toggle('ok', ok); return ok; });
  $('#stMeter').dataset.n = v ? rules.filter(Boolean).length : 0;
  const match = !stPass.again.value || stPass.again.value === v;
  stShowErr(stPass, 'again', !match);
  return rules.every(Boolean) && match && !!stPass.again.value && !!stPass.cur.value;
};
stPass.addEventListener('input', () => { $('#stPassBtn').disabled = !passOk(); });
$$('[data-eye]').forEach((b) => b.addEventListener('click', () => {
  const inp = b.previousElementSibling, show = inp.type === 'password';
  inp.type = show ? 'text' : 'password';
  b.setAttribute('aria-pressed', show); b.setAttribute('aria-label', show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
  b.querySelector('use').setAttribute('href', show ? '#i-eye-off' : '#i-eye');
}));
stPass.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!passOk()) return;
  stPass.reset(); $('#stPassBtn').disabled = true; $$('.st-rules li').forEach((li) => li.classList.remove('ok'));
  toast('Đã đổi mật khẩu. Các thiết bị khác sẽ phải đăng nhập lại.');
});

// Xoá tài khoản
const delForm = $('#delForm');
$('#stDelOpen').addEventListener('click', () => { delForm.reset(); $('#delBtn').disabled = true; $('#delModal').showModal(); });
delForm.addEventListener('input', () => { $('#delBtn').disabled = !delForm.pw.value; });
delForm.addEventListener('submit', (e) => {
  if (e.submitter?.value !== 'send') return;
  e.preventDefault();
  if (!delForm.pw.value) return;
  // shortcut: demo không có server, chỉ mô phỏng; bản thật gọi DELETE /api/v1/users/me (chuyển sang ngừng hoạt động, không xoá dữ liệu).
  $('#delBtn').classList.add('busy'); $('#delBtn').textContent = 'Đang xoá…';
  setTimeout(() => {
    $('#delModal').close(); $('#delBtn').classList.remove('busy'); $('#delBtn').textContent = 'Đồng ý';
    document.body.classList.add('bye'); location.hash = 'home';
    toast('Tài khoản đã ngừng hoạt động. Cảm ơn bạn đã dùng STU Marketplace!');
    setTimeout(() => document.body.classList.remove('bye'), 900);
  }, 900);
});

// Công tắc, liên kết, phiên đăng nhập
$('#stCall').addEventListener('change', (e) => {
  if (e.target.checked && !stProfile.phone.value.trim()) { e.target.checked = false; toast('Hãy thêm số điện thoại trước.'); return; }
  replay(e.target.closest('.card'), 'flash');
  toast(e.target.checked ? 'Người mua sẽ thấy số điện thoại của bạn.' : 'Đã ẩn số điện thoại.');
});
$('#stMail').addEventListener('change', (e) => replay(e.target.closest('.card'), 'flash') || toast(e.target.checked ? 'Đã bật thông báo qua email.' : 'Đã tắt thông báo qua email.'));
$('#stSocial').addEventListener('click', (e) => {
  const b = e.target.closest('[data-social]'); if (!b) return;
  const s = SOCIAL[+b.dataset.social]; s.linked = !s.linked;
  renderSettings('account');
  toast(s.linked ? `Đã liên kết ${s.name}.` : `Đã hủy liên kết ${s.name}.`);
});
$('#stLogins').addEventListener('click', (e) => {
  const b = e.target.closest('[data-out]'); if (!b) return;
  const li = b.closest('li'); li.classList.add('leaving');
  setTimeout(() => { LOGINS.splice(+b.dataset.out, 1); renderSettings('logins'); toast('Đã đăng xuất thiết bị.'); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 320);
});
$('#stOutAll').addEventListener('click', () => {
  LOGINS.splice(0, LOGINS.length, ...LOGINS.filter((l) => l.me));
  renderSettings('logins'); toast('Đã đăng xuất mọi thiết bị khác.');
});

/* ---------- Báo cáo tin ---------- */
const rf = $('#reportForm');
$('#rpReasons').innerHTML = ['Hàng giả, hàng cấm', 'Thông tin sai sự thật', 'Lừa đảo, yêu cầu chuyển tiền trước', 'Tin trùng lặp / spam', 'Lý do khác'].map((r) => `<label><input type="radio" name="reason" value="${r}">${r}</label>`).join('');
$('#reportBtn').addEventListener('click', () => { rf.reset(); $('#rpErr').hidden = true; $('#reportModal').showModal(); });
rf.addEventListener('submit', (e) => {
  if (e.submitter?.value !== 'send') return;
  if (!rf.reason.value) { e.preventDefault(); $('#rpErr').hidden = false; return; }
  toast('Cảm ơn bạn. Kiểm duyệt viên sẽ xem xét báo cáo này.');
});

/* ---------- Link chưa thuộc trang Mua sắm ---------- */
document.addEventListener('click', (e) => { if (e.target.closest('[data-soon]')) { e.preventDefault(); closePop(); toast('Mục này nằm ngoài trang Mua sắm, chưa có trong bản demo.'); } });

/* ---------- Khoảng giá thị trường ---------- */
const short = (n) => (n >= 1e6 ? (n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' tr' : Math.round(n / 1e3) + ' nghìn');
// shortcut: khoảng giá giả lập từ giá tin, khi có API thì lấy phân vị 25–75 giá tin cùng loại đã bán trong 90 ngày
function marketOf(it) {
  const mid = it.price * [0.9, 1.15, 1, 1.25, 0.95][it.id % 5];
  return { low: Math.round(mid * 0.88 / 1000) * 1000, high: Math.round(mid * 1.12 / 1000) * 1000, sold: 6 + (it.id * 7) % 30 };
}
function marketView(price, { low, high }) {
  const mid = (low + high) / 2, diff = Math.round(((price - mid) / mid) * 100);
  // Khoảng luôn chiếm 30–70% thanh để 2 nhãn không dính nhau; giá lệch xa thì chấm dừng sát mép.
  const pin = Math.min(96, Math.max(4, 30 + ((price - low) / Math.max(high - low, 1)) * 40));
  return { diff, pin, from: 30, to: 70, tone: price < low ? 'good' : price > high ? 'high' : 'ok' };
}
function renderMarket(it) {
  const box = $('#market'); box.classList.remove('anim'); void box.offsetWidth; box.classList.add('anim'); // chạy lại hiệu ứng mỗi lần mở tin
  const m = marketOf(it), v = marketView(it.price, m);
  $('#mkBadge').className = 'mk-badge ' + v.tone;
  $('#mkBadge').textContent = v.tone === 'ok' ? 'Giá hợp lý' : `${v.diff < 0 ? '▼' : '▲'} ${Math.abs(v.diff)}% ${v.diff < 0 ? 'thấp hơn' : 'cao hơn'} thị trường`;
  $('#mkRange').style.cssText = `left:${v.from}%;width:${v.to - v.from}%`;
  $('#mkPin').style.left = v.pin + '%';
  $('#mkPinLabel').textContent = short(it.price);
  $('#mkLow').textContent = short(m.low); $('#mkLow').style.left = v.from + '%';
  $('#mkHigh').textContent = short(m.high); $('#mkHigh').style.left = v.to + '%';
  $('#mkBar').setAttribute('aria-label', `Giá tin này ${money(it.price)}, khoảng giá thị trường từ ${money(m.low)} đến ${money(m.high)}`);
}
// Tự kiểm tra: rẻ hơn khoảng → "good", vị trí luôn trong 0–100%
console.assert(marketView(80, { low: 100, high: 120 }).tone === 'good' && marketView(110, { low: 100, high: 120 }).tone === 'ok' && marketView(200, { low: 100, high: 120 }).tone === 'high', 'phân loại giá sai');
console.assert(ITEMS.every((it) => { const v = marketView(it.price, marketOf(it)); return v.pin > 0 && v.pin < 100 && v.from < v.to; }), 'vị trí thanh giá sai');

/* ---------- Lưu tin ---------- */
function toggleSave(id) {
  const on = !saved.has(id);
  on ? saved.add(id) : saved.delete(id);
  $$(`[data-fav="${id}"]`).forEach((b) => { b.setAttribute('aria-pressed', on); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }); // offsetWidth: chạy lại animation
  if (dItem?.id === id) syncSaveBtn();
  updateSavedBadge();
  if (current === 'saved') renderSaved();
  if (current === 'chat') renderChat(p.get('id'));
  if (current === 'manage') renderManage();
  if (current === 'seller') renderSeller(p.get('name'));
  if (current === 'history') renderHistory();
  if (current === 'reviews') renderReviews();
  if (current === 'searches') renderSearches();
  toast(on ? 'Đã lưu tin. Xem lại trong “Tin đã lưu”.' : 'Đã bỏ lưu tin.');
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-fav]'); if (b) { e.preventDefault(); toggleSave(+b.dataset.fav); } });
function updateSavedBadge() { const el = $('[data-saved-count]'); el.textContent = saved.size; el.hidden = !saved.size; }
function renderSaved() {
  const list = ITEMS.filter((it) => saved.has(it.id));
  $('#savedCount').textContent = `(${list.length}/100)`;
  $('#savedList').innerHTML = list.map(row).join('');
  $('#savedEmpty').hidden = !!list.length;
}

/* ---------- Toast ---------- */
function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  $('.toast-host').append(t);
  setTimeout(() => t.remove(), 3200);
}

/* ---------- Điều hướng theo #hash: #home, #search?q=&cat=, #detail?id=, #saved ---------- */
let current = 'home';
function route() {
  const [name, qs] = location.hash.slice(1).split('?');
  const screen = document.getElementById('v-' + (name || 'home')); // id có tiền tố để trình duyệt không tự cuộn tới khi đổi #hash
  if (!screen?.classList.contains('screen')) { location.hash = 'home'; return; }
  current = screen.id.slice(2);
  const p = new URLSearchParams(qs);
  closePop();
  $$('.screen').forEach((s) => (s.hidden = s !== screen));
  $('#header').classList.toggle('is-home', current === 'home');
  syncHeader();
  if (current === 'home') renderFeed();
  if (current === 'search') { Object.assign(F, { q: p.get('q') || '', cat: p.get('cat') || '' }); renderResults(); }
  if (current === 'detail') renderDetail(p.get('id'));
  if (current === 'saved') renderSaved();
  if (current === 'chat') renderChat(p.get('id'));
  if (current === 'manage') renderManage();
  if (current === 'seller') renderSeller(p.get('name'));
  if (current === 'history') renderHistory();
  if (current === 'reviews') renderReviews();
  if (current === 'settings') renderSettings(p.get('tab'));
  if (current === 'searches') renderSearches();
  document.title = `${current === 'detail' ? dItem.title : screen.dataset.title} · STU Marketplace (demo)`;
  $('#main').focus({ preventScroll: true });
  scrollTo(0, 0);
}
// Tự kiểm tra nhỏ cho bộ lọc (xem Console)
console.assert(Object.assign(F, { q: '', cat: 'sach', cond: '', min: '', max: '' }) && filtered().every((it) => it.cat === 'sach'), 'lọc danh mục sai');
console.assert(Object.assign(F, { cat: '', min: '100000', max: '500000' }) && filtered().every((it) => it.price >= 100000 && it.price <= 500000), 'lọc giá sai');
Object.assign(F, { q: '', cat: '', min: '', max: '', cond: '' });
addEventListener('hashchange', route);
renderRecent(); updateSavedBadge(); route();
