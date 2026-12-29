import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';

const require = createRequire(import.meta.url);
const pwCandidates = [
  '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core',
  '/tmp/duskkeep-demo-publish/repo/node_modules/playwright-core',
  'playwright-core',
  'playwright',
];
let pw = null;
for (const c of pwCandidates) {
  try { pw = require(c); break; } catch {}
}
if (!pw) throw new Error('playwright-core not found');

const targetUrl = process.argv[2] || 'http://127.0.0.1:4179/';
const outDir = process.argv[3] || '/workspace/rainy-camp/qa';
fs.mkdirSync(outDir, { recursive: true });

const errors = [];
const failedReqs = [];

const browser = await pw.chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
  ],
});

try {
  // ===== 1. DESKTOP 1280x800 =====
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') { console.error('DESKTOP CONSOLE:', m.text()); errors.push('desktop console: ' + m.text()); } });
  page.on('pageerror', (e) => { console.error('DESKTOP PAGEERR:', e.message); errors.push('desktop pageerror: ' + e.message); });
  page.on('response', (r) => { if (r.status() >= 400) failedReqs.push('desktop ' + r.status() + ' ' + r.url()); });

  await page.goto(targetUrl, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__CAMP_READY__ === true, { timeout: 30000 });
  await page.waitForFunction(() => document.querySelectorAll('.oc-bubble.is-visible').length >= 1, { timeout: 12000 });
  await page.waitForTimeout(1200);

  const state0 = await page.evaluate(() => window.__campDebug.getState());
  await page.screenshot({ path: path.join(outDir, 'v2_01_overview.png') });

  // Switch to 02 Campfire vantage
  await page.click('.cam-key:nth-child(2)');
  await page.waitForTimeout(4500);
  await page.screenshot({ path: path.join(outDir, 'v2_02_campfire_close.png') });

  // Switch to 03 RV Porch vantage, then focus & chat 阿澈
  await page.click('.cam-key:nth-child(3)');
  await page.waitForTimeout(1600);
  await page.evaluate(() => window.__campDebug.focusAndChatOc('ache'));
  await page.waitForTimeout(3800);
  await page.click('.quick-btn:nth-child(1)');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(outDir, 'v2_03_porch_chat.png') });

  // Test Gather button to verify OCs walk
  await page.click('#close-chat');
  await page.click('#btn-gather');
  await page.waitForTimeout(2400);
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
  await mPage.waitForFunction(() => window.__CAMP_READY__ === true, { timeout: 30000 });
  await mPage.waitForFunction(() => document.querySelectorAll('.oc-bubble.is-visible').length >= 1, { timeout: 12000 });
  await mPage.waitForTimeout(900);
  await mPage.screenshot({ path: path.join(outDir, 'v2_04_mobile.png') });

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
