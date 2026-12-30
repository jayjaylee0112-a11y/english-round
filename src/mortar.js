// Low-poly mortars that really fire: every shell leaves a tube, climbs, and comes down where the red ring is.
// Enemy mortars have a crew of two (kill them, or blow the tube up, and it falls silent). ROK mortars can be fired by the player with Z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toon } from './assets.js';
import { heightAt, rayWorld } from './world.js';
import { sfx } from './audio.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a), TILT = 0.44, LEN = 1.38, G = 9.8, SIZE = 1.06;
let geo = null;
function cyl(r0, r1, h, n, x, y, z, rx = 0, rz = 0) { const g = new THREE.CylinderGeometry(r1, r0, h, n); g.rotateX(rx); g.rotateZ(rz); g.translate(x, y, z); return g.toNonIndexed(); }
function box(a, b, c, x, y, z, ry = 0) { const g = new THREE.BoxGeometry(a, b, c); g.rotateY(ry); g.translate(x, y, z); return g.toNonIndexed(); }
// a rod between two points
function rod(r, p, q, n = 6) { const d = V().subVectors(q, p), g = new THREE.CylinderGeometry(r, r, d.length(), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); g.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2); return g.toNonIndexed(); }
function parts() { // forward is +z
  if (geo) return geo; const s = Math.sin(TILT), c = Math.cos(TILT), at = k => V(0, 0.09 + c * k, s * k);
  const tube = mergeGeometries([rod(0.062, at(0.02), at(LEN), 10), rod(0.078, at(LEN - 0.1), at(LEN), 10), rod(0.082, at(0), at(0.16), 10), rod(0.072, at(0.72), at(0.84), 10)]);
  const m = at(0.78), foot = [V(-0.42, 0.02, 0.86), V(0.42, 0.02, 0.86)], stand = mergeGeometries([cyl(0.36, 0.33, 0.05, 9, 0, 0.03, -0.02), cyl(0.12, 0.09, 0.08, 7, 0, 0.09, 0), ...[0, 1, 2, 3].map(i => box(0.62, 0.035, 0.05, 0, 0.07, -0.02, i * Math.PI / 4)), rod(0.022, m.clone().add(V(-0.05, -0.02, 0.03)), foot[0]), rod(0.022, m.clone().add(V(0.05, -0.02, 0.03)), foot[1]), rod(0.014, foot[0].clone().lerp(m, 0.35), foot[1].clone().lerp(m, 0.35)), cyl(0.06, 0.05, 0.03, 6, -0.42, 0.015, 0.86), cyl(0.06, 0.05, 0.03, 6, 0.42, 0.015, 0.86), box(0.2, 0.05, 0.06, 0, m.y - 0.05, m.z + 0.03), rod(0.012, m.clone().add(V(0.1, -0.04, 0.03)), m.clone().add(V(0.2, -0.04, 0.03))), box(0.05, 0.1, 0.07, -0.13, m.y + 0.06, m.z - 0.02)]);
  const body = (x, y, z, up) => { const g = mergeGeometries([cyl(0.028, 0.055, 0.16, 7, 0, 0.13, 0), cyl(0.055, 0.052, 0.1, 7, 0, 0.26, 0), cyl(0.05, 0.008, 0.12, 7, 0, 0.37, 0)]); const f = mergeGeometries([cyl(0.018, 0.018, 0.12, 5, 0, 0.0, 0), box(0.11, 0.06, 0.012, 0, -0.03, 0), box(0.012, 0.06, 0.11, 0, -0.03, 0)]); if (!up) { g.rotateX(Math.PI / 2); f.rotateX(Math.PI / 2); } g.translate(x, y, z); f.translate(x, y, z); return [g, f]; };
  const stack = [[-0.95, 0.42, -0.1], [-0.82, 0.42, -0.1], [-0.69, 0.42, -0.1], [-0.88, 0.42, 0.05], [-0.75, 0.42, 0.05]].map(([x, y, z]) => body(x, y - 0.36 + 0.06, z, true)), one = body(0, 0, 0, false);
  const crate = mergeGeometries([box(0.62, 0.3, 0.44, -0.84, 0.15, -0.62), box(0.66, 0.05, 0.48, -0.84, 0.32, -0.62)]), band = mergeGeometries([box(0.63, 0.06, 0.45, -0.84, 0.16, -0.62)]);
  geo = { tube, stand, crate, band, shells: mergeGeometries(stack.map(q => q[0])), fins: mergeGeometries(stack.map(q => q[1])), shell: one[0], fin: one[1] };
  /* everything that does not move, in one piece with painted corners */ const paint = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g = g.clone(); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  geo.still = mergeGeometries([paint(geo.stand, 0x24272a), paint(geo.crate, 0x6a5a33), paint(geo.band, 0xe0b93c), paint(geo.shells, 0x59613a), paint(geo.fins, 0x24272a)]); return geo;
}
export class Mortars {
  constructor(g) { this.g = g; this.list = []; this.fly = []; this.rings = []; const P = parts(); this.mat = { nk: toon(0x4d5238), rok: toon(0x3d4a34), dark: toon(0x24272a), brass: toon(0x59613a), crate: toon(0x6a5a33), band: toon(0xe0b93c), still: toon(0xffffff, { vertexColors: true }) };
    this.shellM = Array.from({ length: 14 }, () => { const o = new THREE.Group(); o.add(new THREE.Mesh(P.shell, this.mat.brass), new THREE.Mesh(P.fin, this.mat.dark)); o.scale.setScalar(1.7); o.visible = false; g.scene.add(o); return o; }); }
  clear() { for (const m of this.list) this.g.scene.remove(m.o); this.list = []; for (const s of this.fly) this.drop(s); this.fly = []; }
  drop(s) { s.o.visible = false; if (s.ring) this.g.scene.remove(s.ring); }
  add(team, x, z, yaw, o = {}) {
    const g = this.g, P = parts(), r = new THREE.Group(), y = o.y ?? heightAt(x, z), mk = (q, m) => { const e = new THREE.Mesh(q, m); e.castShadow = true; r.add(e); return e; }; const tube = new THREE.Group(); { const e = new THREE.Mesh(P.tube, this.mat[team]); e.castShadow = true; tube.add(e); r.add(tube); }
    mk(P.still, this.mat.still); r.scale.setScalar(SIZE); r.position.set(x, y, z); r.rotation.y = yaw; g.scene.add(r);
    const m = { team, o: r, tube, pos: V(x, y, z), yaw, t: rnd(1, 6), burst: 0, kick: 0, dead: false, crew: [], ammo: 12, wait: 0, cd: 0, range: o.range || 190 }; this.list.push(m);
    if (team === 'nk' && !(g.mp && g.mp.isClient)) for (const [dx, dz] of [[1.15, -0.25], [-0.2, -1.15]]) { const cx = x + Math.cos(yaw) * dx + Math.sin(yaw) * dz, cz = z - Math.sin(yaw) * dx + Math.cos(yaw) * dz, e = g.mission.unit('nk', cx, cz, yaw, { name: '북한군 박격포병', hold: true, crouch: true, accuracy: 0.25, damage: 5, range: 55, alertAlways: true, noGrenade: true, y: o.y }); if (o.y !== undefined) e.pos.y = o.y; e.hp = 80; m.crew.push(e); g.enemies.push(e); g.scene.add(e.root); }
    return m;
  }
  alive(m) { return !m.dead && (m.team === 'rok' || !m.crew.length || m.crew.some(e => !e.dead)); }
  muzzle(m) { return V(0, 0.09 + Math.cos(TILT) * LEN, Math.sin(TILT) * LEN).multiplyScalar(SIZE).applyAxisAngle(V(0, 1, 0), m.o.rotation.y).add(m.pos); }
  // send a shell from mortar m to a point; T = seconds in the air
  fire(m, at, T, near, mine) {
    const o = this.shellM.find(q => !q.visible); if (!o) return false; const g = this.g, a = this.muzzle(m), d = Math.atan2(at.x - m.pos.x, at.z - m.pos.z); m.o.rotation.y = d; m.kick = 1; o.visible = true; o.position.copy(a);
    const s = { o, a, at: at.clone(), t: 0, T, mine, ring: null, near, puff: 0 }; this.fly.push(s); if (near || mine) { s.ring = new THREE.Mesh(this.ringG || (this.ringG = new THREE.RingGeometry(3.6, 4.4, 24).rotateX(-Math.PI / 2)), mine ? this.ringY || (this.ringY = new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide })) : this.ringR || (this.ringR = new THREE.MeshBasicMaterial({ color: 0xff3a28, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide }))); s.ring.userData.outlineParameters = { visible: false }; s.ring.renderOrder = 3; s.ring.position.copy(at).y += 0.25; s.ring.visible = !!mine; g.scene.add(s.ring); }
    const fx = g.fx, far = a.distanceTo(g.camera.position); fx.sprite(fx.fireTex, a.clone().add(V(Math.sin(d) * 0.3, 0.6, Math.cos(d) * 0.3)), 1.5, 0.12, { add: true, grow: 1.4 }); for (let i = 0; i < 5; i++) fx.sprite(fx.smokeTex, a.clone(), rnd(0.5, 0.9), rnd(0.9, 1.6), { vel: V(Math.sin(d) * rnd(0.4, 1.6) + rnd(-0.4, 0.4), rnd(1.4, 3.4), Math.cos(d) * rnd(0.4, 1.6)), grow: 2 }); for (let i = 0; i < 4; i++) fx.sprite(fx.dustTex, m.pos.clone().setY(m.pos.y + 0.2), rnd(0.4, 0.8), 0.7, { vel: V(rnd(-2, 2), rnd(0.2, 0.9), rnd(-2, 2)), grow: 2 }); if (sfx.mortar) sfx.mortar(far); return true;
  }
  step(s, u, out) { const h = 0.5 * G * 1.35 * s.T * s.T * u * (1 - u); return out.set(s.a.x + (s.at.x - s.a.x) * u, s.a.y + (s.at.y - s.a.y) * u + h, s.a.z + (s.at.z - s.a.z) * u); }
  update(dt) {
    const g = this.g, fx = g.fx, W = V();
    for (const m of this.list) { m.kick = Math.max(0, m.kick - dt * 3.2); m.tube.position.set(0, -0.05 * m.kick * Math.cos(TILT), -0.07 * m.kick * Math.sin(TILT)); m.cd = Math.max(0, m.cd - dt); if (m.team === 'rok' && m.ammo <= 0 && (m.wait -= dt) <= 0) { m.ammo = 12; if (m.pos.distanceTo(g.player.pos) < 30) g.hud.toast('박격포 포탄 보급 완료'); } }
    for (let i = this.fly.length - 1; i >= 0; i--) { const s = this.fly[i]; s.t += dt; const u = s.t / s.T; if (u >= 1) { this.fly.splice(i, 1); this.drop(s); this.land(s); continue; }
      this.step(s, u, s.o.position); this.step(s, Math.min(1, u + 0.02), W); s.o.lookAt(W); if (s.ring && !s.mine) s.ring.visible = s.T - s.t < 1.9; if (s.ring) { const k = 0.6 + 0.4 * Math.min(1, (s.T - s.t) / 1.9); s.ring.scale.set(k, 1, k); } if ((s.puff -= dt) <= 0) { s.puff = 0.07; fx.sprite(fx.smokeTex, s.o.position.clone(), 0.35, 0.8, { grow: 1.6 }); } }
  }
  land(s) {
    const g = this.g, p = g.player, at = s.at, d = at.distanceTo(p.pos); g.fx.explosion(at); sfx.boom(Math.max(5, d * 0.7)); g.shake = Math.max(g.shake, Math.max(0, 0.7 - d / 50));
    if (s.mine) { const safe = p.protectT; if (d > 5) p.protectT = Math.max(p.protectT || 0, 0.02); g.mission.splash(at, 7.5, 260, 170, 'player', null); p.protectT = safe; if (g.mp) g.mp.noteBoom(at); return; }
    if (s.hit) s.hit(at, d);
  }
  // anything that explodes next to a mortar can finish it off
  blast(at, R) { for (const m of this.list) if (m.team === 'nk' && !m.dead && m.pos.distanceTo(at) < R * 0.6 + 1) { m.dead = true; m.tube.rotation.set(1.05, 0.4, 0.25); m.tube.position.y = 0.1; for (const e of m.crew) if (!e.dead) e.damage(999, at, this.g); this.g.fx.addDynamicSmoke(m.pos.clone().setY(m.pos.y + 0.3)); this.g.hud.toast('적 박격포 파괴!'); } }
  // enemy mortars work on their own: single shots, quick strings and long pauses, never a steady beat. hit(at, d) does the damage
  barrage(dt, focus, hit, reach = 150) {
    const g = this.g; if (!focus.length) return; for (const m of this.list) { if (m.team !== 'nk' || !this.alive(m)) continue; if ((m.t -= dt) > 0) continue; if (m.burst > 0) { m.burst--; m.t = rnd(0.7, 1.7); } else { m.t = rnd(3.5, 13); if (Math.random() < 0.4) m.burst = 1 + ((Math.random() * 3) | 0); }
      const c = focus[(Math.random() * focus.length) | 0], D = Math.hypot(c.x - m.pos.x, c.z - m.pos.z); if (D > reach || D < 14 || heightAt(c.x, c.z) - c.y > 4) { m.t = 2; continue; } const near = Math.random() < 0.24, a = Math.random() * 6.283, r = near ? rnd(2, 8) : rnd(11, 34), x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r, y = Math.abs(heightAt(x, z) - c.y) > 9 ? c.y : heightAt(x, z);
      if (g.mission.insideBuilding && g.mission.insideBuilding(x, z)) { m.t = 0.5; continue; } const n = this.fly.length; if (this.fire(m, V(x, y, z), rnd(2.7, 3.4), true, false)) this.fly[n].hit = hit; }
  }
  // the usual hit: hurts the player (alone) and the soldiers of the other side
  hit(at, d) { const g = this.g, p = g.player; if (!g.mp && p.alive && !p.inJet && !p.aboard && !p.zip && d < 5.2) p.damage(Math.round(66 * (1 - d / 7)), at, g); if (!(g.mp && g.mp.isClient)) for (const e of [...g.allies]) if (!e.dead && !e.sleep && !e.buddy && e.pos.distanceTo(at) < 4) e.damage(90, at, g); }
  // put them on free ground as close as possible to the wished spots
  place(team, spots) { const M = this.g.mission; for (const [x0, z0, yaw] of spots) for (let k = 0; k < 60; k++) { const a = k * 2.4, r = k * 0.45, x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r; if (M.insideBuilding(x, z) || M.insideBuilding(x + 1.2, z) || M.insideBuilding(x - 1.2, z) || M.insideBuilding(x, z + 1.2)) continue; this.add(team, x, z, yaw || 0); break; } }
  // the player's own: stand next to it, look where the shell should go, press Z
  near(p) { let b = null; for (const m of this.list) if (m.team === 'rok' && !m.dead && Math.hypot(p.pos.x - m.pos.x, p.pos.z - m.pos.z) < 2.5 && Math.abs(p.pos.y - m.pos.y) < 3) b = m; return b; }
  text(m) { return m.ammo <= 0 ? `포탄 보급 중… ${Math.max(1, Math.ceil(m.wait))}초` : m.cd > 0 ? `장전 중… (${m.ammo}발 남음)` : `<kbd>Z</kbd> 박격포 발사 — 보는 곳으로 떨어진다 (${m.ammo}발)`; }
  use(m, p) {
    const g = this.g; if (m.cd > 0 || m.ammo <= 0) return; const c = g.camera.position, d = V(); g.camera.getWorldDirection(d); let t = rayWorld(g.colliders, c, d, m.range); if (t < 0) t = m.range; for (let q = 3; q < t; q += 2) if (c.y + d.y * q <= heightAt(c.x + d.x * q, c.z + d.z * q)) { t = q; break; }
    const at = c.clone().addScaledVector(d, t); at.y = heightAt(at.x, at.z); if (Math.hypot(at.x - m.pos.x, at.z - m.pos.z) < 18) { g.hud.toast('너무 가깝다 — 더 멀리 조준하라'); return; }
    if (this.fire(m, at, 2.1, false, true)) { m.cd = 1.9; if (--m.ammo <= 0) m.wait = 22; }
  }
}
