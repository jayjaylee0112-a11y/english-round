// Mission 4 "서울 탈환": C-17 drop over the National Museum → Namsan (N Seoul Tower jammer) → 숭례문 → Seoul City Hall.
import * as THREE from 'three';
import { Mission3 } from './mission3.js';
import { heightAt, pointInPoly } from './world.js';
import { SEOUL } from './world4.js';
import { makeBattleAbrams, makeBattleT90, makeJeep } from './vehicles.js';
import { WEAPONS } from './player.js';

const V3 = (x, z, y) => new THREE.Vector3(x, y ?? heightAt(x, z), z);
import { STATION } from './station.js';
import { ROUTE4, FACT4, CPS4, NK_TANKS4, ROK_TANKS4, JEEPS4, TOP_RI4 } from './route4.js';

// ---------- route guide: glowing chevrons on the ground from the player to the next objective (H toggles) ----------
class RouteGuide {
  constructor(scene) {
    const s = new THREE.Shape(); s.moveTo(-0.9, -0.5); s.lineTo(0, 0.45); s.lineTo(0.9, -0.5); s.lineTo(0.9, -0.05); s.lineTo(0, 0.9); s.lineTo(-0.9, -0.05); s.closePath();
    const geo = new THREE.ShapeGeometry(s); geo.rotateX(-Math.PI / 2); geo.rotateY(Math.PI); // points along +z
    const mat = new THREE.MeshBasicMaterial({ color: 0xffc83a, transparent: true, opacity: 0.85, depthWrite: false, fog: false });
    this.N = 110; this.mesh = new THREE.InstancedMesh(geo, mat, this.N); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.mesh.count = 0;
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.N * 3), 3);
    scene.add(this.mesh); this.on = true; this.t = 0; this.pts = [];
    addEventListener('keydown', e => { if (e.code === 'KeyH' && !e.repeat) { this.on = !this.on; this.mesh.visible = this.on; } });
  }
  // polyline from the player along the route toward route index tri
  plan(p, tri) {
    let bi = 0, bt = 0, bd = 1e9; // nearest point on the route
    for (let i = 0; i < ROUTE4.length - 1; i++) { const [ax, az] = ROUTE4[i], [bx, bz] = ROUTE4[i + 1]; const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1; let t = ((p.x - ax) * dx + (p.z - az) * dz) / L2; t = Math.max(0, Math.min(1, t)); const d = Math.hypot(ax + dx * t - p.x, az + dz * t - p.z); if (d < bd) { bd = d; bi = i; bt = t; } }
    const pts = [[p.x, p.z]]; const [ax, az] = ROUTE4[bi], [bx, bz] = ROUTE4[bi + 1]; pts.push([ax + (bx - ax) * bt, az + (bz - az) * bt]);
    if (tri <= bi) for (let i = bi; i >= tri; i--) pts.push(ROUTE4[i]); else for (let i = bi + 1; i <= tri; i++) pts.push(ROUTE4[i]);
    this.pts = pts;
  }
  update(dt, p) {
    if (!this.on) return; this.t += dt; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
    const step = 4, phase = (this.t * 6) % step; let n = 0, acc = -phase + 3;
    for (let k = 0; k < this.pts.length - 1 && n < this.N; k++) { const [ax, az] = this.pts[k], [bx, bz] = this.pts[k + 1]; const L = Math.hypot(bx - ax, bz - az); if (L < 0.01) continue; const yaw = Math.atan2(bx - ax, bz - az); q.setFromAxisAngle(up, yaw);
      while (acc < L && n < this.N) { const x = ax + (bx - ax) * acc / L, z = az + (bz - az) * acc / L; const d = Math.hypot(x - p.x, z - p.z);
        m.compose(new THREE.Vector3(x, heightAt(x, z) + 0.28, z), q, new THREE.Vector3(1, 1, 1).multiplyScalar(1 + Math.min(1.5, d / 120))); this.mesh.setMatrixAt(n, m);
        const f = Math.max(0.25, 1 - d / 420); col.setRGB(f, f * 0.78, f * 0.23); this.mesh.setColorAt(n, col); n++; acc += step; }
      acc -= L; }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true;
  }
}

export class Mission4 extends Mission3 {
  constructor(game) { super(game); this.ROUTE = ROUTE4; this.CPS = CPS4; this.FACT = FACT4; this.spread = 14; this.topRi = TOP_RI4; }
  insideBuilding(x, z) { // keep loot and spawns out of the extruded OSM buildings
    for (const b of SEOUL.buildings) { if (Math.abs(b.cx - x) > 40 || Math.abs(b.cz - z) > 40) continue; if (pointInPoly(b.P, x, z)) return true; } return false;
  }
  lootSpots() {
    const out = []; const R = (() => { let s = 4242; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();
    for (let i = 0; i < ROUTE4.length - 1; i++) { const [ax, az] = ROUTE4[i], [bx, bz] = ROUTE4[i + 1]; if (Math.hypot(bx - ax, bz - az) < 1) continue; const L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L;
      for (let s = 8; s < L; s += 26) { const side = R() < 0.5 ? -1 : 1, off = 6 + R() * 16; const x = ax + (bx - ax) * s / L + nx * off * side, z = az + (bz - az) * s / L + nz * off * side; if (!this.insideBuilding(x, z)) out.push([x, z]); } }
    return out;
  }
  setup() {
    const g = this.g; this.clearAll(); g.allies = [];
    if (this.factories) for (const f of this.factories) { g.scene.remove(f.grp); g.scene.remove(f.core.root); }
    g.colliders.length = 0; g.colliders.push(...(g.landmarkBoxes || [])); if (g.chunks) for (const c of g.chunks.chunks.values()) if (c.col && c.props) g.colliders.push(...c.props.boxes);
    this.factories = FACT4.map(f => this.buildFactory(f));
    // NK garrisons at the three strongpoints, ROK troops at the museum rally point
    const ring = (cx, cz, n, r, cfg) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + 0.3; let x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (this.insideBuilding(x, z)) { x = cx + Math.cos(a) * r * 0.5; z = cz + Math.sin(a) * r * 0.5; }
      const e = this.unit('nk', x, z, Math.atan2(-Math.cos(a), -Math.sin(a)) + Math.PI, { hold: true, crouch: false, accuracy: 0.85, range: 90, alertAlways: false, ...cfg }); g.enemies.push(e); g.scene.add(e.root); } };
    ring(520, -1300, 7, 22, {}); ring(-560, -1860, 6, 20, {}); ring(-390, -2240, 8, 26, {}); ring(60, -800, 3, 14, {}); ring(-500, -1760, 3, 12, { name: '북한군 기관총수', drop: 'm249' });
    for (let i = 0; i < 6; i++) { const x = -218 + (i % 3) * 12, z = -322 - Math.floor(i / 3) * 8; const e = this.unit('rok', x, z, Math.PI, { name: `국군 ${['김', '이', '박', '최', '정', '강'][i]} ${['병장', '상병', '하사', '일병', '상병', '병장'][i]}`, hold: true, alertAlways: true, noGrenade: true, accuracy: 0.6, damage: 7 }); e.hp = 160; g.allies.push(e); g.scene.add(e.root); }
    for (const f of this.factories) if (f.team === 'enemy') for (let i = 0; i < 3; i++) this.spawn(f, true);
    // armour: T-90s dug in on the big roads, 4 ROK Abrams at the museum (any can be driven), Humvees to cover the long stretches
    const nkSpots = NK_TANKS4;
    this.nkTanks = nkSpots.map(([x, z], i) => { const t = makeBattleT90(g, V3(x, z), Math.PI * (i % 2 ? 0.1 : -0.1), [{ x, z: z + 0.3, hold: () => true }]); t.name = `적 전차 T-90 (${i + 1})`; t.hp = t.maxHp = 220; t.vsTank = 0.5; t.vsInf = 0.22; return t; });
    this.cpRi = CPS4.map(([x, z]) => this.nearestRi({ x, z }));
    // ROK crews: tanks and two gun trucks roll up the route behind the front line; get in any of them with E
    this.allyTanks = ROK_TANKS4.map(([x, z], i) => { const t = makeBattleAbrams(g, V3(x, z), Math.PI, [], `국군 전차 ${i + 1}호 (승무원)`); t.drivable = true; t.hp = t.maxHp = 170; t.reload = 7.0; t.vsTank = 0.5; t.shellDmg = 26; t.speed = 4.2; t.turnRate = 0.8; this.crewed(t); return t; });
    this.jeeps = JEEPS4.map(([x, z], i) => { const crew = i < 2; const j = makeJeep(g, V3(x, z), Math.PI, crew ? `국군 험비 ${i + 1}호 (승무원)` : `험비 ${i + 1}`, crew); if (crew) this.crewed(j); return j; });
    g.vehicles = [...this.allyTanks, ...this.nkTanks, ...this.jeeps, ...this.factories.map(f => f.core)];
    // loot along the route
    if (!this.loot) this.loot = this.lootSpots();
    const R = (() => { let s = 99; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();
    const table = [['m4', 22], ['ak', 22], ['ar15', 14], ['m249', 8], ['amr', 8], ['rpg', 11], ['magnum', 3], ['ammo', 16]]; const tot = table.reduce((a, b) => a + b[1], 0);
    this.pickups = [];
    for (const [x, z] of this.loot) { let r = R() * tot, type = 'm4'; for (const [k, w] of table) { if ((r -= w) < 0) { type = k; break; } }
      if (type === 'ammo') this.pickups.push(this.makePickup({ kind: 'ammo', x, z })); else this.spawnDrop({ type, mag: WEAPONS[type].mag, reserve: type === 'rpg' ? 3 : WEAPONS[type].mag * 3 }, new THREE.Vector3(x, 0, z)); }
    for (const [x, z] of [[-210, -312], [-182, -312]]) this.pickups.push(this.makePickup({ kind: 'ammo', x, z }));
    for (const l of STATION.loot) { if (l.kind) this.pickups.push(this.makePickup({ kind: l.kind, x: l.x, z: l.z, y: l.y })); else this.spawnDrop({ type: l.type, mag: WEAPONS[l.type].mag, reserve: l.type === 'rpg' ? 4 : WEAPONS[l.type].mag * 4, atY: l.y }, new THREE.Vector3(l.x, 0, l.z)); }
    this.pool = { nk: [], rok: [], us: [] }; this.capture = 0; this.t = 0; this.sleepT = 0; this.combatT = 0; this.cullT = 0; this.done = false; this.phase = 0;
    this.objText = '서울 탈환: 전파방해 기지(N서울타워) → 숭례문 → 서울시청 지휘소 코어를 파괴하라'; g.hud.objective(this.objText, 1, 1); this.lastTxt = '';
    this.makeCheckpoints();
    if (g.chunks) g.chunks.dirty = true;
  }
  // route index of the front line: vehicles stop a little short of the next checkpoint the player hasn't reached
  frontRi() { const k = this.cpIndex + 1; return k < this.cpRi.length ? this.cpRi[k] : 0; }
  routePath(fromRi, lane = 0) { const out = []; for (let ri = fromRi; ri >= 0; ri--) { const [ax, az] = ROUTE4[Math.min(ROUTE4.length - 1, ri + 1)], [bx, bz] = ROUTE4[Math.max(0, ri - 1)]; const L = Math.hypot(bx - ax, bz - az) || 1; const x = ROUTE4[ri][0] + (bz - az) / L * lane, z = ROUTE4[ri][1] - (bx - ax) / L * lane; out.push({ x, z, ri, hold: () => ri <= this.frontRi() + 2 && this.cpIndex + 1 < this.cpRi.length }); } return out; }
  crewed(v) { this.lanes = (this.lanes || 0) + 1; const lane = [-4, 4, -1.5, 1.5, -6, 6][this.lanes % 6]; v.reach = 5; v.reroute = () => { v.path = this.routePath(Math.max(0, this.nearestRi(v.pos) - 1), lane); v.wp = 0; }; v.reroute(); }
  update(dt) {
    super.update(dt); const g = this.g, p = g.player; if (this.done) { if (this.guide) this.guide.mesh.count = 0; return; }
    if (!this.guide) { this.guide = new RouteGuide(g.scene); g.hud.banner('경로 안내', '바닥의 노란 화살표를 따라가라 · H 키로 켜기/끄기'); }
    if ((this.guideT = (this.guideT || 0) - dt) <= 0) { this.guideT = 0.3;
      let tri = this.frontRi(); if (this.cpIndex + 1 >= this.cpRi.length) { const f = this.factories.filter(f => f.team === 'enemy' && !f.core.dead).sort((a, b) => b.ri - a.ri)[0]; tri = f ? f.ri : 0; }
      this.guide.plan(p.pos, tri); }
    this.guide.update(dt, p.pos);
  }
  onNewFactory() { if (this.g.chunks) this.g.chunks.dirty = true; }
}
// buildings removed so bases, checkpoints and armour have open ground
export const CLEAR4 = [...FACT4.map(f => [f.x, f.z, 28]), ...CPS4.map(([x, z]) => [x, z + 6, 18]), [-200, -372, 36]];
export { FACT4 };
