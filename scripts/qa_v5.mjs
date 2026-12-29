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

async function waitFrames(page, n = 4) {
  await page.evaluate(
    (count) =>
      new Promise((resolve) => {
        let i = 0;
        function step() {
          if (++i >= count) resolve();
          else requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      }),
    n
  );
}

try {
  // 1. Mobile 390x844 with CDP Regular 4G throttling (4 Mbps down, 3 Mbps up, 20ms latency)
  const mCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  });
  const mPage = await mCtx.newPage();
  const cdp = await mCtx.newCDPSession(mPage);
  await cdp.send('Network.enable');
  // Regular 4G profile: 4 Mbps download (500 KB/s), 3 Mbps upload, 20ms RTT
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 20,
    downloadThroughput: (4 * 1024 * 1024) / 8,
    uploadThroughput: (3 * 1024 * 1024) / 8,
    connectionType: 'cellular4g',
  });

  mPage.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push('[mobile] ' + msg.text());
  });
  mPage.on('pageerror', (err) => pageErrors.push('[mobile] ' + String(err)));
  mPage.on('response', (res) => {
    if (res.status() >= 400) failedReqs.push({ url: res.url(), status: res.status(), mobile: true });
  });

  const t0 = Date.now();
  await mPage.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await mPage.waitForFunction(() => window.__CAMP_READY__ === true, { timeout: 60000 });
  const mobileTotalMs = Date.now() - t0;
  const mobileStats = await mPage.evaluate(() => window.__CAMP_LOAD_STATS__);
  // Wait for loader fade-out transition (320ms delay + 400ms fade)
  await mPage.waitForTimeout(900);
  await waitFrames(mPage, 5);

  const hudRects = await mPage.evaluate(() => {
    const pick = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), height: Math.round(r.height) };
    };
    return {
      hudTop: pick('.hud-top'),
      rosterBar: pick('.roster-bar'),
      hudBottom: pick('.hud-bottom'),
      loaderOpacity: getComputedStyle(document.getElementById('camp-loader')).opacity,
    };
  });

  await mPage.screenshot({ path: path.join(outDir, 'v5_01_mobile_safe.png') });
  console.log('MOBILE_4G:', JSON.stringify({ mobileTotalMs, mobileStats, hudRects }));
  await mCtx.close();

  // 2. Desktop 1280x800
  const dCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const dPage = await dCtx.newPage();
  dPage.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push('[desktop] ' + msg.text());
  });
  dPage.on('pageerror', (err) => pageErrors.push('[desktop] ' + String(err)));
  dPage.on('response', (res) => {
    if (res.status() >= 400) failedReqs.push({ url: res.url(), status: res.status(), desktop: true });
  });

  const dt0 = Date.now();
  await dPage.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await dPage.waitForFunction(() => window.__CAMP_READY__ === true, { timeout: 60000 });
  const desktopTotalMs = Date.now() - dt0;
  const desktopStats = await dPage.evaluate(() => window.__CAMP_LOAD_STATS__);
  await dPage.waitForTimeout(900);
  await waitFrames(dPage, 5);

  await dPage.screenshot({ path: path.join(outDir, 'v5_02_desktop.png') });
  console.log('DESKTOP:', JSON.stringify({ desktopTotalMs, desktopStats }));
  await dCtx.close();

  console.log('QA_SUMMARY:', JSON.stringify({
    consoleErrors: consoleErrors.length,
    pageErrors: pageErrors.length,
    failedReqs: failedReqs.length,
    details: { consoleErrors, pageErrors, failedReqs },
  }));
} finally {
  await browser.close();
}
