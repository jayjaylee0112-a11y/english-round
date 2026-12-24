// Multiplayer: one host (spectator + runs the whole battle) and up to 26 players.
// Host: runs mission, AI, vehicles; remote players are targets for NK; sends a compact world snapshot 4x/s.
// Players: move/shoot locally, send their state 5x/s; NK/ROK soldiers and vehicles are puppets that follow the snapshot;
//          hits on puppets go to the host as events; the host sends back damage when NK shoot a player.
import * as THREE from 'three';
import { Soldier } from './enemy.js';
import { packI16, unpackI16 } from './net.js';
import { heightAt, hasLOS, rayWorld } from './world.js';
import { sfx } from './audio.js';

const V = () => new THREE.Vector3();
const ANIMS = ['Idle', 'Run', 'Fire', 'CrouchAim', 'Grenade'];
const SEND_DT = 0.2, SNAP_DT = 0.25, META_DT = 0.5, NEAR = 230;

function nameTag(text, col = '#bfe3ff') {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const x = cv.getContext('2d');
  x.font = '800 34px "Noto Sans KR",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 6; x.strokeStyle = 'rgba(0,0,0,.75)'; x.strokeText(text, 128, 34); x.fillStyle = col; x.fillText(text, 128, 34);
  const t = new THREE.CanvasTexture(cv); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(2.2, 0.55, 1); s.position.y = 2.25; s.renderOrder = 5; return s;
}

// a human player seen from another computer (also an NK target on the host)
class Avatar {
  constructor(game, id, name, team, cole) {
    this.game = game; this.id = id; this.name = name; this.team = 'ally'; this.squad = team; this.isRemote = true; this.isUnit = false;
    this.s = new Soldier(game.tplAlly, game.assets.clips); this.root = this.s.root; this.tag = nameTag(name, cole ? '#ffcf3a' : team === 2 ? '#ffd59a' : '#bfe3ff'); if (cole) this.tag.scale.set(3.0, 0.75, 1); this.root.add(this.tag); game.scene.add(this.root);
    this.pos = V(); this.tgt = V(); this.yaw = 0; this.tyaw = 0; this.pitch = 0; this.flags = 16; this.hp = 100; this.alive = true; this.crouch = false; this.speed2d = 0; this.has = false; this.fireT = 0; this.lastShots = 0;
    this.root.visible = false;
  }
  setState(str) {
    if (!str) return; const a = str.split(','); const x = +a[0], y = +a[1], z = +a[2]; if (!isFinite(x)) return;
    if (!this.has) { this.pos.set(x, y, z); this.yaw = +a[3]; } this.has = true; this.tgt.set(x, y, z); this.tyaw = +a[3]; this.pitch = +a[4]; this.flags = +a[5]; this.hp = +a[6];
    this.alive = !(this.flags & 8) && this.hp > 0; this.crouch = !!(this.flags & 2); this.speed2d = this.flags & 1 ? 4 : 0;
  }
  get inPlane() { return !!(this.flags & 16); }
  chest(out = V()) { return out.set(this.pos.x, this.pos.y + (this.crouch ? 0.85 : 1.3), this.pos.z); }
  eye(out = V()) { return out.set(this.pos.x, this.pos.y + 1.6, this.pos.z); }
  damage(n, from, game) { if (!this.alive || this.inPlane) return false; game.mp.toPlayer(this.id, { t: 'd', n: Math.round(n), x: +from.x.toFixed(1), y: +from.y.toFixed(1), z: +from.z.toFixed(1) }); return false; }
  update(dt) {
    const g = this.game; this.root.visible = this.has && !this.inPlane;
    if (!this.root.visible) return;
    const k = Math.min(1, dt * 10); this.pos.lerp(this.tgt, k); let dy = this.tyaw - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * k;
    this.root.position.copy(this.pos); this.root.rotation.y = this.yaw + Math.PI;
    const anim = !this.alive ? (Math.random() < 0.5 ? 'Death' : 'Death') : this.flags & 4 ? 'Fire' : this.flags & 1 ? 'Run' : this.crouch ? 'CrouchAim' : 'Idle';
    if (this.s.cur !== anim) this.s.play(anim, { fade: 0.15, once: anim === 'Death' });
    this.s.mixer.update(dt); this.tag.visible = this.alive;
    if (this.alive && this.flags & 4 && (this.fireT -= dt) <= 0) { // muzzle flash, tracer and sound for a friend's shots
      this.fireT = 0.12; const m = this.s.rifle ? this.s.muzzleWorld(V()) : this.eye(V()); const d = V().set(-Math.sin(this.yaw), Math.sin(this.pitch), -Math.cos(this.yaw)).normalize();
      g.fx.muzzle(m, 0.9); if (Math.random() < 0.5) g.fx.tracer(m, m.clone().addScaledVector(d, 60)); const hd = m.distanceTo(g.player.pos); if (hd < 120 && Math.random() < 0.6) sfx.m4far(hd, 0);
    }
  }
  dispose() { this.game.scene.remove(this.root); }
}

export class MP {
  constructor(game, net, o) { Object.assign(this, o); this.game = game; this.net = net; this.avatars = new Map(); this.sendT = 0; this.snapT = 0; this.metaT = 0; this.lastMeta = ''; this.snapAge = 0; this.puppets = new Map(); this.vsnap = null; this.usnap = null; this.base = `rooms/${o.code}`; this.myHits = new Map(); }
  get isHost() { return this.role === 'host'; }
  get isClient() { return this.role === 'client'; }
  start() {
    const n = this.net, B = this.base;
    n.on(`${B}/players`, ps => { ps = ps || {}; this.players = ps;
      for (const [id, p] of Object.entries(ps)) if (id !== this.id && !this.avatars.has(id)) this.avatars.set(id, new Avatar(this.game, id, p.cole ? '★ Cole 대위 ' + p.n : p.n, p.team, p.cole));
      for (const [id, a] of this.avatars) if (!ps[id]) { a.dispose(); this.avatars.delete(id); if (this.game.hud) this.game.hud.toast(a.name + ' 님이 나갔어요'); } });
    // Captain Cole's rally marker (T key) — everyone in the room sees it
    n.on(`${B}/ping`, pg => { if (pg && pg.t && pg.t !== this.lastPing) { this.lastPing = pg.t; this.showPing(pg); } });
    if (this.cole) addEventListener('keydown', e => { if (e.code !== 'KeyT' || e.repeat || this.game.state !== 'play') return; const g = this.game, c = g.camera, d = new THREE.Vector3(); c.getWorldDirection(d);
      let t = rayWorld(g.colliders, c.position, d, 400); if (t < 0) t = 120; const pt = c.position.clone().addScaledVector(d, t);
      n.set(`${B}/ping`, { x: +pt.x.toFixed(1), y: +pt.y.toFixed(1), z: +pt.z.toFixed(1), t: Date.now(), n: this.name }); });
    n.on(`${B}/s`, s => { s = s || {}; for (const [id, str] of Object.entries(s)) { const a = this.avatars.get(id); if (a) a.setState(str); } });
    if (this.isHost) n.onAdd(`${B}/eh`, (k, ev) => { this.hostEvent(ev); n.remove(`${B}/eh/${k}`); });
    else {
      n.on(`${B}/snap`, s => { if (s) { this.usnap = unpackI16(s.u); this.vsnap = unpackI16(s.v); this.snapAge = 0; } });
      n.on(`${B}/meta`, m => { if (m) this.applyMeta(m); });
      n.onAdd(`${B}/ep/${this.id}`, (k, ev) => { this.playerEvent(ev); n.remove(`${B}/ep/${this.id}/${k}`); });
      n.on(`${B}/state`, st => { if (st === 'end' || st === null) this.roomClosed(st); });
    }
  }
  showPing(pg) {
    const g = this.game; if (!this.pingMesh) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 80, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xffcf3a, transparent: true, opacity: 0.55, depthWrite: false, fog: false, side: THREE.DoubleSide }));
      m.userData.outlineParameters = { visible: false }; m.renderOrder = 3; g.scene.add(m); this.pingMesh = m; }
    this.pingMesh.position.set(pg.x, pg.y + 40, pg.z); this.pingMesh.visible = true; this.pingT = 25;
    g.hud.banner('★ Cole 대위: "여기로 집결!"', 'Rally on my mark! — 노란 빛기둥으로 모여라');
  }
  toHost(ev) { this.net.push(`${this.base}/eh`, ev); }
  toPlayer(id, ev) { this.net.push(`${this.base}/ep/${id}`, ev); }
  avatarList() { return [...this.avatars.values()]; }
  // NK can shoot at players who have landed and are alive
  targets() { return this.avatarList().filter(a => a.has && a.alive && !a.inPlane); }
  // positions that keep soldiers awake / unlock checkpoints
  focusPts() { if (!this.isHost) return [this.game.player.pos]; const l = this.targets().map(a => a.pos); return l.length ? l : []; }

  update(dt) {
    if (this.pingMesh && this.pingMesh.visible) { this.pingT -= dt; this.pingMesh.material.opacity = 0.35 + 0.25 * Math.sin(this.pingT * 4); if (this.pingT <= 0) this.pingMesh.visible = false; }
    const g = this.game;
    for (const a of this.avatars.values()) a.update(dt);
    if (this.isClient) {
      if ((this.sendT -= dt) <= 0) { this.sendT = SEND_DT; const p = g.player; const intro = g.intro && g.intro.active;
        const plane = intro && g.intro.stage === 'plane'; const firing = p.shots !== this.lastShots; this.lastShots = p.shots;
        const fl = (p.speed2d > 1 ? 1 : 0) | (p.crouch ? 2 : 0) | (firing ? 4 : 0) | (!p.alive ? 8 : 0) | (plane ? 16 : 0);
        this.net.set(`${this.base}/s/${this.id}`, `${p.pos.x.toFixed(1)},${(intro ? p.pos.y : p.y).toFixed(1)},${p.pos.z.toFixed(1)},${p.yaw.toFixed(2)},${p.pitch.toFixed(2)},${fl},${Math.max(0, Math.round(p.hp))}`); }
      this.snapAge += dt; this.applySnap(dt);
    }
    if (this.isHost) {
      if ((this.colT = (this.colT || 0) - dt) <= 0 && g.chunks && g.chunks.extraCenters) { this.colT = 1; g.chunks.extraCenters(this.focusPts()); }
      if ((this.snapT -= dt) <= 0) { this.snapT = SNAP_DT; this.sendSnap(); }
      if ((this.metaT -= dt) <= 0) { this.metaT = META_DT; const m = this.metaNow(); const s = JSON.stringify(m); if (s !== this.lastMeta) { this.lastMeta = s; this.net.set(`${this.base}/meta`, m); } }
    }
  }

  // ---------------- host side ----------------
  hostEvent(ev) {
    const g = this.game; if (!ev) return;
    if (ev.t === 'h') { const e = g.enemies.find(u => u.netId === ev.id); if (!e || e.dead) return; const av = this.avatars.get(ev.p); const killed = e.damage(ev.n, av ? av.pos : e.pos, g); if (killed) { if (av) this.toPlayer(ev.p, { t: 'k', id: ev.id, h: ev.hd ? 1 : 0 }); g.hud.kill(e.name, !!ev.hd, 'squad', false, av ? av.name : ''); } }
    else if (ev.t === 'v') { const v = g.vehicles[ev.i]; if (v && !v.dead && v.team === 'enemy') { v.damage(ev.n, g, false); if (v.dead && ev.p) this.toPlayer(ev.p, { t: 'kv', i: ev.i }); } }
  }
  sendSnap() {
    const g = this.game, F = this.focusPts(), u = [];
    const near = p => F.some(f => Math.abs(f.x - p.x) < NEAR && Math.abs(f.z - p.z) < NEAR);
    for (const [list, rok] of [[g.enemies, 0], [g.allies, 1]]) for (const e of list) {
      if (e.netId === undefined || e.sleep || (e.dead && (e.deadT || 0) > 3) || !near(e.pos)) continue;
      const ai = Math.max(0, ANIMS.indexOf(e.cur)); u.push(e.netId, Math.round(e.pos.x * 8), Math.round(e.pos.y * 8), Math.round(e.pos.z * 8), Math.round(((e.yaw + Math.PI) % (2 * Math.PI) - Math.PI) * 1000), ai | (rok << 3) | ((e.dead ? 1 : 0) << 4) | ((e.cur === 'Fire' ? 1 : 0) << 5));
      if (u.length > 6 * 160) break; }
    const v = [];
    for (const x of g.vehicles) { const yaw = Math.atan2(Math.sin(x.yaw || 0), Math.cos(x.yaw || 0)); v.push(Math.round(x.pos.x * 8), Math.round(x.pos.y * 8), Math.round(x.pos.z * 8), Math.round(yaw * 1000), Math.round(Math.atan2(Math.sin(x.turretYaw || 0), Math.cos(x.turretYaw || 0)) * 1000), Math.round(Math.max(0, x.hp)), (x.dead ? 1 : 0) | (x.active ? 2 : 0) | ((x.cd > (x.reload || 4) - 0.3) ? 4 : 0)); }
    this.net.set(`${this.base}/snap`, { u: packI16(u), v: packI16(v) });
  }
  metaNow() { const M = this.game.mission; return { cp: M.cpIndex, done: M.done ? 1 : 0, win: M.won ? 1 : 0, nv: this.game.vehicles.length, ...(M.metaExtra ? M.metaExtra() : {}) }; }

  // ---------------- player side ----------------
  hitUnit(e, n, head) { this.toHost({ t: 'h', id: e.netId, n: Math.round(n), p: this.id, hd: head ? 1 : 0 }); this.myHits.set(e.netId, performance.now()); }
  hitVehicle(v, n) { const i = this.game.vehicles.indexOf(v); if (i >= 0) this.toHost({ t: 'v', i, n: +n.toFixed(2), p: this.id }); }
  playerEvent(ev) {
    const g = this.game, p = g.player; if (!ev) return;
    if (ev.t === 'd') { if (p.alive && !(g.intro && g.intro.active)) p.damage(ev.n, new THREE.Vector3(ev.x, ev.y, ev.z), g); }
    else if (ev.t === 'k') { const e = this.puppets.get(ev.id); p.kills++; g.hud.hitmarker(true, !!ev.h); sfx.kill(); g.hud.kill(e ? e.name : '북한군', !!ev.h); }
    else if (ev.t === 'kv') { const v = g.vehicles[ev.i]; p.kills++; g.hud.kill(v ? v.name : '적 차량', false, 'player', true); }
  }
  applySnap(dt) {
    const g = this.game, M = g.mission; if (!this.usnap) return;
    const seen = new Set(); const U = this.usnap;
    for (let i = 0; i + 5 < U.length; i += 6) {
      const id = U[i], x = U[i + 1] / 8, y = U[i + 2] / 8, z = U[i + 3] / 8, yaw = U[i + 4] / 1000, f = U[i + 5]; seen.add(id);
      let e = this.puppets.get(id);
      if (!e) { if (f & 16) continue; const rok = !!(f & 8); e = M.unit(rok ? 'rok' : 'nk', x, z, yaw, { name: rok ? '국군' : '북한군' }); e.puppet = true; e.netId = id; e.pos.y = y; this.puppets.set(id, e); (rok ? g.allies : g.enemies).push(e); g.scene.add(e.root); }
      e.ptgt = e.ptgt || V(); e.ptgt.set(x, y, z); e.pyaw = yaw; e.panim = ANIMS[f & 7] || 'Idle'; e.pfire = !!(f & 32); e.lastSeenSnap = 0;
      if ((f & 16) && !e.dead) { g.mp.applying = true; e.die(g); g.mp.applying = false; }
    }
    for (const [id, e] of this.puppets) if (!seen.has(id)) { e.lastSeenSnap = (e.lastSeenSnap || 0) + dt; if (e.lastSeenSnap > 2) { const list = e.team === 'enemy' ? g.enemies : g.allies; const k = list.indexOf(e); if (k >= 0) list.splice(k, 1); g.scene.remove(e.root); if (M.pool) (M.pool[e.side] = M.pool[e.side] || []).push(e); this.puppets.delete(id); } }
    // vehicles
    const Vs = this.vsnap; if (Vs) for (let i = 0, k = 0; i + 6 < Vs.length && k < g.vehicles.length; i += 7, k++) {
      const v = g.vehicles[k]; const x = Vs[i] / 8, y = Vs[i + 1] / 8, z = Vs[i + 2] / 8, yaw = Vs[i + 3] / 1000, ty = Vs[i + 4] / 1000, hp = Vs[i + 5], f = Vs[i + 6];
      if (v.kind !== 'core') { v.pos.x += (x - v.pos.x) * Math.min(1, dt * 6); v.pos.z += (z - v.pos.z) * Math.min(1, dt * 6); let d = yaw - v.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); v.yaw += d * Math.min(1, dt * 6); let dt2 = ty - v.turretYaw; dt2 = Math.atan2(Math.sin(dt2), Math.cos(dt2)); v.turretYaw += dt2 * Math.min(1, dt * 6); if (v.root.visible || f & 2) v.place(); }
      if (f & 2 && !v.active && v.activate) v.activate();
      if (!v.dead && (f & 1)) { this.applying = true; v.damage(99999, g, false); this.applying = false; } else if (!v.dead && hp < v.hp) v.hp = hp;
      if (f & 4 && !v.dead && v.kind !== 'core' && (v.pfT = (v.pfT || 0) - dt) <= 0 && v.muzzle) { v.pfT = 2; const m = v.muzzle(V()); g.fx.muzzle(m, 2.2); sfx.boom && sfx.boom(m.distanceTo(g.player.pos) / 3); }
    }
  }
  applyMeta(m) {
    const g = this.game, M = g.mission; this.meta = m; if (M.applyExtra) M.applyExtra(m);
    while (M.cpIndex < m.cp) M.unlockCp(M.cpIndex + 1, false);
    if (m.done && !this.ended) { this.ended = true; setTimeout(() => g.end(!!m.win), 1500); }
  }
  roomClosed(st) { if (this.ended) return; this.ended = true; const g = this.game; g.hud.banner(st === 'end' ? '작전 종료' : '호스트가 방을 닫았어요', '메뉴로 돌아갑니다'); setTimeout(() => location.reload(), 4000); }

  // ---------------- host spectator camera ----------------
  spectate(dt, inp) {
    const g = this.game, cam = g.camera, p = g.player; const K = this.keys || (this.keys = {});
    if (!this.specInit) { this.specInit = true; { const c0 = this.game.mission.CPS[0]; this.cp = new THREE.Vector3(c0[0], heightAt(c0[0], c0[1]) + 22, c0[1] + 20); } this.cyaw = 0; this.cpitch = -0.3; addEventListener('keydown', e => { K[e.code] = true; if (e.code === 'KeyN') this.cycleFollow(); }); addEventListener('keyup', e => { K[e.code] = false; }); }
    this.cyaw -= inp.dx * 2.2; this.cpitch = Math.max(-1.45, Math.min(1.2, this.cpitch - inp.dy * 2.2));
    const fw = new THREE.Vector3(-Math.sin(this.cyaw), 0, -Math.cos(this.cyaw)), rt = new THREE.Vector3(-fw.z, 0, fw.x);
    const f = this.followId && this.avatars.get(this.followId);
    if (f && f.has) { const want = f.pos.clone().addScaledVector(fw, -9).add(new THREE.Vector3(0, 4.5, 0)); this.cp.lerp(want, Math.min(1, dt * 4)); if (inp.mz || inp.mx) this.followId = null; }
    else { const sp = (inp.sprint ? 90 : 30) * dt; this.cp.addScaledVector(fw, inp.mz * sp).addScaledVector(rt, inp.mx * sp); if (K.Space) this.cp.y += sp; if (K.KeyC || K.ControlLeft) this.cp.y -= sp; const gy = heightAt(this.cp.x, this.cp.z) + 1.5; if (this.cp.y < gy) this.cp.y = gy; }
    cam.position.copy(this.cp); cam.rotation.set(this.cpitch, this.cyaw, 0, 'YXZ'); cam.updateMatrixWorld();
    p.pos.set(this.cp.x, heightAt(this.cp.x, this.cp.z), this.cp.z); p.y = p.pos.y; p.yaw = this.cyaw;   // chunks, fog and sounds follow the camera
    if ((this.hudT = (this.hudT || 0) - dt) <= 0) { this.hudT = 0.5; const list = this.avatarList(); const alive = list.filter(a => a.alive && a.has).length;
      g.hud.el.objText.textContent = `관전 중 (호스트) · 방 ${this.code} · 플레이어 ${list.length}명 (생존 ${alive}) · WASD 이동 · Shift 빠르게 · Space/C 위아래 · N 플레이어 따라가기` + (f ? ` · 따라가는 중: ${f.name}` : ''); }
  }
  cycleFollow() { const l = this.avatarList().filter(a => a.has && !a.inPlane); if (!l.length) { this.followId = null; return; } const i = l.findIndex(a => a.id === this.followId); this.followId = l[(i + 1) % l.length].id; this.game.hud.toast('따라가기: ' + this.avatars.get(this.followId).name); }
}

// splash damage from NK explosions also reaches remote players (host)
export function splashRemotes(g, pos, R, dInf) {
  if (!g.mp || !g.mp.isHost) return; const up = pos.clone().setY(pos.y + 0.4);
  for (const a of g.mp.targets()) { const c = a.chest(V()); const d = pos.distanceTo(c); if (d < R && hasLOS(g.colliders, up, c)) a.damage(dInf * 0.75 * (1 - d / R), pos, g); }
}
