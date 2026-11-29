// Capture the four Tumbleyard screenshots with headless Chromium.
// Serves game/ on a local port, opens each ?shot= scene, waits the time
// the scene asks for, and saves a 1280x720 JPEG under screenshots/.
// Also fails loudly on any console error or failed request.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

// Resolved through NODE_PATH so the script runs wherever playwright-core lives.
const { chromium } = createRequire(import.meta.url)('playwright-core');

const here = dirname(fileURLToPath(import.meta.url));
const entry = join(here, '..');
const gameDir = join(entry, 'game');
const shotsDir = join(entry, 'screenshots');

const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json' };

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let path = url.pathname === '/' ? '/index.html' : url.pathname;
    const file = join(gameDir, path);
    if (!existsSync(file)) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
    res.end(await readFile(file));
  } catch (e) {
    res.writeHead(500); res.end(String(e));
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;

const shots = [
  ['1-collapse.jpg', '?shot=collapse&seed=7'],
  ['2-sandbox.jpg', '?shot=sandbox&seed=7'],
  ['3-win.jpg', '?shot=win&seed=7'],
  ['4-title.jpg', '?shot=title&seed=7'],
];

const browser = await chromium.launch({
  executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
});
const errors = [];
try {
  for (const [name, query] of shots) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`${name}: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`${name}: pageerror ${e.message}`));
    page.on('requestfailed', (r) => errors.push(`${name}: request failed ${r.url()}`));
    await page.goto(`http://127.0.0.1:${port}/index.html${query}`);
    await page.waitForFunction(() => window.__tumbleyardShot, null, { timeout: 10000 });
    const waitMs = await page.evaluate(() => window.__tumbleyardShot.waitMs);
    await page.waitForTimeout(waitMs);
    await page.screenshot({ path: join(shotsDir, name), type: 'jpeg', quality: 82 });
    const size = (await import('node:fs')).statSync(join(shotsDir, name)).size;
    console.log(`${name}: waited ${waitMs}ms, ${size} bytes`);
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
if (errors.length > 0) {
  console.error('CONSOLE/NETWORK ERRORS:');
  for (const e of errors) console.error(' -', e);
  process.exit(1);
}
console.log('All four screenshots captured with zero console errors.');
