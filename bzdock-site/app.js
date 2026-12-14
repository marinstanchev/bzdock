import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import MODELS from './models.js';

const CFG = window.BZD_CONFIG;
const gsap = window.gsap, ScrollTrigger = window.ScrollTrigger;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const params = new URLSearchParams(location.search);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ------------------------------------------------------------------ renderer */
const canvas = document.getElementById('gl');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) {
  document.documentElement.classList.add('no-webgl');
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.035).texture;

const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 400);

const key = new THREE.DirectionalLight(0xfff1e0, 1.9);
key.position.set(-30, 52, 38);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -46, right: 46, top: 40, bottom: -40, near: 10, far: 160 });
key.shadow.bias = -0.0003; key.shadow.normalBias = 0.035; key.shadow.radius = 7;
key.target.position.set(0, 0, -6);
scene.add(key, key.target);
const rim = new THREE.DirectionalLight(0xffc690, 1.5);
rim.position.set(34, 20, -44);
scene.add(rim);

/* ------------------------------------------------------------------ textures */
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const woodTex = canvasTex(1024, 512, (g, w, h) => {
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#5b3822'); grad.addColorStop(.5, '#4b2c1a'); grad.addColorStop(1, '#5e3b24');
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) {
    const y = rnd() * h, lw = .4 + rnd() * 2.6, a = .04 + rnd() * .2;
    g.strokeStyle = rnd() < .55 ? `rgba(24,12,6,${a})` : `rgba(168,112,66,${a * .8})`;
    g.lineWidth = lw; g.beginPath();
    const ph = rnd() * 9, amp = 2 + rnd() * 9;
    for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * .0045 + ph) * amp + Math.sin(x * .031 + ph * 2) * 1.2);
    g.stroke();
  }
  for (let i = 0; i < 5; i++) { // darker figure bands
    const y = rnd() * h; const b = g.createLinearGradient(0, y - 30, 0, y + 30);
    b.addColorStop(0, 'rgba(20,10,4,0)'); b.addColorStop(.5, 'rgba(20,10,4,.22)'); b.addColorStop(1, 'rgba(20,10,4,0)');
    g.fillStyle = b; g.fillRect(0, y - 30, w, 60);
  }
  for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(15,8,4,${.1 + rnd() * .25})`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 6, .6); }
});

const brushTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = 'rgb(176,176,176)'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { const v = 130 + rnd() * 125 | 0; g.fillStyle = `rgba(${v},${v},${v},.5)`; g.fillRect(rnd() * w, rnd() * h, 30 + rnd() * 200, 1); }
}, false);
brushTex.repeat.set(2, 2);

const oakTex = canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#a88257'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1100; i++) {
    const y = rnd() * h, a = .03 + rnd() * .12;
    g.strokeStyle = rnd() < .5 ? `rgba(60,36,16,${a})` : `rgba(220,180,130,${a})`; g.lineWidth = .5 + rnd() * 2.4;
    g.beginPath(); for (let x = 0; x <= w; x += 20) g.lineTo(x, y + Math.sin(x * .003 + i) * 5); g.stroke();
  }
  for (let k = 0; k < 7; k++) { g.fillStyle = 'rgba(30,16,6,.28)'; g.fillRect(0, k * h / 7, w, 2); } // plank seams
});
oakTex.repeat.set(4, 4);

const fadeTex = canvasTex(256, 256, (g, w, h) => {
  const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  r.addColorStop(0, '#fff'); r.addColorStop(.45, '#fff'); r.addColorStop(1, '#000');
  g.fillStyle = r; g.fillRect(0, 0, w, h);
}, false);

const glowTex = canvasTex(64, 64, (g, w, h) => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
});

function screenTex(kind) {
  return canvasTex(420, 900, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, kind === 'charge' ? '#1c2a1f' : '#1b2536'); gr.addColorStop(1, '#0a0d12');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(201,164,92,.16)'; g.beginPath(); g.arc(330, 190, 190, 0, 7); g.fill();
    g.fillStyle = 'rgba(120,150,200,.12)'; g.beginPath(); g.arc(60, 760, 230, 0, 7); g.fill();
    g.fillStyle = '#f4f1ea'; g.textAlign = 'center';
    g.font = '700 150px system-ui, sans-serif'; g.fillText('10:24', w / 2, 330);
    g.font = '500 32px system-ui, sans-serif'; g.fillStyle = 'rgba(244,241,234,.75)'; g.fillText('Monday 14 December', w / 2, 390);
    if (kind === 'charge') {
      g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.roundRect(80, 720, 260, 96, 48); g.fill();
      g.fillStyle = '#7dffa8'; g.beginPath(); g.roundRect(100, 770, 160, 12, 6); g.fill();
      g.fillStyle = '#f4f1ea'; g.font = '600 30px system-ui, sans-serif'; g.textAlign = 'left'; g.fillText('Charging  62%', 104, 756);
    }
  });
}

/* ------------------------------------------------------------------ materials */
const mk = {
  wood: () => new THREE.MeshPhysicalMaterial({ map: woodTex, roughness: .52, clearcoat: .32, clearcoatRoughness: .42, envMapIntensity: .85 }),
  alu: (c = 0xe9ebed) => new THREE.MeshPhysicalMaterial({ color: c, metalness: 1, roughness: .36, roughnessMap: brushTex, envMapIntensity: 1.9 }),
  graphite: () => new THREE.MeshPhysicalMaterial({ color: 0x62656a, metalness: 1, roughness: .55, roughnessMap: brushTex, envMapIntensity: 1.5 }),
  head: () => new THREE.MeshPhysicalMaterial({ color: 0x6a6c70, metalness: .95, roughness: .38, envMapIntensity: 1.5 }),
  steel: () => new THREE.MeshStandardMaterial({ color: 0x9a9da2, metalness: 1, roughness: .35 }),
  dark: () => new THREE.MeshStandardMaterial({ color: 0x0c0c0d, metalness: .2, roughness: .6 }),
  brass: () => new THREE.MeshStandardMaterial({ color: 0xc9a45c, metalness: 1, roughness: .3 }),
  cable: () => new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: .85, metalness: 0 }),
};

/* ------------------------------------------------------------------ geometry helpers */
function boxUV(g, sc = .09) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i) * 1.7; }
    else if (az >= ax) { u = p.getX(i); v = p.getY(i) * 1.7; }
    else { u = p.getZ(i); v = p.getY(i) * 1.7; }
    uv[i * 2] = u * sc; uv[i * 2 + 1] = v * sc;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
const crease = (geo, deg = 38) => toCreasedNormals(geo, THREE.MathUtils.degToRad(deg));
function extract(sceneObj, opts = {}) {
  const out = {};
  sceneObj.traverse(n => {
    if (!n.isMesh) return;
    let g = n.geometry.clone();
    g.deleteAttribute('normal');
    g = crease(g, opts.crease || 38);
    if (n.name === 'wood') boxUV(g);
    out[n.name] = g;
  });
  return out;
}
const shadowOn = (m, cast = true, recv = true) => { m.castShadow = cast; m.receiveShadow = recv; return m; };

function roundedShape(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function makePhone(kind, flip = false) {
  const G = new THREE.Group();
  const bodyG = new THREE.ExtrudeGeometry(roundedShape(7.2, 15, 1.0), { depth: .7, bevelEnabled: true, bevelSize: .1, bevelThickness: .1, bevelSegments: 3, curveSegments: 10 });
  bodyG.rotateX(-Math.PI / 2); bodyG.center();
  const body = new THREE.Mesh(bodyG, new THREE.MeshPhysicalMaterial({ color: 0x3a3a3b, metalness: .95, roughness: .38 }));
  shadowOn(body);
  const sg = new THREE.ShapeGeometry(roundedShape(6.9, 14.7, .85), 10);
  const sp = sg.attributes.position, suv = new Float32Array(sp.count * 2);
  for (let i = 0; i < sp.count; i++) { suv[i * 2] = sp.getX(i) / 6.9 + .5; suv[i * 2 + 1] = sp.getY(i) / 14.7 + .5; }
  sg.setAttribute('uv', new THREE.BufferAttribute(suv, 2)); sg.rotateX(-Math.PI / 2);
  const tex = screenTex(kind);
  const smat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: .35, roughness: .15, metalness: 0 });
  const screen = new THREE.Mesh(sg, smat); screen.position.y = .475; if (flip) screen.rotation.y = Math.PI;
  G.add(body, screen);
  G.userData = { smat, mats: [body.material, smat] };
  return G;
}

function setFade(mats, a) {
  for (const m of mats) { const t = a < .995; if (m.transparent !== t) { m.transparent = t; m.needsUpdate = true; } m.opacity = a; }
}

/* ------------------------------------------------------------------ assets */
const loader = new GLTFLoader();
const loadGLB = name => new Promise((res, rej) => {
  const bin = atob(MODELS.glb[name]), buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  loader.parse(buf.buffer, '', g => res(g.scene), rej);
});
const [layout, gB3, gB4, gMA, gMB, gMC, gSp] = await Promise.all([
  Promise.resolve(MODELS.layout),
  loadGLB('base3'), loadGLB('base4'), loadGLB('module_a'), loadGLB('module_b'), loadGLB('module_c'), loadGLB('spring'),
]);

const MODS = {
  A: { geoms: extract(gMA), led: 0xffd9a6, finish: 'alu', ledY: 17.2 },
  B: { geoms: extract(gMB), led: 0xa9d6ff, finish: 'alu', ledY: 14.2 },
  C: { geoms: extract(gMC), led: 0xa8ffd0, finish: 'graphite', ledY: 14.2 },
};
const springGeo = Object.values(extract(gSp, { crease: 50 }))[0];

function makeModule(type) {
  const t = MODS[type], G = new THREE.Group(), mats = []; let headMesh = null;
  for (const [name, geo] of Object.entries(t.geoms)) {
    let mat;
    if (name === 'body') mat = t.finish === 'graphite' ? mk.graphite() : mk.alu();
    else if (name === 'head') mat = mk.head();
    else if (name === 'contacts') mat = mk.brass();
    else if (name === 'port') mat = mk.steel();
    else mat = mk.dark();
    mats.push(mat);
    const mesh = shadowOn(new THREE.Mesh(geo, mat)); if (name === 'head') headMesh = mesh; G.add(mesh);
  }
  G.userData = { type, mats, sprites: [], head: headMesh };
  return G;
}

/* the plug grip: the head of the cable, which travels out with the cable */
function makeGrip() {
  const g = MODS.A.geoms.head.clone(); g.computeBoundingBox(); const bb = g.boundingBox;
  g.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, -bb.max.z);
  const G = new THREE.Group(), m1 = mk.head(), m2 = mk.steel();
  const body = shadowOn(new THREE.Mesh(g, m1));
  const tip = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(.84, .26, 1.0), m2)); tip.position.z = .5;
  G.add(body, tip); G.userData = { mats: [m1, m2] };
  return G;
}

/* ------------------------------------------------------------------ bases */
const S = layout.scale, SLOPE = Math.atan2(7.5 - 3.2, 15);
const baseInfo = { 3: layout.base3, 4: layout.base4 };
const phoneDeskDir = new THREE.Vector3(.38, 0, .925).normalize();
const bases = {};

function makeBase(n, glb) {
  const info = baseInfo[n], geoms = extract(glb);
  const root = new THREE.Group(), mats = [];
  const add = (name, mat, parent = root) => { const m = shadowOn(new THREE.Mesh(geoms[name], mat)); mats.push(mat); parent.add(m); return m; };

  add('wood', mk.wood()); add('plate', mk.alu(0xeef0f1)); add('pogo', mk.brass());
  Object.keys(geoms).filter(k => k.startsWith('housing')).forEach(k => add(k, mk.steel()));

  const pivot = new THREE.Vector3(...info.pivot);
  const padGroup = new THREE.Group(); padGroup.position.copy(pivot); root.add(padGroup);
  const padMesh = add('pad', mk.alu(0xf0f1f2), padGroup); padMesh.position.copy(pivot).negate();
  const hinge = add('hinge', mk.steel(), padGroup); hinge.position.copy(pivot).negate();

  // phone resting on the pad
  const pPhone = makePhone('charge');
  const wrap = new THREE.Group(); wrap.rotation.x = SLOPE;
  const t = new THREE.Vector3(0, Math.sin(SLOPE), -Math.cos(SLOPE)), nn = new THREE.Vector3(0, Math.cos(SLOPE), Math.sin(SLOPE));
  const base = new THREE.Vector3().addScaledVector(t, .75 + 7.5).addScaledVector(nn, .3 + .45);
  wrap.position.copy(base); wrap.add(pPhone); padGroup.add(wrap);
  mats.push(...pPhone.userData.mats);

  // slots (modules + springs)
  const slots = info.xs.map((x, i) => {
    const g = new THREE.Group(); g.position.x = x; root.add(g);
    const sp = shadowOn(new THREE.Mesh(springGeo, mk.steel()), true, false); sp.position.set(x, 1.5, 0); root.add(sp); mats.push(sp.material);
    return { i, x, g, sp, type: null, node: null, pop: 0, offA: 0, offB: 0, baseZ: 0 };
  });

  // cable + plug + phone on the desk (from slot 0)
  const x0 = info.xs[0], hz = layout.head.z, popZ = layout.pop + .05;
  const E = new THREE.Vector3(x0 + 15, .5, 17.5);
  const cpts = [
    new THREE.Vector3(x0, hz, popZ), new THREE.Vector3(x0, hz - .05, popZ + 2.6), new THREE.Vector3(x0 + 2.4, .85, popZ + 6.2),
    new THREE.Vector3(x0 + 7.5, .3, 13.2), E.clone().addScaledVector(phoneDeskDir, -3.6).setY(.3), E.clone().addScaledVector(phoneDeskDir, -1.0).setY(.5),
  ];
  const curve = new THREE.CatmullRomCurve3(cpts, false, 'catmullrom', .5);
  const TUBE = 160, RAD = 10;
  const cableGeo = new THREE.TubeGeometry(curve, TUBE, .16, RAD, false);
  const cable = shadowOn(new THREE.Mesh(cableGeo, mk.cable()), true, false);
  cable.userData = { total: TUBE * RAD * 6, TUBE, RAD }; cable.geometry.setDrawRange(0, 0); root.add(cable); mats.push(cable.material);
  const grip = makeGrip(); grip.visible = false; root.add(grip); mats.push(...grip.userData.mats);
  const dPhone = makePhone('charge', true);
  dPhone.position.copy(E).addScaledVector(phoneDeskDir, 7.4).setY(.42);
  dPhone.rotation.y = Math.atan2(phoneDeskDir.x, phoneDeskDir.z) + Math.PI;
  root.add(dPhone); mats.push(...dPhone.userData.mats);

  const B = { n, info, root, mats, padGroup, pPhone, pPadWrap: wrap, slots, cable, curve, grip, dPhone, a: 1, popGroup: null };
  bases[n] = B;
  return B;
}

const world = new THREE.Group(); world.position.set(0, 0, -7.5); scene.add(world);
const spin = new THREE.Group(); world.add(spin);
for (const [n, g] of [[3, gB3], [4, gB4]]) { const B = makeBase(n, g); B.root.position.z = 7.5; spin.add(B.root); }

const defaults = { 3: ['A', 'C', 'C'], 4: ['A', 'C', 'C', 'C'] };
function setNode(B, slot, type) {
  if (slot.node) { slot.g.remove(slot.node); }
  const node = makeModule(type); slot.node = node; slot.type = type; slot.g.add(node);
  B.mats.push(...node.userData.mats);
}
for (const n of [3, 4]) defaults[n].forEach((t, i) => setNode(bases[n], bases[n].slots[i], t));

/* desk */
const desk = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), new THREE.MeshStandardMaterial({
  map: oakTex, color: 0x5c5247, roughness: .7, metalness: 0, alphaMap: fadeTex, transparent: true, envMapIntensity: .35,
}));
desk.rotation.x = -Math.PI / 2; desk.position.y = -.02; desk.receiveShadow = true; scene.add(desk);

/* the three modules laid out in front of the dock */
const lineup = new THREE.Group(); lineup.position.set(0, 0, 21); spin.add(lineup);
const lineMats = [], lineMods = [];
['A', 'B', 'C'].forEach((t, i) => {
  const wrap = new THREE.Group(), mod = makeModule(t), fz = layout.bank_len / 2;
  mod.position.z = fz; wrap.add(mod); lineMats.push(...mod.userData.mats);
  wrap.position.set((i - 1) * 9.6, -.5, 0); wrap.rotation.y = -.62; lineup.add(wrap);
  if (t === 'A') {
    mod.userData.head.visible = false;
    const pts = [new THREE.Vector3(0, 1.3, fz), new THREE.Vector3(0, 1.2, fz + 2.2), new THREE.Vector3(1.5, 1.0, fz + 5.2), new THREE.Vector3(2.8, 1.1, fz + 8.6)];
    const cv = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', .5);
    const cab = shadowOn(new THREE.Mesh(new THREE.TubeGeometry(cv, 60, .16, 8, false), mk.cable()), true, false);
    const gr = makeGrip(); gr.position.copy(pts[3]); gr.lookAt(pts[3].clone().add(cv.getTangentAt(1)));
    wrap.add(cab, gr); lineMats.push(cab.material, ...gr.userData.mats);
  }
  lineMods.push(wrap);
});
lineup.visible = false;

/* ------------------------------------------------------------------ state */
const st = {
  camX: -16, camY: 12, camZ: 36, tgX: 1.5, tgY: 3.2, tgZ: -6, shift: .16,
  rotY: 0, pop: 0, cable: 0, tilt: 0, padPhone: 0, deskPhone: 0, lineup: 0,
  b3a: 0, b3x: -30, b4a: 1, b4x: 0, cfgMix: 0,
  mod0: 0,
};
const cfgv = { b3a: 0, b3x: -14, b4a: 1, b4x: 0, rot: 0 };
const ui = { n: 4, types: { 3: defaults[3].slice(), 4: defaults[4].slice() }, rotDrag: 0 };
const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth - .5; mouse.y = e.clientY / innerHeight - .5; });

function applyBase(B, a, x) {
  B.root.visible = a > .01;
  B.root.position.x = x;
  if (Math.abs(a - B.a) > .002) { setFade(B.mats, a); B.a = a; }
}

const tmpV = new THREE.Vector3(), gv = new THREE.Vector3(), gt = new THREE.Vector3();
let lineLast = -1, lineAct = 0, lineTarget = 0;
function frame(t) {
  mouse.sx += (mouse.x - mouse.sx) * .05; mouse.sy += (mouse.y - mouse.sy) * .05;
  const m = st.cfgMix;
  applyBase(bases[3], lerp(st.b3a, cfgv.b3a, m), lerp(st.b3x, cfgv.b3x, m));
  applyBase(bases[4], lerp(st.b4a, cfgv.b4a, m), lerp(st.b4x, cfgv.b4x, m));

  for (const n of [3, 4]) {
    const B = bases[n];
    if (!B.root.visible) continue;
    B.padGroup.rotation.x = st.tilt * THREE.MathUtils.degToRad(layout.tilt);
    const k = clamp(st.padPhone, 0, 1);
    B.pPadWrap.visible = k > .01; B.pPadWrap.scale.setScalar(.85 + .15 * k);
    B.pPhone.position.y = (1 - k) * 7;
    setFade(B.pPhone.userData.mats, k);
    const dk = clamp(st.deskPhone, 0, 1);
    B.dPhone.visible = dk > .01; setFade(B.dPhone.userData.mats, dk); B.dPhone.scale.setScalar(.92 + .08 * dk);
    B.dPhone.userData.smat.emissiveIntensity = .22 + .7 * st.cable;
    B.pPhone.userData.smat.emissiveIntensity = .3 + .6 * k;

    B.slots.forEach((s, i) => {
      if (i === 0) s.pop = st.pop * layout.pop;
      const z = s.pop + s.offA + s.offB;
      s.g.position.z = z; s.g.position.y = Math.max(0, (s.offA + s.offB)) * .1;
      const L = clamp(layout.pop + 1.6 - 0, 0, 99);
      const zr = -layout.bank_len + clamp(z, 0, layout.pop);
      const len = clamp(z, 0, layout.pop) + 1.6;
      s.sp.position.z = zr; s.sp.scale.z = len / 5.6; s.sp.visible = true;
    });
    const c = B.cable; const seg = Math.floor(c.userData.TUBE * clamp(st.cable, 0, 1));
    c.geometry.setDrawRange(0, seg * c.userData.RAD * 6); c.visible = seg > 0;
    const ct = clamp(st.cable, 0, 1), gOn = ct > .004 && dk > .05;
    B.grip.visible = gOn;
    const hd = B.slots[0].node.userData.head; if (hd) hd.visible = !gOn;
    if (gOn) { B.curve.getPointAt(ct, gv); B.curve.getTangentAt(ct, gt); B.grip.position.copy(gv); B.grip.lookAt(gv.x + gt.x, gv.y + gt.y, gv.z + gt.z); setFade(B.grip.userData.mats, dk); }
  }

  const idle = reduce ? 0 : Math.sin(t * .00035) * .05;
  spin.rotation.y = lerp(st.rotY, cfgv.rot + ui.rotDrag, m) + idle + mouse.sx * .22;
  spin.rotation.x = mouse.sy * .03;

  const asp = camera.aspect, mob = asp < 1.1, f = 1.5 * (mob ? 1 + (1.1 - asp) * 1.5 : 1);
  const tY = st.tgY - (mob ? 9.5 : 0);
  tmpV.set(st.tgX, tY, st.tgZ);
  camera.position.set(st.tgX + (st.camX - st.tgX) * f, tY + (st.camY - st.tgY) * f, st.tgZ + (st.camZ - st.tgZ) * f);
  camera.lookAt(tmpV);
  camera.filmOffset = mob ? 0 : -st.shift * camera.getFilmWidth();
  camera.updateProjectionMatrix();
  const lu = clamp(st.lineup, 0, 1);
  if (Math.abs(lu - lineLast) > .002) { lineup.visible = lu > .01; setFade(lineMats, lu); lineLast = lu; }
  lineAct += (lineTarget - lineAct) * .09;
  lineMods.forEach((w, i) => { const a = smooth(0, 1, clamp(1 - Math.abs(lineAct - i), 0, 1)); w.position.y = -.5 + a * 1.0 - (1 - lu) * 1.5; w.scale.setScalar(1 + .1 * a); w.rotation.y = -.62 + .24 * a; });
  renderer.render(scene, camera);
  if (typeof placeTags === 'function') placeTags();
}

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < 1 ? 36 : 30; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
renderer.setAnimationLoop(frame);
document.documentElement.classList.add('gl-ready');
window.__bzd = { st, ui, cfgv, bases, camera, scene };

/* ------------------------------------------------------------------ smooth scroll */
let lenis = null;
if (!reduce && !params.has('nolenis') && window.Lenis) {
  lenis = new window.Lenis({ lerp: .085, wheelMultiplier: .9 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(time => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}
gsap.registerPlugin(ScrollTrigger);
document.querySelectorAll('[data-go]').forEach(a => a.addEventListener('click', e => {
  const el = document.querySelector(a.dataset.go); if (!el) return; e.preventDefault();
  lenis ? lenis.scrollTo(el, { offset: 0, duration: 1.6 }) : el.scrollIntoView({ behavior: 'smooth' });
}));

/* ------------------------------------------------------------------ the story */
const beats = [...document.querySelectorAll('#story .beat')];
const W = beats.map(b => +b.dataset.w);
const T = W.reduce((a, b) => a + b, 0);
const off = []; W.reduce((a, w, i) => (off[i] = a, a + w), 0);
const K = [
  { cam: [-16, 12, 36], tgt: [1.5, 3.2, -6], shift: .22 },     // 0 hero
  { cam: [-14, 8, 31], tgt: [-4, 2.4, -2], shift: .15 },       // 1 push
  { cam: [-2, 11, 46], tgt: [3, 1.5, 9], shift: .14 },          // 2 pull
  { cam: [12, 13, 40], tgt: [4, 6.8, -3], shift: .15 },        // 3 tilt
  { cam: [2, 14, 56], tgt: [0, 1.6, 5], shift: .2 },          // 4 modules
  { cam: [0, 20, 62], tgt: [0, 11, -6], shift: .04 },            // 5 sizes
  { cam: [4, 12, 38], tgt: [0, 3.6, -6], shift: -.15 },         // 6 build
];

const tl = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: { trigger: '#story', start: 'top top', end: 'bottom top', scrub: reduce ? true : 1.0 },
});
beats.forEach((_, i) => {
  const a = K[i], b = K[i + 1];
  const hold = i === 4 ? .72 : 0;
  tl.fromTo(st,
    { camX: a.cam[0], camY: a.cam[1], camZ: a.cam[2], tgX: a.tgt[0], tgY: a.tgt[1], tgZ: a.tgt[2], shift: a.shift },
    { camX: b.cam[0], camY: b.cam[1], camZ: b.cam[2], tgX: b.tgt[0], tgY: b.tgt[1], tgZ: b.tgt[2], shift: b.shift, duration: W[i] * (1 - hold), ease: 'power1.inOut', immediateRender: i === 0 },
    off[i] + hold * W[i]);
});
const ev = (i, rel, from, to, dur, ease = 'power2.inOut') =>
  tl.fromTo(st, from, { ...to, duration: dur * W[i], ease, immediateRender: false }, off[i] + rel * W[i]);

ev(0, .0, { rotY: 0 }, { rotY: -.18 }, 1, 'none');
ev(1, .08, { pop: 0 }, { pop: 1 }, .38, 'back.out(1.6)');
ev(1, .36, { deskPhone: 0 }, { deskPhone: 1 }, .26, 'power2.out');
ev(1, .0, { rotY: -.18 }, { rotY: -.1 }, 1, 'none');
ev(2, .04, { cable: 0 }, { cable: 1 }, .56, 'power2.inOut');
ev(2, .0, { rotY: -.1 }, { rotY: .1 }, 1, 'none');
ev(3, .0, { cable: 1 }, { cable: 0 }, .16, 'power2.in');
ev(3, .16, { pop: 1 }, { pop: 0 }, .16, 'power3.inOut');
ev(3, .1, { deskPhone: 1 }, { deskPhone: 0 }, .16, 'power2.in');
ev(3, .22, { tilt: 0 }, { tilt: 1 }, .3, 'power3.out');
ev(3, .44, { padPhone: 0 }, { padPhone: 1 }, .22, 'power2.out');
ev(3, .0, { rotY: .1 }, { rotY: .05 }, 1, 'none');
ev(4, .0, { padPhone: 1 }, { padPhone: 0 }, .12, 'power2.in');
ev(4, .06, { tilt: 1 }, { tilt: 0 }, .12, 'power2.inOut');
ev(4, .0, { rotY: .05 }, { rotY: 0 }, .2, 'none');
ev(4, .02, { lineup: 0 }, { lineup: 1 }, .16, 'power2.out');
ev(4, .8, { lineup: 1 }, { lineup: 0 }, .14, 'power2.in');
// sizes: bring the 3-bay in beside the 4-bay
ev(5, .02, { b3a: 0, b3x: -34, b4x: 0 }, { b3a: 1, b3x: -14, b4x: 17 }, .38, 'power3.inOut');
ev(5, .62, { cfgMix: 0 }, { cfgMix: 1 }, .34, 'power2.inOut');
ev(5, .0, { rotY: 0 }, { rotY: .06 }, 1, 'none');

// copy fades
beats.forEach((b, i) => {
  const copy = b.querySelector('.copy'); if (!copy) return;
  ScrollTrigger.create({
    trigger: b, start: 'top 62%', end: 'bottom 38%',
    onUpdate: s => {
      const p = s.progress, inn = i === 0 ? 1 : smooth(0, .1, p), out = 1 - smooth(.78, .93, p);
      copy.style.opacity = (inn * out).toFixed(3);
      copy.style.transform = `translateY(${((1 - inn) * 24 - (1 - out) * 18).toFixed(1)}px)`;
    },
  });
});

/* ------------------------------------------------------------------ module cycle (beat 4) */
const modCards = [...document.querySelectorAll('.mod')];
const modCaption = document.getElementById('mod-caption');
function showType(idx) {
  const type = ['A', 'B', 'C'][idx];
  modCards.forEach(c => c.classList.toggle('on', c.dataset.type === type));
  if (modCaption) modCaption.textContent = CFG.names[type].name;
}
showType(0);
ScrollTrigger.create({
  trigger: beats[4], start: 'top top', end: 'bottom top',
  onUpdate: s => { const p = s.progress, idx = p < .3 ? 0 : p < .55 ? 1 : 2; lineTarget = idx; showType(idx); },
});

/* ------------------------------------------------------------------ size labels */
const sizeLabels = document.querySelectorAll('.size-tag');
const pv = new THREE.Vector3();
function placeTags() {
  [3, 4].forEach((n, k) => {
    const el = sizeLabels[k]; if (!el || +el.style.opacity < .02) return;
    const B = bases[n], hw = B.info.width / 2, bx = B.root.position.x;
    const pt = (x, y, z) => { pv.set(x, y, z); spin.localToWorld(pv); pv.project(camera); return [(pv.x * .5 + .5) * innerWidth, (-pv.y * .5 + .5) * innerHeight]; };
    const l = pt(bx - hw, 0, 8.5), r = pt(bx + hw, 0, 8.5);
    el.style.left = Math.min(l[0], r[0]) + 'px'; el.style.width = Math.abs(r[0] - l[0]) + 'px';
    el.style.top = Math.max(l[1], r[1]) + 26 + 'px';
  });
}
ScrollTrigger.create({
  trigger: beats[5], start: 'top top', end: 'bottom top',
  onUpdate: s => { const o = smooth(.12, .3, s.progress) * (1 - smooth(.55, .66, s.progress)); sizeLabels.forEach(l => (l.style.opacity = o.toFixed(2))); },
});

/* ------------------------------------------------------------------ configurator */
const $ = s => document.querySelector(s);
const fmt = v => (v < 0 ? '−' : '') + CFG.currency + Math.abs(v).toLocaleString('en-IE');
function price() {
  const base = CFG.prices['base' + ui.n];
  let total = base;
  ui.types[ui.n].forEach((t, i) => { total += CFG.prices[t] - CFG.prices[defaults[ui.n][i]]; });
  return { base, total };
}
function delta(i, t) {
  const d = CFG.prices[t] - CFG.prices[defaults[ui.n][i]];
  return d === 0 ? 'Included' : (d > 0 ? '+' : '−') + CFG.currency + Math.abs(d);
}
function renderConfig() {
  document.querySelectorAll('.size-opt').forEach(b => {
    const on = +b.dataset.n === ui.n; b.setAttribute('aria-checked', on); b.classList.toggle('on', on);
  });
  const wrap = $('#slots'); wrap.innerHTML = '';
  ui.types[ui.n].forEach((cur, i) => {
    const row = document.createElement('div'); row.className = 'slot-row';
    row.innerHTML = `<div class="slot-name"><span>Bay ${i + 1}</span></div>`;
    const grp = document.createElement('div'); grp.className = 'opts'; grp.setAttribute('role', 'radiogroup'); grp.setAttribute('aria-label', `Bay ${i + 1} module`);
    ['A', 'B', 'C'].forEach(t => {
      const b = document.createElement('button'); b.type = 'button'; b.id = `bay${ui.n}-${i}-${t}`;
      b.className = 'opt' + (cur === t ? ' on' : ''); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', cur === t);
      b.innerHTML = `<b>${CFG.names[t].name}</b><i>${delta(i, t)}</i>`;
      b.addEventListener('click', () => pick(i, t));
      grp.appendChild(b);
    });
    row.appendChild(grp); wrap.appendChild(row);
  });
  const { base, total } = price();
  $('#sum-base').textContent = `${ui.n}-bay base, ${CFG.includes[ui.n]}`;
  $('#sum-base-p').textContent = fmt(base);
  const extra = total - base;
  $('#sum-mods').textContent = extra === 0 ? 'Module changes' : 'Module changes';
  $('#sum-mods-p').textContent = extra === 0 ? '—' : (extra > 0 ? '+' : '−') + CFG.currency + Math.abs(extra);
  $('#sum-total').textContent = fmt(total);
  const list = ui.types[ui.n].map(t => CFG.names[t].name);
  $('#sum-list').textContent = list.join(' · ');
}
function swapSlot(B, slot, type) {
  setNode(B, slot, type);
  gsap.fromTo(slot, { offB: 3 }, { offB: 0, duration: .7, ease: 'power3.out' });
}
function pick(i, t) {
  if (ui.types[ui.n][i] === t) return;
  ui.types[ui.n][i] = t; renderConfig();
  const B = bases[ui.n]; swapSlot(B, B.slots[i], t);
}
function setBase(n) {
  if (ui.n === n) return; ui.n = n; renderConfig();
  const to = n === 4 ? { b4a: 1, b4x: 0, b3a: 0, b3x: -16 } : { b3a: 1, b3x: 0, b4a: 0, b4x: 16 };
  gsap.to(cfgv, { ...to, duration: .9, ease: 'power3.inOut' });
}
document.querySelectorAll('.size-opt').forEach(b => b.addEventListener('click', () => setBase(+b.dataset.n)));
$('#add').addEventListener('click', () => {
  const t = $('#toast'); t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 5200);
});
renderConfig();

// drag to rotate in the build view
const view = $('#build-view'); let drag = null;
view.addEventListener('pointerdown', e => { drag = { x: e.clientX, r: ui.rotDrag }; view.setPointerCapture(e.pointerId); });
view.addEventListener('pointermove', e => { if (drag) ui.rotDrag = clamp(drag.r + (e.clientX - drag.x) * .006, -1.1, 1.1); });
const endDrag = () => { if (drag) { drag = null; gsap.to(ui, { rotDrag: 0, duration: 1.4, ease: 'power3.out' }); } };
view.addEventListener('pointerup', endDrag); view.addEventListener('pointercancel', endDrag);

ScrollTrigger.refresh();
requestAnimationFrame(() => document.documentElement.classList.add('ready'));
