// The last stairs of City Hall Station: a North Korean rocket brings the roof down in front of you. What is left is the sewer behind the east wall:
// on your belly through the pipe, a chamber with the city's mains, the pipe again, and a ladder up to a manhole by City Hall.
// Everybody plays the fall on his own screen; only whether it has happened is shared (mission4.js, meta/bk bit 4).
import * as THREE from 'three';
import { TexSoup, MAT, texMat } from './texsoup.js';
import { STATION, DRAIN } from './station.js';
import { heightAt } from './world.js';
import { paintedRpg } from './paint.js';
import { toonRamp } from './assets.js';
import { sfx, deafen } from './audio.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a), X0 = -424, X1 = -412, [R0, R1] = DRAIN.rubble, HZ = (DRAIN.hole[0] + DRAIN.hole[1]) / 2, N = 34;
export class CaveIn {
  constructor(g) {
    this.g = g; const f = this.f = STATION.slope; let s = 4711; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647), S = new TexSoup(), HEX = [0x8f938d, 0x7d807b, 0x9a958a, 0x6c6f6b];
    // the heap: broken slabs, lumps, bent bars, the torn mains
    for (let z = R0 + 0.4; z < R1; z += 0.95) for (let x = X0 + 0.5; x < X1; x += 1.15) { const e = Math.min(1, (R1 - z) / 4.2, (z - R0) / 3 + 0.25), h = Math.max(0.35, 3.7 * e * (0.75 + R() * 0.4)); for (let y = 0; y < h; y += 0.72) { const a = 0.7 + R() * 0.9; S.rbox(x + (R() - 0.5) * 0.7, f(z) + y + R() * 0.3, z + (R() - 0.5) * 0.7, a, 0.35 + R() * 0.6, 0.6 + R() * 0.8, R() * 1.4 - 0.7, R() * 3, R() * 1.4 - 0.7, HEX[(R() * 4) | 0], MAT.concrete); } }
    for (let k = 0; k < 7; k++) S.rbox(X0 + 1.2 + R() * 9.6, f(R1 - 1.5) + 1 + R() * 1.6, R1 - 0.5 - R() * 2.6, 2.1 + R() * 1.6, 0.26, 1.3 + R(), 0.5 + R() * 0.7, R() * 3, R() - 0.5, 0xa19c91, MAT.concrete);
    for (let k = 0; k < 26; k++) { const a = V(X0 + 0.6 + R() * 10.8, f(R1) + 0.4 + R() * 2.9, R1 - 0.6 - R() * 1.6), b = a.clone().add(V(R() - 0.5, R() * 0.8 - 0.3, 0.5 + R() * 0.7)), c = b.clone().add(V((R() - 0.5) * 0.7, -0.15 - R() * 0.4, R() * 0.3)); S.tube([a, b, c], 0.014, 4, 0x6a4a34, 0); }
    S.tube([V(-423.5, f(-2281) + 3.2, -2281), V(-423.3, f(-2283) + 2.9, -2283), V(-422.7, f(-2284) + 2.1, -2284)], 0.16, 9, 0x2c6cc0, 0);
    /* lumps that rolled down the stairs */ for (let k = 0; k < 30; k++) { const z = R1 + 0.3 + R() * R() * 9, x = X0 + 0.6 + R() * 10.8; if (x > -416 && Math.abs(z - HZ) < 1.8) continue; S.rbox(x, f(z) + 0.14, z, 0.2 + R() * 0.55, 0.2 + R() * 0.3, 0.2 + R() * 0.5, R(), R() * 3, R(), HEX[(R() * 4) | 0], MAT.concrete); }
    this.heap = S.mesh(texMat('dry'));
    // the hole in the east wall: a broken rim, bricks on the floor
    for (let k = 0; k < 26; k++) { const a = k / 26 * Math.PI * 2, y = DRAIN.y[0] + 0.62 + Math.sin(a) * 0.78, z = HZ + Math.cos(a) * 1.0; if (y < f(z) - 0.1) continue; S.rbox(X1 + rnd(0.02, 0.14), y, z, 0.3 + R() * 0.2, 0.22 + R() * 0.2, 0.24 + R() * 0.2, R(), R(), R(), R() < 0.5 ? 0x8c6a55 : 0x8f938d, R() < 0.5 ? MAT.brick : MAT.concrete); } for (let k = 0; k < 12; k++) { const z = HZ + (R() - 0.5) * 2.4, x = X1 - 0.3 - R() * 1.7; S.rbox(x, f(z) + 0.07, z, 0.24, 0.12, 0.13, 0, R() * 3, 0, 0x8c6a55, MAT.brick); }
    this.rim = S.mesh(texMat('dry'));
    // before: a locked steel plate
    S.box(X1 - 0.05, X1, DRAIN.y[0] - 0.9, DRAIN.y[0] + DRAIN.h + 0.1, DRAIN.hole[0] - 0.12, DRAIN.hole[1] + 0.12, 0x7f8a86, MAT.plate); S.box(X1 - 0.1, X1 - 0.05, DRAIN.y[0] + 0.2, DRAIN.y[0] + 0.5, HZ + 0.5, HZ + 0.66, 0x2b2f33, 0); this.plate = S.mesh(texMat('dry'));
    // the manhole on the surface: an iron ring, the lid, a dark well
    const K = STATION.shaft, gy = heightAt(K.x, K.z), seat = (S2, r0, r1, y0, y1, hex) => S2.lathe(V(0, 0, 0), V(0, 1, 0), [[r0, y0], [r1, y0], [r1, y1], [r0, y1]], 20, hex, MAT.plate); seat(S, 0.5, 0.68, 0, 0.07, 0x5b6166); this.ring = S.mesh(texMat('out')); seat(S, 0.001, 0.5, 0, 0.08, 0x6a7075); this.lid = S.mesh(texMat('out')); const d = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), new THREE.MeshBasicMaterial({ color: 0x050607 })); d.rotation.x = -Math.PI / 2; d.position.y = 0.045; d.material.userData.outlineParameters = { visible: false }; this.ring.add(d);
    this.ring.position.set(K.x, gy + 0.02, K.z); this.lid.position.set(K.x, gy + 0.03, K.z); this.gy = gy;
    const day = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), new THREE.MeshBasicMaterial({ color: 0xa9bacb, fog: false })); day.rotation.x = Math.PI / 2; day.position.set(K.x, K.top - 0.12, K.z); day.material.userData.outlineParameters = { visible: false }; this.day = day;   // the sky seen from below
    // the street light at the top of the stairs: he stands against it. Gone when the roof is down
    { const sp = this.light = new THREE.Sprite(new THREE.SpriteMaterial({ map: g.fx.glowTex, color: 0xa8c4e6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0.5 })); sp.position.set(-418, f(-2306) + 2.2, -2306); sp.scale.set(15, 7, 1); }
    // falling pieces
    { const c = new TexSoup(); c.box(-0.5, 0.5, -0.5, 0.5, -0.5, 0.5, 0x8f938d, MAT.stone); const m = c.mesh(texMat('dry')), P = m.geometry.attributes.position, h = (x, y, z, k) => Math.sin(x * 91.7 + y * 47.3 + z * 23.9 + k * 61.1); /* crooked lumps, not boxes */ for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); P.setXYZ(i, x * (1 + 0.38 * h(x, y, z, 1)), y * (1 + 0.38 * h(x, y, z, 2)), z * (1 + 0.38 * h(x, y, z, 3))); } m.geometry.computeVertexNormals(); this.chunks = new THREE.InstancedMesh(m.geometry, m.material, N); this.chunks.frustumCulled = false; this.C = Array.from({ length: N }, () => ({ p: V(0, -99, 0), v: V(0, 0, 0), r: new THREE.Euler(), w: V(0, 0, 0), s: V(1, 1, 1), live: false })); }
    // the water that shoots out of the torn main
    this.jet = V(-423.1, f(-2283) + 2.9, -2283);
    for (const o of [this.heap, this.rim, this.plate, this.chunks]) o.name = 'station'; this.ring.name = this.lid.name = 'manhole'; this.parts = [this.heap, this.rim, this.plate, this.chunks, this.ring, this.lid, this.day, this.light]; for (const o of this.parts) g.scene.add(o);
    this.block = new THREE.Box3(); this.plug = new THREE.Box3(); this.blocks = [0, 1, 2].map(() => new THREE.Box3()); g.landmarkBoxes.push(this.plug, ...this.blocks); g.colliders.push(this.plug, ...this.blocks);
    { const e = this.dust = document.createElement('div'); e.style.cssText = 'position:fixed;inset:0;z-index:4;pointer-events:none;display:none;background:radial-gradient(ellipse at 50% 55%,rgba(112,102,88,.55),rgba(74,67,58,.97) 75%)'; document.body.appendChild(e); }
    this.reset();
  }
  // as it was before
  reset() { this.state = 0; this.t = 0; this.shown = 0; this.climbT = 0; this.man = null; this.manArm = null; if (this.rocket) { this.g.scene.remove(this.rocket); this.rocket = null; } for (const c of this.C) { c.live = false; c.p.y = -999; } this.drawChunks(); this.dust.style.display = 'none'; this.place(false); this.lidOpen(0); }
  place(down) {
    this.heap.visible = this.rim.visible = down; this.plate.visible = !down; this.chunks.visible = this.day.visible = false;
    if (down) { this.plug.makeEmpty(); this.blocks.forEach((b, i) => { const a = R0 + (R1 - R0) * i / 3, c = R0 + (R1 - R0) * (i + 1) / 3; b.set(V(X0, this.f(c) - 1, a), V(X1, this.f(a) + 3.6, c - (i === 2 ? 1.1 : 0))); }); } else { this.plug.set(V(X1, DRAIN.y[0] - 1, DRAIN.hole[0]), V(X1 + 0.3, DRAIN.y[0] + DRAIN.h + 0.2, DRAIN.hole[1])); for (const b of this.blocks) b.makeEmpty(); }
  }
  lidOpen(k) { const K = STATION.shaft; this.lid.position.set(K.x + 0.95 * k, this.gy + 0.03 + Math.sin(Math.min(1, k) * Math.PI) * 0.25, K.z - 0.2 * k); this.lid.rotation.z = -0.9 * Math.sin(Math.min(1, k) * Math.PI); }
  get down() { return this.state >= 3; }
  // inside the brick pipe, or right in front of the hole: only your belly fits
  tight(p) {
    const x = p.x, z = p.z, y = p.y, D = DRAIN; if (y > D.y[2] + 1 || y < D.y[0] - 1.6) return false; const [h0, h1] = D.hole, [x0, x1] = D.x;
    if (this.down && z > h0 - 0.25 && z < h1 + 0.25 && x > X1 - 0.95 && x < x1 + 0.1) return true;
    return x > x0 - 0.05 && x < x1 + 0.05 && ((z < h1 && z > D.room[3] - 0.8) || (z < D.room[2] + 0.95 && z > D.shaft[3] - 0.1));
  }
  inside(p) { return p.x > X1 + 0.1 && p.x < -404 && p.z < -2276 && p.z > -2323 && p.y < DRAIN.y[2] + 24 && p.y > DRAIN.y[0] - 2 && (p.y < heightAt(p.x, p.z) - 1); }
  // ---- what starts it: somebody on the upper half of the stairs ----
  watch(dt, F) {
    if (this.state === 0) { if (!this.man && F.some(p => p.x > -431 && p.x < -405 && p.z < -2215 && p.z > -2268 && p.y < heightAt(p.x, p.z) - 20)) this.stand();   /* he waits up there in the dark long before you can see him: nobody appears out of nothing */
      const q = F.find(p => p.x > X0 && p.x < X1 && p.z < -2266 && p.z > -2283 && p.y < heightAt(p.x, p.z) - 6); if (q) this.aim(); }
  }
  stand() {   // the man with the launcher, at the top of the stairs against the light
    const g = this.g, M = g.mission, z = -2299, e = M.unit('nk', -417, z, 0, { name: '북한군 RPG 사수', hold: true, crouch: false, accuracy: 0, damage: 0, range: 1, noGrenade: true, y: this.f(z), drop: 'rpg' }); e.pos.y = this.f(z); e.fireCd = 1e9; e.cave = true; g.enemies.push(e); g.scene.add(e.root); e.sleep = false; e.root.visible = true; this.man = e;
    const t = new THREE.Mesh(paintedRpg(g.assets), new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp })); const b = new THREE.Box3().setFromObject(t), c = b.getSize(V(0, 0, 0)), h = new THREE.Group(); t.position.sub(b.getCenter(V(0, 0, 0))); h.add(t); h.rotation.y = c.x > c.z && c.x > c.y ? Math.PI / 2 : 0; if (c.y > c.x && c.y > c.z) h.rotation.x = Math.PI / 2; h.scale.setScalar(1.05 / Math.max(c.x, c.y, c.z)); const w = new THREE.Group(); w.add(h); w.position.set(-0.2, 1.52, 0.28); w.rotation.x = -0.1; e.root.add(w); this.manArm = w;
  }
  // somebody is half way up: he aims at the ceiling above the way out
  aim() {
    const g = this.g; if (!this.man) this.stand(); this.state = 1; this.t = 0;
    if (!(g.mp && g.mp.isHost)) { g.hud.banner('RPG! 엎드려!', 'Rocket! Get down!'); sfx.click(); }
  }
  step(dt) {
    const g = this.g, p = g.player, near = p.alive && Math.hypot(p.pos.x + 418, p.pos.z + 2276) < 70 && p.y < this.gy - 2; if (this.state && this.state < 9) this.t += dt;
    if (this.state === 1 && this.t > 1.15) { this.state = 2; this.t = 0; const m = this.man, a = m && !m.dead ? V(m.pos.x - 0.2, m.pos.y + 1.55, m.pos.z + 0.9) : V(-417.5, this.f(-2303) + 1.7, -2303); this.a = a; this.b = V(-418.5, this.f(-2287) + 3.5, -2287); const r = this.rocket = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.8, 8), new THREE.MeshBasicMaterial({ color: 0xffb060, fog: false })); r.material.userData.outlineParameters = { visible: false }; r.quaternion.setFromUnitVectors(V(0, 1, 0), this.b.clone().sub(a).normalize()); g.scene.add(r); sfx.rocket(); g.fx.muzzle(a, 2.5); }
    else if (this.state === 2) { const L = this.a.distanceTo(this.b), k = Math.min(1, this.t * 30 / L); this.rocket.position.lerpVectors(this.a, this.b, k); g.fx.sprite(g.fx.glowTex, this.rocket.position, 0.9, 0.12, { add: true }); g.fx.trail(this.rocket.position); if (k >= 1) this.fall(true); }
    if (this.state === 3) { this.after(dt, near); if (!(g.mp && g.mp.isClient)) for (const L of [g.allies, g.enemies]) for (const e of L) if (!e.dead && e.pos.x > X1 - 0.3 && this.inside({ x: Math.max(e.pos.x, X1 + 0.2), y: e.pos.y, z: e.pos.z })) { /* soldiers do not crawl: they stay in front of the hole */ if (e.pos.x < X1 + 1.2) e.pos.x = X1 - 0.5; else e.pos.set(X1 - 1.6, this.f(-2275.6), -2275.6); } }
    // the manhole lid and the little disc of daylight
    this.day.visible = this.down && near; this.light.visible = !this.down && near; if (this.climbT > 0 && !p.climb) { this.climbT -= dt; }
  }
  // the roof comes down. `loud`: with everything that belongs to it
  fall(loud) {
    const g = this.g, p = g.player; if (this.rocket) { g.scene.remove(this.rocket); this.rocket = null; } this.state = 3; this.t = 0; this.place(true); this.fxT = 0; this.shakes = [0.9, 1.9, 3.4, 5.6]; this.wet = 0; this.told = !loud;
    if (this.man && !this.man.dead && !(g.mp && g.mp.isClient)) this.man.damage(9999, this.man.pos, g); this.man = null;
    for (const e of [...g.enemies, ...g.allies]) if (!e.dead && !e.buddy && !(g.mp && g.mp.isClient) && e.pos.x > X0 && e.pos.x < X1 && e.pos.z < R1 + 0.4 && e.pos.z > R0 - 0.4 && e.pos.y < heightAt(e.pos.x, e.pos.z) - 1) e.damage(9999, e.pos, g);
    const on = p.alive && p.y < this.gy - 2 && p.pos.x > X0 - 0.5 && p.pos.x < X1 + 0.5 && p.pos.z < -2200; if (p.alive && p.pos.x > X0 - 0.4 && p.pos.x < X1 + 0.4 && p.pos.z < R1 + 2.4 && p.pos.z > R0 - 0.6 && p.y < heightAt(p.pos.x, p.pos.z) - 1) { p.pos.z = R1 + 3.2; p.pos.x = Math.max(X0 + 1, Math.min(X1 - 1, p.pos.x)); p.y = p.pos.y = this.f(p.pos.z); p.vel.set(0, 0, 0); }
    if (!loud || !on) { this.t = 99; if (loud && p.y > this.gy - 8 && Math.hypot(p.pos.x + 418, p.pos.z + 2290) < 120) { g.shake = Math.max(g.shake, 0.7); sfx.boom(30); } this.told = true; return; }
    const d = Math.max(4, p.pos.z - R1), at = V(-418, this.f(-2286) + 2.6, -2286); g.fx.explosion(at); for (let i = 0; i < 3; i++) g.fx.explosion(V(rnd(X0 + 1, X1 - 1), this.f(-2285) + rnd(1, 3), -2285)); sfx.boom(2); sfx.rumble(4.2); deafen(0.3, 3.4); g.shake = 2.6; g.daze = Math.max(g.daze || 0, d < 26 ? 2.4 : 1.2); p.protectT = Math.max(p.protectT || 0, 4); if (p.fitT > 0) p.fitT = 0;
    this.dust.style.display = 'block'; this.dust.style.opacity = '0'; this.chunks.visible = true; this.C.forEach((c, i) => this.drop(c, i < 22 ? rnd(-2285, -2280) : rnd(-2281, Math.min(-2266, p.pos.z + 3)), rnd(0, i < 22 ? 0.5 : 2.2))); for (let i = 0; i < 46; i++) { const z = -2284 + rnd(-1, 1); g.fx.sprite(g.fx.dustTex, V(rnd(X0 + 0.5, X1 - 0.5), this.f(z) + rnd(0.3, 3.2), z), rnd(1.6, 3), rnd(1.6, 3.2), { vel: V(rnd(-0.6, 0.6), rnd(-4.2, -2.4), rnd(3, 9)), grow: 2.4 }); }
  }
  drop(c, z, wait) { const s = rnd(0.16, 0.62); c.live = true; c.wait = wait; c.s.set(s * rnd(0.7, 1.5), s * rnd(0.5, 1), s * rnd(0.7, 1.3)); c.p.set(rnd(X0 + 0.5, X1 - 0.5), this.f(z) + 3.4, z); c.v.set(rnd(-1, 1), rnd(-3, 0), rnd(0, 3.5)); c.w.set(rnd(-7, 7), rnd(-5, 5), rnd(-7, 7)); c.n = 0; }
  drawChunks() { const m = new THREE.Matrix4(), q = new THREE.Quaternion(); this.C.forEach((c, i) => this.chunks.setMatrixAt(i, m.compose(c.p, q.setFromEuler(c.r), c.s))); this.chunks.instanceMatrix.needsUpdate = true; }
  after(dt, near) {
    const g = this.g, p = g.player, t = this.t, fx = g.fx;
    if (t < 30) {
      const q = this.shakes && this.shakes.length && t > this.shakes[0]; if (q) { this.shakes.shift(); if (near) { g.shake = Math.max(g.shake, 0.55 + 0.9 * Math.exp(-t / 3)); sfx.rumble(1.3, 0.6); for (let i = 0; i < 10; i++) { const z = rnd(-2283, -2264); fx.sprite(fx.dustTex, V(rnd(X0 + 0.5, X1 - 0.5), this.f(z) + 3.4, z), 0.5, 1.5, { vel: V(0, -1.6, 0), grow: 1.4 }); } for (const c of this.C.filter(c => c.n > 2).slice(0, 5)) this.drop(c, rnd(-2283, -2270), 0); } }
      let live = false; for (const c of this.C) { if (!c.live || (c.wait -= dt) > 0) { live = live || c.live; continue; } live = true; c.v.y -= 13 * dt; c.p.addScaledVector(c.v, dt); c.r.x += c.w.x * dt; c.r.y += c.w.y * dt; c.r.z += c.w.z * dt; const y = this.f(c.p.z) + c.s.y * 0.45; if (c.p.x < X0 + 0.3 || c.p.x > X1 - 0.3) { c.v.x *= -0.5; c.p.x = Math.max(X0 + 0.3, Math.min(X1 - 0.3, c.p.x)); } if (c.p.y < y) { c.p.y = y; if (c.n === 0 && near) { fx.sprite(fx.dustTex, c.p, 0.5, 0.7, { grow: 1.3 }); if (c.s.x > 0.4) sfx.stone(c.p.distanceTo(p.pos)); } c.n++; c.v.y = Math.abs(c.v.y) * 0.3; c.v.x *= 0.5; c.v.z = Math.max(0, c.v.z) * 0.55 + 0.5; c.w.multiplyScalar(0.45); if (c.n > 4) c.live = false; } }
      if (live) this.drawChunks();
      const o = Math.max(0, t < 0.45 ? t / 0.45 * 0.9 : t < 1.6 ? 0.9 : 0.9 * Math.exp(-(t - 1.6) / 1.9)); if (o > 0.015) this.dust.style.opacity = o.toFixed(3); else if (t > 1 && this.dust.style.display !== 'none') this.dust.style.display = 'none';
      if (!this.told && t > 2.9) { this.told = true; g.hud.banner('출구가 무너졌다!', 'The way out is gone — 벽이 깨진 하수도로 기어 나가라'); sfx.objective(); }
    } else if (this.dust.style.display !== 'none') this.dust.style.display = 'none';
    if (!near || (g.mp && g.mp.isHost)) return;
    // sparks from the cut cables, water from the torn main, drops in the sewer
    if ((this.fxT -= dt) <= 0) { this.fxT = rnd(0.25, 1.1); const at = V(-414.6, this.f(-2283) + 3.1, -2283); if (p.pos.distanceTo(at) < 34) { fx.sprite(fx.flashTex, at, 0.35, 0.06, { add: true }); for (let i = 0; i < 5; i++) fx.sprite(fx.glowTex, at, 0.09, rnd(0.3, 0.6), { add: true, vel: V(rnd(-1.6, 1.6), rnd(-3.4, -0.4), rnd(0, 2.4)) }); } }
    if ((this.wet -= dt) <= 0) { this.wet = 0.09; if (p.pos.distanceTo(this.jet) < 30) fx.sprite(fx.dustTex, this.jet, 0.16, 0.7, { vel: V(rnd(1.2, 2.2), rnd(-3.2, -1.6), rnd(1.4, 2.6)), grow: 0.5, fade: 0.5 }); }
    if (this.inside(p.pos) && (this.dripT = (this.dripT || 0) - dt) <= 0) { this.dripT = rnd(0.5, 1.9); sfx.drip(rnd(-0.9, 0.9)); }
    if (this.tight(p.pos)) { this.crawl = (this.crawl || 0) + p.speed2d * dt; if (this.crawl > 0.72) { this.crawl = 0; sfx.crawl(); } }
  }
  // ---- the ladder ----
  ladder(p) { const K = STATION.shaft; return this.down && !p.climb && Math.hypot(p.pos.x - K.x, p.pos.z - K.z) < 2.2 && Math.abs(p.y - K.y) < 1.2; }
  go(p) { p.climb = { shaft: true, t: 0, x0: p.pos.x, z0: p.pos.z, y0: p.y, rung: 0 }; sfx.pickup(); this.g.hud.banner('위로!', 'Up the ladder — 맨홀 뚜껑을 밀어라'); }
  climb(p, dt, inp) {
    const c = p.climb, K = STATION.shaft, V0 = 3.7, a = 0.5, top = this.gy - 1.35, up = (top - c.y0) / V0; c.t += dt; p.crouch = false; p.crouchK *= 0.8; p.proneK *= 0.8; p.sprint = false; p.ads = false; p.adsK *= 0.8; p.vel.set(0, 0, 0); p.vy = 0; p.airborne = false; p.speed2d = 0; void inp;
    const k = Math.min(1, c.t / a), h = Math.max(0, c.t - a) * V0; p.pos.x = c.x0 + (K.x - c.x0) * k; p.pos.z = c.z0 + (K.z - 0.25 - c.z0) * k; p.yaw += Math.atan2(Math.sin(-p.yaw), Math.cos(-p.yaw)) * Math.min(1, dt * 5) * (c.t < 1.4 ? 1 : 0); if (c.t < 1.4) p.pitch += (0.75 - p.pitch) * Math.min(1, dt * 3);
    p.y = Math.min(top, c.y0 + h); if (h - c.rung > 0.68 && p.y < top) { c.rung = h; sfx.rung(); p.recoil = Math.max(p.recoil || 0, 0); this.g.shake = Math.max(this.g.shake, 0.06); }
    const e = c.t - a - up; if (e > 0) { if (!c.lid) { c.lid = true; sfx.lid(); this.g.shake = Math.max(this.g.shake, 0.25); } this.lidOpen(Math.min(1, e / 0.9)); const q = Math.max(0, Math.min(1, (e - 0.7) / 0.9)), s = q * q * (3 - 2 * q), [ox, oz] = DRAIN.out, gy = heightAt(ox, oz); p.y = top + (gy - top) * Math.min(1, s * 1.35); p.pos.x = K.x + (ox - K.x) * Math.max(0, s * 1.5 - 0.5); p.pos.z = K.z - 0.25 + (oz - K.z + 0.25) * Math.max(0, s * 1.5 - 0.5);
      if (q >= 1) { p.climb = null; p.y = p.pos.y = gy; p.pitch = 0; p.protectT = Math.max(p.protectT || 0, 3); this.g.hud.banner('서울광장이다!', 'Out of the manhole — 마지막 코어를 부숴라'); sfx.objective(); } }
    p.pos.y = p.y; p.underground = p.y < this.gy - 2.2;
  }
}
