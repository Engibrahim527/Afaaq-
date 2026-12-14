// 2-D plan editor: trace a plan photo, draw walls, doors, windows, stairs, voids and room names.
import { len, wallOpenings, floorBBox, KINDS, guessKind } from './model.js';

const $ = id => document.getElementById(id);
const HINTS = {
  wall: 'اسحب إصبعك وارفعه لتثبيت نقطة. النقاط تتصل تلقائياً، واضغط على آخر نقطة مرة ثانية لإنهاء الجدار.',
  door: 'اضغط على جدار لإضافة باب. اضغط على باب موجود لتعديل مقاسه.',
  window: 'اضغط على جدار لإضافة شباك. اضغط على شباك موجود لتعديله.',
  stair: 'اسحب مستطيلاً بحجم الدرج كاملاً (الشريطين والبسطة).',
  void: 'اسحب مستطيلاً للمنور أو الحديقة الداخلية (مفتوح للسماء).',
  room: 'اضغط داخل الغرفة لكتابة اسمها؛ الأثاث يُضاف تلقائياً حسب نوعها.',
  erase: 'اضغط على أي عنصر لحذفه.',
  pan: 'اسحب لتحريك المخطط، وبإصبعين للتكبير.',
  cal: 'اضغط على نقطتين في صورة البلان بينهما بُعد معروف.',
  movebg: 'اسحب لتحريك صورة البلان تحت الرسم.',
};

export class Editor {
  constructor(o) {
    Object.assign(this, o);
    this.cv = $('plan'); this.g = this.cv.getContext('2d');
    this.tool = 'wall'; this.fi = 0; this.view = null; this.undoStack = [];
    this.chain = null; this.drag = null; this.pointers = new Map(); this.bgImg = null;
    this.bind();
  }

  open(model) {
    this.m = model; this.fi = Math.min(this.fi, model.floors.length - 1); this.chain = null;
    this.resize(); this.fit(); this.loadBg(); this.floorTabs(); this.setTool(this.tool);
  }

  get fl() { return this.m.floors[this.fi]; }

  // ---------- view ----------
  resize() { const r = devicePixelRatio || 1; this.cv.width = innerWidth * r; this.cv.height = innerHeight * r; this.g.setTransform(r, 0, 0, r, 0, 0); this.draw(); }
  fit() {
    const P = this.m.plot, top = 120, bottom = 90;
    const s = Math.min((innerWidth - 40) / P.w, (innerHeight - top - bottom - 60) / (P.l + 3));
    this.view = { s, ox: (innerWidth - P.w * s) / 2, oy: innerHeight - bottom - 2.2 * s };
  }
  X(x) { return this.view.ox + x * this.view.s; }
  Y(y) { return this.view.oy - y * this.view.s; }
  toPlan(px, py) { return { x: (px - this.view.ox) / this.view.s, y: (this.view.oy - py) / this.view.s }; }

  // ---------- ui ----------
  bind() {
    addEventListener('resize', () => { if (!$('editor').classList.contains('hidden')) this.resize(); });
    document.querySelectorAll('.tool').forEach(b => (b.onclick = () => this.setTool(b.dataset.tool)));
    $('eDone').onclick = () => { this.chain = null; this.onDone(this.m); };
    $('eUndo').onclick = () => this.undo();
    $('eBg').onclick = () => $('bgFile').click();
    $('bgFile').onchange = e => {
      const f = e.target.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        const img = new Image();
        img.onload = () => {
          // keep the photo light: max 2000 px
          const k = Math.min(1, 2000 / Math.max(img.width, img.height));
          const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          const P = this.m.plot;
          this.m.bg = { src: c.toDataURL('image/jpeg', 0.85), x: 0, y: P.l, w: P.w, opacity: +$('eBgOp').value };
          this.loadBg(); this.onChange(this.m); this.ui.toast('ضع الصورة بدقة: استخدم «معايرة المقياس» ثم «تحريك» الصورة', 3500);
          this.setTool('cal');
        };
        img.src = rd.result;
      };
      rd.readAsDataURL(f); e.target.value = '';
    };
    $('eBgOp').oninput = e => { if (this.m.bg) { this.m.bg.opacity = +e.target.value; this.draw(); } };
    $('eCal').onclick = () => { if (!this.m.bg) { this.ui.toast('أضف صورة البلان أولاً'); return; } this.setTool(this.tool === 'cal' ? 'movebg' : 'cal'); };
    $('eProps').onclick = () => this.floorProps();

    const cv = this.cv;
    cv.addEventListener('pointerdown', e => this.down(e));
    cv.addEventListener('pointermove', e => this.move(e));
    cv.addEventListener('pointerup', e => this.up(e));
    cv.addEventListener('pointercancel', e => { this.pointers.delete(e.pointerId); this.drag = null; this.draw(); });
    cv.addEventListener('wheel', e => { this.zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.1 : 0.9); }, { passive: true });
  }

  setTool(t) {
    this.tool = t; this.chain = null; this.calPts = null;
    document.querySelectorAll('.tool').forEach(b => b.classList.toggle('on', b.dataset.tool === t));
    $('eCal').classList.toggle('on', t === 'cal' || t === 'movebg');
    $('eCal').textContent = t === 'movebg' ? '✋ تحريك الصورة' : '📏 معايرة المقياس';
    $('eHint').textContent = HINTS[t] || '';
    this.draw();
  }

  floorTabs() {
    const box = $('eFloors'); box.innerHTML = '';
    this.m.floors.forEach((f, i) => {
      const b = document.createElement('button'); b.className = 'chip' + (i === this.fi ? ' on' : ''); b.textContent = f.name;
      b.onclick = () => { this.fi = i; this.chain = null; this.floorTabs(); this.draw(); }; box.appendChild(b);
    });
    const add = document.createElement('button'); add.className = 'chip'; add.textContent = '+ طابق';
    add.onclick = () => {
      this.snapshot();
      const last = this.m.floors[this.m.floors.length - 1];
      const bb = floorBBox(last);
      const walls = bb ? last.walls.filter(w => this.onBBox(w, bb)).map(w => ({ ...w })) : [];
      const names = ['الطابق الأرضي', 'الطابق الأول', 'الطابق الثاني', 'الطابق الثالث', 'الطابق الرابع'];
      this.m.floors.push({ name: names[this.m.floors.length] || `طابق ${this.m.floors.length}`, elev: +(last.elev + last.height).toFixed(2), height: last.height, walls, openings: [], stairs: [], voids: [], rooms: [] });
      this.fi = this.m.floors.length - 1; this.floorTabs(); this.draw(); this.onChange(this.m);
      this.ui.toast('نُسخت الجدران الخارجية من الطابق السابق');
    };
    box.appendChild(add);
  }
  onBBox(w, bb) {
    const e = 0.02;
    return (Math.abs(w.y1 - w.y2) < e && (Math.abs(w.y1 - bb.y1) < e || Math.abs(w.y1 - bb.y2) < e)) || (Math.abs(w.x1 - w.x2) < e && (Math.abs(w.x1 - bb.x1) < e || Math.abs(w.x1 - bb.x2) < e));
  }

  floorProps() {
    const f = this.fl;
    this.ui.dialog('خصائص ' + f.name, `
      <label>اسم الطابق</label><input id="pn" value="${f.name}">
      <label>منسوب الأرضية (م)</label><input id="pe" type="number" step="0.05" value="${f.elev}">
      <label>ارتفاع الطابق مع السقف (م)</label><input id="ph" type="number" step="0.05" value="${f.height}">
      <label>سمك الجدار الافتراضي (سم)</label><input id="pt" type="number" value="${Math.round((this.wallT || 0.25) * 100)}">
      <label>القطعة: العرض × الطول (م)</label><div style="display:flex;gap:6px"><input id="pw" type="number" value="${this.m.plot.w}"><input id="pl" type="number" value="${this.m.plot.l}"></div>
      <label>لون الواجهة الأساسي / الثاني</label><div style="display:flex;gap:6px"><input id="c1" type="color" value="${this.m.facade?.main || '#ECE3D3'}"><input id="c2" type="color" value="${this.m.facade?.accent || '#3A3F44'}"></div>
      ${this.m.floors.length > 1 && this.fi > 0 ? '<label><input type="checkbox" id="pdel"> حذف هذا الطابق</label>' : ''}`, b => {
      this.snapshot();
      if (b.querySelector('#pdel')?.checked) { this.m.floors.splice(this.fi, 1); this.fi = 0; }
      else {
        f.name = b.querySelector('#pn').value || f.name; f.elev = +b.querySelector('#pe').value; f.height = +b.querySelector('#ph').value;
        this.wallT = (+b.querySelector('#pt').value || 25) / 100;
      }
      this.m.plot = { w: +b.querySelector('#pw').value || 10, l: +b.querySelector('#pl').value || 20 };
      this.m.facade = { main: b.querySelector('#c1').value, accent: b.querySelector('#c2').value };
      this.floorTabs(); this.draw(); this.onChange(this.m);
    });
  }

  snapshot() { this.undoStack.push(JSON.stringify(this.m.floors)); if (this.undoStack.length > 60) this.undoStack.shift(); }
  undo() {
    const s = this.undoStack.pop(); if (!s) { this.ui.toast('لا يوجد ما يُتراجع عنه'); return; }
    this.m.floors = JSON.parse(s); this.fi = Math.min(this.fi, this.m.floors.length - 1); this.chain = null; this.floorTabs(); this.draw(); this.onChange(this.m);
  }

  loadBg() {
    this.bgImg = null;
    if (this.m.bg?.src) { const i = new Image(); i.onload = () => { this.bgImg = i; this.draw(); }; i.src = this.m.bg.src; $('eBgOp').value = this.m.bg.opacity ?? 0.55; }
  }

  // ---------- snapping ----------
  snap(p, from) {
    const tol = 18 / this.view.s;
    let best = null, bd = tol;
    const pts = [];
    this.fl.walls.forEach(w => { pts.push([w.x1, w.y1], [w.x2, w.y2]); });
    if (this.chain) pts.push([this.chain.x, this.chain.y]);
    const below = this.m.floors[this.fi - 1]; if (below) below.walls.forEach(w => pts.push([w.x1, w.y1], [w.x2, w.y2]));
    for (const [x, y] of pts) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = { x, y, snapped: true }; } }
    if (best) return best;
    let q = { x: Math.round(p.x * 20) / 20, y: Math.round(p.y * 20) / 20 };
    if (from) { // keep walls straight
      const dx = q.x - from.x, dy = q.y - from.y, a = Math.abs(Math.atan2(dy, dx) * 180 / Math.PI);
      if (a < 8 || a > 172) q.y = from.y; else if (Math.abs(a - 90) < 8) q.x = from.x;
      // align with other endpoints
      for (const [x, y] of pts) { if (Math.abs(q.x - x) < tol * 0.6) q.x = x; if (Math.abs(q.y - y) < tol * 0.6) q.y = y; }
    }
    return q;
  }

  nearestWall(p, max = 0.6) {
    let best = null;
    this.fl.walls.forEach((w, i) => {
      const L = len(w); if (L < 0.01) return;
      const ux = (w.x2 - w.x1) / L, uy = (w.y2 - w.y1) / L;
      let k = (p.x - w.x1) * ux + (p.y - w.y1) * uy; k = Math.max(0, Math.min(L, k));
      const d = Math.hypot(w.x1 + ux * k - p.x, w.y1 + uy * k - p.y);
      if (d < max && (!best || d < best.d)) best = { i, w, k, d, L };
    });
    return best;
  }

  // ---------- pointer handling ----------
  down(e) {
    this.cv.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 2) { this.drag = { pinch: this.pinch() }; return; }
    const p = this.toPlan(e.clientX, e.clientY);
    const t = this.tool;
    if (t === 'pan') this.drag = { pan: { x: e.clientX, y: e.clientY } };
    else if (t === 'movebg') this.drag = { bg: { x: e.clientX, y: e.clientY } };
    else if (t === 'wall') this.drag = { wall: this.snap(p, this.chain) };
    else if (t === 'stair' || t === 'void') { const s = this.snap(p); this.drag = { rect: { x1: s.x, y1: s.y, x2: s.x, y2: s.y } }; }
    else this.drag = { tap: p };
    this.draw();
  }
  move(e) {
    const prev = this.pointers.get(e.pointerId); if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY }; this.pointers.set(e.pointerId, cur);
    const d = this.drag; if (!d) return;
    if (d.pinch != null && this.pointers.size === 2) {
      const n = this.pinch(); const ps = [...this.pointers.values()];
      this.zoomAt((ps[0].x + ps[1].x) / 2, (ps[0].y + ps[1].y) / 2, n / (d.pinch || n)); d.pinch = n; return;
    }
    const p = this.toPlan(e.clientX, e.clientY);
    if (d.pan) { this.view.ox += cur.x - d.pan.x; this.view.oy += cur.y - d.pan.y; d.pan = cur; }
    else if (d.bg && this.m.bg) { this.m.bg.x += (cur.x - d.bg.x) / this.view.s; this.m.bg.y -= (cur.y - d.bg.y) / this.view.s; d.bg = cur; }
    else if (d.wall) d.wall = this.snap(p, this.chain);
    else if (d.rect) { const s = this.snap(p); d.rect.x2 = s.x; d.rect.y2 = s.y; }
    this.draw();
  }
  up(e) {
    this.pointers.delete(e.pointerId);
    const d = this.drag; this.drag = null;
    if (!d || d.pinch != null) { this.draw(); return; }
    if (d.bg) this.onChange(this.m);
    if (d.wall) this.addWallPoint(d.wall);
    if (d.rect) this.addRect(d.rect);
    if (d.tap) this.tap(d.tap);
    this.draw();
  }
  pinch() { const p = [...this.pointers.values()]; return p.length < 2 ? 0 : Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); }
  zoomAt(px, py, k) {
    const v = this.view; const before = this.toPlan(px, py);
    v.s = Math.max(5, Math.min(400, v.s * k));
    v.ox = px - before.x * v.s; v.oy = py + before.y * v.s; this.draw();
  }

  // ---------- actions ----------
  addWallPoint(p) {
    if (!this.chain) { this.chain = p; return; }
    if (Math.hypot(p.x - this.chain.x, p.y - this.chain.y) < 0.05) { this.chain = null; this.ui.toast('انتهى الجدار'); return; }
    this.snapshot();
    this.fl.walls.push({ x1: this.chain.x, y1: this.chain.y, x2: p.x, y2: p.y, t: this.wallT || 0.25 });
    this.chain = p; this.onChange(this.m);
  }

  addRect(r) {
    const x1 = Math.min(r.x1, r.x2), x2 = Math.max(r.x1, r.x2), y1 = Math.min(r.y1, r.y2), y2 = Math.max(r.y1, r.y2);
    if (x2 - x1 < 0.4 || y2 - y1 < 0.4) { this.ui.toast('المستطيل صغير جداً'); return; }
    if (this.tool === 'void') { this.snapshot(); this.fl.voids = this.fl.voids || []; this.fl.voids.push({ x1, y1, x2, y2 }); this.onChange(this.m); return; }
    const alongX = x2 - x1 >= y2 - y1;
    const opts = alongX ? [['-x', 'يبدأ الصعود من اليمين نحو اليسار'], ['+x', 'يبدأ الصعود من اليسار نحو اليمين']] : [['+y', 'يبدأ الصعود من الأسفل نحو الأعلى'], ['-y', 'يبدأ الصعود من الأعلى نحو الأسفل']];
    const lanes = alongX ? ['الشريط السفلي أولاً', 'الشريط العلوي أولاً'] : ['الشريط الأيسر أولاً', 'الشريط الأيمن أولاً'];
    this.ui.dialog('درج على شكل U', `
      <label>اتجاه الشريط الأول</label><select id="sd">${opts.map(o => `<option value="${o[0]}">${o[1]}</option>`).join('')}</select>
      <label>أي شريط يبدأ منه الصعود</label><select id="sl"><option value="0">${lanes[0]}</option><option value="1">${lanes[1]}</option></select>
      <div class="hint">العرض الكلي ${(alongX ? y2 - y1 : x2 - x1).toFixed(2)} م (شريطان)، والطول ${(alongX ? x2 - x1 : y2 - y1).toFixed(2)} م مع البسطة.</div>`, b => {
      this.snapshot();
      this.fl.stairs.push({ x1, y1, x2, y2, dir: b.querySelector('#sd').value, first: +b.querySelector('#sl').value });
      this.onChange(this.m); this.draw();
      if (!this.m.floors[this.fi + 1]) this.ui.toast('أضف الطابق الأعلى ليصل إليه الدرج', 3000);
    });
  }

  tap(p) {
    const f = this.fl;
    if (this.tool === 'cal') {
      this.calPts = this.calPts || []; this.calPts.push(p);
      if (this.calPts.length === 2) {
        const [a, b] = this.calPts; const dist = Math.hypot(a.x - b.x, a.y - b.y);
        this.ui.dialog('معايرة المقياس', '<label>الطول الحقيقي بين النقطتين (م)</label><input id="cl" type="number" step="0.01" value="' + dist.toFixed(2) + '">', d => {
          const real = +d.querySelector('#cl').value; if (!(real > 0) || !this.m.bg) return;
          const k = real / dist; const bg = this.m.bg;
          // scale around the first point so it stays put
          bg.x = a.x + (bg.x - a.x) * k; bg.y = a.y + (bg.y - a.y) * k; bg.w *= k;
          this.onChange(this.m); this.setTool('movebg'); this.ui.toast('الآن اسحب الصورة لتطابق حدود القطعة، ثم ارسم الجدران فوقها', 3500);
        });
        this.calPts = null;
      }
      return;
    }
    if (this.tool === 'door' || this.tool === 'window') {
      const hitO = this.hitOpening(p);
      if (hitO) { this.editOpening(hitO); return; }
      const nw = this.nearestWall(p); if (!nw) { this.ui.toast('اضغط قريباً من جدار'); return; }
      const isDoor = this.tool === 'door';
      const width = isDoor ? 0.9 : 1.5; const pos = Math.max(width / 2, Math.min(nw.L - width / 2, nw.k));
      this.snapshot();
      const o = isDoor ? { w: nw.i, p: +pos.toFixed(2), width, h: 2.2, sill: 0, type: 'door' } : { w: nw.i, p: +pos.toFixed(2), width, h: 1.4, sill: 1.0, type: 'window' };
      f.openings.push(o); this.onChange(this.m); this.draw(); this.editOpening(o);
      return;
    }
    if (this.tool === 'room') {
      const hit = f.rooms.find(r => Math.hypot(r.x - p.x, r.y - p.y) < 0.7);
      this.editRoom(hit, p); return;
    }
    if (this.tool === 'erase') {
      this.snapshot();
      const o = this.hitOpening(p); if (o) { f.openings.splice(f.openings.indexOf(o), 1); this.onChange(this.m); return; }
      const r = f.rooms.find(r => Math.hypot(r.x - p.x, r.y - p.y) < 0.7); if (r) { f.rooms.splice(f.rooms.indexOf(r), 1); this.onChange(this.m); return; }
      const st = f.stairs.findIndex(s => p.x >= s.x1 && p.x <= s.x2 && p.y >= s.y1 && p.y <= s.y2); if (st >= 0) { f.stairs.splice(st, 1); this.onChange(this.m); return; }
      const v = (f.voids || []).findIndex(s => p.x >= s.x1 && p.x <= s.x2 && p.y >= s.y1 && p.y <= s.y2); if (v >= 0) { f.voids.splice(v, 1); this.onChange(this.m); return; }
      const nw = this.nearestWall(p, 0.4);
      if (nw) {
        f.walls.splice(nw.i, 1);
        f.openings = f.openings.filter(o => o.w !== nw.i).map(o => ({ ...o, w: o.w > nw.i ? o.w - 1 : o.w }));
        this.onChange(this.m); return;
      }
      this.undoStack.pop();
    }
  }

  hitOpening(p) {
    const f = this.fl;
    for (const o of f.openings) {
      const w = f.walls[o.w]; if (!w) continue;
      const L = len(w), ux = (w.x2 - w.x1) / L, uy = (w.y2 - w.y1) / L;
      const cx = w.x1 + ux * o.p, cy = w.y1 + uy * o.p;
      if (Math.hypot(p.x - cx, p.y - cy) < Math.max(0.4, o.width / 2)) return o;
    }
    return null;
  }

  editOpening(o) {
    const isDoor = o.type === 'door';
    this.ui.dialog(isDoor ? 'الباب' : 'الشباك', `
      <label>العرض (م)</label><input id="ow" type="number" step="0.05" value="${o.width}">
      <label>الارتفاع (م)</label><input id="oh" type="number" step="0.05" value="${o.h}">
      ${isDoor ? '' : `<label>ارتفاع الجلسة عن الأرض (م)</label><input id="os" type="number" step="0.05" value="${o.sill}">`}
      <label>المسافة من بداية الجدار إلى منتصفه (م)</label><input id="op" type="number" step="0.05" value="${o.p}">`, b => {
      this.snapshot();
      o.width = +b.querySelector('#ow').value || o.width; o.h = +b.querySelector('#oh').value || o.h;
      if (!isDoor) o.sill = +b.querySelector('#os').value; o.p = +b.querySelector('#op').value || o.p;
      this.onChange(this.m); this.draw();
    });
  }

  editRoom(r, p) {
    const kind = r?.kind || 'bed';
    const chips = Object.entries(KINDS).map(([k, v]) => `<button class="chip" data-k="${k}" style="${k === kind ? 'background:#8BD62A' : ''}">${v}</button>`).join('');
    this.ui.dialog(r ? 'تعديل الغرفة' : 'اسم الغرفة', `
      <input id="rn" value="${r?.name || ''}" placeholder="مثال: غرفة النوم الرئيسية">
      <label>النوع (يحدد الأثاث)</label><div class="kinds" id="rk">${chips}</div>
      <label>اتجاه الأثاث</label><select id="rr">${[0, 90, 180, 270].map(a => `<option value="${a}" ${((r?.rot) || 0) === a ? 'selected' : ''}>${a}°</option>`).join('')}</select>
      ${r ? '<label><input type="checkbox" id="rd"> حذف</label>' : ''}`, b => {
      const name = b.querySelector('#rn').value.trim(); if (!name && !r) return false;
      this.snapshot();
      if (b.querySelector('#rd')?.checked) { this.fl.rooms.splice(this.fl.rooms.indexOf(r), 1); }
      else {
        const k = b.querySelector('#rk').dataset.sel || (r ? r.kind : guessKind(name));
        const obj = r || { x: +p.x.toFixed(2), y: +p.y.toFixed(2) };
        Object.assign(obj, { name: name || obj.name, kind: k, rot: +b.querySelector('#rr').value });
        if (!r) this.fl.rooms.push(obj);
      }
      this.onChange(this.m); this.draw();
    });
    const box = document.getElementById('rk');
    const nameIn = document.getElementById('rn');
    const pick = k => { box.dataset.sel = k; box.querySelectorAll('.chip').forEach(c => (c.style.background = c.dataset.k === k ? '#8BD62A' : '')); };
    box.querySelectorAll('.chip').forEach(c => (c.onclick = () => pick(c.dataset.k)));
    nameIn.oninput = () => { if (!box.dataset.manual) pick(guessKind(nameIn.value)); };
    box.addEventListener('click', () => (box.dataset.manual = '1'));
    if (r) pick(kind);
  }

  // ---------- drawing ----------
  draw() {
    if (!this.view || !this.m) return;
    const g = this.g, P = this.m.plot, s = this.view.s;
    g.clearRect(0, 0, innerWidth, innerHeight);
    g.fillStyle = '#f4f7f6'; g.fillRect(0, 0, innerWidth, innerHeight);
    // street
    g.fillStyle = '#5b5e62'; g.fillRect(0, this.Y(0) + 0.3 * s, innerWidth, 2.2 * s);
    g.fillStyle = '#fff'; g.font = `700 ${Math.max(12, 0.6 * s)}px Tajawal`; g.textAlign = 'center'; g.direction = 'rtl';
    g.fillText('الشارع', this.X(P.w / 2), this.Y(0) + 1.65 * s);
    // background plan photo
    if (this.bgImg && this.m.bg) {
      const bg = this.m.bg, w = bg.w * s, h = w * this.bgImg.height / this.bgImg.width;
      g.globalAlpha = bg.opacity ?? 0.55; g.drawImage(this.bgImg, this.X(bg.x), this.Y(bg.y), w, h); g.globalAlpha = 1;
    }
    // grid
    g.lineWidth = 1;
    for (let x = 0; x <= P.w + 1e-6; x += 0.5) { g.strokeStyle = x % 1 === 0 ? 'rgba(11,110,95,.22)' : 'rgba(11,110,95,.08)'; g.beginPath(); g.moveTo(this.X(x), this.Y(0)); g.lineTo(this.X(x), this.Y(P.l)); g.stroke(); }
    for (let y = 0; y <= P.l + 1e-6; y += 0.5) { g.strokeStyle = y % 1 === 0 ? 'rgba(11,110,95,.22)' : 'rgba(11,110,95,.08)'; g.beginPath(); g.moveTo(this.X(0), this.Y(y)); g.lineTo(this.X(P.w), this.Y(y)); g.stroke(); }
    g.strokeStyle = '#0B6E5F'; g.lineWidth = 2; g.setLineDash([8, 6]); g.strokeRect(this.X(0), this.Y(P.l), P.w * s, P.l * s); g.setLineDash([]);
    // plot dimensions
    g.fillStyle = '#0B6E5F'; g.font = `700 ${Math.max(11, 0.4 * s)}px Tajawal`;
    g.fillText(`${P.w} م`, this.X(P.w / 2), this.Y(P.l) - 8);
    g.save(); g.translate(this.X(P.w) + 16, this.Y(P.l / 2)); g.rotate(-Math.PI / 2); g.fillText(`${P.l} م`, 0, 0); g.restore();
    // lower floor ghost
    const below = this.m.floors[this.fi - 1];
    if (below) { g.strokeStyle = 'rgba(0,0,0,.15)'; g.lineCap = 'butt'; below.walls.forEach(w => { g.lineWidth = w.t * s; g.beginPath(); g.moveTo(this.X(w.x1), this.Y(w.y1)); g.lineTo(this.X(w.x2), this.Y(w.y2)); g.stroke(); }); }
    const f = this.fl;
    // voids
    (f.voids || []).forEach(v => this.hatch(v, 'rgba(91,138,58,.35)', '#5b8a3a'));
    // holes from stairs below
    if (below) below.stairs.forEach(st => this.hatch(st, 'rgba(31,127,163,.12)', '#1F7FA3'));
    // walls
    g.lineCap = 'square'; g.strokeStyle = '#151a19';
    f.walls.forEach(w => { g.lineWidth = Math.max(2, w.t * s); g.beginPath(); g.moveTo(this.X(w.x1), this.Y(w.y1)); g.lineTo(this.X(w.x2), this.Y(w.y2)); g.stroke(); });
    // openings
    f.walls.forEach((w, wi) => {
      const L = len(w); if (L < 0.01) return;
      const ux = (w.x2 - w.x1) / L, uy = (w.y2 - w.y1) / L;
      wallOpenings(f, wi).forEach(o => {
        const ax = w.x1 + ux * o.a, ay = w.y1 + uy * o.a, bx = w.x1 + ux * o.b, by = w.y1 + uy * o.b;
        g.lineCap = 'butt'; g.strokeStyle = '#f4f7f6'; g.lineWidth = Math.max(3, w.t * s + 2);
        g.beginPath(); g.moveTo(this.X(ax), this.Y(ay)); g.lineTo(this.X(bx), this.Y(by)); g.stroke();
        if (o.type === 'window') {
          g.strokeStyle = '#1F7FA3'; g.lineWidth = 2;
          for (const k of [-0.3, 0, 0.3]) { const nx = -uy * w.t * k, ny = ux * w.t * k; g.beginPath(); g.moveTo(this.X(ax + nx), this.Y(ay + ny)); g.lineTo(this.X(bx + nx), this.Y(by + ny)); g.stroke(); }
        } else {
          g.strokeStyle = '#b5651d'; g.lineWidth = 1.5;
          const r = o.width * s, a0 = Math.atan2(-(by - ay), bx - ax);
          g.beginPath(); g.moveTo(this.X(ax), this.Y(ay)); g.arc(this.X(ax), this.Y(ay), r, a0, a0 - Math.PI / 2, true); g.closePath(); g.stroke();
        }
      });
    });
    // stairs
    f.stairs.forEach(st => {
      g.fillStyle = 'rgba(31,127,163,.15)'; g.strokeStyle = '#1F7FA3'; g.lineWidth = 2;
      g.fillRect(this.X(st.x1), this.Y(st.y2), (st.x2 - st.x1) * s, (st.y2 - st.y1) * s); g.strokeRect(this.X(st.x1), this.Y(st.y2), (st.x2 - st.x1) * s, (st.y2 - st.y1) * s);
      const alongX = st.dir.endsWith('x');
      g.beginPath();
      if (alongX) { const my = (st.y1 + st.y2) / 2; g.moveTo(this.X(st.x1), this.Y(my)); g.lineTo(this.X(st.x2), this.Y(my)); }
      else { const mx = (st.x1 + st.x2) / 2; g.moveTo(this.X(mx), this.Y(st.y1)); g.lineTo(this.X(mx), this.Y(st.y2)); }
      g.stroke();
      // arrow on the first flight
      const lane = st.first;
      let sx, sy, ex, ey;
      if (alongX) { const y = lane === 0 ? st.y1 + (st.y2 - st.y1) / 4 : st.y2 - (st.y2 - st.y1) / 4; sx = st.dir === '+x' ? st.x1 + 0.2 : st.x2 - 0.2; ex = st.dir === '+x' ? st.x2 - 0.8 : st.x1 + 0.8; sy = ey = y; }
      else { const x = lane === 0 ? st.x1 + (st.x2 - st.x1) / 4 : st.x2 - (st.x2 - st.x1) / 4; sy = st.dir === '+y' ? st.y1 + 0.2 : st.y2 - 0.2; ey = st.dir === '+y' ? st.y2 - 0.8 : st.y1 + 0.8; sx = ex = x; }
      g.strokeStyle = '#0B6E5F'; g.lineWidth = 3; g.beginPath(); g.moveTo(this.X(sx), this.Y(sy)); g.lineTo(this.X(ex), this.Y(ey)); g.stroke();
      const a = Math.atan2(this.Y(ey) - this.Y(sy), this.X(ex) - this.X(sx));
      g.beginPath(); g.moveTo(this.X(ex), this.Y(ey)); g.lineTo(this.X(ex) - 12 * Math.cos(a - 0.5), this.Y(ey) - 12 * Math.sin(a - 0.5)); g.lineTo(this.X(ex) - 12 * Math.cos(a + 0.5), this.Y(ey) - 12 * Math.sin(a + 0.5)); g.closePath(); g.fillStyle = '#0B6E5F'; g.fill();
    });
    // rooms
    f.rooms.forEach(r => {
      const fs = Math.max(11, Math.min(18, 0.38 * s)); g.font = `800 ${fs}px Tajawal`;
      const tw = g.measureText(r.name).width + 14;
      g.fillStyle = 'rgba(11,110,95,.92)'; g.beginPath(); g.roundRect(this.X(r.x) - tw / 2, this.Y(r.y) - fs * 0.85, tw, fs * 1.7, 8); g.fill();
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(r.name, this.X(r.x), this.Y(r.y) + fs * 0.35);
    });
    // live previews
    const d = this.drag;
    if (this.tool === 'wall' && this.chain) {
      g.fillStyle = '#d32f2f'; g.beginPath(); g.arc(this.X(this.chain.x), this.Y(this.chain.y), 6, 0, 7); g.fill();
      if (d?.wall) {
        g.strokeStyle = 'rgba(211,47,47,.8)'; g.lineWidth = Math.max(2, (this.wallT || 0.25) * s); g.beginPath(); g.moveTo(this.X(this.chain.x), this.Y(this.chain.y)); g.lineTo(this.X(d.wall.x), this.Y(d.wall.y)); g.stroke();
        const L = Math.hypot(d.wall.x - this.chain.x, d.wall.y - this.chain.y);
        this.badge(`${L.toFixed(2)} م`, this.X((d.wall.x + this.chain.x) / 2), this.Y((d.wall.y + this.chain.y) / 2) - 18);
      }
    }
    if (d?.wall) { g.strokeStyle = d.wall.snapped ? '#8BD62A' : '#d32f2f'; g.lineWidth = 2; g.beginPath(); g.arc(this.X(d.wall.x), this.Y(d.wall.y), 10, 0, 7); g.stroke(); }
    if (d?.rect) {
      const r = d.rect; g.strokeStyle = '#d32f2f'; g.lineWidth = 2; g.setLineDash([6, 4]);
      g.strokeRect(this.X(Math.min(r.x1, r.x2)), this.Y(Math.max(r.y1, r.y2)), Math.abs(r.x2 - r.x1) * s, Math.abs(r.y2 - r.y1) * s); g.setLineDash([]);
      this.badge(`${Math.abs(r.x2 - r.x1).toFixed(2)} × ${Math.abs(r.y2 - r.y1).toFixed(2)} م`, this.X((r.x1 + r.x2) / 2), this.Y(Math.max(r.y1, r.y2)) - 16);
    }
    if (this.calPts) this.calPts.forEach(p => { g.fillStyle = '#d32f2f'; g.beginPath(); g.arc(this.X(p.x), this.Y(p.y), 7, 0, 7); g.fill(); });
  }
  hatch(r, fill, line) {
    const g = this.g, s = this.view.s;
    const x = this.X(Math.min(r.x1, r.x2)), y = this.Y(Math.max(r.y1, r.y2)), w = Math.abs(r.x2 - r.x1) * s, h = Math.abs(r.y2 - r.y1) * s;
    g.fillStyle = fill; g.fillRect(x, y, w, h);
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.strokeStyle = line; g.lineWidth = 1;
    for (let k = -h; k < w; k += 10) { g.beginPath(); g.moveTo(x + k, y + h); g.lineTo(x + k + h, y); g.stroke(); }
    g.restore();
  }
  badge(t, x, y) {
    const g = this.g; g.font = '800 14px Tajawal'; const w = g.measureText(t).width + 14;
    g.fillStyle = '#0E2A26'; g.beginPath(); g.roundRect(x - w / 2, y - 12, w, 24, 8); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(t, x, y + 5);
  }
}
