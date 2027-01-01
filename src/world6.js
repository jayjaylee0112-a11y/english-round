// Map 6 "인천 탈환": the west half of Incheon International Airport at about 1/4.5 of its real size, with the four real runways, the real coast of
// Yongyu island (Masian beach) and an aircraft carrier offshore. +z is the runway axis (real heading 145°), +x points to the airport expressway.
import { join } from './join.js';
import * as THREE from 'three';
import { toonRamp } from './assets.js';
import { rectPoly } from './world.js';
import { VSoup, Fort } from './station.js';
import { snowOn } from './winter.js';
import { ISLAND } from './geo_icn.js';
import { DECK0, DECK, ISLE } from './geo_cv.js';
import { decorate6 } from './deco6.js';
import { streetIncheon } from './street.js';
import { taegukTex } from './heli.js';

export const BOUNDS6 = { minX: -1480, maxX: 960, minZ: -430, maxZ: 330 };
export const GY = 3.2;                                   // airport ground level
export const CV = { x0: -1329, x1: -1251, z0: -125, z1: 205, y: 16, lift: [-1251, -1219, 24, 62] };   // carrier: flight deck and the deck-edge lift
export const LZ = { x: -764, z: -62 };                   // where the hovercraft stops on Masian beach
// ASSAULT 1, index 0 = the core in Terminal 1 … last = the beach (soldiers of the North walk it forwards, you backwards)
export const ROUTE6 = [[0, 3], [2, -20], [0, -40], [-46, -66], [-108, -86], [-180, -82], [-234, -80], [-282, -76], [-325, -74], [-372, -70], [-402, -70], [-452, -78], [-498, -104], [-540, -128], [-572, -112], [-612, -76], [-658, -62], [-700, -62], [-740, -62], [-768, -62]];
export const CPS6 = [[-1290, 40, '항공모함'], [-752, -62, '마시안 해변 (상륙)'], [-655, -62, '해안 마을'], [-452, -78, '공항 외곽 철책'], [-282, -76, '활주로'], [-108, -86, '계류장'], [0, -34, '제1여객터미널 (Main Base)']];
// ASSAULT 3: the expressway, from where the helicopter puts you down to the kerb of the terminal
export const ROUTE6B = [[0, 3], [0, 22], [20, 44], [90, 55.5], [170, 55.5], [260, 55.5], [350, 55.5], [440, 55.5], [530, 55.5], [620, 55.5], [700, 55.5], [752, 55.5]];
export const CPS6B = [[752, 55.5, '공항고속도로 (착륙)'], [560, 55.5, '고속도로 검문소'], [330, 55.5, '고속도로 진입로'], [120, 55.5, '터미널 앞 도로'], [0, 34, '제1여객터미널 (Main Base)']];
export const FACT6 = [{ team: 'enemy', x: 0, z: 3, ri: 0, main: true, name: 'Main Base (제1여객터미널)' }, { team: 'enemy', x: -560, z: -178, ri: 13, name: '해안 레이더 기지' }, { team: 'ally', x: -790, z: -62, ri: ROUTE6.length - 1, name: '상륙 지점' }];
export const HELI6 = [[-1318, -20, 16.4], [-1300, -26, 56], [-1120, 30, 62], [-900, -10, 52], [-740, -60, 44], [-600, 20, 58], [-420, 120, 62], [-120, 190, 60], [260, 190, 60], [600, 150, 50], [742, 84, 26], [752, 58, 3.4]];   // flight of the transport helicopter (x, z, height)
export const HELIPADS6 = [[-1318, 40, 0], [-742, 36, -1.57], [-452, -46, -1.57], [-205, -112, -1.57], [-60, -118, 3.14], [640, 112, 1.57], [210, 108, 1.57]];   // the one you can fly comes down at the nearest of these
export const NK_TANKS6 = [[-430, -110], [-296, -20], [-196, -132], [-60, -140], [70, 74], [424, 64], [206, 65]];
export const STEAL6 = [596, 58];                         // the T-90 the crew of ASSAULT 3 takes over
export const RUNWAYS6 = [-325, -234, 221, 315];

// ---------- ground: island mask → distance to the shore → height, stored in a grid ----------
const G = 6, GX0 = -1700, GZ0 = -880, NX = 484, NZ = 252; let H = null;
const sm = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
function build() {
  const mask = new Uint8Array(NX * NZ);
  for (const P of ISLAND) for (let j = 0; j < NZ; j++) { const z = GZ0 + j * G, X = []; for (let a = 0, b = P.length - 2; a < P.length; b = a, a += 2) if ((P[a + 1] > z) !== (P[b + 1] > z)) X.push((P[b] - P[a]) * (z - P[a + 1]) / (P[b + 1] - P[a + 1]) + P[a]);
    X.sort((a, b) => a - b); for (let k = 0; k + 1 < X.length; k += 2) for (let i = Math.max(0, Math.ceil((X[k] - GX0) / G)); i < NX && GX0 + i * G <= X[k + 1]; i++) mask[j * NX + i] = 1; }
  const dist = inside => { const D = new Float32Array(NX * NZ); for (let i = 0; i < D.length; i++) D[i] = !!mask[i] === inside ? 1e6 : 0; const at = (i, j) => i < 0 || j < 0 || i >= NX || j >= NZ ? 1e6 : D[j * NX + i];
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i; D[k] = Math.min(D[k], at(i - 1, j) + G, at(i, j - 1) + G, at(i - 1, j - 1) + G * 1.414, at(i + 1, j - 1) + G * 1.414); }
    for (let j = NZ - 1; j >= 0; j--) for (let i = NX - 1; i >= 0; i--) { const k = j * NX + i; D[k] = Math.min(D[k], at(i + 1, j) + G, at(i, j + 1) + G, at(i + 1, j + 1) + G * 1.414, at(i - 1, j + 1) + G * 1.414); } return D; };
  const In = dist(true), Out = dist(false); H = new Float32Array(NX * NZ);
  const hill = (x, z, cx, cz, h, r, flat) => { const d = Math.hypot(x - cx, z - cz); return h * sm(1 - (d - flat) / (r - flat)); };
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i, x = GX0 + i * G, z = GZ0 + j * G; let h;
    if (!mask[k]) h = -0.1 - Math.min(6, Out[k] * 0.045); else { const beach = x < -600 && z > -300 && z < 180; h = Math.min(GY, In[k] * (beach ? 0.05 : 0.35));
      const w = sm((-x - 398) / 40);   // everything east of the airport fence is dead flat
      h += w * sm(In[k] / 90) * (0.35 * Math.sin(x * 0.045) * Math.sin(z * 0.05) + 0.25 * Math.sin(x * 0.09 + z * 0.07)); if (beach) h += 1.1 * Math.exp(-(((In[k] - 78) / 9) ** 2));
      h += w * (hill(x, z, -560, -182, 9, 74, 24) + hill(x, z, -600, -400, 62, 210, 10) + hill(x, z, -560, 210, 34, 150, 8)); }
    H[k] = h; }
}
const CVC = [-1290, 40];
export function onDeck(x, z) { const L = CV.lift; if (x >= L[0] - 0.6 && x < L[1] && z > L[2] && z < L[3]) return true; const r = DECK[Math.round((z - CVC[1] - DECK0) / 2)]; return !!r && x > CVC[0] + r[0] && x < CVC[0] + r[1]; }
export function height6(x, z) {
  if (x < -1200 && onDeck(x, z)) return CV.y; if (!H) build();
  const fx = Math.max(0, Math.min(NX - 1.001, (x - GX0) / G)), fz = Math.max(0, Math.min(NZ - 1.001, (z - GZ0) / G)), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * NX + i;
  return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + NX] * (1 - u) + H[k + NX + 1] * u) * v;
}
// deep water stops anybody on foot
export const wet = (x, z) => height6(x, z) < -0.75;

// ---------- drawing helpers ----------
const CELL = 150;
class Cells { // one piece per 150 m square, hidden when it is beyond the haze; all pieces of one material are drawn together (join.js)
  constructor() { this.m = new Map(); this.list = []; }
  at(x, z) { const k = Math.floor(x / CELL) + ',' + Math.floor(z / CELL); let s = this.m.get(k); if (!s) this.m.set(k, s = new VSoup()); return s; }
  finish(scene, mat, name) { const L = []; for (const s of this.m.values()) if (s.p.length) { const g = s.mesh(mat).geometry; g.computeBoundingSphere(); L.push(g); } if (L.length) this.list.push(...join(scene, L, mat, name)); this.m.clear(); }
  update(p, far) { for (const o of this.list) { const c = o.userData.at; o.visible = Math.hypot(c.center.x - p.x, c.center.z - p.z) - c.radius < far; } }
}
const FONT = (s, b = 800) => `${b} ${s}px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif`;
function sign(scene, list, text, sub, x, y, z, ry, w, h, bg, fg = '#fff', lit = false) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.max(64, Math.round(512 * h / w)); const g = cv.getContext('2d'), W = 512, HH = cv.height; g.fillStyle = bg; g.fillRect(0, 0, W, HH); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let s = HH * (sub ? 0.46 : 0.62); g.font = FONT(s); while (g.measureText(text).width > W * 0.92 && s > 12) { s -= 2; g.font = FONT(s); } g.fillText(text, W / 2, HH * (sub ? 0.36 : 0.53)); if (sub) { let q = HH * 0.24; g.font = FONT(q, 600); while (g.measureText(sub).width > W * 0.92 && q > 9) { q -= 1; g.font = FONT(q, 600); } g.fillText(sub, W / 2, HH * 0.75); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit ? new THREE.MeshBasicMaterial({ map: t }) : new THREE.MeshToonMaterial({ map: t, gradientMap: toonRamp }));
  m.position.set(x, y, z); m.rotation.y = ry; m.userData.outlineParameters = { visible: false }; m.geometry.computeBoundingSphere(); scene.add(m); list.push(m); return m;
}

export function buildIncheon(scene, colliders, cvGltf, airGltf) {
  const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp }), flatM = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp }), landM = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp });
  const C = new Cells(), F = new Cells(), N = new Cells(), signs = [], shipM = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp, side: THREE.DoubleSide });
  { const at = C.at.bind(C); C.at = (x, z) => x < -1030 ? N.at(x, z) : at(x, z); }   // ships: swept clean, hardly any snow
  const col = (x0, x1, y0, y1, z0, z1, poly) => { const b = new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)); if (poly) b.poly = poly; colliders.push(b); return b; };
  const deco = (x0, x1, y0, y1, z0, z1, hex) => C.at((x0 + x1) / 2, (z0 + z1) / 2).box(x0, x1, y0, y1, z0, z1, hex);
  const box = (x0, x1, y0, y1, z0, z1, hex) => { deco(x0, x1, y0, y1, z0, z1, hex); col(x0, x1, y0, y1, z0, z1); };
  const rb = (x, y, z, sx, sy, sz, ry, hex, rx = 0, rz = 0) => C.at(x, z).rbox(x, y, z, sx, sy, sz, rx, ry, rz, hex);
  const rcol = (x, z, hx, hz, ry, y0, y1) => { const P = rectPoly(x, z, hx, hz, ry), xs = [P[0], P[2], P[4], P[6]], zs = [P[1], P[3], P[5], P[7]]; col(Math.min(...xs), Math.max(...xs), y0, y1, Math.min(...zs), Math.max(...zs), P); };
  // flat paint on the airport ground, in slices so that every square of the map keeps its own piece
  const paint = (x0, x1, z0, z1, hex, y = 0.05) => { for (let x = x0; x < x1; x += 75) for (let z = z0; z < z1; z += 75) { const a = Math.min(x1, x + 75), b = Math.min(z1, z + 75), c = new THREE.Color(hex), V = (p, q) => new THREE.Vector3(p, GY + y, q); F.at((x + a) / 2, (z + b) / 2).quad(V(x, z), V(x, b), V(a, b), V(a, z), c); } };
  const fort = (x, z) => Fort(C.at(x, z), col), hy = height6;
  let sd = 4711; const R = () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296);

  // ---------- land and sea ----------
  { const S = 12, X0 = -1010, X1 = 1130, Z0 = -780, Z1 = 580, nx = Math.round((X1 - X0) / S), nz = Math.round((Z1 - Z0) / S), g = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, nx, nz); g.rotateX(-Math.PI / 2); g.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
    const P = g.attributes.position, K = new Float32Array(P.count * 3), c = new THREE.Color(), t = new THREE.Color();
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), h = height6(x, z); P.setY(i, h); const n = Math.sin(x * 0.07) * Math.sin(z * 0.09) * 0.5 + 0.5;
      if (h < 0.5) c.setHex(0x8f7f62); else if (x < -600 && h < 3.4) c.setHex(0xcdb98c).lerp(t.setHex(0xb9a273), n); else if (h > 7) c.setHex(0x5b6f3f).lerp(t.setHex(0x44592f), n); else c.setHex(0x7d8453).lerp(t.setHex(0x8f8656), n); K.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(K, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, landM); m.userData.outlineParameters = { visible: false }; scene.add(m); }
  const sea = (() => { const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.fillStyle = '#3d5a68'; g.fillRect(0, 0, N, N);
    for (let i = 0; i < 150; i++) { const x = Math.random() * N, y = Math.random() * N, l = 14 + Math.random() * 46; g.strokeStyle = Math.random() < 0.5 ? 'rgba(150,185,195,.35)' : 'rgba(22,44,56,.4)'; g.lineWidth = 1 + Math.random() * 3; for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + l / 2, y + oy - 4, x + ox + l, y + oy); g.stroke(); } }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(130, 110); t.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4200, 3400), new THREE.MeshLambertMaterial({ map: t })); m.rotation.x = -Math.PI / 2; m.position.set(-500, 0, -50); m.userData.outlineParameters = { visible: false }; scene.add(m); return m; })();

  // ---------- the carrier ----------
  let lift; const ship = [];
  { const y = CV.y, L = CV.lift, geo = g => { let q; g.scene.traverse(o => { if (o.isMesh) q = o.geometry; }); q = q.index ? q.toNonIndexed() : q; q.computeVertexNormals(); q.computeBoundingSphere(); return q; };
    const hull = new THREE.Mesh(geo(cvGltf), shipM); hull.position.set(CVC[0], y + 0.08, CVC[1]); hull.name = 'icnShip'; scene.add(hull); ship.push(hull);
    { const s = new VSoup(); s.box(L[0], L[1], y - 1.1, y, L[2], L[3], 0x4f555a); s.box(L[0] + 0.5, L[1], y, y + 0.02, L[2] + 0.2, L[2] + 0.7, 0xf0c63a); s.box(L[0] + 0.5, L[1], y, y + 0.02, L[3] - 0.7, L[3] - 0.2, 0xf0c63a); lift = s.mesh(shipM); scene.add(lift); }
    for (const [z, a, b] of ISLE) col(CVC[0] + a, CVC[0] + b, y, y + (z > 80 ? 7 : 22), CVC[1] + z, CVC[1] + z + 4);
    // deck paint: angled landing area, catapults, wires, number, safety lines
    const W = 0xe8e6de, line = (ax, az, bx, bz, w, hex = W, up = 0.13) => { const a = Math.atan2(bx - ax, bz - az), l = Math.hypot(bx - ax, bz - az); C.at((ax + bx) / 2, (az + bz) / 2).rbox((ax + bx) / 2, y + up, (az + bz) / 2, w, 0.05, l, 0, a, 0, hex); };
    line(-1286, 196, -1325, 4, 0.7); line(-1270, 196, -1309, 4, 0.7); for (let k = 0; k < 9; k++) { const t = k / 9, q = t + 0.055; line(-1278 - 39 * t, 194 - 190 * t, -1278 - 39 * q, 194 - 190 * q, 0.8, 0xf0c63a); }
    line(-1298, -10, -1298, -112, 0.5, 0x2a2d30); line(-1282, -10, -1282, -112, 0.5, 0x2a2d30); for (const x of [-1298, -1282]) line(x, -14, x, -10, 2.4, 0xc9a13a); for (const k of [146, 154, 162, 170]) line(-1312, k - 4, -1268, k + 6, 0.16, 0x1f2225); line(-1268, 24, -1268, 78, 0.4, 0xc23a34); line(-1252, 22, -1252, 64, 0.5, 0xf0c63a);
    for (const [hx, hz] of [[-1318, -20]]) { for (let k = 0; k < 20; k++) { const a = k / 20 * 6.283, b = (k + 0.7) / 20 * 6.283; line(hx + Math.cos(a) * 7, hz + Math.sin(a) * 7, hx + Math.cos(b) * 7, hz + Math.sin(b) * 7, 0.4); } line(hx - 1.6, hz - 2.2, hx - 1.6, hz + 2.2, 0.6); line(hx + 1.6, hz - 2.2, hx + 1.6, hz + 2.2, 0.6); line(hx - 1.6, hz, hx + 1.6, hz, 0.6); }
    sign(scene, signs, '16', '', -1290, y + 0.16, -96, 0, 18, 13, '#474c50', '#e8e6de').rotation.set(-Math.PI / 2, 0, 0); sign(scene, signs, 'ROK · US 연합 기동함대', 'COMBINED TASK FORCE', -1266.7, y + 6, 104, -Math.PI / 2, 17, 3.4, '#7b858c', '#f3f1e8');
    // parked aircraft from the same model, drawn as instances
    const PARK = { harrier: [[-1321, 78, -1.9], [-1321, 92, -1.9], [-1321, 106, -1.9], [-1321, 120, -1.9], [-1258, -44, 1.2]], f16: [[-1262, 4, 1.35], [-1262, -14, 1.35], [-1262, -30, 1.35], [-1266, 158, 2.4], [-1312, 146, -2.2]], e2: [[-1316, 180, -2.6]] };
    for (const n of airGltf.scene.children) { const list = PARK[n.name]; if (!list) continue; const g = n.geometry.index ? n.geometry.toNonIndexed() : n.geometry; g.computeVertexNormals(); const im = new THREE.InstancedMesh(g, shipM, list.length), m = new THREE.Matrix4(); im.name = 'icnShip'; list.forEach(([x, z, a], i) => { m.makeRotationY(a); m.setPosition(x, y + 0.1, z); im.setMatrixAt(i, m); rcol(x, z, 1.4, n.name === 'e2' ? 7.5 : 6.5, a, y + 0.6, y + 3.2); }); im.computeBoundingSphere(); scene.add(im); ship.push(im); }
    for (const [x, z] of [[-1304, 62], [-1272, 72], [-1272, 6]]) { box(x - 1, x + 1, y + 0.3, y + 1.3, z - 1.8, z + 1.8, 0xd8b52e); deco(x - 0.8, x + 0.8, y + 1.3, y + 2, z - 1.6, z - 0.2, 0x2b3238); } Fort(C.at(-1290, 40), col).crates(-1300, 72, y, 4); Fort(C.at(-1290, 40), col).crates(-1259, 70, y, 6);
    // national flag on the island mast
    { deco(-1255.1, -1254.9, y + 22, y + 40, 111.9, 112.1, 0xc9ccc8); const f = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), new THREE.MeshBasicMaterial({ map: taegukTex(), side: THREE.DoubleSide })); f.position.set(-1255, y + 36.8, 116.6); f.rotation.y = -Math.PI / 2; f.userData.outlineParameters = { visible: false }; scene.add(f); ship.push(f); }
    // escorts on the horizon
    for (const [x, z] of [[-1430, -330], [-1120, 300], [-1050, -390]]) { deco(x - 7, x + 7, -1, 6, z - 55, z + 55, 0x78828a); deco(x - 5, x + 5, 6, 14, z - 22, z + 16, 0x858f96); deco(x - 1, x + 1, 14, 30, z - 8, z - 6, 0x6e777e); deco(x - 1.2, x + 1.2, 6, 8.4, z - 40, z - 34, 0x6e777e); } }

  // ---------- Masian beach ----------
  for (let z = -230; z < 120; z += 13) { const x = -796 + 7 * Math.sin(z * 0.31), f = fort(x, z); if (Math.abs(z + 62) > 16) { f.hedgehog(x, z, hy(x, z) - 0.2); f.hedgehog(x + 16, z + 6, hy(x + 16, z + 6) - 0.1); } }
  for (const [x, z, w] of [[-778, -110, 6], [-770, -22, 6], [-762, -86, 5], [-758, -40, 5], [-752, 22, 7], [-764, -150, 7], [-742, -96, 5], [-738, -30, 5], [-731, -73, 6], [-731, -51, 6]]) fort(x, z).bags(x, z - w / 2, x, z + w / 2, hy(x, z), 3);
  for (const [z0, z1] of [[-200, -84], [-40, 90]]) for (let z = z0; z < z1; z += 12) fort(-745, z).wire(-746, z, -746, z + 11, hy(-746, z));
  // concrete pillboxes looking at the sea
  const PILL = [[-716, -128], [-712, -8], [-722, -216], [-722, 78]];
  for (const [x, z] of PILL) { const y = hy(x, z) - 0.3, K = 0x8c8a82, d = 0x6f6d66; box(x - 3.4, x - 2.7, y, y + 1.35, z - 4, z + 4, K); box(x - 3.4, x + 3, y, y + 2.6, z - 4, z - 3.3, K); box(x - 3.4, x + 3, y, y + 2.6, z + 3.3, z + 4, K); box(x - 4.2, x + 3.2, y + 2.25, y + 3.1, z - 4.4, z + 4.4, d); fort(x, z).bags(x + 3.4, z - 4, x + 3.4, z - 1.4, y + 0.2, 3); rb(x - 3.2, y + 1.6, z, 1.7, 0.16, 0.16, 0, 0x26282a); }
  // a hovercraft that did not make it, and craters
  { const x = -806, z = 34; rb(x, 0.6, z, 30, 2.2, 16, 0.4, 0x2c2e30, 0.06, 0.05); rb(x + 2, 3, z + 5, 20, 3, 3, 0.4, 0x3a3d3f, 0.1); rb(x - 3, 3, z - 6, 14, 2.6, 3, 0.4, 0x343739, -0.1); rcol(x, z, 15, 8, 0.4, -1, 2.2); }

  // ---------- the seaside village: grilled-clam restaurants, cafes, guest houses ----------
  const shops = [['조개구이', 'GRILLED CLAMS', '#c8372d'], ['해물 칼국수', 'SEAFOOD NOODLES', '#e08a1e'], ['마시안 카페', 'BEACH CAFE', '#2f6f8f'], ['횟집', 'RAW FISH', '#1f5a8a'], ['편의점', '24H MART', '#2f8f57'], ['민박', 'GUEST HOUSE', '#7a4fa0'], ['새우구이', 'GRILLED SHRIMP', '#d2542a'], ['바다횟집', 'SEA HOUSE', '#176b7a'], ['치킨 호프', 'CHICKEN & BEER', '#b8741a'], ['부동산', 'REAL ESTATE', '#5b6b3a'], ['식당', 'RESTAURANT', '#a83a3a'], ['낚시마트', 'FISHING SHOP', '#2c5f9e']];
  const roofs = []; let si = 0;
  const house = (x, z, w, d, h, hex, face, open = false) => { const y = hy(x, z) - 0.4, x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, T = h + 0.4; box(x0, x1, y, y + T, z0, z1, hex); deco(x0 - 0.3, x1 + 0.3, y + T, y + T + 0.35, z0 - 0.3, z1 + 0.3, 0x5e5a54); for (const [a, b, c, e] of [[x0 - 0.3, x1 + 0.3, z0 - 0.3, z0], [x0 - 0.3, x1 + 0.3, z1, z1 + 0.3], [x0 - 0.3, x0, z0, z1], [x1, x1 + 0.3, z0, z1]]) deco(a, b, y + T + 0.35, y + T + 0.8, c, e, 0x77726a);
    const s = shops[si++ % shops.length], fz = face > 0 ? z1 + 0.08 : z0 - 0.08; deco(x0 + 0.7, x1 - 0.7, y + 0.9, y + 3, fz - 0.05, fz + 0.05, 0x1f2a32); deco(x0 + 0.5, x1 - 0.5, y + 3.1, y + 3.3, fz - 0.5, fz + 0.5, 0x3b3f44); sign(scene, signs, s[0], s[1], x, y + 4.1, fz + face * 0.1, face > 0 ? 0 : Math.PI, Math.min(w - 1, 8), 1.7, s[2]);
    for (let q = x0 + 1.4; q < x1 - 1.6; q += 3) if (h > 5.5) deco(q, q + 1.4, y + 5.3, y + 6.5, fz - 0.05, fz + 0.05, 0x26313a); roofs.push({ x: x - w / 2 + 1.1, z, y: y + T + 0.36, yaw: -Math.PI / 2 }, { x: x, z: face > 0 ? z1 - 1.1 : z0 + 1.1, y: y + T + 0.36, yaw: face > 0 ? 0 : Math.PI }); };
  for (const [x, z, w, d, h, c] of [[-688, -86, 13, 10, 4.6, 0xb7a58c], [-668, -88, 11, 11, 7.4, 0x9fb0b6], [-648, -86, 14, 10, 4.6, 0xc2a07f], [-628, -90, 11, 12, 7.2, 0xb8b2a4], [-690, -132, 12, 12, 7.2, 0xa8b3a0], [-660, -128, 15, 10, 4.6, 0xb99c8a]]) house(x, z, w, d, h, c, 1);
  for (const [x, z, w, d, h, c] of [[-690, -36, 12, 11, 7.2, 0xc0b29c], [-670, -38, 13, 10, 4.6, 0xa9a49a], [-650, -35, 11, 12, 7.4, 0xb0957f], [-630, -38, 14, 10, 4.6, 0x9aa9ad], [-676, 6, 14, 11, 7.2, 0xb4a890], [-642, 4, 12, 12, 4.6, 0xaea08f]]) house(x, z, w, d, h, c, -1);
  const road = (pts, w, hex, up = 0.08) => { const c = new THREE.Color(hex); for (let i = 0; i + 1 < pts.length; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 6)), nx = -(bz - az) / L * w / 2, nz = (bx - ax) / L * w / 2; for (let k = 0; k < n; k++) { const P = t => [ax + (bx - ax) * t, az + (bz - az) * t], a = P(k / n), b = P((k + 1) / n), V = (x, z) => new THREE.Vector3(x, hy(x, z) + up, z); F.at(a[0], a[1]).quad(V(a[0] + nx, a[1] + nz), V(b[0] + nx, b[1] + nz), V(b[0] - nx, b[1] - nz), V(a[0] - nx, a[1] - nz), c); } } };
  road([[-724, -62], [-700, -62], [-658, -62], [-612, -76], [-572, -112], [-540, -128], [-498, -104], [-452, -78], [-402, -70]], 9, 0x55565a, 0.14); road([[-712, -240], [-712, -62], [-712, 100]], 7, 0x55565a, 0.13); road([[-572, -112], [-562, -146], [-560, -166]], 6, 0x6a675e, 0.14);
  const car = (x, z, a, hex, burnt = false) => { const y = hy(x, z), q = burnt ? 0x2b2a29 : hex; rb(x, y + 0.62, z, 1.8, 0.75, 4.3, a, q); rb(x - Math.sin(a) * 0.2, y + 1.25, z - Math.cos(a) * 0.2, 1.6, 0.65, 2.2, a, burnt ? 0x232221 : 0x27323a); for (const [u, v] of [[-0.8, 1.4], [0.8, 1.4], [-0.8, -1.4], [0.8, -1.4]]) rb(x + u * Math.cos(a) + v * Math.sin(a), y + 0.32, z - u * Math.sin(a) + v * Math.cos(a), 0.25, 0.64, 0.64, a, 0x1c1c1e); rcol(x, z, 0.95, 2.2, a, y, y + 1.5); };
  const CARS = [0xd8d8d4, 0x2f3338, 0x8f9498, 0x3a5f8f, 0xb03a34, 0xe9e6dc];
  for (const [x, z, a, b] of [[-700, -52, 0.3, 1], [-676, -70, 1.5, 0], [-640, -56, 1.9, 1], [-610, -88, 0.8, 0], [-586, -98, 2.2, 1], [-520, -108, 1.1, 0], [-482, -100, 0.5, 1], [-436, -82, 1.4, 0], [-708, -108, 0, 0], [-716, 30, 3, 1]]) car(x, z, a, CARS[(R() * 6) | 0], !!b);
  for (const [x, z, a, b] of [[-606, -64, -596, -70], [-576, -120, -571, -122], [-520, -122, -512, -116], [-470, -74, -464, -82], [-624, -78, -618, -84], [-546, -116, -540, -110]]) { const f = fort(x, z); f.bags(x, z, a, b, hy(x, z), 3); }
  // pines on the hills
  for (let k = 0; k < 330; k++) { const x = -860 + R() * 450, z = -430 + R() * 760; const h = hy(x, z); if (h < 4.4 || (Math.hypot(x + 560, z + 180) < 34) || (Math.abs(x + 562) < 9 && z > -180 && z < -100)) continue; const t = 5 + R() * 5, S = C.at(x, z); S.box(x - 0.2, x + 0.2, h - 0.3, h + t * 0.4, z - 0.2, z + 0.2, 0x4a3a2a); S.rbox(x, h + t * 0.55, z, t * 0.42, t * 0.45, t * 0.42, 0, R(), 0, R() < 0.5 ? 0x2f4a2a : 0x39572f); S.rbox(x, h + t * 0.88, z, t * 0.24, t * 0.3, t * 0.24, 0, R(), 0, 0x2c4527); }
  // radar station on the hill
  { const x = -585, z = -196, y = hy(x, z); box(x - 5, x + 5, y - 0.5, y + 4, z - 4, z + 4, 0x8b8f86); deco(x - 1, x + 1, y + 4, y + 9, z - 1, z + 1, 0x6d726c); rb(x, y + 11, z, 9, 5, 0.5, 0.5, 0xb9bdb6, -0.2); rb(x, y + 11, z + 0.5, 0.4, 0.4, 3, 0.5, 0x6d726c); for (const [a, b, c, d] of [[-576, -160, -568, -158], [-548, -160, -540, -164], [-540, -176, -538, -186], [-578, -176, -580, -184]]) fort(a, b).bags(a, b, c, d, hy(a, b), 3); }

  // ---------- airport fence, runways, taxiways ----------
  for (let z = -430; z < 330; z += 5) { if (z > -88 && z < -54) continue; const y = hy(-400, z); deco(-400.06, -399.94, y, y + 2.8, z - 0.06, z + 0.06, 0x6f716c); for (const q of [0.7, 1.5, 2.3, 2.75]) deco(-400.02, -399.98, y + q, y + q + 0.03, z, z + 5, 0x8d8f8a); }
  col(-400.2, -399.8, 0, 6, -430, -88); col(-400.2, -399.8, 0, 6, -54, 330); rb(-396, GY + 0.5, -84, 0.1, 2.6, 6, 0.5, 0x8d8f8a, 0, 1.2); rb(-404, GY + 0.4, -58, 0.1, 2.6, 6, -0.7, 0x8d8f8a, 0, -1.2);
  sign(scene, signs, '출입 금지 — 공항 보호구역', 'AIRPORT SECURITY AREA', -400.3, GY + 2, -96, -Math.PI / 2, 6, 1.8, '#f3efe4', '#a3222a');
  for (const x of RUNWAYS6) { paint(x - 15, x + 15, -430, 14, 0x3b3c40); paint(x - 15, x - 14.2, -430, 12, 0xe3e0d4, 0.07); paint(x + 14.2, x + 15, -430, 12, 0xe3e0d4, 0.07); for (let z = -426; z < -34; z += 26) paint(x - 0.5, x + 0.5, z, z + 14, 0xe3e0d4, 0.07); for (let k = 0; k < 8; k++) paint(x - 12 + k * 3 + (k > 3 ? 1.6 : 0), x - 10.4 + k * 3 + (k > 3 ? 1.6 : 0), -6, 8, 0xe3e0d4, 0.07); for (const s of [-1, 1]) paint(x + s * 6 - 1.6, x + s * 6 + 1.6, -52, -40, 0xe3e0d4, 0.07);
    for (let z = -420; z < 14; z += 20) for (const s of [-15.6, 15.6]) deco(x + s - 0.15, x + s + 0.15, GY, GY + 0.35, z - 0.15, z + 0.15, 0xffe9a8); }
  for (const [x, t] of [[-325, '34L'], [-234, '34R'], [221, '33L'], [315, '33R']]) sign(scene, signs, t, '', x, GY + 0.09, -22, 0, 13, 10, '#3b3c40', '#e3e0d4').rotation.set(-Math.PI / 2, 0, 0);
  paint(-192, -168, -430, 0, 0x47484c); paint(168, 188, -430, 0, 0x47484c); for (const z of [-86, -230, -380]) { paint(-310, -192, z, z + 18, 0x47484c, 0.045); paint(188, 300, z, z + 18, 0x47484c, 0.045); } for (let z = -430; z < 0; z += 10) { paint(-180.3, -179.7, z, z + 6, 0xe0b52e, 0.07); }
  paint(-168, 168, -212, -26, 0x77766f); for (let x = -160; x <= 160; x += 40) paint(x - 0.2, x + 0.2, -140, -40, 0xe0b52e, 0.07); for (let z = -200; z < -30; z += 24) paint(-168, 168, z - 0.06, z + 0.06, 0x5f5e58, 0.06);
  // blast barriers and wrecks on the open field: something to run between
  for (const [x, z, a] of [[-372, -84, 1.2], [-360, -58, 1.5], [-340, -88, 1.6], [-318, -62, 1.4], [-300, -90, 1.7], [-284, -58, 1.5], [-262, -92, 1.5], [-248, -66, 1.7], [-222, -96, 1.4], [-208, -64, 1.6], [-186, -98, 1.5], [-160, -72, 1.4], [-140, -104, 1.6]]) { const l = 3.4, dx = Math.cos(a) * l, dz = Math.sin(a) * l; fort(x, z).jersey(x - dx, z - dz, x + dx, z + dz, GY); }
  for (const [x, z] of [[-350, -80], [-352, -62], [-330, -96], [-268, -86], [-215, -88], [-213, -71], [-196, -50], [-150, -90]]) fort(x, z).bags(x, z - 2.6, x, z + 2.6, GY, 3);

  // ---------- airliners (a real one is 60 m long; here 44) ----------
  const liner = (x, z, a, tail, wreck = 0) => { const c = Math.cos(a), s = Math.sin(a), y = GY, W = wreck ? 0x4a4845 : 0xe9ebec; const q = (dx, dy, dz, sx, sy, sz, hex, r = 0, rx = 0, rz = 0) => rb(x + dx * c + dz * s, y + dy, z - dx * s + dz * c, sx, sy, sz, a + r, hex, rx, rz), lift = wreck ? -1.7 : 0;
    for (let k = 0; k < 6; k++) q(0, 4.4 + lift, -15 + k * 6, 4.4, 4.4, 6.05, k > 3 && wreck ? 0x2b2a29 : W, 0, 0, 0); for (let k = 0; k < 6; k++) q(0, 4.4 + lift, -15 + k * 6, 4.7, 2.2, 6.04, k > 3 && wreck ? 0x2b2a29 : W); q(0, 4.1 + lift, 19.6, 3.4, 3.2, 3.6, W); q(0, 3.8 + lift, 21.8, 1.9, 1.9, 1.6, W); q(0, 5.2 + lift, 19.4, 3.0, 0.9, 2.6, 0x1f2a32); q(0, 4.9 + lift, -20, 2.8, 2.8, 5, W); q(0, 5.4 + lift, -23.4, 1.4, 1.6, 3, W);
    for (const u of [-1, 1]) { q(u * 2.36, 4.9 + lift, 0, 0.05, 0.55, 33, 0x26313a); q(u * 9.4, 3.4 + lift, -2.6, 15.6, 0.4, 5, wreck && u > 0 ? 0x33312f : 0xc9cdd0, u * 0.42, 0, u * (wreck ? -0.08 : 0.05)); q(u * 7, 2.2 + lift, 0.6, 2.2, 2.2, 4.2, 0x8e959a); q(u * 4, 6 + lift, -22.4, 6.4, 0.25, 2.6, 0xc9cdd0, u * 0.4); if (!wreck) for (const v of [-1.6, 1.6]) q(u * 3, 0.65, -3 + v * 0.6, 0.5, 1.3, 1.3, 0x1c1c1e); }
    q(0, 9.4 + lift, -21.6, 0.4, 7.4, 4.6, tail, 0, -0.28); q(0, 5.2 + lift, 4, 4.76, 0.5, 26, tail); if (!wreck) q(0, 0.6, 15, 0.7, 1.2, 1.2, 0x1c1c1e);
    if (wreck) rcol(x, z, 2.4, 21, a, y, y + 5); else { rcol(x, z, 2.4, 22, a, y + 2.2, y + 6.8); for (const [u, v] of [[-3, -3], [3, -3], [0, 15]]) rcol(x + u * c + v * s, z - u * s + v * c, 0.7, 1, a, y, y + 2.4); } };
  liner(-92, -58, 0.15, 0x2a5f9e); liner(62, -66, -0.1, 0xc23a34); liner(122, -72, 0.05, 0x2a7f8f); liner(-140, -150, 1.9, 0x8f959a, 1); liner(20, -160, 2.6, 0x2a5f9e); liner(-300, -140, 0.9, 0x555048, 1); liner(268, -40, 0.4, 0x6b5a8f, 1);
  // ground vehicles, containers
  for (const [x, z, a, h] of [[-60, -92, 0.4, 0xd8b52e], [-30, -78, 1.2, 0xe9e6dc], [30, -92, 0.8, 0xd8b52e], [90, -40, 1.5, 0xe9e6dc], [-126, -46, 0.2, 0xd8b52e]]) { rb(x, GY + 1.2, z, 2.2, 1.9, 5.4, a, h); rb(x, GY + 1.5, z + 0.1, 2.24, 0.7, 5.0, a, 0x27323a); rcol(x, z, 1.15, 2.7, a, GY, GY + 2.2); }
  for (const [x, z, h] of [[-120, -112, 0xa3452f], [-114, -112, 0x3a5f8f], [-76, -112, 0x4f7a4a], [-8, -118, 0xa3452f], [44, -112, 0x3a5f8f], [104, -110, 0xc9a13a]]) box(x - 1.3, x + 1.3, GY, GY + 2.6, z - 3, z + 3, h);
  for (const [x, z, a, b] of [[-88, -84, -82, -88], [-52, -58, -46, -58], [-20, -50, -14, -50], [16, -50, 22, -50], [-34, -96, -28, -94], [40, -72, 46, -74]]) fort(x, z).bags(x, z, a, b, GY, 3);

  // ---------- Terminal 1: you can walk through it ----------
  { const y = GY, X = 120, Z = 26, WALL = 0xc9ced1, GL = 0x3c5a6a, S0 = 0xaeb4b8; paint(-X, X, -Z, Z, 0xa9a69c, 0.08); for (let x = -X; x < X; x += 8) paint(x, x + 0.12, -Z, Z, 0x8d8a80, 0.09);
    const doors = { n: [-88, -44, 0, 44, 88], s: [-92, -46, 0, 46, 92] };
    for (const [z, D] of [[-Z, doors.n], [Z, doors.s]]) { for (let x = -X; x < X; x += 8) { const cx = x + 4; deco(x - 0.35, x + 0.35, y, y + 13, z - 0.35, z + 0.35, S0); if (D.some(d => Math.abs(d - cx) < 6)) { deco(x, x + 8, y + 4.6, y + 13, z - 0.12, z + 0.12, GL); continue; } if (((x / 8) | 0) % 5 === 2) { box(x, x + 8, y, y + 1.1, z - 0.2, z + 0.2, WALL); deco(x, x + 8, y + 5, y + 13, z - 0.12, z + 0.12, GL); continue; }   // blown-out pane
        box(x, x + 8, y, y + 1.2, z - 0.25, z + 0.25, WALL); deco(x, x + 8, y + 1.2, y + 13, z - 0.12, z + 0.12, GL); col(x, x + 8, y + 1.2, y + 13, z - 0.12, z + 0.12); deco(x, x + 8, y + 4.6, y + 4.8, z - 0.2, z + 0.2, S0); } }
    for (const x of [-X, X]) { box(x - 0.3, x + 0.3, y, y + 13, -Z, -5, WALL); box(x - 0.3, x + 0.3, y, y + 13, 5, Z, WALL); deco(x - 0.3, x + 0.3, y + 4.6, y + 13, -5, 5, GL); }
    // the wave-shaped roof
    for (let x = -X - 6; x < X + 6; x += 21) { const x1 = Math.min(X + 6, x + 21), n = 10; for (let k = 0; k < n; k++) { const f = t => { const u = t * 2 - 1; return y + 13 + 7.5 * (1 - u * u) + 1.2 * Math.sin(t * 6.28); }, z0 = -Z - 9 + (2 * Z + 18) * k / n, z1 = -Z - 9 + (2 * Z + 18) * (k + 1) / n, V = (a, b, c) => new THREE.Vector3(a, b, c), S = C.at((x + x1) / 2, 0), c1 = new THREE.Color(k % 2 ? 0xd3d8db : 0xc4cacd), c2 = new THREE.Color(k % 2 ? 0xc08a48 : 0xd9a55c);   // the real hall glows amber under its roof trusses
        S.quad(V(x, f(k / n) + 0.6, z0), V(x, f((k + 1) / n) + 0.6, z1), V(x1, f((k + 1) / n) + 0.6, z1), V(x1, f(k / n) + 0.6, z0), c1); S.quad(V(x, f(k / n), z0), V(x1, f(k / n), z0), V(x1, f((k + 1) / n), z1), V(x, f((k + 1) / n), z1), c2); } }
    col(-X - 6, X + 6, y + 13, y + 14, -Z - 9, Z + 9);
    for (let x = -100; x <= 100; x += 25) for (const z of [-13, 13]) { box(x - 0.6, x + 0.6, y, y + 19, z - 0.6, z + 0.6, 0xd9dcdd); for (const s of [-1, 1]) rb(x + s * 3, y + 16, z, 7, 0.4, 0.4, 0, 0xb9bec1, 0, s * 0.7); }
    // check-in islands, seats, information boards, barricades
    'ABCDEF'.split('').forEach((l, k) => { const x = [-104, -72, -40, 40, 72, 104][k]; box(x - 1.6, x + 1.6, y, y + 1.15, -9, 9, 0x59656c); deco(x - 0.3, x + 0.3, y + 1.15, y + 2.5, -9, 9, 0x7d8a92); for (let z = -8; z < 9; z += 3) deco(x - 1.7, x - 1.5, y + 1.15, y + 1.7, z, z + 0.9, 0x1d2932); sign(scene, signs, l, 'CHECK-IN', x, y + 4.4, 9.2, 0, 3, 2, '#1d3f7a', '#fff', true); sign(scene, signs, l, 'CHECK-IN', x, y + 4.4, -9.2, Math.PI, 3, 2, '#1d3f7a', '#fff', true); });
    for (const [x, z] of [[-84, 18], [-56, -19], [56, 19], [84, -18], [-20, 19], [22, -19]]) for (let k = 0; k < 4; k++) { deco(x + k * 1.1, x + k * 1.1 + 0.9, y + 0.4, y + 0.55, z, z + 0.8, 0x6b2f3a); deco(x + k * 1.1, x + k * 1.1 + 0.9, y + 0.55, y + 1.1, z + 0.7, z + 0.8, 0x6b2f3a); }
    for (const [x, z, a, b] of [[-14, -10, -8, -13], [8, -13, 14, -10], [-14, 12, -8, 15], [8, 15, 14, 12], [-18, -4, -18, 6], [18, -4, 18, 6], [-60, -4, -60, 3], [58, -3, 58, 4], [-88, -8, -84, -8], [86, 8, 90, 8], [-30, -17, -24, -17], [28, 17, 34, 17]]) fort(x, z).bags(x, z, a, b, y, 3); fort(-22, -14).nest(-23, -13, y, Math.PI); fort(24, 13).nest(24, 14, y, 0); fort(-30, 8).crates(-31, 8, y, 4); fort(30, -6).crates(30, -7, y, 4); fort(0, 0).crates(4, 7, y, 3);
    for (const [x, z] of [[-50, 6], [-32, -3], [34, 4], [64, -12], [-78, 14], [96, -4]]) { deco(x - 0.3, x + 0.3, y, y + 0.65, z - 0.2, z + 0.2, CARS[(R() * 6) | 0]); deco(x + 0.6, x + 1.1, y, y + 0.5, z + 0.2, z + 0.6, 0x7a3a34); }   // abandoned luggage
    sign(scene, signs, '출발  DEPARTURES', '전 항공편 결항 · ALL FLIGHTS CANCELLED', 0, y + 7.4, -12.2, Math.PI, 16, 4, '#10151b', '#ffb84a', true); sign(scene, signs, '출발  DEPARTURES', '전 항공편 결항 · ALL FLIGHTS CANCELLED', 0, y + 7.4, 12.2, 0, 16, 4, '#10151b', '#ffb84a', true);
    for (const z of [-Z - 0.5, Z + 0.5]) sign(scene, signs, '인천국제공항 제1여객터미널', 'INCHEON INTERNATIONAL AIRPORT · TERMINAL 1', z < 0 ? -22 : 22, y + 10.4, z, z < 0 ? Math.PI : 0, 40, 4.6, '#e9ecee', '#1d3f7a');
    for (const [x, z] of [[-60, -Z - 0.4], [60, -Z - 0.4], [-68, Z + 0.4], [68, Z + 0.4]]) sign(scene, signs, '인민군 서해전선 사령부', '', x, y + 9, z, z < 0 ? Math.PI : 0, 10, 5, '#a3222a', '#ffe9b0');
    // piers with jet bridges
    for (const s of [-1, 1]) { const a = s < 0 ? -120 : 104; box(a, a + 16, y + 3.4, y + 10, -44, -26, WALL); deco(a - 0.1, a + 16.1, y + 5, y + 8.4, -44.1, -26, GL); for (const x of [a + 1, a + 15]) box(x - 0.5, x + 0.5, y, y + 3.4, -43, -42, S0); rb(s * 98, y + 5.2, -46, 14, 2.6, 3, s * 0.5, 0xb9bec1); } }
  // kerb, transport centre (the silver dome in front of the terminal), control tower, concourse, Terminal 2 far away
  paint(-168, 168, 30, 74, 0x4d4e52); for (let x = -160; x < 160; x += 9) paint(x, x + 5, 43, 43.3, 0xe3e0d4, 0.07);
  { const c = new THREE.Color(0xb6bdc1), S = C.at(0, 112), n = 18, m = 5; for (let k = 0; k < n; k++) for (let j = 0; j < m; j++) { const P = (u, v) => { const a = u / n * 6.283, b = v / m * 1.5708; return new THREE.Vector3(Math.cos(a) * Math.cos(b) * 62, GY + Math.sin(b) * 15, 116 + Math.sin(a) * Math.cos(b) * 28); }; S.quad(P(k, j), P(k, j + 1), P(k + 1, j + 1), P(k + 1, j), j === 1 ? new THREE.Color(0x3c5a6a) : c); } for (const [w, d] of [[55, 12], [44, 19], [28, 25]]) col(-w, w, GY, GY + 7, 116 - d, 116 + d); }
  { const x = 78, z = -196, y = GY; box(x - 4, x + 4, y, y + 52, z - 4, z + 4, 0xc2c7ca); deco(x - 8, x + 8, y + 52, y + 55, z - 8, z + 8, 0xa9afb2); deco(x - 7.4, x + 7.4, y + 55, y + 59, z - 7.4, z + 7.4, 0x2b4350); deco(x - 8.4, x + 8.4, y + 59, y + 60.4, z - 8.4, z + 8.4, 0xb9bec1); deco(x - 0.3, x + 0.3, y + 60, y + 72, z - 0.3, z + 0.3, 0xc23a34); }
  { const y = GY; box(-110, 110, y, y + 13, -330, -304, 0xb4bbbf); deco(-110.2, 110.2, y + 3, y + 10, -330.2, -303.8, 0x3c5a6a); deco(-116, 116, y + 13, y + 15, -334, -300, 0xc8ced1); deco(-130, 100, y, y + 24, -600, -560, 0xa9b0b4); }
  for (const x of [225, 290]) { box(x - 24, x + 24, GY, GY + 14, 150, 186, 0x8e979c); deco(x - 24.6, x + 24.6, GY + 14, GY + 15.6, 149, 187, 0x6f777c); deco(x - 18, x + 18, GY, GY + 10, 149.8, 150, 0x59626a); }   // hangars south-east

  // ---------- the airport expressway (ASSAULT 3) ----------
  { const y = GY; paint(140, 960, 44, 72, 0x47484c); for (const z of [44.6, 71.2]) paint(140, 960, z, z + 0.25, 0xe3e0d4, 0.07); for (let x = 150; x < 955; x += 11) for (const z of [49.4, 53.6, 62.4, 66.6]) paint(x, x + 5, z, z + 0.2, 0xe3e0d4, 0.07);
    for (let x = 642; x < 950; x += 42) fort(x, 58).jersey(x, 58, x + 30, 58, y); for (let x = 186; x < 600; x += 46) { const s = (x / 46 | 0) % 2 ? 68.5 : 47.5; fort(x, s).jersey(x, s, x + 6, s + 1.5, y); paint(x, x + 30, 57.8, 58.2, 0xe0b52e, 0.07); }   // west of the checkpoint the divider is gone: room for a tank
    for (let x = 170; x < 955; x += 36) for (const z of [42, 74]) { deco(x - 0.12, x + 0.12, y, y + 9, z - 0.12, z + 0.12, 0x7f8589); deco(x - 0.1, x + 0.1, y + 8.9, y + 9.1, z < 58 ? z : z - 3, z < 58 ? z + 3 : z, 0x7f8589); }
    for (let x = 200; x < 955; x += 60) for (const z of [41, 75]) for (let k = 0; k < 14; k++) deco(x + k * 4, x + k * 4 + 0.12, y, y + 0.9, z - 0.06, z + 0.06, 0x8d9296);
    for (const [x, t, u] of [[690, '제1여객터미널  직진', 'TERMINAL 1 ↑'], [400, '인천국제공항', 'INCHEON INT’L AIRPORT 1 km'], [196, '출발  ↑    도착  ↗', 'DEPARTURES · ARRIVALS']]) { for (const z of [42.6, 73.4]) box(x - 0.3, x + 0.3, y, y + 8, z - 0.3, z + 0.3, 0x8a8e93); deco(x - 0.25, x + 0.25, y + 7.6, y + 8.1, 42.6, 73.4, 0x8a8e93); sign(scene, signs, t, u, x + 0.35, y + 6.2, 65.5, Math.PI / 2, 13, 3.4, '#1f6f4a'); }
    for (const [x, z, a, b] of [[724, 50, 1.5, 0], [706, 66, 1.7, 1], [676, 52, 0.4, 1], [652, 67, 1.5, 0], [540, 50, 1.2, 1], [520, 65, 1.6, 0], [500, 52, 2.4, 1], [468, 67, 1.4, 1], [430, 50, 1.6, 0], [396, 64, 0.6, 1], [360, 51, 1.5, 0], [300, 66, 1.9, 1], [268, 50, 1.3, 1], [236, 64, 1.6, 0], [180, 52, 0.8, 1], [130, 66, 1.4, 0], [-40, 66, 1.5, 1], [50, 60, 1.7, 0], [-90, 50, 1.4, 1]]) car(x, z, a, CARS[(R() * 6) | 0], !!b);
    for (const [x, z, a] of [[584, 67, 1.5], [330, 49, 1.62], [96, 48, 1.5]]) { rb(x, y + 1.7, z, 2.5, 2.7, 11, a, 0xd9dcdd); rb(x, y + 2.3, z, 2.56, 0.9, 10.4, a, 0x27323a); rb(x, y + 1.1, z, 2.58, 0.5, 11.02, a, 0x2a5f9e); rcol(x, z, 1.3, 5.5, a, y, y + 3.1); }   // airport limousine buses
    for (const [x, z, a, b] of [[640, 47, 640, 53], [636, 63, 636, 69], [556, 46, 556, 52], [552, 63, 552, 69], [452, 47, 452, 53], [448, 62, 448, 68], [340, 63, 340, 69], [240, 47, 240, 53], [150, 48, 150, 54], [146, 62, 146, 68], [70, 44, 76, 42], [-10, 40, -4, 40], [24, 40, 30, 40], [-50, 42, -44, 40]]) fort(x, z).bags(x, z, a, b, y, 3); fort(560, 66).nest(562, 67, y, Math.PI / 2); fort(230, 66).nest(226, 67, y, Math.PI / 2); }

  decorate6({ scene, signs, sign: (...a) => sign(scene, signs, ...a), C, F, deco, box, rb, rcol, col, paint, fort, hy, car, road, roofs, GY, R, CARS, taegukTex });
  streetIncheon({ C, F, deco, box, rb, rcol, hy, R, GY, fort, sign: (...a) => sign(scene, signs, ...a) });
  C.finish(scene, mat, 'icn'); N.finish(scene, shipM, 'icnShip'); F.finish(scene, flatM, 'icnFlat');
  snowOn(landM, '( 0.62 * smoothstep( 0.6, 3.0, sw.y ) )'); const IN = '( 1.0 - step( abs( sw.x ), 122.0 ) * step( abs( sw.z ), 27.5 ) * step( sw.y, 16.6 ) )';   // dry inside the terminal
  snowOn(mat, '( 0.5 * ' + IN + ' )'); snowOn(flatM, '( 0.16 * ' + IN + ' )'); snowOn(shipM, '0.1');
  const out = { sea, lift, ship, roofs, pills: PILL, plumes: [[-806, 34], [-300, -140], [-140, -150], [268, -40], [-585, -196], [500, 52]].map(([x, z]) => new THREE.Vector3(x, height6(x, z) + 7, z)) };
  out.update = (dt, p, far) => { const t = sea.material.map; t.offset.x -= dt * 0.012; t.offset.y += dt * 0.006; if ((out.t = (out.t || 0) - dt) > 0) return; out.t = 0.3; C.update(p, far + 30); for (const o of ship) o.visible = p.x < -870 || far > 600; N.update(p, far + 60); F.update(p, far + 30); for (const s of signs) s.visible = Math.hypot(s.position.x - p.x, s.position.z - p.z) < Math.min(far, 260); };
  return out;
}
