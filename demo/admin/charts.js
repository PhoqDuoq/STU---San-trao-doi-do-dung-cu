// Biểu đồ và ô số liệu dùng chung cho demo/admin và demo/moderator. Nạp trước app.js; dùng $, esc, day, paint của app.js.
const RANGES = [7, 14, 30];
let range = 14;
const rangePick = () => `<label class="d-pick">Thời gian:<select data-range>${RANGES.map((n) => `<option value="${n}" ${n === range ? 'selected' : ''}>${n} ngày qua</option>`).join('')}</select></label>`;
document.addEventListener('change', (e) => { if (e.target.matches('[data-range]')) { range = +e.target.value; paint(); enter(); $('[data-range]').focus(); } });

// Đường nhỏ trong ô số liệu: chỉ gợi xu hướng, con số bên cạnh mới là thông tin chính
function spark(values) {
  const max = Math.max(...values, 1), p = values.map((v, i) => [(i / (values.length - 1)) * 100, 28 - (v / max) * 24]);
  const line = p.slice(1).reduce((d, [x, y], i) => { const [a, b] = p[i], m = (a + x) / 2; return `${d} C${m} ${b} ${m} ${y} ${x} ${y}`; }, `M${p[0].join(' ')}`);
  return `<svg class="d-spark" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true"><path class="area" d="${line} V32 H0 Z"/><path d="${line}"/></svg>`;
}
// tab: mở màn đích ở đúng tab; go: mở thẳng một mục (chỉ moderator)
const tile = (label, value, { href, tab, go, of, sub = '', late, values }) => `<a href="${href}" ${tab ? `data-view="${tab}"` : ''} ${go ? `data-go="${go}"` : ''} class="card d-tile"><span>${label}</span><strong>${value}${of === undefined ? '' : `<i>/${of}</i>`}</strong>${icon('i-right', 'sm')}${values ? spark(values) : `<small class="${late ? 'd-late' : ''}">${sub}</small>`}</a>`;
document.addEventListener('click', (e) => { const a = e.target.closest('[data-view]'); if (a) view[a.hash.slice(1)] = { tab: a.dataset.view, q: '', sel: '', page: 0, id: 0, ids: [], open: false }; });

// Hiệu ứng vào trang: chỉ chạy khi mở màn hoặc đổi thời gian, không chạy lại mỗi lần vẽ lại
let enterTimer;
function enter() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = $('#screen'), start = performance.now(); box.classList.add('d-in');
  clearTimeout(enterTimer); enterTimer = setTimeout(() => box.classList.remove('d-in'), 1200);
  $$('.d-tile strong').forEach((el) => {
    const node = el.firstChild, end = node.data, n = +end.replace(/\D/g, '');
    requestAnimationFrame(function step(now) {
      const k = Math.min(Math.max(now - start, 0) / 700, 1);
      node.data = k === 1 ? end : end.replace(/[\d.]+/, Math.round(n * (1 - (1 - k) ** 3)).toLocaleString('vi-VN'));
      if (k < 1) requestAnimationFrame(step);
    });
  });
}

// Bước chia trục là số tròn và luôn nguyên (không có 2,5 việc)
const niceStep = (max) => { const raw = Math.max(max / 4, 1), p = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 2.5, 5, 10].find((k) => k * p >= raw && Number.isInteger(k * p)) * p; };
function barChart(title, points, fmt, axis = fmt) {
  const step = niceStep(Math.max(...points.map((x) => x.v))), top = step * 4, every = Math.ceil(points.length / 7);
  return `<section class="card"><div class="a-card-head"><h2>${title}</h2><strong>${fmt(points.reduce((s, x) => s + x.v, 0))}</strong></div>
    <div class="d-chart"><div class="d-axis" aria-hidden="true">${[4, 3, 2, 1, 0].map((k) => `<span>${axis(k * step)}</span>`).join('')}</div>
    <div class="d-bars">${points.map((x, i) => `<div class="d-bar" tabindex="0" role="img" aria-label="${day(x.d)}: ${fmt(x.v)}"><i style="height:${(x.v / top) * 100}%;animation-delay:${i * 15}ms"></i><span class="d-tip" aria-hidden="true">${day(x.d).slice(0, 5)}: ${fmt(x.v)}</span></div>`).join('')}</div>
    <div class="d-days" aria-hidden="true">${points.map((x, i) => `<span>${i % every ? '' : day(x.d).slice(0, 5)}</span>`).join('')}</div></div></section>`;
}
// rows: { name, img, pct (0–100), label }; tone: good | bad
const meters = (title, rows, tone, link = '') => `<section class="card"><div class="a-card-head"><h2>${title}</h2>${link}</div><ul class="d-meters">${rows.map((r) => `<li><img src="../marketplace/assets/cats/${r.img}.jpg" alt="" width="46" height="32"><div><strong>${esc(r.name)}</strong><span class="d-meter ${tone}"><i style="width:${r.pct}%"></i></span></div><small>${r.label}</small></li>`).join('')}</ul></section>`;
