// House model: plain JSON in metres. x runs along the street (0..plot width),
// y runs from the street (0) to the back of the plot. Three.js uses x -> x, y -> z.

export const KINDS = {
  living: 'صالة / معيشة', guest: 'استقبال / ضيوف', bed: 'غرفة نوم', kitchen: 'مطبخ', bath: 'حمام / تواليت',
  dining: 'طعام', garage: 'كراج / موقف', garden: 'حديقة / منور', balcony: 'بالكون', other: 'أخرى',
};

export function guessKind(name) {
  const n = name || '';
  if (/كراج|موقف|سيار/.test(n)) return 'garage';
  if (/حديق|حوش|منور|ترك|سياج/.test(n)) return 'garden';
  if (/بالكون|بلكون|شرف/.test(n)) return 'balcony';
  if (/استقبال|ضيوف|مجلس/.test(n)) return 'guest';
  if (/مطبخ/.test(n)) return 'kitchen';
  if (/حمام|تواليت|مرافق|wc|WC|دوش/.test(n)) return 'bath';
  if (/طعام/.test(n)) return 'dining';
  if (/صال|هول|معيش|جلوس/.test(n)) return 'living';
  if (/نوم|غرف|ماستر/.test(n)) return 'bed';
  return 'other';
}

const W = (x1, y1, x2, y2, t = 0.25) => ({ x1, y1, x2, y2, t });

export function demoModel() {
  const ext = () => [W(0, 5, 10, 5), W(10, 5, 10, 18.75), W(10, 18.75, 0, 18.75), W(0, 18.75, 0, 5)];
  const g = {
    name: 'الطابق الأرضي', elev: 0.45, height: 3.3,
    walls: [...ext(), W(4, 5, 4, 11.5, 0.2), W(5.5, 5, 5.5, 11.5, 0.2), W(0, 11.5, 10, 11.5, 0.2), W(4, 9.6, 5.5, 9.6, 0.15),
      W(6, 11.5, 6, 15.5, 0.2), W(0, 15.5, 10, 15.5, 0.2), W(5, 15.5, 5, 18.75, 0.15), W(7.5, 15.5, 7.5, 18.75, 0.15)],
    openings: [
      { w: 0, p: 3.0, width: 1.0, h: 2.3, sill: 0, type: 'door', main: true },
      { w: 0, p: 1.3, width: 1.6, h: 2.1, sill: 0.4, type: 'window' },
      { w: 0, p: 4.75, width: 1.0, h: 2.3, sill: 0, type: 'door', main: true },
      { w: 0, p: 7.75, width: 2.5, h: 2.1, sill: 0.4, type: 'window' },
      { w: 5, p: 1.2, width: 1.0, h: 2.2, sill: 0, type: 'door' },
      { w: 6, p: 3.0, width: 1.0, h: 2.2, sill: 0, type: 'door' },
      { w: 7, p: 0.75, width: 0.7, h: 2.1, sill: 0, type: 'door' },
      { w: 8, p: 2.0, width: 1.0, h: 2.2, sill: 0, type: 'door' },
      { w: 9, p: 4.4, width: 0.9, h: 2.2, sill: 0, type: 'door' },
      { w: 9, p: 6.25, width: 0.8, h: 2.1, sill: 0, type: 'door' },
      { w: 9, p: 8.75, width: 0.9, h: 2.1, sill: 0, type: 'door' },
      { w: 2, p: 7.5, width: 1.5, h: 1.4, sill: 1.0, type: 'window' },
      { w: 2, p: 3.75, width: 0.6, h: 0.5, sill: 1.7, type: 'window' },
      { w: 2, p: 1.25, width: 0.9, h: 1.0, sill: 1.2, type: 'window' },
    ],
    stairs: [{ x1: 0.25, y1: 13.2, x2: 3.9, y2: 15.35, dir: '-x', first: 0 }],
    voids: [],
    rooms: [
      { x: 2, y: 8.2, name: 'الهول', kind: 'living', rot: 0 },
      { x: 4.75, y: 7.3, name: 'كلدور الضيوف', kind: 'other', rot: 0 },
      { x: 4.75, y: 10.5, name: 'تواليت', kind: 'bath', rot: 0 },
      { x: 7.75, y: 8.2, name: 'الاستقبال', kind: 'guest', rot: 0 },
      { x: 4.4, y: 12.6, name: 'صالة الدرج', kind: 'other', rot: 0 },
      { x: 8, y: 13.5, name: 'المطبخ', kind: 'kitchen', rot: 0 },
      { x: 2.5, y: 17.1, name: 'غرفة النوم', kind: 'bed', rot: 0 },
      { x: 6.25, y: 17.1, name: 'الحمام', kind: 'bath', rot: 0 },
      { x: 8.75, y: 17.1, name: 'المطبخ الحار', kind: 'kitchen', rot: 0 },
      { x: 5, y: 2.6, name: 'الكراج', kind: 'garage', rot: 0 },
    ],
  };
  const f = {
    name: 'الطابق الأول', elev: 3.75, height: 3.3,
    walls: [...ext(), W(4.75, 5, 4.75, 11.5, 0.2), W(0, 11.5, 10, 11.5, 0.2), W(6, 11.5, 6, 15.5, 0.2),
      W(0, 15.5, 10, 15.5, 0.2), W(5, 15.5, 5, 18.75, 0.15), W(7.5, 15.5, 7.5, 18.75, 0.15)],
    openings: [
      { w: 0, p: 2.4, width: 2.0, h: 2.1, sill: 0.4, type: 'window' },
      { w: 0, p: 7.4, width: 2.5, h: 2.1, sill: 0.4, type: 'window' },
      { w: 5, p: 3.5, width: 0.9, h: 2.2, sill: 0, type: 'door' },
      { w: 5, p: 5.3, width: 0.9, h: 2.2, sill: 0, type: 'door' },
      { w: 6, p: 2.0, width: 0.9, h: 2.2, sill: 0, type: 'door' },
      { w: 7, p: 4.4, width: 0.9, h: 2.2, sill: 0, type: 'door' },
      { w: 7, p: 6.25, width: 0.8, h: 2.1, sill: 0, type: 'door' },
      { w: 7, p: 8.75, width: 0.9, h: 2.1, sill: 0, type: 'door' },
      { w: 2, p: 7.5, width: 1.5, h: 1.4, sill: 1.0, type: 'window' },
      { w: 2, p: 3.75, width: 0.6, h: 0.5, sill: 1.7, type: 'window' },
      { w: 2, p: 1.25, width: 0.9, h: 1.2, sill: 1.0, type: 'window' },
    ],
    stairs: [], voids: [],
    rooms: [
      { x: 2.4, y: 8.2, name: 'غرفة نوم 2', kind: 'bed', rot: 0 },
      { x: 7.4, y: 8.2, name: 'غرفة الماستر', kind: 'bed', rot: 0 },
      { x: 4.9, y: 13.3, name: 'الصالة العلوية', kind: 'living', rot: 90 },
      { x: 8, y: 13.5, name: 'غرفة نوم 4', kind: 'bed', rot: 0 },
      { x: 2.5, y: 17.1, name: 'غرفة نوم 3', kind: 'bed', rot: 0 },
      { x: 6.25, y: 17.1, name: 'الحمام', kind: 'bath', rot: 0 },
      { x: 8.75, y: 17.1, name: 'غرفة الملابس', kind: 'other', rot: 0 },
    ],
  };
  return { version: 1, name: 'بيت نموذجي 10×20', plot: { w: 10, l: 20 }, facade: { main: '#ECE3D3', accent: '#3A3F44' }, floors: [g, f], bg: null };
}

export function emptyModel(w = 10, l = 20) {
  return {
    version: 1, name: 'مخطط جديد', plot: { w, l }, facade: { main: '#ECE3D3', accent: '#3A3F44' },
    floors: [{ name: 'الطابق الأرضي', elev: 0.45, height: 3.3, walls: [], openings: [], stairs: [], voids: [], rooms: [] }], bg: null,
  };
}

// ---------- geometry helpers (shared by 3D build, walking and the editor) ----------
export const len = w => Math.hypot(w.x2 - w.x1, w.y2 - w.y1);

export function floorBBox(fl) {
  if (!fl.walls.length) return null;
  let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
  for (const w of fl.walls) {
    x1 = Math.min(x1, w.x1, w.x2); x2 = Math.max(x2, w.x1, w.x2);
    y1 = Math.min(y1, w.y1, w.y2); y2 = Math.max(y2, w.y1, w.y2);
  }
  return { x1, y1, x2, y2 };
}

/** Intervals along a wall that are open (doors / windows), sorted. */
export function wallOpenings(fl, wi) {
  return fl.openings.filter(o => o.w === wi).map(o => ({ ...o, a: o.p - o.width / 2, b: o.p + o.width / 2 })).sort((m, n) => m.a - n.a);
}

export function stairInfo(s, H) {
  const alongX = s.dir === '+x' || s.dir === '-x';
  const L = alongX ? s.x2 - s.x1 : s.y2 - s.y1;
  const Wd = alongX ? s.y2 - s.y1 : s.x2 - s.x1;
  const lane = Wd / 2;
  const land = Math.min(lane, L * 0.4);
  const run = L - land;
  const risers = Math.max(4, Math.round(H / 0.17));
  return { alongX, L, Wd, lane, land, run, risers, perFlight: Math.ceil(risers / 2) };
}

/** Local coordinates of a plan point inside a stair: s from the start end, laneIdx 0/1. */
export function stairLocal(st, x, y) {
  if (x < st.x1 || x > st.x2 || y < st.y1 || y > st.y2) return null;
  const alongX = st.dir === '+x' || st.dir === '-x';
  let s;
  if (st.dir === '+x') s = x - st.x1; else if (st.dir === '-x') s = st.x2 - x;
  else if (st.dir === '+y') s = y - st.y1; else s = st.y2 - y;
  const across = alongX ? y - st.y1 : x - st.x1;
  const Wd = alongX ? st.y2 - st.y1 : st.x2 - st.x1;
  return { s, lane: across < Wd / 2 ? 0 : 1, across };
}

/** Walking height on a stair (smooth ramp, so the camera glides up the steps). */
export function stairHeight(st, h0, H, x, y) {
  const loc = stairLocal(st, x, y); if (!loc) return null;
  const inf = stairInfo(st, H);
  if (loc.s >= inf.run) return h0 + H / 2;
  const k = Math.max(0, loc.s / inf.run);
  return loc.lane === st.first ? h0 + (H / 2) * k : h0 + H / 2 + (H / 2) * (1 - k);
}

export const inRect = (r, x, y, m = 0) => x >= Math.min(r.x1, r.x2) - m && x <= Math.max(r.x1, r.x2) + m && y >= Math.min(r.y1, r.y2) - m && y <= Math.max(r.y1, r.y2) + m;

/** Holes cut in the slab of floor index f (stairs from below, voids from any lower floor). */
export function slabHoles(model, f) {
  const holes = [];
  for (let i = 0; i < f; i++) {
    const fl = model.floors[i];
    if (i === f - 1) fl.stairs.forEach(s => holes.push(s));
    (fl.voids || []).forEach(v => holes.push(v));
  }
  return holes;
}

/** Height of the floor under (x, y) the walker can stand on, given its current feet height. */
export function groundAt(model, x, y, feet) {
  const cands = [0];
  model.floors.forEach((fl, i) => {
    const bb = floorBBox(fl);
    if (bb && inRect(bb, x, y, 0.13)) {
      const holes = i === 0 ? [] : slabHoles(model, i);
      if (!holes.some(h => inRect(h, x, y))) cands.push(fl.elev);
    }
    const H = (model.floors[i + 1]?.elev ?? fl.elev + fl.height) - fl.elev;
    for (const st of fl.stairs) { const h = stairHeight(st, fl.elev, H, x, y); if (h != null) cands.push(h); }
  });
  let best = null;
  for (const c of cands) if (c <= feet + 0.5 && (best == null || c > best)) best = c;
  return best ?? 0;
}

/** Solid wall pieces (2-D segments) that block walking for someone standing at [feet]. */
export function collisionSegments(model, feet) {
  const segs = [];
  model.floors.forEach((fl, i) => {
    const top = fl.elev + fl.height;
    if (feet + 0.3 < fl.elev - 0.05 || feet > top - 0.3) return;
    fl.walls.forEach((w, wi) => {
      const L = len(w); if (L < 0.01) return;
      const ux = (w.x2 - w.x1) / L, uy = (w.y2 - w.y1) / L;
      let a = 0;
      for (const o of wallOpenings(fl, wi)) {
        if (o.type === 'door' || (o.sill < 0.3 && o.type === 'opening')) {
          if (o.a > a) segs.push({ x1: w.x1 + ux * a, y1: w.y1 + uy * a, x2: w.x1 + ux * o.a, y2: w.y1 + uy * o.a, t: w.t });
          a = Math.max(a, o.b);
        }
      }
      if (a < L) segs.push({ x1: w.x1 + ux * a, y1: w.y1 + uy * a, x2: w.x2, y2: w.y2, t: w.t });
    });
  });
  if (feet < 1.5) segs.push(...(model._site || []));
  return segs;
}

export function pushOut(p, segs, r) {
  for (let it = 0; it < 3; it++) {
    for (const s of segs) {
      const dx = s.x2 - s.x1, dy = s.y2 - s.y1, L2 = dx * dx + dy * dy || 1e-9;
      let k = ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / L2; k = Math.max(0, Math.min(1, k));
      const cx = s.x1 + dx * k, cy = s.y1 + dy * k;
      const ex = p.x - cx, ey = p.y - cy, d = Math.hypot(ex, ey), min = r + (s.t || 0.2) / 2;
      if (d < min) { const nx = d > 1e-6 ? ex / d : 1, ny = d > 1e-6 ? ey / d : 0; p.x = cx + nx * min; p.y = cy + ny * min; }
    }
  }
}
