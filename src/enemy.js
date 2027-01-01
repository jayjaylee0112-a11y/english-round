// North Korean soldier AI: idle -> alert -> move to cover -> peek & shoot bursts -> (grenade) ; hit flinch ; death
import * as THREE from 'three';
import { cloneSoldier } from './assets.js';
import { hasLOS, collideCircle, rayWorld, heightAt, groundAt } from './world.js';
import { sfx } from './audio.js';
import { grip, headLod, handLod } from './heroes.js';
import { Crowd } from './crowd.js';

const V = () => new THREE.Vector3();
const tmpA = V(), tmpB = V(), tmpC = V();

const M4 = new THREE.Matrix4(), UMW = THREE.Object3D.prototype.updateMatrixWorld;
// three.js also looks at every visible object when it decides what to draw. Bones are never drawn themselves (the skin is), so a bone that carries nothing
// (no gun, face, patch, pack below it) is marked invisible: 65 bones per soldier become about 12. Their matrices are still computed.
export function pruneBones(o) { let keep = !!(o.isMesh || o.isSprite || o.isLine || o.isPoints); for (const c of o.children) if (pruneBones(c)) keep = true; if (o.isBone) o.visible = keep; return keep; }
// A soldier is ~80 nested objects and three.js recomputes all of them, plus the bone texture, on every frame. Near soldiers still get that;
// far ones get a new pose only every few frames and just slide along in between, hidden ones cost nothing.
// the same numbers as three's own updateMatrixWorld, without its detours: one flat list of parts, parents first, and no fourth row
function boneList(r) { const L = []; r.traverse(o => { if (o !== r) L.push(o); }); return L; }
function moveBones(r, L) {
  r.updateMatrix(); r.matrixWorld.copy(r.matrix);
  for (let i = 0; i < L.length; i++) { const o = L[i]; if (!o.parent) continue; const p = o.position, q = o.quaternion, s = o.scale, m = o.matrix.elements, w = o.matrixWorld.elements, a = o.parent.matrixWorld.elements;
    if (o.matrixAutoUpdate) { const x = q._x, y = q._y, z = q._z, u = q._w, x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = u * x2, wy = u * y2, wz = u * z2, sx = s.x, sy = s.y, sz = s.z;
      m[0] = (1 - (yy + zz)) * sx; m[1] = (xy + wz) * sx; m[2] = (xz - wy) * sx; m[4] = (xy - wz) * sy; m[5] = (1 - (xx + zz)) * sy; m[6] = (yz + wx) * sy; m[8] = (xz + wy) * sz; m[9] = (yz - wx) * sz; m[10] = (1 - (xx + yy)) * sz; m[12] = p.x; m[13] = p.y; m[14] = p.z; }
    const a0 = a[0], a1 = a[1], a2 = a[2], a4 = a[4], a5 = a[5], a6 = a[6], a8 = a[8], a9 = a[9], a10 = a[10];
    for (let c = 0; c < 16; c += 4) { const b0 = m[c], b1 = m[c + 1], b2 = m[c + 2]; w[c] = a0 * b0 + a4 * b1 + a8 * b2; w[c + 1] = a1 * b0 + a5 * b1 + a9 * b2; w[c + 2] = a2 * b0 + a6 * b1 + a10 * b2; } w[12] += a[12]; w[13] += a[13]; w[14] += a[14];
    if (o.isSkinnedMesh) o.bindMatrixInverse.copy(o.matrixWorld).invert(); }
}
export function lazyBones(s) {
  const r = s.root; s.fresh = -Math.floor(Math.random() * 4); s.poseN = 1; s.offView = false; s.oldInv = new THREE.Matrix4(); s.parts = null;
  r.updateMatrixWorld = function (force) {
    if (!r.visible) return; const T = Soldier.tick; if (s.fresh === T) return; const n = s.offView ? Math.max(6, s.poseN) : s.poseN;
    if (s.parts && T - s.fresh < n) { r.updateMatrix(); r.matrixWorld.copy(r.matrix); M4.multiplyMatrices(r.matrixWorld, s.oldInv); for (const p of s.parts) p.o.matrixWorld.multiplyMatrices(M4, p.m); return; }
    s.fresh = T; if (s.crowdSkins && r.parent === Soldier.crowd.scene) { if (!s.parts || s.partsN !== s.rifle.parent) { s.flat = boneList(r); s.flatFar = s.flat.filter(o => !o.finger); s.partsN = s.rifle.parent; } s.full = !s.far || !!s.needFull; moveBones(r, s.full ? s.flat : s.flatFar); } else UMW.call(r, force); s.oldInv.copy(r.matrixWorld).invert(); if (s.crowdSkins) s.oldRoot.set(r.matrixWorld.elements);
    if (!s.parts) { s.parts = []; pruneBones(r); r.traverse(o => { if (o.isMesh || o.isSprite) s.parts.push({ o, m: new THREE.Matrix4() }); }); } for (const p of s.parts) p.m.copy(p.o.matrixWorld);
  };
  let one = null; r.traverse(o => { if (!o.isSkinnedMesh) return; if (!one) one = o.skeleton; else if (o.skeleton !== one && o.skeleton.bones.length === one.bones.length && o.skeleton.bones.every((b, i) => b === one.bones[i] && o.skeleton.boneInverses[i].equals(one.boneInverses[i]))) o.skeleton = one; });   // both body parts use one bone texture
  if (Soldier.crowd && (s.crowdSkins = Crowd.fits(s))) { s.oldRoot = new Float64Array(16); s.crowdAt = new THREE.Vector3(); s.crowdRow = -1; r.soldier = s; r.traverse(o => { if (Crowd.finger(o)) o.finger = true; }); }   // drawn together with all the others (crowd.js)
  const seen = new Set(); r.traverse(o => { if (!o.isSkinnedMesh || seen.has(o.skeleton)) return; const k = o.skeleton, up = k.update; seen.add(k); let at = -99; k.update = function () { if (at === s.fresh) return; at = s.fresh; up.call(k); }; });
}

export class Soldier {
  constructor(template, clips) {
    this.model = cloneSoldier(template);
    this.root = new THREE.Group(); this.root.add(this.model); this.model.scale.setScalar(0.01);
    // frustum-cull soldiers again (template turned it off): a generous fixed sphere so animations never pop
    this.model.traverse(o => { if (o.isSkinnedMesh) { o.frustumCulled = true; o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 90, 0), 170); } });
    this.mixer = new THREE.AnimationMixer(this.model); this.actions = {}; this.clips = clips; this.cur = null;
    const b = n => this.model.getObjectByName('mixamorig' + n);
    this.bones = { hips: b('Hips'), spine: b('Spine'), spine1: b('Spine1'), spine2: b('Spine2'), head: b('Head'), neck: b('Neck') };
    /* three.js works out three angles again whenever a bone turns; only these bones are ever turned by angles, the other 59 per man skip it */
    { const K = new Set(Object.values(this.bones)); this.model.traverse(o => { if (o.isBone && !K.has(o)) o.quaternion._onChange(() => {}); }); }
    this.rifle = this.model.getObjectByName('RIFLE');
    if (this.rifle) this.rifleHome = { parent: this.rifle.parent, proto: template.getObjectByName('RIFLE'), p: this.rifle.position.clone(), q: this.rifle.quaternion.clone(), s: this.rifle.scale.clone() };
  }
  play(name, { fade = 0.2, once = false, speed = 1, restart = false } = {}) {
    let a = this.actions[name]; if (!a) { if (!this.clips[name]) return; a = this.actions[name] = this.mixer.clipAction(this.clips[name]); }   // a movement is set up the first time he makes it
    if (this.cur === name && !restart) { a.timeScale = speed; return; }
    a.reset(); a.timeScale = speed; a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = once;
    a.enabled = true; a.setEffectiveWeight(1);
    if (this.cur && this.actions[this.cur]) a.crossFadeFrom(this.actions[this.cur], fade, false);
    a.play(); this.cur = name;
  }
  // distance LOD: far soldiers drop the small extra meshes (arm patches, blob shadow, rifle) → fewer draw calls
  applyLod(d) {
    this.poseN = d < 20 ? 1 : d < 42 ? 2 : 4; const d0 = d; if (this.wave && Soldier.thrift) d *= Soldier.thrift;   // a man in a horde drops to the light model much sooner
    if (!this.lodParts) { this.lodParts = { patch: [], blob: null, rifle: null, skin: [] }; this.root.traverse(o => { if (o.isSkinnedMesh) { this.lodParts.skin.push(o); o.userData.near = o.userData.near || o.geometry; } else if (o.name === 'PATCH') this.lodParts.patch.push(o); else if (o.name === 'FACE') this.lodParts.face = o; else if (o.name === 'BLOB') this.lodParts.blob = o; else if (o.name === 'RIFLE') this.lodParts.rifle = o; }); }
    const L = this.lodParts; for (const p of L.patch) p.visible = d < 16; if (L.blob) L.blob.visible = d < 32; if (L.face) headLod(L.face, d, Soldier.cine); if (L.rifle && !this.dead) L.rifle.visible = d0 < (d > d0 ? 34 : 55);
    const F = Soldier.farGeo; if (F && F.length === L.skin.length && !L.skin.some(s => s.userData.hero)) { const N = this.nearest(d) && (Soldier.cine && d < 4.5 ? Soldier.fineGeo : Soldier.nearGeo); L.skin.forEach((s, i) => { s.geometry = N && N[i] ? N[i] : (s.geometry === F[i] ? d > 36 : d > 42) ? F[i] : s.userData.near; }); } // same skeleton, a third of the triangles
    else for (const s of L.skin) if (s.userData.hand !== undefined) handLod(s, d, Soldier.cine);
  }
  // the few soldiers right in front of you get the rounder body: never more than five at once, so the frame rate does not notice
  nearest(d) {
    const S = Soldier.nearSet, T = Soldier.tick || 0; if (!Soldier.nearGeo) return false; const had = S.has(this), max = Soldier.cine ? 12 : 3;
    if (d > (Soldier.cine ? 16 : had ? 11 : 9)) { S.delete(this); return false; } if (!had && S.size >= max) { for (const [k, t] of S) if (T - t > 150) S.delete(k); if (S.size >= max) return false; } S.set(this, T); return true;
  }
  muzzleWorld(out = V()) { const u = this.rifle.userData; return this.rifle.localToWorld(out.set(0, u.h - 2, u.muzzle)); }
}

Soldier.nearSet = new Map();
let nextId = 1;
export class Enemy extends Soldier {
  constructor(template, clips, world, pos, yaw, cfg) {
    super(template, clips); lazyBones(this);
    this.id = nextId++; this.world = world; this.cfg = cfg;
    this.pos = pos.clone(); this.yaw = yaw; this.root.position.copy(this.pos); this.root.rotation.y = yaw;
    this.hp = 100; this.dead = false; this.state = 'idle'; this.alert = false;
    this.t = 0; this.stateT = 0; this.cover = null; this.burst = 0; this.fireCd = 0; this.lastSeen = null;
    this.flinch = 0; this.pitch = 0; this.strafeDir = Math.random() < 0.5 ? -1 : 1; this.grenadeCd = 6 + Math.random() * 6;
    this.play('Idle', { fade: 0 }); this.mixer.setTime(Math.random() * 3);
    this.vel = V(); this.dropT = 0; this.active = true; this.team = cfg.team || 'enemy'; this.T = null; this.retarget = 0;
    this.speed2d = 0; this.crouch = false; this.inCoverTime = 0; this.isUnit = true;
  }
  get alive() { return !this.dead; }
  // object pooling: bring a removed soldier back to life instead of building a new one (no clone / mixer / texture work at spawn)
  reuse(pos, yaw, cfg) {
    const R = this.rifleHome;
    if (!this.rifle || this.rifle.parent !== R.parent) { const r = R.proto.clone(true); r.position.copy(R.p); r.quaternion.copy(R.q); r.scale.copy(R.s); R.parent.add(r); this.rifle = r; }
    this.rifle.visible = true; this.lodParts = null; this.parts = null; this.poseN = 1;
    this.cfg = cfg; this.team = cfg.team || 'enemy'; this.pos.copy(pos); this.yaw = yaw; this.root.position.copy(pos); this.root.rotation.y = yaw; this.root.visible = true;
    Object.assign(this, { hp: 100, dead: false, state: 'idle', alert: false, t: 0, stateT: 0, cover: null, burst: 0, fireCd: 0, lastSeen: null, flinch: 0, pitch: 0, grenadeCd: 6 + Math.random() * 6,
      dropT: 0, active: true, T: null, retarget: 0, drop: null, deadT: 0, seeT: 0, seeFor: null, seeCache: false, sleep: false, lite: false, lag: false, lagT: 0, held: false, squadMate: false, maxHp: undefined, roofY: undefined, popup: false, cried: false, aboard: false, ride: null, lastHitT: 0, dashT: 0, sideT: 0, stuckT: 0, followT: 0, thrown: false, wave: false, wvn: undefined, idleT: null });
    this.riseT = 0; this.model.position.y = 0; this.vel.set(0, 0, 0); this.mixer.stopAllAction(); this.cur = null; this.play('Idle', { fade: 0 }); this.mixer.setTime(Math.random() * 3);
    return this;
  }
  nextRoute() { const c = this.cfg; if (c.route && c.ri < c.route.length - 1) { c.ri++; c.goal = c.route[c.ri]; return true; } return false; }
  chest(out = V()) { return this.bones.spine2.getWorldPosition(out); }
  // choose who to fight: nearest visible hostile (player and/or units of the other team)
  pickTarget(game) {
    const list = game.hostiles ? game.hostiles(this.team, this) : [game.player];
    if (list.length === 1 && list[0] !== this && (this.team === 'enemy' || list[0] !== game.player)) return list[0];
    const me = this.eye(tmpB).clone(), R = Math.max(75, this.cfg.range || 0); let best = null, near = null, nd = 1e9; const c = []; // sight checks cost: only the 5 nearest get one
    for (const h of list) { if (!h.alive || h.sleep || h === this) continue; const dx = h.pos.x - this.pos.x, dy = h.pos.y - this.pos.y, dz = h.pos.z - this.pos.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d < nd) { nd = d; near = h; } if (d <= R) { h._d = d * (h === game.player || h.isRemote ? 0.85 : 1); c.push(h); } }
    c.sort((x, y) => x._d - y._d); for (let i = 0; i < c.length && i < 5; i++) if (hasLOS(game.colliders, me, c[i].chest(tmpC))) { best = c[i]; break; }
    if (this.team !== 'enemy' || game.mission.br) { // allies never fall back to the player: idle on a harmless dummy target
      if (best || near) return best || near;
      const d = this.idleT || (this.idleT = { alive: false, pos: V(), chest(o = V()) { return o.copy(this.pos); }, eye(o = V()) { return o.copy(this.pos); }, inCoverTime: 0, speed2d: 0, crouch: false });
      d.pos.copy(this.pos).add(V().set(Math.sin(this.yaw) * 20, 1.4, Math.cos(this.yaw) * 20)); return d;
    }
    return best || near || game.player;
  }
  // world-space hit volumes
  hitVolumes() {
    const hips = this.bones.hips.getWorldPosition(tmpA).clone(), head = this.bones.head.getWorldPosition(tmpB).clone();
    const neck = this.bones.neck.getWorldPosition(tmpC).clone();
    return { body: [hips.clone().setY(hips.y - 0.25), neck], bodyR: 0.27, head: head.add(new THREE.Vector3(0, 0.09, 0)), headR: 0.15 };
  }
  eye(out = V()) { return this.bones.head.getWorldPosition(out); }

  damage(amount, fromPos, game) {
    if (this.dead || this.aboard) return false;
    if (this.puppet) { this.flinch = 1; if (!game.mp.applying) game.mp.hitUnit(this, amount, amount >= 90); return false; }   // multiplayer: the host decides
    if (this.squadMate) { amount *= 0.35; this.lastHitT = game.elapsed || 0; }
    this.hp -= amount; this.flinch = 1; this.alert = true; if (this.lite) { this.lite = false; this.setState(this.cfg.goal ? 'advance' : 'seekCover', game); } this.lastSeen = fromPos.clone();
    if (this.state === 'idle') this.setState('seekCover', game);
    if (this.hp <= 0) { this.die(game); return true; }
    return false;
  }
  die(game) {
    this.dead = true; this.state = 'dead'; this.parts = null; this.offView = false; if (this.cover) this.cover.taken = null;
    for (const o of (game.teamUnits ? game.teamUnits(this.team) : game.enemies)) if (!o.dead && o.pos.distanceTo(this.pos) < 25) { o.alert = true; o.lastSeen = (o.T || game.player).pos.clone(); }
    this.play(Math.random() < 0.5 ? 'Death' : 'Death2', { once: true, fade: 0.12 });
    // drop the rifle into the world
    const r = this.rifle; const wp = r.getWorldPosition(V()), wq = r.getWorldQuaternion(new THREE.Quaternion()), ws = r.getWorldScale(V());
    game.scene.attach(r); r.position.copy(wp); r.quaternion.copy(wq); r.scale.copy(ws);
    if (this.team === 'enemy') game.mission.addEnemyDrop(r, this.cfg.drop); else game.scene.remove(r);
    this.drop = { o: r, v: new THREE.Vector3((Math.random() - 0.5) * 1.5, 1.2, (Math.random() - 0.5) * 1.5), spin: new THREE.Vector3(Math.random() * 3, Math.random() * 3, Math.random() * 3), rest: false };
  }
  setState(s, game) { if (this.cfg.hold && (s === 'seekCover' || s === 'fight')) s = s === 'fight' ? 'peek' : 'cover';
    this.state = s; this.stateT = 0;
    if (s === 'seekCover') this.pickCover(game);
  }
  pickCover(game) {
    const player = (this.T || game.player).pos; let best = null, bestScore = 1e9;
    for (const c of game.covers) {
      if (c.taken && c.taken !== this) continue;
      const toPlayer = tmpA.copy(player).sub(c.p).setY(0); const dp = toPlayer.length();
      if (dp < 9 || dp > 45) continue;
      if (this.cfg.goal && c.p.distanceTo(this.cfg.goal) > this.pos.distanceTo(this.cfg.goal) - 2) continue; // assault troops only move forward
      // the box must be between the spot and the player
      if (c.n.dot(toPlayer.normalize()) > -0.35) continue;
      const dist = c.p.distanceTo(this.pos);
      if (dist > 22) continue;
      const score = dist + Math.abs(dp - 20) * 0.4 + (c.h < 1.2 ? 0 : 2);
      if (score < bestScore) { bestScore = score; best = c; }
    }
    if (this.cover && this.cover !== best) this.cover.taken = null;
    this.cover = best; if (best) best.taken = this;
  }
  faceTo(target, dt, rate = 6) {
    const want = Math.atan2(target.x - this.pos.x, target.z - this.pos.z);
    let d = want - this.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    this.yaw += Math.max(-rate * dt, Math.min(rate * dt, d)); return Math.abs(d);
  }
  canSeePlayer(game) {
    const T = this.T || game.player; const pe = T.eye(V()); const me = this.eye(tmpB).clone();
    const d = me.distanceTo(pe); if (d > (this.cfg.range || 60) * (game.sightOf ? game.sightOf(this) : 1)) return false;
    if (!this.alert) { // field of view check when unaware
      const fwd = tmpA.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); const to = tmpC.copy(pe).sub(me).setY(0).normalize();
      if (fwd.dot(to) < 0.3 && d > 8) return false;
    }
    return hasLOS(game.colliders, me, pe) || hasLOS(game.colliders, me, T.chest(V()));
  }
  moveToward(target, speed, dt, game) {
    const d = tmpA.copy(target).sub(this.pos).setY(0); const len = d.length();
    if (len < 0.25) return true;
    d.divideScalar(len);
    if (this.sideT > 0) { this.sideT -= dt; d.add(tmpB.set(d.z * this.sideDir, 0, -d.x * this.sideDir).multiplyScalar(1.6)).normalize(); }
    const bx = this.pos.x, bz = this.pos.z; this.pos.addScaledVector(d, Math.min(len, speed * dt));
    /* only the men in the squares around him, not all hundred */ const gx = Math.floor(this.pos.x / 2), gz = Math.floor(this.pos.z / 2); if (game.grid) for (let i = gx - 1; i <= gx + 1; i++) for (let j = gz - 1; j <= gz + 1; j++) { const cell = game.grid.get(i * 100003 + j); if (cell) for (const o of cell) if (o !== this && !o.dead) { const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z; if (dx > 0.7 || dx < -0.7 || dz > 0.7 || dz < -0.7) continue; const dd = Math.hypot(dx, dz); if (dd < 0.7 && dd > 1e-3) { this.pos.x += dx / dd * (0.7 - dd) * 0.5; this.pos.z += dz / dd * (0.7 - dd) * 0.5; } } }
    collideCircle(game.mission.br ? game.mission.wallsAt(this.pos) : game.colliders, this.pos, 0.35, this.pos.y + 0.1, this.pos.y + 1.7);
    // stuck against something? sidestep around it for a moment
    if (Math.hypot(this.pos.x - bx, this.pos.z - bz) < Math.min(len, speed * dt) * 0.35) { this.stuckT = (this.stuckT || 0) + dt; if (this.stuckT > 0.5) { this.stuckT = 0; this.sideT = 1.4; this.sideDir = Math.random() < 0.5 ? -1 : 1; } } else this.stuckT = 0;
    this.pos.y = groundAt(this.pos.x, this.pos.z, this.pos.y);
    return false;
  }
  shoot(game) {
    const pl = this.T || game.player; if (this.team !== 'enemy' && (pl === game.player || pl.isRemote || !pl.alive)) return; const m = this.muzzleWorld(V()); const target = pl.chest(V()).clone();
    const dist = m.distanceTo(target);
    let p = this.cfg.accuracy * (0.75 - dist * 0.009) - (pl.speed2d > 3 ? 0.15 : 0) - (pl.crouch ? 0.08 : 0);
    if ((pl === game.player || pl.isRemote) && game.map >= 3) p *= 0.75;
    p = Math.max(0.05, Math.min(0.6, p));
    const los = hasLOS(game.colliders, m, target);
    const hit = los && Math.random() < p;
    const miss = target.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2.5, (Math.random() - 0.3) * 1.6, (Math.random() - 0.5) * 2.5));
    const end = hit ? target : miss;
    const dir = end.clone().sub(m).normalize(); let len = m.distanceTo(end) + (hit ? 0 : 20);
    const t = rayWorld(game.colliders, m, dir, len); if (t > 0) { len = t; game.fx.impact(m.clone().addScaledVector(dir, t), dir.clone().negate()); }
    game.fx.muzzle(m, 0.9); if (Math.random() < 0.5) game.fx.tracer(m, m.clone().addScaledVector(dir, len));
    const pan = Math.max(-1, Math.min(1, game.player.rightVec().dot(tmpA.copy(this.pos).sub(game.player.pos).normalize())));
    const hd = m.distanceTo(game.player.pos); if (this.team === 'enemy') sfx.ak(hd, pan); else sfx.m4far(hd, pan);
    if (hit) { const killed = pl.damage(this.cfg.damage * (!pl.isUnit && this.team === 'enemy' ? game.mission.gunK : 1) * (pl.isUnit ? (this.team === 'enemy' ? game.mission.nkVsUnit : game.mission.rokVsUnit) || 1.7 : 1), this.pos, game); if (killed && pl.isUnit && game.onUnitKilled) game.onUnitKilled(pl, this); }
    else if (pl === game.player && los && dist < 40 && Math.random() < 0.3) sfx.whiz(pan);
  }
  // multiplayer puppet: follow the host's snapshot (position, facing, animation, firing)
  puppetStep(dt, game) {
    const t = this.ptgt; if (t) { const k = Math.min(1, dt * 7); this.pos.x += (t.x - this.pos.x) * k; this.pos.z += (t.z - this.pos.z) * k; this.pos.y += (t.y - this.pos.y) * k;
      let d = this.pyaw - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * k; }
    const anim = this.panim || 'Idle'; if (this.cur !== anim) this.play(anim, { fade: 0.2 });
    if (this.pfire && (this.fireCd -= dt) <= 0) { this.fireCd = 0.1 + Math.random() * 0.12; const m = this.muzzleWorld(V()); const dir = V().set(Math.sin(this.yaw), (Math.random() - 0.5) * 0.06, Math.cos(this.yaw)).normalize();
      game.fx.muzzle(m, 0.9); if (Math.random() < 0.45) game.fx.tracer(m, m.clone().addScaledVector(dir, 35 + Math.random() * 25)); const hd = m.distanceTo(game.player.pos); if (hd < 140 && Math.random() < 0.55) { if (this.team === 'enemy') sfx.ak(hd, 0); else sfx.m4far(hd, 0); } }
    const camD = this.pos.distanceTo(game.player.cam.position); if ((this.lodT = (this.lodT || 0) - dt) <= 0) { this.lodT = 0.5; this.applyLod(camD); }
    this.animAcc = (this.animAcc || 0) + dt; this.animN = ((this.animN || 0) + 1) & 3; if (camD < 40 || (this.animN & 1)) { this.mixer.update(this.animAcc); this.animAcc = 0; }
    this.root.position.copy(this.pos); this.root.rotation.y = this.yaw;
  }
  liteStep(dt, game) {
    this.liteT = (this.liteT || 0) + dt; this.liteN = ((this.liteN || 0) + 1) & 1; if (this.liteN) return; const d = this.liteT; this.liteT = 0; const goal = this.cfg.goal;
    if (goal) { if (this.moveToward(goal, this.cfg.runSpeed, d, game) && !this.nextRoute()) this.cfg.goal = null; this.faceTo(goal, d, 6); }
    const anim = goal ? 'Run' : 'Idle'; if (this.cur !== anim) this.play(anim, { fade: 0.2 });
    this.animAcc = (this.animAcc || 0) + d; const on = game.inView(this.pos); this.offView = !on; this.liteK = ((this.liteK || 0) + 1) & 7; if (on ? this.poseN < 4 || (this.liteK & 1) : this.liteK === 0) { this.mixer.update(this.animAcc); this.animAcc = 0; }
    if ((this.lodT = (this.lodT || 0) - d) <= 0) { this.lodT = 0.6; this.applyLod(this.pos.distanceTo(game.player.cam.position)); }
    this.root.position.copy(this.pos); this.root.rotation.y = this.yaw;
  }
  // nobody blinks into view: he comes up from behind the ground
  rise(t = 1.1) { this.riseT = this.riseN = t; this.model.position.y = -1.8; }
  update(dt, game) {
    if (this.riseT > 0) { this.riseT = Math.max(0, this.riseT - dt); const k = this.riseT / this.riseN; this.model.position.y = -1.8 * k * k * (3 - 2 * k); if (this.fireCd < 0.3) this.fireCd = 0.3; }
    if (this.lite && !this.dead) return this.liteStep(dt, game);
    if (this.aboard && !this.dead) { this.play('Idle'); this.mixer.update(dt); this.offView = false; this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; return; }   // standing on a boat: the mission moves him
    this.t += dt; this.stateT += dt;
    if (this.puppet && !this.dead) return this.puppetStep(dt, game);
    if (this.dead) {
      if (this.drop && !this.drop.rest) { const d = this.drop; d.v.y -= 9.8 * dt; d.o.position.addScaledVector(d.v, dt);
        d.o.rotation.x += d.spin.x * dt; d.o.rotation.z += d.spin.z * dt; const gh = groundAt(d.o.position.x, d.o.position.z, this.pos.y + 0.5) + 0.06; if (d.o.position.y < gh) { d.o.position.y = gh; d.rest = true; d.o.rotation.x = 0; d.o.rotation.z = Math.PI / 2; } }
      this.deadT = (this.deadT || 0) + dt; if (this.deadT < 5) this.mixer.update(dt); else this.poseN = 40; this.root.position.copy(this.pos); return;
    }
    if ((this.retarget -= dt) <= 0 || !this.T || (!this.T.alive && this.retarget < 0.45)) { this.T = this.pickTarget(game); this.retarget = 0.6 + Math.random() * 0.4; }
    // line-of-sight is the costly check: refresh it every 0.12–0.2 s (staggered per soldier) instead of every frame
    if ((this.seeT = (this.seeT || 0) - dt) <= 0 || this.seeFor !== this.T) { this.seeT = 0.12 + Math.random() * 0.08; this.seeFor = this.T; this.seeCache = this.T.alive && this.canSeePlayer(game); }
    const player = this.T; const sees = player.alive && this.seeCache;
    if (this.cfg.follow && (this.followT = (this.followT || 0) - dt) <= 0) { // keep up with the player (escorts break off a fight to catch up)
      const f = this.cfg.followWho ? this.cfg.followWho() : game.player, off = this.cfg.followOff, lead = this.cfg.post ? 0 : Math.hypot(f.pos.x - this.pos.x, f.pos.z - this.pos.z), catchUp = this.cfg.orbit && lead > 12;
      this.followT = catchUp ? 0.4 : 0.8; if (this.cfg.orbit) this.cfg.runSpeed = catchUp ? 6.9 : 5.4;
      if (!sees || catchUp) {
        const fy = this.cfg.orbit ? (game.elapsed || 0) * 0.12 : f.yaw, PO = this.cfg.post, tx = PO ? PO[0] : f.pos.x + off.x * Math.cos(fy) + off.z * Math.sin(fy), tz = PO ? PO[1] : f.pos.z - off.x * Math.sin(fy) + off.z * Math.cos(fy);
        const far = Math.hypot(tx - this.pos.x, tz - this.pos.z);
        if (far > (catchUp ? 3 : this.cfg.post ? 2.2 : 9) && (catchUp || this.state === 'idle' || this.state === 'cover' || this.state === 'advance' || (this.state === 'seekCover' && this.stateT > 4))) {
          this.cfg.goal = new THREE.Vector3(tx, heightAt(tx, tz), tz); if (this.state !== 'advance') { this.cover && (this.cover.taken = null); this.cover = null; this.setState('advance', game); }
        }
      }
    }
    if (this.squadMate && !this.dead && (game.elapsed || 0) - (this.lastHitT || 0) > 3) this.hp = Math.min(this.maxHp || 200, this.hp + dt * 14);   // special forces patch themselves up
    const goal = this.cfg.goal;
    if (sees) { this.lastSeen = player.pos.clone(); this.alert = true; }
    if (!this.alert && game.noiseAt && game.noiseAt.distanceTo(this.pos) < 45) { this.alert = true; this.lastSeen = player.pos.clone(); }
    if (this.cfg.alertAlways) this.alert = true;
    this.fireCd -= dt; this.grenadeCd -= dt;
    let anim = 'Idle', speedAnim = 1;
    switch (this.state) {
      case 'idle':
        if (this.alert) { this.setState(this.cfg.hold ? 'cover' : goal && !sees ? 'advance' : 'seekCover', game); break; }
        anim = 'Idle'; break;
      case 'advance': { // push toward the objective until someone shows up
        if (!goal) { this.setState(this.cfg.follow || this.cfg.hold ? 'cover' : 'seekCover', game); break; }   // the goal was reached while asleep: nothing left to run to
        const arrived = this.moveToward(goal, this.cfg.runSpeed, dt, game); this.faceTo(goal, dt, 6); anim = 'Run';
        if (sees && player.pos.distanceTo(this.pos) < 45 && this.stateT > (this.dashT || 0)) { this.dashT = 0; this.setState('seekCover', game); }
        else if (arrived) { if (this.nextRoute()) break; this.cfg.goal = null; if (this.cfg.holdOnArrive) this.cfg.hold = true; this.setState(this.cfg.follow ? 'cover' : 'seekCover', game); }
        break; }
      case 'seekCover': {
        if (!this.cover) { this.pickCover(game); if (!this.cover) { this.setState('fight', game); break; } }
        const arrived = this.moveToward(this.cover.p, this.cfg.runSpeed, dt, game);
        this.faceTo(arrived ? (this.lastSeen || player.pos) : this.cover.p, dt, 8);
        anim = 'Run'; speedAnim = 1;
        if (arrived) this.setState('cover', game);
        if (this.stateT > 8) this.setState('fight', game);
        if (this.cfg.hold) this.setState('cover', game);
        break; }
      case 'cover': {
        anim = (this.cover && this.cover.h < 1.3) || this.cfg.crouch ? 'CrouchAim' : 'Idle';
        if (goal && !sees && this.stateT > 3 && !this.cfg.hold) { this.cover && (this.cover.taken = null); this.cover = null; this.setState('advance', game); break; }
        this.faceTo(this.lastSeen || player.pos, dt, 5);
        const wait = this.cfg.coverTime * (0.6 + Math.random() * 0.02);
        if (this.stateT > wait) {
          // cover got flanked? (player now on our side of the box)
          if (!this.cfg.hold && this.cover && tmpA.copy(player.pos).sub(this.cover.p).setY(0).normalize().dot(this.cover.n) > 0.2) { this.setState('seekCover', game); break; }
          if (goal && !this.cfg.hold && Math.random() < 0.4) { this.cover && (this.cover.taken = null); this.cover = null; this.dashT = 2 + Math.random() * 1.5; this.setState('advance', game); break; }
          this.setState('peek', game); this.burst = 3 + Math.floor(Math.random() * 4);
        }
        if (this.grenadeCd < 0 && this.lastSeen && player.inCoverTime > 4 && !this.cfg.noGrenade) { const d = this.pos.distanceTo(player.pos); if (d > 9 && d < 28) this.setState('grenade', game); }
        break; }
      case 'peek': case 'fight': {
        const ang = this.faceTo(player.pos, dt, 7);
        if (this.state === 'fight' && !this.cfg.hold) { // in the open: strafe
          anim = this.strafeDir > 0 ? 'StrafeR' : 'StrafeL';
          const side = tmpB.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).multiplyScalar(-this.strafeDir);
          const mv = tmpC.copy(this.pos).addScaledVector(side, 1);
          if (goal) { const gd = tmpA.copy(goal).sub(this.pos).setY(0); if (gd.length() > 2) mv.addScaledVector(gd.normalize(), 1.1); else if (!this.nextRoute()) { this.cfg.goal = null; if (this.cfg.holdOnArrive) { this.cfg.hold = true; this.setState('cover', game); break; } } }
          this.moveToward(mv, goal ? 2.4 : 1.6, dt, game);
          if (this.stateT > 2.5) { this.strafeDir *= -1; this.stateT = 0; if (Math.random() < 0.5) this.setState('seekCover', game); }
        } else anim = 'Fire';
        if (sees && ang < 0.25 && this.fireCd <= 0 && this.stateT > 0.35) {
          this.shoot(game); this.burst--; this.fireCd = 0.11;
          if (this.burst <= 0) { this.fireCd = 0.6 + Math.random() * 0.8; this.burst = 3 + Math.floor(Math.random() * 4); if (this.state === 'peek') this.setState('cover', game); }
        }
        if (!sees && this.stateT > 1.6) this.setState(this.cover || this.cfg.hold || this.cfg.follow ? 'cover' : goal ? 'advance' : 'seekCover', game);
        if (this.state === 'peek' && this.stateT > 3) this.setState('cover', game);
        break; }
      case 'grenade': {
        anim = 'Grenade'; this.faceTo(player.pos, dt, 6);
        if (this.stateT > 1.5 && !this.thrown) { this.thrown = true; game.throwGrenade(this.eye(V()), player.pos.clone(), false, null, this.team); }
        if (this.stateT > 2.6) { this.thrown = false; this.grenadeCd = 12 + Math.random() * 8; this.setState('cover', game); }
        break; }
    }
    if (this.cur !== anim) this.play(anim, { fade: 0.2, speed: speedAnim });
    this.animAcc = (this.animAcc || 0) + dt; const camD = this.pos.distanceTo(game.player.cam.position);
    if ((this.lodT = (this.lodT || 0) - dt) <= 0) { this.lodT = 0.4 + Math.random() * 0.2; this.applyLod(camD); }
    const onScreen = this.root.visible && game.inView(this.pos); this.offView = !onScreen;
    const two = dt > 0.055 ? 2 : 1; this.animN = ((this.animN || 0) + two) & 3;   /* he thinks for two pictures at once: the poses still come as often as before */
    if (onScreen ? (camD < 40 || (this.poseN < 4 ? two > 1 || this.animN & 1 : this.animN < two)) : this.animN < two) {   /* a far man shows a new pose every 4th frame, more is wasted */ this.mixer.update(this.animAcc); if (camD < 14) grip(this); this.animAcc = 0; }
    // procedural aim pitch + hit flinch on top of the animation
    this.root.position.copy(this.pos); this.root.rotation.y = this.yaw;
    if (this.state !== 'idle' && this.state !== 'seekCover' && this.state !== 'advance') {
      /* how far he leans up or down: from the bones when he is close, from the height of the ground when he is far (nobody sees that degree, and it saves two walks along the skeleton per man and picture) */ let want;
      if (camD > 15) { const T = player.pos, y = player.bones ? T.y + 1.25 : player.chest(tmpA).y; want = Math.atan2(y - this.pos.y - (anim === 'CrouchAim' ? 1.1 : 1.55), Math.hypot(T.x - this.pos.x, T.z - this.pos.z)); }
      else { const eye = this.eye(tmpA), target = player.chest(V()); want = Math.atan2(target.y - eye.y, Math.hypot(target.x - eye.x, target.z - eye.z)); }
      this.pitch += (want - this.pitch) * Math.min(1, dt * 6);
    } else this.pitch *= 0.9;
    if (this.flinch > 0) this.flinch = Math.max(0, this.flinch - dt * 4);
    const fl = Math.sin(this.flinch * Math.PI) * 0.35;
    this.bones.spine1.rotation.x += -this.pitch * 0.5 - fl * 0.5;
    this.bones.spine2.rotation.x += -this.pitch * 0.5 - fl * 0.3;
    this.bones.spine.rotation.z += fl * 0.2;
  }
}
Soldier.tick = 0;
