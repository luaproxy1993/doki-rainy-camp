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

import assert from 'node:assert/strict';
const targetUrl = process.argv[2] || 'https://doki-rainy-camp.pages.dev/';
const outDir = process.argv[3] || '/workspace/rainy-camp/qa';
const baseArgs = ['--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist'];
let browser = await chromium.launch({
  headless: true,
  executablePath: '/usr/bin/google-chrome',
  args: [...baseArgs, '--autoplay-policy=user-gesture-required'],
});
const errors = { console: [], page: [], http: [] };

function watch(page, name) {
  page.on('console', m => { if (m.type() === 'error') errors.console.push(name + ': ' + m.text()); });
  page.on('pageerror', e => errors.page.push(name + ': ' + String(e)));
  page.on('response', r => { if (r.status() >= 400) errors.http.push({name, url:r.url(), status:r.status()}); });
}
const audio = p => p.evaluate(() => window.__campDebug.getAudioState());
async function waitPlaying(p) {
  await p.waitForFunction(() => {
    const a = window.__campDebug?.getAudioState();
    return a && a.context === 'running' && !a.paused && a.musicPlaying && a.currentTime > 0.15;
  }, null, {timeout:20000});
}
async function layout(p) {
  return p.evaluate(() => {
    const rect = sel => {
      const el=document.querySelector(sel);
      if (!el || el.classList.contains('hidden')) return null;
      const r=el.getBoundingClientRect();
      return {left:Math.round(r.left),right:Math.round(r.right),top:Math.round(r.top),bottom:Math.round(r.bottom),width:Math.round(r.width),height:Math.round(r.height)};
    };
    const topControls=[...document.querySelectorAll('header,nav,aside,button')]
      .filter(el=>{const r=el.getBoundingClientRect();return r.width>0 && r.height>0 && r.top<150 && getComputedStyle(el).visibility!=='hidden';})
      .map(el=>el.id || el.className);
    return {
      dock:rect('#hud-dock'), info:rect('.hud-top'), cameras:rect('#camera-bar'),
      brand:rect('.brand-box'), actions:rect('.hud-actions'),
      audio:rect('#audio-panel'), chat:rect('#chat-drawer'),
      roster:document.querySelectorAll('#roster-bar,.roster-bar,.roster-chip,#oc-bar,.oc-bar').length,
      topControls
    };
  });
}

try {
 for (const mobile of [true,false]) {
  const name=mobile?'mobile':'desktop';
  const ctx=await browser.newContext(mobile
    ? {viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2}
    : {viewport:{width:1280,height:800},deviceScaleFactor:1});
  const p=await ctx.newPage();
  watch(p,name);
  await p.goto(targetUrl,{waitUntil:'domcontentloaded',timeout:60000});
  await p.waitForFunction(()=>window.__CAMP_READY__===true && window.__campDebug,null,{timeout:90000});
  await p.waitForTimeout(1200);
  const before=await audio(p);
  const cdp=await ctx.newCDPSession(p);
  if(mobile) {
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:120,y:620}]});
    for(let i=1;i<=6;i++) {
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:120+i*15,y:620}]});
      await p.waitForTimeout(30);
    }
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  } else {
    await p.mouse.move(420,620);
    await p.mouse.down();
    await p.mouse.move(520,620,{steps:8});
    await p.mouse.up();
  }
  await waitPlaying(p);
  const first=await audio(p);
  await p.waitForTimeout(700);
  const after=await audio(p);
  assert(after.currentTime>first.currentTime,'music time must advance');
  assert(after.highlighted && !after.muted && after.volume>0);
  const camera=await p.evaluate(()=>window.__campDebug.getCameraInfo());
  assert(Math.abs(camera.dragYawOffset)>0 || Math.abs(camera.dragPitchOffset)>0,'drag should rotate camera');
  assert.equal(await p.locator('#chat-drawer.hidden').count(),1,'drag must not open chat');
  await p.evaluate(()=>window.__campDebug.snapToVantage('overview'));
  await p.waitForTimeout(1200);
  await p.mouse.move(1,1);
  const l=await layout(p);
  assert.equal(l.roster,0);
  assert.deepEqual(l.topControls,[]);
  assert(l.info.bottom<=l.cameras.top && l.cameras.top-l.info.bottom<=12);
  assert(Math.abs(l.info.left-l.cameras.left)<=1 && Math.abs(l.info.right-l.cameras.right)<=1);
  assert(l.brand.right<=l.actions.left);
  await p.screenshot({path:path.join(outDir,mobile?'v6_01_mobile.png':'v6_02_desktop.png')});

  await p.locator('#btn-audio').click();
  const ad=await layout(p);
  assert(ad.audio && ad.audio.bottom<=ad.dock.top && ad.audio.top>=0);
  await p.screenshot({path:path.join('/tmp',name+'_v6_audio.png')});
  await p.locator('#btn-play-toggle').click();
  await p.waitForTimeout(300);
  const paused=await audio(p);
  assert(paused.paused && paused.userPaused && !paused.highlighted,'manual pause');
  await p.locator('#close-audio').click();
  await p.keyboard.press('Shift');
  await p.waitForTimeout(300);
  const stillPaused=await audio(p);
  assert(stillPaused.paused && stillPaused.userPaused && !stillPaused.highlighted,'manual pause persists');
  await p.locator('#btn-audio').click();
  await p.locator('#btn-play-toggle').click();
  await waitPlaying(p);
  await p.locator('#close-audio').click();

  // Click an actual character in the 3D scene.
  const points=await p.evaluate(()=>window.__campDebug.getOcScreenPoints());
  let clicked=false;
  for(const pt of points) {
    if(pt.x<10 || pt.x>(mobile?380:1270) || pt.y<10 || pt.y>l.dock.top-10) continue;
    if(mobile) await p.touchscreen.tap(pt.x,pt.y);
    else await p.mouse.click(pt.x,pt.y);
    await p.waitForTimeout(350);
    if(await p.locator('#chat-drawer').isVisible()){clicked=true;break;}
  }
  assert(clicked,'clicking a scene character opens chat');
  await p.waitForTimeout(1000);
  const cd=await layout(p);
  assert(cd.chat && cd.chat.bottom<=cd.dock.top && cd.chat.top>=0);
  await p.screenshot({path:path.join('/tmp',name+'_v6_chat.png')});
  await p.locator('#close-chat').click();

  if(mobile) {
    await p.setViewportSize({width:320,height:568});
    await p.locator('#btn-gather').click();
    await p.waitForTimeout(300);
    const narrow=await layout(p);
    console.log('NARROW',JSON.stringify(narrow));
    assert(narrow.brand.right<=narrow.actions.left,'narrow HUD overlap');
    await p.locator('#btn-gather').click();
  }
  console.log(name.toUpperCase(),JSON.stringify({before,after,camera:camera.dragYawOffset,layout:l,audioDrawer:ad.audio,chatDrawer:cd.chat,paused,clicked}));
  await ctx.close();
 }
 await browser.close();

 browser=await chromium.launch({
   headless:true,executablePath:'/usr/bin/google-chrome',
   args:[...baseArgs,'--autoplay-policy=no-user-gesture-required']
 });
 const ctx=await browser.newContext({viewport:{width:1280,height:800}});
 const p=await ctx.newPage();
 watch(p,'autoplay');
 await p.goto(targetUrl,{waitUntil:'domcontentloaded',timeout:60000});
 await p.waitForFunction(()=>window.__campDebug,null,{timeout:60000});
 await waitPlaying(p);
 console.log('AUTOPLAY_ALLOWED',JSON.stringify(await audio(p)));
 await ctx.close();

 console.log('ERRORS',JSON.stringify(errors));
 assert.equal(errors.console.length+errors.page.length+errors.http.length,0);
} catch(e) {
 console.error(e);
 console.error('ERRORS',JSON.stringify(errors));
 process.exitCode=1;
} finally {
 await browser.close();
}
