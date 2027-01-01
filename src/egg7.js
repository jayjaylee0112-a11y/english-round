// The secret of 809: behind the emergency door on the roof, down the stairs, in the flat on the tenth floor. An American SWAT man gets up,
// fires a confetti pistol at the ceiling, dances, and is gone; he waits, still dancing, in front of the door on the roof. Everybody sees his own one.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { softRamp, gunModel } from './assets.js';
import { sfx } from './audio.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export class Egg7 {
  constructor(g, home) { this.g = g; this.h = home; this.stage = 'wait'; this.t = 0; this.bits = null; }
  reset() { this.stage = 'wait'; this.t = 0; if (this.man) { this.man.visible = false; this.gun.visible = false; } if (this.bits) this.bits.visible = false; }
  load() {   // only when somebody comes near: nobody else has to fetch the file
    if (this.loading) return; this.loading = true; new GLTFLoader().load('assets/swat.glb', f => {
      const m = this.man = f.scene; m.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(m); m.traverse(o => { if (o.isMesh) { o.frustumCulled = false; const conv = x => { const n = new THREE.MeshToonMaterial({ map: x.map, gradientMap: softRamp, emissive: 0x24282c }); n.color.setScalar(2.1); /* his real clothes are nearly black */ return n; }; o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material); } });
      const H = b.max.y - b.min.y; if (H > 0 && H < 20) m.scale.multiplyScalar(1.82 / H); else m.scale.multiplyScalar(1.82 / Math.max(1, H)); m.updateMatrixWorld(true);
      for (const c of f.animations) for (const t of c.tracks) if (/Hips\.position$/.test(t.name)) for (let i = 0; i < t.values.length; i += 3) { t.values[i] = t.values[0]; t.values[i + 2] = t.values[2]; }
      this.mix = new THREE.AnimationMixer(m); this.act = {}; for (const c of f.animations) this.act[c.name] = this.mix.clipAction(c); this.act.stand.setLoop(THREE.LoopOnce); this.act.stand.clampWhenFinished = true;
      this.bone = n => m.getObjectByName('mixamorig' + n) || m.getObjectByName('mixamorig:' + n); this.gun = gunModel(this.g.assets, 'magnum'); this.gun.scale.setScalar(0.011); this.gun.visible = m.visible = false; this.g.scene.add(m, this.gun);
    }, undefined, () => { this.loading = false; });
  }
  play(n, fade = 0.3) { for (const k in this.act) if (k !== n) this.act[k].fadeOut(fade); this.act[n].reset().fadeIn(fade).play(); }
  put(p, look) { this.man.position.copy(p); this.man.rotation.y = Math.atan2(look.x - p.x, look.z - p.z); this.man.visible = true; }
  // turn a bone so that the next one lies in this direction
  aim(bone, next, dir, k) { const a = this.bone(bone), b = this.bone(next); if (!a || !b) return; a.updateWorldMatrix(true, true); const p = a.getWorldPosition(V()), d = b.getWorldPosition(V()).sub(p).normalize(), q = new THREE.Quaternion().setFromUnitVectors(d, d.clone().lerp(dir, k).normalize()), w = a.parent.getWorldQuaternion(new THREE.Quaternion()); a.quaternion.premultiply(w.clone().invert().multiply(q).multiply(w)); a.updateWorldMatrix(false, true); }
  confetti(at) {
    const n = 140, P = new Float32Array(n * 3), C = new Float32Array(n * 3), c = new THREE.Color(); this.vel = []; for (let i = 0; i < n; i++) { at.toArray(P, i * 3); c.setHSL(Math.random(), 0.9, 0.6).toArray(C, i * 3); const a = Math.random() * 6.28, s = 0.6 + Math.random() * 2.2; this.vel.push(Math.cos(a) * s, 0.4 + Math.random() * 1.6, Math.sin(a) * s); }
    if (!this.bits) { this.bits = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 0.09, vertexColors: true })); this.bits.frustumCulled = false; this.g.scene.add(this.bits); } const G = this.bits.geometry; G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('color', new THREE.BufferAttribute(C, 3)); this.bits.visible = true; this.bitT = 0; this.floor = this.man.position.y + 0.03;
  }
  update(dt) {
    const g = this.g, p = g.player, h = this.h, near = p.alive && Math.hypot(p.pos.x - h.stage.x, p.pos.z - h.stage.z) < 45 && p.pos.y > h.y - 6; if (near) this.load(); if (!this.man) return;
    if (this.bits && this.bits.visible) { this.bitT += dt; const A = this.bits.geometry.attributes.position; for (let i = 0; i < A.count; i++) { const j = i * 3; if (A.getY(i) <= this.floor) continue; this.vel[j + 1] = Math.max(-0.9, this.vel[j + 1] - 3 * dt); this.vel[j] *= 1 - dt; this.vel[j + 2] *= 1 - dt; A.setXYZ(i, A.getX(i) + this.vel[j] * dt, Math.max(this.floor, A.getY(i) + this.vel[j + 1] * dt), A.getZ(i) + this.vel[j + 2] * dt); } A.needsUpdate = true; if (this.bitT > 9) this.bits.visible = false; }
    if (this.stage === 'wait') { if (!h.inside(p.pos)) return; this.stage = 'up'; this.t = 0; this.put(h.stage, p.pos); this.mix.stopAllAction(); this.play('stand', 0); g.hud.toast('…누가 있다!'); }
    if (this.stage !== 'gone' && !near) { this.man.visible = this.gun.visible = false; return; } this.t += dt; this.man.visible = this.stage !== 'gone';
    this.mix.update(dt);
    if (this.stage === 'up' && this.t > this.act.stand.getClip().duration + 0.2) { this.stage = 'draw'; this.t = 0; g.hud.banner('미군 SWAT', '"Training is over. Let’s dance!" · 훈련 끝! 춤추자!'); sfx.click(); }
    if (this.stage === 'draw') { // the arm goes up, the pistol points at the ceiling, never at anybody
      const k = Math.min(1, this.t / 0.7), up = V(0, 1, 0).applyAxisAngle(V(1, 0, 0), 0.12); this.aim('RightArm', 'RightForeArm', up, k); this.aim('RightForeArm', 'RightHand', up, k); this.hold();
      if (this.t > 1.2 && !this.shot) { this.shot = true; const m = this.bone('RightHand').getWorldPosition(V()).add(V(0, 0.3, 0)); sfx.pistol(); g.fx.muzzle(m, 1); this.confetti(m); } if (this.t > 2) { this.shot = false; this.stage = 'dance'; this.t = 0; g.feats.give('secret'); this.gun.visible = false; this.play('dance'); } }
    if (this.stage === 'dance' && this.t > 10.1) { this.confetti(this.man.position.clone().add(V(0, 1.2, 0))); this.man.visible = false; this.stage = 'gone'; this.t = 0; g.hud.toast('사라졌다…! 옥상 비상문 앞에 가 보자'); sfx.objective(); }
    if (this.stage === 'gone' && this.t > 1.5) { this.stage = 'roof'; this.put(h.front, V(h.front.x + Math.sin(h.yaw) * 5, 0, h.front.z + Math.cos(h.yaw) * 5)); this.play('dance', 0); }
  }
  hold() { const H = this.bone('RightHand'), F = this.bone('RightForeArm'); if (!H) return; const a = H.getWorldPosition(V()), d = a.clone().sub(F.getWorldPosition(V())).normalize(); this.gun.visible = true; this.gun.position.copy(a).addScaledVector(d, 0.08); this.gun.up.set(Math.sin(this.man.rotation.y), 0, Math.cos(this.man.rotation.y)); this.gun.lookAt(this.gun.position.clone().add(d)); }
}
