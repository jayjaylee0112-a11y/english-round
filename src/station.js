// Subway station modelled on Seoul Line 3 Daecheong (대청, 345): street entrance, stairs, concourse with ticket gates,
// island-less side platform with screen doors and a Line 3 train. A safe supply stop near the landing zone.
import * as THREE from 'three';
import { toonRamp } from './assets.js';
import { UNDER } from './world.js';
import { height4, HOLES } from './world4.js';

const ORANGE = 0xef7c1c;
// stair opening on the 4 m terrain grid; everything else hangs off it
const SX0 = -232, SX1 = -216, SZ0 = -404, SZ1 = -400;      // stairs: top at x = -216 (east), bottom at x = -232
const CON = [-260, -232, -406, -392];                       // concourse x0,x1,z0,z1
const PLAT = [-324, -260, -408, -396];                      // platform
const PIT = [-324, -260, -414, -408];                       // track
export const STATION = { loot: [], sign: null };

class VSoup { // vertex-coloured flat-shaded boxes/quads
  constructor() { this.p = []; this.c = []; this.n = []; }
  quad(a, b, c, d, col) { const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize(); for (const v of [a, b, c, a, c, d]) { this.p.push(v.x, v.y, v.z); this.c.push(col.r, col.g, col.b); this.n.push(n.x, n.y, n.z); } }
  box(x0, x1, y0, y1, z0, z1, hex) { const c = new THREE.Color(hex), V = (x, y, z) => new THREE.Vector3(x, y, z);
    this.quad(V(x0, y1, z0), V(x0, y1, z1), V(x1, y1, z1), V(x1, y1, z0), c); this.quad(V(x0, y0, z0), V(x1, y0, z0), V(x1, y0, z1), V(x0, y0, z1), c);
    this.quad(V(x0, y0, z1), V(x1, y0, z1), V(x1, y1, z1), V(x0, y1, z1), c); this.quad(V(x1, y0, z0), V(x0, y0, z0), V(x0, y1, z0), V(x1, y1, z0), c);
    this.quad(V(x1, y0, z1), V(x1, y0, z0), V(x1, y1, z0), V(x1, y1, z1), c); this.quad(V(x0, y0, z0), V(x0, y0, z1), V(x0, y1, z1), V(x0, y1, z0), c); }
  mesh(mat) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return new THREE.Mesh(g, mat); }
}

// canvas sign: lines of [text, size, colour], background, optional Line-3 roundel
function signTex(w, h, bg, draw) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, w, h); draw(x, w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const FONT = (s, b = 800) => `${b} ${s}px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif`;
function roundel(x, cx, cy, r, n = '3') { x.fillStyle = '#ef7c1c'; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill(); x.fillStyle = '#fff'; x.font = FONT(r * 1.3); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, cx, cy + r * 0.06); }
function plane(scene, tex, w, h, pos, rotY, emissive = true) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), emissive ? new THREE.MeshBasicMaterial({ map: tex }) : new THREE.MeshToonMaterial({ map: tex, gradientMap: toonRamp })); m.position.copy(pos); m.rotation.y = rotY; m.userData.outlineParameters = { visible: false }; scene.add(m); return m; }

export function buildStation(scene, colliders) {
  const h0 = height4(-270, -402), F = h0 - 7.6, C = F + 4.2, CP = F + 4.6;
  HOLES.open.push([SX0, SX1, SZ0, SZ1]); HOLES.quiet.push([PLAT[0] - 4, SX1 + 4, PIT[2] - 4, CON[3] + 4]);
  const S = new VSoup(), L = new VSoup(); const col = (x0, x1, y0, y1, z0, z1) => colliders.push(new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)));
  const wall = (x0, x1, y0, y1, z0, z1, hex, c = true) => { S.box(x0, x1, y0, y1, z0, z1, hex); if (c) col(x0, x1, y0, y1, z0, z1); };
  const TILE = 0xe9e5dc, TILE2 = 0xd5d0c5, FLOOR = 0xb9b5ad, CEIL = 0xd9d9d4, DARK = 0x2a2b2e;

  // ---- floors for walking (who is below ground uses these) ----
  UNDER.zones.push({ x0: SX0, x1: SX1, z0: SZ0, z1: SZ1, always: true, floor: x => h0 - 7.6 * Math.min(1, Math.max(0, (SX1 - x) / (SX1 - SX0))) });
  UNDER.zones.push({ x0: CON[0] - 0.5, x1: CON[1] + 0.5, z0: CON[2], z1: CON[3], floor: () => F });
  UNDER.zones.push({ x0: PLAT[0], x1: PLAT[1] + 0.5, z0: PLAT[2], z1: PLAT[3], floor: () => F });

  // ---- street entrance: low walls, glass canopy, exit sign ----
  for (const z of [SZ0 - 0.3, SZ1]) wall(SX0 - 0.3, SX1, F - 1, h0 + 1.1, z, z + 0.3, 0x8d9096);
  wall(SX0 - 0.3, SX0, F + 3, h0 + 2.9, SZ0 - 0.3, SZ1 + 0.3, 0x8d9096);
  for (const x of [SX0, SX1 - 0.15]) for (const z of [SZ0 - 0.3, SZ1 + 0.15]) S.box(x - 0.08, x + 0.08, h0 + 1.1, h0 + 3, z, z + 0.15, 0x4b5058);
  S.box(SX0 - 0.6, SX1 + 0.6, h0 + 3.0, h0 + 3.15, SZ0 - 0.9, SZ1 + 0.9, 0x5e6670);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(SX1 - SX0 + 0.6, 1.9, 0.05), new THREE.MeshBasicMaterial({ color: 0x9cc4d8, transparent: true, opacity: 0.35, depthWrite: false })); glass.userData.outlineParameters = { visible: false };
  for (const z of [SZ0 - 0.15, SZ1 + 0.15]) { const gm = glass.clone(); gm.position.set((SX0 + SX1) / 2, h0 + 2.05, z); scene.add(gm); }
  // steps (walking uses a smooth ramp)
  const N = 26; for (let k = 0; k < N; k++) { const x1 = SX1 - k * (SX1 - SX0) / N, x0 = x1 - (SX1 - SX0) / N, y = h0 - 7.6 * (k + 1) / N; S.box(x0, x1, y - 0.3, y, SZ0, SZ1, k % 2 ? 0xa9a59d : 0xb4b0a8); S.box(x0, x0 + 0.05, y - 0.02, y + 0.01, SZ0, SZ1, 0xd8b04a); }
  for (const z of [SZ0 + 0.12, SZ1 - 0.12]) { const a = new THREE.Vector3(SX1, h0 + 0.9, z), b = new THREE.Vector3(SX0, F + 0.9, z); const len = a.distanceTo(b); const r = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, len, 6), new THREE.MeshToonMaterial({ color: 0xb8bcc2, gradientMap: toonRamp })); r.position.copy(a).add(b).multiplyScalar(0.5); r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); scene.add(r); }
  // exit sign on a post next to the entrance
  S.box(SX1 + 1.0, SX1 + 1.2, h0, h0 + 3.4, SZ1 + 1.2, SZ1 + 1.4, 0x4b5058);
  const exitTex = signTex(512, 256, '#1c1d22', (x, w, h) => { roundel(x, 70, 90, 50); x.fillStyle = '#fff'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.font = FONT(64); x.fillText('대청역', 140, 80); x.font = FONT(30, 600); x.fillText('Daecheong', 142, 140); x.fillStyle = '#ffd22e'; x.fillRect(380, 40, 110, 150); x.fillStyle = '#1c1d22'; x.font = FONT(110); x.textAlign = 'center'; x.fillText('1', 435, 120); x.fillStyle = '#ef7c1c'; x.fillRect(0, 222, w, 34); });
  for (const s of [1, -1]) plane(scene, exitTex, 1.9, 0.95, new THREE.Vector3(SX1 + 1.1, h0 + 3.9, SZ1 + 1.3 + s * 0.08), s > 0 ? 0 : Math.PI);
  S.box(SX1 + 0.1, SX1 + 2.1, h0 + 3.4, h0 + 4.4, SZ1 + 1.2, SZ1 + 1.4, 0x1c1d22);
  const topTex = signTex(1024, 128, '#ef7c1c', (x, w, h) => { x.fillStyle = '#fff'; x.font = FONT(70); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('대청역  Daecheong  ③  1번 출구', w / 2, h / 2 + 4); });
  plane(scene, topTex, 8, 1.0, new THREE.Vector3(SX0 - 0.32, h0 + 2.4, (SZ0 + SZ1) / 2), -Math.PI / 2);
  STATION.sign = new THREE.Vector3(SX1 + 1.1, h0 + 3.9, SZ1 + 1.3);

  // ---- stair shaft walls & ceiling joint ----
  wall(SX0 - 0.3, SX0, F, C, SZ0, SZ1, TILE, false);

  // ---- concourse ----
  const [cx0, cx1, cz0, cz1] = CON;
  S.box(cx0, cx1, F - 0.3, F, cz0, cz1, FLOOR); S.box(cx0, cx1, C, C + 0.3, cz0, cz1, CEIL);
  wall(cx1, cx1 + 0.4, F, C, cz0, SZ0, TILE); wall(cx1, cx1 + 0.4, F, C, SZ1, cz1, TILE); wall(cx1, cx1 + 0.4, F + 3.1, C, SZ0, SZ1, TILE);
  wall(cx0, cx1, F, C, cz1, cz1 + 0.4, TILE); wall(cx0, cx1, F, C, cz0 - 0.4, cz0, TILE);
  wall(cx0 - 0.4, cx0, F, C, cz0, PLAT[2] + 0.0 > cz0 ? PLAT[2] : cz0, TILE); wall(cx0 - 0.4, cx0, F, C, PLAT[3], cz1, TILE);
  for (const z of [cz0 + 0.02, cz1 - 0.42]) S.box(cx0, cx1, F + 1.5, F + 1.75, z, z + 0.4, ORANGE);
  for (const x of [cx0 + 7, cx1 - 7]) for (const z of [-402.5, -395.5]) { wall(x - 0.4, x + 0.4, F, C, z - 0.4, z + 0.4, TILE2); S.box(x - 0.42, x + 0.42, F + 1.5, F + 1.75, z - 0.42, z + 0.42, ORANGE); }
  // light strips
  for (let x = cx0 + 2; x < cx1 - 1; x += 4) for (const z of [-402, -396]) L.box(x, x + 3, C - 0.06, C, z - 0.2, z + 0.2, 0xfffbe8);
  // ticket gates (gaps between cabinets)
  const gx = -247; for (let k = 0; k < 8; k++) { const z = cz0 + 0.6 + k * 1.6; wall(gx - 0.9, gx + 0.9, F, F + 1.05, z, z + 0.32, 0x8e959c); S.box(gx - 0.2, gx + 0.2, F + 1.05, F + 1.12, z + 0.04, z + 0.28, 0x2e6fd0); S.box(gx + 0.5, gx + 0.75, F + 1.05, F + 1.3, z + 0.06, z + 0.26, 0x1b1c20); }
  wall(gx - 0.1, gx + 0.1, F, F + 1.0, cz0 + 0.6 + 8 * 1.6, cz1, 0xb0b4b8);
  // ticket / top-up machines and a convenience-store front
  for (let k = 0; k < 3; k++) { const x = -243 + k * 1.4; wall(x, x + 1.1, F, F + 1.9, cz1 - 0.9, cz1, 0x2b64b8); S.box(x + 0.15, x + 0.95, F + 1.0, F + 1.6, cz1 - 0.92, cz1 - 0.9, 0x9fd2ff); }
  wall(-258, -250, F, F + 3.0, cz0, cz0 + 0.6, 0xf2f2ee); S.box(-257.6, -250.4, F + 0.2, F + 2.3, cz0 + 0.6, cz0 + 0.62, 0x8fc4d8);
  const cuTex = signTex(512, 128, '#7a2a8c', (x, w, h) => { x.fillStyle = '#9fd23a'; x.fillRect(0, 96, w, 32); x.fillStyle = '#fff'; x.font = FONT(80); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('CU', 120, 52); x.font = FONT(40, 700); x.fillText('편의점 · 생필품', 340, 52); });
  plane(scene, cuTex, 7.6, 1.0, new THREE.Vector3(-254, F + 2.6, cz0 + 0.63), 0);
  // big name board + direction signs
  const nameTex = signTex(1024, 256, '#ffffff', (x, w, h) => { x.fillStyle = '#ef7c1c'; x.fillRect(0, 0, w, 30); x.fillRect(0, h - 30, w, 30); roundel(x, 130, 128, 70); x.fillStyle = '#16181c'; x.textBaseline = 'middle'; x.textAlign = 'left'; x.font = FONT(120); x.fillText('대청', 240, 110); x.font = FONT(48, 600); x.fillText('Daecheong  大清  345', 246, 190); });
  plane(scene, nameTex, 6, 1.5, new THREE.Vector3(-240, F + 2.7, cz1 - 0.02), Math.PI);
  const dirTex = signTex(1024, 160, '#15171b', (x, w, h) => { x.fillStyle = '#ffd22e'; x.font = FONT(64); x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillText('← 타는 곳  To Trains', 30, 60); x.textAlign = 'right'; x.fillText('나가는 곳  Way Out 1 →', w - 30, 60); x.fillStyle = '#c9c9c9'; x.font = FONT(34, 600); x.textAlign = 'left'; x.fillText('오금 · 수서 방면  for Ogeum', 34, 122); });
  for (const s of [1, -1]) plane(scene, dirTex, 6.4, 1.0, new THREE.Vector3(gx, C - 0.75, -399 + s * 0.03), s > 0 ? Math.PI / 2 : -Math.PI / 2);
  S.box(gx - 0.05, gx + 0.05, C - 0.25, C, -399.2, -398.8, 0x3a3c40);

  // ---- platform ----
  const [px0, px1, pz0, pz1] = PLAT;
  S.box(px0, px1, F - 0.3, F, pz0, pz1, FLOOR); S.box(px0, px1, CP, CP + 0.3, PIT[2], pz1, CEIL);
  wall(px0, px1, F, CP, pz1, pz1 + 0.4, TILE); wall(px1, px1 + 0.4, F, CP, pz0 - 0.1, cz0, TILE); wall(px0 - 0.4, px0, F, CP, PIT[2], pz1 + 0.4, TILE); wall(px1 - 0.0, px1 + 0.4, C, CP, PIT[2], pz1, TILE, false);
  S.box(px0, px1, F + 1.5, F + 1.75, pz1 - 0.02, pz1, ORANGE);
  S.box(px0, px1, F + 0.005, F + 0.02, pz0 + 0.3, pz0 + 0.9, 0xe8c22a);   // tactile strip
  for (let x = px0 + 2; x < px1 - 1; x += 4) { L.box(x, x + 3, CP - 0.06, CP, -402.2, -401.8, 0xfffbe8); L.box(x, x + 3, CP - 0.06, CP, -411.2, -410.8, 0xe8f0ff); }
  for (let x = px0 + 8; x < px1 - 4; x += 12) { wall(x - 0.35, x + 0.35, F, CP, -401.4, -400.7, TILE2); S.box(x - 0.37, x + 0.37, F + 1.5, F + 1.75, -401.42, -400.68, ORANGE); }
  // platform screen doors: frames + glass, a header band with displays
  wall(px0, px1, F, F + 2.4, pz0 - 0.1, pz0 + 0.1, 0x6f777f, true);
  const psd = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0x8fd0e8, transparent: true, opacity: 0.28, depthWrite: false })); psd.userData.outlineParameters = { visible: false };
  S.box(px0, px1, F + 2.4, F + 3.1, pz0 - 0.15, pz0 + 0.15, 0x3d434a);
  for (let x = px0 + 1; x < px1 - 1; x += 3.2) { S.box(x, x + 0.12, F, F + 2.4, pz0 - 0.14, pz0 + 0.14, 0x9aa1a8); const g = psd.clone(); g.scale.set(2.9, 2.2, 0.04); g.position.set(x + 1.6, F + 1.2, pz0 + 0.13); scene.add(g); if (((x - px0) / 3.2 | 0) % 2 === 0) S.box(x + 0.6, x + 2.6, F + 2.55, F + 2.95, pz0 + 0.16, pz0 + 0.17, 0x101418); }
  // benches, bins, extinguisher box, wall posters, station name signs
  for (let x = px0 + 4; x < px1 - 4; x += 12) { S.box(x, x + 2.4, F + 0.42, F + 0.5, pz1 - 0.9, pz1 - 0.4, 0xb8bcc0); S.box(x + 0.1, x + 0.2, F, F + 0.42, pz1 - 0.8, pz1 - 0.5, 0x5a5e64); S.box(x + 2.2, x + 2.3, F, F + 0.42, pz1 - 0.8, pz1 - 0.5, 0x5a5e64); }
  for (let x = px0 + 10; x < px1; x += 16) { S.box(x, x + 0.5, F, F + 0.9, pz1 - 0.6, pz1 - 0.1, 0x4c5a6a); S.box(x + 1, x + 1.6, F + 1.0, F + 1.8, pz1 - 0.12, pz1, 0xd02a22); }
  const platTex = signTex(1024, 256, '#ffffff', (x, w, h) => { x.fillStyle = '#ef7c1c'; x.fillRect(0, 150, w, 40); roundel(x, 512 - 260, 80, 50); x.fillStyle = '#16181c'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = FONT(96); x.fillText('대청', 560, 78); x.font = FONT(34, 700); x.fillStyle = '#fff';
    x.textAlign = 'left'; x.fillText('← 학여울 Hangnyeoul 344', 20, 172); x.textAlign = 'right'; x.fillText('일원 Irwon 346 →', w - 20, 172); x.fillStyle = '#555'; x.textAlign = 'center'; x.font = FONT(30, 600); x.fillText('Daecheong · 345', 560, 224); });
  for (let x = px0 + 6; x < px1; x += 16) plane(scene, platTex, 5, 1.25, new THREE.Vector3(x + 2, F + 2.6, pz1 - 0.02), Math.PI);
  const posters = ['#2b6cb0', '#c0392b', '#16a085', '#8e44ad'], words = ['서울 지하철 3호선', '대피소 안내 · SHELTER', '국군 보급소 → 개찰구', '질서 있게 탑승합시다'];
  for (let k = 0; k < 4; k++) { const t = signTex(256, 384, posters[k], (x, w, h) => { x.fillStyle = 'rgba(255,255,255,.9)'; x.font = FONT(30); x.textAlign = 'center'; x.textBaseline = 'middle'; const ws = words[k].split(' '); ws.forEach((s, i) => x.fillText(s, w / 2, 120 + i * 50)); x.fillStyle = '#ef7c1c'; x.fillRect(0, h - 24, w, 24); });
    plane(scene, t, 1.4, 2.1, new THREE.Vector3(px0 + 14 + k * 12, F + 1.4, pz1 - 0.02), Math.PI, false); }

  // ---- track and the Line 3 train behind the doors ----
  const [tx0, tx1, tz0, tz1] = PIT, TF = F - 1.2;
  S.box(tx0, tx1, TF - 0.3, TF, tz0, tz1, 0x4d4a45); wall(tx0, tx1, TF, CP, tz0 - 0.4, tz0, 0x6b6e72, false); S.box(tx0, tx1, F + 2.8, F + 3.0, tz0 + 0.02, tz0 + 0.4, 0x3a3a3a);
  for (let x = tx0; x < tx1; x += 0.7) S.box(x, x + 0.25, TF, TF + 0.15, tz0 + 1, tz1 - 1, 0x5d554b);
  for (const z of [-411.75, -410.25]) S.box(tx0, tx1, TF + 0.15, TF + 0.3, z - 0.05, z + 0.05, 0x9da3a8);
  for (const x of [tx0 - 6, tx1]) S.box(x, x + 6, TF, CP, tz0, tz1, 0x050506);   // tunnel mouths (dark)
  const carL = 18.2; for (let k = 0; k < 3; k++) { const x0 = tx0 + 3 + k * (carL + 0.6), x1 = x0 + carL; const yb = F - 0.95, zc = -411;
    S.box(x0, x1, yb, yb + 3.55, zc - 1.55, zc + 1.55, 0xc7cbd0); S.box(x0, x1, yb + 1.05, yb + 1.35, zc + 1.55, zc + 1.58, ORANGE); S.box(x0, x1, yb + 1.85, yb + 2.85, zc + 1.55, zc + 1.6, 0x1b2430);
    for (let d = 0; d < 4; d++) { const dx = x0 + 2.2 + d * 4.4; S.box(dx, dx + 1.3, yb + 0.25, yb + 2.95, zc + 1.56, zc + 1.62, 0xa9aeb4); S.box(dx + 0.1, dx + 1.2, yb + 1.7, yb + 2.7, zc + 1.6, zc + 1.64, 0x1b2430); }
    S.box(x0 + 0.5, x1 - 0.5, yb + 3.55, yb + 3.7, zc - 1.2, zc + 1.2, 0x9aa0a6);
    if (k === 0) { S.box(x0 - 0.5, x0, yb + 0.4, yb + 3.3, zc - 1.5, zc + 1.5, ORANGE); S.box(x0 - 0.52, x0 - 0.5, yb + 2.0, yb + 3.0, zc - 1.2, zc + 1.2, 0x10151c); L.box(x0 - 0.55, x0 - 0.5, yb + 0.9, yb + 1.1, zc - 1.2, zc - 0.8, 0xfff6c8); L.box(x0 - 0.55, x0 - 0.5, yb + 0.9, yb + 1.1, zc + 0.8, zc + 1.2, 0xfff6c8); } }

  const lit = S.mesh(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp })); lit.name = 'station'; scene.add(lit);
  const lamps = L.mesh(new THREE.MeshBasicMaterial({ vertexColors: true })); lamps.userData.outlineParameters = { visible: false }; scene.add(lamps);
  // supplies on the concourse
  STATION.loot = [{ type: 'm249', x: -255, z: -400, y: F }, { type: 'rpg', x: -253, z: -398, y: F }, { type: 'amr', x: -255, z: -396, y: F }, { kind: 'ammo', x: -238, z: -397, y: F }, { kind: 'ammo', x: -238, z: -401, y: F }, { kind: 'ammo', x: -290, z: -399, y: F }];
  STATION.floor = F; STATION.h0 = h0;
  return STATION;
}
