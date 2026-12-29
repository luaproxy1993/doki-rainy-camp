import * as THREE from 'three';
import './styles.css';
import { ICONS, mountIcons } from './icons.js';
import { buildCampScene, CAMERA_VANTAGES } from './campScene.js';
import { OcSystem } from './ocSystem.js';
import { OC_PROFILES, generateOcReply } from './dialogueData.js';
import { CampAudioEngine } from './audioEngine.js';

mountIcons();

const wrap = document.getElementById('canvas-wrap');
const bubbleLayer = document.getElementById('bubble-layer');
const vantageLabel = document.getElementById('vantage-label');
const cameraBar = document.getElementById('camera-bar');
const hudDock = document.getElementById('hud-dock');
const btnGather = document.getElementById('btn-gather');
const gatherLabel = document.getElementById('gather-label');
const btnAudio = document.getElementById('btn-audio');
const audioPanel = document.getElementById('audio-panel');
const closeAudio = document.getElementById('close-audio');
const trackNameEl = document.getElementById('track-name');
const btnPlayToggle = document.getElementById('btn-play-toggle');
const btnPrevTrack = document.getElementById('btn-prev-track');
const btnNextTrack = document.getElementById('btn-next-track');
const chatDrawer = document.getElementById('chat-drawer');
const chatName = document.getElementById('chat-name');
const chatRole = document.getElementById('chat-role');
const chatLog = document.getElementById('chat-log');
const chatQuick = document.getElementById('chat-quick');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');
const closeChat = document.getElementById('close-chat');
const toastEl = document.getElementById('toast');
const campLoaderEl = document.getElementById('camp-loader');
const campLoaderText = document.getElementById('camp-loader-text');

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2400);
}

// ==================== Three.js Renderer & Camera ====================
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
const isMobile = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.innerWidth <= 768;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.domElement.style.touchAction = 'none';
wrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const BASE_FOV = 39;
const camera = new THREE.PerspectiveCamera(BASE_FOV, window.innerWidth / window.innerHeight, 0.1, 150);

function updateCameraProjection() {
  const w = window.innerWidth;
  const h = Math.max(1, window.innerHeight);
  const aspect = w / h;
  if (aspect < 1.0) {
    const targetH = 1.12;
    const baseRad = THREE.MathUtils.degToRad(BASE_FOV);
    const wideRad = 2 * Math.atan(Math.tan(baseRad / 2) * (targetH / Math.max(0.45, aspect)));
    camera.fov = Math.min(68, THREE.MathUtils.radToDeg(wideRad));
  } else {
    camera.fov = BASE_FOV;
  }
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}
updateCameraProjection();
window.addEventListener('resize', updateCameraProjection);

// Build 3D Rainy Camp Scene + 4 OCs + Orange Cat
window.__CAMP_READY__ = false;
window.__CAMP_LOAD_STATS__ = { loaded: 0, failed: 0, total: 10, durationMs: 0 };
const camp = buildCampScene(scene, {
  isMobile,
  onProgress: (info) => {
    window.__CAMP_LOAD_STATS__ = info;
    if (campLoaderText) {
      campLoaderText.textContent = info.done
        ? `营地已就绪 ${info.loaded}/${info.total}`
        : `正在搭建营地 ${info.loaded}/${info.total}…`;
    }
    if (info.done && campLoaderEl) {
      setTimeout(() => campLoaderEl.classList.add('is-done'), 320);
    }
  },
});
Promise.resolve(camp.ready).then((stats) => {
  window.__CAMP_LOAD_STATS__ = stats;
  window.__CAMP_READY__ = true;
  if (campLoaderEl) {
    setTimeout(() => campLoaderEl.classList.add('is-done'), 320);
  }
}).catch((err) => {
  console.error('Camp GLB load error:', err);
  window.__CAMP_READY__ = true;
  if (campLoaderEl) campLoaderEl.classList.add('is-done');
});

let activeVantageId = 'overview';
let focusedOcId = 'zhou';
const chatHistories = { zhou: [], linxi: [], ache: [], xiaoman: [] };
const chatPending = { zhou: false, linxi: false, ache: false, xiaoman: false };

const ocSystem = new OcSystem(scene, camera, bubbleLayer, camp.catWorldPos, (ocId) => {
  focusAndChatOc(ocId);
});

// ==================== Camera Flight, Smooth Touch/Mouse Drag Orbit & HD-2D Follow ====================
const camCurrentPos = CAMERA_VANTAGES[0].pos.clone();
const camCurrentTarget = CAMERA_VANTAGES[0].target.clone();
camera.position.copy(camCurrentPos);
camera.lookAt(camCurrentTarget);

let flight = null;
let dragYawOffset = 0;
let dragPitchOffset = 0;
let targetYawOffset = 0;
let targetPitchOffset = 0;
let yawVelocity = 0;
let pitchVelocity = 0;

const YAW_MIN = -0.85;
const YAW_MAX = 0.85;
const PITCH_MIN = -0.18;
const PITCH_MAX = 0.30;

function flyToVantage(id, customPos = null, customTarget = null) {
  const v = CAMERA_VANTAGES.find((x) => x.id === id) || CAMERA_VANTAGES[0];
  activeVantageId = v.id;
  vantageLabel.textContent = `${v.num} ${v.label}`;
  targetYawOffset = 0;
  targetPitchOffset = 0;
  yawVelocity = 0;
  pitchVelocity = 0;

  const endPos = customPos ? customPos.clone() : v.pos.clone();
  const endTarget = customTarget ? customTarget.clone() : v.target.clone();

  flight = {
    startPos: camCurrentPos.clone(),
    startTarget: camCurrentTarget.clone(),
    endPos,
    endTarget,
    t: 0,
    dur: 0.95,
  };
  renderCameraBar();
}

// HD-2D cinematic medium shot (~5.2m away, near eye-level) so 2D sprites blend seamlessly with 3D camp
function getFollowCameraVectors(ocId) {
  const pos = ocSystem.getOcWorldPos(ocId);
  const groundY = pos.y;
  const dirX = Math.sign(-pos.x || 1) * 0.26;
  const dirZ = 0.965;
  const dist = 5.2;
  const camPos = new THREE.Vector3(
    pos.x + dirX * dist,
    groundY + 1.50,
    pos.z + dirZ * dist
  );
  const target = new THREE.Vector3(pos.x, groundY + 1.26, pos.z);
  return { camPos, target };
}

// ==================== HUD Rendering ====================
function renderCameraBar() {
  cameraBar.innerHTML = '';
  CAMERA_VANTAGES.forEach((v) => {
    const btn = document.createElement('button');
    btn.className = 'cam-key' + (v.id === activeVantageId ? ' is-active' : '');
    btn.innerHTML = `<span class="cam-num">${v.num}</span>${ICONS[v.ico] || ''}<span>${v.short}</span>`;
    btn.addEventListener('click', () => {
      if (v.id === 'follow') {
        const { camPos, target } = getFollowCameraVectors(focusedOcId);
        ocSystem.setFocused(focusedOcId);
        flyToVantage('follow', camPos, target);
      } else {
        flyToVantage(v.id);
      }
    });
    cameraBar.appendChild(btn);
  });
}

function updateHudLayout() {
  const r = hudDock.getBoundingClientRect();
  const root = document.documentElement.style;
  root.setProperty('--hud-offset', Math.ceil(window.innerHeight - r.top) + 'px');
  root.setProperty('--hud-right', Math.max(10, Math.round(window.innerWidth - r.right)) + 'px');
}
updateHudLayout();
if ('ResizeObserver' in window) new ResizeObserver(updateHudLayout).observe(hudDock);
window.addEventListener('resize', updateHudLayout);

renderCameraBar();

// ==================== Real AI Character Chat Drawer ====================
const XHS_PERSONAS = {
  zhou: '你是老周，驿站夜班调度，稳重热心带冷幽默，爱喝陈皮普洱和手冲咖啡。',
  linxi: '你是林汐，深夜电台主播，温柔细腻，今晚休班在雨夜露营庄园火炉边放松。',
  ache: '你是阿澈，用户逃班进山的发小，嘴贫接地气，老想撸橘猫但老被嫌弃。',
  xiaoman: '你是小满，穿姜黄斗篷的35mm胶片摄影师，元气活泼，超爱尖顶帐里的毛绒玩偶和暖灯。',
};

async function requestOcAiReply(ocId, userText, historySnapshot) {
  if (typeof window !== 'undefined' && window.xhs?.AI?.createModel) {
    try {
      const model = window.xhs.AI.createModel({ model: 'DeepSeek-V4.1-Flash-1017' });
      const sys =
        (XHS_PERSONAS[ocId] || XHS_PERSONAS.zhou) +
        ' 你们正在深山雨夜的老钱精致露营庄园里聊天，大尖顶帐里有软床、毛绒玩偶和暖黄小串灯。请用1-3句自然现代中文口语直接回复，禁止括号动作描写、旁白和翻译腔。';
      const msgs = [
        { role: 'system', content: sys },
        ...historySnapshot.slice(-8).map((m) => ({
          role: m.from === 'user' ? 'user' : 'assistant',
          content: m.text,
        })),
        { role: 'user', content: userText },
      ];
      const res = await model.chat({ messages: msgs });
      const text = (res?.content || res?.text || res?.choices?.[0]?.message?.content || '').trim();
      if (text) return { reply: text, source: 'xhs-ai' };
    } catch (err) {
      console.warn('xhs.AI fallback to /api/chat:', err);
    }
  }

  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ocId,
      message: userText,
      history: historySnapshot.slice(-10).map((m) => ({
        who: m.from === 'user' ? 'me' : 'oc',
        text: m.text,
      })),
    }),
  });
  if (!res.ok) {
    throw new Error(`/api/chat HTTP ${res.status}`);
  }
  const data = await res.json();
  if (!data?.reply) throw new Error('Empty reply from /api/chat');
  return { reply: String(data.reply).trim(), source: 'deepseek-api' };
}

function openChatDrawer(ocId) {
  const p = OC_PROFILES[ocId];
  focusedOcId = ocId;
  chatName.textContent = p.name;
  chatRole.textContent = p.role;

  if (chatHistories[ocId].length === 0) {
    chatHistories[ocId].push({ from: 'oc', text: p.greeting });
  }
  renderChatLog(ocId);

  chatQuick.innerHTML = '';
  p.quickReplies.forEach((q) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'quick-btn';
    b.textContent = q;
    b.addEventListener('click', () => sendPlayerChat(ocId, q));
    chatQuick.appendChild(b);
  });

  chatDrawer.classList.remove('hidden');
  audioPanel.classList.add('hidden');
  syncAudioPlaybackUi();
}

function renderChatLog(ocId) {
  if (focusedOcId !== ocId) return;
  chatLog.innerHTML = '';
  chatHistories[ocId].forEach((m) => {
    const div = document.createElement('div');
    div.className = 'chat-msg ' + (m.from === 'user' ? 'is-user' : 'is-oc') + (m.typing ? ' is-typing' : '');
    div.textContent = m.text;
    chatLog.appendChild(div);
  });
  chatLog.scrollTop = chatLog.scrollHeight;
}

async function sendPlayerChat(ocId, text) {
  const clean = text.trim();
  if (!clean || chatPending[ocId]) return;

  const historyBefore = chatHistories[ocId].filter((m) => !m.typing).slice();
  chatHistories[ocId].push({ from: 'user', text: clean });
  const typingEntry = { from: 'oc', text: '对方正在输入…', typing: true };
  chatHistories[ocId].push(typingEntry);
  chatPending[ocId] = true;
  renderChatLog(ocId);

  let replyText = '';
  let source = 'local-fallback';
  try {
    const out = await requestOcAiReply(ocId, clean, historyBefore);
    replyText = out.reply;
    source = out.source;
  } catch (err) {
    console.warn('AI chat error, falling back to local reply:', err);
    replyText = generateOcReply(ocId, clean);
  } finally {
    const idx = chatHistories[ocId].indexOf(typingEntry);
    if (idx !== -1) chatHistories[ocId].splice(idx, 1);
    chatHistories[ocId].push({ from: 'oc', text: replyText, source });
    chatPending[ocId] = false;
    renderChatLog(ocId);
    ocSystem.showBubble(ocId, replyText, 6.0, true);
  }
  return { reply: replyText, source };
}

function focusAndChatOc(ocId) {
  focusedOcId = ocId;
  ocSystem.setFocused(ocId);
  const { camPos, target } = getFollowCameraVectors(ocId);
  flyToVantage('follow', camPos, target);
  openChatDrawer(ocId);
}

chatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const val = chatInput.value;
  chatInput.value = '';
  sendPlayerChat(focusedOcId, val);
});

closeChat.addEventListener('click', () => {
  chatDrawer.classList.add('hidden');
  ocSystem.setFocused(null);
});

// ==================== Gather / Wander Camp Command ====================
let isGathered = false;
btnGather.addEventListener('click', () => {
  isGathered = !isGathered;
  ocSystem.setGatherMode(isGathered);
  btnGather.classList.toggle('is-active', isGathered);
  gatherLabel.textContent = isGathered ? '各逛各的' : '围炉';
  showToast(isGathered ? '招呼大家凑到篝火边烤火啦' : '大家在营地里自由逛开了');
});

// ==================== Audio Engine & OPTIONS 8-Step Volume Bars ====================
const audio = new CampAudioEngine();

function syncAudioPlaybackUi() {
  const audible = audio.isAudible;
  const active = audio.enabled && (audio.isPlaying || audible);
  trackNameEl.textContent = audio.getTrackName();
  btnPlayToggle.textContent = active ? 'PAUSE' : 'PLAY';
  btnAudio.classList.toggle('is-active', audible);
  btnAudio.setAttribute('aria-expanded', String(!audioPanel.classList.contains('hidden')));
  btnAudio.dataset.audioState = audible ? 'playing' : audio.userPaused ? 'paused' : 'waiting';
  btnAudio.title = audible ? '雨夜音景与 Lofi：播放中' :
    audio.userPaused ? '雨夜音景与 Lofi：已暂停' : '雨夜音景与 Lofi：点击或滑动屏幕开启声音';
  if (audio.isFullyPlaying) removeUnlockListeners();
  else if (audio.enabled && audioListenersReady) addUnlockListeners();
}

let audioListenersReady = false;
let unlockListening = false;
const unlockEvents = ['touchstart', 'touchend', 'pointerdown', 'mousedown', 'click', 'keydown'];
const unlockOptions = { capture: true, passive: true };

function onAudioGesture(e) {
  if (!audio.enabled || audio.userPaused) return;
  if (audio.isFullyPlaying) {
    removeUnlockListeners();
    return;
  }
  // Let the explicit playback toggle control its own action.
  if (e.target && btnPlayToggle.contains(e.target)) return;
  audio.unlock();
}

function addUnlockListeners() {
  if (unlockListening) return;
  unlockListening = true;
  for (const ev of unlockEvents) window.addEventListener(ev, onAudioGesture, unlockOptions);
}

function removeUnlockListeners() {
  if (!unlockListening) return;
  unlockListening = false;
  for (const ev of unlockEvents) window.removeEventListener(ev, onAudioGesture, unlockOptions);
}
function syncAudioUi() {
  syncAudioPlaybackUi();
  document.querySelectorAll('.vol-group').forEach((grp) => {
    const ch = grp.getAttribute('data-channel');
    const val = audio.levels[ch];
    grp.querySelector('.vol-val').textContent = `${val}/8`;
    const bar = grp.querySelector('.seg-bar');
    bar.innerHTML = '';
    for (let i = 1; i <= 8; i++) {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'seg-cell' + (i <= val ? ' is-on' : '') + (i >= 7 ? ' is-hi' : '');
      cell.addEventListener('click', () => {
        audio.setLevel(ch, i === val ? i - 1 : i);
        syncAudioUi();
      });
      bar.appendChild(cell);
    }
  });
}
syncAudioUi();

btnAudio.addEventListener('click', () => {
  audioPanel.classList.toggle('hidden');
  if (!audioPanel.classList.contains('hidden')) {
    chatDrawer.classList.add('hidden');
  }
  syncAudioUi();
});
closeAudio.addEventListener('click', () => {
  audioPanel.classList.add('hidden');
  syncAudioUi();
});
btnPlayToggle.addEventListener('click', async () => {
  const pending = audio.toggle();
  syncAudioUi();
  await pending;
  syncAudioUi();
});
btnNextTrack.addEventListener('click', () => {
  audio.nextTrack(true);
  syncAudioUi();
});
btnPrevTrack.addEventListener('click', () => {
  audio.prevTrack();
  syncAudioUi();
});

// Default playback on load, with persistent gesture unlocking if autoplay is blocked.
let lastAudioUiKey = '';
audio.onChange = () => {
  if (audio.isFullyPlaying) removeUnlockListeners();
  else if (audio.enabled && audioListenersReady) addUnlockListeners();
  const key = [audio.enabled, audio.isPlaying, audio.isAudible, audio.userPaused, audio.trackIndex,
    audioPanel.classList.contains('hidden')].join('|');
  if (key !== lastAudioUiKey) {
    lastAudioUiKey = key;
    syncAudioPlaybackUi();
  }
};
syncAudioUi();
audioListenersReady = true;
addUnlockListeners();
audio.start().then(syncAudioPlaybackUi);
// ==================== Touch & Mouse Drag-to-Orbit + Raycast OC Tap ====================
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
let activePointerId = null;
let downX = 0;
let downY = 0;
let lastX = 0;
let lastY = 0;
let didDrag = false;

renderer.domElement.addEventListener('pointerdown', (e) => {
  if (activePointerId !== null) return;
  activePointerId = e.pointerId;
  downX = lastX = e.clientX;
  downY = lastY = e.clientY;
  didDrag = false;
  yawVelocity = 0;
  pitchVelocity = 0;
  try {
    renderer.domElement.setPointerCapture(e.pointerId);
  } catch {}
});

renderer.domElement.addEventListener('pointermove', (e) => {
  if (e.pointerId !== activePointerId) return;
  const moveX = e.clientX - lastX;
  const moveY = e.clientY - lastY;
  lastX = e.clientX;
  lastY = e.clientY;

  if (!didDrag && Math.hypot(e.clientX - downX, e.clientY - downY) > 8) {
    didDrag = true;
  }

  if (didDrag) {
    const yawDelta = -moveX * 0.0045;
    const pitchDelta = moveY * 0.0028;
    targetYawOffset = THREE.MathUtils.clamp(targetYawOffset + yawDelta, YAW_MIN, YAW_MAX);
    targetPitchOffset = THREE.MathUtils.clamp(targetPitchOffset + pitchDelta, PITCH_MIN, PITCH_MAX);
    yawVelocity = yawDelta * 0.85;
    pitchVelocity = pitchDelta * 0.85;
  }
});

function finishPointer(e, allowTap) {
  if (e.pointerId !== activePointerId) return;
  const wasDrag = didDrag || Math.hypot(e.clientX - downX, e.clientY - downY) > 8;
  activePointerId = null;
  didDrag = false;
  try {
    renderer.domElement.releasePointerCapture(e.pointerId);
  } catch {}

  if (allowTap && !wasDrag) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(ocSystem.pickMeshes, false);
    if (hits.length > 0) {
      const id = hits[0].object.userData.ocId;
      if (id === 'cat') {
        ocSystem.triggerCatPurr();
      } else if (id) {
        focusAndChatOc(id);
      }
    }
  }
}

renderer.domElement.addEventListener('pointerup', (e) => finishPointer(e, true));
renderer.domElement.addEventListener('pointercancel', (e) => finishPointer(e, false));

// ==================== Main Animation Loop ====================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  const elapsed = clock.elapsedTime;

  camp.update(dt, elapsed);
  ocSystem.update(dt, elapsed);

  if (flight) {
    flight.t += dt / flight.dur;
    const u = Math.min(1, flight.t);
    const ease = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    camCurrentPos.lerpVectors(flight.startPos, flight.endPos, ease);
    camCurrentPos.y += Math.sin(u * Math.PI) * 0.35;
    camCurrentTarget.lerpVectors(flight.startTarget, flight.endTarget, ease);
    if (u >= 1) flight = null;
  } else if (activeVantageId === 'follow') {
    const { camPos, target } = getFollowCameraVectors(focusedOcId);
    camCurrentPos.lerp(camPos, 0.055);
    camCurrentTarget.lerp(target, 0.085);
  }

  if (activePointerId === null) {
    if (Math.abs(yawVelocity) > 0.00005 || Math.abs(pitchVelocity) > 0.00005) {
      targetYawOffset = THREE.MathUtils.clamp(targetYawOffset + yawVelocity, YAW_MIN, YAW_MAX);
      targetPitchOffset = THREE.MathUtils.clamp(targetPitchOffset + pitchVelocity, PITCH_MIN, PITCH_MAX);
      const decay = Math.pow(0.88, dt * 60);
      yawVelocity *= decay;
      pitchVelocity *= decay;
    }
  }

  const damp = 1 - Math.exp(-9.5 * dt);
  dragYawOffset = THREE.MathUtils.lerp(dragYawOffset, targetYawOffset, damp);
  dragPitchOffset = THREE.MathUtils.lerp(dragPitchOffset, targetPitchOffset, damp);

  const offset = new THREE.Vector3().subVectors(camCurrentPos, camCurrentTarget);
  const cosY = Math.cos(dragYawOffset);
  const sinY = Math.sin(dragYawOffset);
  const rx = offset.x * cosY - offset.z * sinY;
  const rz = offset.x * sinY + offset.z * cosY;
  offset.x = rx;
  offset.z = rz;
  const minOffsetY = Math.max(0.75 - camCurrentTarget.y, -0.55);
  offset.y = Math.max(minOffsetY, offset.y + dragPitchOffset * 2.6);

  camera.position.copy(camCurrentTarget).add(offset);
  camera.position.x += Math.sin(elapsed * 0.42) * 0.04;
  camera.position.y += Math.cos(elapsed * 0.55) * 0.02;
  camera.lookAt(camCurrentTarget);


  renderer.render(scene, camera);
}

animate();

// Expose clean debug hook for automated QA verification
window.__campDebug = {
  flyToVantage,
  snapToVantage: (id) => {
    if (id === 'follow') {
      const { camPos, target } = getFollowCameraVectors(focusedOcId);
      activeVantageId = 'follow';
      vantageLabel.textContent = '05 角色跟拍';
      flight = null;
      dragYawOffset = targetYawOffset = yawVelocity = 0;
      dragPitchOffset = targetPitchOffset = pitchVelocity = 0;
      camCurrentPos.copy(camPos);
      camCurrentTarget.copy(target);
      renderCameraBar();
      return;
    }
    const v = CAMERA_VANTAGES.find((x) => x.id === id) || CAMERA_VANTAGES[0];
    activeVantageId = v.id;
    vantageLabel.textContent = `${v.num} ${v.label}`;
    flight = null;
    dragYawOffset = targetYawOffset = yawVelocity = 0;
    dragPitchOffset = targetPitchOffset = pitchVelocity = 0;
    camCurrentPos.copy(v.pos);
    camCurrentTarget.copy(v.target);
    renderCameraBar();
  },
  focusAndChatOc,
  sendPlayerChat,
  audioEngine: audio,
  getAudioState: () => ({
    enabled: audio.enabled,
    userPaused: audio.userPaused,
    context: audio.ctx ? audio.ctx.state : null,
    paused: audio.audioEl.paused,
    muted: audio.audioEl.muted,
    volume: audio.audioEl.volume,
    currentTime: Number(audio.audioEl.currentTime.toFixed(3)),
    musicPlaying: audio.musicPlaying,
    audible: audio.isAudible,
    rainGain: audio.rainGain ? audio.rainGain.gain.value : 0,
    fireGain: audio.fireGain ? audio.fireGain.gain.value : 0,
    highlighted: btnAudio.classList.contains('is-active'),
    unlockListening,
  }),
  getOcScreenPoints: () => ocSystem.pickMeshes.filter(m => m.userData.ocId && m.userData.ocId !== 'cat').map(m => {
    m.updateWorldMatrix(true, false);
    const box = new THREE.Box3().setFromObject(m);
    const center = box.getCenter(new THREE.Vector3()).project(camera);
    return { id: m.userData.ocId, x: (center.x * 0.5 + 0.5) * innerWidth, y: (-center.y * 0.5 + 0.5) * innerHeight };
  }),
  getCameraInfo: () => ({
    activeVantageId,
    pos: { x: Number(camera.position.x.toFixed(3)), y: Number(camera.position.y.toFixed(3)), z: Number(camera.position.z.toFixed(3)) },
    target: { x: Number(camCurrentTarget.x.toFixed(3)), y: Number(camCurrentTarget.y.toFixed(3)), z: Number(camCurrentTarget.z.toFixed(3)) },
    dragYawOffset: Number(dragYawOffset.toFixed(4)),
    dragPitchOffset: Number(dragPitchOffset.toFixed(4)),
  }),
  getState: () => ({
    activeVantageId,
    focusedOcId,
    bubbles: Array.from(ocSystem.bubbles.keys()),
    ocs: ocSystem.ocs.map((o) => ({
      id: o.id,
      state: o.state,
      wpId: o.wpId,
      x: Number(o.root.position.x.toFixed(2)),
      z: Number(o.root.position.z.toFixed(2)),
    })),
  }),
};
