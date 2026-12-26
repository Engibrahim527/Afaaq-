// CAD-style animated structural sections (SVG). Units: mm. All values match the 3D model.
const NS = 'http://www.w3.org/2000/svg';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const k = (t, a, b) => clamp((t - a) / (b - a));
const outBack = x => { const c = 1.7, d = c + 1; return x <= 0 ? 0 : 1 + d * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

const C = { conc: '#334a61', concH: '#9db3c9', soil: '#5a3d26', soilH: '#b08458', lean: '#3a4350', wood: '#7a5530', bar: '#ff8a3d', tie: '#ffcf4a', dim: '#e9f2fb', ok: '#3ddc84', bad: '#ff5a4f', txt: '#ffffff', mut: '#9fb6cc' };

function el(tag, attrs, parent) { const e = document.createElementNS(NS, tag); for (const a in attrs) e.setAttribute(a, attrs[a]); if (parent) parent.appendChild(e); return e; }

let UID = 0;
function defs(svg) {
  const u = svg.dataset.u;
  const d = el('defs', {}, svg);
  const p1 = el('pattern', { id: u + 'hConc', width: 26, height: 26, patternUnits: 'userSpaceOnUse' }, d);
  el('rect', { width: 26, height: 26, fill: C.conc }, p1);
  el('path', { d: 'M4 6 l5 -3 l1 5 z M16 18 l4 -4 l2 5 z', fill: 'none', stroke: C.concH, 'stroke-width': 1.3, opacity: .8 }, p1);
  el('circle', { cx: 18, cy: 6, r: 1.3, fill: C.concH }, p1); el('circle', { cx: 7, cy: 19, r: 1.1, fill: C.concH }, p1); el('circle', { cx: 22, cy: 23, r: 0.9, fill: C.concH }, p1);
  const p2 = el('pattern', { id: u + 'hSoil', width: 18, height: 18, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, d);
  el('rect', { width: 18, height: 18, fill: C.soil }, p2); el('line', { x1: 0, y1: 0, x2: 0, y2: 18, stroke: C.soilH, 'stroke-width': 2 }, p2);
  const p3 = el('pattern', { id: u + 'hLean', width: 14, height: 14, patternUnits: 'userSpaceOnUse' }, d);
  el('rect', { width: 14, height: 14, fill: C.lean }, p3); el('circle', { cx: 4, cy: 4, r: 1.2, fill: '#8d96a3' }, p3); el('circle', { cx: 11, cy: 10, r: 1, fill: '#8d96a3' }, p3);
  const p4 = el('pattern', { id: u + 'hWood', width: 40, height: 10, patternUnits: 'userSpaceOnUse' }, d);
  el('rect', { width: 40, height: 10, fill: C.wood }, p4); el('path', { d: 'M0 5 q10 -3 20 0 t20 0', stroke: '#b98a55', fill: 'none', 'stroke-width': 1.2 }, p4);
  const m = el('marker', { id: u + 'arw', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, d);
  el('path', { d: 'M0 0 L10 5 L0 10 z', fill: C.dim }, m);
  const m2 = el('marker', { id: u + 'arwR', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, d);
  el('path', { d: 'M0 0 L10 5 L0 10 z', fill: C.bad }, m2);
}

// A drawing context maps mm -> px with origin (ox,oy) and scale s (y up)
class Dwg {
  constructor(svg, ox, oy, s) { this.u = svg.dataset.u; this.g = el('g', {}, svg); this.ox = ox; this.oy = oy; this.s = s; this.items = []; }
  X(x) { return this.ox + x * this.s; } Y(y) { return this.oy - y * this.s; }
  push(e, a, kind, dur = 0.6) { e.dataset.a = a; e.dataset.k = kind; e.dataset.d = dur; this.items.push(e); return e; }
  rect(x0, y0, x1, y1, fill, a, stroke = '#cfe3f5') {
    fill = fill.replace('url(#', 'url(#' + this.u);
    const e = el('rect', { x: this.X(x0), y: this.Y(y1), width: (x1 - x0) * this.s, height: (y1 - y0) * this.s, fill, stroke, 'stroke-width': 2.5 }, this.g); return this.push(e, a, 'fade', 0.5);
  }
  path(pts, a, stroke, w, opts = {}) {
    if (opts.attrs && opts.attrs['marker-end']) opts.attrs['marker-end'] = opts.attrs['marker-end'].replace('url(#', 'url(#' + this.u);
    const d = pts.map((p, i) => (i ? 'L' : 'M') + this.X(p[0]).toFixed(1) + ' ' + this.Y(p[1]).toFixed(1)).join(' ') + (opts.close ? ' Z' : '');
    const e = el('path', { d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', pathLength: 1, 'stroke-dasharray': 1, ...(opts.attrs || {}) }, this.g); return this.push(e, a, 'draw', opts.dur || 0.7);
  }
  rrect(cx, cy, hw, hh, r, a, stroke, w, hook) { // closed tie with 135° hooks at top-left corner
    const P = []; const seg = (x, y) => P.push([x, y]);
    const arc = (cx2, cy2, a0, a1) => { for (let i = 0; i <= 6; i++) { const t = a0 + (a1 - a0) * i / 6; seg(cx2 + r * Math.cos(t), cy2 + r * Math.sin(t)); } };
    const L = cx - hw, R = cx + hw, B = cy - hh, T = cy + hh;
    if (hook) seg(L + hook * 0.707 + r * 0.3, T - hook * 0.707 - r * 0.3);
    arc(L + r, T - r, Math.PI * 0.75, Math.PI); arc(L + r, B + r, Math.PI, Math.PI * 1.5); arc(R - r, B + r, Math.PI * 1.5, Math.PI * 2); arc(R - r, T - r, 0, Math.PI * 0.5); arc(L + r, T - r, Math.PI * 0.5, Math.PI * 0.78);
    if (hook) seg(L + r * 0.6 + hook * 0.707, T - r * 0.1 - hook * 0.707);
    return this.path(P, a, stroke, w, { dur: 0.9 });
  }
  bar(x, y, r, a, color = C.bar) { const rr = Math.max(5, r * this.s); const e = el('circle', { cx: this.X(x), cy: this.Y(y), r: rr, fill: color, stroke: '#2a1408', 'stroke-width': 2 }, this.g); e.dataset.cx = this.X(x); e.dataset.cy = this.Y(y); return this.push(e, a, 'pop', 0.35); }
  dim(x0, y0, x1, y1, off, label, a, opts = {}) { // dimension line offset perpendicular
    const vert = Math.abs(x1 - x0) < 1e-6; const g = el('g', {}, this.g);
    const ax = vert ? this.X(x0) + off : this.X(x0), ay = vert ? this.Y(y0) : this.Y(y0) + off, bx = vert ? this.X(x1) + off : this.X(x1), by = vert ? this.Y(y1) : this.Y(y1) + off;
    el('line', { x1: this.X(x0), y1: this.Y(y0), x2: ax + (vert ? Math.sign(off) * 8 : 0), y2: ay + (vert ? 0 : Math.sign(off) * 8), stroke: C.dim, 'stroke-width': 1.2, opacity: .6 }, g);
    el('line', { x1: this.X(x1), y1: this.Y(y1), x2: bx + (vert ? Math.sign(off) * 8 : 0), y2: by + (vert ? 0 : Math.sign(off) * 8), stroke: C.dim, 'stroke-width': 1.2, opacity: .6 }, g);
    el('line', { x1: ax, y1: ay, x2: bx, y2: by, stroke: C.dim, 'stroke-width': 2, 'marker-start': `url(#${this.u}arw)`, 'marker-end': `url(#${this.u}arw)` }, g);
    const tx = (opts.lx !== undefined ? this.X(opts.lx) : (ax + bx) / 2) + (vert ? Math.sign(off) * (opts.tOff || 34) : 0), ty = (ay + by) / 2 + (vert ? 10 : (off < 0 ? -12 : 34));
    const t = el('text', { x: tx, y: ty, fill: opts.color || C.dim, 'font-size': opts.fs || 28, 'font-weight': 800, 'text-anchor': 'middle', 'font-family': 'Taj' }, g); t.textContent = label;
    return this.push(g, a, 'fade', 0.4);
  }
  text(x, y, s, a, o = {}) {
    const t = el('text', { x: o.px ? x : this.X(x), y: o.px ? y : this.Y(y), fill: o.color || C.txt, 'font-size': o.fs || 30, 'font-weight': 800, 'text-anchor': o.anchor || 'middle', 'font-family': 'Taj', 'paint-order': 'stroke', stroke: '#06111c', 'stroke-width': 6 }, this.g); t.textContent = s; return this.push(t, a, 'fade', 0.35);
  }
  leader(x, y, tx, ty, s, a, color = C.tie, o = {}) { // from point (mm) to text (px)
    const g = el('g', {}, this.g); const px = this.X(x), py = this.Y(y);
    el('path', { d: `M${px} ${py} L${tx} ${ty} L${tx + (o.left ? -18 : 18)} ${ty}`, stroke: color, 'stroke-width': 2.5, fill: 'none' }, g);
    el('circle', { cx: px, cy: py, r: 5, fill: color }, g);
    const fsz = o.fs || 30, half = s.length * fsz * 0.27; const t = el('text', { x: tx + (o.left ? -26 - half : 26 + half), y: ty + 10, fill: '#fff', 'font-size': fsz, 'font-weight': 800, 'text-anchor': 'middle', 'font-family': 'Taj', 'paint-order': 'stroke', stroke: '#06111c', 'stroke-width': 6 }, g);
    t.textContent = s; return this.push(g, a, 'fade', 0.4);
  }
}

function zig(d, x0, x1, y, a) { const P = []; const n = 6; for (let i = 0; i <= n; i++) P.push([x0 + (x1 - x0) * i / n, y + (i % 2 ? 25 : -25)]); return d.path(P, a, '#cfe3f5', 2.5); }

// ---------------- drawings ----------------
function footing(svg) {
  const d = new Dwg(svg, 450, 420, 0.37);
  d.rect(-1050, -330, 1050, 0, 'url(#hSoil)', 0.0, 'none');
  d.rect(-950, 0, 950, 100, 'url(#hLean)', 0.25);
  d.rect(-800, 100, 800, 600, 'url(#hConc)', 0.45);
  d.rect(-150, 600, 150, 960, 'url(#hConc)', 0.6); zig(d, -190, 190, 960, 0.7);
  const yb = 100 + 75 + 8;
  d.path([[-725, yb + 200], [-725, yb], [725, yb], [725, yb + 200]], 0.9, C.bar, 6.5);
  for (let i = 0; i < 10; i++) d.bar(-675 + i * 150, yb + 16, 8, 1.1 + i * 0.05);
  for (const s of [-1, 1]) d.path([[s * 369, 215], [s * 89, 215], [s * 89, 960]], 1.4, C.bar, 8);
  for (const y of [300, 500, 680, 780, 880]) d.path([[-106, y], [106, y]], 1.6, C.tie, 4.5);
  d.dim(800, 100, 800, 175, 52, '75', 2.0, { color: C.ok, fs: 30 });
  d.dim(-800, 100, -800, 600, -50, '500', 2.2);
  d.dim(-800, 100, 800, 100, 0, '', 99); // placeholder (unused)
  d.dim(-950, -330, 950, -330, 0, '', 99);
  d.dim(-800, 600, 800, 600, -36, '1600', 2.3, { fs: 26, lx: -480 });
  d.dim(950, 0, 950, 100, 52, '100', 2.4);
  d.leader(-300, yb, 120, 540, 'Ø16 @ 150 بالاتجاهين', 2.6, C.bar);
  d.leader(600, 50, 700, 540, 'صبة نظافة', 2.8, '#b9c2cc');
  d.leader(800, 140, 900, 175, 'غطاء ٧٫٥ سم', 3.0, C.ok, { left: true });
  d.text(-850, -200, 'تربة', 3.1, { color: '#f1d2ad', fs: 30 });
  return d;
}

function column(svg) {
  const d = new Dwg(svg, 240, 290, 1.1);
  d.rect(-150, -150, 150, 150, 'url(#hConc)', 0.0);
  d.rrect(0, 0, 105, 105, 22, 0.35, C.tie, 6, 80);
  const b = 89; [[b, b], [-b, b], [b, -b], [-b, -b], [0, b], [0, -b], [b, 0], [-b, 0]].forEach(([x, y], i) => d.bar(x, y, 8, 0.9 + i * 0.07));
  d.dim(-150, -150, 150, -150, 46, '300', 1.6);
  d.dim(150, -150, 150, 150, 48, '300', 1.7);
  d.dim(-150, 150, -110, 150, -40, '40', 1.9, { color: C.ok, fs: 24 });
  d.text(0, 235, 'مقطع  A-A', 0.2, { fs: 34, color: '#ffcf4a' });
  d.leader(b, -b, 370, 500, '8Ø16', 2.1, C.bar, { left: false, fs: 32 });
  d.leader(-75, 75, 450, 105, 'خطاف 135°', 2.3, C.tie, { fs: 28 });
  // elevation (right part): column 300 x 2500 from y=600 to 3100 (mm)
  const e = new Dwg(svg, 640, 500, 0.165); d.items.push(...[]);
  e.rect(-150, 0, 150, 2500, 'url(#hConc)', 0.5);
  for (const s of [-1, 1]) e.path([[s * 89, -60], [s * 89, 2560]], 0.8, C.bar, 3.5);
  const ys = []; for (let y = 50; y <= 560; y += 100) ys.push(y); for (let y = 750; y <= 1760; y += 200) ys.push(y); for (let y = 1850; y <= 2460; y += 100) ys.push(y);
  ys.forEach((y, i) => e.path([[-106, y], [106, y]], 1.0 + i * 0.04, C.tie, 3));
  e.path([[-260, 1250], [260, 1250]], 1.9, '#ffcf4a', 2.5, { attrs: { 'stroke-dasharray': '1', opacity: .9 } });
  e.text(-330, 1240, 'A', 2.0, { fs: 30, color: '#ffcf4a' }); e.text(330, 1240, 'A', 2.0, { fs: 30, color: '#ffcf4a' });
  const zone = (y0, y1, s, col, a) => { e.path([[190, y0], [230, y0], [230, y1], [190, y1]], a, col, 3); const t = e.text(250, (y0 + y1) / 2, s, a + 0.1, { fs: 26, color: col, anchor: 'start' }); t.setAttribute('direction', 'ltr'); };
  zone(0, 600, 'Ø10@100', C.ok, 2.2); zone(650, 1850, 'Ø10@200', '#6fc3ff', 2.4); zone(1900, 2500, 'Ø10@100', C.ok, 2.6);
  e.text(0, 2640, 'واجهة العمود', 0.6, { fs: 28, color: '#ffcf4a' });
  d.items.push(...e.items);
  return d;
}

function beam(svg) {
  const d = new Dwg(svg, 235, 450, 0.7);
  d.rect(-190, -60, 190, -25, 'url(#hWood)', 0.0, 'none');
  d.rect(-150, 0, 150, 500, 'url(#hConc)', 0.15);
  d.rrect(0, 250, 105, 205, 20, 0.5, C.tie, 5, 70);
  for (const x of [-80, 80]) d.rect(x - 20, 0, x + 20, 40, '#9fe3b8', 1.0, '#1b5f3a');
  for (const x of [-89, 0, 89]) d.bar(x, 61, 8, 1.2 + (x + 89) / 400);
  for (const x of [-89, 89]) d.bar(x, 439, 8, 1.5);
  d.dim(-150, 0, -150, 500, -46, '500', 1.7); d.dim(-150, 500, 150, 500, -36, '300', 1.8);
  d.dim(150, 0, 150, 40, 48, '40', 1.9, { color: C.ok, fs: 26 });
  d.text(0, 610, 'مقطع  B-B', 0.2, { fs: 34, color: '#ffcf4a' });
  d.leader(89, 61, 330, 400, '3Ø16 سفلي', 2.1, C.bar);
  d.leader(89, 439, 330, 150, '2Ø16 علوي', 2.3, C.bar);
  d.leader(-80, 20, 300, 520, 'سبيسر ٤ سم', 2.5, C.ok, { fs: 28 });
  // behaviour diagram (right)
  const e = new Dwg(svg, 590, 330, 1);
  e.path([[0, 0], [320, 0]], 0.9, '#cfe3f5', 10);
  for (const s of [0, 320]) e.path([[s - 18, -34], [s, 0], [s + 18, -34], [s - 18, -34]], 0.9, '#cfe3f5', 3);
  for (let i = 0; i <= 6; i++) { const x = 20 + i * 46.7; e.path([[x, 90], [x, 18]], 1.1 + i * 0.05, C.bad, 3, { attrs: { 'marker-end': 'url(#arwR)' } }); }
  const sag = []; for (let i = 0; i <= 20; i++) { const x = i * 16; sag.push([x, -38 * Math.sin(Math.PI * x / 320)]); }
  e.path(sag, 1.6, '#6fc3ff', 3, { attrs: { 'stroke-dasharray': '1', opacity: .9 } });
  e.text(160, 120, 'الحمل', 1.3, { fs: 28, color: C.bad });
  e.path([[110, -78], [40, -78]], 2.0, C.bad, 4, { attrs: { 'marker-end': 'url(#arwR)' } });
  e.path([[210, -78], [280, -78]], 2.0, C.bad, 4, { attrs: { 'marker-end': 'url(#arwR)' } });
  e.text(160, -70, 'شدّ', 2.1, { fs: 34, color: C.bad });
  e.text(160, -125, 'الحديد السفلي يقاوم الشدّ', 2.3, { fs: 27, color: '#fff' });
  d.items.push(...e.items);
  return d;
}

function slab(svg) {
  const d = new Dwg(svg, 470, 330, 0.68);
  d.rect(-640, -45, 640, -15, 'url(#hWood)', 0.0, 'none');
  d.rect(-600, 0, 600, 150, 'url(#hConc)', 0.15); zig(d, -600, -600, 75, 99);
  const yb = 25 + 8, yt = 150 - 25 - 8;
  d.path([[-580, yb], [580, yb]], 0.5, C.bar, 6);
  for (let x = -500; x <= 500; x += 200) d.bar(x, yb + 16, 8, 0.7 + (x + 500) / 3000);
  for (let x = -500; x <= 500; x += 600) d.path([[x - 70, 41], [x - 40, 41], [x - 20, 93], [x + 20, 93], [x + 40, 41], [x + 70, 41]], 1.2, C.ok, 5);
  d.path([[-580, yt], [580, yt]], 1.5, C.bar, 6);
  for (let x = -400; x <= 500; x += 200) d.bar(x, yt - 16, 8, 1.7 + (x + 400) / 3000);
  d.dim(600, 0, 600, 150, 50, '150', 2.0);
  d.dim(-600, 0, -600, 25, -46, '25', 2.1, { color: C.ok, fs: 24 });
  d.dim(-600, 125, -600, 150, -46, '25', 2.15, { color: C.ok, fs: 24 });
  d.leader(-100, yt, 120, 150, 'الشبكة العلوية', 2.3, C.bar);
  d.leader(-500, yb, 60, 470, 'الشبكة السفلية', 2.4, C.bar);
  d.leader(300, 93, 640, 470, 'كرسي حديد', 2.6, C.ok);
  d.items.forEach(e => e.dataset.a = +e.dataset.a < 50 ? +e.dataset.a * 0.55 : 99);
  return d;
}

export const PANELS = [
  { t0: 12.2, t1: 17.5, title: 'مقطع في الأساس', sub: 'الحديد مرفوع عن التربة', build: footing },
  { t0: 20.6, t1: 26.5, title: 'تفاصيل العمود', sub: 'مقطع A-A وتوزيع الاتاري', build: column },
  { t0: 29.2, t1: 34.7, title: 'تفاصيل الجسر', sub: 'مقطع B-B وسلوك الجسر', build: beam },
  { t0: 38.7, t1: 42.45, title: 'مقطع في السقف', sub: 'الشبكتين والكراسي', build: slab },
];

export function initPanels(root) {
  PANELS.forEach(P => {
    const wrap = document.createElement('div'); wrap.className = 'panel';
    wrap.innerHTML = `<div class="ph"><span class="pt"></span><span class="ps"></span></div>`;
    wrap.querySelector('.pt').textContent = P.title; wrap.querySelector('.ps').textContent = P.sub;
    const svg = el('svg', { width: 940, height: 570, viewBox: '0 0 940 570' }); svg.dataset.u = 'p' + (UID++) + '_'; wrap.appendChild(svg); root.appendChild(wrap);
    defs(svg); P.d = P.build(svg); P.el = wrap;
  });
}
export function panelVis(t) { let v = 0; PANELS.forEach(P => { v = Math.max(v, Math.min(k(t, P.t0 - 0.2, P.t0 + 0.3), 1 - k(t, P.t1 - 0.35, P.t1))); }); return v; }
export function updatePanels(t) {
  PANELS.forEach(P => {
    const v = Math.min(k(t, P.t0, P.t0 + 0.35), 1 - k(t, P.t1 - 0.3, P.t1));
    P.el.style.display = v > 0.001 ? 'block' : 'none'; if (v <= 0.001) return;
    P.el.style.opacity = v; P.el.style.transform = `translateY(${(1 - v) * 60}px)`;
    const lt = t - P.t0 - 0.25;
    P.d.items.forEach(e => {
      const a = +e.dataset.a, du = +e.dataset.d, p = k(lt, a, a + du);
      if (a > 50) { e.style.display = 'none'; return; }
      if (e.dataset.k === 'draw') e.setAttribute('stroke-dashoffset', 1 - p);
      else if (e.dataset.k === 'pop') { const s = outBack(p); e.style.opacity = p > 0 ? 1 : 0; e.setAttribute('transform', `translate(${e.dataset.cx} ${e.dataset.cy}) scale(${Math.max(0.001, s)}) translate(${-e.dataset.cx} ${-e.dataset.cy})`); }
      else e.style.opacity = p;
    });
  });
}
