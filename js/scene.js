import * as THREE from 'three';
import { OrbitControls } from '../vendor/three/OrbitControls.js';

const SMALL_SCREEN = window.matchMedia('(max-width: 700px)').matches
  || (typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4);

const GRID = 8;
const WORLD_SIZE = SMALL_SCREEN ? 6.2 : 6.8;
const ROUTE_COUNT = SMALL_SCREEN ? 4 : 5;
const ROUTE_STEPS = SMALL_SCREEN ? 11 : 14;

export const THEMES = {
  paper: {
    label: '纸本手稿', css: 'paper', bg: 0xE8E3D9, stone: 0xF2EFE7, shade: 0xCFC6B7,
    ink: 0x1C1A17, accent: 0xC55236, ambient: 0.74, sunlight: 0.82, fogNear: 54, fogFar: 305
  },
  blueprint: {
    label: '蓝晒建筑', css: 'blueprint', bg: 0x0D3553, stone: 0xD9EAF7, shade: 0x8CB7D3,
    ink: 0x0B2A43, accent: 0xF3C969, ambient: 0.82, sunlight: 0.9, fogNear: 58, fogFar: 330
  },
  night: {
    label: '夜光城市', css: 'night', bg: 0x0F131B, stone: 0x2A3549, shade: 0x151D2C,
    ink: 0xE7C777, accent: 0xF1C76D, ambient: 0.9, sunlight: 0.98, fogNear: 55, fogFar: 320
  }
};

const CAMERA_VIEWS = [
  { offset: [108, 102, 108], zoom: 1.0 },
  { offset: [0.01, 164, 0.01], zoom: 0.84 },
  { offset: [148, 48, 108], zoom: 0.97 },
  { offset: [138, 84, -104], zoom: 0.99 }
];

const GRAVITY_AXES = [
  { key: 'y', rotation: [0, 0, 0], tangentA: 0, tangentB: 2, upIndex: 1 },
  { key: 'x', rotation: [0, 0, Math.PI / 2], tangentA: 1, tangentB: 2, upIndex: 0 },
  { key: 'z', rotation: [Math.PI / 2, 0, 0], tangentA: 0, tangentB: 1, upIndex: 2 }
];

let stage;
let camera;
let controls;
let renderer;
let ambientLight;
let keyLight;
let cityRoot;
let materialBank = null;
let movers = [];
let spinners = [];
let worldCenter = new THREE.Vector3();
let themeKey = 'paper';
let generation = 0;
let viewIndex = 0;
let autoRotateEnabled = true;
let autoRotateSpeed = 1.2;
let cameraTween = null;
let lastFrame = 0;
let hooks = {};
let worldStats = { modules: 0, inhabitants: 0 };
const activePointers = new Map();
let pendingTap = null;

function makeRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6D2B79F5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomInt(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function randomPick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

function createMaterials(theme) {
  return {
    stone: new THREE.MeshLambertMaterial({ color: theme.stone, flatShading: true }),
    shade: new THREE.MeshLambertMaterial({ color: theme.shade, flatShading: true }),
    ink: new THREE.MeshBasicMaterial({ color: theme.ink }),
    line: new THREE.LineBasicMaterial({ color: theme.ink, transparent: true, opacity: 0.86 }),
    accent: new THREE.MeshLambertMaterial({ color: theme.accent, flatShading: true }),
    glow: new THREE.MeshBasicMaterial({ color: theme.accent, transparent: true, opacity: 0.52, side: THREE.DoubleSide })
  };
}

function outline(mesh, geometry, bank, threshold = 28) {
  const edges = new THREE.EdgesGeometry(geometry, threshold);
  mesh.add(new THREE.LineSegments(edges, bank.line));
  return mesh;
}

function box(width, height, depth, material, bank, edged = false) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  const mesh = new THREE.Mesh(geometry, material);
  if (edged) outline(mesh, geometry, bank);
  return mesh;
}

function cylinder(topRadius, bottomRadius, height, segments, material, bank, edged = false) {
  const geometry = new THREE.CylinderGeometry(topRadius, bottomRadius, height, segments);
  const mesh = new THREE.Mesh(geometry, material);
  if (edged) outline(mesh, geometry, bank, 40);
  return mesh;
}

function sphere(radius, material, widthSegments = 12, heightSegments = 8) {
  return new THREE.Mesh(new THREE.SphereGeometry(radius, widthSegments, heightSegments), material);
}

function torus(radius, tube, material, radialSegments = 7, tubularSegments = 28) {
  return new THREE.Mesh(new THREE.TorusGeometry(radius, tube, radialSegments, tubularSegments), material);
}

function createTerrace(bank, rng) {
  const group = new THREE.Group();
  const deck = box(WORLD_SIZE, 0.46, WORLD_SIZE, bank.stone, bank, true);
  group.add(deck);

  const railHeight = 0.66;
  const edge = WORLD_SIZE * 0.48;
  for (const x of [-edge, edge]) {
    for (const z of [-edge, edge]) {
      const post = box(0.16, railHeight, 0.16, bank.shade, bank);
      post.position.set(x, 0.47, z);
      group.add(post);
    }
  }

  const railA = box(WORLD_SIZE * 0.98, 0.15, 0.16, bank.shade, bank, true);
  railA.position.set(0, 0.82, -edge);
  group.add(railA);
  const railB = box(0.16, 0.15, WORLD_SIZE * 0.98, bank.shade, bank, true);
  railB.position.set(-edge, 0.82, 0);
  group.add(railB);

  if (rng() > 0.42) {
    const inset = box(WORLD_SIZE * 0.35, 0.34, WORLD_SIZE * 0.35, bank.shade, bank, true);
    inset.position.set(edge * 0.48, 0.42, edge * 0.48);
    group.add(inset);
  }
  return { object: group, walkable: true, stair: false, floorBase: 0.7 };
}

function createStairRamp(bank, rng) {
  const group = new THREE.Group();
  const deck = box(WORLD_SIZE, 0.42, WORLD_SIZE, bank.stone, bank, true);
  group.add(deck);
  const steps = 8;
  const stepWidth = WORLD_SIZE * 0.72;
  const stepDepth = (WORLD_SIZE * 0.86) / steps;
  for (let i = 0; i < steps; i++) {
    const rise = 0.26;
    const step = box(stepWidth - i * 0.18, rise, stepDepth * 0.96, i % 2 === 0 ? bank.stone : bank.shade, bank, i === 0 || i === steps - 1);
    step.position.set(0, 0.27 + i * rise, -WORLD_SIZE * 0.43 + stepDepth * (i + 0.5));
    group.add(step);
  }
  const sideA = box(0.14, 0.72, WORLD_SIZE * 0.9, bank.shade, bank);
  sideA.position.set(-stepWidth * 0.53, 0.44, 0);
  group.add(sideA);
  const sideB = sideA.clone();
  sideB.position.x = stepWidth * 0.53;
  group.add(sideB);
  return { object: group, walkable: true, stair: true, floorBase: 0.72 };
}

function createGateway(bank) {
  const group = new THREE.Group();
  const deck = box(WORLD_SIZE, 0.44, WORLD_SIZE, bank.stone, bank, true);
  group.add(deck);

  const pillarY = 2.52;
  for (const x of [-2.35, 2.35]) {
    const pillar = box(0.82, 4.2, 1.15, bank.stone, bank, true);
    pillar.position.set(x, pillarY, 0.14);
    group.add(pillar);
    const base = box(1.08, 0.34, 1.4, bank.shade, bank, true);
    base.position.set(x, 0.42, 0.14);
    group.add(base);
  }

  const lintel = box(5.55, 0.8, 1.25, bank.shade, bank, true);
  lintel.position.set(0, 4.76, 0.14);
  group.add(lintel);

  const crown = box(4.1, 0.34, 1.34, bank.stone, bank, true);
  crown.position.set(0, 5.31, 0.14);
  group.add(crown);

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.65, 3.82), bank.glow);
  shadow.position.set(0, 2.37, 0.55);
  group.add(shadow);

  for (const x of [-1.65, 1.65]) {
    const fin = box(0.18, 1.4, 0.36, bank.accent, bank);
    fin.position.set(x, 4.42, 0.72);
    group.add(fin);
  }
  return { object: group, walkable: false, stair: false, floorBase: 0.7 };
}

function createWatchtower(bank) {
  const group = new THREE.Group();
  const deck = box(WORLD_SIZE, 0.44, WORLD_SIZE, bank.stone, bank, true);
  group.add(deck);

  const stem = box(3.45, 3.9, 3.45, bank.stone, bank, true);
  stem.position.y = 2.32;
  group.add(stem);
  const belt = box(4.0, 0.42, 4.0, bank.shade, bank, true);
  belt.position.y = 4.2;
  group.add(belt);
  const crown = box(3.1, 0.76, 3.1, bank.stone, bank, true);
  crown.position.y = 4.82;
  group.add(crown);

  for (const z of [-1.74, 1.74]) {
    for (const x of [-0.78, 0.78]) {
      const slit = box(0.32, 1.62, 0.05, bank.ink, bank);
      slit.position.set(x, 2.56, z);
      group.add(slit);
    }
  }
  const roofOrb = sphere(0.29, bank.glow, 10, 7);
  roofOrb.position.y = 5.55;
  group.add(roofOrb);
  return { object: group, walkable: false, stair: false, floorBase: 0.7 };
}

function createBeacon(bank, rng) {
  const terrace = createTerrace(bank, rng);
  const group = terrace.object;
  const pedestal = cylinder(0.72, 1.08, 1.05, 10, bank.shade, bank, true);
  pedestal.position.y = 0.96;
  group.add(pedestal);
  const stem = cylinder(0.16, 0.24, 1.05, 8, bank.stone, bank);
  stem.position.y = 1.85;
  group.add(stem);

  const ringGroup = new THREE.Group();
  ringGroup.position.y = 2.62;
  const ringA = torus(0.95, 0.09, bank.accent, 7, 32);
  ringA.rotation.x = Math.PI / 2;
  ringGroup.add(ringA);
  const ringB = torus(0.69, 0.055, bank.ink, 6, 28);
  ringB.rotation.y = Math.PI / 2;
  ringGroup.add(ringB);
  const core = sphere(0.3, bank.glow, 12, 8);
  ringGroup.add(core);
  group.add(ringGroup);
  spinners.push({ object: ringGroup, speed: 0.34 + rng() * 0.22 });
  return { object: group, walkable: false, stair: false, floorBase: 0.7 };
}

function buildModule(kind, bank, rng) {
  if (kind === 'stair') return createStairRamp(bank, rng);
  if (kind === 'gateway') return createGateway(bank);
  if (kind === 'tower') return createWatchtower(bank);
  if (kind === 'beacon') return createBeacon(bank, rng);
  return createTerrace(bank, rng);
}

function chooseModuleKind(rng) {
  const value = rng();
  if (value < 0.34) return 'terrace';
  if (value < 0.57) return 'stair';
  if (value < 0.74) return 'gateway';
  if (value < 0.89) return 'tower';
  return 'beacon';
}

function createWalker(bank, rng) {
  const figure = new THREE.Group();
  const body = cylinder(0.2, 0.36, 0.86, 8, bank.accent, bank);
  body.position.y = 0.48;
  figure.add(body);
  const head = sphere(0.24, bank.accent, 10, 7);
  head.position.y = 1.15;
  figure.add(head);
  const halo = torus(0.42, 0.035, bank.glow, 6, 24);
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 1.3;
  figure.add(halo);
  return {
    mesh: figure,
    mode: 'walker',
    phase: rng() * Math.PI * 2,
    speed: 0.46 + rng() * 0.34,
    range: 2.0 + rng() * 0.38,
    lateral: -0.35 + rng() * 0.7,
    halo,
    floorBase: 0.7,
    stair: false
  };
}

function createOrbiter(bank, rng) {
  const figure = new THREE.Group();
  const core = sphere(0.27, bank.glow, 12, 8);
  figure.add(core);
  const cage = torus(0.58, 0.045, bank.accent, 6, 28);
  cage.rotation.x = Math.PI / 2;
  figure.add(cage);
  const axisRing = torus(0.45, 0.03, bank.ink, 6, 24);
  axisRing.rotation.y = Math.PI / 2;
  figure.add(axisRing);
  return {
    mesh: figure,
    mode: 'orbiter',
    phase: rng() * Math.PI * 2,
    speed: 0.38 + rng() * 0.3,
    radius: 1.7 + rng() * 0.75,
    height: 2.35 + rng() * 0.55,
    cage,
    axisRing
  };
}

function createWorld(seed) {
  if (cityRoot) {
    stage.remove(cityRoot);
    const geometries = new Set();
    const materials = new Set();
    cityRoot.traverse(object => {
      if (object.geometry) geometries.add(object.geometry);
      if (object.material) {
        const list = Array.isArray(object.material) ? object.material : [object.material];
        list.forEach(material => materials.add(material));
      }
    });
    geometries.forEach(geometry => geometry.dispose());
    materials.forEach(material => material.dispose());
  }

  movers = [];
  spinners = [];
  const theme = THEMES[themeKey];
  materialBank = createMaterials(theme);
  cityRoot = new THREE.Group();
  const rng = makeRandom(seed);
  const occupied = new Map();

  const keyOf = (x, y, z) => x + '|' + y + '|' + z;

  GRAVITY_AXES.forEach((gravity, gravityIndex) => {
    const tangentA = gravity.tangentA;
    const tangentB = gravity.tangentB;

    for (let route = 0; route < ROUTE_COUNT; route++) {
      const point = [0, 0, 0];
      const startPlaneA = randomInt(rng, -3, 3);
      const startPlaneB = randomInt(rng, -3, 3);
      point[tangentA] = startPlaneA;
      point[tangentB] = startPlaneB;
      point[gravity.upIndex] = randomInt(rng, -1, 1);

      let lastDirection = null;
      for (let step = 0; step < ROUTE_STEPS; step++) {
        if (step > 0) {
          const directions = [];
          for (const axis of [0, 1, 2]) {
            if (axis === gravity.upIndex && step % 5 !== 0) continue;
            for (const sign of [-1, 1]) {
              const delta = [0, 0, 0];
              delta[axis] = sign;
              directions.push({ delta, axis });
            }
          }

          let best = null;
          let bestScore = -Infinity;
          for (const direction of directions) {
            const delta = direction.delta;
            const axis = direction.axis;
            const next = [point[0] + delta[0], point[1] + delta[1], point[2] + delta[2]];
            const distance = Math.max(Math.abs(next[0]), Math.abs(next[1]), Math.abs(next[2]));
            let score = rng() * 3.2;
            if (occupied.has(keyOf(next[0], next[1], next[2]))) score -= 22;
            if (distance > 7) score -= 9;
            score -= (Math.abs(next[0]) + Math.abs(next[1]) + Math.abs(next[2])) * 0.035;
            if (lastDirection) {
              const same = delta[0] === lastDirection[0] && delta[1] === lastDirection[1] && delta[2] === lastDirection[2];
              const reverse = delta[0] === -lastDirection[0] && delta[1] === -lastDirection[1] && delta[2] === -lastDirection[2];
              if (same) score += 1.35;
              if (reverse) score -= 5.5;
              if (axis !== gravity.upIndex && lastDirection[gravity.upIndex] !== 0) score += 0.4;
            }
            if (score > bestScore) {
              bestScore = score;
              best = { next, delta };
            }
          }

          if (!best || bestScore < -8) break;
          point[0] = best.next[0];
          point[1] = best.next[1];
          point[2] = best.next[2];
          lastDirection = best.delta;
        }

        const key = keyOf(point[0], point[1], point[2]);
        if (occupied.has(key)) continue;
        let kind = chooseModuleKind(rng);
        if (step === 0 && kind === 'beacon') kind = 'terrace';
        occupied.set(key, {
          x: point[0], y: point[1], z: point[2],
          gravity,
          gravityIndex,
          kind
        });
      }
    }
  });

  let moduleCount = 0;
  occupied.forEach(data => {
    const modulePack = buildModule(data.kind, materialBank, rng);
    const pivot = new THREE.Group();
    pivot.rotation.set(data.gravity.rotation[0], data.gravity.rotation[1], data.gravity.rotation[2]);
    pivot.position.set(data.x * GRID, data.y * GRID, data.z * GRID);

    const moduleObject = modulePack.object;
    moduleObject.rotation.y = randomPick(rng, [0, Math.PI / 2, Math.PI, -Math.PI / 2]);
    pivot.add(moduleObject);
    cityRoot.add(pivot);
    moduleCount += 1;

    if (modulePack.walkable && rng() < 0.46) {
      const walker = createWalker(materialBank, rng);
      walker.stair = modulePack.stair;
      walker.floorBase = modulePack.floorBase;
      moduleObject.add(walker.mesh);
      movers.push(walker);
    } else if (data.kind === 'beacon' && rng() < 0.68) {
      const orbiter = createOrbiter(materialBank, rng);
      moduleObject.add(orbiter.mesh);
      movers.push(orbiter);
    } else if (data.kind === 'gateway' && rng() < 0.28) {
      const orbiter = createOrbiter(materialBank, rng);
      orbiter.radius = 1.25;
      orbiter.height = 4.15;
      moduleObject.add(orbiter.mesh);
      movers.push(orbiter);
    }
  });

  stage.add(cityRoot);
  worldStats = { modules: moduleCount, inhabitants: movers.length };
  recenterWorld();
  animateFigures(performance.now());
}

function recenterWorld() {
  if (!cityRoot || !controls || !camera) return;
  cityRoot.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(cityRoot);
  if (bounds.isEmpty()) return;
  const center = bounds.getCenter(new THREE.Vector3());
  if (!Number.isFinite(center.x) || !Number.isFinite(center.y) || !Number.isFinite(center.z)) return;
  const shift = center.clone().sub(worldCenter);
  worldCenter.copy(center);
  controls.target.copy(center);
  camera.position.add(shift);
}

function animateFigures(nowMs) {
  const seconds = nowMs * 0.001;
  for (const mover of movers) {
    const phase = seconds * mover.speed + mover.phase;
    if (mover.mode === 'walker') {
      const z = Math.sin(phase) * mover.range;
      const x = mover.lateral + Math.sin(phase * 0.43) * 0.24;
      let y = mover.floorBase;
      if (mover.stair) y = mover.floorBase + Math.max(0, z + 3.25) * 0.26;
      y += Math.sin(phase * 2.1) * 0.09;
      mover.mesh.position.set(x, y, z);
      mover.mesh.rotation.y = Math.cos(phase) >= 0 ? 0 : Math.PI;
      mover.halo.rotation.z = phase * 0.55;
    } else {
      const angle = seconds * mover.speed + mover.phase;
      mover.mesh.position.set(
        Math.cos(angle) * mover.radius,
        mover.height + Math.sin(angle * 1.6) * 0.34,
        Math.sin(angle) * mover.radius
      );
      mover.mesh.rotation.y = -angle * 0.8;
      mover.cage.rotation.z = angle * 1.05;
      mover.axisRing.rotation.x = angle * 0.72;
    }
  }
  for (const spinner of spinners) {
    spinner.object.rotation.z = seconds * spinner.speed;
    spinner.object.rotation.y = seconds * spinner.speed * 0.62;
  }
}

function applyTheme(key) {
  themeKey = key in THEMES ? key : 'paper';
  const theme = THEMES[themeKey];
  document.documentElement.dataset.theme = theme.css;
  if (stage) {
    stage.background = new THREE.Color(theme.bg);
    stage.fog = new THREE.Fog(theme.bg, theme.fogNear, theme.fogFar);
  }
  if (ambientLight) ambientLight.intensity = theme.ambient;
  if (keyLight) keyLight.intensity = theme.sunlight;
  return theme;
}

function aspectRatio() {
  return Math.max(window.innerWidth / Math.max(window.innerHeight, 1), 0.3);
}

function frustumHeight(aspect = aspectRatio()) {
  return Math.max(60, 50 / Math.max(aspect, 0.35));
}

function responsiveZoom(baseZoom) {
  const aspect = aspectRatio();
  if (aspect < 0.72) return baseZoom * 1.08;
  if (aspect < 1) return baseZoom * 1.03;
  return baseZoom;
}

function updateProjection() {
  if (!camera) return;
  const aspect = aspectRatio();
  const height = frustumHeight(aspect);
  camera.left = -height * aspect;
  camera.right = height * aspect;
  camera.top = height;
  camera.bottom = -height;
  camera.updateProjectionMatrix();
}

function init(initialTheme = 'paper') {
  applyTheme(initialTheme);
  stage = new THREE.Scene();
  stage.background = new THREE.Color(THEMES[themeKey].bg);
  stage.fog = new THREE.Fog(THEMES[themeKey].bg, THEMES[themeKey].fogNear, THEMES[themeKey].fogFar);

  const aspect = aspectRatio();
  const height = frustumHeight(aspect);
  camera = new THREE.OrthographicCamera(-height * aspect, height * aspect, height, -height, 1, 1200);
  camera.position.set(CAMERA_VIEWS[0].offset[0], CAMERA_VIEWS[0].offset[1], CAMERA_VIEWS[0].offset[2]);
  camera.zoom = responsiveZoom(CAMERA_VIEWS[0].zoom);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, SMALL_SCREEN ? 1.6 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const mount = document.getElementById('sceneMount') || document.body;
  mount.appendChild(renderer.domElement);

  ambientLight = new THREE.AmbientLight(0xffffff, THEMES[themeKey].ambient);
  stage.add(ambientLight);
  keyLight = new THREE.DirectionalLight(0xffffff, THEMES[themeKey].sunlight);
  keyLight.position.set(86, 148, 62);
  stage.add(keyLight);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.enablePan = false;
  controls.enableZoom = true;
  controls.enableRotate = true;
  controls.touches.ONE = THREE.TOUCH.ROTATE;
  controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
  controls.minAzimuthAngle = -Infinity;
  controls.maxAzimuthAngle = Infinity;
  controls.minPolarAngle = 0;
  controls.maxPolarAngle = Math.PI;
  controls.rotateSpeed = SMALL_SCREEN ? 1.0 : 0.82;
  controls.zoomSpeed = 0.9;
  controls.autoRotateSpeed = autoRotateSpeed;
  controls.minZoom = 0.5;
  controls.maxZoom = 3.5;
  autoRotateEnabled = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  controls.autoRotate = autoRotateEnabled;

  window.addEventListener('resize', handleResize);
  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', handlePointerDown);
  canvas.addEventListener('pointermove', handlePointerMove);
  canvas.addEventListener('pointerup', handlePointerUp);
  canvas.addEventListener('pointercancel', handlePointerCancel);
  canvas.addEventListener('wheel', handleWheel, { passive: true });
  canvas.addEventListener('contextmenu', event => event.preventDefault());

  generation = 1;
  createWorld(nextSeed());
  hooks.onWorldChange?.(getWorldInfo(), 'init');
}

function nextSeed() {
  return ((Date.now() & 0xFFFFFFFF) ^ Math.floor(Math.random() * 0xFFFFFFFF)) >>> 0;
}

function handlePointerDown(event) {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  cameraTween = null;
  if (controls) controls.autoRotate = autoRotateEnabled;
  activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY, moved: 0 });
  if (activePointers.size === 1) {
    pendingTap = { id: event.pointerId, x: event.clientX, y: event.clientY, time: performance.now() };
  } else {
    pendingTap = null;
    hooks.onExplore?.('zoom');
  }
}

function handlePointerMove(event) {
  const pointer = activePointers.get(event.pointerId);
  if (!pointer) return;
  const dx = event.clientX - pointer.x;
  const dy = event.clientY - pointer.y;
  pointer.moved += Math.hypot(dx, dy);
  pointer.x = event.clientX;
  pointer.y = event.clientY;

  if (activePointers.size >= 2) {
    if (pointer.moved > 4) hooks.onExplore?.('zoom');
    pendingTap = null;
  } else if (pointer.moved > 10) {
    cameraTween = null;
    hooks.onExplore?.('rotate');
    pendingTap = null;
  }
}

function handlePointerUp(event) {
  const pointer = activePointers.get(event.pointerId);
  if (pointer && activePointers.size === 1 && pendingTap && pendingTap.id === event.pointerId) {
    const distance = Math.hypot(event.clientX - pendingTap.x, event.clientY - pendingTap.y);
    const duration = performance.now() - pendingTap.time;
    if (distance <= 9 && duration <= 420) regenerateWorld('tap');
  }
  activePointers.delete(event.pointerId);
  pendingTap = null;
}

function handlePointerCancel(event) {
  activePointers.delete(event.pointerId);
  pendingTap = null;
}

function handleWheel() {
  cameraTween = null;
  hooks.onExplore?.('zoom');
}

function handleResize() {
  if (!camera || !renderer) return;
  updateProjection();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, SMALL_SCREEN ? 1.6 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function regenerateWorld(source = 'button') {
  generation += 1;
  createWorld(nextSeed());
  const info = getWorldInfo();
  hooks.onWorldChange?.(info, source);
  return info;
}

function startTween(targetPosition, targetZoom, target) {
  if (!controls || !camera) return;
  cameraTween = {
    started: performance.now(),
    duration: 680,
    fromPosition: camera.position.clone(),
    toPosition: targetPosition.clone(),
    fromZoom: camera.zoom,
    toZoom: targetZoom,
    fromTarget: controls.target.clone(),
    toTarget: target.clone()
  };
  controls.autoRotate = false;
}

function advanceTween(now) {
  if (!cameraTween) return;
  const progress = Math.min(1, (now - cameraTween.started) / cameraTween.duration);
  const eased = 1 - Math.pow(1 - progress, 3);
  camera.position.lerpVectors(cameraTween.fromPosition, cameraTween.toPosition, eased);
  camera.zoom = THREE.MathUtils.lerp(cameraTween.fromZoom, cameraTween.toZoom, eased);
  camera.updateProjectionMatrix();
  controls.target.lerpVectors(cameraTween.fromTarget, cameraTween.toTarget, eased);
  camera.lookAt(controls.target);
  if (progress >= 1) {
    cameraTween = null;
    controls.autoRotate = autoRotateEnabled;
    controls.update(0);
  }
}

function setView(index) {
  const normalized = ((index % CAMERA_VIEWS.length) + CAMERA_VIEWS.length) % CAMERA_VIEWS.length;
  viewIndex = normalized;
  const preset = CAMERA_VIEWS[normalized];
  const target = worldCenter.clone();
  const position = target.clone().add(new THREE.Vector3(preset.offset[0], preset.offset[1], preset.offset[2]));
  startTween(position, responsiveZoom(preset.zoom), target);
  return { index: normalized, name: ['Diagonal', 'Top', 'Low', 'Side'][normalized] };
}

function cycleView() {
  return setView(viewIndex + 1);
}

function setTheme(key) {
  if (!(key in THEMES)) return getState();
  applyTheme(key);
  generation += 1;
  createWorld(nextSeed());
  hooks.onWorldChange?.(getWorldInfo(), 'theme');
  return getState();
}

function cycleTheme() {
  const keys = Object.keys(THEMES);
  return setTheme(keys[(keys.indexOf(themeKey) + 1) % keys.length]);
}

function setAutoRotate(value) {
  autoRotateEnabled = Boolean(value);
  if (controls && !cameraTween) controls.autoRotate = autoRotateEnabled;
  return autoRotateEnabled;
}

function toggleAutoRotate() {
  return setAutoRotate(!autoRotateEnabled);
}

function getWorldInfo() {
  return {
    generation,
    structures: worldStats.modules,
    inhabitants: worldStats.inhabitants,
    theme: themeKey,
    compact: SMALL_SCREEN
  };
}

function getState() {
  return {
    theme: themeKey,
    themeLabel: THEMES[themeKey].label,
    viewIndex,
    viewName: ['Diagonal', 'Top', 'Low', 'Side'][viewIndex],
    autoRotate: autoRotateEnabled
  };
}

function getCameraState() {
  if (!camera || !controls) return null;
  const offset = camera.position.clone().sub(controls.target);
  const spherical = new THREE.Spherical().setFromVector3(offset);
  return {
    azimuth: spherical.theta,
    polar: spherical.phi,
    radius: spherical.radius,
    zoom: camera.zoom,
    target: { x: controls.target.x, y: controls.target.y, z: controls.target.z }
  };
}

function animate(now = performance.now()) {
  requestAnimationFrame(animate);
  const rawDelta = lastFrame ? (now - lastFrame) / 1000 : 0;
  lastFrame = now;
  const deltaSeconds = Math.min(Math.max(rawDelta, 0), 0.25);
  if (cameraTween) advanceTween(now);
  else controls.update(deltaSeconds);
  animateFigures(now);
  renderer.render(stage, camera);
}

export const vertigoApp = {
  init,
  start() {
    if (!renderer) return;
    lastFrame = 0;
    animate();
  },
  setHooks(nextHooks) {
    hooks = { ...hooks, ...nextHooks };
  },
  regenerate() {
    return regenerateWorld('button');
  },
  cycleView,
  setView,
  cycleTheme,
  setTheme,
  setAutoRotate,
  toggleAutoRotate,
  getWorldInfo,
  getState,
  getCameraState
};

