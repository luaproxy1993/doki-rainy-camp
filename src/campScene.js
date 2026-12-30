import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvasTex(w, h, draw, repeat = [1, 1], isColor = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export const DECK_TOP_Y = 0.24;

// Shared floor height helper so OCs & props never float or sink
export function getCampGroundY(x, z) {
  // Main Central Cedar Deck: x in [-5.4, 5.4], z in [-5.4, 2.2]
  if (x >= -5.4 && x <= 5.4 && z >= -5.4 && z <= 2.2) return DECK_TOP_Y;
  // Front cedar steps ramp: x in [-3.4, 3.4], z in [2.2, 2.85]
  if (x >= -3.4 && x <= 3.4 && z > 2.2 && z <= 2.85) {
    const t = 1 - (z - 2.2) / 0.65;
    return DECK_TOP_Y * Math.max(0, Math.min(1, t));
  }
  // Right-Wing Safari Suite Deck (centered at 7.1, -0.9, rotated -0.34 rad, size 5.4 x 5.0)
  const dx = x - 7.1;
  const dz = z - (-0.9);
  const cos = Math.cos(0.34);
  const sin = Math.sin(0.34);
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;
  if (Math.abs(lx) <= 2.75 && Math.abs(lz) <= 2.55) return DECK_TOP_Y;
  if (Math.abs(lx) <= 2.1 && lz > 2.55 && lz <= 3.1) {
    const t = 1 - (lz - 2.55) / 0.55;
    return DECK_TOP_Y * Math.max(0, Math.min(1, t));
  }
  return 0;
}

export const CAMERA_VANTAGES = [
  {
    id: 'overview',
    num: '01',
    label: '全景庄园',
    short: '全景',
    ico: 'panorama',
    pos: new THREE.Vector3(0.85, 3.65, 13.1),
    target: new THREE.Vector3(0.95, 2.05, -1.25),
  },
  {
    id: 'campfire',
    num: '02',
    label: '围炉露台',
    short: '围炉',
    ico: 'fire',
    pos: new THREE.Vector3(3.15, 1.95, 5.1),
    target: new THREE.Vector3(-0.25, 1.0, 0.85),
  },
  {
    id: 'tipi',
    num: '03',
    label: '尖顶主帐',
    short: '尖顶帐',
    ico: 'tipi',
    pos: new THREE.Vector3(0.68, 1.56, 0.72),
    target: new THREE.Vector3(-0.18, 0.96, -2.65),
  },
  {
    id: 'safari',
    num: '04',
    label: '狩猎宿营帐',
    short: '宿营帐',
    ico: 'safari',
    pos: new THREE.Vector3(3.05, 1.95, 3.85),
    target: new THREE.Vector3(7.05, 1.5, -0.95),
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

function createBlueHourSkyDome(scene) {
  const skyGeo = new THREE.SphereGeometry(86, 48, 28);
  const skyUniforms = { uTime: { value: 0 } };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0; float a = 0.52;
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p = p * 2.04 + vec2(1.7, 9.2);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);

        // Deep layered alpine blue-hour sky
        vec3 zenith = vec3(0.016, 0.036, 0.098);
        vec3 upperSky = vec3(0.036, 0.075, 0.175);
        vec3 midSky = vec3(0.068, 0.125, 0.255);
        vec3 horizon = vec3(0.105, 0.162, 0.278);

        vec3 col = mix(horizon, midSky, smoothstep(0.0, 0.22, h));
        col = mix(col, upperSky, smoothstep(0.18, 0.52, h));
        col = mix(col, zenith, smoothstep(0.45, 0.92, h));

        // Moon direction & soft silvery-cobalt lunar halo behind the mountain ridge
        vec3 moonDir = normalize(vec3(0.24, 0.28, -0.93));
        float mDot = max(dot(d, moonDir), 0.0);
        float moonHalo = pow(mDot, 6.0) * 0.42 + pow(mDot, 28.0) * 0.28 + pow(mDot, 160.0) * 0.35;
        col += vec3(0.32, 0.48, 0.78) * moonHalo;

        // Multi-layered drifting twilight clouds with silver-blue rim lighting
        vec2 uvFar = d.xz / (h + 0.24) * 1.15 + vec2(uTime * 0.006, uTime * 0.003);
        vec2 uvNear = d.xz / (h + 0.34) * 2.15 - vec2(uTime * 0.010, -uTime * 0.004);
        float cBase = fbm(uvFar);
        float cDetail = fbm(uvNear + vec2(cBase * 0.65, -cBase * 0.4));
        float cloudMask = smoothstep(0.40, 0.78, cBase * 0.62 + cDetail * 0.38);
        float cloudEdge = smoothstep(0.35, 0.70, cDetail) * (0.45 + 0.85 * pow(mDot, 3.0));
        vec3 cloudShadow = vec3(0.028, 0.056, 0.132);
        vec3 cloudLit = vec3(0.22, 0.33, 0.54);
        vec3 cloudCol = mix(cloudShadow, cloudLit, clamp(cloudEdge, 0.0, 1.0));
        col = mix(col, cloudCol, cloudMask * smoothstep(0.02, 0.28, h) * 0.64);

        // Crisp multi-scale starfield peeking through cloud breaks
        vec2 starGrid1 = floor((d.xz / (h + 0.16)) * 135.0);
        float s1 = hash(starGrid1);
        float mask1 = smoothstep(0.9945, 0.9996, s1) * smoothstep(0.14, 0.55, h) * (1.0 - cloudMask * 0.85);
        float tw1 = 0.68 + 0.32 * sin(uTime * 2.1 + s1 * 90.0);

        vec2 starGrid2 = floor((d.xz / (h + 0.22)) * 220.0);
        float s2 = hash(starGrid2 + 17.3);
        float mask2 = smoothstep(0.9965, 0.9998, s2) * smoothstep(0.22, 0.68, h) * (1.0 - cloudMask * 0.9);
        float tw2 = 0.72 + 0.28 * cos(uTime * 1.6 + s2 * 70.0);
        col += vec3(0.84, 0.91, 1.0) * (mask1 * tw1 * 0.95 + mask2 * tw2 * 0.55);

        // Soft misty blue-grey valley veil near horizon so mountains & mist blend seamlessly
        float valleyHaze = exp(-h * 11.0);
        col = mix(col, vec3(0.088, 0.135, 0.235), valleyHaze * 0.58);

        // Subtle warm camp bounce very low at the horizon
        float warmBounce = exp(-h * 14.0) * 0.06;
        col += vec3(0.55, 0.34, 0.15) * warmBounce;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  scene.add(sky);
  return skyUniforms;
}

// 360-degree multi-layered distant mountain ridges & evergreen treeline silhouette rings
function addHorizonMountainRings(scene) {
  const rings = [
    {
      radius: 66,
      height: 28,
      yCenter: 10.5,
      baseY: 0.24,
      amp: 0.30,
      freq: 5.0,
      treeFreq: 0.0,
      seed: 1.7,
      topCol: new THREE.Color(0x0c1730),
      botCol: new THREE.Color(0x162646),
      alpha: 0.96,
    },
    {
      radius: 49,
      height: 21,
      yCenter: 7.6,
      baseY: 0.28,
      amp: 0.24,
      freq: 8.0,
      treeFreq: 86.0,
      seed: 4.3,
      topCol: new THREE.Color(0x081122),
      botCol: new THREE.Color(0x12213b),
      alpha: 0.97,
    },
    {
      radius: 33,
      height: 14.5,
      yCenter: 5.2,
      baseY: 0.32,
      amp: 0.18,
      freq: 11.0,
      treeFreq: 138.0,
      seed: 8.9,
      topCol: new THREE.Color(0x050c17),
      botCol: new THREE.Color(0x0c182a),
      alpha: 0.98,
    },
  ];

  rings.forEach((cfg) => {
    const geo = new THREE.CylinderGeometry(cfg.radius, cfg.radius, cfg.height, 112, 1, true);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uBaseY: { value: cfg.baseY },
        uAmp: { value: cfg.amp },
        uFreq: { value: cfg.freq },
        uTreeFreq: { value: cfg.treeFreq },
        uSeed: { value: cfg.seed },
        uTopCol: { value: cfg.topCol },
        uBotCol: { value: cfg.botCol },
        uAlpha: { value: cfg.alpha },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uBaseY;
        uniform float uAmp;
        uniform float uFreq;
        uniform float uTreeFreq;
        uniform float uSeed;
        uniform vec3 uTopCol;
        uniform vec3 uBotCol;
        uniform float uAlpha;
        varying vec2 vUv;

        void main() {
          float a = vUv.x * 6.28318530718;
          // Undulating mountain / hill ridge profile
          float ridge =
            sin(a * uFreq + uSeed) * 0.45 +
            sin(a * (uFreq * 2.0) - uSeed * 1.3) * 0.28 +
            cos(a * (uFreq * 3.0) + uSeed * 2.1) * 0.16 +
            sin(a * (uFreq * 5.0) + uSeed * 0.7) * 0.11;
          float h = uBaseY + ridge * uAmp;

          // Fine spruce/pine crown sawtooth on mid & near treeline rings
          if (uTreeFreq > 0.5) {
            float spires =
              abs(sin(a * uTreeFreq + uSeed * 3.1)) * 0.055 +
              abs(cos(a * (uTreeFreq * 0.5) - uSeed)) * 0.042 +
              sin(a * (uTreeFreq * 1.5) + uSeed * 5.0) * 0.022;
            h += spires;
          }

          float mask = 1.0 - smoothstep(h - 0.015, h + 0.012, vUv.y);
          if (mask < 0.01) discard;

          // Atmospheric perspective: misty blue-slate near base, deeper indigo near ridge crest
          float grad = clamp(vUv.y / max(0.05, h), 0.0, 1.0);
          vec3 col = mix(uBotCol, uTopCol, smoothstep(0.05, 0.92, grad));
          // Subtle cool moonlit rim along upper ridge edge
          float rim = smoothstep(h - 0.06, h, vUv.y) * 0.16;
          col += vec3(0.16, 0.28, 0.48) * rim;

          gl_FragColor = vec4(col, mask * uAlpha);
        }
      `,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = cfg.yCenter;
    scene.add(mesh);
  });
}

// Forest undergrowth: lush woodland shrubs, fern fans, mossy boulders & subtle distant forest ground lights
function addForestUndergrowth(scene, rand, glowTex) {
  const group = new THREE.Group();
  const shrubMatDark = new THREE.MeshStandardMaterial({ color: 0x102218, roughness: 0.94 });
  const shrubMatMid = new THREE.MeshStandardMaterial({ color: 0x193122, roughness: 0.91 });
  const fernMat = new THREE.MeshStandardMaterial({
    color: 0x203b25,
    roughness: 0.86,
    side: THREE.DoubleSide,
  });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x283238, roughness: 0.92 });
  const mossCapMat = new THREE.MeshStandardMaterial({ color: 0x233824, roughness: 0.95 });

  // Woodland shrub clusters hugging the forest base & lawn perimeter
  const shrubGeo = new THREE.DodecahedronGeometry(0.65, 1);
  const shrubArc = [
    [-12.5, -5.8, 1.25], [-10.2, -7.2, 1.35], [-7.8, -7.8, 1.20], [-5.2, -8.0, 1.30],
    [-2.4, -8.2, 1.25], [0.5, -8.4, 1.35], [3.4, -8.0, 1.25], [6.2, -7.6, 1.30],
    [9.2, -6.8, 1.25], [11.6, -5.4, 1.20], [12.4, -2.5, 1.15], [12.2, 0.8, 1.05],
    [-12.8, -2.2, 1.20], [-12.2, 1.4, 1.05], [-8.8, -6.6, 0.95], [-6.2, -6.8, 0.90],
    [4.6, -6.6, 0.95], [8.0, -5.8, 1.0], [10.6, -4.0, 0.95], [-11.2, -4.2, 1.0],
  ];
  shrubArc.forEach(([sx, sz, sc]) => {
    const cluster = new THREE.Group();
    const puffs = 3 + Math.floor(rand() * 3);
    for (let i = 0; i < puffs; i++) {
      const m = new THREE.Mesh(shrubGeo, i % 2 === 0 ? shrubMatDark : shrubMatMid);
      m.position.set((rand() - 0.5) * 1.15 * sc, (0.28 + rand() * 0.25) * sc, (rand() - 0.5) * 1.05 * sc);
      m.scale.set(
        (0.78 + rand() * 0.55) * sc,
        (0.55 + rand() * 0.42) * sc,
        (0.75 + rand() * 0.55) * sc
      );
      m.rotation.set(rand() * 0.5, rand() * Math.PI, rand() * 0.5);
      m.receiveShadow = true;
      cluster.add(m);
    }
    cluster.position.set(sx, 0, sz);
    group.add(cluster);
  });

  // Fern clusters along the deck edge & pine tree roots
  const frondGeo = new THREE.ConeGeometry(0.14, 0.95, 4);
  frondGeo.scale(1.0, 1.0, 0.16);
  frondGeo.translate(0, 0.48, 0);
  const fernSpots = [
    [-6.2, -3.6], [-6.8, -1.0], [-6.1, 1.8], [-4.8, -6.0], [-1.8, -6.4],
    [1.6, -6.3], [4.5, -5.8], [6.2, -4.5], [10.2, -2.0], [10.5, 1.2],
    [8.8, 2.2], [-8.2, -1.8], [-7.5, 2.8], [5.8, -5.2],
  ];
  fernSpots.forEach(([fx, fz]) => {
    const fern = new THREE.Group();
    const blades = 7 + Math.floor(rand() * 4);
    for (let b = 0; b < blades; b++) {
      const a = (b / blades) * Math.PI * 2 + rand() * 0.3;
      const f = new THREE.Mesh(frondGeo, fernMat);
      f.rotation.y = a;
      f.rotation.z = 0.65 + rand() * 0.42;
      const sc = 0.75 + rand() * 0.48;
      f.scale.setScalar(sc);
      fern.add(f);
    }
    fern.position.set(fx, 0.02, fz);
    group.add(fern);
  });

  // Moss-dusted woodland boulders along the lawn-forest margin
  const rockGeo = new THREE.DodecahedronGeometry(0.55, 1);
  const rockSpots = [
    [-6.6, -4.8, 1.15], [-7.8, 0.6, 0.88], [4.2, -6.2, 1.05],
    [10.8, -0.8, 1.18], [-10.4, 2.2, 0.92], [8.2, 2.8, 0.78],
  ];
  rockSpots.forEach(([rx, rz, sc]) => {
    const rock = new THREE.Mesh(rockGeo, rockMat);
    rock.position.set(rx, 0.16 * sc, rz);
    rock.scale.set(1.25 * sc, 0.62 * sc, 1.05 * sc);
    rock.rotation.set(rand() * 0.4, rand() * Math.PI, rand() * 0.4);
    rock.receiveShadow = true;
    group.add(rock);
    const moss = new THREE.Mesh(rockGeo, mossCapMat);
    moss.position.set(rx, 0.24 * sc, rz);
    moss.scale.set(1.12 * sc, 0.38 * sc, 0.92 * sc);
    moss.rotation.copy(rock.rotation);
    group.add(moss);
  });

  // 4 subtle, restrained warm-amber woodland ground lanterns for deep background depth
  const bollardPostMat = new THREE.MeshStandardMaterial({ color: 0x1e1d1c, roughness: 0.65, metalness: 0.6 });
  const bollardGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd58a });
  const forestLights = [
    [-8.6, -6.4],
    [-3.2, -7.8],
    [4.4, -7.2],
    [10.6, -4.2],
  ];
  forestLights.forEach(([lx, lz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.52, 7), bollardPostMat);
    post.position.set(lx, 0.26, lz);
    group.add(post);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.08, 8), bollardPostMat);
    cap.position.set(lx, 0.54, lz);
    group.add(cap);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), bollardGlowMat);
    bulb.position.set(lx, 0.47, lz);
    group.add(bulb);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffc46b,
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.position.set(lx, 0.47, lz);
    halo.scale.set(0.85, 0.85, 1);
    group.add(halo);
    const pt = new THREE.PointLight(0xffb860, 2.8, 4.8, 1.8);
    pt.position.set(lx, 0.55, lz);
    group.add(pt);
  });

  scene.add(group);
}

// Interior warm micro fairy lights draped inside the giant tipi's doorway arch & inner poles
function addTipiInteriorFairyLights(scene, glowTex) {
  const wireMat = new THREE.LineBasicMaterial({ color: 0x3b2c1d, transparent: true, opacity: 0.55 });
  const bulbGeo = new THREE.SphereGeometry(0.024, 8, 8);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe8b0 });
  const fairyBulbs = [];

  const garlands = [
    // Arch across the open front doorway of the tipi
    {
      from: new THREE.Vector3(-2.12, DECK_TOP_Y + 0.95, -0.78),
      mid: new THREE.Vector3(-0.42, DECK_TOP_Y + 2.85, -0.92),
      to: new THREE.Vector3(1.25, DECK_TOP_Y + 0.95, -0.62),
      count: 15,
    },
    // Inner warm canopy swag above the cozy bed headboard
    {
      from: new THREE.Vector3(-1.82, DECK_TOP_Y + 1.55, -2.05),
      mid: new THREE.Vector3(-0.48, DECK_TOP_Y + 2.38, -3.55),
      to: new THREE.Vector3(1.05, DECK_TOP_Y + 1.52, -1.92),
      count: 14,
    },
    // Left inner pole drape framing the bed
    {
      from: new THREE.Vector3(-2.05, DECK_TOP_Y + 1.08, -1.35),
      mid: new THREE.Vector3(-1.25, DECK_TOP_Y + 2.65, -2.25),
      to: new THREE.Vector3(-0.45, DECK_TOP_Y + 3.85, -2.55),
      count: 10,
    },
  ];

  garlands.forEach(({ from, mid, to, count }, gIdx) => {
    const curve = new THREE.QuadraticBezierCurve3(from, mid, to);
    const pts = curve.getPoints(28);
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat));

    for (let i = 1; i < count; i++) {
      const p = curve.getPoint(i / count);
      const bulb = new THREE.Mesh(bulbGeo, bulbMat);
      bulb.position.copy(p);
      scene.add(bulb);

      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: 0xffc872,
          transparent: true,
          opacity: 0.52,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo.position.copy(p);
      halo.scale.set(0.28, 0.28, 1);
      scene.add(halo);
      fairyBulbs.push({ halo, phase: gIdx * 2.1 + i * 0.65 });
    }
  });

  return fairyBulbs;
}

function createReflectiveLawnPuddles(scene, isMobile = false) {
  // Refined rain puddles on the manicured emerald lawn in front of the cedar decks
  const puddleGeo = new THREE.PlaneGeometry(22, 16);
  const customShader = {
    name: 'GlampingPuddleReflectorShader',
    uniforms: {
      color: { value: new THREE.Color(0xb8cbe0) },
      tDiffuse: { value: null },
      textureMatrix: { value: new THREE.Matrix4() },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform mat4 textureMatrix;
      varying vec4 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = textureMatrix * vec4(position, 1.0);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform sampler2D tDiffuse;
      uniform float uTime;
      varying vec4 vUv;
      varying vec3 vWorldPos;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float puddleBlob(vec2 p, vec2 c, vec2 rad) {
        vec2 d = (p - c) / rad;
        float n = (noise(p * 1.1 + c) - 0.5) * 0.36;
        return 1.0 - smoothstep(0.55, 1.0, length(d) + n);
      }

      float rainRing(vec2 p, vec2 center, float speed, float offset) {
        float phase = fract(uTime * speed + offset);
        float dist = length(p - center);
        float radius = phase * 0.85;
        float ring = exp(-pow((dist - radius) * 26.0, 2.0));
        return ring * (1.0 - phase) * smoothstep(0.0, 0.12, phase);
      }

      void main() {
        vec2 p = vWorldPos.xz;

        // Strictly on the front lawn (z > 3.2) and side lawn margins so decks stay dry
        float m = 0.0;
        m = max(m, puddleBlob(p, vec2(-2.35, 5.15), vec2(2.65, 1.55)));
        m = max(m, puddleBlob(p, vec2(2.95, 4.75), vec2(2.35, 1.45)));
        m = max(m, puddleBlob(p, vec2(0.25, 6.65), vec2(2.1, 1.15)));
        m = max(m, puddleBlob(p, vec2(-6.35, 2.45), vec2(1.55, 1.15)));
        if (m < 0.03) discard;

        float rip = 0.0;
        rip += rainRing(p, vec2(-2.5, 5.2), 0.52, 0.10);
        rip += rainRing(p, vec2(-1.8, 4.8), 0.60, 0.56);
        rip += rainRing(p, vec2(2.8, 4.8), 0.55, 0.28);
        rip += rainRing(p, vec2(3.4, 4.4), 0.64, 0.72);
        rip += rainRing(p, vec2(0.3, 6.6), 0.48, 0.41);

        vec4 uv = vUv;
        float waveX = sin(p.x * 5.0 + uTime * 1.4) * 0.008 + rip * 0.032;
        float waveY = cos(p.y * 5.4 - uTime * 1.2) * 0.008 + rip * 0.032;
        uv.x += waveX * uv.w;
        uv.y += waveY * uv.w;

        vec3 refl = texture2DProj(tDiffuse, uv).rgb;
        vec3 deepWater = vec3(0.035, 0.065, 0.105);
        vec3 finalCol = mix(deepWater, refl * color * 1.12, 0.80);
        finalCol += vec3(0.92, 0.86, 0.74) * rip * 0.15;

        float alpha = smoothstep(0.03, 0.42, m) * 0.84;
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
  };

  const texSize = isMobile ? 512 : 512;
  const reflector = new Reflector(puddleGeo, {
    clipBias: 0.004,
    textureWidth: texSize,
    textureHeight: texSize,
    color: 0xb8cbe0,
    shader: customShader,
  });
  reflector.rotation.x = -Math.PI / 2;
  reflector.position.set(0, 0.014, 2.2);
  reflector.material.transparent = true;
  reflector.material.depthWrite = false;
  scene.add(reflector);
  return reflector;
}

function makeSoftGlowTex(innerHex, midHex) {
  return makeCanvasTex(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    g.addColorStop(0, innerHex);
    g.addColorStop(0.32, midHex);
    g.addColorStop(1, 'rgba(255,175,80,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

function createCedarDeckTexture(repeatX, repeatY) {
  return makeCanvasTex(512, 512, (ctx, w, h) => {
    // Rich warm honey-cedar planks (Ref 2 & Ref 3 raised deck!)
    ctx.fillStyle = '#6c4d34';
    ctx.fillRect(0, 0, w, h);
    const rand = mulberry32(404);
    const planks = 8;
    const ph = h / planks;
    for (let i = 0; i < planks; i++) {
      const y = i * ph;
      const tone = Math.floor((rand() - 0.5) * 26);
      ctx.fillStyle = `rgb(${126 + tone}, ${92 + Math.floor(tone * 0.72)}, ${62 + Math.floor(tone * 0.5)})`;
      ctx.fillRect(0, y + 2, w, ph - 3);
      // Subtle wood grain fibers
      for (let g = 0; g < 18; g++) {
        const gy = y + 3 + rand() * (ph - 6);
        ctx.fillStyle = rand() > 0.5 ? 'rgba(62,38,20,0.16)' : 'rgba(210,168,120,0.11)';
        ctx.fillRect(0, gy, w, 1 + rand() * 1.5);
      }
      // Plank seam gap
      ctx.fillStyle = 'rgba(24,14,8,0.78)';
      ctx.fillRect(0, y, w, 2.5);
      // Staggered butt joint
      const jx = Math.floor(((i * 0.37 + 0.19) % 1) * w);
      ctx.fillRect(jx, y, 2.2, ph);
    }
  }, [repeatX, repeatY]);
}

function createPersianRugTexture() {
  return makeCanvasTex(512, 340, (ctx, w, h) => {
    // Warm crimson-terracotta & cream old-money Persian kilim rug (Ref 3)
    ctx.fillStyle = '#6f261e';
    ctx.fillRect(0, 0, w, h);
    // Outer cream & navy borders
    ctx.strokeStyle = '#d8c5a3';
    ctx.lineWidth = 14;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.strokeStyle = '#243044';
    ctx.lineWidth = 6;
    ctx.strokeRect(28, 28, w - 56, h - 56);
    ctx.strokeStyle = '#c5924c';
    ctx.lineWidth = 3;
    ctx.strokeRect(38, 38, w - 76, h - 76);

    // Repeating diamond kilim medallions
    ctx.fillStyle = '#d9c49d';
    for (let x = 96; x <= w - 96; x += 106) {
      ctx.beginPath();
      ctx.moveTo(x, h / 2 - 44);
      ctx.lineTo(x + 42, h / 2);
      ctx.lineTo(x, h / 2 + 44);
      ctx.lineTo(x - 42, h / 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2b384c';
      ctx.beginPath();
      ctx.moveTo(x, h / 2 - 22);
      ctx.lineTo(x + 20, h / 2);
      ctx.lineTo(x, h / 2 + 22);
      ctx.lineTo(x - 20, h / 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#c68d43';
      ctx.fillRect(x - 6, h / 2 - 6, 12, 12);
      ctx.fillStyle = '#d9c49d';
    }
    // Subtle woven texture grain
    const rand = mulberry32(991);
    for (let i = 0; i < 4200; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,240,210,0.06)' : 'rgba(20,10,8,0.08)';
      ctx.fillRect(rand() * w, rand() * h, 2, 1);
    }
  });
}

function createSisalRugTexture() {
  return makeCanvasTex(512, 340, (ctx, w, h) => {
    // Black-bordered woven natural sisal rug (direct tribute to Ref 2!)
    ctx.fillStyle = '#1b1a19';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#cab794';
    ctx.fillRect(24, 24, w - 48, h - 48);
    // Fine woven basket weave lines
    for (let y = 26; y < h - 26; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(130,106,74,0.22)' : 'rgba(245,234,210,0.16)';
      ctx.fillRect(26, y, w - 52, 2);
    }
    for (let x = 26; x < w - 26; x += 6) {
      ctx.fillStyle = 'rgba(115,92,62,0.13)';
      ctx.fillRect(x, 26, 2, h - 52);
    }
  });
}

function buildRaisedDeck(scene, { x, z, width, depth, rotY = 0, stepWidth = 5.6, deckTex }) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  const deckMat = new THREE.MeshStandardMaterial({
    map: deckTex,
    roughness: 0.72,
    metalness: 0.04,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x3b2a1d,
    roughness: 0.85,
    metalness: 0.05,
  });

  // Main deck slab (top at y = DECK_TOP_Y = 0.24)
  const slab = new THREE.Mesh(new THREE.BoxGeometry(width, DECK_TOP_Y, depth), [
    trimMat, trimMat, deckMat, trimMat, trimMat, trimMat,
  ]);
  slab.position.y = DECK_TOP_Y / 2;
  slab.receiveShadow = true;
  slab.castShadow = true;
  g.add(slab);

  // Front wide cedar step (half height, inviting entrance)
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(stepWidth, 0.12, 0.58), deckMat);
  step1.position.set(0, 0.06, depth / 2 + 0.29);
  step1.receiveShadow = true;
  step1.castShadow = true;
  g.add(step1);

  scene.add(g);
  return g;
}

function buildWroughtIronLanternStand(scene, x, y, z, glowTex) {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x18181a,
    roughness: 0.42,
    metalness: 0.78,
  });
  const glassMat = new THREE.MeshBasicMaterial({
    color: 0xffd58b,
  });

  // Tripod base + vertical pole
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 1.88, 8), ironMat);
  pole.position.y = 0.94;
  pole.castShadow = true;
  g.add(pole);

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.42, 6), ironMat);
    leg.position.set(Math.cos(a) * 0.14, 0.16, Math.sin(a) * 0.14);
    leg.rotation.z = -Math.cos(a) * 0.62;
    leg.rotation.x = Math.sin(a) * 0.62;
    g.add(leg);
  }

  // Two hanging lanterns at staggered heights (Ref 2!)
  const arms = [
    { h: 1.78, dx: 0.24, dz: 0.0, size: 0.11 },
    { h: 1.38, dx: -0.20, dz: 0.08, size: 0.095 },
  ];
  arms.forEach(({ h, dx, dz, size }) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(dx) * 1.15, 0.02, 0.02), ironMat);
    arm.position.set(dx * 0.5, h, dz * 0.5);
    g.add(arm);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(size * 1.2, size * 0.85, 6), ironMat);
    cap.position.set(dx, h - 0.10, dz);
    g.add(cap);

    const body = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.78, size * 0.7, size * 1.85, 6), glassMat);
    body.position.set(dx, h - 0.23, dz);
    g.add(body);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.9, size * 0.95, 0.03, 6), ironMat);
    base.position.set(dx, h - 0.34, dz);
    g.add(base);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffc66e,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.position.set(dx, h - 0.23, dz);
    halo.scale.set(0.82, 0.82, 1);
    g.add(halo);
  });

  const pt = new THREE.PointLight(0xffbe66, 7.5, 6.2, 1.7);
  pt.position.set(0.05, 1.5, 0.05);
  g.add(pt);

  scene.add(g);
  return { group: g, light: pt };
}

function addEdisonStringLights(scene, spans, glowTex) {
  const cableMat = new THREE.MeshBasicMaterial({ color: 0x1a1714 });
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe2a4 });
  const bulbGeo = new THREE.SphereGeometry(0.042, 8, 8);
  const bulbs = [];

  spans.forEach(({ from, to, sag = 0.65, count = 9, withLight = false }) => {
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const p = new THREE.Vector3().lerpVectors(from, to, t);
      p.y -= Math.sin(t * Math.PI) * sag;
      pts.push(p);
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.0085, 5, false), cableMat);
    scene.add(tube);

    for (let i = 1; i <= count; i++) {
      const t = i / (count + 1);
      const bp = curve.getPoint(t);
      const bulb = new THREE.Mesh(bulbGeo, bulbMat);
      bulb.position.set(bp.x, bp.y - 0.06, bp.z);
      scene.add(bulb);

      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: 0xffc86a,
          transparent: true,
          opacity: 0.52,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo.position.copy(bulb.position);
      halo.scale.set(0.48, 0.48, 1);
      scene.add(halo);
      bulbs.push({ halo, phase: i * 0.9 + from.x });
    }

    if (withLight) {
      const mid = curve.getPoint(0.5);
      const l = new THREE.PointLight(0xffc36d, 9.5, 10.5, 1.65);
      l.position.set(mid.x, mid.y - 0.25, mid.z);
      scene.add(l);
    }
  });

  return bulbs;
}

function buildDrapedBistroTable(scene, x, y, z, glowTex) {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  // Cream & warm-taupe checkered linen tablecloth (Ref 3)
  const clothTex = makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#e7dcc8';
    ctx.fillRect(0, 0, w, h);
    const step = 32;
    for (let r = 0; r < h / step; r++) {
      for (let c = 0; c < w / step; c++) {
        if ((r + c) % 2 === 0) {
          ctx.fillStyle = 'rgba(138, 102, 68, 0.34)';
          ctx.fillRect(c * step, r * step, step, step);
        }
      }
    }
  }, [2, 2]);
  const clothMat = new THREE.MeshStandardMaterial({ map: clothTex, roughness: 0.88, metalness: 0.02 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.72 });

  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.62, 0.46, 18), clothMat);
  tableTop.position.y = 0.56;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  g.add(tableTop);

  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.22, 0.52, 10), woodMat);
  ped.position.y = 0.26;
  g.add(ped);

  // Glass hurricane candle lantern on top
  const candle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.16, 10),
    new THREE.MeshBasicMaterial({ color: 0xffd78c })
  );
  candle.position.set(0, 0.87, 0);
  g.add(candle);

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffc66e,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  halo.position.set(0, 0.90, 0);
  halo.scale.set(0.65, 0.65, 1);
  g.add(halo);

  scene.add(g);
}

function buildPillowBench(scene, x, y, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x4c3422, roughness: 0.74 });
  const plank = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.07, 0.46), woodMat);
  plank.position.y = 0.44;
  plank.castShadow = true;
  plank.receiveShadow = true;
  g.add(plank);

  [-0.62, 0.62].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.40), woodMat);
    leg.position.set(lx, 0.21, 0);
    leg.castShadow = true;
    g.add(leg);
  });

  // 3 plush warm throw pillows (cream, patterned terracotta, cognac — Ref 3!)
  const pillowColors = [0xe8dec9, 0xb85838, 0x8e4228];
  pillowColors.forEach((col, i) => {
    const pMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.9 });
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.36), pMat);
    pillow.position.set(-0.46 + i * 0.46, 0.56, 0);
    pillow.rotation.z = (i - 1) * 0.08;
    pillow.rotation.y = (i - 1) * 0.14;
    pillow.castShadow = true;
    g.add(pillow);
  });

  scene.add(g);
}

export function buildCampScene(scene, opts = {}) {
  const { isMobile = false, onProgress = null } = opts;
  const rand = mulberry32(20261229);
  const glowTex = makeSoftGlowTex('rgba(255,244,210,1)', 'rgba(255,188,92,0.52)');

  // Deep cobalt blue-hour forest mist (Ref 1 & Ref 2!)
  scene.background = new THREE.Color(0x0b1629);
  scene.fog = new THREE.FogExp2(0x0e1c33, 0.019);

  const skyUniforms = createBlueHourSkyDome(scene);

  // ==================== Lighting: Rich Cobalt Blue-Hour vs Golden Boutique Warmth ====================
  const hemi = new THREE.HemisphereLight(0x5d82c4, 0x2a241b, 1.05);
  scene.add(hemi);

  // Cool blue-hour twilight rim light from behind the pines
  const moonDir = new THREE.DirectionalLight(0x769ce0, 1.15);
  moonDir.position.set(-9, 17, -14);
  moonDir.castShadow = true;
  moonDir.shadow.mapSize.set(1024, 1024);
  moonDir.shadow.camera.near = 2;
  moonDir.shadow.camera.far = 42;
  moonDir.shadow.camera.left = -16;
  moonDir.shadow.camera.right = 16;
  moonDir.shadow.camera.top = 16;
  moonDir.shadow.camera.bottom = -16;
  moonDir.shadow.bias = -0.0005;
  scene.add(moonDir);

  // Soft front-fill so cream canvas & anime OCs always read with crisp editorial clarity
  const frontFill = new THREE.DirectionalLight(0xc2d4f0, 0.34);
  frontFill.position.set(6, 7, 14);
  scene.add(frontFill);

  // ==================== Manicured Rain-Wet Emerald Lawn + Flagstone Walkway ====================
  const lawnTex = makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#243a24';
    ctx.fillRect(0, 0, w, h);
    // Subtle luxury estate mowing bands
    for (let x = 0; x < w; x += 64) {
      ctx.fillStyle = (x / 64) % 2 === 0 ? 'rgba(56, 88, 48, 0.22)' : 'rgba(22, 38, 22, 0.18)';
      ctx.fillRect(x, 0, 64, h);
    }
    const r = mulberry32(77);
    for (let i = 0; i < 6500; i++) {
      const gx = r() * w;
      const gy = r() * h;
      const gTone = r();
      ctx.fillStyle = gTone > 0.65
        ? 'rgba(84, 122, 66, 0.26)'
        : gTone > 0.3
          ? 'rgba(46, 72, 38, 0.26)'
          : 'rgba(18, 30, 18, 0.32)';
      ctx.fillRect(gx, gy, 2, 3 + r() * 4);
    }
  }, [16, 16]);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(92, 92),
    new THREE.MeshStandardMaterial({
      map: lawnTex,
      roughness: 0.66,
      metalness: 0.04,
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Warm honed limestone flagstone stepping stones leading from lawn to decks
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8f8576, roughness: 0.62, metalness: 0.06 });
  const steppingCoords = [
    [-0.1, 3.45, 1.15, 0.72, 0.04],
    [0.05, 4.35, 1.05, 0.68, -0.06],
    [1.85, 3.15, 0.95, 0.62, 0.18],
    [3.45, 2.55, 1.02, 0.66, -0.14],
    [4.65, 1.85, 0.98, 0.64, -0.22],
    [-4.35, 2.55, 0.95, 0.64, 0.24],
    [-5.65, 1.65, 1.05, 0.66, 0.32],
  ];
  steppingCoords.forEach(([sx, sz, sw, sd, rot]) => {
    const stone = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.036, sd), stoneMat);
    stone.position.set(sx, 0.018, sz);
    stone.rotation.y = rot;
    stone.receiveShadow = true;
    scene.add(stone);
  });

  // Real-time reflective rain puddles on front manicured lawn
  const puddleReflector = createReflectiveLawnPuddles(scene, isMobile);

  // ==================== Raised Cedar Timber Decks + Woven Persian & Sisal Rugs ====================
  const mainDeckTex = createCedarDeckTexture(3, 3);
  const safariDeckTex = createCedarDeckTexture(2, 2);

  // 1. Main Central Pavilion Cedar Deck
  buildRaisedDeck(scene, {
    x: 0,
    z: -1.6,
    width: 10.8,
    depth: 7.6,
    rotY: 0,
    stepWidth: 6.4,
    deckTex: mainDeckTex,
  });

  // 2. Right-Wing Safari Suite Cedar Deck
  buildRaisedDeck(scene, {
    x: 7.1,
    z: -0.9,
    width: 5.5,
    depth: 5.1,
    rotY: -0.34,
    stepWidth: 3.8,
    deckTex: safariDeckTex,
  });

  // Persian crimson-gold woven rug in front of the Giant Tipi & Bar Lounge
  const persianRug = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 2.8),
    new THREE.MeshStandardMaterial({ map: createPersianRugTexture(), roughness: 0.92 })
  );
  persianRug.rotation.x = -Math.PI / 2;
  persianRug.position.set(-0.25, DECK_TOP_Y + 0.008, -0.35);
  persianRug.receiveShadow = true;
  scene.add(persianRug);

  // Warm vintage Persian / Bohemian rug lining the interior floor of the Giant Tipi
  const tipiInteriorRug = new THREE.Mesh(
    new THREE.PlaneGeometry(3.7, 3.1),
    new THREE.MeshStandardMaterial({ map: createPersianRugTexture(), roughness: 0.93 })
  );
  tipiInteriorRug.rotation.x = -Math.PI / 2;
  tipiInteriorRug.rotation.z = 0.08;
  tipiInteriorRug.position.set(-0.38, DECK_TOP_Y + 0.145, -2.62);
  tipiInteriorRug.receiveShadow = true;
  scene.add(tipiInteriorRug);

  // Black-bordered woven sisal rug on Safari Suite Deck (Ref 2!)
  const sisalRug = new THREE.Mesh(
    new THREE.PlaneGeometry(2.7, 1.9),
    new THREE.MeshStandardMaterial({ map: createSisalRugTexture(), roughness: 0.92 })
  );
  sisalRug.rotation.x = -Math.PI / 2;
  sisalRug.rotation.z = 0.34;
  sisalRug.position.set(6.55, DECK_TOP_Y + 0.008, 0.25);
  sisalRug.receiveShadow = true;
  scene.add(sisalRug);

  // Inset honed stone hearth pad beneath the luxury firepit on the front deck
  const hearthPad = new THREE.Mesh(
    new THREE.CylinderGeometry(1.18, 1.24, 0.04, 24),
    new THREE.MeshStandardMaterial({ color: 0x3b3732, roughness: 0.78 })
  );
  hearthPad.position.set(-0.2, DECK_TOP_Y + 0.02, 1.15);
  hearthPad.receiveShadow = true;
  scene.add(hearthPad);

  // ==================== Luxury Firepit Flames, Sparks & Practical Golden Lights ====================
  const firePos = new THREE.Vector3(-0.2, DECK_TOP_Y + 0.42, 1.15);
  const fireLight = new THREE.PointLight(0xff9438, 14.5, 13.5, 1.75);
  fireLight.position.set(firePos.x, firePos.y + 0.55, firePos.z);
  fireLight.castShadow = true;
  fireLight.shadow.mapSize.set(512, 512);
  fireLight.shadow.bias = -0.001;
  scene.add(fireLight);

  const flameTex = makeCanvasTex(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.64, 4, w * 0.5, h * 0.5, w * 0.46);
    g.addColorStop(0, 'rgba(255,252,226,1)');
    g.addColorStop(0.32, 'rgba(255,176,66,0.92)');
    g.addColorStop(0.68, 'rgba(222,78,24,0.46)');
    g.addColorStop(1, 'rgba(180,30,10,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

  const flames = [];
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: flameTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const baseScale = i === 0 ? 0.72 : 0.46 + i * 0.06;
    sp.scale.set(baseScale * 0.76, baseScale * 1.12, 1);
    sp.position.set(
      firePos.x + (i - 1.5) * 0.08,
      firePos.y + 0.16 + i * 0.04,
      firePos.z + (i % 2 === 0 ? 0.05 : -0.05)
    );
    scene.add(sp);
    flames.push({ mesh: sp, baseScale, phase: i * 1.15 });
  }

  // Rising golden firepit sparks
  const sparkCount = 38;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkMeta = [];
  for (let i = 0; i < sparkCount; i++) {
    sparkMeta.push({
      y: firePos.y + rand() * 2.6,
      speed: 0.48 + rand() * 0.72,
      radius: 0.06 + rand() * 0.28,
      angle: rand() * Math.PI * 2,
      swirl: (rand() - 0.5) * 1.5,
    });
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  scene.add(
    new THREE.Points(
      sparkGeo,
      new THREE.PointsMaterial({
        color: 0xffcf7a,
        size: 0.068,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
  );

  // Warm Boutique Hotel Interior Lights (Tipi Pavilion, Cozy Bed, Rattan Lamp, Espresso Bar, Safari Suite, Guest RV)
  const tipiCoreLight = new THREE.PointLight(0xffa64a, 6.5, 11.5, 1.85);
  tipiCoreLight.position.set(-0.38, 2.55, -2.35);
  scene.add(tipiCoreLight);

  const tipiBedGlow = new THREE.PointLight(0xffb562, 3.2, 5.2, 2.0);
  tipiBedGlow.position.set(-0.48, 1.48, -2.42);
  scene.add(tipiBedGlow);

  const tipiLampLight = new THREE.PointLight(0xffbe6b, 3.8, 4.6, 2.0);
  tipiLampLight.position.set(0.92, 1.38, -2.08);
  scene.add(tipiLampLight);

  const tipiFrontGlow = new THREE.PointLight(0xffad52, 3.5, 7.5, 1.95);
  tipiFrontGlow.position.set(0.22, 1.68, -0.68);
  scene.add(tipiFrontGlow);

  const barAccentLight = new THREE.PointLight(0xffbe68, 6.5, 7.0, 1.8);
  barAccentLight.position.set(1.65, 1.95, -1.25);
  scene.add(barAccentLight);

  const safariCoreLight = new THREE.PointLight(0xffa84c, 9.0, 10.5, 1.75);
  safariCoreLight.position.set(7.05, 2.05, -0.95);
  scene.add(safariCoreLight);

  const rvWarmGlow = new THREE.PointLight(0xffa952, 10, 8.5, 1.6);
  rvWarmGlow.position.set(-8.2, 1.85, -2.4);
  scene.add(rvWarmGlow);

  // ==================== Bespoke Luxury Fixtures: Wrought-Iron Lanterns, Bistro Table, Pillow Bench, Edison String Lights ====================
  const ironLanterns = [
    buildWroughtIronLanternStand(scene, 4.95, DECK_TOP_Y, 0.85, glowTex),   // Safari Suite entrance (Ref 2!)
    buildWroughtIronLanternStand(scene, -4.75, DECK_TOP_Y, 1.85, glowTex),  // Left main deck corner
    buildWroughtIronLanternStand(scene, 4.65, DECK_TOP_Y, 1.75, glowTex),   // Right main deck corner
  ];

  // Draped linen bistro table with candle on left deck lounge
  buildDrapedBistroTable(scene, -3.15, DECK_TOP_Y, -0.65, glowTex);
  // Warm throw-pillow wooden bench near Safari Suite deck (Ref 3!)
  buildPillowBench(scene, 5.55, DECK_TOP_Y, 1.35, -0.34);

  // Wooden string-light support posts at outer deck/lawn corners
  const postMat = new THREE.MeshStandardMaterial({ color: 0x3f2d1e, roughness: 0.84 });
  [
    [-5.15, 2.05, 3.25],
    [4.85, -1.65, 3.65],
    [-7.35, 1.65, 3.35],
    [10.25, -2.25, 3.65],
  ].forEach(([px, pz, ph]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.072, ph, 8), postMat);
    post.position.set(px, ph / 2, pz);
    post.castShadow = true;
    scene.add(post);
  });

  // Sweeping Catenary Edison Festoon String Lights (Ref 1 & Ref 3!)
  const stringBulbs = addEdisonStringLights(
    scene,
    [
      {
        from: new THREE.Vector3(-2.35, 4.15, -2.1),
        to: new THREE.Vector3(-7.35, 3.25, 1.65),
        sag: 0.68,
        count: 9,
        withLight: true,
      },
      {
        from: new THREE.Vector3(2.15, 4.15, -2.1),
        to: new THREE.Vector3(6.85, 3.85, -0.65),
        sag: 0.62,
        count: 9,
        withLight: true,
      },
      {
        from: new THREE.Vector3(-5.15, 3.18, 2.05),
        to: new THREE.Vector3(4.85, 3.55, -1.65),
        sag: 0.58,
        count: 11,
        withLight: true,
      },
      {
        from: new THREE.Vector3(8.55, 3.45, 0.55),
        to: new THREE.Vector3(10.25, 3.55, -2.25),
        sag: 0.42,
        count: 6,
        withLight: false,
      },
    ],
    glowTex
  );

  // Interior micro fairy lights inside the Giant Tipi + 360-degree mountain rings + forest undergrowth
  const tipiFairyBulbs = addTipiInteriorFairyLights(scene, glowTex);
  addHorizonMountainRings(scene);
  addForestUndergrowth(scene, rand, glowTex);

  // ==================== Load 10 Standard PBR GLB Models (Priority-Batched + Auto-Retry) ====================
  const gltfLoader = new GLTFLoader();

  async function loadGlbWithRetry(url, retries = 2) {
    let lastErr;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await new Promise((resolve, reject) => {
          gltfLoader.load(url, (gltf) => resolve(gltf.scene), undefined, reject);
        });
      } catch (err) {
        lastErr = err;
        if (attempt < retries) {
          console.warn(`[CampScene] Retry ${attempt + 1}/${retries} for ${url}`, err);
          await new Promise((r) => setTimeout(r, 450 * (attempt + 1)));
        }
      }
    }
    throw lastErr;
  }

  function normalizeModel(root, targetHeight, opts = {}) {
    const {
      roughnessBoost = 0,
      metalnessScale = 1,
      castShadow = true,
      receiveShadow = true,
      emissiveHex = 0x000000,
      emissiveIntensity = 0,
    } = opts;
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const s = targetHeight / Math.max(0.001, size.y);
    root.scale.setScalar(s);
    root.position.set(-center.x * s, -box.min.y * s, -center.z * s);
    root.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = castShadow;
        obj.receiveShadow = receiveShadow;
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (typeof m.roughness === 'number') {
              m.roughness = Math.min(1, Math.max(0.08, m.roughness + roughnessBoost));
            }
            if (typeof m.metalness === 'number') {
              m.metalness = Math.min(1, m.metalness * metalnessScale);
            }
            if (emissiveIntensity > 0 && m.emissive) {
              m.emissive.setHex(emissiveHex);
              m.emissiveIntensity = emissiveIntensity;
            }
          });
        }
      }
    });
    const wrapper = new THREE.Group();
    wrapper.add(root);
    return wrapper;
  }

  function placeAsset(proto, { x, y = 0, z, rotY = 0, scale = 1 }) {
    const inst = proto.clone(true);
    inst.position.set(x, y, z);
    inst.rotation.y = rotY;
    inst.scale.setScalar(scale);
    scene.add(inst);
    return inst;
  }

  // Priority 1: Core hero structures & interior (mounted immediately as each arrives)
  const priorityTasks = [
    {
      key: 'glamping_tipi',
      url: './assets/models/glamping_tipi.glb',
      mount: (raw) => {
        const tipi = normalizeModel(raw, 6.25, {
          roughnessBoost: 0.08,
          emissiveHex: 0x4a290e,
          emissiveIntensity: 0.06,
        });
        placeAsset(tipi, { x: -0.45, y: DECK_TOP_Y, z: -2.65, rotY: 0.08 });
      },
    },
    {
      key: 'luxury_firepit',
      url: './assets/models/luxury_firepit.glb',
      mount: (raw) => {
        const firepit = normalizeModel(raw, 0.72, {
          roughnessBoost: 0.04,
          emissiveHex: 0x3b1806,
          emissiveIntensity: 0.22,
        });
        placeAsset(firepit, { x: -0.2, y: DECK_TOP_Y + 0.03, z: 1.15, rotY: 0.2 });
      },
    },
    {
      key: 'glamping_safari_tent',
      url: './assets/models/glamping_safari_tent.glb',
      mount: (raw) => {
        const safari = normalizeModel(raw, 4.35, {
          roughnessBoost: 0.06,
          emissiveHex: 0x4a290e,
          emissiveIntensity: 0.07,
        });
        placeAsset(safari, { x: 7.25, y: DECK_TOP_Y, z: -1.15, rotY: -0.34 });
      },
    },
    {
      key: 'tipi_cozy_bed',
      url: './assets/models/tipi_cozy_bed.glb',
      mount: (raw) => {
        const cozyBed = normalizeModel(raw, 1.08, {
          roughnessBoost: 0.08,
          emissiveHex: 0x3a200a,
          emissiveIntensity: 0.03,
        });
        placeAsset(cozyBed, { x: -0.68, y: DECK_TOP_Y + 0.15, z: -2.85, rotY: 0.24 });
      },
    },
    {
      key: 'tipi_cozy_nook',
      url: './assets/models/tipi_cozy_nook.glb',
      mount: (raw) => {
        const cozyNook = normalizeModel(raw, 1.28, {
          roughnessBoost: 0.04,
          emissiveHex: 0x4a2a0c,
          emissiveIntensity: 0.06,
        });
        placeAsset(cozyNook, { x: 0.88, y: DECK_TOP_Y + 0.15, z: -2.18, rotY: -0.45 });
      },
    },
  ];

  // Priority 2: Furnishings, greenery, forest & guest RV
  const secondaryTasks = [
    {
      key: 'glamping_bar_lounge',
      url: './assets/models/glamping_bar_lounge.glb',
      mount: (raw) => {
        const bar = normalizeModel(raw, 1.52, {
          roughnessBoost: 0.02,
          emissiveHex: 0x2b1908,
          emissiveIntensity: 0.14,
        });
        placeAsset(bar, { x: 2.65, y: DECK_TOP_Y, z: -1.25, rotY: -0.34 });
      },
    },
    {
      key: 'director_chair',
      url: './assets/models/director_chair.glb',
      mount: (raw) => {
        const chairProto = normalizeModel(raw, 0.96, {
          roughnessBoost: 0.06,
          emissiveHex: 0x2c1e10,
          emissiveIntensity: 0.10,
        });
        [
          { x: -1.95, y: DECK_TOP_Y, z: 0.95, rotY: 1.25 },
          { x: 1.65, y: DECK_TOP_Y, z: 1.05, rotY: -1.25 },
          { x: -3.75, y: DECK_TOP_Y, z: -0.45, rotY: 1.15 },
          { x: -2.45, y: DECK_TOP_Y, z: -1.15, rotY: -0.65 },
          { x: 5.55, y: DECK_TOP_Y, z: 0.15, rotY: -0.95 },
        ].forEach((c) => placeAsset(chairProto, c));
      },
    },
    {
      key: 'potted_palm',
      url: './assets/models/potted_palm.glb',
      mount: (raw) => {
        const palmProto = normalizeModel(raw, 1.95, {
          roughnessBoost: 0.04,
          emissiveHex: 0x162412,
          emissiveIntensity: 0.10,
        });
        [
          { x: -3.85, y: DECK_TOP_Y, z: -2.35, rotY: 0.4, scale: 1.08 },
          { x: 3.55, y: DECK_TOP_Y, z: -2.05, rotY: 1.9, scale: 1.02 },
          { x: -4.85, y: DECK_TOP_Y, z: 0.95, rotY: 2.7, scale: 0.92 },
          { x: 4.35, y: DECK_TOP_Y, z: 0.95, rotY: 0.9, scale: 0.95 },
          { x: 4.95, y: DECK_TOP_Y, z: -1.95, rotY: 3.6, scale: 1.05 },
          { x: 9.05, y: DECK_TOP_Y, z: 0.55, rotY: 1.2, scale: 0.96 },
        ].forEach((p) => placeAsset(palmProto, p));
      },
    },
    {
      key: 'pine_tree',
      url: './assets/models/pine_tree.glb',
      mount: (raw) => {
        const pineProto = normalizeModel(raw, 9.2, {
          roughnessBoost: 0.12,
          castShadow: !isMobile,
          receiveShadow: true,
        });
        const pinePlacements = [
          [-13.8, 0.8, 0.98, 0.9], [-14.2, -4.6, 1.14, 2.1], [-12.2, -9.2, 1.16, 0.2],
          [-9.2, -10.2, 1.08, 1.4], [-6.4, -10.2, 1.08, 0.8], [-3.6, -10.8, 1.15, 2.3],
          [-0.8, -11.2, 1.24, 0.7], [1.8, -10.6, 1.12, 2.5], [4.4, -10.8, 1.18, 1.9],
          [7.2, -10.2, 1.12, 0.3], [10.0, -9.4, 1.16, 3.1], [12.8, -6.8, 1.08, 0.5],
          [14.2, -2.8, 1.06, 2.8], [13.6, 0.8, 0.98, 1.4],
          [-16.4, -2.4, 1.24, 4.1], [-14.8, -11.6, 1.34, 1.2], [-10.8, -14.2, 1.38, 1.7],
          [-7.2, -14.6, 1.36, 3.4], [-3.4, -15.2, 1.42, 2.9], [0.4, -15.6, 1.48, 0.4],
          [4.2, -14.8, 1.40, 1.1], [8.0, -14.0, 1.36, 2.2], [11.8, -12.6, 1.32, 1.3],
          [16.2, -6.4, 1.26, 0.9], [-11.8, -18.2, 1.52, 3.1], [-4.8, -19.0, 1.56, 2.4],
          [2.6, -19.2, 1.54, 0.9], [10.2, -17.6, 1.48, 1.8],
        ];
        pinePlacements.forEach(([tx, tz, sc, ry], idx) => {
          const tree = placeAsset(pineProto, { x: tx, y: -0.06, z: tz, rotY: ry, scale: sc });
          tree.rotation.z = ((idx % 5) - 2) * 0.012;
          tree.rotation.x = (((idx * 3) % 5) - 2) * 0.008;
          if (tz < -11.5) tree.traverse((o) => { if (o.isMesh) o.castShadow = false; });
        });
      },
    },
    {
      key: 'rv_nomad09',
      url: './assets/models/rv_nomad09.glb',
      mount: (raw) => {
        const rv = normalizeModel(raw, 3.15, {
          roughnessBoost: -0.06,
          metalnessScale: 1.15,
        });
        placeAsset(rv, { x: -9.35, y: 0, z: -3.15, rotY: 0.56 });
      },
    },
  ];

  const totalModels = priorityTasks.length + secondaryTasks.length;
  let loadedModels = 0;
  let failedModels = 0;
  const loadedKeys = [];
  const failedKeys = [];
  const loadStart = performance.now();

  const emitProgress = (key, ok) => {
    const settled = loadedModels + failedModels;
    const done = settled >= totalModels;
    if (typeof onProgress === 'function') {
      onProgress({
        key,
        ok,
        loaded: loadedModels,
        failed: failedModels,
        settled,
        total: totalModels,
        done,
        durationMs: Math.round(performance.now() - loadStart),
      });
    }
  };

  const runBatch = (tasks) =>
    Promise.all(
      tasks.map((task) =>
        loadGlbWithRetry(task.url, 2)
          .then((raw) => {
            task.mount(raw);
            loadedModels += 1;
            loadedKeys.push(task.key);
            emitProgress(task.key, true);
          })
          .catch((err) => {
            failedModels += 1;
            failedKeys.push(task.key);
            console.error(`[CampScene] Failed to load ${task.url} after retries:`, err);
            emitProgress(task.key, false);
          })
      )
    );

  const ready = runBatch(priorityTasks)
    .then(() => runBatch(secondaryTasks))
    .then(() => ({
      loaded: loadedModels,
      failed: failedModels,
      total: totalModels,
      loadedKeys,
      failedKeys,
      durationMs: Math.round(performance.now() - loadStart),
    }));

  // ==================== Gentle Romantic Mountain Drizzle & Blue-Hour Mist ====================
  const rainCount = 720;
  const rainPos = new Float32Array(rainCount * 6);
  const rainMeta = [];
  for (let i = 0; i < rainCount; i++) {
    const x = (rand() - 0.5) * 30;
    const y = rand() * 14;
    const z = (rand() - 0.5) * 26;
    const speed = 7.2 + rand() * 3.4;
    const len = 0.28 + rand() * 0.22;
    rainMeta.push({ x, y, z, speed, len });
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xa4c0e8,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  scene.add(new THREE.LineSegments(rainGeo, rainMat));

  // Layered drifting blue-grey valley mist ribbons blending forest base, distant ridges & night sky
  const mistTex = makeSoftGlowTex('rgba(128,162,218,0.24)', 'rgba(72,106,166,0.07)');
  const mistSprites = [];
  for (let i = 0; i < 14; i++) {
    const isFar = i >= 7;
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: mistTex,
        transparent: true,
        opacity: isFar ? 0.34 : 0.24,
        depthWrite: false,
      })
    );
    const colIdx = i % 7;
    const bx = -18 + colIdx * 6.0 + (isFar ? 1.8 : 0);
    const by = isFar ? 2.4 + (i % 3) * 0.85 : 1.15 + (i % 2) * 0.45;
    const bz = isFar ? -13.5 - (i % 3) * 2.2 : -7.6 - (i % 3) * 1.4;
    sp.position.set(bx, by, bz);
    sp.scale.set(isFar ? 16.5 : 11.2, isFar ? 5.8 : 3.8, 1);
    scene.add(sp);
    mistSprites.push({ sp, bx, phase: i * 1.17, speed: isFar ? 0.11 : 0.17 });
  }

  // Orange cat curled cozily on the Persian rug near the firepit
  const catWorldPos = new THREE.Vector3(-1.15, DECK_TOP_Y + 0.01, 0.35);

  function update(dt, elapsed) {
    skyUniforms.uTime.value = elapsed;
    if (puddleReflector.material.uniforms.uTime) {
      puddleReflector.material.uniforms.uTime.value = elapsed;
    }

    // Gentle warm firepit flicker
    const flick = 1 + Math.sin(elapsed * 8.2) * 0.07 + Math.sin(elapsed * 14.1) * 0.04;
    fireLight.intensity = 14.5 * flick;
    tipiCoreLight.intensity = 6.5 + Math.sin(elapsed * 2.1) * 0.35;
    safariCoreLight.intensity = 9.0 + Math.cos(elapsed * 1.9) * 0.4;

    flames.forEach((f) => {
      const s = f.baseScale * (0.92 + 0.14 * Math.sin(elapsed * 9.5 + f.phase));
      f.mesh.scale.set(s * 0.76, s * 1.16, 1);
    });

    // Subtle string-light warmth pulse
    stringBulbs.forEach((b) => {
      b.halo.material.opacity = 0.48 + 0.08 * Math.sin(elapsed * 2.4 + b.phase);
    });

    // Gentle twinkle on interior tipi micro fairy lights & bedside rattan lamp
    tipiFairyBulbs.forEach((fb) => {
      fb.halo.material.opacity = 0.28 + 0.10 * Math.sin(elapsed * 3.1 + fb.phase);
    });
    tipiBedGlow.intensity = 3.2 + Math.sin(elapsed * 2.6) * 0.2;
    tipiLampLight.intensity = 3.8 + Math.cos(elapsed * 3.3) * 0.2;

    // Wrought-iron lantern candle breath
    ironLanterns.forEach((l, idx) => {
      l.light.intensity = 7.4 + Math.sin(elapsed * 5.2 + idx * 1.7) * 0.55;
    });

    // Rising firepit sparks
    const sAttr = sparkGeo.getAttribute('position');
    for (let i = 0; i < sparkCount; i++) {
      const m = sparkMeta[i];
      m.y += m.speed * dt;
      m.angle += m.swirl * dt;
      if (m.y > firePos.y + 3.0) {
        m.y = firePos.y + 0.08;
        m.radius = 0.06 + rand() * 0.25;
      }
      const r = m.radius * (1 + (m.y - firePos.y) * 0.35);
      sAttr.setXYZ(i, firePos.x + Math.cos(m.angle) * r, m.y, firePos.z + Math.sin(m.angle) * r);
    }
    sAttr.needsUpdate = true;

    // Gentle diagonal drizzle
    const rAttr = rainGeo.getAttribute('position');
    for (let i = 0; i < rainCount; i++) {
      const rm = rainMeta[i];
      rm.y -= rm.speed * dt;
      rm.x -= 0.45 * dt;
      if (rm.y < 0) {
        rm.y = 12 + rand() * 3;
        rm.x = (rand() - 0.5) * 30;
        rm.z = (rand() - 0.5) * 26;
      }
      const idx = i * 2;
      rAttr.setXYZ(idx, rm.x, rm.y, rm.z);
      rAttr.setXYZ(idx + 1, rm.x + 0.03, rm.y + rm.len, rm.z);
    }
    rAttr.needsUpdate = true;

    // Drifting pine mist
    mistSprites.forEach((m) => {
      m.sp.position.x = m.bx + Math.sin(elapsed * (m.speed || 0.15) + m.phase) * 2.1;
    });
  }

  return {
    ready,
    catWorldPos,
    firePos,
    update,
  };
}
