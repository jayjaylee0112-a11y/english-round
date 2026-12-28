// Airdrop intro: C-17 cargo hold → ramp opens → jump → freefall through clouds → "/" opens the parachute → landing.
import * as THREE from 'three';
import { toon, toonRamp, cloneSoldier, buildTemplate } from './assets.js';
import { heightAt, BOUNDS } from './world.js';
import { sfx, setWind } from './audio.js';
import { millerTemplate } from './miller.js';
import { Cine, walkZ, T_PLANE, T_GO } from './cine.js';

const V = () => new THREE.Vector3();
const RAMP_Z = 6, OPEN_ANG = 0.22, HK = 1.4;       // HK: the whole cargo hold is built at 1/HK and scaled up around the ramp hinge
const RAMP_LEN = 4.6, RL = RAMP_LEN * HK, NTROOPS = 30;
function cloudTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  for (let i = 0; i < 14; i++) { const x = 30 + Math.random() * 68, y = 34 + Math.random() * 60, r = 18 + Math.random() * 26; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// a closed cloud deck: soft blobs drawn across the edges, so the tiles do not show
function deckTex() {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.fillStyle = '#5d6b82'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 90; i++) { const x = Math.random() * N, y = Math.random() * N, r = 14 + Math.random() * 46, l = Math.random() < 0.55; for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { const a = x + ox, b = y + oy; if (a < -r || b < -r || a > N + r || b > N + r) continue; const q = g.createRadialGradient(a, b, 0, a, b, r); q.addColorStop(0, l ? 'rgba(235,240,250,.4)' : 'rgba(40,50,68,.34)'); q.addColorStop(1, l ? 'rgba(235,240,250,0)' : 'rgba(40,50,68,0)'); g.fillStyle = q; g.fillRect(a - r, b - r, r * 2, r * 2); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 5); t.anisotropy = 4; return t;
}

const x0 = (M, go) => { M.idle.stop(); M.run.stop(); (go ? M.run : M.idle).play(); };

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
    this.deck = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400, 1, 1), new THREE.MeshBasicMaterial({ map: deckTex(), color: 0x7d8ba3, transparent: true, opacity: 0.95, fog: true }));
    this.deck.rotation.x = -Math.PI / 2; this.deck.position.y = -70; S.add(this.deck);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 16, 8), new THREE.MeshBasicMaterial({ color: 0x15202f, side: THREE.BackSide, fog: false })); S.add(sky);
    const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: game.fx.glowTex, color: 0xdfe8ff, transparent: true, depthWrite: false, fog: false })); moon.scale.setScalar(60); moon.position.set(-120, 140, 400); S.add(moon);
    { const keep = new Set([this.redLight, this.skyLight, this.deck, sky, moon]); const holdG = new THREE.Group(); holdG.position.set(0, 0, RAMP_Z); holdG.scale.setScalar(HK);
      for (const o of [...S.children]) { if (keep.has(o) || o.isLight) continue; o.position.z -= RAMP_Z; holdG.add(o); } S.add(holdG); this.redLight.position.set(0, 4.2, -6); this.redLight.distance = 40; }
    // a full stick of paratroopers (two files) between the player and the ramp
    // 30 skinned soldiers would cost 30 skinning passes every frame: pose each once and bake them all into a few static meshes
    this.troops = [];
    { const buckets = new Map(), v = V(), tmp = new THREE.Group(); S.add(tmp); const crowdTpl = buildTemplate(A, 'rok', A.meshes.xlo ? 'xlo' : 'vlo', true);
      for (let i = 0; i < NTROOPS; i++) { const m = cloneSoldier(crowdTpl); m.scale.setScalar(0.01); const s = new THREE.Group(); s.add(m); tmp.add(s); s.position.set(i % 2 ? 0.85 : -0.85, 0, 2.4 - Math.floor(i / 2) * 0.95);
        const mixer = new THREE.AnimationMixer(m); const idle = mixer.clipAction(A.clips.Idle); idle.play(); mixer.update(Math.random() * 2); tmp.updateMatrixWorld(true);
        m.traverse(o => { if (!o.isMesh) return; if (o.isSkinnedMesh) o.skeleton.update(); const g = o.geometry, P = g.attributes.position, U = g.attributes.uv, idx = g.index ? g.index.array : null; const n = idx ? idx.length : P.count;
          const key = o.material.uuid; if (!buckets.has(key)) buckets.set(key, { mat: o.material, p: [], u: [] }); const bk = buckets.get(key);
          const cache = new Float32Array(P.count * 3); for (let k = 0; k < P.count; k++) { v.fromBufferAttribute(P, k); if (o.isSkinnedMesh) o.applyBoneTransform(k, v); v.applyMatrix4(o.matrixWorld); cache[k * 3] = v.x; cache[k * 3 + 1] = v.y; cache[k * 3 + 2] = v.z; }
          for (let t = 0; t < n; t++) { const k = idx ? idx[t] : t; bk.p.push(cache[k * 3], cache[k * 3 + 1], cache[k * 3 + 2]); if (U) bk.u.push(U.getX(k), U.getY(k)); } });
        mixer.stopAllAction(); }
      S.remove(tmp);
      for (const bk of buckets.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(bk.p, 3)); if (bk.u.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(bk.u, 2)); g.computeVertexNormals();
        const mat = bk.mat.clone(); mat.skinning = false; const mesh = new THREE.Mesh(g, mat); mesh.userData.outlineParameters = { visible: false }; mesh.frustumCulled = false; S.add(mesh); } }
    // cargo pallet that goes first under its own parachute
    this.pallet = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5, 2.2), bagM); this.pallet.position.set(0, 0.75, 3.8); S.add(this.pallet);
    // ---------------- outside pieces (main scene) ----------------
    const c17 = this.c17 = new THREE.Group(); const src = A.c17.clone(true); const box = new THREE.Box3().setFromObject(src); const ctr = box.getCenter(V());
    src.position.sub(ctr); src.traverse(o => { if (o.isMesh) o.material = toon(o.material.color ? o.material.color.getHex() : 0x6a7177); });
    const csz = box.getSize(V()); const inner = new THREE.Group(); inner.add(src); inner.scale.setScalar(53 / Math.max(csz.x, csz.z)); inner.rotation.y = Math.PI; c17.add(inner); c17.visible = false; game.scene.add(c17);
    this.chute = new THREE.Group(); const pc = A.parachute.clone(true); const pb = new THREE.Box3().setFromObject(pc); const ps = 8 / Math.max(pb.max.x - pb.min.x, pb.max.z - pb.min.z, 0.001);
    pc.traverse(o => { if (o.isMesh) o.material = new THREE.MeshToonMaterial({ vertexColors: !!o.geometry.attributes.color, color: o.geometry.attributes.color ? 0xffffff : 0x4d5a3a, gradientMap: toonRamp, side: THREE.DoubleSide }); });
    pc.scale.setScalar(ps); const pb2 = new THREE.Box3().setFromObject(pc); pc.position.set(-(pb2.min.x + pb2.max.x) / 2, -pb2.min.y, -(pb2.min.z + pb2.max.z) / 2); this.chute.add(pc); this.chute.visible = false; game.scene.add(this.chute);
    this.palletChute = pc.clone(true); this.palletChute.scale.multiplyScalar(0.45); this.palletChute.visible = false; this.scene.add(this.palletChute);
    // clouds: a band of soft sprites over the drop zone
    const ct = cloudTex(); this.clouds = new THREE.Group(); this.cloudList = [];
    for (let i = 0; i < 40; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: ct, color: 0x8e9ab0, transparent: true, depthWrite: false, opacity: 0.5, fog: false }));
      const s = 50 + Math.random() * 90; m.scale.set(s, s * 0.6, 1); m.position.set((Math.random() - 0.5) * 520, 0, (Math.random() - 0.5) * 520); m.userData.h = 760 + Math.random() * 220; m.userData.r = s * 0.35; this.clouds.add(m); this.cloudList.push(m); }
    this.clouds.visible = false; game.scene.add(this.clouds);
    this.active = false; this.stage = 'done';
    this.dropXZ = [6, 585]; this.picks = null;
  }
  // weapon chosen in the aircraft (Seoul): keys 1–7
  showPick(on) { const el = document.getElementById('wpnPick'); if (!el) return; el.style.display = on ? 'block' : 'none'; if (on) this.renderPick(); }
  renderPick() { const el = document.getElementById('wpnPick'); if (!el || !this.picks) return;
    el.innerHTML = '<div class="t">강하 전 주무기 선택 — 숫자키</div>' + this.picks.map((k, n) => `<div class="w${this.choice === k ? ' on' : ''}"><kbd>${n + 1}</kbd> ${this.names[k]}</div>`).join(''); }

  start() {
    const g = this.game, p = g.player; this.active = true; this.stage = 'plane'; this.t = 0; this.rampK = 0; this.green = false; this.jumpIdx = 0; this.jumpT = 0;
    this.pp = new THREE.Vector3(0, 0, -12.5); this.yaw = Math.PI; this.pitch = -0.05; // plane-local walker, facing the ramp (+z)
    this.ramp.rotation.x = -Math.PI / 2 + 0.25; this.door.rotation.x = 0; this.pallet.position.set(0, 0.75, 3.8); this.pallet.visible = true; this.palletChute.visible = false;
    this.c17.visible = false; this.chute.visible = false; this.clouds.visible = false; this.chuteOpen = false; this.cloudK = 0;
    p.alive = true; p.hp = 100; p.airborne = false; g.camera.fov = 74; g.camera.updateProjectionMatrix();
    if (this.cine) this.cine.stop();
    if (this.picks) { this.choice = this.choice || 'm4'; this.showPick(true); if (!this.cine) { this.cine = new Cine(g); this.cine.aud.preload(); } } else { g.hud.banner('C-17 · 고도 4,200m', '강하 준비 — 야간투시경 지급 (착지 후 / 키)'); g.hud.objective('강하 준비 — 램프가 열리면 뛰어내려라', 1, 1); }
    this.setOverlay(0);
  }
  // Seoul: the recorded story first (once), then straight out of the aircraft; later rounds start with the jump
  narrate() { this.pp.set(0, 0, walkZ(0)); this.lampSet(0xff2010, 0xff3020); this.cine.start(() => this.jump()); }
  lampSet(c, l) { this.lamps.forEach(q => { q.m.material.color.set(c); q.sp.material.color.set(c); }); this.redLight.color.set(l); }
  updateStory(dt, inp) {
    const C = this.cine, g = this.game, cam = g.camera; C.update(dt, inp); if (this.stage !== 'plane') return; const t = C.t;
    if (t > T_PLANE) this.pickKeys(inp); if (t < T_PLANE) { setWind(0); return; }
    this.yaw -= inp.dx; this.pitch = Math.max(-1.1, Math.min(1.1, this.pitch - inp.dy)); if (t > T_GO) { const k = Math.min(1, dt * 2.5); this.yaw += (Math.PI - this.yaw) * k; this.pitch += (-0.1 - this.pitch) * k; }   // everybody looks at the open ramp
    if (t > 80.4 && this.rampK < 1) { if (this.rampK === 0) sfx.reload(); this.rampK = Math.min(1, (t - 80.4) / 2.8); } this.millerHold(dt, t); const k = this.rampK * this.rampK * (3 - 2 * this.rampK);
    this.ramp.rotation.x = THREE.MathUtils.lerp(-Math.PI / 2 + 0.25, OPEN_ANG, k); this.door.rotation.x = -k * 1.35; this.skyLight.intensity = k * 1.6; setWind(0.08 + k * 0.4, 0.3 + k * 0.3);
    if (!this.green && t > 83.6) { this.green = true; this.lampSet(0x20ff40, 0x30ff50); } this.lamps.forEach(l => l.sp.material.opacity = 0.5 + 0.5 * Math.sin(t * 8)); this.deck.material.map.offset.y -= dt * 0.19;
    if (this.rampK > 0.8 && this.pallet.visible) { const z = this.pallet.position; z.z += dt * 7; if (z.z > RAMP_Z) z.y -= (z.z - RAMP_Z) * dt * 3; if (z.z > RAMP_Z + RL + 5) this.pallet.visible = false; }
    this.pp.set(0, 0, walkZ(t)); const st = t > T_GO ? 9 : 4.2, fy = this.pp.z > RAMP_Z ? -(this.pp.z - RAMP_Z) * Math.tan(OPEN_ANG) : 0;
    cam.position.set(Math.sin(t * st * 0.5) * 0.03, fy + 1.62 + Math.abs(Math.sin(t * st * 0.5)) * 0.04, this.pp.z); cam.rotation.set(this.pitch, this.yaw, Math.sin(t * 0.8) * 0.01, 'YXZ'); cam.updateMatrixWorld();
  }
  // Miller waits by the ramp and is the first one out
  millerHold(dt, t) {
    if (!this.mil) { const m = cloneSoldier(millerTemplate(this.game)), s = new THREE.Group(), C = this.game.assets.clips; m.scale.setScalar(0.01); s.add(m); this.scene.add(s); const lamp = new THREE.PointLight(0xffd9a0, 0, 9, 1.2); lamp.position.set(-0.5, 2.5, 3.4); this.scene.add(lamp); const x = new THREE.AnimationMixer(m); this.mil = { s, x, lamp, idle: x.clipAction(C.Idle), run: x.clipAction(C.Run), going: null }; }
    const M = this.mil, go = t > 83.5; if (M.going !== go) { x0(M, go); M.going = go; if (!go) { M.s.position.set(0.8, 0, 6.3); M.s.rotation.y = Math.PI + 0.75; M.s.visible = true; } }
    if (go) { const p = M.s.position; M.s.rotation.y += (0 - Math.atan2(Math.sin(M.s.rotation.y), Math.cos(M.s.rotation.y))) * Math.min(1, dt * 9); p.z += dt * 5.6; p.x *= 1 - dt * 1.5; if (p.z > RAMP_Z) p.y = -(p.z - RAMP_Z) * Math.tan(OPEN_ANG); if (p.z > RAMP_Z + RL) { M.vy = (M.vy || 0) + 9.8 * dt; M.fall = (M.fall || 0) + M.vy * dt; p.y -= M.fall; } else M.vy = M.fall = 0; }
    M.lamp.intensity += ((t > 79 && !go ? 9 : 0) - M.lamp.intensity) * Math.min(1, dt * 3); M.x.update(dt); this.pallet.visible = false;   // a work lamp picks him out while he talks
  }
  pickKeys(inp) { if (this.picks && inp.slot >= 0 && inp.slot < this.picks.length) { this.choice = this.picks[inp.slot]; this.renderPick(); sfx.click(); } }
  setOverlay(alpha) { const el = document.getElementById('cloudFade'); if (el) el.style.opacity = alpha; }
  hint(html) { const el = document.getElementById('dropHint'); if (!el) return; el.innerHTML = html || ''; el.style.display = html ? 'block' : 'none'; }
  alt(txt) { const el = document.getElementById('altMeter'); if (!el) return; el.textContent = txt || ''; el.style.display = txt ? 'block' : 'none'; }

  update(dt, inp) {
    this.t += dt;
    if (this.stage === 'plane') this.cine && this.cine.on ? this.updateStory(dt, inp) : this.updatePlane(dt, inp);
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
    this.deck.material.map.offset.y -= dt * 0.19; // clouds rushing past
    // pallet slides out first, then the stick of jumpers
    if (this.green && this.pallet.visible) { const pz = this.pallet.position; pz.z += dt * 6; if (pz.z > RAMP_Z) pz.y -= (pz.z - RAMP_Z) * dt * 3; if (pz.z > RAMP_Z + 6) { this.palletChute.visible = true; this.palletChute.position.copy(pz).add(new THREE.Vector3(0, 1.5, 0)); }
      if (pz.z > RAMP_Z + RL + 5) this.pallet.visible = false; }
    if (this.palletChute.visible) { this.palletChute.position.z += dt * 25; this.palletChute.position.y -= dt * 4; if (this.palletChute.position.z > 120) this.palletChute.visible = false; }
    if (this.green && this.troopsJump) { this.jumpT -= dt; if (this.jumpT <= 0 && this.jumpIdx < this.troops.length && this.t > 8) { const t = this.troops[this.jumpIdx++]; t.go = true; t.mixer.stopAllAction(); if (t.run) t.run.play(); this.jumpT = 0.32; } }
    for (const t of this.troops) { t.mixer.update(dt); if (!t.go || !t.s.visible) continue; const s = t.s.position; s.z += dt * 5.5; s.x *= 1 - dt * 2;
      if (s.z > RAMP_Z) { s.y = -(s.z - RAMP_Z) * Math.tan(OPEN_ANG); } if (s.z > RAMP_Z + RL) { t.vy -= 14 * dt; s.y += t.vy * dt; s.z += dt * 10; } if (s.y < -40) t.s.visible = false; }
    this.pickKeys(inp);
    // walk around the hold
    const f = V().set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), r = V().set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const sp = inp.sprint ? 4.5 : 3; this.pp.addScaledVector(f, inp.mz * sp * dt).addScaledVector(r, inp.mx * sp * dt);
    this.pp.x = Math.max(-2.1 * HK, Math.min(2.1 * HK, this.pp.x)); const maxZ = this.rampK >= 1 ? 99 : RAMP_Z - 0.4; this.pp.z = Math.max(RAMP_Z + HK * (-16.5 - RAMP_Z), Math.min(maxZ, this.pp.z));
    let fy = 0; if (this.pp.z > RAMP_Z) fy = -(this.pp.z - RAMP_Z) * Math.tan(OPEN_ANG);
    if (this.pp.z > RAMP_Z + RL - 0.2) return this.jump();
    cam.position.set(this.pp.x, fy + 1.62 + Math.sin(this.t * 1.7) * 0.02, this.pp.z); cam.rotation.set(this.pitch, this.yaw, Math.sin(this.t * 0.8) * 0.01, 'YXZ'); cam.updateMatrixWorld();
  }
  jump() {
    const g = this.game, p = g.player; this.stage = 'fall'; this.t = 0; this.hint('고도 <b>250 m</b> 쯤에서 <kbd>/</kbd> 낙하산 펼치기 · <kbd>WASD</kbd> 방향 조종');
    this.showPick(!!this.picks);   // the weapon can still be changed until the parachute opens
    const start = this.dropPos = new THREE.Vector3(this.dropXZ[0], 0, this.dropXZ[1]); const ground = heightAt(start.x, start.z);
    p.pos.set(start.x, ground + 700, start.z); p.y = p.pos.y; this.fv = new THREE.Vector3(0, -2, -24); // still carrying the aircraft's speed (it flies north, -z)
    p.yaw = 0; p.pitch = 0.25; this.lookBackT = 1.6;
    this.c17.visible = true; this.c17.position.set(start.x, p.pos.y + 14, start.z - 40); this.c17.rotation.set(0, 0, 0); this.c17yaw = 0; this.c17bank = 0;
    this.clouds.visible = true; this.clouds.position.set(start.x, ground, start.z - 120); for (const c of this.cloudList) c.position.y = c.userData.h;
    g.hud.banner(this.picks ? 'Cole 대위: "고도 250에서 낙하산 펴라!"' : '강하!', this.picks ? 'Open your chute at 250 meters! — / 키' : '/ 키로 낙하산을 펴라 — 안 펴면 죽는다');
    if (g.chunks) g.chunks.update(p.pos.x, p.pos.z, true);
    if (this.picks && !g.mp && g.mission) for (const m of g.mission.buddies || []) m.jump(p, this.chute);   // Miller and Kang fell out right in front of you
  }
  eject(pos, vel) { // bail out of the fighter: straight into freefall, keep weapons on landing
    const g = this.game, p = g.player; this.active = true; this.stage = 'fall'; this.t = 0; this.chuteOpen = false; this.keepInv = true; this.chute.visible = false; this.cloudK = 0; this.lookBackT = 0;
    p.pos.copy(pos); p.y = pos.y; this.fv = vel.clone(); p.pitch = -0.3; sfx.boom(4); g.hud.banner('비상 탈출!', '/ 키로 낙하산을 펴라'); this.hint('<kbd>/</kbd> 낙하산 펼치기 · <kbd>WASD</kbd> 방향 조종');
  }
  // -------- freefall & canopy --------
  updateFall(dt, inp) {
    const g = this.game, p = g.player, cam = g.camera;
    p.yaw -= inp.dx; p.pitch = Math.max(-1.45, Math.min(1.0, p.pitch - inp.dy));
    if (this.lookBackT > 0) { this.lookBackT -= dt; p.pitch += (-0.6 - p.pitch) * dt * 0.8; }
    const ground = heightAt(p.pos.x, p.pos.z), alt = p.pos.y - ground;
    const f = V().set(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)), r = V().set(Math.cos(p.yaw), 0, -Math.sin(p.yaw));
    if (this.stage === 'fall') {
      if (!this.keepInv) this.pickKeys(inp);
      this.fv.y = Math.max(-52, this.fv.y - 9.8 * dt); // terminal velocity
      const steer = V().addScaledVector(f, inp.mz).addScaledVector(r, inp.mx); this.fv.x += steer.x * 9 * dt; this.fv.z += steer.z * 9 * dt;
      const hs = Math.hypot(this.fv.x, this.fv.z); const drag = hs > 16 ? 0.9 : 0.25; this.fv.x -= this.fv.x * drag * dt; this.fv.z -= this.fv.z * drag * dt;
      if (inp.chute) this.openChute();
      setWind(0.65, 0.85); g.shake = Math.max(g.shake, 0.05);
      if (alt < 255 && Math.sin(this.t * 10) > 0) this.hint('<b style="color:#ff6a5a">고도 250 m — 지금 <kbd>/</kbd> 를 눌러 낙하산을 펴라!</b>'); else if (alt < 255) this.hint(''); else if (alt < 600) this.hint('<b style="color:#ffd36a">곧 250 m — 낙하산 준비</b> (<kbd>/</kbd>)');
    } else {
      this.chuteK = Math.min(1, this.chuteK + dt * 0.65); const ck = this.chuteK * this.chuteK * (3 - 2 * this.chuteK); this.chute.scale.set(0.15 + 0.85 * ck, 0.3 + 0.7 * ck, 0.15 + 0.85 * ck);
      const fwd = inp.mz > 0 ? 8 : inp.mz < 0 ? 0.5 : 3.5; const want = f.clone().multiplyScalar(fwd).addScaledVector(r, inp.mx * 3);
      this.fv.x += (want.x - this.fv.x) * dt * 1.2; this.fv.z += (want.z - this.fv.z) * dt * 1.2; { const drag = 0.06 + 0.55 * ck; this.fv.y += (-5.5 - this.fv.y) * Math.min(1, dt * drag); } // drag builds as the canopy fills
      setWind(0.18, 0.3);
      this.chute.position.set(p.pos.x, p.pos.y + 0.6, p.pos.z); this.chute.rotation.set(Math.sin(this.t * 1.3) * 0.04 - this.fv.length() * 0.004, p.yaw, Math.sin(this.t * 0.9) * 0.05 - inp.mx * 0.12);
    }
    p.pos.addScaledVector(this.fv, dt); p.pos.x = Math.max(BOUNDS.minX + 5, Math.min(BOUNDS.maxX - 5, p.pos.x)); p.pos.z = Math.max(BOUNDS.minZ + 5, Math.min(BOUNDS.maxZ - 5, p.pos.z)); p.y = p.pos.y;
    // the aircraft flies on
    if (this.c17.visible) { const c = this.c17; if (this.t > 3) { this.c17yaw = Math.min(Math.PI / 2, this.c17yaw + dt * 0.22); this.c17bank = Math.sin(this.c17yaw * 2) * 0.45; }
      const sp = 85; c.position.x -= Math.sin(this.c17yaw) * sp * dt; c.position.z -= Math.cos(this.c17yaw) * sp * dt; c.position.y += 6 * dt; c.rotation.set(0.05, this.c17yaw, this.c17bank, 'YXZ');
      if (c.position.x < BOUNDS.minX - 400 || c.position.z < BOUNDS.minZ - 400 || this.t > 45) c.visible = false; }  // gone once it has left the map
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
    const g = this.game; if (this.chuteOpen) return; this.chuteOpen = true; this.stage = 'chute'; this.chuteK = 0; this.chute.visible = true; this.chute.scale.setScalar(0.15); this.showPick(false);
    g.shake = 0.9; sfx.reload(); g.hud.toast('낙하산 전개!'); this.hint('<kbd>W</kbd>/<kbd>S</kbd> 속도 · 마우스로 방향 · <kbd>A</kbd>/<kbd>D</kbd> 옆으로');
  }
  skip() { if (this.cine) this.cine.stop(); this.active = false; this.stage = 'done'; this.c17.visible = false; this.chute.visible = false; this.clouds.visible = false; this.pallet.visible = false; this.palletChute.visible = false; this.setOverlay(0); this.alt(''); this.hint(''); this.showPick(false); setWind(0); }
  land(vy) {
    const g = this.game, p = g.player; const ground = heightAt(p.pos.x, p.pos.z); p.pos.y = p.y = ground; p.vy = 0; p.vel.set(this.fv.x * 0.3, 0, this.fv.z * 0.3);
    this.active = false; this.stage = 'done'; this.chute.visible = false; this.clouds.visible = false; this.setOverlay(0); this.alt(''); this.hint(''); setWind(0);
    this.showPick(false);
    if (this.picks && this.choice && !this.keepInv) { const W = this.weapons[this.choice]; p.inv.fill(null); p.inv[0] = { type: this.choice, mag: W.mag, reserve: this.choice === 'rpg' ? 4 : W.mag * 4 }; if (this.choice !== 'magnum') p.inv[1] = { type: 'magnum', mag: 6, reserve: 18 }; p.cur = 0; p.grenades = 2; p.shields = 3; }
    p.loadCur(); p.switchT = 0.5; g.camera.rotation.z = 0;
    if (vy > 14) { g.hud.banner('낙하산을 펴지 않았다', '추락사…'); p.damage(999, p.pos.clone().setY(p.pos.y - 2), g); return; }
    if (vy > 9) p.damage(Math.round((vy - 9) * 14), p.pos.clone().setY(p.pos.y - 2), g); else { p.hp = Math.max(p.hp, 100); p.protectT = Math.max(p.protectT || 0, 4); }
    if (this.keepInv) { this.keepInv = false; g.hud.banner('착지 완료', '다시 진격하라'); return; }
    g.hud.banner('착지 완료', this.picks ? `${this.names[this.choice]} + 권총 — 국립중앙박물관 집결지에서 진격하라 · V: 방패 · /: 야간투시경` : '가진 건 권총뿐 — 집·벙커·잔해에서 무기를 파밍하라. / 키: 야간투시경'); sfx.objective();
    if (!this.picks) g.hud.objective(g.mission.objText, 1, 1); g.mission.lastTxt = ''; g.mission.lastStep = '';
  }
}
