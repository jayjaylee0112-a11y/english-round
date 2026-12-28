// Poses for people in films: gun held low while they talk, both hands still on it
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const Lb = a => a.lbones = a.lbones || ['LeftArm', 'LeftForeArm', 'LeftHand'].map(n => a.root.getObjectByName('mixamorig' + n));
const turnW = (o, q) => { const W = o.parent.getWorldQuaternion(new THREE.Quaternion()); o.quaternion.premultiply(W.clone().invert().multiply(q).multiply(W)); o.updateMatrixWorld(true); };
export function ikLeft(a, P, Q) {
  const [U, E, H] = Lb(a), wp = o => o.getWorldPosition(V()), s = wp(U), e = wp(E), h = wp(H), l1 = s.distanceTo(e), l2 = e.distanceTo(h), d = Math.min(s.distanceTo(P), (l1 + l2) * 0.995), dir = P.clone().sub(s).normalize();
  const pole = e.clone().sub(s); pole.addScaledVector(dir, -pole.dot(dir)); if (pole.lengthSq() < 1e-6) pole.set(0, -1, 0); pole.normalize(); const c = cl((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), E2 = s.clone().addScaledVector(dir, l1 * c).addScaledVector(pole, l1 * Math.sqrt(1 - c * c));
  turnW(U, new THREE.Quaternion().setFromUnitVectors(e.clone().sub(s).normalize(), E2.clone().sub(s).normalize())); const e3 = wp(E), h3 = wp(H); turnW(E, new THREE.Quaternion().setFromUnitVectors(h3.sub(e3).normalize(), s.clone().addScaledVector(dir, d).sub(e3).normalize()));
  H.quaternion.copy(H.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(Q)); H.updateMatrixWorld(true);
}

// call after mixer.update(): k = 0 aiming .. 1 gun down
export function lowGun(a, k = 1) {
  if (k <= 0.01) return; a.root.updateMatrixWorld(true); const HL = Lb(a)[2], gr = a.rifle, onG = gr && gr.visible, q = () => new THREE.Quaternion(), rP = onG && gr.worldToLocal(HL.getWorldPosition(V())), rQ = onG && gr.getWorldQuaternion(q()).invert().multiply(HL.getWorldQuaternion(q()));
  const R = q().setFromAxisAngle(V(Math.cos(a.yaw), 0, -Math.sin(a.yaw)), 0.62 * k), W = q(); for (const n of ['mixamorigLeftArm', 'mixamorigRightArm']) { const o = a.root.getObjectByName(n); o.parent.getWorldQuaternion(W); o.quaternion.premultiply(W.clone().invert().multiply(R).multiply(W)); }
  if (onG) { a.root.updateMatrixWorld(true); ikLeft(a, gr.localToWorld(rP), gr.getWorldQuaternion(q()).multiply(rQ)); }
}
