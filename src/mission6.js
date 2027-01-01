// Mission 6 "인천 탈환": from an aircraft carrier over the sea in a hovercraft (ASSAULT 1) or by helicopter onto the airport expressway (ASSAULT 3),
// then both ways meet in Terminal 1. The fighter on the deck can be flown too. Built on the Seoul mission (raids, companions, multiplayer).
import { noteCount, PAGES } from './notes.js';
import * as THREE from 'three';
import { Mortars } from './mortar.js';
import { Mission3, Core, nap } from './mission3.js';
import { Mission4 } from './mission4.js';
import { makeHeli, spinHeli } from './heli.js';
import { heightAt, ro } from './world.js';
import { WEAPONS } from './player.js';
import { toonRamp } from './assets.js';
import { makeBattleT90 } from './vehicles.js';
import { sfx, setWind, setJet } from './audio.js';
import { addBuddy } from './miller.js';
import { War6 } from './war6.js';
import { ROUTE6, CPS6, ROUTE6B, CPS6B, FACT6, HELI6, LZ, CV, NK_TANKS6, STEAL6, wet, onDeck } from './world6.js';

const V3 = (x, z, y) => new THREE.Vector3(x, y ?? heightAt(x, z), z);
const W0 = Math.PI / 2, SAIL = 42, HOLD = 60, TOLL = { x: 456, z: 56, s: 30 }, START = { x: -1272, z: 34 }, HELI_V = 46, CP = { beach: 1, village: 2, fence: 3, runway: 4, apron: 5, base: 6 };
const CRAFT_SEAT = [[-2.6, 2.75, -3.4], [2.6, 2.75, -3.4], [0.6, 2.75, -1.4]], HELI_SEAT = [[1.75, 0.55, 1.5], [-1.75, 0.55, -0.2], [1.75, 0.55, -1.4]];
const sm = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t), rnd = (a, b) => a + Math.random() * (b - a);
const PATH = new THREE.CatmullRomCurve3(HELI6.map(([x, z, y]) => new THREE.Vector3(x, y, z)), false, 'centripetal'); let PLEN = 0;

// the player's own LCAC model, merged into one mesh
export function lcacGeo(gltf) {
  const P = [], C = [], N = []; gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o => { if (!o.isMesh) return; const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld); g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(c.getX(i), c.getY(i), c.getZ(i)); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
}
// where the hovercraft is t seconds after the call: down with the lift, across the bay, up the sand
const XZ = [0, 0]; function track(t, off, stop, back) { // the plain path over the water
  const x0 = -1235, L = LZ.x - stop - x0, D = 5, T = SAIL - D, u = Math.max(0, Math.min(1, (t - D) / T)), s = u < 0.2 ? u * u / 0.32 : u < 0.86 ? 0.125 + (u - 0.2) * 1.25 : 0.95 + (1 - ((1 - u) / 0.14) ** 2) * 0.05;   // speeds up, cruises, slides to a stop
  XZ[0] = x0 + L * Math.min(1, s) - back * (1 - Math.min(1, t / 7)) ** 2; XZ[1] = 43 + off + (LZ.z + off * 1.1 - 43 - off) * sm((s - 0.08) / 0.8); return XZ;
}
// the bow always points where the boat is really going (never sideways)
export function craftPose(t, off = 0, stop = 0, back = 0) {
  const D = 5, [x, z] = track(t, off, stop, back), a = [...track(t - 1.1, off, stop, back)], b = [...track(t + 1.1, off, stop, back)], vx = Math.max(1.5, b[0] - a[0]), vz = b[1] - a[1], low = sm(t / D), G = x => x < -1200 ? 0 : Math.max(0, heightAt(x, z)), gx = G(x), gf = G(x + 14), gb = G(x - 14);   /* beside the carrier the deck is not the ground: the boat used to jump back up onto it */
  const y = t < D ? CV.y + 0.05 + (0.1 - CV.y) * low : Math.max(0.12, (gx * 2 + gf + gb) / 4) + 0.12 * Math.sin(t * 2.1) * (gx > 0 ? 0 : 1);
  return { x, y, z, yaw: Math.atan2(-vx, -vz), pitch: t < D ? 0 : Math.atan2(gf - gb, 28) + (gx > 0 ? 0 : 0.012 * Math.sin(t * 1.7)), roll: gx > 0 || t < D ? 0 : 0.015 * Math.sin(t * 1.3 + off) };
}
const E = new THREE.Euler(), Q = new THREE.Quaternion();
const seat = (P, lx, ly, lz, out = new THREE.Vector3()) => out.set(lx, ly, lz).applyQuaternion(Q.setFromEuler(E.set(P.pitch, P.yaw, P.roll, 'YXZ'))).add(new THREE.Vector3(P.x, P.y, P.z));

export class Mission6 extends Mission4 {
  constructor(game) { super(game); this.ROUTE = ROUTE6; this.CPS = CPS6; this.FACT = FACT6; this.topRi = [0, 1, 2]; this.spread = 16; this.loot = null; this.noBases = true; this.cpR = 24; this.deep = 4; if (!PLEN) PLEN = PATH.getLength(); this.HT = PLEN / HELI_V + 4; }
  insideBuilding(x, z) { if (wet(x, z) || onDeck(x, z)) return true; for (const b of this.g.colliders) if (b.min.y < 5.4 && b.max.y > 4 && x > b.min.x - 0.9 && x < b.max.x + 0.9 && z > b.min.z - 0.9 && z < b.max.z + 0.9) return true; return false; }
  get playerDmg() { return this.cpIndex < 2 && this.lane !== 'B' ? 0.28 : 0.48; }
  get tankBlast() { return 125; }   // seven T-90s on open ground: 220 as in Seoul was most of all deaths here
  buildFactory(f) {
    const g = this.g; if (f.team === 'enemy' && !f.main) return Mission3.prototype.buildFactory.call(this, f);
    if (f.main) { const core = new Core(g, f), hit = core.damage.bind(core); core.damage = (n, gm, by) => { const F = g.mp && g.mp.isHost ? g.mp.focusPts() : [g.player.pos]; if (!this.mainOpen()) { if (by) g.hud.toast('코어에 방공 보호막! 해안 레이더 기지나 톨게이트를 먼저 점령하라'); return false; } if (g.mp && g.mp.isClient || g.mp && g.mp.applying || !g.player.inJet && F.some(p => Math.hypot(p.x - f.x, p.z - f.z) < 60 && p.y < 26)) return hit(n, gm, by); if (by) g.hud.toast('코어는 터미널 안에 들어가야 부술 수 있다'); };   // it cannot be bombed from the air
      return { ...f, core, door: V3(f.x, f.z + 8), timer: Infinity, guards: [] }; }
    const core = { kind: 'core', team: f.team, name: f.name, pos: V3(f.x, f.z), yaw: 0, turretYaw: 0, hp: 1, maxHp: 1, dead: false, active: true, root: new THREE.Object3D(), noTankTarget: true, box: new THREE.Box3(new THREE.Vector3(f.x - 0.1, -500, f.z - 0.1), new THREE.Vector3(f.x + 0.1, -499.8, f.z + 0.1)), update() {}, damage() { return false; }, center() { return this.pos.clone().setY(this.pos.y + 2); } };
    return { ...f, core, door: V3(LZ.x + 6, LZ.z), timer: Infinity, guards: [] };
  }
  mainOpen() { return !!(this.radar || this.toll); }
  dropGun(type, x, z) { this.spawnDrop({ type, mag: WEAPONS[type].mag, reserve: type === 'rpg' ? 4 : WEAPONS[type].mag * 3 }, new THREE.Vector3(x, 0, z)); }
  guard(x, z, yaw, cfg = {}) { const g = this.g, e = this.unit('nk', x, z, yaw, { hold: true, crouch: true, accuracy: 0.72, range: 85, alertAlways: false, ...cfg }); e.hp = cfg.hp || 90; g.enemies.push(e); g.scene.add(e.root); return e; }
  setup() {
    const g = this.g, I = g.icn; this.clearAll(); g.allies = []; for (const p of this.pax || []) delete p.e.aboard;
    if (this.factories) for (const f of this.factories) { if (f.grp) g.scene.remove(f.grp); g.scene.remove(f.core.root); }
    g.colliders.length = 0; g.colliders.push(...(g.icnBoxes || [])); if (this.wrecks) for (const w of this.wrecks) g.scene.remove(w); this.wrecks = [];
    this.pool = { nk: [], rok: [], us: [] }; this.factories = FACT6.map(f => this.buildFactory(f)); this.lane = null; this.bIndex = -1; this.phase = 0; this.holdT = 0; this.landed = false; this.sent = {}; this.radar = false; this.toll = false; this.tollT = TOLL.s; this.tollW = 0;
    this.makeCraft(); if (!this.war) this.war = new War6(g); else this.war.reset();
    // ---- the garrison ----
    const W = -Math.PI / 2; for (const [x, z] of I.pills) for (const o of [-1.7, 1.7]) this.guard(x - 1.6, z + o, W, { crouch: false, name: o < 0 ? '북한군 기관총수' : '북한군 해안 초병', drop: o < 0 ? 'ci789' : undefined, range: 110, accuracy: 0.6, damage: 6 });
    for (const [x, z] of [[-740, -106], [-740, -20], [-735, -88], [-733, -44], [-731, -73], [-731, -51], [-700, -92], [-704, -30]]) this.guard(x + 1.4, z, W, { range: 100 });
    { let made = 0; for (let k = 0; k < 160 && made < 30; k++) { const x = rnd(-741, -706), z = rnd(-215, 105); if (Math.abs(z + 62) < 5 || this.insideBuilding(x, z)) continue; made++; this.guard(x, z, W + rnd(-0.3, 0.3), { range: 130, accuracy: 0.42, damage: 5, hp: 80, crouch: Math.random() < 0.7, name: '북한군 해안 수비대' }); } }   // the beach line
    this.roofs = I.roofs.filter((r, i) => i % 2 === 0).map((r, k) => ({ ...r, k })); this.roofs.forEach(r => { if (r.k % 2 === 0) this.roofMan(r); });
    for (const [x, z, y] of [[-650, -66, W], [-622, -80, W], [-600, -72, W], [-572, -119, W], [-542, -116, W], [-516, -120, W], [-466, -78, W], [-566, -160, 0], [-546, -164, 0], [-552, -192, 1.5], [-572, -186, W], [-560, -170, 0], [-392, -92, W], [-392, -50, W], [-388, -74, W]]) this.guard(x, z, y);
    for (const [x, z] of [[-350, -80], [-352, -62], [-326, -96], [-296, -90], [-268, -86], [-244, -66], [-215, -88], [-213, -71], [-192, -50], [-182, -98], [-146, -90], [-136, -104]]) this.guard(x + 1.2, z, W);
    for (const [x, z] of [[-84, -86], [-48, -56], [-17, -48], [19, -48], [-31, -93], [44, -71], [-70, -34], [70, -34]]) this.guard(x, z + 1.2, Math.PI);
    for (const [x, z, y] of [[-11, -9.6, Math.PI], [11, -9.6, Math.PI], [-11, 11.8, 0], [11, 11.8, 0], [-23, -11.4, Math.PI], [24, 12, 0], [-16.4, 1, W], [16.4, 1, 1.57], [-58.6, 0, W], [56.6, 0, 1.57], [-86, -6.6, Math.PI], [88, 6.8, 0], [-27, -15.8, Math.PI], [31, 15.6, 0], [-7, 6, 0], [7, -4, Math.PI], [-44, 10, 0], [46, -10, Math.PI]]) this.guard(x, z, y, { hp: 100, accuracy: 0.78, name: '북한군 경비대' });
    for (const [x, z] of [[638, 50], [634, 66], [561, 68], [554, 49], [550, 66], [512, 60], [450, 50], [446, 65], [398, 56], [338, 66], [282, 54], [238, 50], [224, 62], [148, 51], [144, 65], [100, 58]]) this.guard(x - 1.4, z, 1.57);
    for (const [x, z] of [[73, 41], [-7, 38.8], [27, 38.8], [-47, 40.6]]) this.guard(x, z, 0);
    this.nkTanks = NK_TANKS6.map(([x, z], i) => { const t = makeBattleT90(g, V3(x, z), x > 100 ? -W : W, [{ x: x + (x > 100 ? 0.3 : -0.3), z, hold: () => true }]); t.name = `적 전차 T-90 (${i + 1})`; t.hp = t.maxHp = 460; t.vsTank = 0.5; t.vsInf = 0.3; t.shellDmg = 160; t.bigGun = true; return t; });
    // the T-90 its crew has left standing on the expressway: ASSAULT 3 takes it
    const st = this.steal = makeBattleT90(g, V3(...STEAL6), W, []); Object.assign(st, { team: 'ally', drivable: true, name: '북한군 T-90 (빼앗기)', hp: 700, maxHp: 700, bigGun: true, shellDmg: 170, path: [], stolen: true, turnRate: 0.9 }); st.think = function (dt, gm) { if (this.driver) this.glint.visible = false; };
    this.allyTanks = []; this.jeeps = []; this.escorts = [this.escortTank(-752, -96, 1.57, '국군 호위 전차 (승무원)', 5, [0, -34], () => this.phase < 2)];
    g.vehicles = [...this.nkTanks, st, ...this.escorts, ...this.factories.map(f => f.core)];
    this.cpRi = this.CPS.map(([x, z]) => this.nearestRi({ x, z }));
    // ---- your people ----
    this.buddies = []; addBuddy(this, 'kang', START.x - 3, START.z - 4); addBuddy(this, 'miller', START.x + 3, START.z - 4); addBuddy(this, 'park', START.x - 1, START.z - 8);
    this.pax = []; for (let i = 0; i < 9; i++) { const e = this.unit('rok', START.x + 14 + (i % 3) * 3, START.z + 2 + Math.floor(i / 3) * 3, W, { name: `국군 ${'김이박최정강조윤장'[i]} ${['일병', '상병', '병장'][i % 3]}`, hold: true, noGrenade: true, alertAlways: false, accuracy: 0.1, damage: 4 }); e.hp = 45; g.allies.push(e); g.scene.add(e.root); this.pax.push({ e, i, slot: [(i % 3 - 1) * 2.6, 2.75, 1 + Math.floor(i / 3) * 3.4] }); }
    // supplies: weapons on the deck, the usual finds along both ways
    if (!this.loot) { this.loot = this.lootSpots().filter(([x]) => x > -745); this.ROUTE = ROUTE6B; this.loot.push(...this.lootSpots().filter(([x, z]) => x > 130 && z > 40 && z < 76)); this.ROUTE = ROUTE6; }
    const R = (() => { let s = 61; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })(), table = [['m4', 24], ['ak', 12], ['ar15', 5], ['k13', 8], ['ci789', 4], ['amr', 7], ['rpg', 13], ['magnum', 2], ['ammo', 20]], tot = table.reduce((a, b) => a + b[1], 0); this.pickups = [];
    const item = (type, x, z) => this.spawnDrop({ type, mag: WEAPONS[type].mag, reserve: type === 'rpg' ? 4 : WEAPONS[type].mag * 3 }, new THREE.Vector3(x, 0, z));
    for (const [x, z] of this.loot) { let r = R() * tot, type = 'm4'; for (const [k, w] of table) { if ((r -= w) < 0) { type = k; break; } } if (type === 'ammo') this.pickups.push(this.makePickup({ kind: 'ammo', x, z })); else item(type, x, z); }
    this.makeDrums([ROUTE6, ROUTE6B]); this.hideInf(); ['k13', 'amr', 'rpg', 'ar15'].forEach((t, i) => item(t, START.x - 8, START.z - 8 + i * 3)); this.pickups.push(this.makePickup({ kind: 'ammo', x: START.x - 8, z: START.z + 6 })); for (const [x, z] of [[-736, -70], [742, 62], [-40, -40], [30, 36], [-20, 0]]) this.pickups.push(this.makePickup({ kind: 'ammo', x, z }));
    this.capture = 0; this.t = 0; this.sleepT = 0; this.combatT = 0; this.cullT = 0; this.sailT = 40; this.done = false; this.won = false; this.lastTxt = ''; this.waveGo = false; this.raid = null; this.raidT = rnd(25, 50); this.sayT = 0;
    if (!this.mortars) this.mortars = new Mortars(g); this.mortars.clear(); this.mortars.place('rok', [[LZ.x + 24, LZ.z + 7, W], [-300, -78, W], [742, 58, -W]]); this.mortars.place('nk', [[-694, -100, -W], [-690, -26, -W], [-560, -100, -W], [-330, -84, -W], [470, 60, W]]);
    this.makeCheckpoints(); this.bObjs = CPS6B.map(([x, z, name]) => ({ x, z, name }));
    const p = g.player; p.aboard = null; p.pos.set(START.x, 0, START.z); p.y = p.pos.y = heightAt(START.x, START.z); p.yaw = -Math.PI / 2; p.pitch = 0; p.inv.fill(null); p.inv[0] = { type: 'm4', mag: 30, reserve: 180 }; p.inv[1] = { type: 'magnum', mag: 6, reserve: 24 }; p.grenades = 3; p.cur = 0; p.loadCur();
    g.hud.banner('인천 앞바다 · 항공모함', '상륙정을 타고 마시안 해변으로 · Operation Incheon');
    for (const e of g.enemies) this.updateSleep(e, true);
  }
  // ---------- hovercraft, helicopter ----------
  makeCraft() {
    const g = this.g; if (!this.craft) {
      const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp }), geo = g.lcacGeo, mk = () => { const o = new THREE.Mesh(geo, m); o.rotation.order = 'YXZ'; g.scene.add(o); return o; };
      this.craft = { me: mk(), left: mk(), right: mk(), dark: new THREE.MeshToonMaterial({ color: 0x3a3836, gradientMap: toonRamp }), mat: m }; this.heli = makeHeli(); g.scene.add(this.heli); }
    const C = this.craft; C.t = -1; C.left.material = C.mat; C.boom = false; C.boxed = false; C.fxT = 0; this.ht = -1; this.padH = 75; this.placeCraft(0); this.placeHeli(0);
  }
  placeCraft(t) {
    const C = this.craft, put = (o, P, sink = 0) => { o.position.set(P.x, P.y - sink, P.z); o.rotation.set(P.pitch, P.yaw, P.roll); }; put(C.me, craftPose(t)); this.g.icn.lift.position.y = t < 5 ? C.me.position.y - CV.y - 0.05 : -16 + 16 * sm((t - 12) / 6);
    // two more boats come round the bow with the rest of the battalion: one of them never arrives
    const T = Math.max(0, t); { const P = craftPose(T, -46, 0, 62); P.x -= 6; if (T < 5) P.y = 0.12; const over = T - 25; if (over > 0) { const Q2 = craftPose(25, -46, 0, 62); put(C.left, { ...Q2, x: Q2.x - 6, roll: Math.min(0.3, over * 0.06), pitch: Math.min(0.2, over * 0.04) }, Math.min(3.4, over * 0.35)); } else put(C.left, P); }
    { const P = craftPose(T, 40, 6, 56); if (T < 5) P.y = 0.12; put(C.right, P); C.left.visible = C.right.visible = t > 0.2; }
  }
  heliPose(t) { const u = Math.max(0, Math.min(1, (t - 2) / (this.HT - 4))), k = u * 0.92 + 0.08 * sm(u), a = PATH.getPointAt(k), b = PATH.getPointAt(Math.min(1, k + 0.012)), c = PATH.getPointAt(Math.max(0, k - 0.012)), d = b.clone().sub(c), P = { x: a.x, y: a.y, z: a.z, yaw: u < 0.004 ? 0 : Math.atan2(-d.x, -d.z), pitch: -0.16 * Math.sin(Math.min(1, u * 1.02) * Math.PI) , roll: 0 }; return P; }
  placeHeli(t) { const H = this.heli, P = this.heliPose(t); if (t > this.HT + 1.5) { const q = t - this.HT - 1.5; P.y += q * q * 1.6; P.x += q * q * 2.2; } if (t < 2) P.y += this.padH * (1 - Math.max(0, t) / 2); H.position.set(P.x, P.y, P.z); H.rotation.set(P.pitch, P.yaw, 0); H.visible = t < this.HT + 14; }
  // Z next to one of them (single player), or the host's clock (multiplayer)
  nearRide(p) { if (p.pos.x > -1200 || p.aboard) return null; if (this.craft.t < 0 && Math.hypot(p.pos.x + 1238, p.pos.z - 43) < 17) return { kind: 'craft', text: '상륙정(LCAC) 타기 → 마시안 해변 · ASSAULT 1' }; if (this.ht < 0 && this.padH < 1.4 && Math.hypot(p.pos.x - HELI6[0][0], p.pos.z - HELI6[0][1]) < 8) return { kind: 'heli', text: '수송 헬기 타기 (자동 비행) → 공항고속도로 · ASSAULT 3' }; return null; }
  board(p, kind) {
    const g = this.g; if (kind === 'craft') { this.craft.t = Math.max(0, this.craft.t); p.aboard = { kind, lx: 0, lz: -6 }; this.lane = 'A'; p.yaw = -Math.PI / 2; for (const q of this.pax) { q.on = true; q.kind = 'craft'; } g.hud.banner('ASSAULT 1 · 상륙 작전 개시', '포탄을 뚫고 마시안 해변으로 — 몸을 낮추고 해안의 적을 쏴라'); sfx.tankStart(); }
    else { this.ht = Math.max(0, this.ht); this.craft.t = Math.max(0, this.craft.t); for (const q of this.pax) { q.on = true; q.kind = !g.mp && q.i >= 5 ? 'heli' : 'craft'; } p.aboard = { kind, lx: 0, lz: -9.8 }; p.yaw = 0; this.outView = false; this.war.t = Math.max(this.war.t, 27); this.war.on = true; this.war.wing(); this.lane = 'B'; g.hud.banner('ASSAULT 3 · 헬기 강습', '공항고속도로에 내려 적 전차를 빼앗아라'); }
    p.pitch = 0; p.vel.set(0, 0, 0); (this.buddies || []).forEach((e, i) => { if (!e.dead) e.ride = { kind, slot: (kind === 'craft' ? CRAFT_SEAT : HELI_SEAT)[i % 3] }; }); sfx.objective();
  }
  pose(kind) { return kind === 'craft' ? craftPose(this.craft.t) : this.heliPose(this.ht); }
  // called by the player while aboard: he may walk about the cargo deck, look and shoot
  ridePos(p, a, inp, dt) {
    const P = this.pose(a.kind); if (a.kind === 'craft') { const f = Math.sin(p.yaw - P.yaw), c = Math.cos(p.yaw - P.yaw); a.lx = Math.max(-3.6, Math.min(3.6, a.lx + (-f * inp.mz + c * inp.mx) * 3 * dt)); a.lz = Math.max(-11, Math.min(9, a.lz + (-c * inp.mz - f * inp.mx) * 3 * dt)); }
    if (a.yaw !== undefined) p.yaw += Math.atan2(Math.sin(P.yaw - a.yaw), Math.cos(P.yaw - a.yaw)); a.yaw = P.yaw; seat(P, a.lx, a.kind === 'craft' ? 2.75 : 1.5, a.lz, p.pos); if (a.kind === 'heli') { if (inp.shield) this.outView = !this.outView; if (this.outView) { const d = 17; p.pos.copy(new THREE.Vector3(P.x + Math.sin(p.yaw) * d, P.y + 6.5 - Math.sin(p.pitch) * d, P.z + Math.cos(p.yaw) * d)); } p.pos.y -= 1.62; } p.y = p.pos.y;
    if (a.kind === 'craft' ? this.craft.t >= SAIL : this.ht >= this.HT) { p.aboard = null; const [x, z] = a.kind === 'craft' ? [LZ.x + 19 + Math.random() * 2, LZ.z + rnd(-3, 3)] : [752 + rnd(-3, 0), 53 + rnd(-2, 2)]; p.pos.set(x, 0, z); p.y = p.pos.y = heightAt(x, z); p.yaw = a.kind === 'craft' ? -Math.PI / 2 : Math.PI / 2; p.protectT = Math.max(p.protectT || 0, 2.5); setWind(0); this.g.hud.banner(a.kind === 'craft' ? '마시안 해변 상륙!' : '공항고속도로 착륙!', a.kind === 'craft' ? '빨간 원은 포탄이 떨어질 자리다 — 피하면서 전진!' : '앞의 북한군 전차를 빼앗아라 (Z)'); sfx.objective(); }
  }
  rideUpdate(dt) {
    const g = this.g, mp = g.mp, host = !mp || mp.isHost, C = this.craft, p = g.player;
    if (mp) { this.sailT = (this.sailT ?? 40) - dt; if (host && C.t < 0 && this.sailT <= 0) { C.t = 0; this.ht = 0; for (const q of this.pax) q.on = true; this.buddies.forEach((e, i) => { if (!e.dead) e.ride = { kind: 'craft', slot: CRAFT_SEAT[i % 3] }; }); }
      if (!mp.isHost && C.t >= 0 && C.t < SAIL && p.alive && !p.aboard && !p.inJet && p.pos.x < -1200 && p.pos.y < 24) this.board(p, Math.hypot(p.pos.x - HELI6[0][0], p.pos.z - HELI6[0][1]) < 14 ? 'heli' : 'craft'); if (!mp.isHost && C.t >= SAIL && !p.aboard && !p.inJet && p.pos.x < -1200 && p.pos.y < 24 && p.alive) this.toShore(p); }
    if (C.t >= 0 && C.t < 120) { C.t += dt; this.placeCraft(Math.min(C.t, SAIL)); if (C.t < SAIL) this.bayFight(dt); else { if (C.t > SAIL && C.t < SAIL + 2) this.placeCraft(SAIL); this.g.icn.lift.position.y = 0; } }
    if (C.t >= SAIL && !C.boxed) { C.boxed = true; this.boxCraft(craftPose(SAIL)); this.boxCraft(craftPose(SAIL, 40, 6)); }
    if (this.ht >= 0 && this.ht < this.HT + 16) { this.ht += dt; this.placeHeli(this.ht); } if (this.ht < 0) { const near = mp ? (this.sailT ?? 40) < 16 : p.alive && !p.aboard && !p.inJet && Math.hypot(p.pos.x - HELI6[0][0], p.pos.z - HELI6[0][1]) < 30; this.padH += Math.max(-9 * dt, Math.min(7 * dt, ((near ? 0.3 : 24) - this.padH) * dt * 1.1)); this.placeHeli(this.ht); }   // waits in the air, comes down when somebody walks up
    if (this.heli.visible) { spinHeli(this.heli, dt); const d = this.heli.position.distanceTo(p.pos); g.rotorL = Math.max(g.rotorL || 0, (p.aboard && p.aboard.kind === 'heli' ? 0.7 : 0.55) * Math.max(0, 1 - d / 160)); }
    // everybody who stands on something that moves
    for (const q of [...this.pax.filter(q => q.on), ...(this.buddies || []).filter(e => e.ride).map(e => ({ e, slot: e.ride.slot, kind: e.ride.kind, bud: true }))]) {
      const e = q.e, kind = q.kind || 'craft', T = kind === 'craft' ? C.t : this.ht, end = kind === 'craft' ? SAIL : this.HT; if (e.dead || e.puppet) { q.on = false; if (q.bud) e.ride = null; continue; }
      if (T >= end) { const i = this.pax.indexOf(q), x = kind === 'craft' ? LZ.x + 17 + Math.random() * 3 : 749, z = (kind === 'craft' ? LZ.z : 60) + (q.bud ? rnd(-3, 3) : (i % 3 - 1) * 3); e.pos.set(x, heightAt(x, z), z); e.aboard = false; q.on = false; e.root.visible = true; if (q.bud) e.ride = null; else { const keep = this.ROUTE; if (kind === 'heli') this.ROUTE = ROUTE6B; const r = this.routeFrom(this.ROUTE.length - 3, -1, 0, kind === 'heli' ? 7 : 16); this.ROUTE = keep; Object.assign(e.cfg, { hold: false, route: r, ri: 0, goal: r[0], alertAlways: true, runSpeed: 4.6, accuracy: this.rokAcc }); e.setState('advance', g); } continue; }
      const P = this.pose(kind); e.aboard = true; seat(P, ...q.slot, e.pos); e.yaw = P.yaw + Math.PI; e.sleep = false; if (!e.root.parent) g.scene.add(e.root); e.root.visible = kind !== 'heli'; }
    this.crewText(p);
  }
  // the small line at the bottom: who is on board
  crewText(p) {
    const g = this.g, a = p.aboard, cl = document.body.classList, S = g.strike; cl.toggle('riding', !!a); cl.toggle('heliview', !!a && a.kind === 'heli'); this.heli.visible = this.heli.visible && !(a && a.kind === 'heli' && !this.outView); if (!a || !S) return;
    const P = this.pose(a.kind), names = ['나']; if (g.mp) { for (const v of g.mp.avatars.values()) if (v.alive && v.has && Math.hypot(v.pos.x - P.x, v.pos.z - P.z) < 26 && Math.abs(v.pos.y - P.y) < 14) names.push(v.name); } const n = names.length; for (const e of g.mp ? [] : this.buddies) if (e.ride && e.ride.kind === a.kind) names.push(e.name.replace(' 대위', '')); const rok = g.mp ? (a.kind === 'craft' ? 11 : 0) : this.pax.filter(q => q.on && q.kind === a.kind && !q.e.dead).length, t = `${a.kind === 'heli' ? '수송 헬기' : '상륙정'} 탑승 ${names.length + rok}명  ·  ${names.slice(0, 6).join(', ')}${names.length > 6 ? ' 외' : ''}${rok ? ` + 국군 ${rok}명` : ''}${a.kind === 'heli' ? '  ·  V 시점 전환' : ''}`; if (S.crew.textContent !== t) S.crew.textContent = t;
  }
  // shells in the water, fire from the shore; the boat on the left is hit
  bayFight(dt) {
    const g = this.g, C = this.craft, P = craftPose(C.t), near = (g.player.aboard && g.player.aboard.kind === 'craft') || (g.mp && !g.mp.isHost && g.player.pos.distanceTo(C.me.position) < 60); if (!near && !g.mp) { if (C.t > 25) { C.boom = true; C.left.material = C.dark; } setWind(0); return; } setWind(near ? 0.4 : 0, 0.55); if (C.t < 8) return;
    if ((C.fxT -= dt) <= 0) { C.fxT = rnd(0.12, 0.35);
      for (let i = 0; i < 2; i++) { const s = g.icn.pills[(Math.random() * 4) | 0], m = new THREE.Vector3(s[0] - 4, heightAt(s[0], s[1]) + 1.6, s[1]); g.fx.tracer(m, new THREE.Vector3(P.x + rnd(-20, 20), P.y + rnd(1, 8), P.z + rnd(-50, 46))); } }
    if (C.t > 25 && !C.boom) { C.boom = true; C.left.material = C.dark; const o = C.left.position; for (let i = 0; i < 6; i++) g.later(() => { g.fx.explosion(o.clone().add(new THREE.Vector3(rnd(-12, 12), 3, rnd(-6, 6)))); }, i * 260); sfx.boom(o.distanceTo(g.player.pos) * 0.5); g.shake = Math.max(g.shake, 0.7); g.hud.toast('왼쪽 상륙정이 격침됐다!'); }
    if (C.boom && Math.random() < dt * 9) g.fx.sprite(g.fx.smokeTex, C.left.position.clone().add(new THREE.Vector3(rnd(-10, 10), 5, rnd(-5, 5))), 3.4, 2.4, { grow: 2.2, rise: 3 });
  }
  boxCraft(P) { const g = this.g, c = Math.abs(Math.cos(P.yaw)) < 0.5; const b = (x0, x1, z0, z1, h) => g.colliders.push(new THREE.Box3(new THREE.Vector3(x0, P.y - 1, z0), new THREE.Vector3(x1, P.y + h, z1))); if (!c) return; b(P.x - 15, P.x + 12, P.z - 8.6, P.z - 4.4, 7); b(P.x - 15, P.x + 12, P.z + 4.4, P.z + 8.6, 7); b(P.x - 15, P.x + 11, P.z - 4.4, P.z + 4.4, 2.6); if (g.covers) g.coversDirty = true; }
  toShore(p) { const c = this.cpIndex >= 1 ? this.cpObjs[this.cpIndex] : { x: LZ.x + 20, z: LZ.z }; p.pos.set(c.x + rnd(-3, 3), 0, c.z + rnd(-3, 3)); p.y = p.pos.y = heightAt(p.pos.x, p.pos.z); p.protectT = 4; if (!this.lane) this.lane = 'A'; }
  // ---------- the fight ----------
  assaultUpdate(dt) {
    const g = this.g, mp = g.mp, F = mp ? mp.focusPts() : g.player.alive && !g.player.inJet && !g.player.aboard ? [g.player.pos] : []; if (this.done) return;
    this.tollUpdate(dt, F); if (!this.sent.a && this.craft.t > SAIL - 12) { this.sent.a = 1; this.assaultSpawn(54, new THREE.Vector3(LZ.x + 24, 0, LZ.z)); g.hud.toast('북한군 100여 명이 해안을 지키고 있다!'); }
    const land = F.filter(p => p.x > -790 && p.y < 60), A = land.filter(p => p.x < 130 || p.z < 40), B = land.filter(p => p.x > 130 && p.z > 40);
    if (A.length && !this.waveGo) this.waveGo = true;
    if (A.length && !this.sent.a2) { this.sent.a2 = 1; for (const f of this.factories) if (f.team === 'ally') f.timer = 1; const t = this.escorts[0]; t.activate(); t.reroute(); }
    if (B.length && !this.sent.b) { this.sent.b = 1; this.waveGo = true; this.wave(ROUTE6B, 34, V3(752, 58)); g.hud.toast('고속도로에서 북한군이 달려온다!'); }
    if (this.cpIndex >= CP.fence && !this.sent.c && A.length) { this.sent.c = 1; this.assaultSpawn(30, A[0]); }
    if (this.cpIndex >= CP.runway && !this.sent.g && A.length) { this.sent.g = 1; this.assaultSpawn(26, A[0]); g.hud.toast('활주로에 포격! 엄폐물 사이로 뛰어라'); }
    if (this.cpIndex >= CP.apron && !this.sent.d && A.length) { this.sent.d = 1; this.assaultSpawn(30, A[0]); }
    if (B.length && (this.rokT = (this.rokT ?? 1) - dt) <= 0) { this.rokT = rnd(5, 8); this.roadSquad(B[0]); }
    if (B.some(p => p.x < 520) && !this.sent.f) { this.sent.f = 1; this.wave(ROUTE6B, 20, B[0]); }
    if (B.some(p => p.x < 330) && !this.sent.e) { this.sent.e = 1; this.wave(ROUTE6B, 26, B[0]); }
    if (B.some(p => p.x < 205) && !this.sent.h) { this.sent.h = 1; this.wave(ROUTE6B, 22, B[0]); }
    if (this.phase === 2) this.holdUpdate(dt, F);
    if (land.length && !this.done) this.mortars.barrage(dt, g.mp ? land : [g.player.pos], this.mHit || (this.mHit = (at, d) => this.mortars.hit(at, d)));
    if (this.waveGo && land.length) this.ambushTick(dt); this.capAI(dt);
  }
  // ASSAULT 3 has to take the toll plaza and keep it for half a minute
  tollUpdate(dt, F) {
    const g = this.g; if (this.toll || this.done) return; const near = F.some(p => Math.hypot(p.x - TOLL.x, p.z - TOLL.z) < 30 && p.y < 20); this.tollNear = near; if (!near) return; if (this.tollT === TOLL.s) { g.hud.banner('신공항 톨게이트', `북한군 검문소다 — ${TOLL.s}초 동안 버텨서 점령하라`); sfx.objective(); } this.tollT -= dt;
    if ((this.tollW -= dt) <= 0) { this.tollW = rnd(5, 7); let made = 0; for (let k = 0; k < 20 && made < 7; k++) { const x = TOLL.x - rnd(48, 80), z = rnd(34, 82); if (this.insideBuilding(x, z)) continue; made++; const e = this.unit('nk', x, z, W0, { name: '북한군 검문소 병력', goal: V3(TOLL.x + rnd(-10, 10), TOLL.z + rnd(-8, 8)), alertAlways: true, accuracy: 0.45, damage: 6, runSpeed: 5 }); e.hp = 75; g.enemies.push(e); g.scene.add(e.root); e.sleep = false; } }
    if (this.tollT <= 0) { this.toll = true; g.hud.banner('톨게이트 점령!', '터미널 코어의 보호막이 꺼졌다 — Main Base로 진격!'); sfx.objective(); g.player.shields = 3; g.player.takeInsert(3); }
  }
  // the rest of ASSAULT 3: Korean soldiers running down the expressway behind you
  roadSquad(at) {
    const g = this.g; if (g.allies.filter(e => !e.dead && !e.buddy && e.team === 'ally' && e.pos.x > 120).length > 9) return;
    for (let i = 0; i < 2; i++) { const x = Math.min(925, at.x + rnd(34, 50)), z = rnd(46, 70); if (this.insideBuilding(x, z)) continue; const keep = this.ROUTE; this.ROUTE = ROUTE6B; const r = this.routeFrom(Math.max(1, this.nearestRi({ x: x - 20, z: 55 })), -1, 0, 8); this.ROUTE = keep;
      const e = this.unit('rok', x, z, W0, { name: `국군 ${'김이박최정강조윤장임'[(Math.random() * 10) | 0]} ${['일병', '상병', '병장', '하사'][(Math.random() * 4) | 0]}`, route: r, ri: 0, goal: r[0], alertAlways: true, accuracy: this.rokAcc ?? 0.5, damage: this.rokDmg ?? 7, runSpeed: 4.6, noGrenade: true, holdOnArrive: true }); e.hp = this.rokHp ?? 45; g.allies.push(e); g.scene.add(e.root); e.sleep = false; }
  }
  wave(R, n, at) { const keep = this.ROUTE; this.ROUTE = R; this.assaultSpawn(n, at); this.ROUTE = keep; }
  onCoreDestroyed(core, byPlayer) {
    const g = this.g, f = this.factories.find(q => q.core === core); if (!f || f.team !== 'enemy') return; if (byPlayer) g.player.kills++; sfx.objective();
    if (!f.main) { g.hud.banner('해안 레이더 기지 파괴!', '포격이 약해지고, 터미널 코어의 보호막이 꺼졌다'); this.radar = true; return; }
    if (g.mp && g.mp.isClient) return; this.phase = 2; this.holdT = HOLD; g.hud.banner('Main Base 점령!', `북한군이 되찾으러 온다 — ${HOLD}초 동안 터미널을 지켜라`); this.wave(ROUTE6.slice(0, 9), 1, V3(0, 0)); this.counter = 0;
  }
  holdUpdate(dt, F) { // both assaults hold the terminal against one last counter-attack
    const g = this.g; if ((this.holdT -= dt) <= 0) { this.done = true; this.won = true; this.phase = 3; g.hud.banner('인천 탈환 성공!', '인천국제공항에 태극기가 다시 올랐다'); g.later(() => g.end(true), 3500); return; }
    if ((this.counter -= dt) <= 0 && this.holdT > 6) { this.counter = rnd(3.2, 5.5); const D = [[-150, -84], [-60, -110], [60, -104], [140, 62], [-120, 58], [0, -120]], [x, z] = D[(Math.random() * D.length) | 0];
      for (let i = 0; i < 5; i++) { const a = x + rnd(-6, 6), b = z + rnd(-6, 6); if (this.insideBuilding(a, b)) continue; const e = this.unit('nk', a, b, Math.atan2(-a, -b), { name: '북한군 반격조', goal: V3(rnd(-40, 40), rnd(-14, 14)), alertAlways: true, accuracy: 0.5, damage: 7, runSpeed: 5.2 }); e.hp = 80; g.enemies.push(e); g.scene.add(e.root); e.sleep = false; } } }
  ambushTick(dt) { const g = this.g; if (!g.mp && (g.player.inJet || g.player.aboard || g.player.pos.x < -795)) return; super.ambushTick(this.radar ? dt * 1.05 : dt * 1.3); }
  // ---------- orders, guide, respawn ----------
  laneB() { return this.lane === 'B' && this.g.player.pos.x > -150; }
  dueCore() { const p = this.g.player.pos; return this.factories.find(f => f.team === 'enemy' && !f.core.dead && Math.hypot(f.x - p.x, f.z - p.z) < (f.main ? 34 : 92)) || null; }
  objective4() {
    const g = this.g, p = g.player, core = this.factories.find(f => f.main).core, up = v => v.setY(v.y + 5);
    if (this.phase >= 2) return { text: this.phase === 3 ? '인천 탈환 성공!' : `Main Base를 지켜라 — ${Math.max(0, Math.ceil(this.holdT))}초`, at: null };
    if (p.inJet) return { text: p.inJet.isHeli ? '헬기로 적을 제압하라 · 내리기: C → Z' : '항공 지원: 해안과 활주로의 적을 폭격하라 (공중에서 Z: 비상탈출)', at: core.center() };
    if (p.aboard) return { text: p.aboard.kind === 'craft' ? '해안까지 상륙 중 — 해안의 적을 쏴라!' : '공항고속도로로 강습 중', at: null };
    if (p.pos.x < -1200) return g.mp ? { text: `상륙정 출발까지 ${Math.max(0, Math.ceil(this.sailT ?? 0))}초 (고속도로로 갈 4명은 헬기 옆으로)`, at: V3(-1238, 43, CV.y + 5) } : { text: '상륙정(Z) 또는 헬기(Z)에 타라', at: V3(-1238, 43, CV.y + 5) };
    if (this.steal && this.lane === 'B' && !this.steal.dead && !this.steal.taken && !g.mp && p.pos.distanceTo(this.steal.pos) < 220 && p.pos.x > 520) { if (p.inVehicle === this.steal) this.steal.taken = true; return { text: '북한군 전차를 빼앗아라 (Z)', at: up(this.steal.pos.clone()) }; }
    if (this.lane === 'B' && !this.toll && !this.radar && p.pos.x < 500 && p.pos.x > 60) return { text: this.tollNear ? `톨게이트를 지켜라 — ${Math.ceil(this.tollT)}초` : '신공항 톨게이트를 점령하라', at: up(V3(TOLL.x, TOLL.z)) };
    const due = this.dueCore(); if (due && due.main && !this.mainOpen()) return { text: this.lane === 'B' ? '톨게이트를 먼저 점령하라' : '해안 레이더 기지를 먼저 파괴하라', at: this.lane === 'B' ? up(V3(TOLL.x, TOLL.z)) : V3(-560, -178, 18) };
    if (due) return { text: `${due.name} 코어를 파괴하라`, at: due.core.center().add(new THREE.Vector3(0, 4, 0)) };
    if (this.laneB()) { const c = this.bObjs[this.bIndex + 1]; return c ? { text: `${ro(c.name.replace(/ *\(.*\)/, ''))} 진격하라`, at: up(V3(c.x, c.z)) } : { text: 'Main Base로 들어가라', at: core.center() }; }
    const c = this.cpObjs && this.cpObjs[this.cpIndex + 1]; return c ? { text: `${ro(c.name.replace(/ *\(.*\)/, ''))} 진격하라`, at: up(V3(c.x, c.z)) } : { text: 'Main Base의 코어를 파괴하라', at: core.center() };
  }
  status() { const g = this.g, o = this.objective4(), B = this.laneB(), n = B ? this.bObjs.length : this.CPS.length, i = B ? this.bIndex : this.cpIndex; this.objText = o.text; const step = `인천 탈환 ${this.phase >= 2 ? n : Math.min(n, i + 2)}/${n}${g.notes ? ` · 수첩 ${noteCount()}/${PAGES.length}` : ''}`, key = step + o.text; if (key === this.lastTxt) return; this.lastTxt = key; g.hud.text(g.hud.el.objStep, step); g.hud.text(g.hud.el.objText, o.text); }
  planGuide(pos) {
    const G = this.guide, p = this.g.player; G.deep = false; if (p.aboard || p.inJet || this.phase >= 2) { G.pts = []; return; } if (pos.x < -1200) { G.pts = [[pos.x, pos.z], [-1244, 43]]; return; }
    if (this.lane === 'B' && !this.toll && !this.radar && pos.x < 500 && pos.x > 60) { G.route = ROUTE6B; G.pts = [[pos.x, pos.z], [TOLL.x, 55.5]]; return; }
    const due = this.dueCore(), B = this.laneB(); G.route = B ? ROUTE6B : ROUTE6; const near = (R, q) => { let bi = 0, bd = 1e9; R.forEach(([x, z], i) => { const d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; bi = i; } }); return bi; };
    if (due) { if (pos.distanceTo(due.core.pos) < 60) G.pts = [[pos.x, pos.z]]; else G.plan(pos, near(G.route, due)); G.pts.push([due.x, due.z]); return; }
    const c = B ? this.bObjs[this.bIndex + 1] : this.cpObjs[this.cpIndex + 1]; G.plan(pos, c ? near(G.route, c) : 0);
  }
  // fresh squads follow the front line: they come up from the road behind you
  unlockCp(i, silent) { super.unlockCp(i, silent); if (i < 1) return; const f = this.factories.find(q => q.team === 'ally'), ri = Math.min(ROUTE6.length - 1, this.cpRi[i] + 2); f.ri = ri; f.door = V3(...ROUTE6[ri]); }
  respawnAt() { const p = this.g.player; if (this.lane === 'B' && this.bIndex >= 0) return this.bObjs[this.bIndex]; if (this.cpIndex >= 1) return this.cpObjs[this.cpIndex]; return p.aboard || this.craft.t >= 0 ? { x: LZ.x + 20, z: LZ.z, name: '마시안 해변' } : { x: START.x, z: START.z, name: '항공모함' }; }
  respawn() { const g = this.g, p = g.player, c = this.respawnAt(); p.aboard = null; super.respawn(); if (!this.cpObjs) return; p.pos.set(c.x + rnd(-2, 2), 0, c.z + rnd(-2, 2)); p.y = p.pos.y = heightAt(p.pos.x, p.pos.z); p.yaw = c.x > 60 ? Math.PI / 2 : -Math.PI / 2; g.hud.banner(`재투입: ${c.name}`, '무기는 그대로 · 4초간 보호'); for (const e of g.enemies) if (!g.mp && !e.dead && e.pos.distanceTo(p.pos) < 14) e.damage(999, e.pos, g); for (const e of g.enemies) this.updateSleep(e); }
  metaExtra() { return { ...super.metaExtra(), ct: +Math.min(this.craft.t, 125).toFixed(1), sl: Math.max(0, Math.round(this.sailT ?? 0)), rd: this.radar ? 1 : 0, tl: this.toll ? 1 : 0, tt: Math.round(this.tollT), hp: this.phase, ht: Math.round(this.holdT) }; }
  applyExtra(m) { super.applyExtra(m); if (m.rd !== undefined) { this.radar = !!m.rd; if (m.tl && !this.toll) this.g.hud.banner('톨게이트 점령!', '터미널 코어의 보호막이 꺼졌다'); this.toll = !!m.tl; const near = m.tt < this.tollT; if (Math.abs(m.tt - this.tollT) > 0.9) { this.tollT = m.tt; this.tollNear = near && !this.toll; } } if (m.sl !== undefined && Math.abs(m.sl - (this.sailT ?? 40)) > 1.5) this.sailT = m.sl; if (m.ct !== undefined) { if (this.craft.t < 0 && m.ct >= 0) { this.craft.t = m.ct; this.ht = m.ct; } else if (Math.abs(this.craft.t - m.ct) > 1.5 && m.ct < 120) { this.craft.t = m.ct; this.ht = m.ct; } } if (m.hp !== undefined && m.hp !== this.phase) { this.phase = m.hp; if (m.hp === 2) this.g.hud.banner('Main Base 점령!', `${HOLD}초 동안 터미널을 지켜라`); } if (m.ht !== undefined && this.phase === 2) this.holdT = m.ht; }
  nextStop() { return this.lane === 'B' ? this.bObjs[this.bIndex + 1] : super.nextStop(); }
  clientSetup() { super.clientSetup(); this.pax = []; this.buddies = []; }
  update(dt) {
    const g = this.g, p = g.player; this.rideUpdate(dt); if (g.mp && g.mp.isClient && this.phase === 2) this.holdT -= dt;
    if (this.lane !== 'B' && p.pos.x > 130 && p.pos.z > 40 && !p.inJet && !p.aboard && !(g.intro && g.intro.active)) this.lane = 'B';
    if (this.lane === 'B' && p.alive && !p.inJet && !p.aboard) for (let i = this.bIndex + 1; i < this.bObjs.length; i++) if (Math.hypot(p.pos.x - this.bObjs[i].x, p.pos.z - this.bObjs[i].z) < 24) { this.bIndex = i; if (i) { g.hud.toast(`체크포인트 확보: ${this.bObjs[i].name}`); sfx.objective(); if (!g.mp && i < this.bObjs.length - 1) this.supT = 6; } break; }
    if (!g.mp && this.lane !== 'B' && p.alive && !p.inJet && !p.aboard && p.pos.x > -700 && !(g.intro && g.intro.active)) { const ri = this.nearestRi(p.pos); let k = this.cpIndex; while (k + 2 < this.CPS.length && this.cpRi[k + 1] > ri + 1) k++; if (k > this.cpIndex) this.unlockCp(k); }   // came down by parachute behind the beach
    super.update(dt); if (this.war) this.war.update(dt, this); if (this.lane === 'B') for (const o of this.cpObjs) o.grp.visible = o.grp.visible && !this.laneB();
  }
}
