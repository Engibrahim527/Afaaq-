// Turns the JSON plan into a Three.js scene graph.
import * as THREE from 'three';
import { tex, label } from './textures.js';
import { buildFurniture, tree } from './furniture.js';
import { floorBBox, len, wallOpenings, slabHoles, stairInfo, guessKind } from './model.js';

const SLAB = 0.2;

function materials(model) {
  const std = o => new THREE.MeshStandardMaterial(o);
  const tiles = tex.tiles(); tiles.repeat.set(1 / 1.2, 1 / 1.2);
  const facadeMap = tex.facade();
  return {
    interior: std({ map: tex.plaster(), roughness: 0.92, color: 0xffffff }),
    exterior: std({ map: facadeMap, color: new THREE.Color(model.facade?.main || '#ECE3D3'), roughness: 0.85 }),
    accent: std({ color: new THREE.Color(model.facade?.accent || '#3A3F44'), roughness: 0.6 }),
    floor: std({ map: tiles, roughness: 0.35, metalness: 0.0 }),
    ceiling: std({ color: 0xf7f5f0, roughness: 0.95 }),
    stone: std({ map: tex.pavers(), roughness: 0.9, color: 0xdddddd }),
    frame: std({ color: 0x2d3033, roughness: 0.35, metalness: 0.6 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xa9c7d6, roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.28, envMapIntensity: 1.5, side: THREE.DoubleSide, depthWrite: false }),
    door: std({ map: tex.wood(), roughness: 0.55 }),
    mainDoor: std({ color: 0x3b2a1e, roughness: 0.4, metalness: 0.3 }),
    stair: std({ map: tex.marble(), roughness: 0.25 }),
    rail: std({ color: 0x1d1f22, roughness: 0.3, metalness: 0.8 }),
    roof: std({ color: 0xd7d2c8, roughness: 0.95 }),
    grass: std({ map: (() => { const t = tex.grass(); t.repeat.set(30, 30); return t; })(), roughness: 1 }),
    garden: std({ map: tex.grass(), roughness: 1 }),
    asphalt: std({ map: (() => { const t = tex.asphalt(); t.repeat.set(10, 2); return t; })(), roughness: 0.9 }),
    pavers: std({ map: (() => { const t = tex.pavers(); t.repeat.set(5, 10); return t; })(), roughness: 0.85 }),
    brick: std({ map: (() => { const t = tex.brick(); t.repeat.set(4, 1); return t; })(), roughness: 0.9 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1d6, emissiveIntensity: 0 }),
    line: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  };
}

function rectShape(bb, holes) {
  const s = new THREE.Shape();
  s.moveTo(bb.x1, -bb.y1); s.lineTo(bb.x2, -bb.y1); s.lineTo(bb.x2, -bb.y2); s.lineTo(bb.x1, -bb.y2); s.closePath();
  for (const h of holes) {
    const x1 = Math.max(bb.x1 + 0.01, Math.min(h.x1, h.x2)), x2 = Math.min(bb.x2 - 0.01, Math.max(h.x1, h.x2));
    const y1 = Math.max(bb.y1 + 0.01, Math.min(h.y1, h.y2)), y2 = Math.min(bb.y2 - 0.01, Math.max(h.y1, h.y2));
    if (x2 - x1 < 0.05 || y2 - y1 < 0.05) continue;
    const p = new THREE.Path(); p.moveTo(x1, -y1); p.lineTo(x1, -y2); p.lineTo(x2, -y2); p.lineTo(x2, -y1); p.closePath(); s.holes.push(p);
  }
  return s;
}

function flat(shape, mat, y) {
  const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat); m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; return m;
}
function slab(shape, depth, mat, y) {
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }), mat);
  m.rotation.x = -Math.PI / 2; m.position.y = y; m.castShadow = true; m.receiveShadow = true; return m;
}

/** A box spanning [a,b] along wall w, from y0 to y1 above the floor. */
function piece(group, w, a, b, y0, y1, t, mats, elev) {
  const L = len(w); if (b - a < 0.005 || y1 - y0 < 0.005) return null;
  const ux = (w.x2 - w.x1) / L, uy = (w.y2 - w.y1) / L;
  const ext0 = a <= 0.001 ? t / 2 : 0, ext1 = b >= L - 0.001 ? t / 2 : 0;
  const aa = a - ext0, bb = b + ext1, mid = (aa + bb) / 2;
  const m = new THREE.Mesh(new THREE.BoxGeometry(bb - aa, y1 - y0, t), mats);
  m.position.set(w.x1 + ux * mid, elev + (y0 + y1) / 2, w.y1 + uy * mid);
  m.rotation.y = -Math.atan2(uy, ux);
  m.castShadow = true; m.receiveShadow = true; group.add(m); return m;
}

export function buildHouse(model, opts = {}) {
  const mat = materials(model);
  const root = new THREE.Group();
  root.scale.z = -1; // plan y grows away from the street; mirrored so the 3D matches the drawn plan (not its mirror image)
  const floors = [];
  const lamps = [];
  const labels = new THREE.Group();
  const roofGroup = new THREE.Group();
  const furniture = new THREE.Group();
  const P = model.plot || { w: 10, l: 20 };

  // ---------- site ----------
  const site = new THREE.Group(); root.add(site);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), mat.grass);
  ground.rotation.x = -Math.PI / 2; ground.position.set(P.w / 2, -0.02, P.l / 2); ground.receiveShadow = true; site.add(ground);
  const yard = new THREE.Mesh(new THREE.PlaneGeometry(P.w, P.l), mat.pavers);
  yard.rotation.x = -Math.PI / 2; yard.position.set(P.w / 2, 0.005, P.l / 2); yard.receiveShadow = true; site.add(yard);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(80, 8), mat.asphalt);
  road.rotation.x = -Math.PI / 2; road.position.set(P.w / 2, 0.0, -5.6); road.receiveShadow = true; site.add(road);
  const walk = new THREE.Mesh(new THREE.BoxGeometry(80, 0.15, 1.6), mat.stone);
  walk.position.set(P.w / 2, 0.075, -0.8); walk.receiveShadow = true; site.add(walk);
  for (let x = -30; x < 40; x += 6) { // lane markings
    const d = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.15), mat.line); d.rotation.x = -Math.PI / 2; d.position.set(x, 0.01, -5.6); site.add(d);
  }
  [-4, 14, 26, -16].forEach((x, i) => site.add(tree(x, -0.8, 0.9 + (i % 2) * 0.2)));

  // boundary: solid front fence with a car gate, low walls at the sides/back where the house does not reach
  const g0 = model.floors[0]; const bb0 = floorBBox(g0) || { x1: 0, y1: 5, x2: P.w, y2: P.l - 1.25 };
  const garage = g0.rooms.find(r => (r.kind || guessKind(r.name)) === 'garage');
  const gateC = garage ? garage.x : P.w / 2, gw = 3.5;
  const siteSegs = [];
  const fenceH = 1.8;
  const fence = (x1, y1, x2, y2, h, m) => {
    const w = { x1, y1, x2, y2 }; const L = len(w); if (L < 0.05) return;
    piece(site, w, 0, L, 0, h, 0.2, [m, m, mat.accent, m, m, m], 0);
    siteSegs.push({ x1, y1, x2, y2, t: 0.2 });
  };
  fence(0, 0, Math.max(0, gateC - gw / 2), 0, fenceH, mat.exterior);
  fence(Math.min(P.w, gateC + gw / 2), 0, P.w, 0, fenceH, mat.exterior);
  if (bb0.y1 > 0.3) { fence(0, 0, 0, bb0.y1, 2.2, mat.brick); fence(P.w, 0, P.w, bb0.y1, 2.2, mat.brick); }
  if (bb0.y2 < P.l - 0.1) { fence(0, bb0.y2, 0, P.l, 2.2, mat.brick); fence(P.w, bb0.y2, P.w, P.l, 2.2, mat.brick); }
  fence(0, P.l, P.w, P.l, 2.2, mat.brick);
  // gate posts
  for (const x of [gateC - gw / 2, gateC + gw / 2]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.2, 0.4), mat.accent); p.position.set(x, 1.1, 0); p.castShadow = true; site.add(p); }
  model._site = siteSegs;

  // ---------- floors ----------
  model.floors.forEach((fl, fi) => {
    const g = new THREE.Group(); root.add(g);
    const bb = floorBBox(fl);
    const next = model.floors[fi + 1];
    const H = (next ? next.elev : fl.elev + fl.height) - fl.elev;
    const wallH = H - SLAB;
    floors.push({ group: g, elev: fl.elev, top: fl.elev + H, name: fl.name });
    if (!bb) return;
    const holes = fi === 0 ? [] : slabHoles(model, fi);
    const shape = rectShape({ x1: bb.x1 - 0.125, y1: bb.y1 - 0.125, x2: bb.x2 + 0.125, y2: bb.y2 + 0.125 }, holes);
    if (fi === 0) g.add(slab(shape, fl.elev, mat.stone, 0));
    else g.add(slab(shape, SLAB, [mat.ceiling, mat.exterior], fl.elev - SLAB));
    g.add(flat(rectShape(bb, holes), mat.floor, fl.elev + 0.003));
    (fl.voids || []).forEach(v => { if (fi === 0) g.add(flat(rectShape(v, []), mat.garden, fl.elev + 0.006)); });

    const cx = (bb.x1 + bb.x2) / 2, cy = (bb.y1 + bb.y2) / 2;
    fl.walls.forEach((w, wi) => {
      const L = len(w); if (L < 0.02) return;
      const onEdge = (Math.abs(w.y1 - w.y2) < 0.01 && (Math.abs(w.y1 - bb.y1) < 0.01 || Math.abs(w.y1 - bb.y2) < 0.01)) ||
        (Math.abs(w.x1 - w.x2) < 0.01 && (Math.abs(w.x1 - bb.x1) < 0.01 || Math.abs(w.x1 - bb.x2) < 0.01));
      const ux = (w.x2 - w.x1) / L, uy = (w.y2 - w.y1) / L;
      // which face (+z / -z in the box's frame) points out of the house
      const th = Math.atan2(uy, ux); const nx = Math.sin(-th), ny = Math.cos(-th);
      const mx = (w.x1 + w.x2) / 2, my = (w.y1 + w.y2) / 2;
      const outPlus = ((mx + nx - cx) ** 2 + (my + ny - cy) ** 2) > ((mx - nx - cx) ** 2 + (my - ny - cy) ** 2);
      const inner = mat.interior, outer = onEdge ? mat.exterior : mat.interior;
      const mats = [inner, inner, inner, inner, outPlus ? outer : inner, outPlus ? inner : outer];
      let a = 0;
      for (const o of wallOpenings(fl, wi)) {
        const oa = Math.max(0, o.a), ob = Math.min(L, o.b);
        piece(g, w, a, oa, 0, wallH, w.t, mats, fl.elev);
        piece(g, w, oa, ob, 0, o.sill, w.t, mats, fl.elev);
        piece(g, w, oa, ob, o.sill + o.h, wallH, w.t, mats, fl.elev);
        a = ob;
        // frames, glass and doors
        const midA = (oa + ob) / 2, px = w.x1 + ux * midA, py = w.y1 + uy * midA;
        const og = new THREE.Group(); og.position.set(px, fl.elev, py); og.rotation.y = -th; g.add(og);
        const ow = ob - oa;
        const fr = (fw, fh, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, w.t + 0.02), mat.frame); m.position.set(x, y, 0); m.castShadow = true; og.add(m); };
        if (o.type === 'window') {
          fr(ow, 0.06, 0, o.sill + 0.03); fr(ow, 0.06, 0, o.sill + o.h - 0.03); fr(0.06, o.h, -ow / 2 + 0.03, o.sill + o.h / 2); fr(0.06, o.h, ow / 2 - 0.03, o.sill + o.h / 2);
          if (ow > 1.2) fr(0.05, o.h, 0, o.sill + o.h / 2);
          const gl = new THREE.Mesh(new THREE.PlaneGeometry(ow - 0.08, o.h - 0.08), mat.glass); gl.position.set(0, o.sill + o.h / 2, 0); og.add(gl);
          if (onEdge) { // modern accent frame on the facade
            const dz = (outPlus ? 1 : -1) * (w.t / 2 + 0.05);
            const af = (fw, fh, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, 0.1), mat.accent); m.position.set(x, y, dz); m.castShadow = true; og.add(m); };
            af(ow + 0.3, 0.15, 0, o.sill - 0.075); af(ow + 0.3, 0.15, 0, o.sill + o.h + 0.075); af(0.15, o.h, -ow / 2 - 0.075, o.sill + o.h / 2); af(0.15, o.h, ow / 2 + 0.075, o.sill + o.h / 2);
          }
        } else {
          fr(ow, 0.08, 0, o.h - 0.04); fr(0.07, o.h, -ow / 2 + 0.035, o.h / 2); fr(0.07, o.h, ow / 2 - 0.035, o.h / 2);
          const lw = ow - 0.14;
          const hinge = new THREE.Group(); hinge.position.set(-ow / 2 + 0.07, 0, 0); og.add(hinge);
          const leaf = new THREE.Mesh(new THREE.BoxGeometry(lw, o.h - 0.1, 0.05), (onEdge || o.main) ? mat.mainDoor : mat.door);
          leaf.position.set(lw / 2, (o.h - 0.1) / 2, 0); leaf.castShadow = true; hinge.add(leaf);
          hinge.rotation.y = (outPlus ? -1 : 1) * THREE.MathUtils.degToRad(80);
          const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), mat.rail); knob.position.set(lw - 0.08, 1.0, 0.05); hinge.add(knob);
          if (onEdge) { // canopy over exterior doors
            const dz = (outPlus ? 1 : -1) * (w.t / 2 + 0.45);
            const c = new THREE.Mesh(new THREE.BoxGeometry(ow + 0.8, 0.15, 0.9), mat.accent); c.position.set(0, o.h + 0.25, dz); c.castShadow = true; og.add(c);
          }
        }
      }
      piece(g, w, a, L, 0, wallH, w.t, mats, fl.elev);
    });

    // stairs
    fl.stairs.forEach(st => g.add(buildStair(st, fl.elev, H, mat)));

    // rooms: furniture, lamps, labels
    fl.rooms.forEach(r => {
      const kind = r.kind || guessKind(r.name);
      const onGround = kind === 'garage';
      const f = buildFurniture({ ...r, kind }, H);
      f.position.set(r.x, onGround ? 0.01 : fl.elev + 0.004, r.y); f.userData.furn = true; (onGround ? site : g).add(f);
      if (kind !== 'garage' && kind !== 'garden' && kind !== 'balcony') {
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 24), mat.lamp);
        lamp.position.set(r.x, fl.elev + wallH - 0.03, r.y); g.add(lamp);
        lamps.push({ x: r.x, y: fl.elev + wallH - 0.25, z: r.y, floor: fi });
      }
      const lb = label(r.name, { size: 56, bg: 'rgba(11,110,95,.9)' });
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: lb.tex, depthTest: false, transparent: true }));
      sp.scale.set(0.5 * lb.aspect, 0.5, 1); sp.position.set(r.x, (onGround ? 0 : fl.elev) + 1.2, r.y); sp.renderOrder = 10;
      sp.userData.floor = fi; labels.add(sp);
    });
  });

  // roof + parapet
  const top = model.floors[model.floors.length - 1];
  const tb = floorBBox(top);
  if (tb) {
    const H = top.height; const ry = top.elev + H;
    const holes = []; model.floors.forEach(f => (f.voids || []).forEach(v => holes.push(v)));
    const rs = rectShape({ x1: tb.x1 - 0.125, y1: tb.y1 - 0.125, x2: tb.x2 + 0.125, y2: tb.y2 + 0.125 }, holes);
    roofGroup.add(slab(rs, SLAB, [mat.ceiling, mat.exterior], ry - SLAB));
    roofGroup.add(flat(rectShape(tb, holes), mat.roof, ry + 0.003));
    const pr = [[tb.x1, tb.y1, tb.x2, tb.y1], [tb.x2, tb.y1, tb.x2, tb.y2], [tb.x2, tb.y2, tb.x1, tb.y2], [tb.x1, tb.y2, tb.x1, tb.y1]];
    pr.forEach(([x1, y1, x2, y2], i) => {
      const w = { x1, y1, x2, y2 };
      const m = i === 0 ? mat.accent : mat.exterior;
      piece(roofGroup, w, 0, len(w), 0, 1.1, 0.25, [m, m, mat.accent, m, m, m], ry);
    });
    // a slim cornice band at each floor line on the facade
    model.floors.forEach((f, i) => {
      if (i === 0) return;
      const b = new THREE.Mesh(new THREE.BoxGeometry(tb.x2 - tb.x1 + 0.45, 0.2, 0.18), mat.accent);
      b.position.set((tb.x1 + tb.x2) / 2, f.elev - 0.1, tb.y1 - 0.2); b.castShadow = true; root.add(b);
    });
  }
  root.add(roofGroup);
  root.add(furniture);
  root.add(labels);
  return { root, floors, roof: roofGroup, labels, lamps, furniture, lampMat: mat.lamp, glass: mat.glass };
}

function buildStair(st, h0, H, mat) {
  const g = new THREE.Group();
  const inf = stairInfo(st, H);
  const n = inf.perFlight, rise = H / (n * 2), tread = inf.run / n;
  // local frame: s along the flight direction, a across. Build in local then map.
  const local = new THREE.Group(); g.add(local);
  const ang = { '+x': 0, '-x': Math.PI, '+y': -Math.PI / 2, '-y': Math.PI / 2 }[st.dir];
  const alongX = inf.alongX;
  // origin at the start end, lane 0 at the lower coordinate
  let ox, oz;
  if (st.dir === '+x') { ox = st.x1; oz = st.y1; } else if (st.dir === '-x') { ox = st.x2; oz = st.y1; }
  else if (st.dir === '+y') { ox = st.x1; oz = st.y1; } else { ox = st.x1; oz = st.y2; }
  local.position.set(ox, h0, oz); local.rotation.y = ang;
  // lane axis in local space: after rotation, local +z maps to world... compute sign so lane 0 is at lower world coordinate
  const laneSign = (() => {
    const v = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
    return alongX ? Math.sign(v.z) || 1 : Math.sign(v.x) || 1;
  })();
  const laneZ = l => laneSign * (l === 0 ? inf.lane / 2 : inf.lane * 1.5);
  const step = (s0, a, y) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(tread + 0.02, 0.04, inf.lane - 0.04), mat.stair);
    m.position.set(s0 + tread / 2, y - 0.02, a); m.castShadow = true; m.receiveShadow = true; local.add(m);
    const riser = new THREE.Mesh(new THREE.BoxGeometry(0.02, rise, inf.lane - 0.04), mat.interior);
    riser.position.set(s0, y - rise / 2, a); local.add(riser);
  };
  for (let i = 0; i < n; i++) {
    step(i * tread, laneZ(st.first), (i + 1) * rise);
    step(inf.run - (i + 1) * tread, laneZ(1 - st.first), H / 2 + (i + 1) * rise);
  }
  // landing
  const land = new THREE.Mesh(new THREE.BoxGeometry(inf.land, 0.2, inf.Wd), mat.stair);
  land.position.set(inf.run + inf.land / 2, H / 2 - 0.1, laneSign * inf.Wd / 2); land.castShadow = true; land.receiveShadow = true; local.add(land);
  // stringers (concrete under the flights)
  const flightLen = Math.hypot(inf.run, H / 2);
  const tilt = Math.atan2(H / 2, inf.run);
  for (const l of [st.first, 1 - st.first]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(flightLen, 0.18, inf.lane - 0.04), mat.interior);
    const up = l === st.first;
    s.position.set(inf.run / 2, H / 4 - 0.15 + (up ? 0 : H / 2), laneZ(l)); s.rotation.z = up ? tilt : -tilt; s.castShadow = true; local.add(s);
  }
  // middle wall between the flights + handrail
  const mid = new THREE.Mesh(new THREE.BoxGeometry(inf.run, H, 0.1), mat.interior);
  mid.position.set(inf.run / 2, H / 2, laneSign * inf.lane); mid.castShadow = true; local.add(mid);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(flightLen, 0.05, 0.05), mat.rail);
  rail.position.set(inf.run / 2, H / 4 + 0.9, laneZ(st.first) - laneSign * (inf.lane / 2 - 0.05)); rail.rotation.z = tilt; local.add(rail);
  return g;
}
