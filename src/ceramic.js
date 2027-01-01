// Ceramic inserts: armour plates that are pushed into the vest with Q. The user's Blockbench sketch (FBX 파일/세라믹 인서트.bbmodel) gave the shape: a tall plate with
// two cut corners on each side of the top, thicker towards the bottom, and a bar across the upper part. Everything here is modelled anew from that outline:
// a curved plate with a rubber edge, a field of hexagonal ceramic tiles, webbing with stitches, a pull loop. Units: cm. +Z = strike face, +Y = up, origin = middle.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toonRamp } from './assets.js';
import { groundAt } from './world.js';
import { sfx } from './audio.js';

export const PLATE = 50, WORN = 3, CARRY = 5, FIT = 1.15;   // what one insert stops, how many fit in the vest, how many you can carry, seconds to push one in
const C = { shell: 0x4c5440, back: 0x2c302c, rubber: 0x191b1d, tile: [0xd3d0c2, 0xc6c3b6, 0xdcd9cc], web: 0x343a30, stitch: 0x8d927c, tag: 0xe08a2c, loop: 0x23261f };
const OUT = [[-4.5, -3], [4.5, -3], [5, -2.4], [5, 6], [4, 8], [2, 10], [-2, 10], [-4, 8], [-5, 6], [-5, -2.4]].map(([x, y]) => [x * 2.4, (y - 3.5) * 2.4]);   // the outline of the sketch, in cm
const bow = x => -0.0105 * x * x, front = (x, y) => bow(x) + 0.75 + 0.75 * (1 - (y + 15.6) / 31.2), rear = x => bow(x) - 0.75;
const inside = (x, y, k) => { let r = false; for (let i = 0, j = OUT.length - 1; i < OUT.length; j = i++) { const a = OUT[i], b = OUT[j]; if ((a[1] * k > y) !== (b[1] * k > y) && x < (b[0] * k - a[0] * k) * (y - a[1] * k) / (b[1] * k - a[1] * k) + a[0] * k) r = !r; } return r; };

const made = {};
export function ceramicGeometry(low = false) {
  if (made[low]) return made[low]; const L = [], col = new THREE.Color();
  const put = (g, hex) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); col.set(hex); const a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) col.toArray(a, i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); L.push(g); };
  const box = (w, h, d, x, y, z, hex, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rz) g.rotateZ(rz); g.rotateY(Math.atan(0.021 * x)); g.translate(x, y, z); put(g, hex); };
  // ---- the shell: rings of the outline, from the middle of the front over the edge to the middle of the back
  const P = []; for (let i = 0; i < OUT.length; i++) { const a = OUT[i], b = OUT[(i + 1) % OUT.length], n = low ? 1 : Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.4)); for (let k = 0; k < n; k++) P.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
  const ring = (k, f) => P.map(([x, y]) => { const X = x * k, Y = y * k; return [X, Y, f(X, Y)]; }), band = (A, B, hex) => { const v = []; for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length; v.push(...A[i], ...B[i], ...B[j], ...A[i], ...B[j], ...A[j]); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)); g.computeVertexNormals(); put(g, hex); };
  const R = [[0.001, front, C.shell], [0.45, front, C.shell], [0.93, front, C.rubber], [0.985, (x, y) => front(x, y) + 0.12, C.rubber], [1, (x, y) => front(x, y) - 0.35, C.rubber], [1, x => rear(x) + 0.3, C.rubber], [0.95, rear, C.back], [0.5, rear, C.back], [0.001, rear, null]];
  for (let i = 0; i < R.length - 1; i++) band(ring(R[i][0], R[i][1]), ring(R[i + 1][0], R[i + 1][1]), R[i][2]);
  // ---- the strike face: ceramic tiles, each one a little different
  if (low) box(18, 18, 0.5, 0, -4.4, 1.0, C.tile[0]); else { const r = 1.72, dx = r * Math.sqrt(3) + 0.16, dy = r * 1.5 + 0.14; let n = 0; for (let j = -9; j <= 9; j++) for (let i = -6; i <= 6; i++) { const x = (i + (j & 1 ? 0.5 : 0)) * dx, y = -4.6 + j * dy; if (y > 5.2 || ![0, 1, 2, 3, 4, 5].every(q => inside(x + Math.sin(q * 1.0472) * r, y + Math.cos(q * 1.0472) * r, 0.91))) continue;
      const g = new THREE.CylinderGeometry(r * 0.86, r, 0.42, 6); g.rotateX(Math.PI / 2); g.rotateY(Math.atan(0.021 * x)); g.translate(x, y, front(x, y) + 0.14); put(g, C.tile[(n++ * 7 + j * j) % 3]); } }
  // ---- the bar of the sketch became webbing with stitches, and an orange tag to find it by
  const seg = low ? 1 : 7, w = 19.2 / seg; for (let i = 0; i < seg; i++) { const x = (i - (seg - 1) / 2) * w; box(w + 0.1, 3.9, 0.55, x, 8.1, front(x, 8.1) + 0.3, C.web); if (!low) for (const y of [6.55, 9.65]) for (const q of [-0.75, 0.25]) box(0.62, 0.16, 0.1, x + q, y, front(x + q, y) + 0.62, C.stitch); }
  if (!low) { box(3.1, 1.5, 0.24, 6.3, 8.1, front(6.3, 8.1) + 0.62, C.tag); for (const s of [-1, 1]) { box(1.3, 4.4, 0.5, s * 2.5, 13.2, front(2.5, 13.2) + 0.25, C.loop, s * 0.06); const g = new THREE.CylinderGeometry(0.34, 0.34, 0.5, 8); g.rotateX(Math.PI / 2); g.translate(s * 8.6, 8.1, front(8.6, 8.1) + 0.6); put(g, C.stitch); } box(6.2, 1.3, 0.5, 0, 15.6, front(0, 15.6) + 0.25, C.loop); }
  const g = mergeGeometries(L); g.computeBoundingSphere(); return made[low] = g;
}
let paint = null; export const ceramicMat = () => paint || (paint = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp }));
// the one you hold in front of your eyes also carries a printed label
export function ceramicInHand() {
  const G = new THREE.Group(); G.add(new THREE.Mesh(ceramicGeometry(), ceramicMat())); const c = document.createElement('canvas'); c.width = 256; c.height = 72; const x = c.getContext('2d'); x.fillStyle = '#e9e5d6'; x.font = '900 31px system-ui,sans-serif'; x.fillText('CERAMIC INSERT', 4, 32, 248); x.fillStyle = '#e59a3c'; x.font = '800 22px system-ui,sans-serif'; x.fillText('STRIKE FACE', 4, 62, 150);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(11, 3.1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); m.position.set(-2.6, 8.1, front(3.4, 8.1) + 0.84); m.userData.outlineParameters = { visible: false }; G.add(m); G.scale.setScalar(0.01); return G;
}

// inserts lying on the ground: what fallen soldiers leave behind. Walking over one is enough
export class Inserts {
  constructor(g) { this.g = g; this.L = []; this.pool = []; this.glow = new THREE.SpriteMaterial({ map: g.fx.glowTex, color: 0x6fd0ff, transparent: true, depthWrite: false, opacity: 0.5 }); this.full = 0; }
  reset() { for (const d of this.L) this.hide(d.o); this.L.length = 0; }
  hide(o) { this.g.scene.remove(o); this.pool.push(o); }
  drop(pos) {
    if (this.L.length > 11) this.hide(this.L.shift().o); let o = this.pool.pop(); if (!o) { o = new THREE.Mesh(ceramicGeometry(true), ceramicMat()); o.scale.setScalar(0.018); const s = new THREE.Sprite(this.glow); s.scale.setScalar(60); o.add(s); }
    const a = Math.random() * 6.283, x = pos.x + Math.cos(a) * 0.7, z = pos.z + Math.sin(a) * 0.7, y = groundAt(x, z, pos.y + 0.5); o.position.set(x, y + 0.14, z); o.rotation.set(-1.25, Math.random() * 6.283, 0, 'YXZ'); this.g.scene.add(o); this.L.push({ o, t: 75 });
  }
  // every fifth man you bring down had one that is still good
  fallen(pos, k = 0.2) { if (Math.random() < k) this.drop(pos); }
  update(dt) {
    const p = this.g.player; this.full -= dt; if (!p) return;
    for (let i = this.L.length - 1; i >= 0; i--) { const d = this.L[i], q = d.o.position; if ((d.t -= dt) <= 0) { this.hide(d.o); this.L.splice(i, 1); continue; } d.o.visible = d.t > 6 || (d.t * 4 | 0) % 2 === 0;
      if (!p.alive || p.inVehicle || p.inJet || Math.abs(q.x - p.pos.x) > 1.6 || Math.abs(q.z - p.pos.z) > 1.6 || Math.abs(q.y - p.y) > 1.6) continue;
      if (p.takeInsert(1)) { this.hide(d.o); this.L.splice(i, 1); sfx.pickup(); } else if (this.full <= 0) { this.full = 6; this.g.hud.toast(`세라믹 인서트는 ${CARRY}장까지 들 수 있어요`); } }
  }
}
