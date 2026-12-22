// Map 3 "야간 강하 작전": one long night map — ROK base → trench belt → mountains → hill A → hill B (NK HQ).
// Terrain is analytic (height3) and streamed in 80 m chunks with LOD; only chunks near the player are built.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toon, toonRamp } from './assets.js';

export const BOUNDS3 = { minX: -175, maxX: 175, minZ: -712, maxZ: 612 };
export const HILL_A = { x: 0, z: -290, top: 125, flat: 16, slope: 115 };
export const HILL_B = { x: 18, z: -590, top: 195, flat: 18, slope: 140 };
const sstep = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
export function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const zig = (u, P, A) => A * (4 * Math.abs(u / P - Math.floor(u / P + 0.5)) - 1);

// ---- value noise
function hash(i, j) { let h = (i * 374761393 + j * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j; const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}
const ridge = (x, z) => 1 - Math.abs(vnoise(x, z) * 2 - 1);

// corridor centre line (the valley the fighting flows through)
export const corridorX = z => 22 * Math.sin(z * 0.0062) + (z < -100 && z > -200 ? -10 : 0);
// zone weights along z
const wBase = z => sstep((z - 440) / 30), wTrench = z => sstep((z - 190) / 30) * (1 - wBase(z)), wMount = z => sstep((z + 170) / 40) * (1 - sstep((z - 190) / 30));

// ---- trenches: ROK line + two NK lines in the trench belt, ring trenches on both hills
export const TRENCHES3 = [
  { id: 'R', c: 425, P: 12, A: 1.6, ph: 0, from: -95, to: 95, side: -1, gaps: [-40, -12, 12, 40] },
  { id: 'N1', c: 318, P: 12, A: 1.6, ph: 3, from: -105, to: 105, side: 1, gaps: [-30, 0, 30] },
  { id: 'N2', c: 246, P: 10, A: 1.3, ph: 0, from: -100, to: 100, side: 1, gaps: [-20, 20] },
];
export const RINGS3 = [{ h: HILL_A, r: 34 }, { h: HILL_A, r: 70 }, { h: HILL_B, r: 38 }, { h: HILL_B, r: 82 }];
export const trenchZ3 = (id, x) => { const t = TRENCHES3.find(t => t.id === id); return t.c + zig(x + t.ph, t.P, t.A); };
const TD = 1.05, TW = 1.25, TF = 0.6;
const R0 = rng(2026);
export const CRATERS3 = [];
for (let i = 0; i < 150; i++) { const x = -100 + R0() * 200, z = 205 + R0() * 210, r = 1.6 + R0() * 2.4; if (TRENCHES3.some(t => Math.abs(z - t.c) < r + 3.5)) continue; CRATERS3.push([x, z, r]); }
CRATERS3.sort((a, b) => a[1] - b[1]);

function trenchAt(x, z) {
  let cut = 0, para = 0;
  if (z > 200 && z < 440) for (const t of TRENCHES3) {
    if (Math.abs(z - t.c) > 4.5 || x < t.from - 1.5 || x > t.to + 1.5) continue;
    const s = z - (t.c + zig(x + t.ph, t.P, t.A)); if (Math.abs(s) > 3) continue; const d = Math.abs(s) * 0.93;
    let g = sstep(Math.min(x - t.from, t.to - x) / 1.5 + 1); for (const gx of t.gaps) g *= sstep((Math.abs(x - gx) - 1.9) / 1.0); if (g <= 0) continue;
    cut = Math.max(cut, g * sstep((TW - d) / (TW - TF)));
    para = Math.max(para, g * (0.32 * Math.exp(-(((s * t.side - 1.75) / 0.45) ** 2)) + 0.16 * Math.exp(-(((s * t.side + 1.75) / 0.5) ** 2))));
  }
  for (const R of RINGS3) {
    const H = R.h; if (Math.abs(z - H.z) > R.r + 4 || Math.abs(x - H.x) > R.r + 4) continue;
    const rr = Math.hypot(x - H.x, z - H.z), dr = Math.abs(rr - R.r) * 1.05; if (dr > 3) continue;
    const gap = Math.abs(Math.atan2(x - H.x, z - H.z)) < 0.08 ? 0 : 1; // a gap on the south side for the path up
    cut = Math.max(cut, gap * sstep((TW - dr) / (TW - TF))); para = Math.max(para, gap * 0.3 * Math.exp(-(((rr - R.r - 1.75) / 0.45) ** 2)));
  }
  return { cut, para };
}
function hillH(H, x, z) { const r = Math.hypot(x - H.x, z - H.z); if (r > H.flat + H.slope) return 0; const t = sstep(1 - (r - H.flat) / H.slope); return H.top * Math.pow(t, 0.85); }

// full height function (no trenches/craters) — cheap enough for the far mesh too
function baseH(x, z) {
  const cx = corridorX(z), d = Math.abs(x - cx);
  const half = lerp(lerp(62, 78, wTrench(z) + wBase(z)), 46, wMount(z) * (1 - wTrench(z)));
  // valley walls / side mountains
  const side = Math.max(0, d - half); let h = Math.pow(side, 1.25) * 0.55 * (0.8 + 0.5 * vnoise(x * 0.02, z * 0.02)); h = h > 120 ? 120 + (h - 120) * 0.25 : h;
  h += (ridge(x * 0.012, z * 0.012) * 40 + ridge(x * 0.03 + 7, z * 0.03) * 14) * sstep(side / 35);
  // mountain belt: rugged foothills inside the valley
  const wm = wMount(z) * (1 - wTrench(z)); if (wm > 0) h += wm * (ridge(x * 0.018 + 3, z * 0.018) * 34 + vnoise(x * 0.06, z * 0.06) * 8) * sstep((d - 10) / 25);
  // the two steep hills (and the saddle between)
  h = Math.max(h, hillH(HILL_A, x, z) + vnoise(x * 0.08, z * 0.08) * 4 * sstep((Math.hypot(x - HILL_A.x, z - HILL_A.z) - 20) / 20));
  h = Math.max(h, hillH(HILL_B, x, z) + vnoise(x * 0.07 + 5, z * 0.07) * 5 * sstep((Math.hypot(x - HILL_B.x, z - HILL_B.z) - 22) / 20));
  const saddle = Math.exp(-(((z + 440) / 60) ** 2)) * Math.exp(-(((x - cx) / 70) ** 2)) * 55; h = Math.max(h, saddle);
  if (z < -170) h = Math.max(h, 18 * vnoise(x * 0.03, z * 0.03) * sstep((-z - 170) / 50));
  // base & trench belt: gentle rolls
  h += (wBase(z) * 2.2 + wTrench(z) * 0.5) * (vnoise(x * 0.05, z * 0.05) - 0.5);
  // map ends: hard walls of mountains
  const edge = Math.max(0, Math.abs(x) - 160) + Math.max(0, z - 600) + Math.max(0, -700 - z); h += Math.min(70, edge * 2.2);
  return h;
}
export function height3(x, z) {
  let h = baseH(x, z);
  if (z > 200 && z < 420) for (const [cx, cz, R] of CRATERS3) {
    if (cz - z > R * 1.6) break; if (z - cz > R * 1.6) continue;
    const r = Math.hypot(x - cx, z - cz); if (r > R * 1.6) continue;
    h += -0.9 * sstep(1 - r / R) + 0.32 * Math.exp(-(((r - R) / 0.55) ** 2));
  }
  const t = trenchAt(x, z); return h - TD * t.cut + t.para;
}
export function slope3(x, z) { const e = 0.8; return Math.hypot(height3(x + e, z) - height3(x - e, z), height3(x, z + e) - height3(x, z - e)) / (2 * e); }

// ---- colours (night: everything a bit darker / bluer)
const C = { grass: new THREE.Color(0x46532f), grass2: new THREE.Color(0x56603a), mud: new THREE.Color(0x4d4132), mud2: new THREE.Color(0x5a4b37), rock: new THREE.Color(0x6a675e), rock2: new THREE.Color(0x58564f),
  snow: new THREE.Color(0xc9ccd0), scorch: new THREE.Color(0x2d2a25), floor: new THREE.Color(0x3a3024), sand: new THREE.Color(0x7d6d4d) };
const tc = new THREE.Color();
function colorAt3(x, z, h, sl, detailed) {
  tc.copy(C.grass).lerp(C.grass2, vnoise(x * 0.08, z * 0.08));
  const wt = wTrench(z); if (wt > 0) tc.lerp(tc.clone().copy(C.mud).lerp(C.mud2, vnoise(x * 0.2, z * 0.2)), wt * 0.9);
  if (sl > 0.75) tc.lerp(vnoise(x * 0.3, z * 0.3) > 0.5 ? C.rock : C.rock2, sstep((sl - 0.75) / 0.6));
  if (h > 165) tc.lerp(C.snow, sstep((h - 165) / 45) * (sl < 1.2 ? 0.7 : 0.2));
  if (detailed && z > 200 && z < 420) {
    for (const [cx, cz, R] of CRATERS3) { if (Math.abs(cz - z) > R * 1.4) continue; const r = Math.hypot(x - cx, z - cz); if (r < R * 1.35) tc.lerp(C.scorch, sstep(1 - r / (R * 1.35)) * 0.85); }
  }
  if (detailed) { const t = trenchAt(x, z); if (t.cut > 0) tc.lerp(C.floor, t.cut * 0.9); if (t.para > 0.08) tc.lerp(C.sand, Math.min(1, t.para * 2.2)); }
  return tc;
}

// ---- terrain meshes
export const CH = 80, CX0 = -200, CZ0 = -720, NCX = 5, NCZ = 17;
const groundMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp });
function buildGrid(xs, zs, detailed, skirt) {
  const nx = xs.length, nz = zs.length; const N = nx * nz; const extra = skirt ? 2 * (nx + nz) : 0;
  const pos = new Float32Array((N + extra) * 3), col = new Float32Array((N + extra) * 3);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = xs[i], z = zs[j], k = (j * nx + i) * 3; const h = detailed ? height3(x, z) : baseH(x, z) - 7; pos[k] = x; pos[k + 1] = h; pos[k + 2] = z;
    const e = detailed ? 1.2 : 8; const sl = detailed ? Math.hypot(height3(x + e, z) - h, height3(x, z + e) - h) / e : 0.5;
    const c = colorAt3(x, z, h, sl, detailed); col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b;
  }
  const idx = [];
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx.push(a, c, b, b, c, d); }
  if (skirt) { // hang a skirt off the border so LOD seams never show holes
    const ring = []; for (let i = 0; i < nx; i++) ring.push(i); for (let j = 1; j < nz; j++) ring.push(j * nx + nx - 1); for (let i = nx - 2; i >= 0; i--) ring.push((nz - 1) * nx + i); for (let j = nz - 2; j > 0; j--) ring.push(j * nx);
    ring.forEach((v, r) => { const k = (N + r) * 3; pos[k] = pos[v * 3]; pos[k + 1] = pos[v * 3 + 1] - 9; pos[k + 2] = pos[v * 3 + 2]; col[k] = col[v * 3]; col[k + 1] = col[v * 3 + 1]; col[k + 2] = col[v * 3 + 2]; });
    for (let r = 0; r < ring.length; r++) { const a = ring[r], b = ring[(r + 1) % ring.length], a2 = N + r, b2 = N + (r + 1) % ring.length; idx.push(a, b, a2, b, b2, a2, a, a2, b, b, a2, b2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, (N + extra) * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(col.subarray(0, (N + extra) * 3), 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function chunkGrid(ci, cj, lod) {
  const x0 = CX0 + ci * CH, z0 = CZ0 + cj * CH; const res = [1.6, 3.2, 8][lod];
  const xs = [], zs = []; for (let x = x0; x <= x0 + CH + 0.001; x += res) xs.push(x);
  if (lod === 0) { // pack rows densely across trench lines / near hill rings
    const dense = z => TRENCHES3.some(t => Math.abs(z - t.c) < t.A + 2.6);
    for (let z = z0; z < z0 + CH - 0.001;) { zs.push(z); z += dense(z) ? 0.42 : (z > 200 && z < 430 ? 1.3 : res); } zs.push(z0 + CH);
    if (x0 + CH > -110 && x0 < 110 && z0 + CH > 200 && z0 < 440) { xs.length = 0; for (let x = x0; x <= x0 + CH + 0.001; x += 1.25) xs.push(x); }
  } else for (let z = z0; z <= z0 + CH + 0.001; z += res) zs.push(z);
  return buildGrid(xs, zs, true, true);
}
export function buildFarMesh() { // whole map, coarse, sunk below the detailed chunks
  const xs = [], zs = []; for (let x = -340; x <= 340; x += 10) xs.push(x); for (let z = -860; z <= 760; z += 10) zs.push(z);
  const m = new THREE.Mesh(buildGrid(xs, zs, false, false), groundMat); m.name = 'far'; return m;
}

// ---- props per chunk (deterministic)
const MAT = { plank: toon(0x4a3a28), plank2: toon(0x3f3122), duck: toon(0x574631), bag: toon(0x76664a), bag2: toon(0x675a40), rock: toon(0x67645c), rock2: toon(0x56544d), pine: toon(0x2c3d2a), pine2: toon(0x34472f), trunk: toon(0x3d2f22),
  burnt: toon(0x222018), conc: toon(0x7a7a74), conc2: toon(0x66665f), wire: toon(0x55554f), metal: toon(0x4b4f4a), wood: toon(0x5b4630), tent: toon(0x4b5236) };
export { MAT };
// one draw call per chunk: every prop's material colour is baked into vertex colours and merged into a single mesh
export const propMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp });
export function mergeColored(list) { // list of {geo, mat|color, m: Matrix4}
  const gs = []; const c = new THREE.Color();
  for (const it of list) { let g = it.geo.clone(); g.applyMatrix4(it.m); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); if (g.index) g = g.toNonIndexed();
    c.copy(it.color || it.mat.color); const n = g.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); gs.push(g); }
  const mg = gs.length ? mergeGeometries(gs, false) : null; gs.forEach(g => g.dispose()); return mg ? new THREE.Mesh(mg, propMat) : null;
}
function addMerged(group, list) { const m = mergeColored(list); if (m) group.add(m); }
const G = { box: new THREE.BoxGeometry(1, 1, 1), bag: (() => { const g = new THREE.CapsuleGeometry(0.17, 0.5, 2, 6); g.rotateZ(Math.PI / 2); g.scale(1, 0.62, 1.15); return g; })(),
  rock: new THREE.DodecahedronGeometry(1, 0), cone: new THREE.ConeGeometry(1, 1, 6), cyl: new THREE.CylinderGeometry(1, 1, 1, 6), coil: new THREE.TorusGeometry(0.4, 0.03, 3, 10) };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
function M4(x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) { _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e); return new THREE.Matrix4().compose(_v.set(x, y, z), _q, _s.set(sx, sy, sz)); }

export function buildChunkProps(ci, cj) {
  const x0 = CX0 + ci * CH, z0 = CZ0 + cj * CH, R = rng(ci * 7919 + cj * 104729 + 17);
  const items = [], boxes = [], loot = [];
  const inChunk = (x, z) => x >= x0 && x < x0 + CH && z >= z0 && z < z0 + CH;
  const gy = height3;
  const solid = (x, y, z, sx, sy, sz, mat, ry = 0) => { items.push({ geo: G.box, mat, m: M4(x, y, z, sx, sy, sz, 0, ry) }); const b = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(x, y, z), new THREE.Vector3(Math.abs(Math.cos(ry)) * sx + Math.abs(Math.sin(ry)) * sz, sy, Math.abs(Math.sin(ry)) * sx + Math.abs(Math.cos(ry)) * sz)); boxes.push(b); };
  // trench revetments inside this chunk
  for (const t of TRENCHES3) {
    if (t.c < z0 - 3 || t.c > z0 + CH + 3) continue; const step = t.P / 2;
    for (let u = Math.ceil((Math.max(t.from, x0) + t.ph) / step) * step - t.ph - step; u < Math.min(t.to, x0 + CH); u += step) {
      const ua = Math.max(u, t.from), ub = Math.min(u + step, t.to); if (ub - ua < 0.5 || ua < x0 - step) continue; if (!inChunk((ua + ub) / 2, t.c)) continue;
      if (t.gaps.some(g => g > ua - 0.6 && g < ub + 0.6)) continue;
      const pa = [ua, t.c + zig(ua + t.ph, t.P, t.A)], pb = [ub, t.c + zig(ub + t.ph, t.P, t.A)]; const mx = (pa[0] + pb[0]) / 2, mz = (pa[1] + pb[1]) / 2, len = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]);
      const ry = Math.atan2(pb[0] - pa[0], pb[1] - pa[1]), nx = Math.cos(ry), nz = -Math.sin(ry); const fa = gy(pa[0], pa[1]), fb = gy(pb[0], pb[1]), fy = (fa + fb) / 2, tilt = Math.atan2(fb - fa, len);
      items.push({ geo: G.box, mat: MAT.duck, m: M4(mx, fy + 0.04, mz, 0.75, 0.06, len, -tilt, ry) });
      for (const sd of [-1, 1]) items.push({ geo: G.box, mat: sd > 0 ? MAT.plank : MAT.plank2, m: M4(mx + nx * sd * 0.66, fy + (TD + 0.05) / 2, mz + nz * sd * 0.66, 0.07, TD + 0.05, len, -tilt, ry) });
      for (let s = -len / 2; s <= len / 2 + 0.01; s += len / 3) for (const sd of [-1, 1]) items.push({ geo: G.box, mat: MAT.trunk, m: M4(mx + Math.sin(ry) * s + nx * sd * 0.7, fy + (TD + 0.35) / 2, mz + Math.cos(ry) * s + nz * sd * 0.7, 0.12, TD + 0.35, 0.12, 0, ry) });
      const sd = Math.sign(nz) * t.side; const n = Math.floor(len / 0.76);
      for (let j = 0; j < n; j++) { if (j % 4 === 2) continue; const s = -len / 2 + 0.4 + j * 0.76; const qx = mx + nx * sd * 1.95 + Math.sin(ry) * s, qz = mz + nz * sd * 1.95 + Math.cos(ry) * s; items.push({ geo: G.bag, mat: j % 2 ? MAT.bag : MAT.bag2, m: M4(qx, gy(qx, qz) - 0.06, qz, 1, 1, 1, 0, ry + Math.PI / 2) }); }
    }
  }
  const zc = z0 + CH / 2;
  // trench belt: wire, wrecks, dead stumps
  if (zc > 200 && zc < 440) {
    for (let i = 0; i < 3; i++) { const x = x0 + 8 + R() * (CH - 16), z = z0 + 8 + R() * (CH - 16); if (TRENCHES3.some(t => Math.abs(z - t.c) < 6)) continue;
      const ry = (R() - 0.5) * 0.3; for (let k = -5; k <= 5; k += 1.2) { const px = x + Math.cos(ry) * k, pz = z - Math.sin(ry) * k; items.push({ geo: G.coil, mat: MAT.wire, m: M4(px, gy(px, pz) + 0.38, pz, 1, 1, 1, 0, ry + Math.PI / 2) }); }
      for (let k = -5; k <= 5; k += 2.5) { const px = x + Math.cos(ry) * k, pz = z - Math.sin(ry) * k; items.push({ geo: G.box, mat: MAT.trunk, m: M4(px, gy(px, pz) + 0.5, pz, 0.08, 1, 0.08) }); } }
    for (let i = 0; i < 6; i++) { const x = x0 + R() * CH, z = z0 + R() * CH, h = 0.8 + R() * 2; if (TRENCHES3.some(t => Math.abs(z - t.c) < 4)) continue; items.push({ geo: G.cyl, mat: MAT.burnt, m: M4(x, gy(x, z) + h / 2, z, 0.12, h, 0.12, (R() - 0.5) * 0.4, R() * 3, (R() - 0.5) * 0.4) }); }
    if (R() < 0.55) { const x = x0 + 15 + R() * 50, z = z0 + 15 + R() * 50; if (!TRENCHES3.some(t => Math.abs(z - t.c) < 8)) { const ry = R() * 6; const y = gy(x, z); solid(x, y + 1.0, z, 3.4, 2.0, 6.6, MAT.burnt, ry); items.push({ geo: G.box, mat: MAT.burnt, m: M4(x, y + 2.4, z, 2.2, 0.9, 2.6, 0, ry + 0.5) }); loot.push([x + 3, z + 1]); } }
  }
  // base zone: tents, containers, sandbag walls
  if (zc > 440) {
    for (let i = 0; i < 4; i++) { const x = x0 + 10 + R() * (CH - 20), z = z0 + 10 + R() * (CH - 20); if (Math.abs(x - corridorX(z)) > 70 || Math.abs(x) < 9 && z > 520) continue; const y = gy(x, z), ry = Math.round(R() * 4) * Math.PI / 2;
      if (R() < 0.5) { solid(x, y + 1.3, z, 2.4, 2.6, 6, R() < 0.5 ? MAT.metal : MAT.tent, ry); loot.push([x + 2.6, z]); } else { items.push({ geo: G.cone, mat: MAT.tent, m: M4(x, y + 1.3, z, 3, 2.6, 3, 0, ry) }); } }
  }
  // mountains & hills: rocks, pines, ruined houses / bunkers with loot
  if (zc < 210) {
    const nR = 10, nT = zc > -180 ? 16 : 8;
    for (let i = 0; i < nR; i++) { const x = x0 + R() * CH, z = z0 + R() * CH, s = 0.8 + R() * 2.6; const y = gy(x, z); items.push({ geo: G.rock, mat: R() < 0.5 ? MAT.rock : MAT.rock2, m: M4(x, y + s * 0.3, z, s, s * 0.7, s * 1.1, R(), R() * 6, R()) }); if (s > 2.2) boxes.push(new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(x, y + s * 0.3, z), new THREE.Vector3(s * 1.4, s * 1.2, s * 1.4))); }
    for (let i = 0; i < nT; i++) { const x = x0 + R() * CH, z = z0 + R() * CH; const y = gy(x, z); if (y > 140) continue; const h = 4 + R() * 5, dead = R() < 0.3;
      items.push({ geo: G.cyl, mat: dead ? MAT.burnt : MAT.trunk, m: M4(x, y + h * 0.3, z, 0.18, h * 0.6, 0.18) });
      if (!dead) { items.push({ geo: G.cone, mat: R() < 0.5 ? MAT.pine : MAT.pine2, m: M4(x, y + h * 0.62, z, 1.6, h * 0.75, 1.6, 0, R() * 3) }); items.push({ geo: G.cone, mat: MAT.pine, m: M4(x, y + h * 0.95, z, 1.1, h * 0.45, 1.1) }); } }
    if (R() < 0.6) { // ruined stone house: 4 walls with a doorway, roof half gone — always has loot inside
      const x = x0 + 14 + R() * 52, z = z0 + 14 + R() * 52; const y = gy(x, z); if (y < 120 && Math.abs(x - corridorX(z)) < 75) {
        const ry = R() * 1.5, w = 6, d = 5, h = 2.6, mat = R() < 0.5 ? MAT.conc : MAT.conc2; const cs = Math.cos(ry), sn = Math.sin(ry); const P = (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs];
        let p = P(0, -d / 2); solid(p[0], y + h / 2, p[1], w, h, 0.35, mat, ry); p = P(-w / 2, 0); solid(p[0], y + h / 2, p[1], 0.35, h, d, mat, ry); p = P(w / 2, 0); solid(p[0], y + h / 2, p[1], 0.35, h * 0.7, d, mat, ry);
        p = P(-1.9, d / 2); solid(p[0], y + h / 2, p[1], 2.2, h, 0.35, mat, ry); p = P(1.9, d / 2); solid(p[0], y + h / 2, p[1], 2.2, h, 0.35, mat, ry);
        p = P(-1, -0.6); items.push({ geo: G.box, mat: MAT.wood, m: M4(p[0], y + h + 0.1, p[1], w * 0.6, 0.15, d * 0.8, 0.15, ry) }); p = P(0, 0); loot.push(p);
      } }
  }
  // concrete bunkers on the hill ring trenches (front faces south)
  for (const Rg of RINGS3) for (let a = -1.0; a <= 1.0; a += 1.0) {
    const H = Rg.h, bx = H.x + Math.sin(a) * (Rg.r + 4), bz = H.z + Math.cos(a) * (Rg.r + 4); if (!inChunk(bx, bz)) continue; const by = gy(bx, bz);
    solid(bx, by + 1.1, bz, 4.5, 2.2, 0.5, MAT.conc, a); items.push({ geo: G.box, mat: MAT.conc2, m: M4(bx, by + 2.4, bz - Math.cos(a) * 1.5, 5, 0.45, 3.6, 0, a) }); loot.push([bx - Math.cos(a) * 0.5, bz - Math.sin(a) * 0 - Math.cos(a) * 2]);
  }
  const group = new THREE.Group(); addMerged(group, items); return { group, boxes, loot };
}
// global loot spots list (same RNG path as props, so loot sits in the houses / bunkers / wrecks)
export function allLootSpots() { const out = []; for (let i = 0; i < NCX; i++) for (let j = 0; j < NCZ; j++) { const r = buildChunkProps(i, j); out.push(...r.loot); r.group.traverse(o => o.geometry && o.geometry.dispose()); } return out; }

// ---- chunk streaming
export class ChunkManager {
  constructor(scene, colliders) { this.scene = scene; this.colliders = colliders; this.chunks = new Map(); this.queue = []; this.center = [-99, -99]; this.dirty = false; this.far = buildFarMesh(); scene.add(this.far); }
  key(i, j) { return i + ',' + j; }
  update(px, pz, force = false, budget = 2) {
    const ci = Math.floor((px - CX0) / CH), cj = Math.floor((pz - CZ0) / CH);
    if (ci !== this.center[0] || cj !== this.center[1] || force) {
      this.center = [ci, cj]; const want = new Map();
      for (let i = 0; i < NCX; i++) for (let j = 0; j < NCZ; j++) { const d = Math.max(Math.abs(i - ci), Math.abs(j - cj)); if (d <= 3) want.set(this.key(i, j), { i, j, lod: d <= 1 ? 0 : d === 2 ? 1 : 2, props: d <= 2 }); }
      for (const [k, c] of this.chunks) if (!want.has(k)) this.unload(k);
      this.queue = [...want.values()].filter(w => { const c = this.chunks.get(this.key(w.i, w.j)); return !c || c.lod !== w.lod || !!c.props !== w.props; })
        .sort((a, b) => Math.max(Math.abs(a.i - ci), Math.abs(a.j - cj)) - Math.max(Math.abs(b.i - ci), Math.abs(b.j - cj)));
    }
    let n = 0; while (this.queue.length && n < (force ? 999 : budget)) { this.build(this.queue.shift()); n++; }
    return n;
  }
  build(w) {
    const k = this.key(w.i, w.j); let c = this.chunks.get(k);
    if (!c) { c = { i: w.i, j: w.j }; this.chunks.set(k, c); }
    if (c.lod !== w.lod) { if (c.mesh) { this.scene.remove(c.mesh); c.mesh.geometry.dispose(); } c.mesh = new THREE.Mesh(chunkGrid(w.i, w.j, w.lod), groundMat); this.scene.add(c.mesh); c.lod = w.lod; }
    if (w.props && !c.props) { c.props = buildChunkProps(w.i, w.j); this.scene.add(c.props.group); this.colliders.push(...c.props.boxes); this.dirty = true; }
    else if (!w.props && c.props) this.dropProps(c);
  }
  dropProps(c) { this.scene.remove(c.props.group); c.props.group.traverse(o => o.geometry && o.geometry.dispose()); const s = new Set(c.props.boxes); for (let i = this.colliders.length - 1; i >= 0; i--) if (s.has(this.colliders[i])) this.colliders.splice(i, 1); c.props = null; this.dirty = true; }
  unload(k) { const c = this.chunks.get(k); if (c.mesh) { this.scene.remove(c.mesh); c.mesh.geometry.dispose(); } if (c.props) this.dropProps(c); this.chunks.delete(k); }
}

// sky dome for the night
export function nightSky(scene) {
  const g = new THREE.SphereGeometry(900, 24, 12); const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x0b1220) }, hor: { value: new THREE.Color(0x1d2836) } },
    vertexShader: 'varying vec3 vp; void main(){ vp = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 hor; varying vec3 vp; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); } void main(){ float y = normalize(vp).y; vec3 c = mix(hor, top, smoothstep(-0.05, 0.5, y)); vec2 s = floor(normalize(vp).xz / max(0.15, y + 0.2) * 300.0); float st = step(0.997, h(s)) * smoothstep(0.05, 0.4, y); c += vec3(st * 0.8); gl_FragColor = vec4(c, 1.0); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  m.userData.outlineParameters = { visible: false }; const s = new THREE.Mesh(g, m); s.renderOrder = -1; s.frustumCulled = false; scene.add(s); return s;
}
// the route both armies march along (north → south)
export const ROUTE3 = [[18, -590], [10, -500], [0, -440], [-4, -370], [0, -290], [-6, -215], [-14, -150], [-20, -60], [-8, 30], [6, 120], [4, 190], [0, 250], [0, 320], [0, 380], [0, 430], [0, 500], [0, 548]];
export const FACTORIES3 = [{ team: 'enemy', x: 18, z: -598, name: '북한군 사령부 공장 (B고지)', ri: 0 }, { team: 'enemy', x: 0, z: -298, name: '북한군 A고지 공장', ri: 4 }, { team: 'enemy', x: -34, z: -64, name: '북한군 산악 공장', ri: 7 },
  { team: 'ally', x: 0, z: 560, name: '국군 기지 공장', ri: 16 }];
