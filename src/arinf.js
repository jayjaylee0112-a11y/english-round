// AR-INF: the user's own rifle. His Blockbench sketch (FBX 파일/AR_INF.bbmodel) gave the idea: a bridge that floats over the receiver on a slanted leg,
// a collar between receiver and handguard, a handguard that gets thinner towards the front, a tall front sight, a pointed muzzle, a deep slanted stock.
// Everything here is modelled anew, part by part. Units: cm. +Z = barrel, +Y = up, origin = pistol grip. The left side of the gun is +X.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const C = { steel: 0x24272c, dark: 0x121417, olive: 0x45463c, bare: 0x565b62, ring: 0x343941, brass: 0xb98a3e, bronze: 0x71562c, glow: 0x7dffa0, white: 0xb9bdb6, rubber: 0x17181a };
/* sight: the eye looks 3 cm above this point, so that is `line` (ring and front post) minus 3 */
export const INF = { h: 8.6, muzzle: 71, sight: [14.2, 11], line: 17.2 };

export function arinfGeometry(low = false) {
  const L = [], col = new THREE.Color(), seg = low ? 6 : 14;
  const put = (g, hex, edge = 1) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); if (g.groups) g.clearGroups(); const n = g.attributes.normal, a = new Float32Array(n.count * 3); col.set(hex);
    for (let i = 0; i < n.count; i++) { const x = Math.abs(n.getX(i)), k = edge !== 1 && x > 0.2 && x < 0.96 ? edge : 1; a[i * 3] = Math.min(1, col.r * k); a[i * 3 + 1] = Math.min(1, col.g * k); a[i * 3 + 2] = Math.min(1, col.b * k); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); L.push(g); };
  // a plate cut out of the side view: points are [forward, up]; its edges are broken and worn a little brighter
  const plate = (pts, w, hex, { x = 0, b = 0.28, holes = [], edge = 1.7 } = {}) => { const P = l => l.map(([z, y]) => new THREE.Vector2(z, y)), s = new THREE.Shape(P(pts)); for (const h of holes) s.holes.push(new THREE.Path(P(h)));
    const g = new THREE.ExtrudeGeometry(s, { depth: w - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1, curveSegments: 1 }); g.translate(0, 0, -(w - 2 * b) / 2); g.rotateY(-Math.PI / 2); g.translate(x, 0, 0); put(g, hex, edge); };
  const box = (w, h, d, x, y, z, hex, rx = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z); put(g, hex); };
  const turned = (pts, y, hex, n = seg, x = 0) => { const g = new THREE.LatheGeometry(pts.map(([z, r]) => new THREE.Vector2(Math.max(0.001, r), z)), n); g.rotateX(Math.PI / 2); g.translate(x, y, 0); put(g, hex); };   // turned on a lathe along the barrel: [forward, radius]
  const pin = (r, len, x, y, z, hex, n = low ? 5 : 10) => { const g = new THREE.CylinderGeometry(r, r, len, n); g.rotateZ(Math.PI / 2); g.translate(x, y, z); put(g, hex); };   // a pin or knob across the gun
  const both = f => { f(1); f(-1); }, B = INF.h;

  // ---- lower receiver with a flared magazine well
  plate([[-6.4, 7.3], [-6.4, 5.0], [-3.2, 3.7], [7.4, 3.7], [7.9, 0.9], [8.2, 0.2], [15.4, 0.2], [15.0, 1.6], [15.0, 7.3]], 2.7, C.steel);
  plate([[7.7, 0.9], [7.7, -0.2], [15.8, -0.2], [15.8, 0.9]], 3.3, C.olive, { b: 0.35 });
  // ---- upper receiver: slanted at both ends like in the sketch
  plate([[-7.0, 7.2], [-5.6, 11.2], [13.0, 11.2], [15.6, 9.8], [15.6, 7.2]], 3.3, C.steel, { b: 0.62 });
  // ---- the bridge: a bar that floats over the receiver, slanted leg behind, upright leg in front
  plate([[-5.4, 10.9], [-2.6, 15.4], [12.4, 15.4], [14.0, 14.2], [13.2, 10.9]], 1.9, C.olive, { b: 0.42, holes: [[[-2.4, 11.5], [-1.0, 13.7], [11.0, 13.7], [10.6, 11.5]]] });
  for (let z = 2.2; z < 12.4; z += low ? 3 : 1.02) box(2.1, 0.42, low ? 1.5 : 0.52, 0, 15.6, z, C.steel);
  // ---- rear sight: ring between two ears, knob for the wind
  both(s => plate([[-2.6, 15.2], [-2.2, 18.0], [-0.8, 18.0], [0.6, 15.2]], 0.34, C.steel, { x: s * 1.32, b: 0.08 }));
  { const g = new THREE.TorusGeometry(1.12, 0.17, low ? 4 : 7, low ? 10 : 22); g.translate(0, INF.line, -1.5); put(g, C.dark); } box(1.0, 0.9, 0.5, 0, 15.9, -1.5, C.steel); pin(0.52, 0.5, -1.72, 16.4, -1.4, C.bare);
  // ---- collar (barrel nut) between receiver and handguard
  turned([[15.4, 0], [15.4, 1.72], [16.0, 2.0], [17.6, 2.0], [18.2, 1.72], [18.2, 0]], B, C.bare, low ? 8 : 16);
  if (!low) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; box(0.42, 0.3, 1.3, Math.cos(a) * 2.0, B + Math.sin(a) * 2.0, 16.8, C.steel, 0, a + Math.PI / 2); }
  // ---- handguard: thinner towards the front, five slanted windows, the hot gas tube behind them
  { const H = []; for (let i = 0; i < 5; i++) { const z = 20.6 + i * 4.7, k = i / 5, lo = 6.4 + k * 0.9, hi = 10.1 - k * 0.45; H.push([[z, lo], [z + 1.1, hi], [z + 3.4, hi], [z + 2.3, lo]]); }
    plate([[18.0, 11.5], [44.6, 10.7], [45.4, 10.0], [45.4, 7.3], [44.6, 6.6], [18.0, 5.0]], 4.3, C.olive, { b: 0.85, holes: H, edge: 1.35 }); }
  turned([[18, 0], [18, 1.35], [45, 1.35], [45, 0]], B, C.dark, low ? 6 : 12); if (!low) turned([[18, 0], [18, 0.42], [46, 0.42], [46, 0]], B + 1.15, C.bronze, 8);
  if (!low) for (let i = 0; i < 6; i++) turned([[20.2 + i * 4.7, 1.35], [20.4 + i * 4.7, 1.52], [20.9 + i * 4.7, 1.52], [21.1 + i * 4.7, 1.35]], B, C.bare, 12);
  box(1.9, 0.5, 25.4, 0, 11.35, 31.2, C.steel, 0.03); for (let z = 19.4; z < 43.6; z += low ? 4 : 1.02) box(2.1, 0.42, low ? 2 : 0.52, 0, 11.98 - (z - 18) * 0.0301, z, C.steel, 0.03);
  plate([[36.6, 6.4], [39.4, 3.2], [41.0, 3.2], [42.4, 6.8]], 2.0, C.steel, { b: 0.4 });   // hand stop
  both(s => { if (!low) for (const z of [19.4, 43.4]) pin(0.42, 0.24, s * 2.18, 8.5, z, C.bare, 6); });
  // ---- front sight: a tall tower with a window, ears, and a post with a glowing tip
  plate([[44.8, 7.0], [45.2, 10.6], [47.6, 15.4], [49.4, 15.4], [50.4, 10.6], [50.4, 7.0]], 1.8, C.steel, { b: 0.3, holes: low ? [] : [[[46.8, 11.0], [48.1, 13.8], [48.8, 13.8], [49.2, 11.0]]] });
  both(s => plate([[47.4, 15.2], [47.2, 18.1], [48.2, 18.1], [49.6, 15.2]], 0.3, C.steel, { x: s * 0.98, b: 0.07 })); box(0.26, 1.95, 0.26, 0, 16.1, 48.4, C.dark); box(0.3, 0.3, 0.32, 0, 17.05, 48.3, C.glow);
  turned([[44.6, 0], [44.6, 1.7], [50.6, 1.7], [51.2, 1.3], [51.2, 0]], B, C.steel); turned([[50, 0], [50, 0.62], [52.2, 0.62], [52.5, 0.4], [52.5, 0]], B + 2.0, C.bare, low ? 5 : 10);
  // ---- barrel: a heavy front part with cooling rings, then the pointed muzzle brake of the sketch
  turned([[51, 1.02], [60.6, 1.02], [60.8, 0.86], [63.4, 0.86]], B, C.steel); if (!low) for (let z = 53; z < 60; z += 1.15) turned([[z, 1.0], [z + 0.12, 1.24], [z + 0.55, 1.24], [z + 0.67, 1.0]], B, C.ring, 14);
  turned([[62.9, 0.86], [62.9, 1.3], [63.4, 1.3], [63.4, 0.86]], B, C.bronze); turned([[63.4, 1.0], [63.7, 1.5], [68.0, 1.5], [70.4, 0.98], [71, 0.92], [71, 0.5], [69.5, 0.45], [69.5, 0]], B, C.steel);
  both(s => { for (const z of low ? [65.8] : [64.8, 66.1, 67.4]) box(0.5, 1.35, low ? 2.8 : 0.62, s * 1.36, B, z, C.dark, -0.35); }); if (!low) for (const z of [64.8, 66.1, 67.4]) box(1.0, 0.4, 0.5, 0, B + 1.36, z, C.dark);
  // ---- pistol grip, leaning back, with finger grooves and ribs
  plate([[-3.4, 4.1], [2.6, 4.1], [2.0, 1.6], [1.0, 1.1], [1.2, -0.6], [0.0, -1.3], [0.2, -3.0], [-1.0, -3.8], [-0.9, -5.4], [-2.2, -7.6], [-6.6, -6.7], [-5.6, -4.4], [-4.2, 0.6], [-4.8, 2.4]], 2.8, C.olive, { b: 0.6, edge: 1.3 });
  if (!low) both(s => { for (let i = 0; i < 7; i++) box(0.16, 0.22, 2.7, s * 1.42, 0.6 - i * 0.85, -1.7 - i * 0.33, C.dark, 0.32); }); plate([[-6.9, -6.5], [-2.0, -7.5], [-2.2, -8.1], [-7.1, -7.1]], 2.9, C.steel, { b: 0.2 });
  // ---- trigger and its guard
  plate([[1.6, 4.0], [2.4, 0.9], [3.4, 0.3], [6.6, 0.3], [8.3, 1.2], [8.3, 4.0]], 1.3, C.steel, { b: 0.18, holes: [[[2.5, 3.7], [3.1, 1.4], [3.7, 0.9], [6.4, 0.9], [7.5, 1.6], [7.5, 3.7]]] }); plate([[4.2, 4.0], [4.4, 2.6], [5.3, 1.3], [5.7, 1.5], [5.2, 2.8], [5.3, 4.0]], 0.7, C.bronze, { b: 0.1 });
  // ---- magazine: forty rounds, curved forward, with a window that shows the cartridges
  { const at = k => { const y = 0.6 - k * 16.2; return [8.5 + k * 1.2 + k * k * 3.4, y]; }, F = [], K = []; for (let i = 0; i <= (low ? 3 : 7); i++) { const [z, y] = at(i / (low ? 3 : 7)); K.push([z, y - i * 0.05]); F.push([z + 6.1, y + 0.55]); } plate([...K, ...F.reverse()], 2.35, C.steel, { b: 0.4 });
    for (let i = 1; i < (low ? 3 : 7); i++) { const k = i / (low ? 3 : 7), [z, y] = at(k), a = -0.09 - k * 0.28; box(2.6, 0.42, 5.2, 0, y + 0.2, z + 3.05, C.dark, a); }
    { const [z, y] = at(1); plate([[z - 0.6, y + 0.2], [z + 6.6, y + 1.0], [z + 6.8, y - 0.2], [z - 0.4, y - 1.1]], 2.9, C.bronze, { b: 0.3 }); }
    if (!low) both(s => { for (let i = 0; i < 9; i++) { const k = 0.15 + i * 0.088, [z, y] = at(k); box(0.2, 0.8, 1.9, s * 1.14, y + 0.2, z + 1.5, C.brass, -0.12 - k * 0.3); box(0.18, 0.5, 0.9, s * 1.13, y + 0.36 + 0.02 * i, z + 2.9, C.bronze, -0.12 - k * 0.3); } }); }
  // ---- stock: tube, a deep slanted frame with a window, cheek rest, rubber pad
  turned([[-21, 0], [-21, 1.55], [-6.6, 1.55], [-6.4, 1.9], [-5.6, 1.9], [-5.6, 0]], B, C.steel); if (!low) for (let i = 0; i < 5; i++) turned([[-9.6 - i * 2.2, 1.5], [-9.7 - i * 2.2, 1.7], [-10.2 - i * 2.2, 1.7], [-10.3 - i * 2.2, 1.5]], B, C.bare, 12);
  plate([[-9.4, 10.5], [-10.4, 11.2], [-28.2, 11.2], [-28.8, 10.6], [-28.8, -1.4], [-27.8, -2.0], [-25.8, -1.5], [-14.6, 5.7], [-9.4, 6.5]], 3.1, C.olive, { b: 0.55, edge: 1.35, holes: [[[-15.6, 6.7], [-25.8, 6.7], [-25.8, 0.7]]] });
  plate([[-12.2, 11.0], [-13.4, 12.3], [-25.0, 12.3], [-26.4, 11.0]], 2.5, C.steel, { b: 0.5 }); plate([[-28.7, 10.9], [-30.1, 10.4], [-30.4, 4.6], [-30.0, -1.4], [-28.7, -1.8]], 3.3, C.rubber, { b: 0.4 });
  if (!low) { for (let i = 0; i < 9; i++) box(2.6, 0.3, 0.3, 0, 9.4 - i * 1.25, -30.25, C.dark); both(s => { for (const [z, y] of [[-12, 8.6], [-27.4, 9.6], [-27.4, 0.6]]) pin(0.4, 0.2, s * 1.58, y, z, C.bare, 6); }); const g = new THREE.TorusGeometry(0.85, 0.16, 5, 12); g.rotateY(Math.PI / 2); g.translate(0, -2.6, -27.2); put(g, C.bare); }
  // ---- right side: ejection port with a cartridge in it, dust cover, brass deflector, forward assist. Left side: bolt catch, selector, name
  box(0.2, 1.75, 6.6, -1.62, 9.3, 7.2, C.dark); box(0.3, 0.7, 4.4, -1.62, 9.35, 7.0, C.brass); if (!low) { box(0.24, 1.3, 6.4, -1.95, 7.9, 7.2, C.bare, 0, 0.5); plate([[1.2, 8.4], [3.4, 8.4], [3.4, 10.6], [2.4, 10.6]], 1.0, C.steel, { x: -1.9, b: 0.2 });
    { const g = new THREE.CylinderGeometry(0.62, 0.62, 2.4, 10); g.rotateX(Math.PI / 2); g.rotateY(0.45); g.translate(-2.1, 9.6, -1.4); put(g, C.bare); }
    both(s => { for (const [z, y, r] of [[-4.6, 6.2, 0.42], [13.6, 6.2, 0.42], [2.2, 5.6, 0.26], [5.2, 5.6, 0.26]]) pin(r, 0.22, s * 1.42, y, z, C.bare); pin(0.62, 0.3, s * 1.46, 5.3, -1.0, C.bare); box(0.24, 0.42, 2.0, s * 1.64, 5.45, -0.1, C.bare, -0.2); }); pin(0.5, 0.3, -1.46, 4.5, 6.6, C.bronze);
    box(0.24, 2.3, 0.8, 1.5, 6.4, 7.8, C.bare); box(0.3, 0.9, 1.2, 1.52, 7.2, 7.8, C.bare); box(2.6, 0.5, 0.9, 0, 11.35, -6.4, C.steel); both(s => box(1.1, 0.55, 1.2, s * 1.7, 11.35, -6.2, C.steel));   // charging handle
    // the letters INF, milled into the well on both sides
    both(s => { const X = s * 1.4, put1 = (z, y, h, d, a = 0) => box(0.12, h, d, X, y, s > 0 ? 11.5 - z * 1 : 11.5 + z, C.white, s > 0 ? a : -a), y = 3.0; put1(-1.9, y, 1.7, 0.3); put1(-1.15, y, 1.7, 0.28); put1(0.05, y, 1.7, 0.28); put1(-0.55, y, 1.95, 0.28, 0.6); put1(0.85, y, 1.7, 0.3); put1(1.4, y + 0.7, 0.3, 1.0); put1(1.25, y + 0.02, 0.28, 0.75); });
  }
  const g = mergeGeometries(L); g.computeBoundingSphere(); return g;
}
