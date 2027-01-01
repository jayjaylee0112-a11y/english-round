// 시청역 (City Hall, Line 1 · Line 2), turned into an NK underground fortress, plus the fortified Seoul Plaza above it.
// Route: south entrance (Exit 5) → B1 concourse → B2 Line 2 platform → B3 deep transfer passage → NK command bunker
//        → long stair up into Seoul Plaza, facing City Hall.
import * as THREE from 'three';
import { toonRamp } from './assets.js';
import { UNDER, rectPoly } from './world.js';
import { height4, HOLES } from './world4.js';
import { SHOP, SignSoup, shopRow, stall } from './shops.js';

const L1 = 0x0052a4, L2 = 0x00a84d;
// layout (x east, z north = negative)
const S1 = [-420, -408, -2186, -2164];        // entrance stair: top at z = -2164, down to B1
const B1 = [-440, -372, -2226, -2186];        // big concourse with an underground shopping street
const S2 = [-462, -440, -2212, -2200];        // stair B1 → B2 (down toward west)
const B2 = [-530, -462, -2216, -2190];        // Line 2 platform
const PIT = [-530, -462, -2190, -2184];       // Line 2 track (south of the platform)
const S3 = [-526, -512, -2236, -2216];        // stair B2 → B3 (down toward north)
const B3 = [-530, -346, -2252, -2236];        // deep transfer hall
const BK = [-402, -346, -2296, -2252];        // NK command bunker
const LN = [-424, -402, -2264, -2252];        // landing at the foot of the long escalator
const S4 = [-424, -412, -2312, -2264];        // long escalator up into the plaza (top at z = -2312)
// walking line through the fortress: Exit 5 → concourse → Line 2 platform → deep passage → bunker → plaza stair
export const UNDER_PATH = [[-414, -2158], [-414, -2184], [-416, -2198], [-436, -2206], [-464, -2206], [-474, -2205], [-519, -2205], [-519, -2238], [-512, -2247], [-480, -2247], [-472, -2241], [-460, -2241], [-450, -2247], [-432, -2247], [-422, -2241], [-408, -2241], [-398, -2247], [-363, -2247], [-363, -2259], [-398, -2259], [-416, -2259], [-418, -2266], [-418, -2318]];
export const STATION = { loot: [], defenders: [], pops: [], box: [-536, -340, -2316, -2160] };
export const underStation = (x, y, z) => x > -536 && x < -340 && z > -2314 && z < -2162 && y < height4(x, z) - 2.5;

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

export function buildStation(scene, colliders) {
  const hB = height4(-400, -2230), hS1 = height4(-412, -2164), hS4 = height4(-418, -2312);
  const F1 = hB - 9.5, F2 = hB - 19.5, F3 = hB - 29.5, H = 5.6;
  const S = new VSoup(), L = new VSoup(), O = new VSoup();   // station, lamps, outdoor fortifications
  const col = (x0, x1, y0, y1, z0, z1, poly) => { const b = new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)); if (poly) b.poly = poly; colliders.push(b); };
  const wall = (x0, x1, y0, y1, z0, z1, hex, c = true) => { S.box(x0, x1, y0, y1, z0, z1, hex); if (c) col(x0, x1, y0, y1, z0, z1); };
  const TILE = 0xb3b0a7, TILE2 = 0x9f9a90, FLOOR = 0x75716a, CEIL = 0x85847f, SOOT = 0x3f3d3a;
  HOLES.open.push([S1[0], S1[1], -2172, -2164], [S4[0], S4[1], -2312, -2304]);
  HOLES.quiet.push(STATION.box.slice());

  // ---- walking floors ----
  const ramp = (r, axis, hiAt, loAt, yHi, yLo) => c => yHi + (yLo - yHi) * Math.min(1, Math.max(0, (c - hiAt) / (loAt - hiAt)));
  const zoneRamp = (r, axis, hiAt, loAt, yHi, yLo, near) => { const f = ramp(r, axis, hiAt, loAt, yHi, yLo); UNDER.zones.push({ x0: r[0], x1: r[1], z0: r[2], z1: r[3], near, floor: (x, z) => f(axis === 'z' ? z : x), ceil: (x, z) => f(axis === 'z' ? z : x) + 3.6 }); return f; };
  const fS1 = zoneRamp(S1, 'z', -2164, -2186, hS1, F1, true);
  const fS2 = zoneRamp(S2, 'x', -440, -462, F1, F2, false);
  const fS3 = zoneRamp(S3, 'z', -2216, -2236, F2, F3, false);
  const fS4 = zoneRamp(S4, 'z', -2312, -2264, hS4, F3, true);
  for (const [r, F] of [[B1, F1], [B2, F2], [PIT, F2 - 1.2], [B3, F3], [BK, F3], [LN, F3]]) UNDER.zones.push({ x0: r[0], x1: r[1], z0: r[2], z1: r[3], floor: () => F, ceil: () => F + H });

  // ---- rooms: floor, ceiling, four walls with door gaps ----
  const T = 0.4;
  const run = (fixed, a0, a1, gaps, F, top, alongX, side, hex) => {   // wall segments along one edge, skipping gaps
    let a = a0; const segs = []; for (const [g0, g1] of [...gaps].sort((p, q) => p[0] - q[0])) { if (g0 > a) segs.push([a, g0]); a = Math.max(a, g1); } if (a < a1) segs.push([a, a1]);
    const w0 = side < 0 ? fixed - T : fixed, w1 = side < 0 ? fixed : fixed + T;
    for (const [s0, s1] of segs) alongX ? wall(s0, s1, F, top, w0, w1, hex) : wall(w0, w1, F, top, s0, s1, hex);
    for (const [g0, g1] of gaps) alongX ? wall(g0, g1, F + 3.0, top, w0, w1, hex, false) : wall(w0, w1, F + 3.0, top, g0, g1, hex, false);   // lintels
  };
  const room = (r, F, top, gN = [], gS = [], gW = [], gE = [], hex = TILE) => {
    S.box(r[0], r[1], F - 0.3, F, r[2], r[3], FLOOR); S.box(r[0], r[1], top, top + 0.3, r[2], r[3], CEIL);
    run(r[2], r[0] - T, r[1] + T, gN, F, top, true, -1, hex); run(r[3], r[0] - T, r[1] + T, gS, F, top, true, 1, hex);
    run(r[0], r[2], r[3], gW, F, top, false, -1, hex); run(r[1], r[2], r[3], gE, F, top, false, 1, hex);
  };
  // stairs: steps + side walls + stepped ceiling (left open where it would poke above ground)
  const stair = (r, axis, hiAt, loAt, f, ground) => {
    const N = Math.round(Math.abs(loAt - hiAt) / 0.62), along = axis === 'z';
    for (let k = 0; k < N; k++) { const c0 = hiAt + (loAt - hiAt) * k / N, c1 = hiAt + (loAt - hiAt) * (k + 1) / N, y = f(c1), lo = Math.min(c0, c1), hi = Math.max(c0, c1);
      along ? S.box(r[0], r[1], y - 0.35, y, lo, hi, k % 2 ? 0x9f9b93 : 0xaca8a0) : S.box(lo, hi, y - 0.35, y, r[2], r[3], k % 2 ? 0x9f9b93 : 0xaca8a0);
      const cy = f(c0) + 3.6; if (cy < ground - 0.25) along ? S.box(r[0] - T, r[1] + T, cy, cy + 0.3, lo, hi, CEIL) : S.box(lo, hi, cy, cy + 0.3, r[2] - T, r[3] + T, CEIL);
      if (k % 3 === 0) along ? L.box(r[0] + 2, r[1] - 2, cy - 0.05, cy, lo, hi, 0xfff4d8) : L.box(lo, hi, cy - 0.05, cy, r[2] + 2, r[3] - 2, 0xfff4d8); }
    const yTop = Math.max(f(hiAt), f(loAt)) + 3.8, yBot = Math.min(f(hiAt), f(loAt)) - 0.4;
    if (along) { wall(r[0] - T, r[0], yBot, yTop, r[2], r[3], TILE2); wall(r[1], r[1] + T, yBot, yTop, r[2], r[3], TILE2); }
    else { wall(r[0], r[1], yBot, yTop, r[2] - T, r[2], TILE2); wall(r[0], r[1], yBot, yTop, r[3], r[3] + T, TILE2); }
  };
  stair(S1, 'z', -2164, -2186, fS1, hS1); stair(S2, 'x', -440, -462, fS2, 1e9); stair(S3, 'z', -2216, -2236, fS3, 1e9); stair(S4, 'z', -2312, -2264, fS4, hS4);
  // where the open stair mouths meet the ground: low walls on the street, a header block where the tunnel dives under
  for (const [r, mouth, inner, h, f] of [[S1, -2164, -2172, hS1, fS1], [S4, -2312, -2304, hS4, fS4]]) {
    const z0 = Math.min(mouth, inner), z1 = Math.max(mouth, inner);
    wall(r[0] - T, r[0], h - 4, h + 1.0, z0, z1, 0x8d9096); wall(r[1], r[1] + T, h - 4, h + 1.0, z0, z1, 0x8d9096);
    const b0 = inner < mouth ? inner - 0.6 : inner, b1 = b0 + 0.6; S.box(r[0] - T, r[1] + T, f(inner) + 3.3, h + 1.3, b0, b1, 0x7f8389);
    S.box(r[0] - 0.8, r[1] + 0.8, h + 2.9, h + 3.05, z0 - 0.4, z1 + 0.4, 0x4a5058);   // canopy
    for (const x of [r[0] - 0.6, r[1] + 0.5]) for (const z of [z0, z1 - 0.1]) S.box(x, x + 0.12, h + 1.0, h + 2.9, z, z + 0.12, 0x3e434a);
  }
  // the rooms
  room(B1, F1, F1 + H, [], [[S1[0], S1[1]]], [[S2[2], S2[3]]], []);
  room(B2, F2, F2 + H, [[S3[0], S3[1]]], [[B2[0] - T, B2[1] + T]], [], [[S2[2], S2[3]]]);
  room(B3, F3, F3 + H, [[-372, -354]], [[S3[0], S3[1]]], [], [], TILE2);
  room(BK, F3, F3 + H, [], [[-372, -354]], [[-2263, -2254]], [], 0x8a8f86);
  room(LN, F3, F3 + H, [[S4[0], S4[1]]], [], [], [[-2263, -2254]], 0x8a8f86);
  // Line 2 track pit + tunnel mouths + the train left behind
  { const [tx0, tx1, tz0, tz1] = PIT, TF = F2 - 1.2; S.box(tx0, tx1, TF - 0.3, TF, tz0, tz1, 0x4a4742); wall(tx0, tx1, TF, F2 + H, tz1, tz1 + T, 0x6b6e72); S.box(tx0, tx1, F2 + H, F2 + H + 0.3, tz0, tz1, CEIL);
    for (let x = tx0; x < tx1; x += 0.7) S.box(x, x + 0.25, TF, TF + 0.15, tz0 + 0.8, tz1 - 0.8, 0x5d554b);
    for (const z of [-2187.75, -2186.25]) S.box(tx0, tx1, TF + 0.15, TF + 0.3, z - 0.05, z + 0.05, 0x9da3a8);
    wall(tx0 - 4, tx0, TF, F2 + H, tz0, tz1, 0x050506); wall(tx1, tx1 + 4, TF, F2 + H, tz0, tz1, 0x050506);
    const carL = 18.2; for (let k = 0; k < 3; k++) { const x0 = tx0 + 3 + k * (carL + 0.6), x1 = x0 + carL, yb = F2 - 0.95, zc = -2187;
      wall(x0, x1, yb, yb + 3.55, zc - 1.55, zc + 1.55, k === 1 ? 0xa7aaa9 : 0xc3c7cb); S.box(x0, x1, yb + 1.05, yb + 1.35, zc - 1.58, zc - 1.55, L2); S.box(x0, x1, yb + 1.85, yb + 2.85, zc - 1.6, zc - 1.55, 0x141a22);
      for (let d = 0; d < 4; d++) { const dx = x0 + 2.2 + d * 4.4; S.box(dx, dx + 1.3, yb + 0.25, yb + 2.95, zc - 1.62, zc - 1.56, 0x9aa0a6); }
      if (k === 1) S.box(x0 + 3, x0 + 9, yb + 0.6, yb + 3.0, zc - 1.63, zc - 1.6, 0x1e1c1a); }   // burnt section
  }
  // platform screen doors (half of them smashed open) along the track edge
  S.box(B2[0], B2[1], F2 + 2.4, F2 + 3.1, B2[3] - 0.15, B2[3] + 0.15, 0x3d434a);
  for (let x = B2[0] + 1, k = 0; x < B2[1] - 1; x += 3.2, k++) { wall(x, x + 0.14, F2, F2 + 2.4, B2[3] - 0.14, B2[3] + 0.14, 0x9aa1a8); if (k % 3 !== 1) wall(x + 0.14, x + 3.2, F2, F2 + 0.3, B2[3] - 0.08, B2[3] + 0.08, 0x6f777f); }

  // ---- details: colour bands, pillars, lights, soot ----
  for (const [r, F, c, g] of [[B1, F1, L1, [0, 0]], [B2, F2, L2, S3], [B3, F3, L1, [-372, -354]]]) { for (const [a, b] of g[0] ? [[r[0], g[0]], [g[1], r[1]]] : [[r[0], r[1]]]) S.box(a, b, F + 1.5, F + 1.75, r[2] + 0.02, r[2] + 0.06, c); for (let x = r[0] + 2; x < r[1] - 1; x += 4) L.box(x, x + 2.6, F + H - 0.06, F + H, (r[2] + r[3]) / 2 - 0.2, (r[2] + r[3]) / 2 + 0.2, k3(x) ? 0xfff4d8 : 0x7d1d16); }
  function k3(x) { return ((x * 7) | 0) % 5 !== 0; }   // some lights dead / red emergency
  for (let x = B1[0] + 9; x < B1[1] - 4; x += 10) for (const z of [-2217, -2196]) { if (z === -2196 && x > -424 && x < -404) continue; wall(x - 0.5, x + 0.5, F1, F1 + H, z - 0.5, z + 0.5, TILE2); S.box(x - 0.52, x + 0.52, F1 + 1.5, F1 + 1.75, z - 0.52, z + 0.52, L1); }
  for (let x = B2[0] + 8; x < B2[1] - 4; x += 12) for (const z of [-2211, -2197]) { wall(x - 0.45, x + 0.45, F2, F2 + H, z - 0.45, z + 0.45, TILE2); S.box(x - 0.47, x + 0.47, F2 + 1.5, F2 + 1.75, z - 0.47, z + 0.47, L2); }
  for (let x = B3[0] + 26; x < B3[1] - 6; x += 16) { wall(x - 0.5, x + 0.5, F3, F3 + H, -2244.5, -2243.5, TILE2); S.box(x - 0.52, x + 0.52, F3 + 1.5, F3 + 1.75, -2244.52, -2243.48, L1); }
  for (let x = BK[0] + 12; x < BK[1] - 4; x += 14) for (const z of [-2268, -2284]) wall(x - 0.6, x + 0.6, F3, F3 + H, z - 0.6, z + 0.6, 0x6d7069);
  for (let k = 0; k < 64; k++) { const r = [B1, B2, B3, BK][k % 4], F = [F1, F2, F3, F3][k % 4], x = r[0] + 1 + ((k * 37) % 97) / 97 * (r[1] - r[0] - 4), z = r[2] + 0.5 + ((k * 53) % 89) / 89 * (r[3] - r[2] - 3); S.box(x, x + 2.5, F + 0.003, F + 0.012, z, z + 1.8, SOOT); }
  // ticket gates on B1 (east half), bent and pushed over in places
  for (let k = 0; k < 13; k++) { const x = -400 + k * 2; wall(x, x + 0.35, F1, F1 + 1.05, -2206.9, -2205.1, 0x8e959c); S.box(x + 0.05, x + 0.3, F1 + 1.05, F1 + 1.1, -2206.7, -2205.3, k % 2 ? 0x2e6fd0 : 0xd23a2a); }

  // ---- signs ----
  const exitTex = signTex(512, 256, '#1c1d22', (x, w, h) => { roundel(x, 60, 80, 42, '1', hexs(L1)); roundel(x, 150, 80, 42, '2', hexs(L2)); x.fillStyle = '#fff'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.font = FONT(60); x.fillText('시청역', 210, 78); x.font = FONT(28, 600); x.fillText('City Hall', 212, 134);
    x.fillStyle = '#ffd22e'; x.fillRect(398, 36, 96, 140); x.fillStyle = '#1c1d22'; x.font = FONT(100); x.textAlign = 'center'; x.fillText('5', 446, 110); x.fillStyle = '#9b1b1b'; x.fillRect(0, 210, w, 46); x.fillStyle = '#fff'; x.font = FONT(26); x.fillText('⚠ 적 점령 구역  ENEMY HELD', w / 2, 234); });
  for (const s of [1, -1]) plane(scene, exitTex, 1.9, 0.95, new THREE.Vector3(S1[1] + 1.6, hS1 + 3.9, -2163 + s * 0.08), s > 0 ? 0 : Math.PI);
  S.box(S1[1] + 1.5, S1[1] + 1.7, hS1, hS1 + 3.4, -2163.1, -2162.9, 0x4b5058);
  const nameTex = signTex(1024, 256, '#ffffff', (x, w, h) => { x.fillStyle = hexs(L1); x.fillRect(0, 0, w / 2, 26); x.fillStyle = hexs(L2); x.fillRect(w / 2, 0, w / 2, 26); x.fillRect(0, h - 26, w, 26);
    roundel(x, 90, 128, 56, '1', hexs(L1)); roundel(x, 210, 128, 56, '2', hexs(L2)); x.fillStyle = '#16181c'; x.textBaseline = 'middle'; x.textAlign = 'left'; x.font = FONT(118); x.fillText('시청', 300, 112); x.font = FONT(44, 600); x.fillText('City Hall  市廳  132 · 201', 306, 192); });
  plane(scene, nameTex, 8, 2, new THREE.Vector3(-406, F1 + 3.2, B1[2] + 0.42), 0);
  const l2Tex = signTex(1024, 256, '#ffffff', (x, w, h) => { x.fillStyle = hexs(L2); x.fillRect(0, 150, w, 40); roundel(x, 250, 80, 50, '2', hexs(L2)); x.fillStyle = '#16181c'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = FONT(96); x.fillText('시청', 560, 78);
    x.font = FONT(34, 700); x.fillStyle = '#fff'; x.textAlign = 'left'; x.fillText('← 충정로 Chungjeongno 243', 20, 172); x.textAlign = 'right'; x.fillText('을지로입구 Euljiro 1-ga 202 →', w - 20, 172); x.fillStyle = '#555'; x.textAlign = 'center'; x.font = FONT(30, 600); x.fillText('City Hall · 201', 560, 224); });
  for (let x = B2[0] + 6; x < B2[1]; x += 18) plane(scene, l2Tex, 5, 1.25, new THREE.Vector3(x + 2, F2 + 3.2, B2[2] + 0.42), 0);
  const l1Tex = signTex(1024, 160, '#15171b', (x, w, h) => { roundel(x, 70, 80, 48, '1', hexs(L1)); x.fillStyle = '#ffd22e'; x.font = FONT(58); x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillText('1호선 갈아타는 곳  Transfer → Line 1', 140, 62); x.fillStyle = '#c9c9c9'; x.font = FONT(32, 600); x.fillText('서울역 · 종각 방면   지하 3층 B3', 142, 122); });
  for (const x of [-490, -430]) plane(scene, l1Tex, 8, 1.25, new THREE.Vector3(x, F3 + 3.6, B3[3] - 0.42), Math.PI);
  const hqTex = signTex(1024, 256, '#3a1512', (x, w, h) => { x.fillStyle = '#e8d6b0'; x.font = FONT(78); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('서울방어지구 지휘소', w / 2, 100); x.font = FONT(38, 600); x.fillText('관계자 외 출입금지 · RESTRICTED', w / 2, 190); });
  plane(scene, hqTex, 5, 1.25, new THREE.Vector3(-372, F3 + 3.6, BK[2] + 0.42), 0);
  const upTex = signTex(1024, 128, hexs(L1), (x, w, h) => { x.fillStyle = '#fff'; x.font = FONT(62); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('↑ 서울광장 · 서울시청  Seoul Plaza', w / 2, h / 2 + 4); });
  plane(scene, upTex, 8, 1.0, new THREE.Vector3((S4[0] + S4[1]) / 2, F3 + 3.7, LN[2] + 0.43), 0);

  // ---- the fortress: sandbags, MG nests, crates (NK) ----
  const fi = Fort(S, col), D = STATION.defenders = [];
  const nk = (x, z, y, yaw, cfg = {}) => D.push({ x, z, y, yaw, cfg });
  // an underground shopping street runs along the south and west walls of B1
  { const G = new SignSoup(), Q = { quad: (a, b, c, d, colr, n) => { const e = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)); (n && e.dot(n) < 0) ? S.quad(d, c, b, a, colr) : S.quad(a, b, c, d, colr); } }; let sd = 31; const Rn = () => ((sd = (sd * 16807) % 2147483647) / 2147483647), bx = [], rect = (x, z, hw, hd, ux, uz, y0, y1) => { const w = Math.abs(ux) * hw + Math.abs(uz) * hd, d = Math.abs(uz) * hw + Math.abs(ux) * hd; return new THREE.Box3(new THREE.Vector3(x - w, y0, z - d), new THREE.Vector3(x + w, y1, z + d)); };
    if (SHOP.ready) { const fl = () => F1;
      shopRow(Q, G, B1[0] + 1, B1[3], 1, 0, 18, 5, Rn, fl, bx, rect, false); shopRow(Q, G, S1[1] + 2, B1[3], 1, 0, 32, 5, Rn, fl, bx, rect, false); shopRow(Q, G, B1[1], B1[3] - 1, 0, -1, 36, 5, Rn, fl, bx, rect, false);
      for (const [x, z] of [[-431, -2221.5], [-383, -2221.5]]) stall(Q, G, x, F1, z, -1, 0, Rn, bx, rect);
      for (let x = -506; x < B2[1] - 1; x += 9) G.board(x, F2 + 1.0, B2[2] + 0.06, -1, 0, 3.4, 1.0, (Rn() * 36) | 0, 0.9, 0);
      for (const r of bx) colliders.push(r); const m = G.mesh(); if (m) { m.name = 'arcade'; scene.add(m); } } }
  // benches and vending machines on the platform, seats torn out of the train as cover
  for (let x = -507; x < -468; x += 13) { wall(x, x + 2.6, F2, F2 + 0.5, -2215.2, -2214.6, 0x6a5034); wall(x + 4, x + 5, F2, F2 + 1.9, -2215.6, -2214.8, x % 2 ? 0x2b62b0 : 0xc4281e); }
  // B1: staggered barricades between the entrance stair and the ticket gates
  fi.bags(-424, -2197, -418, -2197, F1); fi.bags(-408, -2199, -402, -2199, F1); fi.nest(-406, -2222, F1, 0); fi.bags(-432, -2212, -426, -2212, F1); fi.bags(-396, -2214, -388, -2214, F1); fi.crates(-380, -2223, F1, 6); fi.crates(-436, -2192, F1, 4); fi.drum(-376, -2190, F1); fi.drum(-390, -2219, F1, 0x34452a);
  nk(-406, -2222.6, F1, 0, { name: '북한군 기관총수', drop: 'ci789', accuracy: 0.7 }); for (const [x, z, a] of [[-421, -2198.2, 0.2], [-405, -2200.2, -0.2], [-429, -2213.2, 0.4], [-392, -2215.2, -0.4], [-380, -2210, -0.7], [-376, -2195, -1.2], [-436, -2205, 0.9], [-418, -2222, 0.1]]) nk(x, z, F1, a);
  // B2: zigzag of sandbag walls along the platform
  fi.bags(-472, -2215, -472, -2207, F2); fi.bags(-484, -2203, -484, -2193, F2); fi.bags(-496, -2215, -496, -2206, F2); fi.bags(-508, -2204, -508, -2194, F2); fi.crates(-528, -2196, F2, 6); fi.drum(-478, -2194, F2); fi.nest(-524, -2212, F2, Math.PI / 2);
  nk(-524.6, -2212, F2, Math.PI / 2, { name: '북한군 기관총수', drop: 'ci789', accuracy: 0.65 }); for (const [x, z] of [[-473.2, -2211], [-485.2, -2198], [-497.2, -2210], [-509.2, -2199], [-490, -2214], [-503, -2193]]) nk(x, z, F2, Math.PI / 2); nk(-516, -2196, F2, Math.PI / 2, { name: '북한군 저격수', accuracy: 0.95, range: 70 });
  // B3: the long hall, walls left and right in turn
  for (let k = 0; k < 5; k++) { const x = -494 + k * 26, up = k % 2 === 0; fi.bags(x, up ? -2243 : -2251.6, x, up ? -2236.4 : -2245, F3); nk(x + 1.2, up ? -2239.5 : -2248.5, F3, -Math.PI / 2); if (k % 2) nk(x + 6, -2239, F3, -Math.PI / 2); }
  fi.crates(-450, -2250.5, F3, 4); fi.crates(-352, -2240, F3, 4); fi.nest(-352, -2246, F3, -Math.PI / 2); nk(-351.4, -2246, F3, -Math.PI / 2, { name: '북한군 기관총수', drop: 'ci789', accuracy: 0.65 });
  // command bunker
  fi.nest(-392, -2262, F3, Math.PI / 2 - 0.3); fi.bags(-378, -2270, -370, -2270, F3); fi.bags(-364, -2276, -356, -2276, F3); fi.crates(-352, -2292, F3, 6); fi.crates(-400, -2292, F3, 6); fi.crates(-384, -2276, F3, 4); fi.drum(-349, -2256, F3); fi.drum(-350, -2258, F3, 0x34452a);
  for (const [x, z] of [[-380, -2288], [-372, -2288], [-364, -2288]]) { S.box(x, x + 4, F3 + 0.75, F3 + 0.82, z, z + 2, 0x5a4a36); for (const dx of [0.1, 3.8]) for (const dz of [0.1, 1.8]) S.box(x + dx, x + dx + 0.1, F3, F3 + 0.75, z + dz, z + dz + 0.1, 0x3c3226); }   // map tables
  const mapTex = signTex(512, 256, '#d8cfb4', (x, w, h) => { let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); x.strokeStyle = '#6a5a44'; x.lineWidth = 3; for (let k = 0; k < 12; k++) { x.beginPath(); x.moveTo(r() * w, r() * h); x.lineTo(r() * w, r() * h); x.stroke(); } x.fillStyle = '#b22'; for (let k = 0; k < 9; k++) { x.beginPath(); x.arc(r() * w, r() * h, 8, 0, 7); x.fill(); } x.fillStyle = '#333'; x.font = FONT(30); x.fillText('서울 방어 배치도', 20, 40); });
  for (const x of [-378, -370, -362]) { const m = plane(scene, mapTex, 3.6, 1.8, new THREE.Vector3(x, F3 + 0.85, -2287), 0, false); m.rotation.x = -Math.PI / 2; }
  nk(-392.6, -2262, F3, Math.PI / 2, { name: '북한군 기관총수', drop: 'ci789', accuracy: 0.7 }); for (const [x, z, a] of [[-374, -2271.2, 0], [-360, -2277.2, 0], [-350, -2268, -1.2], [-398, -2274, 0.9], [-386, -2280, 0.6], [-366, -2291, 0.1], [-354, -2286, -0.3], [-396, -2286, 0.8]]) nk(x, z, F3, a);
  nk(-376, -2291, F3, 0, { name: '북한군 지휘관', accuracy: 0.9, drop: 'amr' }); nk(-418, -2261, F3, Math.PI / 2);
  // where reinforcements burst in: shop doors, tunnel mouths, store rooms
  STATION.pops = [[-436, -2224, F1], [-376, -2224, F1], [-374, -2188, F1], [-438, -2188, F1], [-398, -2224, F1], [-528, -2192, F2], [-528, -2214, F2], [-464, -2192, F2], [-500, -2214, F2], [-528, -2238, F3], [-528, -2250, F3], [-440, -2250, F3], [-470, -2238, F3], [-348, -2238, F3], [-348, -2250, F3], [-400, -2294, F3], [-348, -2294, F3], [-374, -2294, F3], [-422, -2254, F3]];
  // supplies taken from the bunker stores
  STATION.loot = [{ kind: 'ammo', x: -378, z: -2220, y: F1 }, { kind: 'ammo', x: -434, z: -2194, y: F1 }, { type: 'ak', x: -500, z: -2196, y: F2 }, { kind: 'ammo', x: -526, z: -2200, y: F2 }, { type: 'k13', x: -466, z: -2214, y: F2 }, { kind: 'ammo', x: -448, z: -2248, y: F3 }, { kind: 'ammo', x: -350, z: -2242, y: F3 }, { type: 'ci789', x: -354, z: -2289, y: F3 }, { type: 'rpg', x: -398, z: -2289, y: F3 }, { kind: 'ammo', x: -388, z: -2292, y: F3 }, { kind: 'ammo', x: -406, z: -2262, y: F3 }];

  // ---- Seoul Plaza on the surface: two NK defence lines, nests around the lawn ----
  const fo = Fort(O, col), hy = (x, z) => height4(x, z);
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

  const lit = S.mesh(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp })); lit.name = 'station'; scene.add(lit);
  const out = O.mesh(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp })); out.name = 'plazaFort'; scene.add(out);
  const lamps = L.mesh(new THREE.MeshBasicMaterial({ vertexColors: true })); lamps.userData.outlineParameters = { visible: false }; scene.add(lamps);
  { const E = new VSoup(), pts = []; for (let i = 1; i < UNDER_PATH.length - 2; i++) { const [ax, az] = UNDER_PATH[i], [bx, bz] = UNDER_PATH[i + 1], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 13)); for (let k = 0; k < n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, u = UNDER.zones.find(q => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1); if (!u) continue; const y = Math.min(u.ceil ? u.ceil(x, z) : 1e9, u.floor(x, z) + 3.1) - 0.25; E.box(x - 0.22, x + 0.22, y, y + 0.1, z - 0.09, z + 0.09, 0xff3a22); pts.push(x, y - 0.05, z); } }   /* the only lights after the power cut */
    const g = new THREE.Group(), m = E.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); m.userData.outlineParameters = { visible: false }; g.add(m); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,90,60,.75)'); r.addColorStop(0.3, 'rgba(255,40,20,.22)'); r.addColorStop(1, 'rgba(255,0,0,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64);
    const o = new THREE.Points(q, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 3.4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); o.userData.outlineParameters = { visible: false }; g.add(o); scene.add(g); STATION.sos = g; g.visible = false; }
  STATION.floor = F1; STATION.deep = F3; STATION.h0 = hB;
  return STATION;
}
