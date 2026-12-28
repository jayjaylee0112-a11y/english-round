// The cost of the war: people who never made it home. They lie face down in the snow; nothing graphic, just what they were carrying.
import * as THREE from 'three';
import { toonRamp } from './assets.js';
import { snowOn } from './winter.js';

const dec = (s, T) => { const b = Uint8Array.from(atob(s), c => c.charCodeAt(0)); return new T(b.buffer); };
let GEO = null;
export async function loadCivs(url) {
  const j = await fetch(url).then(r => r.json()); GEO = {};
  for (const [k, v] of Object.entries(j)) { const p = dec(v.p, Int16Array), P = new Float32Array(p.length), c = dec(v.c, Uint8Array), C = new Float32Array(c.length); for (let i = 0; i < p.length; i++) P[i] = p[i] / 1000; for (let i = 0; i < c.length; i++) C[i] = Math.pow(c[i] / 255, 2.2);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(dec(v.n, Int8Array), 3, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(dec(v.i, Uint16Array), 1)); g.computeBoundingSphere(); GEO[k] = g; }
}
export class Civilians {
  constructor(scene, list, heightAt) { // list: [x, z, yaw, kind]
    this.items = []; if (!GEO) return; const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp }); snowOn(mat, '0.42');   // a dusting of snow: they have been here a while
    const up = new THREE.Vector3(0, 1, 0);
    for (const [x, z, yaw, kind] of list) { const g = GEO[kind]; if (!g) continue; const m = new THREE.Mesh(g, mat); const e = 0.8, n = new THREE.Vector3(heightAt(x - e, z) - heightAt(x + e, z), 2 * e, heightAt(x, z - e) - heightAt(x, z + e)).normalize();
      m.position.set(x, heightAt(x, z) + 0.015, z); m.quaternion.setFromUnitVectors(up, n).multiply(new THREE.Quaternion().setFromAxisAngle(up, yaw)); m.scale.setScalar(1.02); m.visible = false; scene.add(m); this.items.push(m); }
  }
  update(p, far) { const d2 = far * far; let near = 1e9; for (const m of this.items) { const q = m.position, dx = q.x - p.x, dz = q.z - p.z, d = dx * dx + dz * dz; m.visible = d < d2; if (Math.abs(q.y - p.y) < 6 && d < near) near = d; } return Math.sqrt(near); }
}
