// Destroyed buildings for the Seoul map, made from the Borodianka photogrammetry scan.
// The scan's facade was painted into toon colour bands (ruin_facade texture) and cut into a kit:
//   wall tiles along the length   Lend · L2 · Coll (collapsed middle + rubble) · R1 · R2 · Rend
//   slices up the height          bot (plinth + 2 floors) · f1..f6 (one floor each) · top (top floors + roof)
// Big slab-shaped OSM buildings are rebuilt from the 3D kit (length, depth and floor count fitted to the footprint);
// every other building gets flat walls textured with the same painted facade, stacked floor by floor to its height.
import * as THREE from 'three';
import { toonRamp } from './assets.js';

const S = 0.594;                 // scan units -> metres (one floor = 4.70 units = 2.79 m)
const X0 = -62, X1 = 60, Y0 = -0.9, Y1 = 52.6, GR = 0.2;
const FL = 4.70, F0 = 12.02, TOPY = 40.22, ROOF = 48.0;
const u = x => (x - X0) / (X1 - X0), v = y => (Y1 - y) / (Y1 - Y0);
const BOT_H = (F0 - GR) * S, FLOOR_H = FL * S, TOP_H = (ROOF - TOPY) * S;
const WINGS = { burnt: [-60, -35], clean: [21, 57] }, BOT_BURNT = [-44, -33];  // texture ranges with solid wall (no sky, no rubble heap)
const TILE_X = { Lend: [-59.3, -46], L2: [-46, -31], Coll: [-31, 19], R1: [19, 33], R2: [33, 46], Rend: [46, 56.8] };
const TILE_W = Object.fromEntries(Object.entries(TILE_X).map(([k, [a, b]]) => [k, b - a]));
const PIECE_Y = { bot: [-1.2, F0], top: [TOPY, ROOF] }; for (let k = 0; k < 6; k++) PIECE_Y['f' + (k + 1)] = [F0 + FL * k, F0 + FL * (k + 1)];
const TINTS = [0xffffff, 0xfff6ea, 0xfdeee8, 0xeef6f0, 0xecf0f8, 0xf8f2e4, 0xf2f2f2, 0xfff2dc];

export const RUIN = { kit: null, mat: null, ready: false };
export function setRuinKit(gltf) {
  const kit = {}; let tex = null;
  gltf.scene.traverse(o => { if (!o.isMesh) return; const [t, p] = o.name.split('_'); const pa = o.geometry.attributes.position, ta = o.geometry.attributes.uv, pos = new Float32Array(pa.count * 3), uv = new Float32Array(pa.count * 2);
    for (let k = 0; k < pa.count; k++) { pos[k * 3] = pa.getX(k); pos[k * 3 + 1] = pa.getY(k); pos[k * 3 + 2] = pa.getZ(k); uv[k * 2] = ta.getX(k); uv[k * 2 + 1] = ta.getY(k); }  // attributes are interleaved in the GLB
    (kit[t] = kit[t] || {})[p] = { pos, uv, idx: o.geometry.index.array }; tex = tex || o.material.map; });
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.needsUpdate = true;
  RUIN.kit = kit; RUIN.mat = new THREE.MeshToonMaterial({ map: tex, vertexColors: true, gradientMap: toonRamp }); RUIN.ready = true;
}

// textured, vertex-tinted triangle soup (indexed)
export class TSoup {
  constructor() { this.p = []; this.t = []; this.c = []; this.i = []; }
  vert(x, y, z, uu, vv, col) { this.p.push(x, y, z); this.t.push(uu, vv); this.c.push(col.r, col.g, col.b); return this.p.length / 3 - 1; }
  quad(a, b, c, d, ua, ub, va, vb, col) { // a,b bottom (left,right)  c,d top (right,left)
    const i0 = this.vert(a.x, a.y, a.z, ua, va, col), i1 = this.vert(b.x, b.y, b.z, ub, va, col), i2 = this.vert(c.x, c.y, c.z, ub, vb, col), i3 = this.vert(d.x, d.y, d.z, ua, vb, col);
    this.i.push(i0, i1, i2, i0, i2, i3); }
  geo() { if (!this.i.length) return null; const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.computeVertexNormals(); return g; }
}

// vertical band list for a wall of height h (metres above ground): [y0, y1, rawY0, rawY1]
function bands(h, R) {
  const out = [];
  if (h <= BOT_H + 0.6) { const r1 = GR + h / S; out.push([0, h, GR, r1]); return out; }
  out.push([0, BOT_H, GR, F0]);
  let floors = Math.max(0, Math.round((h - BOT_H - TOP_H) / FLOOR_H)); let y = BOT_H;
  if (h < BOT_H + TOP_H * 0.8) { floors = Math.max(1, Math.round((h - BOT_H) / FLOOR_H)); }
  let k = floors; while (k > 0) { const n = Math.min(6, k), s = Math.floor(R() * (7 - n)); out.push([y, y + n * FLOOR_H, F0 + s * FL, F0 + (s + n) * FL]); y += n * FLOOR_H; k -= n; }
  if (h >= BOT_H + TOP_H * 0.8) { out.push([y, y + TOP_H, TOPY, ROOF]); y += TOP_H; }
  return out;
}
export function wallHeight(h) { const R = () => 0.5; const b = bands(h, R); return b[b.length - 1][1]; }

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), tint = new THREE.Color();
function strip(T, ax, az, bx, bz, base, B, R, burn, cx, cz) { // one wall edge, split to fit the texture wings, stacked in bands; faces away from (cx,cz)
  const L = Math.hypot(bx - ax, bz - az); if (L < 0.3) return;
  if (-(bz - az) * ((ax + bx) / 2 - cx) + (bx - ax) * ((az + bz) / 2 - cz) < 0) { let t = ax; ax = bx; bx = t; t = az; az = bz; bz = t; } const lr = L / S; let done = 0;
  while (done < lr - 1e-3) {
    const burnt = R() < burn, wing = burnt ? WINGS.burnt : WINGS.clean; const span = Math.min(lr - done, burnt ? BOT_BURNT[1] - BOT_BURNT[0] : wing[1] - wing[0]); const ux = wing[0] + R() * (wing[1] - wing[0] - span), ub = burnt ? BOT_BURNT[0] + R() * (BOT_BURNT[1] - BOT_BURNT[0] - span) : ux;
    const t0 = done / lr, t1 = (done + span) / lr; const x0 = ax + (bx - ax) * t0, z0 = az + (bz - az) * t0, x1 = ax + (bx - ax) * t1, z1 = az + (bz - az) * t1;
    for (const [y0, y1, r0, r1] of B) { const uu = y0 === 0 ? ub : ux; _a.set(x0, base + y0 - (y0 === 0 ? 1.5 : 0), z0); _b.set(x1, _a.y, z1); _c.set(x1, base + y1, z1); _d.set(x0, base + y1, z0);
      T.quad(_a, _b, _c, _d, u(uu), u(uu + span), v(y0 === 0 ? r0 - 1.5 / S : r0), v(r1), tint); }
    done += span; }
}
// flat painted walls around any footprint
export function ruinWalls(T, P, base, h, R, burn, tintHex) {
  tint.setHex(tintHex); if (burn > 0.6) tint.multiplyScalar(0.88);
  const B = bands(h, R); const n = P.length / 2; let cx = 0, cz = 0; for (let i = 0; i < n; i++) { cx += P[i * 2] / n; cz += P[i * 2 + 1] / n; }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; strip(T, P[i * 2], P[i * 2 + 1], P[j * 2], P[j * 2 + 1], base, B, R, burn, cx, cz); }
  return B[B.length - 1][1];
}

// oriented bounding box of a footprint: centre, long axis angle, length, width, fill ratio
export function obb(P) {
  const n = P.length / 2; let A = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; A += P[i * 2] * P[j * 2 + 1] - P[j * 2] * P[i * 2 + 1]; } A = Math.abs(A) / 2;
  let best = null;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; const ang = Math.atan2(P[j * 2 + 1] - P[i * 2 + 1], P[j * 2] - P[i * 2]); const c = Math.cos(ang), s = Math.sin(ang);
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (let k = 0; k < n; k++) { const x = P[k * 2], z = P[k * 2 + 1]; const uu = x * c + z * s, vv = -x * s + z * c; u0 = Math.min(u0, uu); u1 = Math.max(u1, uu); v0 = Math.min(v0, vv); v1 = Math.max(v1, vv); }
    const area = (u1 - u0) * (v1 - v0); if (!best || area < best.area) { const um = (u0 + u1) / 2, vm = (v0 + v1) / 2; best = { area, ang, l: u1 - u0, w: v1 - v0, cx: um * c - vm * s, cz: um * s + vm * c }; } }
  if (best.w > best.l) { const t = best.l; best.l = best.w; best.w = t; best.ang += Math.PI / 2; }
  best.fill = A / best.area; return best;
}
export function kitFits(b) { if (!RUIN.ready || b.h < 10 || b.h > 48) return null; const o = obb(b.P); return o.l >= 20 && o.w >= 8 && o.w <= 26 && o.fill >= 0.78 ? o : null; }

// a building rebuilt from the 3D scan kit, fitted to its footprint box
export function ruinKit(T, o, base, h, R, tintHex, slab, dry = false) {
  const K = RUIN.kit; tint.setHex(tintHex);
  const floors = Math.max(4, Math.round((h - BOT_H - TOP_H) / FLOOR_H) + 4);  // incl. the 2 in "bot" and 2 in "top"
  // columns along the length
  const cols = ['Lend']; let tot = TILE_W.Lend + TILE_W.Rend; const coll = o.l >= 42 && R() < 0.5; if (coll) { cols.push('Coll'); tot += TILE_W.Coll; }
  const pool = R() < 0.5 ? ['L2', 'L2', 'R1'] : ['R1', 'R2', 'L2'];
  while ((tot + 13) * S <= o.l + 3) { const t = pool[Math.floor(R() * pool.length)]; if (coll && R() < 0.5) cols.splice(1, 0, t); else cols.push(t); tot += TILE_W[t]; }
  cols.push('Rend');
  const xs = o.l / (tot * S), zs = Math.min(1.8, Math.max(0.55, (o.w / 2) / 6.83));
  const c = Math.cos(o.ang), s = Math.sin(o.ang);
  const damaged = R() < 0.55; let x = 0; let minTop = 1e9, maxTop = 0; const gaps = [], endTop = [0, 0];
  for (const t of cols) {
    const w = TILE_W[t] * S; let lose = damaged && t !== 'Coll' && R() < 0.45 ? 1 + Math.floor(R() * Math.min(5, floors - 3)) : 0;
    const stack = [['bot', -(1.4) * S]]; let y = BOT_H;
    const mids = Math.max(0, floors - 4 - (lose ? lose - 2 : 0)); for (let k = 0; k < mids; k++) { stack.push(['f' + (1 + (k % 6)), y]); y += FLOOR_H; }
    if (!lose) { stack.push(['top', y]); y += TOP_H; }
    minTop = Math.min(minTop, y); maxTop = Math.max(maxTop, y); if (t === 'Lend') endTop[0] = y; if (t === 'Rend') endTop[1] = y; if (t === 'Coll') gaps.push([x + 4 * S * xs - o.l / 2, x + 44 * S * xs - o.l / 2]);
    if (!dry) for (const [pn, py] of stack) {
      const place = (lx, ly, lz, out) => { const X = (x + lx * xs) - o.l / 2, Z = lz * zs; out.set(o.cx + X * c - Z * s, base + py + ly, o.cz + X * s + Z * c); };
      if (t === 'Coll') { const g = K.Coll && K.Coll[pn]; if (g) addPiece(T, g, place); continue; }
      // regular wall tiles: the painted facade on a flat panel, front and (mirrored) back
      const [ra, rb] = TILE_X[t], [ya, yb] = PIECE_Y[pn], hh = (yb - ya) * S;
      for (const side of [1, -1]) { place(side > 0 ? 0 : w, 0, 6.83 * side, _a); place(side > 0 ? w : 0, 0, 6.83 * side, _b); place(side > 0 ? w : 0, hh, 6.83 * side, _c); place(side > 0 ? 0 : w, hh, 6.83 * side, _d);
        T.quad(_a, _b, _c, _d, u(side > 0 ? ra : rb), u(side > 0 ? rb : ra), v(ya), v(yb), tint); }
    }
    if (!dry && (lose || t !== 'Coll')) slab(x - o.l / 2, x + w * xs - o.l / 2, y, zs, !lose);   // broken-off floors: exposed slab on top
    x += w * xs;
  }
  if (!dry) { const hz = 6.83 * zs - 0.3; const P = (X, Z) => [o.cx + X * c - Z * s, o.cz + X * s + Z * c];
    const hL = Math.max(BOT_H, endTop[0] - 0.3), hR = Math.max(BOT_H, endTop[1] - 0.3);
    const [a1, a2] = P(-o.l / 2 + 0.15, hz), [b1, b2] = P(-o.l / 2 + 0.15, -hz); strip(T, a1, a2, b1, b2, base, bands(hL, R), R, 0.5, o.cx, o.cz);
    const [c1, c2] = P(o.l / 2 - 0.15, -hz), [d1, d2] = P(o.l / 2 - 0.15, hz); strip(T, c1, c2, d1, d2, base, bands(hR, R), R, 0.5, o.cx, o.cz); }
  return { top: minTop, maxTop, gaps, zs };
}
const _p = new THREE.Vector3();
function addPiece(T, g, place) {
  for (const mirror of [1, -1]) {
    const off = T.p.length / 3;
    for (let k = 0; k < g.pos.length; k += 3) { place(g.pos[k], g.pos[k + 1], g.pos[k + 2] * mirror, _p); T.p.push(_p.x, _p.y, _p.z); T.t.push(g.uv[k / 3 * 2], g.uv[k / 3 * 2 + 1]); T.c.push(tint.r, tint.g, tint.b); }
    for (let k = 0; k < g.idx.length; k += 3) { if (mirror > 0) T.i.push(off + g.idx[k], off + g.idx[k + 1], off + g.idx[k + 2]); else T.i.push(off + g.idx[k], off + g.idx[k + 2], off + g.idx[k + 1]); }
  }
}
export { TINTS, BOT_H, FLOOR_H, TOP_H };
