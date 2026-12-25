// Procedural PBR textures drawn on canvases: a colour map plus a normal map built from a height map,
// so joints, grain and pores catch the light. No image files needed and every texture tiles cleanly.
// All textures are laid out in metres: materials set repeat = 1 / size (see builder.js worldUV).
import * as THREE from 'three';

const cache = new Map();
let maxAniso = 4;
export function setAniso(a) { maxAniso = a; }

// deterministic random so the house looks the same on every visit
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function hashStr(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }

function canvas(size) { const c = document.createElement('canvas'); c.width = c.height = size; return c; }

/** Normal map (tangent space) from a grey height canvas, wrapping at the edges so it tiles. */
function normalFromHeight(hc, strength) {
  const s = hc.width, src = hc.getContext('2d').getImageData(0, 0, s, s).data;
  const out = canvas(s), og = out.getContext('2d'), img = og.createImageData(s, s), d = img.data;
  const H = (x, y) => src[(((y + s) % s) * s + ((x + s) % s)) * 4] / 255;
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const dx = (H(x + 1, y - 1) + 2 * H(x + 1, y) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x - 1, y) + H(x - 1, y + 1));
    const dy = (H(x - 1, y + 1) + 2 * H(x, y + 1) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x, y - 1) + H(x + 1, y - 1));
    let nx = -dx * strength, ny = dy * strength, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const i = (y * s + x) * 4; d[i] = (nx * 0.5 + 0.5) * 255; d[i + 1] = (ny * 0.5 + 0.5) * 255; d[i + 2] = (nz * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  og.putImageData(img, 0, 0); return out;
}

function grain(g, s, amt, R, mono = true) {
  const img = g.getImageData(0, 0, s, s), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (R() - 0.5) * amt;
    if (mono) { d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    else { d[i] += n; d[i + 1] += (R() - 0.5) * amt; d[i + 2] += (R() - 0.5) * amt; }
  }
  g.putImageData(img, 0, 0);
}
/** Soft cloudy variation (low-frequency), drawn with big blurred blobs. */
function clouds(g, s, R, color, n = 40, alpha = 0.08) {
  for (let i = 0; i < n; i++) {
    const x = R() * s, y = R() * s, r = s * (0.08 + R() * 0.25);
    for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) {
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      gr.addColorStop(0, color.replace('A', alpha * (0.4 + R()))); gr.addColorStop(1, color.replace('A', 0));
      g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
}

/**
 * Builds { map, normalMap } once per key. draw(g, h, s, R) paints colour on g and height (grey) on h.
 * `size` is the texture's extent in metres; the returned textures carry repeat = 1/size.
 */
function make(key, px, metres, draw, strength = 2) {
  if (cache.has(key)) return cache.get(key);
  const R = rng(hashStr(key));
  const c = canvas(px), hc = canvas(px);
  const g = c.getContext('2d'), h = hc.getContext('2d');
  h.fillStyle = '#808080'; h.fillRect(0, 0, px, px);
  draw(g, h, px, R);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const normalMap = new THREE.CanvasTexture(normalFromHeight(hc, strength));
  for (const t of [map, normalMap]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso; t.repeat.set(1 / metres, 1 / metres); }
  const set = { map, normalMap, metres };
  cache.set(key, set); return set;
}

/** Rectangular units (tiles, panels, bricks) with recessed joints. */
function units(g, h, s, R, { cols, rows, joint, offset = 0, base, vary, bevel = 2, veins = 0, pores = 0 }) {
  const cw = s / cols, rh = s / rows;
  g.fillStyle = base.joint; g.fillRect(0, 0, s, s);
  h.fillStyle = '#3a3a3a'; h.fillRect(0, 0, s, s);
  for (let r = 0; r < rows; r++) for (let c = -1; c <= cols; c++) {
    const x = c * cw + (r % 2) * offset * cw, y = r * rh;
    const v = (R() - 0.5) * vary;
    const [cr, cg, cb] = base.rgb;
    const x0 = x + joint / 2, y0 = y + joint / 2, w = cw - joint, hh = rh - joint;
    const gr = g.createLinearGradient(x0, y0, x0 + w, y0 + hh);
    gr.addColorStop(0, `rgb(${cr + v + 4},${cg + v + 3},${cb + v})`); gr.addColorStop(1, `rgb(${cr + v - 5},${cg + v - 6},${cb + v - 8})`);
    g.fillStyle = gr; g.fillRect(x0, y0, w, hh);
    // flat face with a slightly rounded edge in the height map
    for (let k = bevel; k >= 0; k--) { const t = 0.82 - k * 0.12; h.fillStyle = `rgb(${t * 255},${t * 255},${t * 255})`; h.fillRect(x0 + k, y0 + k, w - 2 * k, hh - 2 * k); }
    g.save(); g.beginPath(); g.rect(x0, y0, w, hh); g.clip();
    for (let k = 0; k < veins; k++) {
      g.strokeStyle = `rgba(${cr - 60},${cg - 60},${cb - 50},${0.06 + R() * 0.1})`; g.lineWidth = 0.6 + R() * 1.6;
      let px = x0 + R() * w, py = y0; g.beginPath(); g.moveTo(px, py);
      while (py < y0 + hh) { px += (R() - 0.5) * cw * 0.12; py += hh / 12; g.lineTo(px, py); } g.stroke();
    }
    for (let k = 0; k < pores; k++) { // travertine pores
      const px = x0 + R() * w, py = y0 + R() * hh, pw = 1 + R() * 5, ph = 0.6 + R() * 1.4;
      g.fillStyle = `rgba(${cr - 70},${cg - 70},${cb - 75},${0.25 + R() * 0.3})`; g.fillRect(px, py, pw, ph);
      h.fillStyle = 'rgba(40,40,40,.8)'; h.fillRect(px, py, pw, ph);
    }
    g.restore();
  }
}

export const tex = {
  // 60x60 cm polished porcelain; the texture covers 1.2 m (2x2 tiles)
  tiles: () => make('tiles', 1024, 1.2, (g, h, s, R) => {
    units(g, h, s, R, { cols: 2, rows: 2, joint: 3, base: { rgb: [226, 220, 208], joint: '#b9b2a6' }, vary: 8, veins: 10, bevel: 1 });
    clouds(g, s, R, 'rgba(160,150,135,A)', 30, 0.05);
  }, 3),
  // oak planks, 2 m of floor
  wood: () => make('wood', 1024, 2, (g, h, s, R) => {
    const rows = 10, rh = s / rows;
    h.fillStyle = '#2e2e2e'; h.fillRect(0, 0, s, s);
    for (let r = 0; r < rows; r++) {
      let x = -R() * s * 0.5;
      while (x < s) {
        const L = s * (0.35 + R() * 0.4); const v = (R() - 0.5) * 30;
        const y0 = r * rh + 1;
        g.fillStyle = `rgb(${168 + v},${124 + v * 0.8},${84 + v * 0.6})`; g.fillRect(x, y0, L - 2, rh - 2);
        for (let k = 0; k < 16; k++) { // grain lines
          const y = y0 + R() * (rh - 2); g.strokeStyle = `rgba(${70 + R() * 30},${40 + R() * 20},${15},${0.08 + R() * 0.18})`; g.lineWidth = 0.5 + R() * 1.5;
          g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + L * 0.3, y + (R() - .5) * 6, x + L * 0.7, y + (R() - .5) * 6, x + L, y + (R() - .5) * 3); g.stroke();
        }
        if (R() < 0.35) { const kx = x + R() * L, ky = y0 + R() * rh; g.fillStyle = 'rgba(80,45,20,.35)'; g.beginPath(); g.ellipse(kx, ky, 6 + R() * 6, 3, 0, 0, 7); g.fill(); }
        h.fillStyle = '#d0d0d0'; h.fillRect(x + 1, y0, L - 4, rh - 3);
        x += L;
      }
    }
    grain(g, s, 6, R);
  }, 2.5),
  // fine interior paint over plaster, 2 m
  plaster: () => make('plaster', 512, 2, (g, h, s, R) => {
    g.fillStyle = '#f3efe8'; g.fillRect(0, 0, s, s);
    clouds(g, s, R, 'rgba(200,190,175,A)', 30, 0.06);
    h.fillStyle = '#808080'; h.fillRect(0, 0, s, s);
    clouds(h, s, R, 'rgba(255,255,255,A)', 60, 0.08); clouds(h, s, R, 'rgba(0,0,0,A)', 60, 0.08);
    grain(h, s, 22, R); grain(g, s, 4, R);
  }, 0.8),
  // travertine facade panels 120x60 cm, staggered; tinted by the facade colour; texture covers 2.4 m
  facade: () => make('facade', 1024, 2.4, (g, h, s, R) => {
    units(g, h, s, R, { cols: 2, rows: 4, joint: 4, offset: 0.5, base: { rgb: [246, 242, 234], joint: '#8f877a' }, vary: 14, pores: 160, bevel: 2 });
    clouds(g, s, R, 'rgba(190,175,150,A)', 40, 0.06);
    grain(g, s, 5, R);
  }, 2.5),
  grass: () => make('grass', 1024, 4, (g, h, s, R) => {
    g.fillStyle = '#4f7d33'; g.fillRect(0, 0, s, s);
    clouds(g, s, R, 'rgba(120,150,60,A)', 40, 0.25); clouds(g, s, R, 'rgba(40,70,25,A)', 40, 0.25);
    for (let i = 0; i < 40000; i++) {
      const v = R(), x = R() * s, y = R() * s, l = 3 + R() * 6;
      g.strokeStyle = `rgba(${55 + v * 70},${95 + v * 80},${25 + v * 35},.75)`; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - .5) * 3, y - l); g.stroke();
      h.fillStyle = `rgba(255,255,255,${0.2 * v})`; h.fillRect(x, y - l, 1, l);
    }
  }, 2),
  asphalt: () => make('asphalt', 512, 3, (g, h, s, R) => {
    g.fillStyle = '#3a3c3f'; g.fillRect(0, 0, s, s);
    clouds(g, s, R, 'rgba(20,20,22,A)', 30, 0.2);
    for (let i = 0; i < 30000; i++) { const v = 35 + R() * 70, x = R() * s, y = R() * s; g.fillStyle = `rgb(${v},${v},${v + 3})`; g.fillRect(x, y, 1.5, 1.5); h.fillStyle = `rgb(${v * 2},${v * 2},${v * 2})`; h.fillRect(x, y, 1.5, 1.5); }
  }, 1.5),
  // interlock pavers in the yard, 1.6 m
  pavers: () => make('pavers', 1024, 1.6, (g, h, s, R) => {
    units(g, h, s, R, { cols: 8, rows: 16, joint: 5, offset: 0.5, base: { rgb: [178, 170, 158], joint: '#6f685f' }, vary: 26, bevel: 3 });
    grain(g, s, 14, R);
  }, 3),
  // Iraqi yellow brick (fence), 1.2 m
  brick: () => make('brick', 1024, 1.2, (g, h, s, R) => {
    units(g, h, s, R, { cols: 5, rows: 16, joint: 6, offset: 0.5, base: { rgb: [214, 188, 140], joint: '#a89b84' }, vary: 30, bevel: 2 });
    grain(g, s, 18, R);
  }, 3),
  marble: () => make('marble', 1024, 1.2, (g, h, s, R) => {
    g.fillStyle = '#efece6'; g.fillRect(0, 0, s, s);
    clouds(g, s, R, 'rgba(180,175,170,A)', 30, 0.08);
    for (let k = 0; k < 26; k++) {
      g.strokeStyle = `rgba(110,110,120,${0.08 + R() * 0.2})`; g.lineWidth = 0.5 + R() * 2.5;
      let x = R() * s, y = 0; g.beginPath(); g.moveTo(x, y); while (y < s) { x += (R() - .5) * 40; y += 18; g.lineTo(x, y); } g.stroke();
    }
    grain(g, s, 4, R);
  }, 0.3),
  concrete: () => make('concrete', 512, 3, (g, h, s, R) => {
    g.fillStyle = '#cfcac0'; g.fillRect(0, 0, s, s);
    clouds(g, s, R, 'rgba(120,115,105,A)', 40, 0.1);
    grain(g, s, 16, R); grain(h, s, 40, R);
  }, 1.2),
  fabric: (color) => make('fabric' + color, 256, 0.4, (g, h, s, R) => {
    g.fillStyle = color; g.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 2) { g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(0, y, s, 1); h.fillStyle = 'rgba(255,255,255,.35)'; h.fillRect(0, y, s, 1); }
    for (let x = 0; x < s; x += 2) { g.fillStyle = 'rgba(0,0,0,.04)'; g.fillRect(x, 0, 1, s); }
    grain(g, s, 14, R);
  }, 1.5),
};

export function label(text, opts = {}) {
  const c = document.createElement('canvas'); const g = c.getContext('2d');
  const fs = opts.size || 64; g.font = `800 ${fs}px Tajawal, sans-serif`;
  const w = Math.ceil(g.measureText(text).width) + fs; c.width = w; c.height = fs * 1.6;
  g.font = `800 ${fs}px Tajawal, sans-serif`; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (opts.bg) { g.fillStyle = opts.bg; g.beginPath(); g.roundRect(0, 0, c.width, c.height, fs * 0.5); g.fill(); }
  g.fillStyle = opts.color || '#fff'; g.fillText(text, c.width / 2, c.height / 2 + fs * 0.05);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return { tex: t, aspect: c.width / c.height };
}
