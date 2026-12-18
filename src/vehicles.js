// Vehicles: allied M1 Abrams (escort), enemy V-07 armoured car (MG turret), enemy main battle tank (procedural model)
import * as THREE from 'three';
import { toon, toonRamp } from './assets.js';
import { heightAt, hasLOS } from './world.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sfx } from './audio.js';

const V = () => new THREE.Vector3();
const burntMat = toon(0x2a2724);

// Merge every mesh under `node` into ONE mesh; material colours become vertex colours (1 draw call)
function bake(node, tint = null) {
  node.updateWorldMatrix(true, true);
  const inv = node.matrixWorld.clone().invert(); const geos = [];
  node.traverse(o => {
    if (!o.isMesh) return;
    let g = o.geometry.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (g.index) g = g.toNonIndexed(); if (!g.attributes.normal) g.computeVertexNormals();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const c = tint ? new THREE.Color(tint) : (o.material.color ? o.material.color.clone() : new THREE.Color(0x777777));
    const n = g.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); geos.push(g);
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

export class Vehicle {
  constructor(game, o) {
    Object.assign(this, { team: 'enemy', hp: 100, speed: 3, turnRate: 0.6, turretRate: 0.9, path: [], loop: false, wp: 0, waitT: 0, cd: 2, aimT: 0, active: true, dead: false, disabled: false, burst: 0 }, o);
    this.game = game; this.root = new THREE.Group(); this.pos = this.pos.clone(); this.vel = 0;
    this.root.add(this.hull); this.turretPivot = this.turret; this.root.add(this.turret);
    const bb = new THREE.Box3().setFromObject(this.hull); this.half = new THREE.Vector3().subVectors(bb.max, bb.min).multiplyScalar(0.5);
    this.centerOff = new THREE.Vector3().addVectors(bb.max, bb.min).multiplyScalar(0.5);
    this.root.updateMatrixWorld(true); this.height = Math.max(bb.max.y, new THREE.Box3().setFromObject(this.turret).max.y);
    this.box = new THREE.Box3(); game.colliders.push(this.box);
    this.turretYaw = 0; this.pitch = 0; this.roll = 0;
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
    const p = this.pos; const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const hf = heightAt(p.x + fx * 2.4, p.z + fz * 2.4), hb = heightAt(p.x - fx * 2.4, p.z - fz * 2.4);
    const hl = heightAt(p.x + fz * 1.3, p.z - fx * 1.3), hr = heightAt(p.x - fz * 1.3, p.z + fx * 1.3);
    p.y = (hf + hb + hl + hr) / 4;
    this.pitch += (Math.atan2(hb - hf, 4.8) - this.pitch) * 0.2; this.roll += (Math.atan2(hl - hr, 2.6) * 0.6 - this.roll) * 0.2;
    this.root.position.copy(p); this.root.rotation.set(this.pitch, this.yaw, this.roll, 'YXZ');
    this.turret.rotation.y = this.turretYaw;
    // axis-aligned collider around the rotated hull box
    const c = Math.abs(Math.cos(this.yaw)), s = Math.abs(Math.sin(this.yaw));
    const hx = this.half.x * c + this.half.z * s, hz = this.half.x * s + this.half.z * c, ctr = this.center();
    if (this.active) this.box.set(new THREE.Vector3(ctr.x - hx, p.y, ctr.z - hz), new THREE.Vector3(ctr.x + hx, p.y + this.height * 0.92, ctr.z + hz));
  }
  damage(n, game, byPlayer = false) {
    if (this.dead || !this.active) return;
    if (this.invulnerable) { if (this.onHit) this.onHit(game); return; }
    this.hp -= n; game.hud.vehicleHit(this);
    if (this.hp <= 0) this.destroy(game, byPlayer);
  }
  destroy(game, byPlayer) {
    this.dead = true; this.hp = 0; this.glint.visible = false;
    const c = this.center(); game.fx.explosion(c); game.fx.explosion(c.clone().add(new THREE.Vector3(0.8, 1, 0.3))); sfx.boom(c.distanceTo(game.player.pos));
    game.shake = Math.max(game.shake, 0.8);
    this.root.traverse(o => { if (o.isMesh && !o.material.map) o.material = burntMat; });
    this.turret.rotation.x = -0.12; this.turret.rotation.z = 0.2; this.turretYaw += 0.6;
    game.fx.addDynamicSmoke(this.turretTop());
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
    if (dist < 1.2) {
      if (w.hold && w.hold(game)) { this.vel = Math.max(0, this.vel - dt * 3); return; }
      if (this.wp < this.path.length - 1) this.wp++; else if (this.loop) this.wp = 0; else { this.vel = 0; return; }
      return;
    }
    if (this.escort && game.player.pos.distanceTo(this.pos) > 30 && game.player.pos.z > this.pos.z) { this.vel = Math.max(0, this.vel - dt * 3); return; }
    const want = Math.atan2(to.x, to.z); let d = want - this.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    this.yaw += Math.max(-this.turnRate * dt, Math.min(this.turnRate * dt, d));
    const target = Math.abs(d) > 0.6 ? this.speed * 0.25 : this.speed; this.vel += (target - this.vel) * Math.min(1, dt * 1.5);
    this.pos.x += Math.sin(this.yaw) * this.vel * dt; this.pos.z += Math.cos(this.yaw) * this.vel * dt;
  }
  update(dt, game) {
    if (!this.active) return;
    if (this.dead) return;
    this.drive(dt, game); this.place(); this.cd -= dt;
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

// ---------- factories ----------
export function makeAbrams(game, assets, pos, yaw, path) {
  const sc = assets.abrams; const hullN = sc.getObjectByName('Hull'), turN = sc.getObjectByName('Turret');
  const hull = bake(hullN, 0x7b7a52); const tur = bake(turN, 0x858457);
  const pivot = new THREE.Group(); pivot.position.copy(turN.position); pivot.add(tur);
  const tb = new THREE.Box3().setFromObject(tur);
  return new AlliedTank(game, { kind: 'abrams', team: 'ally', hull, turret: pivot, muzzleLocal: new THREE.Vector3(0, (tb.min.y + tb.max.y) / 2 + 0.25, tb.max.z), pos, yaw, path, speed: 3.2, escort: true, hp: 999, invulnerable: true, name: '아군 전차' });
}
export function makeAPC(game, assets, pos, yaw, path, active) {
  const sc = assets.v07; const bodyN = sc.getObjectByName('Body'), turN = sc.getObjectByName('Turret');
  const hull = bake(bodyN); const tur = bake(turN);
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
    const hull = bake(hullN, 0x4f5838); const tur = bake(turN, 0x56603e);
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
