// Things to play with: red fuel drums that blow up when shot (and set off their neighbours) and supply crates on a parachute, on all three story maps (Drums);
// at Camp Page also rows of claymores with a firing box (Z) (Fun5). All of it costs three draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toonRamp } from './assets.js';
import { heightAt } from './world.js';
import { WEAPONS } from './player.js';
import { Mortars } from './mortar.js';
import { sfx } from './audio.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a);
// where the hordes run through: in front of the firing line, along the road, in front of the helipad (groups of 1-4)
const DRUMS = [[-4, -118, 3], [9, -133, 2], [23, -140, 4], [38, -126, 3], [52, -136, 3], [-22, -128, 2], [66, -116, 2], [84, -122, 3], [104, -112, 3], [128, -118, 2], [146, -124, 4], [172, -116, 3], [194, -122, 2], [212, -150, 4], [240, -168, 4], [262, -170, 3], [288, -160, 3], [300, -128, 2]];
// firing box, first and last mine of the row, name
const ROWS = [[25.6, -103.4, 0, -122, 48, -122], [70, -101.6, 52, -119, 90, -119], [126, -101.6, 106, -121, 148, -121], [188, -101.6, 164, -124, 204, -128], [250, -112, 226, -158, 282, -158]];
const paint = (g, hex) => { g = g.index ? g.toNonIndexed() : g; const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
const cyl = (r, h, y, hex, n = 12) => paint(new THREE.CylinderGeometry(r, r, h, n).translate(0, y, 0), hex), box = (w, h, d, x, y, z, hex) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex);

export class Drums {
  // list: [x, z, how many]; far: only the drums closer than this are drawn (0 = all of them)
  constructor(g, list, far = 0) {
    this.g = g; this.far = far; this.rows = []; const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp });
    const drum = mergeGeometries([cyl(0.31, 0.92, 0.46, 0xb3261c), cyl(0.33, 0.05, 0.05, 0x8a1c14), cyl(0.33, 0.05, 0.33, 0x8a1c14), cyl(0.33, 0.05, 0.62, 0x8a1c14), cyl(0.33, 0.05, 0.89, 0x8a1c14), cyl(0.318, 0.16, 0.475, 0xe9c23a), cyl(0.06, 0.04, 0.94, 0x26282a, 6)]);
    this.drums = list.flatMap(([x, z, n], k) => Array.from({ length: n }, (_, i) => { const a = i * 2.2 + k, r = i ? 0.72 : 0; return { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, a: a * 3 }; }));
    this.mk = (geo, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; g.scene.add(m); return m; };
    this.dM = this.mk(drum, far ? 40 : this.drums.length); this.drops = []; this.q = [];
  }
  put(m, i, x, y, z, a, k = 1) { const M = this.tmp || (this.tmp = new THREE.Matrix4()); M.makeRotationY(a).scale(V(k, k, k)); M.setPosition(x, y, z); m.setMatrixAt(i, M); m.instanceMatrix.needsUpdate = true; }
  reset() {
    this.q = []; for (const d of this.drops) this.g.scene.remove(d.o); this.drops = [];
    for (const d of this.drums) { d.y = heightAt(d.x, d.z); d.off = false; } this.draw();
  }
  // which drums are standing, and near enough to be seen
  draw() { const p = this.g.player.pos, R = this.far; let n = 0; for (const d of this.drums) if (!d.off && n < this.dM.instanceMatrix.count && (!R || (Math.abs(d.x - p.x) < R && Math.abs(d.z - p.z) < R))) this.put(this.dM, n++, d.x, d.y, d.z, d.a); this.dM.count = n; }
  // a bullet from e along dir, stopped by something else after t metres: does it hit a drum first?
  shot(e, dir, t) {
    let best = -1, bt = t + 0.4; for (let i = 0; i < this.drums.length; i++) { const d = this.drums[i]; if (d.off) continue; const dx = d.x - e.x, dz = d.z - e.z, h2 = dir.x * dir.x + dir.z * dir.z, u = (dx * dir.x + dz * dir.z) / (h2 || 1); if (u < 0.5 || u > bt) continue; const y = e.y + dir.y * u; if (y < d.y - 0.05 || y > d.y + 1.05 || Math.hypot(dx - dir.x * u, dz - dir.z * u) > 0.38) continue; bt = u; best = i; }
    if (best < 0) return false; this.blow(best); return true;
  }
  blow(i, mine = true) {
    const d = this.drums[i], g = this.g; if (d.off) return; d.off = true; this.draw(); const at = V(d.x, d.y + 0.5, d.z), far = at.distanceTo(g.player.pos); g.fx.explosion(at); g.fx.sprite(g.fx.fireTex, at.clone().setY(at.y + 1.6), 7, 0.5, { add: true, grow: 2.2 }); sfx.boom(Math.max(3, far * 0.6)); g.shake = Math.max(g.shake, Math.max(0, 0.9 - far / 45));
    if (mine) { g.mission.splash(at, 9, 300, 60, 'player', null); if (g.mp) g.mp.noteBoom(at); }
    for (let k = 0; k < this.drums.length; k++) if (!this.drums[k].off && Math.hypot(this.drums[k].x - d.x, this.drums[k].z - d.z) < 5) this.q.push([0.12 + Math.random() * 0.2, () => this.blow(k, mine)]);
  }
  // some other explosion close by (shell, grenade, another player's drum)
  boomAt(p, R = 4.5, mine = false) { for (let i = 0; i < this.drums.length; i++) { const d = this.drums[i]; if (!d.off && Math.hypot(d.x - p.x, d.z - p.z) < R && Math.abs(d.y - p.y) < 4) this.q.push([0.08 + Math.random() * 0.15, () => this.blow(i, mine)]); } }
  near(p) { return this.rows.find(r => Math.hypot(p.pos.x - r.pos.x, p.pos.z - r.pos.z) < 2.2) || null; }
  text(r) { return r.cd > 0 ? `크레모아 다시 설치 중… ${Math.ceil(r.cd)}초` : '<kbd>Z</kbd> 크레모아 격발 — 앞쪽 9발이 한꺼번에 터진다!'; }
  use(r) {
    if (r.cd > 0) return; const g = this.g, k = this.rows.indexOf(r); r.cd = 40; sfx.click(); g.hud.toast('크레모아 격발!'); r.pts.forEach((p, i) => this.q.push([0.15 + Math.abs(i - 4) * 0.07, () => { this.put(this.mM, k * 9 + i, p.x, -50, p.z, 0, 0.01); const at = p.clone().setY(p.y + 0.5), far = at.distanceTo(g.player.pos); g.fx.explosion(at); sfx.boom(Math.max(4, far * 0.7)); g.shake = Math.max(g.shake, 0.55); const safe = g.player.protectT; if (far > 6) g.player.protectT = Math.max(safe || 0, 0.02); g.mission.splash(at.setZ(at.z - 1.5), 9, 320, 0, 'player', null); g.player.protectT = safe; if (g.mp && i % 3 === 1) g.mp.noteBoom(at); }]));
  }
  // a crate under a parachute, ahead of you on the way
  supply(p, to) {
    const g = this.g, d = Math.hypot(to.x - p.x, to.z - p.z) || 1, k = Math.min(1, 17 / d); let x, z, q = 0; do { const w = 3 + q; x = p.x + (to.x - p.x) * k + rnd(-w, w); z = p.z + (to.z - p.z) * k + rnd(-w, w); } while (g.mission.insideBuilding(x, z) && ++q < 9); if (q > 8) return false;
    const o = new THREE.Group(), y = heightAt(x, z), A = g.assets && g.assets.parachute; o.add(new THREE.Mesh(this.crateG || (this.crateG = mergeGeometries([box(1.3, 0.9, 1.0, 0, 0.45, 0, 0x55603a), box(1.34, 0.1, 1.04, 0, 0.3, 0, 0xd8b540), box(1.34, 0.1, 1.04, 0, 0.68, 0, 0x3b4328)])), this.dM.material));
    if (!this.chute) { if (A) { const c = A.clone(true), b = new THREE.Box3().setFromObject(c), s = 5.5 / Math.max(b.max.x - b.min.x, b.max.z - b.min.z, 0.001), m = new THREE.MeshToonMaterial({ color: 0xc8782e, gradientMap: toonRamp, side: THREE.DoubleSide }); c.traverse(q => { if (q.isMesh) q.material = m; }); c.scale.setScalar(s); c.position.set(-(b.min.x + b.max.x) / 2 * s, 1 - b.min.y * s, -(b.min.z + b.max.z) / 2 * s); this.chute = c; } else this.chute = new THREE.Mesh(new THREE.SphereGeometry(2.6, 10, 4, 0, 6.283, 0, 1.4).translate(0, 3.4, 0), new THREE.MeshToonMaterial({ color: 0xc8782e, gradientMap: toonRamp, side: THREE.DoubleSide })); }
    o.add(this.chute.clone(true)); o.position.set(x, y + 42, z); g.scene.add(o); this.drops.push({ o, x, y, z, t: 0 }); g.hud.toast('보급품 투하! 앞쪽 하늘의 주황색 낙하산을 보라'); return true;
  }
  update(dt) {
    const g = this.g, p = g.player; if (this.far && (this.dT = (this.dT || 0) - dt) <= 0) { this.dT = 0.5; this.draw(); } for (let i = this.q.length - 1; i >= 0; i--) if ((this.q[i][0] -= dt) <= 0) this.q.splice(i, 1)[0][1]();
    this.rows.forEach((r, k) => { if (r.cd > 0 && (r.cd -= dt) <= 0) r.pts.forEach((q, i) => this.put(this.mM, k * 9 + i, q.x, q.y, q.z, 0)); });
    if (p.alive && !p.inJet) for (const d of this.drums) { if (d.off) continue; const dx = p.pos.x - d.x, dz = p.pos.z - d.z, q = dx * dx + dz * dz; if (q < 0.49 && q > 1e-6 && p.pos.y < d.y + 0.9) { const l = Math.sqrt(q); p.pos.x = d.x + dx / l * 0.7; p.pos.z = d.z + dz / l * 0.7; } }
    for (let i = this.drops.length - 1; i >= 0; i--) { const d = this.drops[i]; d.t += dt; d.o.position.y -= dt * 7.5; d.o.position.x = d.x + Math.sin(d.t * 1.1) * 0.9 * Math.max(0, d.o.position.y - d.y) / 42; d.o.rotation.y += dt * 0.25;
      if (d.o.position.y > d.y) continue; g.scene.remove(d.o); this.drops.splice(i, 1); const M = g.mission; for (let q = 0; q < 6; q++) g.fx.sprite(g.fx.dustTex, V(d.x + rnd(-1, 1), d.y + 0.3, d.z + rnd(-1, 1)), 1.2, 0.9, { vel: V(rnd(-3, 3), 0.8, rnd(-3, 3)), grow: 2 });
      M.pickups.push(M.makePickup({ kind: 'ammo', x: d.x, z: d.z })); const t = g.map === 5 && Math.random() < 0.06 ? 'arinf' : ['k13', 'rpg', 'amr', 'k13', 'rpg'][(Math.random() * 5) | 0]; M.spawnDrop({ type: t, mag: WEAPONS[t].mag, reserve: t === 'rpg' ? 4 : WEAPONS[t].mag * 4 }, V(d.x + 1.6, 0, d.z)); }
  }
}
// Camp Page: the drums in front of the firing line and five rows of claymores
export class Fun5 extends Drums {
  constructor(g) {
    super(g, DRUMS); const mk = this.mk;
    const mine = mergeGeometries([box(0.44, 0.24, 0.07, 0, 0.3, 0, 0x4d5a34), box(0.4, 0.04, 0.02, 0, 0.36, -0.045, 0xd9c25a), ...[-0.15, 0.15].flatMap(x => [box(0.02, 0.24, 0.02, x, 0.11, 0.05, 0x26282a), box(0.02, 0.24, 0.02, x, 0.11, -0.05, 0x26282a)])]);
    const fire = mergeGeometries([box(0.5, 0.42, 0.34, 0, 0.21, 0, 0xe0b52e), box(0.52, 0.07, 0.36, 0, 0.12, 0, 0x1f2123), box(0.05, 0.28, 0.05, 0, 0.55, 0, 0xc9cdd0), box(0.34, 0.06, 0.06, 0, 0.7, 0, 0xc2211d)]);
    this.rows = ROWS.map(([x, z, ax, az, bx, bz]) => ({ trap: true, pos: V(x, 0, z), pts: Array.from({ length: 9 }, (_, i) => V(ax + (bx - ax) * i / 8, 0, az + (bz - az) * i / 8 + (i % 2) * 1.4)) }));
    this.mM = mk(mine, this.rows.length * 9); this.fM = mk(fire, this.rows.length); this.reset();
  }
  reset() { super.reset(); this.rows.forEach((r, k) => { r.pos.y = heightAt(r.pos.x, r.pos.z); r.cd = 0; this.put(this.fM, k, r.pos.x, r.pos.y, r.pos.z, 0); r.pts.forEach((p, i) => { p.y = heightAt(p.x, p.z); this.put(this.mM, k * 9 + i, p.x, p.y, p.z, 0); }); }); }
}
// the mortars' "stand next to it and press Z" also serves the firing boxes
export class Mortars5 extends Mortars {
  near(p) { return super.near(p) || (this.g.mission.fun ? this.g.mission.fun.near(p) : null); }
  text(m) { return m.trap ? this.g.mission.fun.text(m) : super.text(m); }
  use(m, p) { return m.trap ? this.g.mission.fun.use(m) : super.use(m, p); }
}
