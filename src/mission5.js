// Mission 5 "캠프 페이지 탈출": NK troops pour out of tunnels in the hills; get from the ops building to the helipad,
// hold it until the helicopter lands, then board. Built on the Seoul mission (route, checkpoints, multiplayer client mode).
import * as THREE from 'three';
import { Mission3 } from './mission3.js';
import { Mission4 } from './mission4.js';
import { heightAt } from './world.js';
import { WEAPONS } from './player.js';
import { sfx } from './audio.js';
import { Soldier } from './enemy.js';
import { makeHeli, spinHeli, Heli } from './heli.js';
import { addBuddy } from './miller.js';
import { RouteGuide } from './mission4.js';
import { Fun5, Mortars5 } from './fun5.js';
import { ROUTE5, CPS5, TUNNELS5, HELIPAD } from './world5.js';

const V3 = (x, z, y) => new THREE.Vector3(x, y ?? heightAt(x, z), z);
const HOLD = 45, BOARD = 20, LINE = 100, WAVE = 30, GAP = 20, FLOOD = 60;   // seconds to hold the helipad, seconds the helicopter waits (multiplayer), seconds on the firing line
const ROK_SUR = ['김', '이', '박', '최', '정', '강', '조', '윤', '장', '임'], ROK_RANKS = ['이병', '일병', '상병', '병장', '하사', '중사'];

export class Mission5 extends Mission4 {
  constructor(game) {
    super(game); this.ROUTE = ROUTE5; this.CPS = CPS5; this.topRi = null; this.spread = 10; this.loot = null; this.noBases = true; this.spreadBuddies = true; this.fullNear = 14; Soldier.thrift = game.q.enemyDetail === 'hi' ? 1.5 : 3;
    this.FACT = [...TUNNELS5.map((t, i) => ({ team: 'enemy', x: t.x, z: t.z, ri: t.ri, name: `북한군 땅굴 입구 ${i + 1}` })), { team: 'ally', x: 21, z: -90, ri: ROUTE5.length - 1, name: '사격선' }];
  }
  insideBuilding(x, z) { return this.g.colliders.some(b => b.max.y > 1.5 && x > b.min.x - 1 && x < b.max.x + 1 && z > b.min.z - 1 && z < b.max.z + 1); }
  // tunnels and bases are spawn points only (a light stand-in "core" keeps the shared mission code happy)
  buildFactory(f) {
    const door = f.team === 'enemy' ? V3(f.x, f.z + 5) : V3(f.x + 3, f.z);
    const core = { kind: 'core', team: f.team, name: f.name, pos: V3(f.x, f.z), yaw: 0, turretYaw: 0, hp: 1, maxHp: 1, dead: false, active: true, root: new THREE.Object3D(), noTankTarget: true, box: new THREE.Box3(new THREE.Vector3(f.x - 0.1, -500, f.z - 0.1), new THREE.Vector3(f.x + 0.1, -499.8, f.z + 0.1)), update() {}, damage() { return false; }, center() { return this.pos.clone().setY(this.pos.y + 2); } };
    return { ...f, core, door, timer: f.team === 'ally' ? Infinity : 2 + Math.random() * 4, guards: [] };   // no ROK reinforcements: you escape alone
  }
  get playerDmg() { return this.hold > 0 || this.cpIndex < 1 ? 0.35 : 0.48; }   // the moment the line breaks is the worst place of the map: no sudden jump there
  boss() { return null; }
  enemyLeft() { return this.g.enemies.filter(e => !e.dead).length; }
  status() {}   // Camp Page writes its own objective line
  assaultUpdate() {}
  dueCore() { return null; }   // the tunnels are where the NK come from, not something to walk to
  planGuide(pos) { if (this.hold > 0) { this.guide.pts = []; this.guide.deep = false; return; }   // on the line there is nowhere to go yet
    // checkpoints, then the helipad / the helicopter itself
    const G = this.guide, H = this.heliObj && this.phase >= 2 ? this.heliObj.position : HELIPAD, last = this.cpIndex + 1 >= this.cpRi.length;
    if (last && Math.hypot(pos.x - H.x, pos.z - H.z) < 60) { G.pts = [[pos.x, pos.z], [H.x, H.z]]; G.deep = false; return; }
    G.plan(pos, last ? this.cpRi[this.cpRi.length - 1] : this.frontRi()); if (last) G.pts.push([H.x, H.z]); else if (this.cpIndex + 2 >= this.cpRi.length) { const c = this.cpObjs[this.cpIndex + 1]; if (Math.hypot(pos.x - c.x, pos.z - c.z) < 40) G.pts = [[pos.x, pos.z]]; G.pts.push([c.x, c.z]); }   /* the arrows used to end 16 m short of the last checkpoint: whoever followed them never got the helicopter */
  }
  marker() { if (this.hold > 0) return null; if (this.heliObj && this.phase >= 2) return this.heliObj.position.clone().setY(this.heliObj.position.y + 4); const c = this.cpObjs && this.cpObjs[this.cpIndex + 1]; return c ? V3(c.x, c.z).setY(heightAt(c.x, c.z) + 4) : V3(HELIPAD.x, HELIPAD.z); }
  setup() {
    const g = this.g; this.clearAll(); g.allies = [];
    if (this.heliObj) { g.scene.remove(this.heliObj); this.heliObj = null; } this.liftT = 0; this.fly = null; if (this.pilotH) { this.pilotH.root.visible = false; this.pilotH.pilot = null; } g.heli = null; g.player.inJet = null;
    g.colliders.length = 0; g.colliders.push(...(g.campBoxes || []));
    this.factories = this.FACT.map(f => this.buildFactory(f));
    g.vehicles = this.factories.map(f => f.core); this.nkTanks = []; this.allyTanks = []; this.jeeps = [];
    // ROK soldiers still holding the road while the base evacuates
[[-13, -105.4], [-4, -105.2], [4, -105.4], [11.5, -104.6], [32, -104.8], [39, -105.4], [47, -105.2], [56, -106], [96, -92], [160, -96], [222, -108], [264, -112]].forEach(([x, z], i) => {
      const e = this.unit('rok', x, z, Math.PI, { name: `국군 ${ROK_SUR[i % 10]} ${ROK_RANKS[i % 6]}`, hold: true, alertAlways: true, noGrenade: true, accuracy: 0.45, damage: 5 }); e.hp = 35; g.allies.push(e); g.scene.add(e.root); });
    // your squad: the five from the film, each with his own health; whoever goes down is back after 8 seconds
    this.makeSquad(0, 0);
    this.pool = { nk: [], rok: [], us: [] };
    for (const f of this.factories) if (f.team === 'enemy') { f.timer = 50 + Math.random() * 15; }
    this.ambushT = 4; this.rokFallT = 6; this.shellReset();
    this.cpRi = this.CPS.map(([x, z]) => this.nearestRi({ x, z }));
    // low-poly mortars: three North Korean ones behind the fence, two of ours on the firing line and one at the helipad
    if (!this.mortars) this.mortars = new Mortars5(g); if (!this.fun) this.fun = new Fun5(g); else this.fun.reset(); this.mortars.clear(); for (const [x, z] of [[-24, -179], [30, -184], [74, -178]]) this.mortars.add('nk', x, z, 0); for (const [x, z] of [[18.4, -99.6], [33.6, -100.2], [HELIPAD.x - 22, HELIPAD.z + 14]]) this.mortars.add('rok', x, z, Math.PI);
    // supplies scattered along the road
    if (!this.loot) this.loot = this.lootSpots();
    const R = (() => { let s = 17; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();
    const table = [['m4', 30], ['ar15', 5], ['k13', 8], ['amr', 6], ['rpg', 9], ['magnum', 3], ['ammo', 24]], tot = table.reduce((a, b) => a + b[1], 0);
    this.pickups = [];
    for (const [x, z] of this.loot) { let r = R() * tot, type = 'm4'; for (const [k, w] of table) { if ((r -= w) < 0) { type = k; break; } }
      if (type === 'ammo') this.pickups.push(this.makePickup({ kind: 'ammo', x, z })); else this.spawnDrop({ type, mag: WEAPONS[type].mag, reserve: type === 'rpg' ? 3 : WEAPONS[type].mag * 3 }, new THREE.Vector3(x, 0, z)); }
    this.hideInf(); for (const x of [17.6, 27.4]) this.pickups.push(this.makePickup({ kind: 'ammo', x, z: -102.4 }));
    this.capture = 0; this.t = 0; this.sleepT = 0; this.combatT = 0; this.cullT = 0; this.done = false; this.won = false; this.phase = 0; this.heliT = 0; this.wv = null; this.hold = LINE; this.retreat = false; this.horde2 = this.horde3 = false; if (!(g.mp && g.mp.isClient)) this.horde(96);
    this.objText = '사격선을 사수하라'; if (!this.guide) this.guide = new RouteGuide(g.scene, this.ROUTE); g.hud.objective(this.objText, 1, 1); this.lastTxt = '';
    this.makeCheckpoints();
    const p = g.player; { const x = g.mp ? 21.6 + (Math.random() - 0.5) * 24 : 21.6, z = g.mp ? -103.6 + Math.random() * 4 : -104.4; p.pos.set(x, 0, z); p.y = p.pos.y = heightAt(x, z); } p.yaw = 0; p.pitch = 0;
    p.inv.fill(null); p.inv[0] = { type: 'm4', mag: 30, reserve: 150 }; p.inv[1] = { type: 'magnum', mag: 6, reserve: 24 }; p.grenades = 2; p.cur = 0; p.loadCur();
  }
  // the last picture of the film goes on here: a shell lands in front of you, everything is white, and the horde is already over the fence
  blast() {
    const g = this.g, p = g.player; if (!g.whiteEl) { const w = g.whiteEl = document.createElement('div'); w.style.cssText = 'position:fixed;inset:0;background:#fffaf0;pointer-events:none;z-index:4'; document.body.appendChild(w); } g.whiteEl.style.display = 'block'; g.whiteEl.style.opacity = 1;
    g.daze = 2.9; p.protectT = Math.max(p.protectT || 0, 4.2); g.shake = 1; sfx.boom(3); this.boomQ = [[0.9, -9, -128], [1.5, 47, -121], [1.65, 34, -140], [2.7, 4, -137], [4.1, 60, -132], [4.25, 15, -146]];
    for (const [x, z] of [[21, -112.5], [25, -114]]) g.fx.explosion(V3(x, z)); g.fx.addDynamicSmoke(V3(24, -113).setY(0.4)); g.fx.addDynamicSmoke(V3(5, -126).setY(0.4)); this.sayLine = 3;
  }
  // a hundred men running down from the hills, over the fence, straight at the firing line
  horde(n, far = 0) {
    const g = this.g, rnd = (a, b) => a + Math.random() * (b - a); for (let i = 0; i < n; i++) { const row = Math.floor(i / 14), x = 22 + rnd(-68, 68), z = -158 - far - row * 20 - rnd(0, 18), k = rnd(-1, 1), r = [V3(22 + (x - 22) * 0.6, -138), V3(22 + k * 30, -rnd(118, 131)), ...(Math.random() < 0.38 ? [V3(22 + k * 15, -107.6)] : [])].filter(q => q.z > z + 4);
      const e = this.unit('nk', x, z, 0, { name: '북한군 돌격병', route: r, ri: 0, goal: r[0], alertAlways: true, accuracy: 0.32, damage: 6, runSpeed: rnd(4.2, 5.2) }); e.hp = 70; e.wave = true; g.enemies.push(e); g.scene.add(e.root); e.sleep = false; this.updateSleep(e, true); }
  }
  // the horde stays in sight all the way down the hill
  updateSleep(e, force) { if (!e.wave || e.dead) return super.updateSleep(e, force); const F = this.g.mp && this.g.mp.isHost ? this.g.mp.focusPts() : [this.g.player.pos]; let d = F.length ? 1e9 : 60; for (const p of F) d = Math.min(d, Math.hypot(e.pos.x - p.x, e.pos.z - p.z));
    if (d < 330) { if (e.sleep || force) { e.sleep = false; e.root.visible = true; if (!e.root.parent) this.g.scene.add(e.root); if (e.cfg.goal) e.setState('advance', this.g); } } else if (!e.sleep || force) super.updateSleep(e, true); }
  fallBack() { // the line breaks: a storm of shells, and Cole orders everybody to the helicopter
    const g = this.g; if (this.hold <= 0) return; this.hold = 0; this.retreat = true; for (const e of this.squad || []) if (e.cfg) e.cfg.post = null; this.boomQ = [[0.1, 8, -112], [0.35, 40, -114], [0.5, -14, -110], [1.4, 30, -119], [1.55, 12, -121], [2.6, -2, -106], [3.4, 46, -112], [3.5, 20, -116]];
    g.hud.banner('방어선이 무너졌다!', '분대원과 함께 헬기 활주로로 후퇴하라 · 노란 화살표를 따라가라'); sfx.objective(); g.hud.objective('헬기 활주로로 후퇴하라', 1, 1); this.wv = { n: 0, on: false, t: 8, left: 0 }; for (const f of this.factories) if (f.team === 'enemy') f.timer = Infinity;   /* from here on they come in waves */
  }
  // after the line has fallen: thirty men at a time, then a pause to breathe, reload and run
  // every second wave is a tsunami: sixty men at once, running down the whole hillside in rows, with a siren and red flares over them
  waveCall(n, big) { const g = this.g; if (!big) { g.hud.banner(`${n}차 공격!`, '북한군 30명이 몰려온다 — 엄폐하고 막아라'); sfx.objective(); return; } g.hud.banner(this.phase >= 1 ? '마지막 쓰나미!' : '쓰나미 공격!', `${FLOOD}명이 쏟아진다 — 빨간 드럼통을 쏴라 · 노란 상자 Z`); sfx.siren(); this.flare(); }
  flare() { const g = this.g, c = g.player.pos; this.flares = [-34, 6, 42].map((dx, i) => ({ p: new THREE.Vector3(c.x + dx, heightAt(c.x + dx, -205) + 46 + i * 5, -205 - i * 9), t: 9 + i * 1.5, s: 0 })); }
  flareStep(dt) { const L = this.flares, fx = this.g.fx; if (!L) return; for (let i = L.length - 1; i >= 0; i--) { const f = L[i]; f.t -= dt; f.p.y -= dt * 2.6; if (f.t <= 0) { L.splice(i, 1); continue; } if ((f.s -= dt) > 0) continue; f.s = 0.09; fx.sprite(fx.fireTex, f.p, 5 + Math.random() * 2, 0.14, { add: true }); if (Math.random() < 0.25) fx.sprite(fx.smokeTex, f.p.clone().setY(f.p.y + 1.5), 1.4, 1.8, { grow: 1.6 }); } }
  waveOver(W) { const g = this.g; if (!W.big) g.hud.toast(`${W.n}차 공격을 막았다! 다음 공격까지 ${GAP}초 — 재장전하고 이동하라`); else { g.hud.banner('쓰나미를 막아냈다!', '공중 지원 충전 완료 — Y 키 · 보급품이 내려온다'); sfx.objective(); if (g.strike) g.strike.n = 14; }
    const p = g.player, c = this.cpObjs && this.cpObjs[this.cpIndex + 1]; if (p.alive && !(g.mp && g.mp.isHost)) this.fun.supply(p.pos, c || HELIPAD); }
  // rows of runners from the northern hills; they come up from behind the ground, far away
  flood(F, n, id) { const g = this.g, rnd = (a, b) => a + Math.random() * (b - a), c = F[(Math.random() * F.length) | 0]; let made = 0;
    for (let i = 0; i < n; i++) { const row = (i / 15) | 0, x = Math.max(-318, Math.min(318, c.x + rnd(-62, 62))), z = Math.min(-212, c.z - 98) - row * 13 - rnd(0, 9); if (z < -330) continue; const q = V3(c.x + rnd(-15, 15), c.z + rnd(-15, 9)), r = [V3(c.x + (x - c.x) * 0.7, Math.min(-150, c.z - 34)), q].filter(p => p.z > z + 4);
      const e = this.unit('nk', x, z, 0, { name: '북한군 돌격병', route: r, ri: 0, goal: r[0], alertAlways: true, accuracy: 0.28, damage: 5, runSpeed: rnd(4.6, 5.7) }); e.hp = 60; e.wave = true; e.wvn = id; g.enemies.push(e); g.scene.add(e.root); e.sleep = false; this.updateSleep(e, true); if (!e.sleep) e.rise(0.7 + row * 0.5 + Math.random()); made++; }
    return made; }
  waveStep(dt) {
    const g = this.g, W = this.wv || (this.wv = { n: 0, on: false, t: 8, left: 0 }), F = g.mp ? g.mp.focusPts() : [g.player.pos];
    if (!W.on) { if ((W.t -= dt) > 0) return; if (!F.length) { W.t = 1; return; } W.n++; W.on = true; W.t = 95; W.goT = 0; W.big = !!W.last || W.n % 2 === 0; W.last = false; let live = 0; for (const e of g.enemies) if (!e.dead) live++; W.left = W.big ? this.flood(F, Math.max(24, Math.min(F.length > 6 ? 80 : FLOOD, 104 - live)), W.n) : this.waveSpawn(F, WAVE, W.n); this.waveCall(W.n, W.big); return; }   /* never more men than in the opening attack: that is what the frame rate is measured with */
    W.t -= dt; if ((W.goT -= dt) > 0) return; W.goT = 1.5; let left = 0;
    for (const e of g.enemies) if (e.wvn === W.n && !e.dead) { left++; let q = null, d = 1e9; for (const p of F) { const k = Math.hypot(e.pos.x - p.x, e.pos.z - p.z); if (k < d) { d = k; q = p; } } if (q && d > 42 && Math.hypot(e.cfg.goal ? e.cfg.goal.x - q.x : 99, e.cfg.goal ? e.cfg.goal.z - q.z : 99) > 24) { e.cfg.route = null; e.cfg.goal = V3(q.x + (Math.random() - 0.5) * 16, q.z + (Math.random() - 0.5) * 16); if (e.state !== 'advance' && !e.lite) e.setState('advance', g); } }   // they keep after you
    W.left = left; if (left <= (W.big ? 5 : 2) || W.t <= 0) { W.on = false; W.t = GAP; W.left = 0; this.waveOver(W); }
  }
  waveLine() { const W = this.wv, g = this.g; let el = this.wEl; if (!el) { el = this.wEl = document.createElement('div'); el.id = 'waveLine'; el.style.cssText = 'margin-top:6px;width:max-content;font:800 12px "Noto Sans KR",system-ui,sans-serif;color:#ffd36a;background:rgba(10,14,20,.6);padding:4px 9px;border-radius:2px'; document.getElementById('topLeft').appendChild(el); }
    const s = !W || this.hold > 0 || this.phase >= 3 || this.done || (!W.on && !W.n) ? '' : W.on ? `${W.big ? '쓰나미' : W.n + '차 공격'} · 남은 적 ${W.left}명` : `다음 공격까지 ${Math.max(0, Math.ceil(W.t))}초`; if (el.textContent !== s) { el.textContent = s; el.style.display = s ? 'block' : 'none'; el.style.background = W && W.on && W.big ? 'rgba(150,20,12,.82)' : 'rgba(10,14,20,.6)'; } }
  // most of them from the hills in the north, the rest from one flank; far away, behind something, coming up out of the ground
  waveSpawn(F, n, id) {
    const g = this.g, c = F[(Math.random() * F.length) | 0], eye = c.clone().setY(c.y + 1.5), side = Math.random() < 0.5 ? 1 : -1; let made = 0;
    for (const [k, a0] of [[Math.round(n * 0.67), Math.PI], [n - Math.round(n * 0.67), Math.PI - side * 1.35]]) { let best = null;
      for (let t = 0; t < 46; t++) { const a = a0 + (Math.random() - 0.5) * (0.9 + t * 0.05), d = 78 + Math.random() * 45, x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d; if (Math.abs(x) > 325 || z < -300 || z > 85 || this.insideBuilding(x, z)) continue; const hid = !g.los(eye, V3(x, z).setY(heightAt(x, z) + 1.5)); if (!best || (hid && !best.hid) || (!best.hid && d > best.d)) best = { x, z, d, hid }; if (hid) break; }
      if (!best) continue; for (let i = 0, t = 0; i < k && t < k * 5; t++) { const x = best.x + (Math.random() - 0.5) * 34, z = best.z + (Math.random() - 0.5) * 22; if (Math.abs(x) > 338 || z < -325 || z > 92 || this.insideBuilding(x, z)) continue;
        const goal = V3(c.x + (Math.random() - 0.5) * 18, c.z + (Math.random() - 0.5) * 18), e = this.unit('nk', x, z, Math.atan2(c.x - x, c.z - z), { name: '북한군 돌격병', goal, alertAlways: true, accuracy: 0.42, damage: 6, runSpeed: 4.3 + Math.random() }); e.hp = 75; e.wave = true; e.wvn = id; g.enemies.push(e); g.scene.add(e.root); e.sleep = false; this.updateSleep(e, true); if (!e.sleep) e.rise(0.8 + Math.random() * 2.4); i++; made++; } }
    return made;
  }
  lineStep(dt, host) {
    const g = this.g, Q = this.boomQ; if (Q) for (let i = Q.length - 1; i >= 0; i--) if ((Q[i][0] -= dt) <= 0) { const [, x, z] = Q[i], at = V3(x, z), d = at.distanceTo(g.player.pos); Q.splice(i, 1); g.fx.explosion(at); sfx.boom(Math.max(5, d * 0.7)); g.shake = Math.max(g.shake, Math.max(0, 0.8 - d / 45)); }
    if (this.sayLine > 0 && (this.sayLine -= dt) <= 0) { g.hud.banner('사격선을 사수하라!', '북한군 대군이 밀려온다 — 분대원과 함께 막아라 · V: 방패'); sfx.objective(); }
    if (!(this.hold > 0)) return; this.hold = Math.max(0.01, this.hold - dt); if (!host) return; this.capAI(dt); let left = 0; for (const e of g.enemies) if (e.wave && !e.dead) left++;
    if (!this.horde2 && (this.hold < 52 || left < 28)) { this.horde2 = true; this.horde(g.mp && g.mp.focusPts().length > 6 ? 80 : 52, 88); left = 99; g.hud.toast('산 능선에서 2차 돌격대가 내려온다!'); }
    if (this.horde2 && !this.horde3 && left < 24 && this.hold > 16) { this.horde3 = true; this.horde(g.mp && g.mp.focusPts().length > 6 ? 80 : 56, 88); left = 99; g.hud.banner('또 온다 — 3차 쓰나미!', '빨간 드럼통을 쏴라 · 노란 상자에서 Z 크레모아'); sfx.siren(); this.flare(); }
    if (this.hold <= 0.02 || this.cpIndex > 0 || (this.horde2 && left < 8)) this.fallBack();
  }
  splash(pos, R, dInf, dVeh, src, dv) { super.splash(pos, R, dInf, dVeh, src, dv); if (this.fun && dInf > 90) this.fun.boomAt(pos, Math.min(4.5, R * 0.6), src === 'player' || src === 'playerTank'); }
  makeSquad(dx, dz) { this.buddies = []; for (const [k, x, z] of [['kang', 19.4, -104.9], ['miller', 25.2, -104.9], ['park', 29.4, -104.8], ['lee', 23.4, -102.6], ['choi', 15.8, -104.9]]) { const e = addBuddy(this, k, x + dx, z + dz); if (!dx && !dz) e.cfg.post = [x, z]; } this.squad = this.buddies.slice(); }
  // shot down on the way out: back to the pad, and the helicopter comes in again
  respawn() {
    const g = this.g, p = g.player; if (!g.mp && this.phase === 3 && !this.done) { if (this.pilotH) { this.pilotH.root.visible = false; this.pilotH.pilot = null; } this.fly = null; g.heli = null; p.inJet = null; this.phase = 2; this.heliT = BOARD; this.liftT = 0; if (this.heliObj) { this.heliObj.visible = true; this.heliObj.position.set(HELIPAD.x, heightAt(HELIPAD.x, HELIPAD.z) + 18, HELIPAD.z); } for (const e of this.squad) { const k = g.allies.indexOf(e); if (k >= 0) g.allies.splice(k, 1); g.scene.remove(e.root); } this.makeSquad(HELIPAD.x - 34, HELIPAD.z + 112); g.hud.toast('헬기가 다시 온다!'); }
    super.respawn();
  }
  metaExtra() { return { hp: this.phase, ht: Math.round(this.heliT), hd: Math.round(this.hold || 0), ...super.metaExtra(), wn: this.wv ? this.wv.n : 0, wb: this.wv && this.wv.big ? 1 : 0, wl: this.wv ? (this.wv.on ? this.wv.left : -Math.ceil(this.wv.t)) : 0 }; }
  applyExtra(m) { if (m.hp !== undefined && m.hp !== this.phase) this.setPhase(m.hp); if (m.ht !== undefined) this.heliT = m.ht; super.applyExtra(m); if (m.wn) { const o = this.wv; const nw = { n: m.wn, on: m.wl > 0, left: m.wl, t: -m.wl, big: !!m.wb }; if (nw.on && (!o || o.n !== m.wn || !o.on)) this.waveCall(m.wn, nw.big); if (o && o.on && !nw.on) this.waveOver(nw); this.wv = nw; } if (m.hd !== undefined) { if (m.hd <= 0 && this.hold > 0) this.fallBack(); else if (this.hold > 0) this.hold = m.hd; } }
  setPhase(ph) {
    const g = this.g; this.phase = ph; if (ph === 1 && this.wv && !(g.mp && g.mp.isClient)) { const W = this.wv; W.last = true; if (W.on && W.left < 26) { W.on = false; W.left = 0; } if (!W.on) W.t = Math.min(W.t, 4); }   /* the pad is held against one last tsunami */
    if (ph === 1) { this.heliT = HOLD; g.hud.banner('헬기 활주로 도착!', `헬기 도착까지 ${HOLD}초 — 헬기장을 지켜라!`); sfx.objective(); }
    if (ph === 2) { this.heliT = BOARD; g.hud.banner('헬기 착륙!', g.mp ? `헬기 문 앞으로! ${BOARD}초 뒤 이륙` : '헬기가 내려오면 옆에서 Z — 직접 조종해서 탈출!'); sfx.objective(); }
    if (ph === 3 && g.mp) { g.hud.banner('탈출 성공', '헬기가 이륙합니다 — 2분대는 인천으로, 1분대는 서울로'); }
  }
  heliPos(t) { // approach path: from the south-west, high, sliding down onto the pad over the last 14 s
    const k = Math.max(0, Math.min(1, t / 14)); const x = HELIPAD.x - 260 * k, z = HELIPAD.z + 200 * k, y = heightAt(HELIPAD.x, HELIPAD.z) + 0.05 + 70 * k * k;
    return new THREE.Vector3(x, y, z);
  }
  update(dt) {
    super.update(dt);
    const g = this.g, mp = g.mp, host = !mp || mp.isHost;
    this.fun.update(dt); this.flareStep(dt); this.lineStep(dt, host); if (host && !(this.hold > 0)) this.capAI(dt);
    if (host && !this.done && !(this.hold > 0) && this.phase < 3) this.waveStep(dt);
    if (host && !this.done && !(g.daze > 0)) this.shelling(dt);
    // ambushes: NK pop out from behind buildings, ditches and the treeline all around whoever is running
    if (host && !this.done && !(this.hold > 0) && this.wv && this.wv.on && (this.ambushT -= dt) <= 0) {
      const alive = g.enemies.filter(e => !e.dead).length; this.ambushT = 9 + Math.random() * 7;
      if (alive < 44) { const F = mp ? mp.focusPts() : [g.player.pos]; const c = F[(Math.random() * F.length) | 0]; if (c) this.ambush(c, 2 + ((Math.random() * 2) | 0)); }
    }
    // the base is falling: the last ROK soldiers go down one by one
    if (host && !this.done && (this.rokFallT -= dt) <= 0) { this.rokFallT = 7 + Math.random() * 6; const a = g.allies.filter(a => !a.dead && !a.sleep && !a.squadMate); if (a.length > 0) { const v = a[(Math.random() * a.length) | 0]; v.damage(999, v.pos, g); } }
    if (host && this.phase === 0 && this.cpIndex >= this.CPS.length - 1) this.setPhase(1);
    if (this.phase >= 1 && this.phase < 4) {
      this.heliT -= dt;   // clients run the clock locally between host updates
      if (this.phase >= 1 && this.heliT < 14 && !this.heliObj) { this.heliObj = makeHeli(); g.scene.add(this.heliObj); }
      if (this.heliObj) { const H = this.heliObj, P0 = g.player.pos; spinHeli(H, dt); this.hovT = (this.hovT || 0) + dt;
        if (this.phase === 1) { H.position.copy(this.heliPos(Math.max(0, this.heliT))); H.rotation.y = Math.atan2(260, -200); H.rotation.x = -0.12 * Math.min(1, this.heliT / 6); }
        if (this.phase === 2) { const base = heightAt(HELIPAD.x, HELIPAD.z), near = mp || Math.hypot(P0.x - H.position.x, P0.z - H.position.z) < 36, ty = base + (near ? 0.4 : 18) + 0.12 * Math.sin(this.hovT * 1.7); H.position.y += Math.max(-7 * dt, Math.min(7 * dt, (ty - H.position.y) * dt * 1.6)); H.rotation.x *= 0.95; }   // it hangs in the air and only comes down for you
        if (this.phase === 3 && !this.fly) { H.position.y += dt * (4 + (this.liftT = (this.liftT || 0) + dt) * 6); H.rotation.x = -0.12; }
        const d = H.position.distanceTo(P0); if (!this.fly) g.rotorL = Math.max(g.rotorL || 0, 0.8 * Math.max(0, 1 - d / 220));
        if (d < 60 && H.position.y - heightAt(H.position.x, H.position.z) < 9 && Math.random() < dt * 14) { const q = Math.random() * 6.283; g.fx.sprite(g.fx.dustTex, new THREE.Vector3(H.position.x + Math.cos(q) * 7, heightAt(H.position.x, H.position.z) + 0.4, H.position.z + Math.sin(q) * 7), 1.6, 1.1, { vel: new THREE.Vector3(Math.cos(q) * 7, 0.6, Math.sin(q) * 7), grow: 2.2 }); } }
      if (this.fly) { const p = g.player, h = this.fly; this.flyT += dt; if (!this.done && p.alive && (Math.hypot(h.pos.x - HELIPAD.x, h.pos.z - HELIPAD.z) > 250 || this.flyT > 75)) { this.finish(); } }
      if (host && this.phase === 1 && this.heliT <= 0) this.setPhase(2);
      if (host && this.phase === 2 && this.heliObj) {
        const F = mp ? mp.focusPts() : [g.player.pos], hp = this.heliObj.position;
        if (mp) { if (this.heliT <= 0 || (F.length && F.every(q => q.distanceTo(hp) < 12))) this.extract(); }
        else if (g.player.alive && F[0].distanceTo(hp) < 9 && this.zPressed()) this.extract();
      }
      const sq = (this.squad || []).filter(e => !e.dead).length; const txt0 = this.phase === 1 ? `헬기 도착까지 ${Math.max(0, Math.ceil(this.heliT))}초 — 헬기장을 지켜라!` : this.phase === 2 ? (mp ? `헬기 탑승! 이륙까지 ${Math.max(0, Math.ceil(this.heliT))}초` : '헬기 옆에서 Z — 탑승') : this.fly && !this.done ? `헬기를 조종해 양구를 벗어나라! Space 상승 · W 전진 (${Math.max(0, Math.round(250 - Math.hypot(this.fly.pos.x - HELIPAD.x, this.fly.pos.z - HELIPAD.z)))}m)` : '탈출 성공!'; const txt = (mp && mp.isClient) || this.phase === 3 ? txt0 : `${txt0}  (특전사 ${sq}/5)`;
      this.waveLine(); if (g.hud.el.objText.textContent !== txt) g.hud.el.objText.textContent = txt;
    } else if (this.phase === 0) { const c = this.cpObjs[this.cpIndex + 1], t2 = this.hold > 0 ? `사격선을 사수하라 — ${Math.ceil(this.hold)}초` : c ? c.name.replace(/ *\(.*\)/, '') + '(으)로 후퇴하라' : this.objText, _w = this.waveLine(), st = `작전 목표 ${Math.min(this.CPS.length, this.cpIndex + 2)}/${this.CPS.length}`;
      if (g.hud.el.objText.textContent !== t2) g.hud.el.objText.textContent = t2; if (g.hud.el.objStep.textContent !== st) g.hud.el.objStep.textContent = st; }
  }
  // North Korean artillery: salvos, single shells and long pauses. A shell that will land close shows a red ring first
  shellReset() { this.shells = this.shells || []; for (const s of this.shells) if (s.ring) this.g.scene.remove(s.ring); this.shells = []; this.shellT = 5; this.salvo = 0; }
  mortarHit(at, d) { const g = this.g, p = g.player; if (!g.mp && p.alive && !p.inJet && d < 5.2) p.damage(Math.round(70 * (1 - d / 7)), at, g); if (!(g.mp && g.mp.isClient)) for (const e of [...g.allies]) if (!e.dead && !e.sleep && e.pos.distanceTo(at) < 4.2) e.damage(e.squadMate ? 60 : 90, at, g); }
  shelling(dt) {
    const g = this.g, p = g.player, rnd = (a, b) => a + Math.random() * (b - a); this.mortars.barrage(dt, g.mp ? g.mp.focusPts() : [p.pos], this.mhit || (this.mhit = (at, d) => this.mortarHit(at, d)), 175);
    if ((this.shellT -= dt) <= 0) { if (this.salvo > 0) { this.salvo--; this.shellT = rnd(0.08, 0.7); } else { this.shellT = rnd(4, 13); if (Math.random() < 0.45) this.salvo = 1 + ((Math.random() * 4) | 0); }
      const F = g.mp ? g.mp.focusPts() : [p.pos], c = F[(Math.random() * F.length) | 0]; for (let k = 0; c && k < 6; k++) { const near = !g.mp && Math.random() < 0.16 && !(p.protectT > 0), a = Math.random() * 6.283, d = near ? rnd(3, 10) : rnd(24, 95), x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d;
        if (Math.abs(x) < 345 && z > -300 && z < 98 && !this.insideBuilding(x, z)) { const s = { t: near ? 1.6 : 0.05, at: V3(x, z) }; if (near) { s.ring = new THREE.Mesh(this.ringGeo || (this.ringGeo = new THREE.RingGeometry(3.6, 4.4, 24).rotateX(-Math.PI / 2)), this.ringMat || (this.ringMat = new THREE.MeshBasicMaterial({ color: 0xff3a28, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide }))); s.ring.userData.outlineParameters = { visible: false }; s.ring.renderOrder = 3; s.ring.position.copy(s.at).y += 0.25; g.scene.add(s.ring); } this.shells.push(s); break; } } }
    for (let i = this.shells.length - 1; i >= 0; i--) { const s = this.shells[i]; if (s.ring) { const k = 0.55 + 0.45 * Math.max(0, s.t) / 1.6; s.ring.scale.set(k, 1, k); } if ((s.t -= dt) > 0) continue; this.shells.splice(i, 1); if (s.ring) g.scene.remove(s.ring);
      const d = s.at.distanceTo(p.pos); g.fx.explosion(s.at); sfx.boom(Math.max(6, d * 0.8)); g.shake = Math.max(g.shake, Math.max(0, 0.7 - d / 50)); if (!g.mp && p.alive && !p.inJet && d < 5.2) p.damage(Math.round(80 * (1 - d / 7)), s.at, g);
      for (const e of [...g.enemies, ...g.allies]) if (!e.dead && !e.sleep && !e.squadMate && e.pos.distanceTo(s.at) < 4.5) e.damage(90, s.at, g); }
  }
  ambush(c, n) {
    const g = this.g; let made = 0;
    for (let t = 0; t < 34 && made < n; t++) {
      const a = Math.random() * Math.PI * 2, d = 32 + Math.random() * 34, x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d;
      if (Math.abs(x) > 340 || z < -330 || z > 95 || this.insideBuilding(x, z)) continue;
      const pos = new THREE.Vector3(x, heightAt(x, z) + 1.5, z), eye = c.clone().setY(c.y + 1.5);
      if (g.los(eye, pos)) continue;   // prefer spots the player can't see: around corners, behind hangars
      const e = this.unit('nk', x, z, Math.atan2(c.x - x, c.z - z), { name: '북한군 기습조', goal: c.clone(), alertAlways: true, accuracy: 0.5, runSpeed: 4.6 });
      g.enemies.push(e); g.scene.add(e.root); e.sleep = false; this.updateSleep(e, true); e.rise(1); made++;
    }
  }
  zPressed() { const g = this.g; return !!(g.lastInp && g.lastInp.interact); }
  extract() {
    const g = this.g, p = g.player; if (this.phase >= 3) return; p.protectT = 1e9; if (g.mp) { this.setPhase(3); this.finish(); return; }
    // alone: you fly it out yourself, the special forces on board
    this.setPhase(3); const h = this.pilotH || (this.pilotH = new Heli(g, [[HELIPAD.x, HELIPAD.z, 0]])); h.reset(true); h.maxHp = h.hp = 1500; h.pos.copy(this.heliObj.position); h.yaw = this.heliObj.rotation.y; h.vel.set(0, 0, 0); this.heliObj.visible = false; h.root.visible = true; g.heli = this.fly = h; this.flyT = 0; p.enterJet(h);
    this.buddies = []; for (const e of this.squad || []) { e.dead = true; e.gone = true; e.root.visible = false; e.pos.y = -900; } g.hud.banner('헬기 이륙!', 'Space 상승 · W 전진 · 클릭 기관총 — 양구를 벗어나라');
  }
  finish() { const g = this.g; if (this.done) return; this.done = true; this.won = true; g.player.protectT = 1e9; if (this.fly) this.fly.god = true; g.hud.banner('탈출 성공', '2분대는 인천으로, 1분대는 서울로'); for (const e of g.enemies) e.cfg && (e.cfg.alertAlways = false); g.later(() => { g.end(true); }, 4500); }
}
