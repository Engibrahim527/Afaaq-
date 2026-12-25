// Simple but believable furniture built from primitives, placed at each room label.
import * as THREE from 'three';
import { tex } from './textures.js';

const M = {};
const P = s => ({ map: s.map, normalMap: s.normalMap });
function mats() {
  if (M.ready) return M;
  const std = (o) => new THREE.MeshStandardMaterial(o);
  Object.assign(M, {
    ready: true,
    sofa: std({ ...P(tex.fabric('#8d8577')), roughness: 0.95 }),
    sofa2: std({ ...P(tex.fabric('#2f4f56')), roughness: 0.95 }),
    cushion: std({ ...P(tex.fabric('#d8c9a8')), roughness: 0.9 }),
    wood: std({ ...P(tex.wood()), roughness: 0.6 }),
    dark: std({ color: 0x2b2b2d, roughness: 0.4, metalness: 0.3 }),
    white: std({ color: 0xf4f4f2, roughness: 0.35 }),
    ceramic: std({ color: 0xffffff, roughness: 0.15 }),
    steel: std({ color: 0xc9ccd0, roughness: 0.25, metalness: 0.9 }),
    counter: std({ ...P(tex.marble()), roughness: 0.2 }),
    cabinet: std({ color: 0xe9e4da, roughness: 0.5 }),
    bed: std({ ...P(tex.fabric('#f2efe8')), roughness: 0.95 }),
    blanket: std({ ...P(tex.fabric('#6f8f8a')), roughness: 0.95 }),
    rug: std({ ...P(tex.fabric('#9b7b62')), roughness: 1 }),
    screen: std({ color: 0x050607, roughness: 0.1, metalness: 0.5 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x99bbcc, roughness: 0.05, transmission: 0.6, transparent: true, opacity: 0.35 }),
    leaf: std({ color: 0x3f7a35, roughness: 0.9 }),
    trunk: std({ color: 0x6b4a2f, roughness: 0.9 }),
    carBody: std({ color: 0xe8e8ea, roughness: 0.2, metalness: 0.6 }),
    tyre: std({ color: 0x111111, roughness: 0.8 }),
    plant: std({ color: 0x4f8f3f, roughness: 0.8 }),
    pot: std({ color: 0xd9cbb5, roughness: 0.6 }),
  });
  return M;
}

function box(g, w, h, d, m, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y + h / 2, z); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); return mesh;
}
function cyl(g, r, h, m, x, y, z, seg = 20) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m);
  mesh.position.set(x, y + h / 2, z); mesh.castShadow = true; g.add(mesh); return mesh;
}

function sofa(g, w, m, x, z, ry = 0) {
  const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = ry;
  box(s, w, 0.42, 0.9, m, 0, 0, 0); box(s, w, 0.45, 0.2, m, 0, 0.42, -0.35);
  box(s, 0.18, 0.25, 0.9, m, -w / 2 + 0.09, 0.42, 0); box(s, 0.18, 0.25, 0.9, m, w / 2 - 0.09, 0.42, 0);
  for (let i = 0; i < Math.max(1, Math.round(w / 0.8)); i++) box(s, 0.4, 0.35, 0.12, M.cushion, -w / 2 + 0.45 + i * 0.8, 0.45, -0.2);
  g.add(s); return s;
}
function plant(g, x, z) { cyl(g, 0.18, 0.4, M.pot, x, 0, z); const l = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 10), M.plant); l.position.set(x, 0.75, z); l.castShadow = true; g.add(l); }
function tv(g, x, z, ry) {
  const t = new THREE.Group(); t.position.set(x, 0, z); t.rotation.y = ry;
  box(t, 2.0, 0.45, 0.4, M.wood, 0, 0, 0); box(t, 1.5, 0.85, 0.06, M.screen, 0, 1.0, 0.05); g.add(t);
}

export function buildFurniture(room, height) {
  mats();
  const g = new THREE.Group();
  const ry = THREE.MathUtils.degToRad(room.rot || 0);
  g.rotation.y = ry;
  switch (room.kind) {
    case 'living': {
      sofa(g, 2.4, M.sofa, 0, -1.0, 0);
      sofa(g, 1.7, M.sofa, -1.55, 0.2, Math.PI / 2);
      box(g, 1.1, 0.4, 0.6, M.wood, 0, 0, 0.1);
      box(g, 2.6, 0.01, 1.8, M.rug, 0, 0, 0);
      tv(g, 0, 1.6, Math.PI); plant(g, 1.4, -1.1);
      break;
    }
    case 'guest': {
      sofa(g, 3.0, M.sofa2, 0, -2.4, 0);
      sofa(g, 2.2, M.sofa2, -1.6, -0.4, Math.PI / 2);
      sofa(g, 2.2, M.sofa2, 1.6, -0.4, -Math.PI / 2);
      box(g, 1.2, 0.38, 0.7, M.wood, 0, 0, -0.9); box(g, 3.0, 0.01, 2.6, M.rug, 0, 0, -0.9);
      plant(g, -1.6, -2.4); plant(g, 1.6, -2.4);
      break;
    }
    case 'bed': {
      box(g, 1.8, 0.45, 2.1, M.wood, 0, 0, -0.4);
      box(g, 1.7, 0.2, 2.0, M.bed, 0, 0.45, -0.4);
      box(g, 1.72, 0.08, 1.3, M.blanket, 0, 0.62, -0.05);
      box(g, 1.9, 1.1, 0.1, M.wood, 0, 0, -1.48);
      box(g, 0.5, 0.15, 0.35, M.bed, -0.45, 0.65, -1.2); box(g, 0.5, 0.15, 0.35, M.bed, 0.45, 0.65, -1.2);
      box(g, 0.45, 0.5, 0.4, M.cabinet, -1.2, 0, -1.25); box(g, 0.45, 0.5, 0.4, M.cabinet, 1.2, 0, -1.25);
      box(g, 2.0, 0.01, 1.4, M.rug, 0, 0, 0.9);
      break;
    }
    case 'kitchen': {
      box(g, 2.6, 0.88, 0.6, M.cabinet, 0, 0, -1.0); box(g, 2.62, 0.04, 0.62, M.counter, 0, 0.88, -1.0);
      box(g, 0.6, 0.88, 1.6, M.cabinet, -1.0, 0, 0.1); box(g, 0.62, 0.04, 1.62, M.counter, -1.0, 0.88, 0.1);
      box(g, 2.6, 0.7, 0.35, M.cabinet, 0, 1.5, -1.12);
      box(g, 0.7, 1.85, 0.65, M.steel, 1.0, 0, 0.6);
      box(g, 0.6, 0.02, 0.4, M.steel, 0.3, 0.92, -1.0);
      box(g, 0.6, 0.03, 0.5, M.dark, -0.6, 0.92, -1.0);
      break;
    }
    case 'bath': {
      box(g, 0.4, 0.42, 0.65, M.ceramic, -0.35, 0, -0.3);
      box(g, 0.45, 0.35, 0.18, M.ceramic, -0.35, 0.42, -0.58);
      box(g, 0.55, 0.15, 0.45, M.ceramic, 0.4, 0.75, -0.45); cyl(g, 0.08, 0.75, M.ceramic, 0.4, 0, -0.45, 12);
      box(g, 0.5, 0.7, 0.02, M.glass, 0.4, 1.1, -0.66);
      break;
    }
    case 'dining': {
      box(g, 1.8, 0.05, 0.95, M.wood, 0, 0.73, 0);
      [[-0.75, -0.4], [0.75, -0.4], [-0.75, 0.4], [0.75, 0.4]].forEach(([x, z]) => box(g, 0.06, 0.73, 0.06, M.dark, x, 0, z));
      for (let i = -1; i <= 1; i++) for (const sz of [-0.75, 0.75]) { box(g, 0.45, 0.45, 0.45, M.sofa, i * 0.6, 0, sz); box(g, 0.45, 0.5, 0.06, M.sofa, i * 0.6, 0.45, sz + Math.sign(sz) * 0.2); }
      break;
    }
    case 'garage': {
      const c = new THREE.Group(); g.add(c); c.rotation.y = Math.PI / 2;
      box(c, 4.4, 0.6, 1.8, M.carBody, 0, 0.3, 0);
      box(c, 2.4, 0.55, 1.6, M.carBody, -0.2, 0.9, 0);
      box(c, 2.3, 0.5, 1.62, M.glass, -0.2, 0.92, 0);
      for (const [x, z] of [[-1.4, 0.85], [1.4, 0.85], [-1.4, -0.85], [1.4, -0.85]]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.25, 20), M.tyre); w.rotation.x = Math.PI / 2; w.position.set(x, 0.33, z); w.castShadow = true; c.add(w);
      }
      break;
    }
    case 'garden': { plant(g, 0, 0); break; }
    default: break;
  }
  void height;
  return g;
}

export function tree(x, z, s = 1) {
  mats();
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s);
  cyl(g, 0.15, 2.2, M.trunk, 0, 0, 0, 8);
  for (const [dx, dy, dz, r] of [[0, 3.0, 0, 1.3], [0.6, 2.6, 0.3, 0.9], [-0.5, 2.7, -0.3, 0.9], [0.1, 3.7, 0.1, 0.8]]) {
    const l = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), M.leaf); l.position.set(dx, dy, dz); l.castShadow = true; g.add(l);
  }
  return g;
}
