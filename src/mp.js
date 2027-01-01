// Multiplayer: one host (spectator + runs the whole battle) and up to 26 players.
// Host: runs mission, AI, vehicles; remote players are targets for NK; sends a compact world snapshot 4x/s.
// Players: move/shoot locally, send their state 5x/s; NK/ROK soldiers and vehicles are puppets that follow the snapshot;
//          hits on puppets go to the host as events; the host sends back damage when NK shoot a player.
import { makeHeli, spinHeli } from './heli.js';
import { dress, HEROES, heroTemplate } from './miller.js';
import * as THREE from 'three';
import { Soldier, lazyBones } from './enemy.js';
import { packI16, unpackI16, cleanName } from './net.js';
import { heightAt, hasLOS, rayWorld } from './world.js';
import { sfx } from './audio.js';

const V = () => new THREE.Vector3();
const ANIMS = ['Idle', 'Run', 'Fire', 'CrouchAim', 'Grenade'];
const SEND_DT = 0.2, SNAP_DT = 0.25, META_DT = 0.5, NEAR = 75, CELL = 160, RESPAWN = 5, LOST = 15;
const cellOf = p => [Math.floor(p.x / CELL), Math.floor(p.z / CELL)];

function nameTag(text, col = '#bfe3ff') {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const x = cv.getContext('2d');
  x.font = '800 34px "Noto Sans KR",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 6; x.strokeStyle = 'rgba(0,0,0,.75)'; x.strokeText(text, 128, 34); x.fillStyle = col; x.fillText(text, 128, 34);
  const t = new THREE.CanvasTexture(cv); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(2.2, 0.55, 1); s.position.y = 2.25; s.renderOrder = 5; return s;
}

// a human player seen from another computer (also an NK target on the host)
class Avatar {
  constructor(game, id, name, team, cole) {
    this.game = game; this.id = id; this.name = name; this.team = 'ally'; this.squad = team; this.isRemote = true; this.isUnit = false;
    this.s = new Soldier(cole ? heroTemplate(game, 'cole') : game.tplAlly, game.assets.clips); this.root = this.s.root; lazyBones(this.s); this.tag = nameTag(name, cole ? '#ffcf3a' : team === 2 ? '#ffd59a' : '#bfe3ff'); if (cole) this.tag.scale.set(3.0, 0.75, 1); this.root.add(this.tag); game.scene.add(this.root);
    this.pos = V(); this.tgt = V(); this.yaw = 0; this.tyaw = 0; this.pitch = 0; this.flags = 16; this.hp = 100; this.alive = true; this.crouch = false; this.speed2d = 0; this.has = false; this.fireT = 0; this.lastShots = 0;
    this.root.visible = false;
  }
  setState(str) { if (!str || str === this.raw) return; this.raw = str; this.take(str.split(',')); }
  take(a) {
    const x = +a[0], y = +a[1], z = +a[2]; if (!isFinite(x)) return;
    if (!this.has) { this.pos.set(x, y, z); this.yaw = +a[3]; } this.has = true; this.tgt.set(x, y, z); this.tyaw = +a[3]; this.pitch = +a[4]; this.flags = +a[5]; this.hp = +a[6];
    this.alive = !(this.flags & 8) && this.hp > 0; this.crouch = !!(this.flags & 2); this.speed2d = this.flags & 1 ? 4 : 0; this.car = a[7] !== undefined && a[7] !== '' ? [+a[7], +a[8], +a[9]] : null;
  }
  get inPlane() { return !!(this.flags & 16); }
  // survival map: other players can be hit
  get dead() { return !this.has || !this.alive || this.inPlane || !!(this.flags & 64); }
  hitVolumes() { const p = this.pos, k = this.crouch ? 0.62 : 1; return { body: [new THREE.Vector3(p.x, p.y + 0.35, p.z), new THREE.Vector3(p.x, p.y + 1.42 * k, p.z)], bodyR: 0.29, head: new THREE.Vector3(p.x, p.y + 1.68 * k, p.z), headR: 0.16 }; }
  chest(out = V()) { return out.set(this.pos.x, this.pos.y + (this.crouch ? 0.85 : 1.3), this.pos.z); }
  eye(out = V()) { return out.set(this.pos.x, this.pos.y + 1.6, this.pos.z); }
  damage(n, from, game) { if (!this.alive || this.inPlane) return false; if (game.mp.isClient) { game.mp.toHost({ t: 'pp', to: this.id, p: game.mp.id, n: Math.round(n), x: +from.x.toFixed(1), y: +from.y.toFixed(1), z: +from.z.toFixed(1) }); return false; } game.mp.toPlayer(this.id, { t: 'd', n: Math.round(n), x: +from.x.toFixed(1), y: +from.y.toFixed(1), z: +from.z.toFixed(1) }); return false; }
  update(dt) {
    const g = this.game; this.root.visible = this.has && !this.inPlane; this.inCoverTime = this.speed2d > 1 ? 0 : (this.inCoverTime || 0) + dt;
    if (!this.root.visible) return;
    const k = Math.min(1, dt * 10); this.pos.lerp(this.tgt, k); let dy = this.tyaw - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * k;
    if (this.flags & 64) { this.root.visible = false; if (this.flags & 4 && this.alive && (this.fireT -= dt) <= 0) { this.fireT = 0.1; const m = this.eye(V()); m.y += 1.1; const d = V().set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch)); m.addScaledVector(d, 2); g.fx.muzzle(m, 1.3); g.fx.tracer(m, m.clone().addScaledVector(d, 90)); const hd = m.distanceTo(g.player.pos); if (hd < 220) sfx.m4far(hd, 0); } return; }
    if (this.flags & 32 && !this.heli) { this.heli = makeHeli(); g.scene.add(this.heli); } if (this.heli) { this.heli.visible = !!(this.flags & 32) && this.alive; if (this.heli.visible) { this.heli.position.copy(this.pos); this.heli.rotation.y = this.yaw; spinHeli(this.heli, dt); g.rotorL = Math.max(g.rotorL || 0, 0.5 * Math.max(0, 1 - this.pos.distanceTo(g.player.pos) / 160)); this.root.visible = false; return; } }
    this.root.position.copy(this.pos); this.root.rotation.y = this.yaw + Math.PI;
    const anim = !this.alive ? 'Death' : this.flags & 4 ? 'Fire' : this.flags & 1 ? 'Run' : this.crouch ? 'CrouchAim' : 'Idle';
    if (this.s.cur !== anim) this.s.play(anim, { fade: 0.15, once: anim === 'Death' });
    /* 26 friends at once: far ones and those behind you move their bones less often, like the soldiers do */
    const S = this.s, cd = this.pos.distanceTo(g.camera.position), on = g.inView(this.pos); S.offView = !on; if ((this.lodT = (this.lodT || 0) - dt) <= 0) { this.lodT = 0.4; S.applyLod(cd); }
    this.an = ((this.an || 0) + 1) & 3; this.acc = (this.acc || 0) + dt; if (on ? cd < 40 || (this.an & 1) : this.an === 0) { S.mixer.update(this.acc); this.acc = 0; } this.tag.visible = this.alive && cd < 140 && (!g.mission.br || g.mission.pal(this) || !!(g.mp && g.mp.isHost));   /* on the survival map only friends carry a name */
    if (this.alive && this.flags & 4 && (this.fireT -= dt) <= 0) { // muzzle flash, tracer and sound for a friend's shots
      this.fireT = 0.12; const m = this.s.rifle ? this.s.muzzleWorld(V()) : this.eye(V()); const d = V().set(-Math.sin(this.yaw), Math.sin(this.pitch), -Math.cos(this.yaw)).normalize();
      g.fx.muzzle(m, 0.9); if (Math.random() < 0.5) g.fx.tracer(m, m.clone().addScaledVector(d, 60)); const hd = m.distanceTo(g.player.pos); if (hd < 120 && Math.random() < 0.6) sfx.m4far(hd, 0);
    }
  }
  dispose() { this.game.scene.remove(this.root); if (this.heli) this.game.scene.remove(this.heli); }
}

export class MP {
  constructor(game, net, o) { Object.assign(this, o); this.game = game; this.net = net; this.avatars = new Map(); this.sendT = 0; this.snapT = 0; this.metaT = 0; this.lastMeta = ''; this.puppets = new Map(); this.vsnap = null; this.cells = new Map(); this.liveCells = new Set(); this.booms = []; this.online = true; this.lostT = 0; this.deadT = 0; this.applying = false; this.base = `rooms/${o.code}`; this.myHits = new Map(); }
  get isHost() { return this.role === 'host'; }
  get isClient() { return this.role === 'client'; }
  start() {
    const n = this.net, B = this.base;
    n.on(`${B}/players`, ps => { ps = ps || {}; this.players = ps;
      for (const [id, p] of Object.entries(ps)) if (id !== this.id && !this.avatars.has(id)) this.avatars.set(id, new Avatar(this.game, id, (p.cole ? '★ Cole 대위 ' : '') + cleanName(p.n), p.team, p.cole));
      for (const [id, a] of this.avatars) if (!ps[id]) { a.dispose(); this.avatars.delete(id); if (this.game.hud) this.game.hud.toast(a.name + ' 님이 나갔어요'); } });
    // Captain Cole's rally marker (T key) — everyone in the room sees it
    n.on(`${B}/ping`, pg => { if (pg && pg.t && pg.t !== this.lastPing) { this.lastPing = pg.t; this.showPing(pg); } });
    if (this.cole) addEventListener('keydown', e => { if (e.code !== 'KeyT' || e.repeat || this.game.state !== 'play') return; const g = this.game, c = g.camera, d = new THREE.Vector3(); c.getWorldDirection(d);
      let t = rayWorld(g.colliders, c.position, d, 400); if (t < 0) t = 120; const pt = c.position.clone().addScaledVector(d, t);
      n.set(`${B}/ping`, { x: +pt.x.toFixed(1), y: +pt.y.toFixed(1), z: +pt.z.toFixed(1), t: Date.now(), n: this.name }); });
    // where everybody is: only the host reads each player's own line; he sends all of them on as one short text (snap/pl), in the order of snap/pi.
    // (26 players reading 26 players was two thirds of all the data.) A host with an older version does not do that: then read the lines ourselves.
    const lines = () => n.on(`${B}/s`, s => { s = s || {}; for (const [id, str] of Object.entries(s)) { const a = this.avatars.get(id); if (a) a.setState(str); } });
    if (this.isHost) lines(); else { n.on(`${B}/snap/pi`, s => { if (s) { this.plIds = s.split(','); if (this.plLast) this.applyPl(this.plLast); } }); n.on(`${B}/snap/pl`, s => { if (s) this.applyPl(s); }); setTimeout(() => { if (!this.plAt && !this.ended) lines(); }, 6000); }
    if (this.isHost) n.onAdd(`${B}/eh`, (k, ev) => { this.hostEvent(ev); n.remove(`${B}/eh/${k}`); });
    else {
      n.on(`${B}/veh`, s => { if (s) this.vsnap = unpackI16(s); });
      n.on(`${B}/meta`, m => { if (m) this.applyMeta(m); });
      n.on(`${B}/fx`, s => this.playBooms(s));
      n.onAdd(`${B}/ep/${this.id}`, (k, ev) => { this.playerEvent(ev); n.remove(`${B}/ep/${this.id}/${k}`); });
      n.on(`${B}/state`, st => { if (st === 'end') this.roomClosed(st); else if (st === null) { if (!this.lostT && !this.ended) { this.lostT = LOST; this.game.hud.banner('호스트 연결이 끊겼어요', `${LOST}초 동안 다시 연결을 기다려요`); } } else if (this.lostT) { this.lostT = 0; this.enter(); this.game.hud.toast('호스트와 다시 연결됐어요'); } });
    }
    n.onAdd(`${B}/sh`, (k, s) => { if (s && s.p !== this.id) this.game.addShield(s, s.p); });   // friends' shields stop bullets here too (on the host they protect them from NK)
    n.onConn(on => { if (!on && this.online) this.game.hud.toast('인터넷 연결이 끊겼어요 — 다시 연결하는 중'); const back = on && !this.online; this.online = on; if (back) this.enter(); });
    // the host shows every explosion to everybody
    if (this.isHost) { const fx = this.game.fx, ex = fx.explosion.bind(fx); fx.explosion = p => { ex(p); if (this.booms.length < 24) this.booms.push([p.x, p.y, p.z, this.boomBy || '']); }; }
  }
  // (re)write our place in the room after a dropped connection
  enter() {
    const n = this.net, B = this.base;
    if (this.isHost) { n.set(`${B}/host`, { id: this.id, n: cleanName(this.name) }); n.set(`${B}/state`, 'play'); n.removeOnDisconnect(B); this.lastMeta = ''; this.lastVeh = ''; this.cellWas = {}; this.plWas = ''; this.plKey = ''; }
    else { n.set(`${B}/players/${this.id}`, { n: cleanName(this.name), team: this.team || 1, cole: !!this.cole }); n.removeOnDisconnect(`${B}/players/${this.id}`); n.removeOnDisconnect(`${B}/s/${this.id}`); }
  }
  sendShield(s) { this.net.push(`${this.base}/sh`, { x: +s.x.toFixed(2), y: +s.y.toFixed(2), z: +s.z.toFixed(2), w: +s.w.toFixed(3), p: this.id }); }
  noteBoom(p) { if (this.isClient) this.toHost({ t: 'x', x: +p.x.toFixed(1), y: +p.y.toFixed(1), z: +p.z.toFixed(1), p: this.id }); }
  playBooms(s) {
    if (!s || s === this.lastFx) return; this.lastFx = s; const g = this.game;
    for (const e of s.slice(s.indexOf('|') + 1).split(';')) { const [x, y, z, by] = e.split(','); if (by === this.id) continue; const p = new THREE.Vector3(+x, +y, +z), d = p.distanceTo(g.player.pos); if (!isFinite(d) || d > 320) continue; g.fx.explosion(p); if (g.mission.fun) g.mission.fun.boomAt(p, 1.5); sfx.boom(d); g.shake = Math.max(g.shake, Math.max(0, 0.7 - d / 35)); }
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
  focusPts() { return this.isHost ? this.avatarList().filter(a => a.has && !a.inPlane).map(a => a.pos) : [this.game.player.pos]; }

  // Camp Page: the battle starts when everybody has seen (or skipped) the film, 15 s after the first one is through, or after 150 s
  filmDone() {
    if (this.filmOver) return true; const L = this.avatarList(), T = performance.now(); if (!this.film0) this.film0 = T; const in_ = L.filter(a => a.has && !a.inPlane).length; if (in_ && !this.film1) this.film1 = T;
    if ((L.length && in_ === L.length) || (this.film1 && T - this.film1 > 15000) || T - this.film0 > 150000) this.filmOver = true; return !!this.filmOver;
  }
  update(dt) {
    if (this.pingMesh && this.pingMesh.visible) { this.pingT -= dt; this.pingMesh.material.opacity = 0.35 + 0.25 * Math.sin(this.pingT * 4); if (this.pingT <= 0) this.pingMesh.visible = false; }
    const g = this.game;
    for (const a of this.avatars.values()) a.update(dt);
    if (this.isClient) {
      if (this.lostT > 0 && (this.lostT -= dt) <= 0) this.roomClosed(null);
      { const p = g.player; if (p.alive) this.deadT = 0; else if (!g.mission.br && !(g.intro && g.intro.active) && (this.deadT += dt) >= RESPAWN) { this.deadT = 0; g.mission.respawn(); } }
      this.watchCells(g.player.pos);
      if ((this.sendT -= dt) <= 0 && this.online) { this.sendT = SEND_DT; const p = g.player; const intro = g.intro && g.intro.active;
        const plane = (intro && (g.intro.stage === 'plane' || g.intro.stage === 'heli')) || !!(g.film && g.film.on); const v7 = g.mission.br && p.inVehicle ? g.vehicles.indexOf(p.inVehicle) : -1, firing = p.shots !== this.lastShots || (v7 >= 0 && p.mgFiring); this.lastShots = p.shots;
        const fl = (p.speed2d > 1 ? 1 : 0) | (p.crouch ? 2 : 0) | (firing ? 4 : 0) | (!p.alive ? 8 : 0) | (plane ? 16 : 0) | (p.inJet && p.inJet.isHeli ? 32 : 0) | (v7 >= 0 ? 64 : 0);
        this.net.set(`${this.base}/s/${this.id}`, `${p.pos.x.toFixed(1)},${(intro ? p.pos.y : p.y).toFixed(1)},${p.pos.z.toFixed(1)},${p.yaw.toFixed(2)},${p.pitch.toFixed(2)},${fl},${Math.max(0, Math.round(p.hp))}${v7 >= 0 ? `,${v7},${p.inVehicle.yaw.toFixed(2)},${p.inVehicle.turretYaw.toFixed(2)}` : ''}`); }
      this.applySnap(dt);
    }
    if (this.isHost) {
      if ((this.colT = (this.colT || 0) - dt) <= 0 && g.chunks && g.chunks.extraCenters) { this.colT = 1; g.chunks.extraCenters(this.focusPts()); }
      if ((this.snapT -= dt) <= 0 && this.online) { this.snapT = SNAP_DT; this.sendSnap(); }
      if ((this.metaT -= dt) <= 0 && this.online) { this.metaT = META_DT; const m = this.metaNow(); const s = JSON.stringify(m); if (s !== this.lastMeta) { this.lastMeta = s; this.net.set(`${this.base}/meta`, m); } }
    }
  }

  // ---------------- host side ----------------
  hostEvent(ev) {
    const g = this.game; if (!ev) return; if (g.mission.br && g.mission.event(ev)) return;
    if (ev.t === 'h') { const e = g.enemies.find(u => u.netId === ev.id); if (!e || e.dead) return; const av = this.avatars.get(ev.p); const killed = e.damage(ev.n, av ? av.pos : e.pos, g); if (killed) { if (av) this.toPlayer(ev.p, { t: 'k', id: ev.id, h: ev.hd ? 1 : 0 }); if (g.mission.br) g.mission.say7(av ? av.name : '대원', e.name); else g.hud.kill(e.name, !!ev.hd, 'squad', false, av ? av.name : ''); } }
    else if (ev.t === 'x') { this.boomBy = ev.p; const p = new THREE.Vector3(+ev.x, +ev.y, +ev.z); g.fx.explosion(p); this.boomBy = ''; if (g.mission.fun) g.mission.fun.boomAt(p, 1.5); sfx.boom(p.distanceTo(g.player.pos)); }
    else if (ev.t === 'v') { const v = g.vehicles[ev.i]; if (v && !v.dead && (v.team === 'enemy' || g.mission.br)) { v.damage(ev.n, g, false); if (v.dead && ev.p) this.toPlayer(ev.p, { t: 'kv', i: ev.i }); } }
  }
  // all players in one text: 6 numbers each (place, view, flags + health); the first number says which list of names it belongs to
  packPl() {
    const L = this.avatarList().filter(a => a.has), ids = L.map(a => a.id).join(); if (!L.length) return null; if (ids !== this.plKey) { this.plKey = ids; this.plVer = ((this.plVer || 0) + 1) & 0x3fff; this.plNew = true; } const c = v => Math.max(-32000, Math.min(32000, Math.round(v))), o = [this.plVer];
    for (const a of L) o.push(c(a.tgt.x * 8), c(a.tgt.y * 8), c(a.tgt.z * 8), c(Math.atan2(Math.sin(a.tyaw), Math.cos(a.tyaw)) * 1000), c(a.pitch * 1000), (a.flags & 127) | (Math.max(0, Math.min(200, Math.round(a.hp))) << 7)); return packI16(o);
  }
  applyPl(s) { const U = unpackI16(s), I = this.plIds; this.plAt = 1; this.plLast = s; if (!I || +I[0] !== U[0]) return; for (let i = 1, k = 1; k + 5 < U.length && i < I.length; i++, k += 6) { const a = this.avatars.get(I[i]); if (a) a.take([U[k] / 8, U[k + 1] / 8, U[k + 2] / 8, U[k + 3] / 1000, U[k + 4] / 1000, U[k + 5] & 127, U[k + 5] >> 7]); } }
  // soldiers go out per 160 m cell; a player only downloads the 9 cells around them. Cells nobody is close to go out every second time, unchanged ones not at all
  sendSnap() {
    const g = this.game, B = this.base, want = new Set(), out = {}, F = this.focusPts(), odd = (this.snapN = (this.snapN || 0) + 1) & 1, was = this.cellWas || (this.cellWas = {}), near = k => { const [i, j] = k.split('_').map(Number); return F.some(p => Math.hypot(Math.max(i * CELL - p.x, 0, p.x - (i + 1) * CELL), Math.max(j * CELL - p.z, 0, p.z - (j + 1) * CELL)) < NEAR); };
    for (const p of this.focusPts()) { const [cx, cz] = cellOf(p); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) want.add(`${cx + i}_${cz + j}`); }
    for (const [list, rok] of [[g.enemies, 0], [g.allies, 1]]) for (const e of list) {
      if (e.netId === undefined || e.sleep || (e.dead && (e.deadT || 0) > 3)) continue; const [cx, cz] = cellOf(e.pos), k = `${cx}_${cz}`; if (!want.has(k)) continue;
      const ai = Math.max(0, ANIMS.indexOf(e.cur)); (out[k] = out[k] || []).push(e.netId, Math.round(e.pos.x * 8), Math.round(e.pos.y * 8), Math.round(e.pos.z * 8), Math.round(Math.atan2(Math.sin(e.yaw), Math.cos(e.yaw)) * 1000), ai | (rok << 3) | ((e.dead ? 1 : 0) << 4) | ((e.cur === 'Fire' ? 1 : 0) << 5) | ((HEROES.indexOf(e.side) + 1) << 6) | ((g.mission.br && e.squad || 0) << 9)); }
    const up = {}; let any = false; for (const k of Object.keys(out)) { const s = packI16(out[k]); if (s === was[k] || (odd && was[k] && !near(k))) continue; up[k] = was[k] = s; any = true; } for (const k of this.liveCells) if (!out[k]) { up[k] = null; delete was[k]; any = true; }
    { const s = this.packPl(); if (s && this.plNew) { this.plNew = false; up.pi = this.plVer + ',' + this.plKey; any = true; } if (s && s !== this.plWas) { up.pl = this.plWas = s; any = true; } } this.liveCells = new Set(Object.keys(out));
    if (any) this.net.update(`${B}/snap`, up);
    const v = []; if (!odd || g.mission.br) {
    for (const x of g.vehicles) v.push(Math.round(x.pos.x * 8), Math.round(x.pos.y * 8), Math.round(x.pos.z * 8), Math.round(Math.atan2(Math.sin(x.yaw || 0), Math.cos(x.yaw || 0)) * 1000), Math.round(Math.atan2(Math.sin(x.turretYaw || 0), Math.cos(x.turretYaw || 0)) * 1000), Math.round(Math.max(0, x.hp)), (x.dead ? 1 : 0) | (x.active ? 2 : 0) | ((x.cd > (x.reload || 4) - 0.3) ? 4 : 0));
    const vs = packI16(v); if (vs !== this.lastVeh) { this.lastVeh = vs; this.net.set(`${B}/veh`, vs); } }
    if (this.booms.length) { this.boomN = (this.boomN || 0) + 1; this.net.set(`${B}/fx`, this.boomN + '|' + this.booms.map(b => `${b[0].toFixed(1)},${b[1].toFixed(1)},${b[2].toFixed(1)},${b[3]}`).join(';')); this.booms = []; }
  }
  metaNow() { const M = this.game.mission; return { cp: M.cpIndex, done: M.done ? 1 : 0, win: M.won ? 1 : 0, nv: this.game.vehicles.length, ...(M.metaExtra ? M.metaExtra() : {}) }; }

  // ---------------- player side ----------------
  hitUnit(e, n, head) { this.toHost({ t: 'h', id: e.netId, n: Math.round(n), p: this.id, hd: head ? 1 : 0 }); this.myHits.set(e.netId, performance.now()); }
  hitVehicle(v, n) { const i = this.game.vehicles.indexOf(v); if (i >= 0) this.toHost({ t: 'v', i, n: +n.toFixed(2), p: this.id }); }
  playerEvent(ev) {
    const g = this.game, p = g.player; if (!ev) return;
    if (ev.t === 'd') { if (ev.by || ev.bn) g.mission.lastHit = { id: ev.by || '', name: ev.bn || '', t: g.elapsed }; if (p.alive && !(g.intro && g.intro.active && !g.intro.base)) p.damage(ev.n, new THREE.Vector3(ev.x, ev.y, ev.z), g); }
    else if (ev.t === 'pk') { p.kills++; if (g.mission.fun7) g.mission.fun7.kill(); g.hud.hitmarker(true, false); sfx.kill(); g.hud.banner('처치!', String(ev.n).replace(/[<>&]/g, '')); }
    else if (ev.t === 'k') { const e = this.puppets.get(ev.id); p.kills++; if (g.mission.fun7) g.mission.fun7.kill(); g.hud.hitmarker(true, !!ev.h); sfx.kill(); g.hud.kill(e ? e.name : '북한군', !!ev.h); if (e) g.inserts.fallen(e.pos); }
    else if (ev.t === 'kv') { const v = g.vehicles[ev.i]; p.kills++; g.hud.kill(v ? v.name : '적 차량', false, 'player', true); }
  }
  watchCells(p) { // subscribe to the cells around me, drop the ones I left
    const [cx, cz] = cellOf(p), at = `${cx}_${cz}`; if (at === this.cellAt) return; this.cellAt = at; const want = new Set(); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) want.add(`${cx + i}_${cz + j}`);
    for (const [k, c] of this.cells) if (!want.has(k)) { c.off(); this.cells.delete(k); }
    for (const k of want) if (!this.cells.has(k)) { const c = { d: null, off: null }; this.cells.set(k, c); c.off = this.net.on(`${this.base}/snap/${k}`, s => { c.d = s ? unpackI16(s) : null; }); }
  }
  applySnap(dt) {
    const g = this.game, M = g.mission;
    const seen = new Set(); for (const { d: U } of this.cells.values()) if (U) for (let i = 0; i + 5 < U.length; i += 6) {
      const id = U[i]; if (seen.has(id)) continue; const x = U[i + 1] / 8, y = U[i + 2] / 8, z = U[i + 3] / 8, yaw = U[i + 4] / 1000, f = U[i + 5]; seen.add(id);
      let e = this.puppets.get(id);
      if (e && (e.team === 'enemy') === !!(f & 8)) { this.dropPuppet(id, e); e = null; }   // number reused for another soldier
      if (!e) { if (f & 16) continue; const rok = !!(f & 8); const bud = HEROES[((f >> 6) & 7) - 1] || ''; e = M.unit(bud || (rok ? 'rok' : 'nk'), x, z, yaw, { name: bud ? { miller: '밀러', kang: '강태훈', park: '박도현', lee: '이준호', choi: '최민재', cole: '콜' }[bud] : rok ? '국군' : '북한군' }); if (bud) dress(e, bud); e.puppet = true; e.netId = id; e.pos.y = y; e.squadMate = false; this.puppets.set(id, e); (rok ? g.allies : g.enemies).push(e); g.scene.add(e.root); }
      if (M.br) e.squad = f >> 9 & 3; e.ptgt = e.ptgt || V(); e.ptgt.set(x, y, z); e.pyaw = yaw; e.panim = ANIMS[f & 7] || 'Idle'; e.pfire = !!(f & 32); e.lastSeenSnap = 0;
      if ((f & 16) && !e.dead) { g.mp.applying = true; e.die(g); g.mp.applying = false; }
    }
    for (const [id, e] of this.puppets) if (!seen.has(id)) { e.lastSeenSnap = (e.lastSeenSnap || 0) + dt; if (e.lastSeenSnap > (e.dead ? 6 : 2)) this.dropPuppet(id, e); }
    // vehicles
    const Vs = this.vsnap; if (Vs) for (let i = 0, k = 0; i + 6 < Vs.length && k < g.vehicles.length; i += 7, k++) {
      const v = g.vehicles[k]; const x = Vs[i] / 8, y = Vs[i + 1] / 8, z = Vs[i + 2] / 8, yaw = Vs[i + 3] / 1000, ty = Vs[i + 4] / 1000, hp = Vs[i + 5], f = Vs[i + 6];
      if (v.kind !== 'core' && !(v.driver && v.driver === g.player)) { v.pos.x += (x - v.pos.x) * Math.min(1, dt * 6); v.pos.z += (z - v.pos.z) * Math.min(1, dt * 6); let d = yaw - v.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); v.yaw += d * Math.min(1, dt * 6); let dt2 = ty - v.turretYaw; dt2 = Math.atan2(Math.sin(dt2), Math.cos(dt2)); v.turretYaw += dt2 * Math.min(1, dt * 6); if (v.root.visible || f & 2) v.place(); }
      if (f & 2 && !v.active && v.activate) v.activate();
      if (!v.dead && (f & 1)) { this.applying = true; v.damage(99999, g, false); this.applying = false; } else if (!v.dead && hp < v.hp) v.hp = hp;
      if (f & 4 && !v.dead && v.kind !== 'core' && (v.pfT = (v.pfT || 0) - dt) <= 0 && v.muzzle) { v.pfT = 2; const m = v.muzzle(V()); g.fx.muzzle(m, 2.2); sfx.boom && sfx.boom(m.distanceTo(g.player.pos) / 3); }
    }
  }
  dropPuppet(id, e) { const g = this.game, M = g.mission, list = e.team === 'enemy' ? g.enemies : g.allies, k = list.indexOf(e); if (k >= 0) list.splice(k, 1); g.scene.remove(e.root); if (M.pool) (M.pool[e.side] = M.pool[e.side] || []).push(e); this.puppets.delete(id); }
  applyMeta(m) {
    const g = this.game, M = g.mission; this.meta = m; if (M.applyExtra) M.applyExtra(m);
    while (M.cpIndex < m.cp) M.unlockCp(M.cpIndex + 1, false);
    if (m.done && !this.ended) { this.ended = true; setTimeout(() => g.end(M.br ? M.winner(m) : !!m.win), 1500); }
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
      g.hud.text(g.hud.el.objText, `관전 중 (호스트) · 방 ${this.code} · 플레이어 ${list.length}명 (생존 ${alive}) · WASD 이동 · Shift 빠르게 · Space/C 위아래 · N 플레이어 따라가기` + (f ? ` · 따라가는 중: ${f.name}` : '')); }
  }
  cycleFollow() { const l = this.avatarList().filter(a => a.has && !a.inPlane); if (!l.length) { this.followId = null; return; } const i = l.findIndex(a => a.id === this.followId); this.followId = l[(i + 1) % l.length].id; this.game.hud.toast('따라가기: ' + this.avatars.get(this.followId).name); }
}

// splash damage from NK explosions also reaches remote players (host)
export function splashRemotes(g, pos, R, dInf) {
  if (!g.mp || !g.mp.isHost) return; const up = pos.clone().setY(pos.y + 0.4);
  for (const a of g.mp.targets()) { const c = a.chest(V()); const d = pos.distanceTo(c); if (d < R && hasLOS(g.colliders, up, c)) a.damage(dInf * 0.75 * (1 - d / R), pos, g); }
}
