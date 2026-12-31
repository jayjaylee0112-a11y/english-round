// Loads soldier / rifles and builds ready-to-clone templates for each side.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { weld } from './crowd.js';
import { INF, arinfGeometry } from './arinf.js';

export const toonRamp = (() => {
  const t = new THREE.DataTexture(new Uint8Array([105, 105, 105, 255, 180, 180, 180, 255, 255, 255, 255, 255]), 3, 1);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
})();
// soldiers get a smooth shadow edge instead of three hard steps: rounder bodies, and no longer black in the dark
export const softRamp = (() => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255, 184, 184, 184, 255, 224, 224, 224, 255, 255, 255, 255, 255]), 4, 1); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
export const toon = (color, extra = {}) => new THREE.MeshToonMaterial({ color, gradientMap: toonRamp, ...extra });

// gun specs in the gun's own file units. grip = pistol grip, h = barrel height above grip (cm), muzzle = cm forward of grip
// grip = pistol grip in file units, h = barrel height above grip (cm), muzzle = cm in front of grip, sight = [height, forward] (cm) for aiming
export const GUNS = {
  m4: { file: 'm4.glb', scale: 100, grip: [-0.165, -0.03, 0], flip: false, h: 8.2, muzzle: 53, sight: [15.5, 9.5], name: 'M4A1' },
  ak: { file: 'ak.glb', scale: 1, grip: [19.2, 4.4, 0], flip: true, h: 6.6, muzzle: 64, sight: [10.2, 30], name: 'AK-Ø' },
  ar15: { file: 'ar15.glb', scale: 100, grip: [-0.212, -0.046, 0], flip: false, h: 8.3, muzzle: 67, sight: [16.6, 44], name: 'AR-15', color: 0x26282b, half: true },
  arinf: { make: arinfGeometry, scale: 1, grip: [0, 0, 0], h: INF.h, muzzle: INF.muzzle, sight: INF.sight, name: 'AR-INF' },   // built in arinf.js, no file to load
  m249: { file: 'm249.glb', scale: 100, grip: [0.177, -0.052, 0], flip: true, h: 11.4, muzzle: 70, sight: [17, 52], name: 'M249', color: 0x303234 },
  ci789: { file: 'm249.glb', scale: 100, grip: [0.177, -0.052, 0], flip: true, h: 11.4, muzzle: 70, sight: [17, 52], name: 'Ci-789', color: 0x2b2522 },
  k13: { file: 'm249.glb', scale: 100, grip: [0.177, -0.052, 0], flip: true, h: 11.4, muzzle: 70, sight: [17, 52], name: 'K-13', color: 0x46513a },
  amr: { file: 'amr.glb', scale: 100, grip: [-0.39, -0.058, 0], flip: false, h: 7.2, muzzle: 111, sight: [16, 22], name: '대물 저격총', color: 0x5d5c4a },
  magnum: { file: 'magnum.glb', scale: 100, grip: [-0.104, -0.023, 0], flip: false, h: 6.9, muzzle: 25, sight: [10.8, 23], name: '.357 매그넘', color: 0x4c5058 },
};

export function drawTaegukgi() {
  const c = document.createElement('canvas'); c.width = 360; c.height = 240; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 360, 240);
  const cx = 180, cy = 120, r = 60, a = Math.atan2(2, 3);
  g.save(); g.translate(cx, cy); g.rotate(a);
  g.fillStyle = '#cd2e3a'; g.beginPath(); g.arc(0, 0, r, Math.PI, 0); g.fill();
  g.fillStyle = '#0047a0'; g.beginPath(); g.arc(0, 0, r, 0, Math.PI); g.fill();
  g.fillStyle = '#cd2e3a'; g.beginPath(); g.arc(-r / 2, 0, r / 2, 0, Math.PI); g.fill();
  g.fillStyle = '#0047a0'; g.beginPath(); g.arc(r / 2, 0, r / 2, Math.PI, 2 * Math.PI); g.fill();
  g.restore();
  const tri = [[Math.PI + a, [1, 1, 1]], [a, [0, 0, 0]], [-a, [0, 1, 0]], [Math.PI - a, [1, 0, 1]]];
  g.fillStyle = '#000';
  for (const [ang, pat] of tri) {
    g.save(); g.translate(cx + Math.cos(ang) * 92, cy + Math.sin(ang) * 92); g.rotate(ang + Math.PI / 2);
    pat.forEach((solid, i) => { const y = (i - 1) * 8.5 - 2.5; if (solid) g.fillRect(-15, y, 30, 5); else { g.fillRect(-15, y, 13.5, 5); g.fillRect(1.5, y, 13.5, 5); } });
    g.restore();
  }
  return c;
}
export function drawUsFlag() {
  const c = document.createElement('canvas'); c.width = 190; c.height = 100; const g = c.getContext('2d');
  for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#fff' : '#b22234'; g.fillRect(0, i * 100 / 13, 190, 100 / 13 + 1); }
  g.fillStyle = '#3c3b6e'; g.fillRect(0, 0, 76, 54); g.fillStyle = '#fff';
  for (let r = 0; r < 5; r++) for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(7 + k * 12.5 + (r % 2) * 6, 6 + r * 10.5, 2.2, 0, 7); g.fill(); }
  return c;
}
export function drawNkFlag() {
  const c = document.createElement('canvas'); c.width = 400; c.height = 200; const g = c.getContext('2d');
  g.fillStyle = '#024fa2'; g.fillRect(0, 0, 400, 200); g.fillStyle = '#fff'; g.fillRect(0, 34, 400, 132);
  g.fillStyle = '#ed1c27'; g.fillRect(0, 40, 400, 120); g.fillStyle = '#fff'; g.beginPath(); g.arc(150, 100, 45, 0, 7); g.fill();
  g.fillStyle = '#ed1c27'; g.beginPath();
  for (let i = 0; i < 10; i++) { const rr = i % 2 ? 17 : 43, t = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(150 + rr * Math.cos(t), 100 + rr * Math.sin(t)); }
  g.closePath(); g.fill(); return c;
}
function bordered(canvas) {
  const p = document.createElement('canvas'); p.width = canvas.width + 24; p.height = canvas.height + 24;
  const g = p.getContext('2d'); g.fillStyle = '#2b2b22'; g.fillRect(0, 0, p.width, p.height); g.drawImage(canvas, 12, 12); return p;
}
function roundEmblem(img) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.beginPath(); g.arc(128, 128, 125, 0, 7); g.clip(); g.drawImage(img, 0, 0, 256, 256); return c;
}

export async function loadAssets(onProgress, opts = {}) {
  const gl = new GLTFLoader();
  const files = ['soldier.glb', 'soldier_lo.glb', 'soldier_vlo.glb', 'm4.glb', 'ak.glb', opts.lowTanks ? 'abrams_lo.glb' : 'abrams.glb', 'v07.glb', opts.lowTanks ? 't90_lo.glb' : 't90.glb', 'ar15.glb', 'm249.glb', 'amr.glb', 'magnum.glb', 'rpg.glb', 'grenade.glb', 'slingshot.glb', 'm4_lo.glb', 'ak_lo.glb', 'ar15_lo.glb'];
  if (opts.map3) files.push('c17.glb', 'parachute.glb', 'nvg.glb', 'soldier_xlo.glb');
  const done = {}; let n = 0;
  const loadOne = f => new Promise((res, rej) => gl.load((window.ASSET_URLS && window.ASSET_URLS[f]) || ('assets/' + f), g => { n++; onProgress && onProgress(n / (files.length + 1)); res(g); }, undefined, rej));
  const all = await Promise.all(files.map(loadOne)); const [hi, lo, vlo, m4, ak, abrams, v07, t90, ar15, m249, amr, magnum, rpg, grenade, slingshot, m4lo, aklo, ar15lo] = all;
  if (opts.map3) { done.c17 = all[18].scene; done.parachute = all[19].scene; done.nvg = all[20].scene; done.xloScene = all[21] && all[21].scene; }
  const emblemImg = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = 'assets/nk_emblem.png'; });
  onProgress && onProgress(1);

  const clips = {}; for (const c of hi.animations) clips[c.name] = c;
  // lock horizontal root motion on every clip (we move characters ourselves)
  for (const c of Object.values(clips)) {
    for (const t of c.tracks) if (/Hips\.position$/.test(t.name)) {
      const v = t.values; const x0 = v[0], z0 = v[2];
      for (let i = 0; i < v.length; i += 3) { v[i] = x0; v[i + 2] = z0; }
    }
  }
  done.clips = clips; done.gunScenes = { m4_lo: m4lo.scene, ak_lo: aklo.scene, ar15_lo: ar15lo.scene, m4: m4.scene, ak: ak.scene, ar15: ar15.scene, m249: m249.scene, ci789: m249.scene, k13: m249.scene, amr: amr.scene, magnum: magnum.scene }; done.rpgScene = rpg.scene; done.grenadeScene = grenade.scene; done.slingshot = slingshot.scene; done.emblemImg = emblemImg;
  done.meshes = { hi: hi.scene, lo: lo.scene, vlo: vlo.scene }; if (done.xloScene) done.meshes.xlo = done.xloScene; done.abrams = abrams.scene; done.v07 = v07.scene; done.t90 = t90.scene;
  return done;
}

function toonify(root, tint) {
  root.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false;
    const conv = m => { const n = new THREE.MeshToonMaterial({ map: m.map || null, color: m.map ? 0xffffff : m.color, gradientMap: softRamp, emissive: 0x15181b });   /* the black vest keeps its folds in the dark */
      n.color.multiply(new THREE.Color(tint)); return n; };
    o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
  });
}

export function gunModel(assets, kind, low = false, own = false) {   // own: with materials of its own (the rifles of the North Koreans shine in night vision, a gun on the floor does not)
  const spec = GUNS[kind], C = assets.gunCache || (assets.gunCache = {}), key = kind + (low ? '_lo' : ''), merged = new THREE.Group();
  if (!C[key]) C[key] = gunParts(assets, kind, low, spec); for (const [geo, mat] of C[key]) { const m = new THREE.Mesh(geo, own ? Object.assign(mat.clone(), { defines: { ...mat.defines } }) : mat); m.castShadow = true; merged.add(m); }
  merged.position.set(-spec.grip[0], -spec.grip[1], -spec.grip[2]);
  const inner = new THREE.Group(); inner.add(merged); inner.scale.setScalar(spec.scale);
  inner.rotation.y = spec.make ? 0 : spec.flip ? Math.PI / 2 : -Math.PI / 2;
  const outer = new THREE.Group(); outer.add(inner);
  outer.userData = { h: spec.h, muzzle: spec.muzzle, kind, name: spec.name, sight: spec.sight };
  return outer; // local space (cm): +Z = barrel, +Y = up, origin = grip
}
// the pieces of a gun, made once per kind and then shared: [geometry, material]
function gunParts(assets, kind, low, spec) {
  if (spec.make) return [[weld(spec.make(low)), toon(0xffffff, { vertexColors: true, gradientMap: softRamp })]];
  const g = (low && assets.gunScenes[kind + '_lo'] || assets.gunScenes[kind]).clone(true);
  const metal = toon(0x2a2c30), metal2 = toon(0x3e4248), wood = toon(0x8a4f26), mats = {};
  const woodParts = /Foregrip|Stock_low|StockButt|Grip_low/;
  g.updateMatrixWorld(true);
  const groups = new Map();
  g.traverse(o => { if (!o.isMesh) return; if (kind === 'm4' && /Lens_cover/i.test(o.name)) return;
    const mat = spec.color ? (mats[spec.color] ||= toon(spec.color)) : kind === 'ak' ? (woodParts.test(o.name) ? wood : metal) : (/cover/i.test(o.name) ? metal2 : metal);
    let geo = o.geometry.clone(); for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') geo.deleteAttribute(k);
    if (geo.index) geo = geo.toNonIndexed(); geo.applyMatrix4(o.matrixWorld);
    if (!groups.has(mat)) groups.set(mat, []); groups.get(mat).push(geo); });
  if (low && groups.size > 1) { // a soldier's gun is one mesh with painted corners instead of one mesh per colour: one draw call less for everybody on the field
    const all = []; for (const [mat, geos] of groups) for (const geo of geos) { const n = geo.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) mat.color.toArray(c, i * 3); geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); all.push(geo); }
    groups.clear(); groups.set(toon(0xffffff, { vertexColors: true, gradientMap: softRamp }), all); }
  return [...groups].map(([mat, geos]) => { const mg = mergeGeometries(geos); if (!mg.attributes.normal) mg.computeVertexNormals(); return [weld(spec.half ? otherHalf(mg) : mg), mat]; });
}
// the file of the AR-15 holds only its right side (whoever made it mirrored the rest in his own program): every triangle without a twin gets one
function otherHalf(g) {
  const P = g.attributes.position, n = P.count, key = (i, s) => { let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { x += P.getX(i + k); y += P.getY(i + k); z += P.getZ(i + k); } return Math.round(x * 3000) + ',' + Math.round(y * 3000) + ',' + Math.round(z * 3000) * s; }, have = new Set(), add = []; for (let i = 0; i < n; i += 3) have.add(key(i, 1)); for (let i = 0; i < n; i += 3) if (!have.has(key(i, -1))) add.push(i);
  for (const [k, a] of Object.entries(g.attributes)) { const s = a.itemSize, b = new Float32Array((n + add.length * 3) * s); for (let i = 0; i < n; i++) for (let j = 0; j < s; j++) b[i * s + j] = a.getComponent(i, j); let o = n * s; for (const i of add) for (const v of [0, 2, 1]) for (let j = 0; j < s; j++) b[o++] = a.getComponent(i + v, j) * (j === 2 && k !== 'color' ? -1 : 1); g.setAttribute(k, new THREE.BufferAttribute(b, s)); }
  return g;
}

function palm(root, side) {
  const h = root.getObjectByName('mixamorig' + side + 'Hand').getWorldPosition(new THREE.Vector3());
  const m = root.getObjectByName('mixamorig' + side + 'HandMiddle1').getWorldPosition(new THREE.Vector3());
  return h.lerp(m, 0.6);
}

function attachPatch(root, side, canvas, h, round, along = 0.45) {
  root.updateMatrixWorld(true);
  const armName = side > 0 ? 'mixamorigLeftArm' : 'mixamorigRightArm';
  const arm = root.getObjectByName(armName), fore = root.getObjectByName(armName.replace('Arm', 'ForeArm'));
  const pa = arm.getWorldPosition(new THREE.Vector3()), pf = fore.getWorldPosition(new THREE.Vector3());
  const target = pa.clone().lerp(pf, along);
  const meshes = []; root.traverse(o => { if (o.isMesh) meshes.push(o); });
  const sideDir = new THREE.Vector3(side, 0, 0);
  const rc = new THREE.Raycaster(target.clone().addScaledVector(sideDir, 80), sideDir.clone().negate(), 0, 200);
  const hits = rc.intersectObjects(meshes, false);
  const pos = hits.length ? hits[0].point.clone() : target.clone().addScaledVector(sideDir, 6);
  const src = round ? canvas : bordered(canvas);
  const tex = new THREE.CanvasTexture(src); tex.colorSpace = THREE.SRGBColorSpace;
  const w = h * src.width / src.height;
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshToonMaterial({ map: tex, gradientMap: softRamp, transparent: round, alphaTest: round ? 0.5 : 0, polygonOffset: true, polygonOffsetFactor: -4 }));
  patch.material.userData.outlineParameters = { visible: false };
  const axis = pf.clone().sub(pa).normalize();
  const out = sideDir.clone().sub(axis.clone().multiplyScalar(sideDir.dot(axis))).normalize();
  const right = new THREE.Vector3().crossVectors(axis.clone().negate(), out).normalize();
  patch.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, axis.clone().negate(), out));
  patch.position.copy(pos).addScaledVector(out, 1.2);
  patch.name = 'PATCH'; root.add(patch); patch.updateMatrixWorld(); arm.attach(patch);
}

// Build a template soldier (cm units, at origin) for a side, with rifle + patches
export function buildTemplate(assets, side, detail, lowGun = false) {
  const root = SkeletonUtils.clone(assets.meshes[detail] || assets.meshes.hi);
  toonify(root, side === 'rok' ? 0xffffff : side === 'us' ? 0xe2cfa4 : 0xc4a870);
  // calibrate in the aiming-idle pose
  const mixer = new THREE.AnimationMixer(root);
  mixer.clipAction(assets.clips.Idle).play(); mixer.setTime(0); root.updateMatrixWorld(true);
  if (side === 'rok') attachPatch(root, 1, drawTaegukgi(), 5.2, false);
  else if (side === 'us') attachPatch(root, 1, drawUsFlag(), 4.6, false);
  else { attachPatch(root, 1, roundEmblem(assets.emblemImg), 7.5, true); attachPatch(root, -1, drawNkFlag(), 3.6, false); }
  const R = palm(root, 'Right'), L = palm(root, 'Left');
  const rifle = gunModel(assets, side === 'nk' ? 'ak' : side === 'us' ? 'ar15' : 'm4', lowGun, true); const h = rifle.userData.h;
  let up = new THREE.Vector3(0, 1, 0); const f = new THREE.Vector3();
  for (let i = 0; i < 4; i++) { f.copy(L).sub(R.clone().addScaledVector(up, h - 3)).normalize(); const sd = new THREE.Vector3().crossVectors(up, f).normalize(); up = new THREE.Vector3().crossVectors(f, sd); }
  const sd = new THREE.Vector3().crossVectors(up, f).normalize();
  rifle.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(sd, up, f));
  rifle.position.copy(R).addScaledVector(up, 1);
  rifle.name = 'RIFLE';
  root.add(rifle); rifle.updateMatrixWorld(); root.getObjectByName('mixamorigRightHand').attach(rifle);
  mixer.stopAllAction(); mixer.uncacheRoot(root);
  return root;
}

export function cloneSoldier(template) {
  const s = SkeletonUtils.clone(template);
  // materials shared is fine except we need per-instance flash; keep shared
  return s;
}
