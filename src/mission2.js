// Mission 2 "지옥의 참호전": hold our trench against 10 T-90s + infantry waves, retake NK trench 1, storm the 351 summit.
import { heroTemplate, HEROES } from './miller.js';
import { splashRemotes } from './mp.js';
import * as THREE from 'three';
import { Mission } from './mission.js';
import { Enemy } from './enemy.js';
import { heightAt, hasLOS } from './world.js';
import { trenchZ, RING } from './world2.js';
import { makeBattleAbrams, makeBattleT90, makeSlingshot } from './vehicles.js';
import { WEAPONS } from './player.js';
import { buildTemplate } from './assets.js';
import { sfx } from './audio.js';

const V3 = (x, z, y) => new THREE.Vector3(x, y ?? heightAt(x, z), z);
const ROK_NAMES = ['국군 최 하사', '국군 김 병장', '국군 이 상병', '국군 박 상병', '국군 정 일병', '국군 한 일병', '국군 윤 병장', '국군 장 상병', '국군 강 일병', '국군 조 이병', '국군 임 상병', '국군 오 일병'];
const US_NAMES = ['미군 Miller 하사', '미군 Davis 상병', '미군 Garcia 일병', '미군 Brooks 일병', '미군 Wilson 상병', '미군 Lee 일병'];
const SUMMIT = { x: 0, z: -100, r: 7, time: 15 };

export class Mission2 extends Mission {
  constructor(game) {
    super(game);
    const g = game, d = g.q.enemyDetail;
    g.tplAlly = buildTemplate(g.assets, 'rok', d, d !== 'hi'); g.tplUs = buildTemplate(g.assets, 'us', d, d !== 'hi');
    this.capLabel = '351고지 정상';
  }
  unit(side, x, z, yaw, cfg) {
    const g = this.g; const tpl = side === 'nk' ? g.tplNk : side === 'us' ? g.tplUs : HEROES.includes(side) ? heroTemplate(g, side) : g.tplAlly;
    const team = side === 'nk' ? 'enemy' : 'ally';
    const ecfg = { team, accuracy: 0.8, damage: 8, runSpeed: 4.2, coverTime: 1.3 + Math.random() * 1.6, ...cfg };
    /* making a soldier takes 2 to 4 ms: take one who was removed, or one of the reserve made on the loading screen */
    const pool = [this.pool && this.pool[side], g.reserve && g.reserve[side]].find(l => l && l.length), reused = !!pool;
    const e = reused ? pool.pop().reuse(V3(x, z, cfg.y), yaw, ecfg) : new Enemy(tpl, g.assets.clips, g, V3(x, z, cfg.y), yaw, ecfg);
    e.name = cfg.name || (team === 'enemy' ? '북한군 소총수' : '아군'); e.zone = cfg.zone || null; e.side = side; e.netId = (this.netSeq = ((this.netSeq || 0) + 1) & 0x7fff); e.puppet = false; e.ptgt = null;
    if (!g.q.shadows && !reused) { const b = new THREE.Mesh(g.blobGeo, g.blobMat); b.name = 'BLOB'; b.rotation.x = -Math.PI / 2; b.position.y = 0.02; e.root.add(b); }
    return e;
  }
  addEnemy(e, active) { const g = this.g; if (active) { g.enemies.push(e); g.scene.add(e.root); } else { e.active = false; this.dormant.push(e); } return e; }
  activateZone(zone, alert = true) {
    const g = this.g;
    for (const e of this.dormant.filter(e => e.zone === zone)) { e.active = true; g.enemies.push(e); g.scene.add(e.root); if (alert) e.alert = true; }
    this.dormant = this.dormant.filter(e => e.zone !== zone);
  }

  setup() {
    const g = this.g; this.clearAll(); g.allies = [];
    // ---- our line: 6 ROK + 4 US soldiers holding trench A
    const AX = [[-48, 'rok'], [-43, 'us'], [-38, 'rok'], [-33, 'rok'], [-29, 'us'], [-19, 'rok'], [-14, 'rok'], [-4, 'us'], [0.5, 'rok'], [4.5, 'rok'], [12, 'rok'], [17, 'us'], [20, 'rok'], [29, 'rok'], [34, 'us'], [39, 'rok'], [44, 'rok'], [48, 'us']];
    let nr = 0, nu = 0;
    AX.forEach(([x, side]) => {
      const name = side === 'us' ? US_NAMES[nu++] : ROK_NAMES[nr++];
      const a = this.unit(side, x, trenchZ('A', x), Math.PI, { name, hold: true, crouch: true, alertAlways: true, noGrenade: true, accuracy: 0.6, damage: 7, homeX: x }); a.hp = 160; // facing north (-z)
      g.allies.push(a); g.scene.add(a.root);
    });
    // ---- NK trench 1 garrison (fights once we come close), N2 and the summit ring (activated in phase 3)
    for (const [x, n] of [[-46], [-40], [-35], [-31], [-17], [-13, '북한군 기관총수'], [-4], [2], [7], [15], [27], [33, '북한군 기관총수'], [37], [45]]) this.addEnemy(this.unit('nk', x, trenchZ('N1', x), 0, { zone: 'n1', hold: true, crouch: true, accuracy: n ? 1.1 : 0.85, name: n, drop: n ? 'm249' : undefined }), true);
    for (const x of [-21, -18, -10, -6, -3, 5, 9, 12, 19]) this.addEnemy(this.unit('nk', x, trenchZ('N2', x), 0, { zone: 'n2', hold: true, crouch: true, accuracy: 0.9 }), false);
    for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 + (i - 3.5) * 0.5 + (i > 3 ? Math.PI * 0.3 : 0); const x = RING.x + Math.cos(a) * RING.r * 1.4, z = RING.z + Math.sin(a) * RING.r * -1;
      this.addEnemy(this.unit('nk', x, z, 0, { zone: 'top', hold: true, crouch: true, accuracy: 1.0, name: i === 2 ? '북한군 중대장' : i === 4 ? '북한군 저격수' : undefined, drop: i === 4 ? 'amr' : undefined }), false); }
    // ---- infantry assault waves that follow the tanks across no man's land
    this.waves = [];
    for (let w = 0; w < 3; w++) { const list = [];
      for (let k = 0; k < 9; k++) { const x = -46 + k * 11.5 + (w - 1) * 4 + (Math.random() - 0.5) * 3; const z = -44 - Math.random() * 4;
        list.push(this.addEnemy(this.unit('nk', x, z, 0, { zone: 'w' + w, goal: V3(x * 0.85, trenchZ('A', x * 0.85) - 0.2), holdOnArrive: true, accuracy: 0.75, runSpeed: 3.6, alertAlways: true }), false)); }
      this.waves.push(list); }
    for (let k = 0; k < 9; k++) { const x = -20 + k * 5; this.addEnemy(this.unit('nk', x, -121, 0, { zone: 'cw', goal: V3(x * 0.4, -100), holdOnArrive: true, accuracy: 0.9, alertAlways: true }), false); }
    // ---- armour: 4 Abrams (any of them can be driven), 10 T-90s rolling straight at our line
    const hold = ph => () => this.phase < ph;
    this.allyTanks = [-24, -8, 8, 24].map((x, i) => {
      const t = makeBattleAbrams(g, V3(x, 39), Math.PI, [{ x, z: 37.5, hold: hold(1) }, { x, z: 27 }, { x: x * 1.1, z: -20 }, { x: x * 0.8, z: -37, hold: hold(2) }, { x: x * 0.5, z: -44 }], `아군 전차 ${i + 1}호`);
      t.drivable = true; return t;
    });
    this.nkTanks = [-44, -34, -24, -14, -5, 5, 14, 24, 34, 44].map((x, i) => {
      const z0 = -38 - (i % 2) * 6; const t = makeBattleT90(g, V3(x, z0), 0, [{ x, z: z0 + 0.5, hold: () => this.phaseT < 5 + (i % 3) * 2 }, { x: x * 0.95, z: 6 + (i % 3) * 3 }]);
      t.name = `적 전차 T-90 (${i + 1})`; return t;
    });
    this.guns = [makeSlingshot(g, V3(-5, -102), 0), makeSlingshot(g, V3(5, -102), 0)];
    g.vehicles = [...this.allyTanks, ...this.nkTanks, ...this.guns];
    // ---- supplies
    this.pickups = [{ kind: 'rpg', x: -4, z: trenchZ('A', -4) }, { kind: 'ammo', x: 4, z: trenchZ('A', 4) }, { kind: 'ammo', x: -21, z: trenchZ('A', -21) }, { kind: 'ammo', x: 27, z: trenchZ('A', 27) },
      { kind: 'ammo', x: 1, z: trenchZ('N1', 1) }, { kind: 'ammo', x: -8, z: trenchZ('N2', -8) }].map(p => this.makePickup(p));
    for (const [type, x, z] of [['amr', -31, 26.4], ['m249', 31, 26.2], ['magnum', 2.5, 35], ['rpg', 15, trenchZ('A', 15)]]) this.spawnDrop({ type, mag: WEAPONS[type].mag, reserve: type === 'rpg' ? 3 : WEAPONS[type].mag * 3 }, new THREE.Vector3(x, 0, z));
    // ---- player starts in our trench
    const p = g.player, sx = 2, sz = trenchZ('A', 2) + 0.2; p.pos.set(sx, heightAt(sx, sz), sz); p.y = p.pos.y; p.yaw = 0; p.inVehicle = null;
    this.phase = -1; this.capture = 0; this.waveSent = false; this.cp = null; this.done = false; this.barrageT = 2; this.wavesOut = 0; this.phaseT = 0;
    this.nextPhase();
  }

  nextPhase() {
    const g = this.g; this.phase++; this.phaseT = 0;
    const P = [
      { text: '적 전차 10대 돌격! 참호를 사수하라 — 적 전차와 보병을 격퇴', start: () => {} },
      { text: '반격! 북한군 1차 참호를 탈환하라', start: () => {
        for (const a of g.allies) if (a.alive) { a.cfg.hold = false; a.cfg.goal = V3(a.cfg.homeX * 0.9, trenchZ('N1', a.cfg.homeX * 0.9)); a.cfg.holdOnArrive = true; a.cfg.crouch = true; a.setState('advance', g); }
        for (const e of g.enemies) if (e.zone === 'n1') e.alert = true; } },
      { text: '351고지 정상을 점령하라 (슬링샷 방어포 주의)', start: () => {
        this.activateZone('n2'); this.activateZone('top'); this.guns.forEach(t => t.activate());
        for (const a of g.allies) if (a.alive) { const x = Math.max(-20, Math.min(20, a.cfg.homeX * 0.45)); a.cfg.hold = false; a.cfg.goal = V3(x, trenchZ('N2', x) + 2.5); a.cfg.holdOnArrive = true; a.setState('advance', g); } } },
    ];
    if (this.phase >= P.length) { this.done = true; g.end(true); return; }
    P[this.phase].start(); this.objText = P[this.phase].text; g.hud.objective(this.objText, this.phase + 1, P.length);
    if (this.phase > 0) { g.hud.banner('목표 완료', '새 목표: ' + this.objText); sfx.objective(); }
    else g.hud.banner('지옥의 참호전', '적 전차 부대가 몰려온다 — RPG와 아군 전차를 활용하라');
    this.checkpoint();
  }
  checkpoint() {
    const x = this.phase < 2 ? 2 : 0, z = this.phase < 2 ? trenchZ('A', 2) + 0.2 : trenchZ('N1', 0);
    const y = heightAt(x, z); this.cp = { pos: new THREE.Vector3(x, y, z), y, yaw: 0, phase: this.phase };
  }

  update(dt) {
    const g = this.g, p = g.player; if (this.done) return;
    this.phaseT += dt;
    this.updatePickups(dt);
    for (const v of g.vehicles) v.update(dt, g);
    this.updateRockets(dt);
    this.barrage(dt);
    if (this.phase === 0) {
      // send the infantry waves behind the tanks
      const due = [10, 42, 75];
      while (this.wavesOut < 3 && (this.phaseT > due[this.wavesOut] || this.nkTanks.every(t => t.dead))) { this.activateZone('w' + this.wavesOut); this.wavesOut++; if (this.wavesOut > 1) g.hud.toast('북한군 보병 돌격!'); }
      const tanksLeft = this.nkTanks.filter(t => !t.dead).length, infLeft = this.waves.flat().filter(e => !e.dead).length;
      const txt = `적 전차 ${tanksLeft}/10 · 돌격 보병 ${infLeft}`;
      if (txt !== this.lastTxt) { this.lastTxt = txt; g.hud.text(g.hud.el.objText, this.objText + '  (' + txt + ')'); }
      if (tanksLeft === 0 && this.wavesOut === 3 && infLeft === 0) this.nextPhase();
    } else if (this.phase === 1) {
      const left = g.enemies.filter(e => e.zone === 'n1' && !e.dead).length;
      const txt = `남은 적 ${left}`; if (txt !== this.lastTxt) { this.lastTxt = txt; g.hud.text(g.hud.el.objText, this.objText + '  (' + txt + ')'); }
      if (left === 0 && this.waves.flat().every(e => e.dead)) this.nextPhase();
    } else if (this.phase === 2) {
      const C = SUMMIT, top = heightAt(C.x, C.z);
      const inZone = p.alive && !p.inVehicle && Math.hypot(p.pos.x - C.x, p.pos.z - C.z) < C.r && p.pos.y > top - 3;
      const contested = g.enemies.some(e => !e.dead && Math.hypot(e.pos.x - C.x, e.pos.z - C.z) < C.r + 2);
      if (inZone && !contested) this.capture = Math.min(1, this.capture + dt / C.time);
      this.inZone = inZone; this.contested = inZone && contested;
      if (this.capture > 0.3 && !this.waveSent) { this.waveSent = true; this.activateZone('cw'); g.hud.banner('적 역습!', '고지 뒤편에서 북한군이 올라온다 — 정상을 사수하라'); }
      if (this.capture >= 1) this.nextPhase();
    }
  }
  capActive() { return this.phase === 2 && (this.inZone || this.capture > 0); }
  tankAiming() { return this.nkTanks.some(t => !t.dead && t.aiming); }

  // ambient artillery: shells land in no man's land (never right next to friendlies)
  barrage(dt) {
    const g = this.g; if ((this.barrageT -= dt) > 0) return; this.barrageT = 1.2 + Math.random() * 2.6;
    const zMax = this.phase === 0 ? 18 : this.phase === 1 ? -8 : -40, zMin = this.phase === 2 ? -125 : -46;
    for (let tries = 0; tries < 6; tries++) {
      const x = -52 + Math.random() * 104, z = zMin + Math.random() * (zMax - zMin); const at = V3(x, z);
      const friends = [g.player, ...g.allies.filter(a => a.alive), ...this.allyTanks.filter(t => !t.dead)];
      if (friends.some(f => f.pos.distanceTo(at) < 17)) continue;
      if (this.phase === 2 && Math.hypot(x - SUMMIT.x, z - SUMMIT.z) < 16) continue;
      g.fx.explosion(at); const d = at.distanceTo(g.player.pos); sfx.boom(d + 10); g.shake = Math.max(g.shake, Math.max(0, 0.5 - d / 60));
      return;
    }
  }

  marker() {
    const g = this.g;
    if (this.phase === 0) { const p = g.player.pos; const t = this.nkTanks.filter(t => !t.dead).sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p))[0];
      if (t) return t.center().setY(t.pos.y + 4); const left = g.enemies.filter(e => !e.dead && /^w/.test(e.zone)); if (!left.length) return null; const c = new THREE.Vector3(); left.forEach(e => c.add(e.pos)); c.divideScalar(left.length); return c.setY(c.y + 2); }
    if (this.phase === 1) { const left = g.enemies.filter(e => !e.dead && (e.zone === 'n1' || /^w/.test(e.zone))); if (!left.length) return null; const c = new THREE.Vector3(); left.forEach(e => c.add(e.pos)); c.divideScalar(left.length); return c.setY(c.y + 2); }
    if (this.phase === 2) return V3(SUMMIT.x, SUMMIT.z).add(new THREE.Vector3(0, 2, 0));
    return null;
  }
  boss() {
    const p = this.g.player.pos;
    if (this.phase === 0) return this.nkTanks.filter(t => !t.dead && t.pos.distanceTo(p) < 95).sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p))[0] || null;
    if (this.phase === 2) return this.guns.filter(t => !t.dead && t.pos.distanceTo(p) < 75).sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p))[0] || null;
    return null;
  }

  splash(pos, R, dInf, dVeh, src, directVeh) {
    if (this.mortars && src !== 'enemy') this.mortars.blast(pos, R); const g = this.g, p = g.player; const up = pos.clone().setY(pos.y + 0.4); const byP = src === 'player' || src === 'playerTank';
    if (src === 'enemy' && p.alive && p.inVehicle && p.inVehicle.kind === 'jeep') { const d = pos.distanceTo(p.inVehicle.center()); if (d < R + 1.5) p.inVehicle.damage(Math.round(dInf * 0.35 * (1 - d / (R + 1.5))), g); }
    if ((src === 'enemy' || src === 'player') && p.alive && !p.inVehicle) { const d = pos.distanceTo(p.chest()); if (d < R && hasLOS(g.colliders, up, p.chest())) p.damage(Math.round(dInf * 0.75 * (1 - d / R)), pos, g); }
    if (src === 'enemy') splashRemotes(g, pos, R, dInf);
    if (src !== 'enemy') for (const e of g.enemies) {
      if (e.dead || e.sleep || e.pos.distanceToSquared(pos) > 400) continue; const c = e.pos.clone().setY(e.pos.y + 1); const d = pos.distanceTo(c);
      if (d < R && hasLOS(g.colliders, up, c)) {
        const killed = e.damage(Math.round(dInf * (1 - d / R)), pos, g);
        if (killed) { if (byP) { p.kills++; g.hud.hitmarker(true); } g.onKill(e, false, src === 'playerTank' ? 'tank' : src); }
      } else if (d < 15) { e.alert = true; }
    }
    if (src === 'enemy') for (const a of g.allies) {
      if (a.dead) continue; const c = a.pos.clone().setY(a.pos.y + 1); const d = pos.distanceTo(c);
      if (d < R && hasLOS(g.colliders, up, c)) { if (a.damage(Math.round(dInf * 0.8 * (1 - d / R)), pos, g)) g.onUnitKilled(a, null); }
    }
    if (dVeh) for (const v of g.vehicles) {
      if (!v.active || v.dead || v === directVeh) continue; if ((src === 'enemy') === (v.team === 'enemy')) continue;
      const cp = v.box.clampPoint(pos, new THREE.Vector3()); if (cp.distanceTo(pos) < 2.5) v.damage(dVeh, g, byP);
    }
    if (directVeh && dVeh) directVeh.damage(dVeh, g, byP);
  }
  respawn() {
    const g = this.g; const p = g.player; if (p.inVehicle) p.exitVehicle(false);
    super.respawn();
    if (this.phase === 2) this.capture = Math.max(0, this.capture - 0.2);
  }
}
