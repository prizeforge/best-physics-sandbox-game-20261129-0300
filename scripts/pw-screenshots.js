// Playwright screenshot script for Tumbleyard.
// Serves game/ first (node serve.ts --port 8091), then captures the four
// deterministic ?shot= scenes at 1280x720 as JPEGs into screenshots/.
// Run from the repo root: node scripts/pw-screenshots.js

const path = require('path');
const { chromium } = require('/home/hatch/.npm/_npx/705bc6b22212b352/node_modules/playwright-core');

const CHROME = process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const ROOT = path.resolve(__dirname, '..');
const PORT = process.env.PORT || 8091;
const SHOTS = [
  ['1-collapse.jpg', 'collapse'],
  ['2-sandbox.jpg', 'sandbox'],
  ['3-win.jpg', 'win'],
  ['4-title.jpg', 'title'],
];

async function run() {
  const browser = await chromium.launch({
    executablePath: CHROME,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
  });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const consoleErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => consoleErrors.push(String(err)));

  for (const [file, shot] of SHOTS) {
    await page.goto(`http://localhost:${PORT}/?shot=${shot}&seed=7`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 15000 });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(ROOT, 'screenshots', file), type: 'jpeg', quality: 82 });
    console.log(file, 'saved');
  }

  console.log('Console errors:', consoleErrors.length === 0 ? 'none' : consoleErrors.join('\n'));
  await browser.close();
  if (consoleErrors.length > 0) process.exit(1);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
