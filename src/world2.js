// Map 2: "지옥의 참호전 · 351고지" — our trench line, a cratered no-man's land, NK trench lines and the 351 hill.
import * as THREE from 'three';
import { toon } from './assets.js';

export const BOUNDS2 = { minX: -55, maxX: 55, minZ: -126, maxZ: 50 };
export const HILL351 = { x: 0, z: -100, top: 28, flat: 10, slope: 42, sx: 1.4 };
const HILLS2 = [HILL351, { x: -46, z: -66, top: 8, flat: 5, slope: 16, sx: 1 }, { x: 47, z: -74, top: 9, flat: 5, slope: 16, sx: 1 }, { x: 0, z: 58, top: 2.2, flat: 8, slope: 14, sx: 5 }];
const sstep = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const zig = (u, P, A) => A * (4 * Math.abs(u / P - Math.floor(u / P + 0.5)) - 1);

// ---- trench lines. 'x' lines run along x (z = f(x)), 'z' lines run along z (x = f(z)). side: +1 = enemy is toward +z
export const TRENCHES = [
  { id: 'A', axis: 'x', c: 30, P: 12, A: 1.6, ph: 0, from: -54, to: 54, side: -1, gaps: [-24, -8, 8, 24], bags: true },
  { id: 'N1', axis: 'x', c: -50, P: 12, A: 1.6, ph: 3, from: -54, to: 54, side: 1, gaps: [], bags: true },
  { id: 'N2', axis: 'x', c: -76, P: 10, A: 1.3, ph: 0, from: -26, to: 26, side: 1, gaps: [], bags: true },
  { id: 'cA1', axis: 'z', c: -14, P: 9, A: 1.0, ph: 0, from: 31, to: 46, comm: true },
  { id: 'cA2', axis: 'z', c: 17, P: 9, A: 1.0, ph: 2, from: 31, to: 46, comm: true },
  { id: 'cN1', axis: 'z', c: -6, P: 8, A: 1.0, ph: 0, from: -75, to: -51, comm: true },
  { id: 'cN2', axis: 'z', c: 9, P: 8, A: 0.8, ph: 3, from: -92, to: -77, comm: true },
];
export const RING = { x: 0, z: -100, r: 8.5 }; // trench ring around the summit (measured in the hill's stretched metric)
export const trenchZ = (id, x) => { const t = TRENCHES.find(t => t.id === id); return t.c + zig(x + t.ph, t.P, t.A); };
const D = 1.05, W = 1.25, F = 0.6;

const R0 = rng(351);
export const CRATERS2 = [];
for (let i = 0; i < 58; i++) { // no man's land is churned to mud
  const x = -52 + R0() * 104, z = -45 + R0() * 68, r = 1.5 + R0() * 2.1;
  if (TRENCHES.some(t => t.axis === 'x' && Math.abs(z - t.c) < r + 3.2)) continue;
  CRATERS2.push([x, z, r]);
}
for (let i = 0; i < 16; i++) { const x = -26 + R0() * 52, z = -96 + R0() * 40, r = 1.3 + R0() * 1.4; if (TRENCHES.some(t => t.axis === 'x' && Math.abs(z - t.c) < r + 3)) continue; if (Math.hypot(x / 1.4, z + 100) < RING.r + 4) continue; CRATERS2.push([x, z, r]); }
CRATERS2.sort((a, b) => a[1] - b[1]);

function baseHeight(x, z) {
  let h = 0;
  for (const H of HILLS2) { const hr = Math.hypot((x - H.x) / H.sx, z - H.z); if (hr < H.flat + H.slope) h += H.top * sstep(1 - (hr - H.flat) / H.slope); }
  h += Math.sin(x * 0.11 + z * 0.05) * 0.25 + Math.cos(z * 0.13 - x * 0.04) * 0.2;
  const dx = Math.max(0, Math.abs(x) - 62), dz = Math.max(0, z < 0 ? -z - 136 : z - 62);
  const d = Math.hypot(dx, dz);
  if (d > 0) { const n = Math.sin(x * 0.13) * Math.cos(z * 0.11) + Math.sin(x * 0.05 + z * 0.07); h += Math.min(30, Math.pow(d, 1.35) * 0.05) * (1 + 0.35 * n); }
  return h;
}
// returns { cut: depth factor 0..1, para: parapet height } at a point
function trenchAt(x, z) {
  let cut = 0, para = 0;
  for (const t of TRENCHES) {
    const u = t.axis === 'x' ? x : z, v = t.axis === 'x' ? z : x;
    if (u < t.from - 1.5 || u > t.to + 1.5) continue;
    const s = v - (t.c + zig(u + t.ph, t.P, t.A)); if (Math.abs(s) > 3) continue;
    const d = Math.abs(s) * 0.93;
    let g = sstep(Math.min(u - t.from, t.to - u) / 1.5 + 1);
    for (const gx of t.gaps || []) g *= sstep((Math.abs(u - gx) - 1.9) / 1.0);
    if (g <= 0) continue;
    cut = Math.max(cut, g * sstep((W - d) / (W - F)));
    if (t.comm) para = Math.max(para, g * 0.18 * Math.exp(-(((d - 1.7) / 0.5) ** 2)));
    else para = Math.max(para, g * (0.32 * Math.exp(-(((s * t.side - 1.75) / 0.45) ** 2)) + 0.16 * Math.exp(-(((s * t.side + 1.75) / 0.5) ** 2))));
  }
  const rr = Math.hypot((x - RING.x) / 1.4, z - RING.z); const dr = Math.abs(rr - RING.r) * 1.1;
  if (dr < 3) { cut = Math.max(cut, sstep((W - dr) / (W - F))); para = Math.max(para, 0.3 * Math.exp(-(((rr - RING.r - 1.75) / 0.45) ** 2))); }
  return { cut, para };
}
export function height2(x, z) {
  let h = baseHeight(x, z);
  for (const [cx, cz, R] of CRATERS2) {
    if (cz - z > R * 1.6) break; if (z - cz > R * 1.6) continue;
    const r = Math.hypot(x - cx, z - cz); if (r > R * 1.6) continue;
    h += -0.9 * sstep(1 - r / R) + 0.32 * Math.exp(-(((r - R) / 0.55) ** 2));
  }
  const t = trenchAt(x, z);
  return h - D * t.cut + t.para;
}

// ---- terrain colours: churned mud, scorched craters, trench floors
const mudA = new THREE.Color(0x5b4c38), mudB = new THREE.Color(0x6c5a40), grass = new THREE.Color(0x66703f), scorch = new THREE.Color(0x35312b), floorC = new THREE.Color(0x3f3426), sandC = new THREE.Color(0x8a7854), rock = new THREE.Color(0x77705f), tmp = new THREE.Color();
export function colorAt2(x, z) {
  tmp.copy(mudA).lerp(mudB, 0.5 + 0.5 * Math.sin(x * 0.23 + Math.cos(z * 0.19) * 2.2));
  if (z > 33) tmp.lerp(grass, sstep((z - 33) / 10) * 0.7);
  if (Math.abs(x) > 56 || z < -128) tmp.lerp(grass, 0.5);
  const hr = Math.hypot(x / HILL351.sx, z - HILL351.z); if (hr < 40) tmp.lerp(rock, sstep(1 - hr / 40) * 0.35);
  for (const [cx, cz, R] of CRATERS2) { if (Math.abs(cz - z) > R * 1.4) continue; const r = Math.hypot(x - cx, z - cz); if (r < R * 1.35) tmp.lerp(scorch, sstep(1 - r / (R * 1.35)) * 0.85); }
  const t = trenchAt(x, z); if (t.cut > 0) tmp.lerp(floorC, t.cut * 0.9); if (t.para > 0.08) tmp.lerp(sandC, Math.min(1, t.para * 2.2));
  return tmp;
}
// grid rows packed densely around trench lines so the trench profile renders cleanly
export function gridLines() {
  const xs = [], zs = [];
  for (let x = -65; x <= 65.001; x += 0.9) xs.push(x);
  const dense = z => TRENCHES.some(t => t.axis === 'x' && Math.abs(z - t.c) < t.A + 2.6) || (z < -86 && z > -114);
  for (let z = 60; z >= -140; ) { zs.push(z); z -= dense(z) ? (z < -86 && z > -114 ? 0.5 : 0.38) : 1.25; }
  return { xs, zs: zs.reverse() };
}

// ---- props: revetments, duckboards, sandbag parapets, wire belts, bunkers, wrecks, dead trees
export function layout2(k) {
  const { scene, M, R, gy, sandbagWall, wire, wreckTank, wreckTruck, tree, crate, rubblePile, sign, addBox, shadow, plumes } = k;
  const plank = toon(0x5b4630), plank2 = toon(0x4d3a27), duck = toon(0x6a5638), bagM = toon(0x8a7650), bagM2 = toon(0x786745);
  const bagGeo = new THREE.CapsuleGeometry(0.17, 0.5, 2, 6); bagGeo.rotateZ(Math.PI / 2); bagGeo.scale(1, 0.62, 1.15);
  let tilt = 0; const put = (geo, mat, x, y, z, ry) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(-tilt, ry, 0, 'YXZ'); scene.add(m); return m; };
  const floorY = (x, z) => gy(x, z);
  for (const t of TRENCHES) {
    // walk the zigzag vertex to vertex
    const pts = []; const step = t.P / 2; let u0 = Math.ceil((t.from + t.ph) / step) * step - t.ph;
    pts.push(t.from); for (let u = u0; u < t.to; u += step) if (u > t.from) pts.push(u); pts.push(t.to);
    for (let i = 0; i < pts.length - 1; i++) {
      const ua = pts[i], ub = pts[i + 1]; const pa = t.axis === 'x' ? [ua, t.c + zig(ua + t.ph, t.P, t.A)] : [t.c + zig(ua + t.ph, t.P, t.A), ua];
      const pb = t.axis === 'x' ? [ub, t.c + zig(ub + t.ph, t.P, t.A)] : [t.c + zig(ub + t.ph, t.P, t.A), ub];
      const mx = (pa[0] + pb[0]) / 2, mz = (pa[1] + pb[1]) / 2, len = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]);
      if ((t.gaps || []).some(g => g > ua - 0.6 && g < ub + 0.6)) continue;
      const ry = Math.atan2(pb[0] - pa[0], pb[1] - pa[1]); const nx = Math.cos(ry), nz = -Math.sin(ry); // normal
      const fa = floorY(pa[0], pa[1]), fb = floorY(pb[0], pb[1]); const fy = (fa + fb) / 2; tilt = Math.atan2(fb - fa, len);
      // duckboards
      put(new THREE.BoxGeometry(0.75, 0.06, len), duck, mx, fy + 0.04, mz, ry);
      for (let s = -len / 2 + 0.3; s < len / 2; s += 0.55) put(new THREE.BoxGeometry(0.85, 0.05, 0.1), plank2, mx + Math.sin(ry) * s, fy + 0.08, mz + Math.cos(ry) * s, ry);
      // plank revetments on both walls + posts
      for (const sd of [-1, 1]) {
        const wx = mx + nx * sd * 0.66, wz = mz + nz * sd * 0.66;
        put(new THREE.BoxGeometry(0.07, D + 0.05, len), sd > 0 ? plank : plank2, wx, fy + (D + 0.05) / 2, wz, ry);
        for (let s = -len / 2; s <= len / 2 + 0.01; s += len / Math.max(1, Math.round(len / 1.6))) put(new THREE.BoxGeometry(0.12, D + 0.35, 0.12), M.trunk, wx + Math.sin(ry) * s + nx * sd * 0.05, fy + (D + 0.35) / 2, wz + Math.cos(ry) * s + nz * sd * 0.05, ry);
      }
      tilt = 0;
      // sandbags along the parapet (enemy side)
      if (t.bags) {
        const sd = t.axis === 'x' ? Math.sign(nz) * t.side : 1; const bx = mx + nx * sd * 1.95, bz = mz + nz * sd * 1.95; const by = gy(bx, bz) - 0.08;
        const n = Math.floor(len / 0.76);
        for (let j = 0; j < n; j++) { if (j % 4 === 2) continue; const s = -len / 2 + 0.4 + j * 0.76; const qx = bx + Math.sin(ry) * s, qz = bz + Math.cos(ry) * s; put(bagGeo, j % 2 ? bagM : bagM2, qx, gy(qx, qz) - 0.06, qz, ry + Math.PI / 2); }
      }
    }
  }
  // summit ring revetment (polygon)
  { const N = 16; for (let i = 0; i < N; i++) { const a0 = i / N * 6.283, a1 = (i + 1) / N * 6.283;
    const p0 = [RING.x + Math.cos(a0) * RING.r * 1.4, RING.z + Math.sin(a0) * RING.r], p1 = [RING.x + Math.cos(a1) * RING.r * 1.4, RING.z + Math.sin(a1) * RING.r];
    const mx = (p0[0] + p1[0]) / 2, mz = (p0[1] + p1[1]) / 2, len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), ry = Math.atan2(p1[0] - p0[0], p1[1] - p0[1]); const fa = gy(p0[0], p0[1]), fb = gy(p1[0], p1[1]), fy = (fa + fb) / 2; tilt = Math.atan2(fb - fa, len);
    put(new THREE.BoxGeometry(0.75, 0.06, len), duck, mx, fy + 0.04, mz, ry);
    const nx = Math.cos(ry), nz = -Math.sin(ry); for (const sd of [-1, 1]) put(new THREE.BoxGeometry(0.07, D + 0.05, len), plank, mx + nx * sd * 0.62, fy + (D + 0.05) / 2, mz + nz * sd * 0.62, ry);
  } tilt = 0; }
  // wire belts: ours at z≈15, theirs at z≈-36 and on the slope
  for (const [x, z, len, ry] of [[-42, 15, 14, 0.05], [-16, 16, 12, -0.04], [16, 15.5, 12, 0.06], [42, 16, 14, -0.05],
    [-40, -35, 14, -0.06], [-14, -36, 14, 0.04], [14, -35.5, 14, -0.03], [40, -36, 14, 0.05], [-14, -64, 10, 0.12], [13, -66, 10, -0.1]]) wire(x, z, len, ry);
  // NK bunkers on trench 1 and the summit
  const bunker = (bx, bz, wdt, ry = 0) => {
    const g = new THREE.Group(); const by = gy(bx, bz);
    const back = new THREE.Mesh(new THREE.BoxGeometry(wdt, 2.2, 0.5), M.concrete); back.position.set(0, 1.1, -1.7);
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.2, 3.9), M.concrete); l.position.set(-wdt / 2 + 0.25, 1.1, 0);
    const r = l.clone(); r.position.x = wdt / 2 - 0.25;
    const front = new THREE.Mesh(new THREE.BoxGeometry(wdt, 1.0, 0.5), M.concrete); front.position.set(0, 0.5, 1.7);
    const top = new THREE.Mesh(new THREE.BoxGeometry(wdt, 0.5, 0.5), M.concrete); top.position.set(0, 1.95, 1.7);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(wdt + 0.6, 0.45, 4.5), M.conc3); roof.position.set(0, 2.42, 0);
    for (const m of [back, l, r, front, top, roof]) { shadow(m); g.add(m); }
    g.position.set(bx, by, bz); g.rotation.y = ry; scene.add(g); g.updateMatrixWorld(true); for (const m of [back, l, r, front, top, roof]) addBox(m);
  };
  bunker(-22, -55.5, 5.5, Math.PI); bunker(21, -55, 5.5, Math.PI); bunker(0, -106, 6, Math.PI);
  // our MG nests + dugout props behind our line
  sandbagWall(-31, 27.6, 3.8, 0.1, 3); sandbagWall(31, 27.4, 3.8, -0.1, 3); crate(-3, 36); crate(-2, 36.8, 0.8); crate(12, 37.5); crate(-20, 38);
  // wrecks in no man's land = the only real cover out there
  wreckTank(-30, 0, 0.6); wreckTank(26, -6, -0.4); wreckTank(-6, -22, 1.2); wreckTank(38, -26, 2.5); wreckTruck(-38, -16, 1.1); wreckTruck(9, 4, -0.7);
  for (const [x, z] of [[-18, -10], [13, -18], [-46, -28], [45, 4], [2, -30]]) rubblePile(x, z, 1.4, 5);
  // shattered tree stumps everywhere
  for (let i = 0; i < 26; i++) { const x = -50 + R() * 100, z = -44 + R() * 70; if (Math.abs(z - 30) < 4 || Math.abs(z + 50) < 4) continue; const h = 0.8 + R() * 2.2;
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.08 + R() * 0.06, 0.2, h, 5), M.burnt); s.position.set(x, gy(x, z) + h / 2, z); s.rotation.set((R() - 0.5) * 0.4, R() * 3, (R() - 0.5) * 0.4); scene.add(s); }
  for (const [x, z] of [[-30, -84], [32, -88], [-20, -110], [22, -112], [-48, 40], [46, 42], [-36, 44], [28, 46]]) tree(x, z, true);
  sign(3, -45.5, '351고지', 0.2); sign(-6, 34.5, '아군 1선', -0.1);
  plumes.push(new THREE.Vector3(-30, gy(-30, 0) + 2.6, 0), new THREE.Vector3(38, gy(38, -26) + 2.6, -26), new THREE.Vector3(0, gy(0, -100) + 3, -100));
}
