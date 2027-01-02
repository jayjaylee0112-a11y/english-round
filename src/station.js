// 시청역 (City Hall, Line 1 · Line 2), turned into an NK underground fortress, plus the fortified Seoul Plaza above it.
// Route: south entrance (Exit 5) → B1 concourse → B2 Line 2 platform → B3 deep transfer passage → B4 machine room with the city's pipes
//        → B5 NK command bunker → long escalator up to Seoul Plaza. Half way up a rocket brings the roof down (cavein.js):
//        the way out is then the sewer behind the east wall, on your belly, and a manhole by City Hall.
import * as THREE from 'three';
import { toonRamp } from './assets.js';
import { UNDER, rectPoly } from './world.js';
import { height4, HOLES } from './world4.js';
import { SHOP, SignSoup, shopRow, stall } from './shops.js';
import { TexSoup, Signs, MAT, texMat, words } from './texsoup.js';

const L1 = 0x0052a4, L2 = 0x00a84d;
// layout (x east, z north = negative). Floors may lie above each other: groundAt() takes the one under your feet
const S1 = [-420, -408, -2186, -2164];        // entrance stair: top at z = -2164, down to B1
const B1 = [-440, -372, -2226, -2186];        // big concourse with an underground shopping street
const S2 = [-462, -440, -2212, -2200];        // stair B1 → B2 (down toward west)
const B2 = [-530, -462, -2216, -2190];        // Line 2 platform
const PIT = [-530, -462, -2190, -2184];       // Line 2 track (south of the platform)
const S3 = [-526, -512, -2236, -2216];        // stair B2 → B3 (down toward north)
const B3 = [-530, -426, -2252, -2236];        // deep transfer hall
const S5 = [-446, -432, -2272, -2252];        // stair B3 → B4 (down toward north)
const B4 = [-512, -426, -2296, -2272];        // machine room and utility tunnel
const S6 = [-512, -500, -2272, -2252];        // stair B4 → B5 (down toward south)
const B5 = [-512, -430, -2252, -2216];        // NK command bunker, twenty metres under the transfer hall
const LN = [-430, -406, -2232, -2216];        // landing at the foot of the long escalator
const S4 = [-424, -412, -2312, -2232];        // long escalator up into the plaza (top at z = -2312)
// the sewer: a hole in the east wall of the escalator, a brick pipe, a chamber where you can stand, a pipe again, a shaft with a ladder
export const DRAIN = { hole: [-2278.7, -2277], x: [-409.05, -407.35], room: [-411.4, -405, -2303, -2297], shaft: [-409.3, -406.9, -2321.8, -2319], y: [-11.2, -9.6, -8.6], h: 1.25, rubble: [-2295, -2284], out: [-408.1, -2323.6] };
// walking line through the fortress, [x, z, floor]: filled in by buildStation(). SEWER_PATH is the line after the roof has come down
export const UNDER_PATH = [], SEWER_PATH = [];
export const STATION = { loot: [], defenders: [], pops: [], rest: [], box: [-536, -340, -2326, -2160] };
export const underStation = (x, y, z) => x > -536 && x < -340 && z > -2324 && z < -2162 && y < height4(x, z) - 2.5;

export class VSoup { // vertex-coloured flat-shaded boxes
  constructor() { this.p = []; this.c = []; this.n = []; }
  tri(a, b, c, col) { const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize(); for (const v of [a, b, c]) { this.p.push(v.x, v.y, v.z); this.c.push(col.r, col.g, col.b); this.n.push(n.x, n.y, n.z); } }
  quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
  box(x0, x1, y0, y1, z0, z1, hex) { const c = new THREE.Color(hex), V = (x, y, z) => new THREE.Vector3(x, y, z);
    this.quad(V(x0, y1, z0), V(x0, y1, z1), V(x1, y1, z1), V(x1, y1, z0), c); this.quad(V(x0, y0, z0), V(x1, y0, z0), V(x1, y0, z1), V(x0, y0, z1), c);
    this.quad(V(x0, y0, z1), V(x1, y0, z1), V(x1, y1, z1), V(x0, y1, z1), c); this.quad(V(x1, y0, z0), V(x0, y0, z0), V(x0, y1, z0), V(x1, y1, z0), c);
    this.quad(V(x1, y0, z1), V(x1, y0, z0), V(x1, y1, z0), V(x1, y1, z1), c); this.quad(V(x0, y0, z0), V(x0, y0, z1), V(x0, y1, z1), V(x0, y1, z0), c); }
  rbox(cx, cy, cz, sx, sy, sz, rx, ry, rz, hex) { // rotated box
    const c = new THREE.Color(hex), m = new THREE.Matrix4().compose(new THREE.Vector3(cx, cy, cz), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    const P = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].map(([x, y, z]) => new THREE.Vector3(x / 2, y / 2, z / 2).applyMatrix4(m));
    for (const [a, b, cc, d] of [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [3, 7, 6, 2], [0, 4, 7, 3], [1, 2, 6, 5]]) this.quad(P[a], P[b], P[cc], P[d], c); }
  mesh(mat) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return new THREE.Mesh(g, mat); }
}

function signTex(w, h, bg, draw) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, w, h); draw(x, w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const FONT = (s, b = 800) => `${b} ${s}px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif`;
function roundel(x, cx, cy, r, n, col) { x.fillStyle = col; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill(); x.fillStyle = '#fff'; x.font = FONT(r * 1.3); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, cx, cy + r * 0.06); }
function plane(scene, tex, w, h, pos, rotY, emissive = true) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), emissive ? new THREE.MeshBasicMaterial({ map: tex }) : new THREE.MeshToonMaterial({ map: tex, gradientMap: toonRamp })); m.position.copy(pos); m.rotation.y = rotY; m.userData.outlineParameters = { visible: false }; scene.add(m); return m; }
const hexs = n => '#' + n.toString(16).padStart(6, '0');

// ---------- fortification pieces (shared by the station and the plaza) ----------
export function Fort(S, col) {
  const R = (() => { let s = 777; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();
  const BAG = [0xb5a077, 0xa89468, 0xbfa97f, 0x9c8a60];
  return {
    // sandbag wall from (x0,z0) to (x1,z1), `rows` layers high
    bags(x0, z0, x1, z1, y, rows = 3) {
      const L = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(z1 - z0, x1 - x0), n = Math.max(1, Math.round(L / 0.62));
      for (let r = 0; r < rows; r++) for (let k = 0; k < n; k++) { const t = (k + 0.5 + (r % 2) * 0.5) / n; if (t > 1) continue; const cx = x0 + (x1 - x0) * t, cz = z0 + (z1 - z0) * t;
        S.rbox(cx, y + 0.17 + r * 0.33, cz, 0.62, 0.32, 0.42, 0, -ang + (R() - 0.5) * 0.12, 0, BAG[(R() * 4) | 0]); }
      const h = rows * 0.33, dx = Math.abs(x1 - x0), dz = Math.abs(z1 - z0);
      if (dx > 0.3 && dz > 0.3) { col(Math.min(x0, x1) - 0.3, Math.max(x0, x1) + 0.3, y, y + h, Math.min(z0, z1) - 0.3, Math.max(z0, z1) + 0.3, rectPoly((x0 + x1) / 2, (z0 + z1) / 2, 0.25, L / 2, Math.atan2(x1 - x0, z1 - z0))); return; }
      col(Math.min(x0, x1) - (dz > dx ? 0.25 : 0), Math.max(x0, x1) + (dz > dx ? 0.25 : 0), y, y + h, Math.min(z0, z1) - (dx >= dz ? 0.25 : 0), Math.max(z0, z1) + (dx >= dz ? 0.25 : 0));
    },
    // U-shaped machine-gun nest opening backwards; gun points along yaw (0 = +z)
    nest(x, z, y, yaw) {
      const c = Math.cos(yaw), s = Math.sin(yaw), P = (fx, fz) => [x + fx * c + fz * s, z - fx * s + fz * c];
      const a = P(-1.6, 1.4), b = P(1.6, 1.4), a2 = P(-1.6, -0.6), b2 = P(1.6, -0.6);
      this.bags(a[0], a[1], b[0], b[1], y, 3); this.bags(a[0], a[1], a2[0], a2[1], y, 3); this.bags(b[0], b[1], b2[0], b2[1], y, 3);
      const g = P(0, 1.2); S.rbox(g[0], y + 1.15, g[1], 0.14, 0.14, 1.4, 0, yaw, 0, 0x26282a); S.rbox(g[0], y + 1.05, g[1], 0.3, 0.22, 0.5, 0, yaw, 0, 0x2f3133);
      const tp = P(0, 0.9); S.rbox(tp[0], y + 0.5, tp[1], 0.06, 1.0, 0.06, 0, 0, 0, 0x26282a);
    },
    jersey(x0, z0, x1, z1, y) { // concrete barrier run
      const L = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(z1 - z0, x1 - x0), n = Math.max(1, Math.round(L / 3.1));
      for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, cx = x0 + (x1 - x0) * t, cz = z0 + (z1 - z0) * t;
        S.rbox(cx, y + 0.2, cz, 3.0, 0.4, 0.62, 0, -ang, 0, 0xa7a49c); S.rbox(cx, y + 0.65, cz, 3.0, 0.55, 0.32, 0, -ang, 0, 0xb3b0a8); S.rbox(cx, y + 0.98, cz, 3.0, 0.12, 0.2, 0, -ang, 0, 0xc23a2a); }
      const dx = Math.abs(x1 - x0), dz = Math.abs(z1 - z0); col(Math.min(x0, x1) - (dz > dx ? 0.32 : 0), Math.max(x0, x1) + (dz > dx ? 0.32 : 0), y, y + 1.05, Math.min(z0, z1) - (dx >= dz ? 0.32 : 0), Math.max(z0, z1) + (dx >= dz ? 0.32 : 0));
    },
    hedgehog(x, z, y) { // Czech hedgehog: three crossed steel beams
      const r = R() * 3; for (const [rx, rz] of [[0.95, 0], [-0.95, 0], [0, 0.95]]) S.rbox(x, y + 0.75, z, 0.18, 2.1, 0.18, rx, r + (rz ? 0.8 : 0), rz, 0x3b3a37);
    },
    wire(x0, z0, x1, z1, y) { // barbed-wire coil as zigzag strands
      const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(L / 0.5)), ang = Math.atan2(z1 - z0, x1 - x0);
      for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, cx = x0 + (x1 - x0) * t, cz = z0 + (z1 - z0) * t; S.rbox(cx, y + 0.45, cz, 0.04, 0.95, 0.04, (k % 2 ? 0.6 : -0.6), -ang + Math.PI / 2, 0, 0x55524c); }
      S.rbox((x0 + x1) / 2, y + 0.85, (z0 + z1) / 2, L, 0.03, 0.03, 0, -ang, 0, 0x55524c);
    },
    crates(x, z, y, n = 3) { for (let k = 0; k < n; k++) { const ox = (k % 2) * 0.9, oz = Math.floor(k / 2) * 0.7; S.box(x + ox, x + ox + 0.85, y, y + 0.55, z + oz, z + oz + 0.6, k % 2 ? 0x55603c : 0x4b5534); S.box(x + ox + 0.05, x + ox + 0.8, y + 0.55, y + 0.58, z + oz + 0.25, z + oz + 0.35, 0x2b2f22); }
      col(x, x + 1.8, y, y + 0.6, z, z + 0.7 * Math.ceil(n / 2)); },
    drum(x, z, y, hex = 0x6b2a20) { S.box(x - 0.3, x + 0.3, y, y + 0.9, z - 0.3, z + 0.3, hex); S.box(x - 0.31, x + 0.31, y + 0.3, y + 0.34, z - 0.31, z + 0.31, 0x2a2a2a); },
  };
}

// the same colours as before, each with its own material picture (texsoup.js)
const TILE = 0xc2beb2, TILE2 = 0xaea99d, FLOOR = 0x8d8a84, CEIL = 0xa3a29c, SOOT = 0x3f3d3a, CONC = 0x8f938d;
const AUTO = { [TILE]: 2, [TILE2]: 2, [FLOOR]: 3, [CEIL]: 9, [CONC]: 1, 0x9f9b93: 3, 0xaca8a0: 3, 0x8a8f86: 1, 0x6d7069: 1, 0x6b6e72: 1, 0x4a4742: 10, 0xb5a077: 13, 0xa89468: 13, 0xbfa97f: 13, 0x9c8a60: 13, 0xa7a49c: 1, 0xb3b0a8: 1, 0x55603c: 5, 0x4b5534: 5, 0x6b2a20: 12, 0x34452a: 12, 0x5a4a36: 5, 0x6a5034: 5, 0x8d9096: 1, 0x7f8389: 1, 0x8e959c: 4 };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const GASC = 0xe2bd27, WATER = 0x2c6cc0, SEWAGE = 0x75684f, FIRE = 0xc22a1f, HEAT = 0xd87a2c;

export function buildStation(scene, colliders) {
  const hB = height4(-400, -2230), hS1 = height4(-412, -2164), hS4 = height4(-418, -2312);
  const F1 = hB - 9.5, F2 = hB - 19.5, F3 = hB - 29.5, F4 = hB - 39.5, F5 = hB - 49.5, H = 5.6, H5 = 7;
  // four pieces, so that what is far above or below you is not drawn at all: the shallow halls, the platform, the deep floors, the escalator with the sewer
  const LV = ['top', 'mid', 'low', 'esc'].map(n => ({ n, S: new TexSoup(AUTO), L: new TexSoup(), col: [], y0: 1e9, y1: -1e9 })); let S, L, cur;
  const O = new TexSoup(AUTO), X = new Signs(2048, 1024), G = new Signs(1024, 256);   // outdoor fortifications; painted boards; signs that glow
  const on = k => { cur = LV[k]; S = cur.S; L = cur.L; };
  const col = (x0, x1, y0, y1, z0, z1, poly) => { const b = new THREE.Box3(V(x0, y0, z0), V(x1, y1, z1)); if (poly) b.poly = poly; (cur ? cur.col : colliders).push(b); return b; };
  const wall = (x0, x1, y0, y1, z0, z1, hex, c = true, l) => { S.box(x0, x1, y0, y1, z0, z1, hex, l); if (c) col(x0, x1, y0, y1, z0, z1); };
  on(0);
  HOLES.open.push([S1[0], S1[1], -2172, -2164], [S4[0], S4[1], -2312, -2304]);
  HOLES.quiet.push(STATION.box.slice());

  // ---- walking floors ----
  const ramp = (hiAt, loAt, yHi, yLo) => c => yHi + (yLo - yHi) * Math.min(1, Math.max(0, (c - hiAt) / (loAt - hiAt)));
  const zone = (r, floor, h, near = false) => UNDER.zones.push({ x0: r[0], x1: r[1], z0: r[2], z1: r[3], near, floor, ceil: (x, z) => floor(x, z) + h });
  const zoneRamp = (r, axis, hiAt, loAt, yHi, yLo, near) => { const f = ramp(hiAt, loAt, yHi, yLo); zone(r, (x, z) => f(axis === 'z' ? z : x), 3.6, near); return f; };
  const fS1 = zoneRamp(S1, 'z', -2164, -2186, hS1, F1, true), fS2 = zoneRamp(S2, 'x', -440, -462, F1, F2, false), fS3 = zoneRamp(S3, 'z', -2216, -2236, F2, F3, false);
  const fS5 = zoneRamp(S5, 'z', -2252, -2272, F3, F4, false), fS6 = zoneRamp(S6, 'z', -2272, -2252, F4, F5, false), fS4 = zoneRamp(S4, 'z', -2312, -2232, hS4, F5, true);
  for (const [r, F, h] of [[B1, F1, H], [B2, F2, H], [PIT, F2 - 1.2, H], [B3, F3, H], [B4, F4, H], [B5, F5, H5], [LN, F5, H]]) zone(r, () => F, h);

  // ---- rooms: floor, ceiling, four walls with door gaps; the corners lie in soft shadow ----
  const T = 0.4, sm = t => Math.min(1, Math.max(0, t));
  const shadeRoom = (r, F, h) => { S.cell = 1.9; S.shade = (p, n) => { const e = Math.min(p.x - r[0], r[1] - p.x, p.z - r[2], r[3] - p.z), k = Math.abs(n.y) > 0.5 ? 0.62 + 0.38 * sm(e / 1.9) : 0.66 + 0.34 * sm((p.y - F) / 1.6) * sm(0.35 + (F + h - p.y) / 2.4); return [k, k, k]; }; };
  const plain = () => { S.cell = 0; S.shade = null; };
  const run = (fixed, a0, a1, gaps, F, top, alongX, side, hex) => {   // wall segments along one edge, skipping gaps
    let a = a0; const segs = []; for (const [g0, g1] of [...gaps].sort((p, q) => p[0] - q[0])) { if (g0 > a) segs.push([a, g0]); a = Math.max(a, g1); } if (a < a1) segs.push([a, a1]);
    const w0 = side < 0 ? fixed - T : fixed, w1 = side < 0 ? fixed : fixed + T;
    for (const [s0, s1] of segs) alongX ? wall(s0, s1, F, top, w0, w1, hex) : wall(w0, w1, F, top, s0, s1, hex);
    for (const [g0, g1, lin = 3.0] of gaps) alongX ? wall(g0, g1, F + lin, top, w0, w1, hex) : wall(w0, w1, F + lin, top, g0, g1, hex);   // lintels
  };
  const room = (r, F, h, gN = [], gS = [], gW = [], gE = [], hex = TILE, fl = FLOOR, ce = CEIL) => {
    const top = F + h; shadeRoom(r, F, h); S.quad(V(r[0], F, r[2]), V(r[0], F, r[3]), V(r[1], F, r[3]), V(r[1], F, r[2]), fl); S.quad(V(r[0], top, r[2]), V(r[1], top, r[2]), V(r[1], top, r[3]), V(r[0], top, r[3]), ce); col(r[0], r[1], top, top + 0.3, r[2], r[3]);
    run(r[2], r[0] - T, r[1] + T, gN, F, top, true, -1, hex); run(r[3], r[0] - T, r[1] + T, gS, F, top, true, 1, hex);
    run(r[0], r[2], r[3], gW, F, top, false, -1, hex); run(r[1], r[2], r[3], gE, F, top, false, 1, hex); plain();
  };
  // stairs: steps + side walls that climb with them + stepped ceiling (left open where it would poke above ground)
  const stair = (r, axis, hiAt, loAt, f, ground, hex = TILE2) => {
    const len = Math.abs(loAt - hiAt), N = Math.round(len / 0.62), along = axis === 'z', at = k => hiAt + (loAt - hiAt) * k / N, bar = (c0, c1, y0, y1, a, b, h, l, skip) => along ? S.box(a, b, y0, y1, Math.min(c0, c1), Math.max(c0, c1), h, l, skip) : S.box(Math.min(c0, c1), Math.max(c0, c1), y0, y1, a, b, h, l, skip), [a0, a1] = along ? [r[0], r[1]] : [r[2], r[3]];
    for (let k = 0; k < N; k++) { const c0 = at(k), c1 = at(k + 1), y = f(c1); bar(c0, c1, y - 0.35, y, a0, a1, k % 2 ? 0x9f9b93 : 0xaca8a0, undefined, 'b'); const e = c0 + (c1 > c0 ? 0.05 : -0.05); void e; bar(c1, c1 + (c0 - c1) * 0.12, y, y + 0.006, a0 + 0.1, a1 - 0.1, 0xd9b02c, 0, 'bnsew');
      const cy = f(c0) + 3.6; if (cy < ground - 0.25) { bar(c0, c1, cy, cy + 0.3, a0 - T, a1 + T, CEIL, MAT.concrete); if (k % 7 === 3) { const m = (a0 + a1) / 2; for (const s of a1 - a0 > 10 ? [-2.6, 2.6] : [0]) along ? tube(m + s - 0.7, m + s + 0.7, cy, Math.min(c0, c1) + 0.2, Math.max(c0, c1) - 0.2) : tube(Math.min(c0, c1) + 0.2, Math.max(c0, c1) - 0.2, cy, m + s - 0.7, m + s + 0.7); } } }
    const M = Math.ceil(len / 3.2); for (let k = 0; k < M; k++) { const c0 = hiAt + (loAt - hiAt) * k / M, c1 = hiAt + (loAt - hiAt) * (k + 1) / M, lo = Math.min(f(c0), f(c1)) - 0.5, hi = Math.min(Math.max(f(c0), f(c1)) + 3.95, ground - 0.1); if (hi < lo + 0.5) continue;
      for (const s of [0, 1]) { const w0 = s ? a1 : a0 - T, w1 = s ? a1 + T : a0, z0 = Math.min(c0, c1), z1 = Math.max(c0, c1), cut = r === S4 && s && z0 < DRAIN.hole[1] && z1 > DRAIN.hole[0];
        if (!cut) { bar(c0, c1, lo, hi, w0, w1, hex); along ? col(w0, w1, lo, hi, z0, z1) : col(z0, z1, lo, hi, w0, w1); } else { const [p, q] = DRAIN.hole, yb = DRAIN.y[0]; for (const [u0, u1, v0, v1] of [[z0, Math.max(z0, p), lo, hi], [Math.min(z1, q), z1, lo, hi], [Math.max(z0, p), Math.min(z1, q), yb + DRAIN.h, hi], [Math.max(z0, p), Math.min(z1, q), lo, yb]]) if (u1 > u0 + 0.01) wall(w0, w1, v0, v1, u0, u1, hex); } } }
    /* handrails on both sides */ for (const a of [a0 + 0.12, a1 - 0.12]) for (const [u, v] of r === S4 && a > a0 + 1 ? [[hiAt, DRAIN.hole[0] - 1.2], [DRAIN.hole[1] + 1.2, loAt]] : [[hiAt, loAt]]) { const P = [u, v].map(c => along ? V(a, f(c) + 0.95, c) : V(c, f(c) + 0.95, a)); S.beam(P[0], P[1], 0.06, 0.06, 0xb9c0c6, 0); } };
  // a fluorescent lamp in its housing, screwed to the ceiling at y (no power: grey tubes)
  const tube = (x0, x1, y, z0, z1) => { S.box(x0, x1, y - 0.1, y, z0, z1, 0xd2d4d2, 0, 't'); const lx = x1 - x0 > z1 - z0; for (const s of [0.3, 0.7]) { const m = lx ? z0 + (z1 - z0) * s : x0 + (x1 - x0) * s; lx ? L.box(x0 + 0.08, x1 - 0.08, y - 0.15, y - 0.1, m - 0.03, m + 0.03, 0xb4b8b6) : L.box(m - 0.03, m + 0.03, y - 0.15, y - 0.1, z0 + 0.08, z1 - 0.08, 0xb4b8b6); } };
  // ---- emergency lamps: a caged red lamp on the wall, its cable goes up to the ceiling ----
  const E = new TexSoup(), glow = [], warm = [];
  const sos = (x, y, z, nx, nz, top) => { const s = Math.abs(nx) > 0.5, w = s ? [0.07, 0.2] : [0.2, 0.07], bx = (d, e, h0, h1, hex, Q, k = 1) => Q.box(x + nx * d - w[0] * k * (s ? e : 1), x + nx * d + w[0] * k * (s ? e : 1), y + h0, y + h1, z + nz * d - w[1] * k * (s ? 1 : e), z + nz * d + w[1] * k * (s ? 1 : e), hex, 0);
    bx(0.06, 1, -0.11, 0.11, 0x2c2f33, S); bx(0.15, 0.7, -0.065, 0.065, 0xff3a22, E, 0.75); for (const o of [-0.08, 0.02]) bx(0.21, 0.1, o, o + 0.02, 0x16181a, S, 0.95); S.beam(V(x + nx * 0.04, y + 0.1, z + nz * 0.04), V(x + nx * 0.04, top, z + nz * 0.04), 0.035, 0.035, 0x4a4e52, 0); glow.push(x + nx * 0.3, y, z + nz * 0.3); };
  const row = (r, F, h, list, y = 2.9) => { for (const [side, ...at] of list) for (const a of at) side === 'n' ? sos(a, F + y, r[2], 0, 1, F + h) : side === 's' ? sos(a, F + y, r[3], 0, -1, F + h) : side === 'w' ? sos(r[0], F + y, a, 1, 0, F + h) : sos(r[1], F + y, a, -1, 0, F + h); };
  const rowS = (r, axis, f, L0) => { for (const [s, c] of L0) axis === 'z' ? sos(s ? r[1] : r[0], f(c) + 2.3, c, s ? -1 : 1, 0, f(c) + 3.6) : sos(c, f(c) + 2.3, s ? r[3] : r[2], 0, s ? -1 : 1, f(c) + 3.6); };
  // green EXIT boxes on batteries
  const EXIT = G.paint(300, 110, (x, w, h) => { x.fillStyle = '#0a7a42'; x.fillRect(0, 0, w, h); x.strokeStyle = '#d6ffe6'; x.lineWidth = 5; x.strokeRect(4, 4, w - 8, h - 8); x.fillStyle = '#eafff2'; x.font = FONT(46, 900); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('비상구 →', w / 2, 42); x.font = FONT(24, 800); x.fillText('EXIT', w / 2, 84); }), SEWR = G.paint(420, 110, (x, w, h) => { x.fillStyle = '#c99a12'; x.fillRect(0, 0, w, h); x.fillStyle = '#17150e'; x.font = FONT(44, 900); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('하수도 점검구', w / 2, 40); x.font = FONT(24, 800); x.fillText('SEWER ACCESS', w / 2, 84); });
  const exit = (x, y, z, yaw) => { const s = Math.sin(yaw), c = Math.cos(yaw); S.beam(V(x - c * 0.52 - s * 0.05, y, z + s * 0.52 - c * 0.05), V(x + c * 0.52 - s * 0.05, y, z - s * 0.52 - c * 0.05), 0.1, 0.42, 0x23272b, 0); G.put(EXIT, V(x + s * 0.012, y, z + c * 0.012), 1, 0.367, yaw); };
  // steel doors: reinforcements come out of these
  const KEEP = X.paint(256, 90, words('#b3261c', '#ffffff', [['관계자 외 출입금지', 0.34, 0.27], ['STAFF ONLY', 0.74, 0.22, 700]]));
  const door = (x, z, nx, nz, F) => { const s = Math.abs(nx) > 0.5, p = (o, d) => s ? [x + nx * d, z + o] : [x + o, z + nz * d], B = (o0, o1, y0, y1, d, hex, l) => { const [ax, az] = p(o0, 0), [bx, bz] = p(o1, d); S.box(Math.min(ax, bx), Math.max(ax, bx), F + y0, F + y1, Math.min(az, bz), Math.max(az, bz), hex, l); }; B(-0.72, 0.72, 0, 2.35, 0.05, 0x3c4146, 0); for (const o of [-0.62, 0.02]) B(o, o + 0.6, 0.03, 2.25, 0.09, 0x6f7f78, MAT.alu); for (const o of [-0.1, 0.06]) B(o, o + 0.05, 0.95, 1.15, 0.14, 0x1d2023, 0); const [a, b] = p(0, 0.1); X.put(KEEP, V(a, F + 1.62, b), 0.8, 0.28, Math.atan2(nx, nz)); };

  // ---- pipes: round, with bends, flanges, clamps that hang from the ceiling (or brackets on a wall) and a label that says what flows inside ----
  const NAME = Object.fromEntries([['gas', '도시가스 GAS →', '#e2bd27', '#1c1608'], ['water', '상수도 WATER →', '#1f5fb4', '#ffffff'], ['sewer', '← 하수도 SEWER', '#4e4535', '#f3e9cf'], ['fire', '소화수 FIRE →', '#b3261c', '#ffffff'], ['heat', '난방 HEATING →', '#c96a20', '#fff4e4'], ['power', '고압 전기 22.9 kV', '#16181c', '#ffd22e'], ['tele', '통신 TELECOM', '#dfe3e6', '#1b2530']].map(([k, t, b, f]) => [k, X.paint(360, 64, words(b, f, [[t, 0.54, 0.62, 900]]))]));
  const HEX = { gas: GASC, water: WATER, sewer: SEWAGE, fire: FIRE, heat: HEAT };
  const pipe = (kind, r, pts, o = {}) => {
    const C = pts.map(p => V(...p)), P = [C[0]], seg = r > 0.25 ? 12 : 9, hex = HEX[kind], l = kind === 'sewer' ? MAT.concrete : r > 0.25 ? MAT.rust : 0; for (let i = 1; i < C.length - 1; i++) { const a = C[i - 1].clone().sub(C[i]), b = C[i + 1].clone().sub(C[i]), q = Math.min(r * 2.4 + 0.1, a.length() / 2, b.length() / 2); a.setLength(q); b.setLength(q); for (let k = 0; k <= 4; k++) { const t = k / 4; P.push(C[i].clone().addScaledVector(a, (1 - t) * (1 - t)).addScaledVector(b, t * t)); } } P.push(C[C.length - 1]);
    S.tube(P, r, seg, hex, l); let sgn = 0;
    for (let i = 1; i < C.length; i++) { const a = C[i - 1], b = C[i], d = b.clone().sub(a), len = d.length(), ax = d.clone().normalize(), hor = Math.abs(ax.y) < 0.3, step = o.step || 4.5; if (len < 1.2) continue;
      for (let s = Math.min(len / 2, 1.4); s < len - 0.4; s += step) { const c = a.clone().addScaledVector(ax, s); S.lathe(c, ax, [[r, -0.07], [r + 0.055, -0.06], [r + 0.055, 0.06], [r, 0.07]], seg, hex, 0);
        if (hor && o.top) { const h = c.clone().addScaledVector(ax, 0.7); S.beam(V(h.x, h.y + r, h.z), V(h.x, o.top, h.z), 0.035, 0.035, 0x6a6f74, 0); S.lathe(h, ax, [[r + 0.02, -0.04], [r + 0.02, 0.04]], seg, 0x6a6f74, 0); } else if (hor && o.wall !== undefined) { const h = c.clone().addScaledVector(ax, 0.7); Math.abs(ax.x) > 0.5 ? S.box(h.x - 0.05, h.x + 0.05, h.y - r - 0.09, h.y - r, Math.min(o.wall, h.z + Math.sign(h.z - o.wall) * r), Math.max(o.wall, h.z + Math.sign(h.z - o.wall) * r), 0x6a6f74, 0) : S.box(Math.min(o.wall, h.x + Math.sign(h.x - o.wall) * r), Math.max(o.wall, h.x + Math.sign(h.x - o.wall) * r), h.y - r - 0.09, h.y - r, h.z - 0.05, h.z + 0.05, 0x6a6f74, 0); } }
      if (hor && o.face && len > 3) for (let s = len > 14 ? 5 : len / 2; s < len - 1; s += 13) { const c = a.clone().addScaledVector(ax, s), al = Math.abs(ax.x) > 0.5, yaw = al ? (o.face > 0 ? 0 : Math.PI) : o.face * Math.PI / 2; X.put(NAME[kind], V(c.x + Math.sin(yaw) * (r + 0.02), c.y, c.z + Math.cos(yaw) * (r + 0.02)), Math.min(1.9, 0.9 + r * 2.6), Math.min(0.34, 0.16 + r * 0.46), yaw); } } void sgn; };
  const valve = (x, y, z, r, ax, hex = FIRE) => { const a = V(...ax), up = Math.abs(ax[1]) > 0.5 ? V(0, 0, 1) : V(0, 1, 0), c = V(x, y, z); S.lathe(c, a, [[r, -0.26], [r + 0.1, -0.24], [r + 0.1, -0.16], [r + 0.05, -0.1], [r + 0.05, 0.1], [r + 0.1, 0.16], [r + 0.1, 0.24], [r, 0.26]], 10, 0x50585f, 0); S.cyl(c.clone().addScaledVector(up, r), c.clone().addScaledVector(up, r + 0.42), 0.035, 6, 0xb9c0c6, 0); const w = c.clone().addScaledVector(up, r + 0.42), R = []; for (let i = 0; i <= 12; i++) { const t = i / 12 * Math.PI * 2; R.push(up.y > 0.5 ? V(w.x + Math.cos(t) * 0.2, w.y, w.z + Math.sin(t) * 0.2) : V(w.x + Math.cos(t) * 0.2, w.y + Math.sin(t) * 0.2, w.z)); } S.tube(R, 0.022, 5, hex, 0); for (let i = 0; i < 4; i++) S.beam(w, R[i * 3], 0.025, 0.025, hex, 0); };
  const gauge = (x, y, z, yaw) => { S.cyl(V(x, y, z), V(x + Math.sin(yaw) * 0.08, y, z + Math.cos(yaw) * 0.08), 0.13, 12, 0xe7e9ea, 0); S.beam(V(x + Math.sin(yaw) * 0.09, y, z + Math.cos(yaw) * 0.09), V(x + Math.sin(yaw) * 0.09 + Math.cos(yaw) * 0.07, y + 0.07, z + Math.cos(yaw) * 0.09 - Math.sin(yaw) * 0.07), 0.012, 0.02, 0xc22a1f, 0); };
  const tray = (x0, x1, y, z, wz, n = 5) => { const d = Math.sign(z - wz); S.box(x0, x1, y, y + 0.02, z - 0.28, z + 0.28, 0x9aa1a7, MAT.plate); for (const q of [z - 0.28, z + 0.28]) S.box(x0, x1, y, y + 0.1, q - 0.012, q + 0.012, 0x9aa1a7, 0); for (let k = 0; k < n; k++) S.beam(V(x0, y + 0.06, z - 0.21 + k * 0.1), V(x1, y + 0.06, z - 0.21 + k * 0.1), 0.07, 0.07, [0x1b1c1f, 0x1b1c1f, 0xb3261c, 0x1b1c1f, 0x2b4f8e][k % 5], 0); for (let x = x0 + 0.8; x < x1; x += 2.4) S.box(x - 0.03, x + 0.03, y - 0.06, y, Math.min(wz, z + d * 0.28), Math.max(wz, z + d * 0.28), 0x6a6f74, 0); };
  const cabinet = (x, z, w, d, F, hex = 0xaab1b0, h = 1.95) => { wall(x, x + w, F, F + h, z, z + d, hex, true, MAT.alu); };

  // ================= B1, its stairs =================
  stair(S1, 'z', -2164, -2186, fS1, hS1); stair(S2, 'x', -440, -462, fS2, 1e9);
  // where the open stair mouths meet the ground: low walls on the street, a header block where the tunnel dives under, a glass roof on steel posts
  for (const [r, mouth, inner, h, f, lv] of [[S1, -2164, -2172, hS1, fS1, 0], [S4, -2312, -2304, hS4, fS4, 3]]) {
    on(lv); const z0 = Math.min(mouth, inner), z1 = Math.max(mouth, inner);
    wall(r[0] - T, r[0], h - 5.4, h + 1.0, z0, z1, 0x8d9096); wall(r[1], r[1] + T, h - 5.4, h + 1.0, z0, z1, 0x8d9096); S.box(r[0] - T - 0.06, r[0] + 0.06, h + 1, h + 1.08, z0, z1, 0xc3c8cc, 0); S.box(r[1] - 0.06, r[1] + T + 0.06, h + 1, h + 1.08, z0, z1, 0xc3c8cc, 0);
    const b0 = inner < mouth ? inner - 0.6 : inner, b1 = b0 + 0.6; wall(r[0] - T, r[1] + T, f(inner) + 3.3, h + 1.3, b0, b1, 0x7f8389);
    S.box(r[0] - 0.8, r[1] + 0.8, h + 2.9, h + 3.05, z0 - 0.4, z1 + 0.4, 0xe2e5e7, MAT.alu); S.box(r[0] - 0.7, r[1] + 0.7, h + 2.84, h + 2.9, z0 - 0.3, z1 + 0.3, 0x9fb4c0, MAT.glass);
    for (const x of [r[0] - 0.55, r[1] + 0.55]) for (const z of [z0 + 0.1, z1 - 0.1]) S.cyl(V(x, h - 0.5, z), V(x, h + 2.9, z), 0.07, 8, 0x3e434a, 0, false);
  }
  on(0); room(B1, F1, H, [], [[S1[0], S1[1]]], [[S2[2], S2[3]]], []);
  const k3 = x => ((x * 7) | 0) % 5 !== 0, lampsIn = (r, F, h, zs) => { for (let x = r[0] + 2.5; x < r[1] - 2; x += 4) for (const z of zs) if (k3(x + z)) tube(x, x + 1.5, F + h, z - 0.18, z + 0.18); };
  const band = (r, F, c, g) => { for (const [a, b] of g ? [[r[0], g[0]], [g[1], r[1]]] : [[r[0], r[1]]]) S.box(a, b, F + 1.5, F + 1.75, r[2] + 0.01, r[2] + 0.04, c, 0); };
  band(B1, F1, L1); lampsIn(B1, F1, H, [-2213, -2200]);
  const pillar = (x, z, F, h, w, hex, c) => { wall(x - w, x + w, F, F + h, z - w, z + w, hex); S.box(x - w - 0.02, x + w + 0.02, F + 1.5, F + 1.75, z - w - 0.02, z + w + 0.02, c, 0); S.box(x - w - 0.03, x + w + 0.03, F, F + 0.18, z - w - 0.03, z + w + 0.03, 0x4a4e52, 0); };
  for (let x = B1[0] + 9; x < B1[1] - 4; x += 10) for (const z of [-2217, -2196]) { if (z === -2196 && x > -424 && x < -404) continue; pillar(x, z, F1, H, 0.5, TILE2, L1); }
  const soot = (r, F, n, q, lay = FLOOR) => {   /* burnt patches that fade into the floor */ for (let k = 0; k < n; k++) { const x = r[0] + 1 + (((k + q) * 37) % 97) / 97 * (r[1] - r[0] - 4), z = r[2] + 0.5 + (((k + q) * 53) % 89) / 89 * (r[3] - r[2] - 3); const c = V(x + 1.2, F + 0.012, z + 1), up = V(0, 1, 0), l = S.layer(lay), rim = new THREE.Color(lay), mid = new THREE.Color(SOOT), P = []; for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2, q = 1.1 + ((k * 7 + i * 5) % 9) / 9 * 1.1; P.push(V(c.x + Math.cos(a) * q * 1.25, c.y, Math.max(r[2], Math.min(r[3], c.z + Math.sin(a) * q)))); } for (let i = 0; i < 11; i++) for (const [p, cl] of [[c, mid], [P[(i + 1) % 11], rim], [P[i], rim]]) S.vert(p, up, cl, p.x / 1.8, p.z / 1.8, l); } }; soot(B1, F1, 14, 0);
  // ticket gates on B1 (east half), bent and pushed over in places
  for (let k = 0; k < 13; k++) { const x = -400 + k * 2; wall(x, x + 0.35, F1, F1 + 1.05, -2206.9, -2205.1, 0x8e959c); S.box(x + 0.05, x + 0.3, F1 + 1.05, F1 + 1.1, -2206.7, -2205.3, k % 2 ? 0x2e6fd0 : 0xd23a2a, 0); }
  row(B1, F1, H, [['n', -437, -424, -411, -398, -385], ['w', -2194, -2219], ['e', -2196, -2214]]); rowS(S1, 'z', fS1, [[0, -2176], [1, -2182]]); rowS(S2, 'x', fS2, [[0, -446], [1, -451], [0, -457]]); exit(S2[1] + 0.06, F1 + 3.35, -2206, Math.PI / 2);
  for (const [x, z, nx, nz] of [[-436, B1[2], 0, 1], [-376, B1[2], 0, 1], [-398, B1[2], 0, 1], [B1[0], -2190, 1, 0], [B1[0], -2223, 1, 0]]) door(x, z, nx, nz, F1);

  // ================= B2: Line 2, the train left behind, platform screen doors =================
  on(1); stair(S3, 'z', -2216, -2236, fS3, 1e9);
  room(B2, F2, H, [[S3[0], S3[1]]], [[B2[0] - T, B2[1] + T, 9]], [], [[S2[2], S2[3]]]); band(B2, F2, L2, S3); lampsIn(B2, F2, H, [-2206, -2195]);
  for (let x = B2[0] + 8; x < B2[1] - 4; x += 12) for (const z of [-2211, -2197]) pillar(x, z, F2, H, 0.45, TILE2, L2); soot(B2, F2, 14, 31);
  { const [tx0, tx1, tz0, tz1] = PIT, TF = F2 - 1.2; S.box(tx0, tx1, TF - 0.3, TF, tz0, tz1, 0x4a4742); wall(tx0, tx1, TF, F2 + H, tz1, tz1 + T, 0x6b6e72); S.box(tx0, tx1, F2 + H, F2 + H + 0.3, tz0, tz1, CEIL); S.box(tx0, tx1, TF, F2, tz0 - 0.02, tz0, 0x6b6e72);
    for (let x = tx0; x < tx1; x += 0.7) S.box(x, x + 0.25, TF, TF + 0.15, tz0 + 0.8, tz1 - 0.8, 0x5d554b, MAT.concrete);
    for (const z of [-2187.75, -2186.25]) S.box(tx0, tx1, TF + 0.15, TF + 0.3, z - 0.05, z + 0.05, 0x9da3a8, 0);
    wall(tx0 - 4, tx0, TF, F2 + H, tz0, tz1, 0x050506); wall(tx1, tx1 + 4, TF, F2 + H, tz0, tz1, 0x050506);
    const carL = 18.2; for (let k = 0; k < 3; k++) { const x0 = tx0 + 3 + k * (carL + 0.6), x1 = x0 + carL, yb = F2 - 0.95, zc = -2187;
      wall(x0, x1, yb, yb + 3.55, zc - 1.55, zc + 1.55, k === 1 ? 0xa7aaa9 : 0xc3c7cb, true, MAT.alu); S.box(x0, x1, yb + 1.05, yb + 1.35, zc - 1.58, zc - 1.55, L2, 0); S.box(x0, x1, yb + 1.85, yb + 2.85, zc - 1.6, zc - 1.55, 0x38434e, MAT.glass);
      for (let d = 0; d < 4; d++) { const dx = x0 + 2.2 + d * 4.4; S.box(dx, dx + 1.3, yb + 0.25, yb + 2.95, zc - 1.62, zc - 1.56, 0x9aa0a6, MAT.alu); }
      if (k === 1) S.box(x0 + 3, x0 + 9, yb + 0.6, yb + 3.0, zc - 1.63, zc - 1.6, 0x1e1c1a, 0); } }   // burnt section
  S.box(B2[0], B2[1], F2 + 2.4, F2 + 3.1, B2[3] - 0.15, B2[3] + 0.15, 0x3d434a, 0);
  for (let x = B2[0] + 1, k = 0; x < B2[1] - 1; x += 3.2, k++) { wall(x, x + 0.14, F2, F2 + 2.4, B2[3] - 0.14, B2[3] + 0.14, 0x9aa1a8, true, 0); if (k % 3 !== 1) wall(x + 0.14, x + 3.2, F2, F2 + 0.3, B2[3] - 0.08, B2[3] + 0.08, 0x6f777f, true, 0); }
  S.box(B2[0], B2[1], F2 + 0.002, F2 + 0.01, B2[3] - 1.3, B2[3] - 0.7, 0xd9b02c, MAT.tactile, 'bnsew');
  row(B2, F2, H, [['n', -506, -494, -482, -470], ['w', -2200], ['e', -2195, -2214]]); rowS(S3, 'z', fS3, [[0, -2220], [1, -2226], [0, -2232]]); exit(-519, F2 + 3.35, B2[2] + 0.06, 0); for (const [x, z, nx, nz] of [[-500, B2[2], 0, 1], [-466, B2[2], 0, 1], [B2[0], -2194, 1, 0], [B2[0], -2213.5, 1, 0]]) door(x, z, nx, nz, F2);

  // ================= B3: the long transfer hall. Water and gas mains hang from its ceiling =================
  stair(S5, 'z', -2252, -2272, fS5, 1e9);
  room(B3, F3, H, [[S5[0], S5[1]]], [[S3[0], S3[1]]], [], [], TILE2); band(B3, F3, L1, [S5[0], S5[1]]); lampsIn(B3, F3, H, [-2244]); for (let x = B3[0] + 26; x < B3[1] - 6; x += 16) pillar(x, -2244, F3, H, 0.5, TILE2, L1); soot(B3, F3, 14, 60);
  pipe('water', 0.26, [[B3[0], F3 + 4.75, -2238.2], [B3[1], F3 + 4.75, -2238.2]], { top: F3 + H, face: -1 }); pipe('gas', 0.15, [[B3[0], F3 + 4.95, -2239.1], [B3[1], F3 + 4.95, -2239.1]], { top: F3 + H, face: -1 }); pipe('fire', 0.11, [[B3[0], F3 + 5, -2250.6], [-448, F3 + 5, -2250.6], [-448, F3 + 5, -2249], [B3[1], F3 + 5, -2249]], { top: F3 + H, face: 1 }); for (const x of [-505, -460]) valve(x, F3 + 4.75, -2238.2, 0.26, [1, 0, 0], WATER);
  row(B3, F3, H, [['n', -524, -508, -494, -480, -466, -452], ['s', -506, -486, -458, -434], ['e', -2244]]); rowS(S5, 'z', fS5, [[0, -2256], [1, -2262], [0, -2268]]); exit(-439, F3 + 3.35, B3[2] + 0.06, 0); for (const [x, z, nx, nz] of [[-470, B3[2], 0, 1], [-500, B3[2], 0, 1], [B3[0], -2244, 1, 0], [-448, B3[3], 0, -1]]) door(x, z, nx, nz, F3);

  // ================= B4: machine room and utility tunnel — what keeps a city alive runs through here =================
  on(2); room(B4, F4, H, [], [[S5[0], S5[1]], [S6[0], S6[1]]], [], [], CONC, CONC, CONC); stair(S6, 'z', -2272, -2252, fS6, 1e9);
  const nz = B4[2], sz = B4[3]; lampsIn(B4, F4, H, [-2279, -2289]);
  // north wall, from the top: gas, water, sewage
  pipe('gas', 0.2, [[B4[0], F4 + 4.85, nz + 0.45], [B4[1], F4 + 4.85, nz + 0.45]], { wall: nz, face: 1 }); pipe('water', 0.34, [[B4[0], F4 + 4.0, nz + 0.55], [B4[1], F4 + 4.0, nz + 0.55]], { wall: nz, face: 1 }); pipe('sewer', 0.5, [[B4[0], F4 + 2.75, nz + 0.72], [B4[1], F4 + 2.75, nz + 0.72]], { wall: nz, face: 1, step: 3 });
  for (const x of [-505, -468, -434]) { valve(x, F4 + 4.0, nz + 0.55, 0.34, [1, 0, 0], WATER); valve(x + 3, F4 + 4.85, nz + 0.45, 0.2, [1, 0, 0], GASC); gauge(x + 1.4, F4 + 4.0, nz + 0.93, 0); }
  // fire water and heating hang over the walkway and turn down into the pumps
  pipe('fire', 0.14, [[B4[0], F4 + 4.9, -2283], [-478, F4 + 4.9, -2283], [-478, F4 + 4.9, -2290], [B4[1], F4 + 4.9, -2290]], { top: F4 + H, face: -1 }); pipe('heat', 0.17, [[B4[0], F4 + 4.55, -2276.2], [-450, F4 + 4.55, -2276.2], [-450, F4 + 4.55, -2279.5], [B4[1], F4 + 4.55, -2279.5]], { top: F4 + H, face: 1 });
  // the open sewer channel in front of them: kerbs, dark water, gratings to step on
  { const z0 = nz + 1.5, z1 = nz + 2.5; for (const z of [z0 - 0.16, z1]) S.box(B4[0], B4[1], F4, F4 + 0.13, z, z + 0.16, 0x8f938d, MAT.concrete); S.box(B4[0], B4[1], F4 + 0.01, F4 + 0.05, z0, z1, 0x3a4028, MAT.slime, 'bnsew'); for (let x = B4[0] + 2; x < B4[1] - 2; x += 9) for (let k = 0; k < 9; k++) S.box(x + k * 0.22, x + k * 0.22 + 0.06, F4 + 0.1, F4 + 0.14, z0, z1, 0x565c62, 0); for (const x of [-497, -474, -441]) { pipe('sewer', 0.26, [[x, F4 + 2.3, nz + 0.8], [x, F4 + 0.9, nz + 0.8], [x, F4 + 0.6, nz + 1.7]], { step: 99 }); } X.put(NAME.sewer, V(-488, F4 + 1.35, nz + 0.03), 2.4, 0.43, 0); X.put(NAME.sewer, V(-452, F4 + 1.35, nz + 0.03), 2.4, 0.43, 0); }
  // pumps on plinths with their motors
  for (const x of [-488, -483.6, -479.2]) { const z = -2290.3; wall(x - 1.5, x + 1.5, F4, F4 + 0.3, z - 0.75, z + 0.75, 0x9a978f, false, MAT.concrete); S.cyl(V(x - 1.25, F4 + 0.85, z), V(x + 0.1, F4 + 0.85, z), 0.4, 14, 0x2f6b58, 0); for (let k = 0; k < 7; k++) S.lathe(V(x - 1.1 + k * 0.17, F4 + 0.85, z), V(1, 0, 0), [[0.4, 0], [0.46, 0.01], [0.46, 0.05], [0.4, 0.06]], 14, 0x2f6b58, 0); S.cyl(V(x + 0.1, F4 + 0.85, z), V(x + 0.55, F4 + 0.85, z), 0.09, 8, 0xb9c0c6, 0); S.lathe(V(x + 0.55, F4 + 0.85, z), V(1, 0, 0), [[0.1, 0], [0.5, 0.06], [0.56, 0.24], [0.5, 0.42], [0.2, 0.5], [0.2, 0.75]], 16, WATER, 0); pipe('water', 0.16, [[x + 0.78, F4 + 1.3, z], [x + 0.78, F4 + 3.6, z], [x + 0.78, F4 + 3.6, nz + 0.7]], { step: 9 }); valve(x + 0.78, F4 + 2.1, z, 0.16, [0, 1, 0]); gauge(x + 0.78, F4 + 1.62, z + 0.18, 0); col(x - 1.5, x + 1.5, F4, F4 + 1.3, z - 0.75, z + 0.75); }
  // two water tanks with ladders
  for (const x of [-461.5, -456.8]) { const z = -2290, r = 1.9; S.lathe(V(x, F4, z), V(0, 1, 0), [[r, 0], [r, 3.1], [r * 0.82, 3.5], [0.3, 3.7], [0.01, 3.72]], 22, 0x8ca0ae, MAT.alu); for (const y of [0.5, 1.7, 2.9]) S.lathe(V(x, F4 + y, z), V(0, 1, 0), [[r + 0.03, -0.05], [r + 0.03, 0.05]], 22, 0x5c6c78, 0); for (const s of [-0.22, 0.22]) S.beam(V(x + s, F4, z + r + 0.1), V(x + s, F4 + 3.8, z + r + 0.1), 0.04, 0.04, 0xd8b43a, 0); for (let y = 0.3; y < 3.7; y += 0.32) S.beam(V(x - 0.22, F4 + y, z + r + 0.1), V(x + 0.22, F4 + y, z + r + 0.1), 0.03, 0.03, 0xd8b43a, 0); pipe('water', 0.2, [[x, F4 + 3.6, z], [x, F4 + 4.0, z], [x, F4 + 4.0, nz + 0.8]], { step: 9 }); X.put(NAME.water, V(x, F4 + 2.3, z + r + 0.04), 1.9, 0.34, 0); const q = r * 0.72; col(x - r, x + r, F4, F4 + 3.6, z - q, z + q); col(x - q, x + q, F4, F4 + 3.6, z - r, z + r); }
  // south wall: switch cabinets, cable trays on brackets, a ventilation duct under the ceiling
  for (let k = 0; k < 12; k++) { const x = -496.5 + k * 1.25; if (k === 5) continue; cabinet(x, sz - 0.75, 1.15, 0.7, F4, k % 4 === 3 ? 0x8d9a93 : 0xb4bbba); S.box(x + 0.9, x + 0.96, F4 + 1, F4 + 1.3, sz - 0.79, sz - 0.75, 0x22262a, 0); for (let q = 0; q < 3; q++) E.box(x + 0.16 + q * 0.16, x + 0.2 + q * 0.16, F4 + 1.62, F4 + 1.66, sz - 0.765, sz - 0.75, [0x29c45f, 0xd8341e, 0xe0a51d][(k + q) % 3], 0); } X.put(NAME.power, V(-484, F4 + 2.35, sz - 0.03), 2.6, 0.46, Math.PI); X.put(NAME.tele, V(-470, F4 + 2.35, sz - 0.03), 2.4, 0.43, Math.PI);
  tray(-499, -447, F4 + 3.1, sz - 0.5, sz); tray(-499, -447, F4 + 3.65, sz - 0.5, sz, 4); { const y = F4 + 4.75; S.box(-511, -427, y, y + 0.62, -2286.8, -2285.5, 0xb9bfc3, MAT.alu); for (let x = -509; x < -428; x += 5) { for (const z of [-2286.9, -2285.4]) S.beam(V(x, y, z), V(x, F4 + H, z), 0.03, 0.03, 0x6a6f74, 0); S.box(x + 1.6, x + 2.7, y - 0.04, y, -2286.5, -2285.8, 0x3a3f44, 0); } }
  for (const x of [-500, -470, -444]) wall(x - 0.45, x + 0.45, F4, F4 + H, -2286.6, -2285.7, CONC); soot(B4, F4, 22, 90, CONC);
  row(B4, F4, H, [['n', -508, -493, -477, -463, -446, -431], ['s', -486, -466, -452], ['w', -2284], ['e', -2284]], 1.9); rowS(S6, 'z', fS6, [[0, -2268], [1, -2262], [0, -2256]]); exit(-506, F4 + 3.35, sz - 0.06, Math.PI); for (const [x, z, a, b] of [[B4[0], -2288.5, 1, 0], [B4[1], -2291, -1, 0], [-474, sz, 0, -1], [B4[1], -2275, -1, 0]]) door(x, z, a, b, F4);

  // ================= B5: the command bunker =================
  room(B5, F5, H5, [[S6[0], S6[1]]], [], [], [[-2230, -2219]], CONC, FLOOR, CONC); room(LN, F5, H, [[S4[0], S4[1], 3.3]], [], [[-2230, -2219]], [], CONC);
  for (let x = -500; x < -434; x += 15) for (const z of [-2228.4, -2241]) { wall(x - 0.6, x + 0.6, F5, F5 + H5, z - 0.6, z + 0.6, 0x6d7069); S.box(x - 0.63, x + 0.63, F5 + 1, F5 + 1.3, z - 0.63, z + 0.63, 0xb3261c, 0); for (const s of [-1, 1]) S.beam(V(x, F5 + H5 - 1.4, z + s * 0.6), V(x, F5 + H5, z + s * 2), 0.3, 0.3, 0x6d7069, MAT.concrete); } lampsIn(B5, F5, H5, [-2246, -2234, -2222]); lampsIn(LN, F5, H, [-2224]); soot(B5, F5, 16, 120);
  const BAN = X.paint(260, 620, (x, w, h) => { x.fillStyle = '#9c1d17'; x.fillRect(0, 0, w, h); x.strokeStyle = '#e8c65a'; x.lineWidth = 10; x.strokeRect(12, 12, w - 24, h - 24); x.fillStyle = '#f2e3b4'; x.font = FONT(74, 900); x.textAlign = 'center'; x.textBaseline = 'middle'; [...'서울방어지구'].forEach((c, i) => x.fillText(c, w / 2, 74 + i * 94)); }), SCR = X.paint(420, 250, (x, w, h) => { x.fillStyle = '#07130d'; x.fillRect(0, 0, w, h); x.strokeStyle = '#1d6b3e'; for (let i = 0; i < 12; i++) { x.beginPath(); x.moveTo(i * 38, 0); x.lineTo(i * 38, h); x.moveTo(0, i * 24); x.lineTo(w, i * 24); x.stroke(); } x.strokeStyle = '#55e08a'; x.lineWidth = 4; x.beginPath(); x.moveTo(20, 200); for (let i = 1; i < 12; i++) x.lineTo(20 + i * 34, 120 + Math.sin(i * 1.7) * 60); x.stroke(); x.fillStyle = '#ff5a3a'; for (const [a, b] of [[90, 70], [240, 150], [330, 60]]) { x.beginPath(); x.arc(a, b, 9, 0, 7); x.fill(); } });
  for (const x of [-492, -462]) X.put(BAN, V(x, F5 + 4.1, B5[2] + 0.03), 1.6, 3.8, 0); for (const x of [-478, -448]) X.put(BAN, V(x, F5 + 4.1, B5[3] - 0.03), 1.6, 3.8, Math.PI); X.put(BAN, V(B5[1] - 0.03, F5 + 4.1, -2240), 1.6, 3.8, -Math.PI / 2);
  // the situation wall: screens over a long desk, radios beside it
  S.box(-486.4, -467.6, F5 + 1.9, F5 + 4.9, B5[2] + 0.01, B5[2] + 0.12, 0x23282c, MAT.plate); for (let k = 0; k < 4; k++) X.put(SCR, V(-483.9 + k * 4.65, F5 + 3.4, B5[2] + 0.15), 4.2, 2.5, 0); wall(-486, -468, F5, F5 + 0.85, B5[2] + 1.2, B5[2] + 2.1, 0x5d6660, true, MAT.alu); for (let k = 0; k < 8; k++) { const x = -485 + k * 2.2; S.box(x, x + 0.7, F5 + 0.85, F5 + 1.3, B5[2] + 1.3, B5[2] + 1.4, 0x1c2023, 0); S.box(x + 0.05, x + 0.65, F5 + 0.86, F5 + 0.89, B5[2] + 1.6, B5[2] + 1.85, 0x2c3034, 0); for (let q = 0; q < 2; q++) E.box(x + 0.9 + q * 0.14, x + 0.95 + q * 0.14, F5 + 0.9, F5 + 0.95, B5[2] + 1.99, B5[2] + 2.11, q ? 0x29c45f : 0xe0a51d, 0); }
  for (let k = 0; k < 5; k++) { const x = -510.6 + k * 1.05; cabinet(x, B5[3] - 0.8, 0.98, 0.75, F5, 0x3a4440, 2.1); for (let q = 0; q < 5; q++) E.box(x + 0.15 + (q % 3) * 0.25, x + 0.2 + (q % 3) * 0.25, F5 + 1.1 + q * 0.17, F5 + 1.15 + q * 0.17, B5[3] - 0.815, B5[3] - 0.8, [0x29c45f, 0xd8341e, 0xe0a51d][(k * 2 + q) % 3], 0); }
  for (const z of [-2222, -2225.6]) for (const y of [0.35, 1.35]) { wall(-511.6, -509.6, F5 + y, F5 + y + 0.12, z, z + 0.95, 0x6b6e52, y < 1, MAT.cloth); for (const [a, b] of [[-511.6, z], [-509.66, z], [-511.6, z + 0.89], [-509.66, z + 0.89]]) S.box(a, a + 0.06, F5, F5 + 2, b, b + 0.06, 0x3c4146, 0); }   // bunks
  pipe('water', 0.22, [[B5[0], F5 + 6.3, B5[3] - 0.7], [B5[1], F5 + 6.3, B5[3] - 0.7]], { top: F5 + H5, face: -1 }); pipe('gas', 0.14, [[B5[0], F5 + 6.45, B5[3] - 1.35], [B5[1], F5 + 6.45, B5[3] - 1.35]], { top: F5 + H5, face: -1 }); pipe('sewer', 0.36, [[B5[0] + 0.7, F5, B5[2] + 13], [B5[0] + 0.7, F5 + H5, B5[2] + 13]], { step: 2.2 });
  row(B5, F5, H5, [['n', -496, -489, -464, -452, -438], ['s', -505, -486, -470, -456, -440], ['w', -2240], ['e', -2248]], 3.1); row(LN, F5, H, [['s', -420, -409], ['n', -427.5]]); exit(B5[1] - 0.06, F5 + 3.35, -2224.5, -Math.PI / 2); exit(-418, F5 + 3.65, LN[2] + 0.06, 0); for (const [x, z, a, b] of [[B5[0], -2230, 1, 0], [-494, B5[3], 0, -1], [B5[1], -2248.5, -1, 0], [LN[1], -2224, -1, 0]]) door(x, z, a, b, F5);

  // ================= the long escalator, the sewer behind its east wall =================
  on(3); stair(S4, 'z', -2312, -2232, fS4, hS4); rowS(S4, 'z', fS4, [[0, -2238], [1, -2244], [0, -2251], [1, -2257], [0, -2264], [1, -2271], [0, -2278], [0, -2288], [1, -2294], [0, -2301]]);
  for (const x of [-420.2, -415.8]) for (const [a, b] of [[-2236, -2264], [-2297, -2307]]) { const n = Math.round(Math.abs(b - a) / 2); for (let k = 0; k < n; k++) { const z0 = a + (b - a) * k / n, z1 = a + (b - a) * (k + 1) / n, y0 = fS4(z0), y1 = fS4(z1); S.beam(V(x, y0 + 0.36, z0), V(x, y1 + 0.36, z1), 0.34, 0.95, 0xa9b0b5, MAT.alu); S.beam(V(x, y0 + 0.94, z0), V(x, y1 + 0.94, z1), 0.13, 0.09, 0x17181a, 0); col(x - 0.18, x + 0.18, Math.min(y0, y1) - 0.3, Math.max(y0, y1) + 0.75, Math.min(z0, z1), Math.max(z0, z1)); } }
  // a gas and a water main climb with the escalator: the roof fall tears them open
  const slope = (x, h) => [[x, fS4(-2234) + h, -2234], [x, fS4(-2303) + h, -2303]]; pipe('water', 0.16, slope(-423.5, 3.2), { step: 5 }); pipe('gas', 0.11, slope(-423.1, 3.35), { step: 5 });
  { const [ya, yb, yc] = DRAIN.y, [x0, x1] = DRAIN.x, [za, zb] = DRAIN.hole, R = DRAIN.room, K = DRAIN.shaft, hh = DRAIN.h, BR = 0x8c6a55, MO = 0x5e6144, T2 = 0.4;
    const f2 = ramp(za, R[3], ya, yb), f3 = ramp(R[2], K[3], yb, yc);
    zone([S4[1] - 0.05, x1, za, zb], () => ya, hh); zone([x0, x1, R[3], za], (x, z) => f2(z), hh); zone(R, () => yb, 3.3); zone([x0, x1, K[3], R[2]], (x, z) => f3(z), hh); zone(K, () => yc, 60);
    // a vault of brick, wet and green below, water in its bed. f gives the floor along the way
    const vault = (a, b, along, f, c0, c1) => { const n = Math.max(1, Math.round(Math.abs(b - a) / 1.1)), m = (c0 + c1) / 2, w = (c1 - c0) / 2, arc = [[-1, 0], [-1, 0.42], [-0.92, 0.72], [-0.66, 0.94], [-0.3, 1.0], [0.3, 1.0], [0.66, 0.94], [0.92, 0.72], [1, 0.42], [1, 0]], P = (c, [u, v]) => { const y = f(c) + v * hh; return along === 'z' ? V(m + u * w, y, c) : V(c, y, m + u * w); };
      for (let i = 0; i < n; i++) { const p = a + (b - a) * i / n, q = a + (b - a) * (i + 1) / n, k = 0.86 + (i * 37 % 11) / 40; S.shade = () => [k, k, k]; const mid = P((p + q) / 2, [0, 0.5]), put = (A, B, C, D, hex, l) => { const N = B.clone().sub(A).cross(C.clone().sub(A)); N.dot(mid.clone().sub(A)) > 0 ? S.quad(A, B, C, D, hex, l) : S.quad(D, C, B, A, hex, l); };
        for (let j = 1; j < arc.length; j++) put(P(p, arc[j - 1]), P(q, arc[j - 1]), P(q, arc[j]), P(p, arc[j]), j === 1 || j === arc.length - 1 ? MO : BR, j === 1 || j === arc.length - 1 ? MAT.slime : MAT.brick); put(P(p, [-1, 0]), P(q, [-1, 0]), P(q, [1, 0]), P(p, [1, 0]), 0x4b4a38, MAT.slime); S.shade = null; put(P(p, [-0.34, 0.016]), P(q, [-0.34, 0.016]), P(q, [0.34, 0.016]), P(p, [0.34, 0.016]), 0x2f3a2b, 0);
        if (i % 4 === 2) for (let j = 1; j < arc.length; j++) { const A = P(p, arc[j - 1]), B = P(p, arc[j]); S.beam(A, B, 0.07, 0.05, 0x6e5240, MAT.brick); } } };
    vault(S4[1] + 0.02, x1, 'x', () => ya, za, zb); vault(za, R[3], 'z', f2, x0, x1); vault(R[2], K[3], 'z', f3, x0, x1);
    // solid sides
    col(S4[1] + T, x1 + T2, ya - 1, ya + 2, zb, zb + T2); col(S4[1] + T, x0, ya - 1, ya + 3, za - T2, za); col(x1, x1 + T2, ya - 1, yb + 2, R[3], zb); col(x0 - T2, x0, ya - 1, yb + 2, R[3], za - T2); col(x0 - T2, x0, yb - 1, yc + 2, K[3], R[2]); col(x1, x1 + T2, yb - 1, yc + 2, K[3], R[2]);
    // the corner between the two pipes has no outer wall in the vaults: close it
    S.quad(V(x1 - 0.01, ya, za), V(x1 - 0.01, ya, zb), V(x1 - 0.01, ya + hh, zb), V(x1 - 0.01, ya + hh, za), BR, MAT.brick); S.quad(V(x1, ya, zb - 0.01), V(x0, ya, zb - 0.01), V(x0, ya + hh, zb - 0.01), V(x1, ya + hh, zb - 0.01), BR, MAT.brick);
    // the chamber: you can stand up; more of the city's pipes
    const gap = [[x0, x1, hh]]; shadeRoom(R, yb, 3.3); S.quad(V(R[0], yb, R[2]), V(R[0], yb, R[3]), V(R[1], yb, R[3]), V(R[1], yb, R[2]), 0x6a675c, MAT.slime); S.quad(V(R[0], yb + 3.3, R[2]), V(R[1], yb + 3.3, R[2]), V(R[1], yb + 3.3, R[3]), V(R[0], yb + 3.3, R[3]), CONC, MAT.concrete); col(R[0], R[1], yb + 3.3, yb + 3.6, R[2], R[3]); run(R[2], R[0] - T, R[1] + T, gap, yb, yb + 3.3, true, -1, CONC); run(R[3], R[0] - T, R[1] + T, gap, yb, yb + 3.3, true, 1, CONC); run(R[0], R[2], R[3], [], yb, yb + 3.3, false, -1, BR); run(R[1], R[2], R[3], [], yb, yb + 3.3, false, 1, BR); plain();
    pipe('water', 0.3, [[R[0] + 0.5, yb + 2.6, R[2]], [R[0] + 0.5, yb + 2.6, R[3]]], { wall: R[0], face: 1, step: 2 }); pipe('gas', 0.15, [[R[0] + 0.4, yb + 1.85, R[2]], [R[0] + 0.4, yb + 1.85, R[3]]], { wall: R[0], face: 1, step: 2.4 }); pipe('sewer', 0.5, [[R[1], yb + 1.7, -2300], [R[1] - 0.8, yb + 1.7, -2300]], { step: 9 }); valve(R[0] + 0.5, yb + 2.6, -2299, 0.3, [0, 0, 1], WATER); X.put(NAME.sewer, V(R[1] - 0.03, yb + 2.65, -2300), 2, 0.36, -Math.PI / 2); S.box(R[1] - 1.1, R[1], yb + 0.01, yb + 0.03, -2300.5, -2299.5, 0x2f3a2b, 0, 'bnsew');
    sos(R[0], yb + 1.2, -2302, 1, 0, yb + 3.3); sos(x1 + 0.9, yb + 2.1, R[2], 0, 1, yb + 3.3); G.put(SEWR, V(S4[1] - 0.03, ya + 2.1, (za + zb) / 2), 1.5, 0.39, -Math.PI / 2);
    // the shaft: a ladder up to the manhole
    const top = height4((K[0] + K[1]) / 2, (K[2] + K[3]) / 2); S.cell = 2.4; S.box(K[0] - T, K[0], yc, top - 0.1, K[2], K[3], BR, MAT.brick); S.box(K[1], K[1] + T, yc, top - 0.1, K[2], K[3], BR, MAT.brick); S.box(K[0] - T, K[1] + T, yc, top - 0.1, K[2] - T, K[2], BR, MAT.brick); S.box(K[0] - T, K[1] + T, yc + hh, top - 0.1, K[3], K[3] + T, BR, MAT.brick); S.cell = 0; S.box(K[0], K[1], yc - 0.2, yc, K[2], K[3], 0x4b4a38, MAT.slime); for (const s of [-0.25, 0.25]) S.beam(V(-408.1 + s, yc, K[2] + 0.16), V(-408.1 + s, top - 0.15, K[2] + 0.16), 0.05, 0.05, 0x8e949a, MAT.rust); for (let y = yc + 0.35; y < top - 0.3; y += 0.34) S.beam(V(-408.35, y, K[2] + 0.16), V(-407.85, y, K[2] + 0.16), 0.035, 0.035, 0x8e949a, 0);
    for (const [a, b, c, d] of [[K[0] - T, K[0], K[2], K[3]], [K[1], K[1] + T, K[2], K[3]], [K[0] - T, K[1] + T, K[2] - T, K[2]]]) col(a, b, yc - 1, yc + 4, c, d); col(K[0] - T, x0, yc - 1, yc + 4, K[3], K[3] + T); col(x1, K[1] + T, yc - 1, yc + 4, K[3], K[3] + T); col(x0, x1, yc + hh, yc + 4, K[3], K[3] + T); sos(K[0], yc + 2.2, -2320.4, 1, 0, yc + 5); STATION.shaft = { x: -408.1, z: -2320.4, y: yc, top }; }

  // ---- signs ----
  const exitTex = signTex(512, 256, '#1c1d22', (x, w, h) => { roundel(x, 60, 80, 42, '1', hexs(L1)); roundel(x, 150, 80, 42, '2', hexs(L2)); x.fillStyle = '#fff'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.font = FONT(60); x.fillText('시청역', 210, 78); x.font = FONT(28, 600); x.fillText('City Hall', 212, 134);
    x.fillStyle = '#ffd22e'; x.fillRect(398, 36, 96, 140); x.fillStyle = '#1c1d22'; x.font = FONT(100); x.textAlign = 'center'; x.fillText('5', 446, 110); x.fillStyle = '#9b1b1b'; x.fillRect(0, 210, w, 46); x.fillStyle = '#fff'; x.font = FONT(26); x.fillText('⚠ 적 점령 구역  ENEMY HELD', w / 2, 234); });
  for (const s of [1, -1]) plane(scene, exitTex, 1.9, 0.95, V(S1[1] + 1.6, hS1 + 3.9, -2163 + s * 0.08), s > 0 ? 0 : Math.PI);
  on(0); S.box(S1[1] + 1.5, S1[1] + 1.7, hS1, hS1 + 3.4, -2163.1, -2162.9, 0x4b5058, 0);
  const nameTex = signTex(1024, 256, '#ffffff', (x, w, h) => { x.fillStyle = hexs(L1); x.fillRect(0, 0, w / 2, 26); x.fillStyle = hexs(L2); x.fillRect(w / 2, 0, w / 2, 26); x.fillRect(0, h - 26, w, 26);
    roundel(x, 90, 128, 56, '1', hexs(L1)); roundel(x, 210, 128, 56, '2', hexs(L2)); x.fillStyle = '#16181c'; x.textBaseline = 'middle'; x.textAlign = 'left'; x.font = FONT(118); x.fillText('시청', 300, 112); x.font = FONT(44, 600); x.fillText('City Hall  市廳  132 · 201', 306, 192); });
  plane(scene, nameTex, 8, 2, V(-406, F1 + 4.3, B1[2] + 0.06), 0);
  const l2Tex = signTex(1024, 256, '#ffffff', (x, w, h) => { x.fillStyle = hexs(L2); x.fillRect(0, 150, w, 40); roundel(x, 250, 80, 50, '2', hexs(L2)); x.fillStyle = '#16181c'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = FONT(96); x.fillText('시청', 560, 78);
    x.font = FONT(34, 700); x.fillStyle = '#fff'; x.textAlign = 'left'; x.fillText('← 충정로 Chungjeongno 243', 20, 172); x.textAlign = 'right'; x.fillText('을지로입구 Euljiro 1-ga 202 →', w - 20, 172); x.fillStyle = '#555'; x.textAlign = 'center'; x.font = FONT(30, 600); x.fillText('City Hall · 201', 560, 224); });
  for (let x = B2[0] + 24; x < B2[1]; x += 18) plane(scene, l2Tex, 5, 1.25, V(x + 2, F2 + 4.3, B2[2] + 0.06), 0);
  const l1Tex = signTex(1024, 160, '#15171b', (x, w, h) => { roundel(x, 70, 80, 48, '1', hexs(L1)); x.fillStyle = '#ffd22e'; x.font = FONT(58); x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillText('1호선 갈아타는 곳  Transfer → Line 1', 140, 62); x.fillStyle = '#c9c9c9'; x.font = FONT(32, 600); x.fillText('서울역 · 종각 방면   지하 3층 B3', 142, 122); void w; void h; });
  for (const x of [-490, -470]) plane(scene, l1Tex, 8, 1.25, V(x, F3 + 3.75, B3[3] - 0.06), Math.PI);
  const floorTex = (a, b) => signTex(1024, 200, '#15171b', (x, w) => { x.fillStyle = '#ffd22e'; x.font = FONT(96, 900); x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillText(a, w / 2, 76); x.fillStyle = '#c9c9c9'; x.font = FONT(40, 600); x.fillText(b, w / 2, 158); });
  plane(scene, floorTex('지하 4층  기계실 · 공동구', 'B4 · MACHINE ROOM / UTILITY TUNNEL'), 7, 1.37, V(-439, F4 + 4.2, sz - 0.06), Math.PI); plane(scene, floorTex('지하 5층  서울방어지구 지휘소', 'B5 · NK COMMAND BUNKER — RESTRICTED'), 7, 1.37, V(-506, F5 + 4.4, B5[2] + 0.06), 0);
  const upTex = signTex(1024, 128, hexs(L1), (x, w, h) => { x.fillStyle = '#fff'; x.font = FONT(62); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('↑ 서울광장 · 서울시청  Seoul Plaza', w / 2, h / 2 + 4); });
  plane(scene, upTex, 8, 1.0, V((S4[0] + S4[1]) / 2, F5 + 4.5, LN[2] + 0.06), 0);

  // ---- the fortress: sandbags, MG nests, crates (NK) ----
  const D = STATION.defenders = [], nk = (x, z, y, yaw, cfg = {}) => D.push({ x, z, y, yaw, cfg }), squad = (F, L0) => { for (const [x, z, a, cfg] of L0) nk(x, z, F, a, cfg); }, MG = (accuracy = 0.65) => ({ name: '북한군 기관총수', drop: 'ci789', accuracy }), fort = k => { on(k); return Fort(S, col); }, WEST = -Math.PI / 2, EAST = Math.PI / 2; let fi = fort(0);
  // an underground shopping street runs along the south and west walls of B1
  { const Gs = new SignSoup(), Q = { quad: (a, b, c, d, colr, n) => { const e = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)); (n && e.dot(n) < 0) ? S.quad(d, c, b, a, colr) : S.quad(a, b, c, d, colr); } }; let sd = 31; const Rn = () => ((sd = (sd * 16807) % 2147483647) / 2147483647), bx = [], rect = (x, z, hw, hd, ux, uz, y0, y1) => { const w = Math.abs(ux) * hw + Math.abs(uz) * hd, d = Math.abs(uz) * hw + Math.abs(ux) * hd; return new THREE.Box3(V(x - w, y0, z - d), V(x + w, y1, z + d)); };
    if (SHOP.ready) { const fl = () => F1;
      shopRow(Q, Gs, B1[0] + 1, B1[3], 1, 0, 18, 5, Rn, fl, bx, rect, false); shopRow(Q, Gs, S1[1] + 2, B1[3], 1, 0, 32, 5, Rn, fl, bx, rect, false); shopRow(Q, Gs, B1[1], B1[3] - 1, 0, -1, 36, 5, Rn, fl, bx, rect, false);
      for (const [x, z] of [[-431, -2221.5], [-383, -2221.5]]) stall(Q, Gs, x, F1, z, -1, 0, Rn, bx, rect);
      for (let x = -506; x < B2[1] - 1; x += 9) Gs.board(x, F2 + 1.0, B2[2] + 0.06, -1, 0, 3.4, 1.0, (Rn() * 36) | 0, 0.9, 0);
      for (const r of bx) cur.col.push(r); const m = Gs.mesh(); if (m) { m.name = 'arcade'; scene.add(m); } } }
  // B1: staggered barricades between the entrance stair and the ticket gates
  fi.bags(-424, -2197, -418, -2197, F1); fi.bags(-408, -2199, -402, -2199, F1); fi.nest(-406, -2222, F1, 0); fi.bags(-432, -2212, -426, -2212, F1); fi.bags(-396, -2214, -388, -2214, F1); fi.bags(-420, -2214.6, -414, -2214.6, F1); fi.crates(-380, -2223, F1, 6); fi.crates(-436, -2192, F1, 4); fi.drum(-376, -2190, F1); fi.drum(-390, -2219, F1, 0x34452a);
  squad(F1, [[-406, -2222.6, 0, MG(0.7)], [-421, -2198.2, 0.2], [-405, -2200.2, -0.2], [-429, -2213.2, 0.4], [-392, -2215.2, -0.4], [-380, -2210, -0.7], [-376, -2195, -1.2], [-436, -2205, 0.9], [-418, -2222, 0.1], [-416.5, -2215.8, 0.1], [-400, -2209, -0.3], [-434, -2218, 0.6], [-386, -2221, -0.5], [-424, -2206.5, 0.4]]);
  // B2: benches and vending machines, a zigzag of sandbag walls along the platform
  fi = fort(1); for (let x = -507; x < -468; x += 13) { wall(x, x + 2.6, F2, F2 + 0.5, -2215.2, -2214.6, 0x6a5034); wall(x + 4, x + 5, F2, F2 + 1.9, -2215.6, -2214.8, x % 2 ? 0x2b62b0 : 0xc4281e, true, MAT.alu); }
  fi.bags(-472, -2215, -472, -2207, F2); fi.bags(-484, -2203, -484, -2193, F2); fi.bags(-496, -2215, -496, -2206, F2); fi.bags(-508, -2204, -508, -2194, F2); fi.crates(-528, -2196, F2, 6); fi.drum(-478, -2194, F2); fi.nest(-524, -2212, F2, EAST);
  squad(F2, [[-524.6, -2212, EAST, MG()], [-473.2, -2211, EAST], [-485.2, -2198, EAST], [-497.2, -2210, EAST], [-509.2, -2199, EAST], [-490, -2214, EAST], [-503, -2193, EAST], [-516, -2196, EAST, { name: '북한군 저격수', accuracy: 0.95, range: 70 }], [-473.4, -2208.4, EAST], [-485.4, -2194.6, EAST], [-497.4, -2207, EAST], [-512, -2207, EAST], [-521, -2202, EAST]]);
  // B3: the long hall, walls left and right in turn
  fi.bags(-490, -2243, -490, -2236.6, F3); fi.bags(-470, -2251.6, -470, -2245, F3); fi.bags(-453, -2243, -453, -2236.6, F3); fi.crates(-481, -2251, F3, 4); fi.crates(-431, -2240, F3, 4); fi.nest(-430.6, -2246.5, F3, WEST);
  squad(F3, [[-488.8, -2239.5, WEST], [-488.6, -2242, WEST], [-484, -2249.8, WEST], [-468.8, -2248.5, WEST], [-468.6, -2246, WEST], [-463, -2239, WEST], [-451.8, -2239.5, WEST], [-451.6, -2242, WEST], [-447, -2250.5, WEST], [-430, -2246.5, WEST, MG()], [-436, -2241, WEST], [-474, -2240.5, WEST]]); for (const z of [-2257, -2264]) nk(z % 2 ? -443 : -435, z, fS5(z), 0);
  // B4: between the pipes, the pumps and the switch cabinets
  fi = fort(2); fi.bags(-454, -2281.5, -454, -2274, F4); fi.bags(-471.6, -2292.6, -471.6, -2281.6, F4); fi.bags(-483.4, -2281.8, -483.4, -2274.4, F4); fi.bags(-496, -2292.8, -496, -2282.4, F4); fi.nest(-503.5, -2288.5, F4, EAST); fi.crates(-431, -2294, F4, 4); fi.crates(-466.4, -2279.6, F4, 3); fi.drum(-448.5, -2292, F4); fi.drum(-476, -2275.2, F4, 0x34452a); fi.drum(-477, -2275.9, F4);
  squad(F4, [[-504.1, -2288.5, EAST, MG()], [-455.4, -2277, EAST], [-455.4, -2279.8, EAST], [-451, -2292.4, EAST], [-430, -2289, EAST], [-465, -2286, EAST], [-473, -2285, EAST], [-473, -2288.4, EAST], [-473, -2291.4, EAST], [-484.8, -2276, EAST], [-484.8, -2279.4, EAST], [-480, -2285.5, EAST], [-497.4, -2285, EAST], [-497.4, -2288, EAST], [-509.5, -2280, EAST, { name: '북한군 저격수', accuracy: 0.9, range: 70 }], [-502, -2276, EAST], [-490, -2288, EAST], [-467.4, -2276.4, EAST]]); for (const z of [-2266, -2258]) nk(z % 4 ? -503 : -509, z, fS6(z), Math.PI);
  // B5: the last ring around the commander
  fi.nest(-491, -2247, F5, WEST - 0.25); fi.bags(-496, -2240.5, -496, -2234.4, F5); fi.bags(-474, -2229, -474, -2218, F5); fi.bags(-451.6, -2246, -451.6, -2234, F5); fi.nest(-441, -2236, F5, WEST); fi.bags(-463, -2222, -463, -2217.2, F5); fi.crates(-510.5, -2248, F5, 6); fi.crates(-434, -2250.5, F5, 6); fi.crates(-488.5, -2220, F5, 4); fi.crates(-447, -2219.5, F5, 4); fi.drum(-432, -2217.6, F5); fi.drum(-433, -2218.4, F5, 0x34452a); fi.bags(-421.6, -2223, -421.6, -2217.4, F5); fi.crates(-410, -2230.6, F5, 4);
  for (const x of [-482, -474, -466]) { const z = -2238.6; S.box(x, x + 4, F5 + 0.75, F5 + 0.82, z, z + 2, 0x5a4a36); for (const dx of [0.1, 3.8]) for (const dz of [0.1, 1.8]) S.box(x + dx, x + dx + 0.1, F5, F5 + 0.75, z + dz, z + dz + 0.1, 0x3c3226, 0); col(x, x + 4, F5, F5 + 0.82, z, z + 2); warm.push(x + 3.6, F5 + 1.05, z + 0.4); S.box(x + 3.5, x + 3.7, F5 + 0.82, F5 + 1.1, z + 0.3, z + 0.5, 0x2c2f33, 0); E.box(x + 3.47, x + 3.73, F5 + 0.9, F5 + 1.05, z + 0.27, z + 0.53, 0xffb45a, 0); }   // map tables with a lantern
  const mapTex = signTex(512, 256, '#d8cfb4', (x, w, h) => { let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); x.strokeStyle = '#6a5a44'; x.lineWidth = 3; for (let k = 0; k < 12; k++) { x.beginPath(); x.moveTo(r() * w, r() * h); x.lineTo(r() * w, r() * h); x.stroke(); } x.fillStyle = '#b22'; for (let k = 0; k < 9; k++) { x.beginPath(); x.arc(r() * w, r() * h, 8, 0, 7); x.fill(); } x.fillStyle = '#333'; x.font = FONT(30); x.fillText('서울 방어 배치도', 20, 40); });
  for (const x of [-480, -472, -464]) { const m = plane(scene, mapTex, 3.4, 1.7, V(x - 0.1, F5 + 0.84, -2237.6), 0, false); m.rotation.x = -Math.PI / 2; m.name = 'station'; }
  squad(F5, [[-490.4, -2246.8, WEST, MG(0.7)], [-494.8, -2236, WEST], [-494.8, -2239, WEST], [-487, -2226, WEST], [-472.8, -2220, WEST], [-472.8, -2223, WEST], [-472.8, -2226, WEST], [-478, -2235.6, WEST], [-470, -2248.2, WEST], [-461.8, -2220, WEST], [-460, -2233, WEST], [-450.4, -2237, WEST], [-450.4, -2241, WEST], [-450.4, -2244.4, WEST], [-440.4, -2236, WEST, MG(0.7)], [-436, -2246, WEST], [-456, -2249, WEST], [-484, -2248, WEST], [-464, -2241.6, WEST, { name: '북한군 지휘관', accuracy: 0.9, drop: 'amr' }], [-434, -2221, WEST], [-420.4, -2220, WEST], [-411, -2227, WEST]]);
  for (const [x, z] of [[-422, -2242], [-418, -2246], [-413.6, -2249.5], [-422, -2254], [-418, -2258], [-413.6, -2262]]) nk(x, z, fS4(z), 0);
  // where reinforcements burst in: shop doors, tunnel mouths, store rooms
  STATION.pops = [[-436, -2224.4, F1], [-376, -2224.4, F1], [-374, -2188, F1], [-438, -2190, F1], [-398, -2224.4, F1], [-528.4, -2194, F2], [-528.4, -2213.5, F2], [-466, -2214.4, F2], [-500, -2214.4, F2], [-470, -2250.6, F3], [-500, -2250.6, F3], [-528.4, -2244, F3], [-448, -2237.6, F3], [-510.4, -2288.5, F4], [-427.6, -2291, F4], [-474, -2274, F4], [-427.6, -2275, F4], [-510.4, -2230, F5], [-494, -2217.6, F5], [-431.6, -2248.5, F5], [-407.6, -2224, F5]];
  // supplies, and an insert now and then
  STATION.loot = [{ kind: 'ammo', x: -378, z: -2220, y: F1 }, { kind: 'ammo', x: -434, z: -2194, y: F1 }, { type: 'ak', x: -500, z: -2196, y: F2 }, { kind: 'ammo', x: -526, z: -2200, y: F2 }, { type: 'k13', x: -466, z: -2212, y: F2 }, { kind: 'ammo', x: -442, z: -2238.4, y: F3 }, { kind: 'ammo', x: -478, z: -2238.6, y: F3 }, { kind: 'ammo', x: -436, z: -2292.6, y: F4 }, { type: 'm249', x: -468, z: -2278, y: F4 }, { kind: 'ammo', x: -508, z: -2292, y: F4 }, { kind: 'ammo', x: -491, z: -2276, y: F4 }, { type: 'ci789', x: -470, z: -2245, y: F5 }, { kind: 'ammo', x: -509, z: -2238, y: F5 }, { type: 'rpg', x: -436, z: -2243, y: F5 }, { kind: 'ammo', x: -446, z: -2249, y: F5 }, { kind: 'ammo', x: -426, z: -2218, y: F5 }, { kind: 'ammo', x: -410.2, z: -2301.6, y: DRAIN.y[1] }];
  // the line to walk, and where you begin again when you fall: at the foot of the last stairs you came down
  UNDER_PATH.length = SEWER_PATH.length = 0; UNDER_PATH.push([-414, -2158, hS1], [-414, -2164, hS1], [-414, -2186, F1], [-416, -2199, F1], [-436, -2206, F1], [-440, -2206, F1], [-462, -2206, F2], [-474, -2205, F2], [-519, -2205, F2], [-519, -2216, F2], [-519, -2236, F3], [-512, -2247, F3], [-494, -2247, F3], [-474, -2241.4, F3], [-466, -2241.4, F3], [-456, -2247, F3], [-439, -2247.4, F3], [-439, -2252, F3], [-439, -2272, F4], [-440, -2277, F4], [-449, -2283.6, F4], [-466, -2283.6, F4], [-469.4, -2279, F4], [-475, -2278.6, F4], [-479.4, -2284, F4], [-488, -2284.2, F4], [-492.6, -2280, F4], [-503, -2279, F4], [-506, -2276, F4], [-506, -2272, F4], [-506, -2252, F5], [-505, -2245, F5], [-500, -2232, F5], [-490, -2231.8, F5], [-477, -2231.8, F5], [-466, -2231.8, F5], [-456, -2226.4, F5], [-444, -2224.6, F5], [-430, -2224.6, F5], [-418, -2226, F5], [-418, -2232, F5], [-418, -2312, hS4], [-418, -2318, hS4]);
  { const i = UNDER_PATH.findIndex(p => p[1] === -2232 && p[2] === F5), zm = (DRAIN.hole[0] + DRAIN.hole[1]) / 2, xm = (DRAIN.x[0] + DRAIN.x[1]) / 2, [ya, yb, yc] = DRAIN.y; SEWER_PATH.push(...UNDER_PATH.slice(0, i + 1), [-418, -2270, fS4(-2270)], [-413.4, zm, fS4(zm)], [-411.6, zm, ya], [xm, zm, ya], [xm, DRAIN.room[3], yb], [xm, DRAIN.room[2], yb], [xm, DRAIN.shaft[3], yc], [xm, -2321.3, yc]); }
  STATION.rest = [[-464, -2206, F2, EAST], [-519, -2238.5, F3, 0], [-439, -2274.5, F4, 0], [-506, -2249.5, F5, Math.PI], [-418, -2229, F5, 0]];
  STATION.slope = fS4;

  // ---- Seoul Plaza on the surface: two NK defence lines, nests around the lawn ----
  cur = null; const fo = Fort(O, col), hy = (x, z) => height4(x, z);
  // south line across the street in front of the station entrance, hedgehogs and wire in front
  fo.jersey(-468, -2150, -440, -2150, hy(-454, -2150)); fo.jersey(-432, -2150, -419, -2150, hy(-425, -2150)); fo.nest(-436, -2153, hy(-436, -2153), 0);
  for (let k = 0; k < 6; k++) fo.hedgehog(-464 + k * 8, -2140 + (k % 2) * 2, hy(-464 + k * 8, -2140));
  fo.wire(-468, -2145, -420, -2145, hy(-444, -2145));
  nk(-436, -2153.6, hy(-436, -2153), 0, { name: '북한군 기관총수', drop: 'ci789', accuracy: 0.65 }); nk(-458, -2151.2, hy(-458, -2151), 0); nk(-425, -2151.2, hy(-425, -2151), 0.2);
  // nests around the lawn
  for (const [x, z, yaw] of [[-432, -2232, Math.PI / 2 + 0.6], [-328, -2232, -Math.PI / 2 - 0.6], [-380, -2196, 0], [-440, -2284, Math.PI * 0.75]]) { fo.nest(x, z, hy(x, z), yaw); nk(x + Math.sin(yaw) * 0.6, z + Math.cos(yaw) * 0.6, hy(x, z), yaw, { accuracy: 0.75 }); }
  // north line protecting City Hall: barriers with a burnt bus as a block, wire and hedgehogs before it
  fo.jersey(-446, -2318, -424, -2318, hy(-435, -2318)); fo.jersey(-404, -2318, -380, -2318, hy(-392, -2318)); fo.jersey(-354, -2318, -322, -2318, hy(-338, -2318));
  { const y = hy(-367, -2318); O.box(-378, -366, y + 0.5, y + 3.5, -2319.3, -2316.7, 0x3a3532); O.box(-378, -366, y, y + 0.5, -2319, -2317, 0x1a1a1a); O.box(-377.5, -366.5, y + 1.8, y + 2.8, -2319.35, -2316.65, 0x141210); col(-378, -366, y, y + 3.5, -2319.3, -2316.7); }
  fo.wire(-446, -2314, -429, -2314, hy(-437, -2314)); fo.wire(-406, -2314, -322, -2314, hy(-364, -2314)); for (let k = 0; k < 8; k++) if (k !== 1 && k !== 2) fo.hedgehog(-440 + k * 16, -2309, hy(-440 + k * 16, -2309));
  fo.nest(-392, -2321, hy(-392, -2321), Math.PI); fo.nest(-338, -2321, hy(-338, -2321), Math.PI);
  nk(-392, -2321.6, hy(-392, -2321), Math.PI, { name: '북한군 기관총수', drop: 'ci789', accuracy: 0.65 }); nk(-338, -2321.6, hy(-338, -2321), Math.PI, { accuracy: 0.75 }); nk(-430, -2319.4, hy(-430, -2319), Math.PI); nk(-398, -2320, hy(-398, -2320), Math.PI); nk(-360, -2320.2, hy(-360, -2320), Math.PI + 0.3);
  for (let k = 0; k < 6; k++) { const x = -440 + k * 22, z = -2326; fo.crates(x, z, hy(x, z), 2); }

  // ---- everything becomes meshes: one wall, floor and pipe piece per level ----
  const dark = new THREE.MeshBasicMaterial({ vertexColors: true }); dark.userData.outlineParameters = { visible: false }; STATION.levels = [];
  for (const q of LV) { const m = q.S.mesh(texMat('dry')), l = q.L.p.length ? q.L.mesh(dark) : null, b = new THREE.Box3(); m.name = 'station'; m.geometry.computeBoundingBox(); m.matrixAutoUpdate = false; scene.add(m); if (l) { l.name = 'station'; scene.add(l); } for (const c of q.col) b.union(c); b.parts = q.col; colliders.push(b); STATION.levels.push({ n: q.n, m, l, y0: m.geometry.boundingBox.min.y, y1: m.geometry.boundingBox.max.y }); }
  const out = O.mesh(texMat('out')); out.name = 'plazaFort'; scene.add(out); const xm = X.mesh(true); xm.name = 'station'; scene.add(xm); STATION.boards = xm;
  { const g = new THREE.Group(), lamp = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), m = E.mesh(lamp), gs = G.mesh(); lamp.userData.outlineParameters = { visible: false }; gs.material.fog = false; gs.material.color.setScalar(0.62); m.name = gs.name = 'station'; g.add(m, gs);   /* the only lights after the power cut */
    const soft = (pts, a, b, size) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, `rgba(${a},.75)`); r.addColorStop(0.3, `rgba(${b},.22)`); r.addColorStop(1, `rgba(${b},0)`); x.fillStyle = r; x.fillRect(0, 0, 64, 64);
      const o = new THREE.Points(q, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); o.userData.outlineParameters = { visible: false }; g.add(o); return o; };
    STATION.red = soft(glow, '255,90,60', '255,40,20', 3.2); soft(warm, '255,200,120', '255,140,50', 4.2); scene.add(g); STATION.sos = g; g.visible = false; }
  STATION.floor = F1; STATION.deep = F5; STATION.h0 = hB;
  return STATION;
}
// what lies more than a storey above or below the eye is not drawn
export function stationView(c, far) { const L = STATION.levels; if (!L) return; const y = c.y, near = Math.hypot(Math.max(0, Math.abs(c.x + 438) - 98), Math.max(0, Math.abs(c.z + 2243) - 83)) < far + 30; for (const q of L) { const on = near && y < q.y1 + 13 && y > q.y0 - 13; q.m.visible = on; if (q.l) q.l.visible = on; } STATION.boards.visible = near && y < STATION.h0 - 2; }
