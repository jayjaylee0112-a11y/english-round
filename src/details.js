// Seoul set dressing around the play area: Han River & bridges, Cheonggyecheon with "Spring", Deoksugung (Daehanmun),
// old Seoul Station, Namsan cable car, road gantry signs, far-off Lotte World Tower and 63 Building.
import * as THREE from 'three';
import { toonRamp } from './assets.js';
import { height4 } from './world4.js';
import { ROUTE4, ZIPS4 } from './route4.js';
import { SHOP, SignSoup, stall } from './shops.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
class VS { // vertex-coloured soup
  constructor() { this.p = []; this.c = []; this.n = []; }
  tri(a, b, c, col) { const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize(); for (const v of [a, b, c]) { this.p.push(v.x, v.y, v.z); this.c.push(col.r, col.g, col.b); this.n.push(n.x, n.y, n.z); } }
  quad(a, b, c, d, hex) { const col = hex.isColor ? hex : new THREE.Color(hex); this.tri(a, b, c, col); this.tri(a, c, d, col); }
  box(cx, cy, cz, sx, sy, sz, hex, ry = 0) { const c = Math.cos(ry), s = Math.sin(ry); const P = (x, y, z) => V(cx + x * c + z * s, cy + y, cz - x * s + z * c); const x = sx / 2, z = sz / 2;
    const a = P(-x, 0, -z), b = P(x, 0, -z), cc = P(x, 0, z), d = P(-x, 0, z), a2 = P(-x, sy, -z), b2 = P(x, sy, -z), c2 = P(x, sy, z), d2 = P(-x, sy, z);
    this.quad(a2, d2, c2, b2, hex); this.quad(d, cc, c2, d2, hex); this.quad(b, a, a2, b2, hex); this.quad(cc, b, b2, c2, hex); this.quad(a, d, d2, a2, hex); }
  geo(g, m, hex) { g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(m); const col = new THREE.Color(hex); const p = g.attributes.position.array; g.computeVertexNormals(); const n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) { this.p.push(p[i], p[i + 1], p[i + 2]); this.n.push(n[i], n[i + 1], n[i + 2]); this.c.push(col.r, col.g, col.b); } }
  mesh(mat) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return new THREE.Mesh(g, mat); }
}
const M = (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ry), V(sx, sy, sz));
const FONT = (s, b = 800) => `${b} ${s}px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif`;
function tex(w, h, bg, draw) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, w, h); draw(x, w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

// buildings the hand-made landmarks replace
export const DETAIL_SKIP = [[-640, -452, -2410, -2195], [-890, -812, -1552, -1512], [40, 70, -1705, -1675]];
export function detailSkip(b) { return DETAIL_SKIP.some(r => b.cx > r[0] && b.cx < r[1] && b.cz > r[2] && b.cz < r[3]); }

// hanok roof: hip roof with upturned corners (stretched cone + flared skirt)
function hanokRoof(S, cx, y, cz, sx, sz, h, hex = 0x3a3c40, ry = 0) {
  const g = new THREE.CylinderGeometry(0.5, 0.5 * Math.SQRT2 * 1.06, 1, 4, 1); g.rotateY(Math.PI / 4); S.geo(g, M(cx, y + h / 2, cz, ry, sx, h, sz), hex);
  const r = new THREE.CylinderGeometry(0.5 * Math.SQRT2 * 1.06, 0.5 * Math.SQRT2 * 1.18, 1, 4, 1); r.rotateY(Math.PI / 4); S.geo(r, M(cx, y - 0.15, cz, ry, sx, 0.35, sz), hex);
  S.box(cx, y + h - 0.1, cz, sx * 0.62, 0.5, 0.6, 0x2d2f33, ry);
}
function hanokHall(S, cx, gy, cz, w, d, colH, ry, opts = {}) { // stone base, red columns, painted beam band, tiled roof (1 or 2 tiers)
  const c = Math.cos(ry), s = Math.sin(ry), at = (x, z) => [cx + x * c + z * s, cz - x * s + z * c];
  S.box(cx, gy - 0.5, cz, w + 2.4, 1.6 + (opts.base || 0), d + 2.4, 0xb8b2a4, ry); const fy = gy + 1.1 + (opts.base || 0);
  const nx = Math.max(2, Math.round(w / 3.2)), nz = Math.max(2, Math.round(d / 3.2));
  for (let i = 0; i <= nx; i++) for (const zz of [-d / 2, d / 2]) { const [x, z] = at(-w / 2 + i * w / nx, zz); S.box(x, fy, z, 0.45, colH, 0.45, 0xa3352a); }
  for (let j = 1; j < nz; j++) for (const xx of [-w / 2, w / 2]) { const [x, z] = at(xx, -d / 2 + j * d / nz); S.box(x, fy, z, 0.45, colH, 0.45, 0xa3352a); }
  S.box(cx, fy + 0.2, cz, w - 0.4, colH - 0.6, d - 0.4, 0x9a5a3e, ry);                 // doors/lattice walls
  S.box(cx, fy + colH, cz, w + 0.5, 0.9, d + 0.5, 0x2f7d63, ry);                        // dancheong beam band
  S.box(cx, fy + colH + 0.35, cz, w + 0.6, 0.18, d + 0.6, 0xc24a3a, ry);
  hanokRoof(S, cx, fy + colH + 0.9, cz, w + 5, d + 5, opts.roofH || 3.2, 0x3a3c40, ry);
  if (opts.twoTier) { S.box(cx, fy + colH + 2.4, cz, w * 0.7, 2.0, d * 0.62, 0x9a5a3e, ry); S.box(cx, fy + colH + 4.3, cz, w * 0.72, 0.7, d * 0.64, 0x2f7d63, ry); hanokRoof(S, cx, fy + colH + 5.0, cz, w * 0.7 + 4, d * 0.62 + 4, 3.0, 0x3a3c40, ry); }
}

// the cables: t 0 (start) … 1 (landing), measured along the line
let ZP = null;
function zipPts() { if (!ZP) ZP = ZIPS4.map(z => { const P = z.pts.map(([x, y, h]) => new THREE.Vector3(x, height4(x, y) + h, y)), S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + P[i].distanceTo(P[i - 1])); return { P, S, len: S[S.length - 1] }; }); return ZP; }
export const zipLen = k => zipPts()[k].len;
export function zipAt(k, t, out = new THREE.Vector3()) { const { P, S, len } = zipPts()[k], s = Math.max(0, Math.min(1, t)) * len; let i = 1; while (i < P.length - 1 && S[i] < s) i++; return out.lerpVectors(P[i - 1], P[i], (s - S[i - 1]) / (S[i] - S[i - 1])); }
export function buildDetails(scene, colliders) {
  const S = new VS(), L = new VS(); const col = (x0, y0, z0, x1, y1, z1) => colliders.push(new THREE.Box3(V(x0, y0, z0), V(x1, y1, z1)));
  const out = { update: null, far: [] };

  // ---------- Han River, riverside park, expressway and three bridges (south of the map) ----------
  { const bank = [[-5200, 40], [-3000, 380], [-2000, 520], [-1000, 480], [0, 420], [1000, 220], [2000, -240], [3200, -700], [4600, -900]]; const W = 1000;
    const water = new VS(), park = new VS(); const at = (k, off) => { const [x, z] = bank[k]; const [px, pz] = bank[Math.max(0, k - 1)], [nx, nz] = bank[Math.min(bank.length - 1, k + 1)]; const dx = nx - px, dz = nz - pz, l = Math.hypot(dx, dz); return V(x - dz / l * off, 5.35, z + dx / l * off); };
    for (let k = 0; k < bank.length - 1; k++) { const a = at(k, 0), b = at(k + 1, 0), c = at(k + 1, W), d = at(k, W); water.quad(a, d, c, b, 0x3d6f98);
      const p1 = at(k, -60), p2 = at(k + 1, -60); p1.y = p2.y = 5.4; const a1 = a.clone().setY(5.42), b1 = b.clone().setY(5.42); park.quad(p1, a1, b1, p2, 0x5d8a46);
      const r1 = at(k, -38), r2 = at(k + 1, -38), r3 = at(k + 1, -18), r4 = at(k, -18); for (const v of [r1, r2, r3, r4]) v.y = 5.5; park.quad(r1, r4, r3, r2, 0x3e3f43);
      const s1 = at(k, W + 18), s2 = at(k + 1, W + 18), s3 = at(k + 1, W + 70), s4 = at(k, W + 70); const sc1 = at(k, W).setY(5.42), sc2 = at(k + 1, W).setY(5.42); for (const v of [s1, s2, s3, s4]) v.y = 5.4; park.quad(sc1, s4, s3, sc2, 0x5d8a46); }
    const wm = water.mesh(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp, emissive: 0x0b1a2a })); wm.userData.outlineParameters = { visible: false }; scene.add(wm);
    const pm = park.mesh(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp })); pm.userData.outlineParameters = { visible: false }; scene.add(pm);
    const bridge = (x, kind) => { let zN = 0; for (let k = 0; k < bank.length - 1; k++) if (x >= bank[k][0] && x <= bank[k + 1][0]) { const t = (x - bank[k][0]) / (bank[k + 1][0] - bank[k][0]); zN = bank[k][1] + (bank[k + 1][1] - bank[k][1]) * t; }
      const z0 = zN - 90, z1 = zN + W + 90, y = 17; S.box(x, y, (z0 + z1) / 2, 26, 1.6, z1 - z0, 0x8d8f92); S.box(x, y + 1.6, (z0 + z1) / 2, 26.4, 0.9, z1 - z0, 0xb9bbbd);
      for (let z = zN + 40; z < zN + W; z += 90) S.box(x, 5, z, 8, y - 5, 5, 0x9a9c9e);
      if (kind) for (let z = zN + 40; z < zN + W - 60; z += 90) for (const sx of [-12, 12]) for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI, b = (k + 1) / 8 * Math.PI; const ya = y + 2.5 + Math.sin(a) * 16, yb = y + 2.5 + Math.sin(b) * 16, za = z + 45 - Math.cos(a) * 45, zb = z + 45 - Math.cos(b) * 45;
        const g = new THREE.BoxGeometry(1.1, 1.1, Math.hypot(zb - za, yb - ya)); const m = new THREE.Matrix4().compose(V(x + sx, (ya + yb) / 2, (za + zb) / 2), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.atan2(yb - ya, zb - za), 0, 0)), V(1, 1, 1)); S.geo(g, m, kind); } };
    bridge(-2030, 0x7d8f9e); bridge(-177, 0x3b6fc0); bridge(1236, 0xb0b4b8); }

  // ---------- Cheonggyecheon and "Spring" (just past the north edge) ----------
  { const pts = [[-318, -2668], [-150, -2680], [88, -2693], [400, -2672], [706, -2652], [1100, -2640]];
    for (let k = 0; k < pts.length - 1; k++) { const [ax, az] = pts[k], [bx, bz] = pts[k + 1]; const l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l;
      const q = (o, y, t) => { const x = (t ? bx : ax) + nx * o, z = (t ? bz : az) + nz * o; return V(x, Math.max(5.2, height4(x, z)) + (y - 5.2), z); };
      S.quad(q(-5, 5.36, 0), q(5, 5.36, 0), q(5, 5.36, 1), q(-5, 5.36, 1), 0x4a86a8); for (const s of [-1, 1]) { S.quad(q(s * 5, 5.36, 0), q(s * 9, 5.42, 0), q(s * 9, 5.42, 1), q(s * 5, 5.36, 1), 0xa9a397); S.quad(q(s * 9, 5.42, 0), q(s * 9.6, 6.4, 0), q(s * 9.6, 6.4, 1), q(s * 9, 5.42, 1), 0x8a8478); }
      for (let t = 0.2; t < 1; t += 0.3) { const x = ax + (bx - ax) * t, z = az + (bz - az) * t; S.box(x, Math.max(5.2, height4(x, z)) + 0.05, z, 1.4, 0.35, 1.0, 0xc8c2b5); } }
    const py = Math.max(5.2, height4(-318, -2656)) + 0.12; S.box(-318, py - 0.2, -2655, 46, 0.4, 30, 0xb3ada0);   // plaza paving
    // Spring: a 20 m red-and-blue shell spiral (Claes Oldenburg)
    const helix = (r0, r1, turns, h) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 60 }, (_, i) => { const t = i / 59; const a = t * turns * Math.PI * 2; const r = r0 + (r1 - r0) * t; return V(Math.cos(a) * r, t * h, Math.sin(a) * r); })), 120, 0.55, 8, false);
    S.geo(helix(4.2, 0.6, 3.2, 20), M(-318, py + 0.6, -2656), 0xc0392b); S.geo(helix(3.6, 0.5, 3.2, 19), M(-318, py + 0.6, -2656, 0.5), 0x2e5fa8);
    S.box(-318, py, -2656, 10, 0.6, 10, 0x7a746a); }

  // ---------- Deoksugung: Daehanmun gate, palace wall, Junghwajeon ----------
  { const gy = height4(-447, -2300); const wy = (x, z) => height4(x, z);
    const wallSeg = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, y = wy(mx, mz) - 0.5; S.box(mx, y, mz, 0.9, 3.6, l, 0xc9b38a, ry); S.box(mx, y + 3.6, mz, 1.6, 0.5, l + 0.6, 0x3a3c40, ry); col(Math.min(x0, x1) - 0.6, y, Math.min(z0, z1) - 0.6, Math.max(x0, x1) + 0.6, y + 4, Math.max(z0, z1) + 0.6); };
    wallSeg(-452, -2405, -452, -2308); wallSeg(-452, -2292, -452, -2195); wallSeg(-452, -2195, -640, -2195); wallSeg(-640, -2405, -452, -2405);
    hanokHall(S, -447, gy, -2300, 11, 5.5, 4.2, Math.PI / 2, { roofH: 2.8 });          // Daehanmun (3 bays, faces east)
    const sign = tex(512, 160, '#203a5c', (x, w, h) => { x.strokeStyle = '#d8b04a'; x.lineWidth = 10; x.strokeRect(8, 8, w - 16, h - 16); x.fillStyle = '#f0e6c8'; x.font = FONT(96, 700); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('大漢門', w / 2, h / 2 + 4); });
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.0), new THREE.MeshBasicMaterial({ map: sign })); sm.position.set(-443.9, gy + 6.0, -2300); sm.rotation.y = Math.PI / 2; scene.add(sm);
    hanokHall(S, -560, height4(-560, -2300), -2300, 24, 14, 6.0, Math.PI / 2, { twoTier: true, base: 1.4 });   // Junghwajeon
    for (let k = -4; k <= 4; k++) S.box(-540, height4(-540, -2300 + k * 3) - 0.2, -2300 + k * 3, 0.4, 0.9, 0.4, 0xb8b2a4);   // rank stones
    hanokHall(S, -520, height4(-520, -2240), -2240, 12, 7, 4, 0, {}); hanokHall(S, -600, height4(-600, -2350), -2350, 14, 7, 4, Math.PI / 2, {});
    // Seokjojeon: the western-style stone hall
    { const x = -610, z = -2240, y = height4(x, z); S.box(x, y - 0.5, z, 44, 3.2, 22, 0xd9d4c6); S.box(x, y + 2.7, z, 42, 11, 20, 0xe8e2d2); for (let k = 0; k < 12; k++) S.box(x - 19 + k * 3.45, y + 2.7, z + 10.4, 1.1, 11, 1.1, 0xf3efe4); S.box(x, y + 13.7, z, 44, 1.4, 22, 0xcfc8b6); S.box(x, y + 15.1, z + 9, 14, 3, 2, 0xcfc8b6); col(x - 22, y, z - 11, x + 22, y + 15, z + 11); }
    col(-453, gy, -2303, -441, gy + 8, -2297.5); col(-453, gy, -2302.5, -441, gy + 8, -2297); }

  // ---------- old Seoul Station (1925): red brick, green copper dome ----------
  { const x = -851, z = -1532, y = height4(x, z), red = 0xa04a34, stone = 0xe7dfcf;
    S.box(x, y - 0.5, z, 70, 14, 24, red); S.box(x, y + 13.5, z, 71, 1.2, 25, stone); S.box(x, y + 4, z, 70.4, 0.8, 24.4, stone);
    for (let k = 0; k < 14; k++) for (const yy of [1.2, 6.5]) S.box(x - 32 + k * 4.9, y + yy, z + 12.1, 1.8, 3.6, 0.3, 0x2a2f36);
    S.box(x, y - 0.5, z + 3, 18, 18, 22, red); S.box(x, y + 17, z + 3, 19, 1.2, 23, stone);
    S.geo(new THREE.CylinderGeometry(6.2, 6.6, 3.2, 20), M(x, y + 19.6, z + 3), stone); S.geo(new THREE.SphereGeometry(6.2, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2), M(x, y + 21.2, z + 3), 0x5e8a73);
    S.geo(new THREE.CylinderGeometry(0.6, 1.2, 3, 8), M(x, y + 27.2, z + 3), 0x5e8a73);
    for (const sx of [-30, 30]) { S.geo(new THREE.CylinderGeometry(2, 2, 4, 8), M(x + sx, y + 15.5, z + 11), stone); S.geo(new THREE.ConeGeometry(2.3, 3.6, 8), M(x + sx, y + 19.3, z + 11), 0x5e8a73); }
    S.box(x, y, z + 14.5, 14, 6, 3, stone); for (let k = 0; k < 3; k++) S.box(x - 4.2 + k * 4.2, y, z + 16.1, 2.6, 4.8, 0.3, 0x2a2f36);
    const clock = tex(256, 256, '#f3efe4', (c, w, h) => { c.strokeStyle = '#222'; c.lineWidth = 10; c.beginPath(); c.arc(128, 128, 112, 0, 7); c.stroke(); for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; c.beginPath(); c.moveTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92); c.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108); c.stroke(); } c.lineWidth = 9; c.beginPath(); c.moveTo(128, 128); c.lineTo(128, 52); c.moveTo(128, 128); c.lineTo(178, 150); c.stroke(); });
    const cm = new THREE.Mesh(new THREE.CircleGeometry(2.3, 24), new THREE.MeshBasicMaterial({ map: clock })); cm.position.set(x, y + 14.5, z + 14.15); scene.add(cm);
    col(x - 35, y, z - 12, x + 35, y + 14, z + 12); col(x - 9, y, z + 12, x + 9, y + 18, z + 16.5); }

  // ---------- Namsan cable car ----------
  { const A = V(55, 0, -1690), B = V(300, 0, -1360); A.y = height4(A.x, A.z); B.y = height4(B.x, B.z);
    for (const [p, w] of [[A, 0], [B, 1]]) { S.box(p.x, p.y - 0.5, p.z, 14, 9, 12, w ? 0x9ea3a8 : 0xd8d2c4); S.box(p.x, p.y + 8.5, p.z, 16, 0.8, 14, 0x6a6e74); S.box(p.x, p.y + 9.3, p.z, 6, 3, 6, 0x6a6e74); }
    const ta = A.clone().setY(A.y + 11), tb = B.clone().setY(B.y + 11); const dir = tb.clone().sub(ta); const len = dir.length(), ry = Math.atan2(dir.x, dir.z);
    for (const off of [-1.6, 1.6]) { const ox = Math.cos(ry) * off, oz = -Math.sin(ry) * off; const g = new THREE.CylinderGeometry(0.06, 0.06, len, 4); const m = new THREE.Matrix4().compose(ta.clone().add(tb).multiplyScalar(0.5).add(V(ox, 0, oz)), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()), V(1, 1, 1)); S.geo(g, m, 0x222222); }
    for (const t of [0.33, 0.66]) { const p = ta.clone().lerp(tb, t); S.box(p.x, height4(p.x, p.z) - 0.5, p.z, 1.2, p.y - height4(p.x, p.z) + 2.2, 1.2, 0x7d8288); S.box(p.x, p.y + 1.2, p.z, 1, 0.6, 5, 0x7d8288, ry + Math.PI / 2); }
    const cabins = []; const cabG = new THREE.Group(); const cabMat = new THREE.MeshToonMaterial({ color: 0xd2492e, gradientMap: toonRamp }), winMat = new THREE.MeshToonMaterial({ color: 0x24313d, gradientMap: toonRamp });
    for (let k = 0; k < 2; k++) { const c = new THREE.Group(); const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 3.6), cabMat); body.position.y = -3.2; c.add(body); const win = new THREE.Mesh(new THREE.BoxGeometry(2.66, 0.9, 3.66), winMat); win.position.y = -2.9; c.add(win);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.2, 0.15), winMat); arm.position.y = -1.0; c.add(arm); c.rotation.y = ry; cabG.add(c); cabins.push({ c, t: k * 0.5, side: k ? 1.6 : -1.6 }); }
    scene.add(cabG);
    out.update = dt => { for (const k of cabins) { k.t = (k.t + dt * 0.012) % 2; const u = k.t < 1 ? k.t : 2 - k.t; const p = ta.clone().lerp(tb, u); p.y -= Math.sin(u * Math.PI) * 6; k.c.position.set(p.x + Math.cos(ry) * k.side, p.y, p.z - Math.sin(ry) * k.side); } };
  }

  // ---------- the two rides: cable cars up Namsan and down to Sejong-daero ----------
  out.rides = zipPts().map(({ P }, k) => { const C = new VS(), red = k ? 0x1d5fa8 : 0xd2492e, dk = 0x24313d; /* floor, waist-high sides, posts, roof, arm: the windows are open, so you can shoot out */
    C.box(0, -3.1, 0, 2.9, 0.1, 4, 0x6a6e74); for (const s of [-1, 1]) { C.box(s * 1.42, -3.1, 0, 0.07, 0.95, 4, red); C.box(0, -3.1, s * 1.97, 2.9, 0.95, 0.07, red); C.box(s * 1.42, -2.16, 0, 0.1, 0.06, 4, 0xe9e4d8); C.box(0, -2.16, s * 1.97, 2.9, 0.06, 0.1, 0xe9e4d8); for (const q of [-1, 1]) C.box(s * 1.4, -2.15, q * 1.95, 0.11, 1.35, 0.11, dk); }
    C.box(0, -0.82, 0, 3.05, 0.16, 4.15, 0xe9e4d8); C.box(0, -0.66, 0, 2.2, 0.1, 3, red); C.box(0, -0.58, 0, 0.16, 0.62, 0.5, dk); C.box(0, 0, 0, 0.2, 0.14, 1.5, dk);
    const m = C.mesh(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp })); m.rotation.y = Math.atan2(P[1].x - P[0].x, P[1].z - P[0].z); m.position.copy(P[0]); m.name = 'car' + k; m.userData.home = { p: P[0].clone(), ry: m.rotation.y }; scene.add(m); return m; });
  // the car you ride; otherwise it waits at its station
  out.carry = (k, at, ry) => out.rides.forEach((m, i) => { const h = m.userData.home; if (i === k) { m.position.copy(at); m.rotation.y = ry; } else if (m.position.x !== h.p.x) { m.position.copy(h.p); m.rotation.y = h.ry; } });
  zipPts().forEach(({ P }, k) => {
    for (let i = 1; i < P.length; i++) { const d = P[i].clone().sub(P[i - 1]), len = d.length(); S.geo(new THREE.CylinderGeometry(0.03, 0.03, len, 4), new THREE.Matrix4().compose(P[i].clone().add(P[i - 1]).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1)), 0x1c1c1e); }
    P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], ry = Math.atan2(b.x - a.x, b.z - a.z), gy = height4(p.x, p.z), h = p.y - gy, w = 2 + h * 0.03, t = 0.38 + h * 0.008;   // a portal frame at every support
      for (const o of [-w, w]) { const x = p.x + Math.cos(ry) * o, z = p.z - Math.sin(ry) * o; S.box(x, gy - 1.5, z, t, h + 2.3, t, 0xc4281e); if (h > 20) colliders.push(new THREE.Box3(V(x - t, gy - 1, z - t), V(x + t, gy + h, z + t))); }
      S.box(p.x, p.y + 0.35, p.z, w * 2 + 1, 0.45, 0.45, 0xe9e4d8, ry); if (h > 20) for (let y = 9; y < h - 4; y += 11) S.box(p.x, gy + y, p.z, w * 2, 0.22, 0.22, 0x8f959c, ry); });
    const a = P[0], ry = Math.atan2(P[1].x - a.x, P[1].z - a.z), ga = height4(a.x, a.z); S.box(a.x, ga, a.z, 6, 0.25, 5, 0x7a5534, ry);
    const t = tex(1024, 256, k ? '#1d5fa8' : '#c4281e', (c, w) => { c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = FONT(76); c.fillText(k ? '도심 케이블카  CABLE CAR' : '남산 케이블카  CABLE CAR', w / 2, 92); c.font = FONT(46, 700); c.fillText(k ? '→ 세종대로 Sejong-daero · Z 키로 탑승' : '↑ N서울타워 Seoul Tower · Z 키로 탑승', w / 2, 190); });
    for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5), new THREE.MeshBasicMaterial({ map: t })); m.position.set(a.x - Math.sin(ry) * 0.3 * s, ga + 4.95, a.z - Math.cos(ry) * 0.3 * s); m.rotation.y = ry + (s > 0 ? Math.PI : 0); m.userData.outlineParameters = { visible: false }; scene.add(m); } });

  // ---------- N Seoul Tower plaza: love-lock fence and souvenir stalls ----------
  { let sd = 77; const Rn = () => ((sd = (sd * 16807) % 2147483647) / 2147483647); const LK = [0xd23a2a, 0xffc83a, 0x2f6fc0, 0x3a9a55, 0xe85a9a, 0xe9e4d8, 0xd98a1a]; const cx = 549, cz = -1292;
    for (let k = 0; k < 22; k++) { if (k > 7 && k < 11) continue; const a = k / 22 * Math.PI * 2, r = 27, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, y = height4(x, z), ry = -a + Math.PI / 2; S.box(x, y, z, 0.1, 1.5, 0.1, 0x5d6168, ry); S.box(x, y + 1.35, z, 7.4, 0.08, 0.08, 0x5d6168, ry); S.box(x, y + 0.5, z, 7.4, 0.06, 0.06, 0x5d6168, ry);
      for (let q = 0; q < 34; q++) { const o = (Rn() - 0.5) * 7, h = 0.45 + Rn() * 0.85; S.box(x + Math.cos(ry) * o, y + h, z - Math.sin(ry) * o, 0.16, 0.2, 0.14, LK[(Rn() * 7) | 0], ry); } }
    if (SHOP.ready) { const G = new SignSoup(), Q = { quad: (a, b, c, d, colr, n) => { const e = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)); n && e.dot(n) < 0 ? S.quad(d, c, b, a, colr) : S.quad(a, b, c, d, colr); } }; const rect = (x, z, hw, hd, ux, uz, y0, y1) => new THREE.Box3(V(x - 1.6, y0, z - 1.6), V(x + 1.6, y1, z + 1.6));
      for (const [x, z, a] of [[524, -1284, 0.3], [530, -1276, 0.8], [522, -1297, 0]]) stall(Q, G, x, height4(x, z), z, -Math.sin(a), Math.cos(a), Rn, colliders, rect); const m = G.mesh(); if (m) scene.add(m); } }

  // ---------- blue direction gantries over the route ----------
  const gantries = [[[-190, -560], ['↑ 숭례문 Sungnyemun', '← 이태원 Itaewon', '서울역 Seoul Sta. →']], [[60, -820], ['↑ 남산 Namsan', 'N서울타워 N Seoul Tower']], [[-520, -1730], ['↑ 숭례문 Sungnyemun', '남대문시장 Namdaemun Mkt →']], [[-480, -2040], ['↑ 시청 City Hall', '← 서대문 Seodaemun', '명동 Myeong-dong →']]];
  for (const [[gx, gz], lines] of gantries) { let bi = 0, bd = 1e9; ROUTE4.forEach(([x, z], i) => { const d = Math.hypot(x - gx, z - gz); if (d < bd) { bd = d; bi = i; } });
    const [ax, az] = ROUTE4[Math.min(ROUTE4.length - 1, bi + 1)], [bx, bz] = ROUTE4[Math.max(0, bi - 1)]; const ry = Math.atan2(bx - ax, bz - az); const [x, z] = ROUTE4[bi]; const y = height4(x, z); const c = Math.cos(ry), s = Math.sin(ry);
    for (const o of [-10, 10]) S.box(x + c * o, y, z - s * o, 0.6, 7.6, 0.6, 0x8a8e93); S.box(x, y + 7.2, z, 21, 0.5, 0.5, 0x8a8e93, ry);
    const t = tex(1024, 320, '#1f4fa3', (x2, w, h) => { x2.strokeStyle = '#fff'; x2.lineWidth = 8; x2.strokeRect(10, 10, w - 20, h - 20); x2.fillStyle = '#fff'; x2.textBaseline = 'middle'; x2.textAlign = 'center'; lines.forEach((l, i) => { x2.font = FONT(i ? 56 : 74); x2.fillText(l, w / 2, 70 + i * (h - 100) / Math.max(1, lines.length - 1) * (lines.length > 1 ? 1 : 0)); }); });
    for (const side of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.8), new THREE.MeshBasicMaterial({ map: t })); m.position.set(x - s * 0.05 * side, y + 5.6, z - c * 0.05 * side); m.rotation.y = ry + (side > 0 ? 0 : Math.PI); m.userData.outlineParameters = { visible: false }; scene.add(m); } }

  // ---------- skyline beyond the map: Lotte World Tower (east) and the golden 63 Building (west, Yeouido) ----------
  { const F = new VS(); const lw = (x, z) => { for (let k = 0; k < 12; k++) { const t0 = k / 12, t1 = (k + 1) / 12, r0 = 30 * (1 - t0 * 0.75), r1 = 30 * (1 - t1 * 0.75); F.geo(new THREE.CylinderGeometry(r1, r0, 555 / 12, 4, 1), M(x, 5 + 555 * t0 + 555 / 24, z, Math.PI / 4), k % 3 ? 0xc6ccd3 : 0xa8b2bc); } F.geo(new THREE.ConeGeometry(4, 40, 4), M(x, 580, z), 0xdde3e8); };
    lw(4300, 300);
    F.geo(new THREE.BoxGeometry(50, 250, 34), M(-3900, 130, 600), 0xd9a63a); F.geo(new THREE.BoxGeometry(30, 20, 20), M(-3900, 265, 600), 0xc9962a);
    const fm = F.mesh(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp })); fm.userData.outlineParameters = { visible: false }; fm.name = 'skyline'; scene.add(fm); out.far.push(fm); }

  const mesh = S.mesh(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp })); mesh.name = 'details'; scene.add(mesh);
  return out;
}
