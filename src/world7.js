// Map 7 "황무지": 3 km x 3 km of dry hills with sixteen ruined places. Everything is built from one seed, so it is the same on every computer.
import * as THREE from 'three';
import { toonRamp } from './assets.js';

export const SIZE7 = 1500, C = 15, N = 200;   // half the width of the map, size of a ground square, squares per side
const rng = s => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
export { rng };
const hash = (i, j, k) => { let h = (i * 374761393 + j * 668265263 + k * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise(x, z, k) { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j, k) * (1 - a) + hash(i + 1, j, k) * a) * (1 - b) + (hash(i, j + 1, k) * (1 - a) + hash(i + 1, j + 1, k) * a) * b; }

// name, x, z, radius, buildings, kind
export const TOWNS7 = [['무너진 도시', 0, 0, 170, 30, 'city'], ['공장 지대', 820, -620, 135, 15, 'factory'], ['군사 기지', -850, -700, 140, 15, 'base'], ['북쪽 마을', 150, -1080, 100, 13, 'town'], ['동쪽 마을', 1090, 200, 105, 14, 'town'], ['남쪽 마을', 250, 1050, 110, 15, 'town'], ['서쪽 마을', -1050, 250, 110, 15, 'town'],
  ['시장', -520, 780, 90, 11, 'town'], ['주유소', 560, 520, 60, 6, 'town'], ['농장', -430, -380, 65, 6, 'town'], ['검문소', 480, -230, 50, 4, 'base'], ['광산', 1080, -1180, 85, 8, 'factory'], ['휴게소', -1180, -1200, 60, 6, 'town'], ['무너진 학교', 1040, 950, 95, 11, 'city'], ['병원', -1130, 1080, 90, 10, 'city'], ['비행장', -300, -1230, 110, 7, 'base']];
const ROADS = [[0, 3], [0, 9], [9, 2], [0, 10], [10, 1], [0, 8], [8, 5], [8, 4], [0, 7], [7, 6], [7, 14], [5, 13], [4, 13], [1, 11], [2, 12], [3, 15], [15, 12], [6, 2], [1, 4], [5, 7]];

let H = null;
function raw(x, z) { const e = Math.max(Math.abs(x), Math.abs(z)); return (noise(x / 420 + 40, z / 420 + 40, 1) - 0.45) * 46 + (noise(x / 150 + 9, z / 150 + 9, 2) - 0.5) * 15 + (noise(x / 48, z / 48, 3) - 0.5) * 3 + Math.max(0, e - 1330) * 0.42; }
function ground() {
  const h = new Float32Array((N + 1) * (N + 1)), base = TOWNS7.map(([, x, z]) => raw(x, z) * 0.6);
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = i * C - SIZE7, z = j * C - SIZE7; let y = raw(x, z); TOWNS7.forEach(([, tx, tz, r], k) => { const d = Math.hypot(x - tx, z - tz), t = Math.max(0, Math.min(1, (d - r - 12) / 110)), s = t * t * (3 - 2 * t); y = base[k] + (y - base[k]) * s; }); h[j * (N + 1) + i] = y; }
  return h;
}
// the same two triangles per square as the picture
export function height7(x, z) {
  if (!H) H = ground(); const u = Math.max(0, Math.min(N - 1e-4, (x + SIZE7) / C)), v = Math.max(0, Math.min(N - 1e-4, (z + SIZE7) / C)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * (N + 1) + i, h00 = H[k], h11 = H[k + N + 2];
  return a > b ? h00 + (H[k + 1] - h00) * a + (h11 - H[k + 1]) * b : h00 + (H[k + N + 1] - h00) * b + (h11 - H[k + N + 1]) * a;
}
export const townAt = (x, z) => { let best = null, bd = 1e9; for (const t of TOWNS7) { const d = Math.hypot(x - t[1], z - t[2]) - t[3]; if (d < bd) { bd = d; best = t; } } return bd < 60 ? best : null; };

// ---------- building blocks: coloured boxes, collected in one mesh per 250 m square ----------
const CELL = 250, key = (x, z) => Math.floor(x / CELL) + '_' + Math.floor(z / CELL);
class Bake {
  constructor() { this.cells = new Map(); this.col = new THREE.Color(); this.m = new THREE.Matrix4(); this.v = new THREE.Vector3(); this.nm = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(); this.cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 9).toNonIndexed(); this.rock = new THREE.IcosahedronGeometry(0.5, 0); }
  put(geo, hex, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) {
    const k = key(x, z); let c = this.cells.get(k); if (!c) this.cells.set(k, c = { p: [], n: [], c: [] }); this.q.setFromEuler(this.e.set(rx, ry, rz, 'YXZ')); this.m.compose(this.v.set(x, y, z), this.q, this.nm.set(sx, sy, sz)); this.col.set(hex); const P = geo.attributes.position, Q = geo.attributes.normal, t = 0.92 + hash(x * 10 | 0, z * 10 | 0, 5) * 0.16;
    for (let i = 0; i < P.count; i++) { this.v.fromBufferAttribute(P, i).applyMatrix4(this.m); c.p.push(this.v.x, this.v.y, this.v.z); this.nm.fromBufferAttribute(Q, i).applyQuaternion(this.q); c.n.push(this.nm.x, this.nm.y, this.nm.z); c.c.push(this.col.r * t, this.col.g * t, this.col.b * t); }
  }
  done(scene) {
    const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp }), out = [];
    for (const [k, c] of this.cells) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(c.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(c.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c.c, 3)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.name = 'ruins7'; m.matrixAutoUpdate = false; m.userData.at = g.boundingSphere; scene.add(m); out.push(m); void k; } return out;
  }
}
function sandTex() {
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), R = rng(5); g.fillStyle = '#d8d2c6'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 2600; i++) { const x = R() * n, y = R() * n, r = 0.4 + R() * R() * 2, l = R(); g.fillStyle = l < 0.45 ? 'rgba(150,136,116,.22)' : l < 0.85 ? 'rgba(248,242,230,.3)' : 'rgba(112,100,84,.26)'; g.beginPath(); g.ellipse(x, y, r * 1.5, r, R() * 3, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(120,104,84,.3)'; for (let i = 0; i < 26; i++) { let x = R() * n, y = R() * n, a = R() * 6.3; g.lineWidth = 0.8 + R(); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { a += (R() - 0.5) * 1.3; x += Math.cos(a) * 9; y += Math.sin(a) * 9; g.lineTo(x, y); } g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function buildWaste(scene) {
  const R = rng(77), B = new Bake(), boxes = [], covers = [], loot = [], far = [], homes = [];
  // ---- ground ----
  const tex = sandTex(), gm = new THREE.MeshToonMaterial({ map: tex, vertexColors: true, gradientMap: toonRamp }); gm.userData.outlineParameters = { visible: false }; const K = 20, col = new THREE.Color(), sand = new THREE.Color(0xc9a878), dry = new THREE.Color(0x9c8458), rockC = new THREE.Color(0x8c7a68), grass = new THREE.Color(0x8c8a56), ash = new THREE.Color(0x8b8378);
  for (let cj = 0; cj < N / K; cj++) for (let ci = 0; ci < N / K; ci++) {
    const p = [], n = [], uv = [], cc = [], ix = [];
    for (let j = 0; j <= K; j++) for (let i = 0; i <= K; i++) { const x = (ci * K + i) * C - SIZE7, z = (cj * K + j) * C - SIZE7, y = height7(x, z), dx = height7(x + 7, z) - height7(x - 7, z), dz = height7(x, z + 7) - height7(x, z - 7), L = Math.hypot(dx, 14, dz); p.push(x, y, z); n.push(-dx / L, 14 / L, -dz / L); uv.push(x / 6, z / 6);
      const s = Math.min(1, Math.hypot(dx, dz) / 14 * 2.2), w = noise(x / 90, z / 90, 7), q = noise(x / 33, z / 33, 8); col.copy(sand).lerp(dry, w).lerp(grass, Math.max(0, q - 0.62) * 1.9).lerp(rockC, s); const T = townAt(x, z); if (T) col.lerp(ash, 0.6 * Math.max(0, Math.min(1, 1.25 - Math.hypot(x - T[1], z - T[2]) / T[3]))); cc.push(col.r, col.g, col.b); }
    for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const a = j * (K + 1) + i, b = a + 1, c = a + K + 1, d = c + 1; ix.push(a, d, b, a, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3)); g.setIndex(ix); g.computeBoundingSphere(); const m = new THREE.Mesh(g, gm); m.name = 'ground7'; m.matrixAutoUpdate = false; m.userData.at = g.boundingSphere; scene.add(m); far.push(m);
  }
  // ---- roads: ribbons that follow the ground ----
  const roadPts = []; { const rm = new THREE.MeshToonMaterial({ color: 0x6d655b, gradientMap: toonRamp, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }); rm.userData.outlineParameters = { visible: false }; const lm = new THREE.MeshToonMaterial({ color: 0xb09a62, gradientMap: toonRamp, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10 });
    for (const [a, b] of ROADS) { const A = TOWNS7[a], Z = TOWNS7[b], L = Math.hypot(Z[1] - A[1], Z[2] - A[2]), n = Math.ceil(L / 6), ux = (Z[1] - A[1]) / L, uz = (Z[2] - A[2]) / L, p = [], ix = [], q = [], iq = [], bend = (hash(a, b, 3) - 0.5) * L * 0.22, P = t => { const s = Math.sin(t * Math.PI) * bend; return [A[1] + ux * L * t - uz * s, A[2] + uz * L * t + ux * s]; };
      for (let i = 0; i <= n; i++) { const [x, z] = P(i / n), [x2, z2] = P(Math.min(1, i / n + 0.01)), [x1, z1] = P(Math.max(0, i / n - 0.01)), l = Math.hypot(x2 - x1, z2 - z1), nx = -(z2 - z1) / l, nz = (x2 - x1) / l; if (i % 9 === 4) roadPts.push([x, z, Math.atan2(nz, -nx)]);
        for (const s of [-3.6, -1.8, 0, 1.8, 3.6]) p.push(x + nx * s, height7(x + nx * s, z + nz * s) + 0.07, z + nz * s); if (i < n) for (let s = 0; s < 4; s++) { const a0 = i * 5 + s; ix.push(a0, a0 + 1, a0 + 5, a0 + 1, a0 + 6, a0 + 5); }
        if (i < n && i % 3 === 0 && hash(i, a, b) > 0.25) { const k = q.length / 3, [ex, ez] = P((i + 0.55) / n); for (const [cx, cz] of [[x, z], [ex, ez]]) for (const s of [-0.09, 0.09]) q.push(cx + nx * s, height7(cx + nx * s, cz + nz * s) + 0.1, cz + nz * s); iq.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
      for (const [pp, ii, mm] of [[p, ix, rm], [q, iq, lm]]) { if (!pp.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); g.setIndex(ii); g.computeVertexNormals(); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mm); mm.side = THREE.DoubleSide; m.name = 'road7'; m.matrixAutoUpdate = false; m.userData.at = g.boundingSphere; scene.add(m); far.push(m); } } }
  const nearRoad = (x, z, d) => roadPts.some(q => Math.abs(q[0] - x) < d + 27 && Math.abs(q[1] - z) < d + 27 && Math.hypot(q[0] - x, q[1] - z) < d + 24);
  const solid = (x, z, hw, hl, yaw, y0, y1) => { const b = new THREE.Box3(), c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw)); b.min.set(x - hw * c - hl * s, y0, z - hw * s - hl * c); b.max.set(x + hw * c + hl * s, y1, z + hw * s + hl * c); if (Math.min(c, s) > 0.01) { const P = b.poly = new Float32Array(8), C1 = Math.cos(yaw), S1 = Math.sin(yaw); let k = 0; for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P[k++] = x + sx * hw * C1 + sz * hl * S1; P[k++] = z - sx * hw * S1 + sz * hl * C1; } } boxes.push(b); return b; };
  const hide = (x, z, nx, nz, h, box) => covers.push({ p: new THREE.Vector3(x, height7(x, z), z), n: new THREE.Vector3(nx, 0, nz), h, box, taken: null });
  const box = (hex, x, y, z, w, h, d, yaw, solidToo = true) => { B.put(B.box, hex, x, y + h / 2, z, w, h, d, yaw); return solidToo ? solid(x, z, w / 2, d / 2, yaw, y, y + h) : null; };

  // ---- a ruined house you can walk into: walls in pieces (broken tops, windows, doors), half a roof, rubble ----
  const WALLS = { city: [0xa8a096, 0x9a8f84, 0xb5a893, 0x8d8a86], factory: [0x8a6f5c, 0x7d7a74, 0x93775c], base: [0x7f8468, 0x8a8a74, 0x74785f], town: [0xc2a47c, 0xb39a7e, 0xc9b48e, 0xa98b6b] };
  function house(cx, cz, W, D, yaw, kind, floors) {
    const c = Math.cos(yaw), s = Math.sin(yaw), y = height7(cx, cz), hex = WALLS[kind][(R() * WALLS[kind].length) | 0], at = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c], H0 = floors * 3.1 + 0.2, ruin = R() * 0.6 + 0.2, door = (R() * 4) | 0; homes.push([cx, cz, Math.max(W, D) / 2]);
    for (let side = 0; side < 4; side++) { const alongX = side < 2, L = alongX ? W : D, n = Math.max(2, Math.round(L / 2.6)), w = L / n, off = (side % 2 ? 1 : -1) * (alongX ? D : W) / 2, gap = side === door || (side === (door + 2) % 4 && R() < 0.7) ? (n >> 1) : R() < 0.25 ? (R() * n) | 0 : -1; let top = H0;
      for (let i = 0; i < n; i++) { const l = -L / 2 + (i + 0.5) * w, [x, z] = alongX ? at(l, off) : at(off, l), ya = alongX ? yaw : yaw + Math.PI / 2; top = R() < ruin ? 0.7 + R() * (H0 - 0.7) : Math.min(H0, top + R() * 2.4); const ew = w + 0.02;
        if (i === gap) { if (top > 2.7) box(hex, x, y + 2.35, z, ew, top - 2.35, 0.28, ya); continue; }
        if (R() < 0.5 && top > 2.5) { box(hex, x, y - 0.6, z, ew, 1.65, 0.28, ya); box(hex, x, y + 2.1, z, ew, top - 2.1, 0.28, ya); const pw = w * 0.22; for (const e of [-1, 1]) { const m = l + e * (w / 2 - pw / 2), [px, pz] = alongX ? at(m, off) : at(off, m); box(hex, px, y + 1.05, pz, pw, 1.06, 0.28, ya); } } else box(hex, x, y - 0.6, z, ew, top + 0.6, 0.28, ya);
        if (i % 2 === 0) { const [ox, oz] = alongX ? at(l, off + Math.sign(off) * 0.8) : at(off + Math.sign(off) * 0.8, l), dx = ox - x, dz = oz - z, k = Math.hypot(dx, dz); hide(ox, oz, dx / k, dz / k, top, null); } } }
    for (let f = 1; f <= floors; f++) if (R() < 0.75) { const k = 0.35 + R() * 0.45, sd = R() < 0.5 ? -1 : 1, [x, z] = at(sd * W * (1 - k) / 2, 0); box(f === floors ? 0x6b625a : 0x7c746a, x, y + f * 3.1 - 0.1, z, W * k, 0.24, D, yaw); }
    { const [x, z] = at(0, 0); box(0x857a6c, x, y - 0.12, z, W - 0.2, 0.17, D - 0.2, yaw, false); }
    for (let k = 0; k < 3; k++) { const [x, z] = at((R() - 0.5) * (W + 5), (R() - 0.5) * (D + 5)); B.put(B.rock, hex, x, y + 0.1, z, 0.8 + R() * 1.4, 0.5 + R() * 0.6, 0.8 + R() * 1.2, R() * 6); }
    if (R() < 0.6) { const [x, z] = at((R() - 0.5) * (W - 3), (R() - 0.5) * (D - 3)); box(0x6e5a40, x, y, z, 1.1, 0.8, 0.7, yaw + R()); }
    const rooms = 1 + (W * D > 90 ? 1 : 0) + (floors > 1 ? 1 : 0); for (let k = 0; k < rooms; k++) { const [x, z] = at((R() - 0.5) * (W - 2.4), (R() - 0.5) * (D - 2.4)); loot.push([x, z, kind]); }
  }
  const wreck = (x, z, yaw) => { const y = height7(x, z), h = [0x6b4a36, 0x55483e, 0x70604e][(R() * 3) | 0]; box(h, x, y + 0.3, z, 1.8, 0.65, 4.2, yaw); B.put(B.box, h, x, y + 1.2, z, 1.55, 0.6, 2.1, yaw); for (const a of [-1, 1]) for (const b of [-1, 1]) { const q = a * 0.85, w = b * 1.35; B.put(B.cyl, 0x2c2826, x + q * Math.cos(yaw) + w * Math.sin(yaw), y + 0.32, z - q * Math.sin(yaw) + w * Math.cos(yaw), 0.64, 0.26, 0.64, yaw, 0, Math.PI / 2); } for (const e of [-1, 1]) hide(x + Math.cos(yaw) * e * 1.6, z - Math.sin(yaw) * e * 1.6, Math.cos(yaw) * e, -Math.sin(yaw) * e, 1.3, null); };
  const block = (x, z, yaw) => { const y = height7(x, z); box(0x9b958b, x, y - 0.2, z, 2.6, 1.25, 0.6, yaw); for (const e of [-1, 1]) hide(x + Math.sin(yaw) * e, z + Math.cos(yaw) * e, Math.sin(yaw) * e, Math.cos(yaw) * e, 1.05, null); };
  const crate = (x, z, yaw, hex) => { const y = height7(x, z); box(hex, x, y - 0.2, z, 2.45, 2.8, 6.1, yaw); for (let k = -2; k <= 2; k++) B.put(B.box, 0x3c3a37, x + Math.sin(yaw) * k * 1.3, y + 1.25, z + Math.cos(yaw) * k * 1.3, 2.52, 2.5, 0.09, yaw); for (const e of [-1, 1]) hide(x + Math.cos(yaw) * e * 1.9, z - Math.sin(yaw) * e * 1.9, Math.cos(yaw) * e, -Math.sin(yaw) * e, 2.6, null); };

  for (const [, tx, tz, r, n, kind] of TOWNS7) {
    const yaw = (hash(tx, tz, 1) - 0.5) * 0.9, c = Math.cos(yaw), s = Math.sin(yaw), P = kind === 'city' ? 25 : kind === 'factory' ? 34 : 24, cells = []; for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) { const lx = i * P, lz = j * P, x = tx + lx * c + lz * s, z = tz - lx * s + lz * c, d = Math.hypot(lx, lz); if (d < r - 8) cells.push([x, z, d + R() * r * 0.7]); } cells.sort((a, b) => a[2] - b[2]);
    let made = 0; for (const [x, z] of cells) { const jx = x + (R() - 0.5) * 5, jz = z + (R() - 0.5) * 5; if (made < n) { made++; const big = kind === 'factory' && R() < 0.6; house(jx, jz, big ? 20 + R() * 5 : 9 + R() * 6, big ? 13 + R() * 4 : 8 + R() * 5, yaw + (R() < 0.5 ? 0 : Math.PI / 2), kind, big ? 2 : kind === 'city' ? 1 + ((R() * 3) | 0) : R() < 0.25 ? 2 : 1); if (big) B.put(B.cyl, 0x7a5846, jx + 9, height7(jx, jz) + 7, jz + 6, 1.9, 14, 1.9); }
      else if (R() < 0.35) (R() < 0.5 ? wreck : kind === 'town' ? block : crate)(jx, jz, R() * 6.28, [0x7c4a34, 0x3f5a63, 0x6c7040][(R() * 3) | 0]); const a = R() * 6.28, bx = x + Math.cos(a) * P * 0.52, bz = z + Math.sin(a) * P * 0.52; if (R() < 0.4) (R() < 0.6 ? block : wreck)(bx, bz, yaw + (R() < 0.5 ? 0 : 1.57)); }
    { const a = R() * 6.28, x = tx + Math.cos(a) * r * 0.82, z = tz + Math.sin(a) * r * 0.82, y = height7(x, z); for (const e of [-1, 1]) for (const f of [-1, 1]) B.put(B.box, 0x6a4f3d, x + e * 1.6, y + 5, z + f * 1.6, 0.25, 11, 0.25); B.put(B.cyl, 0x8a5b42, x, y + 12, z, 5, 4.2, 5); B.put(B.cyl, 0x6b4636, x, y + 14.3, z, 5.4, 0.5, 5.4); solid(x, z, 1.8, 1.8, 0, y - 1, y + 1.1); }   // water tower: you see the place from far away
  }
  // ---- lonely houses, rocks, wrecks and dead trees in the open ----
  for (let k = 0, t = 0; k < 46 && t < 900; t++) { const x = (R() - 0.5) * 2560, z = (R() - 0.5) * 2560; if (townAt(x, z) || nearRoad(x, z, -10) || homes.some(h => Math.hypot(h[0] - x, h[1] - z) < 90)) continue; const g = Math.max(...[[8, 0], [-8, 0], [0, 8], [0, -8]].map(([a, b]) => Math.abs(height7(x + a, z + b) - height7(x, z)))); if (g > 1.1) continue; house(x, z, 8 + R() * 4, 7 + R() * 3, R() * 6.28, 'town', 1); k++; }
  for (let k = 0; k < 620; k++) { const x = (R() - 0.5) * 2860, z = (R() - 0.5) * 2860; if (townAt(x, z) || nearRoad(x, z, -18)) continue; const y = height7(x, z), w = 1.2 + R() * R() * 5.5, h = w * (0.55 + R() * 0.5), hex = [0x94806a, 0x857462, 0xa08c70][(R() * 3) | 0], ry = R() * 6; B.put(B.rock, hex, x, y + h * 0.24, z, w * 1.25, h * 1.2, w * 1.1, ry, 0.2); if (w > 2.4) B.put(B.rock, hex, x + w * 0.6, y + h * 0.1, z + w * 0.3, w * 0.7, h * 0.7, w * 0.6, ry + 1); if (h > 0.9) { solid(x, z, w * 0.47, w * 0.42, ry, y - 1, y + h * 0.72); for (let a = 0; a < 4; a++) hide(x + Math.sin(a * 1.57) * (w * 0.55 + 0.6), z + Math.cos(a * 1.57) * (w * 0.55 + 0.6), Math.sin(a * 1.57), Math.cos(a * 1.57), h * 0.72, null); } }
  for (let k = 0; k < 420; k++) { const x = (R() - 0.5) * 2860, z = (R() - 0.5) * 2860; if (nearRoad(x, z, -18) || homes.some(h => Math.hypot(h[0] - x, h[1] - z) < h[2] + 4)) continue; const y = height7(x, z), h = 3.5 + R() * 3.5, a = R() * 6.28; B.put(B.box, 0x54432f, x, y + h / 2 - 0.3, z, 0.26, h, 0.26, a, (R() - 0.5) * 0.15); for (let q = 0; q < 3; q++) { const b = a + q * 2.1, l = 1.2 + R() * 1.3, hh = h * (0.5 + q * 0.17); B.put(B.box, 0x5e4c36, x + Math.sin(b) * l * 0.4, y + hh, z + Math.cos(b) * l * 0.4, 0.12, l, 0.12, b, 0.85); } solid(x, z, 0.16, 0.16, 0, y - 1, y + h); }
  roadPts.forEach(([x, z, a], i) => { if (i % 5 === 2 && !townAt(x, z)) (i % 2 ? wreck : block)(x + Math.cos(a) * 2.4, z - Math.sin(a) * 2.4, a + 0.7); });
  far.push(...B.done(scene));
  // vehicles wait on open ground at the edge of the ruins, along the roads
  const cars = []; for (let i = 0; i < roadPts.length && cars.length < 60; i++) { const [x, z, a] = roadPts[(i * 7) % roadPts.length], T = townAt(x, z), px = x + Math.cos(a) * 1.5, pz = z - Math.sin(a) * 1.5; if (Math.abs(x) < 1350 && Math.abs(z) < 1350 && !cars.some(c => Math.hypot(c[0] - px, c[1] - pz) < 120) && !boxes.some(b => px > b.min.x - 5 && px < b.max.x + 5 && pz > b.min.z - 5 && pz < b.max.z + 5)) cars.push([px, pz, a, !!T]); }
  // the walls by 60 m square: only those near somebody are looked at
  const G = 60, grid = new Map(), cg = new Map(), add = (M, x, z, o) => { const k = Math.floor(x / G) + '_' + Math.floor(z / G), l = M.get(k); if (l) l.push(o); else M.set(k, [o]); }; for (const b of boxes) add(grid, (b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2, b); for (const v of covers) add(cg, v.p.x, v.p.z, v);
  const near = (M, pts, r, out) => { const seen = new Set(); for (const p of pts) { const a = Math.floor((p.x - r) / G), b = Math.floor((p.x + r) / G), c = Math.floor((p.z - r) / G), d = Math.floor((p.z + r) / G); for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const k = i + '_' + j; if (seen.has(k)) continue; seen.add(k); const l = M.get(k); if (l) for (const o of l) out.push(o); } } return out; };
  return { boxes, covers, loot, cars, homes, far, roadPts, plumes: [[0, 40], [830, -600], [-840, -690], [1050, 940], [-1120, 1070], [560, 520]].map(([x, z]) => new THREE.Vector3(x, height7(x, z) + 5, z)),
    solids: (pts, r, out) => near(grid, pts, r, out), hides: (pts, r, out) => near(cg, pts, r, out),
    show(c, fogFar) { for (const m of far) { const s = m.userData.at; m.visible = Math.hypot(s.center.x - c.x, s.center.z - c.z) - s.radius < fogFar; } } };
}
export function wasteSky(sky) { const u = sky.material.uniforms; u.top.value.set(0x4f7fae); u.mid.value.set(0x9db7c4); u.hor.value.set(0xd8c39c); return sky; }