import { createRequire } from 'module';
import path from 'path';

const require = createRequire(import.meta.url);
const pwCandidates = [
  '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core',
  '/workspace/rv-zombie-survival-build/node_modules/playwright',
  'playwright-core',
  'playwright',
];
let pw = null;
for (const c of pwCandidates) {
  try { pw = require(c); break; } catch {}
}
if (!pw) throw new Error('Playwright not found');
const { chromium } = pw;

const targetUrl = process.argv[2] || 'http://127.0.0.1:4173/';
const outDir = '/workspace/rainy-camp/qa';

const browser = await chromium.launch({
  headless: true,
  executablePath: '/usr/bin/google-chrome',
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
  ],
});

const errors = [];
const failedReqs = [];

try {
  // ===== 1. DESKTOP 1280x800 =====
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push('desktop console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('desktop pageerror: ' + e.message));
  page.on('response', (r) => { if (r.status() >= 400) failedReqs.push('desktop ' + r.status() + ' ' + r.url()); });

  await page.goto(targetUrl, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__CAMP_READY__ === true, { timeout: 35000 });
  await page.waitForFunction(() => document.querySelectorAll('.oc-bubble.is-visible').length >= 1, { timeout: 12000 });
  await page.waitForTimeout(1000);
  const state0 = await page.evaluate(() => window.__campDebug.getState());
  await page.screenshot({ path: path.join(outDir, 'v3_01_overview.png') });

  // Shot 2: 03 尖顶帐 (Tipi Bar Lounge, Director Chairs & Potted Palms)
  await page.click('.cam-key:nth-child(3)');
  await page.waitForTimeout(4200);
  await page.screenshot({ path: path.join(outDir, 'v3_02_tipi_lounge.png') });

  // Shot 3: 04 宿营帐 (Cross-Timber Safari Suite Deck) -> then focus & chat Ache on Safari Deck
  await page.click('.cam-key:nth-child(4)');
  await page.waitForTimeout(3800);
  await page.evaluate(() => window.__campDebug.focusAndChatOc('ache'));
  await page.waitForTimeout(3800);
  await page.click('.quick-btn:nth-child(1)');
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(outDir, 'v3_03_safari_deck.png') });

  // Verify Gather walking
  await page.click('#close-chat');
  await page.click('#btn-gather');
  await page.waitForTimeout(2000);
  const state1 = await page.evaluate(() => window.__campDebug.getState());
  await ctx.close();

  // ===== 2. MOBILE PORTRAIT 390x844 =====
  const mCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const mPage = await mCtx.newPage();
  mPage.on('console', (m) => { if (m.type() === 'error') errors.push('mobile console: ' + m.text()); });
  mPage.on('pageerror', (e) => errors.push('mobile pageerror: ' + e.message));
  mPage.on('response', (r) => { if (r.status() >= 400) failedReqs.push('mobile ' + r.status() + ' ' + r.url()); });

  await mPage.goto(targetUrl, { waitUntil: 'networkidle' });
  await mPage.waitForFunction(() => window.__CAMP_READY__ === true, { timeout: 35000 });
  await mPage.waitForFunction(() => document.querySelectorAll('.oc-bubble.is-visible').length >= 1, { timeout: 12000 });
  await mPage.waitForTimeout(900);
  await mPage.screenshot({ path: path.join(outDir, 'v3_04_mobile.png') });

  const hudCheck = await mPage.evaluate(() => {
    const b = document.getElementById('camera-bar').getBoundingClientRect();
    const t = document.querySelector('.hud-top').getBoundingClientRect();
    return { vw: window.innerWidth, bottomRight: b.right, topRight: t.right, overflow: b.right > window.innerWidth + 1 };
  });
  await mCtx.close();

  console.log(JSON.stringify({ targetUrl, errors, failedReqs, state0, state1, hudCheck }, null, 2));
} finally {
  await browser.close();
}
