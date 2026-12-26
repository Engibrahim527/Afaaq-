import * as THREE from 'three';
import { RoomEnvironment } from './RoomEnvironment.js';
import { WORDS } from './words.js';
import { initPanels, updatePanels, panelVis } from './sections.js';

const W = 1080, H = 1920, DUR = 63;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const k = (t, a, b) => clamp((t - a) / (b - a));
const sm = x => x * x * (3 - 2 * x);
const ks = (t, a, b) => sm(k(t, a, b));
const outBack = x => { const c = 1.7, d = c + 1; return x <= 0 ? 0 : 1 + d * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const outCubic = x => 1 - Math.pow(1 - x, 3);
// window visibility: fade in at a..a+f, fade out at b-f..b
const win = (t, a, b, f = 0.25) => Math.min(k(t, a, a + f), 1 - k(t, b - f, b));

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
const camera = new THREE.PerspectiveCamera(50, W / H, 0.05, 200);

scene.add(new THREE.HemisphereLight(0xcfe6ff, 0x3a2a1c, 0.9));
const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
sun.position.set(5, 9, 6); sun.target.position.set(1.7, 1.5, 0.8);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 25 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.01;
scene.add(sun, sun.target);
const rim = new THREE.DirectionalLight(0x7fc4ff, 1.0); rim.position.set(-6, 4, -5); scene.add(rim);

// ---------- textures ----------
function canvasTex(w, h, draw, rep = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
const ribTex = canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 12;
  for (let i = -2; i < 3; i++) { g.beginPath(); g.moveTo(i * w, h); g.lineTo(i * w + w, 0); g.stroke(); }
});
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const soilTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#6b4a2f'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { const s = rnd(); g.fillStyle = `rgba(${s > .5 ? 150 : 40},${s > .5 ? 110 : 28},${s > .5 ? 70 : 15},${0.15 + rnd() * 0.3})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 4, 1 + rnd() * 3); }
});
const concTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#c8c4bb'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 14000; i++) { const v = 150 + rnd() * 90 | 0; g.fillStyle = `rgba(${v},${v - 4},${v - 10},${0.12 + rnd() * 0.2})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); }
  for (let i = 0; i < 160; i++) { g.fillStyle = 'rgba(90,88,84,.35)'; g.beginPath(); g.arc(rnd() * w, rnd() * h, 0.8 + rnd() * 2, 0, 7); g.fill(); }
});
const woodTex = canvasTex(256, 512, (g, w, h) => {
  g.fillStyle = '#b98a55'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(110,70,35,${0.15 + rnd() * 0.3})`; g.lineWidth = 1 + rnd() * 3; g.beginPath(); const x = rnd() * w; g.moveTo(x, 0); g.bezierCurveTo(x + 10, h * .3, x - 10, h * .6, x + 5, h); g.stroke(); }
});

// ---------- materials ----------
const steel = (c) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.55, roughness: 0.38, bumpMap: ribTex, bumpScale: 1.5, transparent: true });
const RED = new THREE.Color(0xff3030), GREEN = new THREE.Color(0x3ddc84);
const C_MAIN = new THREE.Color(0xd2763a), C_STIR = new THREE.Color(0xf0b83c), C_SLAB = new THREE.Color(0xd98845);

// ---------- geometry helpers ----------
const V = (x, y, z) => new THREE.Vector3(x, y, z);
class PolyCurve extends THREE.Curve {
  constructor(pts) { super(); this.p = pts; this.L = [0]; for (let i = 1; i < pts.length; i++) this.L.push(this.L[i - 1] + pts[i].distanceTo(pts[i - 1])); this.len = this.L[this.L.length - 1]; }
  getPoint(t, out = new THREE.Vector3()) {
    const d = t * this.len; let i = 1; while (i < this.L.length - 1 && this.L[i] < d) i++;
    const a = this.L[i - 1], b = this.L[i]; return out.copy(this.p[i - 1]).lerp(this.p[i], b > a ? (d - a) / (b - a) : 0);
  }
}
function rounded(pts, rc) { // replace interior corners with arcs
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i], a = pts[i - 1], b = pts[i + 1];
    const da = a.clone().sub(p), db = b.clone().sub(p); const r = Math.min(rc, da.length() * 0.45, db.length() * 0.45);
    const s = p.clone().add(da.normalize().multiplyScalar(r)), e = p.clone().add(db.normalize().multiplyScalar(r));
    for (let j = 0; j <= 6; j++) { const u = j / 6; out.push(s.clone().multiplyScalar((1 - u) ** 2).add(p.clone().multiplyScalar(2 * u * (1 - u))).add(e.clone().multiplyScalar(u * u))); }
  }
  out.push(pts[pts.length - 1]); return out;
}
function scaleUV(geo, axis, f) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) axis === 'u' ? uv.setX(i, uv.getX(i) * f) : uv.setY(i, uv.getY(i) * f); }
function tube(pts, r, mat, rc = 0.03) {
  const c = new PolyCurve(rounded(pts, rc)); const g = new THREE.TubeGeometry(c, Math.max(8, Math.ceil(c.len / 0.02)), r, 7, false);
  scaleUV(g, 'u', c.len / 0.03); const m = new THREE.Mesh(g, mat); m.castShadow = true; return m;
}
function bar(a, b, r, mat) { return tube([a, b], r, mat); }
function box(w, h, d, mat, x, y, z, bottomOrigin = false) {
  const g = new THREE.BoxGeometry(w, h, d); if (bottomOrigin) g.translate(0, h / 2, 0);
  const m = new THREE.Mesh(g, mat); m.position.set(x, bottomOrigin ? y : y, z); m.castShadow = m.receiveShadow = true; return m;
}
const edgeMat = () => new THREE.LineBasicMaterial({ color: 0x6fc3ff, transparent: true, opacity: 0.8 });
function ghost(w, h, d, x, y, z) { const l = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)), edgeMat()); l.position.set(x, y + h / 2, z); return l; }

const A = []; // animators
const add = (o, f) => { scene.add(o); if (f) A.push(f); return o; };
const setOp = (o, op) => { o.visible = op > 0.004; o.traverse(c => { if (c.material) { c.material.opacity = op; c.material.transparent = true; c.material.depthWrite = op > 0.6; } }); };

// ---------- timeline helpers ----------
const HOOK_END = 7.35;
const hookVis = t => 1 - k(t, 6.9, HOOK_END);
const buildVis = (t, tb) => k(t, tb, tb + 0.3);
const vis = (t, tb) => Math.max(hookVis(t), buildVis(t, tb));
const inBuild = t => t > HOOK_END; // false during hook (everything shown in final place)

// ---------- ground ----------
const soil = box(7.4, 0.6, 5.2, new THREE.MeshStandardMaterial({ map: soilTex, roughness: 1, color: 0xb48a63 }), 1.7, -0.3, 0.6);
soilTex.repeat.set(3, 1);
add(soil);
const grid = new THREE.GridHelper(40, 80, 0x2f5a80, 0x1c3a56); grid.position.y = -0.61; grid.material.transparent = true; grid.material.opacity = 0.5; add(grid);

const COLS = [0, 3.4];
const concMats = [];
const concMat = () => { const m = new THREE.MeshStandardMaterial({ map: concTex, color: 0xffffff, roughness: 0.9, metalness: 0, transparent: true }); concMats.push(m); return m; };

// ================= FOOTINGS =================
const FT = { y0: 0.1, h: 0.5, s: 1.6 };
const footMeshMat = steel(C_MAIN.clone());
COLS.forEach((cx, ci) => {
  // lean concrete (صبة نظافة)
  const lean = box(1.9, 0.1, 1.9, new THREE.MeshStandardMaterial({ map: concTex, color: 0x8d8a84, roughness: 1, transparent: true }), cx, 0.05, 0);
  add(lean, t => {
    if (!inBuild(t)) { setOp(lean, hookVis(t)); lean.position.x = cx; return; }
    const e = outCubic(k(t, 10.25 + ci * 0.1, 11.0 + ci * 0.1)); setOp(lean, e > 0 ? 1 : 0); lean.position.x = cx + (1 - e) * 3.5;
  });
  // mesh
  const g = new THREE.Group(); g.position.x = cx;
  const yb = 0.183, half = 0.725;
  for (let i = 0; i < 10; i++) {
    const p = -0.675 + i * 0.15;
    g.add(tube([V(-half, yb + 0.2, p), V(-half, yb, p), V(half, yb, p), V(half, yb + 0.2, p)], 0.008, footMeshMat));
    g.add(tube([V(p, yb + 0.016 + 0.2, -half), V(p, yb + 0.016, -half), V(p, yb + 0.016, half), V(p, yb + 0.016 + 0.2, half)], 0.008, footMeshMat));
  }
  add(g, t => {
    if (!inBuild(t)) { g.position.y = 0; setOp(g, hookVis(t)); return; }
    const appear = outCubic(k(t, 8.2 + ci * 0.15, 8.8 + ci * 0.15));
    let y = -0.175 + (1 - appear) * 1.2; // wrong: on soil
    const lift = ks(t, 10.05, 10.5), down = ks(t, 11.0, 11.5);
    y = y + lift * (0.175 + 0.2) - down * 0.2;
    g.position.y = y; setOp(g, appear > 0 ? Math.min(1, appear * 2) : 0);
  });
  // spacers (سبيسر) 7.5 cm
  const sg = new THREE.Group(); sg.position.x = cx;
  const spM = new THREE.MeshStandardMaterial({ color: 0x9fe3b8, roughness: 0.8, transparent: true });
  for (const sx of [-0.5, 0, 0.5]) for (const sz of [-0.5, 0, 0.5]) { const b = box(0.07, 0.075, 0.07, spM, sx, 0.1375, sz); b.userData.s = 1; sg.add(b); }
  add(sg, t => {
    if (!inBuild(t)) { setOp(sg, hookVis(t)); sg.children.forEach(b => b.scale.setScalar(1)); return; }
    const e = outBack(k(t, 10.9 + ci * 0.1, 11.35 + ci * 0.1)); sg.children.forEach(b => b.scale.setScalar(Math.max(0.001, e))); setOp(sg, e > 0 ? 1 : 0);
  });
  // ghost form
  const gh = add(ghost(FT.s, FT.h, FT.s, cx, FT.y0, 0), t => setOp(gh, inBuild(t) ? win(t, 8.0, 43.6, 0.4) * 0.85 : 0));
  // concrete
  const cm = box(FT.s, FT.h, FT.s, concMat(), cx, FT.y0, 0, true); cm.userData.pour = [43.4, 44.1];
  add(cm);
});
footMeshMat.userData.color = t => { const bad = inBuild(t) ? 1 - k(t, 10.1, 10.6) : 0; return C_MAIN.clone().lerp(RED, bad); };

// cover dimension (7.5 cm) near footing 1 front edge
const dimG = new THREE.Group();
{
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true });
  const x = 0.64, z = 0.86, y0 = 0.1, y1 = 0.175;
  const ln = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, y1 - y0, 8), m); ln.position.set(x, (y0 + y1) / 2, z); dimG.add(ln);
  for (const [y, s] of [[y0, -1], [y1, 1]]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.018, 12), m); c.position.set(x, y - s * 0.009, z); c.rotation.x = s > 0 ? 0 : Math.PI; dimG.add(c); const tk = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.003, 0.003), m); tk.position.set(x, y, z); dimG.add(tk); }
}
add(dimG, t => setOp(dimG, inBuild(t) ? win(t, 11.7, 15.6, 0.3) : 0));

// ================= COLUMNS =================
const colBarMat = steel(C_MAIN.clone()), colStirMat = steel(C_STIR.clone());
const stirYs = [0.3, 0.5]; for (let y = 0.65; y <= 1.16; y += 0.1) stirYs.push(y); for (let y = 1.35; y <= 2.36; y += 0.2) stirYs.push(y); for (let y = 2.45; y <= 3.06; y += 0.1) stirYs.push(y); for (let y = 3.2; y <= 3.51; y += 0.1) stirYs.push(y);
function colStirrup(cx, y, hs = 0.106) {
  const P = [V(cx - hs + 0.07, y, -hs + 0.07), V(cx - hs, y, -hs), V(cx + hs, y, -hs), V(cx + hs, y, hs), V(cx - hs, y, hs), V(cx - hs, y, -hs - 0.0), V(cx - hs + 0.07, y + 0.0, -hs + 0.07)];
  P[5] = V(cx - hs, y, -hs + 0.012); P[6] = V(cx - hs + 0.075, y, -hs + 0.012 + 0.07);
  return tube(P, 0.006, colStirMat, 0.022);
}
COLS.forEach((cx, ci) => {
  const bars = new THREE.Group();
  const b = 0.089, pos = [[b, b], [-b, b], [b, -b], [-b, -b], [0, b], [0, -b], [b, 0], [-b, 0]];
  pos.forEach(([x, z], i) => {
    const n = Math.hypot(x, z), dx = x / n, dz = z / n;
    const m = tube([V(cx + x + dx * 0.28, 0.215, z + dz * 0.28), V(cx + x, 0.215, z), V(cx + x, 3.53, z)], 0.011, colBarMat, 0.06);
    m.userData.i = i; bars.add(m);
  });
  add(bars, t => {
    if (!inBuild(t)) { bars.children.forEach(m => m.position.y = 0); setOp(bars, hookVis(t)); return; }
    bars.children.forEach(m => { const e = outCubic(k(t, 18.3 + ci * 0.35 + m.userData.i * 0.07, 18.9 + ci * 0.35 + m.userData.i * 0.07)); m.position.y = (1 - e) * 4.5; m.visible = e > 0; });
    setOp(bars, t > 18.3 ? 1 : 0); bars.children.forEach(m => { m.visible = m.position.y < 4.49; });
  });
  const st = new THREE.Group();
  stirYs.forEach((y, i) => { const m = colStirrup(cx, y); m.userData.i = i; st.add(m); });
  add(st, t => {
    if (!inBuild(t)) { st.children.forEach(m => m.position.y = 0); setOp(st, hookVis(t)); return; }
    setOp(st, t > 19.2 ? 1 : 0);
    st.children.forEach(m => { const a = 19.25 + ci * 0.25 + (stirYs.length - 1 - m.userData.i) * 0.045; const e = outCubic(k(t, a, a + 0.4)); m.position.y = (1 - e) * 2.0; m.visible = e > 0; });
  });
  const gh = add(ghost(0.3, 2.5, 0.3, cx, 0.6, 0), t => setOp(gh, inBuild(t) ? win(t, 18.0, 43.8, 0.4) * 0.85 : 0));
  const cm = box(0.3, 2.5, 0.3, concMat(), cx, 0.6, 0, true); cm.userData.pour = [43.9 + ci * 0.15, 45.0 + ci * 0.15]; add(cm);
});
// stirrup zone highlights (column 1)
function zone(y0, y1, color, tA, tB) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.36, y1 - y0, 0.36), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.position.set(0, (y0 + y1) / 2, 0);
  add(m, t => { const v = inBuild(t) ? win(t, tA, tB, 0.35) : 0; m.visible = v > 0; m.material.opacity = v * (0.16 + 0.05 * Math.sin(t * 6)); });
}
zone(0.6, 1.2, 0x3ddc84, 20.3, 26.5); zone(1.25, 2.4, 0x6fc3ff, 21.2, 26.5); zone(2.4, 3.1, 0x3ddc84, 23.0, 26.5); zone(3.1, 3.6, 0xff6a3d, 24.8, 26.6);

// ================= FORMWORK =================
const woodM = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.85, transparent: true });
const form = new THREE.Group();
form.add(box(3.4, 0.03, 0.34, woodM, 1.7, 3.085, 0));                // beam soffit
form.add(box(3.7, 0.03, 2.25, woodM, 1.7, 3.435, 1.275));             // slab deck
for (const x of [0.8, 1.7, 2.6]) form.add(box(0.07, 3.07, 0.07, woodM, x, 1.535, 0));
for (const x of [0.6, 1.7, 2.8]) for (const z of [0.8, 1.9]) form.add(box(0.07, 3.42, 0.07, woodM, x, 1.71, z));
add(form, t => {
  if (!inBuild(t)) { setOp(form, 0); return; }
  const e = outCubic(k(t, 27.0, 27.6)); form.position.y = (1 - e) * 1.5; setOp(form, Math.min(e * 1.5, 1 - k(t, 48.4, 49.2)));
});

// ================= BEAM =================
const beamBarMat = steel(C_MAIN.clone()), beamBotMat = steel(C_MAIN.clone()), beamStirMat = steel(C_STIR.clone());
const beam = new THREE.Group();
{
  const ys0 = 3.144, ys1 = 3.556, hz = 0.106;
  const xs = []; for (let x = 0.2; x <= 0.91; x += 0.1) xs.push(x); for (let x = 1.1; x <= 2.31; x += 0.2) xs.push(x); for (let x = 2.5; x <= 3.21; x += 0.1) xs.push(x);
  xs.forEach((x, i) => {
    const P = [V(x, ys1 - 0.07, -hz + 0.07), V(x, ys1, -hz), V(x, ys0, -hz), V(x, ys0, hz), V(x, ys1, hz), V(x, ys1, -hz + 0.012), V(x, ys1 - 0.075, -hz + 0.082)];
    const m = tube(P, 0.006, beamStirMat, 0.022); m.userData.st = i; beam.add(m);
  });
  const yb = 3.161, yt = 3.539, x0 = -0.11, x1 = 3.51;
  for (const z of [-0.089, 0, 0.089]) { const m = tube([V(x0, yb + 0.3, z), V(x0, yb, z), V(x1, yb, z), V(x1, yb + 0.3, z)], 0.011, beamBotMat, 0.06); m.userData.bar = 1; beam.add(m); }
  for (const z of [-0.089, 0.089]) { const m = tube([V(x0, yt - 0.3, z), V(x0, yt, z), V(x1, yt, z), V(x1, yt - 0.3, z)], 0.011, beamBarMat, 0.06); m.userData.bar = 1; beam.add(m); }
}
add(beam, t => {
  if (!inBuild(t)) { beam.position.y = 0; setOp(beam, hookVis(t)); return; }
  const e = outCubic(k(t, 27.3, 28.0));
  beam.position.y = (1 - e) * 1.2 - 0.05 * (1 - ks(t, 31.35, 31.95)); setOp(beam, e > 0 ? 1 : 0);
});
beamBotMat.userData.color = t => {
  if (!inBuild(t)) return C_MAIN.clone();
  const bad = 1 - k(t, 31.4, 31.9); const glow = win(t, 28.6, 31.1, 0.3) * (0.5 + 0.5 * Math.sin(t * 9));
  return C_MAIN.clone().lerp(RED, bad * 0.85).lerp(new THREE.Color(0xffe07a), glow * 0.4 * (1 - bad));
};
beamBotMat.userData.emis = t => inBuild(t) ? win(t, 28.6, 31.1, 0.3) * (0.35 + 0.25 * Math.sin(t * 9)) : 0;
// beam spacers
const bsp = new THREE.Group();
{ const m = new THREE.MeshStandardMaterial({ color: 0x9fe3b8, roughness: 0.8, transparent: true }); for (const x of [0.55, 1.3, 2.1, 2.85]) for (const z of [-0.08, 0.08]) bsp.add(box(0.05, 0.038, 0.05, m, x, 3.119, z)); }
add(bsp, t => { if (!inBuild(t)) { setOp(bsp, 0); return; } const e = outBack(k(t, 31.25, 31.7)); bsp.children.forEach(b => b.scale.setScalar(Math.max(0.001, e))); setOp(bsp, e > 0 ? 1 : 0); });
// load arrows
const arrows = new THREE.Group();
{ const m = new THREE.MeshStandardMaterial({ color: 0xff4b3a, emissive: 0xff3020, emissiveIntensity: 0.6, transparent: true });
  for (const x of [0.6, 1.2, 1.8, 2.4, 3.0]) { const a = new THREE.Group(); const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.3, 10), m); sh.position.y = 0.25; const hd = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.11, 14), m); hd.rotation.x = Math.PI; hd.position.y = 0.06; a.add(sh, hd); a.position.set(x, 3.62, 0); arrows.add(a); } }
add(arrows, t => { const v = inBuild(t) ? win(t, 29.7, 31.2, 0.25) : 0; setOp(arrows, v); arrows.children.forEach((a, i) => a.position.y = 3.62 + 0.05 * Math.abs(Math.sin(t * 5 + i))); });
{ const gh = add(ghost(3.7, 0.5, 0.3, 1.7, 3.1, 0), t => setOp(gh, inBuild(t) ? win(t, 27.2, 44.6, 0.4) * 0.85 : 0)); }
{ const cm = box(3.7, 0.5, 0.3, concMat(), 1.7, 3.1, 0, true); cm.userData.pour = [44.7, 45.4]; add(cm); }

// ================= SLAB =================
const slabBotMat = steel(C_SLAB.clone()), slabTopMat = steel(C_SLAB.clone());
const sx0 = 0.0, sx1 = 3.4, sz0 = 0.22, sz1 = 2.33, r = 0.008;
const slabBot = new THREE.Group(), slabTop = new THREE.Group();
for (let z = 0.3; z <= 2.31; z += 0.2) slabBot.add(bar(V(sx0, 3.483, z), V(sx1, 3.483, z), r, slabBotMat));
for (let x = 0.1; x <= 3.31; x += 0.2) slabBot.add(bar(V(x, 3.499, sz0), V(x, 3.499, sz1), r, slabBotMat));
for (let z = 0.3; z <= 2.31; z += 0.2) slabTop.add(bar(V(sx0, 3.553, z), V(sx1, 3.553, z), r, slabTopMat));
for (let x = 0.1; x <= 3.31; x += 0.2) slabTop.add(bar(V(x, 3.569, sz0), V(x, 3.569, sz1), r, slabTopMat));
add(slabBot, t => { if (!inBuild(t)) { slabBot.position.y = 0; setOp(slabBot, hookVis(t)); return; } const e = outCubic(k(t, 35.6, 36.3)); slabBot.position.y = (1 - e) * 1.0; setOp(slabBot, e > 0 ? 1 : 0); });
add(slabTop, t => {
  if (!inBuild(t)) { slabTop.position.y = 0; setOp(slabTop, hookVis(t)); return; }
  const e = outCubic(k(t, 36.6, 37.3)); const sag = 1 - ks(t, 38.9, 39.5);
  slabTop.position.y = (1 - e) * 1.0 - sag * 0.054; setOp(slabTop, e > 0 ? 1 : 0);
});
slabTopMat.userData.color = t => C_SLAB.clone().lerp(RED, inBuild(t) ? (1 - k(t, 38.9, 39.5)) * 0.85 : 0);
const chairs = new THREE.Group();
{ const m = steel(GREEN.clone()); m.color.set(0x37c97a);
  for (const x of [0.4, 1.2, 2.0, 2.8]) for (const z of [0.6, 1.4, 2.1]) {
    const yb = 3.475, yt = 3.537;
    const c = tube([V(x - 0.13, yb, z + 0.1), V(x - 0.08, yb, z + 0.1), V(x - 0.05, yt, z + 0.1), V(x + 0.05, yt, z + 0.1), V(x + 0.08, yb, z + 0.1), V(x + 0.13, yb, z + 0.1)], 0.007, m, 0.01);
    c.userData.o = (x + z) * 0.08; chairs.add(c);
  } }
add(chairs, t => {
  if (!inBuild(t)) { chairs.children.forEach(c => c.scale.set(1, 1, 1)); setOp(chairs, hookVis(t)); return; }
  setOp(chairs, t > 38.4 ? 1 : 0);
  chairs.children.forEach(c => { const e = outBack(k(t, 38.4 + c.userData.o, 38.85 + c.userData.o)); c.visible = e > 0.001; c.scale.set(1, Math.max(0.001, e), 1); c.position.y = (1 - Math.max(0.001, e)) * 3.475; });
});
{ const gh = add(ghost(3.7, 0.15, 2.25, 1.7, 3.45, 1.275), t => setOp(gh, inBuild(t) ? win(t, 35.3, 45.0, 0.4) * 0.85 : 0)); }
const slabC = box(3.7, 0.15, 2.25, concMat(), 1.7, 3.45, 1.275, true); slabC.userData.pour = [45.0, 45.9]; add(slabC);

// ================= POUR: vibrator, ripples, water =================
const vib = new THREE.Group();
{ const m = new THREE.MeshStandardMaterial({ color: 0x3a3f46, metalness: 0.7, roughness: 0.3, transparent: true });
  const poker = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.45, 16), m); poker.position.y = 0.225; vib.add(poker);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 8), m); vib.add(tip);
  const hose = tube([V(0, 0.45, 0), V(0, 0.9, 0), V(0.4, 1.6, 0.3), V(1.2, 2.4, 0.9)], 0.018, new THREE.MeshStandardMaterial({ color: 0x1d2228, roughness: 0.6, transparent: true }), 0.2); vib.add(hose); }
add(vib, t => {
  if (!inBuild(t)) { setOp(vib, 0); return; }
  const v = win(t, 44.4, 46.6, 0.3); setOp(vib, v);
  const dive = ks(t, 44.5, 45.2) - ks(t, 46.0, 46.6);
  const j = t > 45.0 && t < 46.0 ? 0.006 : 0; const ph = t * 157;
  vib.position.set(1.7 + Math.sin(ph) * j, 3.75 - dive * 0.35, 1.3 + Math.cos(ph * 1.3) * j);
});
const ripples = new THREE.Group();
for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.userData.i = i; ripples.add(m); }
ripples.position.set(1.7, 3.605, 1.3);
add(ripples, t => { ripples.children.forEach(m => { const p = ((t - 45.0) / 0.9 + m.userData.i / 3) % 1; const on = t > 45.0 && t < 46.2; m.visible = on; m.scale.setScalar(0.05 + p * 0.45); m.material.opacity = on ? (1 - p) * 0.55 : 0; }); });
const drops = new THREE.Group();
{ const m = new THREE.MeshStandardMaterial({ color: 0x8fd3ff, roughness: 0.05, metalness: 0.1, transparent: true, emissive: 0x2a7fbf, emissiveIntensity: 0.4 });
  const g = new THREE.SphereGeometry(0.018, 8, 6); g.scale(1, 2.6, 1);
  seed = 99; for (let i = 0; i < 160; i++) { const d = new THREE.Mesh(g, m); d.userData = { x: 0.2 + rnd() * 3.0, z: 0.35 + rnd() * 1.8, ph: rnd(), sp: 0.7 + rnd() * 0.5 }; drops.add(d); } }
add(drops, t => {
  const v = inBuild(t) ? win(t, 45.6, 48.8, 0.3) : 0; drops.visible = v > 0;
  drops.children.forEach(d => { const u = d.userData; const p = ((t * u.sp) + u.ph) % 1; d.position.set(u.x + p * 0.25, 4.9 - p * 1.3, u.z); d.material.opacity = v * 0.85; d.visible = p < 0.995; });
});

// concrete animator (all poured elements)
const pourEls = []; scene.traverse(o => { if (o.userData && o.userData.pour) pourEls.push(o); });
A.push(t => {
  // opacity schedule
  let op, rise = 1;
  const wet = ks(t, 45.8, 48.0) * (1 - ks(t, 49.5, 51));
  pourEls.forEach(o => {
    if (t < HOOK_END) { op = t < 3.2 ? 1 : 1 - 0.86 * ks(t, 3.2, 4.1); op *= hookVis(t); rise = 1; }
    else if (t < 49.0) { rise = ks(t, o.userData.pour[0], o.userData.pour[1]); op = rise > 0 ? 0.96 : 0; }
    else { rise = 1; op = 1 - 0.8 * ks(t, 51.0, 52.4); }
    o.scale.y = Math.max(0.001, rise); o.visible = op > 0.004 && rise > 0.002;
    o.material.opacity = op; o.material.depthWrite = op > 0.9; o.material.transparent = op < 0.999;
    o.material.color.setRGB(0.78 - wet * 0.3, 0.77 - wet * 0.28, 0.75 - wet * 0.24);
  });
});
// final x-ray edges
const xr = new THREE.Group();
[[1.6, .5, 1.6, 0, .1, 0], [1.6, .5, 1.6, 3.4, .1, 0], [.3, 2.5, .3, 0, .6, 0], [.3, 2.5, .3, 3.4, .6, 0], [3.7, .5, .3, 1.7, 3.1, 0], [3.7, .15, 2.25, 1.7, 3.45, 1.275]].forEach(a => xr.add(ghost(...a)));
add(xr, t => setOp(xr, t < HOOK_END ? ks(t, 3.2, 4.1) * hookVis(t) * 0.8 : ks(t, 51.0, 52.4) * 0.8));

// material color animators
A.push(t => { [footMeshMat, beamBotMat, slabTopMat].forEach(m => { if (m.userData.color) m.color.copy(m.userData.color(t)); });
  const bad = (m, v) => { m.emissive.copy(RED); m.emissiveIntensity = v; };
  bad(footMeshMat, inBuild(t) ? 0.35 * (1 - k(t, 10.1, 10.6)) * k(t, 8.6, 9.0) : 0);
  bad(slabTopMat, inBuild(t) ? 0.35 * (1 - k(t, 38.9, 39.5)) * k(t, 37.0, 37.4) : 0);
  beamBotMat.emissive.set(inBuild(t) && t < 31.5 ? 0xff2020 : 0xffb030); beamBotMat.emissiveIntensity = inBuild(t) ? (t < 31.5 ? 0.3 * k(t, 27.6, 28.0) + beamBotMat.userData.emis(t) : 0) : 0;
});

// ================= CUTTING PLANES =================
function cutPlane(w, h, pos, rotY, rotX, tA, tB) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: 0xffb02e, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(w, h)), new THREE.LineBasicMaterial({ color: 0xffcf4a, transparent: true }));
  g.add(m, e); g.position.set(...pos); g.rotation.set(rotX, rotY, 0);
  add(g, t => { const v = inBuild(t) ? win(t, tA, tB, 0.4) : 0; g.visible = v > 0; m.material.opacity = v * (0.16 + 0.04 * Math.sin(t * 5)); e.material.opacity = v; g.scale.setScalar(0.6 + 0.4 * outBack(k(t, tA, tA + 0.5))); });
}
cutPlane(2.2, 1.1, [0, 0.35, 0], 0, 0, 12.2, 17.5);            // footing section (vertical, plane z=0)
cutPlane(0.7, 0.7, [0, 1.85, 0], 0, -Math.PI / 2, 20.6, 26.5);  // column A-A (horizontal)
cutPlane(0.8, 1.0, [1.7, 3.3, 0], Math.PI / 2, 0, 29.2, 34.7);  // beam B-B
cutPlane(2.5, 0.5, [1.7, 3.52, 1.27], Math.PI / 2, 0, 38.7, 42.45); // slab

// ================= CAMERA =================
const KEYS = [
  [0.0, [7.6, 4.6, 8.4], [1.7, 2.9, 0.6]],
  [6.9, [-3.9, 4.4, 8.0], [1.7, 2.9, 0.6]],
  [7.7, [2.1, 1.35, 2.9], [0.15, 0.15, 0.2]],
  [11.4, [1.75, 1.0, 2.5], [0.2, 0.15, 0.25]],
  [12.3, [1.1, 0.42, 1.6], [0.62, 0.14, 0.82]],
  [15.4, [1.22, 0.5, 1.8], [0.6, 0.15, 0.78]],
  [17.4, [2.4, 1.7, 3.6], [0.2, 0.9, 0.2]],
  [19.2, [2.2, 2.3, 4.2], [0.0, 2.0, 0.0]],
  [24.2, [1.8, 2.9, 3.5], [0.0, 2.45, 0.0]],
  [26.5, [1.9, 3.1, 3.2], [0.4, 3.0, 0.0]],
  [27.9, [1.7, 2.75, -2.9], [1.7, 3.28, 0.0]],
  [33.2, [2.6, 2.9, -2.2], [1.6, 3.25, 0.0]],
  [34.8, [2.5, 4.3, 3.9], [1.7, 3.5, 1.2]],
  [36.1, [2.7, 5.5, 4.3], [1.7, 3.45, 1.25]],
  [39.0, [2.3, 4.45, 3.1], [1.6, 3.5, 1.25]],
  [42.4, [2.1, 4.8, 3.6], [1.6, 3.5, 1.2]],
  [43.3, [6.6, 5.0, 7.0], [1.7, 2.0, 0.8]],
  [45.8, [4.4, 5.9, 5.0], [1.7, 3.2, 1.2]],
  [49.0, [5.6, 5.3, 7.2], [1.7, 2.0, 0.8]],
  [DUR, [-4.6, 6.0, 7.4], [1.7, 2.2, 0.8]],
];
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
function cyl(p, q) { const d = tmpA.fromArray(p).sub(tmpB.fromArray(q)); return [Math.hypot(d.x, d.z), Math.atan2(d.z, d.x), d.y]; }
function camAt(t) {
  let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= t) i++;
  const [t0, p0, q0] = KEYS[i], [t1, p1, q1] = KEYS[i + 1];
  const u = sm(k(t, t0, t1));
  const q = new THREE.Vector3().fromArray(q0).lerp(new THREE.Vector3().fromArray(q1), u);
  const c0 = cyl(p0, q0), c1 = cyl(p1, q1);
  let da = c1[1] - c0[1]; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
  const rr = c0[0] + (c1[0] - c0[0]) * u, an = c0[1] + da * u + 0.03 * Math.sin(t * 0.35), hh = c0[2] + (c1[2] - c0[2]) * u;
  camera.position.set(q.x + rr * Math.cos(an), q.y + hh, q.z + rr * Math.sin(an)); camera.lookAt(q);
}

// ================= DOM overlays =================
const $ = id => document.getElementById(id);
const LABS = [
  ['bad', '❌ حديد لازك بالتربة', [0.3, 0.02, 0.55], 8.6, 10.2, [-170, -300]],
  ['info', 'صبة نظافة', [0.95, 0.06, 0.95], 10.7, 15.4, [120, 250]],
  ['ok', '✅ سبيسر ٧٫٥ سم', [0.64, 0.14, 0.86], 11.8, 15.4, [-230, -330]],
  ['ok', '✅ الحديد محمي من الرطوبة', [0.0, 0.2, 0.3], 15.6, 17.6, [0, -420]],
  ['info', 'حديد العمود', [0.09, 1.7, 0.09], 18.6, 20.2, [-250, -80]],
  ['ok', 'اتاري متقاربة • كل ١٠ سم', [0.15, 0.9, 0.15], 20.4, 26.4, [-150, 150]],
  ['info', 'بالوسط أبعد • كل ٢٠ سم', [0.15, 1.85, 0.15], 21.2, 26.4, [-170, 40]],
  ['ok', 'اتاري متقاربة • كل ١٠ سم', [0.15, 2.75, 0.15], 23.1, 26.4, [-150, -60]],
  ['bad', '⚠️ هنا يتركّز الإجهاد', [0.0, 3.35, 0.15], 24.9, 26.6, [-120, -150]],
  ['bad', '❌ الحديد لازك بالقالب', [1.7, 3.1, -0.12], 27.9, 31.3, [0, 260]],
  ['info', 'الحديد السفلي يشيل الحمل', [1.7, 3.17, -0.1], 28.6, 31.2, [0, -380]],
  ['ok', '✅ قطع السبيسر', [1.3, 3.12, -0.1], 31.8, 34.7, [-60, 250]],
  ['ok', '✅ غطاء ٤ سم تحت الحديد', [2.1, 3.13, -0.12], 32.4, 34.7, [60, -330]],
  ['info', 'الشبكة السفلية', [0.4, 3.49, 2.25], 35.9, 37.0, [-60, 140]],
  ['bad', '❌ الشبكة العلوية نازلة', [1.7, 3.52, 1.3], 37.1, 38.8, [0, -260]],
  ['ok', '✅ كراسي حديد', [1.2, 3.52, 1.5], 38.9, 42.4, [-120, 240]],
  ['ok', '✅ الشبكة العلوية بمكانها', [2.4, 3.57, 0.9], 39.8, 42.4, [80, -300]],
  ['info', 'الهزّاز يطلّع الفراغات', [1.7, 3.75, 1.3], 44.8, 46.2, [0, -300]],
];
initPanels($('panels'));
const labsEl = $('labs'), svg = $('lines');
LABS.forEach(L => {
  const d = document.createElement('div'); d.className = 'lab ' + L[0]; d.textContent = L[1]; labsEl.appendChild(d); L.el = d;
  const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line'); ln.setAttribute('stroke', L[0] === 'ok' ? '#3ddc84' : L[0] === 'bad' ? '#ff4b4b' : '#ffcf4a'); ln.setAttribute('stroke-width', '4');
  const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); dot.setAttribute('r', '10'); dot.setAttribute('fill', ln.getAttribute('stroke')); dot.setAttribute('stroke', '#fff'); dot.setAttribute('stroke-width', '3');
  svg.appendChild(ln); svg.appendChild(dot); L.ln = ln; L.dot = dot;
});
const SECS = [[7.45, 17.6, '١', 'الأساس'], [17.6, 26.6, '٢', 'العمود'], [26.6, 34.75, '٣', 'الجسر'], [34.75, 42.5, '٤', 'السقف'], [42.5, 48.9, '٥', 'الصب والمعالجة']];
// caption chunks
const CH = []; { let cur = []; WORDS.forEach((w, i) => { cur.push(w); const end = /[،.:؟]$/.test(w[0]) || w[0].endsWith('...'); if (end || cur.length >= 4 || i === WORDS.length - 1) { CH.push(cur); cur = []; } }); }
CH.forEach(c => { c.t0 = c[0][1] - 0.08; c.t1 = c[c.length - 1][2] + 0.25; });
for (let i = 0; i < CH.length - 1; i++) CH[i].t1 = Math.min(CH[i].t1, CH[i + 1].t0);
const days = $('days'); for (let i = 1; i <= 7; i++) { const d = document.createElement('div'); d.textContent = '١٢٣٤٥٦٧'[i - 1]; days.appendChild(d); }
$('note').textContent = '* القيم للتوضيح — الالتزام دائماً بالمخطط الإنشائي المعتمد';
let lastChunk = -1;
function ui(t) {
  // hook
  const hv = win(t, 0.25, 7.2, 0.35); const h = $('hook'); h.style.opacity = hv;
  h.children[0].style.transform = `translateY(${(1 - outCubic(k(t, 0.25, 0.9))) * 60}px)`;
  h.children[1].style.transform = `scale(${0.5 + 0.5 * outBack(k(t, 2.7, 3.2))})`; h.children[1].style.opacity = k(t, 2.7, 2.9);
  // section badge
  const s = SECS.find(x => t >= x[0] && t < x[1]); const sec = $('sec');
  if (s) { sec.style.opacity = Math.min(k(t, s[0], s[0] + 0.25), 1 - k(t, s[1] - 0.2, s[1])); sec.style.transform = `scale(${0.6 + 0.4 * outBack(k(t, s[0], s[0] + 0.45))})`; sec.children[0].textContent = s[2]; sec.children[1].textContent = s[3]; } else sec.style.opacity = 0;
  // labels
  LABS.forEach(L => {
    const v = win(t, L[3], L[4], 0.25); const on = v > 0.01; L.el.style.display = on ? 'block' : 'none'; L.ln.style.display = L.dot.style.display = on ? '' : 'none'; if (!on) return;
    const p = new THREE.Vector3(...L[2]).project(camera); const ax = (p.x + 1) / 2 * W, ay = (1 - p.y) / 2 * H;
    const pvv = panelVis(t); let lx = clamp(ax + L[5][0], 260, W - 260), ly = clamp(ay + L[5][1], 420, (H - 460) * (1 - pvv) + 800 * pvv);
    const e = outBack(k(t, L[3], L[3] + 0.4));
    L.el.style.left = lx + 'px'; L.el.style.top = ly + 'px'; L.el.style.opacity = v; L.el.style.transform = `translate(-50%,-50%) scale(${0.6 + 0.4 * e})`;
    L.ln.setAttribute('x1', ax); L.ln.setAttribute('y1', ay); L.ln.setAttribute('x2', lx); L.ln.setAttribute('y2', ly); L.ln.style.opacity = v;
    L.dot.setAttribute('cx', ax); L.dot.setAttribute('cy', ay); L.dot.style.opacity = v;
  });
  // captions
  const ci = CH.findIndex(c => t >= c.t0 && t < c.t1); const cap = $('cap');
  if (ci !== lastChunk) { cap.innerHTML = ci < 0 ? '' : CH[ci].map(w => `<span>${w[0].replace('...', '…')}</span>`).join(' '); lastChunk = ci; }
  if (ci >= 0) { [...cap.children].forEach((sp, j) => sp.classList.toggle('on', t >= CH[ci][j][1])); cap.style.opacity = 1; const e = outCubic(k(t, CH[ci].t0, CH[ci].t0 + 0.18)); cap.style.transform = `translateY(${(1 - e) * 24}px)`; }
  // days
  const dv = win(t, 46.5, 48.9, 0.3); days.style.opacity = dv; $('daysT').style.opacity = dv;
  [...days.children].forEach((d, i) => { const on = t > 46.9 + i * 0.25; d.className = on ? 'f' : ''; d.style.transform = `scale(${on ? 0.8 + 0.2 * outBack(k(t, 46.9 + i * 0.25, 47.25 + i * 0.25)) : 0.8})`; });
  // note
  $('note').style.opacity = win(t, 7.6, 48.8, 0.4) * 0.9;
  // CTA
  const cv = k(t, 51.0, 51.5); const cta = $('cta'); cta.style.opacity = cv; cta.style.transform = `translateY(${(1 - outCubic(cv)) * 80}px) scale(${0.92 + 0.08 * outCubic(cv)})`;
  const wa = $('wa'); const pulse = t > 55.8 ? 1 + 0.045 * Math.max(0, Math.sin((t - 55.8) * 5)) : 1; wa.style.transform = `scale(${pulse * (0.7 + 0.3 * outBack(k(t, 55.0, 55.6)))})`; wa.style.opacity = k(t, 55.0, 55.3);
  $('top').style.opacity = 1 - 0.0 * cv;
}

window.renderAt = (t) => {
  A.forEach(f => f(t));
  camAt(t); const pv = panelVis(t); camera.setViewOffset(W, H, 0, sm(pv) * 330, W, H); camera.updateMatrixWorld();
  renderer.render(scene, camera);
  ui(t); updatePanels(t);
  return true;
};
window.DUR = DUR;
document.fonts.ready.then(() => { window.READY = true; });
