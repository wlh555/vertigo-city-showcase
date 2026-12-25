import * as THREE from 'three';
import { OrbitControls } from '../vendor/three/OrbitControls.js';

const COMPACT_DEVICE = window.matchMedia('(max-width: 700px)').matches
    || (typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4);

const BASE_CONFIG = {
    scale: 8,
    civilizations: 3,
    walkersPerCiv: COMPACT_DEVICE ? 6 : 8,
    steps: COMPACT_DEVICE ? 34 : 40
};

export const THEMES = {
    paper: {
        label: '纸本手稿', css: 'paper', bgColor: 0xE8E3D9, blockColor: 0xF0F0F0,
        lineColor: 0x1A1A1A, figureColor: 0x2B2B2B, ambient: 0.65, directional: 0.80,
        fogNear: 50, fogFar: 300
    },
    blueprint: {
        label: '蓝晒建筑', css: 'blueprint', bgColor: 0x0D3553, blockColor: 0xD9EAF7,
        lineColor: 0x0B2A43, figureColor: 0x11314C, ambient: 0.78, directional: 0.88,
        fogNear: 58, fogFar: 330
    },
    night: {
        label: '夜光城市', css: 'night', bgColor: 0x0F131B, blockColor: 0x243044,
        lineColor: 0xE7C777, figureColor: 0xF1C76D, ambient: 0.9, directional: 0.95,
        fogNear: 55, fogFar: 320
    }
};

export const VIEWS = [
    { name: '斜俯视', offset: [105, 100, 105], zoom: 1.0 },
    { name: '正俯视', offset: [0.01, 160, 0.01], zoom: 0.82 },
    { name: '低机位', offset: [145, 46, 105], zoom: 0.96 },
    { name: '侧逆光', offset: [135, 82, -100], zoom: 0.98 }
];

const CONFIG = { ...BASE_CONFIG, ...THEMES.paper };
let currentThemeKey = 'paper';
let currentViewIndex = 0;
let generation = 0;
let stateAutoRotate = true;
let cameraTween = null;
let lastFrameTime = 0;

let scene, camera, renderer, controls;
let ambientLight, dirLight;
let cityGroup;
let animatedInhabitants = [];
let worldCenter = new THREE.Vector3();
let hooks = {};

const activePointers = new Map();
let tapCandidate = null;

function getAspect() {
    return Math.max(window.innerWidth / Math.max(window.innerHeight, 1), 0.3);
}

function getFrustumSize(aspect = getAspect()) {
    return Math.max(60, 50 / Math.max(aspect, 0.35));
}

function getResponsiveZoom(baseZoom) {
    const aspect = getAspect();
    if (aspect < 0.72) return baseZoom * 1.08;
    if (aspect < 1) return baseZoom * 1.03;
    return baseZoom;
}

function applyThemeValues(key) {
    const theme = THEMES[key] || THEMES.paper;
    currentThemeKey = key in THEMES ? key : 'paper';
    Object.assign(CONFIG, theme);
    document.documentElement.dataset.theme = theme.css;
    if (scene) {
        scene.background = new THREE.Color(theme.bgColor);
        scene.fog = new THREE.Fog(theme.bgColor, theme.fogNear, theme.fogFar);
    }
    if (ambientLight) ambientLight.intensity = theme.ambient;
    if (dirLight) dirLight.intensity = theme.directional;
    return theme;
}

function updateCameraFrustum() {
    if (!camera) return;
    const aspect = getAspect();
    const d = getFrustumSize(aspect);
    camera.left = -d * aspect;
    camera.right = d * aspect;
    camera.top = d;
    camera.bottom = -d;
    camera.updateProjectionMatrix();
}

function init(initialTheme = 'paper') {
    currentThemeKey = initialTheme in THEMES ? initialTheme : 'paper';
    applyThemeValues(currentThemeKey);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(CONFIG.bgColor);
    scene.fog = new THREE.Fog(CONFIG.bgColor, CONFIG.fogNear, CONFIG.fogFar);

    const aspect = getAspect();
    const d = getFrustumSize(aspect);
    camera = new THREE.OrthographicCamera(-d * aspect, d * aspect, d, -d, 1, 1000);

    const initialView = VIEWS[0];
    camera.position.set(initialView.offset[0], initialView.offset[1], initialView.offset[2]);
    camera.zoom = getResponsiveZoom(initialView.zoom);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, COMPACT_DEVICE ? 1.6 : 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const mount = document.getElementById('sceneMount') || document.body;
    mount.appendChild(renderer.domElement);

    ambientLight = new THREE.AmbientLight(0xffffff, CONFIG.ambient);
    scene.add(ambientLight);

    dirLight = new THREE.DirectionalLight(0xffffff, CONFIG.directional);
    dirLight.position.set(80, 150, 60);
    scene.add(dirLight);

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
    controls.rotateSpeed = COMPACT_DEVICE ? 1.0 : 0.82;
    controls.zoomSpeed = 0.9;
    controls.minZoom = 0.5;
    controls.maxZoom = 3.5;
    controls.autoRotateSpeed = 1.2;
    stateAutoRotate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    controls.autoRotate = stateAutoRotate;

    window.addEventListener('resize', onWindowResize);
    const canvas = renderer.domElement;
    canvas.addEventListener('pointerdown', handlePointerDown);
    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerup', handlePointerUp);
    canvas.addEventListener('pointercancel', handlePointerCancel);
    canvas.addEventListener('wheel', handleWheel, { passive: true });
    canvas.addEventListener('contextmenu', event => event.preventDefault());

    generation = 1;
    generateWorld();
    hooks.onWorldChange?.(getWorldInfo(), 'init');
}

function markExplore(task) {
    hooks.onExplore?.(task);
}

function handlePointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    cameraTween = null;
    if (controls) controls.autoRotate = stateAutoRotate;

    activePointers.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
        moved: 0
    });

    if (activePointers.size === 1) {
        tapCandidate = {
            id: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            startTime: performance.now()
        };
    } else {
        tapCandidate = null;
        markExplore('zoom');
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
        if (pointer.moved > 4) markExplore('zoom');
        tapCandidate = null;
    } else if (pointer.moved > 10) {
        cameraTween = null;
        markExplore('rotate');
        tapCandidate = null;
    }
}

function handlePointerUp(event) {
    const pointer = activePointers.get(event.pointerId);
    if (pointer && activePointers.size === 1 && tapCandidate && tapCandidate.id === event.pointerId) {
        const distance = Math.hypot(event.clientX - tapCandidate.startX, event.clientY - tapCandidate.startY);
        const duration = performance.now() - tapCandidate.startTime;
        if (distance <= 9 && duration <= 420) {
            regenerateWorld('tap');
        }
    }
    activePointers.delete(event.pointerId);
    tapCandidate = null;
}

function handlePointerCancel(event) {
    activePointers.delete(event.pointerId);
    tapCandidate = null;
}

function handleWheel() {
    cameraTween = null;
    markExplore('zoom');
}

function createMaterial() {
    return new THREE.MeshLambertMaterial({
        color: CONFIG.blockColor,
        flatShading: true
    });
}

function addInkLines(mesh, geometry) {
    const edges = new THREE.EdgesGeometry(geometry, 20);
    const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: CONFIG.lineColor, linewidth: 1.5 }));
    mesh.add(line);
}

// --- ANIMATED CHARACTER ---
function createInhabitant(parentType) {
    const group = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({ color: CONFIG.figureColor });

    const type = Math.random();
    const height = 0.9 + Math.random() * 0.3;
    const width = 0.8 + Math.random() * 0.4;
    const headSize = 0.22 * width;

    // Character Data Object to store limb references and motion logic
    const characterData = {
        mesh: group,
        type: type < 0.3 ? 'monk' : 'walker',
        parentType: parentType,
        limbs: [], // Array of parts to rotate
        // REDUCED SPEED HERE: Was 0.01 base, now 0.003
        speed: 0.003 + Math.random() * 0.003,
        moveSpeed: 0.02 + Math.random() * 0.02, // Spatial speed
        offset: Math.random() * 100, // Random phase
        direction: Math.random() > 0.5 ? 1 : -1 // Movement direction (1 or -1 along Z)
    };

    const headGeo = new THREE.SphereGeometry(headSize, 8, 8);
    const head = new THREE.Mesh(headGeo, mat);

    if (characterData.type === 'monk') {
        // Monk (Robed) - Minimal animation (maybe bobbing)
        const bodyH = 1.6 * height;
        const bodyGeo = new THREE.CylinderGeometry(0.15 * width, 0.55 * width, bodyH, 7);
        const body = new THREE.Mesh(bodyGeo, mat);
        body.position.y = bodyH / 2;
        group.add(body);
        head.position.y = bodyH + headSize;
        group.add(head);

    } else {
        // Walker (Detailed) - Full limb animation
        const torsoH = 0.7 * height;
        const torsoW = 0.45 * width;
        const torsoGeo = new THREE.BoxGeometry(torsoW, torsoH, 0.25 * width);
        const torso = new THREE.Mesh(torsoGeo, mat);
        torso.position.y = (0.85 * height) + (torsoH / 2);
        group.add(torso);

        head.position.y = torso.position.y + (torsoH / 2) + headSize + 0.05;
        group.add(head);

        // Pivot points for limbs are crucial for rotation
        // Legs
        const legH = 0.85 * height;
        const legW = 0.14 * width;
        const legGeo = new THREE.BoxGeometry(legW, legH, 0.15 * width);
        // Shift geometry so pivot is at top
        legGeo.translate(0, -legH / 2, 0);

        const leftLeg = new THREE.Mesh(legGeo, mat);
        leftLeg.position.set(-0.12 * width, 0.85 * height, 0);
        group.add(leftLeg);

        const rightLeg = new THREE.Mesh(legGeo, mat);
        rightLeg.position.set(0.12 * width, 0.85 * height, 0);
        group.add(rightLeg);

        // Arms
        const armH = 0.65 * height;
        const armW = 0.11 * width;
        const armGeo = new THREE.BoxGeometry(armW, armH, 0.1 * width);
        armGeo.translate(0, -armH / 2, 0);

        const leftArm = new THREE.Mesh(armGeo, mat);
        leftArm.position.set(-(torsoW / 2 + armW / 2), torso.position.y + torsoH / 2 - 0.1, 0);
        group.add(leftArm);

        const rightArm = new THREE.Mesh(armGeo, mat);
        rightArm.position.set((torsoW / 2 + armW / 2), torso.position.y + torsoH / 2 - 0.1, 0);
        group.add(rightArm);

        // Store references for animation loop
        characterData.limbs = {
            leftLeg, rightLeg, leftArm, rightArm
        };
    }

    // Set initial rotation based on direction
    if (characterData.direction === -1) group.rotation.y = Math.PI;

    group.scale.setScalar(1.6);
    return characterData;
}

// --- Architectural Elements (Preserved) ---
function createWindowBalcony() {
    const group = new THREE.Group();
    const s = CONFIG.scale;
    const balconyD = s * 0.3; const balconyH = s * 0.1; const balconyW = s * 0.6;
    const baseGeo = new THREE.BoxGeometry(balconyW, balconyH, balconyD);
    const base = new THREE.Mesh(baseGeo, createMaterial());
    base.position.set(0, -s * 0.2, balconyD / 2);
    addInkLines(base, baseGeo);
    group.add(base);
    const winW = s * 0.4; const winH = s * 0.5;
    const winGeo = new THREE.PlaneGeometry(winW, winH);
    const winMat = new THREE.MeshBasicMaterial({ color: CONFIG.figureColor });
    const win = new THREE.Mesh(winGeo, winMat);
    win.position.set(0, s * 0.1, 0.05);
    group.add(win);
    const shape = new THREE.Shape();
    const frameW = s * 0.5; const frameH = s * 0.6; const thickness = s * 0.05;
    shape.moveTo(-frameW / 2, -frameH / 2); shape.lineTo(-frameW / 2, 0);
    shape.absarc(0, 0, frameW / 2, Math.PI, 0, true); shape.lineTo(frameW / 2, -frameH / 2);
    const innerPath = new THREE.Path();
    const innerW = frameW / 2 - thickness;
    innerPath.moveTo(-innerW, -frameH / 2); innerPath.lineTo(-innerW, 0);
    innerPath.absarc(0, 0, innerW, Math.PI, 0, true); innerPath.lineTo(innerW, -frameH / 2);
    shape.holes.push(innerPath);
    const extrudeSettings = { depth: s * 0.1, bevelEnabled: false, curveSegments: 12 };
    const frameGeo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
    frameGeo.center();
    const frame = new THREE.Mesh(frameGeo, createMaterial());
    frame.position.set(0, s * 0.1, s * 0.05);
    addInkLines(frame, frameGeo);
    group.add(frame);
    const railH = s * 0.2;
    const railGeo = new THREE.BoxGeometry(s * 0.02, railH, s * 0.02);
    const railMat = new THREE.MeshBasicMaterial({ color: CONFIG.lineColor });
    for (let i = -2; i <= 2; i++) {
        const rail = new THREE.Mesh(railGeo, railMat);
        rail.position.set(i * (balconyW / 5), -s * 0.2 + (railH / 2) + (balconyH / 2), balconyD * 0.8);
        group.add(rail);
    }
    const railTopGeo = new THREE.BoxGeometry(balconyW, s * 0.02, s * 0.02);
    const railTop = new THREE.Mesh(railTopGeo, railMat);
    railTop.position.set(0, -s * 0.2 + railH + (balconyH / 2), balconyD * 0.8);
    group.add(railTop);
    return group;
}

function createStairs() {
    const group = new THREE.Group();
    const stepCount = 6;
    const size = CONFIG.scale;
    const stepHeight = size / stepCount;
    const stepDepth = size / stepCount;
    const geo = new THREE.BoxGeometry(size, stepHeight, stepDepth);
    const mat = createMaterial();
    const hasRails = Math.random() < 0.3;
    const railMat = new THREE.MeshBasicMaterial({ color: CONFIG.lineColor });
    const railH = size * 0.35;
    const railThick = size * 0.02;
    for (let i = 0; i < stepCount; i++) {
        const step = new THREE.Mesh(geo, mat);
        const xPos = 0;
        const yPos = (i * stepHeight) - (size / 2) + (stepHeight / 2);
        const zPos = (i * stepDepth) - (size / 2) + (stepDepth / 2);
        step.position.set(xPos, yPos, zPos);
        addInkLines(step, geo);
        group.add(step);
        if (hasRails) {
            const pGeo = new THREE.BoxGeometry(railThick, railH, railThick);
            const p1 = new THREE.Mesh(pGeo, railMat);
            p1.position.set(-size / 2 + railThick * 2, yPos + stepHeight / 2 + railH / 2, zPos);
            group.add(p1);
            const p2 = new THREE.Mesh(pGeo, railMat);
            p2.position.set(size / 2 - railThick * 2, yPos + stepHeight / 2 + railH / 2, zPos);
            group.add(p2);
        }
    }
    if (hasRails) {
        const railLen = size * 1.5;
        const handrailGeo = new THREE.BoxGeometry(railThick, railThick, railLen);
        const h1 = new THREE.Mesh(handrailGeo, railMat);
        h1.rotation.x = -Math.PI / 4;
        h1.position.set(-size / 2 + railThick * 2, size * 0.35, 0);
        group.add(h1);
        const h2 = new THREE.Mesh(handrailGeo, railMat);
        h2.rotation.x = -Math.PI / 4;
        h2.position.set(size / 2 - railThick * 2, size * 0.35, 0);
        group.add(h2);
    }
    const baseGeo = new THREE.BoxGeometry(size, size / 2, size);
    const base = new THREE.Mesh(baseGeo, mat);
    base.position.set(0, -size / 2, 0);
    return group;
}

function createGrandDoor() {
    const group = new THREE.Group();
    const s = CONFIG.scale;
    const blockGeo = new THREE.BoxGeometry(s, s, s);
    const block = new THREE.Mesh(blockGeo, createMaterial());
    addInkLines(block, blockGeo);
    group.add(block);
    const doorW = s * 0.5; const doorH = s * 0.7;
    const doorGeo = new THREE.PlaneGeometry(doorW, doorH);
    const doorMat = new THREE.MeshBasicMaterial({ color: CONFIG.lineColor });
    const door = new THREE.Mesh(doorGeo, doorMat);
    door.position.set(0, -s * 0.1, s / 2 + 0.05);
    group.add(door);
    const platW = s * 0.6; const platD = s * 0.5; const platH = s * 0.05;
    const platGeo = new THREE.BoxGeometry(platW, platH, platD);
    const platform = new THREE.Mesh(platGeo, createMaterial());
    platform.position.set(0, -s * 0.45, s / 2 + platD / 2);
    addInkLines(platform, platGeo);
    group.add(platform);
    const corbelGeo = new THREE.BoxGeometry(s * 0.1, s * 0.2, s * 0.2);
    const c1 = new THREE.Mesh(corbelGeo, createMaterial());
    c1.position.set(-platW / 3, -s * 0.45 - s * 0.1, s / 2 + s * 0.1);
    addInkLines(c1, corbelGeo);
    group.add(c1);
    const c2 = c1.clone();
    c2.position.set(platW / 3, -s * 0.45 - s * 0.1, s / 2 + s * 0.1);
    group.add(c2);
    const railMat = new THREE.LineBasicMaterial({ color: CONFIG.lineColor });
    const postGeo = new THREE.BoxGeometry(s * 0.02, s * 0.25, s * 0.02);
    const postMat = new THREE.MeshBasicMaterial({ color: CONFIG.lineColor });
    const corners = [[-platW / 2, platD / 2], [platW / 2, platD / 2], [-platW / 2, -platD / 2], [platW / 2, -platD / 2]];
    corners.forEach(([cx, cz]) => {
        const post = new THREE.Mesh(postGeo, postMat);
        post.position.set(cx, -s * 0.45 + s * 0.125, s / 2 + platD / 2 + cz);
        if (cz > 0 || Math.abs(cx) > 0) group.add(post);
    });
    const railGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-platW / 2, 0, 0), new THREE.Vector3(-platW / 2, 0, platD),
        new THREE.Vector3(platW / 2, 0, platD), new THREE.Vector3(platW / 2, 0, 0)
    ]);
    const handrail = new THREE.Line(railGeo, railMat);
    handrail.position.set(0, -s * 0.45 + s * 0.25, s / 2 + platD / 2 - platD / 2);
    group.add(handrail);
    return group;
}

function createArchway() {
    const shape = new THREE.Shape();
    const w = CONFIG.scale / 2;
    const h = CONFIG.scale / 2;
    shape.moveTo(-w, -h); shape.lineTo(-w, h);
    shape.lineTo(w, h); shape.lineTo(w, -h);
    const hole = new THREE.Path();
    const archW = w * 0.6; const archH = h * 0.4;
    hole.moveTo(-archW, -h); hole.lineTo(-archW, archH);
    hole.absarc(0, archH, archW, Math.PI, 0, true); hole.lineTo(archW, -h);
    shape.holes.push(hole);
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: CONFIG.scale, bevelEnabled: false, curveSegments: 16 });
    geometry.center();
    const mesh = new THREE.Mesh(geometry, createMaterial());
    addInkLines(mesh, geometry);
    return mesh;
}

function createArcade() {
    const shape = new THREE.Shape();
    const w = CONFIG.scale / 2;
    const h = CONFIG.scale / 2;
    shape.moveTo(-w, -h); shape.lineTo(-w, h);
    shape.lineTo(w, h); shape.lineTo(w, -h);
    const gap = w * 0.15; const radius = w * 0.25; const archTop = h * 0.1;
    const h1 = new THREE.Path(); const c1 = -w / 2;
    h1.moveTo(c1 - radius, -h); h1.lineTo(c1 - radius, archTop);
    h1.absarc(c1, archTop, radius, Math.PI, 0, true); h1.lineTo(c1 + radius, -h);
    shape.holes.push(h1);
    const h2 = new THREE.Path(); const c2 = w / 2;
    h2.moveTo(c2 - radius, -h); h2.lineTo(c2 - radius, archTop);
    h2.absarc(c2, archTop, radius, Math.PI, 0, true); h2.lineTo(c2 + radius, -h);
    shape.holes.push(h2);
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: CONFIG.scale, bevelEnabled: false, curveSegments: 12 });
    geometry.center();
    const mesh = new THREE.Mesh(geometry, createMaterial());
    addInkLines(mesh, geometry);
    return mesh;
}

function createSolidBlock() {
    const geometry = new THREE.BoxGeometry(CONFIG.scale, CONFIG.scale, CONFIG.scale);
    const mesh = new THREE.Mesh(geometry, createMaterial());
    addInkLines(mesh, geometry);
    return mesh;
}

function generateWorld() {
    if (cityGroup) {
        scene.remove(cityGroup);
        cityGroup.traverse(o => {
            if (o.geometry) o.geometry.dispose();
            if (o.material) {
                const materials = Array.isArray(o.material) ? o.material : [o.material];
                materials.forEach(material => material.dispose());
            }
        });
    }
    cityGroup = new THREE.Group();
    animatedInhabitants = []; // Clear old animations

    const occupied = new Map();
    const spacing = CONFIG.scale;

    const civilizations = [
        { gravityAxis: 'y' },
        { gravityAxis: 'x' },
        { gravityAxis: 'z' }
    ];

    civilizations.forEach((civ) => {
        const builders = [];
        for (let i = 0; i < CONFIG.walkersPerCiv; i++) {
            builders.push({
                x: 0, y: 0, z: 0,
                prevX: 0, prevY: 0, prevZ: 0,
                axis: Math.floor(Math.random() * 3),
                life: CONFIG.steps,
                lastType: null
            });
        }

        builders.forEach(b => {
            for (let step = 0; step < b.life; step++) {

                b.prevX = b.x; b.prevY = b.y; b.prevZ = b.z;

                if (Math.random() > 0.6) b.axis = Math.floor(Math.random() * 3);
                const dir = Math.random() > 0.5 ? 1 : -1;
                if (b.axis === 0) b.x += dir;
                if (b.axis === 1) b.y += dir;
                if (b.axis === 2) b.z += dir;

                const key = `${b.x},${b.y},${b.z}`;

                if (occupied.has(key)) {
                    const data = occupied.get(key);
                    if (data.type === 'stair') continue;
                    if (Math.random() > 0.2) continue;
                }

                const allowStairs = (b.lastType !== 'stair');

                const rand = Math.random();
                let element;
                let isStairs = false;
                let isFlat = false;
                let currentType = 'block';

                if (allowStairs && rand < 0.35) {
                    element = createStairs();
                    isStairs = true;
                    currentType = 'stair';
                } else if (rand < 0.5) {
                    element = createArchway();
                    currentType = 'arch';
                } else if (rand < 0.6) {
                    element = createGrandDoor();
                    currentType = 'door';
                } else if (rand < 0.7) {
                    element = createArcade();
                    currentType = 'arcade';
                } else {
                    element = createSolidBlock();
                    isFlat = true;
                    currentType = 'block';
                }

                b.lastType = currentType;

                occupied.set(key, {
                    type: currentType,
                    civ: civ,
                    x: b.x, y: b.y, z: b.z
                });

                const pivot = new THREE.Group();
                pivot.add(element);

                if (civ.gravityAxis === 'x') {
                    pivot.rotation.z = Math.PI / 2;
                } else if (civ.gravityAxis === 'z') {
                    pivot.rotation.x = Math.PI / 2;
                }

                const dx = b.x - b.prevX;
                if (Math.abs(dx) > 0) element.rotation.y = Math.PI / 2;

                if ((isFlat || isStairs) && Math.random() > 0.65) {
                    // Pass currentType to creator
                    const charData = createInhabitant(currentType);

                    // Randomize initial position along Z (walking axis)
                    charData.mesh.position.z = (Math.random() - 0.5) * (CONFIG.scale * 0.4);

                    // Y Position Logic
                    if (currentType === 'stair') {
                        // Align to slope y=z+offset
                        // Center of stair block is (0,0,0) in local space
                        // Stairs go from -y to +y as z goes -z to +z (approx slope 1)
                        charData.mesh.position.y = charData.mesh.position.z + 1.0;
                    } else {
                        // Flat surface
                        charData.mesh.position.y = CONFIG.scale * 0.5;
                    }

                    // Slight X jitter for variety (left/right on path)
                    charData.mesh.position.x = (Math.random() - 0.5) * (CONFIG.scale * 0.3);

                    element.add(charData.mesh);
                    animatedInhabitants.push(charData);
                }

                pivot.position.set(b.x * spacing, b.y * spacing, b.z * spacing);
                cityGroup.add(pivot);
            }
        });
    });

    // --- DETAIL PASS ---
    occupied.forEach((data, key) => {
        if (data.type !== 'block') return;
        const { x, y, z, civ } = data;
        const directions = [
            new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0),
            new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0),
            new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1)
        ];
        const gravityUp = new THREE.Vector3(0, 0, 0);
        if (civ.gravityAxis === 'y') gravityUp.set(0, 1, 0);
        if (civ.gravityAxis === 'x') gravityUp.set(1, 0, 0);
        if (civ.gravityAxis === 'z') gravityUp.set(0, 0, 1);
        directions.forEach(dir => {
            if (Math.abs(dir.dot(gravityUp)) > 0.9) return;
            const nx = x + dir.x; const ny = y + dir.y; const nz = z + dir.z;
            const nKey = `${nx},${ny},${nz}`;
            if (!occupied.has(nKey)) {
                const windowBalcony = createWindowBalcony();
                windowBalcony.position.set(
                    x * spacing + (dir.x * spacing * 0.5),
                    y * spacing + (dir.y * spacing * 0.5),
                    z * spacing + (dir.z * spacing * 0.5)
                );
                windowBalcony.up.copy(gravityUp);
                const target = windowBalcony.position.clone().add(dir);
                windowBalcony.lookAt(target);
                const randomRoll = Math.floor(Math.random() * 4) * (Math.PI / 2);
                windowBalcony.rotateZ(randomRoll);
                cityGroup.add(windowBalcony);
            }
        });
    });

    scene.add(cityGroup);
    frameWorld();
}

function frameWorld() {
    if (!cityGroup || !controls || !camera) return;
    cameraTween = null;
    controls.autoRotate = stateAutoRotate;
    cityGroup.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(cityGroup);
    if (box.isEmpty()) return;
    const center = box.getCenter(new THREE.Vector3());
    if (!Number.isFinite(center.x) || !Number.isFinite(center.y) || !Number.isFinite(center.z)) return;
    const delta = center.clone().sub(worldCenter);
    worldCenter.copy(center);
    controls.target.copy(center);
    camera.position.add(delta);
}

function getWorldInfo() {
    return {
        generation,
        structures: cityGroup ? cityGroup.children.length : 0,
        inhabitants: animatedInhabitants.length,
        theme: currentThemeKey,
        compact: COMPACT_DEVICE
    };
}

function getState() {
    return {
        theme: currentThemeKey,
        themeLabel: CONFIG.label,
        viewIndex: currentViewIndex,
        viewName: VIEWS[currentViewIndex].name,
        autoRotate: stateAutoRotate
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

function regenerateWorld(source = 'button') {
    generation += 1;
    generateWorld();
    const info = getWorldInfo();
    hooks.onWorldChange?.(info, source);
    return info;
}

function startCameraTween(toPosition, toZoom, toTarget) {
    if (!controls || !camera) return;
    cameraTween = {
        start: performance.now(),
        duration: 680,
        fromPosition: camera.position.clone(),
        toPosition: toPosition.clone(),
        fromZoom: camera.zoom,
        toZoom,
        fromTarget: controls.target.clone(),
        toTarget: toTarget.clone()
    };
    controls.autoRotate = false;
}

function updateCameraTween(now) {
    if (!cameraTween) return;
    const raw = Math.min(1, (now - cameraTween.start) / cameraTween.duration);
    const eased = 1 - Math.pow(1 - raw, 3);
    camera.position.lerpVectors(cameraTween.fromPosition, cameraTween.toPosition, eased);
    camera.zoom = THREE.MathUtils.lerp(cameraTween.fromZoom, cameraTween.toZoom, eased);
    camera.updateProjectionMatrix();
    controls.target.lerpVectors(cameraTween.fromTarget, cameraTween.toTarget, eased);
    camera.lookAt(controls.target);
    if (raw >= 1) {
        cameraTween = null;
        controls.autoRotate = stateAutoRotate;
        controls.update(0);
    }
}

function setView(index) {
    const normalized = ((index % VIEWS.length) + VIEWS.length) % VIEWS.length;
    currentViewIndex = normalized;
    const view = VIEWS[normalized];
    const target = worldCenter.clone();
    const toPosition = target.clone().add(new THREE.Vector3(view.offset[0], view.offset[1], view.offset[2]));
    startCameraTween(toPosition, getResponsiveZoom(view.zoom), target);
    return { index: normalized, name: view.name };
}

function cycleView() {
    return setView(currentViewIndex + 1);
}

function setTheme(key) {
    if (!(key in THEMES)) return getState();
    applyThemeValues(key);
    generation += 1;
    generateWorld();
    hooks.onWorldChange?.(getWorldInfo(), 'theme');
    return getState();
}

function cycleTheme() {
    const keys = Object.keys(THEMES);
    const next = keys[(keys.indexOf(currentThemeKey) + 1) % keys.length];
    return setTheme(next);
}

function setAutoRotate(value) {
    stateAutoRotate = Boolean(value);
    if (controls && !cameraTween) controls.autoRotate = stateAutoRotate;
    return stateAutoRotate;
}

function toggleAutoRotate() {
    return setAutoRotate(!stateAutoRotate);
}

function onWindowResize() {
    if (!camera || !renderer) return;
    updateCameraFrustum();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, COMPACT_DEVICE ? 1.6 : 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
}

// --- ANIMATION LOOP ---
function animate(now = performance.now()) {
    requestAnimationFrame(animate);
    const rawDelta = lastFrameTime ? (now - lastFrameTime) / 1000 : 0;
    lastFrameTime = now;
    const deltaSeconds = Math.min(Math.max(rawDelta, 0), 0.25);
    if (cameraTween) {
        updateCameraTween(now);
    } else {
        controls.update(deltaSeconds);
    }

    const time = Date.now();
    const boundLimit = CONFIG.scale * 0.4;

    animatedInhabitants.forEach(char => {
        char.mesh.position.z += char.direction * char.moveSpeed;

        if (char.parentType === 'stair') {
            char.mesh.position.y = char.mesh.position.z + 1.0;
        }

        if (char.mesh.position.z > boundLimit) {
            char.direction = -1;
            char.mesh.rotation.y = Math.PI;
        } else if (char.mesh.position.z < -boundLimit) {
            char.direction = 1;
            char.mesh.rotation.y = 0;
        }

        if (char.type === 'walker') {
            const angle = Math.sin((time * char.speed) + char.offset) * 0.6;
            if (char.limbs.leftLeg) char.limbs.leftLeg.rotation.x = angle;
            if (char.limbs.rightLeg) char.limbs.rightLeg.rotation.x = -angle;
            if (char.limbs.leftArm) char.limbs.leftArm.rotation.x = -angle;
            if (char.limbs.rightArm) char.limbs.rightArm.rotation.x = angle;
        } else if (char.type === 'monk') {
            const baseY = char.parentType === 'stair' ? (char.mesh.position.z + 1.0) : (CONFIG.scale * 0.5);
            char.mesh.position.y = baseY + Math.sin((time * 0.002) + char.offset) * 0.2;
        }
    });

    renderer.render(scene, camera);
}

export const vertigoApp = {
    init,
    start() {
        if (!renderer) return;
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
