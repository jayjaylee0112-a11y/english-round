// The transport helicopter from the user's carrier model (body, main rotor and tail rotor are separate parts).
// makeHeli(): just the model. Heli: one that waits in the sky, comes down when somebody walks up to it, and can be flown (Z).
// Controls: W/S forward/back · A/D sideways · Space up · C down · mouse turns · click machine guns · G or right click rockets · V view · Z out
import * as THREE from 'three';
import { toonRamp, drawNkFlag } from './assets.js';
import { heightAt as landAt, rayWorld, BOUNDS, MAPSTATE } from './world.js';
import { wet } from './world6.js';
import { sfx } from './audio.js';

const heightAt = (x, z) => MAPSTATE.id === 6 ? Math.max(0, landAt(x, z)) : landAt(x, z);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const HUB = [0.03, 3.97, -1.58], TAIL = [0, 4.76, 9.92], TOP = 220, HOVER = 26; let P = null, mat = null, marks = null;

export function setHeliParts(gltf) {
  P = {}; for (const o of gltf.scene.children) { const src = o.isMesh ? o : o.children[0], g = src.geometry.index ? src.geometry.toNonIndexed() : src.geometry; g.computeVertexNormals(); P[o.name] = g; }
  mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp, side: THREE.DoubleSide }); return P;   // both sides: the thin skin must never look hollow
}
export const heliPart = n => P && P[n];
function decal(text, w, h, col = '#101510') { const c = document.createElement('canvas'); c.width = 256; c.height = Math.round(256 * h / w); const x = c.getContext('2d'); x.font = `800 ${c.height * 0.72}px "Noto Sans KR","Malgun Gothic",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = col; x.fillText(text, 128, c.height * 0.54, 248); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); m.userData.outlineParameters = { visible: false }; return m; }
// the Korean flag, drawn from its official construction (used on the helicopter, the carrier and in the terminal)
let flagT = null; export function taegukTex() {
  if (flagT) return flagT; const c = document.createElement('canvas'); c.width = 192; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 192, 128); x.save(); x.translate(96, 64); const a = Math.atan2(2, 3); x.rotate(a); const r = 32;
  x.fillStyle = '#0047a0'; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); x.fillStyle = '#cd2e3a'; x.beginPath(); x.arc(0, 0, r, Math.PI, 0); x.arc(r / 2, 0, r / 2, 0, Math.PI, true); x.fill(); x.beginPath(); x.arc(-r / 2, 0, r / 2, 0, 7); x.fill(); x.fillStyle = '#0047a0'; x.beginPath(); x.arc(r / 2, 0, r / 2, 0, 7); x.fill(); x.restore();
  const tri = (ang, bars) => { x.save(); x.translate(96, 64); x.rotate(ang); x.fillStyle = '#000'; bars.forEach((b, i) => { const q = 58.7 + (i - 1) * 8 - 2.67; if (b) x.fillRect(q, -16, 5.33, 32); else { x.fillRect(q, -16, 5.33, 14.67); x.fillRect(q, 1.33, 5.33, 14.67); } }); x.restore(); }; const d = Math.atan2(2, 3); tri(Math.PI + d, [1, 1, 1]); tri(d, [0, 0, 0]); tri(-d, [0, 1, 0]); tri(Math.PI - d, [1, 0, 1]);
  flagT = new THREE.CanvasTexture(c); flagT.colorSpace = THREE.SRGBColorSpace; return flagT;
}
let nkMat = null, nkFlag = null;
// nk: the one of the Scorpion unit (map 7), dark olive with the North Korean flag on both sides, below and on the tail
export function makeHeli(nk = false) {
  if (nk && !nkMat) { nkMat = mat.clone(); nkMat.color.setRGB(2.3, 2.45, 1.75); nkMat.emissive.set(0x10140a); nkFlag = new THREE.CanvasTexture(drawNkFlag()); nkFlag.colorSpace = THREE.SRGBColorSpace; nkFlag.anisotropy = 4; } const mat0 = nk ? nkMat : mat;
  const g = new THREE.Group(), body = new THREE.Mesh(P.heli_body, mat0), rotor = new THREE.Group(), tail = new THREE.Group(); g.add(body); { const core = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.75, 9.6), new THREE.MeshBasicMaterial({ color: 0x0c1012 })); core.position.set(0, 1.95, -1.2); core.userData.outlineParameters = { visible: false }; g.add(core); }   // a dark solid inside, so no window looks right through
  rotor.add(new THREE.Mesh(P.heli_rotor, mat0)); rotor.position.set(...HUB); g.add(rotor); tail.add(new THREE.Mesh(P.heli_tail, mat0)); tail.position.set(...TAIL); g.add(tail);
  // the turning blades melt into a faint disc
  const disc = new THREE.Mesh(new THREE.CircleGeometry(8.6, 28), new THREE.MeshBasicMaterial({ color: 0x20242a, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide })); disc.rotation.x = -Math.PI / 2; disc.position.set(HUB[0], HUB[1] + 0.75, HUB[2]); disc.userData.outlineParameters = { visible: false }; g.add(disc);
  if (nk) { const F = (w, x, y, z, rx, ry) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 2), new THREE.MeshBasicMaterial({ map: nkFlag, side: THREE.DoubleSide })); f.position.set(x, y, z); f.rotation.set(rx, ry, 0); f.userData.outlineParameters = { visible: false }; g.add(f); }; for (const s of [-1, 1]) { F(3.0, s * 2.61, 1.22, -1.2, 0, s * Math.PI / 2); F(1.5, s * 1.36, 2.42, -3.6, 0, s * Math.PI / 2); const t = decal('전갈부대', 2.9, 0.72, '#ffe9a0'); t.position.set(s * 1.04, 2.35, 5.0); t.rotation.y = s * (Math.PI / 2 + 0.13); g.add(t); } F(4.4, 0, 0.6, -1.2, Math.PI / 2, 0); }
  else for (const s of [-1, 1]) { const t = decal('대한민국 육군', 3.0, 0.62); t.position.set(s * 1.02, 2.35, 5.0); t.rotation.y = s * (Math.PI / 2 + 0.13); g.add(t); const f = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6), new THREE.MeshBasicMaterial({ map: taegukTex() })); f.position.set(s * 1.36, 2.9, -4.3); f.rotation.y = s * Math.PI / 2; f.userData.outlineParameters = { visible: false }; g.add(f); }
  g.rotation.order = 'YXZ'; g.userData.rotor = rotor; g.userData.tail = tail; g.userData.disc = disc; return g;
}
export function spinHeli(g, dt, k = 1) { g.userData.rotor.rotation.y += dt * 27 * k; g.userData.tail.rotation.x += dt * 34 * k; g.userData.disc.visible = k > 0.5; }

export class Heli {
  // pads: places [x, z] where a new one arrives; the one nearest to you is used
  constructor(game, pads, name = '육군 헬기') { this.game = game; this.isHeli = true; this.pads = pads; this.name = name; this.root = makeHeli(); game.scene.add(this.root); this.vel = V(); this.keys = {}; this.rockets = []; this.maxHp = 650;
    addEventListener('keydown', e => { this.keys[e.code] = true; if (this.pilot && e.code === 'KeyV' && !e.repeat) this.cockpit = !this.cockpit; }); addEventListener('keyup', e => { this.keys[e.code] = false; }); addEventListener('blur', () => { this.keys = {}; });
    this.rgeo = new THREE.CylinderGeometry(0.09, 0.09, 1.1, 6); this.rgeo.rotateX(Math.PI / 2); this.rmat = new THREE.MeshBasicMaterial({ color: 0x3a3d36 }); this.reset(true); }
  ground(x = this.pos.x, z = this.pos.z) { return heightAt(x, z); }
  alt() { return this.pos.y - this.ground(); }
  nearestPad(p) { let b = this.pads[0], d = 1e9; for (const q of this.pads) { const e = Math.hypot(q[0] - p.x, q[1] - p.z); if (e < d) { d = e; b = q; } } return b; }
  reset(first) { const p = this.game.player ? this.game.player.pos : V(), pad = first ? this.pads[0] : this.nearestPad(p); this.pilot = null; this.dead = false; this.hp = this.maxHp; this.home = pad; this.speed = 0; this.onGround = false; this.thr = 1; this.ammo = 900; this.nBomb = 14; this.rearm = 0; this.cd = 0; this.rcd = 0; this.calm = 9; this.yaw = pad[2] ?? 0; this.tilt = V(); this.vel.set(0, 0, 0); this.waitT = 0; this.awayT = 0; for (const r of this.rockets) this.game.scene.remove(r.m); this.rockets = [];
    this.pos = V(pad[0] - 150, this.ground(pad[0], pad[1]) + 95, pad[1] + 130); this.root.visible = true; this.place(); }   // it always arrives out of the sky
  place() { this.root.position.copy(this.pos); this.root.rotation.set(this.tilt.x, this.yaw, this.tilt.z); }
  canBoard(p) { return !this.dead && !this.pilot && this.alt() < 2.2 && Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z) < 8 && Math.abs(p.pos.y - this.pos.y) < 4; }
  center() { return this.pos.clone().setY(this.pos.y + 2); }
  hit(n, from) { if (this.dead || this.god) return; this.hp -= n; this.calm = 0; const g = this.game; if (this.pilot) { g.shake = Math.max(g.shake, 0.12); if (from) g.hud.damageFrom(from); if (this.hp < this.maxHp * 0.35 && (this.warnT || 0) <= 0) { this.warnT = 6; g.hud.toast('헬기 손상 심각 — 물러나서 수리하라!'); } } if (this.hp <= 0) this.crash(); }
  enter(p) { this.pilot = p; this.onGround = false; p.yaw = this.yaw; p.pitch = -0.08; this.camP = null; this.helpT = 9; this.game.hud.banner('헬기 조종', 'W/S 전진·후진 · A/D 좌우 · Space 상승 · C 하강 · 클릭 기관총 · G 로켓 · V 시점 · 땅 가까이에서 Z 하차'); sfx.objective(); }

  // flown by the player; same call as the fighter
  fly(dt, inp) {
    const g = this.game, p = g.player, k = this.keys, sens = inp.lookScale ?? 1; p.yaw -= inp.dx * sens; p.pitch = Math.max(-1.3, Math.min(0.5, p.pitch - inp.dy * sens));
    let dy = Math.atan2(Math.sin(p.yaw - this.yaw), Math.cos(p.yaw - this.yaw)); this.yaw += dy * Math.min(1, dt * 3.2);
    const up = (k.Space || inp.up ? 1 : 0) - (k.KeyC || k.ControlLeft || inp.down ? 1 : 0), f = V(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), r = V(Math.cos(this.yaw), 0, -Math.sin(this.yaw)), alt = this.alt(), low = alt < 1.2, vmax = low ? 6 : 46;
    const want = f.multiplyScalar(inp.mz * vmax * (inp.mz < 0 ? 0.5 : 1)).addScaledVector(r, inp.mx * vmax * 0.6); want.y = up * 15 - (alt > TOP ? 8 : 0); if (want.y < 0) want.y = Math.max(want.y, -1.2 - alt * 0.75); const a = Math.min(1, dt * 0.95); this.vel.x += (want.x - this.vel.x) * a; this.vel.z += (want.z - this.vel.z) * a; this.vel.y += (want.y - this.vel.y) * Math.min(1, dt * 2.4);
    this.move(dt); if (this.dead) return; this.speed = Math.hypot(this.vel.x, this.vel.z);
    // lean into the movement
    const lf = -(this.vel.x * Math.sin(this.yaw) + this.vel.z * Math.cos(this.yaw)), lr = this.vel.x * Math.cos(this.yaw) - this.vel.z * Math.sin(this.yaw), ks = Math.min(1, dt * 3); this.tilt.x += (-lf * 0.0085 - this.tilt.x) * ks; this.tilt.z += (-lr * 0.011 + dy * 0.25 - this.tilt.z) * ks; this.place(); spinHeli(this.root, dt);
    // weapons aim where you look
    const dir = V(-Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), -Math.cos(p.yaw) * Math.cos(p.pitch)); this.cd -= dt; this.rcd -= dt; this.warnT = (this.warnT || 0) - dt;
    if (inp.fire && this.cd <= 0 && this.ammo > 0) { this.cd = 0.075; this.ammo--; this.gun(dir); }
    const rk = !!(inp.grenade || (inp.ads && !this.adsWas)); this.adsWas = inp.ads; if (rk && this.rcd <= 0) { if (this.nBomb > 0) { this.rcd = 0.35; this.nBomb--; this.rocket(dir); } else g.hud.toast('로켓 없음 — 잠시 뒤 재장전된다'); }
    if ((this.rearm += dt) > 2.6) { this.rearm = 0; if (this.nBomb < 14) this.nBomb++; this.ammo = Math.min(900, this.ammo + 40); }
    g.rotorL = 0.75; g.rotorR = 1 + this.speed / 140;
    // camera behind and above, or in the cockpit
    const cam = g.camera; if (this.cockpit) { cam.position.copy(V(0.55, 2.55, -7.4).applyEuler(this.root.rotation).add(this.pos)); } else { const want2 = this.pos.clone().add(V(0, 8, 0)).addScaledVector(dir, -20); want2.y = Math.max(want2.y, heightAt(want2.x, want2.z) + 1.2); if (!this.camP) this.camP = want2.clone(); this.camP.lerp(want2, Math.min(1, dt * 9)); const t = rayWorld(g.colliders, this.center(), this.camP.clone().sub(this.center()).normalize(), this.camP.distanceTo(this.center())); cam.position.copy(this.camP); if (t > 0) cam.position.copy(this.center().lerp(this.camP, Math.max(0.2, (t - 0.6) / this.camP.distanceTo(this.center())))); }
    cam.up.set(0, 1, 0); cam.lookAt(cam.position.clone().add(dir)); if (g.shake > 0) { cam.position.x += (Math.random() - 0.5) * g.shake * 0.2; cam.position.y += (Math.random() - 0.5) * g.shake * 0.2; } cam.updateMatrixWorld();
    this.helpT = (this.helpT || 0) - dt; p.pos.copy(this.pos); p.y = this.pos.y; p.speed2d = 0; if (!g.mp) this.underFire(dt);
  }
  move(dt) {
    const g = this.game, prev = this.pos.clone(), B = BOUNDS; this.pos.addScaledVector(this.vel, dt);
    if (this.pos.x < B.minX - 160 || this.pos.x > B.maxX + 160 || this.pos.z < B.minZ - 160 || this.pos.z > B.maxZ + 160) { this.pos.x = prev.x; this.pos.z = prev.z; this.vel.x *= -0.3; this.vel.z *= -0.3; if (this.pilot && (this.edgeT || 0) < performance.now()) { this.edgeT = performance.now() + 3000; g.hud.toast('작전 구역 끝이다 — 돌아가라'); } }
    // walls: the hull is a 3.4 m wide, 12 m long box
    const c = this.pos; for (const b of g.colliders) { if (b.max.y < c.y + 0.3 || b.min.y > c.y + 4.4 || b.min.x > c.x + 6 || b.max.x < c.x - 6 || b.min.z > c.z + 6 || b.max.z < c.z - 6) continue; for (const o of [-6, -2.5, 1.5]) { const x = c.x + Math.sin(this.yaw) * o, z = c.z + Math.cos(this.yaw) * o, R = 1.9; if (x < b.min.x - R || x > b.max.x + R || z < b.min.z - R || z > b.max.z + R) continue; if (b.poly && !nearPoly(b.poly, x, z, R)) continue; const v = this.vel.length(); if (prev.y > b.max.y - 1.4 && this.vel.y <= 0.5) { this.pos.y = Math.max(this.pos.y, b.max.y); this.vel.y = Math.max(0, this.vel.y); continue; } this.pos.copy(prev); this.vel.multiplyScalar(-0.35); if (v > 9) { this.hit(v * 7); sfx.boom(12); g.shake = Math.max(g.shake, 0.5); } return; } }
    const gy = this.ground() + 0.35, vy = -this.vel.y; if (this.pos.y < gy) { if (MAPSTATE.id === 6 && wet(this.pos.x, this.pos.z) && this.pos.y < gy) this.pos.y = gy + 0.9; else this.pos.y = gy; if (vy > 11) this.hit((vy - 8) * 25); this.vel.y = Math.max(0, this.vel.y); }
  }
  // soldiers on the ground shoot back, sometimes with an RPG
  underFire(dt) {
    const g = this.game; if ((this.calm += dt) > 5) this.hp = Math.min(this.maxHp, this.hp + dt * 16); if ((this.shotT = (this.shotT || 0) - dt) > 0) return; this.shotT = 0.16; const L = g.enemies; if (!L.length) return;
    for (let i = 0; i < 4; i++) { const e = L[(Math.random() * L.length) | 0]; if (e.dead || e.sleep) continue; const d = e.pos.distanceTo(this.pos); if (d > 130) continue; const m = e.chest(V()), c = this.center(); if (!g.los(m, c)) continue; const miss = Math.random() < 0.55; g.fx.tracer(m, miss ? c.add(V((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 7, (Math.random() - 0.5) * 9)) : c); if (!miss) this.hit(d < 50 ? 7 : 4.5, m);
      if (Math.random() < 0.022 && d > 25 && this.pilot) { const r = new THREE.Mesh(this.rgeo, this.rmat); r.position.copy(m); g.scene.add(r); const T = d / 48, aim = c.clone().addScaledVector(this.vel, T * 0.8).sub(m).normalize(); r.lookAt(m.clone().add(aim)); this.rockets.push({ m: r, v: aim.multiplyScalar(48), t: 3.2, foe: true }); sfx.boom(40); g.hud.toast('RPG! 피해라!'); } break; }
  }
  gun(dir) {
    const g = this.game, cam = g.camera.position, d = dir.clone(); d.x += (Math.random() - 0.5) * 0.02; d.y += (Math.random() - 0.5) * 0.02; d.z += (Math.random() - 0.5) * 0.02; d.normalize(); this.side = -(this.side || 1);
    const m = V(this.side * 1.7, 1.2, -3).applyEuler(this.root.rotation).add(this.pos), from = cam.clone().addScaledVector(d, this.cockpit ? 0 : 20); let t = rayWorld(g.colliders, from, d, 420); for (let q = 3; q < 420; q += 4) if (from.y + d.y * q <= heightAt(from.x + d.x * q, from.z + d.z * q)) { if (t < 0 || q < t) t = q; break; } if (t < 0) t = 420;
    let E = null; for (const e of g.enemies) { if (e.dead) continue; const c = e.chest(V()), q = c.clone().sub(from).dot(d); if (q > 0 && q < t && from.clone().addScaledVector(d, q).distanceTo(c) < 1.6) { t = q; E = e; } } const at = from.addScaledVector(d, t); g.fx.tracer(m, at); g.fx.muzzle(m, 1.1); sfx.mg ? sfx.mg() : sfx.m4();
    if (E) { const k = E.damage(36, this.pos, g); g.player.hits++; g.hud.hitmarker(k, false); if (k) { g.player.kills++; g.onKill(E, false, 'player'); } } else { if (g.fx.impact) g.fx.impact(at, d.clone().negate()); for (const o of g.vehicles) if (o.team === 'enemy' && o.active && !o.dead && o.box.distanceToPoint(at) < 1) { o.damage(o.kind === 'core' ? 5 : 4, g, true); g.hud.hitmarker(o.dead, false); break; } }
  }
  rocket(dir) { const g = this.game, r = new THREE.Mesh(this.rgeo, this.rmat), s = this.nBomb % 2 ? 1.9 : -1.9; r.position.copy(V(s, 1.0, -2).applyEuler(this.root.rotation).add(this.pos)); const aim = g.camera.position.clone().addScaledVector(dir, 130).sub(r.position).normalize(); r.lookAt(r.position.clone().add(aim)); g.scene.add(r); this.rockets.push({ m: r, v: aim.multiplyScalar(95).add(this.vel.clone().multiplyScalar(0.4)), t: 4 }); sfx.boom(30); }
  update(dt) {
    const g = this.game, p = g.player;
    for (let i = this.rockets.length - 1; i >= 0; i--) { const r = this.rockets[i], a = r.m.position.clone(), L = r.v.length() * dt; r.m.position.addScaledVector(r.v, dt); r.v.y -= dt * 3; if ((r.st = (r.st || 0) - dt) <= 0) { r.st = 0.03; g.fx.trail(a); } const d = r.v.clone().normalize(), t = rayWorld(g.colliders, a, d, L), b = r.m.position; let boom = t >= 0 || b.y <= heightAt(b.x, b.z);
      if (r.foe) { if (b.distanceTo(this.center()) < 3.4) { boom = true; this.hit(150, a); } } else for (const v of g.vehicles) if (v.team === 'enemy' && v.active && !v.dead && v.box.distanceToPoint(b) < 1.2) { v.damage(v.kind === 'core' ? 60 : Math.ceil(v.maxHp / 4), g, true); g.hud.hitmarker(v.dead, false); boom = true; break; }
      if (boom || (r.t -= dt) <= 0) { const at = t >= 0 ? a.addScaledVector(d, t) : b.clone(); g.fx.explosion(at); sfx.boom(at.distanceTo(p.pos)); if (boom && !r.foe) { g.mission.splash(at, 7.5, 230, 0, 'player'); if (g.mp) g.mp.noteBoom(at); } g.scene.remove(r.m); this.rockets.splice(i, 1); } }
    if (this.dead) { if ((this.respawnT -= dt) <= 0) { this.reset(); g.hud.toast('새 헬기가 하늘에서 오고 있다'); } return; }
    if (this.pilot) return;
    // nobody aboard: wait in the sky, sink to the ground while somebody on foot is near, never stay parked
    const d = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z), foot = p.alive && !p.inJet && !p.aboard && !p.inVehicle && !(g.intro && g.intro.active); if (foot && d > 260) { if ((this.awayT += dt) > 12) { const q = this.nearestPad(p.pos); this.awayT = 0; if (Math.hypot(q[0] - p.pos.x, q[1] - p.pos.z) < d * 0.6) this.home = q; } } else this.awayT = 0;
    const near = foot && Math.hypot(p.pos.x - this.home[0], p.pos.z - this.home[1]) < 34; this.waitT = near ? 4 : Math.max(0, this.waitT - dt); const hx = this.home[0] - this.pos.x, hz = this.home[1] - this.pos.z, hd = Math.hypot(hx, hz), base = this.ground(this.home[0], this.home[1]), ty = hd > 40 ? base + 60 : this.waitT > 0 && hd < 3 ? base + 0.45 : base + HOVER;
    const sp = Math.min(48, hd * 0.8), wx = hd > 0.1 ? hx / hd * sp : 0, wz = hd > 0.1 ? hz / hd * sp : 0, a = Math.min(1, dt * 1.6); this.vel.x += (wx - this.vel.x) * a; this.vel.z += (wz - this.vel.z) * a; const vy = Math.max(-9, Math.min(9, (ty - this.pos.y) * 0.85)); this.vel.y += (vy - this.vel.y) * Math.min(1, dt * 2.5); this.pos.addScaledVector(this.vel, dt); if (this.pos.y < base + 0.3 && hd < 5) this.pos.y = base + 0.3;
    this.t = (this.t || 0) + dt; const lf = -(this.vel.x * Math.sin(this.yaw) + this.vel.z * Math.cos(this.yaw)); if (hd > 25) { const w = Math.atan2(-hx, -hz); this.yaw += Math.atan2(Math.sin(w - this.yaw), Math.cos(w - this.yaw)) * Math.min(1, dt * 1.5); } this.tilt.x += (-lf * 0.0085 - this.tilt.x) * Math.min(1, dt * 3); this.tilt.z = 0.02 * Math.sin(this.t * 1.3); this.place(); this.root.position.y += 0.12 * Math.sin(this.t * 1.7); spinHeli(this.root, dt); this.root.visible = this.pos.distanceTo(g.camera.position) < 520; this.sound(d, dt);
    if (this.alt() < 7 && d < 90 && Math.random() < dt * 14) { const q = Math.random() * 6.283; g.fx.sprite(g.fx.dustTex, V(this.pos.x + Math.cos(q) * 7, this.ground() + 0.4, this.pos.z + Math.sin(q) * 7), 1.6, 1.1, { vel: V(Math.cos(q) * 7, 0.6, Math.sin(q) * 7), grow: 2.2 }); }
  }
  sound(d) { this.game.rotorL = Math.max(this.game.rotorL || 0, Math.max(0, 0.6 * (1 - d / 170))); }
  leave() { // step out next to it; it lifts off again by itself
    const g = this.game, p = this.pilot, s = V(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); if (this.alt() > 3 || this.speed > 7) { if (g.intro && this.alt() > 14) { if (performance.now() - (this.zAt || 0) < 1600) { this.pilot = null; p.inJet = null; this.home = this.nearestPad(this.pos); g.intro.eject(this.pos.clone().add(V(0, -1.5, 0)), V(this.vel.x * 0.5, -2, this.vel.z * 0.5)); return; } this.zAt = performance.now(); g.hud.toast('한 번 더 Z — 낙하산으로 뛰어내리기 (착륙하려면 C)'); } else g.hud.toast('C로 땅 가까이 내려간 뒤 Z'); return; }
    let at = null; for (const [a, b] of [[4.2, 0], [-4.2, 0], [4.2, -4], [-4.2, -4], [0, -10], [6, 4], [-6, 4]]) { const x = this.pos.x + s.x * a + Math.sin(this.yaw) * b, z = this.pos.z + s.z * a + Math.cos(this.yaw) * b; if (MAPSTATE.id === 6 && wet(x, z)) continue; if (Math.abs(landAt(x, z) - this.pos.y) > 3.5) continue; if (g.colliders.some(c => c.max.y > this.pos.y + 0.6 && c.min.y < this.pos.y + 1.8 && x > c.min.x - 0.5 && x < c.max.x + 0.5 && z > c.min.z - 0.5 && z < c.max.z + 0.5)) continue; at = [x, z]; break; }
    if (!at) { g.hud.toast('여기에는 내릴 수 없다'); return; } this.pilot = null; p.inJet = null; p.pos.set(at[0], 0, at[1]); p.y = p.pos.y = landAt(at[0], at[1]); p.vy = 0; p.vel.set(0, 0, 0); p.pitch = 0; p.protectT = Math.max(p.protectT || 0, 2); this.home = [this.pos.x, this.pos.z]; this.vel.set(0, 0, 0); g.camera.up.set(0, 1, 0); if (g.mission.heliLanded) g.mission.heliLanded(p); }
  crash() { const g = this.game, p = this.pilot, at = this.pos.clone(); this.dead = true; this.hp = 0; this.root.visible = false; this.respawnT = 22; for (let i = 0; i < 5; i++) g.fx.explosion(at.clone().add(V((Math.random() - 0.5) * 7, Math.random() * 3, (Math.random() - 0.5) * 7))); sfx.boom(at.distanceTo(g.player.pos) * 0.4); g.shake = Math.max(g.shake, 1); this.pilot = null; if (!p) return; p.inJet = null; g.camera.up.set(0, 1, 0); g.hud.banner('헬기 격추!', '새 헬기가 곧 하늘에서 온다'); if (g.intro && this.pos.y - this.ground() > 30) { g.intro.eject(at.add(V(0, 3, 0)), V(this.vel.x * 0.3, 8, this.vel.z * 0.3)); p.hp = Math.max(30, p.hp - 30); return; } p.pos.copy(at); p.y = at.y; p.protectT = 0; p.damage(9999, at, g); }
}
function nearPoly(P, x, z, r) { let inside = false, d = 1e9; for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) { const ax = P[j], az = P[j + 1], bx = P[i], bz = P[i + 1]; if ((bz > z) !== (az > z) && x < (ax - bx) * (z - bz) / (az - bz) + bx) inside = !inside; const l = (bx - ax) ** 2 + (bz - az) ** 2, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l)); d = Math.min(d, Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t)); } return inside || d < r; }
