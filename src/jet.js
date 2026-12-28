// KF-16 fighter (F-16 model, parts merged) on the temporary airstrip west of the museum.
// Keyboard/mouse: W/S throttle · mouse = pitch & roll · A/D rudder · click = 20 mm cannon · Space = bomb · V = camera · Z = get in / out (eject in the air)
// RC transmitter (BETAFPV LiteRadio 2 SE, Mode 2, as USB joystick): right stick = roll/pitch, left stick = throttle/rudder,
//   switch or button = cannon, second switch/button = bomb. I = invert pitch, U = invert throttle.
import * as THREE from 'three';
import { toon, toonRamp } from './assets.js';
import { heightAt as landAt, rayWorld, BOUNDS, MAPSTATE } from './world.js';
import { onDeck } from './world6.js';

const heightAt = (x, z) => MAPSTATE.id === 6 ? Math.max(0, landAt(x, z)) : landAt(x, z);   // the sea is the ground for an aircraft
import { sfx, setWind, setJet } from './audio.js';

const V = () => new THREE.Vector3();
const SC = 3, GEAR_H = 1.75 * SC, STALL = 52, VMAX = 175, ROTATE = 62;   // SC: model drawn 3x real size

// "Little Boy"-shaped bomb: fat cylinder, rounded nose, boxy tail shroud with fins
export function littleBoyGeo() {
  const parts = []; const put = (g, hex) => { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g); };
  const body = new THREE.CylinderGeometry(0.36, 0.36, 1.5, 14); body.rotateX(Math.PI / 2); put(body, 0x5d6256);
  const nose = new THREE.SphereGeometry(0.36, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2); nose.rotateX(Math.PI / 2); nose.scale(1, 1, 0.75); nose.translate(0, 0, 0.75); put(nose, 0x6c7164);
  const band = new THREE.CylinderGeometry(0.375, 0.375, 0.08, 14); band.rotateX(Math.PI / 2); band.translate(0, 0, 0.32); put(band, 0x8a8a7a);
  const neck = new THREE.CylinderGeometry(0.36, 0.22, 0.5, 12); neck.rotateX(Math.PI / 2); neck.translate(0, 0, -1.0); put(neck, 0x5d6256);
  const shroud = new THREE.BoxGeometry(0.62, 0.62, 0.42); shroud.translate(0, 0, -1.42); put(shroud, 0x4e5348);
  const hole = new THREE.BoxGeometry(0.5, 0.5, 0.44); hole.translate(0, 0, -1.42); put(hole, 0x1e201c);
  for (const r of [0, Math.PI / 2]) { const fin = new THREE.BoxGeometry(0.62, 0.03, 0.42); fin.rotateZ(r + Math.PI / 4); fin.translate(0, 0, -1.42); put(fin, 0x4e5348); }
  const g = mergeAll(parts); g.computeVertexNormals(); return g;
}
function mergeAll(list) { let n = 0; for (const g of list) n += g.attributes.position.count; const P = new Float32Array(n * 3), C = new Float32Array(n * 3); let o = 0;
  for (const g of list) { P.set(g.attributes.position.array, o * 3); C.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); return g; }

export class Jet {
  constructor(game, gltf, pos, yaw) {
    this.game = game; this.home = { pos: pos.clone(), yaw };
    const root = this.root = new THREE.Group(); const model = this.model = new THREE.Group(); root.add(model);
    const vc = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp });
    gltf.scene.traverse(o => { if (!o.isMesh) return; let m;
      if (o.name === 'Canopy') m = toon(0x2e2a1c);
      else if (o.material.map) { o.material.map.colorSpace = THREE.SRGBColorSpace; m = new THREE.MeshToonMaterial({ map: o.material.map, gradientMap: toonRamp, color: 0xd8dde2 }); }
      else m = vc;
      const mesh = new THREE.Mesh(o.geometry, m); mesh.name = o.name; model.add(mesh); if (o.name === 'Gear') this.gear = mesh; });
    // bombs under the wings
    this.bombGeo = littleBoyGeo(); this.bombMat = vc; this.pylons = [];
    for (const x of [-2.25, -1.25, 1.25, 2.25]) { const b = new THREE.Mesh(this.bombGeo, vc); b.position.set(x, -0.95, -0.2); b.scale.setScalar(0.82); model.add(b); this.pylons.push(b); }
    // afterburner glow
    this.flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: game.fx.glowTex, color: 0xff9a40, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.flame.position.set(0, 0.15, -7.9); model.add(this.flame);
    // bomb impact predictor
    this.mark = new THREE.Mesh(new THREE.RingGeometry(5, 6.4, 28), new THREE.MeshBasicMaterial({ color: 0xff4030, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.mark.rotation.x = -Math.PI / 2; this.mark.visible = false; this.mark.renderOrder = 3; game.scene.add(this.mark);
    model.scale.setScalar(SC); this.mark.scale.setScalar(SC * 0.7);
    game.scene.add(root);
    this.bombs = []; this.keys = {}; this.inv = { pitch: false, thr: false };
    addEventListener('keydown', e => { this.keys[e.code] = true; if (!this.pilot) return;
      if (e.code === 'KeyV') this.cockpit = !this.cockpit;
      if (e.code === 'KeyI') { this.inv.pitch = !this.inv.pitch; game.hud.toast('조종기 피치 반전 ' + (this.inv.pitch ? 'ON' : 'OFF')); }
      if (e.code === 'KeyU') { this.inv.thr = !this.inv.thr; game.hud.toast('조종기 스로틀 반전 ' + (this.inv.thr ? 'ON' : 'OFF')); } });
    addEventListener('keyup', e => { this.keys[e.code] = false; });
    addEventListener('gamepadconnected', e => game.hud.toast('조종기 연결됨: ' + e.gamepad.id.slice(0, 40)));
    this.reset();
  }
  reset() {
    const p = this.home.pos; this.pos = new THREE.Vector3(p.x, heightAt(p.x, p.z) + GEAR_H, p.z); this.q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.home.yaw);
    this.speed = 0; this.thr = 0; this.onGround = true; this.dead = false; this.ammo = 510; this.nBomb = 4; this.rearmT = 0; this.cd = 0; this.root.visible = true; this.respawnT = 0;
    this.pylons.forEach(b => b.visible = true); this.place();
  }
  place() { this.root.position.copy(this.pos); this.root.quaternion.copy(this.q); if (this.gear) this.gear.visible = this.onGround || this.pos.y - heightAt(this.pos.x, this.pos.z) < 40 * SC; }
  fwd(o = V()) { return o.set(0, 0, 1).applyQuaternion(this.q); }
  canBoard(p) { return !this.dead && this.onGround && this.speed < 3 && Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z) < 8 * SC; }

  // ---------- controls: transmitter if connected, else keyboard/mouse ----------
  readInput(inp) {
    const c = { pitch: 0, roll: 0, yaw: 0, thrD: 0, thrAbs: null, fire: inp.fire, bomb: false };
    const k = this.keys; c.thrD = (inp.mz > 0 ? 1 : 0) - (inp.mz < 0 ? 1 : 0); c.yaw = -inp.mx;
    c.roll = THREE.MathUtils.clamp(inp.dx * 9, -1, 1); c.pitch = THREE.MathUtils.clamp(-inp.dy * 9, -1, 1);
    if (k.ArrowUp) c.pitch = -1; if (k.ArrowDown) c.pitch = 1; if (k.ArrowLeft) c.roll = -1; if (k.ArrowRight) c.roll = 1;
    const sp = !!k.Space; c.bomb = sp && !this.spPrev; this.spPrev = sp;
    const pads = navigator.getGamepads ? navigator.getGamepads() : []; const gp = [...pads].find(g => g && g.connected && g.axes.length >= 4);
    if (gp) { const a = gp.axes, dz = v => Math.abs(v) < 0.05 ? 0 : v;
      const roll = dz(a[0]), pitch = dz(a[1]) * (this.inv.pitch ? -1 : 1), thr = (a[2] * (this.inv.thr ? -1 : 1) + 1) / 2, yaw = dz(a[3]);
      if (Math.abs(roll) > 0 || Math.abs(pitch) > 0) { c.roll = roll; c.pitch = pitch; }
      c.thrAbs = THREE.MathUtils.clamp(thr, 0, 1); if (Math.abs(yaw) > 0) c.yaw = -yaw;
      const sw1 = (a[4] !== undefined && a[4] > 0.5) || (gp.buttons[0] && gp.buttons[0].pressed); const sw2 = (a[5] !== undefined && a[5] > 0.5) || (gp.buttons[1] && gp.buttons[1].pressed);
      if (sw1) c.fire = true; if (sw2 && !this.sw2Prev) c.bomb = true; this.sw2Prev = sw2; this.padName = gp.id; }
    else this.padName = null;
    return c;
  }

  fly(dt, inp, auto = false) {
    const g = this.game, p = g.player; const c = auto ? { pitch: -0.25, roll: -0.3, yaw: 0, thrD: -1, thrAbs: null, fire: false, bomb: false } : this.readInput(inp);
    if (c.thrAbs !== null) this.thr += (c.thrAbs - this.thr) * Math.min(1, dt * 4); else this.thr = THREE.MathUtils.clamp(this.thr + c.thrD * dt * 0.45, 0, 1);
    const f = this.fwd(); const ground = heightAt(this.pos.x, this.pos.z);
    // speed: thrust − drag − gravity along the nose (+ brakes on the ground)
    let acc = this.thr * 34 - 0.00111 * this.speed * this.speed - 9.8 * f.y; if (this.onGround) { acc -= 2.5; if (this.thr < 0.05) acc -= 9; }
    this.speed = Math.max(0, Math.min(VMAX * 1.15, this.speed + acc * dt));
    const eff = THREE.MathUtils.clamp((this.speed - 15) / 55, 0.12, 1);
    const ax = new THREE.Vector3(1, 0, 0), ay = new THREE.Vector3(0, 1, 0), az = new THREE.Vector3(0, 0, 1), dq = new THREE.Quaternion();
    if (this.onGround) {
      // taxi / take-off roll: nose wheel steering, rotate past ROTATE m/s
      const yawRate = c.yaw * 0.7 * Math.min(1, this.speed / 8 + 0.15); this.q.premultiply(dq.setFromAxisAngle(ay, yawRate * dt));
      const e = new THREE.Euler().setFromQuaternion(this.q, 'YXZ'); let pitch = -e.x; if (this.speed > ROTATE && c.pitch > 0.2) pitch = Math.min(0.28, pitch + dt * 0.5); else pitch = Math.max(0, pitch - dt * 0.6);
      this.q.setFromEuler(new THREE.Euler(-pitch, e.y, 0, 'YXZ'));
      const deck = MAPSTATE.id === 6 && onDeck(this.pos.x, this.pos.z), y0 = this.pos.y; if (deck && this.thr > 0.5 && this.speed < 88) this.speed += 42 * dt; else if (deck && this.thr < 0.3 && this.speed > 2) this.speed = Math.max(0, this.speed - 45 * dt);   // catapult and arresting wires
      this.pos.addScaledVector(V().set(f.x, 0, f.z).normalize(), this.speed * dt); this.pos.y = heightAt(this.pos.x, this.pos.z) + GEAR_H;
      if (this.pos.y < y0 - 2.5) { this.pos.y = y0; this.onGround = false; g.hud.toast(this.speed > STALL ? '발함!' : '속도가 부족하다!'); }   // over the bow
      if (pitch > 0.12 && this.speed > ROTATE) { this.onGround = false; g.hud.toast('이륙!'); }
    } else {
      this.q.multiply(dq.setFromAxisAngle(ax, -c.pitch * 1.35 * eff * dt)); this.q.multiply(dq.setFromAxisAngle(az, -c.roll * 2.7 * eff * dt)); this.q.multiply(dq.setFromAxisAngle(ay, c.yaw * 0.45 * eff * dt));
      // banked turn: lift tilts the flight path toward the low wing
      const right = V().set(1, 0, 0).applyQuaternion(this.q); const bank = Math.asin(THREE.MathUtils.clamp(-right.y, -1, 1)); const up = V().set(0, 1, 0).applyQuaternion(this.q);
      const turn = 9.8 * Math.tan(THREE.MathUtils.clamp(bank, -1.35, 1.35)) / Math.max(this.speed, 45) * (up.y > 0 ? 1 : -1); this.q.premultiply(dq.setFromAxisAngle(ay, -turn * dt * 0.9));
      // stall: nose drops, aircraft sinks
      let sink = 0; if (this.speed < STALL) { sink = (STALL - this.speed) * 0.55; this.q.premultiply(dq.setFromAxisAngle(right, 0.5 * dt)); if (!this.stallWarn) { this.stallWarn = true; g.hud.toast('실속 경고! 스로틀을 올려라'); } } else this.stallWarn = false;
      const prev = this.pos.clone(); const v = this.fwd().multiplyScalar(this.speed); v.y -= sink; this.pos.addScaledVector(v, dt);
      // stay inside the operation area
      const B = BOUNDS; if (this.pos.x < B.minX - 250 || this.pos.x > B.maxX + 250 || this.pos.z < B.minZ - 250 || this.pos.z > B.maxZ + 250) { const toC = V().set((B.minX + B.maxX) / 2 - this.pos.x, 0, (B.minZ + B.maxZ) / 2 - this.pos.z).normalize(); const fh = V().set(f.x, 0, f.z).normalize(); const side = fh.x * toC.z - fh.z * toC.x; this.q.premultiply(dq.setFromAxisAngle(ay, -Math.sign(side) * 0.6 * dt)); if ((this.warnT = (this.warnT || 0) - dt) <= 0) { this.warnT = 3; g.hud.toast('작전 구역 이탈 — 자동 선회'); } }
      if (this.pos.y > ground + 900) this.pos.y = ground + 900;
      // hits: buildings / landmarks along this frame's path, or the ground
      const d = this.pos.clone().sub(prev), L = d.length(); if (L > 0.01) { const t = rayWorld(g.colliders, prev, d.normalize(), L + 3); if (t >= 0) return this.crash(prev.addScaledVector(d, t)); }
      const gy = heightAt(this.pos.x, this.pos.z) + GEAR_H;
      if (this.pos.y <= gy) { const vy = -v.y, e = new THREE.Euler().setFromQuaternion(this.q, 'YXZ');
        if (vy < 7 && Math.abs(e.z) < 0.3 && -e.x > -0.15 && -e.x < 0.35 && this.gear.visible) { this.onGround = true; this.pos.y = gy; g.hud.toast('착륙'); this.q.setFromEuler(new THREE.Euler(e.x, e.y, 0, 'YXZ')); }
        else return this.crash(this.pos.clone().setY(gy - GEAR_H)); }
    }
    this.place(); if (auto) return;
    // weapons
    this.cd -= dt; if (c.fire && this.cd <= 0 && this.ammo > 0) { this.cd = 0.05; this.ammo--; this.cannon(); }
    if (c.bomb) this.dropBomb();
    if (this.nBomb < 4 && (this.rearmT += dt) > 18) { this.rearmT = 0; this.nBomb++; this.pylons.forEach((b, i) => b.visible = i < this.nBomb); g.hud.toast('폭탄 재장전 (' + this.nBomb + '/4)'); }
    if (this.ammo < 510 && this.onGround && this.speed < 3) this.ammo = 510;
    this.predict();
    // afterburner and sound
    this.flame.scale.setScalar(0.8 + this.thr * 3.2 * (0.85 + Math.random() * 0.3)); this.flame.material.opacity = 0.25 + this.thr * 0.75;
    setJet(0.35 + this.thr * 0.65, this.thr); setWind(Math.min(0.35, this.speed / 500), 0.3);
    // camera: chase or cockpit
    const cam = g.camera; const up = V().set(0, 1, 0).applyQuaternion(this.q);
    if (this.cockpit) { cam.position.copy(this.pos).add(V().set(0, 1.15 * SC, 3.1 * SC).applyQuaternion(this.q)); cam.quaternion.copy(this.q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI)); }
    else { const want = this.pos.clone().addScaledVector(this.fwd(), -16 * SC).addScaledVector(up, 4.2 * SC); if (!this.camP) this.camP = want.clone(); this.camP.lerp(want, Math.min(1, dt * 5)); const gy = heightAt(this.camP.x, this.camP.z) + 1.5; if (this.camP.y < gy) this.camP.y = gy;
      cam.position.copy(this.camP); cam.up.copy(up.lerp(new THREE.Vector3(0, 1, 0), 0.5).normalize()); cam.lookAt(this.camP.clone().addScaledVector(this.fwd(), 400)); cam.up.set(0, 1, 0); }
    if (g.shake > 0) { cam.position.x += (Math.random() - 0.5) * g.shake * 0.2; cam.position.y += (Math.random() - 0.5) * g.shake * 0.2; }
    cam.updateMatrixWorld();
    p.pos.copy(this.pos); p.y = this.pos.y;
  }
  update(dt) {
    const g = this.game;
    if (this.ghost && !this.dead && !this.onGround) this.fly(dt, { fire: false, mz: -1, mx: 0, dx: 0, dy: 0.01 }, true); else if (this.ghost && this.onGround) this.ghost = false;
    for (let i = this.bombs.length - 1; i >= 0; i--) { const b = this.bombs[i]; const prev = b.pos.clone(); b.vel.y -= 9.8 * dt; b.vel.multiplyScalar(1 - 0.02 * dt); b.pos.addScaledVector(b.vel, dt);
      b.mesh.position.copy(b.pos); b.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.vel.clone().normalize());
      const d = b.pos.clone().sub(prev), L = d.length(); const t = L > 0 ? rayWorld(g.colliders, prev, d.clone().normalize(), L) : -1;
      if (t >= 0 || b.pos.y <= heightAt(b.pos.x, b.pos.z)) { const at = t >= 0 ? prev.addScaledVector(d.normalize(), t) : b.pos.clone().setY(heightAt(b.pos.x, b.pos.z)); this.blast(at); g.scene.remove(b.mesh); this.bombs.splice(i, 1); } }
    if (this.dead && (this.respawnT -= dt) <= 0) { this.reset(); g.hud.toast(MAPSTATE.id === 6 ? 'KF-16 재배치 완료 (항공모함)' : 'KF-16 재배치 완료 (임시 활주로)'); }
  }
  cannon() {
    const g = this.game; const f = this.fwd(); const m = this.pos.clone().add(V().set(-0.9 * SC, 0.6 * SC, 5.5 * SC).applyQuaternion(this.q));
    const dir = f.clone(); dir.x += (Math.random() - 0.5) * 0.012; dir.y += (Math.random() - 0.5) * 0.012; dir.z += (Math.random() - 0.5) * 0.012; dir.normalize();
    let t = rayWorld(g.colliders, m, dir, 1400); const gt = this.groundT(m, dir, 1400); if (t < 0 || (gt >= 0 && gt < t)) t = gt; if (t < 0) t = 1400;
    let hitE = null; for (const en of g.enemies) { if (en.dead) continue; const cpos = en.chest(V()); const tt = cpos.clone().sub(m).dot(dir); if (tt > 0 && tt < t && m.clone().addScaledVector(dir, tt).distanceTo(cpos) < 1.8) { t = tt; hitE = en; } }
    const at = m.clone().addScaledVector(dir, t);
    if (Math.random() < 0.5) g.fx.tracer(m, at); if (Math.random() < 0.4) sfx.m4();
    if (hitE) { const k = hitE.damage(90, this.pos, g); g.player.hits++; g.hud.hitmarker(k, false); if (k) { g.player.kills++; g.onKill(hitE, false, 'player'); } }
    else { if (g.fx.impact) g.fx.impact(at, dir.clone().negate()); for (const o of g.vehicles) if (o.team === 'enemy' && o.active && !o.dead && o.box.distanceToPoint(at) < 1.5) { o.damage(o.kind === 'core' ? 9 : 7, g, true); g.hud.hitmarker(o.dead, false); break; } }
  }
  groundT(o, d, len) { for (let t = 4; t < len; t += 6) { const x = o.x + d.x * t, z = o.z + d.z * t; if (o.y + d.y * t <= heightAt(x, z)) return t; } return -1; }
  dropBomb() {
    if (this.nBomb <= 0 || this.onGround) { if (this.onGround) this.game.hud.toast('지상에서는 폭탄 투하 불가'); return; }
    this.nBomb--; this.rearmT = 0; const pyl = this.pylons[this.nBomb]; pyl.visible = false;
    const mesh = new THREE.Mesh(this.bombGeo, this.bombMat); mesh.scale.setScalar(0.82 * SC); const pos = pyl.getWorldPosition(V()); mesh.position.copy(pos); this.game.scene.add(mesh);
    this.bombs.push({ mesh, pos, vel: this.fwd().multiplyScalar(this.speed).add(V().set(0, -2, 0)) }); sfx.click(); this.game.hud.toast('폭탄 투하! (남은 ' + this.nBomb + '/4)');
  }
  predict() { // where would a bomb hit right now?
    if (this.onGround || this.nBomb <= 0 || this.pos.y - heightAt(this.pos.x, this.pos.z) < 25) { this.mark.visible = false; return; }
    const p = this.pos.clone(), v = this.fwd().multiplyScalar(this.speed); v.y -= 2;
    for (let i = 0; i < 400; i++) { v.y -= 9.8 * 0.05; v.multiplyScalar(1 - 0.001); p.addScaledVector(v, 0.05); const gy = heightAt(p.x, p.z); if (p.y <= gy) { this.mark.position.set(p.x, gy + 0.8, p.z); this.mark.visible = true; return; } }
    this.mark.visible = false;
  }
  blast(at) {
    const g = this.game; g.fx.explosion(at); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; g.fx.explosion(at.clone().add(V().set(Math.cos(a) * 7, 0, Math.sin(a) * 7))); }
    g.fx.sprite(g.fx.fireTex, at.clone().setY(at.y + 4), 26, 0.6, { add: true, grow: 2.2 });
    if (g.fx.smokeTex) for (let k = 0; k < 10; k++) g.fx.sprite(g.fx.smokeTex, at.clone().add(V().set((Math.random() - 0.5) * 14, 3, (Math.random() - 0.5) * 14)), 7, 4 + Math.random() * 2, { vel: V().set(0, 3 + Math.random() * 4, 0), grow: 2.5, rise: 0.5 });
    sfx.boom(at.distanceTo(g.camera.position) / 3); g.shake = Math.max(g.shake, 1.2);
    if (g.mission && g.mission.splash) g.mission.splash(at, 32, 420, 280, 'playerTank', null);
  }
  crash(at) {
    const g = this.game; this.dead = true; this.root.visible = false; this.mark.visible = false; this.respawnT = 25; this.blast(at);
    const p = g.player; const pilot = this.pilot; this.pilot = null; this.ghost = false; if (pilot) { p.inJet = null; p.pos.copy(at); p.y = at.y; p.damage(999, at, g); g.hud.banner('KF-16 추락', '전투기는 25초 뒤 다시 배치된다'); }
  }
}
