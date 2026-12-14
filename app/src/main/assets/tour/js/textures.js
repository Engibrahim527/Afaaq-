// Procedural textures drawn on canvases: no image files needed and they tile cleanly.
import * as THREE from 'three';

const cache = new Map();
let maxAniso = 4;
export function setAniso(a) { maxAniso = a; }

function make(key, size, draw, repeat = 1) {
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
  cache.set(key, t); return t;
}

function noise(g, s, amt, alpha = 0.06) {
  const img = g.getImageData(0, 0, s, s), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * amt; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(img, 0, 0);
  void alpha;
}

export const tex = {
  tiles: () => make('tiles', 512, (g, s) => { // 60x60 porcelain, 2 tiles per texture
    g.fillStyle = '#d9d2c5'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const v = 214 + Math.random() * 16;
      const gr = g.createLinearGradient(i * s / 2, j * s / 2, (i + 1) * s / 2, (j + 1) * s / 2);
      gr.addColorStop(0, `rgb(${v + 8},${v + 3},${v - 8})`); gr.addColorStop(1, `rgb(${v - 4},${v - 8},${v - 18})`);
      g.fillStyle = gr; g.fillRect(i * s / 2 + 2, j * s / 2 + 2, s / 2 - 4, s / 2 - 4);
      g.strokeStyle = 'rgba(150,140,125,.25)'; g.lineWidth = 1.5;
      for (let k = 0; k < 4; k++) { g.beginPath(); const x = i * s / 2 + Math.random() * s / 2, y = j * s / 2 + Math.random() * s / 2; g.moveTo(x, y); g.bezierCurveTo(x + 40, y + 10, x + 60, y + 50, x + 120, y + 40); g.stroke(); }
    }
    noise(g, s, 10);
  }),
  wood: () => make('wood', 512, (g, s) => {
    const h = s / 8;
    for (let r = 0; r < 8; r++) {
      let x = -Math.random() * s * 0.6;
      while (x < s) {
        const L = s * (0.45 + Math.random() * 0.4); const v = 120 + Math.random() * 40;
        g.fillStyle = `rgb(${v + 40},${v},${v - 45})`; g.fillRect(x, r * h, L, h);
        g.strokeStyle = 'rgba(60,35,15,.25)';
        for (let k = 0; k < 6; k++) { g.beginPath(); const y = r * h + Math.random() * h; g.moveTo(x, y); g.quadraticCurveTo(x + L / 2, y + (Math.random() - .5) * 8, x + L, y); g.stroke(); }
        g.strokeStyle = 'rgba(40,20,5,.6)'; g.strokeRect(x, r * h, L, h); x += L;
      }
    }
    noise(g, s, 12);
  }),
  plaster: () => make('plaster', 256, (g, s) => { g.fillStyle = '#f1ede6'; g.fillRect(0, 0, s, s); noise(g, s, 7); }),
  facade: () => make('facade', 256, (g, s) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s); noise(g, s, 14); }),
  grass: () => make('grass', 512, (g, s) => {
    g.fillStyle = '#5a8a3a'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 9000; i++) { const v = Math.random(); g.fillStyle = `rgba(${60 + v * 60},${110 + v * 70},${30 + v * 30},.7)`; g.fillRect(Math.random() * s, Math.random() * s, 1.5, 4); }
  }),
  asphalt: () => make('asphalt', 512, (g, s) => {
    g.fillStyle = '#3b3d40'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 14000; i++) { const v = 40 + Math.random() * 50; g.fillStyle = `rgb(${v},${v},${v + 2})`; g.fillRect(Math.random() * s, Math.random() * s, 2, 2); }
  }),
  pavers: () => make('pavers', 512, (g, s) => { // interlock in the yard
    g.fillStyle = '#9b9286'; g.fillRect(0, 0, s, s);
    const bw = s / 4, bh = s / 8;
    for (let r = 0; r < 8; r++) for (let c = -1; c < 5; c++) {
      const v = 175 + Math.random() * 30, x = c * bw + (r % 2) * bw / 2;
      g.fillStyle = `rgb(${v},${v - 8},${v - 20})`; g.fillRect(x + 3, r * bh + 3, bw - 6, bh - 6);
    }
    noise(g, s, 12);
  }),
  brick: () => make('brick', 512, (g, s) => { // Iraqi yellow brick
    g.fillStyle = '#b9a98a'; g.fillRect(0, 0, s, s);
    const bw = s / 4, bh = s / 10;
    for (let r = 0; r < 10; r++) for (let c = -1; c < 5; c++) {
      const v = 200 + Math.random() * 25, x = c * bw + (r % 2) * bw / 2;
      g.fillStyle = `rgb(${v},${v - 22},${v - 70})`; g.fillRect(x + 2, r * bh + 2, bw - 4, bh - 4);
    }
    noise(g, s, 16);
  }),
  marble: () => make('marble', 512, (g, s) => {
    g.fillStyle = '#efece6'; g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(120,120,130,.25)';
    for (let k = 0; k < 30; k++) { g.lineWidth = Math.random() * 2; g.beginPath(); let x = Math.random() * s, y = 0; g.moveTo(x, y); while (y < s) { x += (Math.random() - .5) * 30; y += 20; g.lineTo(x, y); } g.stroke(); }
    noise(g, s, 6);
  }),
  fabric: (color) => make('fabric' + color, 128, (g, s) => { g.fillStyle = color; g.fillRect(0, 0, s, s); noise(g, s, 18); }),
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
