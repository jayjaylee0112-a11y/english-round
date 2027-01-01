// Mission 4 "서울 탈환": C-17 drop over the National Museum → Namsan (N Seoul Tower jammer) → 숭례문 → Seoul City Hall.
import * as THREE from 'three';
import { Mortars } from './mortar.js';
import { nap, Mission3 } from './mission3.js';
import { heightAt, groundAt, pointInPoly, underFloor, ro } from './world.js';
import { SEOUL, roofSpots } from './world4.js';
import { makeBattleAbrams, makeBattleT90, makeJeep } from './vehicles.js';
import { WEAPONS } from './player.js';
import { sfx } from './audio.js';
import { addBuddy, squadHp, squadBar } from './miller.js';
import { Drums } from './fun5.js';

const V3 = (x, z, y) => new THREE.Vector3(x, y ?? heightAt(x, z), z);
import { STATION, UNDER_PATH, underStation } from './station.js';
import { ROUTE4, FACT4, CPS4, NK_TANKS4, ROK_TANKS4, JEEPS4, TOP_RI4, ZIPS4, ESCORT4 } from './route4.js';

// ---------- route guide: glowing chevrons on the ground from the player to the next objective (H toggles) ----------
export class RouteGuide {
  constructor(scene, route) {
    this.route = route;
    const s = new THREE.Shape(); s.moveTo(-0.9, -0.5); s.lineTo(0, 0.45); s.lineTo(0.9, -0.5); s.lineTo(0.9, -0.05); s.lineTo(0, 0.9); s.lineTo(-0.9, -0.05); s.closePath();
    const geo = new THREE.ShapeGeometry(s); geo.rotateX(-Math.PI / 2); geo.rotateY(Math.PI); // points along +z
    const mat = new THREE.MeshBasicMaterial({ color: 0xffc83a, transparent: true, opacity: 0.85, depthWrite: false, fog: false });
    this.N = 110; this.mesh = new THREE.InstancedMesh(geo, mat, this.N); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.mesh.count = 0;
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.N * 3), 3);
    scene.add(this.mesh); this.on = true; this.t = 0; this.pts = [];
    addEventListener('keydown', e => { if (e.code === 'KeyH' && !e.repeat && (!window.__game || window.__game.state === 'play')) { this.on = !this.on; this.mesh.visible = this.on; } });   /* not while you write your name in the lobby */
  }
  // polyline from the player along the route toward route index tri
  plan(p, tri) {
    let bi = 0, bt = 0, bd = 1e9; // nearest point on the route
    for (let i = 0; i < this.route.length - 1; i++) { const [ax, az] = this.route[i], [bx, bz] = this.route[i + 1]; const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1; let t = ((p.x - ax) * dx + (p.z - az) * dz) / L2; t = Math.max(0, Math.min(1, t)); const d = Math.hypot(ax + dx * t - p.x, az + dz * t - p.z); if (d < bd) { bd = d; bi = i; bt = t; } }
    const pts = [[p.x, p.z]]; const [ax, az] = this.route[bi], [bx, bz] = this.route[bi + 1]; pts.push([ax + (bx - ax) * bt, az + (bz - az) * bt]);
    if (tri <= bi) for (let i = bi; i >= tri; i--) pts.push(this.route[i]); else for (let i = bi + 1; i <= tri; i++) pts.push(this.route[i]);
    // join the line a few metres ahead, so the first arrows never point sideways or back at the player
    let k = 1, left = Math.min(9, 3 + bd * 0.6); while (k < pts.length - 1) { const [x0, z0] = pts[k], [x1, z1] = pts[k + 1], L = Math.hypot(x1 - x0, z1 - z0); if (L > left) { pts[k] = [x0 + (x1 - x0) * left / L, z0 + (z1 - z0) * left / L]; break; } left -= L; pts.splice(k, 1); }
    this.pts = pts; this.deep = false;
  }
  // through the City Hall station: from the nearest point of the underground line to the plaza
  planUnder(p) {
    const U = UNDER_PATH; let bi = 0, bd = 1e9, bx = 0, bz = 0; for (let i = 0; i < U.length - 1; i++) { const [ax, az] = U[i], [cx, cz] = U[i + 1], dx = cx - ax, dz = cz - az, t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.z - az) * dz) / (dx * dx + dz * dz))), x = ax + dx * t, z = az + dz * t, d = Math.hypot(x - p.x, z - p.z); if (d < bd) { bd = d; bi = i; bx = x; bz = z; } }
    this.pts = [[p.x, p.z], [bx, bz], ...U.slice(bi + 1)]; this.deep = true;
  }
  update(dt, p) {
    if (!this.on) { this.mesh.count = 0; return; } this.t += dt; const floor = (x, z) => { const u = this.deep ? underFloor(x, z) : null; return u === null ? heightAt(x, z) : u; }; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
    const step = 4, phase = (this.t * 6) % step; let n = 0, acc = -phase + 3;
    for (let k = 0; k < this.pts.length - 1 && n < this.N; k++) { const [ax, az] = this.pts[k], [bx, bz] = this.pts[k + 1]; const L = Math.hypot(bx - ax, bz - az); if (L < 0.01) continue; const yaw = Math.atan2(bx - ax, bz - az); q.setFromAxisAngle(up, yaw);
      while (acc < L && n < this.N) { const x = ax + (bx - ax) * acc / L, z = az + (bz - az) * acc / L; const d = Math.hypot(x - p.x, z - p.z);
        m.compose(new THREE.Vector3(x, floor(x, z) + (this.deep ? 0.12 : 0.28), z), q, new THREE.Vector3(1, 1, 1).multiplyScalar(1 + Math.min(1.5, d / 120))); this.mesh.setMatrixAt(n, m);
        const f = Math.max(0.25, 1 - d / 420); col.setRGB(f, f * 0.78, f * 0.23); this.mesh.setColorAt(n, col); n++; acc += step; }
      acc -= L; }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true;
  }
}

const CP = { cable: 2, tower: 3, zip: 4, station: 5, plaza: 6 };   // checkpoint numbers in CPS4
const rnd = (a, b) => a + Math.random() * (b - a);
const FULL_AI = 22;   // soldiers near you that aim, take cover and shoot at the same time
export class Mission4 extends Mission3 {
  constructor(game) { super(game); this.ROUTE = ROUTE4; this.CPS = CPS4; this.FACT = FACT4; this.spread = 14; this.topRi = TOP_RI4; this.noBaseAt = [CP.cable, CP.zip, CP.station, CP.plaza];   // no building on top of the station stairs
   
    this.rokHp = 45; this.rokAcc = 0.07; this.rokDmg = 4; this.rokLose = 0.91; this.nkVsUnit = 5; this.allyTankInf = 0.05; this.rokVsUnit = 0.5; this.baseSafe = true; }   // ROK lose ~10 for every NK
  // ---- the NK mass assault: from the moment you land, a human wave rolls down the route at you ----
  assaultSpawn(n, at) {
    const g = this.g, RT = this.ROUTE; const pri = this.nearestRi(at); let made = 0;
    for (let t = 0; t < n * 3 && made < n; t++) {
      const ri = Math.max(0, pri - 3 - ((Math.random() * (this.deep || 3)) | 0)); const [x0, z0] = RT[ri], [x1, z1] = RT[Math.max(0, ri - 1)]; const L = Math.hypot(x1 - x0, z1 - z0) || 1;
      const off = (Math.random() - 0.5) * (t < n ? 50 : 20); const x = x0 + (z1 - z0) / L * off, z = z0 - (x1 - x0) / L * off;
      if (this.insideBuilding(x, z)) continue;
      const yaw = Math.atan2(at.x - x, at.z - z), hold = this.holding, put = () => { const keep = this.ROUTE; this.ROUTE = RT; const r = this.routeFrom(ri, 1, RT.length - 1, 18); this.ROUTE = keep;
      const e = this.unit('nk', x, z, yaw, { name: '북한군 돌격병', route: r, ri: 0, goal: r[0], alertAlways: true, accuracy: 0.34, damage: 6, runSpeed: 4.6 }); e.hp = 70; e.wave = true;
      g.enemies.push(e); g.scene.add(e.root); if (hold) { e.held = true; nap(e, g); } else { e.sleep = false; this.updateSleep(e, true); e.rise(1 + Math.random() * 1.6); } }; if (hold) put(); else this.soon(put); made++;
    }
    return made;
  }
  // ---- ambushes: small groups burst out of alleys, from behind corners, out of station doors — left, right, ahead, behind ----
  // a raid starts at a random moment 40–90 s after the last one, and has a random size: one to three men at a time, from a new place each time
  ambushTick(dt) {
    const g = this.g; if (!this.waveGo || this.done || this.ambushOff) return;
    this.raidT -= dt; if (!this.raid) { if (this.raidT > 0) return; const mp = g.mp && g.mp.isHost ? g.mp.focusPts().length : 1; this.raid = { left: Math.round(rnd(3, 9) * (1 + (mp - 1) * 0.35)), t: 0, first: true }; this.raidT = rnd(40, 90); }
    const q = this.raid; if ((q.t -= dt) > 0) return; if (q.left <= 0) { this.raid = null; return; }
    const F = g.mp && g.mp.isHost ? g.mp.focusPts() : g.player.alive && !g.player.zip ? [g.player.pos] : []; if (!F.length) { q.t = 1; return; }
    let busy = 0; for (const e of g.enemies) if (!e.dead && !e.sleep) for (const p of F) if (Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < 75 && Math.abs(e.pos.y - p.y) < 12) { busy++; break; } if (busy > 20 + F.length * 6) { q.t = 2; return; }   // enough on your hands already
    const c = F[(Math.random() * F.length) | 0], n = Math.min(q.left, 1 + ((Math.random() * 3) | 0)), at = this.popUp(c, n); if (!at) { q.t = 1; if ((q.miss = (q.miss || 0) + 1) > 12) this.raid = null; return; } q.left -= at.n; q.t = rnd(1.5, 6.5);
    if (g.mp) return; const p = g.player; let a = Math.atan2(-(at.x - p.pos.x), -(at.z - p.pos.z)) - p.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); const dist = Math.hypot(at.x - p.pos.x, at.z - p.pos.z);
    if (q.first) { q.first = false; if (g.story) g.story.raid(); }
    if ((this.sayT || 0) < this.t) { this.sayT = this.t + 7; const d = Math.abs(a) < 0.8 ? '앞' : Math.abs(a) > 2.35 ? '뒤' : a > 0 ? '왼쪽' : '오른쪽'; g.hud.toast(at.roof ? `${d} 옥상에 북한군이다!` : at.under ? `${d}에서 북한군이 뛰쳐나온다!` : `${d} 골목에서 북한군이다!`); }
  }
  roofMan(r) { const g = this.g, e = this.unit('nk', r.x, r.z, r.yaw, { name: '북한군 옥상 소총수', hold: true, crouch: true, accuracy: 0.6, damage: 6, range: 70, alertAlways: true, noGrenade: true, y: r.y }); e.pos.y = r.y; e.roofY = r.y; e.hp = 70; g.enemies.push(e); g.scene.add(e.root); return e; }
  popUp(c, n) {
    const g = this.g, eye = c.clone().setY(c.y + 1.5), under = underStation(c.x, c.y, c.z); let spot = null;
    if (under) { const L = STATION.pops.filter(([x, z, y]) => { const d = Math.hypot(x - c.x, z - c.z); return Math.abs(y - c.y) < 4 && d > 11 && d < 75; }).sort(() => Math.random() - 0.5); const hid = L.find(([x, z, y]) => !g.los(eye, new THREE.Vector3(x, y + 1.4, z))); const q = hid || L.find(([x, z]) => Math.hypot(x - c.x, z - c.z) > 24); if (q) spot = { x: q[0], z: q[1], y: q[2], r: 1.2 }; }
    else for (let t = 0; t < 22 && !spot; t++) { const a = Math.random() * 6.283, d = 24 + Math.random() * 30, x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d, y = heightAt(x, z); if (Math.abs(y - c.y) > 9 || this.insideBuilding(x, z)) continue; if (t < 17 && g.los(eye, new THREE.Vector3(x, y + 1.4, z))) continue; if (t >= 17 && d < 38) continue; spot = { x, z, y: undefined, r: 2.6 }; }
    if (!under && Math.random() < 0.3) { const L = (this.roofs || []).filter(r => { const d = Math.hypot(r.x - c.x, r.z - c.z); return d > 16 && d < 48 && !this.g.enemies.some(e => !e.dead && e.roofY !== undefined && Math.hypot(e.pos.x - r.x, e.pos.z - r.z) < 3); }); if (L.length) { const r = L[(Math.random() * L.length) | 0], e = this.roofMan(r); e.popup = true; e.sleep = false; e.rise(1.1); return { x: r.x, z: r.z, n: 1, under: false, roof: true }; } }
    if (!spot) return null; let made = 0;
    for (let t = 0; t < n * 3 && made < n; t++) { const x = spot.x + (Math.random() - 0.5) * 2 * spot.r, z = spot.z + (Math.random() - 0.5) * 2 * spot.r; if (spot.y === undefined && this.insideBuilding(x, z)) continue;
      const e = this.unit('nk', x, z, Math.atan2(c.x - x, c.z - z), { name: '북한군 기습조', goal: c.clone(), alertAlways: true, accuracy: 0.45, damage: 7, runSpeed: 4.9, y: spot.y }); if (spot.y !== undefined) e.pos.y = spot.y; e.hp = 80; e.popup = true; g.enemies.push(e); g.scene.add(e.root); e.sleep = false; if (spot.y === undefined) e.rise(0.9); made++; }
    return made ? { x: spot.x, z: spot.z, n: made, under } : null;
  }
  get playerDmg() { const k = this.cpIndex; return k < 1 ? 0.28 : k >= CP.cable && k < CP.station ? 0.5 : 0.42; }   // measured with a test bot: the human wave killed it twice a game, the road from the cable to Sejong-daero never did
  isDeep() { const p = this.g.player.pos; return underStation(p.x, p.y, p.z) && p.y < heightAt(p.x, p.z) - 24; }
  enemyLeft() { const g = this.g, p = g.player.pos; let n = 0; for (const e of g.enemies) if (!e.dead && (e.wave || Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < 170)) n++; return n; }
  metaExtra() { return { sq: squadHp(this.buddies) }; }
  applyExtra(m) { if (m.sq) this.sq = m.sq; }
  // soldiers inside the station only wake for somebody on their own floor, so the plaza and the tunnels never run at the same time
  updateSleep(e, force) {
    if ((this.g.map !== 4 && !(this.g.map === 6 && e.roofY !== undefined)) || !e.cfg.hold || e.cfg.y === undefined) return super.updateSleep(e, force);
    const F = this.g.mp && this.g.mp.isHost ? this.g.mp.focusPts() : [this.g.player.pos], near = F.some(p => Math.abs(p.y - e.pos.y) < (this.g.map === 6 ? 120 : e.roofY !== undefined ? 24 : 13) && Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < (this.g.map === 6 ? 130 : e.sleep ? 85 : 95));
    if (near && (e.sleep || force)) { e.sleep = false; e.root.visible = true; if (!e.root.parent) this.g.scene.add(e.root); e.pos.y = e.roofY ?? groundAt(e.pos.x, e.pos.z, e.pos.y); } else if (!near && (!e.sleep || force)) nap(e, this.g);
  }
  // the wave waits out of sight until somebody is about to touch down (it used to reach the museum while you were still falling)
  landing() {
    const g = this.g, mp = g.mp; if (mp && mp.isHost) return mp.targets().some(a => a.pos.y - heightAt(a.pos.x, a.pos.z) < 90);
    const I = g.intro; return !(I && I.active) || (I.stage !== 'plane' && g.player.pos.y - heightAt(g.player.pos.x, g.player.pos.z) < 90);
  }
  boss() { const p = this.g.player.pos; return this.g.map === 4 && underStation(p.x, p.y, p.z) ? null : super.boss(); }
  assaultUpdate(dt) {
    const g = this.g; if (g.map !== 4) return;
    if (!this.waveGo && this.landing()) { this.waveGo = true; for (const e of g.enemies) if (e.held) { e.held = false; this.updateSleep(e, true); e.rise(0.8 + Math.random() * 2.2); } this.waveBan = 3.5; }
    if (this.waveBan > 0 && (this.waveBan -= dt) <= 0) { g.hud.banner('북한군 대군이 밀려온다!', 'Enemy human wave incoming — 엄폐하고 막아라'); sfx.objective(); }
    if (this.cpIndex >= CP.tower && this.escorts && !this.escorts[0].active) { const F = g.mp && g.mp.isHost ? g.mp.focusPts() : [g.player.pos], [lx, lz] = this.CPS[CP.zip]; if (F.some(p => Math.hypot(p.x - lx, p.z - lz) < 270)) this.escorts.forEach((t, i) => { if (i && F.length < 5) return; t.activate(); t.reroute(); }); }
    this.ambushTick(dt); this.capAI(dt); if (this.mortars && g.map === 4 && this.waveGo && !this.done && !(g.mp && g.mp.isClient)) this.mortars.barrage(dt, g.mp ? g.mp.focusPts() : [g.player.pos], this.mHit || (this.mHit = (at, d) => this.mortars.hit(at, d)));
  }
  capAI(dt) { const g = this.g;
    // full AI only for the nearest attackers; the others run on in plain sight as cheap "lite" soldiers until they get close
    if ((this.capT = (this.capT || 0) - dt) > 0) return; this.capT = 0.4;
    const F = g.mp && g.mp.isHost ? g.mp.focusPts() : [g.player.pos], cap = FULL_AI * Math.min(3, Math.max(1, Math.ceil(F.length / 4))); const list = [], posts = [];
    for (const e of g.enemies) { if (e.popup && e.sleep && !e.dead) { e.dead = true; e.deadT = 99; continue; } /* left far behind: gone */ if (e.dead || e.sleep || e.cfg.hold) { e.lite = false; if (!e.cfg.hold || e.dead || e.sleep) e.lag = false; else { let d = 1e9; for (const p of F) d = Math.min(d, Math.hypot(e.pos.x - p.x, e.pos.z - p.z)); e._fd = d - (e.lag ? 0 : 3); posts.push(e); } continue; } let d = 1e9; for (const p of F) d = Math.min(d, Math.hypot(e.pos.x - p.x, e.pos.z - p.z)); e._fd = d - (e.lite ? 0 : 6); e.lag = false; list.push(e); }
    list.sort((a, b) => a._fd - b._fd);
    /* men who stay at their post think every frame only when they are close; the far ones every third frame (main.js unitStep) */ posts.sort((a, b) => a._fd - b._fd); for (let i = 0; i < posts.length; i++) posts[i].lag = i >= 12 && posts[i]._fd > 30;
    for (let i = 0; i < list.length; i++) { const e = list[i], lite = i >= cap && e._fd > (this.fullNear || 22); if (e.lite && !lite) { e.lite = false; e.setState(e.cfg.goal ? 'advance' : 'seekCover', g); } else if (lite && !e.lite) { e.lite = true; if (e.cover) { e.cover.taken = null; e.cover = null; } } }
  }
  insideBuilding(x, z) { // keep loot and spawns out of the extruded OSM buildings
    for (const b of SEOUL.buildings) { if (Math.abs(b.cx - x) > 40 || Math.abs(b.cz - z) > 40) continue; if (pointInPoly(b.P, x, z)) return true; } return false;
  }
  // ---- red drums along the way: always at the same places, so everybody in a room sees the same ones ----
  makeDrums(lines) {
    this.supT = 0; if (this.fun) { this.fun.reset(); return; } let s = 4177; const R = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296), P = []; R();
    const near = (x, z, L, r) => L.some(q => Math.hypot(q[0] - x, q[1] - z) < r), solid = (x, z) => [[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]].some(([a, b]) => this.insideBuilding(x + a, z + b)), cars = [...NK_TANKS4, ...JEEPS4, ...ESCORT4];
    for (const L of lines) { let acc = 30; for (let i = 1; i < L.length; i++) { const [ax, az] = L[i - 1], [bx, bz] = L[i], d = Math.hypot(bx - ax, bz - az) || 1; for (let u = 8; u < d; u += 16) { if ((acc += 16) < 74) continue; for (let t = 0; t < 7; t++) { const o = (R() < 0.5 ? -1 : 1) * (4.5 + R() * 5.5), x = ax + (bx - ax) * u / d - (bz - az) / d * o, z = az + (bz - az) * u / d + (bx - ax) / d * o, n = 1 + (R() * 3.5 | 0);
      if (solid(x, z) || near(x, z, this.CPS, 11) || near(x, z, P, 16) || (this.g.map === 4 && (near(x, z, cars, 8) || Math.hypot(x + 195, z + 318) < 45 || (z < -2170 && z > -2345 && Math.abs(x + 430) < 70)))) continue; P.push([x, z, n]); acc = 0; break; } } } }
    this.fun = new Drums(this.g, P, 170); this.fun.reset();
  }
  splash(pos, R, dInf, dVeh, src, dv) { super.splash(pos, R, dInf, dVeh, src, dv); if (this.fun && dInf > 90) this.fun.boomAt(pos, Math.min(4.5, R * 0.6), src === 'player' || src === 'playerTank'); }
  // supplies fall ahead of you a few seconds after a checkpoint (alone only: in a room everybody would see his own crate)
  unlockCp(i, silent = false) { const was = this.cpIndex; super.unlockCp(i, silent); if (this.cpIndex > was && !silent && i > 0 && i < this.CPS.length - 1 && !this.g.mp && this.g.map !== 5) this.supT = 6; }
  nextStop() { return this.cpObjs && this.cpObjs[this.cpIndex + 1]; }
  supplies(dt) { const g = this.g, p = g.player; if (!(this.supT > 0) || (this.supT -= dt) > 0) return; const c = this.nextStop(); this.supT = !c || (p.alive && !p.zip && !p.aboard && !p.inJet && !p.underground && !(g.intro && g.intro.active) && this.fun.supply(p.pos, c)) ? 0 : 2; }
  // one AR-INF per game, never at the same place: somewhere on the second half of the way, off the usual finds. In a room everybody finds it at the same place
  hideInf(from = 0.35) {
    const g = this.g, L = this.loot; if (!L || !L.length) return; let s = g.mp && g.mp.code ? [...String(g.mp.code)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) : (Math.random() * 4294967296) >>> 0; const R = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); R();
    for (let t = 0; t < 60; t++) { const [x, z] = L[Math.min(L.length - 1, Math.floor((from + R() * (1 - from)) * L.length))], a = R() * 6.283, d = 7 + R() * 7; let free = true; for (let k = 2; k <= d + 1 && free; k++) if (this.insideBuilding(x + Math.cos(a) * k, z + Math.sin(a) * k)) free = false;
      if (!free || (g.map === 6 && x + Math.cos(a) * d < -742)) continue; this.spawnDrop({ type: 'arinf', mag: WEAPONS.arinf.mag, reserve: WEAPONS.arinf.mag * 3 }, new THREE.Vector3(x + Math.cos(a) * d, 0, z + Math.sin(a) * d)); return; }
  }
  lootSpots() {
    const out = []; const R = (() => { let s = 4242; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();
    const RT = this.ROUTE; for (let i = 0; i < RT.length - 1; i++) { const [ax, az] = RT[i], [bx, bz] = RT[i + 1]; if (Math.hypot(bx - ax, bz - az) < 1) continue; const L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L;
      for (let s = 8; s < L; s += 26) { const side = R() < 0.5 ? -1 : 1, off = 6 + R() * 16; const x = ax + (bx - ax) * s / L + nx * off * side, z = az + (bz - az) * s / L + nz * off * side; if (!this.insideBuilding(x, z)) out.push([x, z]); } }
    return out;
  }
  // an allied tank that keeps to the player's pace; it waits at `ex` as long as stay() says so
  escortTank(x, z, yaw, name, lane, ex, stay) {
    const g = this.g, t = makeBattleAbrams(g, V3(x, z), yaw, [], name); t.active = false; t.root.visible = false; t.box.makeEmpty(); if (t.box.parts) for (const q of t.box.parts) q.makeEmpty();
    t.drivable = true; t.hp = t.maxHp = 620; t.reload = 6.5; t.vsTank = 0.6; t.shellDmg = 170; t.bigGun = true; t.turnRate = 0.9; this.crewed(t, lane); const go = t.drive, re = t.reroute; t.reroute = () => { re(); for (const w of t.path) w.hold = () => stay() && Math.hypot(w.x - ex[0], w.z - ex[1]) < 27; }; t.reroute();
    t.drive = (dt, gm) => { let near = 1e9, q = null; for (const f of gm.mp && gm.mp.isHost ? gm.mp.focusPts() : [gm.player.pos]) { const d = Math.hypot(f.x - t.pos.x, f.z - t.pos.z); if (d < near) { near = d; q = f; } }
      const ahead = q && this.nearestRi(t.pos) <= this.nearestRi(q); if (!q || (ahead && near > 24)) { t.vel = Math.max(0, t.vel - dt * 5); return; } t.speed = ahead ? 3.6 : near > 30 ? 7.5 : 5; go.call(t, dt, gm); }; return t;
  }
  setup() {
    const g = this.g; this.clearAll(); g.allies = [];
    if (this.factories) for (const f of this.factories) { g.scene.remove(f.grp); g.scene.remove(f.core.root); }
    g.colliders.length = 0; if (g.chunks) g.chunks.extra = new Map(); g.colliders.push(...(g.landmarkBoxes || [])); if (g.chunks) for (const c of g.chunks.chunks.values()) if (c.col && c.props) g.colliders.push(...c.props.boxes);
    this.factories = FACT4.map(f => this.buildFactory(f));
    // NK garrisons at the three strongpoints, ROK troops at the museum rally point
    const ring = (cx, cz, n, r, cfg) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + 0.3; let x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (this.insideBuilding(x, z)) { x = cx + Math.cos(a) * r * 0.5; z = cz + Math.sin(a) * r * 0.5; }
      const e = this.unit('nk', x, z, Math.atan2(-Math.cos(a), -Math.sin(a)) + Math.PI, { hold: true, crouch: false, accuracy: 0.85, range: 90, alertAlways: false, ...cfg }); g.enemies.push(e); g.scene.add(e.root); } };
    ring(520, -1300, 7, 22, {}); ring(-560, -1860, 5, 20, {}); ring(-40, -915, 3, 12, {}); ring(-500, -1760, 2, 12, { name: '북한군 기관총수', drop: 'ci789' }); ring(-150, -650, 3, 14, {});
    // riflemen on the low roofs along the way
    this.roofs = this.g.map === 4 ? roofSpots((x, z) => CLEAR4.some(([a, b, r]) => Math.hypot(a - x, b - z) < r + 6)) : [];
    { let k = 0; for (const r of this.roofs) { if (r.k % 3) continue; this.roofMan(r); if (++k >= 14) break; } }
    // 시청역 underground fortress + Seoul Plaza defence lines
    for (const d of STATION.defenders) { const e = this.unit('nk', d.x, d.z, d.yaw, { hold: true, crouch: true, accuracy: 0.8, range: 70, alertAlways: false, y: d.y, ...d.cfg }); e.pos.y = d.y; g.enemies.push(e); g.scene.add(e.root); }
    for (let i = 0; i < 6; i++) { const x = -218 + (i % 3) * 12, z = -322 - Math.floor(i / 3) * 8; const e = this.unit('rok', x, z, Math.PI, { name: `국군 ${['김', '이', '박', '최', '정', '강'][i]} ${['병장', '상병', '하사', '일병', '상병', '병장'][i]}`, hold: true, alertAlways: true, noGrenade: true, accuracy: 0.25, damage: 4 }); e.hp = 60; g.allies.push(e); g.scene.add(e.root); }
    this.buddies = []; addBuddy(this, 'miller', -199, -326); addBuddy(this, 'kang', -190, -326); addBuddy(this, 'park', -183, -324);
    for (const f of this.factories) if (f.team === 'enemy') for (let i = 0; i < 3; i++) this.spawn(f, true);
    // armour: T-90s dug in on the big roads, 4 ROK Abrams at the museum (any can be driven), Humvees to cover the long stretches
    const nkSpots = NK_TANKS4;
    this.nkTanks = nkSpots.map(([x, z], i) => { const t = makeBattleT90(g, V3(x, z), Math.PI * (i % 2 ? 0.1 : -0.1), [{ x, z: z + 0.3, hold: () => true }]); t.name = `적 전차 T-90 (${i + 1})`; t.hp = t.maxHp = 480; t.vsTank = 0.55; t.vsInf = 0.3; t.shellDmg = 170; t.bigGun = true; return t; });
    this.cpRi = this.CPS.map(([x, z]) => this.nearestRi({ x, z }));
    // ROK crews: tanks and two gun trucks roll up the route behind the front line; get in any of them with E
    this.allyTanks = ROK_TANKS4.map(([x, z], i) => { const t = makeBattleAbrams(g, V3(x, z), Math.PI, [], `국군 전차 ${i + 1}호 (승무원)`); t.drivable = true; t.hp = t.maxHp = 420; t.reload = 7.0; t.vsTank = 0.5; t.shellDmg = 170; t.bigGun = true; t.speed = 4.2; t.turnRate = 0.8; this.crewed(t); return t; });
    this.jeeps = JEEPS4.map(([x, z], i) => { const crew = false; const j = makeJeep(g, V3(x, z), Math.PI, crew ? `국군 험비 ${i + 1}호 (승무원)` : `험비 ${i + 1}`, crew); if (crew) this.crewed(j); return j; });
    // the tank that meets you under the zipline and fights beside you to City Hall Station (a second one for bigger rooms)
    this.escorts = ESCORT4.map(([x, z], i) => this.escortTank(x, z, 2.56, `국군 호위 전차 ${i + 1}호 (승무원)`, i ? -4 : 4, this.CPS[CP.station], () => this.cpIndex < CP.station));
    g.vehicles = [...this.allyTanks, ...this.nkTanks, ...this.jeeps, ...this.escorts, ...this.factories.map(f => f.core)];
    // loot along the route
    if (!this.loot) this.loot = this.lootSpots();
    const R = (() => { let s = 99; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();
    const table = [['m4', 26], ['ak', 14], ['ar15', 5], ['k13', 6], ['ci789', 4], ['amr', 8], ['rpg', 11], ['magnum', 3], ['ammo', 16]]; const tot = table.reduce((a, b) => a + b[1], 0);
    this.pickups = [];
    for (const [x, z] of this.loot) { let r = R() * tot, type = 'm4'; for (const [k, w] of table) { if ((r -= w) < 0) { type = k; break; } }
      if (type === 'ammo') this.pickups.push(this.makePickup({ kind: 'ammo', x, z })); else this.spawnDrop({ type, mag: WEAPONS[type].mag, reserve: type === 'rpg' ? 3 : WEAPONS[type].mag * 3 }, new THREE.Vector3(x, 0, z)); }
    this.makeDrums([ROUTE4]); this.hideInf(); for (const [x, z] of [[-210, -312], [-182, -312]]) this.pickups.push(this.makePickup({ kind: 'ammo', x, z }));
    for (const l of STATION.loot) { if (l.kind) this.pickups.push(this.makePickup({ kind: l.kind, x: l.x, z: l.z, y: l.y })); else this.spawnDrop({ type: l.type, mag: WEAPONS[l.type].mag, reserve: l.type === 'rpg' ? 4 : WEAPONS[l.type].mag * 4, atY: l.y }, new THREE.Vector3(l.x, 0, l.z)); }
    this.pool = { nk: [], rok: [], us: [] }; this.capture = 0; this.t = 0; this.sleepT = 0; this.combatT = 0; this.cullT = 0; this.done = false; this.phase = 0;
    this.lastTxt = '';
    this.makeCheckpoints();
    if (g.map === 4) { if (!this.mortars) this.mortars = new Mortars(g); this.mortars.clear(); this.mortars.place('rok', [[-186, -324, Math.PI], [-206, -314, Math.PI], [-510, -2006, Math.PI]]); this.mortars.place('nk', [[-152, -560], [-128, -640], [-444, -2118], [-404, -2136]]); }
    if (g.chunks) g.chunks.dirty = true;
    if (g.map === 4 && !(g.mp && g.mp.isClient)) { this.waveGo = false; this.waveBan = 0; this.raid = null; this.raidT = rnd(30, 60); this.sayT = 0; this.holding = true; this.deep = 9; this.assaultSpawn(100, new THREE.Vector3(-195, 0, -300)); this.deep = 3; this.holding = false;
      for (const f of this.factories) if (f.team === 'enemy') f.timer = Infinity; }   // one tsunami of ~100, then what you kill stays dead
  }
  // one short order at a time instead of the whole plan
  // an enemy core right by the checkpoint you just reached comes first, so nobody has to walk a kilometre back for it at the end
  dueCore() { if (!(this.cpIndex >= 0)) return null; const p = this.g.player.pos, r = this.cpRi[this.cpIndex]; return this.factories.find(f => f.team === 'enemy' && !f.core.dead && f.core.pos.distanceTo(p) < (f.ri >= r - 1 ? 260 : 75)) || null; }
  rideNow() { return this.g.map !== 4 ? null : this.cpIndex === CP.cable ? ZIPS4[0] : this.cpIndex === CP.tower && !this.dueCore() ? ZIPS4[1] : null; }
  objective4() {
    const c = this.cpObjs && this.cpObjs[this.cpIndex + 1], p = this.g.player.pos, core = this.factories.filter(f => f.team === 'enemy' && !f.core.dead).sort((a, b) => a.core.pos.distanceTo(p) - b.core.pos.distanceTo(p))[0];
    const due = this.dueCore(); if (due) return { text: `${due.name} 코어를 파괴하라`, at: due.core.center().add(new THREE.Vector3(0, 6, 0)) };
    if (core && (core.core.pos.distanceTo(p) < 75 || !c)) return { text: `${core.name} 코어를 파괴하라`, at: core.core.center().add(new THREE.Vector3(0, 6, 0)) };
    if (!c) return { text: '북한군 지휘소를 모두 파괴했다', at: null };
    const zp = this.g.player.zip; if (zp) return { text: zp.k ? '집라인으로 세종대로까지 — 아래 적을 쏴라!' : '케이블로 남산타워까지 올라가는 중', at: null };
    const ride = this.rideNow(); if (ride) { const [x, z] = ride.pts[0]; return { text: ride === ZIPS4[1] ? '집라인을 타고 세종대로로 내려가라 (Z)' : '케이블을 타고 남산타워로 올라가라 (Z)', at: V3(x, z).setY(heightAt(x, z) + 5) }; }
    if (this.cpIndex === CP.station && underStation(p.x, p.y, p.z)) { const P = this.guide && this.guide.deep ? this.guide.pts : null; let q = null; if (P) for (const [x, z] of P) if (Math.hypot(x - p.x, z - p.z) > 9) { q = [x, z]; break; } return { text: '시청역 지하 요새를 뚫고 서울광장으로 나가라', at: q ? new THREE.Vector3(q[0], (underFloor(q[0], q[1]) ?? p.y) + 2, q[1]) : null }; }
    return { text: this.cpIndex === CP.station ? '시청역 지하 요새를 뚫고 서울광장으로 나가라' : `${ro(c.name.replace(/ *\(.*\)/, ''))} 진격하라`, at: V3(c.x, c.z).setY(heightAt(c.x, c.z) + 4) };
  }
  marker() { if (this.g.intro && this.g.intro.active) return null; return this.objective4().at; }
  status(left, total, rok, nk) {
    const g = this.g; if (g.intro && g.intro.active) return; const o = this.objective4(); this.objText = o.text;
    const txt = `${o.text} · 남은 코어 ${left}/${total}`, step = `작전 목표 ${Math.min(this.CPS.length, this.cpIndex + 2)}/${this.CPS.length}`; const key = step + txt; if (key === this.lastTxt) return; this.lastTxt = key;
    if (this.lastStep !== step) { this.lastStep = step; g.hud.objective(txt, 1, 1); } g.hud.text(g.hud.el.objStep, step); g.hud.text(g.hud.el.objText, txt); void rok; void nk;
  }
  // route index of the front line: vehicles stop a little short of the next checkpoint the player hasn't reached
  frontRi() { const k = this.cpIndex + 1; return k < this.cpRi.length ? this.cpRi[k] : 0; }
  routePath(fromRi, lane = 0) { const out = [], ROUTE4 = this.ROUTE; for (let ri = fromRi; ri >= 0; ri--) { const [ax, az] = ROUTE4[Math.min(ROUTE4.length - 1, ri + 1)], [bx, bz] = ROUTE4[Math.max(0, ri - 1)]; const L = Math.hypot(bx - ax, bz - az) || 1; const x = ROUTE4[ri][0] + (bz - az) / L * lane, z = ROUTE4[ri][1] - (bx - ax) / L * lane; out.push({ x, z, ri, hold: () => ri <= this.frontRi() + 2 && this.cpIndex + 1 < this.cpRi.length }); } return out; }
  crewed(v, side) { if (side === undefined) this.lanes = (this.lanes || 0) + 1; const lane = side ?? [-4, 4, -1.5, 1.5, -6, 6][this.lanes % 6]; v.reach = 5; v.reroute = () => { v.path = this.routePath(Math.max(0, this.nearestRi(v.pos) - 1), lane); v.wp = 0; }; v.reroute(); }
  // multiplayer player: no AI here — soldiers and vehicles are puppets of the host's battle
  clientSetup() {
    const g = this.g; for (const e of [...g.enemies, ...g.allies]) g.scene.remove(e.root); this.lineup = []; this.keepMen(); g.enemies.length = 0; g.allies.length = 0; this.pool = { nk: [], rok: [], us: [] };   // vehicles, guns and ammo boxes stay
    for (const v of g.vehicles) this.wrapPuppetVehicle(v);
  }
  wrapPuppetVehicle(v) { if (v.pwrapped) return; v.pwrapped = true; const orig = v.damage.bind(v); const mp = this.g.mp; v.damage = (n, g, by) => { if (mp.applying) return orig(n, g, by); if (!v.dead && v.team === 'enemy') { mp.hitVehicle(v, n); v.flash = 0.1; } return false; }; }
  clientUpdate(dt) {
    const g = this.g, p = g.player; this.t += dt; this.updatePickups(dt); this.updateRockets(dt); this.buildBases([p.pos]);
    const seeFar = g.scene.fog ? g.scene.fog.far : 200;
    for (const v of g.vehicles) { if (!v.pwrapped) this.wrapPuppetVehicle(v); if (v.root && v.kind !== 'core') v.root.visible = v.active && v.pos.distanceTo(p.pos) < seeFar + 40; }
    if ((this.cullT -= dt) <= 0) { this.cullT = 2; const lootFar = Math.min(95, seeFar + 15); for (const d of this.drops) d.obj.visible = d.obj.position.distanceTo(p.pos) < lootFar; for (const k of this.pickups) if (k.group) k.group.visible = k.group.position.distanceTo(p.pos) < lootFar;
      for (const f of this.factories) f.core.root.visible = f.core.pos.distanceTo(p.pos) < 160; this.cpObjs.forEach((o, i) => { o.grp.visible = i === this.cpIndex + 1 || o.grp.position.distanceTo(p.pos) < 140; }); }
    for (const o of this.cpObjs) o.glow.scale.setScalar(3 + Math.sin(this.t * 4) * 0.4);
    this.status(this.factories.filter(f => f.team === 'enemy' && !f.core.dead).length, this.factories.filter(f => f.team === 'enemy').length, 0, 0);
  }
  respawn() { // multiplayer player: back to the latest checkpoint
    if (!(this.g.mp && this.g.mp.isClient)) return super.respawn();
    const g = this.g, p = g.player; const c = this.cpObjs[Math.max(0, this.cpIndex)]; Object.assign(p, { hp: 100, alive: true, reloading: 0, vy: 0, airborne: false, zip: null });
    p.pos.set(c.x + (Math.random() - 0.5) * 6, 0, c.z + 4 + Math.random() * 4); p.pos.y = p.y = heightAt(p.pos.x, p.pos.z); p.vel.set(0, 0, 0); p.vm.play('Idle', { fade: 0 }); p.loadCur(); p.protectT = 4; p.switchT = 0.3;
    g.hud.banner(`재투입: ${c.name}`, '무기는 그대로 · 4초간 보호'); if (g.chunks) { g.chunks.update(p.pos.x, p.pos.z, true); g.chunks.dirty = true; }
  }
  update(dt) {
    const mp = this.g.mp; if (this.g.intro && this.g.intro.active && this.guide) this.guide.mesh.count = 0; if (this.fun && this.g.map !== 5) { this.fun.update(dt); this.supplies(dt); }
    if (mp && mp.isClient) { this.clientUpdate(dt); } else { super.update(dt); this.assaultUpdate(dt); for (const b of this.buddies || []) b.tick(dt, this.g); }
    if ((this.barT = (this.barT || 0) - dt) <= 0) { this.barT = 0.25; squadBar(this); }
    const g = this.g, p = g.player; if (this.done || (mp && mp.isHost) || (g.intro && g.intro.active)) { if (this.guide) this.guide.mesh.count = 0; return; }
    if (!this.guide) { this.guide = new RouteGuide(g.scene, this.ROUTE); g.hud.banner('경로 안내', '바닥의 노란 화살표를 따라가라 · H 키로 켜기/끄기'); }
    if ((this.guideT = (this.guideT || 0) - dt) <= 0) { this.guideT = 0.3;
      this.planGuide(p.pos); }
    this.guide.update(dt, p.pos);
  }
  planGuide(pos) {
    const G = this.guide; if (this.cpIndex === CP.station && Math.hypot(pos.x + 440, pos.z + 2235) < 130) { G.planUnder(pos); return; }
    if (this.g.player.zip) { G.pts = []; G.deep = false; return; }
    let tri = this.frontRi(); const due = this.dueCore(), last = this.cpIndex + 1 >= this.cpRi.length;
    const f = due || (last && this.factories.filter(f => f.team === 'enemy' && !f.core.dead).sort((a, b) => b.ri - a.ri)[0]) || null; if (f) tri = f.ri; else if (last) tri = 0;
    const ride = this.rideNow(); if (ride) { const a = ride.pts[0]; if (Math.hypot(pos.x - a[0], pos.z - a[1]) < 130) { G.pts = [[pos.x, pos.z], [a[0], a[1]]]; G.deep = false; } else { G.plan(pos, this.nearestRi({ x: a[0], z: a[1] })); G.pts.push([a[0], a[1]]); } return; }
    G.plan(pos, tri); if (f) { if (this.nearestRi(pos) === f.ri) G.pts = [[pos.x, pos.z]]; G.pts.push([f.core.pos.x, f.core.pos.z]); }
  }
  onNewFactory() { if (this.g.chunks) this.g.chunks.dirty = true; }
}
// buildings removed so bases, checkpoints and armour have open ground
export const CLEAR4 = [...FACT4.map(f => [f.x, f.z, 28]), ...CPS4.map(([x, z]) => [x, z + 6, 18]), [-200, -372, 36]];
export { FACT4 };
