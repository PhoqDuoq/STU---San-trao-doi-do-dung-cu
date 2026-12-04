import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const output = resolve('../docs/evidence/rebuild-r2-live', stamp); await mkdir(output, { recursive: true });
const checks = []; const screenshots = []; const consoleErrors = []; const handledUnavailable = []; let token;
async function request(path, method = 'GET', body) {
  if (method !== 'GET' && !['/api/v1/auth/login', '/api/v1/auth/refresh'].includes(path)) throw new Error('Business mutations are forbidden in live verification');
  const response = await fetch(`http://127.0.0.1:5176${path}`, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const json = await response.json(); checks.push({ path, method, status: response.status }); return { status: response.status, data: json.data };
}
const catalog = await request('/api/v1/listings?status=PUBLISHED&size=1'); assert.equal(catalog.status, 200); assert.ok(catalog.data.content.length);
const id = catalog.data.content[0].id;
const listing = await request(`/api/v1/listings/${id}`); assert.equal(listing.status, 200);
const seller = await request(`/api/v1/users/${listing.data.sellerId}/public`); assert.equal(seller.status, 200);
for (const key of ['email', 'phone', 'studentCode']) assert.equal(Object.hasOwn(seller.data, key), false);
const missing = await request('/api/v1/listings/900000000'); assert.equal(missing.status, 404);
const unauthorized = await request('/api/v1/favorites/my-favorites');
const count = await request(`/api/v1/favorites/count/${id}`);
let auth = 'NOT_RUN_NO_TEST_CREDENTIALS'; let favoriteStatus = 'NOT_RUN'; let sessionData;
if (process.env.STU_TEST_USERNAME && process.env.STU_TEST_PASSWORD) {
  const login = await request('/api/v1/auth/login', 'POST', { emailOrStudentCode: process.env.STU_TEST_USERNAME, password: process.env.STU_TEST_PASSWORD });
  if (login.status === 200) {
    token = login.data.accessToken; sessionData = login.data;
    const me = await request('/api/v1/users/me'); assert.equal(me.status, 200);
    const saved = await request('/api/v1/favorites/my-favorites?page=0&size=12');
    const check = await request(`/api/v1/favorites/check/${id}`);
    favoriteStatus = saved.status === 200 && check.status === 200 ? 'GET_PASS' : 'BLOCKED_INTERACTION_SERVICE';
    if (saved.status === 200) assert.ok(Array.isArray(saved.data.content));
    if (check.status === 200) assert.equal(typeof check.data.favorited, 'boolean');
    auth = 'LOGIN_AND_ME_PASS';
  } else auth = `LOGIN_HTTP_${login.status}`;
}
token = undefined;
const browser = await chromium.launch({ channel: 'msedge' });
try {
  const context = await browser.newContext(); const page = await context.newPage();
  page.on('pageerror', error => consoleErrors.push(error.message));
  page.on('console', message => {
    if (message.type() !== 'error') return;
    const url = message.location().url;
    // Favorite records can point at hidden/removed listings: Backend intentionally returns 404.
    // Keep these network messages as evidence; they are not JavaScript exceptions or unexpected UI errors.
    if (page.url().endsWith('/favorites') && /\/api\/v1\/listings\/\d+$/.test(url) && message.text().includes('404')) handledUnavailable.push({ url, message: message.text() });
    else consoleErrors.push(message.text());
  });
  page.on('request', req => { if (req.url().includes('/api/')) assert.equal(req.method(), 'GET'); });
  for (const width of [375, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 960 });
    for (const [name, path] of [['detail', `/listings/${id}`], ['seller', `/sellers/${listing.data.sellerId}`], ['favorites-guest', '/favorites']]) {
      await page.goto(`http://127.0.0.1:5176${path}`);
      if (name === 'detail') { await page.getByRole('heading', { name: listing.data.title, exact: true }).waitFor(); await page.getByText(seller.data.fullName, { exact: true }).waitFor(); }
      else if (name === 'seller') await page.getByText(seller.data.fullName, { exact: true }).waitFor();
      else await page.getByRole('link', { name: 'Đăng nhập', exact: true }).waitFor();
      await page.evaluate(() => document.fonts.ready);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      const axe = await new AxeBuilder({ page }).analyze(); assert.equal(axe.violations.length, 0, JSON.stringify(axe.violations));
      const file = `${name}-${width}-LIVE.png`; await page.screenshot({ path: resolve(output, file), fullPage: true }); screenshots.push({ file, path, width, violations: 0, incomplete: axe.incomplete.length });
    }
  }
  if (sessionData && favoriteStatus === 'GET_PASS') {
    await page.evaluate(data => { localStorage.setItem('accessToken', data.accessToken); localStorage.setItem('refreshToken', data.refreshToken); localStorage.setItem('user', JSON.stringify(data.user)); }, sessionData);
    for (const width of [375, 1440]) {
      await page.setViewportSize({ width, height: 960 });
      await page.goto('http://127.0.0.1:5176/favorites'); await page.getByRole('heading', { level: 1, name: 'Tin đã lưu', exact: true }).waitFor();
      await page.getByText('Đang tải tin đã lưu…', { exact: true }).waitFor({ state: 'hidden' });
      await page.getByText('Đang kiểm tra phiên đăng nhập…', { exact: true }).waitFor({ state: 'hidden' });
      await page.waitForFunction(() => !document.querySelector('.favorite-button:disabled, .save-button:disabled'));
      const axe = await new AxeBuilder({ page }).analyze(); assert.equal(axe.violations.length, 0, JSON.stringify(axe.violations));
      await page.screenshot({ path: resolve(output, `favorites-authenticated-${width}-LIVE.png`), fullPage: true });
      if (width === 375) {
        const nav = page.getByRole('navigation', { name: 'Điều hướng trên điện thoại' });
        assert.equal(await nav.isVisible(), true);
        const box = await nav.boundingBox(); assert.ok(box && Math.abs(box.y + box.height - 960) < 2);
        await page.screenshot({ path: resolve(output, 'favorites-authenticated-375-VIEWPORT-LIVE.png') });
      }
    }
    await page.evaluate(() => { localStorage.clear(); });
  }
  assert.deepEqual(consoleErrors, []);
  await writeFile(resolve(output, 'verification.json'), JSON.stringify({ stamp, businessWrites: 0, checks, id, sellerId: listing.data.sellerId, media: 'PLACEHOLDER_NO_RESOLVER', auth, favorites: favoriteStatus, anonymousFavoritesStatus: unauthorized.status, countStatus: count.status, screenshots, consoleErrors, handledUnavailable }, null, 2));
  console.log(JSON.stringify({ output, checks: checks.length, screenshots: screenshots.length, auth, favorites: favoriteStatus, businessWrites: 0 }));
} finally { await browser.close(); }
