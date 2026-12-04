// Read-only integration verification. Never creates accounts/listings or sends business mutations.
import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const run = new Date().toISOString().replace(/[:.]/g, '-');
const output = resolve('../docs/evidence/rebuild-r1-1-live', run);
await mkdir(output, { recursive: true });
const checks = []; const traffic = []; const consoleErrors = []; const screenshots = [];
async function get(path) {
  const response = await fetch(`http://127.0.0.1:5176${path}`);
  assert.equal(response.status, 200, path);
  const json = await response.json(); assert.equal(json.success, true, path);
  checks.push({ method: 'GET', path, status: response.status }); return json.data;
}
const categories = await get('/api/v1/categories'); assert.ok(Array.isArray(categories));
const all = await get('/api/v1/listings?status=PUBLISHED&size=24&sortBy=createdAt&sortDir=DESC');
assert.ok(Array.isArray(all.content)); assert.ok(Number.isInteger(all.totalPages));
assert.ok(all.content.every(item => item.status === 'PUBLISHED'));
const ascending = await get('/api/v1/listings?status=PUBLISHED&sortBy=price&sortDir=ASC');
assert.ok(ascending.content.every((item, i, a) => i === 0 || item.price >= a[i - 1].price));
const descending = await get('/api/v1/listings?status=PUBLISHED&sortBy=price&sortDir=DESC');
assert.ok(descending.content.every((item, i, a) => i === 0 || item.price <= a[i - 1].price));
if (all.content.length) {
  const item = all.content[0];
  const query = new URLSearchParams({ status: 'PUBLISHED', keyword: item.title });
  const search = await get(`/api/v1/listings?${query}`); assert.ok(search.content.some(found => found.id === item.id));
  const filtered = await get(`/api/v1/listings?status=PUBLISHED&condition=${item.itemCondition}&minPrice=${item.price}&maxPrice=${item.price}${item.category ? `&categoryId=${item.category.id}` : ''}`);
  assert.ok(filtered.content.some(found => found.id === item.id));
  assert.ok(filtered.content.every(found => found.price === item.price && found.itemCondition === item.itemCondition && (!item.category || found.category.id === item.category.id)));
}
const first = await get('/api/v1/listings?status=PUBLISHED&size=1&page=0&sortBy=createdAt&sortDir=DESC');
if (first.totalElements > 1) { const second = await get('/api/v1/listings?status=PUBLISHED&size=1&page=1&sortBy=createdAt&sortDir=DESC'); assert.equal(second.page, 1); assert.notEqual(second.content[0].id, first.content[0].id); }
const empty = await get('/api/v1/listings?status=PUBLISHED&keyword=STU_REBUILD_NO_MATCH_20261116'); assert.equal(empty.totalElements, 0);
const browser = await chromium.launch({ channel: 'msedge' });
try {
  const context = await browser.newContext(); const page = await context.newPage();
  page.on('pageerror', error => consoleErrors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  page.on('request', request => { if (request.url().includes('/api/')) { traffic.push({ method: request.method(), path: new URL(request.url()).pathname }); assert.equal(request.method(), 'GET'); } });
  for (const width of [375, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 960 });
    for (const path of ['/', '/listings']) {
      const response = page.waitForResponse(r => r.url().includes('/api/v1/listings?') && r.status() === 200);
      await page.goto(`http://127.0.0.1:5176${path}`); await response;
      await page.locator('[data-testid="product-card"]').first().waitFor(); await page.evaluate(() => document.fonts.ready);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${path} ${width}`);
      const axe = await new AxeBuilder({ page }).analyze(); assert.equal(axe.violations.length, 0, JSON.stringify(axe.violations));
      const file = `${path === '/' ? 'home' : 'discovery'}-${width}-LIVE.png`;
      await page.screenshot({ path: resolve(output, file), fullPage: true }); screenshots.push({ file, width, path, violations: 0, incomplete: axe.incomplete.length, data: 'REAL_BACKEND' });
    }
  }
  // UI uses real API responses; observe each filtered request and verify the resulting URL.
  const category = categories.find(c => all.content.some(item => item.category?.id === c.id));
  if (category) { await page.getByRole('combobox', { name: 'Lọc danh mục', exact: true }).selectOption(String(category.id)); await page.waitForURL(/categoryId=/); }
  const sortResponse = page.waitForResponse(r => r.url().includes('sortBy=price') && r.url().includes('sortDir=ASC'));
  await page.getByRole('combobox', { name: 'Sắp xếp tin đăng' }).selectOption('price-asc'); await sortResponse;
  const emptyResponse = page.waitForResponse(r => r.url().includes('keyword=STU_REBUILD_NO_MATCH_20261116'));
  await page.getByRole('searchbox', { name: 'Tìm đồ dùng' }).first().fill('STU_REBUILD_NO_MATCH_20261116'); await page.getByRole('button', { name: 'Tìm kiếm', exact: true }).first().click(); await emptyResponse;
  await page.getByText('Chưa có tin phù hợp').waitFor();
  assert.deepEqual(consoleErrors, []);
  await writeFile(resolve(output, 'verification.json'), JSON.stringify({ run, source: 'REAL_BACKEND_VIA_VITE_PROXY', businessWrites: 0, authIntegration: 'NOT_RUN_R1_ANONYMOUS', categories: categories.length, totalListings: all.totalElements, listingsWithImages: all.content.filter(item => item.images.length).length, checks, traffic, consoleErrors, screenshots }, null, 2));
  console.log(JSON.stringify({ output, checks: checks.length, screenshots: screenshots.length, categories: categories.length, totalListings: all.totalElements, businessWrites: 0 }));
} finally { await browser.close(); }
