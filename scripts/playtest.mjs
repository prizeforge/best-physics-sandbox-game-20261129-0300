// Interactive play-test for Tumbleyard in headless Chromium.
// Checks: title screen shows, challenge starts, the tower stands still
// before any shot, a slingshot drag launches a ball and spends one ball,
// the star can be won by reaching the pit, and the run can be lost.
// Fails loudly on console errors.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

// Resolved through NODE_PATH so the script runs wherever playwright-core lives.
const { chromium } = createRequire(import.meta.url)('playwright-core');

const here = dirname(fileURLToPath(import.meta.url));
const gameDir = join(here, '..', 'game');
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const path = url.pathname === '/' ? '/index.html' : url.pathname;
    const file = join(gameDir, path);
    if (!existsSync(file)) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
    res.end(await readFile(file));
  } catch (e) { res.writeHead(500); res.end(String(e)); }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;

const errors = [];
const failures = [];
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
  if (!ok) failures.push(name);
}

const browser = await chromium.launch({
  executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(`pageerror ${e.message}`));
  page.on('requestfailed', (r) => errors.push(`request failed ${r.url()}`));

  await page.goto(`http://127.0.0.1:${port}/index.html`);
  await page.waitForFunction(() => window.__tumbleyard, null, { timeout: 10000 });
  check('game boots', true);
  check('title screen visible', await page.isVisible('#overlay-title'));

  // Start the challenge and let the tower settle for 2 seconds.
  await page.click('#play-challenge');
  await page.waitForTimeout(2000);
  const settled = await page.evaluate(() => {
    const w = window.__tumbleyardWorld;
    const star = w.star;
    const crates = w.bodies.filter((b) => b.kind === 'crate');
    return {
      state: window.__tumbleyard.state,
      starY: star.y,
      starX: star.x,
      cratesMoved: crates.filter((b) => Math.abs(b.y - b.bornAt) > 0 && Math.abs(b.angle) > 0.4).length,
      maxCrateAngle: Math.max(...crates.map((b) => Math.abs(b.angle))),
      balls: w.ballsLeft,
    };
  });
  check('challenge state playing', settled.state === 'playing', settled.state);
  check('tower stands still (star near start)', settled.starY < 360 && settled.starX > 600 && settled.starX < 680, `star at ${settled.starX.toFixed(0)},${settled.starY.toFixed(0)}`);
  check('no crate tipped over', settled.maxCrateAngle < 0.4, `max angle ${settled.maxCrateAngle.toFixed(2)}`);
  check('5 balls at start', settled.balls === 5, `balls=${settled.balls}`);

  // Drag the slingshot: press near the ball, pull back-left-down, release.
  await page.mouse.move(170, 492);
  await page.mouse.down();
  await page.mouse.move(60, 560, { steps: 12 });
  await page.waitForTimeout(150);
  await page.mouse.up();
  // The ball is fast: check mid-flight before it reaches the tower (~350ms).
  await page.waitForTimeout(200);
  const afterThrow = await page.evaluate(() => {
    const w = window.__tumbleyardWorld;
    return { balls: w.ballsLeft, used: w.ballsUsed, ball: !!w.activeBall, ballX: w.activeBall ? w.activeBall.x : -1, ballVx: w.activeBall ? w.activeBall.vx : 0 };
  });
  check('throw spends one ball', afterThrow.balls === 4 && afterThrow.used === 1, `balls=${afterThrow.balls}`);
  check('ball is flying', afterThrow.ball && afterThrow.ballVx > 100, `vx=${afterThrow.ballVx.toFixed(0)} at x=${afterThrow.ballX.toFixed(0)}`);

  // Let the ball land and the yard settle.
  await page.waitForTimeout(3500);
  const afterSettle = await page.evaluate(() => ({
    state: window.__tumbleyard.state,
    score: window.__tumbleyardWorld.score,
  }));
  console.log(`  after impact: state=${afterSettle.state} score=${afterSettle.score}`);

  // Winnable: nudge the star into the pit through the game object and watch for the win.
  await page.evaluate(() => {
    const w = window.__tumbleyardWorld;
    w.star.x = 1085;
    w.star.y = 660;
    w.star.vx = 0;
    w.star.vy = 0;
  });
  await page.waitForTimeout(800);
  check('star in pit wins', await page.isVisible('#overlay-win'), `state=${await page.evaluate(() => window.__tumbleyard.state)}`);

  // Losable: fresh run, zero balls, settled yard.
  await page.click('#btn-again');
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const w = window.__tumbleyardWorld;
    w.ballsLeft = 0;
    w.activeBall = null;
    for (const b of w.bodies) { b.vx = 0; b.vy = 0; b.av = 0; b.sleeping = true; }
  });
  await page.waitForTimeout(2500);
  check('out of balls loses', await page.isVisible('#overlay-lose'), `state=${await page.evaluate(() => window.__tumbleyard.state)}`);

  // Sandbox: unlimited balls, no win/lose overlay.
  await page.click('#btn-lose-sandbox');
  await page.waitForTimeout(300);
  const sandbox = await page.evaluate(() => ({
    mode: window.__tumbleyardWorld.mode,
    balls: window.__tumbleyardWorld.ballsLeft,
    state: window.__tumbleyard.state,
  }));
  check('sandbox mode, unlimited balls', sandbox.mode === 'sandbox' && sandbox.balls === Infinity, JSON.stringify(sandbox));

  // Pause works.
  await page.keyboard.press('p');
  check('pause overlay shows', await page.isVisible('#overlay-pause'));
  await page.keyboard.press('p');
  check('resume hides pause', await page.evaluate(() => window.__tumbleyard.state) === 'playing');

  // Tool switching and spawning via keyboard + click.
  await page.keyboard.press('2');
  await page.mouse.click(500, 300);
  await page.waitForTimeout(200);
  const spawned = await page.evaluate(() => window.__tumbleyardWorld.bodies.filter((b) => b.kind === 'crate').length);
  check('crate tool spawns a crate', spawned >= 7, `crates=${spawned}`);
} finally {
  await browser.close();
  server.close();
}
if (errors.length > 0) {
  console.error('CONSOLE/NETWORK ERRORS:');
  for (const e of errors) console.error(' -', e);
  failures.push('zero console errors');
}
if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed: ${failures.join(', ')}`);
  process.exit(1);
}
console.log('\nAll play-test checks passed with zero console errors.');
