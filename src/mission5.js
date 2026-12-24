// Mission 5 "캠프 페이지 탈출": NK troops pour out of tunnels in the hills; get from the ops building to the helipad,
// hold it until the helicopter lands, then board. Built on the Seoul mission (route, checkpoints, multiplayer client mode).
import * as THREE from 'three';
import { Mission4 } from './mission4.js';
import { heightAt } from './world.js';
import { WEAPONS } from './player.js';
import { toon } from './assets.js';
import { sfx, setJet } from './audio.js';
import { ROUTE5, CPS5, TUNNELS5, HELIPAD } from './world5.js';

const V3 = (x, z, y) => new THREE.Vector3(x, y ?? heightAt(x, z), z);
const HOLD = 45, BOARD = 20;   // seconds to hold the helipad, seconds the helicopter waits (multiplayer)
const ROK_SUR = ['김', '이', '박', '최', '정', '강', '조', '윤', '장', '임'], ROK_RANKS = ['이병', '일병', '상병', '병장', '하사', '중사'];

function makeHeli() {
  const g = new THREE.Group(), body = toon(0x3f4a34), dark = toon(0x1e221c), glass = toon(0x22303c);
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o; };
  add(new THREE.BoxGeometry(2.4, 2.1, 7.4), body, 0, 1.9, 0); add(new THREE.BoxGeometry(2.0, 1.4, 1.8), glass, 0, 2.2, -4.2); add(new THREE.BoxGeometry(1.6, 1.0, 1.0), body, 0, 1.6, -5.1);
  add(new THREE.BoxGeometry(0.7, 0.7, 7.6), body, 0, 2.5, 7.0); add(new THREE.BoxGeometry(0.15, 2.0, 1.4), body, 0, 3.4, 10.6); add(new THREE.BoxGeometry(2.6, 0.12, 0.9), body, 0, 2.6, 10.2);
  add(new THREE.BoxGeometry(1.6, 0.6, 2.8), dark, 0, 3.2, -0.6);   // engines
  for (const x of [-1.3, 1.3]) { add(new THREE.BoxGeometry(0.12, 0.12, 6), dark, x, 0.15, -0.4); for (const z of [-1.8, 1.2]) add(new THREE.BoxGeometry(0.1, 0.8, 0.1), dark, x, 0.55, z); }
  add(new THREE.BoxGeometry(0.06, 1.3, 1.6), dark, 1.22, 1.8, -0.2);   // open door frame
  const rotor = new THREE.Group(); rotor.position.set(0, 3.7, -0.4); for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 15), dark); b.rotation.y = k * Math.PI / 4 * 2; rotor.add(b); } g.add(rotor);
  const tail = new THREE.Group(); tail.position.set(0.2, 3.4, 10.7); for (let k = 0; k < 2; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.6, 0.22), dark); b.rotation.x = k * Math.PI / 2; tail.add(b); } g.add(tail);
  const mark = new THREE.Mesh(new THREE.CircleGeometry(0.5, 16), new THREE.MeshBasicMaterial({ color: 0xf2f2f2 })); mark.position.set(1.21, 2.4, 1.6); mark.rotation.y = Math.PI / 2; g.add(mark);
  g.userData.rotor = rotor; g.userData.tail = tail; return g;
}

export class Mission5 extends Mission4 {
  constructor(game) {
    super(game); this.ROUTE = ROUTE5; this.CPS = CPS5; this.topRi = null; this.spread = 10; this.loot = null;
    this.FACT = [...TUNNELS5.map((t, i) => ({ team: 'enemy', x: t.x, z: t.z, ri: t.ri, name: `북한군 땅굴 입구 ${i + 1}` })), { team: 'ally', x: -200, z: 44, ri: ROUTE5.length - 1, name: '군사작전 수행 건물' }];
  }
  insideBuilding(x, z) { return this.g.colliders.some(b => b.max.y > 1.5 && x > b.min.x - 1 && x < b.max.x + 1 && z > b.min.z - 1 && z < b.max.z + 1); }
  // tunnels and bases are spawn points only (a light stand-in "core" keeps the shared mission code happy)
  buildFactory(f) {
    const door = f.team === 'enemy' ? V3(f.x, f.z + 5) : V3(f.x + 3, f.z);
    const core = { kind: 'core', team: f.team, name: f.name, pos: V3(f.x, f.z), yaw: 0, turretYaw: 0, hp: 1, maxHp: 1, dead: false, active: true, root: new THREE.Object3D(), noTankTarget: true, box: new THREE.Box3(new THREE.Vector3(f.x - 0.1, -500, f.z - 0.1), new THREE.Vector3(f.x + 0.1, -499.8, f.z + 0.1)), update() {}, damage() { return false; }, center() { return this.pos.clone().setY(this.pos.y + 2); } };
    return { ...f, core, door, timer: f.team === 'ally' ? Infinity : 2 + Math.random() * 4, guards: [] };   // no ROK reinforcements: you escape alone
  }
  boss() { return null; }
  unlockCp(i, silent) { super.unlockCp(i, silent); if (this.factories) for (const f of this.factories) if (f.team === 'ally') f.timer = Infinity; }   // forward bases stay empty
  marker() { if (this.heliObj && this.phase >= 2) return this.heliObj.position.clone().setY(this.heliObj.position.y + 4); const c = this.cpObjs && this.cpObjs[this.cpIndex + 1]; return c ? V3(c.x, c.z).setY(heightAt(c.x, c.z) + 4) : V3(HELIPAD.x, HELIPAD.z); }
  setup() {
    const g = this.g; this.clearAll(); g.allies = [];
    if (this.heliObj) { g.scene.remove(this.heliObj); this.heliObj = null; }
    g.colliders.length = 0; g.colliders.push(...(g.campBoxes || []));
    this.factories = this.FACT.map(f => this.buildFactory(f));
    g.vehicles = this.factories.map(f => f.core); this.nkTanks = []; this.allyTanks = []; this.jeeps = [];
    // ROK soldiers still holding the road while the base evacuates
    [[-196, 28], [-196, 4], [-190, -90], [-150, -92], [-104, -88], [-44, -90], [24, -88], [96, -92], [160, -96], [222, -108], [264, -112]].forEach(([x, z], i) => {
      const e = this.unit('rok', x, z, Math.PI, { name: `국군 ${ROK_SUR[i % 10]} ${ROK_RANKS[i % 6]}`, hold: true, alertAlways: true, noGrenade: true, accuracy: 0.45, damage: 5 }); e.hp = 35; g.allies.push(e); g.scene.add(e.root); });
    // your squad: five ROK special forces who stay around you, a bit better than the NK
    this.squad = []; const SF = ['김 중사', '이 하사', '박 상사', '최 중사', '정 하사'];
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, off = { x: Math.cos(a) * 5.5, z: Math.sin(a) * 5.5 };
      const who = () => { const mp = g.mp; if (mp && mp.isHost) { const av = [...mp.avatars.values()].filter(v => v.alive !== false); if (av.length) return av[i % av.length]; } return g.player; };
      const e = this.unit('rok', -203 + off.x * 0.5, 44 + off.z * 0.5, 0, { name: `특전사 ${SF[i]}`, follow: true, followOff: off, orbit: true, followWho: who, alertAlways: true, accuracy: 0.92, damage: 11, runSpeed: 5.4, coverTime: 0.8 });
      e.hp = e.maxHp = 260; e.squadMate = true; g.allies.push(e); g.scene.add(e.root); this.squad.push(e); }
    this.pool = { nk: [], rok: [], us: [] };
    for (const f of this.factories) if (f.team === 'enemy') for (let i = 0; i < 6; i++) this.spawn(f);
    this.ambushT = 4; this.rokFallT = 6;
    this.cpRi = this.CPS.map(([x, z]) => this.nearestRi({ x, z }));
    // supplies scattered along the road
    if (!this.loot) this.loot = this.lootSpots();
    const R = (() => { let s = 17; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();
    const table = [['m4', 30], ['ar15', 5], ['k13', 8], ['amr', 6], ['rpg', 9], ['magnum', 3], ['ammo', 24]], tot = table.reduce((a, b) => a + b[1], 0);
    this.pickups = [];
    for (const [x, z] of this.loot) { let r = R() * tot, type = 'm4'; for (const [k, w] of table) { if ((r -= w) < 0) { type = k; break; } }
      if (type === 'ammo') this.pickups.push(this.makePickup({ kind: 'ammo', x, z })); else this.spawnDrop({ type, mag: WEAPONS[type].mag, reserve: type === 'rpg' ? 3 : WEAPONS[type].mag * 3 }, new THREE.Vector3(x, 0, z)); }
    this.pickups.push(this.makePickup({ kind: 'ammo', x: -199, z: 38 }));
    this.capture = 0; this.t = 0; this.sleepT = 0; this.combatT = 0; this.cullT = 0; this.done = false; this.won = false; this.phase = 0; this.heliT = 0; this.waveT = 25;
    this.objText = '캠프 페이지 탈출: A 격납고 옆 골목 → 활주로 도로 → 헬기 활주로까지 이동하라'; g.hud.objective(this.objText, 1, 1); this.lastTxt = '';
    this.makeCheckpoints();
    const p = g.player; p.pos.set(-203, 0, 44); p.y = p.pos.y = heightAt(-203, 44); p.yaw = 0; p.pitch = 0;
    p.inv.fill(null); p.inv[0] = { type: 'm4', mag: 30, reserve: 150 }; p.inv[1] = { type: 'magnum', mag: 6, reserve: 24 }; p.grenades = 2; p.cur = 0; p.loadCur();
    g.hud.banner('북한군 기습! 강원도 양구 · 캠프 페이지', '부대는 무너졌다 — 특전사 5명과 함께 헬기 활주로로 탈출하라 · V: 방패');
  }
  metaExtra() { return { hp: this.phase, ht: Math.round(this.heliT) }; }
  applyExtra(m) { if (m.hp !== undefined && m.hp !== this.phase) this.setPhase(m.hp); if (m.ht !== undefined) this.heliT = m.ht; }
  setPhase(ph) {
    const g = this.g; this.phase = ph;
    if (ph === 1) { this.heliT = HOLD; g.hud.banner('헬기 활주로 도착!', `헬기 도착까지 ${HOLD}초 — 헬기장을 지켜라!`); sfx.objective(); }
    if (ph === 2) { this.heliT = BOARD; g.hud.banner('헬기 착륙!', g.mp ? `헬기 문 앞으로! ${BOARD}초 뒤 이륙` : '헬기 옆으로 가서 Z (가까이 가면 자동 탑승)'); sfx.objective(); }
    if (ph === 3) { g.hud.banner('탈출 성공', '헬기가 이륙합니다 — 2분대는 인천으로, 1분대는 서울로'); }
  }
  heliPos(t) { // approach path: from the south-west, high, sliding down onto the pad over the last 14 s
    const k = Math.max(0, Math.min(1, t / 14)); const x = HELIPAD.x - 260 * k, z = HELIPAD.z + 200 * k, y = heightAt(HELIPAD.x, HELIPAD.z) + 0.05 + 70 * k * k;
    return new THREE.Vector3(x, y, z);
  }
  update(dt) {
    super.update(dt);
    const g = this.g, mp = g.mp, host = !mp || mp.isHost;
    // human-wave rhythm: every 40-60 s each tunnel throws out a burst
    if (host && !this.done && (this.waveT -= dt) <= 0) { this.waveT = 40 + Math.random() * 20; let n = 0; for (const f of this.factories) if (f.team === 'enemy' && g.enemies.filter(e => !e.dead).length < 44) for (let i = 0; i < 5; i++) { this.spawn(f); n++; }
      if (n) g.hud.toast('땅굴에서 북한군이 쏟아져 나온다!'); }
    // ambushes: NK pop out from behind buildings, ditches and the treeline all around whoever is running
    if (host && !this.done && (this.ambushT -= dt) <= 0) {
      const alive = g.enemies.filter(e => !e.dead).length; this.ambushT = 5 + Math.random() * 4;
      if (alive < 44) { const F = mp ? mp.focusPts() : [g.player.pos]; const c = F[(Math.random() * F.length) | 0]; if (c) this.ambush(c, 3 + ((Math.random() * 3) | 0)); }
    }
    // the base is falling: the last ROK soldiers go down one by one
    if (host && !this.done && (this.rokFallT -= dt) <= 0) { this.rokFallT = 7 + Math.random() * 6; const a = g.allies.filter(a => !a.dead && !a.sleep && !a.squadMate); if (a.length > 0) { const v = a[(Math.random() * a.length) | 0]; v.damage(999, v.pos, g); } }
    if (host && this.phase === 0 && this.cpIndex >= this.CPS.length - 1) this.setPhase(1);
    if (this.phase >= 1 && this.phase < 4) {
      this.heliT -= dt;   // clients run the clock locally between host updates
      if (this.phase === 1 && this.heliT < 14 && !this.heliObj) { this.heliObj = makeHeli(); g.scene.add(this.heliObj); }
      if (this.heliObj) { const ud = this.heliObj.userData; ud.rotor.rotation.y += dt * 24; ud.tail.rotation.x += dt * 30;
        if (this.phase === 1) { this.heliObj.position.copy(this.heliPos(Math.max(0, this.heliT))); this.heliObj.rotation.y = Math.atan2(-260, 200) + Math.PI; }
        if (this.phase === 3) { this.heliObj.position.y += dt * (4 + (this.liftT = (this.liftT || 0) + dt) * 6); this.heliObj.rotation.x = -0.12; }
        const d = this.heliObj.position.distanceTo(g.player.pos); setJet(Math.max(0, 0.6 - d / 260), 0.35); }
      if (host && this.phase === 1 && this.heliT <= 0) this.setPhase(2);
      if (host && this.phase === 2 && this.heliObj) {
        const F = mp ? mp.focusPts() : [g.player.pos], hp = this.heliObj.position;
        if (mp) { if (this.heliT <= 0 || (F.length && F.every(q => q.distanceTo(hp) < 12))) this.extract(); }
        else if (F[0].distanceTo(hp) < 14 && (this.zPressed() || F[0].distanceTo(hp) < 5)) this.extract();
      }
      const sq = (this.squad || []).filter(e => !e.dead).length; const txt0 = this.phase === 1 ? `헬기 도착까지 ${Math.max(0, Math.ceil(this.heliT))}초 — 헬기장을 지켜라!` : this.phase === 2 ? (mp ? `헬기 탑승! 이륙까지 ${Math.max(0, Math.ceil(this.heliT))}초` : '헬기 옆에서 Z — 탑승') : '탈출 성공!'; const txt = `${txt0}  (특전사 ${sq}/5)`;
      if (g.hud.el.objText.textContent !== txt) g.hud.el.objText.textContent = txt;
    } else if (this.phase === 0) { const t2 = `${this.objText}  (특전사 ${(this.squad || []).filter(e => !e.dead).length}/5 · 적 ${g.enemies.filter(e => !e.dead).length})`; if (g.hud.el.objText.textContent !== t2) g.hud.el.objText.textContent = t2; }
  }
  ambush(c, n) {
    const g = this.g; let made = 0;
    for (let t = 0; t < 14 && made < n; t++) {
      const a = Math.random() * Math.PI * 2, d = 32 + Math.random() * 34, x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d;
      if (Math.abs(x) > 340 || z < -330 || z > 95 || this.insideBuilding(x, z)) continue;
      const pos = new THREE.Vector3(x, heightAt(x, z) + 1.5, z), eye = c.clone().setY(c.y + 1.5);
      if (t < 10 && g.los(eye, pos)) continue;   // prefer spots the player can't see: around corners, behind hangars
      const e = this.unit('nk', x, z, Math.atan2(c.x - x, c.z - z), { name: '북한군 기습조', goal: c.clone(), alertAlways: true, accuracy: 0.65, runSpeed: 4.6 });
      g.enemies.push(e); g.scene.add(e.root); e.sleep = false; this.updateSleep(e, true); made++;
    }
  }
  zPressed() { const g = this.g; return !!(g.lastInp && g.lastInp.interact); }
  extract() {
    const g = this.g; if (this.phase >= 3) return; this.setPhase(3); this.done = true; this.won = true; const p = g.player; p.protectT = 1e9;
    for (const e of g.enemies) e.cfg && (e.cfg.alertAlways = false);
    setTimeout(() => { setJet(0); g.end(true); }, 4500);
  }
}
