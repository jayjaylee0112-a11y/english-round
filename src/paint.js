// Part-by-part paint jobs for models that come as one merged mesh (tanks, the Slingshot, the RPG-7).
// Every triangle gets a colour from its position / normal / the connected piece it belongs to, plus a 3-tone camo.
import * as THREE from 'three';

export const SCHEMES = {
  ally: { base: 0x58603f, c2: 0x7d6e48, c3: 0x2d3325, track: 0x222220, wheel: 0x3c3e36, metal: 0x30322c, under: 0x2a2b26 },
  nk: { base: 0x4a5434, c2: 0x6a5a38, c3: 0x272a20, track: 0x20201e, wheel: 0x393a33, metal: 0x2c2e28, under: 0x262722 },
  aa: { base: 0x56603f, c2: 0x6f6544, c3: 0x2b2f24, track: 0x2a2a27, wheel: 0x3b3d36, metal: 0x2e302a, under: 0x34362f, pod: 0x6c7748, hole: 0x161714 },
};
const C = new THREE.Color();
// crisp camo blobs in model space
function camo(x, y, z, s) {
  const n = Math.sin(x * 1.25 + z * 0.62 + 0.4) + Math.sin(z * 1.05 - y * 1.6 + 1.3) + 0.8 * Math.sin(x * 0.7 - z * 1.45 + 2.1) + 0.5 * Math.sin(y * 2.3 + x * 1.9);
  return n > 1.05 ? s.c2 : n < -1.15 ? s.c3 : s.base;
}
// connected pieces of a non-indexed triangle soup (vertices welded by position)
function pieces(pos) {
  const nt = pos.count / 3, key = new Map(), parent = new Int32Array(nt); for (let i = 0; i < nt; i++) parent[i] = i;
  const find = a => { while (parent[a] !== a) a = parent[a] = parent[parent[a]]; return a; };
  for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) { const v = t * 3 + k; const h = `${Math.round(pos.getX(v) * 500)},${Math.round(pos.getY(v) * 500)},${Math.round(pos.getZ(v) * 500)}`;
    const o = key.get(h); if (o === undefined) key.set(h, t); else { const a = find(o), b = find(t); if (a !== b) parent[a] = b; } }
  const box = new Map(), comp = new Int32Array(nt), V = new THREE.Vector3();
  for (let t = 0; t < nt; t++) { const r = find(t); comp[t] = r; let b = box.get(r); if (!b) box.set(r, b = new THREE.Box3()); for (let k = 0; k < 3; k++) { const v = t * 3 + k; b.expandByPoint(V.set(pos.getX(v), pos.getY(v), pos.getZ(v))); } }
  return { comp, box };
}
const _s = new THREE.Vector3();
function eachTri(g, fn) {
  const p = g.attributes.position, n = g.attributes.normal, col = g.attributes.color, nt = p.count / 3; const pc = pieces(p);
  for (let t = 0; t < nt; t++) {
    const a = t * 3; const cx = (p.getX(a) + p.getX(a + 1) + p.getX(a + 2)) / 3, cy = (p.getY(a) + p.getY(a + 1) + p.getY(a + 2)) / 3, cz = (p.getZ(a) + p.getZ(a + 1) + p.getZ(a + 2)) / 3;
    const nx = (n.getX(a) + n.getX(a + 1) + n.getX(a + 2)) / 3, ny = (n.getY(a) + n.getY(a + 1) + n.getY(a + 2)) / 3, nz = (n.getZ(a) + n.getZ(a + 1) + n.getZ(a + 2)) / 3;
    const b = pc.box.get(pc.comp[t]); b.getSize(_s); const big = Math.max(_s.x, _s.y, _s.z);
    C.set(fn(cx, cy, cz, nx, ny, nz, big, b));
    for (let k = 0; k < 3; k++) col.setXYZ(a + k, C.r, C.g, C.b);
  }
  col.needsUpdate = true;
}

export function paintHull(g, s) {
  g.computeBoundingBox(); const bb = g.boundingBox; const halfW = Math.max(-bb.min.x, bb.max.x);
  eachTri(g, (x, y, z, nx, ny, nz, big) => {
    if (y < 0.95 && Math.abs(x) > halfW - 0.8) return Math.abs(nx) > 0.7 ? (Math.hypot(y - 0.45, ((z * 2.6) % 1 + 1) % 1 - 0.5) < 0.18 ? s.metal : s.wheel) : s.track; // running gear
    if (ny < -0.55 || y < 0.35) return s.under;
    if (big < 0.32) return s.metal; // lights, tools, hooks
    return camo(x, y, z, s);
  });
}
export function paintTurret(g, s) {
  const p = g.attributes.position; let maxZ = -1e9; for (let i = 0; i < p.count; i++) maxZ = Math.max(maxZ, p.getZ(i));
  // where does the barrel start? scan the turret's width front to back
  const W = new Map(); for (let i = 0; i < p.count; i++) { const b = Math.floor(p.getZ(i) * 5); W.set(b, Math.max(W.get(b) || 0, Math.abs(p.getX(i)))); }
  let bz = maxZ; for (let z = maxZ; z > 0; z -= 0.2) { if ((W.get(Math.floor(z * 5)) || 0) > 0.42) { bz = z + 0.2; break; } }
  eachTri(g, (x, y, z, nx, ny, nz, big) => {
    if (z > bz) return z > maxZ - 0.35 ? s.under : Math.abs(nz) > 0.8 ? s.metal : (Math.floor((z - bz) * 1.4) % 2 ? s.base : s.c3); // barrel: banded, dark muzzle
    if (big < 0.45) return s.metal; // hatches, MG, smoke dischargers
    if (ny < -0.55) return s.under;
    return camo(x + 3, y, z, s);
  });
}
// Slingshot: platform, missile pods, radar/turret body
const POD = /1001|1002|1011|1012/;
export function paintSlingshotPart(g, name, s) {
  eachTri(g, (x, y, z, nx, ny, nz, big) => {
    if (y < 0.72) return Math.abs(nx) > 0.7 ? s.wheel : s.track;
    if (POD.test(name)) return Math.abs(nz) > 0.8 ? s.hole : (Math.floor(y * 3) % 3 === 0 ? s.c3 : s.pod);
    if (big < 0.4) return s.metal;
    if (/1021/.test(name)) return ny > 0.6 ? s.c2 : s.metal; // front sensor/gun
    return camo(x, y, z, s);
  });
}

// RPG-7: dark steel tube, wooden heat guard + grips, black optic, olive warhead (warhead is built separately)
let rpgCache = null;
export function paintedRpg(assets) {
  if (rpgCache) return rpgCache;
  const geos = []; assets.rpgScene.updateWorldMatrix(true, true);
  assets.rpgScene.traverse(o => { if (!o.isMesh) return; let g = o.geometry.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); if (g.index) g = g.toNonIndexed(); if (!g.attributes.normal) g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)); geos.push(g); });
  const g = geos[0];
  eachTri(g, (x, y, z, nx, ny, nz, big) => {
    const r = Math.hypot(y, z);
    if (x > 0.12 && x < 0.34 && y < -0.045) return 0x6a3f1e; // pistol grips
    if (x > 0.13 && x < 0.24 && y > 0.07) return 0x1b1c1a; // optical sight
    if (x > 0.02 && x < 0.34 && r > 0.057 && r < 0.08) return 0x8f5c2c; // wooden heat guard
    if (x > 0.38) return r > 0.1 ? 0x3b3e38 : 0x2a2c29; // venturi bell
    if (x < -0.38) return 0x3a3d37; // muzzle ring
    return 0x30332f;
  });
  rpgCache = g; return g;
}
