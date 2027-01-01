// Vehicles: allied M1 Abrams (escort), enemy V-07 armoured car (MG turret), enemy main battle tank (procedural model)
import * as THREE from 'three';
import { toon, toonRamp } from './assets.js';
import { SCHEMES, paintHull, paintTurret, paintSlingshotPart } from './paint.js';
import { heightAt, hasLOS, rayWorld, rectPoly } from './world.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sfx } from './audio.js';

const V = () => new THREE.Vector3();
const burntMat = toon(0x2a2724);

// Merge every mesh under `node` into ONE mesh; material colours become vertex colours (1 draw call)
function bake(node, tint = null, painter = null) {
  node.updateWorldMatrix(true, true);
  const inv = node.matrixWorld.clone().invert(); const geos = [];
  node.traverse(o => {
    if (!o.isMesh) return;
    let g = o.geometry.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (g.index) g = g.toNonIndexed(); if (!g.attributes.normal) g.computeVertexNormals();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const c = tint ? new THREE.Color(tint) : (o.material.color ? o.material.color.clone() : new THREE.Color(0x777777));
    const n = g.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); if (painter) painter(g, (o.material && o.material.name) || o.name || ''); geos.push(g);
  });
  const m = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp }));
  m.castShadow = true; return m;
}

function starTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#4a5236'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#c8282c'; g.beginPath();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 22 : 54, t = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(64 + r * Math.cos(t), 64 + r * Math.sin(t)); }
  g.closePath(); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Enemy MBT built from primitives (dark olive, red star). Returns { hull, turret(pivot group with barrel) }
function buildEnemyTank() {
  const olive = toon(0x4a5236), dark = toon(0x2a2d24), track = toon(0x1f1f1d);
  const hullG = new THREE.Group();
  const prof = new THREE.Shape([new THREE.Vector2(-3.3, 0.45), new THREE.Vector2(2.6, 0.45), new THREE.Vector2(3.4, 1.05), new THREE.Vector2(2.5, 1.65), new THREE.Vector2(-3.2, 1.65), new THREE.Vector2(-3.4, 1.1)]);
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(prof, { depth: 2.2, bevelEnabled: false }).translate(0, 0, -1.1).rotateY(-Math.PI / 2), olive); hullG.add(body);
  for (const s of [-1, 1]) {
    const tr = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.95, 6.6), track); tr.position.set(s * 1.5, 0.55, 0); hullG.add(tr);
    const fender = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 6.4), olive); fender.position.set(s * 1.5, 1.08, 0); hullG.add(fender);
    for (let k = 0; k < 5; k++) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.2, 10), dark); w.rotation.z = Math.PI / 2; w.position.set(s * 1.83, 0.45, -2.4 + k * 1.2); hullG.add(w); }
    for (let k = 0; k < 2; k++) { const fuel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.9, 8), dark); fuel.rotation.x = Math.PI / 2; fuel.position.set(s * 1.45, 1.3, -2.2 - k * 0.0 + (k ? -0.0 : 0) + k * -0.0); fuel.position.z = -2.0 - k * 1.0; hullG.add(fuel); }
  }
  const turretG = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.45, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), olive); dome.scale.set(1, 0.5, 1.12); turretG.add(dome);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.5, 0.18, 14), dark); ring.position.y = 0.05; turretG.add(ring);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.3, 10), olive); cup.position.set(-0.5, 0.75, -0.3); turretG.add(cup);
  const barrelG = new THREE.Group(); barrelG.position.set(0, 0.42, 1.1); barrelG.name = 'BARREL';
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.1, 4.8, 8), olive); barrel.rotation.x = Math.PI / 2; barrel.position.z = 2.4; barrelG.add(barrel);
  const fume = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.6, 8), olive); fume.rotation.x = Math.PI / 2; fume.position.z = 2.6; barrelG.add(fume);
  const mant = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.5), dark); mant.position.z = 0.1; barrelG.add(mant);
  turretG.add(barrelG);
  const starM = new THREE.MeshToonMaterial({ map: starTex(), gradientMap: toonRamp });
  for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), starM); st.position.set(s * 1.36, 0.32, 0); st.rotation.y = s * Math.PI / 2; turretG.add(st); }
  hullG.traverse(o => { if (o.isMesh) o.castShadow = true; }); turretG.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { hullG, turretG, barrelG };
}

const foesOf = g => g.mission.br ? g.mission.foes() : g.enemies, foeCar = (g, v) => v.team === 'enemy' || (g.mission.br && v !== g.player.inVehicle);
export const CLEARANCE = 0.5;   // gap under a tank's hull
function bounds(b, y0, y1) { const P = b.poly; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < 8; i += 2) { if (P[i] < x0) x0 = P[i]; if (P[i] > x1) x1 = P[i]; if (P[i + 1] < z0) z0 = P[i + 1]; if (P[i + 1] > z1) z1 = P[i + 1]; } b.min.set(x0, y0, z0); b.max.set(x1, y1, z1); }
export class Vehicle {
  constructor(game, o) {
    Object.assign(this, { team: 'enemy', hp: 100, speed: 3, turnRate: 0.6, turretRate: 0.9, path: [], loop: false, wp: 0, waitT: 0, cd: 2, aimT: 0, active: true, dead: false, disabled: false, burst: 0 }, o);
    this.game = game; this.id = (Vehicle.n = (Vehicle.n || 0) + 1); this.root = new THREE.Group(); this.pos = this.pos.clone(); this.vel = 0;
    this.root.add(this.hull); this.turretPivot = this.turret; this.root.add(this.turret);
    const bb = new THREE.Box3().setFromObject(this.hull); this.half = new THREE.Vector3().subVectors(bb.max, bb.min).multiplyScalar(0.5);
    this.centerOff = new THREE.Vector3().addVectors(bb.max, bb.min).multiplyScalar(0.5);
    this.root.updateMatrixWorld(true); this.height = Math.max(bb.max.y, new THREE.Box3().setFromObject(this.turret).max.y);
    this.box = new THREE.Box3(); game.colliders.push(this.box);
    this.turretYaw = 0; this.pitch = 0; this.roll = 0;
    if (this.kind === 'tank' || this.kind === 'abrams') { // detailed hitbox: two tracks, a hull you can crawl under, a turret that turns
      const tb = new THREE.Box3().setFromObject(this.turret); const part = () => { const b = new THREE.Box3(); b.poly = new Float32Array(8); return b; };
      this.hullTop = Math.min(bb.max.y, Math.max(1.3, tb.min.y + 0.15)); this.turHx = Math.min(this.half.x * 0.95, (tb.max.x - tb.min.x) / 2); this.turHz = this.turHx * 1.15;
      this.box.parts = [part(), part(), part(), part()];
    }
    game.scene.add(this.root); this.place(); this.root.visible = this.active;
    if (!this.active) this.box.makeEmpty();
    this.glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: game.fx.glowTex, color: 0xff3020, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.glint.scale.setScalar(1.4); this.glint.visible = false; game.scene.add(this.glint);
  }
  activate() { this.active = true; this.root.visible = true; this.place(); }
  center(out = V()) { return out.copy(this.centerOff).applyEuler(this.root.rotation).add(this.root.position); }
  turretTop(out = V()) { return this.turret.getWorldPosition(out).add(new THREE.Vector3(0, 0.6, 0)); }
  muzzle(out = V()) { return this.turret.localToWorld(out.copy(this.muzzleLocal)); }
  place() {
    const p = this.pos;
    // parked and settled: nothing to recompute (most of the tanks on the map, every frame)
    if (this.active && !this.box.isEmpty() && this.lx === p.x && this.lz === p.z && this.lyaw === this.yaw) { if (++this.still > 40) { if (this.lty !== this.turretYaw) { this.lty = this.turretYaw; this.turret.rotation.y = this.turretYaw; if (this.box.parts) this.placeTurretBox(); } return; } }
    else { this.still = 0; this.lx = p.x; this.lz = p.z; this.lyaw = this.yaw; } const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const hf = heightAt(p.x + fx * 2.4, p.z + fz * 2.4), hb = heightAt(p.x - fx * 2.4, p.z - fz * 2.4);
    const hl = heightAt(p.x + fz * 1.3, p.z - fx * 1.3), hr = heightAt(p.x - fz * 1.3, p.z + fx * 1.3);
    p.y = (hf + hb + hl + hr) / 4;
    const tp = Math.max(-0.3, Math.min(0.3, Math.atan2(hb - hf, 4.8))), tr = Math.max(-0.2, Math.min(0.2, Math.atan2(hl - hr, 2.6) * 0.6)); // never tip over
    this.pitch += (tp - this.pitch) * 0.15; this.roll += (tr - this.roll) * 0.15;
    this.root.position.copy(p); this.root.rotation.set(this.pitch, this.yaw, this.roll, 'YXZ');
    this.turret.rotation.y = this.turretYaw;
    // axis-aligned collider around the rotated hull box
    const c = Math.abs(Math.cos(this.yaw)), s = Math.abs(Math.sin(this.yaw));
    const hx = this.half.x * c + this.half.z * s, hz = this.half.x * s + this.half.z * c, ctr = this.center();
    if (!this.active) return;
    this.box.min.set(ctr.x - hx, p.y, ctr.z - hz); this.box.max.set(ctr.x + hx, p.y + this.height * 0.92, ctr.z + hz);
    if (!this.box.parts) { this.box.poly = rectPoly(ctr.x, ctr.z, this.half.x, this.half.z, this.yaw, this.box.poly || undefined); return; }
    const [tl, tr2, hull, tur] = this.box.parts, c1 = Math.cos(this.yaw), s1 = Math.sin(this.yaw), off = this.half.x - 0.33;
    const put = (q, x, z, w, l, y0, y1) => { rectPoly(x, z, w, l, this.yaw, q.poly); bounds(q, p.y + y0, p.y + y1); };
    put(tl, ctr.x - off * c1, ctr.z + off * s1, 0.33, this.half.z * 0.96, 0, 1.0); put(tr2, ctr.x + off * c1, ctr.z - off * s1, 0.33, this.half.z * 0.96, 0, 1.0);
    put(hull, ctr.x, ctr.z, this.half.x, this.half.z, CLEARANCE, this.hullTop); void tur; this.placeTurretBox();
  }
  placeTurretBox() { const q = this.box.parts[3], t = this.turret.position, c = Math.cos(this.yaw), s = Math.sin(this.yaw), x = this.pos.x + t.x * c + t.z * s, z = this.pos.z - t.x * s + t.z * c;
    rectPoly(x, z, this.turHx, this.turHz, this.yaw + this.turretYaw, q.poly); bounds(q, this.pos.y + this.hullTop - 0.1, this.pos.y + this.height * 0.95);
  }
  damage(n, game, byPlayer = false) {
    if (this.dead || !this.active) return;
    if (this.invulnerable) { if (this.onHit) this.onHit(game); return; }
    if (this.armor) n *= this.armor; this.hp -= n; if (this.team === 'enemy') game.hud.vehicleHit(this); else if (this.driver) game.hud.damageFrom(this.pos.clone().add(new THREE.Vector3(Math.random() - 0.5, 0, -1)));
    if (this.hp <= 0) this.destroy(game, byPlayer);
  }
  destroy(game, byPlayer) {
    this.dead = true; this.hp = 0; this.glint.visible = false; if (byPlayer && this.team === 'enemy' && game.feats) game.feats.tank();
    const c = this.center(); game.fx.explosion(c); game.fx.explosion(c.clone().add(new THREE.Vector3(0.8, 1, 0.3))); sfx.boom(c.distanceTo(game.player.pos));
    game.shake = Math.max(game.shake, 0.8);
    this.root.traverse(o => { if (o.isMesh && !o.material.map) o.material = burntMat; });
    this.turret.rotation.x = -0.12; this.turret.rotation.z = 0.2; this.turretYaw += 0.6;
    game.fx.addDynamicSmoke(this.turretTop());
    if (this.driver) this.driver.exitVehicle(true);
    game.onVehicleDestroyed(this, byPlayer);
  }
  aimAt(target, dt) {
    const tp = this.root.worldToLocal(target.clone());
    const want = Math.atan2(tp.x - this.turret.position.x, tp.z - this.turret.position.z);
    let d = want - this.turretYaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    this.turretYaw += Math.max(-this.turretRate * dt, Math.min(this.turretRate * dt, d));
    if (this.barrel) { const m = this.muzzle(); const el = Math.atan2(target.y - m.y, Math.hypot(target.x - m.x, target.z - m.z)); this.barrel.rotation.x += (-el - this.barrel.rotation.x) * Math.min(1, dt * 3); }
    return Math.abs(d);
  }
  drive(dt, game) {
    if (!this.path.length || this.disabled) { this.vel = 0; return; }
    const w = this.path[this.wp]; const to = new THREE.Vector3(w.x - this.pos.x, 0, w.z - this.pos.z); const dist = to.length();
    if (dist < (this.reach || 1.2)) {
      if (w.hold && w.hold(game)) { this.vel = Math.max(0, this.vel - dt * 3); return; }
      if (this.wp < this.path.length - 1) this.wp++; else if (this.loop) this.wp = 0; else { this.vel = 0; return; }
      return;
    }
    if (this.escort && game.player.pos.distanceTo(this.pos) > 30 && game.player.pos.z > this.pos.z) { this.vel = Math.max(0, this.vel - dt * 3); return; }
    const want = Math.atan2(to.x, to.z); let d = want - this.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    this.yaw += Math.max(-this.turnRate * dt, Math.min(this.turnRate * dt, d));
    const target = Math.abs(d) > 0.6 ? this.speed * 0.25 : this.speed; this.vel += (target - this.vel) * Math.min(1, dt * 1.5);
    this.pos.x += Math.sin(this.yaw) * this.vel * dt; this.pos.z += Math.cos(this.yaw) * this.vel * dt;
    if (this.separate) for (const o of game.vehicles) if (o !== this && o.active && o.kind !== 'emplacement' && o.kind !== 'core') { const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z, d = Math.hypot(dx, dz);
      if (d < 7 && d > 0.01) { // steer sideways around other tanks and wrecks
        const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw); let s = (dx * rx + dz * rz) / d; if (Math.abs(s) < 0.15) s = this.id % 2 ? 0.5 : -0.5;
        const k = (7 - d) * dt * 1.2; this.pos.x += rx * Math.sign(s) * k; this.pos.z += rz * Math.sign(s) * k;
        const fwd = dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw); if (fwd < 0 && d < 5) { this.pos.x -= Math.sin(this.yaw) * this.vel * dt * 0.8; this.pos.z -= Math.cos(this.yaw) * this.vel * dt * 0.8; } } }
  }
  update(dt, game) {
    if (!this.active) return;
    if (this.dead) return;
    if (this.driver) this.driver.driveVehicle(this, dt); else this.drive(dt, game);
    this.place(); this.cd -= dt;
    this.think(dt, game);
  }
  think() {}
}

// ---------- allied Abrams: escorts the player, shells enemies it can see ----------
export class AlliedTank extends Vehicle {
  think(dt, game) {
    let best = null, bd = 1e9; const tt = this.turretTop();
    for (const v of game.vehicles) if (v.team === 'enemy' && v.active && !v.dead) { const d = v.pos.distanceTo(this.pos); if (d < 90 && d < bd && game.los(tt, v.center())) { bd = d - 30; best = { p: v.center(), v }; } }
    for (const e of game.enemies) if (e.active && !e.dead) { const d = e.pos.distanceTo(this.pos); if (d < 70 && d < bd) { const c = e.bones.spine2.getWorldPosition(V()); if (game.los(tt, c)) { bd = d; best = { p: c, e }; } } }
    if (!best) { this.aimAt(this.center().add(new THREE.Vector3(Math.sin(this.yaw) * 20, 1.5, Math.cos(this.yaw) * 20)), dt); return; }
    const off = this.aimAt(best.p, dt);
    if (off < 0.05 && this.cd <= 0) {
      this.cd = this.disabled ? 6 : 4.5;
      const m = this.muzzle(); const hit = best.p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2.2, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 2.2));
      game.fx.muzzle(m, 4); game.fx.tracer(m, hit); sfx.cannon(m.distanceTo(game.player.pos));
      game.fx.explosion(hit); game.splash(hit, 4.2, 160, best.v ? (best.v.kind === 'tank' ? 6 : 30) : 20, 'ally', best.v);
    }
  }
}

// ---------- enemy armoured car: patrols, MG bursts at the player ----------
export class EnemyAPC extends Vehicle {
  think(dt, game) {
    const pl = game.player; if (!pl.alive) return;
    const m = this.muzzle(); const tgt = pl.chest(); const dist = m.distanceTo(tgt);
    const sees = dist < 65 && game.los(this.turretTop(), tgt);
    if (!sees) { this.burst = 0; return; }
    const off = this.aimAt(tgt, dt);
    if (off < 0.12 && this.cd <= 0) {
      if (this.burst <= 0) this.burst = 8;
      this.burst--; this.cd = this.burst > 0 ? 0.1 : 1.4;
      game.enemyShot(m, tgt, 0.55, 6, 'mg');
    }
  }
}

// ---------- enemy MBT: telegraphs (red glint), then fires a shell at the player or the Abrams ----------
export class EnemyTank extends Vehicle {
  think(dt, game) {
    const pl = game.player; const tt = this.turretTop();
    let target = null, isPlayer = false;
    if (pl.alive && pl.pos.distanceTo(this.pos) < 100 && (game.los(tt, pl.chest()) || game.los(tt, pl.eye()))) { target = pl.chest(); isPlayer = true; }
    else if (game.ally && !game.ally.dead && game.ally.pos.distanceTo(this.pos) < 95 && game.los(tt, game.ally.center())) target = game.ally.center();
    this.aiming = false;
    if (!target) { this.aimT = 0; this.glint.visible = false; return; }
    const off = this.aimAt(target, dt);
    if (off < 0.06 && this.cd <= 0) {
      this.aimT += dt; this.aiming = isPlayer; this.glint.visible = Math.sin(this.aimT * 25) > -0.2; this.glint.position.copy(this.muzzle());
      if (this.aimT > 1.4) {
        this.aimT = 0; this.cd = 6.5; this.glint.visible = false;
        const m = this.muzzle(); let hit;
        if (isPlayer) { const miss = 1.2 + (pl.speed2d > 3 ? 2.2 : 0) + Math.random() * 2; const a = Math.random() * 6.28; hit = target.clone().add(new THREE.Vector3(Math.cos(a) * miss, -0.8, Math.sin(a) * miss)); hit.y = Math.max(hit.y, heightAt(hit.x, hit.z)); }
        else hit = target.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.5, 0, (Math.random() - 0.5) * 1.5));
        game.fx.muzzle(m, 5); game.fx.tracer(m, hit); sfx.cannon(m.distanceTo(pl.pos));
        game.fx.explosion(hit); game.splash(hit, 4.6, 95, 0, 'enemy');
        if (!isPlayer && game.ally) game.ally.damage(1, game);
      }
    } else { this.aimT = Math.max(0, this.aimT - dt); this.glint.visible = false; }
    // coaxial MG when close
    if (isPlayer && pl.pos.distanceTo(this.pos) < 40 && this.cd > 1.5 && Math.random() < dt * 4) game.enemyShot(this.muzzle(), pl.chest(), 0.35, 5, 'mg');
  }
}

// ---------- 'Slingshot' twin autocannon emplacement at the enemy base: whole mount turns, fires explosive bursts ----------
export class EnemyEmplacement extends Vehicle {
  activate() { this.dormant = false; super.activate(); }
  think(dt, game) {
    const pl = game.player; if (!pl.alive || this.dormant) return;
    const tgt = pl.chest(); const top = this.root.localToWorld(new THREE.Vector3(0, 2.2, 0));
    if (pl.pos.distanceTo(this.pos) > 85 || !(game.los(top, tgt) || game.los(top, pl.eye()))) { this.burst = 0; return; }
    const want = Math.atan2(tgt.x - this.pos.x, tgt.z - this.pos.z); let d = want - this.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    this.yaw += Math.max(-this.turretRate * dt, Math.min(this.turretRate * dt, d));
    if (Math.abs(d) < 0.08 && this.cd <= 0) {
      if (this.burst <= 0) this.burst = 4;
      this.burst--; this.cd = this.burst > 0 ? 0.28 : 3.2; this.side = -(this.side || 1);
      const m = this.root.localToWorld(new THREE.Vector3(0.38 * this.side, 1.75, 3.1));
      const miss = 1.4 + Math.random() * 2.4 + (pl.speed2d > 3 ? 1.5 : 0), a = Math.random() * 6.28;
      const hit = tgt.clone().add(new THREE.Vector3(Math.cos(a) * miss, -0.6, Math.sin(a) * miss)); hit.y = Math.max(hit.y, heightAt(hit.x, hit.z));
      game.fx.muzzle(m, 2.2); game.fx.tracer(m, hit); sfx.cannon(m.distanceTo(pl.pos) + 25);
      game.fx.impact(hit, new THREE.Vector3(0, 1, 0)); game.fx.sprite(game.fx.fireTex, hit.clone().setY(hit.y + 0.4), 1.6, 0.25, { add: true, grow: 1.5 });
      game.splash(hit, 2.6, 34, 0, 'enemy');
    }
  }
}

// line of sight that ignores the shooter's and the target's own collision boxes
const _sv = [new THREE.Box3(), new THREE.Box3()];
function losIgnoring(game, a, b, v1, v2) {
  _sv[0].copy(v1.box); v1.box.makeEmpty(); if (v2) { _sv[1].copy(v2.box); v2.box.makeEmpty(); }
  const r = game.los(a, b); v1.box.copy(_sv[0]); if (v2) v2.box.copy(_sv[1]); return r;
}
// ---------- tank battle AI (map 2): both teams, any target; can be driven by the player ----------
export class BattleTank extends Vehicle {
  think(dt, game) {
    if (this.driver) { this.glint.visible = false; return; }
    if (this.far) { this.glint.visible = false; this.aiming = false; return; }   // nobody near: engine off
    const tt = this.turretTop(); const foe = this.team === 'enemy' ? 'ally' : 'enemy';
    if ((this.scanT = (this.scanT || 0) - dt) <= 0) { // re-pick a target a few times per second
      this.scanT = 0.5 + Math.random() * 0.3; let best = null, bd = 1e9;
      for (const v of game.vehicles) if (v.team === foe && v.active && !v.dead && !v.noTankTarget) { const d = v.pos.distanceTo(this.pos); if (d < 130 && d - 25 < bd && losIgnoring(game, tt, v.center().setY(v.pos.y + 1.6), this, v)) { bd = d - 25; best = { v }; } }
      const units = this.team === 'enemy' ? [game.player, ...(game.allies || []), ...(game.mp && game.mp.isHost ? game.mp.targets() : [])] : game.enemies;
      for (const u of units) { if (!u.alive || u.sleep || (u === game.player && game.player.inVehicle)) continue;   // the player's vehicle is already in game.vehicles
        const d = u.pos.distanceTo(this.pos); if (d < 85 && d < bd && losIgnoring(game, tt, u.chest(V()), this)) { bd = d; best = { u }; } }
      this.tgt = best;
    }
    const T = this.tgt; this.aiming = false;
    if (!T || (T.v && T.v.dead) || (T.u && !T.u.alive)) { this.aimT = 0; this.glint.visible = false; this.aimAt(this.center().add(new THREE.Vector3(Math.sin(this.yaw) * 30, 1.5, Math.cos(this.yaw) * 30)), dt); return; }
    const tp = T.v ? T.v.center().setY(T.v.pos.y + 1.4) : T.u.chest(V());
    const off = this.aimAt(tp, dt);
    const isPlayer = T.u === game.player || (T.u && T.u.isRemote) || (T.v && T.v.driver);
    if (off < 0.06 && this.cd <= 0) {
      this.aimT += dt; const tel = isPlayer && this.team === 'enemy' ? (game.map >= 3 ? 1.9 : 1.3) : 0.4;
      if (isPlayer && this.team === 'enemy') { this.aiming = true; this.glint.visible = Math.sin(this.aimT * 25) > -0.2; this.glint.position.copy(this.muzzle()); }
      if (this.aimT > tel) {
        this.aimT = 0; this.glint.visible = false; this.cd = this.reload * (0.85 + Math.random() * 0.35);
        const m = this.muzzle(); const dist = m.distanceTo(tp);
        const soft = T.u && this.team !== 'enemy' ? game.mission.allyTankInf ?? 1 : 1;   // Seoul: allied crews scare the wave, they don't win the battle for you
        const pHit = (T.v ? this.vsTank : this.vsInf * soft) * (1 - Math.min(0.5, dist / 260)) * (T.v && T.v.driver ? 0.7 : 1);
        const hit = Math.random() < pHit; let at;
        if (hit) at = tp.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6));
        else { const a = Math.random() * 6.28, r = soft < 1 ? 5.5 + Math.random() * 5 : 2 + Math.random() * 4; at = tp.clone().add(new THREE.Vector3(Math.cos(a) * r, -1, Math.sin(a) * r)); at.y = Math.max(at.y, heightAt(at.x, at.z)); }
        game.fx.muzzle(m, 5); game.fx.tracer(m, at); sfx.cannon(m.distanceTo(game.player.cam.position));
        game.fx.explosion(at); game.shake = Math.max(game.shake, Math.max(0, 0.7 - at.distanceTo(game.player.pos) / 30));
        if (hit && T.v) T.v.damage(this.shellDmg, game, false, this);
        { const big = this.bigGun && this.team === 'enemy'; game.splash(at, big ? 6.5 : 4.4, big ? game.mission.tankBlast ?? 220 : 110, 0, this.team === 'enemy' ? 'enemy' : 'ally'); }
      }
    } else { this.aimT = Math.max(0, this.aimT - dt); if (!this.aiming) this.glint.visible = false; }
    // coaxial MG against infantry close by
    if (T.u && this.cd > 1 && this.pos.distanceTo(T.u.pos) < 45 && Math.random() < dt * 3) {
      if (T.u === game.player) game.enemyShot(this.muzzle(), T.u.chest(V()), 0.3, 5, 'mg');
      else if (T.u.isRemote) { game.fx.tracer(this.muzzle(), T.u.chest(V())); if (Math.random() < 0.3) T.u.damage(5, this.pos, game); }
      else { game.fx.tracer(this.muzzle(), T.u.chest(V())); if (Math.random() < 0.3 * (this.team !== 'enemy' ? game.mission.allyTankInf ?? 1 : 1)) { const k = T.u.damage(20, this.pos, game); if (k && game.onUnitKilled) game.onUnitKilled(T.u, this); } }
    }
  }
}

// ---------- armored Humvee (V-07 model, ROK paint) with a roof machine gun ----------
// Player: E to drive, mouse aims the roof gun, hold click to fire. AI crews drive it along the route and their gunner fires on NK troops.
const _mv = new THREE.Vector3();
export function mgBurst(game, v, to, byPlayer, spread = 0.02) { // one MG round from the roof gun toward a point
  const m = v.muzzle(_mv.clone()); const dir = to.clone().sub(m).normalize(); dir.x += (Math.random() - 0.5) * spread; dir.y += (Math.random() - 0.5) * spread; dir.z += (Math.random() - 0.5) * spread; dir.normalize();
  const own = v.box.clone(); v.box.makeEmpty(); let t = rayWorld(game.colliders, m, dir, 160); v.box.copy(own); if (t < 0) t = 160;
  let hitE = null; for (const en of foesOf(game)) { if (en.dead || en.sleep) continue; const c = en.chest(V()); const tt = c.clone().sub(m).dot(dir); if (tt > 0 && tt < t && m.clone().addScaledVector(dir, tt).distanceTo(c) < 0.55) { t = tt; hitE = en; } }
  const at = m.clone().addScaledVector(dir, t); game.fx.tracer(m, at); game.fx.muzzle(m, 1.4); if (!hitE && game.fx.impact) game.fx.impact(at, dir.clone().negate());
  if (hitE) { const k = hitE.damage(byPlayer ? 18 : 14, v.pos, game); if (byPlayer) { game.player.hits++; game.hud.hitmarker(k, false); if (k) { game.player.kills++; game.onKill(hitE, false, 'player'); } } else if (k && game.onUnitKilled) game.onUnitKilled(hitE, v); }
  else for (const o of game.vehicles) if (foeCar(game, o) && o.active && !o.dead && o.box.distanceToPoint(at) < 0.5) { o.damage(byPlayer ? 2 : 1, game, byPlayer); if (byPlayer) game.hud.hitmarker(o.dead, false); break; }
  return at;
}
export class ArmoredTruck extends Vehicle {
  update(dt, game) {
    if (!this.active || this.dead) return;
    if (this.driver) this.driver.driveVehicle(this, dt); else if (this.crew) this.drive(dt, game); else this.vel = 0;
    this.place(); this.cd -= dt; this.heat = Math.max(0, (this.heat || 0) - dt * 14); if (this.overheat && this.heat < 20) this.overheat = false;
    if (this.crew && !(this.driver && this.driver.mgFiring)) this.gunner(dt, game);
  }
  gunner(dt, game) {
    if ((this.scanT = (this.scanT || 0) - dt) <= 0) { this.scanT = 0.35 + Math.random() * 0.2; const m = this.muzzle(V()); let best = null, bd = 75;
      for (const e of game.enemies) { if (e.dead || e.sleep || e.active === false) continue; const d = e.pos.distanceTo(this.pos); if (d < bd && hasLOS(game.colliders, m, e.chest(V()))) { bd = d; best = e; } }
      this.tgt = best; }
    const e = this.tgt; if (!e || e.dead) { if (!this.driver) this.aimAt(this.center().add(new THREE.Vector3(Math.sin(this.yaw) * 30, 1.5, Math.cos(this.yaw) * 30)), dt); return; }
    const tp = e.chest(V()); const off = this.aimAt(tp, dt);
    if (off < 0.12 && this.cd <= 0 && !this.overheat) { this.burstN = (this.burstN || 0) + 1; this.cd = 0.11; this.heat += 1.6; if (this.heat > 100) this.overheat = true;
      mgBurst(game, this, tp, false, 0.045); sfx.m4far(this.pos.distanceTo(game.player.pos)); if (this.burstN > 6 + Math.random() * 6) { this.burstN = 0; this.cd = 0.9 + Math.random() * 0.8; } }
  }
}
export function makeJeep(game, pos, yaw, name, crew = false, path = []) {
  const sc = game.assets.v07; const bodyN = sc.getObjectByName('Body'), turN = sc.getObjectByName('Turret');
  const hull = bake(bodyN, null, g => paintHull(g, SCHEMES.ally)); const tur = bake(turN, null, g => paintTurret(g, SCHEMES.ally));
  const pivot = new THREE.Group(); pivot.position.copy(turN.position); pivot.add(tur);
  const tb = new THREE.Box3().setFromObject(tur);
  if (crew) { // gunner standing in the roof hatch (one merged, vertex-coloured mesh)
    const parts = [], put = (geo, hex, x, y, z) => { geo.translate(x, y, z); if (geo.index) geo = geo.toNonIndexed(); const c = new THREE.Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); geo.deleteAttribute('uv'); parts.push(geo); };
    put(new THREE.BoxGeometry(0.5, 0.65, 0.32), 0x4d5a3a, 0, 0.33, 0); put(new THREE.SphereGeometry(0.15, 8, 6), 0xc99a78, 0, 0.8, 0); put(new THREE.SphereGeometry(0.19, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0x3c4630, 0, 0.84, 0);
    for (const s of [-1, 1]) put(new THREE.BoxGeometry(0.13, 0.13, 0.55), 0x4d5a3a, s * 0.22, 0.5, 0.25);
    const g = new THREE.Mesh(mergeGeometries(parts, false), new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp }));
    g.position.set(0, tb.max.y - pivot.position.y - 0.15, (tb.min.z + tb.max.z) / 2 - 0.55); g.scale.setScalar(1.15); pivot.add(g);
  }
  const v = new ArmoredTruck(game, { kind: 'jeep', team: 'ally', hull, turret: pivot, muzzleLocal: new THREE.Vector3(0, (tb.min.y + tb.max.y) / 2 + 0.1, tb.max.z), pos, yaw, path, speed: 9.5, turnRate: 1.0, turretRate: 2.4, hp: 220, maxHp: 220, name: name || '험비', separate: true, maxSpeed: 15, revSpeed: 5, turn: 1.05, armor: 1.6 });
  v.drivable = true; v.gun = 'mg'; v.maxSpeed = 15; v.revSpeed = 5; v.turn = 1.15; v.radius = 1.9; v.crew = crew; v.heat = 0; return v;
}

export function makeSlingshot(game, pos, yaw) {
  const model = bake(game.assets.slingshot, 0x56603f, (g, n) => paintSlingshotPart(g, n, SCHEMES.aa));
  const pivot = new THREE.Group();
  return new EnemyEmplacement(game, { kind: 'emplacement', team: 'enemy', hull: model, turret: pivot, muzzleLocal: new THREE.Vector3(0, 1.75, 3.1), pos, yaw, path: [], hp: 80, maxHp: 80, turretRate: 0.9, active: true, dormant: true, name: '슬링샷 방어포' });
}
export function makeBattleAbrams(game, pos, yaw, path, name) {
  const sc = game.assets.abrams; const hullN = sc.getObjectByName('Hull'), turN = sc.getObjectByName('Turret');
  const hull = bake(hullN, 0x5f5f3e, g => paintHull(g, SCHEMES.ally)); const tur = bake(turN, 0x676745, g => paintTurret(g, SCHEMES.ally));
  const pivot = new THREE.Group(); pivot.position.copy(turN.position); pivot.add(tur);
  const tb = new THREE.Box3().setFromObject(tur);
  return new BattleTank(game, { kind: 'abrams', team: 'ally', hull, turret: pivot, muzzleLocal: new THREE.Vector3(0, (tb.min.y + tb.max.y) / 2 + 0.25, tb.max.z), pos, yaw, path, speed: 3.4, hp: 240, maxHp: 240, turretRate: 0.8,
    reload: 6.2, vsTank: 0.58, vsInf: 0.5, shellDmg: 30, separate: true, cd: 2 + Math.random() * 3, name });
}
export function makeBattleT90(game, pos, yaw, path) {
  const t = makeEnemyTank(game, pos, yaw, true);
  const b = Object.create(BattleTank.prototype); Object.assign(b, t); // same object, battle brain
  Object.assign(b, { path, speed: 1.7, turnRate: 0.5, hp: 100, maxHp: 100, turretRate: 0.55, reload: 8.0, vsTank: 0.45, vsInf: 0.35, shellDmg: 20, separate: true, cd: 3 + Math.random() * 5 });
  return b;
}
export function makeAbrams(game, assets, pos, yaw, path) {
  const sc = assets.abrams; const hullN = sc.getObjectByName('Hull'), turN = sc.getObjectByName('Turret');
  const hull = bake(hullN, 0x7b7a52, g => paintHull(g, SCHEMES.ally)); const tur = bake(turN, 0x858457, g => paintTurret(g, SCHEMES.ally));
  const pivot = new THREE.Group(); pivot.position.copy(turN.position); pivot.add(tur);
  const tb = new THREE.Box3().setFromObject(tur);
  return new AlliedTank(game, { kind: 'abrams', team: 'ally', hull, turret: pivot, muzzleLocal: new THREE.Vector3(0, (tb.min.y + tb.max.y) / 2 + 0.25, tb.max.z), pos, yaw, path, speed: 3.2, escort: true, hp: 999, invulnerable: true, name: '아군 전차' });
}
export function makeAPC(game, assets, pos, yaw, path, active) {
  const sc = assets.v07; const bodyN = sc.getObjectByName('Body'), turN = sc.getObjectByName('Turret');
  const hull = bake(bodyN, null, g => paintHull(g, SCHEMES.nk)); const tur = bake(turN, null, g => paintTurret(g, SCHEMES.nk));
  // darker, more hostile paint
  for (const m of [hull, tur]) { const c = m.geometry.attributes.color; for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * 0.8, c.getY(i) * 0.85, c.getZ(i) * 0.75); }
  const pivot = new THREE.Group(); pivot.position.copy(turN.position); pivot.add(tur);
  const tb = new THREE.Box3().setFromObject(tur);
  return new EnemyAPC(game, { kind: 'apc', team: 'enemy', hull, turret: pivot, muzzleLocal: new THREE.Vector3(0, (tb.min.y + tb.max.y) / 2 + 0.1, tb.max.z), pos, yaw, path, loop: true, speed: 4, turnRate: 0.9, turretRate: 2.2, hp: 60, active, name: '적 장갑차' });
}
export function makeEnemyTank(game, pos, yaw, active) {
  const sc = game.assets.t90;
  if (sc) { // T-90 model
    const hullN = sc.getObjectByName('Hull'), turN = sc.getObjectByName('Turret');
    const hull = bake(hullN, 0x4f5838, g => paintHull(g, SCHEMES.nk)); const tur = bake(turN, 0x56603e, g => paintTurret(g, SCHEMES.nk));
    const pivot = new THREE.Group(); pivot.position.copy(turN.position); pivot.add(tur);
    const p = tur.geometry.attributes.position; let maxZ = -1e9; for (let i = 0; i < p.count; i++) maxZ = Math.max(maxZ, p.getZ(i));
    let ys = 0, n = 0; for (let i = 0; i < p.count; i++) if (p.getZ(i) > maxZ - 0.6) { ys += p.getY(i); n++; }
    const tb = new THREE.Box3().setFromObject(tur);
    const starM = new THREE.MeshToonMaterial({ map: starTex(), gradientMap: toonRamp });
    for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), starM); st.position.set(s * (tb.max.x - 0.08), (tb.min.y + tb.max.y) / 2, -0.6); st.rotation.y = s * Math.PI / 2; pivot.add(st); }
    return new EnemyTank(game, { kind: 'tank', team: 'enemy', hull, turret: pivot, muzzleLocal: new THREE.Vector3(0, ys / n, maxZ), pos, yaw, path: [], hp: 100, turretRate: 0.45, active, name: '적 전차 T-90' });
  }
  const { hullG, turretG, barrelG } = buildEnemyTank();
  const pivot = new THREE.Group(); pivot.position.set(-0.2, 1.65, 0.3); pivot.add(turretG);
  const t = new EnemyTank(game, { kind: 'tank', team: 'enemy', hull: hullG, turret: pivot, muzzleLocal: new THREE.Vector3(0, 0.42, 6), pos, yaw, path: [], hp: 100, turretRate: 0.45, active, name: '적 전차' });
  t.barrel = barrelG; t.muzzle = function (out = V()) { return this.barrel.localToWorld(out.set(0, 0, 4.9)); };
  return t;
}
