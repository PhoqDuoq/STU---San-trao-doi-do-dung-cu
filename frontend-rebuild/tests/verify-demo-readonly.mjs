// Demo verification: anonymous GET only. A route guard aborts every API mutation.
import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const output = resolve('../docs/evidence/demo-20261118', new Date().toISOString().replace(/[:.]/g, '-'));
await mkdir(output, { recursive: true });
const response = await fetch('http://127.0.0.1:5176/api/v1/listings?size=1');
assert.equal(response.status, 200); const catalog = (await response.json()).data;
assert.ok(catalog.content.length, 'Need an existing public listing; never seeds data.');
const browser = await chromium.launch({ channel: 'msedge' }); const traffic = []; const errors = []; const checks = [];
try {
  const context = await browser.newContext();
  await context.route('**/api/**', route => {
    const request = route.request(); traffic.push({ method: request.method(), path: new URL(request.url()).pathname });
    return request.method() === 'GET' ? route.continue() : route.abort('blockedbyclient');
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  for (const width of [375, 1440]) {
    await page.setViewportSize({ width, height: 960 });
    for (const [name, path] of [['home', '/'], ['discovery', '/listings'], ['detail', `/listings/${catalog.content[0].id}`]]) {
      await page.goto(`http://127.0.0.1:5176${path}`);
      if (name === 'detail') await page.getByRole('heading', { level: 1, name: catalog.content[0].title }).waitFor();
      else await page.getByTestId('product-card').first().waitFor();
      await page.evaluate(() => document.fonts.ready);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      const axe = await new AxeBuilder({ page }).analyze(); assert.equal(axe.violations.length, 0);
      const screenshot = `${name}-${width}-LIVE.png`; await page.screenshot({ path: resolve(output, screenshot), fullPage: true });
      checks.push({ path, width, screenshot, violations: 0, source: 'REAL_BACKEND_GET' });
    }
  }
  assert.deepEqual(errors, []); assert.ok(traffic.every(request => request.method === 'GET'));
  await writeFile(resolve(output, 'verification.json'), JSON.stringify({ checks, traffic, errors, authWrites: 0, businessWrites: 0 }, null, 2));
  console.log(JSON.stringify({ output, screens: checks.length, errors, writes: 0 }));
} finally { await browser.close(); }
