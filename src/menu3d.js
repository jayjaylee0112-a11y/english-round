// What you see behind the menu: the real map in a quiet moment. The squad stands in the snow and a slow camera goes from one picture to the next.
// Nobody fights here: the crowd, the signs and the lights of the game are put away and come back when the mission starts.
import * as THREE from 'three';
import { heightAt } from './world.js';
import { grip, faceTick } from './heroes.js';
import { lowGun } from './pose.js';

const ss = k => k * k * (3 - 2 * k), mix = (a, b, k) => a + (b - a) * k, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
// cast: [who, x, z, yaw (0 = towards +z), gun down 0..1]; shots: [seconds, camera from [x, metres above the ground, z], to, looks at from, to, lens]
const DUSK = { sky: [0x1c2940, 0x556f78, 0xdfac92], sun: 0xffe5c4 }, haze = 0x808ca0;
export const SETS = {
  4: { ...DUSK, at: [-170, -500], fog: [haze, 60, 1600],
    cast: [['kang', -170, -500, 3.0, 1], ['miller', -168.1, -498.8, 3.25, 0.9], ['park', -170.35, -497.4, 3.05, 1]],
    shots: [[14, [-172.4, 1.05, -504.4], [-171.4, 1.15, -503.9], [-169.7, 1.6, -499], [-169.6, 1.62, -499], 38],
      [12, [-300, 66, -1480], [-330, 58, -1500], [-620, 8, -1900], [-620, 8, -1900], 50, [-460, -1640]],
      [12, [250, 60, -1480], [275, 52, -1455], [470, 104, -1284], [470, 108, -1284], 46, [430, -1360]]] },
  5: { ...DUSK, at: [20, -100], fog: [haze, 50, 1000],
    cast: [['kang', 20.4, -98.4, 2.75, 1], ['miller', 22, -98, 3.0, 0.9], ['park', 18.9, -97.1, 2.6, 1], ['choi', 23.6, -97.0, 3.1, 1], ['lee', 17.3, -96.2, 2.5, 1]],
    shots: [[14, [23.7, 1.0, -102.9], [22.9, 1.1, -102.8], [21.1, 1.72, -97.6], [20.9, 1.72, -97.6], 42],
      [13, [120, 30, -150], [104, 25, -140], [-60, 6, -60], [-60, 6, -60], 50]] },
  6: { ...DUSK, at: [-1262, 34], fog: [haze, 120, 2600],
    cast: [['cole', -1262, 34, 1.35, 1], ['kang', -1263.4, 32.2, 1.3, 1], ['miller', -1263.2, 35.9, 1.25, 0.9]],
    shots: [[14, [-1257.7, 1.05, 36.4], [-1258.1, 1.12, 35.2], [-1262.8, 1.58, 33.9], [-1262.8, 1.6, 33.9], 40],
      [13, [-1120, 34, 150, 0], [-1138, 26, 128, 0], [-1290, 14, 60, 0], [-1290, 15, 52, 0], 46],
      [13, [-660, 26, -120], [-676, 21, -104], [-1000, 2, 10, 0], [-1000, 2, 20, 0], 50]] },
  7: { sky: [0x24375c, 0x6d86a6, 0xf0b98c], sun: 0xffe0b0, at: [-160, -60], fog: [0xc3c4cc, 140, 1500],
    cast: [['nk', -172, -52, -2.4, 1], ['nk', -174.6, -50.6, -2.2, 0.9], ['nk', -169.8, -53.6, -2.6, 1]],
    shots: [[14, [-236, 56, -36], [-226, 60, -58], [-150, 52, -10], [-150, 52, -10], 50],
      [12, [-206, 3, -92], [-198, 4, -96], [-150, 40, -30], [-150, 42, -30], 56],
      [12, [-176.2, 1.0, -57.2], [-175.4, 1.1, -57.8], [-173.4, 1.6, -52], [-173.0, 1.6, -52], 46]] },
};

export class MenuScene {
  constructor(g) { this.g = g; this.on = false; this.t = 0; this.n = 0; this.cast = []; this.fade = null; }
  get set() { return SETS[this.g.map]; }
  begin() {
    const g = this.g, S = this.set, C = g.camera, sc = g.scene; if (!S || this.on) return; this.on = true; this.t = 0; this.n = 0; const M = g.mission;
    const sky = g.sky && g.sky.material.uniforms; this.was = { fog: sc.fog && [sc.fog.color.getHex(), sc.fog.near, sc.fog.far], sky: sky && sky.top ? [sky.top.value.getHex(), sky.mid.value.getHex(), sky.hor.value.getHex()] : null, fov: C.fov, far: C.far, sun: g.sun.color.getHex(), hid: [], outer: g.landmarks && g.landmarks.outer ? g.landmarks.outer.visible : null };
    const hide = o => { if (o && o.visible) { o.visible = false; this.was.hid.push(o); } };
    for (const e of [...g.enemies, ...g.allies]) hide(e.root); sc.traverse(o => { if (o.name === 'CP' || o.name === 'pickup' || o.name === 'sign7') hide(o); }); for (const q of M.pickups || []) hide(q.label); for (const c of M.cpObjs || []) hide(c.grp); for (const d of M.drops || []) hide(d.obj); for (const q of M.items || []) hide(q.o); if (M.guide) hide(M.guide.mesh); for (const o of S.hide || []) hide(typeof o === 'function' ? o(g) : sc.getObjectByName(o));
    if (S.sky && sky && sky.top) { sky.top.value.setHex(S.sky[0]); sky.mid.value.setHex(S.sky[1]); sky.hor.value.setHex(S.sky[2]); } if (S.fog && sc.fog) { sc.fog.color.setHex(S.fog[0]); sc.fog.near = S.fog[1]; sc.fog.far = S.fog[2]; } if (S.sun) g.sun.color.setHex(S.sun);
    C.far = 3600; if (g.landmarks && g.landmarks.outer) g.landmarks.outer.visible = true; if (g.chunks) g.chunks.update(S.at[0], S.at[1], true); if (g.farCity) g.farCity.update(S.at[0], S.at[1], 2600);
    this.cast = (S.cast || []).map(([who, x, z, yaw, low = 1, an = 'Idle', y]) => { const e = M.unit(who, x, z, yaw, { name: '', y: y === undefined ? undefined : y }); e.pos.y = y === undefined ? heightAt(x, z) : y; e.root.position.copy(e.pos); e.root.rotation.y = yaw; e.menu = { low, an, ph: Math.random() * 6 }; e.root.visible = true; if (e.plate) e.plate.visible = false; sc.add(e.root); e.play(an, { fade: 0 }); e.mixer.setTime(Math.random() * 3); return e; });
    if (S.begin) S.begin(g, this); this.update(0);
  }
  end() {
    if (!this.on) return; this.on = false; const g = this.g, W = this.was, sc = g.scene, C = g.camera, sky = g.sky && g.sky.material.uniforms; for (const o of W.hid) o.visible = true;
    if (W.fog) { sc.fog.color.setHex(W.fog[0]); sc.fog.near = W.fog[1]; sc.fog.far = W.fog[2]; } if (W.sky) { sky.top.value.setHex(W.sky[0]); sky.mid.value.setHex(W.sky[1]); sky.hor.value.setHex(W.sky[2]); } g.sun.color.setHex(W.sun); C.clearViewOffset(); C.fov = W.fov; C.far = W.far; C.rotation.set(0, 0, 0, 'YXZ'); C.updateProjectionMatrix(); if (W.outer !== null) g.landmarks.outer.visible = W.outer;
    for (const e of this.cast) { sc.remove(e.root); const l = g.reserve && g.reserve[e.side]; if (l) l.push(e); } this.cast = []; if (this.set.end) this.set.end(g, this); if (this.fade) this.fade.style.opacity = 0;
    if (g.chunks) { g.chunks.update(g.map === 4 ? -195 : g.player.pos.x, g.map === 4 ? -318 : g.player.pos.z, true); g.chunks.dirty = true; } if (g.farCity) g.farCity.update(g.player.pos.x, g.player.pos.z, 2600);
  }
  move(at) { const g = this.g; if (g.chunks) { g.chunks.update(at[0], at[1], true); g.chunks.dirty = true; } }
  update(dt) {
    const g = this.g, S = this.set, L = S.shots, C = g.camera; this.t += dt; let q = L[this.n % L.length]; if (this.t > q[0]) { this.t = 0; this.n++; q = L[this.n % L.length]; this.move(q[6] || S.at); }
    const k = this.t / q[0], v = (a, b, i) => mix(a[i], b[i], k), y = (p, i) => (p[3] === undefined ? heightAt(p[0], p[2]) : p[3]) + p[1], yy = (a, b) => mix(y(a), y(b), k);
    C.position.set(v(q[1], q[2], 0), yy(q[1], q[2]), v(q[1], q[2], 2)); const bob = Math.sin(this.t * 0.7) * 0.012; C.position.y += bob; C.lookAt(v(q[3], q[4], 0), yy(q[3], q[4]), v(q[3], q[4], 2)); if (C.fov !== q[5]) { C.fov = q[5]; } const w = innerWidth, h = innerHeight, s = Math.round(w * cl((w / h - 1) * 0.3, 0, 0.17)); if (s) C.setViewOffset(w, h, -s, 0, w, h); else C.clearViewOffset(); C.updateProjectionMatrix(); C.updateMatrixWorld();
    if (this.fade) this.fade.style.opacity = L.length < 2 ? 0 : ss(cl(1 - Math.min(this.n ? this.t : 9, q[0] - this.t) / 0.7)).toFixed(2);   /* the first picture is the one of the loading screen: no black between them */
    if (g.sky) g.sky.position.copy(C.position); if (g.farCity && ((this.fc = (this.fc || 0) + 1) & 15) === 0) g.farCity.update(C.position.x, C.position.z, 2600); if (g.waste && (this.fc & 31) === 1) g.waste.show(C.position, g.scene.fog.far + 200);
    for (const e of this.cast) { const m = e.menu, d = C.position.distanceTo(e.pos); if ((m.l = (m.l || 0) - dt) <= 0) { m.l = 0.5; e.applyLod(d); if (e.plate) e.plate.visible = false; } e.offView = false; e.poseN = 1; e.mixer.update(dt); if (d < 20) grip(e); if (m.low) lowGun(e, m.low * 1.9);   /* the barrel points at the ground */
      const T = (this.age = (this.age || 0) + dt / Math.max(1, this.cast.length)); if (e.bones.head) { e.bones.head.rotation.y += 0.2 * Math.sin(T * 0.45 + m.ph); e.bones.head.rotation.x += 0.05 * Math.sin(T * 0.31 + m.ph * 2); } if (e.faceMesh || e.side !== 'rok') faceTick(e, dt, false, T + m.ph); }
    if (S.update) S.update(g, this, dt);
  }
}
