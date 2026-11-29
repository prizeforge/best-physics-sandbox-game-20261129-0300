// Interactive play-test for Tumbleyard: start a challenge, throw a ball
// with a mouse drag, and check the HUD, the drops counter and the world
// all respond. Run from the repo root: node scripts/pw-playtest.js
const path = require('path');
const { chromium } = require('/home/hatch/.npm/_npx/705bc6b22212b352/node_modules/playwright-core');

const CHROME = process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const ROOT = path.resolve(__dirname, '..');
const PORT = process.env.PORT || 8091;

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

  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
  await page.waitForTimeout(500);
  // Title screen is up.
  const titleVisible = await page.isVisible('#title-overlay');
  console.log('title overlay visible:', titleVisible);
  // Start the challenge.
  await page.click('#start-challenge');
  await page.waitForTimeout(300);
  console.log('title overlay hidden after start:', await page.isHidden('#title-overlay'));
  const dropsBefore = await page.textContent('#drops');
  // Throw a ball: press at (150, 340), drag left-down, release.
  await page.mouse.move(150, 340);
  await page.mouse.down();
  await page.mouse.move(60, 420, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(2500);
  const dropsAfter = await page.textContent('#drops');
  const score = await page.textContent('#score');
  const goal = await page.textContent('#goal');
  console.log('drops before/after throw:', dropsBefore, '->', dropsAfter);
  console.log('score after throw:', score);
  console.log('goal text:', goal);
  // Switch to sandbox and spawn a crate.
  await page.click('#mode-sandbox');
  await page.waitForTimeout(200);
  await page.click('#toolbar [data-tool="crate"]');
  await page.mouse.click(700, 300);
  await page.waitForTimeout(1200);
  console.log('mode after sandbox switch:', await page.textContent('#mode-label'));
  console.log('Console errors:', consoleErrors.length === 0 ? 'none' : consoleErrors.join('\n'));
  await page.screenshot({ path: path.join(ROOT, 'out', 'playtest.png') });
  console.log('playtest.png saved');
  await browser.close();
  if (!titleVisible) process.exit(1);
  if (dropsBefore.trim() !== '10' || dropsAfter.trim() !== '9') process.exit(1);
  if (consoleErrors.length > 0) process.exit(1);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
