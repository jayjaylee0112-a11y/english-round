// Mission flow: zones of enemies, vehicles, objectives with markers, pickups, rockets, splash damage, checkpoints.
import * as THREE from 'three';
import { paintedRpg } from './paint.js';
import { Enemy } from './enemy.js';
import { heightAt, groundAt, rayWorld, segmentHitsBox, hasLOS, HILL } from './world.js';
import { makeAbrams, makeAPC, makeEnemyTank, makeSlingshot } from './vehicles.js';
import { toon, gunModel, toonRamp, buildTemplate } from './assets.js';
import { WEAPONS } from './player.js';
import { sfx } from './audio.js';

const V3 = (x, z, y) => new THREE.Vector3(x, y ?? heightAt(x, z), z);

// [x, z, yaw, extra cfg]
const ZONES = {
  0: [[-25.5, 9.4, 0.5, { accuracy: 1.0, name: '북한군 기관총수', drop: 'm249' }], [-22.4, 6.4, 0.9, {}], [-12, -3.2, 0.2, {}], [-8, -8.6, 0.3, { name: '북한군 분대장' }],
      [13, -8.2, -0.3, {}], [16, -14, -0.5, {}], [-5, -17.2, 0, {}], [5, -21, 0.2, {}], [-18, 2, 0.4, {}], [9, -2, -0.2, {}], [20, -18, -0.4, {}]],
  2: [[-10, -58.2, 0, {}], [-1, -58.6, 0, {}], [24, -41.4, 0, { accuracy: 1.25, name: '북한군 저격수', drop: 'amr' }], [27.4, -44, -0.8, {}], [-14, -56, 0.1, {}], [6, -60, 0, {}], [18, -50, -0.3, {}]],
  3: [[-8, -82.3, 0, {}], [0.5, -82.7, 0, { name: '북한군 소대장' }], [8.5, -82.3, 0, {}], [-11.5, -86.5, 0.6, {}], [0, -92.6, 0, { accuracy: 1.1 }], [-4, -86.5, 0, {}], [4, -86.5, 0, {}], [12, -90, -0.5, {}]],
  wave: [[-12, -106, 0, {}], [12, -106, 0, {}], [-4, -108, 0, {}], [4, -108, 0, {}], [-20, -104, 0.3, {}], [20, -104, -0.3, {}]],
};
const PICKUPS = [{ kind: 'rpg', x: 6, z: -18 }, { kind: 'ammo', x: -3, z: -3 }, { kind: 'ammo', x: 17, z: -38 }, { kind: 'ammo', x: -15, z: -72 }, { kind: 'ammo', x: -9, z: 26 }];
const CAPTURE = { x: 0, z: -88, r: 7.5, time: 15 };
const CHECKPOINTS = [[0, 40], [4, 6], [4, -20], [2, -44]];

function labelTex(text, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = 'rgba(15,17,20,.8)'; g.beginPath(); g.roundRect(8, 24, 240, 80, 14); g.fill();
  g.strokeStyle = color; g.lineWidth = 6; g.stroke(); g.fillStyle = color; g.font = 'bold 52px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 66);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Mission {
  constructor(game) { this.g = game; }

  clearAll() {
    const g = this.g;
    for (const e of [...(g.enemies || []), ...(this.dormant || []), ...(g.allies || [])]) { g.scene.remove(e.root); if (e.drop) g.scene.remove(e.drop.o); }
    for (const v of g.vehicles || []) { g.scene.remove(v.root); g.scene.remove(v.glint); const i = g.colliders.indexOf(v.box); if (i >= 0) g.colliders.splice(i, 1); }
    for (const p of this.pickups || []) g.scene.remove(p.group);
    for (const r of g.rockets || []) g.scene.remove(r.mesh);
    for (const d of this.drops || []) g.scene.remove(d.obj); this.drops = [];
    if (g.fx.smoke) for (let i = g.fx.dynStart; i < g.fx.smoke.sources.length; i++) g.fx.smoke.sources[i].set(0, -500, 0);
    this.lineup = []; this.keepMen(); g.enemies = []; g.allies = []; g.rockets = []; this.dormant = [];
  }
  // a big attack is planned in one moment, but the men step into the world a few per picture (fifty at once stopped it for 0.2 s)
  soon(fn) { (this.lineup || (this.lineup = [])).push(fn); }
  get coming() { return this.lineup ? this.lineup.length : 0; }
  muster() { const L = this.lineup; if (!L || !L.length) return; const t0 = performance.now(); let n = 0; while (L.length && (n < 2 || performance.now() - t0 < 2.5)) { L.shift()(); n++; } }
  // the soldiers of the last round are used again: a restart or the start of an online game does not have to make a hundred new ones
  keepMen() {
    const g = this.g, R = g.reserve, P = this.pool || {}; if (!R || this.br) return;
    for (const e of [...(g.enemies || []), ...(g.allies || []), ...(P.nk || []), ...(P.rok || []), ...(P.us || [])]) { const l = R[e.side]; if (l && e.rifleHome && l.length < 170 && !l.includes(e)) l.push(e); }
    this.pool = { nk: [], rok: [], us: [] };
  }
  setup() {
    const g = this.g; this.clearAll();
    for (const [zone, list] of Object.entries(ZONES)) for (const [x, z, yaw, extra] of list) {
      const e = new Enemy(g.tplNk, g.assets.clips, g, V3(x, z), yaw, { accuracy: 0.85, damage: 8, runSpeed: 4.3, coverTime: 1.6 + Math.random() * 1.4, ...extra });
      e.name = extra.name || '북한군 소총수'; e.zone = zone;
      if (!g.q.shadows) { const b = new THREE.Mesh(g.blobGeo, g.blobMat); b.rotation.x = -Math.PI / 2; b.position.y = 0.02; e.root.add(b); }
      if (zone === '0') { g.enemies.push(e); g.scene.add(e.root); } else { e.active = false; this.dormant.push(e); }
    }
    // vehicles
    const hold = ph => (game) => game.mission.phase < ph;
    g.ally = makeAbrams(g, g.assets, V3(7, 36), Math.PI, [
      { x: 4, z: 14, hold: hold(1) }, { x: 3, z: -14, hold: hold(3) }, { x: 1.5, z: -48 }, { x: 0.5, z: -60 }]);
    g.ally.onHit = (game) => { if (!g.ally.disabled) { g.ally.disabled = true; game.fx.addDynamicSmoke(g.ally.turretTop()); game.hud.banner('아군 전차 피격!', '기동 불능 — 적 전차를 직접 격파하라'); } };
    this.apc = makeAPC(g, g.assets, V3(2, -66), 0, [{ x: 3, z: -34 }, { x: -10, z: -40 }, { x: -12, z: -48 }, { x: 3, z: -50 }], false);
    this.tank = makeEnemyTank(g, V3(-6, -60), 0.15, false);
    this.guns = [makeSlingshot(g, V3(-8.5, -93), 0), makeSlingshot(g, V3(8.5, -93), 0)];
    g.vehicles = [g.ally, this.apc, this.tank, ...this.guns];
    // pickups
    // ROK squad that moves up with the player
    const SQUAD = [['국군 최 하사', -4, 42], ['국군 김 병장', 4, 42], ['국군 이 상병', -7, 44.5], ['국군 박 상병', 7, 44.5], ['국군 정 일병', -2.5, 46], ['국군 한 일병', 2.5, 46]];
    if (!g.tplAlly) g.tplAlly = buildTemplate(g.assets, 'rok', g.q.enemyDetail, g.q.enemyDetail !== 'hi');
    SQUAD.forEach(([name, x, z], i) => {
      const a = new Enemy(g.tplAlly, g.assets.clips, g, new THREE.Vector3(x, heightAt(x, z), z), Math.PI, { team: 'ally', name, accuracy: 0.65, damage: 7, runSpeed: 4.4, coverTime: 1.4 + Math.random(), alertAlways: true, noGrenade: true, follow: true, crouch: true, hold: true, followOff: new THREE.Vector3((i % 2 ? 1 : -1) * (2.5 + (i >> 1) * 2), 0, 3 + (i >> 1) * 1.5) });
      a.name = name; a.hp = 200; if (!g.q.shadows) { const b = new THREE.Mesh(g.blobGeo, g.blobMat); b.rotation.x = -Math.PI / 2; b.position.y = 0.02; a.root.add(b); }
      g.allies.push(a); g.scene.add(a.root);
    });
    this.pickups = PICKUPS.map(p => this.makePickup(p));
    // weapons lying around the map
    for (const [type, x, z] of [['ar15', 7.5, 29.5], ['magnum', -14.5, -8.5], ['ar15', 15, -15]]) this.spawnDrop({ type, mag: WEAPONS[type].mag, reserve: WEAPONS[type].mag * 3 }, new THREE.Vector3(x, 0, z));
    this.phase = -1; this.capture = 0; this.waveSent = false; this.cp = null; this.done = false;
    this.nextPhase();
  }

  get gunK() { return { 4: 3, 5: 2.8, 6: 2.8 }[this.g.map] || 1; }   // North Korean rifles hit this much harder since players wear ceramic inserts (v67): measured, so that a game with inserts is about as deadly as one without them was
  makePickup(p) {
    const grp = new THREE.Group(); const y = p.y !== undefined ? p.y : heightAt(p.x, p.z);
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 0.7), toon(p.kind === 'rpg' ? 0x4b5a36 : 0x5a5a3a)); box.position.y = 0.3; grp.add(box);
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.1, 0.72), toon(0xd8b540)); band.position.y = 0.42; grp.add(band);
    if (p.kind === 'rpg') { const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 8), toon(0x4b5236)); tube.rotation.z = Math.PI / 2; tube.position.y = 0.68; grp.add(tube);
      const wh = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 8), toon(0x5b6b3a)); wh.rotation.z = -Math.PI / 2; wh.position.set(0.7, 0.68, 0); grp.add(wh); }
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex(p.kind === 'rpg' ? 'RPG' : '탄약', p.kind === 'rpg' ? '#ffcf5a' : '#9fe07a'), depthWrite: false, transparent: true }));
    label.scale.set(1.2, 0.6, 1); label.position.y = 1.6; grp.add(label);
    grp.position.set(p.x, y, p.z); this.g.scene.add(grp);
    return { ...p, group: grp, label, cd: 0, taken: false, pos: new THREE.Vector3(p.x, y + 0.5, p.z) };
  }

  activateZone(zone) {
    const g = this.g;
    for (const e of this.dormant.filter(e => e.zone === zone)) { e.active = true; g.enemies.push(e); g.scene.add(e.root); if (zone === 'wave') { e.alert = true; e.lastSeen = g.player.pos.clone(); } }
    this.dormant = this.dormant.filter(e => e.zone !== zone);
  }

  checkpoint() { const [x, z] = CHECKPOINTS[Math.min(this.phase, CHECKPOINTS.length - 1)]; const y = heightAt(x, z); this.cp = { pos: new THREE.Vector3(x, y, z), y, yaw: 0, phase: this.phase }; }

  nextPhase() {
    const g = this.g; this.phase++;
    const P = [
      { text: '89고지와 폐허 마을의 북한군을 제압하라', start: () => {} },
      { text: 'RPG를 챙겨 적 장갑차를 파괴하라', start: () => { this.apc.activate(); } },
      { text: '적 전차가 아군 전차를 노린다! RPG로 적 전차를 격파하라', start: () => { this.tank.activate(); this.activateZone('2'); } },
      { text: '147고지 정상을 점령하라 (슬링샷 방어포 주의)', start: () => { this.activateZone('3'); this.guns.forEach(t => t.activate()); if (g.ally) g.ally.disabled = false; } },
    ];
    if (this.phase >= P.length) { this.done = true; g.end(true); return; }
    P[this.phase].start(); this.objText = P[this.phase].text; g.hud.objective(this.objText, this.phase + 1, P.length);
    if (this.phase > 0) { g.hud.banner('목표 완료', '새 목표: ' + this.objText); sfx.objective(); }
    this.checkpoint();
  }

  marker() {
    const g = this.g;
    switch (this.phase) {
      case 0: { const left = g.enemies.filter(e => !e.dead); if (!left.length) return null; const c = new THREE.Vector3(); left.forEach(e => c.add(e.pos)); c.divideScalar(left.length); return c.setY(c.y + 2); }
      case 1: { const rpg = this.pickups.find(p => p.kind === 'rpg'); if (!g.player.hasRPG && rpg && !rpg.taken) return rpg.pos.clone().setY(rpg.pos.y + 1.5); return this.apc.center().setY(this.apc.pos.y + 3.5); }
      case 2: return this.tank.center().setY(this.tank.pos.y + 3.8);
      case 3: return new THREE.Vector3(CAPTURE.x, heightAt(CAPTURE.x, CAPTURE.z) + 2, CAPTURE.z);
    }
    return null;
  }
  boss() { if (this.phase === 1 && this.apc.active && !this.apc.dead) return this.apc; if (this.phase === 2 && !this.tank.dead) return this.tank;
    if (this.phase === 3) { const p = this.g.player.pos; return this.guns.filter(t => !t.dead && t.pos.distanceTo(p) < 75).sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p))[0] || null; } return null; }

  update(dt) {
    const g = this.g; if (this.done) return;
    this.updatePickups(dt);
    // vehicles
    for (const v of g.vehicles) v.update(dt, g);
    // rockets
    this.updateRockets(dt);
    this.updateObjectives(dt);
  }
  updatePickups(dt) {
    const g = this.g, p = g.player;
    for (const k of this.pickups) {
      if (k.taken) continue; k.cd = Math.max(0, k.cd - dt); k.label.visible = k.cd === 0; k.label.position.y = 1.6 + Math.sin(g.elapsed * 3) * 0.08;
      if (k.cd === 0 && p.alive && Math.hypot(p.pos.x - k.x, p.pos.z - k.z) < 1.9 && Math.abs(p.pos.y - k.pos.y) < 2) {
        if (k.kind === 'rpg') {
          const slot = p.addItem({ type: 'rpg', mag: 1, reserve: 3 }, true);
          if (slot < 0) { g.hud.toast('인벤토리가 가득 찼어요 — X 키로 무기를 버리세요'); k.cd = 2; continue; }
          k.taken = true; g.scene.remove(k.group); g.hud.banner('RPG-7 획득', `${slot + 1}번 칸에 저장 — 숫자 키로 무기 전환`);
        } else { k.cd = 25; this.refill(90, 2); p.grenades = Math.min(4, p.grenades + 2); p.shields = 3; p.takeInsert(3); g.hud.toast('탄약 보급 · 방패 3개 (V) · 세라믹 인서트 (Q)'); }
        sfx.pickup();
      }
    }
  }
  updateObjectives(dt) {
    const g = this.g, p = g.player;
    if (this.phase === 0 && g.enemies.every(e => e.dead)) this.nextPhase();
    else if (this.phase === 1 && this.apc.dead) this.nextPhase();
    else if (this.phase === 2 && this.tank.dead) this.nextPhase();
    else if (this.phase === 3) {
      const inZone = p.alive && Math.hypot(p.pos.x - CAPTURE.x, p.pos.z - CAPTURE.z) < CAPTURE.r && p.pos.y > heightAt(CAPTURE.x, CAPTURE.z) - 1.5;
      const contested = g.enemies.some(e => !e.dead && Math.hypot(e.pos.x - CAPTURE.x, e.pos.z - CAPTURE.z) < CAPTURE.r);
      if (inZone && !contested) this.capture = Math.min(1, this.capture + dt / CAPTURE.time);
      this.inZone = inZone; this.contested = inZone && contested;
      if (this.capture > 0.3 && !this.waveSent) { this.waveSent = true; this.activateZone('wave'); g.hud.banner('적 증원 부대 접근!', '고지를 사수하라'); }
      if (this.capture >= 1) this.nextPhase();
    }
  }

  refill(rounds, rockets, minRes = 0) {
    const p = this.g.player; p.saveCur();
    for (const w of p.inv) { if (!w) continue; const d = WEAPONS[w.type];
      if (w.type === 'rpg') { w.reserve = Math.min(d.maxRes, Math.max(minRes ? 2 : 0, w.reserve + rockets)); if (minRes) w.mag = 1; }
      else { w.reserve = Math.min(d.maxRes, Math.max(minRes, w.reserve + rounds)); if (minRes) w.mag = d.mag; } }
    p.loadCur();
  }
  // ---------- dropped guns (can be picked up into the 8-slot inventory) ----------
  addEnemyDrop(obj, special) {
    if (special) { const p = obj.getWorldPosition(new THREE.Vector3()); this.g.scene.remove(obj); this.spawnDrop({ type: special, mag: WEAPONS[special].mag, reserve: WEAPONS[special].mag * 2, atY: groundAt(p.x, p.z, p.y) }, p); return; }
    this.drops.push({ type: 'ak', mag: 10 + Math.floor(Math.random() * 21), reserve: 30 + Math.floor(Math.random() * 61), obj, enemy: true });
    const en = this.drops.filter(d => d.enemy); if (en.length > 12) { const old = en[0]; this.g.scene.remove(old.obj); this.drops.splice(this.drops.indexOf(old), 1); }
  }
  spawnDrop(item, pos) {
    let obj;
    if (item.type === 'rpg') { obj = new THREE.Group(); obj.add(new THREE.Mesh(paintedRpg(this.g.assets), new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp }))); obj.rotation.x = Math.PI / 2; }
    else { obj = gunModel(this.g.assets, item.type, true); obj.scale.setScalar(0.01); obj.rotation.set(0, Math.random() * 6, Math.PI / 2); }
    obj.position.set(pos.x, (item.atY !== undefined ? item.atY : heightAt(pos.x, pos.z)) + 0.07, pos.z); this.g.scene.add(obj);
    const inf = item.type === 'arinf', glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.g.fx.glowTex, color: inf ? 0x5affc0 : 0xffd060, transparent: true, depthWrite: false, opacity: inf ? 0.6 : 0.35 })); glow.scale.setScalar(inf ? 1.7 : 1.2); obj.add(glow); glow.scale.divide(obj.scale);
    this.drops.push({ ...item, obj });
  }
  nearestDrop(pos) {
    let best = null, bd = 2.1;
    for (const d of this.drops) { const o = d.obj.position; const dist = Math.hypot(o.x - pos.x, o.z - pos.z); if (dist < bd && Math.abs(o.y - pos.y) < 1.6) { bd = dist; best = d; } }
    return best;
  }
  takeDrop(d) {
    const g = this.g, p = g.player, same = p.inv.find(w => w && w.type === d.type);
    if (same) { const max = WEAPONS[d.type].maxRes; p.saveCur(); if (same.reserve >= max) { g.hud.toast(WEAPONS[d.type].name + ' 탄약이 가득 찼다'); return; } const n = Math.min(max - same.reserve, d.mag + d.reserve); same.reserve += n; p.loadCur(); g.scene.remove(d.obj); this.drops.splice(this.drops.indexOf(d), 1); sfx.pickup(); g.hud.toast(`${WEAPONS[d.type].name} 탄약 +${n}`); return; }
    const slot = p.addItem({ type: d.type, mag: d.mag, reserve: d.reserve });
    if (slot < 0) { g.hud.toast('인벤토리가 가득 찼어요 — X 키로 무기를 버리세요'); return; }
    g.scene.remove(d.obj); this.drops.splice(this.drops.indexOf(d), 1); sfx.pickup();
    if (d.type === 'arinf' && !d.used) { g.hud.banner('AR-INF 획득!', `가장 희귀하고 강한 소총 · 40발 — ${slot + 1}번 칸`); sfx.objective(); g.feats.give('proto'); } else g.hud.toast(`${WEAPONS[d.type].name} 획득 → ${slot + 1}번 칸`);
  }
  // ---------- weapons shared by everyone ----------
  fireRocket(from, dir, owner) {
    const g = this.g; const mesh = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.35, 6), toon(0x5b6b3a)); mesh.position.copy(from); g.scene.add(mesh);
    g.rockets.push({ pos: from.clone(), vel: dir.clone().multiplyScalar(48), t: 0, trailT: 0, mesh, owner }); sfx.rocket(); g.fx.muzzle(from, 1.6);
  }
  updateRockets(dt) {
    const g = this.g;
    for (let i = g.rockets.length - 1; i >= 0; i--) {
      const r = g.rockets[i]; r.t += dt; r.vel.y -= 1.2 * dt;
      const step = r.vel.clone().multiplyScalar(dt), len = step.length(), dir = step.clone().divideScalar(len);
      let hitT = len + 1, hitVeh = null;
      for (const v of g.vehicles) if (v.active && (v.team !== 'ally' || (this.br && v !== g.player.inVehicle))) { const t = segmentHitsBox(r.pos, dir, len, v.box); if (t >= 0 && t < hitT) { hitT = t; hitVeh = v; } }
      for (const e of this.br ? this.foes() : g.enemies) if (!e.dead && !e.sleep && e.pos.distanceToSquared(r.pos) < 40) { const c = e.bones ? e.bones.spine2.getWorldPosition(new THREE.Vector3()) : e.chest(new THREE.Vector3()); const t = Math.max(0, Math.min(len, c.clone().sub(r.pos).dot(dir))); if (r.pos.clone().addScaledVector(dir, t).distanceTo(c) < 0.5 && t < hitT) { hitT = t; hitVeh = null; } }
      const tw = rayWorld(g.colliders, r.pos, dir, len); if (tw >= 0 && tw < hitT) { hitT = tw; hitVeh = (g.vehicles.find(v => v.box.containsPoint(r.pos.clone().addScaledVector(dir, tw + 0.05))) || null); if (hitVeh && hitVeh.team === 'ally' && !this.br) hitVeh = null; }
      if (hitT <= len || r.t > 4) {
        const at = r.pos.clone().addScaledVector(dir, Math.min(hitT, len)); g.scene.remove(r.mesh); g.rockets.splice(i, 1);
        g.fx.explosion(at); sfx.boom(at.distanceTo(g.player.pos)); g.shake = Math.max(g.shake, Math.max(0, 1 - at.distanceTo(g.player.pos) / 25));
        if (hitVeh && !hitVeh.dead) { const tank = hitVeh.kind === 'tank' || hitVeh.kind === 'abrams'; hitVeh.damage(tank ? Math.ceil(hitVeh.maxHp / 3 / (hitVeh.armor || 1)) + 1 : 34, g, true); g.hud.hitmarker(hitVeh.dead, false); }
        this.splash(at, 4.2, 140, hitVeh ? 0 : 8, 'player'); if (g.mp) g.mp.noteBoom(at);
        continue;
      }
      r.pos.add(step); r.mesh.position.copy(r.pos); r.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      r.trailT -= dt; if (r.trailT <= 0) { r.trailT = 0.025; g.fx.trail(r.pos.clone()); }
    }
  }
  splash(pos, R, dInf, dVeh, src, directVeh) {
    const g = this.g, p = g.player; const up = pos.clone().setY(pos.y + 0.4);
    if (src !== 'ally' && p.alive) { const d = pos.distanceTo(p.chest()); if (d < R && hasLOS(g.colliders, up, p.chest())) p.damage(Math.round(dInf * 0.75 * (1 - d / R)), pos, g); }
    for (const e of g.enemies) {
      if (e.dead || src === 'enemy') continue; const c = e.pos.clone().setY(e.pos.y + 1); const d = pos.distanceTo(c);
      if (d < R && hasLOS(g.colliders, up, c)) {
        const killed = e.damage(Math.round(dInf * (1 - d / R)), pos, g);
        if (killed) { if (src === 'player') { p.kills++; g.hud.hitmarker(true); } g.onKill(e, false, src); }
      } else if (d < 15) { e.alert = true; e.lastSeen = p.pos.clone(); }
    }
    if (src === 'enemy') for (const a of g.allies || []) {
      if (a.dead) continue; const c = a.pos.clone().setY(a.pos.y + 1); const d = pos.distanceTo(c);
      if (d < R && hasLOS(g.colliders, up, c)) { if (a.damage(Math.round(dInf * 0.8 * (1 - d / R)), pos, g)) g.onUnitKilled(a, null); }
    }
    if (dVeh) for (const v of g.vehicles) {
      if (!v.active || v.dead || v === directVeh) continue; if ((src === 'enemy') === (v.team === 'enemy')) continue;
      const cp = v.box.clampPoint(pos, new THREE.Vector3()); if (cp.distanceTo(pos) < 2.5) v.damage(dVeh, g, src === 'player');
    }
    if (directVeh && dVeh) directVeh.damage(dVeh, g, src === 'player');
  }
  enemyShot(m, target, acc, dmg) {
    const g = this.g, pl = g.player; const dist = m.distanceTo(target);
    let pr = acc * (0.75 - dist * 0.009) - (pl.speed2d > 3 ? 0.15 : 0) - (pl.crouch ? 0.08 : 0); pr = Math.max(0.04, Math.min(0.55, pr));
    const los = hasLOS(g.colliders, m, target); const hit = los && Math.random() < pr;
    const end = hit ? target.clone() : target.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.3) * 1.8, (Math.random() - 0.5) * 3));
    const dir = end.clone().sub(m).normalize(); let len = m.distanceTo(end) + (hit ? 0 : 20);
    const t = rayWorld(g.colliders, m.clone().addScaledVector(dir, 1.2), dir, len - 1.2); if (t > 0) { len = t + 1.2; g.fx.impact(m.clone().addScaledVector(dir, len), dir.clone().negate()); }
    g.fx.muzzle(m, 1.1); g.fx.tracer(m, m.clone().addScaledVector(dir, len));
    const pan = Math.max(-1, Math.min(1, pl.rightVec().dot(m.clone().sub(pl.pos).normalize()))); sfx.ak(dist, pan);
    if (hit) pl.damage(dmg, m, g); else if (los && dist < 40 && Math.random() < 0.3) sfx.whiz(pan);
  }
  respawn() {
    const g = this.g, p = g.player, cp = this.cp;
    for (const r of g.rockets) g.scene.remove(r.mesh); g.rockets = [];
    for (const gr of g.grenades) g.scene.remove(gr.mesh); g.grenades = [];
    Object.assign(p, { hp: 100, alive: true, reloading: 0, rpgReload: 0, vy: 0, grenades: Math.max(p.grenades, 2) });
    this.refill(0, 0, 120); p.rearm();
    p.pos.copy(cp.pos); p.y = cp.y; p.yaw = cp.yaw; p.pitch = 0; p.vel.set(0, 0, 0);
    // enemies that pushed close to the checkpoint fall back a little
    for (const e of g.enemies) if (!e.dead && e.pos.distanceTo(cp.pos) < 14) { e.state = 'seekCover'; e.cover = null; }
    if (this.phase === 3) this.capture = Math.max(0, this.capture - 0.2);
  }
}
