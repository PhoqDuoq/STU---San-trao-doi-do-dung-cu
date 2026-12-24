// STU Marketplace — Đăng nhập / Đăng ký (demo tĩnh, không gọi API).
// Luật kiểm tra lấy từ frontend-rebuild/src/features/session/registerContract.ts để khi tích hợp không lệch.
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const STU_DOMAIN = '@student.stu.edu.vn';
const isEmail = v => /^\S+@\S+\.\S+$/.test(v);
const rules = {
  email: v => !v ? 'Nhập email.' : !isEmail(v) ? 'Nhập email hợp lệ.' : !v.toLowerCase().endsWith(STU_DOMAIN) ? `Chỉ chấp nhận email có đuôi ${STU_DOMAIN}.` : '',
  mssv: v => !v ? 'Nhập mã số sinh viên.' : /^[A-Z0-9]{5,20}$/i.test(v) ? '' : 'MSSV gồm 5–20 chữ cái hoặc chữ số.',
  password: v => v.length < 6 || v.length > 50 ? 'Mật khẩu cần từ 6 đến 50 ký tự.' : !/\S/.test(v) ? 'Mật khẩu không được chỉ chứa khoảng trắng.' : '',
  phone: v => !v ? 'Nhập số điện thoại.' : !/^(0|\+84)[0-9]{9,10}$/.test(v) ? 'Số điện thoại bắt đầu bằng 0 hoặc +84, sau đó là 9–10 chữ số.' : '',
};
// Một ô nhận cả MSSV lẫn email: có '@' thì kiểm tra như email trường, không thì như MSSV
const idRule = v => v.includes('@') ? rules.email(v) : rules.mssv(v);
// Tự kiểm tra nhanh các luật (xem Console)
console.assert(rules.email('a@gmail.com') && !rules.email('an@student.stu.edu.vn'), 'email rule');
console.assert(rules.password('12345') && !rules.password('123456'), 'password rule');
console.assert(!idRule('DH52001234') && !idRule('dh52001234@student.stu.edu.vn') && idRule('a@gmail.com') && idRule('ab'), 'login id rule');
console.assert(!rules.mssv('DH52001234') && rules.mssv('ab') && rules.mssv(''), 'mssv rule');
console.assert(!rules.phone('0901234567') && !rules.phone('+84901234567') && rules.phone('123') && rules.phone(''), 'phone rule');

// ---------- Hồ sơ sinh viên giả lập ----------
// shortcut: bảng giả lập, bản thật gọi API tra cứu sinh viên của trường; backend tự lấy họ tên/MSSV, không tin giá trị từ form
// Email trường có dạng MSSV@student.stu.edu.vn nên MSSV = phần trước @.
const STUDENTS = { DH52200001: 'Nguyễn Minh Khang', DH52200002: 'Lê Thanh Bình', DH52200003: 'Phạm Bảo Chi', DH52100123: 'Trần Văn An' };
const REGISTERED = ['DH52100123'];
const mssvOf = v => v.split('@')[0].toUpperCase();

// ---------- Điều hướng bằng hash ----------
const titles = { login: 'Đăng nhập', register: 'Đăng ký', sent: 'Kiểm tra email', profile: 'Hoàn tất hồ sơ', forgot: 'Quên mật khẩu', reset: 'Tạo mật khẩu mới' };
let who = '';      // email đang xử lý
let linkFor = '';  // liên kết trong email dẫn tới đâu: 'profile' (đăng ký) hoặc 'reset' (quên mật khẩu)
function route() {
  const name = titles[location.hash.slice(1)] ? location.hash.slice(1) : 'login';
  $$('[data-view]').forEach(v => v.hidden = v.dataset.view !== name);
  document.body.dataset.page = name; // CSS đảo ảnh sang trái khi đăng ký
  if (who) $$('[data-who]').forEach(el => el.textContent = who);
  if (name === 'profile') fillProfile();
  document.title = `${titles[name]} · STU Marketplace (demo)`;
  const first = $(`#v-${name} input:not([type=checkbox]):not([type=radio]):not([readonly]), #v-${name} .btn`);
  if (first && location.hash) first.focus({ preventScroll: true });
}
addEventListener('hashchange', route);

// ---------- Tiện ích ----------
function setErr(input, msg) {
  const box = $(`#${input.id}-err`);
  input.setAttribute('aria-invalid', !!msg);
  if (box) {
    box.textContent = msg;
    const ids = (input.getAttribute('aria-describedby') || '').split(' ').filter(x => x && x !== box.id);
    if (msg) ids.push(box.id);
    ids.length ? input.setAttribute('aria-describedby', ids.join(' ')) : input.removeAttribute('aria-describedby');
  }
  return !msg;
}
// Kiểm tra khi rời ô (on blur); ô trống thì để lúc gửi mới báo
const blurRules = { 'rg-email': 'email', 'fg-email': 'email', 'pf-phone': 'phone', 'pf-pw': 'password', 'rs-pw': 'password' };
document.addEventListener('focusout', e => {
  const k = blurRules[e.target.id], v = e.target.value?.trim();
  if (!v) return;
  if (e.target.id === 'li-id') return setErr(e.target, idRule(v));
  if (k) setErr(e.target, rules[k](k === 'password' ? e.target.value : v));
});
function alertBox(form, msg, ok) {
  const a = $('.alert', form);
  a.hidden = !msg; a.textContent = msg || ''; a.classList.toggle('ok', !!ok);
}
// Giả lập gọi máy chủ: khoá nút, hiện spinner, chống bấm 2 lần
function fakeSubmit(btn, label, done) {
  const html = btn.innerHTML;
  btn.setAttribute('aria-busy', 'true'); btn.textContent = label;
  setTimeout(() => { btn.removeAttribute('aria-busy'); btn.innerHTML = html; done(); }, 800);
}
const submitBtn = form => $('button[type="submit"]', form);
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.timer); toast.timer = setTimeout(() => t.hidden = true, 2600);
}
const focusFirstError = form => $('[aria-invalid="true"]', form)?.focus();
const goHome = msg => { toast(msg); setTimeout(() => location.href = '../marketplace/index.html', 1200); };
function sendLink(email, target) {
  who = email; linkFor = target;
  $('#openLink').setAttribute('href', '#' + target);
  $('[data-sent-text]').textContent = target === 'profile' ? 'Nhấn vào liên kết để xác nhận và hoàn tất đăng ký.' : 'Nhấn vào liên kết để tạo mật khẩu mới.';
  location.hash = 'sent';
}

document.addEventListener('click', e => {
  const eye = e.target.closest('.eye');
  if (eye) {
    const input = eye.parentElement.querySelector('input'), show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    eye.setAttribute('aria-label', show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
    eye.querySelector('use').setAttribute('href', show ? '#i-eye-off' : '#i-eye');
  }
  if (e.target.closest('[data-soon]')) { e.preventDefault(); toast('Trang này sẽ có ở bản chính thức.'); }
});
document.addEventListener('input', e => { if (e.target.getAttribute('aria-invalid') === 'true') setErr(e.target, ''); });

// ---------- Google (giả lập cửa sổ chọn tài khoản) ----------
const gpick = $('#gpick');
let googleMode = '';
document.addEventListener('click', e => {
  const g = e.target.closest('[data-google]'); if (!g) return;
  googleMode = g.dataset.google; gpick.returnValue = ''; gpick.showModal();
});
gpick.addEventListener('close', () => {
  const email = gpick.returnValue; if (!email) return;
  const form = googleMode === 'login' ? $('#v-login') : $('#v-register');
  if (!email.endsWith(STU_DOMAIN)) {
    if (googleMode === 'login') return alertBox(form, 'Chỉ chấp nhận tài khoản Google của email trường (@student.stu.edu.vn).');
    return setErr(form.email, 'Chỉ chấp nhận tài khoản Google của email trường (@student.stu.edu.vn).');
  }
  // Đăng nhập Google: vào thẳng trang chủ. Đăng ký Google: vẫn gửi liên kết xác nhận về email đó.
  if (googleMode === 'login') return goHome('Đăng nhập Google thành công! Đang chuyển về trang Mua sắm…');
  if (REGISTERED.includes(mssvOf(email))) return setErr(form.email, 'Email này đã có tài khoản. Hãy đăng nhập.');
  sendLink(email, 'profile');
});

// ---------- Đăng nhập: MSSV hoặc Email + mật khẩu ----------
const loginForm = $('#v-login'), idInput = loginForm.ident;
loginForm.addEventListener('submit', e => {
  e.preventDefault();
  const v = idInput.value.trim(), pw = loginForm.password.value;
  alertBox(loginForm, '');
  const ok = [setErr(idInput, (v ? idRule(v) : 'Nhập MSSV hoặc email sinh viên.')), setErr(loginForm.password, pw ? '' : 'Nhập mật khẩu.')].every(Boolean);
  if (!ok) return focusFirstError(loginForm);
  fakeSubmit(submitBtn(loginForm), 'Đang đăng nhập…', () => {
    if (pw === 'banned') return $('#banned').showModal();
    if (pw === 'sai') return alertBox(loginForm, `MSSV/email hoặc mật khẩu không đúng. Kiểm tra lại hoặc chọn Quên mật khẩu.`);
    goHome('Đăng nhập thành công! Đang chuyển về trang Mua sắm…');
  });
});

// ---------- Đăng ký bước 1: gửi liên kết xác nhận ----------
$('#v-register').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, v = f.email.value.trim().toLowerCase();
  if (!setErr(f.email, rules.email(v))) return f.email.focus();
  fakeSubmit(submitBtn(f), 'Đang gửi…', () => {
    if (REGISTERED.includes(mssvOf(v))) { setErr(f.email, 'Email này đã có tài khoản. Hãy đăng nhập.'); return f.email.focus(); }
    sendLink(v, 'profile');
  });
});
$('#resend').addEventListener('click', e => {
  const btn = e.currentTarget; let s = 60;
  toast('Đã gửi lại liên kết.'); btn.disabled = true;
  const tick = () => { btn.textContent = s ? `Gửi lại sau ${s--} giây` : 'Gửi lại liên kết'; if (s < 0) btn.disabled = false; else setTimeout(tick, 1000); };
  tick();
});

// ---------- Đăng ký bước 2: hoàn tất hồ sơ (mở từ liên kết) ----------
const pf = $('#v-profile');
function fillProfile() {
  const mssv = who ? mssvOf(who) : 'DH52200001'; // mở thẳng #profile để xem thử thì dùng sinh viên mẫu
  if (!who) { who = mssv.toLowerCase() + STU_DOMAIN; $$('[data-who]').forEach(el => el.textContent = who); }
  const name = STUDENTS[mssv];
  pf.fullName.value = name || ''; pf.studentCode.value = name ? mssv : '';
  alertBox(pf, name ? '' : 'Không tìm thấy hồ sơ sinh viên của email này. Liên hệ phòng Công tác sinh viên.');
  submitBtn(pf).disabled = !name;
}
const meter = $('#pf-pw-meter');
pf.password.addEventListener('input', () => {
  const v = pf.password.value;
  const level = !v ? 0 : v.length < 6 ? 1 : (v.length >= 10 && /\d/.test(v) && /[^\da-z]/i.test(v)) ? 3 : 2;
  meter.dataset.level = level;
  meter.querySelector('small').textContent = ['Độ mạnh mật khẩu', 'Quá ngắn', 'Tạm được', 'Mạnh'][level];
});
pf.addEventListener('submit', e => {
  e.preventDefault();
  const ok = [
    setErr(pf.phone, rules.phone(pf.phone.value.trim())),
    setErr(pf.password, rules.password(pf.password.value)),
    setErr(pf.confirm, !pf.confirm.value ? 'Nhập lại mật khẩu.' : pf.confirm.value === pf.password.value ? '' : 'Mật khẩu nhập lại chưa khớp.'),
    setErr(pf.terms, pf.terms.checked ? '' : 'Bạn cần đồng ý với quy định để tạo tài khoản.'),
  ].every(Boolean);
  if (!ok) return focusFirstError(pf);
  fakeSubmit(submitBtn(pf), 'Đang tạo tài khoản…', () => goHome('Tạo tài khoản thành công! Đang chuyển về trang Mua sắm…'));
});

// ---------- Quên mật khẩu: gửi liên kết ----------
$('#v-forgot').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, v = f.email.value.trim().toLowerCase();
  if (!setErr(f.email, rules.email(v))) return f.email.focus();
  // Luôn báo đã gửi dù email có tồn tại hay không, tránh lộ thông tin tài khoản
  fakeSubmit(submitBtn(f), 'Đang gửi…', () => sendLink(v, 'reset'));
});

// ---------- Tạo mật khẩu mới (mở từ liên kết) ----------
$('#v-reset').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target;
  alertBox(f, '');
  const ok = [
    setErr(f.old, f.old.value ? '' : 'Nhập mật khẩu cũ.'),
    setErr(f.password, rules.password(f.password.value) || (f.password.value === f.old.value ? 'Mật khẩu mới phải khác mật khẩu cũ.' : '')),
    setErr(f.confirm, !f.confirm.value ? 'Nhập lại mật khẩu mới.' : f.confirm.value === f.password.value ? '' : 'Mật khẩu nhập lại chưa khớp.'),
  ].every(Boolean);
  if (!ok) return focusFirstError(f);
  fakeSubmit(submitBtn(f), 'Đang cập nhật…', () => {
    if (f.old.value === 'sai') { setErr(f.old, 'Mật khẩu cũ không đúng.'); return f.old.focus(); }
    const all = f.logoutAll.checked;
    f.reset();
    alertBox(f, `Đổi mật khẩu thành công${all ? ', đã đăng xuất khỏi tất cả thiết bị khác' : ''}. Hãy đăng nhập bằng mật khẩu mới.`, true);
    setTimeout(() => { location.hash = 'login'; }, 2000);
  });
});

route();

