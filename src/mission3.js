// Mission 3 "야간 강하 작전": endless war. Factories on both sides keep producing soldiers until their core is destroyed.
import * as THREE from 'three';
import { Mission2 } from './mission2.js';
import { heightAt, hasLOS, groundAt } from './world.js';
import { ROUTE3, FACTORIES3, trenchZ3, allLootSpots, MAT, corridorX, mergeColored } from './world3.js';
import { makeBattleAbrams, makeBattleT90 } from './vehicles.js';
import { WEAPONS } from './player.js';
import { toon } from './assets.js';
import { sfx } from './audio.js';

const V3 = (x, z, y) => new THREE.Vector3(x, y ?? heightAt(x, z), z);
const ROK_RANKS = ['이병', '일병', '상병', '병장', '하사'], ROK_SUR = ['김', '이', '박', '최', '정', '강', '조', '윤', '장', '임', '한', '오', '서', '신', '권', '황'];
// checkpoints along the route: reach one to unlock it, you respawn at the furthest one
const CPS = [[0, 535, '국군 기지'], [0, 438, '국군 1선 참호'], [0, 330, '북한군 1선 참호'], [4, 205, '참호 지대 끝'], [-14, 60, '산악 입구'], [-10, -45, '산악 공장 앞'],
  [-6, -205, 'A고지 기슭'], [0, -278, 'A고지 정상'], [0, -440, '안부(고개)'], [12, -505, 'B고지 기슭']];
const NK_CAP = 24, ROK_CAP = 22, SLEEP_FAR = 165, WAKE_NEAR = 145;

// a factory core: a glowing crystal; behaves like a vehicle so bullets / rockets / shells / splash all hit it
export class Core {
  constructor(game, f) {
    this.game = game; this.team = f.team; this.kind = 'core'; this.name = f.name + ' 코어'; this.active = true; this.dead = false;
    this.hp = this.maxHp = f.team === 'enemy' ? 420 : 600; this.pos = V3(f.x, f.z);
    const col = f.team === 'enemy' ? 0xff3b2e : 0x3aa0ff;
    this.root = new THREE.Group(); this.root.position.copy(this.pos);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.6, 1.0, 8), toon(0x3a3c40)); ped.position.y = 0.5; this.root.add(ped);
    this.gem = new THREE.Mesh(new THREE.OctahedronGeometry(1.0, 0), new THREE.MeshToonMaterial({ color: col, emissive: col, emissiveIntensity: 1.6 })); this.gem.position.y = 2.2; this.gem.scale.set(1, 1.5, 1); this.root.add(this.gem);
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.08, 4, 20), new THREE.MeshBasicMaterial({ color: col })); this.ring.position.y = 2.2; this.ring.rotation.x = Math.PI / 2; this.root.add(this.ring);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: game.fx.glowTex, color: col, transparent: true, depthWrite: false, opacity: 0.8, blending: THREE.AdditiveBlending })); glow.scale.setScalar(7); glow.position.y = 2.2; this.root.add(glow); this.glow = glow;
    game.scene.add(this.root);
    this.box = new THREE.Box3().setFromCenterAndSize(this.pos.clone().setY(this.pos.y + 1.8), new THREE.Vector3(2.2, 3.6, 2.2)); game.colliders.push(this.box);
  }
  center() { return this.pos.clone().setY(this.pos.y + 2.0); }
  turretTop() { return this.center(); }
  damage(n, game, byPlayer = false) {
    if (this.dead) return; this.hp -= n; this.flash = 0.12; if (this.team === 'enemy') game.hud.vehicleHit(this);
    if (this.hp <= 0) { this.hp = 0; this.dead = true; if (!game.mp && this.team === 'enemy') game.slowT = 1.6; this.gem.visible = false; this.ring.visible = false; this.glow.material.color.set(0x553322);
      for (let i = 0; i < 4; i++) setTimeout(() => game.fx.explosion(this.center().add(new THREE.Vector3((Math.random() - 0.5) * 4, Math.random() * 2, (Math.random() - 0.5) * 4))), i * 180);
      sfx.boom(this.pos.distanceTo(game.player.pos)); game.shake = Math.max(game.shake, 0.8); game.mission.onCoreDestroyed(this, byPlayer); }
  }
  update(dt) { if (this.dead) return; this.gem.rotation.y += dt * 1.2; this.ring.rotation.z -= dt * 0.8; const s = 1 + Math.sin(performance.now() * 0.004) * 0.08; this.gem.scale.set(s, 1.5 * s, s);
    if (this.flash > 0) { this.flash -= dt; this.gem.material.emissiveIntensity = 4; } else this.gem.material.emissiveIntensity = 1.6; }
}

// a sleeping soldier leaves the scene graph: 65 bones x 100+ hidden soldiers is a lot of matrix walking on a school laptop
export const nap = (e, g) => { e.sleep = true; e.root.visible = false; g.scene.remove(e.root); };
export class Mission3 extends Mission2 {
  constructor(game) { super(game); this.capLabel = ''; this.ROUTE = ROUTE3; this.CPS = CPS; this.FACT = FACTORIES3; if (game.map === 3) this.loot = allLootSpots(); }
  buildFactory(f, small = false) { // hall with a doorway toward the route, the core inside
    const g = this.g, y = heightAt(f.x, f.z); const W = small ? 11 : 16, D = small ? 9 : 13, H = small ? 5.5 : 8, t = 0.6; const face = f.team === 'enemy' ? 1 : -1; // doorway faces south (+z) for NK, north for ROK
    const mat = f.team === 'enemy' ? toon(0x6b5e52) : toon(0x5d6670), roofM = toon(0x3e3a36), grp = new THREE.Group();
    const wall = (x, z, sx, sz, h = H) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), mat); m.position.set(f.x + x, y + h / 2 - 0.5, f.z + z); grp.add(m); g.colliders.push(new THREE.Box3().setFromObject(m)); };
    wall(0, -face * D / 2, W, t); wall(-W / 2, 0, t, D); wall(W / 2, 0, t, D); wall(-W / 4 - 1.25, face * D / 2, W / 2 - 2.5, t); wall(W / 4 + 1.25, face * D / 2, W / 2 - 2.5, t);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(5, 2.2, t), mat); lintel.position.set(f.x, y + H - 1.6, f.z + face * D / 2); grp.add(lintel);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(W + 1, 0.5, D + 1), roofM); roof.position.set(f.x, y + H - 0.3, f.z); grp.add(roof);
    const chim = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 9, 8), roofM); chim.position.set(f.x + W / 2 - 2, y + H + 4, f.z - face * 3); grp.add(chim);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.4), new THREE.MeshBasicMaterial({ color: f.team === 'enemy' ? 0xb8282a : 0xf2f2f2, side: THREE.DoubleSide })); flag.position.set(f.x - W / 2 + 1.5, y + H + 2.6, f.z + face * (D / 2 - 0.5)); grp.add(flag);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4, 5), toon(0x999999)); pole.position.set(f.x - W / 2 + 0.3, y + H + 1.5, f.z + face * (D / 2 - 0.5)); grp.add(pole);
    // bake the building into one mesh (flag stays separate) → 2 draw calls instead of ~10
    grp.updateMatrixWorld(true); const parts = []; for (const o of [...grp.children]) if (o.isMesh && o.material.isMeshToonMaterial) { parts.push({ geo: o.geometry, color: o.material.color, m: o.matrixWorld.clone() }); grp.remove(o); }
    const baked = mergeColored(parts); if (baked) grp.add(baked);
    g.scene.add(grp);
    const core = new Core(g, f); if (f.team === 'ally') core.noTankTarget = true; if (small) { core.hp = core.maxHp = 320; }
    return { ...f, grp, core, door: V3(f.x, f.z + face * (D / 2 + 3)), timer: 2 + Math.random() * 3, guards: [] };
  }
  routeFrom(ri, dir, endRi, spread) { // route points with a personal lateral offset
    const pts = []; const off = (Math.random() - 0.5) * 2 * spread;
    for (let i = ri; dir > 0 ? i <= endRi : i >= endRi; i += dir) { const [x, z] = this.ROUTE[i]; const top = this.topRi && this.topRi.includes(i) ? 0.25 : (i === 0 || i === 4) && !this.topRi ? 0.25 : 1; pts.push(V3(x + off * top, z + (Math.random() - 0.5) * 6)); }
    return pts;
  }
  spawn(f, guard = false) {
    const g = this.g; const nk = f.team === 'enemy'; const d = f.door; const x = d.x + (Math.random() - 0.5) * 4, z = d.z + (Math.random() - 0.5) * 2;
    let cfg;
    if (guard) cfg = { hold: true, crouch: false, alertAlways: false, accuracy: 0.9, name: nk ? '북한군 경비병' : undefined };
    else if (nk) { const r = this.routeFrom(f.ri, 1, this.ROUTE.length - 1, this.spread || 22); cfg = { route: r, ri: 0, goal: r[0], alertAlways: true, accuracy: 0.8, runSpeed: 4.2 }; }
    else { const tgt = this.targetFactory(); const end = tgt ? tgt.ri : 0; const r = f.ri > end ? this.routeFrom(f.ri - 1, -1, end, this.spread || 20) : [tgt ? tgt.core.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 16, 0, 10)) : f.door.clone()]; cfg = { route: r, ri: 0, goal: r[0], alertAlways: true, accuracy: this.rokAcc ?? 0.65, damage: this.rokDmg ?? 7, runSpeed: 4.4, noGrenade: true, holdOnArrive: true }; }
    const name = nk ? cfg.name || '북한군 소총수' : `국군 ${ROK_SUR[Math.floor(Math.random() * ROK_SUR.length)]} ${ROK_RANKS[Math.floor(Math.random() * 5)]}`;
    const e = this.unit(nk ? 'nk' : 'rok', x, z, nk ? 0 : Math.PI, { ...cfg, name });
    if (!nk) e.hp = this.rokHp ?? 150;
    if (nk) { g.enemies.push(e); } else g.allies.push(e);
    g.scene.add(e.root); e.sleep = false; this.updateSleep(e, true);
    if (guard) f.guards.push(e);
    return e;
  }
  targetFactory() { let best = null; for (const f of this.factories) if (f.team === 'enemy' && !f.core.dead && (!best || f.ri > best.ri)) best = f; return best; }

  setup() {
    const g = this.g; this.clearAll(); g.allies = [];
    if (this.factories) for (const f of this.factories) { g.scene.remove(f.grp); g.scene.remove(f.core.root); }
    // factory colliders are permanent; rebuild colliders list without stale ones
    g.colliders.length = 0; if (g.chunks) { for (const c of g.chunks.chunks.values()) if (c.props) g.colliders.push(...c.props.boxes); }
    this.factories = FACTORIES3.map(f => this.buildFactory(f));
    // opening garrisons: ROK in their trench, NK in both NK trench lines
    for (const x of [-70, -55, -28, -20, 4, 22, 28, 55, 70]) { const e = this.unit('rok', x, trenchZ3('R', x), Math.PI, { name: `국군 ${ROK_SUR[Math.floor(Math.random() * 16)]} ${ROK_RANKS[Math.floor(Math.random() * 5)]}`, hold: true, crouch: true, alertAlways: true, noGrenade: true, accuracy: 0.6, damage: 7, range: 125 }); e.hp = 160; g.allies.push(e); g.scene.add(e.root); }
    for (const x of [-80, -60, -44, -18, -8, 10, 18, 42, 60, 82]) { const e = this.unit('nk', x, trenchZ3('N1', x), 0, { hold: true, crouch: true, accuracy: 0.85, range: 125, alertAlways: true }); g.enemies.push(e); g.scene.add(e.root); }
    for (const x of [-60, -35, -8, 8, 35, 60]) { const e = this.unit('nk', x, trenchZ3('N2', x), 0, { hold: true, crouch: true, accuracy: 0.85, name: x === -8 ? '북한군 기관총수' : undefined, drop: x === -8 ? 'm249' : undefined }); g.enemies.push(e); g.scene.add(e.root); }
    for (const f of this.factories) if (f.team === 'enemy') for (let i = 0; i < 3; i++) this.spawn(f, true);
    // armour: 10 T-90 in the trench belt, 4 (weaker) ROK Abrams behind the ROK trench
    this.nkTanks = [-46, -36, -26, -16, -6, 6, 16, 26, 36, 46].map((off, i) => { // straight lanes on the valley floor, no trench crossing
      const z0 = 342 + (i % 3) * 5, x0 = corridorX(z0) + off, z1 = 384 + (i % 2) * 4, x1 = corridorX(z1) + off * 0.92;
      const t = makeBattleT90(g, V3(x0, z0), 0, [{ x: x0, z: z0 + 0.5, hold: () => this.t < 8 + i * 2 }, { x: x1, z: z1, hold: () => true }]);
      t.name = `적 전차 T-90 (${i + 1})`; t.hp = t.maxHp = 260; t.vsTank = 0.5; t.vsInf = 0.25; return t;
    });
    this.allyTanks = [-40, -12, 12, 40].map((x, i) => {
      const t = makeBattleAbrams(g, V3(x, 458), Math.PI, [{ x, z: 452, hold: () => true }], `국군 전차 ${i + 1}호`);
      t.drivable = true; t.hp = t.maxHp = 150; t.reload = 7.5; t.vsTank = 0.5; t.shellDmg = 26; return t; // ROK debuff: thinner armour, slower loader
    });
    g.vehicles = [...this.allyTanks, ...this.nkTanks, ...this.factories.map(f => f.core)];
    // loot: weapons in houses / bunkers / wrecks, some ammo crates
    const R = (() => { let s = 99; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();
    const table = [['m4', 24], ['ak', 22], ['ar15', 14], ['m249', 8], ['amr', 8], ['rpg', 9], ['magnum', 3], ['ammo', 12]]; const tot = table.reduce((a, b) => a + b[1], 0);
    this.pickups = [];
    for (const [x, z] of this.loot) { let r = R() * tot, type = 'm4'; for (const [k, w] of table) { if ((r -= w) < 0) { type = k; break; } }
      if (type === 'ammo') this.pickups.push(this.makePickup({ kind: 'ammo', x, z })); else this.spawnDrop({ type, mag: WEAPONS[type].mag, reserve: type === 'rpg' ? 3 : WEAPONS[type].mag * 3 }, new THREE.Vector3(x, 0, z)); }
    for (const [x, z] of [[4, 545], [-6, 548], [10, 470]]) this.pickups.push(this.makePickup({ kind: 'ammo', x, z }));
    this.pool = { nk: [], rok: [], us: [] }; this.capture = 0; this.t = 0; this.sleepT = 0; this.combatT = 0; this.cullT = 0; this.done = false; this.phase = 0;
    this.objText = '북한군 공장 코어 3개를 모두 파괴하라'; g.hud.objective(this.objText, 1, 1); this.lastTxt = '';
    this.makeCheckpoints();
  }
  makeCheckpoints() {
    const g = this.g;
    if (this.cpObjs) for (const o of this.cpObjs) g.scene.remove(o.grp);
    this.cpObjs = this.CPS.map(([x, z, name, far], i) => { // flare beacon: pole + light
      const grp = new THREE.Group(); grp.position.copy(V3(x, z));
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 5), toon(0x888888)); pole.position.y = 1.3; grp.add(pole);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: 0x777777 })); lamp.position.y = 2.7; grp.add(lamp);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: g.fx.glowTex, color: 0x777777, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5 })); glow.scale.setScalar(3); glow.position.y = 2.7; grp.add(glow);
      g.scene.add(grp); return { grp, lamp, glow, name, x, z, far };
    });
    this.cpIndex = -1; this.baseQ = []; this.unlockCp(0, true);
  }

  update(dt) {
    const g = this.g, p = g.player; if (this.done) return;
    this.t += dt;
    this.updatePickups(dt);
    const seeFar = g.scene.fog ? g.scene.fog.far : 200;
    const FP = g.mp && g.mp.isHost ? g.mp.focusPts() : [p.pos]; if ((this.farT = (this.farT || 0) - dt) <= 0) { this.farT = 0.5; for (const v of g.vehicles) v.far = v.kind !== 'core' && !v.driver && !FP.some(q => Math.hypot(q.x - v.pos.x, q.z - v.pos.z) < 260); }
    for (const v of g.vehicles) { v.update(dt, g); if (v.root && v.kind !== 'core') v.root.visible = v.pos.distanceTo(p.pos) < seeFar + 40; }
    this.updateRockets(dt);
    // factories keep producing
    const nNk = g.enemies.filter(e => !e.dead).length, nRok = g.allies.filter(a => !a.dead).length;
    for (const f of this.factories) {
      if (f.core.dead) continue; f.timer -= dt; if (f.timer > 0) continue;
      if (f.team === 'enemy') { f.guards = f.guards.filter(e => !e.dead); f.timer = 6 + Math.random() * 3; if (f.guards.length < 3) this.spawn(f, true); else if (nNk < NK_CAP) this.spawn(f); }
      else { f.timer = (f.small ? 7 : 5) + Math.random() * 2; if (nRok < ROK_CAP) this.spawn(f); }
    }
    // far soldiers sleep (hidden, cheap walking); near ones wake up
    if ((this.sleepT -= dt) <= 0) { this.sleepT = 0.4; for (const e of g.enemies) this.updateSleep(e); for (const a of g.allies) this.updateSleep(a);
      for (const list of [g.enemies, g.allies]) for (const e of list) if (!e.sleep) e.root.visible = e.pos.distanceTo(p.pos) < seeFar + 12; }
    if ((this.combatT -= dt) <= 0) { this.combatT = 1; this.abstractCombat(); }
    // tidy corpses
    if ((this.cullT -= dt) <= 0) { this.cullT = 2; for (const list of [g.enemies, g.allies]) for (let i = list.length - 1; i >= 0; i--) { const e = list[i]; if (e.dead && (e.deadT || 0) > 9 || (e.dead && e.sleep)) { g.scene.remove(e.root); list.splice(i, 1); const pl = this.pool[e.side || (e.team === 'enemy' ? 'nk' : 'rok')]; if (pl && pl.length < 90) pl.push(e); } }
      const lootFar = Math.min(95, seeFar + 15);
      for (const d of this.drops) d.obj.visible = d.obj.position.distanceTo(p.pos) < lootFar; for (const k of this.pickups) if (k.group) k.group.visible = k.group.position.distanceTo(p.pos) < lootFar;
      for (const f of this.factories) f.core.root.visible = f.core.pos.distanceTo(p.pos) < 160;
      this.cpObjs.forEach((o, i) => { o.grp.visible = i === this.cpIndex + 1 || o.grp.position.distanceTo(p.pos) < 140; }); }
    // checkpoints
    { const F = g.mp && g.mp.isHost ? g.mp.focusPts() : p.alive && !p.inJet && !p.aboard ? [p.pos] : []; for (let i = this.cpIndex + 1; i < this.cpObjs.length; i++) { const c = this.cpObjs[i]; if (this.locked && this.locked(i)) break; if (F.some(q => Math.hypot(q.x - c.x, q.z - c.z) < (c.far || this.cpR || 12) && !(q.y < heightAt(q.x, q.z) - 5))) { this.unlockCp(i); break; } } }
    this.buildBases(FP);
    for (const o of this.cpObjs) o.glow.scale.setScalar(3 + Math.sin(this.t * 4) * 0.4);
    // NK soldiers that reach the ROK factory sabotage its core
    for (const f of this.factories) { if (f.team !== 'ally' || f.core.dead || this.baseSafe) continue; const c = f.core;
      for (const e of g.enemies) if (!e.dead && !e.sleep && e.pos.distanceTo(c.pos) < 12) c.damage(5 * dt, g); }
    const nkTotal = this.factories.filter(f => f.team === 'enemy').length; const left = this.factories.filter(f => f.team === 'enemy' && !f.core.dead).length;
    this.status(left, nkTotal, nRok, nNk);
  }
  status(left, total, rok, nk) { const txt = `남은 코어 ${left}/${total} · 아군 ${rok} · 적 ${nk}`; if (txt !== this.lastTxt) { this.lastTxt = txt; this.g.hud.text(this.g.hud.el.objText, this.objText + '  (' + txt + ')'); } }
  updateSleep(e, force) {
    const F = this.g.mp && this.g.mp.isHost ? this.g.mp.focusPts() : [this.g.player.pos]; let d = 1e9; for (const p of F) d = Math.min(d, Math.hypot(e.pos.x - p.x, e.pos.z - p.z));
    if (!e.sleep && d > SLEEP_FAR) { nap(e, this.g); }
    else if ((e.sleep || force) && d < WAKE_NEAR) { if (!force && d > 30 && e.rise && !e.dead) e.rise(1.4); e.sleep = false; e.root.visible = true; if (!e.root.parent) this.g.scene.add(e.root); e.pos.y = groundAt(e.pos.x, e.pos.z, e.pos.y); if (e.cfg.goal && !e.cfg.hold && !e.dead) e.setState('advance', this.g); }
    else if (force && d >= WAKE_NEAR) { nap(e, this.g); }
  }
  sleepStep(e, dt) { // cheap march along the route while out of sight
    if (e.dead || e.held) return; const goal = e.cfg.goal; if (!goal || e.cfg.hold) return;
    const dx = goal.x - e.pos.x, dz = goal.z - e.pos.z, d = Math.hypot(dx, dz); const s = (e.cfg.runSpeed || 4) * 0.85 * dt;
    if (d < 2) { if (!e.nextRoute()) { e.cfg.goal = null; if (e.cfg.holdOnArrive) e.cfg.hold = true; } return; }
    e.pos.x += dx / d * s; e.pos.z += dz / d * s; e.pos.y = groundAt(e.pos.x, e.pos.z, e.pos.y); e.yaw = Math.atan2(dx, dz); e.root.position.copy(e.pos);
  }
  abstractCombat() { // sleeping soldiers that meet fight it out with dice
    const g = this.g; const nk = g.enemies.filter(e => !e.dead), rok = g.allies.filter(a => !a.dead);
    for (const e of nk) { if (!e.sleep || e.held) continue; for (const a of rok) { if (!a.sleep && !e.sleep) continue; if (Math.abs(a.pos.x - e.pos.x) > 30 || Math.abs(a.pos.z - e.pos.z) > 30 || Math.abs(a.pos.y - e.pos.y) > 7) continue;   /* not through the floors of a station */
      if (Math.random() < 0.16) { (Math.random() < (this.rokLose ?? 0.55) ? a : e).damage(999, a.pos, g); } break; } }
  }
  onCoreDestroyed(core, byPlayer) {
    const g = this.g; const f = this.factories.find(f => f.core === core);
    if (core.team === 'enemy') {
      const left = this.factories.filter(f => f.team === 'enemy' && !f.core.dead).length;
      g.hud.banner(`${f.name} 코어 파괴!`, left ? `더 이상 병사가 나오지 않는다 — 남은 코어 ${left}개` : '모든 북한군 공장 정지!'); sfx.objective();
      if (byPlayer) g.player.kills++;
      // ROK troops that were heading here retarget the next factory
      const tgt = this.targetFactory();
      if (tgt) { for (const a of g.allies) if (!a.dead && a.cfg.route) { const r = this.routeFrom(Math.max(tgt.ri, Math.min(this.ROUTE.length - 1, this.nearestRi(a.pos))), -1, tgt.ri, this.spread || 20); a.cfg.route = r; a.cfg.ri = 0; a.cfg.goal = r[0]; a.cfg.hold = false; } }
      else if (left === 0) { this.done = true; this.won = true; g.later(() => g.end(true), 2500); }
    } else if (f && f.small) { g.hud.banner(`${f.name} 파괴됨!`, '이곳에서는 더 이상 국군이 나오지 않는다'); }
    else { g.hud.banner('국군 기지 코어 파괴됨', '기지가 함락되었다…'); this.done = true; g.later(() => g.end(false), 2500); }
  }
  nearestRi(pos) { let bi = 0, bd = 1e9; this.ROUTE.forEach(([x, z], i) => { const d = Math.hypot(pos.x - x, pos.z - z); if (d < bd) { bd = d; bi = i; } }); return bi; }

  marker() { const p = this.g.player.pos; const f = this.factories.filter(f => f.team === 'enemy' && !f.core.dead).sort((a, b) => a.core.pos.distanceTo(p) - b.core.pos.distanceTo(p))[0]; return f ? f.core.center().add(new THREE.Vector3(0, 6, 0)) : null; }
  boss() { const p = this.g.player.pos; const c = this.factories.find(f => f.team === 'enemy' && !f.core.dead && f.core.pos.distanceTo(p) < 60); if (c) return c.core;
    return this.nkTanks.filter(t => !t.dead && t.pos.distanceTo(p) < 70).sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p))[0] || null; }
  capActive() { return false; }
  tankAiming() { return this.nkTanks.some(t => !t.dead && t.aiming); }
  checkpoint() {}
  unlockCp(i, silent = false) {
    if (i <= this.cpIndex) return; this.cpIndex = i; const c = this.cpObjs[i]; const y = heightAt(c.x, c.z);
    this.cp = { pos: new THREE.Vector3(c.x, y, c.z), y, yaw: 0, phase: 0 };
    this.cpObjs.forEach((o, k) => { const col = k === i ? 0x40ff60 : k < i ? 0x2f7a3a : 0x777777; o.lamp.material.color.set(col); o.glow.material.color.set(col); o.glow.material.opacity = k === i ? 0.9 : 0.5; });
    if (!silent) { this.g.hud.toast(`체크포인트 확보: ${c.name} (${i + 1}/${this.CPS.length})${this.noBases ? '' : ' — 국군 전진기지 건설'}`); sfx.objective(); }
    if (i > 0 && !c.base && !this.noBases && !(this.noBaseAt || []).includes(i)) { c.base = true; this.baseQ.push(c); }
  }
  // a forward ROK factory right behind each checkpoint. It is only put up once nobody stands there (it used to appear around the player)
  buildBases(pts) {
    const c = this.baseQ[0]; if (!c) return; const fz = c.z + 10, fx = c.x; if (pts.some(p => Math.hypot(p.x - fx, p.z - fz) < 13)) return; this.baseQ.shift();
    const f = this.buildFactory({ team: 'ally', x: fx, z: fz, name: `국군 전진기지 (${c.name})`, ri: this.nearestRi(new THREE.Vector3(fx, 0, fz)) }, true);
    f.small = true; f.timer = 1.5; this.factories.push(f); this.g.vehicles.push(f.core); c.base = f; if (this.onNewFactory) this.onNewFactory(f); if (this.g.chunks) this.g.chunks.dirty = true;
  }
  respawn() { // back to the ROK base
    const g = this.g, p = g.player; if (p.inVehicle) p.exitVehicle(false);
    Object.assign(p, { hp: 100, alive: true, reloading: 0, vy: 0, airborne: false }); p.pos.copy(this.cp.pos); p.y = this.cp.y; p.yaw = 0; p.pitch = 0; p.vel.set(0, 0, 0); p.vm.play('Idle', { fade: 0 });
    p.loadCur(); p.rearm(); p.protectT = 4; p.rpgReload = 0; p.switchT = 0.3; g.hud.banner(`재투입: ${this.cpObjs[this.cpIndex].name}`, '무기는 그대로 · 4초간 보호');
    if (g.chunks) { g.chunks.update(p.pos.x, p.pos.z, true); g.chunks.dirty = true; }
    // clear enemies camping right on top of the checkpoint
    for (const e of g.enemies) if (!e.dead && !e.blk && e.pos.distanceTo(p.pos) < 14) e.damage(999, e.pos, g);
    for (const e of g.enemies) this.updateSleep(e); for (const a of g.allies) this.updateSleep(a);
  }
}
