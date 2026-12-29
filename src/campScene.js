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

export const CAMERA_VANTAGES = [
  {
    id: 'overview',
    num: '01',
    label: '全景营地',
    short: '全景',
    ico: 'panorama',
    pos: new THREE.Vector3(0.45, 4.15, 10.2),
    target: new THREE.Vector3(-0.1, 1.2, -1.1),
  },
  {
    id: 'campfire',
    num: '02',
    label: '篝火围炉',
    short: '篝火',
    ico: 'fire',
    pos: new THREE.Vector3(2.95, 2.05, 4.55),
    target: new THREE.Vector3(-0.05, 1.0, -0.1),
  },
  {
    id: 'porch',
    num: '03',
    label: '房车门廊',
    short: '门廊',
    ico: 'rv',
    pos: new THREE.Vector3(0.25, 2.2, 1.85),
    target: new THREE.Vector3(-4.15, 1.3, -3.25),
  },
  {
    id: 'table',
    num: '04',
    label: '天幕木桌',
    short: '天幕',
    ico: 'table',
    pos: new THREE.Vector3(1.15, 2.2, 2.75),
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

function createRainySkyDome(scene) {
  const skyGeo = new THREE.SphereGeometry(78, 40, 24);
  const skyUniforms = {
    uTime: { value: 0 },
  };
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
        float v = 0.0; float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.03 + vec2(1.7, 9.2);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 zenith = vec3(0.045, 0.072, 0.135);
        vec3 midSky = vec3(0.095, 0.138, 0.215);
        vec3 horizon = vec3(0.165, 0.185, 0.235);
        vec3 col = mix(horizon, midSky, smoothstep(0.0, 0.34, h));
        col = mix(col, zenith, smoothstep(0.28, 0.88, h));

        // Soft drifting rain clouds lit by pale moon break
        vec2 cloudUv = d.xz / (h + 0.26) * 1.45 + vec2(uTime * 0.014, uTime * 0.008);
        float c1 = fbm(cloudUv);
        float c2 = fbm(cloudUv * 2.1 - vec2(uTime * 0.01, 0.0));
        float cloud = smoothstep(0.36, 0.78, c1 * 0.65 + c2 * 0.35);
        vec3 cloudCol = mix(vec3(0.07, 0.10, 0.16), vec3(0.24, 0.30, 0.42), smoothstep(0.18, 0.65, c2));
        col = mix(col, cloudCol, cloud * smoothstep(0.02, 0.28, h) * 0.68);

        // Subtle cool moonlit break behind the pine ridge (-Z, slightly left)
        vec3 moonDir = normalize(vec3(-0.32, 0.34, -0.88));
        float mGlow = pow(max(dot(d, moonDir), 0.0), 10.0);
        col += vec3(0.32, 0.42, 0.58) * mGlow * 0.55;

        // Warm distant campfire sky bounce near low horizon
        float warmBounce = exp(-h * 7.5) * 0.14;
        col += vec3(0.55, 0.32, 0.14) * warmBounce;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  scene.add(sky);
  return skyUniforms;
}

function createReflectivePuddles(scene) {
  // Real-time planar Reflector inspired by Isle of the Dead's Styx water shader,
  // masked into organic rain puddles with live concentric raindrop ripples!
  const puddleGeo = new THREE.PlaneGeometry(18, 16);
  const customShader = {
    name: 'CampPuddleReflectorShader',
    uniforms: {
      color: { value: new THREE.Color(0x9cb4cc) },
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
        float n = (noise(p * 1.15 + c) - 0.5) * 0.42;
        return 1.0 - smoothstep(0.55, 1.0, length(d) + n);
      }

      float rainRing(vec2 p, vec2 center, float speed, float offset) {
        float phase = fract(uTime * speed + offset);
        float dist = length(p - center);
        float radius = phase * 0.95;
        float ring = exp(-pow((dist - radius) * 24.0, 2.0));
        return ring * (1.0 - phase) * smoothstep(0.0, 0.12, phase);
      }

      void main() {
        vec2 p = vWorldPos.xz;

        // Organic rain puddles placed in front of campfire, porch trail, and canopy edge
        float m = 0.0;
        m = max(m, puddleBlob(p, vec2(-0.55, 3.85), vec2(2.6, 1.65)));
        m = max(m, puddleBlob(p, vec2(2.65, 2.55), vec2(1.95, 1.35)));
        m = max(m, puddleBlob(p, vec2(-3.35, 1.65), vec2(1.75, 1.25)));
        m = max(m, puddleBlob(p, vec2(1.25, -3.15), vec2(1.85, 1.25)));
        m = max(m, puddleBlob(p, vec2(4.65, 1.35), vec2(1.55, 1.05)));

        // Exclude dry campfire stone pit & RV footprint
        float dryFire = smoothstep(1.25, 1.85, length(p));
        m *= dryFire;

        if (m < 0.03) discard;

        // Live raindrop ripples
        float rip = 0.0;
        rip += rainRing(p, vec2(-0.6, 3.7), 0.52, 0.10);
        rip += rainRing(p, vec2(-1.3, 4.1), 0.61, 0.48);
        rip += rainRing(p, vec2(0.4, 3.5), 0.47, 0.77);
        rip += rainRing(p, vec2(2.5, 2.6), 0.58, 0.23);
        rip += rainRing(p, vec2(3.1, 2.2), 0.49, 0.65);
        rip += rainRing(p, vec2(-3.2, 1.7), 0.55, 0.34);
        rip += rainRing(p, vec2(1.3, -3.1), 0.50, 0.82);

        float micro = sin(p.x * 9.0 + uTime * 2.2) * cos(p.y * 9.5 - uTime * 1.9) * 0.004;
        vec4 proj = vUv;
        float distAmt = (rip * 0.055 + micro) * proj.w;
        proj.x += distAmt * 1.15;
        proj.y += distAmt * 0.85;

        vec3 refl = texture2DProj(tDiffuse, proj).rgb;

        // Fresnel boosts reflection at grazing angles, dark wet depth underneath
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = clamp(0.32 + 0.68 * pow(1.0 - max(viewDir.y, 0.0), 3.0), 0.0, 1.0);

        vec3 darkPool = vec3(0.035, 0.052, 0.075);
        vec3 col = mix(darkPool, refl * color * 1.08, fresnel * 0.88);
        col += vec3(0.65, 0.76, 0.92) * rip * 0.24;

        float alpha = smoothstep(0.03, 0.42, m) * (0.62 + fresnel * 0.32);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  };

  const reflector = new Reflector(puddleGeo, {
    clipBias: 0.003,
    textureWidth: 384,
    textureHeight: 384,
    color: 0x8ea4bc,
    shader: customShader,
  });
  reflector.rotation.x = -Math.PI / 2;
  reflector.position.set(0.3, 0.014, 0.5);
  reflector.material.transparent = true;
  reflector.material.depthWrite = false;
  reflector.renderOrder = 2;
  scene.add(reflector);
  return reflector;
}

function createDriftingMist(scene) {
  const group = new THREE.Group();
  const uniformsList = [];
  const vert = `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;
  const frag = `
    uniform float uTime;
    uniform float uSeed;
    uniform float uOpacity;
    uniform vec3 uColor;
    varying vec2 vUv;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    void main() {
      vec2 c = vUv * 2.0 - 1.0;
      float radial = exp(-dot(c, c) * 2.8);
      float n = noise(vUv * 4.2 + vec2(uTime * 0.06 + uSeed, uTime * 0.03));
      float a = radial * smoothstep(0.24, 0.86, n) * uOpacity;
      if (a < 0.005) discard;
      gl_FragColor = vec4(uColor, a);
    }
  `;

  const patches = [
    [-9.5, 0.85, -7.5, 16, 12, 0.16, 0x5c7291],
    [9.5, 0.9, -8.5, 16, 12, 0.15, 0x5c7291],
    [0.0, 1.15, -10.5, 22, 13, 0.17, 0x627796],
    [-11.0, 0.7, 3.0, 14, 11, 0.12, 0x556a86],
    [11.5, 0.75, 2.5, 14, 11, 0.12, 0x556a86],
    [0.0, 0.55, -3.8, 12, 8, 0.09, 0x8b735c],
  ];

  patches.forEach(([x, y, z, w, d, op, colHex], idx) => {
    const geo = new THREE.PlaneGeometry(w, d);
    geo.rotateX(-Math.PI / 2);
    const u = {
      uTime: { value: 0 },
      uSeed: { value: idx * 3.17 },
      uOpacity: { value: op },
      uColor: { value: new THREE.Color(colHex) },
    };
    uniformsList.push(u);
    const mat = new THREE.ShaderMaterial({
      uniforms: u,
      vertexShader: vert,
      fragmentShader: frag,
      transparent: true,
      depthWrite: false,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    group.add(m);
  });

  scene.add(group);
  return {
    update(t) {
      for (const u of uniformsList) u.uTime.value = t;
    },
  };
}


function addInstancedGlb(scene, root, transforms, castShadow = true) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const center = new THREE.Vector3();
  box.getCenter(center);
  const baseOffset = new THREE.Matrix4().makeTranslation(-center.x, -box.min.y, -center.z);

  const meshes = [];
  root.traverse((child) => {
    if (child.isMesh) {
      meshes.push(child);
    }
  });

  const dummy = new THREE.Object3D();
  const mat4 = new THREE.Matrix4();

  for (const m of meshes) {
    const localToRoot = new THREE.Matrix4().multiplyMatrices(baseOffset, m.matrixWorld);
    const mat = m.material;
    const im = new THREE.InstancedMesh(m.geometry, mat, transforms.length);
    im.castShadow = castShadow;
    im.receiveShadow = true;
    transforms.forEach((tr, i) => {
      dummy.position.set(tr.x, tr.y, tr.z);
      dummy.rotation.set(0, tr.rotY, 0);
      dummy.scale.setScalar(tr.scale);
      dummy.updateMatrix();
      mat4.multiplyMatrices(dummy.matrix, localToRoot);
      im.setMatrixAt(i, mat4);
    });
    im.instanceMatrix.needsUpdate = true;
    scene.add(im);
  }
}

function normalizeAndGround(root, targetScale, rotY = 0) {
  const wrapper = new THREE.Group();
  const clone = root.clone(true);
  clone.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          if (m.roughness !== undefined) {
            m.roughness = Math.min(0.95, Math.max(0.22, m.roughness * 0.92));
          }
          m.envMapIntensity = 0.85;
        });
      }
    }
  });
  clone.scale.setScalar(targetScale);
  clone.rotation.y = rotY;
  clone.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(clone);
  const center = new THREE.Vector3();
  box.getCenter(center);
  // Center X/Z around wrapper origin and snap bottom exactly to y = 0
  clone.position.set(-center.x, -box.min.y, -center.z);
  wrapper.add(clone);
  return wrapper;
}

export function buildCampScene(scene) {
  const rand = mulberry32(20261229);

  // ==================== Atmospheric Night Sky & Fog ====================
  scene.background = new THREE.Color(0x0c1320);
  scene.fog = new THREE.FogExp2(0x131d2c, 0.022);
  const skyUniforms = createRainySkyDome(scene);

  // ==================== Cinema Lighting Rig ====================
  // Cool rainy-night moonlight dome + dark damp earth bounce
  const hemi = new THREE.HemisphereLight(0x7c9bc6, 0x201c18, 1.05);
  scene.add(hemi);

  // Pale blue-silver moon rim light from behind-left pines
  const moon = new THREE.DirectionalLight(0x8bb0de, 0.85);
  moon.position.set(-14, 18, -16);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  moon.shadow.camera.near = 2;
  moon.shadow.camera.far = 48;
  const sd = 17;
  moon.shadow.camera.left = -sd;
  moon.shadow.camera.right = sd;
  moon.shadow.camera.top = sd;
  moon.shadow.camera.bottom = -sd;
  moon.shadow.bias = -0.0005;
  moon.shadow.normalBias = 0.03;
  scene.add(moon);

  // Gentle front fill so anime OCs & sculpted GLB faces stay readable in the rain
  const frontFill = new THREE.DirectionalLight(0x8aa0be, 0.48);
  frontFill.position.set(6, 9, 16);
  scene.add(frontFill);

  // ==================== High-Detail Wet Forest Ground ====================
  const groundAlbedo = makeCanvasTex(1024, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#1b201c';
    ctx.fillRect(0, 0, w, h);
    // Layered damp soil & moss patches
    for (let i = 0; i < 650; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 12 + rand() * 58;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      const tone = rand();
      if (tone < 0.35) {
        g.addColorStop(0, 'rgba(38, 48, 34, 0.34)');
      } else if (tone < 0.7) {
        g.addColorStop(0, 'rgba(46, 36, 26, 0.36)');
      } else {
        g.addColorStop(0, 'rgba(20, 24, 28, 0.42)');
      }
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Fine wet gravel specks & fallen pine needles
    for (let i = 0; i < 9500; i++) {
      const x = rand() * w;
      const y = rand() * h;
      if (i % 3 === 0) {
        ctx.strokeStyle = rand() > 0.45 ? 'rgba(64,46,30,0.52)' : 'rgba(38,54,36,0.48)';
        ctx.lineWidth = 1.2;
        const a = rand() * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a) * (4 + rand() * 6), y + Math.sin(a) * (4 + rand() * 6));
        ctx.stroke();
      } else {
        const s = 1 + rand() * 2.5;
        ctx.fillStyle = rand() > 0.5 ? 'rgba(72,68,62,0.32)' : 'rgba(18,22,20,0.45)';
        ctx.fillRect(x, y, s, s);
      }
    }
  }, [11, 11], true);

  const groundRough = makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#999999';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 10 + rand() * 44;
      const wet = rand() > 0.45;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, wet ? 'rgba(30,30,30,0.75)' : 'rgba(215,215,215,0.55)');
      g.addColorStop(1, 'rgba(128,128,128,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [11, 11], false);

  const groundGeo = new THREE.CircleGeometry(46, 64);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshStandardMaterial({
    map: groundAlbedo,
    roughnessMap: groundRough,
    bumpMap: groundRough,
    bumpScale: 0.08,
    roughness: 0.72,
    metalness: 0.12,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = true;
  scene.add(ground);

  // Subtle compacted gravel clearing apron around campfire & RV
  const clearingMat = new THREE.MeshStandardMaterial({
    color: 0x352e27,
    roughnessMap: groundRough,
    roughness: 0.65,
    metalness: 0.08,
    transparent: true,
    opacity: 0.55,
  });
  const clearingDisc = new THREE.Mesh(new THREE.CircleGeometry(6.8, 48), clearingMat);
  clearingDisc.rotation.x = -Math.PI / 2;
  clearingDisc.position.set(0.0, 0.005, -0.4);
  clearingDisc.receiveShadow = true;
  scene.add(clearingDisc);

  // ==================== Real-Time Reflective Puddles & Mist ====================
  const puddleReflector = createReflectivePuddles(scene);
  const driftingMist = createDriftingMist(scene);

  // ==================== ZONE 1: CAMPFIRE DYNAMIC LIGHT, FLAMES & SPARKS ====================
  const fireLight = new THREE.PointLight(0xff8c38, 28, 17.5, 1.55);
  fireLight.position.set(0, 1.05, 0);
  fireLight.castShadow = false;
  fireLight.shadow.mapSize.set(1024, 1024);
  fireLight.shadow.bias = -0.001;
  scene.add(fireLight);

  const fireBounce = new THREE.PointLight(0xff6b24, 8.5, 7.5, 1.8);
  fireBounce.position.set(0, 0.35, 0);
  scene.add(fireBounce);

  // Glowing ember bed right inside the GLB campfire pit
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0x3a1408,
    emissive: 0xff5a18,
    emissiveIntensity: 2.0,
    roughness: 0.85,
  });
  const emberBed = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.09, 16), emberMat);
  emberBed.position.set(0, 0.08, 0);
  scene.add(emberBed);

  // Multi-layered soft animated flame tongues
  const flameTex = makeCanvasTex(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.66, 4, w * 0.5, h * 0.52, w * 0.44);
    g.addColorStop(0, 'rgba(255, 252, 224, 1)');
    g.addColorStop(0.28, 'rgba(255, 182, 68, 0.92)');
    g.addColorStop(0.62, 'rgba(236, 86, 22, 0.52)');
    g.addColorStop(1, 'rgba(180, 32, 8, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, [1, 1], true);

  const flames = [];
  for (let i = 0; i < 6; i++) {
    const fm = new THREE.SpriteMaterial({
      map: flameTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(fm);
    const baseScale = 0.52 + (i % 3) * 0.22;
    sp.position.set((rand() - 0.5) * 0.22, 0.38 + (i % 3) * 0.12, (rand() - 0.5) * 0.22);
    sp.scale.set(baseScale, baseScale * 1.45, 1);
    scene.add(sp);
    flames.push({ mesh: sp, baseScale, phase: i * 1.15 });
  }

  // Rising campfire sparks
  const sparkCount = 46;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkMeta = [];
  for (let i = 0; i < sparkCount; i++) {
    sparkMeta.push({
      y: 0.25 + rand() * 3.0,
      speed: 0.55 + rand() * 0.85,
      radius: 0.08 + rand() * 0.34,
      angle: rand() * Math.PI * 2,
      swirl: (rand() - 0.5) * 1.8,
    });
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = new THREE.PointsMaterial({
    color: 0xffc66e,
    size: 0.075,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  scene.add(new THREE.Points(sparkGeo, sparkMat));

  // ==================== Practical Warm Zone Lights (RV Porch & Canopy Lantern) ====================
  // Warm amber porch light under the NOMAD-09 RV awning
  const porchLight = new THREE.PointLight(0xffb562, 16, 10.5, 1.6);
  porchLight.position.set(-3.3, 2.35, -2.05);
  scene.add(porchLight);

  // Subtle warm interior window glow from RV cabin
  const rvCabinGlow = new THREE.PointLight(0xffa44c, 7.5, 6.8, 1.8);
  rvCabinGlow.position.set(-4.65, 1.85, -3.55);
  scene.add(rvCabinGlow);

  // Warm brass oil lantern light on the canopy walnut table
  const lanternLight = new THREE.PointLight(0xffbe68, 15.5, 10.5, 1.55);
  lanternLight.position.set(4.55, 1.65, -2.0);
  scene.add(lanternLight);

  // 4 Low Warm Camp Bollard Lamps along the clearing trail
  const bollardCoords = [
    [-2.85, 2.95],
    [2.35, 3.35],
    [0.95, -4.45],
    [6.65, 0.95],
  ];
  const bollardMat = new THREE.MeshStandardMaterial({ color: 0x23201e, roughness: 0.55, metalness: 0.55 });
  const bollardLensMat = new THREE.MeshBasicMaterial({ color: 0xffc876 });
  bollardCoords.forEach(([bx, bz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.064, 0.58, 10), bollardMat);
    post.position.set(bx, 0.29, bz);
    post.castShadow = true;
    scene.add(post);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.12, 10), bollardLensMat);
    lens.position.set(bx, 0.56, bz);
    scene.add(lens);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.075, 10), bollardMat);
    cap.position.set(bx, 0.65, bz);
    scene.add(cap);
    const bp = new THREE.PointLight(0xffb45a, 2.6, 3.8, 2.0);
    bp.position.set(bx, 0.62, bz);
    scene.add(bp);
  });

  // ==================== Soft Slanted Rain Streaks ====================
  const rainCount = 950;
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
    rainPositions[i * 6 + 3] = rx - 0.07;
    rainPositions[i * 6 + 4] = ry - 0.42;
    rainPositions[i * 6 + 5] = rz + 0.035;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xb6d0ee,
    transparent: true,
    opacity: 0.25,
    depthWrite: false,
  });
  scene.add(new THREE.LineSegments(rainGeo, rainMat));

  // ==================== Load All 6 High-Detail PBR GLB Models ====================
  const gltfLoader = new GLTFLoader();
  const loadGlb = (url) =>
    new Promise((resolve, reject) => {
      gltfLoader.load(url, (gltf) => resolve(gltf.scene), undefined, reject);
    });

  const base = import.meta.env.BASE_URL || '/';
  const ready = Promise.all([
    loadGlb(`${base}assets/models/rv_nomad09.glb`),
    loadGlb(`${base}assets/models/campfire_hearth.glb`),
    loadGlb(`${base}assets/models/canopy_table.glb`),
    loadGlb(`${base}assets/models/pine_tree.glb`),
    loadGlb(`${base}assets/models/moss_boulder.glb`),
    loadGlb(`${base}assets/models/camp_chair.glb`),
  ]).then(([rvRaw, fireRaw, canopyRaw, pineRaw, boulderRaw, chairRaw]) => {
    // 1. NOMAD-09 Overland Expedition RV (Zone 2: upper-left facing clearing)
    const rv = normalizeAndGround(rvRaw, 2.8, 0.56);
    rv.position.set(-4.75, 0, -3.45);
    scene.add(rv);

    // 2. Sculpted Stone-Ring Campfire Pit + Wrought-Iron Tripod & Kettle (Zone 1: center)
    const hearth = normalizeAndGround(fireRaw, 1.15, 0.35);
    hearth.position.set(0, -0.02, 0);
    scene.add(hearth);

    // 3. Rain-Tarp Canopy & Slatted Walnut Coffee/Radio Table (Zone 3: right side)
    const canopy = normalizeAndGround(canopyRaw, 1.28, -0.48);
    canopy.position.set(4.35, 0, -1.85);
    scene.add(canopy);

    // 4. Three Sculpted Walnut & Canvas Folding Kermit Chairs around the campfire
    const chairSpots = [
      { x: -1.62, z: -1.55, rot: 0.68 },
      { x: 1.92, z: -1.32, rot: -0.92 },
      { x: -2.28, z: -0.25, rot: 1.38 },
    ];
    chairSpots.forEach((c) => {
      const ch = normalizeAndGround(chairRaw, 0.46, c.rot);
      ch.position.set(c.x, 0, c.z);
      scene.add(ch);
    });

    // 5. Realistic Multi-Tiered Pine Forest Ring (36 sculpted GLB pine trees via InstancedMesh!)
    const pineTransforms = [];
    const treeCount = 28;
    for (let i = 0; i < treeCount; i++) {
      const ang = (i / treeCount) * Math.PI * 2 + (rand() - 0.5) * 0.15;
      const isFront = Math.sin(ang) > 0.45 && Math.abs(Math.cos(ang)) < 0.55;
      const baseR = isFront ? 14.5 : 9.8;
      const rad = baseR + rand() * 8.2;
      pineTransforms.push({
        x: Math.cos(ang) * rad,
        y: -0.06,
        z: Math.sin(ang) * rad,
        rotY: rand() * Math.PI * 2,
        scale: 3.1 + rand() * 2.1,
      });
    }
    addInstancedGlb(scene, pineRaw, pineTransforms, true);

    // 6. Mossy Wet Granite Boulder Clusters via InstancedMesh
    const boulderSpots = [
      [-8.2, -1.8, 0.95, 0.4],
      [-7.4, 2.8, 0.72, 1.8],
      [-3.8, -7.8, 1.25, 2.5],
      [1.8, -7.6, 1.15, 0.9],
      [7.8, -5.2, 1.1, 3.1],
      [8.2, -0.4, 0.85, 1.2],
      [6.4, 4.4, 0.78, 4.2],
      [-5.6, 5.2, 0.82, 5.1],
      [3.6, -5.8, 0.68, 2.1],
      [-1.5, -5.6, 0.62, 0.2],
    ];
    addInstancedGlb(
      scene,
      boulderRaw,
      boulderSpots.map(([x, z, scale, rotY]) => ({ x, y: -0.05, z, scale, rotY })),
      true
    );
  });

  // World position under the RV awning porch for the anime Orange Cat
  const catWorldPos = new THREE.Vector3(-3.25, 0.02, -1.35);

  return {
    catWorldPos,
    ready,
    update(dt, elapsed) {
      skyUniforms.uTime.value = elapsed;
      if (puddleReflector.material.uniforms?.uTime) {
        puddleReflector.material.uniforms.uTime.value = elapsed;
      }
      driftingMist.update(elapsed);

      // Campfire organic multi-frequency flicker
      const flicker =
        Math.sin(elapsed * 9.3) * 0.9 +
        Math.sin(elapsed * 17.1 + 1.2) * 0.55 +
        Math.cos(elapsed * 5.4) * 0.65;
      fireLight.intensity = 27.5 + flicker * 2.4;
      fireBounce.intensity = 8.5 + flicker * 0.9;
      emberMat.emissiveIntensity = 2.0 + flicker * 0.28;

      // Flame tongues dance
      for (const f of flames) {
        const w = Math.sin(elapsed * 11.5 + f.phase) * 0.12 + Math.cos(elapsed * 7.2 + f.phase) * 0.08;
        f.mesh.scale.set(f.baseScale * (1 - w * 0.35), f.baseScale * 1.45 * (1 + w * 0.85), 1);
      }

      // Sparks drift upward
      const sArr = sparkGeo.attributes.position.array;
      for (let i = 0; i < sparkCount; i++) {
        const m = sparkMeta[i];
        m.y += m.speed * dt;
        if (m.y > 3.4) m.y = 0.22;
        const drift = m.angle + elapsed * m.swirl;
        const r = m.radius + m.y * 0.16;
        sArr[i * 3 + 0] = Math.cos(drift) * r;
        sArr[i * 3 + 1] = m.y;
        sArr[i * 3 + 2] = Math.sin(drift) * r;
      }
      sparkGeo.attributes.position.needsUpdate = true;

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
