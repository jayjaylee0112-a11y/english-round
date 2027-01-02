// First-person player: movement, collision, weapon (M4 viewmodel using the soldier's own arms), aim assist.
import { zipAt, zipLen } from './ropeway.js';
import { wet } from './world6.js';
import { ZIPS4, HANG } from './route4.js';
import { mgBurst, CLEARANCE } from './vehicles.js';
import * as THREE from 'three';
import { Soldier, pruneBones } from './enemy.js';
import { armGeo, grip } from './heroes.js';
import { toonRamp, gunModel, toon } from './assets.js';
import { paintedRpg } from './paint.js';
import { collideCircle, rayWorld, heightAt, groundAt, rectPoly, insideSolid } from './world.js';
import { sfx, setWind, setEngine } from './audio.js';
import { ceramicInHand, PLATE, WORN, CARRY, FIT } from './ceramic.js';

const V = () => new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

function segDist(p, a, b) { // distance from point p to segment ab
  const ab = b.clone().sub(a), t = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / ab.lengthSq()));
  return p.distanceTo(a.clone().addScaledVector(ab, t));
}
// ray vs sphere -> t or -1
function raySphere(o, d, c, r) { const oc = o.clone().sub(c); const b = oc.dot(d), cc = oc.lengthSq() - r * r, h = b * b - cc; if (h < 0) return -1; const t = -b - Math.sqrt(h); return t > 0 ? t : -1; }
function rayCapsule(o, d, a, b, r) { // sample-based (cheap & good enough)
  let best = -1;
  for (let i = 0; i <= 6; i++) { const c = a.clone().lerp(b, i / 6); const t = raySphere(o, d, c, r); if (t > 0 && (best < 0 || t < best)) best = t; }
  return best;
}

// two-bone IK (root -> mid -> end), world-space target; keeps the current bend plane
const _q = () => new THREE.Quaternion();
function solveIK(root, mid, end, target) {
  const a = root.getWorldPosition(V()), b = mid.getWorldPosition(V()), c = end.getWorldPosition(V());
  const lab = a.distanceTo(b), lcb = b.distanceTo(c), lat = Math.max(0.01, Math.min(a.distanceTo(target), lab + lcb - 0.002));
  const cl = x => Math.max(-1, Math.min(1, x));
  const ac = c.clone().sub(a).normalize(), ab = b.clone().sub(a).normalize(), ba = a.clone().sub(b).normalize(), bc = c.clone().sub(b).normalize(), at = target.clone().sub(a).normalize();
  const ac_ab0 = Math.acos(cl(ac.dot(ab))), ba_bc0 = Math.acos(cl(ba.dot(bc))), ac_at0 = Math.acos(cl(ac.dot(at)));
  const ac_ab1 = Math.acos(cl((lcb * lcb - lab * lab - lat * lat) / (-2 * lab * lat))), ba_bc1 = Math.acos(cl((lat * lat - lab * lab - lcb * lcb) / (-2 * lab * lcb)));
  const ax0 = V().crossVectors(ac, ab); if (ax0.lengthSq() < 1e-10) ax0.set(1, 0, 0); ax0.normalize();
  const ax1 = V().crossVectors(ac, at); const has1 = ax1.lengthSq() > 1e-10; ax1.normalize();
  const agr = root.getWorldQuaternion(_q()), bgr = mid.getWorldQuaternion(_q());
  const loc = (gr, r) => gr.clone().invert().multiply(r).multiply(gr);
  root.quaternion.multiply(loc(agr, _q().setFromAxisAngle(ax0, ac_ab1 - ac_ab0)));
  mid.quaternion.multiply(loc(bgr, _q().setFromAxisAngle(ax0, ba_bc1 - ba_bc0)));
  if (has1) root.quaternion.multiply(loc(agr, _q().setFromAxisAngle(ax1, ac_at0)));
  root.updateMatrixWorld(true);
}
function setWorldQuat(bone, q) { const pq = bone.parent.getWorldQuaternion(_q()); bone.quaternion.copy(pq.invert().multiply(q)); bone.updateMatrixWorld(true); }

export const WEAPONS = {
  m4: { kg: 3.4, name: 'M4A1', short: 'M4', mag: 30, rof: 0.08, dmg: 34, hip: 1.6, adsS: 0.35, recoil: 0.009, reload: 2.4, maxRes: 240 },
  // AK-Ø: NK's secret rifle — looks like an AK-47 but lighter, faster to reload and fire; B toggles a scope for sniping
  ak: { kg: 3.5, name: 'AK-Ø', short: 'AK-Ø', mag: 35, rof: 0.075, dmg: 42, hip: 1.7, adsS: 0.4, recoil: 0.011, reload: 1.9, maxRes: 245, scopeable: true },
  akS: { kg: 4.1, name: 'AK-Ø (조준경)', short: 'AK-Ø', mag: 35, rof: 0.16, dmg: 62, head: 120, hip: 2.4, adsS: 0.04, recoil: 0.02, reload: 1.9, maxRes: 245, scope: true, scopeable: true },
  ar15: { kg: 3.3, name: 'AR-15', short: 'AR', mag: 30, rof: 0.085, dmg: 39, hip: 1.4, adsS: 0.28, recoil: 0.0075, reload: 2.2, maxRes: 240 },   // rare, a little stronger than the M4
  // AR-INF: the best rifle of the game and the hardest to find. Steadier, faster to reload and harder hitting than AR-15 and AK-Ø, forty rounds
  arinf: { kg: 3.6, name: 'AR-INF', short: 'INF', mag: 40, rof: 0.07, dmg: 46, hip: 1.1, adsS: 0.18, recoil: 0.0055, reload: 1.7, maxRes: 240 },
  m249: { kg: 7.6, name: 'M249', short: 'M249', mag: 100, rof: 0.07, dmg: 40, hip: 2.6, adsS: 0.8, recoil: 0.008, reload: 4.5, maxRes: 300, veh: 1 },
  ci789: { kg: 7.8, name: 'Ci-789', short: 'Ci-789', mag: 150, rof: 0.065, dmg: 40, hip: 2.2, adsS: 0.7, recoil: 0.007, reload: 4.0, maxRes: 450, veh: 1 },   // NK MG: more rounds, lighter, tough
  k13: { kg: 10.4, name: 'K-13 기관총', short: 'K-13', mag: 100, rof: 0.085, dmg: 52, hip: 2.9, adsS: 0.85, recoil: 0.011, reload: 5.0, maxRes: 300, veh: 1.3 },   // ROK MG: clunkier, hits harder
  amr: { kg: 12.9, name: '대물 저격총', short: '저격', mag: 5, rof: 1.1, dmg: 150, head: 200, hip: 5, adsS: 0.03, recoil: 0.045, reload: 3.6, maxRes: 30, semi: true, scope: true, veh: 10 },
  magnum: { kg: 1.3, name: '.357 매그넘', short: '357', mag: 6, rof: 0.32, dmg: 60, hip: 1.2, adsS: 0.3, recoil: 0.03, reload: 2.8, maxRes: 48, semi: true },
  rpg: { kg: 7.0, name: 'RPG-7', short: 'RPG', mag: 1, maxRes: 6 },
};
// survival map: everybody else is a foe, also the other players; the walls do not care who you are
export const foesOf = g => g.mission.br ? g.mission.foes() : g.enemies;
export const foeCar = (g, v) => v.team === 'enemy' || (g.mission.br && v !== g.player.inVehicle);
const GUN_KINDS = ['m4', 'ak', 'ar15', 'arinf', 'm249', 'ci789', 'k13', 'amr', 'magnum'];

const HOLD = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1)));
export class Player {
  constructor(game, template, clips, camera) {
    this.game = game; this.cam = camera;
    this.pos = new THREE.Vector3(0, 0, 38); this.y = 0; this.vy = 0; this.yaw = 0; this.pitch = 0;
    this.crouch = false; this.crouchK = 0; this.proneK = 0; this.shields = 3; this.sprint = false; this.ads = false; this.adsK = 0;
    this.armor = 0; this.spare = 0; this.fitT = 0; this.hp = 100; this.alive = true; this.regenT = 0; this.speed2d = 0; this.inCoverTime = 0;
    this.mag = 30; this.reserve = 150; this.reloading = 0; this.fireCd = 0; this.grenades = 2; this.grenadeCd = 0;
    this.shots = 0; this.hits = 0; this.heads = 0; this.kills = 0;
    this.weapon = 'm4'; this.wdef = WEAPONS.m4; this.rpgLoaded = 0; this.rpgAmmo = 0; this.rpgReload = 0; this.switchT = 0;
    this.inv = new Array(8).fill(null); this.cur = 0; this.lastCur = 0; this.nearDrop = null;
    this.recoil = 0; this.kick = 0; this.bobT = 0; this.spreadK = 0; this.vel = V();
    // viewmodel = the soldier itself (head + legs hidden)
    this.vm = new Soldier(template, clips);
    const hide = n => { const b = this.vm.model.getObjectByName('mixamorig' + n); if (b) b.scale.setScalar(0.0001); };
    ['Head', 'LeftUpLeg', 'RightUpLeg'].forEach(hide);
    this.vm.model.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; if (/Lens_cover/i.test(o.name)) o.visible = false; } });
    { const F = Soldier.fineGeo, L = []; this.vm.model.traverse(o => { if (o.isSkinnedMesh) L.push(o); }); if (F && F.length === L.length) L.forEach((o, i) => { const g = armGeo(F[i], o.skeleton.bones); if (g.index.count) o.geometry = g; else o.visible = false; }); }
    this.vmScene = new THREE.Scene(); this.vmRoot = new THREE.Group(); this.vmScene.add(this.vmRoot); this.vmRoot.add(this.vm.root);
    this.vmScene.add(new THREE.HemisphereLight(0xe6eeff, 0x5a5040, 1.6));
    const dl = new THREE.DirectionalLight(0xfff1dc, 2.2); dl.position.set(0.5, 1, 0.3); this.vmScene.add(dl);
    this.vm.play('Idle', { fade: 0 });
    this.calibrateViewmodel();
    // alternate gun models inside the hand-held rifle group (grip at origin, barrel +Z)
    this.vmGuns = { m4: this.vm.rifle.children[0] }; this.vmGunData = { m4: { ...this.vm.rifle.userData } };
    for (const k of GUN_KINDS) if (k !== 'm4') { const gm = gunModel(game.assets, k); const inner = gm.children[0]; inner.visible = false; this.vm.rifle.add(inner); this.vmGuns[k] = inner; this.vmGunData[k] = { ...gm.userData }; }
    pruneBones(this.vm.root);
    // muzzle flash sprite in the viewmodel scene
    const fc = document.createElement('canvas'); fc.width = fc.height = 64; const g = fc.getContext('2d'); g.translate(32, 32);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 30); gr.addColorStop(0, 'rgba(255,255,220,1)'); gr.addColorStop(0.3, 'rgba(255,190,80,0.9)'); gr.addColorStop(1, 'rgba(255,120,20,0)');
    g.fillStyle = gr; g.fillRect(-32, -32, 64, 64);
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(fc), blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true }));
    this.flash.scale.setScalar(0.22); this.flash.visible = false; this.vmScene.add(this.flash); this.flashT = 0;
    // RPG-7 viewmodel (procedural): tube along -Z
    const tm = (c) => new THREE.MeshToonMaterial({ color: c, gradientMap: toonRamp });
    const olive = tm(0x4b5236), wood = tm(0x5e3a1e), metal = tm(0x2b2c2e), war = tm(0x5b6b3a);
    const R = this.rpg = new THREE.Group(); const add = (geo, mat, x, y, z, rx = Math.PI / 2) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; R.add(m); return m; };
    { const src = game.assets.rpgScene; const body = new THREE.Group(); const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp }); let done = false;
      src.traverse(o => { if (o.isMesh && !done) { done = true; const c = new THREE.Mesh(paintedRpg(game.assets), m); o.updateWorldMatrix(true, false); c.applyMatrix4(o.matrixWorld); body.add(c); } });
      body.rotation.y = Math.PI / 2; body.position.set(0, -0.02, 0.05); R.add(body); } // model +X (front) -> camera -Z
    this.rpgWarhead = new THREE.Group(); R.add(this.rpgWarhead);
    const wh1 = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.05, 0.22, 12), war); wh1.rotation.x = Math.PI / 2; wh1.position.z = -0.53; this.rpgWarhead.add(wh1);
    const wh2 = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.2, 12), war); wh2.rotation.x = -Math.PI / 2; wh2.position.z = -0.74; this.rpgWarhead.add(wh2);
    R.visible = false; this.vmScene.add(R);
    // revolver held in both hands (arms are bent onto it with IK)
    this.pistol = new THREE.Group(); const pm = gunModel(game.assets, 'magnum'); pm.scale.setScalar(0.01); pm.rotation.y = Math.PI; this.pistol.add(pm); this.pistolGun = pm;
    this.pistol.visible = false; this.vmScene.add(this.pistol); this.insertG = ceramicInHand(); this.insertG.visible = false; this.vmScene.add(this.insertG);
    const bn = n => this.vm.model.getObjectByName('mixamorig' + n);
    this.armR = [bn('RightArm'), bn('RightForeArm'), bn('RightHand')]; this.armL = [bn('LeftArm'), bn('LeftForeArm'), bn('LeftHand')];
  }
  // V: plant a ballistic shield in front of you; crouch (C) behind it and bullets can't reach you. 3 per resupply.
  deployShield() {
    const g = this.game; if (this.inVehicle || !this.alive) return;
    if (this.shields <= 0) { g.hud.toast('방패가 없어요 — 탄약 보급을 받으면 3개 충전'); return; }
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw); // closer if a wall is right in front; never inside it
    let t = rayWorld(g.colliders, V().set(this.pos.x, this.y + 0.6, this.pos.z), V().set(fx, 0, fz), 1.6); const d = t < 0 ? 1.3 : Math.min(1.3, t - 0.15);
    if (d < 0.6) { g.hud.toast('여기에는 방패를 세울 자리가 없어요'); return; }
    const x = this.pos.x + fx * d, z = this.pos.z + fz * d, y = groundAt(x, z, this.y + 0.5);
    g.addShield({ x, y, z, w: this.yaw }, 'me'); if (g.mp) g.mp.sendShield({ x, y, z, w: this.yaw });
    this.shields--; sfx.pickup(); g.hud.toast(`방패 설치! C로 앉으면 총알을 막아요 (남은 방패 ${this.shields})`);
  }
  // ---------- ceramic inserts (Q): three in the vest, up to five more in the bag. They take the bullets before you do ----------
  takeInsert(n) { const had = this.spare; this.spare = Math.min(CARRY, had + n); return this.spare > had; }
  // back at a checkpoint: two inserts in the vest and three in the bag
  rearm() { this.armor = Math.max(this.armor, PLATE * 2); this.spare = Math.max(this.spare, 3); this.fitT = 0; }
  fitStep(dt, inp) {
    const g = this.game, full = this.armor >= PLATE * WORN;
    if (this.fitT > 0) { if (inp.firePressed || inp.grenade || inp.slot >= 0 || inp.cycle || inp.drop) { this.fitT = 0; this.fitWait = 0.25; return; }   /* whoever has to shoot, shoots: the insert stays in the bag */
      const was = this.fitT; this.fitT -= dt; if (was > FIT * 0.3 && this.fitT <= FIT * 0.3) { this.spare--; this.armor = Math.min(PLATE * WORN, this.armor + PLATE); sfx.insert(); g.hud.armorUp(); } if (this.fitT <= 0) { this.fitT = 0; this.fitWait = inp.plate ? 0.05 : 0; } return; }
    this.fitWait = Math.max(0, (this.fitWait || 0) - dt); const press = inp.plateP ?? (inp.plate && !this.fitHeld); this.fitHeld = inp.plate; if (!inp.plate && !press || this.fitWait > 0 || this.switchT > 0) return;
    if (full || this.spare <= 0) { if (press) g.hud.toast(full ? '세라믹 인서트가 가득 찼어요' : '세라믹 인서트가 없어요 — 쓰러진 적이나 탄약 상자에서 챙겨요'); return; }
    this.fitT = FIT; if (this.reloading) { this.reloading = 0; this.vm.play('Idle', { fade: 0.1 }); } sfx.click();
  }
  // ---------- how fast you can go: wounds and the guns you carry ----------
  get kg() { let s = 0; for (const w of this.inv) if (w) s += WEAPONS[w.type].kg || 3; return s; }
  get hurtPace() { return this.hp >= 75 ? 1 : 1 - 0.3 * (75 - Math.max(0, this.hp)) / 75; }   // from 75 health down, at most 30 % slower
  get loadPace() { return 1 - Math.min(0.3, Math.max(0, this.kg - 6) * 0.0115); }   // a rifle and a pistol are free, every kilogram more costs about 1 %
  get pace() { return this.hurtPace * this.loadPace; }
  get hasRPG() { return this.inv.some(w => w && w.type === 'rpg'); }
  resetInventory() { this.shields = 3; this.fitT = 0; const br = this.game.map === 7; this.armor = br ? 0 : PLATE * 2; this.spare = br ? 2 : 3; this.zip = null; this.climb = null; this.nearUse = null; this.aboard = null; this.akScope = false; this.proneK = 0; this.inv = new Array(8).fill(null); this.inv[0] = this.game.map === 5 ? { type: 'm4', mag: 30, reserve: 150 } : this.game.map >= 3 ? { type: 'magnum', mag: 6, reserve: 24 } : { type: 'm4', mag: 30, reserve: 150 }; if (this.game.map >= 3) this.grenades = 0; this.cur = 0; this.lastCur = 0; this.loadCur(); }
  saveCur() { const w = this.inv[this.cur]; if (!w) return; if (w.type === 'rpg') { w.mag = this.rpgLoaded; w.reserve = this.rpgAmmo; } else { w.mag = this.mag; w.reserve = this.reserve; } }
  loadCur() {
    const w = this.inv[this.cur]; this.weapon = w ? w.type : 'none'; this.wdef = (this.weapon === 'ak' && this.akScope ? WEAPONS.akS : WEAPONS[this.weapon]) || WEAPONS.m4;
    if (!w) return;
    if (w.type === 'rpg') { this.rpgLoaded = w.mag; this.rpgAmmo = w.reserve; }
    else {
      this.mag = w.mag; this.reserve = w.reserve;
      for (const [k, g] of Object.entries(this.vmGuns || {})) g.visible = k === w.type;
      if (this.vmGunData) Object.assign(this.vm.rifle.userData, this.vmGunData[w.type]);
      const s = this.vm.rifle.userData.sight || [15.5, 9.5]; this.sightLocal = new THREE.Vector3(0, s[0], s[1]);
    }
  }
  equip(i) {
    if (i === this.cur || i < 0 || i > 7 || !this.inv[i]) return;
    this.saveCur(); this.lastCur = this.cur; this.cur = i; this.reloading = 0; this.rpgReload = 0; this.loadCur();
    this.switchT = 0.45; this.vm.play('Idle', { fade: 0.1 }); sfx.click();
  }
  addItem(item, equipIt = false) {
    let i = this.inv.findIndex(w => !w); if (i < 0) return -1;
    this.inv[i] = item; if (equipIt || !this.inv[this.cur]) { if (!this.inv[this.cur]) { this.cur = i; this.loadCur(); this.switchT = 0.45; } else this.equip(i); }
    return i;
  }
  dropCurrent() {
    const w = this.inv[this.cur]; if (!w) return; if (this.inv.filter(Boolean).length <= 1) { this.game.hud.toast('마지막 무기는 버릴 수 없어요'); return; }
    this.saveCur(); this.inv[this.cur] = null; const f = this.forward(); f.y = 0; f.normalize();
    { const at = this.pos.clone().addScaledVector(f, 1.2); if (this.game.mission) { const t = rayWorld(this.game.colliders, V().set(this.pos.x, this.y + 0.5, this.pos.z), f, 1.3); if (t >= 0) at.copy(this.pos).addScaledVector(f, Math.max(0, t - 0.3)); this.game.mission.spawnDrop({ ...w, used: true, atY: groundAt(at.x, at.z, this.y + 0.3) }, at); } }
    const next = this.inv.findIndex(Boolean); this.cur = next; this.reloading = 0; this.rpgReload = 0; this.loadCur(); this.switchT = 0.45;
  }
  calibrateViewmodel() {
    // place the soldier so its rifle points straight down the camera's -Z with the sight under the eye
    const m = this.vm.model; this.vm.mixer.setTime(0); this.vm.root.updateMatrixWorld(true);
    const rifle = this.vm.rifle; const u = rifle.userData;
    const rq = rifle.getWorldQuaternion(new THREE.Quaternion());
    // rifle local axes: +Z barrel, +Y up -> camera: -Z forward, +Y up
    const want = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1)));
    const q = want.multiply(rq.invert());
    this.vm.root.quaternion.copy(q); this.vm.root.updateMatrixWorld(true);
    this.sightLocal = new THREE.Vector3(0, u.h + 7.3, 9.5);
    this.baseQ = q.clone();
  }
  eye(out = V()) { return out.set(this.pos.x, this.y + 1.62 - this.crouchK * 0.6 - this.proneK * 0.66, this.pos.z); }
  chest(out = V()) { if (this.inVehicle) return this.inVehicle.turretTop(out).add(V().set(0, 0.35, 0)); return out.set(this.pos.x, this.y + 1.25 - this.crouchK * 0.45 - this.proneK * 0.5, this.pos.z); }
  forward(out = V()) { return out.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch)); }
  rightVec(out = V()) { return out.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); }

  damage(n, fromPos, game, bare) {   // bare: a fall, which no insert can help against
    if (!this.alive) return;
    if (this.aboard && this.aboard.kind === 'heli') return;
    if (this.inVehicle) { this.inVehicle.damage(n * 0.2, game); return; }
    if (this.inJet && this.inJet.isHeli && !this.inJet.dead) { this.inJet.hit(n * 0.35, fromPos); return; }
    if (game.map >= 3) { if (this.protectT > 0) return; n *= game.intro && game.intro.active && !game.intro.base ? 0.12 : (game.mission.playerDmg ?? 0.45) * (game.lvDmg || 1) * (this.zip || this.aboard ? 0.4 : 1); } // easier on the long map; spawn protection after respawn
    if (!bare && this.armor > 0 && n < 5000) { const was = Math.ceil(this.armor / PLATE), k = Math.min(this.armor, n); this.armor -= k; n -= k; const broke = Math.ceil(this.armor / PLATE) < was; sfx.plate(broke); game.hud.armorHit(broke); if (n < 0.05) { this.regenT = Math.max(this.regenT, 2); game.hud.damageFrom(fromPos, 0.14); return; } }
    this.hp -= n; this.regenT = 4; sfx.hurt(); game.hud.damageFrom(fromPos);
    if (this.hp <= 0) { this.hp = 0; this.alive = false; this.climb = null; if (this.zip) { this.zip = null; setWind(0); } this.aboard = null; game.onPlayerDeath(); }
  }

  // tank next to / above us: 0 none, 1 beside it, 2 under the hull
  tankOver() {
    let r = 0; for (const v of this.game.vehicles || []) { if (!v.box.parts || !v.active) continue; const dx = this.pos.x - v.pos.x, dz = this.pos.z - v.pos.z; if (dx * dx + dz * dz > 49) continue;
      const c = Math.cos(v.yaw), s = Math.sin(v.yaw), lx = dx * c - dz * s - v.centerOff.x, lz = dx * s + dz * c - v.centerOff.z;
      if (Math.abs(lx) < v.half.x && Math.abs(lz) < v.half.z + 0.36) return 2; if (Math.abs(lx) < v.half.x - 0.5 && Math.abs(lz) < v.half.z + 1.1) r = 1; }
    return r;
  }

  // ---- aim assist: find the enemy closest to the crosshair inside a cone ----
  assistTarget(maxDeg) {
    const e = this.eye(), f = this.forward(), far2 = Math.min(4900, (this.game.seeM || 70) ** 2); const max = maxDeg * Math.PI / 180, cand = [];
    for (const en of foesOf(this.game)) {
      if (en.dead || en.sleep) continue; const dx = en.pos.x - e.x, dy = en.pos.y + 1.1 - e.y, dz = en.pos.z - e.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > far2) continue;
      const d = Math.sqrt(d2), a = Math.acos(Math.max(-1, Math.min(1, (dx * f.x + dy * f.y + dz * f.z) / d))); if (a < max + Math.atan(0.9 / d)) cand.push({ en, a, d });
    }
    cand.sort((x, y) => x.a - y.a);
    for (const c of cand.slice(0, 4)) { c.c = c.en.chest(V()); const to = c.c.clone().sub(e); c.d = to.length(); c.a = Math.acos(Math.max(-1, Math.min(1, to.dot(f) / c.d))); if (c.a < max + Math.atan(0.5 / c.d) && this.game.los(e, c.c)) return c; }
    return null;
  }

  // on the hovercraft or in the helicopter (Incheon): the mission moves you, your hands stay free
  rideMove(dt, inp) {
    const g = this.game; this.crouch = inp.crouch; this.crouchK += ((this.crouch ? 1 : 0) - this.crouchK) * Math.min(1, dt * 10); this.proneK = 0; this.sprint = false; this.ads = inp.ads && !this.reloading; this.adsK += ((this.ads ? 1 : 0) - this.adsK) * Math.min(1, dt * 12);
    this.vel.set(0, 0, 0); this.vy = 0; this.airborne = false; this.underground = false; this.speed2d = 0; g.mission.ridePos(this, this.aboard, inp, dt);
  }
  // riding a cable car (Seoul) or a zip line (map 7): hands-free, so aiming and shooting still work
  zipMove(dt, inp) {
    if (this.zip.a) { this.crouch = false; this.crouchK *= 0.8; this.proneK = 0; this.sprint = false; this.ads = inp.ads && !this.reloading; this.adsK += ((this.ads ? 1 : 0) - this.adsK) * Math.min(1, dt * 12); this.game.mission.zipRide(this, dt); return; }
    const z = this.zip, g = this.game; this.crouch = false; this.crouchK *= 0.8; this.proneK = 0; this.sprint = false; this.ads = inp.ads && !this.reloading; this.adsK += ((this.ads ? 1 : 0) - this.adsK) * Math.min(1, dt * 12);
    z.lift = Math.min(1, z.lift + dt * 1.4); if (z.lift >= 1) { const Z = ZIPS4[z.k], L = zipLen(z.k), left = (1 - z.t) * L; z.v = left < 60 ? Math.min(z.v, Math.max(1.6 + left * 0.36, z.v - dt * 14)) : Math.min(Z.max, z.v + dt * (z.t * L < 9 ? 2.6 : 7)); z.t += z.v * dt / L; }
    const c = zipAt(z.k, Math.min(1, z.t)), k = z.lift * z.lift * (3 - 2 * z.lift); c.y -= HANG; this.pos.set(z.x0 + (c.x - z.x0) * k, 0, z.z0 + (c.z - z.z0) * k); if (z.t > 0) this.pos.set(c.x, 0, c.z); this.y = z.y0 + (c.y - z.y0) * k; this.pos.y = this.y;
    { const L = zipLen(z.k), A = zipAt(z.k, z.t - 14 / L), B = zipAt(z.k, z.t + 14 / L), h = Math.atan2(-(B.x - A.x), -(B.z - A.z)); if (z.h !== undefined) this.yaw += Math.atan2(Math.sin(h - z.h), Math.cos(h - z.h)); z.h = h; if (z.t > 0) g.details.rope.set(z.k, Math.min(1, z.t), z.v); }   // the view turns with the line, the mouse still aims freely
    this.vel.set(0, 0, 0); this.vy = 0; this.airborne = false; this.underground = false; this.speed2d = 0; setWind(0.16 + z.v / 160, 0.6);
    if (z.t >= 1) { this.zip = null; setWind(0); g.details.rope.set(z.k, 1, 0); this.y = this.pos.y = groundAt(this.pos.x, this.pos.z, this.y); this.protectT = Math.max(this.protectT || 0, 2.5); if (z.k) sfx.tankStart(); g.hud.banner(z.k ? '세종대로 도착' : 'N서울타워 도착', z.k ? '역을 나가면 아파트 옥상에 저격수가 있다 · Clear it floor by floor' : '승강장 옥상에 저격수가 있다 · Clear the station roof'); sfx.objective(); }
  }
  update(dt, inp) {
    const game = this.game;
    if (!this.alive) { this.cam.position.lerp(this.eye().setY(this.y + 0.4), dt * 2); return; }
    if (this.protectT > 0) this.protectT -= dt;
    if (this.inVehicle || this.inJet) { this.fitT = 0; this.insertG.visible = false; }
    if (this.inVehicle) { this.updateTank(dt, inp); return; }
    if (this.inJet) { const j = this.inJet; j.fly(dt, inp); if (this.inJet && inp.interact) this.exitJet(); return; }
    // --- look ---
    let sens = inp.lookScale;
    const at = game.settings.aimAssist ? this.assistTarget(this.ads ? 5 : 8) : null;
    if (at && (inp.turning || inp.mouseMoved)) sens *= 0.6;  // "friction" near targets
    this.yaw -= inp.dx * sens; this.pitch -= inp.dy * sens;
    if (at && game.settings.aimAssist && (inp.turning || this.speed2d > 0.5 || inp.fire)) { // gentle pull
      const e = this.eye(); const to = at.c.clone().sub(e).normalize();
      const wantYaw = Math.atan2(-to.x, -to.z), wantPitch = Math.asin(to.y);
      let dy = wantYaw - this.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
      const k = Math.min(1, dt * (inp.keyboardLook ? 4 : 2));
      this.yaw += dy * k; this.pitch += (wantPitch - this.pitch) * k;
    }
    this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch + this.recoil * dt * 0));
    // --- move ---
    if (this.aboard) this.rideMove(dt, inp); else if (this.climb) this.game.mission.climbMove(this, dt, inp); else if (this.zip) this.zipMove(dt, inp); else {
    const pipe = !!(game.mission.tight && game.mission.tight(this)), over = pipe ? 2 : this.tankOver(); this.crouch = inp.crouch || pipe || (over === 2 && this.proneK > 0.5); const prone = this.crouch && over > 0;
    this.proneK += ((prone ? 1 : 0) - this.proneK) * Math.min(1, dt * 9); this.crouchK += ((this.crouch ? 1 : 0) - this.crouchK) * Math.min(1, dt * 10);
    this.ads = inp.ads && !this.reloading && !(this.weapon === 'rpg' && this.rpgReload); this.adsK += ((this.ads ? 1 : 0) - this.adsK) * Math.min(1, dt * 12);
    this.sprint = inp.sprint && inp.mz > 0 && !this.ads && !this.crouch && !(this.fitT > 0);
    const sp = pipe ? 2.15 : prone ? 1.6 : this.crouch ? 2.3 : this.sprint ? 7.2 : this.ads ? 3 : 4.6, bst = (this.boost || 1) * this.pace * (this.fitT > 0 ? 0.8 : 1);
    const fwd = V().set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), right = this.rightVec();
    const wish = V().addScaledVector(fwd, inp.mz).addScaledVector(right, inp.mx); if (wish.lengthSq() > 1) wish.normalize();
    const floor0 = groundAt(this.pos.x, this.pos.z, this.y); const ground = this.y <= floor0 + 0.06;
    const acc = ground ? 12 : 3; this.vel.x += (wish.x * sp * bst - this.vel.x) * Math.min(1, dt * acc); this.vel.z += (wish.z * sp * bst - this.vel.z) * Math.min(1, dt * acc);
    const ox = this.pos.x, oz = this.pos.z;
    const top = this.y + (prone && this.proneK > 0.6 ? CLEARANCE - 0.38 : 1.7 - this.crouchK * 0.6), solid = () => insideSolid(game.colliders, this.pos.x, this.pos.z, this.y + 0.12, top - 0.02);
    { const n = Math.max(1, Math.ceil(Math.hypot(this.vel.x, this.vel.z) * dt / 0.15)); const wasIn = solid();   // small steps: never skip through a thin wall
      for (let k = 0; k < n; k++) { const bx = this.pos.x, bz = this.pos.z; this.pos.x += this.vel.x * dt / n; this.pos.z += this.vel.z * dt / n; collideCircle(game.colliders, this.pos, 0.38, this.y + 0.1, top);
        if (!wasIn && (solid() || Math.hypot(this.pos.x - bx, this.pos.z - bz) > 0.6)) { this.pos.x = bx; this.pos.z = bz; this.vel.x = this.vel.z = 0; break; } } }   // squeezed into or thrown over a wall: stay where you were
    if (game.map === 6 && wet(this.pos.x, this.pos.z)) { if (!wet(ox, oz)) { this.pos.x = ox; this.pos.z = oz; this.vel.x = this.vel.z = 0; } else { game.hud.toast('바다에 빠졌다 — 가장 가까운 거점으로 돌아간다'); game.mission.respawn(); return; } }   // no swimming in full gear
    let floor = groundAt(this.pos.x, this.pos.z, this.y);
    { const md = Math.hypot(this.pos.x - ox, this.pos.z - oz); if (ground && md > 1e-4) { const grade = (floor - floor0) / md; // steep uphill is slow going
      if (grade > 0.6) { const k = Math.max(0.22, 1.5 - grade * 0.85); this.pos.x = ox + (this.pos.x - ox) * k; this.pos.z = oz + (this.pos.z - oz) * k; floor = groundAt(this.pos.x, this.pos.z, this.y); } } }
    if (inp.jump && ground && !this.crouch) this.vy = 4.6;
    if (ground && this.vy <= 0 && this.y - floor < 0.7) { this.y = floor; this.vy = 0; }   // stick to slopes
    else { this.vy -= 13 * dt; this.y += this.vy * dt; }
    if (this.y < floor) { const land = -this.vy; this.y = floor; this.vy = 0; if (land > 11) { this.damage(Math.round((land - 11) * 9), this.pos.clone().setY(this.y - 1), game, true); if (this.alive) game.hud.toast('낙하 충격!'); } }
    this.airborne = this.y > floor + 0.06; this.pos.y = this.y; this.underground = floor < heightAt(this.pos.x, this.pos.z) - 1.2;
    this.speed2d = Math.hypot(this.vel.x, this.vel.z);
    this.bobT += dt * this.speed2d * (this.sprint ? 1.25 : 1.6) * (ground ? 1 : 0);
    }
    if (this.aboard && this.aboard.kind === 'heli') { this.nearDrop = this.nearTank = this.nearJet = this.nearZip = this.nearRide = this.nearMortar = null; this.updateCamera(dt); return; }   // you are the helicopter's eyes: no hands, no gun
    // --- weapon ---
    this.fireCd -= dt; this.grenadeCd -= dt; this.inCoverTime += dt;
    // inventory: 1-8 select, wheel cycles, X drop, Z pick up; Q pushes a ceramic insert into the vest
    this.fitStep(dt, inp); if (this.fitT > 0) { this.ads = false; if (inp.fire || inp.reload || inp.grenade) inp = { ...inp, fire: false, firePressed: false, reload: false, grenade: false }; }
    if (inp.slot >= 0) this.equip(inp.slot);
    if (inp.cycle) { for (let k = 1; k < 8; k++) { const j = (this.cur + inp.cycle * k + 8) % 8; if (this.inv[j]) { this.equip(j); break; } } }
    if (inp.drop) this.dropCurrent();
    if (inp.shield) this.deployShield();
    if (inp.scopeT && this.weapon === 'ak') { this.akScope = !this.akScope; this.wdef = this.akScope ? WEAPONS.akS : WEAPONS.ak; this.game.hud.banner(this.akScope ? 'AK-Ø 저격 모드' : 'AK-Ø 돌격 모드', this.akScope ? '조준경 장착 · 한 발 한 발 강하게 (B: 돌격 모드)' : '빠른 연사 (B: 저격 모드)'); }
    this.nearDrop = this.game.mission.nearestDrop(this.pos);
    if (this.nearDrop && this.alive) { const d = this.nearDrop, k = this.inv.findIndex(w => w && w.type === d.type); if (k >= 0 && (k === this.cur ? this.reserve : this.inv[k].reserve) < WEAPONS[d.type].maxRes) { game.mission.takeDrop(d); this.nearDrop = null; } }   /* the same gun as yours: its ammunition, no key needed */
    this.nearTank = null; this.nearJet = null; this.nearZip = null; this.nearRide = game.map === 6 && !game.mp ? game.mission.nearRide(this) : null; if (game.map === 4 && !this.zip && !this.nearDrop) { const k = ZIPS4.findIndex((z, i) => Math.hypot(this.pos.x - z.pts[0][0], this.pos.z - z.pts[0][1]) < 3.6 && Math.abs(z.pts[0][3] - HANG - this.y) < 1.4 && game.details.rope.state[i] === 0); if (k >= 0) this.nearZip = { k, no: k !== 1 ? '' : game.mission.locked(4) ? '승강장 옥상의 저격수를 먼저 잡아라' : game.mission.motor ? '' : '제어반에서 케이블카를 먼저 켜라', name: ZIPS4[k].name, to: ZIPS4[k].to }; }
    if (!this.nearRide && game.heli && game.heli.canBoard(this)) this.nearJet = game.heli; else if (!this.nearDrop && !game.mp && game.jet && game.jet.canBoard(this)) this.nearJet = game.jet;   // multiplayer v1: vehicles are driven by the host's AI crews
    if (!this.nearDrop && (!game.mp || game.mission.br)) for (const v of game.vehicles || []) if (v.drivable && v.team === 'ally' && v.active && !v.dead && v.center().distanceTo(this.pos) < 5.2 && !(game.mission.br && game.mission.busy(v))) { this.nearTank = v; break; }
    this.nearUse = game.mission.useNear ? game.mission.useNear(this, inp) : null; if (inp.interact && this.nearUse) { this.nearUse.act(); return; }
    const MT = game.mission.mortars; this.nearMortar = MT && !this.nearDrop && !this.nearRide && !this.nearJet && !this.nearTank && !this.nearZip ? MT.near(this) : null;
    if (inp.interact && this.nearMortar) MT.use(this.nearMortar, this);
    else if (inp.interact && this.nearDrop) this.game.mission.takeDrop(this.nearDrop);
    else if (inp.interact && this.nearRide) { game.mission.board(this, this.nearRide.kind); return; }
    else if (inp.interact && this.nearZip && this.nearZip.no) game.hud.toast(this.nearZip.no);
    else if (inp.interact && this.nearZip) { const k = this.nearZip.k, [A, B] = ZIPS4[k].pts; this.zip = { k, t: 0, v: 1.2, lift: 0, y0: this.y, x0: this.pos.x, z0: this.pos.z }; this.yaw = Math.atan2(-(B[0] - A[0]), -(B[1] - A[1])); this.pitch = k ? -0.12 : 0.1; sfx.pickup(); game.hud.banner(ZIPS4[k].name + '!', '타면서도 쏠 수 있다 · You can shoot while riding'); }
    else if (inp.interact && this.nearJet) { this.enterJet(this.nearJet); return; }
    else if (inp.interact && this.nearTank) { this.enterVehicle(this.nearTank); return; }
    this.switchT = Math.max(0, (this.switchT || 0) - dt);
    if (GUN_KINDS.includes(this.weapon)) {
      if (this.reloading > 0) { this.reloading -= dt; if (this.reloading <= 0) { this.reloading = 0; const need = this.wdef.mag - this.mag, take = Math.min(need, this.reserve); this.mag += take; this.reserve -= take; this.vm.play('Idle', { fade: 0.25 }); } }
      if ((inp.reload && this.mag < this.wdef.mag && this.reserve > 0 && !this.reloading) || (this.mag === 0 && this.reserve > 0 && !this.reloading && !(this.switchT > 0) && !(this.fitT > 0))) {
        this.reloading = this.wdef.reload; this.vm.play('Reload', { once: true, speed: 3.3 / this.wdef.reload, fade: 0.15 }); sfx.reload();
      }
      if ((this.wdef.semi ? inp.firePressed : inp.fire) && !this.reloading && this.fireCd <= 0 && !this.sprint && !this.switchT) {
        if (this.mag > 0) this.fire(at); else if (inp.firePressed) sfx.click();
      }
    } else if (this.weapon === 'rpg') { // RPG
      if (this.rpgReload > 0) { this.rpgReload -= dt; if (this.rpgReload <= 0) { this.rpgReload = 0; this.rpgLoaded = 1; this.rpgAmmo--; } }
      if (!this.rpgLoaded && !this.rpgReload && this.rpgAmmo > 0 && this.fireCd <= -0.5) { this.rpgReload = 2.2; sfx.reload(); }
      if (inp.firePressed && this.rpgLoaded && !this.sprint && !this.switchT) {
        this.rpgLoaded = 0; this.fireCd = 0; this.shots++; this.inCoverTime = 0; game.noiseAt = this.pos.clone(); game.noiseT = 0.3;
        const f = this.forward(); const sp = (this.ads ? 0.4 : 1.6) * Math.PI / 180;
        f.x += (Math.random() - 0.5) * sp; f.y += (Math.random() - 0.5) * sp; f.normalize();
        { const e = this.eye(), m = this.rpgMuzzleWorld(), d = m.clone().sub(e), L = d.length(); if (rayWorld(game.colliders, e, d.divideScalar(L), L) >= 0) m.copy(e); game.fireRocket(m, f, 'player'); }
        this.kick = 1.6; this.pitch += 0.02; game.shake = Math.max(game.shake, 0.25);
      } else if (inp.firePressed && !this.rpgLoaded && this.rpgAmmo <= 0 && !this.rpgReload) sfx.click();
    }
    if (inp.grenade && this.grenades > 0 && this.grenadeCd <= 0 && !this.reloading) {
      this.grenades--; this.grenadeCd = 1.2; const f = this.forward();
      game.throwGrenade(this.eye().addScaledVector(f, 0.5), null, true, f.clone().multiplyScalar(15).add(new THREE.Vector3(0, 4.5, 0)).add(this.vel));
      sfx.pin();
    }
    if (!inp.fire && this.vm.cur === 'Fire' && !this.reloading) this.vm.play('Idle', { fade: 0.2 });
    this.spreadK = Math.max(0, this.spreadK - dt * 3);
    this.recoil = Math.max(0, this.recoil - dt * 6);
    this.kick = Math.max(0, this.kick - dt * 10);
    // regen
    if (this.regenT > 0) this.regenT -= dt; else this.hp = Math.min(100, this.hp + (game.mission.regen ?? 25) * dt);
    this.vm.mixer.update(dt); grip(this.vm);
    this.updateCamera(dt);
  }

  // the left hand brings the insert up into view, turns it, and pushes it down into the vest
  fitView(k) {
    const G = this.insertG; G.visible = k > 0.04 && k < 0.8 && this.alive; if (!G.visible) return; const sm = (a, b) => { const t = Math.max(0, Math.min(1, (k - a) / (b - a))); return t * t * (3 - 2 * t); }, up = sm(0.04, 0.3), down = sm(0.5, 0.72);
    const x = -0.24 + up * 0.17 + down * 0.05, y = -0.46 + up * 0.32 - down * 0.36, z = -0.4 + down * 0.13; G.position.set(x, y, z).applyQuaternion(this.cam.quaternion).add(this.cam.position);
    G.quaternion.copy(this.cam.quaternion).multiply(_q().setFromEuler(new THREE.Euler(-0.25 - down * 0.5, 0.55 - up * 0.35 + Math.sin(k * 9) * 0.05, 0.3 - up * 0.22))); G.updateMatrixWorld(true);
    /* bring the shoulder to the same place whatever gun is carried, or the arm would be too short beside a machine gun */ if (this.weapon !== 'magnum') { const s = this.armL[0].getWorldPosition(V()), w = V().set(-0.24, -0.34, 0.0).applyQuaternion(this.cam.quaternion).add(this.cam.position); this.vm.root.position.add(this.vmRoot.worldToLocal(w).sub(this.vmRoot.worldToLocal(s))); this.vmRoot.updateMatrixWorld(true); }
    const grab = G.localToWorld(V().set(-16.8, -9, -2.4)); solveIK(this.armL[0], this.armL[1], this.armL[2], grab);
    setWorldQuat(this.armL[2], G.quaternion.clone().multiply(HOLD));   /* fingers behind the plate, thumb on its edge */
  }
  fire(at) {
    const game = this.game, W = this.wdef; this.mag--; this.fireCd = W.rof; this.shots++; this.inCoverTime = 0;
    game.noiseAt = this.pos.clone(); game.noiseT = 0.3;
    if (this.vm.cur !== 'Fire') this.vm.play('Fire', { fade: 0.05, speed: 1 });
    const e = this.eye(), f = this.forward();
    let spread = (this.ads ? W.adsS : W.hip) + this.spreadK * (this.ads ? 0.8 : 2.2) + (this.speed2d > 1 ? (this.ads ? 0.6 : 2) : 0) + (this.airborne ? 3 : 0);
    if (this.crouch) spread *= 0.7;
    const sr = spread * Math.PI / 180 * Math.sqrt(Math.random()), sa = Math.random() * Math.PI * 2;
    const right = this.rightVec(), up = V().crossVectors(right, f);
    const dir = f.clone().addScaledVector(right, Math.cos(sa) * Math.tan(sr)).addScaledVector(up, Math.sin(sa) * Math.tan(sr)).normalize();
    // bullet magnetism
    if (at && game.settings.aimAssist && at.a < (this.ads ? 2.5 : 3.5) * Math.PI / 180 && Math.random() < 0.85) {
      const aimAt = at.c.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.3, (Math.random() - 0.2) * 0.5, (Math.random() - 0.5) * 0.3));
      dir.copy(aimAt.sub(e).normalize());
    }
    // hit test: world then enemies
    let tWorld = rayWorld(game.colliders, e, dir, 200); if (tWorld < 0) tWorld = 200;
    let best = null, bestT = tWorld;
    for (const en of foesOf(game)) {
      if (en.dead || en.sleep) continue; { const dx = en.pos.x - e.x, dy = en.pos.y + 0.9 - e.y, dz = en.pos.z - e.z, t = dx * dir.x + dy * dir.y + dz * dir.z; if (t < -1.5 || dx * dx + dy * dy + dz * dz - t * t > 4) continue; }   // nowhere near the line of fire
      const hv = en.hitVolumes();
      const th = raySphere(e, dir, hv.head, hv.headR); if (th > 0 && th < bestT) { bestT = th; best = { en, head: true }; }
      const tb = rayCapsule(e, dir, hv.body[0], hv.body[1], hv.bodyR); if (tb > 0 && tb < bestT - 0.05) { bestT = tb; best = { en, head: false }; }
    }
    const hitPos = e.clone().addScaledVector(dir, bestT); let soft = true;
    if (game.mission.fun && game.mission.fun.shot(e, dir, bestT)) { this.hits++; game.hud.hitmarker(false, false); } else if (best) {
      this.hits++; if (best.head) this.heads++;
      const killed = best.en.damage((best.head ? (W.head || 100) : W.dmg) * (game.mission.power || 1), this.pos, game);
      game.hud.hitmarker(killed, best.head); killed ? sfx.kill() : sfx.hit();
      game.fx.impact(hitPos, dir.clone().negate());
      if (killed) { this.kills++; game.onKill(best.en, best.head); }
    } else if (bestT < 200) {
      game.fx.impact(hitPos, dir.clone().negate()); soft = false; for (const v of game.vehicles || []) if (v.box && v.box.distanceToPoint(hitPos) < 0.3) { soft = true; break; }
      for (const v of game.vehicles || []) if (foeCar(game, v) && v.active && !v.dead && v.box.distanceToPoint(hitPos) < 0.2) { const vd = W.veh || (v.kind === 'emplacement' ? 2 : v.kind === 'core' ? 5 : 1.5); if (vd) { v.damage(vd, game, true); game.hud.hitmarker(v.dead, false); } break; }
    }
    // effects
    if (game.juice) game.juice.shot(this, e, dir, bestT, soft);
    const mw = this.vmMuzzleWorld(); game.fx.tracer(mw, hitPos); game.fx.light.position.copy(e); game.fx.light.intensity = 3; game.fx.lightT = 0.04;
    this.flashT = 0.045; this.flash.material.rotation = Math.random() * 6.28;
    if (this.weapon === 'ak') sfx.ak(4, 0); else if (this.weapon === 'arinf') sfx.arinf(); else if (this.weapon === 'amr') sfx.sniper(); else if (this.weapon === 'magnum') sfx.pistol(); else sfx.m4();
    if (W.scope) game.shake = Math.max(game.shake, 0.15);
    this.recoil = 1; this.kick = 1; this.spreadK = Math.min(1, this.spreadK + 0.18);
    this.pitch += W.recoil * (this.ads ? 0.7 : 1) * (0.8 + Math.random() * 0.4); this.yaw += (Math.random() - 0.5) * 0.006;
  }
  // ---------- driving an allied tank ----------
  enterJet(j) {
    this.inJet = j; j.pilot = this; j.camP = null; this.nearJet = null; this.ads = false; if (j.isHeli) { this.zip = null; j.enter(this); return; }
    this.game.hud.banner('KF-16 탑승', 'W/S 스로틀 · 마우스 피치·롤 · A/D 러더 · 클릭 기관포 · Space 폭탄 · V 시점 · Z 하차(공중이면 비상탈출) · 조종기(LiteRadio) 연결 가능');
  }
  exitJet() {
    const j = this.inJet; if (!j) return; const g = this.game; if (j.isHeli) { if (!(g.mission.fly === j)) j.leave(); return; }
    if (j.onGround && j.speed < 3) { this.inJet = null; j.pilot = null; const r = new THREE.Vector3(1, 0, 0).applyQuaternion(j.q).setY(0).normalize(); this.pos.copy(j.pos).addScaledVector(r, 5.5); this.pos.y = this.y = heightAt(this.pos.x, this.pos.z); this.vy = 0; this.yaw = Math.atan2(-r.x, -r.z) + Math.PI; this.pitch = 0; g.camera.up.set(0, 1, 0); return; }
    if (j.onGround) { g.hud.toast('멈춘 뒤에 내릴 수 있다'); return; }
    // in the air: eject and come down under the parachute; the empty jet flies on until it crashes
    this.inJet = null; j.pilot = null; j.ghost = true; g.camera.up.set(0, 1, 0);
    if (g.intro) g.intro.eject(j.pos.clone().add(new THREE.Vector3(0, 4, 0)), j.fwd().multiplyScalar(j.speed * 0.25).add(new THREE.Vector3(0, 10, 0)));
  }
  enterVehicle(v) {
    this.fitT = 0; this.insertG.visible = false; this.saveCur(); this.inVehicle = v; v.driver = this; v.glint.visible = false; this.reloading = 0; this.ads = false; this.adsK = 0;
    this.tankCd = 0.5; this.tankZoom = 0; this.camDist = 10; this.vin = null; this.nearTank = null; sfx.tankStart(); this.engT = v.gun === 'mg' ? 0.9 : 2.3;
    this.yaw = Math.atan2(-Math.sin(v.yaw + v.turretYaw), -Math.cos(v.yaw + v.turretYaw)) + Math.PI * 0; this.yaw = v.yaw + v.turretYaw + Math.PI; this.pitch = -0.08;
    this.game.hud.banner(v.gun === 'mg' ? '험비 탑승' : '전차 탑승', v.gun === 'mg' ? 'W/S 전진·후진 · A/D 핸들 · 마우스 기관총 조준 · 클릭(누르고 있기) 사격 · Z 하차' : 'W/S 전진·후진 · A/D 차체 회전 · 마우스 포탑 · 클릭 주포 · 우클릭 조준경 · Z 하차'); sfx.click();
  }
  exitVehicle(forced = false) {
    const v = this.inVehicle; if (!v) return; v.driver = null; this.inVehicle = null; v.vel = 0; this.mgFiring = false; if (v.reroute && !v.dead) v.reroute();
    const side = new THREE.Vector3(Math.cos(v.yaw), 0, -Math.sin(v.yaw));
    for (const s of [1, -1, 0]) { const p = v.pos.clone().addScaledVector(side, s ? s * 3.4 : 0).add(s ? new THREE.Vector3() : new THREE.Vector3(-Math.sin(v.yaw) * 5, 0, -Math.cos(v.yaw) * 5)); collideCircle(this.game.colliders, p, 0.4, heightAt(p.x, p.z) + 0.1, heightAt(p.x, p.z) + 1.7); this.pos.copy(p); if (p.distanceTo(v.pos) > 2.8) break; }
    this.y = heightAt(this.pos.x, this.pos.z); this.pos.y = this.y; this.vel.set(0, 0, 0); this.pitch = 0;
    this.cam.fov = 74; this.cam.updateProjectionMatrix(); this.loadCur(); this.switchT = 0.45;
    if (forced) { this.hp = Math.min(this.hp, 30); this.regenT = 3; this.game.hud.banner('전차 격파됨!', '간신히 탈출했다 — 엄폐하라'); this.game.shake = 1; }
  }
  updateTank(dt, inp) {
    const game = this.game, v = this.inVehicle; this.vin = inp;
    this.yaw -= inp.dx * inp.lookScale * (this.tankZoom > 0.5 ? 0.4 : 1); this.pitch = Math.max(-0.45, Math.min(0.35, this.pitch - inp.dy * inp.lookScale * (this.tankZoom > 0.5 ? 0.4 : 1)));
    this.tankZoom += ((inp.ads ? 1 : 0) - this.tankZoom) * Math.min(1, dt * 10); this.adsK = 0; this.speed2d = Math.abs(v.vel); this.sprint = false; this.crouch = false;
    this.tankCd -= dt; this.fireCd -= dt;
    if (this.regenT > 0) this.regenT -= dt; else this.hp = Math.min(100, this.hp + (game.mission.regen ?? 25) * dt);
    // camera: orbit behind the turret (3rd person) or gunner sight when zoomed
    const pivot = v.turretTop().add(new THREE.Vector3(0, 1.2, 0)); const f = this.forward();
    const third = pivot.clone().addScaledVector(f, -this.camDist).add(new THREE.Vector3(0, 1.6, 0));
    const fh = V().set(f.x, 0, f.z).normalize(); const gun = v.turretTop().add(new THREE.Vector3(0, 0.75, 0)).addScaledVector(fh, 2.4);
    const cp = third.lerp(gun, this.tankZoom); const gh = heightAt(cp.x, cp.z) + 0.8; if (cp.y < gh) cp.y = gh;
    this.cam.position.copy(cp); this.cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    if (game.shake > 0) { this.cam.position.x += (Math.random() - 0.5) * game.shake * 0.2; this.cam.position.y += (Math.random() - 0.5) * game.shake * 0.2; }
    const fov = THREE.MathUtils.lerp(70, 24, this.tankZoom); if (Math.abs(this.cam.fov - fov) > 0.01) { this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
    this.cam.updateMatrixWorld();
    // aim point = where the screen centre ray lands
    const cf = V().set(0, 0, -1).applyQuaternion(this.cam.quaternion); v.box.makeEmpty();
    let t = rayWorld(game.colliders, this.cam.position, cf, 320); if (t < 0) t = 320;
    this.aimPoint = this.cam.position.clone().addScaledVector(cf, t);
    v.turretRate = 1.25; v.aimAt(this.aimPoint, dt);
    this.pos.copy(v.pos); this.y = v.pos.y;
    this.mgFiring = false;
    if (v.gun === 'mg') { if (inp.fire && !v.overheat && this.fireCd <= 0) { this.fireCd = 0.085; this.mgFiring = true; v.heat += 2.2; if (v.heat > 100) { v.overheat = true; game.hud.banner('기관총 과열!', '잠시 식혀라'); }
        mgBurst(game, v, this.aimPoint, true, this.tankZoom > 0.5 ? 0.008 : 0.02); sfx.m4(); this.pitch += 0.002; game.noiseAt = this.pos.clone(); game.noiseT = 0.3; } else if (inp.fire) this.mgFiring = true; }
    else if (inp.firePressed && this.tankCd <= 0) this.fireTankGun(v);
    else if (inp.firePressed) sfx.click();
    if (inp.interact) { this.exitVehicle(false); return; }
  }
  driveVehicle(v, dt) {
    const inp = this.vin || { mz: 0, mx: 0 };
    const want = inp.mz > 0 ? (v.maxSpeed || 5.6) : inp.mz < 0 ? -(v.revSpeed || 2.6) : 0; v.vel += (want - v.vel) * Math.min(1, dt * (want === 0 ? 2.2 : 1.1));
    v.yaw -= inp.mx * (v.turn || 0.75) * dt * (inp.mz < 0 ? -1 : 1) * Math.min(1, 0.3 + Math.abs(v.vel) / 6);
    v.pos.x += Math.sin(v.yaw) * v.vel * dt; v.pos.z += Math.cos(v.yaw) * v.vel * dt;
    v.box.makeEmpty(); const before = v.pos.clone(); collideCircle(this.game.colliders, v.pos, v.radius || 2.6, v.pos.y + 0.3, v.pos.y + 2.5);
    if (before.distanceTo(v.pos) > 0.02) v.vel *= 0.6;
  }
  fireTankGun(v) {
    const game = this.game; this.tankCd = 3.0; this.shots++;
    const m = v.muzzle(); const dir = this.aimPoint.clone().sub(m).normalize();
    v.box.makeEmpty(); let t = rayWorld(game.colliders, m, dir, 320); v.place();
    // direct hits on soldiers along the shell's path
    let hitE = null, bestT = t < 0 ? 320 : t;
    for (const en of foesOf(game)) { if (en.dead || en.sleep) continue; const c = en.chest(V()); const tt = c.clone().sub(m).dot(dir); if (tt > 0 && tt < bestT && m.clone().addScaledVector(dir, tt).distanceTo(c) < 0.7) { bestT = tt; hitE = en; } }
    const at = m.clone().addScaledVector(dir, bestT);
    game.fx.muzzle(m, 6); game.fx.tracer(m, at); sfx.cannon(4); game.shake = Math.max(game.shake, 0.45); this.pitch += 0.015;
    game.fx.explosion(at); sfx.boom(at.distanceTo(this.pos));
    let veh = null; for (const o of game.vehicles) if (o !== v && foeCar(game, o) && o.active && !o.dead && o.box.distanceToPoint(at) < 0.6) { veh = o; break; }
    if (veh) { this.hits++; veh.damage(game.map === 4 || game.map === 7 ? 170 : 40, game, true); game.hud.hitmarker(veh.dead, false); }
    if (hitE) { this.hits++; const k = hitE.damage(300, v.pos, game); if (k) { this.kills++; game.onKill(hitE, false, 'tank'); } game.hud.hitmarker(k, false); }
    game.splash(at, game.map === 4 || game.map === 7 ? 6.5 : 4.6, game.map === 4 ? 240 : 150, 0, 'playerTank', veh || undefined);
    game.noiseAt = this.pos.clone(); game.noiseT = 0.5;
  }
  rpgMuzzleWorld() { return this.rpg.localToWorld(V().set(0, 0, -0.8)); }
  vmMuzzleWorld() { // muzzle of the viewmodel, converted into world space for tracers
    if (this.weapon === 'magnum') return this.pistolGun.localToWorld(V().set(0, 6.9, 26));
    const u = this.vm.rifle.userData; return this.vm.rifle.localToWorld(V().set(0, u.h - 2, u.muzzle));
  }
  updateCamera(dt) {
    const e = this.eye(); this.cam.position.copy(e);
    this.cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    const fov = THREE.MathUtils.lerp(74, this.weapon === 'rpg' ? 52 : this.wdef.scope ? 16 : 56, this.adsK); if (Math.abs(this.cam.fov - fov) > 0.01) { this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
    if (this.game.shake > 0) { this.cam.position.x += (Math.random() - 0.5) * this.game.shake * 0.15; this.cam.position.y += (Math.random() - 0.5) * this.game.shake * 0.15; }
    this.cam.updateMatrixWorld();
    // viewmodel: hip position -> ADS position, plus bob / kick / sway
    const hip = new THREE.Vector3(0.12, -0.13, -0.32), aim = new THREE.Vector3(0, -0.03, -0.26);
    const target = hip.clone().lerp(aim, this.adsK);
    const bobA = (1 - this.adsK * 0.85) * Math.min(1, this.speed2d / 4);
    target.x += Math.sin(this.bobT) * 0.012 * bobA; target.y += Math.abs(Math.cos(this.bobT)) * 0.014 * bobA - (this.sprint ? 0.05 : 0);
    target.z += this.kick * 0.035 * (1 - this.adsK * 0.5); const fit = this.fitT > 0 ? 1 - this.fitT / FIT : 0, low = fit ? Math.min(1, fit / 0.16, (1 - fit) / 0.16) : 0, dip = low * low * (3 - 2 * low); target.y -= dip * 0.17; target.x += dip * 0.05;   /* the gun goes down while the left hand works */
    // the root holds the camera transform; inside it the soldier is offset so the sight lands on `target`
    this.vmRoot.position.copy(this.cam.position); this.vmRoot.quaternion.copy(this.cam.quaternion);
    const q = this.baseQ.clone();
    if (this.sprint) q.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.25, 0.6, 0.35)));
    q.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(this.kick * 0.05, 0, 0)));
    this.vm.root.quaternion.copy(q); this.vm.root.position.set(0, 0, 0); this.vmRoot.updateMatrixWorld(true);
    const sightRoot = this.vmRoot.worldToLocal(this.vm.rifle.localToWorld(this.sightLocal.clone()));
    this.vm.root.position.copy(target).sub(sightRoot);
    this.vmRoot.updateMatrixWorld(true);
    // revolver: separate gun in front of the camera, both hands bent onto it
    const isP = this.weapon === 'magnum'; this.pistol.visible = isP && !this.switchT && this.alive;
    if (isP) {
      for (const g of Object.values(this.vmGuns)) g.visible = false;
      const ph = new THREE.Vector3(0.09, -0.15, -0.36), pa = new THREE.Vector3(0, -0.108, -0.22); const t = ph.lerp(pa, this.adsK);
      t.x += Math.sin(this.bobT) * 0.01 * (1 - this.adsK); t.y += Math.abs(Math.cos(this.bobT)) * 0.012 * (1 - this.adsK) - (this.sprint ? 0.08 : 0) - (this.reloading ? Math.sin(Math.min(1, this.reloading / this.wdef.reload) * Math.PI) * 0.12 : 0);
      t.z += this.kick * 0.05; t.y -= dip * 0.16;
      this.pistol.position.copy(t).applyQuaternion(this.cam.quaternion).add(this.cam.position);
      this.pistol.quaternion.copy(this.cam.quaternion).multiply(_q().setFromEuler(new THREE.Euler(this.kick * 0.35 + (this.reloading ? 0.5 : 0), (1 - this.adsK) * 0.06, (this.reloading ? 0.6 : 0))));
      this.pistol.updateMatrixWorld(true); this.vm.root.position.add(new THREE.Vector3(0.0, -0.03, -0.16)); this.vmRoot.updateMatrixWorld(true);
      // right hand: same hand->grip relationship the rifle uses
      const handM = this.pistolGun.matrixWorld.clone().multiply(this.vm.rifle.matrix.clone().invert());
      const hp = V(), hq = _q(), hs = V(); handM.decompose(hp, hq, hs);
      solveIK(this.armR[0], this.armR[1], this.armR[2], hp); setWorldQuat(this.armR[2], hq);
      // left hand cups the right hand from below/left
      const lp = this.pistolGun.localToWorld(V().set(-5, -9, -4));
      solveIK(this.armL[0], this.armL[1], this.armL[2], lp);
      setWorldQuat(this.armL[2], hq.clone().multiply(_q().setFromEuler(new THREE.Euler(0, 0, Math.PI * 0.55))));
    }
    this.fitView(fit);
    // RPG viewmodel placement
    const isR = this.weapon === 'rpg'; if (isR) for (const g of Object.values(this.vmGuns)) g.visible = false; this.vm.root.visible = (!isR || fit > 0) && this.weapon !== 'none' && !this.switchT && !(this.wdef.scope && this.adsK > 0.85); this.rpg.visible = isR && !this.switchT;
    if (isR) {
      const rh = new THREE.Vector3(0.2, -0.19, -0.4), ra = new THREE.Vector3(0.085, -0.105, -0.36); const t = rh.lerp(ra, this.adsK);
      t.y -= dip * 0.2; t.y -= (this.rpgReload > 0 ? Math.sin(Math.min(1, this.rpgReload / 2.2) * Math.PI) * 0.25 : 0) + (this.sprint ? 0.08 : 0);
      t.x += Math.sin(this.bobT) * 0.01 * (1 - this.adsK); t.z += this.kick * 0.06;
      this.rpg.position.copy(t).applyQuaternion(this.cam.quaternion).add(this.cam.position);
      this.rpg.quaternion.copy(this.cam.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(this.kick * 0.06, 0.02 * (1 - this.adsK), 0)));
      this.rpgWarhead.visible = !!this.rpgLoaded;
    }
    // flash
    if (this.flashT > 0) { this.flashT -= dt; this.flash.visible = true; const u = this.vm.rifle.userData; this.flash.position.copy(isP ? this.pistolGun.localToWorld(V().set(0, 6.9, 30)) : this.vm.rifle.localToWorld(V().set(0, u.h - 2, u.muzzle + 6))); }
    else this.flash.visible = false;
  }
}
