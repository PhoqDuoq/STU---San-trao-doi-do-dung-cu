// Demo tĩnh: chỉ đổi giao diện trong trình duyệt, không gọi API, tải lại trang là về dữ liệu mẫu.
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

/* ---------- Điều hướng theo #hash ---------- */
function route() {
  const id = location.hash.slice(1) || 'overview';
  const screen = document.getElementById(id);
  if (!screen?.classList.contains('screen')) return (location.hash = 'overview');
  $$('.screen').forEach((s) => (s.hidden = s !== screen));
  $$('.nav a').forEach((a) => (a.hash === '#' + id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  document.title = `${screen.dataset.title} · Kiểm duyệt STU Marketplace (demo)`;
  $('#sidebar').classList.remove('open');
  $('#content').focus({ preventScroll: true });
  scrollTo(0, 0);
}
addEventListener('hashchange', route);

$('#menuBtn').addEventListener('click', (e) => {
  const open = $('#sidebar').classList.toggle('open');
  e.currentTarget.setAttribute('aria-expanded', open);
});

/* ---------- Toast ---------- */
function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.innerHTML = '<svg class="icon"><use href="#i-check"/></svg><span></span>';
  t.lastChild.textContent = msg;
  $('.toast-host').append(t);
  setTimeout(() => t.remove(), 3200);
}

/* ---------- Xử lý xong 1 mục: bỏ khỏi hàng chờ + giảm số đếm ---------- */
function finish(item, msg) {
  toast(msg);
  if (!item) return;
  const type = item.dataset.item;
  const badge = $(`[data-count="${type}"]`);
  if (badge) badge.textContent = Math.max(0, +badge.textContent - 1);
  const wasSelected = item.getAttribute('aria-selected') === 'true';
  const next = item.nextElementSibling?.matches('.queue-item') ? item.nextElementSibling : item.previousElementSibling;
  const tbody = item.closest('tbody');
  item.remove();
  if (wasSelected) select(next?.matches('.queue-item') ? next : null);
  if (tbody && !tbody.children.length) {
    tbody.innerHTML = `<tr><td colspan="9"><div class="empty"><svg class="icon"><use href="#i-check"/></svg><strong>Đã xử lý hết!</strong>Không còn mục nào chờ.</div></td></tr>`;
  }
  if (!$('.disputes [data-item]') && $('.disputes')) $('.disputes').innerHTML = `<div class="card empty"><svg class="icon"><use href="#i-check"/></svg><strong>Không còn tranh chấp nào mở.</strong></div>`;
}

/* ---------- Duyệt tin: chọn tin trong hàng chờ ---------- */
function select(item) {
  $$('.queue-item').forEach((q) => q.setAttribute('aria-selected', q === item));
  $('#detail').hidden = !item;
  $('#queueEmpty').hidden = !!item;
  if (!item) return;
  const d = item.dataset;
  $('#d-title').textContent = d.title;
  $('#d-meta').textContent = `Gửi ${d.time}`;
  $('#d-price').textContent = d.price;
  $('#d-seller').textContent = d.seller;
  $('#d-cat').textContent = d.cat;
  $('#d-cond').textContent = d.cond;
  $('#d-desc').textContent = d.desc;
  $('#d-flag').hidden = !d.flag;
  $('#d-flag-word').textContent = d.flag;
}
$('#queue').addEventListener('click', (e) => {
  const item = e.target.closest('.queue-item');
  if (item) select(item);
});
const current = () => $('.queue-item[aria-selected="true"]');
$('#approveBtn').addEventListener('click', () => finish(current(), 'Đã duyệt, tin đăng đã hiển thị'));

// Phím tắt ở màn Duyệt tin (bỏ qua khi đang gõ hoặc có hộp thoại mở)
addEventListener('keydown', (e) => {
  if ($('#listings').hidden || $('dialog[open]') || e.target.matches('input, textarea, select') || e.ctrlKey || e.metaKey) return;
  const cur = current();
  if (!cur) return;
  if (e.key === 'a' || e.key === 'A') finish(cur, 'Đã duyệt, tin đăng đã hiển thị');
  else if (e.key === 'r' || e.key === 'R') openDialog('rejectDialog', cur);
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const sib = e.key === 'ArrowDown' ? cur.nextElementSibling : cur.previousElementSibling;
    if (sib?.matches('.queue-item')) select(sib), sib.focus();
  }
});

/* ---------- Hộp thoại (dùng <dialog> gốc: có sẵn Esc, khóa focus) ---------- */
const doneMsg = {
  rejectDialog: 'Đã từ chối và gửi lý do cho người dùng',
  reportDialog: 'Đã xử lý báo cáo',
  disputeDialog: 'Đã gửi phán quyết cho hai bên',
  keywordDialog: 'Đã thêm từ khóa cấm',
};
let target = null;
function openDialog(id, item) {
  const dlg = document.getElementById(id);
  target = item;
  $('form', dlg).reset();
  dlg.returnValue = '';
  dlg.showModal();
}
$$('dialog').forEach((dlg) =>
  dlg.addEventListener('close', () => {
    if (dlg.returnValue === 'ok' && doneMsg[dlg.id]) finish(target, doneMsg[dlg.id]);
    target = null;
  })
);
document.addEventListener('click', (e) => {
  const opener = e.target.closest('[data-open]');
  if (opener) {
    // Nút trong khung chi tiết tin đăng → áp dụng cho tin đang chọn
    const item = opener.closest('[data-item]') || (opener.closest('#detail') ? current() : null);
    return openDialog(opener.dataset.open, item);
  }
  const done = e.target.closest('[data-done]');
  if (done) return finish(done.hasAttribute('data-keep') ? null : done.closest('[data-item]'), done.dataset.done);

  const reason = e.target.closest('[data-reason]');
  if (reason) return ($('#rejectReason').value = reason.dataset.reason);

  // Chip lọc: chỉ đổi trạng thái chọn (demo, chưa lọc dữ liệu thật)
  const chip = e.target.closest('.chips .chip');
  if (chip) $$('.chip', chip.parentElement).forEach((c) => c.setAttribute('aria-pressed', c === chip));

  // Bấm ra ngoài sidebar trên mobile thì đóng
  if (!e.target.closest('#sidebar, #menuBtn')) $('#sidebar').classList.remove('open');
});

/* ---------- Kiểm tra thử từ khóa ---------- */
const esc = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
$('#checkBtn').addEventListener('click', () => {
  const text = $('#checkText').value;
  const hits = $$('#keywords tbody tr')
    .filter((tr) => $('input', tr)?.checked)
    .map((tr) => ({ word: $('strong', tr).textContent, auto: tr.textContent.includes('Tự động') }))
    .filter((k) => text.toLowerCase().includes(k.word.toLowerCase()));
  const out = $('#checkResult');
  if (!hits.length) return (out.innerHTML = '<span class="pill ok">Sạch</span> Không chứa từ khóa cấm nào đang bật.');
  let html = esc(text);
  hits.forEach((k) => (html = html.replace(new RegExp(k.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), (m) => `<mark>${m}</mark>`)));
  const auto = hits.some((k) => k.auto);
  out.innerHTML = `<p style="margin-bottom:8px"><span class="pill ${auto ? 'bad' : 'pending'}">${auto ? 'Sẽ bị tự động từ chối' : 'Sẽ bị gắn cờ chờ duyệt'}</span> Trúng ${hits.length} từ khóa.</p><p>${html}</p>`;
});

route();
select(current());
