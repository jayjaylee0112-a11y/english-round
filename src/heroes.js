// The six main characters: bodies from the user's own Meshy models, coloured with his photos, on the soldier skeleton of the game.
// Heads: MakeHuman base mesh (CC0) bent to the face in each photo; mouth / blink / frown are morph targets. The soldier keeps only his hands.
import * as THREE from 'three';

let D = null; const geos = {}, tex = {}, hands = new Map();
const raw = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
const soft = (() => { const t = new THREE.DataTexture(new Uint8Array([138, 138, 138, 255, 192, 192, 192, 255, 226, 226, 226, 255, 255, 255, 255, 255]), 4, 1); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
export async function loadHeroes() { if (D) return; const r = await fetch((window.ASSET_URLS && window.ASSET_URLS['heroes.json']) || 'assets/heroes.json'); if (!r.ok) throw new Error('heroes ' + r.status); D = await r.json(); }
const f16 = (s, d) => Float32Array.from(new Int16Array(raw(s)), v => v / d), f8 = s => Float32Array.from(new Int8Array(raw(s)), v => v / 127), A = (a, n, k) => new THREE.BufferAttribute(a, n, k);
function image(key, b64) { if (tex[key]) return tex[key]; const t = tex[key] = new THREE.Texture(), i = new Image(); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; i.onload = () => { t.image = i; t.needsUpdate = true; }; i.src = 'data:image/jpeg;base64,' + b64; return t; }
function bodyGeo(n) {
  const k = 'b' + n; if (geos[k]) return geos[k]; const B = D.body[n], g = geos[k] = new THREE.BufferGeometry(); g.setAttribute('position', A(f16(B.p, 150), 3)); g.setAttribute('normal', A(f8(B.n), 3)); g.setAttribute('uv', A(new Uint16Array(raw(B.uv)), 2, true));
  g.setAttribute('skinIndex', A(new Uint16Array(new Uint8Array(raw(B.j))), 4)); g.setAttribute('skinWeight', A(new Uint8Array(raw(B.w)), 4, true)); g.setIndex(A(new Uint16Array(raw(B.i)), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 90, 0), 170); return g;
}
function headGeo(n, lod, inv) {   // vertices in the head bone's own space
  const k = 'h' + n + lod; if (geos[k]) return geos[k]; const H = D.heads[n], g = geos[k] = new THREE.BufferGeometry(), base = lod ? null : 0;
  if (lod && geos['h' + n + 0]) { const b = geos['h' + n + 0]; for (const [a, v] of Object.entries(b.attributes)) g.setAttribute(a, v); g.morphAttributes = b.morphAttributes; }
  else { const p = A(f16(H.p, 150), 3), q = A(f8(H.n), 3); p.applyMatrix4(inv); q.applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(inv)); g.setAttribute('position', p); g.setAttribute('normal', q); g.setAttribute('uv', A(new Uint16Array(raw(D.uv)), 2, true)); const R = new THREE.Matrix3().setFromMatrix4(inv); g.morphAttributes.position = H.m.map(s => { const m = A(f16(s, 2000), 3); m.applyMatrix3(R); return m; }); }
  g.morphTargetsRelative = true; g.setIndex(A(new Uint16Array(raw(D['i' + lod])), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 6, 5), 24); return g;
}
// what is left of the soldier: his gloved hands
function shrink(g, bones, inv) { // hands in proportion with the rest: 10 % smaller, about the wrist
  const p = g.attributes.position.clone(), J = g.attributes.skinIndex, V = new THREE.Vector3(), w = {}; bones.forEach((b, i) => { if (/(Left|Right)Hand$/.test(b.name)) w[b.name.includes('Left') ? 'L' : 'R'] = new THREE.Vector3().applyMatrix4(inv[i].clone().invert()); });
  for (const i of new Set(g.index.array)) { V.fromBufferAttribute(p, i); const c = V.distanceTo(w.L) < V.distanceTo(w.R) ? w.L : w.R; V.sub(c).multiplyScalar(0.9).add(c); p.setXYZ(i, V.x, V.y, V.z); } void J; g.setAttribute('position', p);
}
function handGeo(geo, bones, inv) {
  if (hands.has(geo)) return hands.get(geo); const J = geo.attributes.skinIndex, W = geo.attributes.skinWeight, I = geo.index.array, ok = new Uint8Array(J.count), H = bones.map(b => /Hand/.test(b.name));
  for (let i = 0; i < J.count; i++) { let s = 0; for (let k = 0; k < 4; k++) if (H[J.getComponent(i, k)]) s += W.getComponent(i, k); ok[i] = s > 0.35 ? 1 : 0; }
  const out = []; for (let i = 0; i < I.length; i += 3) if (ok[I[i]] && ok[I[i + 1]] && ok[I[i + 2]]) out.push(I[i], I[i + 1], I[i + 2]);
  let g = null; if (out.length) { g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a); g.setIndex(out); g.boundingSphere = geo.boundingSphere; shrink(g, bones, inv); } hands.set(geo, g); return g;
}
// the same hands in three grades (fine, normal, far); every grade of the soldier has the same skeleton, so they can be swapped
let HL = null; export function setHands(M) { const L = k => { const a = []; M[k].traverse(o => { if (o.isSkinnedMesh) a.push(o); }); return a.map(o => handGeo(o.geometry, o.skeleton.bones, o.skeleton.boneInverses)); }, [a, b, c] = ['hi', 'lo', 'vlo'].map(L); HL = a.map((g, i) => g && b[i] && c[i] ? [g, b[i], c[i]] : null); }
export function handLod(o, d, cine) { const L = HL && HL[o.userData.hand]; if (L) o.geometry = L[d < (cine ? 5 : 2) ? 0 : d < 13 ? 1 : 2]; }
// the player's own view: only the arms are ever seen, so only they are drawn, and in the finest grade
const arms = new Map(); export function armGeo(geo, bones) {
  if (arms.has(geo)) return arms.get(geo); const J = geo.attributes.skinIndex, W = geo.attributes.skinWeight, I = geo.index.array, H = bones.map(b => /Shoulder|Arm|Hand/.test(b.name)), ok = new Uint8Array(J.count), out = [];
  for (let i = 0; i < J.count; i++) { let s = 0; for (let k = 0; k < 4; k++) if (H[J.getComponent(i, k)]) s += W.getComponent(i, k); ok[i] = s > 0.4 ? 1 : 0; }
  for (let i = 0; i < I.length; i += 3) if (ok[I[i]] && ok[I[i + 1]] && ok[I[i + 2]]) out.push(I[i], I[i + 1], I[i + 2]);
  const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a); g.setIndex(out); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 90, 0), 170); arms.set(geo, g); return g;
}
const SKIN = { cole: 0xb98368, miller: 0xc98f74, kang: 0xc39a76, lee: 0xb48b6d, park: 0x6b5641, choi: 0x4c4a3a };   // Park and Choi wear gloves
export function suit(T, name, hi) {
  if (!D || !D.body[name]) return T; const list = []; T.traverse(o => { if (o.isSkinnedMesh) list.push(o); }); if (!list.length) return T; const m0 = list[0], sk = m0.skeleton, B = D.body[name], M = new THREE.Matrix4();
  const inv = sk.bones.map((b, i) => { const a = B.A[b.name.replace(/^mixamorig:?/, '')]; return a ? sk.boneInverses[i].clone().multiply(M.fromArray(a)) : sk.boneInverses[i].clone(); });
  const at = D.bones.map(n => sk.bones.findIndex(b => b.name.replace(/^mixamorig:?/, '') === n)), g = bodyGeo(name); if (!g.userData.mapped) { const J = g.attributes.skinIndex; for (let i = 0; i < J.array.length; i++) J.array[i] = at[J.array[i]]; g.userData.mapped = 1; }
  const body = new THREE.SkinnedMesh(g, new THREE.MeshToonMaterial({ map: image('b' + name, B.tex), gradientMap: soft, color: new THREE.Color(0.98, 0.98, 0.98), side: THREE.DoubleSide })); body.name = 'BODY'; body.userData.hero = 1; body.castShadow = true; body.frustumCulled = false; m0.parent.add(body); body.position.copy(m0.position); body.quaternion.copy(m0.quaternion); body.scale.copy(m0.scale); body.bind(new THREE.Skeleton(sk.bones, inv), m0.bindMatrix.clone());
  const hm = new THREE.MeshToonMaterial({ color: SKIN[name], gradientMap: soft }); hm.color.multiplyScalar(0.8);
  for (const [i, o] of list.entries()) { const h = handGeo(o.geometry, o.skeleton.bones, o.skeleton.boneInverses); if (h) { o.geometry = !hi && HL && HL[i] ? HL[i][1] : h; o.userData.hand = i; o.material = hm; o.userData.hero = 1; } else o.parent.remove(o); }
  const head = T.getObjectByName('mixamorigHead'), hi0 = sk.boneInverses[sk.bones.indexOf(head)]; headGeo(name, 0, hi0);
  const f = new THREE.Mesh(headGeo(name, hi ? 0 : 1, hi0), new THREE.MeshToonMaterial({ map: image('h' + name, D.heads[name].tex), gradientMap: soft, color: new THREE.Color(0.84, 0.82, 0.81), side: THREE.DoubleSide })); f.name = 'FACE'; f.castShadow = true; f.frustumCulled = false; f.morphTargetInfluences = [0, 0, 0]; f.userData.head = name; f.userData.near = hi ? 0 : 1; headGeo(name, 2, hi0); head.add(f);
  T.traverse(o => { if (o.name === 'PATCH') o.userData.gone = 1; }); for (const o of [...T.getObjectsByProperty('name', 'PATCH')]) o.parent.remove(o);   // the flags are on the sleeves already
  return T;
}
// the fingers of the left hand close around the handguard (in the clips they stick out past it). Call after mixer.update(); a bone the mixer did not touch keeps its bend
const BEND = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.62);
export function grip(s) { if (s.cur === 'Reload' || s.dead) return; if (!s.gripB) { s.gripB = []; s.root.traverse(o => { if (o.isBone && /LeftHand(Index|Middle|Ring|Pinky)[123]$/.test(o.name)) s.gripB.push([o, new THREE.Quaternion(0, 0, 0, 0)]); }); } for (const [b, q] of s.gripB) if (!b.quaternion.equals(q)) { b.quaternion.multiply(BEND); q.copy(b.quaternion); } }
export const headLod = (f, d, cine) => { f.geometry = geos['h' + f.userData.head + (d > 14 ? 2 : d < (cine ? 7 : 3.5) ? 0 : f.userData.near)]; };
// blinking, and a moving mouth while somebody talks
export function faceTick(e, dt, talking, t, lv = -1) {   // lv: loudness of a recorded voice, when there is one
  let f = e.faceMesh; if (f === undefined) { f = e.faceMesh = e.model.getObjectByName('FACE') || null; e.blinkT = 1 + Math.random() * 3; e.mouth = 0; } if (!f) return; const I = f.morphTargetInfluences;
  e.blinkT -= dt; if (e.blinkT < -0.16) e.blinkT = 1.8 + Math.random() * 3.6; I[1] = e.blinkT < 0 ? Math.sin(Math.min(1, -e.blinkT / 0.16) * Math.PI) : 0;
  const w = lv >= 0 ? 0.62 * lv : talking ? Math.max(0, 0.13 + 0.16 * Math.sin(t * 15.1) + 0.11 * Math.sin(t * 9.3 + 1) + 0.07 * Math.sin(t * 23.7)) : 0; e.mouth += (w - e.mouth) * Math.min(1, dt * (lv >= 0 ? 27 : 22)); I[0] = e.mouth * 0.8; I[2] = talking ? 0.35 : 0.08;
}
