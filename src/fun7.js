// Extra fun of map 7: supply boxes from the helicopter, shelling, launch pads, golden scorpions, rewards for quick kills.
// When and where everything happens comes from the seed of the game, so every computer in a room sees the same without sending it.
import * as THREE from 'three';
import { toonRamp } from './assets.js';
import { heightAt, rayWorld } from './world.js';
import { rng } from './ground7.js';
import { makeHeli, spinHeli } from './heli.js';
import { scorpion } from './gaepo7.js';
import { sfx } from './audio.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), toon = o => { const m = new THREE.MeshToonMaterial({ gradientMap: toonRamp, ...o }); return m; }, glass = o => { const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, ...o }); m.userData.outlineParameters = { visible: false }; return m; };
const FROM = 340, SPEED = 34, REL = FROM / SPEED, FALL = 13, HIGH = 150;   // the helicopter comes from 340 m away; the box falls 13 s from 150 m
export const BOMB = { r: 48, warn: 8, n: 16, last: 12, hit: 8 };
const pic = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

function goldGeo() { // a scorpion of gold out of a few round pieces
  const L = [], add = (r, x, y, z, sx, sy, sz) => { const g = new THREE.SphereGeometry(r, 8, 6); g.scale(sx, sy, sz); g.translate(x, y, z); L.push(g); };
  add(0.2, 0, 0.2, 0, 0.9, 0.6, 1.4); for (let i = 0; i < 5; i++) { const a = i * 0.55; add(0.09 - i * 0.008, 0, 0.24 + Math.sin(a) * 0.3 + i * 0.03, 0.3 + Math.cos(a) * 0.16 - 0.1, 1, 1, 1); } for (const s of [-1, 1]) { add(0.07, s * 0.2, 0.2, -0.28, 0.8, 0.7, 1.7); add(0.1, s * 0.24, 0.2, -0.46, 0.9, 0.6, 1.4); for (let i = 0; i < 3; i++) add(0.05, s * 0.27, 0.12, -0.12 + i * 0.13, 2.4, 0.6, 0.6); }
  return L;
}

export class Fun7 {
  constructor(g, M) {
    this.g = g; this.M = M; const S = g.scene, W = M.world; this.heli = makeHeli(true); this.heli.visible = false; S.add(this.heli);
    // the supply box: olive wood, straps, a scorpion on every side
    const mk = this.crateParts = []; const add = (w, h, d, x, y, z, hex) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon({ color: hex, emissive: new THREE.Color(hex).multiplyScalar(0.45) })); m.position.set(x, y, z); mk.push(m); }; add(2, 1.5, 1.6, 0, 0.8, 0, 0x5b6b3a); for (const x of [-0.7, 0.7]) add(0.16, 1.56, 1.66, x, 0.8, 0, 0x2c2f26); add(2.1, 0.1, 1.7, 0, 0.05, 0, 0x7a5a38); add(2.06, 0.12, 1.66, 0, 1.58, 0, 0x3d4928);
    const t = pic(128, 128, (c, w) => scorpion(c, w * 0.44, w * 0.42, 1.25, '#ffd24a')); for (const [z, y] of [[0.84, 0], [-0.84, Math.PI]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), glass({ map: t, side: THREE.FrontSide, fog: true })); m.position.set(0, 0.82, z); m.rotation.y = y; mk.push(m); }
    const pc = g.assets.parachute, b = new THREE.Box3().setFromObject(pc), k = 9 / Math.max(b.max.x - b.min.x, b.max.z - b.min.z, 0.001); this.chute = new THREE.Group(); const c = pc.clone(true); c.traverse(o => { if (o.isMesh) o.material = toon({ color: 0xc8433a, side: THREE.DoubleSide }); }); c.scale.setScalar(k); const b2 = new THREE.Box3().setFromObject(c); c.position.set(-(b2.min.x + b2.max.x) / 2, -b2.min.y + 1.4, -(b2.min.z + b2.max.z) / 2); this.chute.add(c); this.chute.visible = false; S.add(this.chute);
    this.beamG = new THREE.CylinderGeometry(0.35, 0.9, 46, 8, 1, true); this.beamG.translate(0, 23, 0); this.beamM = glass({ color: 0xff4a2a, opacity: 0.3 });
    // the red ring of the shelling
    this.ring = new THREE.Mesh(new THREE.CylinderGeometry(BOMB.r, BOMB.r, 26, 48, 1, true), glass({ color: 0xff2a1a, opacity: 0.16 })); this.ring.visible = false; this.ring.frustumCulled = false; S.add(this.ring);
    // light over the launch pads
    const n = W.pads.length; this.pads = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.25, 1.25, 1, 14, 1, true).translate(0, 0.5, 0), glass({ color: 0xffa02a, opacity: 0.3, blending: THREE.AdditiveBlending, fog: true }), Math.max(1, n)); this.pads.count = n; this.pads.frustumCulled = false; this.pads.name = 'pads7'; S.add(this.pads);
    const gm = toon({ color: 0xffc62e, emissive: 0x6a4300 }), parts = goldGeo(); this.gold = []; for (let i = 0; i < 5; i++) { const o = new THREE.Group(); for (const p of parts) o.add(new THREE.Mesh(p, gm)); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: g.fx.glowTex, color: 0xffd24a, transparent: true, depthWrite: false, opacity: 0.7 })); s.scale.setScalar(2.2); s.position.y = 0.3; o.add(s); o.visible = false; S.add(o); this.gold.push(o); }
    this.sup = []; this.bombs = [];
  }
  reset(seed, plan, zoneNow) {
    const g = this.g, W = this.M.world, R = rng(seed ^ 0x3c6ef35); R(); for (const s of this.sup) { g.scene.remove(s.o); g.scene.remove(s.beam); }
    const at = (t, k) => { const Z = zoneNow(plan, t), N = Z.next || Z; let x = N.x, z = N.z; for (let i = 0; i < 40; i++) { const a = R() * 6.283, d = Math.sqrt(R()) * Math.max(18, N.r * k); x = N.x + Math.cos(a) * d; z = N.z + Math.sin(a) * d; if (W.okSpot(x, z) && Math.abs(x) < 440 && Math.abs(z) < 440) break; } return [x, z]; };
    this.sup = [70, 145, 215, 285, 350].map(t => { const [x, z] = at(t + 24, 0.75), a = R() * 6.283, o = new THREE.Group(), beam = new THREE.Mesh(this.beamG, this.beamM); for (const m of this.crateParts) o.add(m.clone()); o.rotation.y = R() * 6; o.visible = beam.visible = false; g.scene.add(o); g.scene.add(beam); beam.position.set(x, heightAt(x, z), z); beam.renderOrder = 3; return { t, x, z, y: heightAt(x, z), dx: Math.cos(a), dz: Math.sin(a), o, beam, best: ['arinf', 'amr', 'm249', 'arinf', 'rpg'][(R() * 5) | 0], open: false, down: false, said: false }; });
    this.bombs = [118, 190, 258, 325].map(t => { const [x, z] = at(t, 0.6), L = []; for (let i = 0; i < BOMB.n; i++) { const a = R() * 6.283, d = Math.sqrt(R()) * BOMB.r; L.push({ t: t + BOMB.warn + (i + R()) * BOMB.last / BOMB.n, x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, done: false }); } return { t, x, z, L, said: false }; });
    const P = W.gold.slice(); this.found = 0; for (const o of this.gold) { const q = P.splice((Math.random() * P.length) | 0, 1)[0]; if (!q) { o.visible = false; continue; } o.position.set(q[0], q[1] + 0.35, q[2]); o.visible = true; o.taken = false; }
    this.streak = 0; this.streakT = -99; this.padT = 0; this.ring.visible = this.chute.visible = this.heli.visible = false; this.was = 0;
  }
  // a hand on the box
  near(p) { for (const s of this.sup) if (s.down && !s.open && Math.hypot(p.pos.x - s.x, p.pos.z - s.z) < 3 && Math.abs(p.y - s.y) < 2) return { text: '보급 상자 열기', act: () => this.take(this.sup.indexOf(s)) }; return null; }
  take(i) { const s = this.sup[i], mp = this.g.mp; if (!s || s.open) return; sfx.reload(); this.g.hud.banner('보급 상자!', '가장 좋은 총이 들어 있다 · Supply drop'); if (mp && mp.isClient) { mp.toHost({ t: 'sp', i }); this.shut(s); } else this.open(i); }
  shut(s) { s.open = true; s.beam.visible = false; const lid = s.o.children[4]; lid.position.set(1.5, 0.62, 0); lid.rotation.z = 1.15; }   // the lid lies beside it
  open(i) { const s = this.sup[i], M = this.M; if (!s || s.paid) return; s.paid = true; if (!s.open) this.shut(s); const T = M.kinds7; M.newExtra(T.g(s.best), T.mag(s.best), T.mag(s.best) * 3, s.x + 1.9, s.z); M.newExtra(T.s('hp'), 0, 0, s.x - 1.9, s.z); M.newExtra(T.s('power'), 0, 0, s.x, s.z + 1.8); M.newExtra(T.s('shield'), 0, 0, s.x, s.z - 1.8); M.newExtra(T.s('ammo'), 0, 0, s.x + 1.4, s.z + 1.4); }
  mask() { return this.sup.reduce((a, s, i) => a | (s.open ? 1 << i : 0), 0); }
  sync(m) { this.sup.forEach((s, i) => { if (m >> i & 1 && !s.open) this.shut(s); }); }
  update(dt) {
    const g = this.g, M = this.M, p = g.player, mp = g.mp, cl = mp && mp.isClient, host = mp && mp.isHost, T = M.zt, up = g.intro.active && !g.intro.base; let hel = false, ch = false, red = null;
    for (const s of this.sup) { const a = T - s.t; if (a < 0) continue; if (!s.said) { s.said = true; if (a < 5 && !up) { g.hud.toast('보급 헬기가 온다 — 지도의 노란 상자!'); sfx.objective(); } }
      if (a < REL * 2 + 3) { const d = a * SPEED - FROM, H = this.heli; hel = true; H.position.set(s.x + s.dx * d, s.y + HIGH + 8, s.z + s.dz * d); H.rotation.set(-0.1, Math.atan2(-s.dx, -s.dz), 0); spinHeli(H, dt); g.rotorL = Math.max(g.rotorL || 0, 0.45 * Math.max(0, 1 - H.position.distanceTo(p.pos) / 260)); }
      if (a > REL && a < REL + FALL) { const k = (a - REL) / FALL; s.o.visible = ch = true; s.o.position.set(s.x + Math.sin(a) * 1.5 * (1 - k), s.y + HIGH * (1 - k), s.z); this.chute.position.copy(s.o.position); this.chute.rotation.set(Math.sin(a * 1.3) * 0.06, a * 0.1, 0); }
      else if (a >= REL + FALL && !s.down) { s.down = true; s.o.visible = true; s.o.position.set(s.x, s.y, s.z); s.beam.visible = !s.open; const b = new THREE.Box3(V(s.x - 1, s.y, s.z - 0.9), V(s.x + 1, s.y + 1.6, s.z + 0.9)); M.vehBox.push(b); M.refresh(true); if (!cl && a < REL + FALL + 9) { let n = 0; for (const e of g.enemies) if (e.bot && !e.dead && !e.boss && n < 5 && Math.hypot(e.pos.x - s.x, e.pos.z - s.z) < 230) { n++; M.go(e, V(s.x + (Math.random() - 0.5) * 14, s.y, s.z + (Math.random() - 0.5) * 14)); } } }
      if (s.beam.visible) s.beam.visible = s.beam.position.distanceTo(g.camera.position) < g.scene.fog.far; if (s.down && !s.open) s.beam.visible = true; }
    this.heli.visible = hel; this.chute.visible = ch;
    for (const b of this.bombs) { const a = T - b.t; if (a < 0 || a > BOMB.warn + BOMB.last + 1) continue; red = b; const inn = Math.hypot(p.pos.x - b.x, p.pos.z - b.z) < BOMB.r + 6; if (!b.said) { b.said = true; if (a < 4 && !up && !host) { sfx.siren(); if (inn) g.hud.banner('폭격 경보!', '빨간 원에서 나가거나 건물 안으로 숨어라 · Incoming!'); else g.hud.toast('폭격 경보 — 지도의 빨간 원을 피하라'); } }
      for (const s of b.L) if (!s.done && T >= s.t) { s.done = true; if (T - s.t < 2) this.shell(s, cl, host); } }
    this.ring.visible = !!red; if (red) { this.ring.position.set(red.x, heightAt(red.x, red.z) + 6, red.z); this.ring.material.opacity = 0.12 + 0.07 * Math.sin(T * 6); } this.red = red;
    // launch pads
    const m = this.mm || (this.mm = new THREE.Matrix4()); M.world.pads.forEach(([x, z, y], i) => { const h = 1.2 + 0.7 * Math.sin(M.t * 4 + i); m.makeScale(1, h, 1); m.setPosition(x, y + 0.2, z); this.pads.setMatrixAt(i, m); }); this.pads.instanceMatrix.needsUpdate = true;
    if (!host && p.alive && !g.intro.active && !p.airborne && !p.inVehicle && !p.climb && !p.zip && M.t > this.padT) for (const [x, z, y] of M.world.pads) if (Math.abs(p.pos.x - x) < 1.3 && Math.abs(p.pos.z - z) < 1.3 && Math.abs(p.y - y) < 0.8) { this.padT = M.t + 1.5; g.intro.launch(); break; }
    // golden scorpions
    if (!host) for (const o of this.gold) { if (!o.visible) continue; o.rotation.y += dt * 1.8; if (p.alive && !g.intro.active && Math.abs(o.position.x - p.pos.x) < 1.7 && Math.abs(o.position.z - p.pos.z) < 1.7 && Math.abs(o.position.y - 0.35 - p.y) < 1.8) { o.visible = false; this.found++; this.golden(); } }
  }
  shell(s, cl, host) { const g = this.g, p = g.player, at = V(s.x, heightAt(s.x, s.z) + 0.2, s.z), d = at.distanceTo(p.pos); if (!cl) { g.fx.explosion(at); sfx.boom(d); } g.shake = Math.max(g.shake, Math.max(0, 0.9 - d / 45));
    if (!host && p.alive && d < BOMB.hit && !(g.intro.active && !g.intro.base) && !p.inVehicle && rayWorld(g.colliders, p.chest(), UP, 45) < 0) { this.M.lastHit = { id: '', name: '폭격', t: g.elapsed }; p.damage(Math.round(72 * (1 - d / BOMB.hit)), at, g); }
    if (!cl) for (const e of g.enemies) { if (!e.bot || e.dead || e.sleep) continue; const q = Math.hypot(e.pos.x - s.x, e.pos.z - s.z); if (q < BOMB.hit && rayWorld(g.colliders, V(e.pos.x, e.pos.y + 1.3, e.pos.z), UP, 45) < 0 && e.damage(Math.round(110 * (1 - q / BOMB.hit)), at, g)) this.M.say7('폭격', e.name); } }
  golden() {
    const g = this.g, M = this.M, p = g.player, n = this.found; sfx.objective(); if (n < 5) { const k = ['hp', 'speed', 'power', 'hp'][n - 1]; M.bag[k] = Math.min(6, M.bag[k] + 1); M.bagSig = ''; g.hud.banner(`황금 전갈 ${n} / 5`, `${M.kinds7.n(k)} +1 · 다섯 마리를 다 찾으면 AR-INF!`); return; }
    M.bag.power = Math.min(6, M.bag.power + 2); M.bag.hp = Math.min(6, M.bag.hp + 2); M.bagSig = ''; p.shields += 2; const w = p.inv.find(q => q && q.type === 'arinf'); if (w) { p.saveCur(); w.reserve += 80; p.loadCur(); } else if (p.addItem({ type: 'arinf', mag: 40, reserve: 120 }) < 0) M.newExtra(M.kinds7.g('arinf'), 40, 120, p.pos.x + 1, p.pos.z, p.y); g.hud.banner('황금 전갈 다섯 마리!', '전갈의 총 AR-INF · 힘 물약 +2 · 회복 물약 +2');
  }
  // quick kills in a row
  kill() { const g = this.g, M = this.M, p = g.player, t = g.elapsed; this.streak = t - this.streakT < 22 ? this.streak + 1 : 1; this.streakT = t; const n = this.streak, give = (k, txt) => { M.bag[k] = Math.min(6, M.bag[k] + 1); M.bagSig = ''; g.hud.toast(txt); }; if (n === 2) give('hp', '2연속 처치! 회복 물약 +1'); else if (n === 3) { give('speed', '3연속 처치! 신속 물약 · 탄약'); if (p.wdef && p.weapon !== 'rpg') p.reserve += p.wdef.mag * 2; } else if (n === 5) { give('power', '5연속 처치! 힘 물약 · 방패 +1'); p.shields++; sfx.objective(); } else if (n === 8) { M.fx.power = Math.max(M.fx.power, 25); M.fx.speed = Math.max(M.fx.speed, 25); M.bagSig = ''; g.hud.banner('8연속 처치!', '전갈의 독 — 25초 동안 힘 · 신속'); sfx.objective(); } }
  paint(x, X, Y, k, big) {
    for (const [a, b] of this.M.world.pads) { x.fillStyle = '#ff9a2a'; x.beginPath(); x.arc(X(a), Y(b), big ? 5 : 4, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(X(a), Y(b), 1.8, 0, 7); x.fill(); }
    if (this.red) { x.fillStyle = 'rgba(255,40,20,.35)'; x.strokeStyle = '#ff3a24'; x.lineWidth = 3; x.beginPath(); x.arc(X(this.red.x), Y(this.red.z), BOMB.r * k, 0, 7); x.fill(); x.stroke(); }
    for (const s of this.sup) if (this.M.zt > s.t && !s.open) { const r = big ? 10 : 8; x.fillStyle = '#ffd23a'; x.strokeStyle = '#000'; x.lineWidth = 2.5; x.fillRect(X(s.x) - r, Y(s.z) - r, 2 * r, 2 * r); x.strokeRect(X(s.x) - r, Y(s.z) - r, 2 * r, 2 * r); x.fillStyle = '#7a1a10'; x.fillRect(X(s.x) - 1.5, Y(s.z) - r, 3, 2 * r); x.fillRect(X(s.x) - r, Y(s.z) - 1.5, 2 * r, 3); }
  }
}
