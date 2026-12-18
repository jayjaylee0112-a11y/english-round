// North Korean soldier AI: idle -> alert -> move to cover -> peek & shoot bursts -> (grenade) ; hit flinch ; death
import * as THREE from 'three';
import { cloneSoldier } from './assets.js';
import { hasLOS, collideCircle, rayWorld, heightAt } from './world.js';
import { sfx } from './audio.js';

const V = () => new THREE.Vector3();
const tmpA = V(), tmpB = V(), tmpC = V();

export class Soldier {
  constructor(template, clips) {
    this.model = cloneSoldier(template);
    this.root = new THREE.Group(); this.root.add(this.model); this.model.scale.setScalar(0.01);
    this.mixer = new THREE.AnimationMixer(this.model); this.actions = {}; this.clips = clips; this.cur = null;
    for (const [k, c] of Object.entries(clips)) this.actions[k] = this.mixer.clipAction(c);
    const b = n => this.model.getObjectByName('mixamorig' + n);
    this.bones = { hips: b('Hips'), spine: b('Spine'), spine1: b('Spine1'), spine2: b('Spine2'), head: b('Head'), neck: b('Neck') };
    this.rifle = this.model.getObjectByName('RIFLE');
  }
  play(name, { fade = 0.2, once = false, speed = 1, restart = false } = {}) {
    const a = this.actions[name]; if (!a) return;
    if (this.cur === name && !restart) { a.timeScale = speed; return; }
    a.reset(); a.timeScale = speed; a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = once;
    a.enabled = true; a.setEffectiveWeight(1);
    if (this.cur && this.actions[this.cur]) a.crossFadeFrom(this.actions[this.cur], fade, false);
    a.play(); this.cur = name;
  }
  muzzleWorld(out = V()) { const u = this.rifle.userData; return this.rifle.localToWorld(out.set(0, u.h - 2, u.muzzle)); }
}

let nextId = 1;
export class Enemy extends Soldier {
  constructor(template, clips, world, pos, yaw, cfg) {
    super(template, clips);
    this.id = nextId++; this.world = world; this.cfg = cfg;
    this.pos = pos.clone(); this.yaw = yaw; this.root.position.copy(this.pos); this.root.rotation.y = yaw;
    this.hp = 100; this.dead = false; this.state = 'idle'; this.alert = false;
    this.t = 0; this.stateT = 0; this.cover = null; this.burst = 0; this.fireCd = 0; this.lastSeen = null;
    this.flinch = 0; this.pitch = 0; this.strafeDir = Math.random() < 0.5 ? -1 : 1; this.grenadeCd = 6 + Math.random() * 6;
    this.play('Idle', { fade: 0 }); this.mixer.setTime(Math.random() * 3);
    this.vel = V(); this.dropT = 0; this.active = true;
  }
  // world-space hit volumes
  hitVolumes() {
    const hips = this.bones.hips.getWorldPosition(tmpA).clone(), head = this.bones.head.getWorldPosition(tmpB).clone();
    const neck = this.bones.neck.getWorldPosition(tmpC).clone();
    return { body: [hips.clone().setY(hips.y - 0.25), neck], bodyR: 0.27, head: head.add(new THREE.Vector3(0, 0.09, 0)), headR: 0.15 };
  }
  eye(out = V()) { return this.bones.head.getWorldPosition(out); }

  damage(amount, fromPos, game) {
    if (this.dead) return false;
    this.hp -= amount; this.flinch = 1; this.alert = true; this.lastSeen = fromPos.clone();
    if (this.state === 'idle') this.setState('seekCover', game);
    if (this.hp <= 0) { this.die(game); return true; }
    return false;
  }
  die(game) {
    this.dead = true; this.state = 'dead'; if (this.cover) this.cover.taken = null;
    for (const o of game.enemies) if (!o.dead && o.pos.distanceTo(this.pos) < 25) { o.alert = true; o.lastSeen = game.player.pos.clone(); }
    this.play(Math.random() < 0.5 ? 'Death' : 'Death2', { once: true, fade: 0.12 });
    // drop the rifle into the world
    const r = this.rifle; const wp = r.getWorldPosition(V()), wq = r.getWorldQuaternion(new THREE.Quaternion()), ws = r.getWorldScale(V());
    game.scene.attach(r); r.position.copy(wp); r.quaternion.copy(wq); r.scale.copy(ws);
    game.mission.addEnemyDrop(r, this.cfg.drop);
    this.drop = { o: r, v: new THREE.Vector3((Math.random() - 0.5) * 1.5, 1.2, (Math.random() - 0.5) * 1.5), spin: new THREE.Vector3(Math.random() * 3, Math.random() * 3, Math.random() * 3), rest: false };
  }
  setState(s, game) { this.state = s; this.stateT = 0;
    if (s === 'seekCover') this.pickCover(game);
  }
  pickCover(game) {
    const player = game.player.pos; let best = null, bestScore = 1e9;
    for (const c of game.covers) {
      if (c.taken && c.taken !== this) continue;
      const toPlayer = tmpA.copy(player).sub(c.p).setY(0); const dp = toPlayer.length();
      if (dp < 9 || dp > 45) continue;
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
    const pe = game.player.eye(); const me = this.eye(tmpB).clone();
    const d = me.distanceTo(pe); if (d > 60) return false;
    if (!this.alert) { // field of view check when unaware
      const fwd = tmpA.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); const to = tmpC.copy(pe).sub(me).setY(0).normalize();
      if (fwd.dot(to) < 0.3 && d > 8) return false;
    }
    return hasLOS(game.colliders, me, pe) || hasLOS(game.colliders, me, game.player.chest());
  }
  moveToward(target, speed, dt, game) {
    const d = tmpA.copy(target).sub(this.pos).setY(0); const len = d.length();
    if (len < 0.25) return true;
    d.divideScalar(len); this.pos.addScaledVector(d, Math.min(len, speed * dt));
    collideCircle(game.colliders, this.pos, 0.35, 0.1, 1.7);
    this.pos.y = heightAt(this.pos.x, this.pos.z);
    for (const o of game.enemies) if (o !== this && !o.dead) { const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z, dd = Math.hypot(dx, dz); if (dd < 0.7 && dd > 1e-3) { this.pos.x += dx / dd * (0.7 - dd) * 0.5; this.pos.z += dz / dd * (0.7 - dd) * 0.5; } }
    return false;
  }
  shoot(game) {
    const m = this.muzzleWorld(V()); const target = game.player.chest().clone();
    const dist = m.distanceTo(target); const pl = game.player;
    let p = this.cfg.accuracy * (0.75 - dist * 0.009) - (pl.speed2d > 3 ? 0.15 : 0) - (pl.crouch ? 0.08 : 0);
    p = Math.max(0.05, Math.min(0.6, p));
    const los = hasLOS(game.colliders, m, target);
    const hit = los && Math.random() < p;
    const miss = target.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2.5, (Math.random() - 0.3) * 1.6, (Math.random() - 0.5) * 2.5));
    const end = hit ? target : miss;
    const dir = end.clone().sub(m).normalize(); let len = m.distanceTo(end) + (hit ? 0 : 20);
    const t = rayWorld(game.colliders, m, dir, len); if (t > 0) { len = t; game.fx.impact(m.clone().addScaledVector(dir, t), dir.clone().negate()); }
    game.fx.muzzle(m, 0.9); if (Math.random() < 0.5) game.fx.tracer(m, m.clone().addScaledVector(dir, len));
    const pan = Math.max(-1, Math.min(1, game.player.rightVec().dot(tmpA.copy(this.pos).sub(game.player.pos).normalize())));
    sfx.ak(dist, pan);
    if (hit) game.player.damage(this.cfg.damage, this.pos, game);
    else if (los && dist < 40 && Math.random() < 0.3) sfx.whiz(pan);
  }
  update(dt, game) {
    this.t += dt; this.stateT += dt;
    if (this.dead) {
      if (this.drop && !this.drop.rest) { const d = this.drop; d.v.y -= 9.8 * dt; d.o.position.addScaledVector(d.v, dt);
        d.o.rotation.x += d.spin.x * dt; d.o.rotation.z += d.spin.z * dt; const gh = heightAt(d.o.position.x, d.o.position.z) + 0.06; if (d.o.position.y < gh) { d.o.position.y = gh; d.rest = true; d.o.rotation.x = 0; d.o.rotation.z = Math.PI / 2; } }
      this.deadT = (this.deadT || 0) + dt; if (this.deadT < 5) this.mixer.update(dt); this.root.position.copy(this.pos); return;
    }
    const player = game.player; const sees = player.alive && this.canSeePlayer(game);
    if (sees) { this.lastSeen = player.pos.clone(); this.alert = true; }
    if (!this.alert && game.noiseAt && game.noiseAt.distanceTo(this.pos) < 45) { this.alert = true; this.lastSeen = player.pos.clone(); }
    this.fireCd -= dt; this.grenadeCd -= dt;
    let anim = 'Idle', speedAnim = 1;
    switch (this.state) {
      case 'idle':
        if (this.alert) { this.setState('seekCover', game); break; }
        anim = 'Idle'; break;
      case 'seekCover': {
        if (!this.cover) { this.pickCover(game); if (!this.cover) { this.setState('fight', game); break; } }
        const arrived = this.moveToward(this.cover.p, this.cfg.runSpeed, dt, game);
        this.faceTo(arrived ? (this.lastSeen || player.pos) : this.cover.p, dt, 8);
        anim = 'Run'; speedAnim = 1;
        if (arrived) this.setState('cover', game);
        if (this.stateT > 8) this.setState('fight', game);
        break; }
      case 'cover': {
        anim = this.cover && this.cover.h < 1.3 ? 'CrouchAim' : 'Idle';
        this.faceTo(this.lastSeen || player.pos, dt, 5);
        const wait = this.cfg.coverTime * (0.6 + Math.random() * 0.02);
        if (this.stateT > wait) {
          // cover got flanked? (player now on our side of the box)
          if (this.cover && tmpA.copy(player.pos).sub(this.cover.p).setY(0).normalize().dot(this.cover.n) > 0.2) { this.setState('seekCover', game); break; }
          this.setState('peek', game); this.burst = 3 + Math.floor(Math.random() * 4);
        }
        if (this.grenadeCd < 0 && this.lastSeen && player.inCoverTime > 4) { const d = this.pos.distanceTo(player.pos); if (d > 9 && d < 28) this.setState('grenade', game); }
        break; }
      case 'peek': case 'fight': {
        const ang = this.faceTo(player.pos, dt, 7);
        if (this.state === 'fight') { // in the open: strafe
          anim = this.strafeDir > 0 ? 'StrafeR' : 'StrafeL';
          const side = tmpB.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).multiplyScalar(-this.strafeDir);
          this.moveToward(tmpC.copy(this.pos).addScaledVector(side, 1), 1.6, dt, game);
          if (this.stateT > 2.5) { this.strafeDir *= -1; this.stateT = 0; if (Math.random() < 0.5) this.setState('seekCover', game); }
        } else anim = 'Fire';
        if (sees && ang < 0.25 && this.fireCd <= 0 && this.stateT > 0.35) {
          this.shoot(game); this.burst--; this.fireCd = 0.11;
          if (this.burst <= 0) { this.fireCd = 0.6 + Math.random() * 0.8; this.burst = 3 + Math.floor(Math.random() * 4); if (this.state === 'peek') this.setState('cover', game); }
        }
        if (!sees && this.stateT > 1.6) this.setState(this.cover ? 'cover' : 'seekCover', game);
        if (this.state === 'peek' && this.stateT > 3) this.setState('cover', game);
        break; }
      case 'grenade': {
        anim = 'Grenade'; this.faceTo(player.pos, dt, 6);
        if (this.stateT > 1.5 && !this.thrown) { this.thrown = true; game.throwGrenade(this.eye(V()), player.pos.clone(), false); }
        if (this.stateT > 2.6) { this.thrown = false; this.grenadeCd = 12 + Math.random() * 8; this.setState('cover', game); }
        break; }
    }
    if (this.cur !== anim) this.play(anim, { fade: 0.2, speed: speedAnim });
    this.mixer.update(dt);
    // procedural aim pitch + hit flinch on top of the animation
    this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; this.root.updateMatrixWorld();
    if (this.state !== 'idle' && this.state !== 'seekCover') {
      const eye = this.eye(tmpA); const target = player.chest();
      const want = Math.atan2(target.y - eye.y, Math.hypot(target.x - eye.x, target.z - eye.z));
      this.pitch += (want - this.pitch) * Math.min(1, dt * 6);
    } else this.pitch *= 0.9;
    if (this.flinch > 0) this.flinch = Math.max(0, this.flinch - dt * 4);
    const fl = Math.sin(this.flinch * Math.PI) * 0.35;
    this.bones.spine1.rotation.x += -this.pitch * 0.5 - fl * 0.5;
    this.bones.spine2.rotation.x += -this.pitch * 0.5 - fl * 0.3;
    this.bones.spine.rotation.z += fl * 0.2;
  }
}
