// Many still pieces that share one material, drawn with one preparation. The pieces stay pieces: each one is left out when it is hidden or outside the picture,
// but the program, the colours and the light are set once for all of them and not once for each. (Map 7 used to prepare 250 times for one picture.)
import * as THREE from 'three';
const fr = new THREE.Frustum(), mx = new THREE.Matrix4();

// list: geometries in world coordinates, all with the same attributes and all indexed or all not. Gives back the pieces: { visible, userData: { at: sphere } } (set visible to hide one)
export function join(scene, list, material, name) {
  const G = new THREE.BufferGeometry(), indexed = !!list[0].index, parts = []; let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += indexed ? g.index.count : 0; }
  for (const k of Object.keys(list[0].attributes)) { const q = list[0].attributes[k].itemSize, A = new Float32Array(nv * q); let o = 0; for (const g of list) { A.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } G.setAttribute(k, new THREE.BufferAttribute(A, q)); }
  const I = indexed ? new Uint32Array(ni) : null; let v = 0, i = 0; const all = new THREE.Box3();
  for (const g of list) { const n = g.attributes.position.count, start = indexed ? i : v, count = indexed ? g.index.count : n; if (indexed) for (let k = 0; k < count; k++) I[i++] = g.index.array[k] + v; v += n;
    if (!g.boundingSphere) g.computeBoundingSphere(); parts.push({ visible: true, start, count, userData: { at: g.boundingSphere } }); all.expandByPoint(g.boundingSphere.center.clone().addScalar(g.boundingSphere.radius)).expandByPoint(g.boundingSphere.center.clone().addScalar(-g.boundingSphere.radius)); }
  if (indexed) G.setIndex(new THREE.BufferAttribute(I, 1)); G.boundingSphere = all.getBoundingSphere(new THREE.Sphere());
  const m = new THREE.Mesh(G, material), R = []; m.name = name; m.matrixAutoUpdate = false; m.parts = parts;
  m.onBeforeShadow = () => { R.length = 0; m.geometry.setDrawRange(0, Infinity); };
  m.onBeforeRender = (r, s, cam) => {   // which stretches of the long list are in the picture? neighbours are drawn in one go
    fr.setFromProjectionMatrix(mx.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); R.length = 0; let a = 0, b = 0;
    for (const p of parts) { if (!p.visible || !fr.intersectsSphere(p.userData.at)) continue; if (p.start === b) b += p.count; else { if (b > a) R.push(a, b - a); a = p.start; b = a + p.count; } }
    if (b > a) R.push(a, b - a); m.geometry.setDrawRange(R.length ? R[0] : 0, R.length ? R[1] : 0); };
  m.onAfterRender = r => {   // everything is still set from the first stretch: the others only need the drawing itself (the loader may have welded the corners meanwhile: then there is an index, in the same order)
    if (R.length < 3) return; const gl = r.getContext(), info = r.info.render, ix = m.geometry.index, by = ix ? ix.array.BYTES_PER_ELEMENT : 0; for (let k = 2; k < R.length; k += 2) { if (ix) gl.drawElements(gl.TRIANGLES, R[k + 1], by === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, R[k] * by); else gl.drawArrays(gl.TRIANGLES, R[k], R[k + 1]); info.calls++; info.triangles += R[k + 1] / 3; } };
  scene.add(m); return parts;
}
// small still meshes of one material (cables, letters) become one mesh for good
export function bake(scene, meshes, name) {
  const L = meshes.map(m => { m.updateWorldMatrix(true, false); const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); g.applyMatrix4(m.matrixWorld); return g; }), G = new THREE.BufferGeometry();
  for (const k of ['position', 'normal']) { const A = new Float32Array(L.reduce((s, g) => s + g.attributes[k].array.length, 0)); let o = 0; for (const g of L) { A.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } G.setAttribute(k, new THREE.BufferAttribute(A, 3)); }
  const m = new THREE.Mesh(G, meshes[0].material); m.name = name; m.matrixAutoUpdate = false; for (const q of meshes) q.removeFromParent(); scene.add(m); return m;
}
