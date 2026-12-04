// R2.1 stage A: GET only. No credentials, login, refresh, logout or business mutations.
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const output = resolve('../docs/evidence/rebuild-r2-1', stamp); await mkdir(output, { recursive: true });
const checks = []; const timings = [];
async function get(path, expected, sample = false) {
  const start = performance.now();
  try {
    const response = await fetch(`http://127.0.0.1:5176${path}`, { method: 'GET', signal: AbortSignal.timeout(15000) });
    const data = await response.json(); const elapsedMs = performance.now() - start;
    const row = { method: 'GET', path, status: response.status, expected, pass: response.status === expected, elapsedMs };
    (sample ? timings : checks).push(row); return data.data;
  } catch (error) { (sample ? timings : checks).push({ method: 'GET', path, expected, pass: false, blocked: true, reason: String(error) }); }
}
await get('/api/v1/categories', 200);
const catalog = await get('/api/v1/listings?status=PUBLISHED&size=1', 200);
let publicProfileKeys = []; let favoriteCount;
if (catalog?.content?.length) {
  const listing = await get(`/api/v1/listings/${catalog.content[0].id}`, 200);
  if (listing) {
    const seller = await get(`/api/v1/users/${listing.sellerId}/public`, 200);
    publicProfileKeys = seller ? Object.keys(seller) : [];
    checks.push({ check: 'public profile omits PII', pass: !!seller && ['email', 'phone', 'studentCode'].every(key => !Object.hasOwn(seller, key)) });
    favoriteCount = await get(`/api/v1/favorites/count/${listing.id}`, 200);
    await get(`/api/v1/favorites/check/${listing.id}`, 401);
    for (let i = 0; i < 5; i++) await get(`/api/v1/listings/${listing.id}`, 200, true);
  }
}
await get('/api/v1/favorites/my-favorites?page=0&size=12', 401);
await get('/api/v1/users/me', 401);
await get('/api/v1/listings/900000000', 404);
const values = timings.filter(row => row.pass).map(row => row.elapsedMs).sort((a, b) => a - b);
const result = { stamp, mode: 'STRICT_GET_ONLY_NO_AUTH_WRITES', requestsWithBody: 0, businessWrites: 0, authWrites: 0, checks, timings, detailSampleSummary: { count: values.length, medianMs: values[Math.floor(values.length / 2)] ?? null, minMs: values[0] ?? null, maxMs: values.at(-1) ?? null, note: 'Warm local GET only, not an authenticated 12-item hydrate benchmark' }, publicProfileKeys, favoriteCount,
  authenticatedGet: 'NOT_RUN_NO_EXISTING_AUTHORIZATION_SUPPLIED', loginRefreshLogout: 'SOURCE_AND_FIXTURE_ONLY_THIS_RUN' };
await writeFile(resolve(output, 'readonly-verification.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify({ output, checks: checks.length, passed: checks.filter(row => row.pass).length, detailSampleSummary: result.detailSampleSummary, authWrites: 0, businessWrites: 0 }));
if (checks.some(row => !row.pass)) process.exitCode = 1;
