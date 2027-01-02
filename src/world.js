// Map v2: "연천 전방 · 147고지" — open field with craters and wrecks, a ruined village, and a hill with trenches + bunker.
import * as THREE from 'three';
import { toon, toonRamp } from './assets.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { height2, colorAt2, gridLines, layout2, BOUNDS2 } from './world2.js';
import { height3, BOUNDS3 } from './world3.js';
import { height4, BOUNDS4 } from './world4.js';
import { height5, BOUNDS5 } from './world5.js';
import { height6, BOUNDS6 } from './world6.js';

import { height7, floor7 } from './world7.js';
export const MAPSTATE = { id: 1 };
export function setMap(id) { MAPSTATE.id = id; if (id === 2) Object.assign(BOUNDS, BOUNDS2); if (id === 3) Object.assign(BOUNDS, BOUNDS3); if (id === 4) Object.assign(BOUNDS, BOUNDS4); if (id === 5) Object.assign(BOUNDS, BOUNDS5); if (id === 6) Object.assign(BOUNDS, BOUNDS6); if (id === 7) Object.assign(BOUNDS, { minX: -492, maxX: 492, minZ: -492, maxZ: 492 }); }

export const BOUNDS = { minX: -40, maxX: 40, minZ: -110, maxZ: 46 };
// hills: 89고지 (west), 112고지 (east), 147고지 (objective), plus the berm the enemy tank hides behind
export const HILL = { x: 0, z: -90, top: 8, flat: 9, slope: 18, sx: 1.25 };
export const HILLS = [HILL, { x: -25, z: 6, top: 4.5, flat: 4, slope: 9, sx: 1 }, { x: 25, z: -44, top: 5, flat: 4, slope: 10, sx: 1 }, { x: -6, z: -56, top: 1.3, flat: 1.5, slope: 3, sx: 2.2 }];
export const CRATERS = [[-8, 22, 3], [10, 18, 2.6], [2, 7, 2.2], [-20, -10, 3], [19, -22, 2.6], [-8, -36, 2.4], [8, -40, 2.2], [-14, -62, 2.6], [12, -66, 2.4], [2, -50, 2]];

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const sstep = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);

// ---------- terrain height (analytic, used by everything that stands on the ground) ----------
export const roadX = z => 3 + Math.sin(z * 0.05) * 2;
// underground spaces (subway station): floors used only by whoever is below the surface there (or always, for the stairwell)
export const UNDER = { zones: [] };
const inZone = (u, x, z) => x > u.x0 && x < u.x1 && z > u.z0 && z < u.z1 && (!u.in || u.in(x, z));
// floors may lie above each other: you stand on the highest one that is not over your knees
export function groundAt(x, z, y) {
  if (MAPSTATE.id === 7) return floor7(x, z, y); const h = heightAt(x, z); let best = null, low = null;
  for (const u of UNDER.zones) { if (!inZone(u, x, z)) continue; if (u.at) return u.at(x, z, y); const f = u.floor(x, z); if (!(u.always || (u.near ? y < f + 4.2 : y < h - 1.2))) continue; if (f <= y + 0.9) { if (best === null || f > best) best = f; } else if (low === null || f < low) low = f; }
  return best !== null ? best : low !== null ? low : h;
}
// inside a walkable underground space (so rays and bullets aren't stopped by the terrain above it)
export function underFloor(x, z, y = 1e9) { let best = null, low = null; for (const u of UNDER.zones) if (inZone(u, x, z)) { const f = u.floor(x, z); if (f <= y + 0.9) { if (best === null || f > best) best = f; } else if (low === null || f < low) low = f; } return best !== null ? best : low; }
export function openUnder(x, y, z) { for (const u of UNDER.zones) if (inZone(u, x, z)) { const f = u.floor(x, z); if (y > f - 0.4 && y < (u.ceil ? u.ceil(x, z) : f + 4.5)) return true; } return false; }
export function heightAt(x, z) { return MAPSTATE.id === 7 ? height7(x, z) : MAPSTATE.id === 6 ? height6(x, z) : MAPSTATE.id === 5 ? height5(x, z) : MAPSTATE.id === 4 ? height4(x, z) : MAPSTATE.id === 3 ? height3(x, z) : MAPSTATE.id === 2 ? height2(x, z) : height1(x, z); }
function height1(x, z) {
  let h = 0;
  for (const H of HILLS) { const hr = Math.hypot((x - H.x) / H.sx, z - H.z); if (hr < H.flat + H.slope) h += H.top * sstep(1 - (hr - H.flat) / H.slope); }
  for (const [cx, cz, R] of CRATERS) {
    const r = Math.hypot(x - cx, z - cz); if (r > R * 1.6) continue;
    h += -0.85 * sstep(1 - r / R) + 0.3 * Math.exp(-(((r - R) / 0.55) ** 2));
  }
  const dx = Math.max(0, Math.abs(x) - 50), dz = Math.max(0, z < 0 ? -z - 122 : z - 56);
  const d = Math.hypot(dx, dz);
  if (d > 0) { const n = Math.sin(x * 0.13) * Math.cos(z * 0.11) + Math.sin(x * 0.05 + z * 0.07); h += Math.min(28, Math.pow(d, 1.35) * 0.05) * (1 + 0.35 * n); }
  return h;
}

function apartmentTexture(num) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#e4dccb'; g.fillRect(0, 0, 256, 512);
  for (let fl = 0; fl < 15; fl++) {
    const y = 20 + fl * 32;
    g.fillStyle = '#c9c0aa'; g.fillRect(0, y + 22, 256, 4);
    for (let u = 0; u < 4; u++) {
      const x = 14 + u * 60, r = Math.random();
      g.fillStyle = r < 0.25 ? '#1e1c1a' : r < 0.3 ? '#e09a4a' : '#56697a'; g.fillRect(x, y, 44, 18); // many windows blown out
      g.fillStyle = '#d2c9b4'; g.fillRect(x + 21, y, 2, 18);
    }
  }
  // soot streaks
  for (let k = 0; k < 6; k++) { const x = Math.random() * 256, y = Math.random() * 400; const gr = g.createLinearGradient(0, y, 0, y + 140);
    gr.addColorStop(0, 'rgba(25,22,20,.75)'); gr.addColorStop(1, 'rgba(25,22,20,0)'); g.fillStyle = gr; g.fillRect(x - 18, y, 36, 140); }
  g.fillStyle = '#7a1f1f'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.fillText(num + '동', 128, 500);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function signTexture(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d');
  g.fillStyle = '#c9b38a'; g.fillRect(0, 0, 256, 96); g.strokeStyle = '#6b5434'; g.lineWidth = 6; g.strokeRect(3, 3, 250, 90);
  g.fillStyle = '#2a2117'; g.font = 'bold 50px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildWorld(scene, quality) {
  const colliders = [];
  const R = rng(7); const MAP2 = MAPSTATE.id === 2;
  const addBox = (mesh, pad = 0) => { mesh.updateWorldMatrix(true, true); const b = new THREE.Box3().setFromObject(mesh); b.min.x -= pad; b.min.z -= pad; b.max.x += pad; b.max.z += pad; colliders.push(b); return b; };
  const shadow = o => { o.castShadow = quality.shadows; o.receiveShadow = quality.shadows; return o; };
  const gy = heightAt;
  const plumes = [];

  // ---------- shared materials (keeps draw calls low after merging) ----------
  const M = {
    sand: toon(0xb9a271), sand2: toon(0xa8925f), concrete: toon(0xa9a69c), conc2: toon(0xb8b2a6), conc3: toon(0x9c968a), plaster: toon(0xd5ccb8),
    soot: toon(0x2b2723), rubble: toon(0x8f897e), rubble2: toon(0x77726a), rebar: toon(0x4a3a2c), brick: toon(0x9a5a43), metal: toon(0x55585c),
    olive: toon(0x4b5a3b), olive2: toon(0x3e4a31), burnt: toon(0x2f2c28), tire: toon(0x1e1e1e), wood: toon(0x6b5636), trunk: toon(0x5a4330),
    leafA: toon(0x4f6b35), leafB: toon(0x5d7a3c), dead: toon(0x6a5a3e),
  };

  // ---------- sky ----------
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(MAPSTATE.id === 2 ? 0x56606c : 0x5a7fa8) }, hor: { value: new THREE.Color(MAPSTATE.id === 2 ? 0xaaa292 : 0xd6cdbb) }, sunDir: { value: new THREE.Vector3(0.45, 0.32, -0.8).normalize() } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; varying vec3 vP;
      void main(){ float h = clamp(vP.y*1.6,0.,1.); vec3 c = mix(hor, top, pow(h,0.7));
      float s = max(dot(vP, sunDir),0.); c += vec3(1.,.85,.6)*pow(s,400.)*2. + vec3(1.,.8,.5)*pow(s,8.)*.25;
      gl_FragColor = vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  });
  skyMat.userData.outlineParameters = { visible: false };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat); sky.renderOrder = -1; scene.add(sky);
  scene.fog = MAPSTATE.id === 2 ? new THREE.Fog(0x9d988b, 38, 250) : new THREE.Fog(0xcdc6b6, 60, 330);

  // ---------- ground: detailed inner terrain + coarse outer ring ----------
  const grassA = new THREE.Color(0x6b7a45), grassB = new THREE.Color(0x87915a), dirt = new THREE.Color(0x8a7a58), scorch = new THREE.Color(0x3d3a33), dust = new THREE.Color(0x9e9584), tmp = new THREE.Color();
  const groundMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp }); groundMat.userData.outlineParameters = { visible: false };
  const colorAt = (x, z, h) => {
    tmp.copy(grassA).lerp(grassB, 0.5 + 0.5 * Math.sin(x * 0.21 + Math.cos(z * 0.17) * 2));
    if (Math.abs(x - roadX(z)) < 3 && z > -66 && z < 44) tmp.lerp(dirt, 0.85);           // road
    for (const H of HILLS) if (H.top > 3) { const r = Math.hypot((x - H.x) / H.sx, z - H.z); if (r < H.flat + 2) tmp.lerp(dirt, sstep(1 - r / (H.flat + 2)) * 0.7); } // churned hilltops
    for (const [cx, cz, Rr] of CRATERS) { const r = Math.hypot(x - cx, z - cz); if (r < Rr * 1.3) tmp.lerp(scorch, sstep(1 - r / (Rr * 1.3)) * 0.9); }
    for (const [bx, bz, br] of [[-12, -6, 9], [13, -12, 9], [-7, -27, 6]]) { const r = Math.hypot(x - bx, z - bz); if (r < br) tmp.lerp(dust, sstep(1 - r / br) * 0.6); }
    return tmp;
  };
  const makeTerrain = (w, d, cx, cz, segX, segZ, inner) => {
    const g = new THREE.PlaneGeometry(w, d, segX, segZ); g.rotateX(-Math.PI / 2); g.translate(cx, 0, cz);
    const pos = g.attributes.position, cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i); let h = heightAt(x, z);
      if (inner && (MAP2 ? Math.abs(x) < 64 && z > -139 && z < 59 : Math.abs(x) < 79 && z > -134 && z < 69)) h -= 2.5; // outer ring hides under the inner terrain
      pos.setY(i, h); const c = MAP2 ? colorAt2(x, z) : colorAt(x, z, h); cols.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, groundMat); m.receiveShadow = quality.shadows; scene.add(m); return m;
  };
  const makeGrid = () => { // non-uniform grid (dense rows across trench lines)
    const { xs, zs } = gridLines(); const nx = xs.length, nz = zs.length; const pos = new Float32Array(nx * nz * 3), cols = new Float32Array(nx * nz * 3);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = xs[i], z = zs[j], k = (j * nx + i) * 3; pos[k] = x; pos[k + 1] = heightAt(x, z); pos[k + 2] = z; const c = colorAt2(x, z); cols[k] = c.r; cols[k + 1] = c.g; cols[k + 2] = c.b; }
    const idx = []; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, groundMat); m.receiveShadow = quality.shadows; scene.add(m); return m;
  };
  const ground = MAP2 ? makeGrid() : makeTerrain(160, 205, 0, -32.5, 100, 128, false);
  const outer = makeTerrain(560, 560, 0, 0, 80, 80, true);

  // ---------- distant mountains ----------
  const NM = MAP2 ? 40 : 26;
  for (let i = 0; i < NM; i++) {
    const a = (i / NM) * Math.PI * 2 + R() * 0.2, r = (MAP2 ? 200 : 240) + R() * 90, h = 45 + R() * 70;
    const m = new THREE.Mesh(new THREE.ConeGeometry(55 + R() * 40, h, 7), toon(0x4d6150)); m.material.userData.outlineParameters = { visible: false };
    m.position.set(Math.cos(a) * r, h / 2 - 6, Math.sin(a) * r); m.rotation.y = R() * 3; scene.add(m);
  }

  // ---------- destroyed apartment blocks (backdrop, outside the fence) ----------
  const aptSpots = [[-76, -40, Math.PI / 2], [-78, 10, Math.PI / 2], [76, -60, -Math.PI / 2], [78, -5, -Math.PI / 2], [-45, -150, 0], [40, -152, 0]];
  if (!MAP2) aptSpots.forEach(([x, z, ry], i) => {
    const tex = apartmentTexture(101 + i); tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(2, 1);
    const face = toon(0xe4dcc8, { map: tex }), plain = M.conc2;
    const g = new THREE.Group(); const base = gy(x, z) - 1;
    const collapse = i % 2 === 0;
    // left part full height, right part collapsed to a jagged stump
    const L = new THREE.Mesh(new THREE.BoxGeometry(20, 46, 11), [plain, plain, plain, plain, face, face]); L.position.set(-7, 23, 0); g.add(L);
    const rh = collapse ? 18 + R() * 8 : 46;
    const Rb = new THREE.Mesh(new THREE.BoxGeometry(14, rh, 11), [plain, plain, plain, plain, face, face]); Rb.position.set(10, rh / 2, 0); g.add(Rb);
    if (collapse) {
      for (let k = 0; k < 5; k++) { const c = new THREE.Mesh(new THREE.BoxGeometry(2 + R() * 4, 2 + R() * 7, 10), M.conc3); c.position.set(4 + R() * 12, rh + R() * 3, (R() - 0.5) * 2); c.rotation.z = (R() - 0.5) * 0.8; g.add(c); }
      plumes.push(new THREE.Vector3().copy(new THREE.Vector3(10, rh + 2, 0)).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry).add(new THREE.Vector3(x, base, z)));
    }
    g.position.set(x, base, z); g.rotation.y = ry; g.traverse(shadow); scene.add(g);
  });

  // ---------- fence on the north edge ----------
  if (!MAP2) for (let x = BOUNDS.minX; x <= BOUNDS.maxX; x += 4) { const z = BOUNDS.minZ - 1.5; const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 0.12), M.metal); p.position.set(x, gy(x, z) + 1.1, z); scene.add(p); }

  // ---------- generic props (all placed on the terrain) ----------
  const bagGeo = new THREE.CapsuleGeometry(0.17, 0.5, 3, 8); bagGeo.rotateZ(Math.PI / 2); bagGeo.scale(1, 0.65, 1.15);
  const sandbagWall = (x, z, len, rotY, h = 3) => {
    const g = new THREE.Group();
    for (let row = 0; row < h; row++) for (let k = 0; k < Math.floor(len / 0.78); k++) {
      const m = new THREE.Mesh(bagGeo, (row + k) % 2 ? M.sand : M.sand2);
      m.position.set(-len / 2 + 0.4 + k * 0.78 + (row % 2) * 0.39, 0.13 + row * 0.24, (R() - 0.5) * 0.05);
      if (m.position.x > len / 2 - 0.3) continue; shadow(m); g.add(m);
    }
    const y = gy(x, z); g.position.set(x, y, z); g.rotation.y = rotY; scene.add(g);
    const box = new THREE.Mesh(new THREE.BoxGeometry(len, 0.24 * h + 0.05, 0.5)); box.position.set(x, y + (0.24 * h) / 2, z); box.rotation.y = rotY; addBox(box);
  };
  const barrierShape = new THREE.Shape([new THREE.Vector2(-0.3, 0), new THREE.Vector2(0.3, 0), new THREE.Vector2(0.12, 0.3), new THREE.Vector2(0.09, 0.9), new THREE.Vector2(-0.09, 0.9), new THREE.Vector2(-0.12, 0.3)]);
  const barrierGeo = new THREE.ExtrudeGeometry(barrierShape, { depth: 3, bevelEnabled: false }); barrierGeo.translate(0, 0, -1.5);
  const barrier = (x, z, rotY) => { const m = new THREE.Mesh(barrierGeo, M.concrete); m.position.set(x, gy(x, z), z); m.rotation.y = rotY; shadow(m); scene.add(m); addBox(m); };
  const container = (x, z, rotY, color) => {
    const g = new THREE.Group(); const body = new THREE.Mesh(new THREE.BoxGeometry(6.06, 2.59, 2.44), toon(color)); body.position.y = 1.3; shadow(body); g.add(body);
    const ribMat = toon(new THREE.Color(color).multiplyScalar(0.8));
    for (let k = -2.7; k <= 2.7; k += 0.45) { const rib = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.4, 2.5), ribMat); rib.position.set(k, 1.3, 0); g.add(rib); }
    const s = new THREE.Mesh(new THREE.CircleGeometry(0.9, 7), M.soot); s.position.set(1.2, 1.5, 1.23); g.add(s);
    g.position.set(x, gy(x, z), z); g.rotation.y = rotY; scene.add(g); addBox(body);
  };
  const crate = (x, z, s = 1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1.1 * s, 1.1 * s, 1.1 * s), M.wood); m.position.set(x, gy(x, z) + 0.55 * s, z); m.rotation.y = R() * 0.3; shadow(m); scene.add(m); addBox(m); };
  const tree = (x, z, dead = false) => {
    const g = new THREE.Group(); const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 2.4, 6), dead ? M.burnt : M.trunk); trunk.position.y = 1.2; g.add(trunk);
    if (dead) { for (let k = 0; k < 3; k++) { const br = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.2, 5), M.burnt); br.position.set(0, 1.8 + k * 0.3, 0); br.rotation.z = (R() - 0.5) * 2; br.rotation.y = R() * 6; g.add(br); } }
    else { const lm = R() < 0.5 ? M.leafA : M.leafB; for (let k = 0; k < 3; k++) { const l = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3 - k * 0.25, 0), lm); l.position.set((R() - 0.5) * 0.6, 2.6 + k * 0.8, (R() - 0.5) * 0.6); g.add(l); } }
    g.traverse(shadow); g.position.set(x, gy(x, z), z); scene.add(g);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3, 0.5)); b.position.set(x, gy(x, z) + 1.5, z); addBox(b);
  };
  const rubblePile = (x, z, r = 1.5, n = 7) => {
    for (let k = 0; k < n; k++) {
      const s = 0.25 + R() * 0.6; const m = new THREE.Mesh(R() < 0.5 ? new THREE.BoxGeometry(s * 1.6, s * 0.6, s) : new THREE.IcosahedronGeometry(s * 0.6, 0), R() < 0.5 ? M.rubble : M.rubble2);
      const a = R() * 6.28, d = R() * r; m.position.set(x + Math.cos(a) * d, gy(x, z) + s * 0.2, z + Math.sin(a) * d); m.rotation.set(R(), R() * 3, R()); shadow(m); scene.add(m);
    }
    const lump = new THREE.Mesh(new THREE.IcosahedronGeometry(r * 0.8, 0), M.rubble2); lump.scale.y = 0.35; lump.position.set(x, gy(x, z), z); scene.add(lump);
  };
  const wreckTruck = (x, z, rotY) => {
    const g = new THREE.Group();
    const lower = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.9, 1.9), M.burnt); lower.position.y = 0.75;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 1.8), M.olive2); cab.position.set(1.4, 1.6, 0);
    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 1.9), M.burnt); bed.position.set(-0.9, 1.45, 0); bed.rotation.z = 0.12;
    [lower, cab, bed].forEach(m => { shadow(m); g.add(m); });
    for (const [wx, wz] of [[-1.4, 0.95], [1.4, 0.95], [-1.4, -0.95]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 10), M.tire); w.rotation.x = Math.PI / 2; w.position.set(wx, 0.4, wz); g.add(w); }
    g.position.set(x, gy(x, z), z); g.rotation.y = rotY; g.rotation.z = 0.08; scene.add(g); addBox(lower);
    plumes.push(new THREE.Vector3(x, gy(x, z) + 2, z));
  };
  const wreckTank = (x, z, rotY) => { // burnt-out tank, great cover
    const g = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(6.6, 1.3, 3.4), M.olive); hull.position.y = 1.0;
    const tracks = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.9, 3.7), M.tire); tracks.position.y = 0.45;
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.6, 0.8, 8), M.olive2); turret.position.set(-0.4, 2.0, 0.2); turret.rotation.set(0.1, 0.5, -0.12);
    const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 4.2, 6), M.burnt); gun.rotation.z = Math.PI / 2 + 0.25; gun.position.set(2.0, 1.7, 0.6);
    const sootT = new THREE.Mesh(new THREE.CircleGeometry(1.1, 7), M.soot); sootT.position.set(0.5, 1.66, 1.72);
    [hull, tracks, turret, gun, sootT].forEach(m => { shadow(m); g.add(m); });
    g.position.set(x, gy(x, z), z); g.rotation.y = rotY; scene.add(g); addBox(hull); addBox(turret);
    plumes.push(new THREE.Vector3(x - 0.4, gy(x, z) + 2.6, z));
  };
  const wire = (x, z, len, rotY) => { // barbed wire on posts (visual only)
    const g = new THREE.Group(); const n = Math.floor(len / 2.2);
    for (let k = 0; k <= n; k++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.1, 0.08), M.rebar); p.position.set(-len / 2 + k * 2.2, 0.55, 0); g.add(p); }
    for (const y of [0.45, 0.85]) { const w = new THREE.Mesh(new THREE.BoxGeometry(len, 0.03, 0.03), M.metal); w.position.y = y; g.add(w); }
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.02, 3, 8), M.metal);
    for (let k = 0; k < len / 0.5; k++) { const c = coil.clone(); c.position.set(-len / 2 + k * 0.5, 0.35, 0); c.rotation.y = Math.PI / 2; g.add(c); }
    g.position.set(x, gy(x, z), z); g.rotation.y = rotY; scene.add(g);
  };

  // ---------- ruined concrete buildings (axis aligned, walls are real cover) ----------
  const ruin = (cx, cz, w, d, floors, seed, mat) => {
    const RR = rng(seed), H = 3.1, T = 0.3, base = gy(cx, cz);
    const wall = (x0, z0, x1, z1, y0, hh, collide = true) => { // a straight wall piece between two points
      const len = Math.hypot(x1 - x0, z1 - z0); if (len < 0.05 || hh < 0.05) return;
      const horiz = Math.abs(z1 - z0) < 1e-3;
      const m = new THREE.Mesh(new THREE.BoxGeometry(horiz ? len : T, hh, horiz ? T : len), mat);
      m.position.set((x0 + x1) / 2, base + y0 + hh / 2, (z0 + z1) / 2); shadow(m); scene.add(m); if (collide) addBox(m);
      return m;
    };
    const sides = [[-w / 2, -d / 2, w / 2, -d / 2, 0, -1], [w / 2, -d / 2, w / 2, d / 2, 1, 0], [w / 2, d / 2, -w / 2, d / 2, 0, 1], [-w / 2, d / 2, -w / 2, -d / 2, -1, 0]];
    for (let f = 0; f < floors; f++) {
      const y0 = f * H;
      sides.forEach(([ax, az, bx, bz, nx, nz], si) => {
        const len = Math.hypot(bx - ax, bz - az), n = Math.round(len / 1.2), seg = len / n;
        for (let i = 0; i < n; i++) {
          const t0 = i / n, t1 = (i + 1) / n;
          const x0 = cx + ax + (bx - ax) * t0, z0 = cz + az + (bz - az) * t0, x1 = cx + ax + (bx - ax) * t1, z1 = cz + az + (bz - az) * t1;
          const corner = i === 0 || i === n - 1; let r = RR();
          if (f === 0 && (i === Math.floor(n / 2) || i === Math.floor(n / 2) - 1) && (si === 2 || si === 0)) r = 0.97; // guaranteed doorway front/back
          const top = f === floors - 1 ? H * (0.35 + RR() * 0.65) : H; // jagged top floor
          if (corner || r < 0.42) { wall(x0, z0, x1, z1, y0, corner ? H * (f === floors - 1 ? 0.9 : 1) : top); }
          else if (r < 0.75) { wall(x0, z0, x1, z1, y0, 0.95); wall(x0, z0, x1, z1, y0 + 2.2, Math.max(0, top - 2.2)); } // window
          else if (r < 0.9) { // blown hole + rubble
            if (f === 0) { rubblePile((x0 + x1) / 2 + nx * 0.8, (z0 + z1) / 2 + nz * 0.8, 0.9, 4); wall(x0, z0, x1, z1, y0 + 2.5, H - 2.5); }
            const sc = new THREE.Mesh(new THREE.CircleGeometry(0.9, 7), M.soot); sc.position.set((x0 + x1) / 2 + nx * (T / 2 + 0.02), base + y0 + 1.8, (z0 + z1) / 2 + nz * (T / 2 + 0.02));
            sc.lookAt(sc.position.x + nx, sc.position.y, sc.position.z + nz); sc.scale.y = 1.6; scene.add(sc);
          } else { if (f === 0) wall(x0, z0, x1, z1, y0 + 2.2, H - 2.2); } // doorway
          if (f === floors - 1 && RR() < 0.35) { // rebar sticking out of broken tops
            for (let k = 0; k < 2; k++) { const rb = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 4), M.rebar); rb.position.set(x0 + (x1 - x0) * RR(), base + y0 + top + 0.3, z0 + (z1 - z0) * RR()); rb.rotation.z = (RR() - 0.5) * 0.6; scene.add(rb); }
          }
        }
      });
      if (f < floors - 1) { // floor slab with missing quadrants, one fallen inside as a ramp-like slab
        const qs = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; const miss = Math.floor(RR() * 4);
        qs.forEach(([sx, sz], qi) => {
          if (qi === miss) {
            const fall = new THREE.Mesh(new THREE.BoxGeometry(w / 2 - 0.2, 0.25, d / 2 - 0.2), M.conc3);
            fall.position.set(cx + sx * w / 4, base + 1.4, cz + sz * d / 4); fall.rotation.set(sz * 0.55, 0, -sx * 0.35); shadow(fall); scene.add(fall);
            rubblePile(cx + sx * w / 4, cz + sz * d / 4, 1.2, 5); return;
          }
          const s = new THREE.Mesh(new THREE.BoxGeometry(w / 2, 0.25, d / 2), M.conc3); s.position.set(cx + sx * w / 4, base + H - 0.12 + f * H, cz + sz * d / 4); shadow(s); scene.add(s); addBox(s);
        });
      }
    }
    const fl = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), M.plaster); fl.position.set(cx, base + 0.05, cz); fl.receiveShadow = quality.shadows; scene.add(fl);
    // interior partition with a doorway
    wall(cx - w / 2, cz, cx - 1, cz, 0, H * 0.85); wall(cx + 0.3, cz, cx + w / 2 * 0.4, cz, 0, H * 0.6);
    rubblePile(cx + w / 2 + 1.5, cz - d / 4, 1.6, 8); rubblePile(cx - w / 2 - 1.2, cz + d / 3, 1.3, 6);
    plumes.push(new THREE.Vector3(cx + w / 4, base + floors * H, cz - d / 4));
  };

  const sign = (sx, sz, text, ry = 0.15) => { const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.8, 0.12), M.wood); post.position.set(sx, gy(sx, sz) + 0.9, sz); scene.add(post);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.52), toon(0xffffff, { map: signTexture(text) })); board.position.set(sx, gy(sx, sz) + 1.65, sz + 0.07); board.rotation.y = ry; scene.add(board); };
  if (MAP2) {
    layout2({ scene, M, R, gy, sandbagWall, wire, wreckTank, wreckTruck, tree, crate, rubblePile, sign, addBox, shadow, plumes });
    mergeStatic(scene, [sky, ground, outer], quality);
    return { colliders, ground, plumes };
  }
  // ================= LAYOUT: start z=+40 -> 89고지 (west) & village -> valley (enemy tank) & 112고지 (east) -> 147고지 =================
  // our own line
  sandbagWall(-6, 31, 4.6, 0); sandbagWall(11, 31, 4.6, 0.1); barrier(-18, 27, Math.PI / 2); barrier(19, 25, Math.PI / 2 + 0.2);
  // open field
  wreckTruck(-6, 17, 0.6); wreckTank(13, 9, -0.35); crate(17, 19); crate(18.2, 19.4, 0.8); barrier(-12, 10, 0.2);
  // 89고지 (west hill) with a small MG nest
  sandbagWall(-25, 10.5, 4.6, 0.25); sandbagWall(-21.5, 8, 3.8, 1.2); tree(-29, 3, true);
  // the ruined village
  ruin(-12, -6, 10, 7, 2, 11, M.conc2);
  ruin(13, -12, 8, 9, 2, 23, M.concrete);
  ruin(-7, -27, 6, 5, 1, 37, M.conc2);
  sandbagWall(-6, -15, 4.6, 0); container(-22, -24, 0.08, 0x8c3b2e); container(22, -2, -0.05, 0x2f5b86); crate(9, -24); crate(9.6, -25.2, 0.8);
  // valley + 112고지 (east hill)
  sandbagWall(24, -40, 4.6, 0); sandbagWall(28, -43, 3.8, Math.PI / 2); barrier(-18, -44, 0.3); barrier(15, -54, -0.2);
  wreckTruck(-20, -52, 2.2); container(20, -64, 0.3, 0x3f6e46); crate(-24, -60); rubblePile(10, -48, 1.4, 6);
  // 147고지: wire on the slope, trenches and a bunker on top
  wire(-10, -70, 9, 0.15); wire(9, -71, 8, -0.2); crate(-13, -74); barrier(13, -76, 0.3); rubblePile(-4, -73, 1.4, 6);
  const tz = HILL.z + 8.5;
  sandbagWall(-8, tz, 5.4, 0); sandbagWall(0.5, tz - 0.4, 4.6, 0); sandbagWall(8.5, tz, 5.4, 0);
  sandbagWall(-12.5, tz - 4, 4.6, Math.PI / 2 - 0.3); sandbagWall(12.5, tz - 4, 4.6, Math.PI / 2 + 0.3);
  { // bunker
    const bx = 0, bz = HILL.z - 3, by = gy(bx, bz);
    const back = new THREE.Mesh(new THREE.BoxGeometry(6, 2.3, 0.5), M.concrete); back.position.set(bx, by + 1.15, bz - 1.75);
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.3, 4), M.concrete); l.position.set(bx - 2.75, by + 1.15, bz);
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.3, 4), M.concrete); r.position.set(bx + 2.75, by + 1.15, bz);
    const front = new THREE.Mesh(new THREE.BoxGeometry(6, 1.05, 0.5), M.concrete); front.position.set(bx, by + 0.52, bz + 1.75);
    const fronttop = new THREE.Mesh(new THREE.BoxGeometry(6, 0.55, 0.5), M.concrete); fronttop.position.set(bx, by + 2.05, bz + 1.75);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.45, 4.6), M.conc3); roof.position.set(bx, by + 2.5, bz);
    const sc = new THREE.Mesh(new THREE.CircleGeometry(1.2, 7), M.soot); sc.position.set(bx + 1.6, by + 1.3, bz + 2.02);
    for (const m of [back, l, r, front, fronttop, roof]) { shadow(m); scene.add(m); addBox(m); } scene.add(sc);
  }
  // hill signs
  sign(-5, -67, '147고지'); sign(-19, 15, '89고지', 0.5); sign(20, -33, '112고지', -0.4);
  // trees: green at the edges, burnt near the fighting
  for (const [x, z] of [[-34, 34], [32, 30], [-36, -8], [35, -20], [-33, -90], [33, -96], [-30, 22], [-36, -50], [36, -76], [30, 12]]) tree(x, z);
  for (const [x, z] of [[-9, -30], [8, -62], [-16, -76], [24, 4], [-28, -30], [18, -36]]) tree(x, z, true);

  mergeStatic(scene, [sky, ground, outer], quality);
  return { colliders, ground, plumes };
}

// Bake every static prop into one mesh per material (hundreds of draw calls -> a few dozen)
function mergeStatic(scene, keep, quality) {
  scene.updateMatrixWorld(true);
  const groups = new Map(), victims = [];
  scene.traverse(o => {
    if (!o.isMesh || keep.includes(o) || o.isSkinnedMesh) return;
    if (Array.isArray(o.material) || o.material.map) return; // textured / multi-material stay separate
    let geo = o.geometry.clone(); for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') geo.deleteAttribute(k);
    if (geo.index) geo = geo.toNonIndexed(); geo.applyMatrix4(o.matrixWorld);
    const big = o.geometry.type === 'ConeGeometry';
    const key = o.material.uuid + (big ? 'b' : '');
    if (!groups.has(key)) groups.set(key, { mat: o.material, geos: [], big }); groups.get(key).geos.push(geo); victims.push(o);
  });
  for (const o of victims) o.removeFromParent();
  for (const { mat, geos, big } of groups.values()) {
    const m = new THREE.Mesh(mergeGeometries(geos), mat); m.castShadow = quality.shadows && !big; m.receiveShadow = quality.shadows;
    if (quality.outline === 'chars') mat.userData.outlineParameters = { visible: false };
    m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m);
  }
  scene.traverse(o => { if (o.isMesh && Array.isArray(o.material) && quality.outline === 'chars') o.material.forEach(mm => mm.userData.outlineParameters = { visible: false }); });
  for (const c of [...scene.children]) if (c.isGroup && c.children.length === 0) scene.remove(c);
}

// ---------- geometry helpers ----------
// building footprints: a Box3 can carry .poly = [x0,z0,x1,z1,...] (a vertical prism between min.y and max.y)
export function pointInPoly(P, x, z) { let ins = false; for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) { const xi = P[i], zi = P[i + 1], xj = P[j], zj = P[j + 1]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) ins = !ins; } return ins; }
// first t in [t0,t1] where the ray is inside the footprint (exact edge crossings: even a 10 cm shield can't be skipped)
function polyHit(o, d, t0, t1, P) {
  if (pointInPoly(P, o.x + d.x * t0, o.z + d.z * t0)) return t0;
  let best = -1;
  for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) {
    const ax = P[j], az = P[j + 1], ex = P[i] - ax, ez = P[i + 1] - az; const den = d.x * ez - d.z * ex; if (den < 1e-9 && den > -1e-9) continue;
    const wx = ax - o.x, wz = az - o.z; const t = (wx * ez - wz * ex) / den; if (t < t0 - 0.02 || t > t1 + 0.02 || (best >= 0 && t >= best)) continue;   // the slack matters: a square building's walls lie exactly on its box
    const u = (wx * d.z - wz * d.x) / den; if (u >= -1e-6 && u <= 1 + 1e-6) best = t < 0 ? 0 : t;
  }
  return best;
}
// rotated rectangle footprint (centre, half width, half length, yaw) as a polygon for colliders
export function rectPoly(cx, cz, hw, hl, yaw, out = new Float32Array(8)) {
  const c = Math.cos(yaw), s = Math.sin(yaw); let k = 0;
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { out[k++] = cx + sx * hw * c + sz * hl * s; out[k++] = cz - sx * hw * s + sz * hl * c; }
  return out;
}
// A collider is a Box3. Optional: .poly = true footprint (rotated wrecks, buildings), .parts = several boxes with footprints
// (tanks: two tracks, a hull with clearance underneath, a turret). The Box3 itself is then only the outer bound.
export function segmentHitsBox(o, d, len, b) {
  const mn = b.min, mx = b.max; if (mx.x < mn.x) return -1; // empty box (inactive vehicle)
  let t0 = 0, t1 = len, a, c;
  if (d.x < 1e-8 && d.x > -1e-8) { if (o.x < mn.x || o.x > mx.x) return -1; } else { a = (mn.x - o.x) / d.x; c = (mx.x - o.x) / d.x; if (a > c) { const s = a; a = c; c = s; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) return -1; }
  if (d.z < 1e-8 && d.z > -1e-8) { if (o.z < mn.z || o.z > mx.z) return -1; } else { a = (mn.z - o.z) / d.z; c = (mx.z - o.z) / d.z; if (a > c) { const s = a; a = c; c = s; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) return -1; }
  if (d.y < 1e-8 && d.y > -1e-8) { if (o.y < mn.y || o.y > mx.y) return -1; } else { a = (mn.y - o.y) / d.y; c = (mx.y - o.y) / d.y; if (a > c) { const s = a; a = c; c = s; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) return -1; }
  if (b.parts) { let best = -1; for (const p of b.parts) { const t = segmentHitsBox(o, d, best >= 0 ? best : len, p); if (t >= 0 && (best < 0 || t < best)) best = t; } return best; }
  return b.poly ? polyHit(o, d, t0, t1, b.poly) : t0;
}
// first t where the ray dips below the terrain (or -1)
export function terrainHit(o, d, len) {
  const step = 0.9; let prev = 0;
  for (let t = step; t <= len + step; t += step) {
    const tt = Math.min(t, len); const x = o.x + d.x * tt, y = o.y + d.y * tt, z = o.z + d.z * tt;
    if (y < heightAt(x, z) - 0.05 && !(UNDER.zones.length && openUnder(x, y, z))) { // refine
      let a = prev, b = tt; for (let k = 0; k < 6; k++) { const m = (a + b) / 2; if (o.y + d.y * m < heightAt(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; }
      return b;
    }
    prev = tt; if (tt >= len) break;
  }
  return -1;
}
// nearest wall / terrain hit along a ray, or -1. Boxes outside the ray's bounds are rejected with a few comparisons.
export function rayWorld(colliders, o, d, len) {
  let best = len, hit = false; const ex = o.x + d.x * len, ez = o.z + d.z * len;
  const x0 = o.x < ex ? o.x : ex, x1 = o.x < ex ? ex : o.x, z0 = o.z < ez ? o.z : ez, z1 = o.z < ez ? ez : o.z;
  for (let i = 0; i < colliders.length; i++) { const b = colliders[i]; if (b.min.x > x1 || b.max.x < x0 || b.min.z > z1 || b.max.z < z0) continue;
    const t = segmentHitsBox(o, d, best, b); if (t >= 0 && t < best) { best = t; hit = true; } }
  const th = terrainHit(o, d, best); if (th >= 0 && th < best) { best = th; hit = true; }
  return hit ? best : -1;
}
const _ld = new THREE.Vector3();
export function hasLOS(colliders, a, b) { // stops at the first thing in the way
  const d = _ld.copy(b).sub(a); const len = d.length(); if (len < 0.06) return true; d.multiplyScalar(1 / len); const L = len - 0.05;
  const x0 = a.x < b.x ? a.x : b.x, x1 = a.x < b.x ? b.x : a.x, z0 = a.z < b.z ? a.z : b.z, z1 = a.z < b.z ? b.z : a.z;
  for (let i = 0; i < colliders.length; i++) { const c = colliders[i]; if (c.min.x > x1 || c.max.x < x0 || c.min.z > z1 || c.max.z < z0) continue;
    const t = segmentHitsBox(a, d, L, c); if (t >= 0 && t < L) return false; }
  const th = terrainHit(a, d, L); return !(th >= 0 && th < L);
}
function pushOutPoly(b, p, r) {
  if (p.x < b.min.x - r || p.x > b.max.x + r || p.z < b.min.z - r || p.z > b.max.z + r) return;
  const P = b.poly; let bd = 1e9, bx = 0, bz = 0;
  for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) { const ax = P[j], az = P[j + 1], ex = P[i] - ax, ez = P[i + 1] - az; const L = ex * ex + ez * ez || 1;
    const t = Math.max(0, Math.min(1, ((p.x - ax) * ex + (p.z - az) * ez) / L)); const cx = ax + ex * t, cz = az + ez * t; const dd = (p.x - cx) ** 2 + (p.z - cz) ** 2; if (dd < bd) { bd = dd; bx = cx; bz = cz; } }
  const inside = pointInPoly(P, p.x, p.z); const dist = Math.sqrt(bd);
  if (inside) { const k = dist > 1e-6 ? (dist + r) / dist : 1; p.x += (bx - p.x) * k; p.z += (bz - p.z) * k; }
  else if (dist < r && dist > 1e-6) { p.x = bx + (p.x - bx) / dist * r; p.z = bz + (p.z - bz) / dist * r; }
}
function pushOut(b, p, r, y0, y1) { // returns true if it moved p
  if (p.x < b.min.x - r || p.x > b.max.x + r || p.z < b.min.z - r || p.z > b.max.z + r) return false;
  if (y1 < b.min.y || y0 > b.max.y - 0.35) return false;
  const px = p.x, pz = p.z;
  if (b.parts) { let m = false; for (const q of b.parts) m = pushOut(q, p, r, y0, y1) || m; return m; }
  if (b.poly) { pushOutPoly(b, p, r); return p.x !== px || p.z !== pz; }
  const cx = Math.max(b.min.x, Math.min(p.x, b.max.x)), cz = Math.max(b.min.z, Math.min(p.z, b.max.z));
  const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz; if (d2 >= r * r) return false;
  if (d2 > 1e-8) { const d = Math.sqrt(d2); p.x = cx + dx / d * r; p.z = cz + dz / d * r; }
  else { const ox = Math.min(p.x - b.min.x, b.max.x - p.x), oz = Math.min(p.z - b.min.z, b.max.z - p.z);
    if (ox < oz) p.x = (p.x - b.min.x < b.max.x - p.x) ? b.min.x - r : b.max.x + r; else p.z = (p.z - b.min.z < b.max.z - p.z) ? b.min.z - r : b.max.z + r; }
  return true;
}
export function collideCircle(colliders, p, r, y0, y1) {
  for (let pass = 0; pass < 3; pass++) { let moved = false; // again while something still pushes: one wall must not shove you into the next
    for (let i = 0; i < colliders.length; i++) if (pushOut(colliders[i], p, r, y0, y1)) moved = true;
    if (!moved) break; }
  p.x = Math.max(BOUNDS.minX, Math.min(BOUNDS.maxX, p.x)); p.z = Math.max(BOUNDS.minZ, Math.min(BOUNDS.maxZ, p.z));
}
// is a standing body (its centre) inside something solid?
export function insideSolid(colliders, x, z, y0, y1) {
  for (const b of colliders) { if (x < b.min.x || x > b.max.x || z < b.min.z || z > b.max.z || y1 < b.min.y || y0 > b.max.y - 0.35) continue;
    for (const q of b.parts || [b]) { if (x < q.min.x || x > q.max.x || z < q.min.z || z > q.max.z || y1 < q.min.y || y0 > q.max.y - 0.35) continue; if (!q.poly || pointInPoly(q.poly, x, z)) return true; } }
  return false;
}
// '용산' -> '용산으로', '세종대로' -> '세종대로로': the ending that fits the last sound of a name
export const ro = s => { s = String(s).trim(); const c = s.replace(/[^가-힣A-Za-z0-9]+$/, '').slice(-1), k = c.charCodeAt(0), f = k >= 0xac00 && k <= 0xd7a3 ? (k - 0xac00) % 28 : '036mn'.includes(c.toLowerCase()) ? 1 : 0; return s + (f && f !== 8 ? '으로' : '로'); };
export function coverSpots(colliders) {
  const spots = [];
  const inside = (x, y, z) => colliders.some(b => x > b.min.x - 0.25 && x < b.max.x + 0.25 && z > b.min.z - 0.25 && z < b.max.z + 0.25 && y + 1 > b.min.y && y < b.max.y);
  for (const b of colliders) {
    if (b.parts || b.temp) continue;   // vehicles move, shields are temporary
    if (b.poly) { // building: one spot outside the middle of each long wall
      const P = b.poly; for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) { const ex = P[i] - P[j], ez = P[i + 1] - P[j + 1], L = Math.hypot(ex, ez); if (L < 5) continue;
        let nx = ez / L, nz = -ex / L; const mx = (P[i] + P[j]) / 2, mz = (P[i + 1] + P[j + 1]) / 2; if (pointInPoly(P, mx + nx * 0.5, mz + nz * 0.5)) { nx = -nx; nz = -nz; }
        const x = mx + nx * 0.7, z = mz + nz * 0.7; spots.push({ p: new THREE.Vector3(x, heightAt(x, z), z), n: new THREE.Vector3(nx, 0, nz), h: 3, box: b, taken: null }); }
      continue;
    }
    const gyc = heightAt((b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2);
    const h = b.max.y - gyc; if (h < 0.7 || b.min.y > gyc + 0.4) continue; // must stand on the ground and be at least waist high
    const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, sx = b.max.x - b.min.x, sz = b.max.z - b.min.z;
    const add = (x, z, n) => { const y = heightAt(x, z); if (!inside(x, y, z)) spots.push({ p: new THREE.Vector3(x, y, z), n, h, box: b, taken: null }); };
    if (sx > 0.9) for (const s of [-1, 1]) for (const f of [-0.3, 0.3]) add(cx + f * sx, s > 0 ? b.max.z + 0.6 : b.min.z - 0.6, new THREE.Vector3(0, 0, s));
    if (sz > 0.9) for (const s of [-1, 1]) for (const f of [-0.3, 0.3]) add(s > 0 ? b.max.x + 0.6 : b.min.x - 0.6, cz + f * sz, new THREE.Vector3(s, 0, 0));
  }
  return spots;
}
