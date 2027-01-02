// Textured soup: many small faces with sixteen building materials (concrete, tiles, granite, brick …) in ONE draw call.
// The materials are small pictures painted here at the start and kept in one array texture, so nothing has to be downloaded and every picture repeats without seams.
import * as THREE from 'three';
import { toonRamp } from './assets.js';

export const MAT = { plain: 0, concrete: 1, tile: 2, granite: 3, alu: 4, wood: 5, plate: 6, brick: 7, slime: 8, ceil: 9, ballast: 10, glass: 11, rust: 12, cloth: 13, tactile: 14, stone: 15 };
const METRES = [2, 2.4, 1.2, 1.8, 1.5, 1.2, 0.8, 1.0, 2.2, 1.2, 1.5, 1.6, 1, 0.5, 0.6, 1.8];   // how much wall one picture covers
const N = 256; let TEX = null;

function paint() {
  const cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d', { willReadFrequently: true }); let s = 991; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647), g = v => `rgb(${v | 0},${v | 0},${v | 0})`, data = new Uint8Array(N * N * 4 * 16);
  const fill = v => { x.fillStyle = g(v); x.fillRect(0, 0, N, N); };
  // everything that is drawn near an edge comes in again at the other side
  const wrap = f => { for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { x.save(); x.translate(dx, dy); f(); x.restore(); } };
  const blots = (n, r, a, dark = true) => { for (let i = 0; i < n; i++) { const px = R() * N, py = R() * N, q = r * (0.4 + R()), k = a * (0.4 + R() * 0.6); wrap(() => { const q2 = x.createRadialGradient(px, py, 0, px, py, q); q2.addColorStop(0, dark ? `rgba(30,26,20,${k})` : `rgba(255,255,255,${k})`); q2.addColorStop(1, dark ? 'rgba(30,26,20,0)' : 'rgba(255,255,255,0)'); x.fillStyle = q2; x.fillRect(px - q, py - q, q * 2, q * 2); }); } };
  const grain = k => { const im = x.getImageData(0, 0, N, N), d = im.data; for (let i = 0; i < d.length; i += 4) { const v = (R() - 0.5) * k; d[i] += v; d[i + 1] += v; d[i + 2] += v; } x.putImageData(im, 0, 0); };
  const streaks = (n, a) => { for (let i = 0; i < n; i++) { const px = R() * N, w = 2 + R() * 9, k = a * R(); wrap(() => { x.fillStyle = `rgba(38,30,20,${k})`; x.fillRect(px, 0, w, N); }); } };
  const line = (x0, y0, w, h, c) => { x.fillStyle = c; x.fillRect(x0, y0, w, h); };
  const P = [
    () => { fill(205); blots(10, 60, 0.07); grain(12); },
    () => { fill(198); blots(16, 70, 0.16); blots(8, 50, 0.16, false); streaks(6, 0.1); line(0, 0, N, 3, 'rgba(40,38,34,.55)'); line(0, 3, N, 2, 'rgba(255,255,255,.25)'); line(0, 0, 3, N, 'rgba(40,38,34,.55)'); line(3, 0, 2, N, 'rgba(255,255,255,.25)'); for (const a of [64, 192]) for (const b of [64, 192]) { x.fillStyle = 'rgba(45,42,38,.75)'; x.beginPath(); x.arc(a, b, 5, 0, 7); x.fill(); } grain(20); },
    () => { fill(120); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 208 + R() * 18; line(i * 64 + 2, j * 64 + 2, 61, 61, g(v)); line(i * 64 + 2, j * 64 + 2, 61, 3, 'rgba(255,255,255,.35)'); line(i * 64 + 2, j * 64 + 59, 61, 4, 'rgba(60,54,44,.28)'); } blots(7, 60, 0.2); streaks(7, 0.13); grain(8); },
    () => { fill(128); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const a = Math.round(i * N / 3), b = Math.round(j * N / 3); line(a + 1, b + 1, 83, 83, g(188 + R() * 22)); } for (let i = 0; i < 2600; i++) line(R() * N, R() * N, 1 + R() * 2, 1 + R() * 2, R() < 0.5 ? 'rgba(40,40,42,.3)' : 'rgba(255,255,255,.3)'); blots(9, 60, 0.14); },
    () => { fill(206); for (let i = 0; i < 420; i++) line(0, R() * N, N, 1, R() < 0.5 ? 'rgba(255,255,255,.1)' : 'rgba(30,34,40,.07)'); line(0, 0, N, 3, 'rgba(22,24,28,.75)'); line(0, 3, N, 2, 'rgba(255,255,255,.5)'); line(0, 0, 3, N, 'rgba(22,24,28,.7)'); line(3, 0, 1, N, 'rgba(255,255,255,.4)'); for (const a of [14, 242]) for (const b of [14, 242]) { x.fillStyle = 'rgba(40,42,46,.6)'; x.beginPath(); x.arc(a, b, 3, 0, 7); x.fill(); } },
    () => { fill(66); for (let i = 0; i < 8; i++) { const v = 176 + R() * 50; line(i * 32 + 3, 0, 25, N, g(v)); line(i * 32 + 3, 0, 3, N, 'rgba(255,255,255,.25)'); line(i * 32 + 24, 0, 4, N, 'rgba(0,0,0,.22)'); for (let k = 0; k < 8; k++) line(i * 32 + 5 + R() * 19, 0, 1, N, 'rgba(50,30,10,.2)'); } },
    () => { fill(178); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.save(); x.translate(i * 32 + 16, j * 32 + 16); x.rotate((i + j) % 2 ? 0.78 : -0.78); line(-10, -2.5, 20, 5, g(226)); line(-10, 2, 20, 1.6, 'rgba(0,0,0,.4)'); x.restore(); } blots(7, 50, 0.25); grain(14); },
    () => { fill(96); for (let j = 0; j < 8; j++) for (let i = 0; i < 5; i++) { const off = j % 2 ? 32 : 0, v = 150 + R() * 70, h = R() * 12; x.fillStyle = `rgb(${v + h | 0},${v | 0},${v - h | 0})`; const a = i * 64 - off + 2; x.fillRect(a, j * 32 + 2, 60, 28); line(a, j * 32 + 2, 60, 3, 'rgba(255,255,255,.2)'); line(a, j * 32 + 26, 60, 4, 'rgba(0,0,0,.25)'); } blots(9, 60, 0.26); streaks(5, 0.16); grain(18); },
    () => { fill(165); blots(26, 60, 0.3); streaks(16, 0.25); blots(10, 34, 0.14, false); for (let i = 0; i < 60; i++) { const px = R() * N, py = R() * N; wrap(() => { x.fillStyle = 'rgba(30,36,18,.25)'; x.beginPath(); x.ellipse(px, py, 3 + R() * 10, 2 + R() * 5, R() * 3, 0, 7); x.fill(); }); } grain(26); },
    () => { fill(212); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { for (let a = 0; a < 15; a++) for (let b = 0; b < 15; b++) line(i * 128 + 10 + a * 7.6, j * 128 + 10 + b * 7.6, 2.6, 2.6, 'rgba(30,30,32,.4)'); } for (const a of [0, 128]) { line(a, 0, 3, N, 'rgba(30,30,32,.7)'); line(0, a, N, 3, 'rgba(30,30,32,.7)'); line(a + 3, 0, 1, N, 'rgba(255,255,255,.6)'); } blots(5, 60, 0.2); },
    () => { fill(80); for (let i = 0; i < 620; i++) { const px = R() * N, py = R() * N, r = 4 + R() * 8, v = 110 + R() * 120, a = R() * 3; wrap(() => { x.fillStyle = g(v * 0.5); x.beginPath(); x.ellipse(px + 1, py + 2, r, r * 0.75, a, 0, 7); x.fill(); x.fillStyle = g(v); x.beginPath(); x.ellipse(px, py, r, r * 0.7, a, 0, 7); x.fill(); }); } },
    () => { const q = x.createLinearGradient(0, 0, 0, N); q.addColorStop(0, '#dfe7ee'); q.addColorStop(0.45, '#a9b6c2'); q.addColorStop(0.5, '#7c8894'); q.addColorStop(1, '#c6d0d8'); x.fillStyle = q; x.fillRect(0, 0, N, N); for (let i = 0; i < 4; i++) { x.save(); x.globalAlpha = 0.16; x.fillStyle = '#fff'; x.translate(R() * N, 0); x.rotate(0.45); x.fillRect(0, -N, 12 + R() * 34, N * 3); x.restore(); } line(0, 0, N, 5, 'rgba(18,20,24,.9)'); line(0, 0, 5, N, 'rgba(18,20,24,.9)'); },
    () => { fill(196); for (let i = 0; i < 34; i++) { const px = R() * N, py = R() * N, r = 6 + R() * 28; wrap(() => { const q = x.createRadialGradient(px, py, 0, px, py, r); q.addColorStop(0, 'rgba(120,62,26,.5)'); q.addColorStop(1, 'rgba(120,62,26,0)'); x.fillStyle = q; x.fillRect(px - r, py - r, r * 2, r * 2); }); } streaks(6, 0.12); grain(20); },
    () => { fill(190); for (let i = 0; i < 64; i++) { line(0, i * 4, N, 1, 'rgba(40,30,16,.24)'); line(i * 4, 0, 1, N, 'rgba(40,30,16,.18)'); } blots(9, 50, 0.2); grain(22); },
    () => { fill(196); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const a = i * 64 + 32, b = j * 64 + 32; x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.arc(a + 2, b + 3, 19, 0, 7); x.fill(); x.fillStyle = g(228); x.beginPath(); x.arc(a, b, 18, 0, 7); x.fill(); } line(0, 0, N, 3, 'rgba(0,0,0,.4)'); line(0, 0, 3, N, 'rgba(0,0,0,.4)'); blots(7, 50, 0.24); },
    () => { fill(120); for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) { const off = j % 2 ? 64 : 0, v = 190 + R() * 26; for (const w of [0, -N]) { line(i * 128 - off + 2 + w, j * 64 + 2, 125, 61, g(v)); line(i * 128 - off + 2 + w, j * 64 + 2, 125, 2, 'rgba(255,255,255,.4)'); } } for (let i = 0; i < 2200; i++) line(R() * N, R() * N, 1.5, 1.5, R() < 0.5 ? 'rgba(70,58,44,.22)' : 'rgba(255,255,255,.22)'); streaks(5, 0.08); blots(6, 60, 0.1); },
  ];
  P.forEach((f, i) => { f(); data.set(x.getImageData(0, 0, N, N).data, i * N * N * 4); });
  const t = new THREE.DataArrayTexture(data, N, N, 16); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
// `where` keeps the dry inside apart from what snow may fall on (winter.js marks materials, not meshes)
const mats = {};
export function texMat(where = 'dry') {
  if (mats[where]) return mats[where]; if (!TEX) TEX = paint();
  const m = mats[where] = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp }); m.userData.outlineParameters = { visible: false };
  m.onBeforeCompile = s => { s.uniforms.tA = { value: TEX }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 tuv; varying vec3 vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT = tuv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray tA; varying vec3 vT;').replace('#include <color_fragment>', '#include <color_fragment>\n{ vec3 tx = texture( tA, vT ).rgb; diffuseColor.rgb *= tx * tx * 1.62; }'); };
  m.customProgramCacheKey = () => 'texsoup'; return m;
}

const cols = new Map(), colOf = h => { if (h.isColor) return h; let c = cols.get(h); if (!c) cols.set(h, c = new THREE.Color(h)); return c; };
const V = (x, y, z) => new THREE.Vector3(x, y, z), _n = V(), _a = V(), _b = V();
export class TexSoup {
  constructor(auto) { this.p = []; this.n = []; this.c = []; this.t = []; this.auto = auto || {}; this.f = null; this.cell = 0; this.shade = null; this.lay = null; }
  // work in the axes of a building: x along its front, z out of its front
  frame(cx, cz, yaw) { this.f = cx === undefined ? null : { cx, cz, c: Math.cos(yaw), s: Math.sin(yaw) }; return this; }
  vert(p, n, col, u, v, l) {
    let r = col.r, g = col.g, b = col.b; if (this.shade) { const k = this.shade(p, n); r *= k[0]; g *= k[1]; b *= k[2]; }
    const f = this.f; if (f) { this.p.push(f.cx + p.x * f.c + p.z * f.s, p.y, f.cz - p.x * f.s + p.z * f.c); this.n.push(n.x * f.c + n.z * f.s, n.y, -n.x * f.s + n.z * f.c); } else { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); }
    this.c.push(r, g, b); this.t.push(u, v, l);
  }
  layer(hex, l) { return l ?? this.lay ?? (hex.isColor ? 0 : this.auto[hex] ?? 0); }
  // where a point of a flat face lies on the picture
  uv(p, n, l) { const k = 1 / METRES[l]; if (Math.abs(n.y) > 0.72) return [p.x * k, p.z * k]; const h = Math.hypot(n.x, n.z) || 1; return [(p.x * n.z - p.z * n.x) / h * k, p.y * k]; }
  tri(a, b, c, hex, l) { const col = colOf(hex), n = _a.subVectors(b, a).cross(_b.subVectors(c, a)).normalize().clone(); l = this.layer(hex, l); for (const p of [a, b, c]) { const [u, v] = this.uv(p, n, l); this.vert(p, n, col, u, v, l); } }
  quad(a, b, c, d, hex, l) {
    const col = colOf(hex), n = _a.subVectors(b, a).cross(_b.subVectors(c, a)).normalize().clone(); if (!(n.lengthSq() > 0.5)) { _a.subVectors(c, a).cross(_b.subVectors(d, a)).normalize(); n.copy(_a); } l = this.layer(hex, l);
    const q = this.cell, nu = q ? Math.max(1, Math.ceil(Math.max(a.distanceTo(b), d.distanceTo(c)) / q)) : 1, nv = q ? Math.max(1, Math.ceil(Math.max(b.distanceTo(c), a.distanceTo(d)) / q)) : 1;
    const at = (i, j) => { const u = i / nu, v = j / nv; return V(0, 0, 0).addScaledVector(a, (1 - u) * (1 - v)).addScaledVector(b, u * (1 - v)).addScaledVector(c, u * v).addScaledVector(d, (1 - u) * v); };
    const put = p => { const [u, v] = this.uv(p, n, l); this.vert(p, n, col, u, v, l); };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const A = at(i, j), B = at(i + 1, j), C = at(i + 1, j + 1), D = at(i, j + 1); put(A); put(B); put(C); put(A); put(C); put(D); }
  }
  box(x0, x1, y0, y1, z0, z1, hex, l, skip = '') {   // skip: faces nobody can see, out of t b n s e w
    const q = (k, a, b, c, d) => { if (!skip.includes(k)) this.quad(a, b, c, d, hex, l); };
    q('t', V(x0, y1, z0), V(x0, y1, z1), V(x1, y1, z1), V(x1, y1, z0)); q('b', V(x0, y0, z0), V(x1, y0, z0), V(x1, y0, z1), V(x0, y0, z1));
    q('s', V(x0, y0, z1), V(x1, y0, z1), V(x1, y1, z1), V(x0, y1, z1)); q('n', V(x1, y0, z0), V(x0, y0, z0), V(x0, y1, z0), V(x1, y1, z0));
    q('e', V(x1, y0, z1), V(x1, y0, z0), V(x1, y1, z0), V(x1, y1, z1)); q('w', V(x0, y0, z0), V(x0, y0, z1), V(x0, y1, z1), V(x0, y1, z0));
  }
  rbox(cx, cy, cz, sx, sy, sz, rx, ry, rz, hex, l) {
    const m = new THREE.Matrix4().compose(V(cx, cy, cz), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz));
    const P = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].map(([x, y, z]) => V(x / 2, y / 2, z / 2).applyMatrix4(m));
    for (const [a, b, c, d] of [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [3, 7, 6, 2], [0, 4, 7, 3], [1, 2, 6, 5]]) this.quad(P[a], P[b], P[c], P[d], hex, l);
  }
  // a beam between two points
  beam(a, b, w, h, hex, l) { const d = _n.subVectors(b, a), L = d.length(), ry = Math.atan2(d.x, d.z), rx = -Math.asin(Math.max(-1, Math.min(1, d.y / (L || 1)))); const m = new THREE.Matrix4().compose(V((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')), V(w, h, L));
    const P = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].map(([x, y, z]) => V(x / 2, y / 2, z / 2).applyMatrix4(m)); for (const [p, q, r, s] of [[0, 1, 5, 4], [3, 7, 6, 2], [0, 4, 7, 3], [1, 2, 6, 5], [0, 3, 2, 1], [4, 5, 6, 7]]) this.quad(P[p], P[q], P[r], P[s], hex, l); }
  // round things keep smooth normals: rings of points joined one after the other
  rings(R, hex, l, closeA, closeB) {   // R: [{ p: [Vector3…], n: [Vector3…] }]
    const col = colOf(hex); l = this.layer(hex, l); const k = 1 / METRES[l], m = R[0].p.length; let v0 = 0;
    for (let i = 1; i < R.length; i++) { const A = R[i - 1], B = R[i], v1 = v0 + A.c.distanceTo(B.c) * k; for (let j = 0; j < m; j++) { const q = (j + 1) % m, u0 = j / m * A.w * k, u1 = (j + 1) / m * A.w * k; this.vert(A.p[j], A.n[j], col, u0, v0, l); this.vert(A.p[q], A.n[q], col, u1, v0, l); this.vert(B.p[q], B.n[q], col, u1, v1, l); this.vert(A.p[j], A.n[j], col, u0, v0, l); this.vert(B.p[q], B.n[q], col, u1, v1, l); this.vert(B.p[j], B.n[j], col, u0, v1, l); } v0 = v1; }
    const cap = (Q, flip) => { for (let j = 1; j < m - 1; j++) flip ? this.tri(Q.p[0], Q.p[j + 1], Q.p[j], hex, l) : this.tri(Q.p[0], Q.p[j], Q.p[j + 1], hex, l); }; if (closeA) cap(R[0], true); if (closeB) cap(R[R.length - 1], false);
  }
  // a tube through points; r may be a number or a function of the place along it (0…1)
  tube(P, r, seg, hex, l, caps = false) {
    const R = [], up = V(0, 1, 0), side = V(), n2 = V(), T = V(); let prev = null;
    for (let i = 0; i < P.length; i++) { T.subVectors(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)]).normalize(); if (!prev) { side.crossVectors(Math.abs(T.y) > 0.95 ? V(1, 0, 0) : up, T).normalize(); } else side.copy(prev).addScaledVector(T, -prev.dot(T)).normalize(); prev = side.clone(); n2.crossVectors(T, side);
      const q = typeof r === 'function' ? r(i / (P.length - 1)) : r, o = { p: [], n: [], c: P[i], w: Math.PI * 2 * q }; for (let j = 0; j < seg; j++) { const a = j / seg * Math.PI * 2, n = V(0, 0, 0).addScaledVector(side, Math.cos(a)).addScaledVector(n2, Math.sin(a)); o.n.push(n); o.p.push(P[i].clone().addScaledVector(n, q)); } R.push(o); }
    this.rings(R, hex, l, caps, caps);
  }
  cyl(a, b, r, seg, hex, l, caps = true) { this.tube([a, b], r, seg, hex, l, caps); }
  // a turned piece: profile [[radius, height]…] round the axis `ax` at `c`
  lathe(c, ax, prof, seg, hex, l) {
    const z = ax.clone().normalize(), x = V().crossVectors(Math.abs(z.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0), z).normalize(), y = V().crossVectors(z, x), dir = j => { const a = j / seg * Math.PI * 2; return V(0, 0, 0).addScaledVector(x, Math.cos(a)).addScaledVector(y, Math.sin(a)); };
    for (let i = 1; i < prof.length; i++) { const [r0, h0] = prof[i - 1], [r1, h1] = prof[i], dr = r1 - r0, dh = h1 - h0, q = Math.hypot(dr, dh) || 1, R = [[r0, h0], [r1, h1]].map(([r, h]) => { const o = { p: [], n: [], c: c.clone().addScaledVector(z, h), w: Math.PI * 2 * Math.max(r0, r1) }; for (let j = 0; j < seg; j++) { const d = dir(j); o.p.push(o.c.clone().addScaledVector(d, r)); o.n.push(d.multiplyScalar(dh / q).addScaledVector(z, -dr / q)); } return o; }); this.rings(R, hex, l); }
  }
  get tris() { return this.p.length / 9; }
  mesh(mat = texMat()) {
    const g = new THREE.BufferGeometry(), n = this.p.length / 3, N8 = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) N8[i * 4 + k] = Math.round(this.n[i * 3 + k] * 127);
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N8, 4, true)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('tuv', new THREE.Float32BufferAttribute(this.t, 3)); g.computeBoundingSphere(); this.p = []; this.n = []; this.c = []; this.t = []; return new THREE.Mesh(g, mat);
  }
}

// signs: many small painted boards in one picture and one draw call
export class Signs {
  constructor(w = 2048, h = 1024) { this.cv = document.createElement('canvas'); this.cv.width = w; this.cv.height = h; this.x = this.cv.getContext('2d'); this.W = w; this.H = h; this.cx = this.cy = this.row = 0; this.p = []; this.t = []; this.f = null; }
  frame(cx, cz, yaw) { this.f = cx === undefined ? null : { cx, cz, c: Math.cos(yaw), s: Math.sin(yaw) }; return this; }
  paint(w, h, draw) { if (this.cx + w > this.W) { this.cx = 0; this.cy += this.row + 2; this.row = 0; } const r = [this.cx, this.cy, w, h], x = this.x; x.save(); x.beginPath(); x.rect(...r); x.clip(); x.translate(this.cx, this.cy); draw(x, w, h); x.restore(); this.cx += w + 2; this.row = Math.max(this.row, h); return r; }
  // a board: centre, size, and the way it looks (yaw 0 = towards +z); tilt lays it back
  put(r, c, w, h, yaw = 0, tilt = 0) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-tilt, yaw, 0, 'YXZ')), P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const v = V(a * w / 2, b * h / 2, 0).applyQuaternion(q).add(c), f = this.f; return f ? V(f.cx + v.x * f.c + v.z * f.s, v.y, f.cz - v.x * f.s + v.z * f.c) : v; }), U = [[r[0], r[1] + r[3]], [r[0] + r[2], r[1] + r[3]], [r[0] + r[2], r[1]], [r[0], r[1]]].map(([a, b]) => [a / this.W, 1 - b / this.H]);
    for (const i of [0, 1, 2, 0, 2, 3]) { this.p.push(P[i].x, P[i].y, P[i].z); this.t.push(...U[i]); }
  }
  mesh(lit = false) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2)); if (lit) g.computeVertexNormals(); const t = new THREE.CanvasTexture(this.cv), cv = this.cv; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.onUpdate = () => { t.onUpdate = null; setTimeout(() => { cv.width = cv.height = 1; }, 0); };   /* the graphics card has its own copy now: about 10 MB less for each big picture */
    const m = new THREE.Mesh(g, lit ? new THREE.MeshToonMaterial({ map: t, gradientMap: toonRamp, transparent: true, alphaTest: 0.4 }) : new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.4 })); m.userData.outlineParameters = { visible: false }; return m; }
}
export const FONT = (s, b = 800) => `${b} ${s}px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif`;
// plain writing on a colour
export const words = (bg, fg, lines, edge) => (x, w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); if (edge) { x.strokeStyle = edge; x.lineWidth = Math.max(3, h * 0.05); x.strokeRect(x.lineWidth / 2, x.lineWidth / 2, w - x.lineWidth, h - x.lineWidth); } x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; for (const [t, y, s, b] of lines) { x.font = FONT(s * h, b); let k = x.measureText(t).width; x.save(); x.translate(w / 2, y * h); if (k > w * 0.94) x.scale(w * 0.94 / k, 1); x.fillText(t, 0, 0); x.restore(); } };
