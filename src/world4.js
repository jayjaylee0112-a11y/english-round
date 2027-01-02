// Map 4 "서울 탈환": real Seoul (OpenStreetMap buildings, roads, parks) from the National Museum to Seoul City Hall.
// The route is squeezed north–south between the key areas (coordinates already warped in seoul.json); Namsan is modelled by hand.
import * as THREE from 'three';
import { toonRamp } from './assets.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { propMat } from './world3.js';
import { rectPoly, pointInPoly } from './world.js';
import { FACT4, CPS4, ROUTE4, HALLS4, keepOpen } from './route4.js';
import { SHOP, SignSoup, shopRow, dressSpot, box as sbox } from './shops.js';
import { roofDress4 } from './deco45.js';
import { roadDetail, facade, car, carColor } from './street.js';
import { RUIN, TSoup, ruinWalls, ruinKit, kitFits, wallHeight, TINTS } from './ruins.js';

export const SEOUL = { d: null, raster: null };
export const BOUNDS4 = { minX: -900, maxX: 860, minZ: -2640, maxZ: -20 };
const sstep = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
function hash(i, j) { let h = (i * 374761393 + j * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, z) { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j; const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
export function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export async function initSeoul(json) {
  SEOUL.d = json; const b = json.bounds; Object.assign(BOUNDS4, { minX: b[0] + 30, maxX: b[1] - 30, minZ: b[2] + 30, maxZ: b[3] - 30 });
  const bytes = Uint8Array.from(atob(json.raster.data), c => c.charCodeAt(0));
  const buf = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
  SEOUL.raster = new Uint8Array(buf);
  // buildings → game objects (points in metres), bucketed into 100 m chunks
  SEOUL.buildings = json.b.map(a => { const P = new Float32Array(a.length - 2); for (let i = 2; i < a.length; i++) P[i - 2] = a[i] / 10; let cx = 0, cz = 0; for (let i = 0; i < P.length; i += 2) { cx += P[i]; cz += P[i + 1]; } const n = P.length / 2; return { t: a[0], h: a[1] / 10, P, cx: cx / n, cz: cz / n }; });
  for (const b of SEOUL.buildings) if (b.t === 7 && kindAt(b.cx, b.cz) === 2 && b.h > 14) b.h = 9;
  SEOUL.roads = json.r.map(a => { const P = new Float32Array(a.length - 1); for (let i = 1; i < a.length; i++) P[i - 1] = a[i] / 10; return { w: a[0], P }; });
  SEOUL.lm = json.lm;
}
// real-world z from the squeezed game z (only used for the hand-made Namsan)
function unwarp(gz) { const SEG = SEOUL.d.seg; if (gz >= 0) return gz + 2550; let g = 0; for (const [a, b, s] of SEG) { const g2 = g - (a - b) * s; if (gz >= g2) return a - (g - gz) / s; g = g2; } return SEG[SEG.length - 1][1] - (g - gz); }
export function kindAt(x, z) { const R = SEOUL.d.raster; const i = Math.floor((x - R.x0) / R.cell), j = Math.floor((z - R.z0) / R.cell); if (i < 0 || j < 0 || i >= R.w || j >= R.h) return 0; return SEOUL.raster[j * R.w + i]; }
// Seoul ground: Namsan plus rolling city hills (several noise octaves), flattened smoothly around plazas, landmarks and bases
let FLAT = null;
export const STRIP = { x: -410, z0: -50, z1: -520, w: 30 };   // runway: x, south end z0, north end z1
function rawH(x, z) {
  const zr = unwarp(z); const dx = (x - 548) / 720, dz = (zr + 686) / 470; const r = Math.hypot(dx, dz);
  let h = 0;
  if (r < 1) { h = 118 * Math.pow(sstep(1 - r), 0.85); if (r > 0.08) h += (vnoise(x * 0.03, z * 0.03) - 0.5) * 10 * sstep((1 - r) * 3); }
  const hills = (vnoise(x * 0.0026 + 7.3, z * 0.0026 - 2.1) - 0.5) * 2 * 13 + (vnoise(x * 0.0055 - 4.4, z * 0.0055 + 9.9) - 0.5) * 2 * 5.5; // big rolling hills ±18 m
  const bumps = (vnoise(x * 0.011, z * 0.011) - 0.5) * 2 * 2.6 + (vnoise(x * 0.027 + 3, z * 0.027 - 5) - 0.5) * 2 * 0.9;          // street-scale bumps
  const city = 1 - sstep(Math.max(0, 1 - r) * 2.2); // hills fade out going up Namsan so the mountain keeps its shape
  const B = BOUNDS4, e = Math.min(x - B.minX, B.maxX - x, z - B.minZ, B.maxZ - z); const edge = sstep(Math.max(0, Math.min(1, (e + 40) / 220))); // settle to the surrounding plain at the map edge
  return h + 6 + ((hills + bumps) * (0.35 + 0.65 * city) + Math.max(0, hills) * 0.25) * edge;
}
function flatSites() {
  const L = SEOUL.lm || {}; const s = [];
  const add = (p, r) => { if (p) s.push([p[0], p[1], r, rawH(p[0], p[1])]); };
  add(L.museum, 150); add(L.cityhall, 70); add(L.plaza, 95); add(L.gate, 55); add(L.tower, 38);
  for (const f of FACT4) add([f.x, f.z], 34); for (const c of CPS4) add([c[0], c[1]], 16);
  // temporary airstrip west of the museum: a long flat band (capsule)
  let hs = 0; for (let k = 0; k <= 10; k++) hs += rawH(STRIP.x, STRIP.z0 + (STRIP.z1 - STRIP.z0) * k / 10) / 11; s.push([STRIP.x, (STRIP.z0 + STRIP.z1) / 2, 42, hs, STRIP]);
  s.push([-270, -402, 70, rawH(-270, -402)]);   // subway station block
  for (const [h, r] of [[HALLS4.up, 27], [HALLS4.low, 18], [HALLS4.land, 18]]) s.push([h.x, h.z, r, h.F0 - 0.35]);   // level ground under the cable car stations (ropeway.js)
  return s;
}
// cached on a 2 m lattice (filled lazily, bilinear between corners): everything that asks for the ground gets the same answer, fast
const HC = 2, HX0 = -1300, HZ0 = -3100, HW = 1300, HH = 1800; let HCACHE = null;
function hcorner(i, j) { const k = j * HW + i; let v = HCACHE[k]; if (v !== v) { v = exactH(HX0 + i * HC, HZ0 + j * HC); HCACHE[k] = v; } return v; }
export function height4(x, z) {
  if (!SEOUL.d) return 0;
  if (!HCACHE) { HCACHE = new Float32Array(HW * HH).fill(NaN); }
  const fx = (x - HX0) / HC, fz = (z - HZ0) / HC; const i = Math.floor(fx), j = Math.floor(fz);
  if (i < 0 || j < 0 || i >= HW - 1 || j >= HH - 1) return exactH(x, z);
  const tx = fx - i, tz = fz - j; if (tx === 0 && tz === 0) return hcorner(i, j);
  const a = hcorner(i, j), b = hcorner(i + 1, j), c = hcorner(i, j + 1), d = hcorner(i + 1, j + 1);
  return (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz;
}
function exactH(x, z) {
  if (!FLAT) FLAT = flatSites();
  let h = rawH(x, z);
  for (const f of FLAT) { const r = f[2], seg = f[4], dx = x - (seg ? seg.x : f[0]), dz = z - (seg ? Math.max(seg.z1, Math.min(seg.z0, z)) : f[1]), d2 = dx * dx + dz * dz; if (d2 < r * r * 2.56) { const k = sstep(Math.min(1, Math.max(0, (r * 1.6 - Math.sqrt(d2)) / (r * 0.6)))); h += (f[3] - h) * k; } }
  return h;
}
// ---------- colours ----------
const GROUND = [0x6a6a6e, 0x5a7a42, 0x3d5c32, 0x6a8a48, 0x9c968a, 0x57503f].map(c => new THREE.Color(c));   // last one: ponds are drained mud — you can walk there, so they must not look like water
const WALL = [[0xb9ad99, 0xc8b8a0, 0xa89c8a], [0xd8d4cc, 0xcfc9be, 0xe2ddd2], [0x8c96a0, 0x9aa4ad, 0x7d8a96], [0xc2a58a, 0xb59880, 0xcdb39a], [0xbfb6a8, 0xa9a196, 0xd0c8ba], [0xb07a64, 0xa86e58, 0xc08a70], [0x6e6a64, 0x5e5a55, 0x7a756e], [0xaaa49a, 0x9c968c, 0xb8b2a6, 0x8f8a82, 0xc4bdb0]];
const tc = new THREE.Color();
export function groundColor(x, z, h) { const k = kindAt(x, z); tc.copy(GROUND[k] || GROUND[0]); if (k === 0) tc.offsetHSL(0, 0, (vnoise(x * 0.15, z * 0.15) - 0.5) * 0.05); if (h > 60 && k === 0) tc.lerp(GROUND[2], 0.5); return tc; }

// ---------- terrain grid ----------
export const groundMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp });
export const HOLES = { open: [], quiet: [] };  // open: cells cut out of the ground (stairwell); quiet: no chunk skirts / sunk mesh (underground rooms)
const inR = (r, x, z, e = 0.01) => x > r[0] - e && x < r[1] + e && z > r[2] - e && z < r[3] + e;
const overlapR = (r, x0, x1, z0, z1) => x1 > r[0] && x0 < r[1] && z1 > r[2] && z0 < r[3];
function grid(x0, z0, sx, sz, res, sunk) {
  const nx = Math.round(sx / res) + 1, nz = Math.round(sz / res) + 1, N = nx * nz; const ring = 2 * (nx + nz - 2);
  const pos = new Float32Array((N + (sunk ? 0 : ring)) * 3), col = new Float32Array((N + (sunk ? 0 : ring)) * 3);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * res, z = z0 + j * res, k = (j * nx + i) * 3, h = height4(x, z) - (sunk ? 4 : 0); pos[k] = x; pos[k + 1] = h; pos[k + 2] = z; const c = groundColor(x, z, h); col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b; }
  const idx = []; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    const qx0 = x0 + i * res, qz0 = z0 + j * res, qx1 = qx0 + res, qz1 = qz0 + res;
    if (!sunk && HOLES.open.some(r => inR(r, qx0, qz0) && inR(r, qx1, qz1))) continue;
    if (sunk && HOLES.quiet.some(r => overlapR(r, qx0, qx1, qz0, qz1))) continue;
    idx.push(a, c, b, b, c, d); }
  if (!sunk) { const rv = []; for (let i = 0; i < nx; i++) rv.push(i); for (let j = 1; j < nz; j++) rv.push(j * nx + nx - 1); for (let i = nx - 2; i >= 0; i--) rv.push((nz - 1) * nx + i); for (let j = nz - 2; j > 0; j--) rv.push(j * nx);
    rv.forEach((v, r) => { const k = (N + r) * 3; pos[k] = pos[v * 3]; pos[k + 1] = pos[v * 3 + 1] - 8; pos[k + 2] = pos[v * 3 + 2]; col[k] = col[v * 3]; col[k + 1] = col[v * 3 + 1]; col[k + 2] = col[v * 3 + 2]; });
    for (let r = 0; r < rv.length; r++) { const a = rv[r], b = rv[(r + 1) % rv.length], a2 = N + r, b2 = N + (r + 1) % rv.length; const mx = (pos[a * 3] + pos[b * 3]) / 2, mz = (pos[a * 3 + 2] + pos[b * 3 + 2]) / 2; if (HOLES.quiet.some(q => inR(q, mx, mz, 1))) continue; idx.push(a, b, a2, b, b2, a2, a, a2, b, b, a2, b2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// ---------- buildings / roads / trees for one chunk ----------
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _n = new THREE.Vector3(), _e1 = new THREE.Vector3(), _e2 = new THREE.Vector3();
const _m3 = new THREE.Matrix3(), FLATG = new WeakMap(), flatG = g => { let f = FLATG.get(g); if (!f) { const h = g.index ? g.toNonIndexed() : g; f = [h.attributes.position.array, h.attributes.normal.array]; FLATG.set(g, f); } return f; };   // shared shapes without an index: worked out once
class Soup { // non-indexed, flat shaded, vertex coloured
  constructor() { this.n = 0; this.P = new Float32Array(36864); this.C = new Float32Array(36864); this.N = new Float32Array(36864); }
  room(k) { const need = this.n + k; let m = this.P.length; if (need <= m) return; while (m < need) m *= 2; for (const q of ['P', 'C', 'N']) { const a = new Float32Array(m); a.set(this[q].subarray(0, this.n)); this[q] = a; } }
  tri(a, b, c, col, n) { _e1.subVectors(b, a); _e2.subVectors(c, a); _n.crossVectors(_e1, _e2); if (n && _n.dot(n) < 0) { const t = b; b = c; c = t; _n.negate(); } _n.normalize(); this.room(9);
    const P = this.P, C = this.C, N = this.N; let k = this.n; for (let q = 0; q < 3; q++, k += 3) { const v = q ? q === 1 ? b : c : a; P[k] = v.x; P[k + 1] = v.y; P[k + 2] = v.z; C[k] = col.r; C[k + 1] = col.g; C[k + 2] = col.b; N[k] = _n.x; N[k + 1] = _n.y; N[k + 2] = _n.z; } this.n = k; }
  quad(a, b, c, d, col, n) { this.tri(a, b, c, col, n); this.tri(a, c, d, col, n); }
  // a lamp post, a tree, a wreck: the shape is written straight into the arrays
  prop(g, col, m) { const [p, q] = flatG(g), L = p.length, e = m.elements, s = _m3.getNormalMatrix(m).elements; this.room(L); const P = this.P, C = this.C, N = this.N, r = col.r, gr = col.g, bl = col.b; let k = this.n;
    for (let i = 0; i < L; i += 3, k += 3) { const x = p[i], y = p[i + 1], z = p[i + 2], u = q[i], v = q[i + 1], w = q[i + 2]; P[k] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      const a = s[0] * u + s[3] * v + s[6] * w, b = s[1] * u + s[4] * v + s[7] * w, c = s[2] * u + s[5] * v + s[8] * w, l = 1 / (Math.sqrt(a * a + b * b + c * c) || 1); N[k] = a * l; N[k + 1] = b * l; N[k + 2] = c * l; C[k] = r; C[k + 1] = gr; C[k + 2] = bl; } this.n = k; }
  geo() { if (!this.n) return null; const g = new THREE.BufferGeometry(), A = a => new THREE.BufferAttribute(a.slice(0, this.n), 3); g.setAttribute('position', A(this.P)); g.setAttribute('normal', A(this.N)); g.setAttribute('color', A(this.C)); return g; }
}
const cWall = new THREE.Color(), cTop = new THREE.Color(), cWin = new THREE.Color(), cRoof = new THREE.Color();
export function extrude(S, P, base, top, wallHex, roofHex, windows = true, seed = 1) {
  const n = P.length / 2; let A = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; A += P[i * 2] * P[j * 2 + 1] - P[j * 2] * P[i * 2 + 1]; }
  cWall.set(wallHex === null ? 0 : wallHex); cRoof.set(roofHex); cWin.copy(cWall).multiplyScalar(0.55); cWin.b *= 1.12;
  const floors = windows ? Math.max(1, Math.round((top - base) / 3.3)) : 1, fh = (top - base) / floors;
  if (wallHex !== null) for (let i = 0; i < n; i++) {
    const j = (i + 1) % n; const ax = P[i * 2], az = P[i * 2 + 1], bx = P[j * 2], bz = P[j * 2 + 1]; const ex = bx - ax, ez = bz - az; const L = Math.hypot(ex, ez); if (L < 0.05) continue;
    _n.set(A > 0 ? ez : -ez, 0, A > 0 ? -ex : ex).normalize(); const nrm = _n.clone();
    if (floors <= 2 || L < 4) { _a.set(ax, base, az); _b.set(bx, base, bz); _c.set(bx, top, bz); S.quad(_a, _b, _c, new THREE.Vector3(ax, top, az), cWall, nrm); continue; }
    // window bands: a dark strip in every floor (cheap stand-in for windows)
    for (let f = 0; f < floors; f++) { const y0 = base + f * fh, y1 = y0 + fh * 0.42, y2 = y0 + fh;
      _a.set(ax, y0, az); _b.set(bx, y0, bz); _c.set(bx, y1, bz); S.quad(_a.clone(), _b.clone(), _c.clone(), new THREE.Vector3(ax, y1, az), cWall, nrm);
      const lit = hash(seed + f, i) < 0.12; cTop.copy(lit ? cWin.clone().setHex(0xffd890).multiplyScalar(0.9) : cWin);
      _a.set(ax, y1, az); _b.set(bx, y1, bz); _c.set(bx, y2, bz); S.quad(_a.clone(), _b.clone(), _c.clone(), new THREE.Vector3(ax, y2, az), cTop, nrm); }
  }
  // roof
  const contour = []; for (let i = 0; i < n; i++) contour.push(new THREE.Vector2(P[i * 2], P[i * 2 + 1]));
  let tris; try { tris = THREE.ShapeUtils.triangulateShape(contour, []); } catch (e) { tris = []; }
  const up = new THREE.Vector3(0, 1, 0);
  for (const [a, b, c] of tris) S.tri(new THREE.Vector3(P[a * 2], top, P[a * 2 + 1]), new THREE.Vector3(P[b * 2], top, P[b * 2 + 1]), new THREE.Vector3(P[c * 2], top, P[c * 2 + 1]), cRoof, up);
}
export const CH4 = 100;
const chunkOf = (x, z) => [Math.floor((x - SEOUL.cx0) / CH4), Math.floor((z - SEOUL.cz0) / CH4)];
function bucket() {
  SEOUL.cx0 = Math.floor(SEOUL.d.bounds[0] / CH4) * CH4; SEOUL.cz0 = Math.floor(SEOUL.d.bounds[2] / CH4) * CH4;
  SEOUL.ncx = Math.ceil((SEOUL.d.bounds[1] - SEOUL.cx0) / CH4); SEOUL.ncz = Math.ceil((SEOUL.d.bounds[3] - SEOUL.cz0) / CH4);
  SEOUL.bByChunk = new Map(); SEOUL.rByChunk = new Map();
  const put = (m, k, v) => { if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
  for (const b of SEOUL.buildings) { const [i, j] = chunkOf(b.cx, b.cz); put(SEOUL.bByChunk, i + ',' + j, b); }
  for (const r of SEOUL.roads) for (let s = 0; s + 3 < r.P.length; s += 2) { const mx = (r.P[s] + r.P[s + 2]) / 2, mz = (r.P[s + 1] + r.P[s + 3]) / 2; const [i, j] = chunkOf(mx, mz); put(SEOUL.rByChunk, i + ',' + j, [r.w, r.P[s], r.P[s + 1], r.P[s + 2], r.P[s + 3]]); }
  // intersections: nodes shared by two or more roads; each keeps the directions of the roads leaving it
  const nodes = new Map(); SEOUL.roads.forEach((r, ri) => { if (r.w < 7) return; const n = r.P.length / 2; for (let k = 0; k < n; k++) { const key = Math.round(r.P[k * 2] * 2) + ',' + Math.round(r.P[k * 2 + 1] * 2); if (!nodes.has(key)) nodes.set(key, { x: r.P[k * 2], z: r.P[k * 2 + 1], roads: new Set(), dirs: [] }); const nd = nodes.get(key); nd.roads.add(ri);
    for (const kk of [k - 1, k + 1]) if (kk >= 0 && kk < n) { const dx = r.P[kk * 2] - r.P[k * 2], dz = r.P[kk * 2 + 1] - r.P[k * 2 + 1], l = Math.hypot(dx, dz); if (l > 4) nd.dirs.push([dx / l, dz / l, r.w]); } } });
  SEOUL.xByChunk = new Map(); for (const nd of nodes.values()) if (nd.roads.size >= 2 && nd.dirs.length >= 3 && Math.max(...nd.dirs.map(d => d[2])) >= 9) { const [i, j] = chunkOf(nd.x, nd.z); put(SEOUL.xByChunk, i + ',' + j, nd); }
}
const roadCol = new THREE.Color(0x46474c), railCol = new THREE.Color(0x4a4947), lineCol = new THREE.Color(0xb8b29a);
// three tree kinds: Korean red pine (Namsan), round broadleaf (parks), and burnt bare trees (war damage)
const jitter = (g, a, seed) => { const p = g.attributes.position; let s = seed; for (let i = 0; i < p.count; i++) { s = (s * 16807) % 2147483647; const r = s / 2147483647 - 0.5; p.setXYZ(i, p.getX(i) * (1 + r * a), p.getY(i) + r * a * 0.6, p.getZ(i) * (1 - r * a)); } g.computeVertexNormals(); return g; };
const TREES = (() => {
  const pine = []; { const t = new THREE.CylinderGeometry(0.16, 0.26, 4.2, 6); t.translate(0, 2.1, 0); t.rotateZ(0.06); pine.push([t, 0x6b3f2a]);
    [[2.3, 2.2, 3.6], [1.9, 2.0, 5.0], [1.3, 1.7, 6.3], [0.7, 1.3, 7.3]].forEach(([r, h, y], k) => { const c = new THREE.ConeGeometry(r, h, 7); c.translate(0, y, 0); jitter(c, 0.18, 11 + k); pine.push([c, [0x2a4a2c, 0x30532f, 0x37603a, 0x3e6a40][k]]); }); }
  const broad = []; { const t = new THREE.CylinderGeometry(0.18, 0.3, 3, 6); t.translate(0, 1.5, 0); broad.push([t, 0x4a3828]);
    const br = new THREE.CylinderGeometry(0.07, 0.12, 1.8, 4); br.rotateZ(0.8); br.translate(0.6, 2.9, 0); broad.push([br, 0x4a3828]);
    [[1.9, 0, 4.2, 0], [1.5, 1.1, 3.8, 0.6], [1.4, -0.9, 4.0, -0.5], [1.2, 0.2, 5.3, 0.3]].forEach(([r, x, y, z], k) => { const s = new THREE.IcosahedronGeometry(r, 0); s.translate(x, y, z); jitter(s, 0.16, 31 + k); broad.push([s, [0x4f7a34, 0x5c8a3c, 0x46702f, 0x6a943f][k]]); }); }
  const burnt = []; { const t = new THREE.CylinderGeometry(0.12, 0.24, 4.6, 5); t.translate(0, 2.3, 0); burnt.push([t, 0x231d18]);
    [[0.9, 2.6, 0.7], [-0.8, 3.1, -0.4], [0.5, 3.8, -0.9], [-0.4, 4.2, 0.8]].forEach(([dx, y, dz], k) => { const b = new THREE.CylinderGeometry(0.04, 0.09, 1.8, 4); b.translate(0, 0.9, 0); b.rotateZ(-Math.sign(dx) * 0.9); b.rotateY(Math.atan2(dz, dx)); b.translate(0, y, 0); burnt.push([b, 0x2b231d]); }); }
  return { pine, broad, burnt };
})();
const wreckG = new THREE.BoxGeometry(1.9, 1.4, 4.4);
const busG = new THREE.BoxGeometry(2.5, 3.0, 11), busWinG = new THREE.BoxGeometry(2.56, 0.9, 10.2), taxiG = new THREE.BoxGeometry(1.8, 0.9, 4.6), taxiTopG = new THREE.BoxGeometry(1.6, 0.6, 2.4), taxiSignG = new THREE.BoxGeometry(0.7, 0.25, 0.3);
const lampPoleG = (() => { const g = new THREE.CylinderGeometry(0.09, 0.14, 8, 5); g.translate(0, 4, 0); return g; })(), lampArmG = (() => { const g = new THREE.BoxGeometry(0.12, 0.12, 2.2); g.translate(0, 7.9, 1.0); return g; })(), lampHeadG = (() => { const g = new THREE.BoxGeometry(0.4, 0.18, 0.8); g.translate(0, 7.8, 2.0); return g; })();
const tlPoleG = (() => { const g = new THREE.CylinderGeometry(0.12, 0.14, 6, 6); g.translate(0, 3, 0); return g; })(), tlArmG = (() => { const g = new THREE.BoxGeometry(0.16, 0.16, 6); g.translate(0, 5.8, 3); return g; })(), tlBoxG = (() => { const g = new THREE.BoxGeometry(0.4, 0.5, 1.5); g.translate(0, 5.5, 5.4); return g; })();
const tlLampG = [-0.45, 0, 0.45].map(o => { const g = new THREE.BoxGeometry(0.42, 0.3, 0.3); g.translate(0.02, 5.5, 5.4 + o); return g; });
const cLamp = new THREE.Color(0xfff1b8), cPole = new THREE.Color(0x5d6168), cBus = [new THREE.Color(0x2f6fb5), new THREE.Color(0x3a9a4a), new THREE.Color(0xd8442e)], cTaxi = new THREE.Color(0xe0812a), cWin2 = new THREE.Color(0x1a2028), cZebra = new THREE.Color(0xe8e4d6);
// ---------- ruined building plan (deterministic per building, shared by near chunks and the far city) ----------
function plan(b) {
  const R = rng(Math.round(b.cx * 13.1) * 7 + Math.round(b.cz * 7.7) * 131 + b.P.length);
  const tintHex = TINTS[Math.floor(R() * TINTS.length)], burn = R() < 0.35 ? 0.85 : R() * 0.5, kitRoll = R();
  const o = kitRoll < 0.8 ? kitFits(b) : null; return { R, tintHex, burn, o };
}
export function isKit(b) { return RUIN.ready && !!plan(b).o; }
export function ruinTop(b, base) { // height the far-city stand-in may reach without poking through the near version
  if (!RUIN.ready) return base + b.h - 0.6; const pl = plan(b);
  if (pl.o) return base + ruinKit(null, pl.o, base, b.h, pl.R, pl.tintHex, null, true).top - 0.8;
  return base + wallHeight(b.h) - 0.6;
}
const cRoof4 = new THREE.Color(0x6d6862), cSlab = new THREE.Color(0x56524b), cCore = new THREE.Color(0x34312d), cRub = [new THREE.Color(0x6e685f), new THREE.Color(0x8b857a), new THREE.Color(0x4d4740), new THREE.Color(0x7a5e48)];
function obox(S, o, x0, x1, hz, y0, y1, col) { // box in a building's local frame (x along length, z across)
  const c = Math.cos(o.ang), s = Math.sin(o.ang); const P = (x, z, y) => new THREE.Vector3(o.cx + x * c - z * s, y, o.cz + x * s + z * c);
  const q = [[x0, -hz], [x1, -hz], [x1, hz], [x0, hz]];
  for (let k = 0; k < 4; k++) { const [ax, az] = q[k], [bx, bz] = q[(k + 1) % 4]; const a = P(ax, az, y0), b2 = P(bx, bz, y0); const n = new THREE.Vector3().subVectors(b2, a).cross(new THREE.Vector3(0, 1, 0)).normalize(); S.quad(a, b2, P(bx, bz, y1), P(ax, az, y1), col, n.negate()); }
  S.quad(P(x0, -hz, y1), P(x1, -hz, y1), P(x1, hz, y1), P(x0, hz, y1), col, new THREE.Vector3(0, 1, 0));
}
function rubble(S, x, z, r, R) { // low broken-concrete mound
  const y = height4(x, z), n = 6, top = new THREE.Vector3(x + (R() - 0.5) * r * 0.3, y + r * (0.35 + R() * 0.3), z + (R() - 0.5) * r * 0.3); const ring = [];
  for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + R() * 0.5, rr = r * (0.7 + R() * 0.5); ring.push(new THREE.Vector3(x + Math.cos(a) * rr, y - 0.15, z + Math.sin(a) * rr)); }
  const mid = ring.map(p => new THREE.Vector3().lerpVectors(p, top, 0.45).add(new THREE.Vector3((R() - 0.5) * r * 0.25, R() * r * 0.15, (R() - 0.5) * r * 0.25)));
  for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; const col = cRub[Math.floor(R() * cRub.length)];
    S.quad(ring[k], ring[k2], mid[k2], mid[k], col, new THREE.Vector3(ring[k].x - x, 0.5, ring[k].z - z)); S.tri(mid[k], mid[k2], top, cRub[(k + 1) % 4], new THREE.Vector3(0, 1, 0)); }
}

export function chunkBoxes(i, j, skip) { // building colliders only (no meshes)
  const out = [];
  for (const b of SEOUL.bByChunk.get(i + ',' + j) || []) { if (skip && skip(b)) continue; let base = 1e9; for (let k = 0; k < b.P.length; k += 2) base = Math.min(base, height4(b.P[k], b.P[k + 1]));
    let top = base + b.h; if (RUIN.ready) { const pl = plan(b); top = pl.o ? base + ruinKit(null, pl.o, base, b.h, pl.R, pl.tintHex, null, true).maxTop : base + wallHeight(b.h); }
    const bx = new THREE.Box3(); bx.min.set(1e9, base - 1.5, 1e9); bx.max.set(-1e9, top, -1e9); for (let k = 0; k < b.P.length; k += 2) { bx.min.x = Math.min(bx.min.x, b.P[k]); bx.max.x = Math.max(bx.max.x, b.P[k]); bx.min.z = Math.min(bx.min.z, b.P[k + 1]); bx.max.z = Math.max(bx.max.z, b.P[k + 1]); }
    bx.poly = b.P; out.push(bx); }
  return out;
}
// distance from a point to the walking route (shops only where somebody walks past)
const nearRoute = (x, z, max) => { for (let k = 0; k < ROUTE4.length - 1; k++) { const [ax, az] = ROUTE4[k], [bx, bz] = ROUTE4[k + 1], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(ax + dx * t - x, az + dz * t - z) < max) return true; } return false; };
const inPolyP = (P, x, z) => { let ins = false; for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) if ((P[i + 1] > z) !== (P[j + 1] > z) && x < (P[j] - P[i]) * (z - P[i + 1]) / (P[j + 1] - P[i + 1]) + P[i]) ins = !ins; return ins; };
const rectBox = (x, z, hw, hd, ux, uz, y0, y1) => { const bx = new THREE.Box3(), hx = Math.abs(ux) * hw + Math.abs(uz) * hd, hz = Math.abs(uz) * hw + Math.abs(ux) * hd; bx.min.set(x - hx, y0, z - hz); bx.max.set(x + hx, y1, z + hz); bx.poly = rectPoly(x, z, hd, hw, Math.atan2(ux, uz)); return bx; };
// everything standing along the route, worked out once: [x, z, along-x, along-z, kind]
let SPOTS = null;
export const blockedAt = (x, z, r) => { const [ci, cj] = chunkOf(x, z); for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const b of SEOUL.bByChunk.get(i + ',' + j) || []) { if (Math.abs(b.cx - x) > 70 || Math.abs(b.cz - z) > 70) continue; for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) if (inPolyP(b.P, x + dx, z + dz)) return true; } return false; };
function routeSpots() {
  SPOTS = new Map(); const R = rng(4242); let acc = 0, side = 1;
  for (let k = ROUTE4.length - 1; k > 0; k--) { const [ax, az] = ROUTE4[k], [bx, bz] = ROUTE4[k - 1], L = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / L, uz = (bz - az) / L;
    for (let t = 0; t < L; t += 3) { acc += 3; const x = ax + ux * t, z = az + uz * t; const market = z < -1690 && z > -1850, forest = kindAt(x, z) === 2; if (acc < (market ? 7 : forest ? 60 : 15)) continue;
      if (CPS4.some(c => Math.hypot(c[0] - x, c[1] - z) < 14) || FACT4.some(f => Math.hypot(f.x - x, f.z - z) < 22) || HOLES.open.some(r => x > r[0] - 14 && x < r[1] + 14 && z > r[2] - 14 && z < r[3] + 14)) continue; acc = 0; side = -side;
      const roll = R(), kind = market ? 'stall' : forest ? 'bags' : roll < 0.24 ? 'stall' : roll < 0.36 ? 'bus' : roll < 0.55 ? 'bags' : roll < 0.68 ? 'jersey' : roll < 0.92 ? 'car' : 'banner'; const o = kind === 'banner' ? 0 : (market ? 5 : 5 + R() * 4) * side, px = x + uz * o, pz = z - ux * o;
      if (blockedAt(px, pz, kind === 'banner' ? 5 : 2.6)) continue; const s = o > 0 ? -1 : 1; const [i, j] = chunkOf(px, pz), key = i + ',' + j; if (!SPOTS.has(key)) SPOTS.set(key, []); SPOTS.get(key).push([px, pz, kind === 'car' || kind === 'banner' ? ux : ux * s, kind === 'car' || kind === 'banner' ? uz : uz * s, kind]); } }
}
export function busySpot(x, z, r = 5.5) { if (!SPOTS) routeSpots(); for (const l of SPOTS.values()) for (const q of l) if (Math.hypot(q[0] - x, q[1] - z) < r) return true; return false; }
// where civilians lie along the walked parts of the route: [x, z, yaw, kind, inside the station?]
// spots on the edge of low flat roofs that look down on the route: [x, z, roof height, facing]
export function roofSpots(skip) {
  const out = []; let k = 0;
  for (let i = ROUTE4.length - 1; i > 0; i--) { const [ax, az] = ROUTE4[i], [bx, bz] = ROUTE4[i - 1]; if ((az < -725 && az > -1270) || (az < -1330 && az > -1700)) continue; const L = Math.hypot(bx - ax, bz - az) || 1;
    for (let t = 0; t < L; t += 14) { const px = ax + (bx - ax) * t / L, pz = az + (bz - az) * t / L; let best = null, bd = 46;
      for (const b of SEOUL.buildings) { const d = Math.hypot(b.cx - px, b.cz - pz); if (d > bd || d < 9 || b.h > 15 || b.h < 4 || b.used || skip(b.cx, b.cz) || isKit(b)) continue; const h = RUIN.ready ? wallHeight(b.h) : b.h; if (h < 3.5 || h > 13) continue; bd = d; best = { b, h }; }
      if (!best) continue; const { b, h } = best; let e = null, ed = 1e9, n = b.P.length / 2; for (let q = 0; q < n; q++) { const j = (q + 1) % n, mx = (b.P[q * 2] + b.P[j * 2]) / 2, mz = (b.P[q * 2 + 1] + b.P[j * 2 + 1]) / 2, d = Math.hypot(mx - px, mz - pz); if (d < ed) { ed = d; e = [mx, mz]; } }
      const cx = b.cx - e[0], cz = b.cz - e[1], cl = Math.hypot(cx, cz); if (cl < 2) continue; const x = e[0] + cx / cl * 1.1, z = e[1] + cz / cl * 1.1; if (!pointInPoly(b.P, x, z)) continue; b.used = true;
      let base = 1e9; for (let q = 0; q < b.P.length; q += 2) base = Math.min(base, height4(b.P[q], b.P[q + 1])); out.push({ x, z, y: base + h, yaw: Math.atan2(px - x, pz - z), k: k++ }); } }
  for (const b of SEOUL.buildings) delete b.used; return out;
}
export function civSpots() {
  const R = rng(777), K = ['shopper', 'office', 'elder', 'rider', 'cook', 'traveler'], out = []; let k = 0, acc = 30, side = 1; if (!SPOTS) routeSpots(); const busy = [...SPOTS.values()].flat();
  const free = (x, z) => !blockedAt(x, z, 1.6) && !busy.some(q => Math.hypot(q[0] - x, q[1] - z) < 4) && !HOLES.open.some(r => x > r[0] - 3 && x < r[1] + 3 && z > r[2] - 3 && z < r[3] + 3);
  for (let i = ROUTE4.length - 1; i > 0; i--) { const [ax, az] = ROUTE4[i], [bx, bz] = ROUTE4[i - 1], L = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / L, uz = (bz - az) / L; if ((az < -725 && az > -1270) || (az < -1330 && az > -2030) || (az < -1290 && bx < 480)) continue;
    for (let t = 0; t < L; t += 4) { acc += 4; if (acc < 74) continue; const o = side * (2.6 + R() * 3.4), x = ax + ux * t + uz * o, z = az + uz * t - ux * o; if (!free(x, z)) continue; acc = R() * 14; side = -side; out.push([x, z, R() * 6.283, K[k++ % 6]]);
      if (R() < 0.4) { const x2 = x + (R() - 0.5) * 2 + ux * 2.4, z2 = z + (R() - 0.5) * 2 + uz * 2.4; if (free(x2, z2)) out.push([x2, z2, R() * 6.283, K[k++ % 6]]); } } }   // sometimes two people together
  for (const q of [[-428, -2207, 1.2, 'elder'], [-426, -2209.2, 1.6, 'shopper'], [-394, -2210, 4.0, 'office'], [-478, -2209, 2.2, 'traveler'], [-501, -2199, 0.4, 'cook']]) out.push([...q, true]);   // people who had fled into the subway
  return out;
}
const base4 = b => { let y = 1e9; for (let k = 0; k < b.P.length; k += 2) y = Math.min(y, height4(b.P[k], b.P[k + 1])); return y; };
function shopFronts(S, G, b, o, zs, wallH, others, boxes, budget, low) {
  const P = o ? (() => { const hz = 6.83 * zs + 0.05, hl = o.l / 2, c = Math.cos(o.ang), s = Math.sin(o.ang); return [[-hl, -hz], [hl, -hz], [hl, hz], [-hl, hz]].flatMap(([a, q]) => [o.cx + a * c - q * s, o.cz + a * s + q * c]); })() : b.P;
  const n = P.length / 2; let A = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; A += P[i * 2] * P[j * 2 + 1] - P[j * 2] * P[i * 2 + 1]; }
  const R = rng(Math.abs(Math.round(b.cx * 31) + Math.round(b.cz * 17)) + 5), rect = rectBox;
  for (let i = 0; i < n && budget.n > 0; i++) { const j = (i + 1) % n; let ax = P[i * 2], az = P[i * 2 + 1], bx = P[j * 2], bz = P[j * 2 + 1]; const L = Math.hypot(bx - ax, bz - az); if (L < 5) continue;
    // walk the edge so that the outside is on the (uz, -ux) side
    let ux = (bx - ax) / L, uz = (bz - az) / L; if (A < 0) { ux = -ux; uz = -uz; ax = bx; az = bz; } const nx = uz, nz = -ux; const mx = ax + ux * L / 2, mz = az + uz * L / 2;
    if (!nearRoute(mx, mz, 34 + L * 0.3)) continue; if (others.some(q => q !== b && Math.abs(q.cx - mx) < 60 && Math.abs(q.cz - mz) < 60 && inPolyP(q.P, mx + nx * 3.4, mz + nz * 3.4))) continue;   // a wall right in front: nobody would see it
    shopRow(S, G, ax, az, ux, uz, L, wallH, R, height4, boxes, rect, true); budget.n -= L; if (budget.w > 0 && L < 46) facade(S, ax, base4(b), az, ux, uz, L, low, R, budget); }
}
/* a generator: every yield is a place where the game may go on with the next picture */
function* chunkSteps(i, j, skip) {
  const key = i + ',' + j; const S = new Soup(), T = new TSoup(); const boxes = []; const props = []; const G = SHOP.ready ? new SignSoup() : null, budget = { n: 420, w: 380 }, around = SEOUL.bByChunk.get(key) || [];
  const R = rng(i * 7919 + j * 104729 + 3);
  for (const b of around) {
    if (skip && skip(b)) continue; yield; let kitO = null, kitZ = 1;
    let base = 1e9; for (let k = 0; k < b.P.length; k += 2) base = Math.min(base, height4(b.P[k], b.P[k + 1]));
    let top = base + b.h, topMax = top; const pal = WALL[b.t] || WALL[7]; const col = pal[Math.floor(hash(i * 31 + b.P.length, j + Math.round(b.cx)) * pal.length)];
    if (!RUIN.ready) extrude(S, b.P, base - 1.5, top, col, b.h > 25 ? 0x5a5e66 : 0x6f6a62, b.h > 7, Math.round(b.cx * 7 + b.cz));
    else { const pl = plan(b), Rb = pl.R;
      if (pl.o) { const o = pl.o; const slab = (x0, x1, y, zs, intact) => intact ? obox(S, o, x0 - 0.05, x1 + 0.05, 6.83 * zs + 0.05, base + y - 0.45, base + y + 0.15, cRoof4) : obox(S, o, x0 + 0.2, x1 - 0.2, 6.6 * zs, base + y - 0.35, base + y, cSlab);
        const r = ruinKit(T, o, base, b.h, Rb, pl.tintHex, slab); top = base + r.top; topMax = base + r.maxTop; kitO = o; kitZ = r.zs;
        // dark core inside the shell fills the gaps between tiles; left open where the middle collapsed
        let xs = -o.l / 2 + 0.6; const hz = 6.83 * r.zs - 0.9; for (const [g0, g1] of r.gaps) { if (g0 > xs) obox(S, o, xs, g0, hz, base - 0.5, top - 0.6, cCore); obox(S, o, g0, g1, hz * 0.8, base - 0.5, base + 1.2, cRub[2]); xs = g1; }
        obox(S, o, xs, o.l / 2 - 0.6, hz, base - 0.5, top - 0.6, cCore);
        for (const [g0, g1] of r.gaps) for (let k = 0; k < 3; k++) { const X = g0 + (g1 - g0) * (0.2 + 0.3 * k), Z = (Rb() - 0.3) * 8; rubble(S, o.cx + X * Math.cos(o.ang) - Z * Math.sin(o.ang), o.cz + X * Math.sin(o.ang) + Z * Math.cos(o.ang), 3 + Rb() * 3, Rb); }
      } else { top = topMax = base + ruinWalls(T, b.P, base, b.h, Rb, pl.burn, pl.tintHex); const low = b.h <= 16 && top - base < 14, Rr = rng(Math.abs(Math.round(b.cx * 13 + b.cz * 7)) + 3); extrude(S, b.P, base, top, null, b.h > 25 ? 0x5a5e66 : low ? [0x3c8a62, 0x3c8a62, 0x4a9a74, 0x6f6a62, 0x7a5a4a][(Rr() * 5) | 0] : 0x6f6a62, false, 1); if (low && nearRoute(b.cx, b.cz, 75) && pointInPoly(b.P, b.cx, b.cz)) roofDress4(S, sbox, b.P, b.cx, b.cz, top, Rr, pointInPoly); }
      // rubble spilled at the foot of some walls
      if (Rb() < 0.45) { const n = b.P.length / 2; for (let k = 0, m = 1 + Math.floor(Rb() * 3); k < m; k++) { const e = Math.floor(Rb() * n), e2 = (e + 1) % n; const t = 0.2 + Rb() * 0.6;
        const ax = b.P[e * 2], az = b.P[e * 2 + 1], bx2 = b.P[e2 * 2], bz2 = b.P[e2 * 2 + 1], L = Math.hypot(bx2 - ax, bz2 - az) || 1; const nx = (bz2 - az) / L, nz = -(bx2 - ax) / L; const sgn = ((b.cx - ax) * nx + (b.cz - az) * nz) > 0 ? -1 : 1;
        const r = 1.2 + Rb() * 2.2; rubble(S, ax + (bx2 - ax) * t + nx * sgn * r * 0.7, az + (bz2 - az) * t + nz * sgn * r * 0.7, r, Rb); } } }
    const bx = new THREE.Box3(); bx.min.set(1e9, base - 1.5, 1e9); bx.max.set(-1e9, topMax, -1e9); for (let k = 0; k < b.P.length; k += 2) { bx.min.x = Math.min(bx.min.x, b.P[k]); bx.max.x = Math.max(bx.max.x, b.P[k]); bx.min.z = Math.min(bx.min.z, b.P[k + 1]); bx.max.z = Math.max(bx.max.z, b.P[k + 1]); }
    bx.poly = b.P; boxes.push(bx);
    if (G && budget.n > 0) shopFronts(S, G, b, kitO, kitZ, topMax - base, around, boxes, budget, top - base);
  }
  if (G) { if (!SPOTS) routeSpots(); const Rs = rng(i * 31 + j * 977 + 11); for (const [x, z, ux, uz, kind] of SPOTS.get(key) || []) { if (keepOpen(x, z)) continue; dressSpot(kind, S, G, x, height4(x, z), z, ux, uz, Rs, boxes, rectBox); yield; } }
  // roads as ribbons draped on the terrain
  const up = new THREE.Vector3(0, 1, 0), near = []; for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) near.push(...(SEOUL.rByChunk.get(a + ',' + b) || []));
  // free of crossing roads (and, for the pavement, of houses, holes in the ground and things standing there)?
  const clear = (x, z, ux, uz, walk) => { for (const [w, ax, az, bx, bz] of near) { const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz); if (w < 5 || l < 0.2 || Math.abs(dx * uz - dz * ux) / l < 0.32) continue; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (l * l))); if (Math.hypot(ax + dx * t - x, az + dz * t - z) < w / 2 + (walk ? 1.6 : 0.6)) return false; } return !walk || !(blockedAt(x, z, 0.9) || HOLES.open.some(r => x > r[0] - 4 && x < r[1] + 4 && z > r[2] - 4 && z < r[3] + 4)); };
  for (const [w, ax, az, bx2, bz] of SEOUL.rByChunk.get(key) || []) {
    const L = Math.hypot(bx2 - ax, bz - az); if (L < 0.2) continue; yield; const det = w >= 3 && nearRoute((ax + bx2) / 2, (az + bz) / 2, 42 + L / 2); if (det) roadDetail(S, height4, ax, az, bx2, bz, w, clear); const hw = Math.abs(w) / 2, nx = -(bz - az) / L * hw, nz = (bx2 - ax) / L * hw; const steps = Math.max(1, Math.ceil(L / 6));
    for (let s = 0; s < steps; s++) { const t0 = s / steps, t1 = (s + 1) / steps; const x0 = ax + (bx2 - ax) * t0, z0 = az + (bz - az) * t0, x1 = ax + (bx2 - ax) * t1, z1 = az + (bz - az) * t1;
      const y = (x, z) => height4(x, z) + 0.12;
      S.quad(new THREE.Vector3(x0 - nx, y(x0 - nx, z0 - nz), z0 - nz), new THREE.Vector3(x1 - nx, y(x1 - nx, z1 - nz), z1 - nz), new THREE.Vector3(x1 + nx, y(x1 + nx, z1 + nz), z1 + nz), new THREE.Vector3(x0 + nx, y(x0 + nx, z0 + nz), z0 + nz), w < 0 ? railCol : roadCol, up);
      if (!det && w >= 10 && s % 2 === 0) { const lx = nx / hw * 0.12, lz = nz / hw * 0.12; S.quad(new THREE.Vector3(x0 - lx, y(x0, z0) + 0.02, z0 - lz), new THREE.Vector3(x1 - lx, y(x1, z1) + 0.02, z1 - lz), new THREE.Vector3(x1 + lx, y(x1, z1) + 0.02, z1 + lz), new THREE.Vector3(x0 + lx, y(x0, z0) + 0.02, z0 + lz), lineCol, up); }
      // street lamps along the big roads, both sides
      if (w >= 9 && s % 5 === 0) for (const side of [-1, 1]) { const lx = x0 + nx * side * (1 + 1.4 / hw), lz = z0 + nz * side * (1 + 1.4 / hw); if (keepOpen(lx, lz)) continue; const m = new THREE.Matrix4().compose(new THREE.Vector3(lx, height4(lx, lz), lz), new THREE.Quaternion().setFromAxisAngle(up, Math.atan2(-nx * side, -nz * side)), new THREE.Vector3(1, 1, 1));
        props.push({ geo: lampPoleG, color: cPole, m }, { geo: lampArmG, color: cPole, m }, { geo: lampHeadG, color: cLamp, m }); }
      // wrecks on the big roads (burnt cars, Seoul buses, orange taxis): cover for street fights
      if (w >= 10 && R() < 0.05 && R() < 0.4) { const t = R(); const cx = x0 + (x1 - x0) * t + (R() - 0.5) * hw * 0.8, cz = z0 + (z1 - z0) * t + (R() - 0.5) * hw * 0.8, cy = height4(cx, cz), ry = Math.atan2(bx2 - ax, bz - az) + (R() - 0.5) * 0.5; const q = new THREE.Quaternion().setFromAxisAngle(up, ry);
        const bus = R() < 0.45; if (bus) { const cb = cBus[Math.floor(R() * 3)]; const m = new THREE.Matrix4().compose(new THREE.Vector3(cx, cy + 1.7, cz), q, new THREE.Vector3(1, 1, 1)); props.push({ geo: busG, color: R() < 0.4 ? new THREE.Color(0x2a2622) : cb, m }, { geo: busWinG, color: cWin2, m: new THREE.Matrix4().compose(new THREE.Vector3(cx, cy + 2.4, cz), q, new THREE.Vector3(1, 1, 1)) }); }
        else { const m = new THREE.Matrix4().compose(new THREE.Vector3(cx, cy + 0.75, cz), q, new THREE.Vector3(1, 1, 1)); if (nearRoute(cx, cz, 90)) car(S, height4, cx, cz, ry, cTaxi, true); else props.push({ geo: taxiG, color: cTaxi, m }, { geo: taxiTopG, color: cWin2, m: new THREE.Matrix4().compose(new THREE.Vector3(cx, cy + 1.45, cz - 0), q, new THREE.Vector3(1, 1, 1)) }); }
        const L2 = bus ? 5.5 : 2.3, W2 = bus ? 1.25 : 0.9; const c = Math.abs(Math.cos(ry)), sn = Math.abs(Math.sin(ry)); const hx = W2 * c + L2 * sn, hz = W2 * sn + L2 * c; { const bx = new THREE.Box3(new THREE.Vector3(cx - hx, cy, cz - hz), new THREE.Vector3(cx + hx, cy + (bus ? 3.2 : 1.6), cz + hz)); bx.poly = rectPoly(cx, cz, W2, L2, ry); boxes.push(bx); } }
      else if (w >= 10 && R() < 0.05) { const t = R(); const cx = x0 + (x1 - x0) * t + (R() - 0.5) * hw, cz = z0 + (z1 - z0) * t + (R() - 0.5) * hw, cy = height4(cx, cz), ry = Math.atan2(bx2 - ax, bz - az) + (R() - 0.5) * 0.8;
        const burnt = new THREE.Color(R() < 0.5 ? 0x26241f : 0x3a332b); if (nearRoute(cx, cz, 70)) car(S, height4, cx, cz, ry, burnt); else props.push({ geo: wreckG, color: burnt, m: new THREE.Matrix4().compose(new THREE.Vector3(cx, cy + 0.7, cz), new THREE.Quaternion().setFromAxisAngle(up, ry), new THREE.Vector3(1, 1, 1)) });
        const c = Math.abs(Math.cos(ry)), sn = Math.abs(Math.sin(ry)); const hx = 0.95 * c + 2.2 * sn, hz = 0.95 * sn + 2.2 * c; { const bx = new THREE.Box3(new THREE.Vector3(cx - hx, cy, cz - hz), new THREE.Vector3(cx + hx, cy + 1.4, cz + hz)); bx.poly = rectPoly(cx, cz, 0.95, 2.2, ry); boxes.push(bx); } } }
  }
  // parked cars, left in the snow along the kerb: cover on both sides, the way itself stays open
  { const Rc = rng(i * 613 + j * 9176 + 29); let left = 9; for (const [w, ax, az, bx, bz] of SEOUL.rByChunk.get(key) || []) { const L = Math.hypot(bx - ax, bz - az); if (w < 7 || L < 9) continue; yield; const ux = (bx - ax) / L, uz = (bz - az) / L; for (let t = 5; t < L - 4 && left > 0; t += 6.4) for (const g of [-1, 1]) { const r = Rc(), r2 = Rc(); if (r > 0.3) continue; const o = g * (w / 2 - 0.75), x = ax + ux * t - uz * o, z = az + uz * t + ux * o; if (keepOpen(x, z) || nearRoute(x, z, 4) || !nearRoute(x, z, 45) || !clear(x + ux * 3, z + uz * 3, ux, uz, true) || !clear(x - ux * 3, z - uz * 3, ux, uz, true) || !clear(x, z, ux, uz, true) || boxes.some(b => x > b.min.x - 2.6 && x < b.max.x + 2.6 && z > b.min.z - 2.6 && z < b.max.z + 2.6 && !b.poly)) continue;
      let hit = false; for (const b of boxes) if (b.car && Math.hypot(b.car[0] - x, b.car[1] - z) < 5) { hit = true; break; } if (hit) continue;
      const ry = Math.atan2(ux, uz) + (g > 0 ? 0 : Math.PI) + (r2 - 0.5) * 0.12, tall = r2 > 0.68; car(S, height4, x, z, ry, carColor(Rc()), false, tall); left--; const y = height4(x, z), c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), hx = 0.9 * c + 2.2 * s, hz = 0.9 * s + 2.2 * c, bb = new THREE.Box3(new THREE.Vector3(x - hx, y - 0.3, z - hz), new THREE.Vector3(x + hx, y + 1.45, z + hz)); bb.poly = rectPoly(x, z, 0.9, 2.2, ry); bb.car = [x, z]; boxes.push(bb); } } }
  // crosswalks and traffic lights at the big intersections
  for (const nd of SEOUL.xByChunk.get(key) || []) {
    yield; const lit = R() < 0.5 ? 0 : 2;
    for (const [dx, dz, rw] of nd.dirs) { const hw = rw / 2, d0 = hw + 2.5, px = -dz, pz = dx;
      for (let o = -hw + 0.5; o < hw - 0.4; o += 1.0) { const cx = nd.x + dx * d0 + px * o, cz = nd.z + dz * d0 + pz * o; const y = height4(cx, cz) + 0.16;
        S.quad(new THREE.Vector3(cx - px * 0.25 - dx * 1.5, y, cz - pz * 0.25 - dz * 1.5), new THREE.Vector3(cx + px * 0.25 - dx * 1.5, y, cz + pz * 0.25 - dz * 1.5), new THREE.Vector3(cx + px * 0.25 + dx * 1.5, y, cz + pz * 0.25 + dz * 1.5), new THREE.Vector3(cx - px * 0.25 + dx * 1.5, y, cz - pz * 0.25 + dz * 1.5), cZebra, up); }
      if (rw >= 9) { const tx = nd.x + dx * (d0 + 3) + px * (hw + 1.2), tz = nd.z + dz * (d0 + 3) + pz * (hw + 1.2); const m = new THREE.Matrix4().compose(new THREE.Vector3(tx, height4(tx, tz), tz), new THREE.Quaternion().setFromAxisAngle(up, Math.atan2(-px, -pz)), new THREE.Vector3(1, 1, 1));
        props.push({ geo: tlPoleG, color: cPole, m }, { geo: tlArmG, color: cPole, m }, { geo: tlBoxG, color: new THREE.Color(0x2b2d30), m });
        tlLampG.forEach((g, q) => props.push({ geo: g, color: new THREE.Color(q === lit ? (q === 0 ? 0xff3b2e : 0x3bff6a) : 0x3a3a3a), m })); } }
  }
  // trees in parks / on Namsan
  const x0 = SEOUL.cx0 + i * CH4, z0 = SEOUL.cz0 + j * CH4; let nt = 0;
  for (let gz = 0; gz < CH4 && nt < 75; gz += 8) for (let gx = 0; gx < CH4 && nt < 75; gx += 8) { if (!gx) yield;
    const x = x0 + gx + R() * 6, z = z0 + gz + R() * 6; const k = kindAt(x, z); if (k !== 1 && k !== 2) { R(); continue; } if (R() > (k === 2 ? 0.6 : 0.28)) continue; if (Math.abs(x - STRIP.x) < 40 && z < STRIP.z0 + 30 && z > STRIP.z1 - 30) continue; if (x > -236 && x < -212 && z > -410 && z < -394) continue;
    const y = height4(x, z), s = 0.8 + R() * 0.7; const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(s, s * (0.9 + R() * 0.5), s));
    const kind = k === 2 ? (R() < 0.75 ? TREES.pine : R() < 0.85 ? TREES.broad : TREES.burnt) : (R() < 0.7 ? TREES.broad : R() < 0.5 ? TREES.burnt : TREES.pine);
    m.multiply(new THREE.Matrix4().makeRotationY(R() * 6.28)); if (!keepOpen(x, z)) for (const [g, c] of kind) props.push({ geo: g, color: new THREE.Color(c), m }); nt++;
  }
  const group = new THREE.Group(); let np = 0; for (const q of props) { S.prop(q.geo, q.color, q.m); if (++np % 40 === 0) yield; } yield;
  const g1 = S.geo(); if (g1) group.add(new THREE.Mesh(g1, propMat)); yield;
  const tg = T.geo(); if (tg) group.add(new THREE.Mesh(tg, RUIN.mat)); yield;
  const sg = G && G.mesh(); if (sg) group.add(sg);
  return { group, boxes };
}

// ---------- streaming ----------
const without = (L, boxes) => { const s = new Set(boxes); let n = 0; for (let i = 0; i < L.length; i++) if (!s.has(L[i])) L[n++] = L[i]; L.length = n; };   // take these out of the list in one go
export class ChunkManager4 {
  constructor(scene, colliders, skip) { this.scene = scene; this.colliders = colliders; this.skip = skip; this.chunks = new Map(); this.queue = []; this.center = [-99, -99]; this.dirty = false;
    bucket(); const b = SEOUL.d.bounds; this.far = new THREE.Mesh(grid(b[0] - 200, b[2] - 200, (b[1] - b[0]) + 400, (b[3] - b[2]) + 400, 40, true), groundMat); this.far.name = 'far'; scene.add(this.far); }
  key(i, j) { return i + ',' + j; }
  off(w) { const c = this.chunks.get(this.key(w.i, w.j)); return !c || c.lod !== w.lod || !!c.props !== w.props || !!c.col !== w.col; }
  update(px, pz, force = false) {
    const [ci, cj] = chunkOf(px, pz); if (this.px !== undefined) { this.vx = this.vx * 0.9 + (px - this.px) * 0.1; this.vz = this.vz * 0.9 + (pz - this.pz) * 0.1; } else this.vx = this.vz = 0; this.px = px; this.pz = pz;
    if (ci !== this.center[0] || cj !== this.center[1] || force) {
      this.center = [ci, cj]; const want = this.want = new Map(), v = Math.hypot(this.vx, this.vz), ux = v > 0.08 ? this.vx / v : 0, uz = v > 0.08 ? this.vz / v : 0;
      for (let i = ci - 3; i <= ci + 3; i++) for (let j = cj - 3; j <= cj + 3; j++) { if (i < -1 || j < -1 || i > SEOUL.ncx || j > SEOUL.ncz) continue; const d = Math.max(Math.abs(i - ci), Math.abs(j - cj)), c = this.chunks.get(this.key(i, j));
        /* first what somebody can bump into, then the bare ground (quick), then the houses: the ones ahead of a fast ride before the ones behind */
        want.set(this.key(i, j), { i, j, d, lod: d <= 1 ? 0 : d === 2 ? 1 : 2, props: d <= 2, col: d <= 1, o: d <= 1 ? d - 20 : d > 2 || c && c.props ? d - 10 : d - ((i - ci) * ux + (j - cj) * uz) * 0.6 }); }
      for (const [k] of this.chunks) if (!want.has(k)) this.unload(k); if (this.job && !(want.get(this.job.k) || {}).props) this.job = null;
      this.queue = [...want.values()].filter(w => this.off(w)).sort((a, b) => a.o - b.o);
      if (this.job) { const n = this.queue.findIndex(w => this.key(w.i, w.j) === this.job.k); if (n < 0) this.job = null; else if (this.queue[0].o > -11) this.queue.unshift(this.queue.splice(n, 1)[0]); }   // go on with the half-finished one
    }
    /* a block of houses is a lot of work (it used to stop the picture for up to 0.15 s): now a few thousandths of a second per picture */
    const t0 = performance.now(), q0 = this.queue[0]; if (!q0) return; const ms = force ? 1e9 : q0.d <= 1 && !(this.chunks.get(this.key(q0.i, q0.j)) || {}).props ? 7 : 2.2 + Math.min(2, this.queue.length * 0.1);
    while (this.queue.length) { const w = this.queue[0], k = this.key(w.i, w.j); if (!this.job || this.job.k !== k) this.job = { k, it: this.steps(k) };
      let r; do r = this.job.it.next(); while (!r.done && (force || performance.now() - t0 < ms)); if (!r.done) return; this.job = null; if (!this.off(w)) this.queue.shift(); if (!force && performance.now() - t0 > ms) return; }
  }
  *steps(k) {
    let w = this.want.get(k), c = this.chunks.get(k); if (!c) { c = { i: w.i, j: w.j }; this.chunks.set(k, c); }
    if (c.lod !== w.lod) { const x0 = SEOUL.cx0 + w.i * CH4, z0 = SEOUL.cz0 + w.j * CH4, res = [4, 10, 20][w.lod]; for (let z = 0; z <= CH4; z += res) { for (let x = 0; x <= CH4; x += res) height4(x0 + x, z0 + z); yield; }
      const m = new THREE.Mesh(grid(x0, z0, CH4, CH4, res, false), groundMat); if (c.mesh) { this.scene.remove(c.mesh); c.mesh.geometry.dispose(); } c.mesh = m; this.scene.add(m); c.lod = w.lod; yield; }
    if (w.props && !c.props) { const pr = yield* chunkSteps(w.i, w.j, this.skip); c.props = pr; this.scene.add(pr.group); w = this.want.get(k) || w; }
    else if (!w.props && c.props) { this.dropCol(c); this.scene.remove(c.props.group); c.props.group.traverse(o => o.geometry && o.geometry.dispose()); c.props = null; }
    if (c.props) { if (w.col && !c.col) { for (const b of c.props.boxes) this.colliders.push(b); c.col = true; this.dirty = true; } else if (!w.col && c.col) this.dropCol(c); }
  }
  // multiplayer host: building colliders around every player too (AI there needs walls for cover and line of sight)
  extraCenters(pts) {
    this.extra = this.extra || new Map(); const want = new Set();
    for (const p of pts) { const [ci, cj] = chunkOf(p.x, p.z); for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) { const k = this.key(i, j); const c = this.chunks.get(k); if (!(c && c.col)) want.add(k); } }
    for (const [k, boxes] of this.extra) if (!want.has(k)) { without(this.colliders, boxes); this.extra.delete(k); this.dirty = true; }
    for (const k of want) if (!this.extra.has(k)) { const [i, j] = k.split(',').map(Number); const boxes = chunkBoxes(i, j, this.skip); this.extra.set(k, boxes); this.colliders.push(...boxes); this.dirty = true; }
  }
  dropCol(c) { if (!c.col || !c.props) { c.col = false; return; } without(this.colliders, c.props.boxes); c.col = false; this.dirty = true; }
  unload(k) { const c = this.chunks.get(k); if (this.job && this.job.k === k) this.job = null; if (c.mesh) { this.scene.remove(c.mesh); c.mesh.geometry.dispose(); } if (c.props) { this.dropCol(c); this.scene.remove(c.props.group); c.props.group.traverse(o => o.geometry && o.geometry.dispose()); } this.chunks.delete(k); }
}

// ---------- far city: every building as a plain block, slightly inset so the detailed chunk version always covers it ----------
export class FarCity {
  constructor(scene, skip) { this.regions = []; const R = 300, groups = new Map();
    for (const b of SEOUL.buildings) { if (skip && skip(b)) continue; const k = Math.floor(b.cx / R) + ',' + Math.floor(b.cz / R) + (isKit(b) ? 'K' : ''); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(b); }
    for (const [k, list] of groups) { const S = new Soup(); let cx = 0, cz = 0;
      for (const b of list) { const P = new Float32Array(b.P.length); for (let q = 0; q < P.length; q += 2) { const dx = b.P[q] - b.cx, dz = b.P[q + 1] - b.cz, l = Math.hypot(dx, dz) || 1, s = Math.max(0, l - 0.5) / l; P[q] = b.cx + dx * s; P[q + 1] = b.cz + dz * s; }
        let base = 1e9; for (let q = 0; q < P.length; q += 2) base = Math.min(base, height4(P[q], P[q + 1]));
        const pal = WALL[b.t] || WALL[7]; extrude(S, P, base - 1.5, Math.max(base + 1, ruinTop(b, base)), RUIN.ready ? 0x8f8a82 : pal[0], b.h > 25 ? 0x5a5e66 : 0x6f6a62, false, 1); cx += b.cx; cz += b.cz; }
      const g = S.geo(); if (!g) continue; const m = new THREE.Mesh(g, propMat); m.userData.c = [cx / list.length, cz / list.length]; m.userData.kit = k.endsWith('K'); m.name = 'farcity'; scene.add(m); this.regions.push(m); } }
  update(px, pz, far) { for (const m of this.regions) { const d = Math.hypot(m.userData.c[0] - px, m.userData.c[1] - pz); m.visible = d < far + 170 && !(m.userData.kit && far < 600 && d < 430); } }  // kit ruins have gaps: never show their stand-ins near the player
}

// ---------- landmarks (hand-made) ----------
function runway(scene) { // asphalt strip with edge and centre markings
  const S = new Soup(); const A = new THREE.Color(0x3b3c40), Wt = new THREE.Color(0xd9d6c8), up = new THREE.Vector3(0, 1, 0); const x = STRIP.x, hw = 26;
  for (let z = STRIP.z0; z > STRIP.z1; z -= 10) { const z2 = Math.max(STRIP.z1, z - 10); const y1 = height4(x, z) + 0.16, y2 = height4(x, z2) + 0.16;
    S.quad(new THREE.Vector3(x - hw, y1, z), new THREE.Vector3(x + hw, y1, z), new THREE.Vector3(x + hw, y2, z2), new THREE.Vector3(x - hw, y2, z2), A, up);
    if (((z - STRIP.z0) / 10 | 0) % 3 === 0) S.quad(new THREE.Vector3(x - 0.5, y1 + 0.03, z), new THREE.Vector3(x + 0.5, y1 + 0.03, z), new THREE.Vector3(x + 0.5, y2 + 0.03, z2 + 4), new THREE.Vector3(x - 0.5, y2 + 0.03, z2 + 4), Wt, up);
    for (const ex of [-hw + 1, hw - 1.6]) S.quad(new THREE.Vector3(x + ex, y1 + 0.03, z), new THREE.Vector3(x + ex + 0.6, y1 + 0.03, z), new THREE.Vector3(x + ex + 0.6, y2 + 0.03, z2), new THREE.Vector3(x + ex, y2 + 0.03, z2), Wt, up); }
  for (const zz of [STRIP.z0 - 8, STRIP.z1 + 8]) for (let k = -8; k <= 8; k++) { const y = height4(x, zz) + 0.19; if (k === 0) continue; S.quad(new THREE.Vector3(x + k * 2.6 - 0.6, y, zz + 6), new THREE.Vector3(x + k * 2.6 + 0.6, y, zz + 6), new THREE.Vector3(x + k * 2.6 + 0.6, y, zz - 6), new THREE.Vector3(x + k * 2.6 - 0.6, y, zz - 6), Wt, up); }
  const g = S.geo(); if (g) scene.add(new THREE.Mesh(g, propMat));
}
function flattenGroup(grp) { // bake a hand-built landmark into 2 draw calls: toon-lit parts and self-lit (glass/lamps) parts
  grp.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(grp.matrixWorld).invert(); const lit = [], glow = [];
  grp.traverse(o => { if (!o.isMesh) return; let g = o.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); if (g.index) g = g.toNonIndexed(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals(); const c = o.material.color, n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    (o.material.isMeshBasicMaterial ? glow : lit).push(g); });
  grp.clear();
  if (lit.length) grp.add(new THREE.Mesh(mergeGeometries(lit, false), new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp })));
  if (glow.length) { const m = new THREE.Mesh(mergeGeometries(glow, false), new THREE.MeshBasicMaterial({ vertexColors: true })); m.userData.outlineParameters = { visible: false }; grp.add(m); }
}
function polyFrom(arr) { const P = new Float32Array(arr.length); for (let i = 0; i < arr.length; i++) P[i] = arr[i] / 10; if (P[0] === P[P.length - 2] && P[1] === P[P.length - 1]) return P.slice(0, P.length - 2); return P; }
function boxOf(P, y0, y1) { const b = new THREE.Box3(); b.min.set(1e9, y0, 1e9); b.max.set(-1e9, y1, -1e9); for (let k = 0; k < P.length; k += 2) { b.min.x = Math.min(b.min.x, P[k]); b.max.x = Math.max(b.max.x, P[k]); b.min.z = Math.min(b.min.z, P[k + 1]); b.max.z = Math.max(b.max.z, P[k + 1]); } b.poly = P; return b; }
const M = (hex, o = {}) => new THREE.MeshToonMaterial({ color: hex, gradientMap: toonRamp, ...o });
export function buildLandmarks(scene, colliders) {
  runway(scene); const out0 = {};
  { const b = BOUNDS4, cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2; // ground beyond the edges only: a ring with the play area cut out (a full plane drowned low streets)
    const sh = new THREE.Shape([new THREE.Vector2(cx - 4500, cz - 4500), new THREE.Vector2(cx + 4500, cz - 4500), new THREE.Vector2(cx + 4500, cz + 4500), new THREE.Vector2(cx - 4500, cz + 4500)]);
    const E = 20; sh.holes.push(new THREE.Path([new THREE.Vector2(b.minX - E, b.minZ - E), new THREE.Vector2(b.minX - E, b.maxZ + E), new THREE.Vector2(b.maxX + E, b.maxZ + E), new THREE.Vector2(b.maxX + E, b.minZ - E)]));
    const g = new THREE.ShapeGeometry(sh); g.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshToonMaterial({ color: 0x66666a, gradientMap: toonRamp, side: THREE.DoubleSide })); m.position.set(0, 5.2, 0); m.userData.outlineParameters = { visible: false }; scene.add(m);
    // the rest of Seoul beyond the play area: plain blocks, only shown from the air
    const S = new Soup(); const R = rng(777); const pal = [0x8f8a82, 0x9b968c, 0x7f7b74, 0xa8a297, 0x6f6c68].map(c => c);
    for (let n = 0; n < 1400; n++) { const ang = R() * Math.PI * 2, dist = 120 + Math.pow(R(), 0.7) * 1700; let x = cx + Math.cos(ang) * (b.maxX - b.minX) / 2 * 1.05, z = cz + Math.sin(ang) * (b.maxZ - b.minZ) / 2 * 1.05; x += Math.cos(ang) * dist; z += Math.sin(ang) * dist;
      if (x > b.minX - 60 && x < b.maxX + 60 && z > b.minZ - 60 && z < b.maxZ + 60) continue; const sx = 12 + R() * 30, sz = 10 + R() * 22, hgt = R() < 0.12 ? 35 + R() * 50 : 6 + R() * 22, a = R() * Math.PI;
      const c = Math.cos(a), s = Math.sin(a), P = new Float32Array([x + (-sx * c + sz * s) / 2, z + (-sx * s - sz * c) / 2, x + (sx * c + sz * s) / 2, z + (sx * s - sz * c) / 2, x + (sx * c - sz * s) / 2, z + (sx * s + sz * c) / 2, x + (-sx * c - sz * s) / 2, z + (-sx * s + sz * c) / 2]);
      extrude(S, P, 4, 5.2 + hgt, pal[Math.floor(R() * pal.length)], 0x5f5b56, false, 1); }
    const og = S.geo(); if (og) { const om = new THREE.Mesh(og, propMat); om.name = 'outerCity'; om.userData.outlineParameters = { visible: false }; scene.add(om); out0.outer = om; } }
  const L = SEOUL.lm, F = SEOUL.d.lmfoot, out = { names: [], outer: out0.outer };
  const S = new Soup();
  // 국립중앙박물관: long pale stone hall
  if (F['168364800']) { const P = polyFrom(F['168364800']); let base = 1e9; for (let k = 0; k < P.length; k += 2) base = Math.min(base, height4(P[k], P[k + 1])); extrude(S, P, base - 1, base + 24, 0xd6cfbf, 0xbab3a4, false); colliders.push(boxOf(P, base - 1, base + 24)); }
  // 서울특별시청 (new hall: glass wave) + 서울도서관 (old stone building)
  if (F['198561926']) { const P = polyFrom(F['198561926']); let base = 1e9; for (let k = 0; k < P.length; k += 2) base = Math.min(base, height4(P[k], P[k + 1])); extrude(S, P, base - 1, base + 52, 0x5f86a8, 0x7a98b2, true, 77); colliders.push(boxOf(P, base - 1, base + 52)); }
  if (F['10757525']) { const P = polyFrom(F['10757525']); let base = 1e9; for (let k = 0; k < P.length; k += 2) base = Math.min(base, height4(P[k], P[k + 1])); extrude(S, P, base - 1, base + 18, 0xc9bfa8, 0x5b6a5a, true, 12); colliders.push(boxOf(P, base - 1, base + 18)); }
  const g = S.geo(); if (g) scene.add(new THREE.Mesh(g, propMat));
  // 서울광장 oval lawn
  { const p = L.plaza; const y = height4(p[0], p[1]); const lawn = new THREE.Mesh(new THREE.CircleGeometry(1, 40), M(0x5d8a3e)); lawn.rotation.x = -Math.PI / 2; lawn.scale.set(34, 48, 1); lawn.position.set(p[0], y + 0.12, p[1]); scene.add(lawn); }
  // N서울타워 on the Namsan summit
  { const p = L.tower; const y = height4(p[0], p[1]); const grp = new THREE.Group(); grp.position.set(p[0], y, p[1]);
    const add = (geo, mat, yy) => { const m = new THREE.Mesh(geo, mat); m.position.y = yy; grp.add(m); return m; };
    const lathe = (pts, col, seg = 24) => add(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), M(col), 0);
    const glow = (col, op = 1) => new THREE.MeshBasicMaterial({ color: col, transparent: op < 1, opacity: op });
    // plaza building around the foot (ring with a glass band)
    lathe([[0, 0], [15, 0], [15, 1.2], [14.6, 1.2], [14.6, 6.5], [15.4, 6.6], [15.4, 7.4], [0, 7.4]], 0x8e8a83, 28);
    add(new THREE.CylinderGeometry(14.7, 14.7, 2.6, 28, 1, true), glow(0x5f7d99), 3.4);
    // the shaft: concrete, gently tapering, four fluted ribs
    lathe([[4.6, 7], [4.1, 20], [3.5, 40], [3.0, 58], [2.9, 61]], 0xe8e4dc, 20);
    for (let k = 0; k < 4; k++) { const fin = new THREE.Mesh(new THREE.BoxGeometry(0.9, 54, 1.2), M(0xd8d3ca)); fin.position.set(Math.cos(k * Math.PI / 2) * 3.6, 34, Math.sin(k * Math.PI / 2) * 3.6); fin.rotation.y = -k * Math.PI / 2; fin.rotation.z = (k % 2 ? 1 : -1) * 0; const sc = 1; fin.scale.set(sc, 1, sc); grp.add(fin);
      fin.geometry.translate(0, 0, 0); }
    // observation deck: flared skirt, two glass decks with a white ring between, roof cap
    lathe([[2.9, 60], [5.2, 62.2], [7.4, 63.4], [7.6, 64.2]], 0xcfcac2, 28);
    add(new THREE.CylinderGeometry(7.4, 7.2, 3.4, 28, 1, true), glow(0x7fa2c6), 66.0);
    lathe([[7.8, 67.6], [8.0, 68.4], [7.8, 69.1], [0, 69.1]], 0xf0ede6, 28);
    add(new THREE.CylinderGeometry(7.0, 7.3, 3.0, 28, 1, true), glow(0xffd590), 70.7);   // restaurant level, lit
    lathe([[7.2, 72.2], [6.6, 73.4], [4.2, 74.6], [3.0, 75.4], [0, 75.4]], 0xd7d2ca, 28);
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; const mul = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.4, 0.18), M(0x9aa3ad)); mul.position.set(Math.cos(a) * 7.42, 66, Math.sin(a) * 7.42); grp.add(mul);
      const m2 = mul.clone(); m2.scale.y = 0.9; m2.position.set(Math.cos(a) * 7.2, 70.7, Math.sin(a) * 7.2); grp.add(m2); }
    // equipment drum and the red-and-white antenna mast
    add(new THREE.CylinderGeometry(2.4, 2.8, 8, 12), M(0xe2ded6), 79.4); add(new THREE.CylinderGeometry(2.45, 2.45, 1.2, 12, 1, true), glow(0x2a2e34), 80.5);
    const segs = 10; for (let k = 0; k < segs; k++) { const r0 = 1.5 - k * 0.09, r1 = r0 - 0.09; add(new THREE.CylinderGeometry(r1, r0, 2.6, 8), M(k % 2 ? 0xf2f2ee : 0xd43a2a), 84.7 + k * 2.6); }
    add(new THREE.CylinderGeometry(0.18, 0.45, 12, 6), M(0xeeeeee), 116.5);
    for (const y of [86, 96, 106]) for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; const arm = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.12), M(0xbfbfbf)); arm.position.set(Math.cos(a) * 1.2, y, Math.sin(a) * 1.2); arm.rotation.y = -a; grp.add(arm); }
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.8, 8, 6), glow(0xff3020)); beacon.position.y = 123; grp.add(beacon);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.35, 6, 4), glow(0xff4030)); b2.position.set(Math.cos(a) * 7.7, 64.4, Math.sin(a) * 7.7); grp.add(b2); }
    // 팔각정 (octagonal pavilion) on the summit beside the tower
    { const pv = new THREE.Group(); pv.position.set(6, height4(p[0] + 6, p[1] + 40) - y, 40);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(7, 7.6, 1.2, 8), M(0xa49f95)); base.position.y = 0.6; pv.add(base);
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + Math.PI / 8; const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 4.2, 6), M(0xa1352a)); col.position.set(Math.cos(a) * 5.6, 3.3, Math.sin(a) * 5.6); pv.add(col); }
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(6.1, 6.1, 0.9, 8, 1, true), M(0x2e7a5e)); beam.position.y = 5.6; pv.add(beam);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(8.6, 3.6, 8), M(0x3b3d42)); roof.position.y = 7.6; pv.add(roof);
      const roof2 = new THREE.Mesh(new THREE.ConeGeometry(3.4, 2.4, 8), M(0x3b3d42)); roof2.position.y = 9.6; pv.add(roof2);
      grp.add(pv); colliders.push(new THREE.Box3(new THREE.Vector3(p[0] + 6 - 6, y + pv.position.y, p[1] + 40 - 6), new THREE.Vector3(p[0] + 6 + 6, y + pv.position.y + 1.2, p[1] + 40 + 6))); }
    flattenGroup(grp); scene.add(grp); colliders.push(boxOf(new Float32Array([p[0] - 3.4, p[1] - 3.4, p[0] + 3.4, p[1] - 3.4, p[0] + 3.4, p[1] + 3.4, p[0] - 3.4, p[1] + 3.4]), y, y + 120)); out.tower = grp; }
  // 숭례문: stone platform with an arch + two-tier wooden gate house
  { const p = L.gate; const y = height4(p[0], p[1]); const grp = new THREE.Group(); grp.position.set(p[0], y, p[1]);
    let ang = 0.0; if (F['10647050']) { const P = polyFrom(F['10647050']); let best = 0; for (let k = 0; k < P.length; k += 2) { const j = (k + 2) % P.length; const ex = P[j] - P[k], ez = P[j + 1] - P[k + 1], l = Math.hypot(ex, ez); if (l > best) { best = l; ang = Math.atan2(ex, ez); } } }
    grp.rotation.y = ang + Math.PI / 2;
    const stone = M(0x9d978a), wood = M(0x8a2f24), roofM = M(0x2f3236), green = M(0x3e6e5a);
    const add = (geo, mat, x, yy, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, yy, z); grp.add(m); return m; };
    add(new THREE.BoxGeometry(12, 6.5, 30), stone, 0, 3.25, 0).geometry.translate(0, 0, 0);
    add(new THREE.BoxGeometry(12.2, 4.4, 5.2), M(0x1d1c1a), 0, 2.2, 0); // arch opening (dark)
    add(new THREE.BoxGeometry(9, 3.6, 22), wood, 0, 8.3, 0); add(new THREE.BoxGeometry(9.4, 0.5, 22.4), green, 0, 10.2, 0);
    // curved hip roofs: wide flat slab + raised ridge, eaves flaring past the walls
    const hip = (y0, sx, sz, h) => { const g = new THREE.CylinderGeometry(0.5, 0.5 * Math.SQRT2, 1, 4, 1); g.rotateY(Math.PI / 4); g.scale(sx * 1.414 / 1.414, h, sz); const m = new THREE.Mesh(g, roofM); m.scale.set(1, 1, 1); m.position.set(0, y0, 0); grp.add(m); return m; };
    hip(10.9, 15, 28, 1.6);
    add(new THREE.BoxGeometry(7, 3.0, 18), wood, 0, 13.0, 0); add(new THREE.BoxGeometry(7.4, 0.4, 18.4), green, 0, 14.6, 0); hip(15.6, 12.5, 24, 2.2); add(new THREE.BoxGeometry(0.8, 0.8, 18), roofM, 0, 16.9, 0);
    scene.add(grp); grp.updateMatrixWorld(true);
    const c = Math.cos(grp.rotation.y), s = Math.sin(grp.rotation.y); const corner = (lx, lz) => [p[0] + lx * c + lz * s, p[1] - lx * s + lz * c];
    const seg = (z0, z1) => { const pts = [corner(-6, z0), corner(6, z0), corner(6, z1), corner(-6, z1)].flat(); colliders.push(boxOf(new Float32Array(pts), y, y + 17)); };
    seg(-15, -2.6); seg(2.6, 15); out.gate = grp; }
  return out;
}
// ids of the OSM buildings I replaced with my own models (or that sit right where they stand)
export function landmarkSkip() {
  const L = SEOUL.lm; const near = (b, p, r) => Math.hypot(b.cx - p[0], b.cz - p[1]) < r;
  return b => near(b, L.tower, 14) || (near(b, L.tower, 110) && b.h > 15) || near(b, L.gate, 18) || (Math.abs(b.cx - L.plaza[0]) < 30 && Math.abs(b.cz - L.plaza[1]) < 44 && b.h < 25);
}
export function duskSky(scene) {
  const g = new THREE.SphereGeometry(900, 24, 12); const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x1b2536) }, mid: { value: new THREE.Color(0x4b566b) }, hor: { value: new THREE.Color(0x8d93a3) }, dim: { value: 1 }, flash: { value: 0 }, haze: { value: new THREE.Vector4(0, 0, 0, 0) /* the empty one is (0, 0, 0, 1): a black sky */ }, fdir: { value: new THREE.Vector3(0, 0, -1) } },
    vertexShader: 'varying vec3 vp; void main(){ vp = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 hor; uniform vec3 fdir; uniform vec4 haze; uniform float dim; uniform float flash; varying vec3 vp; void main(){ vec3 d = normalize(vp); float y = d.y; vec3 c = mix(hor, mid, smoothstep(-0.02, 0.18, y)); c = mix(c, top, smoothstep(0.18, 0.7, y)); float glow = pow(max(0.0, dot(d, normalize(vec3(-0.6, 0.05, 0.8)))), 6.0); c += vec3(0.30, 0.20, 0.14) * glow; /* guns behind the horizon (juice.js) */ if (flash > 0.0) c += vec3(0.75, 0.45, 0.22) * flash * pow(max(0.0, dot(d, fdir)), 26.0) * smoothstep(0.34, 0.0, abs(y)); gl_FragColor = vec4(c * dim, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n gl_FragColor.rgb = mix(gl_FragColor.rgb, haze.rgb, haze.a); }' });
  m.userData.outlineParameters = { visible: false }; const s = new THREE.Mesh(g, m); s.renderOrder = -1; s.frustumCulled = false; scene.add(s); return s;
}
// debug: kit-built buildings with a collapsed middle (used by the test harness)
export function collapsedRuins() { const out = []; for (const b of SEOUL.buildings) { const pl = plan(b); if (!pl.o) continue; let base = 0; const r = ruinKit(null, pl.o, base, b.h, pl.R, pl.tintHex, null, true); if (r.gaps.length) out.push({ cx: pl.o.cx, cz: pl.o.cz, ang: pl.o.ang, l: pl.o.l, w: pl.o.w }); } return out; }
