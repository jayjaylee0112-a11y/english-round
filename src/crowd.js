// Draws all ordinary soldiers of one kind together. Before, every man was drawn on his own (two draw calls and one bone picture each: over 200 calls for a
// tsunami at Camp Page). Now the poses of all visible men lie in one picture (one row per man) and the graphics card draws them in one go.
// Same bodies, same textures, same poses. The six main characters, their packs and all rifles are still drawn one by one.
import * as THREE from 'three';

const ROWS = 160, D = new THREE.Matrix4(), FR = new THREE.Frustum(), PV = new THREE.Matrix4(), SP = new THREE.Sphere(new THREE.Vector3(), 1.75);
const VERT = `
attribute vec4 skinIndex; attribute vec4 skinWeight; attribute vec4 cA; attribute vec4 cB; attribute vec4 cC; attribute float cRow;
uniform highp sampler2D crowdT; vec4 kA, kB, kC;
void addBone( float b, float w, int y ) { int x = int( b ) * 3; kA += w * texelFetch( crowdT, ivec2( x, y ), 0 ); kB += w * texelFetch( crowdT, ivec2( x + 1, y ), 0 ); kC += w * texelFetch( crowdT, ivec2( x + 2, y ), 0 ); }
`;

export class Crowd {
  constructor(scene) {
    this.scene = scene; this.kinds = new Map(); this.mats = new Map(); this.inv = new Map(); this.rows = new Array(ROWS).fill(null); this.n = 0; this.list = []; this.small = new Map(); this.farAt = 60;
    const was = scene.onBeforeRender; scene.onBeforeRender = (r, s, cam, t) => { was.call(scene, r, s, cam, t); this.gather(cam); };
  }
  // may this soldier be drawn with the others? (one skeleton, no hand-made hero body)
  static fits(s) { const L = []; s.model.traverse(o => { if (o.isSkinnedMesh) L.push(o); }); return L.length && L.every(o => o.skeleton === L[0].skeleton && !o.userData.hero && !Array.isArray(o.material) && o.bindMatrix.equals(L[0].bindMatrix)) ? L : null; }
  static finger(o) { return o.isBone && /Hand(Thumb|Index|Middle|Ring|Pinky)|HeadTop|Toe_End/.test(o.name); }
  static fingers(bones) { return bones.map((b, i) => { let p = b; while (p && Crowd.finger(p)) p = p.parent; const k = bones.indexOf(p); return k < 0 ? i : k; }); }
  init(bones) { const w = this.w = bones * 3; this.data = new Float32Array(w * ROWS * 4); const t = this.tex = new THREE.DataTexture(this.data, w, ROWS, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; }
  material(m) {
    let c = this.mats.get(m); if (c) return c; c = m.clone(); c.defines = { ...m.defines }; const T = this.tex;
    c.onBeforeCompile = s => { s.uniforms.crowdT = { value: T }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
  { int y = int( cRow + 0.5 ); kA = kB = kC = vec4( 0.0 ); addBone( skinIndex.x, skinWeight.x, y ); if ( skinWeight.y > 0.0 ) addBone( skinIndex.y, skinWeight.y, y ); if ( skinWeight.z > 0.0 ) addBone( skinIndex.z, skinWeight.z, y ); if ( skinWeight.w > 0.0 ) addBone( skinIndex.w, skinWeight.w, y );
    vec3 q = vec3( dot( kA.xyz, objectNormal ), dot( kB.xyz, objectNormal ), dot( kC.xyz, objectNormal ) ); objectNormal = vec3( dot( cA.xyz, q ), dot( cB.xyz, q ), dot( cC.xyz, q ) ); }`)
      .replace('#include <begin_vertex>', `vec3 transformed; { vec4 p = vec4( position, 1.0 ), q = vec4( dot( kA, p ), dot( kB, p ), dot( kC, p ), 1.0 ); transformed = vec3( dot( cA, q ), dot( cB, q ), dot( cC, q ) ); }`); };
    c.customProgramCacheKey = () => 'crowd'; this.mats.set(m, c); return c;
  }
  kind(geo, mat) {
    let a = this.kinds.get(mat); if (!a) this.kinds.set(mat, a = new Map()); let k = a.get(geo); if (k) return k;
    const g = new THREE.InstancedBufferGeometry(); for (const [n, v] of Object.entries(geo.attributes)) g.setAttribute(n, v); g.setIndex(geo.index);
    const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(ROWS * 13), 13); buf.setUsage(THREE.DynamicDrawUsage); ['cA', 'cB', 'cC'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(buf, 4, i * 4))); g.setAttribute('cRow', new THREE.InterleavedBufferAttribute(buf, 1, 12)); g.instanceCount = 0;
    const m = new THREE.Mesh(g, this.material(mat)); m.name = 'crowd'; m.frustumCulled = false; m.matrixAutoUpdate = false; m.updateMatrixWorld = () => {}; m.visible = false; this.scene.add(m); k = { m, g, buf, a: buf.array, n: 0 }; a.set(geo, k); this.list.push(k); return k;
  }
  // get everything ready on the loading screen, so that nothing has to be compiled in the middle of a fight
  /* (the two halves of a template still have a skeleton each, they are only joined when a soldier is made: so Crowd.fits must not be asked here) */
  prepare(template, geos) { const L = []; template.traverse(o => { if (o.isSkinnedMesh) L.push(o); }); if (!L.length || L.some(o => o.userData.hero || Array.isArray(o.material))) return; if (!this.tex) this.init(L[0].skeleton.bones.length); for (const G of [L.map(o => o.geometry), ...geos]) if (G && G.length === L.length) L.forEach((o, i) => { this.kind(G[i], o.material); if (G !== geos[2]) { this.kind(this.tiny(G[i], L[0].skeleton.bones), o.material); } }); }
  // a man 60 m away is 12 points tall. Corners less than a quarter of a point apart become one there (a finger, a buckle): the same picture with half the triangles
  tiny(geo, bones) {
    let g = this.small.get(geo); if (g !== undefined) return g; const A = geo.attributes, P = A.position, I = geo.index.array, W = A.skinWeight, J = A.skinIndex, U = A.uv, key = new Map(), to = new Int32Array(P.count).fill(-1), out = [], seen = new Set();
    for (const i of I) { if (to[i] >= 0) continue; const k = Math.round(P.getX(i) / 4.5) + ',' + Math.round(P.getY(i) / 4.5) + ',' + Math.round(P.getZ(i) / 4.5) + ',' + J.getX(i) + ',' + Math.floor(U.getX(i) * 6) + ',' + Math.floor(U.getY(i) * 6); if (!key.has(k)) key.set(k, i); to[i] = key.get(k); }
    for (let i = 0; i < I.length; i += 3) { const a = to[I[i]], b = to[I[i + 1]], c = to[I[i + 2]]; if (a === b || b === c || a === c) continue; const m = Math.min(a, b, c), k = m === a ? a + ',' + b + ',' + c : m === b ? b + ',' + c + ',' + a : c + ',' + a + ',' + b; if (!seen.has(k)) { seen.add(k); out.push(a, b, c); } }
    void W; g = new THREE.BufferGeometry(); for (const [n, v] of Object.entries(A)) g.setAttribute(n, v); g.setIndex(out);
    { const F = Crowd.fingers(bones), j = new J.array.constructor(J.count * 4); for (let i = 0; i < J.count; i++) for (let c = 0; c < 4; c++) { const b = J.getComponent(i, c); j[i * 4 + c] = F[b]; } g.setAttribute('skinIndex', new THREE.BufferAttribute(j, 4, J.normalized)); }   // the fingers follow the hand
    this.small.set(geo, g); return g;
  }
  row(s) {
    if (s.crowdRow >= 0 && this.rows[s.crowdRow] === s) return s.crowdRow; let k = this.rows.indexOf(null);
    if (k < 0) { let old = this.n; this.rows.forEach((o, i) => { if (o.crowdSeen < old) { old = o.crowdSeen; k = i; } }); } if (k < 0) return -1;
    this.rows[k] = s; s.crowdRow = k; s.crowdFresh = null; return k;
  }
  pose(s, k, sk) { // bone pictures relative to the man himself: exact even two kilometres away from the middle of the map
    let I = this.inv.get(sk.boneInverses[0]); if (!I) { const B = s.crowdSkins[0].bindMatrix; I = new Float64Array(sk.bones.length * 12); sk.boneInverses.forEach((m, i) => { const e = D.multiplyMatrices(m, B).elements; for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) I[i * 12 + c * 3 + r] = e[c * 4 + r]; }); this.inv.set(sk.boneInverses[0], I); }
    const o = s.crowdAt, ox = o.x, oy = o.y, oz = o.z, T = this.data, B = sk.bones; let t = k * this.w * 4;
    for (let i = 0, j = 0; i < B.length; i++, j += 12, t += 12) { if (s.far && B[i].finger) continue; const e = B[i].matrixWorld.elements;
      for (let r = 0; r < 3; r++) { const a = e[r], b = e[4 + r], c = e[8 + r], q = t + r * 4; T[q] = a * I[j] + b * I[j + 1] + c * I[j + 2]; T[q + 1] = a * I[j + 3] + b * I[j + 4] + c * I[j + 5]; T[q + 2] = a * I[j + 6] + b * I[j + 7] + c * I[j + 8]; T[q + 3] = a * I[j + 9] + b * I[j + 10] + c * I[j + 11] + e[12 + r] - (r === 0 ? ox : r === 1 ? oy : oz); } }
  }
  gather(cam) {
    this.n++; const C = cam.matrixWorld.elements, cx = C[12], cy = C[13], cz = C[14]; FR.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); let dirty = false; const zoom = 0.7536 * cam.projectionMatrix.elements[5], F2 = (this.farAt * zoom) ** 2; for (const k of this.list) k.n = 0;
    for (const r of this.scene.children) { const s = r.soldier; if (!s || !r.visible) continue; const L = s.crowdSkins; SP.center.set(r.matrixWorld.elements[12], r.matrixWorld.elements[13] + 0.9, r.matrixWorld.elements[14]);
      if (!FR.intersectsSphere(SP)) { for (const o of L) o.visible = false; s.model.visible = false; continue; }
      if (!this.tex) this.init(L[0].skeleton.bones.length); const k = !this.off && L[0].skeleton.bones.length * 3 === this.w ? this.row(s) : -1; if (k < 0) { for (const o of L) o.visible = true; s.model.visible = true; continue; }   // no room: drawn the old way
      const M = r.matrixWorld.elements, far = (M[12] - cx) ** 2 + (M[13] + 0.9 - cy) ** 2 + (M[14] - cz) ** 2 > F2;
      if (far) { s.far = true; s.needFull = false; } else if (s.far) { if (s.full) { s.far = s.needFull = false; s.crowdFresh = null; } else { s.needFull = true; s.fresh = -99; } }   // coming closer: his fingers are worked out first, he changes one picture later
      s.crowdSeen = this.n; if (s.crowdFresh !== s.fresh) { s.crowdFresh = s.fresh; const e = s.oldRoot; s.crowdAt.set(e[12], e[13], e[14]); this.pose(s, k, L[0].skeleton); dirty = true; }
      const e = D.multiplyMatrices(r.matrixWorld, s.oldInv).elements, o = s.crowdAt;
      { const P = s.lodParts; s.model.visible = !P || !P.rifle || P.rifle.visible && !s.dead || P.patch.some(q => q.visible); }   // nothing else on him to draw: three need not even look
      for (const q of L) { q.visible = false; const K = this.kind(s.far ? this.tiny(q.geometry, L[0].skeleton.bones) : q.geometry, q.material), a = K.a; let t = K.n++ * 13;
        for (let i = 0; i < 3; i++) { a[t++] = e[i]; a[t++] = e[4 + i]; a[t++] = e[8 + i]; a[t++] = e[i] * o.x + e[4 + i] * o.y + e[8 + i] * o.z + e[12 + i] - (i === 0 ? cx : i === 1 ? cy : cz); } a[t] = k; } }
    if (this.warm && this.tex) for (const k of this.list) if (!k.n) k.a.fill(0, 0, 13 * (k.n = 1));   /* loading: every kind once, as a single point */
    for (const k of this.list) { k.m.visible = k.n > 0; k.g.instanceCount = k.n; if (k.n) { k.m.matrixWorld.makeTranslation(cx, cy, cz); k.buf.clearUpdateRanges(); k.buf.addUpdateRange(0, k.n * 13); k.buf.needsUpdate = true; } } if (dirty) this.tex.needsUpdate = true;
  }
}

// Two triangles that share a corner each brought their own copy of it. Corners that are the same in every number (place, direction, colour, picture) become one:
// not a pixel changes, but the graphics card has about half as much to calculate.
export function weld(g) {
  if (g.index || g.isInstancedBufferGeometry || !g.attributes.position || Object.keys(g.morphAttributes).length || g.drawRange.count !== Infinity) return g; const L = Object.values(g.attributes), n = g.attributes.position.count;
  if (n < 60 || L.some(a => a.isInterleavedBufferAttribute || a.isInstancedBufferAttribute || a.usage !== THREE.StaticDrawUsage || a.count !== n)) return g;
  const V = L.map(a => { const b = a.array; return b instanceof Float32Array ? new Int32Array(b.buffer, b.byteOffset, b.length) : b; }), S = L.map(a => a.itemSize), size = 1 << Math.ceil(Math.log2(n * 1.6)), H = new Int32Array(size).fill(-1), ix = new Uint32Array(n), keep = new Uint32Array(n); let m = 0;
  for (let i = 0; i < n; i++) { let h = 2166136261; for (let k = 0; k < V.length; k++) { const v = V[k], s = S[k], o = i * s; for (let j = 0; j < s; j++) { h = Math.imul(h ^ v[o + j], 16777619); h ^= h >>> 13; } }
    let p = (h ^ (h >>> 16)) & (size - 1); for (;;) { const q = H[p]; if (q < 0) { H[p] = m; keep[m] = i; ix[i] = m++; break; } const w = keep[q]; let same = true; for (let k = 0; same && k < V.length; k++) { const v = V[k], s = S[k]; for (let j = 0; j < s; j++) if (v[i * s + j] !== v[w * s + j]) { same = false; break; } } if (same) { ix[i] = q; break; } p = (p + 1) & (size - 1); } }
  if (m > n * 0.9) return g;
  for (const [k, a] of Object.entries(g.attributes)) { const s = a.itemSize, b = new a.array.constructor(m * s); for (let i = 0; i < m; i++) for (let j = 0; j < s; j++) b[i * s + j] = a.array[keep[i] * s + j]; g.setAttribute(k, new THREE.BufferAttribute(b, s, a.normalized)); }
  g.setIndex(new THREE.BufferAttribute(m < 65536 ? new Uint16Array(ix) : ix, 1)); return g;
}
export function weldAll(root) { const seen = new Set(); root.traverse(o => { if (o.isMesh && !o.isSkinnedMesh && o.geometry && !o.geometry.groups.length && !seen.has(o.geometry)) { seen.add(o.geometry); weld(o.geometry); } }); }
