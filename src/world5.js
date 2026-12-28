// Map 5 "캠프 페이지 (양구)": a ROK base in a Gangwon mountain valley, the morning the North came through the tunnels.
// Layout follows the school plan: ops building (start) → along A hangar → runway road → helipad (escape).
import { decorate5 } from './deco45.js';
import * as THREE from 'three';
import { toonRamp } from './assets.js';
import { VSoup, Fort } from './station.js';

export const BOUNDS5 = { minX: -620, maxX: 620, minZ: -560, maxZ: 420 };
export const HELIPAD = { x: 252, z: -126 };
export const TUNNELS5 = [{ x: 150, z: -318, ri: 0 }, { x: -40, z: -336, ri: 7 }, { x: -236, z: -306, ri: 7 }];
// path the NK pour down (index 0 = tunnel above the helipad … last = the firing line, where the film ends and you start); the player walks it backwards
export const ROUTE5 = [[150, -306], [162, -248], [196, -186], [236, -132], [186, -99], [124, -99], [62, -99], [21, -100]];
// the firing range where the opening film trains (north side of the road, x 10..34): [x, z] of the pop-up targets, and the floodlight masts
export const RANGE5 = { targets: [[14, -121], [17.5, -125], [20.5, -119.5], [23, -128], [25.6, -122], [28.4, -126], [31, -120.5], [11, -131], [34, -131]], masts: [[4, -107.4, 1], [40, -107.4, 1], [-2, -156, -1], [50, -156, -1]] };
const FILM = typeof window !== 'undefined' && window.FILM;   // set only while the film is being recorded: the base is still in one piece
export const CPS5 = [[21.6, -101, '사격선 (방어선)'], [66, -99, 'C 격납고 앞 도로'], [122, -99, '연병장 앞 도로'], [184, -99, '헬기장 진입로'], [238, -116, '헬기 활주로 (탈출 지점)']];

const sm = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
// valley floor near 0, mountains on every side (higher and closer in the north, where the tunnels are)
export function height5(x, z) {
  let h = 0.6 * Math.sin(x * 0.021) * Math.sin(z * 0.017) + 0.4 * Math.sin(x * 0.047 + z * 0.031);
  const north = sm((-z - 205) / 170), south = sm((z - 150) / 220), west = sm((-x - 390) / 200), east = sm((x - 360) / 220);
  const ridge = 18 * Math.sin(x * 0.013 + 1.3) + 11 * Math.sin(x * 0.031) + 6 * Math.sin(z * 0.04 + x * 0.02);
  h += north * (150 + ridge) + south * (110 + ridge * 0.8) + west * (130 + ridge) + east * (120 + ridge * 0.9);
  // base area kept flat (runway, roads, buildings)
  const inBase = sm(1 - Math.max(Math.abs(x + 10) - 330, Math.abs(z + 40) - 140, 0) / 40);
  return h * (1 - inBase * 0.97);   /* flatter than the thickness of the painted roads: the ground used to come up through them in big blots */
}

class Soup { // merged vertex-coloured boxes
  constructor() { this.p = []; this.c = []; this.n = []; }
  quad(a, b, c, d, col) { const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize(); for (const v of [a, b, c, a, c, d]) { this.p.push(v.x, v.y, v.z); this.c.push(col.r, col.g, col.b); this.n.push(n.x, n.y, n.z); } }
  box(x0, x1, y0, y1, z0, z1, hex) { const c = new THREE.Color(hex), V = (x, y, z) => new THREE.Vector3(x, y, z);
    this.quad(V(x0, y1, z0), V(x0, y1, z1), V(x1, y1, z1), V(x1, y1, z0), c); this.quad(V(x0, y0, z0), V(x1, y0, z0), V(x1, y0, z1), V(x0, y0, z1), c);
    this.quad(V(x0, y0, z1), V(x1, y0, z1), V(x1, y1, z1), V(x0, y1, z1), c); this.quad(V(x1, y0, z0), V(x0, y0, z0), V(x0, y1, z0), V(x1, y1, z0), c);
    this.quad(V(x1, y0, z1), V(x1, y0, z0), V(x1, y1, z0), V(x1, y1, z1), c); this.quad(V(x0, y0, z0), V(x0, y0, z1), V(x0, y1, z1), V(x0, y1, z0), c); }
  prism(x0, x1, y0, y1, z0, z1, hex) { // gable roof along x
    const c = new THREE.Color(hex), V = (x, y, z) => new THREE.Vector3(x, y, z), zm = (z0 + z1) / 2;
    this.quad(V(x0, y0, z1), V(x1, y0, z1), V(x1, y1, zm), V(x0, y1, zm), c); this.quad(V(x1, y0, z0), V(x0, y0, z0), V(x0, y1, zm), V(x1, y1, zm), c);
    const t = (a, b, cc) => { const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(cc, a)).normalize(); for (const v of [a, b, cc]) { this.p.push(v.x, v.y, v.z); this.c.push(c.r, c.g, c.b); this.n.push(n.x, n.y, n.z); } };
    t(V(x0, y0, z0), V(x0, y0, z1), V(x0, y1, zm)); t(V(x1, y0, z1), V(x1, y0, z0), V(x1, y1, zm)); }
  arch(x0, x1, y0, z0, z1, r, hex, seg = 8) { // half-cylinder hangar roof along z (spanning x0..x1)
    const c = new THREE.Color(hex), cx = (x0 + x1) / 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
    for (let k = 0; k < seg; k++) { const a0 = Math.PI * k / seg, a1 = Math.PI * (k + 1) / seg; const p0 = [cx + Math.cos(a0) * r, y0 + Math.sin(a0) * r * 0.75], p1 = [cx + Math.cos(a1) * r, y0 + Math.sin(a1) * r * 0.75];
      this.quad(V(p0[0], p0[1], z1), V(p0[0], p0[1], z0), V(p1[0], p1[1], z0), V(p1[0], p1[1], z1), c); } }
  mesh(mat) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return new THREE.Mesh(g, mat); }
}

function label(scene, text, x, y, z, rotY, w = 8, bg = '#1d2a1e') {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const g = cv.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#e8e2c8'; g.lineWidth = 6; g.strokeRect(6, 6, 500, 116);
  g.fillStyle = '#f0ead2'; g.font = '800 58px "Noto Sans KR",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 68);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshToonMaterial({ map: t, gradientMap: toonRamp }));
  m.position.set(x, y, z); m.rotation.y = rotY; m.userData.outlineParameters = { visible: false }; scene.add(m);
}

export function buildCamp(scene, colliders) {
  const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp });
  // ---- terrain ----
  { const S = 8, X0 = -700, X1 = 700, Z0 = -640, Z1 = 500, nx = (X1 - X0) / S, nz = (Z1 - Z0) / S;
    const g = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, nx, nz); g.rotateX(-Math.PI / 2); g.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
    const pos = g.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i), h = height5(x, z); pos.setY(i, h);
      const n = Math.sin(x * 0.11) * Math.sin(z * 0.13) * 0.5 + 0.5;
      if (h > 60) c.setHex(h > 135 ? 0x8a8478 : 0x3f5a32).lerp(new THREE.Color(0x2f4428), n * 0.4); else if (h > 6) c.setHex(0x55703e).lerp(new THREE.Color(0x6f7a46), n); else c.setHex(0x6d7a48).lerp(new THREE.Color(0x837a58), n * 0.6);
      col.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const t = new THREE.Mesh(g, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp })); t.userData.outlineParameters = { visible: false }; scene.add(t); }

  const S = new Soup(), F = new Soup();   // buildings / flat ground paint
  const box = (x0, x1, y0, y1, z0, z1, hex, c = true) => { S.box(x0, x1, y0, y1, z0, z1, hex); if (c) colliders.push(new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1))); };
  const flat = (x0, x1, z0, z1, hex, y = 0.06) => F.box(x0, x1, y - 0.05, y, z0, z1, hex);
  // runway + taxi road + helipad apron
  flat(-290, 190, -152, -110, 0x3e3f42); for (let x = -270; x < 180; x += 24) flat(x, x + 12, -131.6, -130.4, 0xe9e6dc, 0.07);
  for (const z of [-149, -113]) flat(-290, 190, z - 0.4, z + 0.4, 0xe9e6dc, 0.07);
  for (let k = 0; k < 6; k++) { flat(-284 + k * 3, -282.5 + k * 3, -146, -134, 0xe9e6dc, 0.07); flat(-284 + k * 3, -282.5 + k * 3, -128, -116, 0xe9e6dc, 0.07); }
  flat(-310, 210, -104, -93, 0x4a4b4e); flat(-208, -198, -104, 60, 0x4a4b4e); flat(-210, -150, 34, 50, 0x4a4b4e);
  flat(200, 304, -164, -88, 0x6f6e69); for (const [hx, hz] of [[236, -126], [272, -126]]) { flat(hx - 9, hx + 9, hz - 9, hz + 9, 0x5d5c58, 0.07); flat(hx - 4, hx - 2.6, hz - 5, hz + 5, 0xf2d33a, 0.08); flat(hx + 2.6, hx + 4, hz - 5, hz + 5, 0xf2d33a, 0.08); flat(hx - 2.6, hx + 2.6, hz - 0.7, hz + 0.7, 0xf2d33a, 0.08); }
  // ---- buildings from the plan (name, x0, x1, z0, z1, height, colour) ----
  const B = [['군사작전 수행', -300, -210, -20, 80, 11, 0x7d8a7a], ['생활 시설', -340, -296, -160, -108, 8, 0x8b8672], ['A 격납고', -195, -165, -66, 60, 0, 0x6f7768], ['B 격납고', -150, -110, -66, -24, 0, 0x6c7466],
    ['발전소', -150, -112, 2, 16, 7, 0x8a8172], ['A 막사', -86, -64, -74, 10, 9, 0x9a9075], ['B 막사', -56, -34, -74, 10, 9, 0x958b70], ['C 격납고', 0, 34, -76, -46, 0, 0x6f7768], ['본부 (HQ)', -150, 24, 30, 50, 12, 0x8c907f]];
  for (const [name, x0, x1, z0, z1, h, hex] of B) {
    if (h === 0) { // arched hangar with the door facing the runway (north)
      const r = (x1 - x0) / 2; box(x0, x0 + 0.6, 0, 3, z0, z1, hex); box(x1 - 0.6, x1, 0, 3, z0, z1, hex); S.arch(x0, x1, 3, z0, z1, r, 0x5d6458, 10); box(x0, x1, 0, 3 + r * 0.75, z1 - 0.6, z1, hex);
      for (let k = 0; k < 10; k++) { const a = Math.PI * (k + 0.5) / 10; colliders.push(new THREE.Box3(new THREE.Vector3((x0 + x1) / 2 + Math.cos(a) * r - 1.6, 3 + Math.sin(a) * r * 0.75 - 0.4, z0), new THREE.Vector3((x0 + x1) / 2 + Math.cos(a) * r + 1.6, 3 + Math.sin(a) * r * 0.75 + 0.4, z1))); }
      S.box(x0 + 2, x1 - 2, 0, 3 + r * 0.55, z0 - 0.3, z0, 0x3b3f38);   // big dark door gap visual
      label(scene, name, (x0 + x1) / 2, 3 + r * 0.75 + 1.4, z0 - 0.5, Math.PI, 10);
    } else {
      box(x0, x1, 0, h, z0, z1, hex); S.box(x0 - 0.4, x1 + 0.4, h, h + 0.5, z0 - 0.4, z1 + 0.4, 0x4e5249);
      for (let y = 2; y < h - 1; y += 3.2) for (let x = x0 + 2; x < x1 - 2; x += 4) { S.box(x, x + 1.6, y, y + 1.4, z0 - 0.05, z0, 0x1f2a33); S.box(x, x + 1.6, y, y + 1.4, z1, z1 + 0.05, 0x1f2a33); }
      label(scene, name, (x0 + x1) / 2, Math.min(h - 1.2, 6), z0 - 0.08, Math.PI, Math.min(12, (x1 - x0) * 0.7));
    }
  }
  // ops building: open east door where the mission starts (gap kept free of colliders by a separate doorway)
  S.box(-210.05, -209.9, 0, 3.2, 36, 48, 0x2a2622);
  // power plant stacks
  for (const x of [-142, -122]) { S.box(x - 1.6, x + 1.6, 7, 22, 6, 12, 0x7a7266); colliders.push(new THREE.Box3(new THREE.Vector3(x - 1.6, 7, 6), new THREE.Vector3(x + 1.6, 22, 12))); }
  // perimeter fence with posts, watch towers at the corners, sandbag posts, a few vehicles
  const fence = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 4); for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n; S.box(x - 0.06, x + 0.06, 0, 2.6, z - 0.06, z + 0.06, 0x6f716c); }
    for (const y of [0.9, 1.7, 2.5]) S.box(Math.min(x0, x1) - 0.02, Math.max(x0, x1) + 0.02, y, y + 0.03, Math.min(z0, z1) - 0.02, Math.max(z0, z1) + 0.02, 0x8d8f8a); };
  fence(-350, -180, 330, -180); fence(-350, 100, 330, 100); fence(-350, -180, -350, 100); fence(330, -180, 330, 100);
  for (const [x, z] of [[-346, -176], [326, -176], [-346, 96], [326, 96]]) { for (const dx of [-1.4, 1.4]) for (const dz of [-1.4, 1.4]) S.box(x + dx - 0.12, x + dx + 0.12, 0, 7, z + dz - 0.12, z + dz + 0.12, 0x5a5448); S.box(x - 2, x + 2, 7, 7.3, z - 2, z + 2, 0x4e4840); S.box(x - 2, x + 2, 7.3, 8.3, z - 2, z - 1.8, 0x6a6254); S.prism(x - 2.4, x + 2.4, 9.6, 11, z - 2.4, z + 2.4, 0x3f3a33); }
  for (const [x, z] of [[-230, -96], [-120, -108], [20, -88], [150, -108], [214, -100]]) { S.box(x - 2.2, x + 2.2, 0, 1.1, z - 0.4, z + 0.4, 0xa68f63); colliders.push(new THREE.Box3(new THREE.Vector3(x - 2.2, 0, z - 0.4), new THREE.Vector3(x + 2.2, 1.1, z + 0.4))); }
  for (const [x, z, a] of [[-100, -92, 0], [-20, 20, 1], [70, -60, 0], [-250, 90, 1]]) { const w = a ? 2.2 : 5, d = a ? 5 : 2.2; box(x - w / 2, x + w / 2, 0.4, 2.3, z - d / 2, z + d / 2, 0x4d5a3c); S.box(x - w / 2 + 0.2, x + w / 2 - 0.2, 2.3, 3.1, z - d / 2 + 0.2, z + d / 2 - 0.2, 0x5a6646); }
  // two KF-16 shelters' wreckage burning on the runway
  if (!FILM) for (const [x, z] of [[-60, -132], [70, -128]]) { S.box(x - 7, x + 7, 0, 1.0, z - 1.3, z + 1.3, 0x2b2a28); S.box(x - 1.5, x + 1.5, 0, 0.6, z - 5, z + 5, 0x2b2a28); S.box(x + 4, x + 6, 1, 3.4, z - 0.2, z + 0.2, 0x252422); colliders.push(new THREE.Box3(new THREE.Vector3(x - 7, 0, z - 1.3), new THREE.Vector3(x + 7, 1.0, z + 1.3))); }
  label(scene, 'KF 활주로', -260, 0.15, -104.6, Math.PI, 14, '#3e3f42');
  // ---- NK tunnel mouths in the northern hillside ----
  for (const t of TUNNELS5) { const y = height5(t.x, t.z); S.box(t.x - 5, t.x + 5, y - 1, y + 6.5, t.z - 6, t.z - 2, 0x8d8a80); S.box(t.x - 3.4, t.x + 3.4, y - 0.5, y + 4.6, t.z - 2.05, t.z - 1.95, 0x07070a); S.box(t.x - 4, t.x + 4, y - 0.4, y + 0.05, t.z - 2, t.z + 8, 0x5f5747);
    for (const dx of [-4.2, 3.4]) colliders.push(new THREE.Box3(new THREE.Vector3(t.x + dx, y - 1, t.z - 6), new THREE.Vector3(t.x + dx + 0.8, y + 6.5, t.z - 2))); }
  // pines on the slopes
  { let s = 51; const R = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let k = 0; k < 520; k++) { const x = -660 + R() * 1320, z = -600 + R() * 1060; if (x > -360 && x < 340 && z > -190 && z < 110) continue; const y = height5(x, z); if (y > 150) continue; const h = 6 + R() * 7;
      S.box(x - 0.25, x + 0.25, y, y + h * 0.4, z - 0.25, z + 0.25, 0x4a3a2a); S.box(x - h * 0.22, x + h * 0.22, y + h * 0.3, y + h * 0.75, z - h * 0.22, z + h * 0.22, R() < 0.5 ? 0x2f4a2a : 0x36542e); S.box(x - h * 0.12, x + h * 0.12, y + h * 0.75, y + h, z - h * 0.12, z + h * 0.12, 0x2c4527); } }

  // ---- cover all along the escape route: sandbags, concrete barriers, MG nests, crates (heights follow the ground) ----
  { const O = new VSoup(), col = (x0, x1, y0, y1, z0, z1, poly) => { const b = new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)); if (poly) b.poly = poly; colliders.push(b); };
    const f = Fort(O, col), hy = (x, z) => height5(x, z);
    for (const z of [26, 4, -18, -44]) { f.bags(-207.5, z, -207.5, z - 4, hy(-207.5, z)); f.bags(-198.6, z - 9, -198.6, z - 13, hy(-198.6, z - 9)); }
    f.crates(-206.5, -56, 0, 3); f.nest(-200, -86, 0, 0);
    for (let x = -180, k = 0; x < 200; x += 34, k++) { const z = k % 2 ? -105 : -93; if (k % 3 === 0) f.jersey(x, z, x + 7, z, 0); else f.bags(x, z, x + 5, z, 0); if (k % 4 === 1) f.crates(x + 9, k % 2 ? -91 : -107, 0, 2); }
    for (const [x, z, yaw] of [[-120, -88, Math.PI], [40, -110, 0], [150, -88, Math.PI]]) f.nest(x, z, 0, yaw);
    for (let x = -240; x < 170; x += 26) f.hedgehog(x, -128 + ((x / 26) % 2 ? 8 : -6), 0);
    // helipad: a sandbag ring with gaps so you can hold the pad
    for (let k = 0; k < 10; k++) { if (k === 4 || k === 7 || k === 0) continue; const a0 = k / 10 * Math.PI * 2, a1 = (k + 0.7) / 10 * Math.PI * 2, R = 30;
      f.bags(HELIPAD.x + Math.cos(a0) * R, HELIPAD.z + Math.sin(a0) * R, HELIPAD.x + Math.cos(a1) * R, HELIPAD.z + Math.sin(a1) * R, 0); }
    // firing range: a low sandbag line, tyres, concrete blocks between the lanes, targets, four floodlight masts
    f.bags(10, -106.4, 15.5, -106.4, 0, 3); f.bags(16.5, -106.4, 27.5, -106.4, 0, 3); f.bags(28.5, -106.4, 34, -106.4, 0, 3); f.jersey(8.5, -124, 8.5, -118, 0); f.jersey(36.5, -124, 36.5, -118, 0);
    for (const [x, z] of [[18.8, -116], [27, -117.2]]) for (let q = 0; q < 3; q++) S.box(x - 0.5, x + 0.5, q * 0.28, q * 0.28 + 0.24, z - 0.5, z + 0.5, 0x1b1c1e);
    if (!FILM) for (const [x, z] of RANGE5.targets) { S.box(x - 0.05, x + 0.05, 0, 0.7, z - 0.05, z, 0x4a3a2a); S.box(x - 0.27, x + 0.27, 0.6, 1.4, z, z + 0.04, 0xe8e2d2); S.box(x - 0.13, x + 0.13, 1.4, 1.72, z, z + 0.04, 0xe8e2d2); S.box(x - 0.16, x + 0.16, 0.84, 1.16, z + 0.04, z + 0.05, 0xc2352b); S.box(x - 0.06, x + 0.06, 0.94, 1.06, z + 0.05, z + 0.06, 0xe8e2d2); }
    for (const [x, z, s] of RANGE5.masts) { const y = hy(x, z); S.box(x - 0.12, x + 0.12, y, y + 9, z - 0.12, z + 0.12, 0x565d61); S.box(x - 1.3, x + 1.3, y + 8.7, y + 9.0, z - 0.1, z + 0.1, 0x565d61); for (const d of [-1, 0, 1]) S.box(x + d * 0.9 - 0.35, x + d * 0.9 + 0.35, y + 9, y + 9.6, z - 0.15, z + 0.15, 0x3a4045); col(x - 0.15, x + 0.15, 0, 9, z - 0.15, z + 0.15); }
    label(scene, '사격장', 34.6, 1.7, -103.9, 0, 2.4, '#23405e');
    f.drum(-195, -100, 0); f.drum(60, -92, 0); f.drum(205, -112, 0, 0x34452a);
    const om = O.mesh(mat); om.name = 'campCover'; scene.add(om); }
  const deco = decorate5(scene, colliders, height5);
  const bm = S.mesh(mat); bm.name = 'camp'; scene.add(bm);
  const fm = F.mesh(mat); fm.userData.outlineParameters = { visible: false }; scene.add(fm);
  return { deco, plumes: [[-180, -10], [-130, -45], [-60, -132], [70, -128], [-75, -30], [17, -60]].map(([x, z]) => new THREE.Vector3(x, height5(x, z) + 14, z)) };
}
