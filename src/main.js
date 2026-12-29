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
const rosterBar = document.getElementById('roster-bar');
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

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2400);
}

// ==================== Three.js Renderer & Camera ====================
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;
wrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const BASE_FOV = 39;
const camera = new THREE.PerspectiveCamera(BASE_FOV, window.innerWidth / window.innerHeight, 0.1, 140);

function updateCameraProjection() {
  const w = window.innerWidth;
  const h = Math.max(1, window.innerHeight);
  const aspect = w / h;
  // Widen vertical FOV on portrait mobile so horizontal framing never crops the camp!
  if (aspect < 1.0) {
    const targetH = 1.12; // ~16:14 equivalent horizontal span on tall phone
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
const camp = buildCampScene(scene);
window.__CAMP_READY__ = false;
Promise.resolve(camp.ready).then(() => {
  window.__CAMP_READY__ = true;
}).catch((err) => {
  console.error('Camp GLB load error:', err);
  window.__CAMP_READY__ = true;
});

let activeVantageId = 'overview';
let focusedOcId = 'zhou';
const chatHistories = { zhou: [], linxi: [], ache: [], xiaoman: [] };

const ocSystem = new OcSystem(scene, camera, bubbleLayer, camp.catWorldPos, (ocId) => {
  focusAndChatOc(ocId);
});

// ==================== Camera Flight & Gentle Orbit ====================
const camCurrentPos = CAMERA_VANTAGES[0].pos.clone();
const camCurrentTarget = CAMERA_VANTAGES[0].target.clone();
camera.position.copy(camCurrentPos);
camera.lookAt(camCurrentTarget);

let flight = null;
let dragYawOffset = 0;
let dragPitchOffset = 0;
let targetYawOffset = 0;
let targetPitchOffset = 0;

function flyToVantage(id, customPos = null, customTarget = null) {
  const v = CAMERA_VANTAGES.find((x) => x.id === id) || CAMERA_VANTAGES[0];
  activeVantageId = v.id;
  vantageLabel.textContent = `${v.num} ${v.label}`;
  targetYawOffset = 0;
  targetPitchOffset = 0;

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

function getFollowCameraVectors(ocId) {
  const pos = ocSystem.getOcWorldPos(ocId);
  const toCenter = new THREE.Vector3(-pos.x, 0, -pos.z);
  if (toCenter.lengthSq() < 0.01) toCenter.set(0, 0, 1);
  toCenter.normalize();
  // Stand slightly in front & angled so we see the OC + warm camp behind them
  const camPos = new THREE.Vector3(
    pos.x + toCenter.x * 2.1 + 1.35,
    1.85,
    pos.z + toCenter.z * 2.1 + 2.35
  );
  const target = new THREE.Vector3(pos.x, 1.15, pos.z);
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
        renderRoster();
      } else {
        flyToVantage(v.id);
      }
    });
    cameraBar.appendChild(btn);
  });
}

function renderRoster() {
  rosterBar.innerHTML = '';
  ['zhou', 'linxi', 'ache', 'xiaoman'].forEach((id) => {
    const p = OC_PROFILES[id];
    const chip = document.createElement('button');
    chip.className = 'roster-chip' + (id === focusedOcId && activeVantageId === 'follow' ? ' is-focused' : '');
    chip.innerHTML = `<span class="roster-dot" style="background:${p.accent}"></span><span>${p.name}</span><span class="roster-loc" data-loc="${id}">${ocSystem.getOcLocationLabel(id)}</span>`;
    chip.addEventListener('click', () => focusAndChatOc(id));
    rosterBar.appendChild(chip);
  });
}

function updateRosterLocations() {
  ['zhou', 'linxi', 'ache', 'xiaoman'].forEach((id) => {
    const el = rosterBar.querySelector(`[data-loc="${id}"]`);
    if (el) el.textContent = ocSystem.getOcLocationLabel(id);
  });
}

renderCameraBar();
renderRoster();

// ==================== Character Chat Drawer ====================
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
  btnAudio.classList.remove('is-active');
}

function renderChatLog(ocId) {
  chatLog.innerHTML = '';
  chatHistories[ocId].forEach((m) => {
    const div = document.createElement('div');
    div.className = 'chat-msg ' + (m.from === 'user' ? 'is-user' : 'is-oc');
    div.textContent = m.text;
    chatLog.appendChild(div);
  });
  chatLog.scrollTop = chatLog.scrollHeight;
}

function sendPlayerChat(ocId, text) {
  const clean = text.trim();
  if (!clean) return;
  chatHistories[ocId].push({ from: 'user', text: clean });
  const reply = generateOcReply(ocId, clean);
  chatHistories[ocId].push({ from: 'oc', text: reply });
  renderChatLog(ocId);
  ocSystem.showBubble(ocId, reply, 5.2, true);
}

function focusAndChatOc(ocId) {
  focusedOcId = ocId;
  ocSystem.setFocused(ocId);
  const { camPos, target } = getFollowCameraVectors(ocId);
  flyToVantage('follow', camPos, target);
  openChatDrawer(ocId);
  renderRoster();
}

chatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  sendPlayerChat(focusedOcId, chatInput.value);
  chatInput.value = '';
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

function syncAudioUi() {
  trackNameEl.textContent = audio.getTrackName();
  btnPlayToggle.textContent = audio.isPlaying ? 'PAUSE' : 'PLAY';
  btnAudio.classList.toggle('is-active', !audioPanel.classList.contains('hidden'));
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
  await audio.toggle();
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

// Seamless autoplay / first-pointer unlock
audio.start().then(syncAudioUi);
const unlockOnce = () => {
  if (!audio.isPlaying && !audio.userPaused) {
    audio.start().then(syncAudioUi);
  }
  window.removeEventListener('pointerdown', unlockOnce);
};
window.addEventListener('pointerdown', unlockOnce);

// ==================== Pointer Drag Orbit & Raycast OC Click ====================
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
let downX = 0;
let downY = 0;
let isDragging = false;

renderer.domElement.addEventListener('pointerdown', (e) => {
  isDragging = true;
  downX = e.clientX;
  downY = e.clientY;
});

window.addEventListener('pointermove', (e) => {
  if (!isDragging) return;
  const dx = e.clientX - downX;
  const dy = e.clientY - downY;
  if (Math.hypot(dx, dy) > 4) {
    targetYawOffset = THREE.MathUtils.clamp(targetYawOffset - e.movementX * 0.0032, -0.42, 0.42);
    targetPitchOffset = THREE.MathUtils.clamp(targetPitchOffset + e.movementY * 0.0022, -0.18, 0.22);
  }
});

window.addEventListener('pointerup', (e) => {
  if (!isDragging) return;
  isDragging = false;
  const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
  if (dist < 12) {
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
});

// ==================== Main Animation Loop ====================
const clock = new THREE.Clock();
let locUpdateAccum = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  const elapsed = clock.elapsedTime;

  camp.update(dt, elapsed);
  ocSystem.update(dt, elapsed);

  // Smooth camera flight or follow tracking
  if (flight) {
    flight.t += dt / flight.dur;
    const u = Math.min(1, flight.t);
    const ease = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    camCurrentPos.lerpVectors(flight.startPos, flight.endPos, ease);
    // Gentle arc lift over midpoint so camera never clips props
    camCurrentPos.y += Math.sin(u * Math.PI) * 0.55;
    camCurrentTarget.lerpVectors(flight.startTarget, flight.endTarget, ease);
    if (u >= 1) flight = null;
  } else if (activeVantageId === 'follow') {
    const { camPos, target } = getFollowCameraVectors(focusedOcId);
    camCurrentPos.lerp(camPos, 0.045);
    camCurrentTarget.lerp(target, 0.08);
  }

  // Apply gentle damped user drag offset + subtle cinematic breathing
  dragYawOffset = THREE.MathUtils.lerp(dragYawOffset, targetYawOffset, 0.08);
  dragPitchOffset = THREE.MathUtils.lerp(dragPitchOffset, targetPitchOffset, 0.08);

  const offset = new THREE.Vector3().subVectors(camCurrentPos, camCurrentTarget);
  const cosY = Math.cos(dragYawOffset);
  const sinY = Math.sin(dragYawOffset);
  const rx = offset.x * cosY - offset.z * sinY;
  const rz = offset.x * sinY + offset.z * cosY;
  offset.x = rx;
  offset.z = rz;
  offset.y = Math.max(0.95, offset.y + dragPitchOffset * 3.0);

  camera.position.copy(camCurrentTarget).add(offset);
  camera.position.x += Math.sin(elapsed * 0.42) * 0.06;
  camera.position.y += Math.cos(elapsed * 0.55) * 0.03;
  camera.lookAt(camCurrentTarget);

  locUpdateAccum += dt;
  if (locUpdateAccum > 0.6) {
    locUpdateAccum = 0;
    updateRosterLocations();
  }

  renderer.render(scene, camera);
}

animate();

// Expose clean debug hook for automated QA verification
window.__campDebug = {
  flyToVantage,
  focusAndChatOc,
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
