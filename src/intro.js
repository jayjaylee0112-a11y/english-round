// Airdrop intro: C-17 cargo hold → ramp opens → jump → freefall through clouds → "/" opens the parachute → landing.
import * as THREE from 'three';
import { toon, toonRamp, cloneSoldier } from './assets.js';
import { heightAt, BOUNDS } from './world.js';
import { sfx, setWind } from './audio.js';

const V = () => new THREE.Vector3();
const RAMP_Z = 6, RAMP_LEN = 4.6, OPEN_ANG = 0.22;
function cloudTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  for (let i = 0; i < 14; i++) { const x = 30 + Math.random() * 68, y = 34 + Math.random() * 60, r = 18 + Math.random() * 26; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Intro {
  constructor(game) {
    this.game = game; const A = game.assets;
    // ---------------- cargo hold (its own little scene) ----------------
    const S = this.scene = new THREE.Scene(); S.background = new THREE.Color(0x05070a); S.fog = new THREE.Fog(0x0a0d12, 30, 260);
    S.add(new THREE.HemisphereLight(0xa09090, 0x262020, 1.5));
    this.redLight = new THREE.PointLight(0xff3020, 11, 26, 1.6); this.redLight.position.set(0, 3, 0); S.add(this.redLight);
    this.skyLight = new THREE.DirectionalLight(0xb8c8ff, 0); this.skyLight.position.set(0, 2, 20); S.add(this.skyLight);
    const hullM = toon(0x2c3035, { side: THREE.BackSide }), ribM = toon(0x24272b), floorM = toon(0x3a3d40), railM = toon(0x55585b), seatM = toon(0x6b2a22), bagM = toon(0x4c5236), strapM = toon(0x8a7a40);
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.0, 24, 18, 1, true, 0, Math.PI * 2), hullM); hull.rotation.x = Math.PI / 2; hull.scale.set(1, 1, 0.72); hull.position.set(0, 1.75, -6); S.add(hull);
    for (let z = -17.5; z < RAMP_Z; z += 1.3) { const r = new THREE.Mesh(new THREE.TorusGeometry(2.95, 0.07, 4, 16, Math.PI * 1.15), ribM); r.rotation.z = -0.07 * Math.PI; r.scale.set(1, 0.72, 1); r.position.set(0, 1.55, z); S.add(r); }
    const floor = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.12, 24), floorM); floor.position.set(0, -0.06, -6); S.add(floor);
    for (const x of [-1.6, -0.55, 0.55, 1.6]) { const rl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 24), railM); rl.position.set(x, 0.02, -6); S.add(rl); }
    for (const sx of [-1, 1]) { const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 20), seatM); seat.position.set(sx * 2.45, 0.48, -8); S.add(seat); const back = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 20), seatM); back.position.set(sx * 2.7, 0.95, -8); S.add(back);
      for (let z = -17; z < 2; z += 1.1) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.46, 0.04), railM); leg.position.set(sx * 2.3, 0.23, z); S.add(leg); } }
    const front = new THREE.Mesh(new THREE.CircleGeometry(3, 18), toon(0x23262a)); front.scale.set(1, 0.72, 1); front.position.set(0, 1.75, -18); S.add(front);
    for (const z of [-15, -13.2]) { const pal = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, 1.6), bagM); pal.position.set(0, 0.7, z); S.add(pal); const st = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.06, 0.2), strapM); st.position.set(0, 1.0, z); S.add(st); }
    // jump lights by the ramp
    this.lamps = [-2.3, 2.3].map(x => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2010 })); m.position.set(x, 2.6, RAMP_Z - 0.6); S.add(m);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: game.fx.glowTex, color: 0xff2010, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); sp.scale.setScalar(0.8); m.add(sp); return { m, sp }; });
    // ramp (hinged at the floor) and upper door (hinged at the roof)
    this.ramp = new THREE.Group(); this.ramp.position.set(0, 0, RAMP_Z); S.add(this.ramp);
    const rp = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.14, RAMP_LEN), floorM); rp.position.z = RAMP_LEN / 2; this.ramp.add(rp);
    for (const x of [-1.6, 1.6]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, RAMP_LEN), railM); r.position.set(x, 0.09, RAMP_LEN / 2); this.ramp.add(r); }
    this.door = new THREE.Group(); this.door.position.set(0, 3.7, RAMP_Z); S.add(this.door);
    const dp = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.14, 3.8), toon(0x2a2d31)); dp.position.z = 1.9; this.door.add(dp);
    // outside: moonlit cloud deck rushing past
    this.deck = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400, 1, 1), new THREE.MeshBasicMaterial({ map: (() => { const t = cloudTex(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(24, 24); return t; })(), color: 0x7d8ba3, transparent: true, opacity: 0.95, fog: true }));
    this.deck.rotation.x = -Math.PI / 2; this.deck.position.y = -70; S.add(this.deck);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 16, 8), new THREE.MeshBasicMaterial({ color: 0x15202f, side: THREE.BackSide, fog: false })); S.add(sky);
    const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: game.fx.glowTex, color: 0xdfe8ff, transparent: true, depthWrite: false, fog: false })); moon.scale.setScalar(60); moon.position.set(-120, 140, 400); S.add(moon);
    // jumpers in front of the player
    this.troops = [];
    for (let i = 0; i < 6; i++) { const m = cloneSoldier(game.tplAlly); m.scale.setScalar(0.01); const s = new THREE.Group(); s.add(m); S.add(s);
      const mixer = new THREE.AnimationMixer(m); const idle = mixer.clipAction(A.clips.Idle); idle.play(); idle.time = Math.random(); this.troops.push({ s, mixer, run: A.clips.Run ? mixer.clipAction(A.clips.Run) : null, go: false, vy: 0 }); }
    // cargo pallet that goes first under its own parachute
    this.pallet = new THREE.Mesh(new THREE.BoxGeometry(2, 1.2, 1.8), bagM); this.pallet.position.set(0, 0.6, 3.6); S.add(this.pallet);
    // ---------------- outside pieces (main scene) ----------------
    const c17 = this.c17 = new THREE.Group(); const src = A.c17.clone(true); const box = new THREE.Box3().setFromObject(src); const ctr = box.getCenter(V());
    src.position.sub(ctr); src.traverse(o => { if (o.isMesh) o.material = toon(o.material.color ? o.material.color.getHex() : 0x6a7177); });
    const inner = new THREE.Group(); inner.add(src); inner.scale.setScalar(0.4); inner.rotation.y = Math.PI; c17.add(inner); c17.visible = false; game.scene.add(c17);
    this.chute = new THREE.Group(); const pc = A.parachute.clone(true); const pb = new THREE.Box3().setFromObject(pc); const ps = 8 / Math.max(pb.max.x - pb.min.x, pb.max.z - pb.min.z, 0.001);
    pc.traverse(o => { if (o.isMesh) o.material = new THREE.MeshToonMaterial({ vertexColors: !!o.geometry.attributes.color, color: o.geometry.attributes.color ? 0xffffff : 0x4d5a3a, gradientMap: toonRamp, side: THREE.DoubleSide }); });
    pc.scale.setScalar(ps); const pb2 = new THREE.Box3().setFromObject(pc); pc.position.set(-(pb2.min.x + pb2.max.x) / 2, -pb2.min.y, -(pb2.min.z + pb2.max.z) / 2); this.chute.add(pc); this.chute.visible = false; game.scene.add(this.chute);
    this.palletChute = pc.clone(true); this.palletChute.scale.multiplyScalar(0.45); this.palletChute.visible = false; this.scene.add(this.palletChute);
    // clouds: a band of soft sprites over the drop zone
    const ct = cloudTex(); this.clouds = new THREE.Group(); this.cloudList = [];
    for (let i = 0; i < 70; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: ct, color: 0x8e9ab0, transparent: true, depthWrite: false, opacity: 0.5, fog: false }));
      const s = 50 + Math.random() * 90; m.scale.set(s, s * 0.6, 1); m.position.set((Math.random() - 0.5) * 520, 0, (Math.random() - 0.5) * 520); m.userData.h = 330 + Math.random() * 190; m.userData.r = s * 0.35; this.clouds.add(m); this.cloudList.push(m); }
    this.clouds.visible = false; game.scene.add(this.clouds);
    this.active = false; this.stage = 'done';
  }

  start() {
    const g = this.game, p = g.player; this.active = true; this.stage = 'plane'; this.t = 0; this.rampK = 0; this.green = false; this.jumpIdx = 0; this.jumpT = 0;
    this.pp = new THREE.Vector3(0, 0, -6.5); this.yaw = Math.PI; this.pitch = -0.05; // plane-local walker, facing the ramp (+z)
    this.ramp.rotation.x = -Math.PI / 2 + 0.25; this.door.rotation.x = 0; this.pallet.position.set(0, 0.6, 3.6); this.pallet.visible = true; this.palletChute.visible = false;
    this.troops.forEach((t, i) => { t.go = false; t.vy = 0; t.s.visible = true; t.s.position.set(i % 2 ? 0.55 : -0.55, 0, 2.2 - i * 1.15); t.mixer.stopAllAction(); t.mixer.clipAction(g.assets.clips.Idle).play(); });
    this.c17.visible = false; this.chute.visible = false; this.clouds.visible = false; this.chuteOpen = false; this.cloudK = 0;
    p.alive = true; p.hp = 100; p.airborne = false; g.camera.fov = 74; g.camera.updateProjectionMatrix();
    g.hud.banner('C-17 · 고도 4,200m', '강하 준비 — 야간투시경 지급 (착지 후 / 키)'); g.hud.objective('강하 준비 — 램프가 열리면 뛰어내려라', 1, 1);
    this.setOverlay(0);
  }
  setOverlay(alpha) { const el = document.getElementById('cloudFade'); if (el) el.style.opacity = alpha; }
  hint(html) { const el = document.getElementById('dropHint'); if (!el) return; el.innerHTML = html || ''; el.style.display = html ? 'block' : 'none'; }
  alt(txt) { const el = document.getElementById('altMeter'); if (!el) return; el.textContent = txt || ''; el.style.display = txt ? 'block' : 'none'; }

  update(dt, inp) {
    this.t += dt;
    if (this.stage === 'plane') this.updatePlane(dt, inp);
    else if (this.stage === 'fall' || this.stage === 'chute') this.updateFall(dt, inp);
  }
  // -------- inside the aircraft --------
  updatePlane(dt, inp) {
    const g = this.game, cam = g.camera;
    this.yaw -= inp.dx; this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch - inp.dy));
    // timeline: ramp opens at 3 s, green light at 6.5 s
    if (this.t > 3 && this.rampK < 1) { if (this.rampK === 0) { g.hud.toast('후방 램프 개방'); sfx.reload(); } this.rampK = Math.min(1, this.rampK + dt / 3); }
    const k = this.rampK * this.rampK * (3 - 2 * this.rampK);
    this.ramp.rotation.x = THREE.MathUtils.lerp(-Math.PI / 2 + 0.25, OPEN_ANG, k); this.door.rotation.x = -k * 1.35;
    this.skyLight.intensity = k * 1.6; setWind(0.15 + k * 0.45, 0.3 + k * 0.3);
    if (!this.green && this.t > 6.5) { this.green = true; this.lamps.forEach(l => { l.m.material.color.set(0x20ff40); l.sp.material.color.set(0x20ff40); }); this.redLight.color.set(0x30ff50); sfx.objective();
      g.hud.banner('강하! 강하!', 'W로 달려 램프 밖으로 뛰어내려라'); this.hint('<kbd>W</kbd> 앞으로 달려 램프 밖으로 · 마우스로 둘러보기'); }
    this.lamps.forEach(l => l.sp.material.opacity = 0.5 + 0.5 * Math.sin(this.t * 8));
    this.deck.material.map.offset.y -= dt * 0.9; // clouds rushing past
    // pallet slides out first, then the stick of jumpers
    if (this.green && this.pallet.visible) { const pz = this.pallet.position; pz.z += dt * 6; if (pz.z > RAMP_Z) pz.y -= (pz.z - RAMP_Z) * dt * 3; if (pz.z > RAMP_Z + 6) { this.palletChute.visible = true; this.palletChute.position.copy(pz).add(new THREE.Vector3(0, 1.5, 0)); }
      if (pz.z > RAMP_Z + 9) this.pallet.visible = false; }
    if (this.palletChute.visible) { this.palletChute.position.z += dt * 25; this.palletChute.position.y -= dt * 4; if (this.palletChute.position.z > 120) this.palletChute.visible = false; }
    if (this.green) { this.jumpT -= dt; if (this.jumpT <= 0 && this.jumpIdx < this.troops.length && this.t > 8) { const t = this.troops[this.jumpIdx++]; t.go = true; t.mixer.stopAllAction(); if (t.run) t.run.play(); this.jumpT = 0.75; } }
    for (const t of this.troops) { t.mixer.update(dt); if (!t.go || !t.s.visible) continue; const s = t.s.position; s.z += dt * 5.5; s.x *= 1 - dt * 2;
      if (s.z > RAMP_Z) { s.y = -(s.z - RAMP_Z) * Math.tan(OPEN_ANG); } if (s.z > RAMP_Z + RAMP_LEN) { t.vy -= 14 * dt; s.y += t.vy * dt; s.z += dt * 10; } if (s.y < -40) t.s.visible = false; }
    // walk around the hold
    const f = V().set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), r = V().set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const sp = inp.sprint ? 4.5 : 3; this.pp.addScaledVector(f, inp.mz * sp * dt).addScaledVector(r, inp.mx * sp * dt);
    this.pp.x = Math.max(-2.1, Math.min(2.1, this.pp.x)); const maxZ = this.rampK >= 1 ? 99 : RAMP_Z - 0.4; this.pp.z = Math.max(-16.5, Math.min(maxZ, this.pp.z));
    let fy = 0; if (this.pp.z > RAMP_Z) fy = -(this.pp.z - RAMP_Z) * Math.tan(OPEN_ANG);
    if (this.pp.z > RAMP_Z + RAMP_LEN - 0.2) return this.jump();
    cam.position.set(this.pp.x, fy + 1.62 + Math.sin(this.t * 1.7) * 0.02, this.pp.z); cam.rotation.set(this.pitch, this.yaw, Math.sin(this.t * 0.8) * 0.01, 'YXZ'); cam.updateMatrixWorld();
  }
  jump() {
    const g = this.game, p = g.player; this.stage = 'fall'; this.t = 0; this.hint('<kbd>/</kbd> 낙하산 펼치기 · <kbd>WASD</kbd> 방향 조종');
    const start = this.dropPos = new THREE.Vector3(6, 0, 585); const ground = heightAt(start.x, start.z);
    p.pos.set(start.x, ground + 700, start.z); p.y = p.pos.y; this.fv = new THREE.Vector3(0, -2, -24); // still carrying the aircraft's speed (it flies north, -z)
    p.yaw = 0; p.pitch = 0.25; this.lookBackT = 1.6;
    this.c17.visible = true; this.c17.position.set(start.x, p.pos.y + 8, start.z - 14); this.c17.rotation.set(0, 0, 0);
    this.clouds.visible = true; this.clouds.position.set(start.x, ground, start.z - 120); for (const c of this.cloudList) c.position.y = c.userData.h;
    sfx.hurt(); g.hud.banner('강하!', '/ 키로 낙하산을 펴라 — 안 펴면 죽는다');
    if (g.chunks) g.chunks.update(p.pos.x, p.pos.z, true);
  }
  // -------- freefall & canopy --------
  updateFall(dt, inp) {
    const g = this.game, p = g.player, cam = g.camera;
    p.yaw -= inp.dx; p.pitch = Math.max(-1.45, Math.min(1.0, p.pitch - inp.dy));
    if (this.lookBackT > 0) { this.lookBackT -= dt; p.pitch += (-0.6 - p.pitch) * dt * 0.8; }
    const ground = heightAt(p.pos.x, p.pos.z), alt = p.pos.y - ground;
    const f = V().set(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)), r = V().set(Math.cos(p.yaw), 0, -Math.sin(p.yaw));
    if (this.stage === 'fall') {
      this.fv.y = Math.max(-52, this.fv.y - 9.8 * dt); // terminal velocity
      const steer = V().addScaledVector(f, inp.mz).addScaledVector(r, inp.mx); this.fv.x += steer.x * 9 * dt; this.fv.z += steer.z * 9 * dt;
      const hs = Math.hypot(this.fv.x, this.fv.z); const drag = hs > 16 ? 0.9 : 0.25; this.fv.x -= this.fv.x * drag * dt; this.fv.z -= this.fv.z * drag * dt;
      if (inp.chute) this.openChute();
      setWind(0.65, 0.85); g.shake = Math.max(g.shake, 0.05);
      if (alt < 180 && Math.sin(this.t * 10) > 0) this.hint('<b style="color:#ff6a5a">지금 <kbd>/</kbd> 를 눌러 낙하산을 펴라!</b>'); else if (alt < 180) this.hint('');
    } else {
      this.chuteK = Math.min(1, this.chuteK + dt * 1.6); this.chute.scale.setScalar(0.15 + 0.85 * this.chuteK);
      const fwd = inp.mz > 0 ? 8 : inp.mz < 0 ? 0.5 : 3.5; const want = f.clone().multiplyScalar(fwd).addScaledVector(r, inp.mx * 3);
      this.fv.x += (want.x - this.fv.x) * dt * 1.2; this.fv.z += (want.z - this.fv.z) * dt * 1.2; this.fv.y += (-5.5 - this.fv.y) * Math.min(1, dt * 2.2);
      setWind(0.18, 0.3);
      this.chute.position.set(p.pos.x, p.pos.y + 0.6, p.pos.z); this.chute.rotation.set(Math.sin(this.t * 1.3) * 0.04 - this.fv.length() * 0.004, p.yaw, Math.sin(this.t * 0.9) * 0.05 - inp.mx * 0.12);
    }
    p.pos.addScaledVector(this.fv, dt); p.pos.x = Math.max(BOUNDS.minX + 5, Math.min(BOUNDS.maxX - 5, p.pos.x)); p.pos.z = Math.max(BOUNDS.minZ + 5, Math.min(BOUNDS.maxZ - 5, p.pos.z)); p.y = p.pos.y;
    // the aircraft flies on
    if (this.c17.visible) { this.c17.position.z -= 70 * dt; this.c17.position.y += 3 * dt; if (this.t > 30) this.c17.visible = false; }
    // inside a cloud? fade to white-grey
    let fog = 0; const cp = this.clouds.position;
    for (const c of this.cloudList) { const dx = p.pos.x - (cp.x + c.position.x), dz = p.pos.z - (cp.z + c.position.z), dy = p.pos.y - (cp.y + c.position.y); const d = Math.hypot(dx, dz, dy * 2.2); if (d < c.userData.r) fog = Math.max(fog, 1 - d / c.userData.r); }
    this.cloudK += (Math.min(0.85, fog * 1.6) - this.cloudK) * Math.min(1, dt * 6); this.setOverlay(this.cloudK);
    this.alt(`고도 ${Math.max(0, Math.round(alt))} m · ${Math.round(-this.fv.y)} m/s`);
    cam.position.copy(p.pos).add(new THREE.Vector3(0, 1.6, 0)); cam.rotation.set(p.pitch, p.yaw, this.stage === 'fall' ? Math.sin(this.t * 3) * 0.02 : 0, 'YXZ');
    if (g.shake > 0) { cam.position.x += (Math.random() - 0.5) * g.shake * 0.15; cam.position.y += (Math.random() - 0.5) * g.shake * 0.15; }
    cam.updateMatrixWorld();
    if (alt <= 0.05) this.land(-this.fv.y);
  }
  openChute() {
    const g = this.game; if (this.chuteOpen) return; this.chuteOpen = true; this.stage = 'chute'; this.chuteK = 0; this.chute.visible = true; this.chute.scale.setScalar(0.15);
    g.shake = 0.9; sfx.reload(); g.hud.toast('낙하산 전개!'); this.hint('<kbd>W</kbd>/<kbd>S</kbd> 속도 · 마우스로 방향 · <kbd>A</kbd>/<kbd>D</kbd> 옆으로');
  }
  land(vy) {
    const g = this.game, p = g.player; const ground = heightAt(p.pos.x, p.pos.z); p.pos.y = p.y = ground; p.vy = 0; p.vel.set(this.fv.x * 0.3, 0, this.fv.z * 0.3);
    this.active = false; this.stage = 'done'; this.chute.visible = false; this.clouds.visible = false; this.setOverlay(0); this.alt(''); this.hint(''); setWind(0);
    p.loadCur(); p.switchT = 0.5; g.camera.rotation.z = 0;
    if (vy > 14) { g.hud.banner('낙하산을 펴지 않았다', '추락사…'); p.damage(999, p.pos.clone().setY(p.pos.y - 2), g); return; }
    if (vy > 9) p.damage(Math.round((vy - 9) * 14), p.pos.clone().setY(p.pos.y - 2), g);
    g.hud.banner('착지 완료', '가진 건 권총뿐 — 집·벙커·잔해에서 무기를 파밍하라. / 키: 야간투시경'); sfx.objective();
    g.hud.objective(g.mission.objText, 1, 1); g.mission.lastTxt = '';
  }
}
