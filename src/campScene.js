import * as THREE from 'three';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvasTex(w, h, draw, repeat = [1, 1]) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  return tex;
}

export const CAMERA_VANTAGES = [
  {
    id: 'overview',
    num: '01',
    label: '全景营地',
    short: '全景',
    ico: 'panorama',
    pos: new THREE.Vector3(0.4, 4.35, 10.6),
    target: new THREE.Vector3(-0.1, 1.15, -1.1),
  },
  {
    id: 'campfire',
    num: '02',
    label: '篝火围炉',
    short: '篝火',
    ico: 'fire',
    pos: new THREE.Vector3(2.85, 2.1, 4.65),
    target: new THREE.Vector3(-0.1, 0.95, -0.15),
  },
  {
    id: 'porch',
    num: '03',
    label: '房车门廊',
    short: '门廊',
    ico: 'rv',
    pos: new THREE.Vector3(-0.35, 2.25, 1.45),
    target: new THREE.Vector3(-4.1, 1.25, -3.25),
  },
  {
    id: 'table',
    num: '04',
    label: '天幕木桌',
    short: '天幕',
    ico: 'table',
    pos: new THREE.Vector3(1.15, 2.25, 2.85),
    target: new THREE.Vector3(4.55, 1.15, -1.95),
  },
  {
    id: 'follow',
    num: '05',
    label: '角色跟拍',
    short: '跟拍',
    ico: 'follow',
    pos: new THREE.Vector3(0, 2.1, 4.2),
    target: new THREE.Vector3(0, 1.1, 0),
  },
];

export function buildCampScene(scene) {
  const rand = mulberry32(20261229);

  // Fog & Rainy Night Sky Dome
  scene.fog = new THREE.FogExp2(0x15202e, 0.022);
  scene.background = new THREE.Color(0x101a28);

  const skyGeo = new THREE.SphereGeometry(65, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(0x101b2d) },
      uMid: { value: new THREE.Color(0x1c2e44) },
      uLow: { value: new THREE.Color(0x2a3b4e) },
    },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uLow;
      varying vec3 vPos;
      void main() {
        float h = clamp(normalize(vPos).y, 0.0, 1.0);
        vec3 col = mix(uLow, uMid, smoothstep(0.0, 0.25, h));
        col = mix(col, uTop, smoothstep(0.25, 0.85, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);

  // ==================== Restrained Architectural Lighting ====================
  const hemi = new THREE.HemisphereLight(0x6382ad, 0x261e16, 0.78);
  scene.add(hemi);

  const moon = new THREE.DirectionalLight(0x8fb0de, 0.68);
  moon.position.set(11, 18, 9);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  moon.shadow.camera.near = 2;
  moon.shadow.camera.far = 42;
  const d = 14;
  moon.shadow.camera.left = -d;
  moon.shadow.camera.right = d;
  moon.shadow.camera.top = d;
  moon.shadow.camera.bottom = -d;
  moon.shadow.bias = -0.0004;
  moon.shadow.normalBias = 0.03;
  scene.add(moon);

  // Hero Campfire Warm Point Light
  const fireLight = new THREE.PointLight(0xff8433, 22, 18, 1.65);
  fireLight.position.set(0, 0.95, 0);
  fireLight.castShadow = true;
  fireLight.shadow.mapSize.set(1024, 1024);
  fireLight.shadow.bias = -0.0012;
  fireLight.shadow.normalBias = 0.035;
  scene.add(fireLight);

  // NOMAD-09 Porch Warm Practical
  const porchLight = new THREE.PointLight(0xffaa58, 9.5, 11, 1.7);
  porchLight.position.set(-3.4, 2.35, -2.55);
  scene.add(porchLight);

  // Canopy Table Hanging Lantern Practical
  const tableLight = new THREE.PointLight(0xffb566, 8.8, 10.5, 1.7);
  tableLight.position.set(4.55, 2.25, -1.95);
  scene.add(tableLight);

  // ==================== Wet Pine-Needle Ground & Puddles ====================
  const groundTex = makeCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#25211c';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 6500; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const r = 1 + rand() * 3.5;
        const pick = rand();
        if (pick < 0.45) ctx.fillStyle = 'rgba(48, 39, 29, 0.48)';
        else if (pick < 0.78) ctx.fillStyle = 'rgba(28, 34, 24, 0.42)';
        else ctx.fillStyle = 'rgba(72, 58, 43, 0.34)';
        ctx.fillRect(x, y, r, r * 0.65);
      }
      // Fine pine needles
      ctx.strokeStyle = 'rgba(84, 66, 44, 0.32)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 900; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const a = rand() * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7);
        ctx.stroke();
      }
    },
    [9, 9]
  );

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(28, 64),
    new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: 0.76,
      metalness: 0.08,
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Warm gravel clearing pad around campfire + trail
  const gravelMat = new THREE.MeshStandardMaterial({
    color: 0x3b342c,
    roughness: 0.82,
    metalness: 0.06,
  });
  const clearingPad = new THREE.Mesh(new THREE.CircleGeometry(4.1, 36), gravelMat);
  clearingPad.rotation.x = -Math.PI / 2;
  clearingPad.position.y = 0.008;
  clearingPad.receiveShadow = true;
  scene.add(clearingPad);

  // Stepping gravel stones leading from RV porch to campfire and trail
  const stonePoints = [
    [-2.7, -2.1], [-2.1, -1.5], [-1.5, -1.0],
    [1.7, -0.7], [2.4, -1.1], [3.1, -1.5],
    [0.2, 2.4], [0.5, 3.3], [0.9, 4.2], [1.4, 5.2],
  ];
  const stepGeo = new THREE.CylinderGeometry(0.32, 0.35, 0.016, 12);
  stonePoints.forEach(([x, z], idx) => {
    const s = new THREE.Mesh(stepGeo, gravelMat);
    s.position.set(x, 0.012, z);
    s.scale.set(0.85 + (idx % 3) * 0.18, 1, 0.75 + ((idx + 1) % 3) * 0.15);
    s.rotation.y = rand() * Math.PI;
    s.receiveShadow = true;
    scene.add(s);
  });

  // Reflective Wet Rain Puddles + Animated Ripple Rings
  const puddleMat = new THREE.MeshStandardMaterial({
    color: 0x1a222d,
    roughness: 0.08,
    metalness: 0.65,
    transparent: true,
    opacity: 0.72,
  });
  const puddleSpecs = [
    { x: -1.9, z: 2.35, rx: 1.05, rz: 0.62, rot: 0.35 },
    { x: 2.75, z: 1.75, rx: 0.92, rz: 0.56, rot: -0.4 },
    { x: -0.4, z: -3.2, rx: 1.2, rz: 0.58, rot: 0.15 },
    { x: 1.65, z: 3.65, rx: 0.78, rz: 0.45, rot: 0.6 },
  ];
  const ripples = [];
  const rippleGeo = new THREE.RingGeometry(0.06, 0.085, 24);
  puddleSpecs.forEach((p, idx) => {
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 24), puddleMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = p.rot;
    mesh.scale.set(p.rx, p.rz, 1);
    mesh.position.set(p.x, 0.016, p.z);
    mesh.receiveShadow = true;
    scene.add(mesh);

    // 2 expanding ripple rings per puddle
    for (let k = 0; k < 2; k++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: 0x9ab4d4,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      });
      const rMesh = new THREE.Mesh(rippleGeo, rMat);
      rMesh.rotation.x = -Math.PI / 2;
      rMesh.position.set(p.x + (k - 0.5) * 0.35, 0.022, p.z + (k - 0.5) * 0.2);
      scene.add(rMesh);
      ripples.push({ mesh: rMesh, mat: rMat, phase: (idx * 0.37 + k * 0.5) % 1 });
    }
  });

  // ==================== ZONE 1: CAMPFIRE CORE (0, 0, 0) ====================
  const fireGroup = new THREE.Group();
  scene.add(fireGroup);

  const rockMat = new THREE.MeshStandardMaterial({ color: 0x4b4743, roughness: 0.92 });
  const rockGeo = new THREE.DodecahedronGeometry(0.24, 1);
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2;
    const rad = 0.82 + (rand() - 0.5) * 0.08;
    const rock = new THREE.Mesh(rockGeo, rockMat);
    rock.position.set(Math.cos(ang) * rad, 0.11, Math.sin(ang) * rad);
    rock.scale.set(0.95 + rand() * 0.45, 0.58 + rand() * 0.32, 0.85 + rand() * 0.4);
    rock.rotation.set(rand(), rand() * Math.PI, rand());
    rock.castShadow = true;
    rock.receiveShadow = true;
    fireGroup.add(rock);
  }

  // Glowing ember charcoal bed
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0x2a140a,
    emissive: 0xff4c12,
    emissiveIntensity: 1.8,
    roughness: 0.9,
  });
  const emberBed = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 0.1, 18), emberMat);
  emberBed.position.y = 0.05;
  fireGroup.add(emberBed);

  // Crossed firewood logs
  const logMat = new THREE.MeshStandardMaterial({ color: 0x3b271a, roughness: 0.92 });
  const logGeo = new THREE.CylinderGeometry(0.075, 0.09, 1.05, 8);
  for (let i = 0; i < 5; i++) {
    const log = new THREE.Mesh(logGeo, logMat);
    const ang = (i / 5) * Math.PI * 2 + 0.3;
    log.position.set(Math.cos(ang) * 0.16, 0.24, Math.sin(ang) * 0.16);
    log.rotation.z = 0.92;
    log.rotation.y = ang;
    log.castShadow = true;
    fireGroup.add(log);
  }

  // Iron Tripod + Hanging Kettle
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x252423, roughness: 0.55, metalness: 0.75 });
  const poleGeo = new THREE.CylinderGeometry(0.018, 0.022, 1.85, 6);
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2 + 0.4;
    const pole = new THREE.Mesh(poleGeo, ironMat);
    pole.position.set(Math.cos(ang) * 0.44, 0.85, Math.sin(ang) * 0.44);
    pole.lookAt(0, 1.62, 0);
    pole.rotateX(Math.PI / 2);
    pole.castShadow = true;
    fireGroup.add(pole);
  }
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.58, 6), ironMat);
  chain.position.set(0, 1.32, 0);
  fireGroup.add(chain);
  const kettle = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), ironMat);
  kettle.scale.set(1.15, 0.82, 1.15);
  kettle.position.set(0, 0.98, 0);
  kettle.castShadow = true;
  fireGroup.add(kettle);

  // Layered Stylized Animated Flame Tongues
  const flameTex = makeCanvasTex(128, 192, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.76, 4, w * 0.5, h * 0.52, w * 0.46);
    grad.addColorStop(0, 'rgba(255, 248, 210, 1)');
    grad.addColorStop(0.32, 'rgba(255, 168, 48, 0.95)');
    grad.addColorStop(0.68, 'rgba(225, 74, 22, 0.65)');
    grad.addColorStop(1, 'rgba(180, 30, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.08);
    ctx.quadraticCurveTo(w * 0.92, h * 0.55, w * 0.72, h * 0.92);
    ctx.quadraticCurveTo(w * 0.5, h * 0.98, w * 0.28, h * 0.92);
    ctx.quadraticCurveTo(w * 0.08, h * 0.55, w * 0.5, h * 0.08);
    ctx.fill();
  });
  const flameMat = new THREE.MeshBasicMaterial({
    map: flameTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const flames = [];
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.96), flameMat);
    f.position.set((i - 1.5) * 0.07, 0.48, (i % 2 === 0 ? 1 : -1) * 0.06);
    f.rotation.y = (i / 4) * Math.PI;
    fireGroup.add(f);
    flames.push({ mesh: f, baseScale: 0.85 + (i % 2) * 0.22, phase: i * 1.7 });
  }

  // Rising Fire Ember Sparks (50 particles)
  const sparkCount = 50;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkMeta = [];
  for (let i = 0; i < sparkCount; i++) {
    const phase = rand();
    sparkMeta.push({
      angle: rand() * Math.PI * 2,
      radius: 0.1 + rand() * 0.42,
      speed: 0.45 + rand() * 0.65,
      swirl: (rand() - 0.5) * 1.4,
      y: phase * 3.2,
    });
    sparkPos[i * 3] = 0;
    sparkPos[i * 3 + 1] = phase * 3.2;
    sparkPos[i * 3 + 2] = 0;
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparkTex = makeCanvasTex(32, 32, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255, 248, 210, 1)');
    g.addColorStop(0.4, 'rgba(255, 165, 60, 0.85)');
    g.addColorStop(1, 'rgba(255, 90, 10, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  const sparkMat = new THREE.PointsMaterial({
    map: sparkTex,
    color: 0xffb357,
    size: 0.14,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  scene.add(sparkPoints);

  // 3 Log Stump Seats + 2 Folding Camp Chairs around Campfire
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x3f2d21, roughness: 0.92 });
  const woodTopMat = new THREE.MeshStandardMaterial({ color: 0x8a6948, roughness: 0.82 });
  const stumpPositions = [
    [-1.85, 0.35],
    [1.75, 0.85],
    [-0.75, 1.95],
  ];
  stumpPositions.forEach(([x, z], i) => {
    const h = 0.42 + (i % 2) * 0.05;
    const stump = new THREE.Mesh(
      new THREE.CylinderGeometry(0.27, 0.31, h, 12),
      [barkMat, woodTopMat, barkMat]
    );
    stump.position.set(x, h / 2, z);
    stump.castShadow = true;
    stump.receiveShadow = true;
    scene.add(stump);
  });

  function makeCampChair(x, z, rotY) {
    const g = new THREE.Group();
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x2c2825, roughness: 0.5, metalness: 0.55 });
    const canvasMat = new THREE.MeshStandardMaterial({ color: 0xb99d77, roughness: 0.88 });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.48), canvasMat);
    seat.position.set(0, 0.42, 0);
    seat.castShadow = true;
    g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.05), canvasMat);
    back.position.set(0, 0.68, -0.22);
    back.rotation.x = -0.18;
    back.castShadow = true;
    g.add(back);
    const legGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.48, 6);
    [[-0.24, -0.2], [0.24, -0.2], [-0.24, 0.2], [0.24, 0.2]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, frameMat);
      leg.position.set(lx, 0.22, lz);
      g.add(leg);
    });
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    scene.add(g);
  }
  makeCampChair(1.95, -0.95, -2.25);
  makeCampChair(-1.35, -1.65, 0.72);

  // ==================== ZONE 2: NOMAD-09 RV OUTER PORCH ====================
  const rv = new THREE.Group();
  rv.position.set(-4.85, 0, -4.05);
  rv.rotation.y = 0.52;
  scene.add(rv);

  const rvHullMat = new THREE.MeshStandardMaterial({ color: 0x26292d, roughness: 0.58, metalness: 0.35 });
  const rvTrimMat = new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: 0.72, metalness: 0.25 });
  const rvAccentMat = new THREE.MeshStandardMaterial({ color: 0xc84b28, roughness: 0.55 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x141517, roughness: 0.92 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x62666c, roughness: 0.4, metalness: 0.7 });

  // Main Expedition Cabin Box
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2.35, 2.45), rvHullMat);
  cabin.position.set(-0.3, 1.85, 0);
  cabin.castShadow = true;
  cabin.receiveShadow = true;
  rv.add(cabin);

  // Front Driving Cab
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.95, 2.32), rvHullMat);
  cab.position.set(3.5, 1.62, 0);
  cab.castShadow = true;
  rv.add(cab);

  // Lower rocker skirt + terracotta Nomad stripe
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(7.7, 0.42, 2.48), rvTrimMat);
  skirt.position.set(0.45, 0.82, 0);
  rv.add(skirt);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(6.24, 0.08, 2.49), rvAccentMat);
  stripe.position.set(-0.3, 1.15, 0);
  rv.add(stripe);

  // Roof Rack & Solar Panels
  const rack = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 2.1), rvTrimMat);
  rack.position.set(-0.3, 3.08, 0);
  rv.add(rack);
  const solarMat = new THREE.MeshStandardMaterial({ color: 0x1b2434, roughness: 0.25, metalness: 0.65 });
  const solar = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.06, 1.65), solarMat);
  solar.position.set(-0.6, 3.17, 0);
  rv.add(solar);

  // 4 Chunky Off-road Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.36, 18);
  const hubGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.38, 12);
  [[-1.85, 1.15], [-1.85, -1.15], [2.75, 1.15], [2.75, -1.15]].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.rotation.x = Math.PI / 2;
    w.position.set(wx, 0.48, wz);
    w.castShadow = true;
    rv.add(w);
    const hub = new THREE.Mesh(hubGeo, rimMat);
    hub.rotation.x = Math.PI / 2;
    hub.position.set(wx, 0.48, wz);
    rv.add(hub);
  });

  // Warm Glowing Interior Panoramic Windows (recognizably NOMAD-09!)
  const winTex = makeCanvasTex(256, 128, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#ffd48a');
    g.addColorStop(0.55, '#f09e42');
    g.addColorStop(1, '#9c4e1c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Warm wooden interior shelving & blinds silhouette
    ctx.fillStyle = 'rgba(42, 24, 14, 0.35)';
    ctx.fillRect(0, 0, w, 16);
    ctx.fillRect(0, h - 18, w, 18);
    ctx.fillRect(w * 0.48, 0, 8, h);
    ctx.fillStyle = 'rgba(255, 242, 200, 0.45)';
    ctx.fillRect(28, 30, 52, 24);
  });
  const winMat = new THREE.MeshStandardMaterial({
    map: winTex,
    emissiveMap: winTex,
    emissive: 0xffa84c,
    emissiveIntensity: 1.35,
    roughness: 0.18,
  });

  // Side panoramic windows facing the campfire (+Z side of RV)
  const sideWin1 = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 0.88), winMat);
  sideWin1.position.set(-1.55, 2.02, 1.24);
  rv.add(sideWin1);

  const sideWin2 = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.82), winMat);
  sideWin2.position.set(1.85, 2.02, 1.24);
  rv.add(sideWin2);

  // Side Entry Door + Glowing Window + Step Ladder
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.85, 0.08), rvTrimMat);
  doorFrame.position.set(0.45, 1.62, 1.23);
  rv.add(doorFrame);
  const doorWin = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.72), winMat);
  doorWin.position.set(0.45, 2.04, 1.28);
  rv.add(doorWin);

  // Metal Entry Step Ladder
  const stepMat = new THREE.MeshStandardMaterial({ color: 0x55524d, roughness: 0.5, metalness: 0.6 });
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.06, 0.34), stepMat);
  step1.position.set(0.45, 0.48, 1.44);
  rv.add(step1);
  const step2 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.06, 0.34), stepMat);
  step2.position.set(0.45, 0.22, 1.72);
  rv.add(step2);

  // Dry welcome mat under the awning (for the napping orange cat!)
  const matMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.25, 0.03, 0.85),
    new THREE.MeshStandardMaterial({ color: 0x7b563c, roughness: 0.95 })
  );
  matMesh.position.set(-0.85, 0.02, 2.05);
  matMesh.receiveShadow = true;
  rv.add(matMesh);

  // Deployed Side Rain Awning + Telescopic Poles
  const awningMat = new THREE.MeshStandardMaterial({
    color: 0x584c3e,
    roughness: 0.86,
    side: THREE.DoubleSide,
  });
  const awning = new THREE.Mesh(new THREE.PlaneGeometry(5.3, 2.45), awningMat);
  awning.position.set(-0.25, 2.66, 2.38);
  awning.rotation.x = Math.PI / 2 + 0.14;
  awning.castShadow = true;
  awning.receiveShadow = true;
  rv.add(awning);

  const aPoleGeo = new THREE.CylinderGeometry(0.022, 0.022, 2.52, 8);
  [-2.75, 2.25].forEach((px) => {
    const p = new THREE.Mesh(aPoleGeo, stepMat);
    p.position.set(px, 1.26, 3.55);
    p.castShadow = true;
    rv.add(p);
  });

  // Warm Fairy String Lights along Awning Front Edge
  const bulbGeo = new THREE.SphereGeometry(0.048, 8, 8);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd280 });
  for (let i = 0; i < 11; i++) {
    const t = i / 10;
    const bx = -2.65 + t * 4.8;
    const sag = Math.sin(t * Math.PI) * 0.14;
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(bx, 2.44 - sag, 3.54);
    rv.add(bulb);
  }

  // Windshield glow
  const windshield = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 0.86), winMat);
  windshield.position.set(4.36, 1.98, 0);
  windshield.rotation.y = Math.PI / 2;
  rv.add(windshield);

  // ==================== ZONE 3: CANOPY WOODEN TABLE ZONE ====================
  const canopy = new THREE.Group();
  canopy.position.set(4.65, 0, -2.05);
  canopy.rotation.y = -0.38;
  scene.add(canopy);

  const tarpMat = new THREE.MeshStandardMaterial({
    color: 0x6b6049,
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  // Two-slope A-frame tarp roof
  const roofL = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 1.75), tarpMat);
  roofL.position.set(0, 2.55, -0.78);
  roofL.rotation.x = Math.PI / 2 - 0.24;
  roofL.castShadow = true;
  canopy.add(roofL);
  const roofR = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 1.75), tarpMat);
  roofR.position.set(0, 2.55, 0.78);
  roofR.rotation.x = Math.PI / 2 + 0.24;
  roofR.castShadow = true;
  canopy.add(roofR);

  // 6 Support Poles
  const cPoleGeo = new THREE.CylinderGeometry(0.024, 0.026, 2.75, 8);
  [[-1.85, 0], [1.85, 0]].forEach(([px, pz]) => {
    const p = new THREE.Mesh(cPoleGeo, stepMat);
    p.position.set(px, 1.38, pz);
    p.castShadow = true;
    canopy.add(p);
  });
  const sidePoleGeo = new THREE.CylinderGeometry(0.02, 0.022, 2.35, 8);
  [[-1.85, -1.55], [1.85, -1.55], [-1.85, 1.55], [1.85, 1.55]].forEach(([px, pz]) => {
    const p = new THREE.Mesh(sidePoleGeo, stepMat);
    p.position.set(px, 1.18, pz);
    canopy.add(p);
  });

  // Hanging Brass Camp Lantern (sways gently)
  const lanternPivot = new THREE.Group();
  lanternPivot.position.set(0, 2.72, 0);
  canopy.add(lanternPivot);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.45, 6), ironMat);
  cord.position.y = -0.22;
  lanternPivot.add(cord);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.1, 12), ironMat);
  shade.position.y = -0.46;
  lanternPivot.add(shade);
  const lanternBulb = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.055, 0.16, 10),
    new THREE.MeshBasicMaterial({ color: 0xffd58b })
  );
  lanternBulb.position.y = -0.56;
  lanternPivot.add(lanternBulb);

  // Walnut Plank Long Table + 2 Benches
  const walnutMat = new THREE.MeshStandardMaterial({ color: 0x5c3e28, roughness: 0.78 });
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.08, 0.96), walnutMat);
  tableTop.position.set(0, 0.76, 0);
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  canopy.add(tableTop);
  [[-0.95, -0.36], [0.95, -0.36], [-0.95, 0.36], [0.95, 0.36]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, 0.08), barkMat);
    leg.position.set(lx, 0.37, lz);
    leg.castShadow = true;
    canopy.add(leg);
  });
  [-0.86, 0.86].forEach((bz) => {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.06, 0.32), walnutMat);
    bench.position.set(0, 0.44, bz);
    bench.castShadow = true;
    bench.receiveShadow = true;
    canopy.add(bench);
    [-0.78, 0.78].forEach((blx) => {
      const bleg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.24), barkMat);
      bleg.position.set(blx, 0.21, bz);
      canopy.add(bleg);
    });
  });

  // Tabletop Hero Props: Pour-over Kettle, Enamel Mugs, Retro Shortwave Radio, Oil Lamp
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xe6dac4, roughness: 0.35 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xb66a3c, roughness: 0.32, metalness: 0.72 });
  const pourKettle = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.09, 0.19, 12), copperMat);
  pourKettle.position.set(-0.55, 0.89, 0.08);
  canopy.add(pourKettle);

  [[-0.25, 0.18], [0.08, -0.15], [0.68, 0.14]].forEach(([mx, mz]) => {
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.042, 0.095, 10), creamMat);
    mug.position.set(mx, 0.85, mz);
    canopy.add(mug);
  });

  // Retro Shortwave Radio with lit warm dial
  const radioBody = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.15), walnutMat);
  radioBody.position.set(0.42, 0.91, -0.18);
  radioBody.rotation.y = -0.25;
  canopy.add(radioBody);
  const radioDial = new THREE.Mesh(
    new THREE.PlaneGeometry(0.16, 0.065),
    new THREE.MeshBasicMaterial({ color: 0xffc366 })
  );
  radioDial.position.set(0.43, 0.94, -0.10);
  radioDial.rotation.y = -0.25;
  canopy.add(radioDial);

  // Small tabletop oil lamp
  const oilBase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.08, 10), copperMat);
  oilBase.position.set(-0.12, 0.84, -0.12);
  canopy.add(oilBase);
  const oilGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.048, 0.13, 10),
    new THREE.MeshBasicMaterial({ color: 0xffcf77 })
  );
  oilGlass.position.set(-0.12, 0.94, -0.12);
  canopy.add(oilGlass);

  // ==================== ZONE 4: PINE FOREST, BOLLARDS & RAIN ====================
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x2c2018, roughness: 0.95 });
  const pineMats = [
    new THREE.MeshStandardMaterial({ color: 0x18281e, roughness: 0.92 }),
    new THREE.MeshStandardMaterial({ color: 0x1d3124, roughness: 0.92 }),
    new THREE.MeshStandardMaterial({ color: 0x14221b, roughness: 0.94 }),
  ];
  const trunkGeo = new THREE.CylinderGeometry(0.14, 0.24, 2.2, 7);

  for (let i = 0; i < 44; i++) {
    const ang = (i / 44) * Math.PI * 2 + (rand() - 0.5) * 0.14;
    // Leave front camera corridor slightly wider so overview never gets blocked
    const isFront = Math.sin(ang) > 0.48 && Math.abs(Math.cos(ang)) < 0.52;
    const baseR = isFront ? 12.8 : 8.4;
    const rad = baseR + rand() * 8.8;
    const tx = Math.cos(ang) * rad;
    const tz = Math.sin(ang) * rad;

    const tree = new THREE.Group();
    const scale = 0.85 + rand() * 0.85;
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 1.1;
    tree.add(trunk);

    const pMat = pineMats[i % pineMats.length];
    const tiers = 4;
    for (let t = 0; t < tiers; t++) {
      const r = (1.65 - t * 0.34) * (0.9 + rand() * 0.2);
      const h = 1.85 - t * 0.18;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), pMat);
      cone.position.y = 1.9 + t * 1.15;
      cone.rotation.y = rand() * Math.PI;
      if (rad < 12) cone.castShadow = true;
      tree.add(cone);
    }

    tree.position.set(tx, 0, tz);
    tree.scale.setScalar(scale);
    scene.add(tree);
  }

  // 4 Low Warm Camp Bollard Lamps along the trail
  const bollardCoords = [
    [-2.8, 2.9],
    [2.3, 3.4],
    [0.9, -4.4],
    [6.8, 0.9],
  ];
  const bollardMat = new THREE.MeshStandardMaterial({ color: 0x24211f, roughness: 0.6, metalness: 0.5 });
  const bollardLensMat = new THREE.MeshBasicMaterial({ color: 0xffc168 });
  bollardCoords.forEach(([bx, bz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.58, 8), bollardMat);
    post.position.set(bx, 0.29, bz);
    post.castShadow = true;
    scene.add(post);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.12, 8), bollardLensMat);
    lens.position.set(bx, 0.56, bz);
    scene.add(lens);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.07, 8), bollardMat);
    cap.position.set(bx, 0.65, bz);
    scene.add(cap);
  });

  // Soft Slanted Rain Streaks (900 line segments)
  const rainCount = 900;
  const rainPositions = new Float32Array(rainCount * 6);
  const rainSpeeds = new Float32Array(rainCount);
  for (let i = 0; i < rainCount; i++) {
    const rx = (rand() - 0.5) * 26;
    const ry = rand() * 14;
    const rz = (rand() - 0.5) * 24;
    rainSpeeds[i] = 11.5 + rand() * 5.0;
    rainPositions[i * 6 + 0] = rx;
    rainPositions[i * 6 + 1] = ry;
    rainPositions[i * 6 + 2] = rz;
    rainPositions[i * 6 + 3] = rx - 0.08;
    rainPositions[i * 6 + 4] = ry - 0.42;
    rainPositions[i * 6 + 5] = rz + 0.04;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xaac4e2,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  scene.add(rainLines);

  // World position of the dry mat under the RV awning for the Orange Cat
  const catWorldPos = new THREE.Vector3(-0.85, 0.04, 2.05);
  rv.updateMatrixWorld(true);
  catWorldPos.applyMatrix4(rv.matrixWorld);

  return {
    catWorldPos,
    update(dt, elapsed) {
      // Campfire organic multi-frequency flicker
      const flicker =
        Math.sin(elapsed * 9.3) * 0.9 +
        Math.sin(elapsed * 17.1 + 1.2) * 0.55 +
        Math.cos(elapsed * 5.4) * 0.65;
      fireLight.intensity = 21.5 + flicker * 1.9;
      emberMat.emissiveIntensity = 1.65 + flicker * 0.22;

      // Flame tongues dance
      for (const f of flames) {
        const w = Math.sin(elapsed * 11.5 + f.phase) * 0.12 + Math.cos(elapsed * 7.2 + f.phase) * 0.08;
        f.mesh.scale.set(f.baseScale * (1 - w * 0.4), f.baseScale * (1 + w * 0.9), 1);
      }

      // Sparks drift upward
      const sArr = sparkGeo.attributes.position.array;
      for (let i = 0; i < sparkCount; i++) {
        const m = sparkMeta[i];
        m.y += m.speed * dt;
        if (m.y > 3.2) m.y = 0.2;
        const drift = m.angle + elapsed * m.swirl;
        const r = m.radius + m.y * 0.18;
        sArr[i * 3 + 0] = Math.cos(drift) * r;
        sArr[i * 3 + 1] = m.y;
        sArr[i * 3 + 2] = Math.sin(drift) * r;
      }
      sparkGeo.attributes.position.needsUpdate = true;

      // Canopy hanging lantern gentle breeze sway
      lanternPivot.rotation.z = Math.sin(elapsed * 1.35) * 0.045;
      lanternPivot.rotation.x = Math.cos(elapsed * 1.05) * 0.028;

      // Puddle raindrop ripples
      for (const rip of ripples) {
        rip.phase = (rip.phase + dt * 0.72) % 1;
        const sc = 0.4 + rip.phase * 3.4;
        rip.mesh.scale.set(sc, sc, 1);
        rip.mat.opacity = (1 - rip.phase) * 0.34;
      }

      // Falling rain streaks
      const rArr = rainGeo.attributes.position.array;
      for (let i = 0; i < rainCount; i++) {
        const spd = rainSpeeds[i] * dt;
        let x = rArr[i * 6 + 0] - spd * 0.14;
        let y = rArr[i * 6 + 1] - spd;
        let z = rArr[i * 6 + 2] + spd * 0.06;
        if (y < 0) {
          y = 12.5 + (i % 7) * 0.35;
          x = ((i * 37.3) % 26) - 13;
          z = ((i * 53.7) % 24) - 12;
        }
        rArr[i * 6 + 0] = x;
        rArr[i * 6 + 1] = y;
        rArr[i * 6 + 2] = z;
        rArr[i * 6 + 3] = x - 0.07;
        rArr[i * 6 + 4] = y - 0.38;
        rArr[i * 6 + 5] = z + 0.035;
      }
      rainGeo.attributes.position.needsUpdate = true;
    },
  };
}
