// Miller, Delta Force: a loud private with a machine gun (and a shotgun on his back) who stays next to the player through the Seoul mission.
import * as THREE from 'three';
import { buildTemplate, gunModel } from './assets.js';
import { Enemy } from './enemy.js';
import { toon } from './assets.js';
import { groundAt, heightAt } from './world.js';
import { sfx } from './audio.js';
import { suit } from './heroes.js';

// Everybody carries a pack: sewn from the cloth of his own uniform (same picture), with straps, pouches and what his job needs
const PACK = { cole: { w: 30, h: 42, d: 11, strap: 0x3a3426, roll: 1 }, miller: { w: 29, h: 36, d: 9, strap: 0x3a3426 }, kang: { w: 29, h: 40, d: 11, strap: 0x23271f, radio: 1 }, park: { w: 28, h: 40, d: 10, strap: 0x33301f, roll: 1 }, choi: { w: 29, h: 38, d: 10, strap: 0x1f221c, shells: 1 }, lee: { w: 31, h: 42, d: 11, strap: 0x33301f, med: 1, radio: 1 } };
function pack(T, who, low) {
  const K = PACK[who], P = [], N = [], U = [], C = [], c = new THREE.Color(), fold = (x, m) => { x = Math.abs(x) % (2 * m); return x > m ? 2 * m - x : x; };
  const add = (g, x, y, z, hex, cloth) => { g = g.index ? g.toNonIndexed() : g; g.translate(x, y, z); g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal; if (cloth) c.setRGB(cloth, cloth, cloth); else c.set(hex);
    for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(c.r, c.g, c.b); if (cloth) U.push(0.525 + fold(p.getX(i) + p.getZ(i) * 0.8 + 40, 30) * 0.0027, 0.11 + fold(p.getY(i) - 90, 62) * 0.0046); else U.push(0.0015, 0.0015); } };
  /* a soft box: rounded corners, a little fuller at the bottom; [w, h, d, corner] */
  const soft = (w, h, d, r = 3) => { const b = Math.min(2.2, d / 3), S = new THREE.Shape(), x = w / 2 - b, y = h / 2 - b; S.moveTo(-x + r, -y); S.lineTo(x - r, -y); S.quadraticCurveTo(x, -y, x, -y + r); S.lineTo(x - 1, y - r); S.quadraticCurveTo(x - 1, y, x - 1 - r, y); S.lineTo(-x + 1 + r, y); S.quadraticCurveTo(-x + 1, y, -x + 1, y - r); S.lineTo(-x, -y + r); S.quadraticCurveTo(-x, -y, -x + r, -y); return new THREE.ExtrudeGeometry(S, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: low ? 1 : 2, curveSegments: low ? 2 : 4 }).translate(0, 0, -(d - 2 * b) / 2); }, box = (a, b, d) => new THREE.BoxGeometry(a, b, d);
  const y0 = 125, zi = -17.5, z = zi - K.d / 2, zo = zi - K.d;
  add(soft(K.w, K.h, K.d + 3, 4), 0, y0, z + 1.5, 0, 0.92); add(soft(K.w - 6, K.h * 0.42, 6, 3), 0, y0 - K.h * 0.24, zo - 1.6, 0, 1.0); add(soft(K.w - 9, K.h * 0.22, 4, 2), 0, y0 + K.h * 0.24, zo - 0.8, 0, 1.0);
  for (const s of [-1, 1]) { add(soft(6, K.h * 0.4, 8, 2), s * (K.w / 2 + 1.6), y0 - K.h * 0.22, z, 0, 0.86); add(box(1.9, K.h - 3, 0.9), s * (K.w / 2 - 7.5), y0, zo - (0.35), K.strap); add(box(2.0, K.h * 0.40, 0.9), s * (K.w / 2 - 7.5), y0 - K.h * 0.24, zo - 4.7, K.strap); add(box(2.6, 2.2, 1.6), s * (K.w / 2 - 7.5), y0 - K.h * 0.10, zo - 5.0, 0x17191a); add(box(3.4, 15, 1.4).rotateX(-0.5), s * 9.5, y0 + K.h * 0.5 - 2, zi + 1.5, K.strap); }
  for (const h of [-0.33, -0.15]) add(box(K.w - 7, 1.1, 0.7), 0, y0 + K.h * h, zo - 4.7, K.strap); add(box(9, 1.6, 2.6), 0, y0 + K.h / 2 + 1.0, z, K.strap);
  if (K.roll) { add(new THREE.CylinderGeometry(4.6, 4.6, K.w + 4, low ? 7 : 12).rotateZ(Math.PI / 2), 0, y0 - K.h / 2 - 4.2, z - 1, 0, 0.8); for (const s of [-1, 1]) add(new THREE.CylinderGeometry(4.95, 4.95, 1.8, low ? 7 : 12).rotateZ(Math.PI / 2), s * 9, y0 - K.h / 2 - 4.2, z - 1, K.strap); }
  if (K.radio) { add(box(8, 13, 5), K.w / 2 - 6, y0 + K.h / 2 + 1, z + 1, 0x2b3126); add(new THREE.CylinderGeometry(0.35, 0.6, 38, 5), K.w / 2 - 4, y0 + K.h / 2 + 25, z + 1, 0x17191a); }
  if (K.shells) for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(1.5, 1.5, 6, low ? 5 : 8), -7.5 + i * 5, y0 - K.h * 0.02 + 3, zo - 4.2, i % 2 ? 0x8a7a3a : 0x59603a);
  if (K.med) { add(box(14, 13, 0.8), 0, y0 + K.h * 0.06, zo - 4.9, 0xf2efe6); add(box(10, 3.2, 0.7), 0, y0 + K.h * 0.06, zo - 5.4, 0xc2352b); add(box(3.2, 10, 0.7), 0, y0 + K.h * 0.06, zo - 5.4, 0xc2352b); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return { G, back: -(zo - 6) };
}
export function wear(T, who, low) {   // after suit(): the cloth picture belongs to his body
  const B = T.getObjectByName('BODY'); if (!B) return T; const { G } = pack(T, who, low), m = B.material.clone(); m.vertexColors = true; m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'if (vMapUv.x > 0.01) {\n#include <map_fragment>\n}'); };
  const q = new THREE.Mesh(G, m); q.name = 'PACK'; q.castShadow = true; const was = new Map(); T.updateMatrixWorld(true); T.add(q); q.updateMatrixWorld(true); T.getObjectByName('mixamorigSpine2').attach(q); void was; return T;
}

// US soldier with an M249; his pump shotgun, "the master key", is slung across his back
export function millerTemplate(g) {
  if (g.tplMiller) return g.tplMiller; const low = g.q.enemyDetail !== 'hi', T = g.tplMiller = buildTemplate(g.assets, 'us', g.q.enemyDetail, low);
  const r = T.getObjectByName('RIFLE'), mg = gunModel(g.assets, 'm249', low); while (r.children.length) r.remove(r.children[0]); for (const c of [...mg.children]) r.add(c); r.userData = { ...r.userData, ...mg.userData };
  const black = toon(0x24262b), wood = toon(0x7a4526), S = new THREE.Group(); const put = (geo, m, y, z, rx = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(0, y, z); q.rotation.x = rx; S.add(q); };
  const tube = (rad, len) => new THREE.CylinderGeometry(rad, rad, len, 7).rotateX(Math.PI / 2), box = (a, b, c) => new THREE.BoxGeometry(a, b, c);
  put(tube(1.35, 46), black, 3, 33); put(tube(2.4, 13), wood, 0, 28); put(box(3.6, 7, 21), black, 1, 3); put(box(3.2, 7, 24), wood, -2, -18, 0.14);
  S.position.set(3, 128, -34); S.rotation.set(-Math.PI / 2 + 0.05, 0.62, 0); T.add(S); T.updateMatrixWorld(true); T.getObjectByName('mixamorigSpine2').attach(S); return wear(suit(T, 'miller', !low), 'miller', low);
}
// Captain Kang: ROK special forces with an M4
export function kangTemplate(g) {
  if (g.tplKang) return g.tplKang; const low = g.q.enemyDetail !== 'hi', T = g.tplKang = buildTemplate(g.assets, 'rok', g.q.enemyDetail, low);
  return wear(suit(T, 'kang', !low), 'kang', low);
}
// the others of the six: Cole (M4), Park (sniper rifle), Lee (medic pack, glasses), Choi (grenade launcher under the rifle)
export const HEROES = ['miller', 'kang', 'park', 'lee', 'choi', 'cole'];
export function heroTemplate(g, who) {
  if (who === 'miller') return millerTemplate(g); if (who === 'kang') return kangTemplate(g); const C = g.tplHero || (g.tplHero = {}); if (C[who]) return C[who];
  const low = g.q.enemyDetail !== 'hi', T = C[who] = buildTemplate(g.assets, who === 'cole' ? 'us' : 'rok', g.q.enemyDetail, low), r = T.getObjectByName('RIFLE'), kind = who === 'park' ? 'amr' : 'm4';
  if (who === 'park' || who === 'cole') { const m = gunModel(g.assets, kind, low); while (r.children.length) r.remove(r.children[0]); for (const c of [...m.children]) r.add(c); r.userData = { ...r.userData, ...m.userData }; }
  if (who === 'choi') { const a = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 26, low ? 6 : 9).rotateX(Math.PI / 2), toon(0x25282b)); a.position.set(0, 3.2, 27); r.add(a); }
  return wear(suit(T, who, !low), who, low);
}
// name and health bar over the head
export function plate(name, col) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 88; const x = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.scale.set(1.25, 0.43, 1); s.position.y = 2.14; s.userData.outlineParameters = { visible: false };
  s.draw = k => { x.clearRect(0, 0, 256, 88); x.font = '800 34px system-ui,"Noto Sans KR",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 7; x.lineJoin = 'round'; x.strokeStyle = 'rgba(8,12,17,.85)'; x.strokeText(name, 128, 30); x.fillStyle = col; x.fillText(name, 128, 30);
    if (k !== null) { x.fillStyle = 'rgba(8,12,17,.8)'; x.fillRect(46, 60, 164, 16); x.fillStyle = k > 0.5 ? '#6fd07a' : k > 0.25 ? '#ffc83a' : '#ff5a4a'; x.fillRect(49, 63, 158 * Math.max(0, k), 10); } t.needsUpdate = true; }; return s;
}
const WHO = { miller: { ko: '밀러', tag: '밀러 MILLER', col: '#9fd3a0', off: { x: 3, z: 1.5 }, acc: 0.9, dmg: 24, belt: 90, burst: () => 7 + ((Math.random() * 9) | 0), range: 75 },
  kang: { ko: '강태훈', tag: '강태훈 대위', col: '#9fcdf5', off: { x: -3.2, z: 1 }, acc: 0.95, dmg: 30, belt: 30, burst: () => 3 + ((Math.random() * 3) | 0), range: 80 },
  park: { ko: '박도현', tag: '박도현 중사', col: '#9fcdf5', off: { x: 5.2, z: 3.4 }, acc: 1.25, dmg: 80, belt: 8, burst: () => 1, range: 95, slow: 1.3 },
  lee: { ko: '이준호', tag: '이준호 하사', col: '#9fcdf5', off: { x: -1.4, z: 4.8 }, acc: 0.85, dmg: 24, belt: 30, burst: () => 3 + ((Math.random() * 4) | 0), range: 75 },
  choi: { ko: '최민재', tag: '최민재 병장', col: '#9fcdf5', off: { x: -5.6, z: 2.6 }, acc: 0.85, dmg: 26, belt: 30, burst: () => 3 + ((Math.random() * 4) | 0), range: 75 } };
const DOWN = 8;   // seconds out of the fight
export function dress(e, side) { if (!e.plate) { const w = WHO[side]; e.plate = plate(w.tag, w.col); e.plate.draw(null); e.root.add(e.plate); } }

export function addBuddy(M, side, x, z, yaw = Math.PI) {
  const W = WHO[side];
  const g = M.g; let who = null; const mp = () => g.mp && g.mp.isHost;
  const nth = (M.buddies || []).length, lead = () => { if (!mp()) return g.player; const T = g.mp.targets(); if (!who || !who.alive || !T.includes(who)) who = T[M.spreadBuddies && T.length ? nth % T.length : 0] || who; return who || g.player; };
  const e = M.unit(side, x, z, yaw, { name: W.ko, follow: true, followOff: W.off, orbit: true, followWho: lead, alertAlways: true, noGrenade: true, accuracy: W.acc, damage: W.dmg, runSpeed: 5.6, coverTime: 0.7, range: W.range });
  const fresh = () => { e.hp = e.maxHp = 340; e.squadMate = true; e.shells = W.belt; e.run = 0; e.reloadT = 0; e.lostT = 0; e.shown = -1; }; fresh(); e.barkT = 45; e.hurtT = 0; e.empty = 0; e.downT = 0; e.buddy = side; dress(e, side);
  const P = Enemy.prototype, bark = (k, wait) => { if (!g.story || e.barkT > 0 || !g.story.bark(k)) return false; e.barkT = wait; return true; };
  e.damage = (n, from, gm) => { if (e.air || e.dead || e.aboard) return false; const k = P.damage.call(e, n, from, gm); if (!e.dead && side === 'miller' && e.hp < 200 && e.hurtT <= 0 && bark('m_graze', 60)) e.hurtT = 200; return k; };
  e.die = gm => { P.die.call(e, gm); e.downT = DOWN; if (!mp()) g.hud.toast(`${W.ko} 쓰러짐! ${DOWN}초 뒤 돌아온다`); };   // out for a few seconds, then back in the fight
  e.shoot = gm => { if (e.reloadT > 0) return; const m4 = sfx.m4far; if (side === 'miller') sfx.m4far = sfx.mg; try { P.shoot.call(e, gm); } finally { sfx.m4far = m4; }
    if (e.run <= 0) e.run = W.burst(); e.burst = --e.run > 0 ? 3 : 1; if (--e.shells <= 0) { e.shells = W.belt; e.run = 0; e.reloadT = side === 'miller' ? 3.4 : 2.4; if (side === 'park' && g.story && !g.mp && g.story.can('p_reload', 2, 200) && e.pos.distanceTo(g.player.pos) < 30 && bark('p_reload', 100)) g.story.used('p_reload'); if (side === 'kang' || side === 'miller') bark(side === 'kang' ? 'k_reload' : e.empty++ % 2 ? 'm_dry' : 'm_reload', 120); } if (W.slow) e.fireCd = W.slow; };
  // the drop: he falls just ahead of the player, opens a moment after the 250 m mark and lands next to him
  e.jump = (p, chute) => { e.sleep = false; e.pos.set(p.pos.x + W.off.x, p.pos.y - 2.5, p.pos.z - 7.5); e.yaw = Math.PI; const c = chute.clone(true); c.visible = false; g.scene.add(c); e.air = { c, k: 0, v: -4, open: false }; e.root.visible = true; if (!e.root.parent) g.scene.add(e.root); };
  const down = () => { g.scene.remove(e.air.c); e.air = null; e.model.rotation.x = 0; e.pos.y = groundAt(e.pos.x, e.pos.z, heightAt(e.pos.x, e.pos.z)); e.cfg.goal = null; e.setState('cover', g); };
  const fly = dt => {
    const A = e.air, p = g.player, I = g.intro, gy = heightAt(e.pos.x, e.pos.z), alt = e.pos.y - gy, falling = I && I.active && I.stage === 'fall'; if (!(I && I.active) && alt > 90) return down();
    if (!A.open && alt < 238) { A.open = true; A.c.visible = true; }
    if (!A.open) { const ty = p.pos.y - 2.5; if (falling && ty < e.pos.y + 6) { A.v = I.fv.y; e.pos.y += A.v * dt + (ty - e.pos.y) * Math.min(1, dt * 1.5); } else { A.v = Math.max(-52, A.v - 9.8 * dt); e.pos.y += A.v * dt; } }
    else { A.k = Math.min(1, A.k + dt * 0.7); const s = A.k * A.k * (3 - 2 * A.k); A.v += (-6 - A.v) * Math.min(1, dt * (0.1 + 0.7 * s)); e.pos.y += A.v * dt; if (I && I.active && I.stage === 'chute') e.pos.y += Math.max(-22, Math.min(4, (p.pos.y - 5 - e.pos.y) * 0.9)) * dt; else if (p.alive && !(I && I.active)) e.pos.y -= 5 * dt; A.c.scale.set(0.15 + 0.85 * s, 0.3 + 0.7 * s, 0.15 + 0.85 * s); }
    const far = A.open ? 17 : 7.5, k = Math.min(1, dt * (A.open ? 0.5 : 2.2)); e.pos.x += (p.pos.x + (A.open ? 2 : 1) * W.off.x - e.pos.x) * k; e.pos.z += (p.pos.z - far - e.pos.z) * k;
    const lean = A.open ? 0.06 : 1.25; e.model.rotation.x += (lean - e.model.rotation.x) * Math.min(1, dt * 4); A.t = (A.t || 0) + dt; A.c.position.set(e.pos.x, e.pos.y + 0.6, e.pos.z); A.c.rotation.set(0, e.yaw, Math.sin(A.t * 1.1) * 0.06);
    if (e.pos.y <= heightAt(e.pos.x, e.pos.z) + 0.05) down();
  };
  e.update = (dt, gm) => { if (!e.air) return P.update.call(e, dt, gm); e.play('Idle'); e.mixer.update(dt); e.offView = false; e.root.position.copy(e.pos); e.root.rotation.y = e.yaw; };
  e.tick = (dt, gm) => {   // runs even while he is asleep far away
    if (e.dead) { e.downT -= dt; if (e.downT < DOWN - 4) e.root.visible = false; if (e.downT > 0 || !lead().alive || lead().aboard || lead().inJet) return;   // back again, next to whoever he follows
      const f = lead(); e.reuse(new THREE.Vector3(f.pos.x, f.y ?? f.pos.y, f.pos.z), f.yaw || 0, e.cfg); e.cfg.goal = null; fresh(); e.netId = (M.netSeq = ((M.netSeq || 0) + 1) & 0x7fff); if (!g.allies.includes(e)) g.allies.push(e); if (!e.root.parent) g.scene.add(e.root); rejoin(e, f, gm); e.setState('cover', g); if (!mp()) g.hud.toast(`${W.ko} 복귀!`); return; }
    // his name stays small when he is close, and he never stands in your line of fire
    { const c = g.camera.position, q = Math.hypot(c.x - e.pos.x, c.z - e.pos.z), s = Math.min(1, Math.max(0.3, q / 7)); e.plate.scale.set(1.25 * s, 0.43 * s, 1); e.plate.position.y = 1.92 + 0.22 * s; }
    if (!mp() && (e.wayT = (e.wayT || 0) - dt) <= 0 && e.state !== 'advance' && g.player.alive) { e.wayT = 0.5; const p = g.player, dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), ah = dx * fx + dz * fz, si = dx * -fz + dz * fx; if (ah > 0.2 && ah < 8 && Math.abs(si) < 1.15) { const w = (si >= 0 ? 1 : -1) * 2.6, x = p.pos.x + fx * Math.min(ah, 1) - fz * w, z = p.pos.z + fz * Math.min(ah, 1) + fx * w; e.cfg.goal = new THREE.Vector3(x, heightAt(x, z), z); if (e.cover) e.cover.taken = null; e.cover = null; e.setState('advance', g); if (e.cfg.post) e.cfg.post = [x, z]; e.wayT = 2; } }
    { const k = Math.max(0, e.hp / e.maxHp), q = Math.round(k * 24); if (q !== e.shown) { e.shown = q; e.plate.draw(k); } }
    if (e.air) { fly(dt); if (e.air) { e.sleep = false; e.root.visible = true; return; } }
    e.barkT -= dt; e.hurtT -= dt; if (e.reloadT > 0) { e.reloadT -= dt; e.fireCd = Math.max(e.fireCd, 0.25); }
    // rides, stairs, vehicles: when he has lost his man he catches up out of sight
    const f = lead(), d = Math.hypot(f.pos.x - e.pos.x, f.pos.z - e.pos.z), up = Math.abs((f.y ?? f.pos.y) - e.pos.y); const off = (f.zip || f.aboard || f.inVehicle || f.inJet || !f.alive || e.aboard) ? false : d > 45 || (up > 4.5 && (d > 5 || up > 12)) || d > 24;
    e.lostT = off ? e.lostT + dt : 0; if (e.lostT > (d > 45 ? 0.8 : 3.5)) { e.lostT = 1.5; rejoin(e, f, gm); }
  };
  g.allies.push(e); g.scene.add(e.root); (M.buddies = M.buddies || []).push(e); return e;
}
function rejoin(e, f, g) {
  if (g.mission.cave && (g.mission.cave.inside(f.pos) || f.climb)) { e.lostT = 0; return false; }   /* no room for two in the sewer: they meet you above */
  const fy = f.y ?? f.pos.y, eye = new THREE.Vector3(f.pos.x, fy + 1.4, f.pos.z), yaw = f.yaw || 0;
  for (const [a, r] of [[0, 4], [0.7, 4], [-0.7, 4], [1.3, 3], [-1.3, 3], [0, 2.2], [2.4, 3], [-2.4, 3]]) { const x = f.pos.x + Math.sin(yaw + a) * r, z = f.pos.z + Math.cos(yaw + a) * r, y = groundAt(x, z, fy + 0.4); if (Math.abs(y - fy) > 2.2 || !g.los(eye, new THREE.Vector3(x, y + 1.2, z))) continue;
    e.pos.set(x, y, z); e.root.position.copy(e.pos); e.sleep = false; e.root.visible = true; if (!e.root.parent) g.scene.add(e.root); if (e.cover) e.cover.taken = null; e.cover = null; e.cfg.goal = null; e.setState('cover', g); e.lostT = 0; return true; }
  return false;
}

// ---------- the squad's health on the left of the screen (Camp Page: five men, Seoul and Incheon: Kang, Miller and Park) ----------
const BAR = `#squadHp{display:grid;gap:3px;margin-top:6px;width:150px} #squadHp:empty{display:none} #squadHp div{display:grid;grid-template-columns:50px 1fr;gap:6px;align-items:center;font:700 11px "Noto Sans KR",system-ui,sans-serif;color:#e8eef4;background:rgba(10,14,20,.55);padding:2px 6px;border-radius:2px} #squadHp i{display:block;height:6px;background:rgba(255,255,255,.18);position:relative;font:800 10px system-ui;font-style:normal;color:#ff9b8c} #squadHp i b{position:absolute;inset:0 auto 0 0;background:#6fd07a} #squadHp .down{color:#ff9b8c} #squadHp .down i{background:none;height:auto} body.heliview #squadHp{display:none}`;
export const squadHp = L => (L || []).map(e => [HEROES.indexOf(e.side), e.dead ? -Math.max(1, Math.ceil(e.downT)) : Math.max(1, Math.round(e.hp / e.maxHp * 20) * 5)]);
export function squadBar(M) {
  const g = M.g; let el = M.barEl; if (!el) { const st = document.createElement('style'); st.textContent = BAR; document.head.appendChild(st); el = M.barEl = document.createElement('div'); el.id = 'squadHp'; document.getElementById('topLeft').appendChild(el); M.barRow = []; }
  const L = g.mp && g.mp.isClient ? M.sq : squadHp(M.squad && M.squad.length ? M.squad : M.buddies); if (!L) return; const key = L.map(q => q[0]).join();
  if (key !== M.barKey) { M.barKey = key; el.textContent = ''; M.barRow = L.map(([k]) => { const d = document.createElement('div'); d.innerHTML = `<span>${WHO[HEROES[k]].ko}</span><i></i>`; el.appendChild(d); return { k: HEROES[k], d, i: d.lastChild, s: '' }; }); }
  M.barRow.forEach((r, n) => { const v = L[n][1], s = String(v); if (s === r.s) return; r.s = s; r.d.className = v < 0 ? 'down' : ''; r.i.innerHTML = v < 0 ? `부활 ${-v}초` : `<b style="width:${v}%;background:${v > 50 ? '#6fd07a' : v > 25 ? '#ffc83a' : '#ff5a4a'}"></b>`; });
  if (g.mp && g.mp.isClient) for (const e of g.allies) { const n = M.barRow.findIndex(r => r.k === e.side); if (n >= 0 && e.plate && e.shown !== L[n][1]) { e.shown = L[n][1]; e.plate.draw(Math.max(0, L[n][1]) / 100); } }
}
