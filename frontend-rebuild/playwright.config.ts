import { defineConfig } from '@playwright/test';
const run = process.env.REBUILD_RUN || new Date().toISOString().replace(/[:.]/g, '-');
export default defineConfig({
  testDir: './tests', workers: 1, fullyParallel: false, timeout: 30000,
  outputDir: `../tmp/rebuild-r1/${run}/traces`,
  reporter: [['list'], ['json', { outputFile: `../tmp/rebuild-r1/${run}/results.json` }]],
  use: { baseURL: 'http://127.0.0.1:5176', channel: 'msedge', trace: 'off', screenshot: 'only-on-failure' },
});
