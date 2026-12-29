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

const targetUrl = process.argv[2] || 'https://doki-rainy-camp.pages.dev/';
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

const consoleErrors = [];
const pageErrors = [];
const failedReqs = [];

try {
  // 1. Desktop 1280x800
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  page.on('response', (res) => {
    if (res.status() >= 400) failedReqs.push({ url: res.url(), status: res.status() });
  });

  await page.goto(targetUrl, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForFunction(() => window.__CAMP_READY__ === true, { timeout: 45000 });
  await page.waitForTimeout(2200);

  // Shot 1: 01 Overview
  await page.screenshot({ path: path.join(outDir, 'v4_01_overview.png') });
  console.log('Saved v4_01_overview.png');

  // Test Mouse Drag-to-Orbit on canvas
  const camBefore = await page.evaluate(() => window.__campDebug.getCameraInfo());
  await page.mouse.move(640, 420);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) {
    await page.mouse.move(640 + i * 20, 420 - i * 5);
    await page.waitForTimeout(25);
  }
  await page.mouse.up();
  await page.waitForTimeout(600);
  const camAfterDrag = await page.evaluate(() => window.__campDebug.getCameraInfo());
  const chatOpenAfterDrag = await page.evaluate(() => !document.getElementById('chat-drawer').classList.contains('hidden'));
  console.log('DESKTOP_DRAG:', JSON.stringify({ before: camBefore.dragYawOffset, after: camAfterDrag.dragYawOffset, pitchAfter: camAfterDrag.dragPitchOffset, chatOpenAfterDrag }));

  // Shot 2: 03 Tipi Interior Close-Up
  await page.click('#camera-bar .cam-key:nth-child(3)');
  await page.waitForTimeout(1800);
  const tipiCam = await page.evaluate(() => window.__campDebug.getCameraInfo());
  console.log('TIPI_CAM:', JSON.stringify(tipiCam));
  await page.screenshot({ path: path.join(outDir, 'v4_02_tipi_interior.png') });
  console.log('Saved v4_02_tipi_interior.png');

  // Shot 4 (bonus verification): 05 HD-2D Eye-Level Medium Follow Cam + Live AI Chat test
  await page.evaluate(() => window.__campDebug.focusAndChatOc('xiaoman'));
  await page.waitForTimeout(1800);
  const followCam = await page.evaluate(() => window.__campDebug.getCameraInfo());
  console.log('FOLLOW_CAM:', JSON.stringify(followCam));

  // Send real free-form question to xiaoman via UI & intercept /api/chat
  const chatRespPromise = page.waitForResponse((r) => r.url().includes('/api/chat'), { timeout: 25000 });
  const testQuestion = '你觉得这顶尖顶帐篷里的毛绒玩具怎么样？';
  await page.fill('#chat-input', testQuestion);
  await page.click('#chat-form button[type="submit"]');
  const chatResp = await chatRespPromise;
  const chatStatus = chatResp.status();
  const chatJson = await chatResp.json();
  await page.waitForTimeout(900);
  console.log('LIVE_AI_CHAT:', JSON.stringify({ status: chatStatus, question: testQuestion, reply: chatJson.reply, model: chatJson.model }));

  await page.screenshot({ path: path.join(outDir, 'v4_04_follow.png') });
  console.log('Saved v4_04_follow.png');
  await ctx.close();

  // 2. Mobile 390x844 with touch enabled
  const mCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const mPage = await mCtx.newPage();
  mPage.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push('[mobile] ' + msg.text());
  });
  mPage.on('pageerror', (err) => pageErrors.push('[mobile] ' + String(err)));
  mPage.on('response', (res) => {
    if (res.status() >= 400) failedReqs.push({ url: res.url(), status: res.status(), mobile: true });
  });

  await mPage.goto(targetUrl, { waitUntil: 'networkidle', timeout: 60000 });
  await mPage.waitForFunction(() => window.__CAMP_READY__ === true, { timeout: 45000 });
  await mPage.waitForTimeout(2200);

  await mPage.screenshot({ path: path.join(outDir, 'v4_03_mobile.png') });
  console.log('Saved v4_03_mobile.png');

  // Test mobile touch drag via pointer events on canvas
  const mBefore = await mPage.evaluate(() => window.__campDebug.getCameraInfo().dragYawOffset);
  await mPage.evaluate(() => {
    const c = document.querySelector('#canvas-wrap canvas');
    c.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, pointerType: 'touch', clientX: 200, clientY: 420, bubbles: true }));
    for (let i = 1; i <= 8; i++) {
      c.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, pointerType: 'touch', clientX: 200 - i * 16, clientY: 420 + i * 3, bubbles: true }));
    }
    c.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, pointerType: 'touch', clientX: 72, clientY: 444, bubbles: true }));
  });
  await mPage.waitForTimeout(600);
  const mAfter = await mPage.evaluate(() => window.__campDebug.getCameraInfo().dragYawOffset);
  console.log('MOBILE_TOUCH_DRAG:', JSON.stringify({ before: mBefore, after: mAfter }));
  await mCtx.close();

  console.log('QA_SUMMARY:', JSON.stringify({
    consoleErrors: consoleErrors.length,
    pageErrors: pageErrors.length,
    failedReqs: failedReqs.length,
    details: { consoleErrors, pageErrors, failedReqs },
  }));
} finally {
  await browser.close();
}
