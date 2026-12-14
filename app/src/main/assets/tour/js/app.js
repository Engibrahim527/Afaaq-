import * as THREE from 'three';
import { Sky } from '../lib/Sky.js';
import { buildHouse } from './builder.js';
import { demoModel, emptyModel, groundAt, collisionSegments, pushOut, floorBBox, guessKind } from './model.js';
import { setAniso, label } from './textures.js';
import { Editor } from './editor.js';

const $ = id => document.getElementById(id);
const bridge = window.Afaq || null;
export const ui = {
  toast(msg, ms = 2200) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), ms); },
  dialog(title, html, onOk, okText = 'موافق') {
    $('dTitle').textContent = title; $('dBody').innerHTML = html; $('dOk').textContent = okText; $('dialog').classList.remove('hidden');
    const close = () => $('dialog').classList.add('hidden');
    $('dOk').onclick = () => { if (onOk && onOk($('dBody')) === false) return; close(); };
    $('dCancel').onclick = close;
  },
};

// ---------- persistence ----------
function loadModel() {
  try { const s = bridge ? bridge.getModel() : localStorage.getItem('afaq_model'); if (s) return JSON.parse(s); } catch (e) { console.warn(e); }
  return demoModel();
}
function saveModel(m) {
  const copy = JSON.stringify(m, (k, v) => (k.startsWith('_') ? undefined : v));
  if (bridge) bridge.saveModel(copy); else localStorage.setItem('afaq_model', copy);
}
const office = (() => { try { return JSON.parse(bridge ? bridge.getOffice() : '{}'); } catch { return {}; } })();
const projectName = bridge ? bridge.getProjectName() : 'جولة ثلاثية الأبعاد';
$('officeName').textContent = office.name || 'آفاق العمارة';
$('projName').textContent = projectName || 'جولة ثلاثية الأبعاد';

let model = loadModel();

// ---------- renderer / scene ----------
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
renderer.outputColorSpace = THREE.SRGBColorSpace;
setAniso(Math.min(8, renderer.capabilities.getMaxAnisotropy()));
let quality = 0.75;
function resize() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2) * quality);
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 500);
addEventListener('resize', resize);

const sky = new Sky(); sky.scale.setScalar(450); scene.add(sky);
const su = sky.material.uniforms;
su.turbidity.value = 6; su.rayleigh.value = 1.6; su.mieCoefficient.value = 0.005; su.mieDirectionalG.value = 0.8;
const hemi = new THREE.HemisphereLight(0xdfefff, 0x7a6a55, 0.8); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
const sc = sun.shadow.camera; sc.left = -18; sc.right = 18; sc.top = 18; sc.bottom = -18; sc.near = 1; sc.far = 120;
scene.add(sun); scene.add(sun.target);
const pmrem = new THREE.PMREMGenerator(renderer);
let envRT = null;
const lampLights = [];

let house = null;
function rebuild() {
  if (house) { scene.remove(house.root); house.root.traverse(o => { o.geometry?.dispose?.(); }); }
  house = buildHouse(model);
  scene.add(house.root);
  const bb = floorBBox(model.floors[0]) || { x1: 0, y1: 0, x2: model.plot.w, y2: model.plot.l };
  center.set((bb.x1 + bb.x2) / 2, 3, -(bb.y1 + bb.y2) / 2);
  sun.target.position.copy(center);
  house.labels.visible = mode === 'orbit';
  house.root.traverse(o => { if (o.userData.furn) o.visible = furnOn; });
  applyHour(); buildRooms(); drawMiniBase();
  $('loading').style.opacity = 0; setTimeout(() => $('loading').classList.add('hidden'), 500);
}

// ---------- time of day ----------
let hour = 10, facing = 180, lampsOn = true, furnOn = true;
function applyHour() {
  const az = 90 + (hour - 6) * 15; // east at sunrise, south at noon, west at sunset
  const el = 62 * Math.sin(Math.PI * (hour - 6) / 12.5);
  const b = THREE.MathUtils.degToRad(az + (180 - facing));
  const e = THREE.MathUtils.degToRad(Math.max(el, -10));
  const dir = new THREE.Vector3(Math.sin(b) * Math.cos(e), Math.sin(e), -Math.cos(b) * Math.cos(e));
  su.sunPosition.value.copy(dir);
  const day = THREE.MathUtils.clamp((el + 4) / 14, 0, 1);
  const warm = THREE.MathUtils.clamp(1 - el / 25, 0, 1);
  sun.position.copy(center).addScaledVector(dir, 60);
  sun.intensity = 2.3 * day;
  sun.color.setRGB(1, 1 - 0.25 * warm, 1 - 0.5 * warm);
  hemi.intensity = 0.12 + 0.5 * day;
  hemi.color.setRGB(0.55 + 0.45 * day, 0.6 + 0.4 * day, 0.8 + 0.2 * day);
  renderer.toneMappingExposure = 0.6 + 0.25 * day;
  sky.visible = true;
  scene.background = day < 0.05 ? new THREE.Color(0x0a1020) : null;
  // environment reflections from the sky
  const envScene = new THREE.Scene(); const s2 = new Sky(); s2.scale.setScalar(450); envScene.add(s2);
  Object.keys(su).forEach(k => { if (s2.material.uniforms[k]) s2.material.uniforms[k].value = su[k].value.clone ? su[k].value.clone() : su[k].value; });
  if (day < 0.05) envScene.background = new THREE.Color(0x0a1020);
  envRT?.dispose(); envRT = pmrem.fromScene(envScene, 0.04); scene.environment = envRT.texture;
  scene.environmentIntensity = 0.2 + 0.55 * day;
  // interior lamps at dusk / night
  const night = lampsOn && (hour < 6.8 || hour > 17.2);
  lampLights.forEach(l => scene.remove(l)); lampLights.length = 0;
  if (house) {
    house.lampMat.emissiveIntensity = night ? 2.5 : 0;
    if (night) {
      const f = currentFloorIndex();
      house.lamps.filter(l => mode === 'orbit' || l.floor === f).slice(0, 8).forEach(l => {
        const p = new THREE.PointLight(0xffe2b8, 6, 7, 1.6); p.position.set(l.x, l.y, -l.z); scene.add(p); lampLights.push(p);
      });
    }
  }
  $('hourVal').textContent = `${Math.floor(hour)}:${String(Math.round((hour % 1) * 60)).padStart(2, '0')}`;
}

// ---------- modes & controls ----------
let mode = 'walk';
const center = new THREE.Vector3(5, 3, 12);
const player = { x: 5, y: -3, feet: 0, yaw: 0, pitch: -0.05 };
const orbit = { theta: 0.6, phi: 1.15, r: 28 };
let lastFeetFloor = -1;

function setMode(m) {
  if (m === 'edit') { openEditor(); return; }
  mode = m;
  document.querySelectorAll('.mode').forEach(b => b.classList.toggle('on', b.dataset.mode === m));
  $('joy').classList.toggle('hidden', m !== 'walk');
  $('minimap').classList.toggle('hidden', m !== 'walk');
  $('floorTag').classList.toggle('hidden', m !== 'walk');
  $('orbitBar').classList.toggle('hidden', m !== 'orbit');
  if (house) house.labels.visible = m === 'orbit' && (roofHidden || upperHidden);
  if (m === 'walk') { house.roof.visible = true; house.floors.forEach(f => (f.group.visible = true)); roofHidden = upperHidden = false; syncChips(); }
  applyHour();
}
document.querySelectorAll('.mode').forEach(b => (b.onclick = () => setMode(b.dataset.mode)));

function currentFloorIndex() {
  let idx = 0; model.floors.forEach((f, i) => { if (player.feet >= f.elev - 0.3) idx = i; }); return idx;
}

// joystick
const joy = { x: 0, y: 0, id: null };
const joyEl = $('joy'), knob = $('knob');
joyEl.addEventListener('pointerdown', e => { joy.id = e.pointerId; joyEl.setPointerCapture(e.pointerId); joyMove(e); });
joyEl.addEventListener('pointermove', e => { if (e.pointerId === joy.id) joyMove(e); });
const joyEnd = e => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.y = 0; knob.style.transform = ''; };
joyEl.addEventListener('pointerup', joyEnd); joyEl.addEventListener('pointercancel', joyEnd);
function joyMove(e) {
  const r = joyEl.getBoundingClientRect(); let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
  const m = r.width / 2 - 20, d = Math.hypot(dx, dy); if (d > m) { dx *= m / d; dy *= m / d; }
  joy.x = dx / m; joy.y = dy / m; knob.style.transform = `translate(${dx}px,${dy}px)`;
}
// look / orbit drag + pinch
const touches = new Map(); let pinch0 = 0;
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); closePanels(); if (touches.size === 2) pinch0 = pinchDist(); });
canvas.addEventListener('pointermove', e => {
  const t = touches.get(e.pointerId); if (!t) return;
  const dx = e.clientX - t.x, dy = e.clientY - t.y; t.x = e.clientX; t.y = e.clientY;
  if (touches.size === 2) { const d = pinchDist(); if (mode === 'orbit' && pinch0) orbit.r = THREE.MathUtils.clamp(orbit.r * pinch0 / d, 6, 80); pinch0 = d; return; }
  if (auto) return;
  if (mode === 'walk') { player.yaw -= dx * 0.005; player.pitch = THREE.MathUtils.clamp(player.pitch - dy * 0.004, -1.2, 1.2); }
  else { orbit.theta -= dx * 0.006; orbit.phi = THREE.MathUtils.clamp(orbit.phi - dy * 0.005, 0.15, 1.52); }
});
const up = e => { touches.delete(e.pointerId); pinch0 = touches.size === 2 ? pinchDist() : 0; };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', e => { orbit.r = THREE.MathUtils.clamp(orbit.r * (1 + e.deltaY * 0.001), 6, 80); }, { passive: true });
function pinchDist() { const p = [...touches.values()]; return p.length < 2 ? 0 : Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); }
const keys = {}; addEventListener('keydown', e => (keys[e.key] = true)); addEventListener('keyup', e => (keys[e.key] = false));

function stepWalk(dt) {
  let f = -joy.y, s = joy.x;
  if (keys.ArrowUp || keys.w) f = 1; if (keys.ArrowDown || keys.s) f = -1;
  if (keys.ArrowLeft || keys.a) player.yaw += dt * 1.6; if (keys.ArrowRight || keys.d) player.yaw -= dt * 1.6;
  const sp = 1.7 * dt;
  if (Math.abs(f) > 0.05 || Math.abs(s) > 0.05) {
    // yaw 0 looks toward world -z, which is plan +y (from the street into the house); world z = -plan y.
    const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    const rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
    const p = { x: player.x + (fx * f + rx * s) * sp, y: player.y - (fz * f + rz * s) * sp };
    pushOut(p, collisionSegments(model, player.feet), 0.22);
    const g = groundAt(model, p.x, p.y, player.feet);
    if (g >= player.feet - 0.5) { player.x = p.x; player.y = p.y; player.target = g; }
  }
  const tgt = player.target ?? groundAt(model, player.x, player.y, player.feet);
  player.feet += (tgt - player.feet) * Math.min(1, dt * 10);
  camera.position.set(player.x, player.feet + 1.6, -player.y);
  camera.rotation.set(0, 0, 0); camera.rotateY(player.yaw); camera.rotateX(player.pitch);
  const fi = currentFloorIndex();
  const outside = player.feet < 0.3;
  if (fi !== lastFeetFloor || outside !== player._out) { lastFeetFloor = fi; player._out = outside; $('floorTag').textContent = player.feet < 0.3 ? 'خارج البيت' : model.floors[fi].name; drawMiniBase(); if (hour < 6.8 || hour > 17.2) applyHour(); }
}
function stepOrbit() {
  camera.position.set(center.x + orbit.r * Math.sin(orbit.phi) * Math.sin(orbit.theta), center.y + orbit.r * Math.cos(orbit.phi), center.z + orbit.r * Math.sin(orbit.phi) * Math.cos(orbit.theta));
  camera.lookAt(center);
}

// ---------- orbit chips ----------
let roofHidden = false, upperHidden = false;
function syncChips() {
  $('bRoof').classList.toggle('on', roofHidden); $('bUpper').classList.toggle('on', upperHidden);
  if (!house) return;
  house.roof.visible = !roofHidden && !upperHidden;
  const n = house.floors.length;
  house.floors.forEach((f, i) => (f.group.visible = !(upperHidden && i === n - 1 && n > 1)));
  house.labels.visible = mode === 'orbit' && (roofHidden || upperHidden);
  house.labels.children.forEach(s => (s.visible = !(upperHidden && s.userData.floor === n - 1 && n > 1)));
}
$('bRoof').onclick = () => { roofHidden = !roofHidden; syncChips(); };
$('bUpper').onclick = () => { upperHidden = !upperHidden; syncChips(); };

// ---------- panels ----------
function closePanels() { ['roomsPanel', 'sunPanel', 'menuPanel'].forEach(p => $(p).classList.add('hidden')); }
const toggle = id => { const h = $(id).classList.contains('hidden'); closePanels(); if (h) $(id).classList.remove('hidden'); };
$('bRooms').onclick = () => toggle('roomsPanel');
$('bSun').onclick = () => toggle('sunPanel');
$('bMenu').onclick = () => toggle('menuPanel');
$('bBack').onclick = () => { if (bridge) bridge.close(); else history.back(); };
$('hour').oninput = e => { hour = +e.target.value; applyHour(); };
$('facing').onchange = e => { facing = +e.target.value; model.facing = facing; saveModel(model); applyHour(); };
$('lampsOn').onchange = e => { lampsOn = e.target.checked; applyHour(); };
$('furnOn').onchange = e => { furnOn = e.target.checked; house.root.traverse(o => { if (o.userData.furn) o.visible = furnOn; }); };
$('quality').onchange = e => { quality = +e.target.value; resize(); };

function teleport(x, y, feet, yaw) {
  setMode('walk'); player.x = x; player.y = y; player.feet = feet; player.target = feet; if (yaw != null) player.yaw = yaw; closePanels();
}
function buildRooms() {
  const list = $('roomsList'); list.innerHTML = '';
  const add = (title, sub, fn) => { const b = document.createElement('button'); b.className = 'item'; b.innerHTML = `${title}<small>${sub}</small>`; b.onclick = fn; list.appendChild(b); };
  const P = model.plot;
  add('🛣 الشارع أمام البيت', 'لقطة الواجهة', () => { teleport(P.w / 2, -6.5, 0, 0); player.pitch = 0.12; });
  model.floors.forEach((fl, i) => fl.rooms.forEach(r => {
    const k = r.kind || guessKind(r.name);
    const feet = k === 'garage' ? 0 : fl.elev;
    // stand a little off the furniture
    // stand on the open side of the furniture and look at it
    const d = { bed: 1.2, living: 1.25, guest: 1.0, kitchen: 1.5, bath: 0.55, dining: 1.4, garage: 4.5 }[k] ?? 0.2;
    const ry = THREE.MathUtils.degToRad(r.rot || 0);
    add(r.name, fl.name, () => { teleport(r.x + Math.sin(ry) * d, r.y + Math.cos(ry) * d, feet, Math.PI - ry); player.pitch = k === 'garage' ? -0.05 : -0.18; });
  }));
}

// ---------- minimap ----------
const mm = $('minimap'), mg = mm.getContext('2d');
let mmBase = null;
function mmTransform() {
  const P = model.plot, pad = 10, s = Math.min((mm.width - pad * 2) / P.w, (mm.height - pad * 2) / (P.l + 2));
  return { s, ox: (mm.width - P.w * s) / 2, oy: pad + 2 * s };
}
function drawMiniBase() {
  const c = document.createElement('canvas'); c.width = mm.width; c.height = mm.height; const g = c.getContext('2d');
  const { s, ox, oy } = mmTransform(); const P = model.plot;
  // plot drawn with the street at the bottom
  const X = x => ox + x * s, Y = y => oy + (P.l - y) * s;
  g.fillStyle = '#e9efe9'; g.fillRect(X(0), Y(P.l), P.w * s, P.l * s);
  g.fillStyle = '#555'; g.fillRect(0, Y(0) + 2, mm.width, 6);
  const fl = model.floors[currentFloorIndex()] || model.floors[0];
  g.strokeStyle = '#0E2A26'; g.lineCap = 'square';
  fl.walls.forEach(w => { g.lineWidth = Math.max(2, w.t * s); g.beginPath(); g.moveTo(X(w.x1), Y(w.y1)); g.lineTo(X(w.x2), Y(w.y2)); g.stroke(); });
  g.fillStyle = '#1F7FA3'; fl.stairs.forEach(st => g.fillRect(X(st.x1), Y(st.y2), (st.x2 - st.x1) * s, (st.y2 - st.y1) * s));
  mmBase = c;
}
function drawMini() {
  if (!mmBase) return;
  mg.clearRect(0, 0, mm.width, mm.height); mg.drawImage(mmBase, 0, 0);
  const { s, ox, oy } = mmTransform(); const P = model.plot;
  const x = ox + player.x * s, y = oy + (P.l - player.y) * s;
  mg.save(); mg.translate(x, y); mg.rotate(-player.yaw);
  mg.fillStyle = '#d32f2f'; mg.beginPath(); mg.moveTo(0, -11); mg.lineTo(7, 7); mg.lineTo(0, 3); mg.lineTo(-7, 7); mg.closePath(); mg.fill(); mg.restore();
}
mm.addEventListener('pointerdown', e => {
  const r = mm.getBoundingClientRect(); const { s, ox, oy } = mmTransform();
  const px = (e.clientX - r.left) * mm.width / r.width, py = (e.clientY - r.top) * mm.height / r.height;
  const x = (px - ox) / s, y = model.plot.l - (py - oy) / s;
  const fl = model.floors[currentFloorIndex()];
  const g = groundAt(model, x, y, fl.elev + 0.1);
  player.x = x; player.y = y; player.feet = g; player.target = g; e.stopPropagation();
});

// ---------- HUD watermark (rendered into the canvas so it is in screenshots and videos) ----------
const hudScene = new THREE.Scene(), hudCam = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);
let hudOn = false;
const logoTex = new THREE.TextureLoader().load('lib/logo.png'); logoTex.colorSpace = THREE.SRGBColorSpace;
const hudBg = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55 }));
const hudLogo = new THREE.Mesh(new THREE.CircleGeometry(0.5, 40), new THREE.MeshBasicMaterial({ color: 0xffffff }));
const hudLogoImg = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: logoTex, transparent: true }));
let hudText = null;
hudScene.add(hudBg, hudLogo, hudLogoImg);
function layoutHud() {
  const W = innerWidth, H = innerHeight; hudCam.right = W; hudCam.top = H; hudCam.updateProjectionMatrix();
  const txt = `${office.name || 'آفاق العمارة'}   ${[office.phone1, office.phone2].filter(Boolean).join('  |  ')}`;
  if (hudText) hudScene.remove(hudText);
  const lb = label(txt, { size: 44, color: '#ffffff' });
  const h = Math.max(26, H * 0.035), w = h * lb.aspect;
  hudText = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: lb.tex, transparent: true }));
  const barH = h * 1.6, ls = barH * 1.25;
  hudBg.scale.set(W, barH, 1); hudBg.position.set(W / 2, barH / 2, 0);
  hudLogo.scale.setScalar(ls); hudLogo.position.set(W - ls / 2 - 12, barH / 2 + 6, 0.1);
  hudLogoImg.scale.setScalar(ls * 0.72); hudLogoImg.position.set(W - ls / 2 - 12, barH / 2 + 6, 0.2);
  hudText.position.set(Math.max(w / 2 + 12, (W - ls - 24) / 2), barH / 2, 0.1); hudScene.add(hudText);
}
addEventListener('resize', layoutHud);

// ---------- screenshot & recording ----------
function render() {
  renderer.autoClear = true; renderer.render(scene, camera);
  if (hudOn) { renderer.autoClear = false; renderer.clearDepth(); renderer.render(hudScene, hudCam); }
}
$('bShot').onclick = () => {
  hudOn = true; layoutHud(); render();
  const url = canvas.toDataURL('image/jpeg', 0.95); hudOn = !!recorder;
  if (bridge) { bridge.saveImage(url.split(',')[1], 'Afaq_3D_' + Date.now() + '.jpg'); }
  else { const a = document.createElement('a'); a.href = url; a.download = 'afaq_3d.jpg'; a.click(); }
  ui.toast('📷 حُفظت اللقطة في المعرض');
};
let recorder = null, recStart = 0;
function startRec() {
  if (!window.MediaRecorder || !canvas.captureStream) { ui.toast('التسجيل غير مدعوم في هذا الجهاز'); return false; }
  hudOn = true; layoutHud();
  const stream = canvas.captureStream(30);
  const types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  const mime = types.find(t => MediaRecorder.isTypeSupported(t)) || '';
  recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 10_000_000 });
  const chunks = [];
  if (bridge) bridge.videoBegin(mime.startsWith('video/mp4') ? 'mp4' : 'webm');
  recorder.ondataavailable = async e => {
    if (!e.data.size) return;
    if (bridge) { const b = await blobToB64(e.data); bridge.videoChunk(b); } else chunks.push(e.data);
  };
  recorder.onstop = async () => {
    await new Promise(r => setTimeout(r, 300));
    if (bridge) bridge.videoEnd();
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(chunks, { type: mime })); a.download = 'afaq_tour.' + (mime.includes('mp4') ? 'mp4' : 'webm'); a.click(); }
    ui.toast('🎬 حُفظ الفيديو في المعرض (Movies/AfaqStudio)', 3500);
  };
  recorder.start(1000); recStart = performance.now();
  $('recTag').classList.remove('hidden'); $('bRec').textContent = '⏹';
  return true;
}
function stopRec() {
  if (!recorder) return; recorder.stop(); recorder = null; hudOn = false;
  $('recTag').classList.add('hidden'); $('bRec').textContent = '⏺';
}
function blobToB64(blob) { return new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(blob); }); }
$('bRec').onclick = () => (recorder ? stopRec() : startRec());

// ---------- automatic showcase film ----------
let auto = null;
$('bAuto').onclick = () => {
  if (auto) return;
  setMode('orbit'); closePanels();
  const savedHour = hour;
  auto = { t: 0, savedHour };
  hour = 16.3; applyHour();
  roofHidden = upperHidden = false; syncChips();
  startRec();
};
function stepAuto(dt) {
  const a = auto; a.t += dt; const t = a.t;
  const ease = x => x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2;
  if (t < 9) { // street-level sweep around the facade
    const k = ease(t / 9); orbit.theta = 0 + (-0.9 + 1.8 * k); orbit.phi = 1.32 - 0.12 * k; orbit.r = 24 - 6 * k;
  } else if (t < 14) { // rise to aerial
    const k = ease((t - 9) / 5); orbit.theta = 0 + 0.9 + 0.8 * k; orbit.phi = 1.2 - 0.6 * k; orbit.r = 18 + 6 * k;
  } else if (t < 22) { // roof off
    if (!roofHidden) { roofHidden = true; syncChips(); }
    const k = (t - 14) / 8; orbit.theta = 0 + 1.7 + 2.2 * k; orbit.phi = 0.6 - 0.1 * Math.sin(k * Math.PI); orbit.r = 24 - 4 * k;
  } else if (t < 30) { // ground floor
    if (!upperHidden) { upperHidden = true; syncChips(); }
    const k = (t - 22) / 8; orbit.theta = 0 + 3.9 + 2.0 * k; orbit.phi = 0.55; orbit.r = 20;
    if (hour < 18.2) { hour = Math.min(18.2, hour + dt * 0.25); if (Math.round(t * 4) % 2 === 0) applyHour(); }
  } else if (t < 35) { // back to the facade, dusk lights on
    if (upperHidden || roofHidden) { upperHidden = roofHidden = false; syncChips(); hour = 18.3; applyHour(); }
    const k = ease((t - 30) / 5); orbit.theta = 0 + 0.5 * (1 - k); orbit.phi = 1.25; orbit.r = 26 - 4 * k;
  } else {
    stopRec(); hour = a.savedHour; applyHour(); auto = null;
  }
}

// ---------- editor ----------
let editor = null;
function openEditor() {
  closePanels();
  $('viewer').classList.add('hidden'); $('editor').classList.remove('hidden');
  if (!editor) editor = new Editor({
    getModel: () => model, ui, bridge,
    onDone: m => { model = m; saveModel(model); $('editor').classList.add('hidden'); $('viewer').classList.remove('hidden'); rebuild(); setMode('orbit'); },
    onChange: m => saveModel(m),
  });
  editor.open(model);
  window.__afaqEditor = editor;
}

// ---------- menu ----------
$('mDemo').onclick = () => { model = demoModel(); saveModel(model); rebuild(); closePanels(); ui.toast('تم تحميل البيت النموذجي'); };
$('mNew').onclick = () => {
  closePanels();
  ui.dialog('مخطط جديد', '<label>عرض القطعة (م)</label><input id="nw" type="number" value="10"><label>طول القطعة (م)</label><input id="nl" type="number" value="20">', b => {
    model = emptyModel(+b.querySelector('#nw').value || 10, +b.querySelector('#nl').value || 20); saveModel(model); openEditor();
  });
};
$('mExport').onclick = () => {
  const s = JSON.stringify(model, (k, v) => (k.startsWith('_') ? undefined : v), 1);
  if (bridge) bridge.shareText(s, (model.name || 'plan') + '.json');
  else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([s], { type: 'application/json' })); a.download = 'afaq_plan.json'; a.click(); }
};
$('mImport').onclick = () => $('importFile').click();
$('importFile').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try { const m = JSON.parse(await f.text()); if (!m.floors) throw 0; model = m; saveModel(model); rebuild(); ui.toast('تم الاستيراد'); } catch { ui.toast('ملف غير صالح'); }
  closePanels();
};

// ---------- loop ----------
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (auto) stepAuto(dt);
  if (mode === 'walk') { stepWalk(dt); drawMini(); } else stepOrbit();
  if (recorder) { const s = Math.floor((now - recStart) / 1000); $('recTime').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
  render();
  requestAnimationFrame(loop);
}

// start outside, facing the house from the street
facing = model.facing || 180; $('facing').value = String(facing);
resize(); layoutHud(); rebuild();
player.x = model.plot.w / 2; player.y = -6.5; player.feet = 0; player.yaw = 0; player.pitch = 0.12;
setMode('walk');
requestAnimationFrame(loop);
window.__afaq = { setMode, teleport, get model() { return model; }, player, orbit, applyHour, setHour: h => { hour = h; applyHour(); }, render, syncChips, flags: () => ({ roofHidden, upperHidden }), setFlags: (r, u) => { roofHidden = r; upperHidden = u; syncChips(); } };
