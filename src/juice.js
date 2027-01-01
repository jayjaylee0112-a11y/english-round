// Small things that make the world feel alive. Each one is a single cheap draw call: holes where your bullets hit, brass flying out of the gun,
// crows over the ruins that scatter when something explodes, and guns flashing behind the horizon (never in a steady beat).
import * as THREE from 'three';
import { rayWorld } from './world.js';
import { sfx } from './audio.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), HOLES = 48, SHELLS = 14, BIRDS = 18;
const NOBRASS = { magnum: 1, rpg: 1 };

export class Juice {
  constructor(g) {
    this.g = g; const quiet = m => { m.userData.outlineParameters = { visible: false }; return m; };
    // ---------- bullet holes ----------
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), dot = (r, a, b) => { const q = x.createRadialGradient(32, 32, 0, 32, 32, r); q.addColorStop(0, a); q.addColorStop(1, b); x.fillStyle = q; x.fillRect(0, 0, 64, 64); };
    dot(31, 'rgba(120,112,100,.75)', 'rgba(120,112,100,0)'); x.fillStyle = 'rgba(205,198,184,.55)'; for (let i = 0; i < 9; i++) { const a = i * 0.7 + (i % 3) * 0.2, r = 12 + (i * 7) % 9; x.beginPath(); x.moveTo(32, 32); x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); x.lineTo(32 + Math.cos(a + 0.3) * r * 0.8, 32 + Math.sin(a + 0.3) * r * 0.8); x.fill(); } dot(13, 'rgba(12,11,10,1)', 'rgba(20,18,16,0)'); dot(9, 'rgba(8,7,6,1)', 'rgba(8,7,6,.0)');
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const hm = quiet(new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
    /* shop fronts and window frames stand up to half a metre before the wall that stops the bullet: the hole keeps its place on the screen but its depth is that much nearer */
    hm.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 q = projectionMatrix * vec4( mvPosition.xyz * max( 0.05, 1.0 - 0.6 / max( 0.7, length( mvPosition.xyz ) ) ), 1.0 ); gl_Position.z = q.z / q.w * gl_Position.w; }'); };
    this.holes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), hm, HOLES); this.holes.frustumCulled = false; this.holes.count = 0; this.holes.name = 'holes'; this.holes.renderOrder = 1; g.scene.add(this.holes);
    this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.n = 0; this.a = V(); this.b = V(); this.d = V(); this.e = V(); this.Z = V(0, 0, 1);
    // ---------- brass ----------
    this.brass = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0034, 0.0038, 0.0175, 6), quiet(new THREE.MeshBasicMaterial({ color: 0xd9a441 })), SHELLS); this.brass.frustumCulled = false; this.brass.count = 0; g.player.vmScene.add(this.brass);
    this.shells = Array.from({ length: SHELLS }, () => ({ t: 9, p: V(), v: V(), r: 0, w: 0, k: 1 })); this.sn = 0;
    // ---------- crows ----------
    const P = [], A = []; for (let i = 0; i < BIRDS; i++) { const R = 16 + Math.random() * 40, ph = Math.random() * 6.283, h = Math.random() * 16; for (const s of [-1, 1]) for (const [px, pz, w] of [[0, 0.42, 0], [0, -0.34, 0], [0.86, -0.12, 1]]) { P.push(px * s, 0, pz); A.push(R, ph, h, w); } }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('q', new THREE.Float32BufferAttribute(A, 4));
    this.u = { t: { value: 0 }, c: { value: V() }, far: { value: 0 }, fog: { value: new THREE.Color() } };
    this.birds = new THREE.Mesh(G, quiet(new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: this.u, fog: false,
      vertexShader: `attribute vec4 q; uniform float t; uniform vec3 c; uniform float far; varying float f;
        void main() { float s = 0.16 + 0.05 * sin( q.y * 5.0 ), a = q.y + t * s, R = q.x * ( 1.0 + far * 0.9 ), flap = sin( t * ( 7.0 + q.y ) + q.y * 9.0 ) * smoothstep( -0.35, 0.5, sin( t * 0.5 + q.y * 3.0 ) + far );
          vec3 o = c + vec3( cos( a ) * R, q.z + far * 14.0 + 1.6 * sin( t * 0.4 + q.y * 7.0 ), sin( a ) * R ); vec3 F = vec3( - sin( a ), 0.0, cos( a ) ), S = vec3( F.z, 0.0, - F.x );
          vec3 p = o + S * position.x * ( 1.0 - 0.25 * abs( flap ) * q.w ) + F * position.z + vec3( 0.0, q.w * flap * 0.55 + abs( position.x ) * 0.12, 0.0 ); vec4 m = viewMatrix * vec4( p, 1.0 ); f = clamp( ( - m.z - 30.0 ) / 260.0, 0.0, 0.75 ); gl_Position = projectionMatrix * m; }`,
      fragmentShader: 'uniform vec3 fog; varying float f; void main() { gl_FragColor = vec4( mix( vec3( 0.022, 0.024, 0.03 ), fog, f ), 1.0 ); }' }))); this.birds.frustumCulled = false; this.birds.name = 'crows'; g.scene.add(this.birds);
    this.flashT = 4; this.pulse = []; this.scare = 0; this.reset();
  }
  reset() { this.holes.count = 0; this.n = 0; for (const s of this.shells) s.t = 9; this.brass.count = 0; this.scare = 0; const p = this.g.player.pos; this.u.c.value.set(p.x + 10, p.y + 26, p.z - 20); }
  // a shot of the player: e eye, d direction, t metres to what it hit; soft: it hit a man or something that moves
  shot(p, e, d, t, soft) {
    const g = this.g, W = p.wdef; if (this.crowsNear && this.scare < 0.2) this.scare = 0.55;
    if (!NOBRASS[p.weapon]) { const s = this.shells[this.sn = (this.sn + 1) % SHELLS], r = p.rightVec(), f = p.forward(), k = p.ads ? 0.055 : 0.115; s.t = 0; s.k = W.dmg > 90 ? 1.9 : 1.15; s.p.copy(g.camera.position).addScaledVector(r, k).addScaledVector(f, 0.36); s.p.y -= p.ads ? 0.05 : 0.085; s.v.copy(r).multiplyScalar(1.5 + Math.random() * 0.7).addScaledVector(f, -0.25); s.v.y += 1.0 + Math.random() * 0.6; s.v.x += p.vel.x; s.v.z += p.vel.z; s.r = Math.random() * 6; s.w = 14 + Math.random() * 16; }
    if (soft || t > 60) return;
    // which way does the wall look? two more rays right beside the first one
    const n = d.y * d.y < 0.98 ? this.a.set(-d.z, 0, d.x).normalize() : this.a.set(1, 0, 0), up = this.b.copy(n).cross(d), C = g.colliders, at = (o, k) => { const q = this.d.copy(d).addScaledVector(o, k).normalize(), l = rayWorld(C, e, q, t + 2); return l < 0 || Math.abs(l - t) > 0.6 ? null : q.clone().multiplyScalar(l); };
    const s = 0.05 / Math.max(1.5, t), A = at(n, s), B = at(up, s); if (!A || !B) return; const O = this.e.copy(d).multiplyScalar(t); A.sub(O); B.sub(O); const N = A.cross(B).normalize(); if (!(N.lengthSq() > 0.5)) return; if (N.dot(d) > 0) N.negate();
    const k = (W.dmg > 90 ? 0.24 : 0.13) * (0.85 + Math.random() * 0.3); this.Q.setFromUnitVectors(this.Z, N); this.M.compose(O.add(e).addScaledVector(N, 0.012), this.Q, this.d.set(k, k, k)); this.holes.setMatrixAt(this.n, this.M); this.n = (this.n + 1) % HOLES; this.holes.count = Math.max(this.holes.count, this.n || HOLES); this.holes.instanceMatrix.needsUpdate = true;
  }
  update(dt) {
    const g = this.g, p = g.player, I = g.intro, up = I && I.active, film = g.film && g.film.on, under = !!p.underground;
    // brass
    { let n = 0; for (const s of this.shells) { if (s.t > 0.6) continue; s.t += dt; s.v.y -= 7.5 * dt; s.p.addScaledVector(s.v, dt); s.r += s.w * dt; this.Q.setFromEuler(new THREE.Euler(s.r, s.r * 0.7, 1.2)); this.M.compose(s.p, this.Q, this.d.setScalar(s.k)); this.brass.setMatrixAt(n++, this.M); } this.brass.count = n; if (n) this.brass.instanceMatrix.needsUpdate = true; this.brass.visible = n > 0; }
    // crows: they keep to the sky around you, not inside, not in the films, not while you fall
    const show = !under && !film && !up && !p.inJet && !(g.mp && g.mp.isHost) && !g.nvg; this.birds.visible = show; this.crowsNear = show;
    if (show) { const u = this.u, c = u.c.value, k = Math.min(1, dt * 0.12); u.t.value = (u.t.value + dt * (1 + this.scare * 1.6)) % 3600; c.x += (p.pos.x - c.x) * k; c.z += (p.pos.z - c.z) * k; c.y += (p.pos.y + 27 - c.y) * k; if (Math.hypot(c.x - p.pos.x, c.z - p.pos.z) > 160) c.set(p.pos.x + 30, p.pos.y + 34, p.pos.z - 30); if (g.shake > 0.6) this.scare = 1; this.scare = Math.max(0, this.scare - dt * 0.12); u.far.value += (this.scare - u.far.value) * Math.min(1, dt * 1.5); if (g.scene.fog) u.fog.value.copy(g.scene.fog.color); }
    // guns behind the horizon: some seconds of nothing, then one, two or three flashes; now and then the sound arrives later
    const S = g.sky && g.sky.material.uniforms; if (!S || !S.flash) return; if (g.map === 7) return; if ((this.flashT -= dt) <= 0) { this.flashT = 2.5 + Math.random() * Math.random() * 18; const a = Math.random() * 6.283; S.fdir.value.set(Math.cos(a), 0.03, Math.sin(a)).normalize(); const n = 1 + (Math.random() * 2.6 | 0); for (let i = 0; i < n; i++) this.pulse.push(i * (0.12 + Math.random() * 0.3)); if (!under && Math.random() < 0.35) this.late = 1 + Math.random() * 1.8; }
    let v = Math.max(0, S.flash.value - dt * 5); for (let i = this.pulse.length - 1; i >= 0; i--) if ((this.pulse[i] -= dt) <= 0) { this.pulse.splice(i, 1); v = 0.55 + Math.random() * 0.45; } S.flash.value = v; if (this.late > 0 && (this.late -= dt) <= 0) sfx.boom(150 + Math.random() * 70);
  }
}
