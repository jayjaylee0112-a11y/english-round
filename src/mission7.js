// Map 7 "전갈부대: 훈련": everybody for himself, or two teams. Jump out of a North Korean helicopter wherever you like (Space) with a pistol, look for guns and potions, stay inside the shrinking zone, be the last one.
// Alone you play against bots. In a room the host watches and runs bots, zone and the list of what is taken; players hit each other through the host.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Mission3, nap } from './mission3.js';
import { Intro } from './intro.js';
import { toonRamp } from './assets.js';
import { heightAt, groundAt, hasLOS, collideCircle } from './world.js';
import { SIZE7, TOWNS7, THEH, rng, townAt } from './world7.js';
import { makeBattleAbrams, makeJeep } from './vehicles.js';
import { WEAPONS } from './player.js';
import { Egg7 } from './egg7.js';
import { Fun7 } from './fun7.js';
import { makeHeli, spinHeli } from './heli.js';
import { sfx, setWind } from './audio.js';

const V3 = (x, z, y) => new THREE.Vector3(x, y ?? heightAt(x, z), z), rnd = (a, b) => a + Math.random() * (b - a);
const TOTAL = 60, MAXBOTS = 48, AWAKE = 330, ASLEEP = 370;   // fighters in one game; the most bots a host runs; how near (m) a bot must be to run and shoot for real
// ---------- the zone: wait, then shrink, to a new radius. Damage per second outside grows. 9 and a half minutes in all; the circles may end anywhere on the map ----------
const R0 = 730, STAGES = [[105, 60, 330, 2], [60, 50, 205, 4], [50, 45, 118, 7], [42, 35, 58, 11], [32, 30, 24, 16], [25, 40, 0, 22]];
function zonePlan(seed) { const R = rng(seed ^ 0x5a17), L = [{ x: 0, z: 0, r: R0 }]; for (const [, , r] of STAGES) { const p = L[L.length - 1], a = R() * 6.283, m = L.length === 1 ? 270 : (p.r - r) * 0.95, d = Math.sqrt(R()) * m, lim = 455 - r * 0.72, c = v => Math.max(-lim, Math.min(lim, v)); L.push({ x: c(p.x + Math.cos(a) * d), z: c(p.z + Math.sin(a) * d), r }); } return L; }
function zoneNow(L, t) { let s = 0; for (let i = 0; i < STAGES.length; i++) { const [w, m, , dmg] = STAGES[i], A = L[i], B = L[i + 1]; if (t < s + w) return { ...A, next: B, left: s + w - t, move: false, stage: i, dmg }; s += w; if (t < s + m) { const k = (t - s) / m; return { x: A.x + (B.x - A.x) * k, z: A.z + (B.z - A.z) * k, r: A.r + (B.r - A.r) * k, next: B, left: s + m - t, move: true, stage: i, dmg }; } s += m; } const E = L[L.length - 1]; return { ...E, next: E, left: 0, move: false, stage: STAGES.length, dmg: 16 }; }

// ---------- the helicopter crosses the map, Space jumps; free fall, parachute (opens by itself at 150 m), landing ----------
const FLY = { y: 300, v: 34, open: 150 };
export class Drop7 {
  constructor(g) {
    this.game = g; const S = g.scene, none = () => { const o = new THREE.Object3D(); o.visible = false; return o; }; this.c17 = none(); this.pallet = none(); this.palletChute = none(); this.cloudList = []; this.clouds = none(); this.picks = null; this.active = false; this.stage = 'done'; this.at = null;
    this.heli = makeHeli(true); this.heli.visible = false; S.add(this.heli); this.path = { x: 0, z: 0, dx: 1, dz: 0, len: 900 };
    const A = g.assets.parachute; this.chute = new THREE.Group(); const pc = A.clone(true), b = new THREE.Box3().setFromObject(pc), k = 8 / Math.max(b.max.x - b.min.x, b.max.z - b.min.z, 0.001);
    pc.traverse(o => { if (o.isMesh) o.material = new THREE.MeshToonMaterial({ vertexColors: !!o.geometry.attributes.color, color: o.geometry.attributes.color ? 0xffffff : 0x4d5a3a, gradientMap: toonRamp, side: THREE.DoubleSide }); });
    pc.scale.setScalar(k); const b2 = new THREE.Box3().setFromObject(pc); pc.position.set(-(b2.min.x + b2.max.x) / 2, -b2.min.y, -(b2.min.z + b2.max.z) / 2); this.chute.add(pc); this.chute.visible = false; S.add(this.chute);
    // the others who jump along the way (only to look at)
    const bg = new THREE.CapsuleGeometry(0.26, 1.1, 3, 6), bm = new THREE.MeshToonMaterial({ color: 0x4a5136, gradientMap: toonRamp }); this.men = []; for (let i = 0; i < 12; i++) { const o = new THREE.Group(), c = this.chute.clone(true), b = new THREE.Mesh(bg, bm); c.visible = true; c.position.y = 0.6; o.add(b, c); o.visible = false; S.add(o); this.men.push(o); }
  }
  showPick() {} pickKeys() {}
  // the line over the map: the same for everybody in the room
  route(seed) { const R = rng(seed ^ 0x2f6e2b1); R(); const a = R() * 6.283, dx = Math.cos(a), dz = Math.sin(a), cx = (R() - 0.5) * 170, cz = (R() - 0.5) * 170, out = s => { let t = 0; while (Math.max(Math.abs(cx + dx * s * t), Math.abs(cz + dz * s * t)) < 462) t += 4; return t; }, b = out(-1), f = out(1); this.path = { x: cx - dx * b, z: cz - dz * b, dx, dz, len: b + f, seed }; this.lastT = 0; }
  // where it is T seconds after the start; draws it and the men who have jumped
  fly(T) {
    const P = this.path, s = T * FLY.v, H = this.heli, on = s < P.len + 430, g = this.game, dt = Math.max(0, Math.min(0.1, T - this.lastT)); this.lastT = T; H.visible = on; if (on) { H.position.set(P.x + P.dx * s, FLY.y + Math.sin(T * 0.7) * 0.8, P.z + P.dz * s); H.rotation.set(-0.09, Math.atan2(-P.dx, -P.dz), Math.sin(T * 0.5) * 0.03); spinHeli(H, dt); g.rotorL = Math.max(g.rotorL || 0, 0.5 * Math.max(0, 1 - H.position.distanceTo(g.camera.position) / 260)); }
    if (T < 90 && !(this.lite = !this.lite && g.frameNo % 2)) this.men.forEach((m, i) => { const t0 = (i + 1) / 13.5 * P.len / FLY.v, a = T - t0; if (a < 0) { m.visible = false; return; } const f = Math.min(a, 3.4), y = FLY.y - 2 - 4.9 * f * f - Math.max(0, a - 3.4) * 7, d = t0 * FLY.v + 26 * (1 - Math.exp(-a / 1.6)), q = (((i * 37) % 11) / 11 - 0.5) * 9 * Math.max(0, a - 2), x = P.x + P.dx * d - P.dz * q, z = P.z + P.dz * d + P.dx * q; m.visible = y > heightAt(x, z) + 1; m.position.set(x, y, z); m.children[1].visible = a > 3.2; m.children[1].scale.setScalar(Math.min(1, Math.max(0.1, a - 3.2))); m.rotation.set(a < 3.2 ? 1.3 : 0.05 * Math.sin(a * 1.4), i, 0); }); else if (T >= 90) for (const m of this.men) m.visible = false; return H.position;
  }
  start() {
    const g = this.game, p = g.player; if (!this.at) { const P = this.path; this.active = true; this.stage = 'heli'; this.t = 0; this.base = this.up = false; this.chuteOpen = false; this.chute.visible = false; this.cloudK = 0; this.lookBackT = 0; this.keepInv = false; this.fv = new THREE.Vector3(); Object.assign(p, { alive: true, hp: 100, airborne: true, yaw: Math.atan2(-P.dx, -P.dz) + 0.5, pitch: -0.3 }); p.pos.set(P.x, FLY.y, P.z); p.y = FLY.y; g.camera.fov = 74; g.camera.updateProjectionMatrix(); this.setOverlay(0); return; }
    const [x, z] = this.at, y = heightAt(x, z);   /* for the tests: straight above one place */ this.base = this.up = false; this.active = true; this.stage = 'fall'; this.t = 0; this.chuteOpen = false; this.chute.visible = false; this.cloudK = 0; this.lookBackT = 0; this.t = 0; this.keepInv = false;
    Object.assign(p, { alive: true, hp: 100, airborne: true, yaw: Math.atan2(x, z), pitch: -0.75 }); p.pos.set(x, y + 470, z); p.y = p.pos.y; this.fv = new THREE.Vector3(0, -12, 0); g.camera.fov = 74; g.camera.updateProjectionMatrix(); this.setOverlay(0);
  }
  update(dt, inp) {
    this.t += dt; const g = this.game, p = g.player, M = g.mission; if (this.t < 6 && !this.said) { this.said = true; g.hud.banner('전갈부대: 훈련', M.tm ? '팀전 — 상대 팀을 모두 쓰러뜨려라 · Last team standing' : '마지막 한 명이 될 때까지 살아남아라 · Be the last one standing'); }
    if (this.stage === 'heli') { const q = this.fly(M.t + dt), left = this.path.len / FLY.v - M.t, cam = g.camera; p.yaw -= inp.dx; p.pitch = Math.max(-1.3, Math.min(0.55, p.pitch - inp.dy)); p.pos.set(q.x, q.y - 1.5, q.z); p.y = p.pos.y; const c = Math.cos(p.pitch), D = 17; cam.position.set(q.x + Math.sin(p.yaw) * c * D, q.y + 2.4 - Math.sin(p.pitch) * D, q.z + Math.cos(p.yaw) * c * D); cam.rotation.set(p.pitch, p.yaw, 0, 'YXZ'); cam.updateMatrixWorld();
      this.alt(`고도 ${Math.round(q.y - heightAt(q.x, q.z))} m · 자동 낙하까지 ${Math.max(0, Math.ceil(left))}초`); this.hint('<b style="color:#ffd36a">원하는 곳에서 <kbd>Space</kbd> 뛰어내리기</b> · 마우스로 둘러보기'); if ((inp.skip && this.t > 0.4) || left <= 0) this.leap(left <= 0); return; }
    if (this.base && !p.alive) { p.pos.y = p.y = groundAt(p.pos.x, p.pos.z, p.pos.y); this.base = false; this.skip(); return; }   /* shot down under the parachute */
    if (this.stage === 'fall') { if (this.up) { if (this.fv.y < 1) { this.up = false; this.openChute(); } } else if (p.pos.y - heightAt(p.pos.x, p.pos.z) < FLY.open) this.openChute(); } this.updateFall(dt, inp); if (this.active) M.world.slip(p.pos, dt); if (this.stage === 'fall') this.hint(this.up ? '' : `<kbd>WASD</kbd> 방향 조종 · <kbd>/</kbd> 낙하산 펼치기 (${FLY.open} m에서 저절로 펴짐)`);
  }
  land() {
    const g = this.game, p = g.player; p.pos.y = p.y = heightAt(p.pos.x, p.pos.z); p.vy = 0; p.pitch = 0; collideCircle(g.colliders, p.pos, 0.5, 0.1, 1.7); p.vel.set(0, 0, 0); this.skip(); p.loadCur(); p.switchT = 0.5; g.camera.rotation.z = 0; p.protectT = 2; g.mission.landed = g.mission.t; g.mission.refresh(true);
    if (this.base) { this.base = false; g.hud.toast('낙하산 착지!'); return; } const T = townAt(p.pos.x, p.pos.z); g.hud.banner(T ? T[0] : '착지 완료', '가진 건 권총뿐 — 건물 1층에서 총과 탄약, 물약을 찾아라'); sfx.objective();
  }
  // out of the helicopter
  leap(auto) { const g = this.game, p = g.player, P = this.path; this.stage = 'fall'; this.t = 1; p.pos.y -= 3; p.y = p.pos.y; this.fv.set(P.dx * FLY.v * 0.55, -4, P.dz * FLY.v * 0.55); p.pitch = -0.75; sfx.reload(); g.shake = 0.5; g.hud.toast(auto ? '맵 끝이다 — 자동 낙하!' : '낙하!'); }
  // a launch pad: 55 m up, then the parachute
  launch() { const g = this.game, p = g.player; if (this.active) return; const f = 10; this.base = true; this.up = true; this.active = true; this.stage = 'fall'; this.chuteOpen = false; this.cloudK = 0; this.lookBackT = 0; this.t = 10; this.keepInv = true; p.airborne = true; p.pos.y += 0.6; p.y = p.pos.y; this.fv = new THREE.Vector3(-Math.sin(p.yaw) * f, 33, -Math.cos(p.yaw) * f); sfx.shotBoost ? sfx.shotBoost() : sfx.pickup(); g.shake = 0.7; g.hud.toast('점프대! 위에서 낙하산이 저절로 펴진다'); }
  // off a roof: the same parachute
  jump() { const p = this.game.player; if (this.active) return; this.base = true; this.up = false; this.active = true; this.stage = 'fall'; this.chuteOpen = false; this.cloudK = 0; this.lookBackT = 0; this.t = 10; this.keepInv = true; p.airborne = true; this.fv = new THREE.Vector3(p.vel.x, Math.min(-3, p.vy), p.vel.z); this.openChute(); }
  skip() { this.active = false; this.stage = 'done'; this.chute.visible = false; this.setOverlay(0); this.alt(''); this.hint(''); setWind(0); }
}
for (const k of ['updateFall', 'openChute', 'setOverlay', 'hint', 'alt']) Drop7.prototype[k] = Intro.prototype[k];

// ---------- things to pick up ----------
const KINDS = { ammo: ['탄약', 0xe0b93c], hp: ['회복 물약', 0xff4a4a], speed: ['신속 물약', 0x3fb4ff], power: ['힘 물약', 0xff9a2e], nade: ['수류탄', 0x7fae52], shield: ['방패', 0x9fb4c8] };
const GEO = {}; function itemGeo(kind) {
  if (GEO[kind]) return GEO[kind]; const L = [], add = (g, hex, x, y, z) => { g = g.index ? g.toNonIndexed() : g; g.translate(x, y, z); g.deleteAttribute('uv'); const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); L.push(g); }, C = KINDS[kind][1];
  if (kind === 'ammo') { add(new THREE.BoxGeometry(0.52, 0.3, 0.32), 0x4d5637, 0, 0.15, 0); add(new THREE.BoxGeometry(0.54, 0.06, 0.34), C, 0, 0.24, 0); add(new THREE.BoxGeometry(0.2, 0.05, 0.05), 0x2c2f22, 0, 0.34, 0); for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(0.018, 0.022, 0.14, 6), 0xd9a441, -0.15 + i * 0.1, 0.36, 0.1); }
  else if (kind === 'nade') { add(new THREE.SphereGeometry(0.12, 10, 7), 0x46572f, 0, 0.14, 0); add(new THREE.CylinderGeometry(0.04, 0.05, 0.1, 8), 0x33363a, 0, 0.28, 0); add(new THREE.BoxGeometry(0.03, 0.16, 0.06), 0x8c8f94, 0.06, 0.25, 0); }
  else if (kind === 'shield') { add(new THREE.BoxGeometry(0.5, 0.66, 0.07), 0x3a4350, 0, 0.36, 0); add(new THREE.BoxGeometry(0.26, 0.09, 0.08), 0x86b4cc, 0, 0.55, 0); add(new THREE.BoxGeometry(0.54, 0.05, 0.09), C, 0, 0.7, 0); }
  else { add(new THREE.CylinderGeometry(0.1, 0.12, 0.05, 12), 0x2b2f35, 0, 0.03, 0); add(new THREE.CylinderGeometry(0.115, 0.115, 0.2, 12), C, 0, 0.15, 0); add(new THREE.CylinderGeometry(0.045, 0.115, 0.09, 12), C, 0, 0.295, 0); add(new THREE.CylinderGeometry(0.045, 0.045, 0.07, 10), 0xdfe6ea, 0, 0.37, 0); add(new THREE.CylinderGeometry(0.055, 0.055, 0.045, 10), 0x33363a, 0, 0.42, 0); add(new THREE.BoxGeometry(0.035, 0.12, 0.012), 0xffffff, 0, 0.15, 0.116); if (kind !== 'speed') add(new THREE.BoxGeometry(0.12, 0.035, 0.012), 0xffffff, 0, 0.15, 0.116); }
  return GEO[kind] = mergeGeometries(L);
}
const GUNS = [['m4', 20], ['ak', 20], ['ar15', 7], ['k13', 7], ['m249', 4], ['amr', 7], ['rpg', 7], ['arinf', 1]], BEST = [['m4', 14], ['ak', 14], ['ar15', 10], ['k13', 9], ['m249', 7], ['amr', 9], ['rpg', 9], ['arinf', 5]], STUFF = [['ammo', 38], ['hp', 22], ['speed', 13], ['power', 11], ['nade', 9], ['shield', 6]], TYPES = ['m4', 'ak', 'ar15', 'k13', 'm249', 'amr', 'rpg', 'arinf', 'magnum', 'ci789'];
const key = c => document.body.classList.contains('touch') ? '' : ` (${c})`;   // phones have buttons, no letters
const pick = (T, R) => { let q = R() * T.reduce((a, b) => a + b[1], 0); for (const [k, w] of T) if ((q -= w) < 0) return k; return T[0][0]; };

const css = `#br{position:absolute;inset:0;pointer-events:none;font-family:"Noto Sans KR",system-ui,sans-serif;color:#fff}
#brMap{position:absolute;right:20px;top:86px;width:176px;height:176px;border-radius:10px;border:2px solid rgba(255,255,255,.35);background:#2a251c;box-shadow:0 4px 18px rgba(0,0,0,.45);pointer-events:auto}
#br.big #brMap{right:50%;top:50%;transform:translate(50%,-50%);width:min(78vh,78vw);height:min(78vh,78vw);z-index:5}
#brZone{position:absolute;right:20px;top:270px;width:176px;text-align:center;font:800 13px/1.35 "Noto Sans KR",system-ui;text-shadow:0 1px 3px #000} #brZone b{color:#7fd0ff;font-size:17px} #brZone.out{color:#ff9b8c}
#brFade{position:absolute;inset:0;background:#000;opacity:0;transition:opacity .3s}
#br.big #brZone{visibility:hidden} #brBlue{position:absolute;inset:0;background:radial-gradient(transparent 35%,rgba(40,90,255,.5));opacity:0;transition:opacity .35s}
#brBag{position:absolute;right:20px;bottom:178px;display:flex;gap:7px} .brP{position:relative;pointer-events:auto;width:54px;height:58px;border-radius:9px;border:2px solid rgba(255,255,255,.28);background:rgba(12,16,20,.62);color:#fff;text-align:center;font:800 10px/1.2 "Noto Sans KR",system-ui;padding:5px 0 0} .brP i{display:block;width:16px;height:21px;margin:0 auto 3px;border-radius:4px 4px 6px 6px} .brP u{position:absolute;right:4px;top:2px;font:900 14px/1 system-ui;text-decoration:none;color:#ffe08a} .brP em{position:absolute;left:4px;top:3px;font:800 10px/1 system-ui;color:#bcd} .brP.no{opacity:.42} .brP.on{border-color:#ffe08a;box-shadow:0 0 12px rgba(255,210,100,.7)}
body.touch #brMap{width:112px;height:112px;top:52px;right:calc(env(safe-area-inset-right,0px) + 100px)} body.touch #brZone{width:112px;top:168px;right:calc(env(safe-area-inset-right,0px) + 100px);font-size:10.500px} body.touch #brZone b{font-size:13px} body.touch #brBag{right:auto;left:calc(env(safe-area-inset-left,0px) + 10px);bottom:auto;top:84px;gap:5px} body.touch.br7 #tcZone{height:calc(100% - 138px)} body.touch .brP{width:46px;height:48px;font-size:9px} body.touch .brP i{height:15px;width:12px} body.touch .brP em{display:none}
body.br7 #killfeed{right:212px}
body.touch.br7 #killfeed{right:calc(env(safe-area-inset-right,0px) + 220px);top:56px}
body.spectator #brBag,body.spectator #brBlue{display:none}`;

export const soloMode = () => { try { return localStorage.getItem('duty7mode') || 'solo'; } catch (e) { return 'solo'; } };
window.__zone = zonePlan;   /* for the tests */
export class Mission7 extends Mission3 {
  constructor(g) {
    super(g); this.br = true; this.world = g.waste; this.CPS = [[0, 0, '훈련장']]; this.ROUTE = [[0, 0]]; this.regen = 0.3; this.items = []; this.nkVsUnit = 0.2; this.allyTankInf = 1; this.cpIndex = 0; this.cpObjs = []; this.factories = [];
    // the wall of the zone: a tall blue curtain
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: { t: { value: 0 }, r: { value: 1 } },
      vertexShader: 'varying vec2 u; varying float d; void main(){ u = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); d = -mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying vec2 u; varying float d; uniform float t; uniform float r; void main(){ float a = u.x * r * 0.9, h = u.y * 34.0; float g = max(smoothstep(0.93, 1.0, fract(a)), smoothstep(0.93, 1.0, fract(h - t * 0.35))); float w = 0.5 + 0.5 * sin(h * 1.7 + t * 1.6 + sin(a * 2.0)); float k = (0.2 + 0.14 * w + g * 0.3 * smoothstep(260.0, 30.0, d)) * (1.0 - u.y * 0.75); gl_FragColor = vec4(mix(vec3(0.12, 0.32, 1.0), vec3(0.45, 0.8, 1.0), g * 0.7 + w * 0.2), k); }' });
    m.userData.outlineParameters = { visible: false }; const geo = new THREE.CylinderGeometry(1, 1, 1, 128, 1, true); geo.translate(0, 0.5, 0); this.wall = new THREE.Mesh(geo, m); this.wall.frustumCulled = false; this.wall.renderOrder = 4; g.scene.add(this.wall);
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st); const el = this.el = document.createElement('div'); el.id = 'br'; el.innerHTML = '<div id="brFade"></div><div id="brBlue"></div><canvas id="brMap" width="352" height="352"></canvas><div id="brZone"></div><div id="brBag">' + [['hp', '회복', 'U'], ['speed', '신속', 'I'], ['power', '힘', 'O']].map(([k, n, c]) => `<button type="button" class="brP" data-k="${k}"><em>${c}</em><u>0</u><i style="background:#${KINDS[k][1].toString(16).padStart(6, '0')}"></i>${n}</button>`).join('') + '</div>'; document.getElementById('hud').appendChild(el); document.body.classList.add('br7');
    this.map = el.querySelector('#brMap'); this.map.onpointerdown = e => { e.stopPropagation(); this.big(); }; for (const b of el.querySelectorAll('.brP')) b.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); this.drink(b.dataset.k); };
    addEventListener('keydown', e => { const n = g.player && g.player.nearUse; if (e.code === 'KeyE' && !e.repeat && g.state === 'play' && n && n.door) { e.stopImmediatePropagation(); n.act(); } }, true);
    addEventListener('keydown', e => { if (e.repeat || g.state !== 'play') return; const k = { KeyU: 'hp', KeyI: 'speed', KeyO: 'power' }[e.code]; if (k) this.drink(k); else if (e.code === 'KeyN' && !(g.mp && g.mp.isHost)) this.big(); });
    this.fun7 = new Fun7(g, this); this.kinds7 = { g: k => TYPES.indexOf(k), mag: k => WEAPONS[k].mag, s: k => 100 + Object.keys(KINDS).indexOf(k), n: k => KINDS[k][0] };
    this.back = this.drawBack(); const lab = document.getElementById('enemyBox'); if (lab && lab.firstChild) lab.firstChild.textContent = '남은 상대';
  }
  // ---------- ladders, zip lines, emergency doors ----------
  useNear(p, inp) {
    const g = this.g, W = this.world, H = W.home, near = (q, r) => Math.hypot(p.pos.x - q.x, p.pos.z - q.z) < r && Math.abs(p.y - q.y) < 1.4; if (p.climb) return { text: '놓기 — W 위로 · S 아래로', act: () => {} }; if (p.zip || p.inVehicle) return null;
    if (p.airborne && inp && p.y - groundAt(p.pos.x, p.pos.z, p.y) > 13) { if (inp.chute) g.intro.jump(); else if (!this.hintT || g.elapsed - this.hintT > 6) { this.hintT = g.elapsed; g.hud.toast(document.body.classList.contains('touch') ? '행동 버튼 — 낙하산!' : '/ 또는 Z — 낙하산을 펴라!'); } return { text: '낙하산 펴기', act: () => g.intro.jump() }; }
    { const s = this.fun7.near(p); if (s) return s; } if (near(H.roofDoor, 2)) return { door: true, text: '비상구 문 열기', act: () => this.through(H.inDoor, H.yaw + Math.PI) }; if (near(H.inDoor, 1.5)) return { door: true, text: '비상구 — 옥상으로', act: () => this.through(H.roofDoor, H.yaw + Math.PI) };
    { let best = null, bd = -9; const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), down = W.ladders.some(L => L.name && Math.abs(p.y - L.top) < 1 && Math.hypot(p.pos.x - L.x, p.pos.z - L.z) < 2.2 && (L.x - p.pos.x) * fx + (L.z - p.pos.z) * fz > 0.5); /* on a watchtower: looking at the ladder means the ladder */ if (!down) for (const z of W.zips) for (const s of [1, -1]) { const A = s > 0 ? z.pa : z.pb, B = s > 0 ? z.pb : z.pa; if (!near(A, 2.6)) continue; const d = ((B.x - A.x) * fx + (B.z - A.z) * fz) / Math.hypot(B.x - A.x, B.z - A.z); if (d > bd) { bd = d; best = { text: `짚라인 타기 → ${s > 0 ? z.nb : z.na}`, act: () => this.board7(p, z, s) }; } } if (best) return best; }   /* several lines on one roof: the one you look at */
    for (const L of W.ladders) if (Math.hypot(p.pos.x - L.x, p.pos.z - L.z) < 2.2) { const top = Math.abs(p.y - L.top) < 1; if (top || p.y < L.mid + 1) return { text: top ? '사다리로 내려가기' : `사다리로 ${L.name || '옥상'}까지 (${Math.round(L.top - L.base)} m)`, act: () => { p.climb = L; p.vel.set(0, 0, 0); p.vy = 0; if (top) p.y = L.top - 0.6; p.yaw = L.yaw ?? W.home.yaw + Math.PI; p.pitch = top ? -0.5 : 0.5; g.hud.toast(document.body.classList.contains('touch') ? '스틱 위로 · 아래로 · 행동 버튼으로 내리기' : 'W 위로 · S 아래로 · Z 층에서 내리기'); } }; }
    return null;
  }
  through(to, yaw) { const g = this.g, p = g.player, f = this.el.querySelector('#brFade'); if (this.doorT && g.elapsed - this.doorT < 1.2) return; this.doorT = g.elapsed; f.style.opacity = 1; sfx.reload(); g.later(() => { if (p.alive) { p.pos.set(to.x, to.y, to.z); p.y = to.y; p.vy = 0; p.vel.set(0, 0, 0); p.yaw = yaw; p.pitch = 0; this.refresh(true); } f.style.opacity = 0; }, 320); }
  board7(p, z, s) { p.zip = { a: s > 0 ? z.a : z.b, b: s > 0 ? z.b : z.a, to: s > 0 ? z.pb : z.pa, t: 0, v: 4 }; const Z = p.zip; p.yaw = Math.atan2(Z.a.x - Z.b.x, Z.a.z - Z.b.z); p.pitch = Math.max(-0.4, Math.min(0.5, (Z.b.y - Z.a.y) / 90)); p.vel.set(0, 0, 0); p.vy = 0; sfx.pickup(); setWind(0.3, 0.5); }
  zipRide(p, dt) { const z = p.zip, L = z.a.distanceTo(z.b), left = (1 - z.t) * L; z.v = left < 14 ? Math.max(6, z.v - dt * 22) : Math.min(20, z.v + dt * 14); z.t = Math.min(1, z.t + z.v * dt / L); p.pos.lerpVectors(z.a, z.b, z.t); p.y = p.pos.y; p.airborne = false; if (z.t >= 1) { p.zip = null; setWind(0); p.pos.copy(z.to); p.y = z.to.y; p.vy = 0; p.vel.set(0, 0, 0); } }
  climbMove(p, dt, inp) { const L = p.climb, k = Math.min(1, dt * 10); p.sprint = p.crouch = false; p.speed2d = 0; p.pos.x += (L.x - p.pos.x) * k; p.pos.z += (L.z - p.pos.z) * k; p.vy = 0; p.y += inp.mz * 4.2 * (p.boost || 1) * dt; const off = y => { p.climb = null; p.y = y; p.vel.set(0, 0, 0); if (y === L.top) { if (L.tx !== undefined) { p.pos.x = L.tx; p.pos.z = L.tz; } this.refresh(true); } }; if (p.y >= L.top) { p.y = L.top; this.topT = (this.topT || 0) + dt; if (this.topT > 0.6 || !inp.mz) { this.topT = 0; off(L.top); } } /* a moment on the last rung: with W still held nobody runs over the edge */ else if (p.y <= L.base) { p.y = L.base; if (inp.mz < 0 || inp.interact) off(L.base); } /* standing on the lowest rung is still holding on */ else if (inp.interact) { const y = Math.abs(p.y - L.mid) < 1.3 ? L.mid : p.y < L.base + 1.3 ? L.base : -1; if (y >= 0) off(y); else this.g.hud.toast('여기서는 내릴 수 없다'); } p.pos.y = p.y; p.airborne = false; inp.interact = false; }
  big() { this.el.classList.toggle('big'); this.mapT = 0; }
  get playerDmg() { return 0.6; }
  get power() { return this.fx.power > 0 ? 1.5 : 1; }
  clientSetup() {}
  drink(k) {
    const g = this.g, p = g.player; if (!p.alive || g.state !== 'play' || (g.intro && g.intro.active)) return; if (!this.bag[k]) { g.hud.toast(KINDS[k][0] + '이 없어요 — 건물 1층에서 찾아라'); return; }
    if (k === 'hp') { if (p.hp >= 100) { g.hud.toast('체력이 가득해요'); return; } this.heal = Math.min(100, (this.heal || 0) + 55); } else this.fx[k] = 25; this.bag[k]--; sfx.pickup(); g.hud.toast(k === 'hp' ? '회복 물약 · 체력 +55' : k === 'speed' ? '신속 물약 · 25초 동안 40% 빠르게' : '힘 물약 · 25초 동안 공격력 1.5배'); this.bagSig = '';
  }
  // ---------- a new game ----------
  setup() {
    const g = this.g, W = this.world; this.clearAll(); g.allies = []; for (const q of this.items) g.scene.remove(q.o); this.items = []; this.pickups = []; for (const v of g.vehicles || []) { g.scene.remove(v.root); if (v.glint) g.scene.remove(v.glint); }
    const mp = g.mp, seed = this.seed = mp && mp.code ? [...String(mp.code)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) : (Math.random() * 4294967296) >>> 0, R = rng(seed); R(); R();
    Object.assign(this, { t: 0, zt: 0, done: false, won: false, phase: 0, capture: 0, cullT: 0, sleepT: 0, combatT: 3, botT: 0, colT: 0, hudT: 0, mapT: 0, heal: 0, bag: { hp: 0, speed: 0, power: 0 }, fx: { speed: 0, power: 0 }, taken: new Set(), extra: [], extraN: 0, landed: undefined, lastHit: null, wid: '', feed: null, al2: null, rank: 0, dead: new Set(), feedN: 0, lastBy: {}, total: 0, ann: -1, bagSig: '', pool: { nk: [], rok: [], us: [] } });
    if (!this.egg) this.egg = new Egg7(g, W.home); this.egg.reset(); g.player.climb = null;
    this.plan = zonePlan(seed); this.zone = zoneNow(this.plan, 0); this.tm = mp ? mp.mode === 'team' : soloMode() === 'team'; this.me = this.tm ? (mp ? mp.team || 1 : 1) : 0;
    // everybody rides in the same helicopter
    if (g.intro) { g.intro.said = false; g.intro.at = null; g.intro.route(seed); }
    // loot: the same list on every computer, numbered
    let id = 0; const put = (k, x, z, y) => { const n = id++; if (WEAPONS[k]) this.spawnDrop({ type: k, mag: WEAPONS[k].mag, reserve: k === 'rpg' ? 2 : WEAPONS[k].mag * 2, lid: n, atY: y || undefined }, V3(x, z, y || undefined)); else this.addItem(k, x, z, n, y ? y + 0.06 : undefined); };
    for (const [x, z, kind, y] of W.loot) { const q = R(), good = kind === 'H' ? 0.6 : 0.4; if (q < good) { const k = pick(kind === 'H' ? BEST : GUNS, R); put(k, x, z, y); if (R() < 0.75) put('ammo', x + 0.9, z + 0.4, y); } else put(pick(STUFF, R), x, z, y); if (R() < 0.4) put(pick(STUFF, R), x - 0.8, z - 0.5, y); }
    this.nLoot = id;
    // tanks and Humvees with nobody in them
    g.colliders.length = 0; const cars = W.cars.slice(); g.vehicles = []; for (let i = 0; i < 9 && cars.length; i++) { const [x, z, a] = cars.splice((R() * cars.length) | 0, 1)[0], tank = i < 3, v = tank ? makeBattleAbrams(g, V3(x, z), a, [], '전차') : makeJeep(g, V3(x, z), a, '험비', false); v.hp = v.maxHp = tank ? 520 : 260; v.drivable = true; v.bigGun = tank; v.think = () => {}; v.idle = true; if (tank) { v.maxSpeed = 9; v.revSpeed = 4; v.turn = 0.85; } else { v.maxSpeed = 18; v.revSpeed = 7; } g.vehicles.push(v); }
    for (const v of g.vehicles) { const hurt = v.damage; v.damage = (n, gm, by) => { if (gm.mp && gm.mp.isClient && !gm.mp.applying) { if (!v.dead) gm.mp.hitVehicle(v, n); return; } hurt.call(v, n, gm, by); }; }
    this.vehBox = g.vehicles.map(v => v.box); g.covers = []; g.colliders.push(...this.vehBox); this.botsLeft = mp ? (mp.isHost ? -1 : 0) : TOTAL - 1; this.fun7.reset(seed, this.plan, zoneNow); if (!mp) this.makeBots(TOTAL - 1);
    this.objText = this.tm ? '상대 팀을 모두 쓰러뜨려라' : '마지막까지 살아남아라'; g.hud.objective(this.objText, 1, 1); document.getElementById('objStep').textContent = '전갈부대: 훈련' + (this.tm ? ' · 팀전' : ' · 개인전'); this.refresh(true); this.world.show(g.player.pos, 1500);
  }
  // team game: the bots fill up both teams to the same size
  makeBots(n) { const g = this.g, mp = g.mp, C = [0, mp ? mp.avatarList().filter(a => a.squad !== 2).length : 1, mp ? mp.avatarList().filter(a => a.squad === 2).length : 0]; for (let i = 0; i < n; i++) { const boss = i === n - 1, sq = this.tm ? (C[1] <= C[2] ? 1 : 2) : 0; C[sq]++; let x, z, k = 0; do { x = boss ? -2 + rnd(-30, 30) : rnd(-450, 450); z = boss ? -19 + rnd(-30, 30) : rnd(-450, 450); } while (!this.world.okSpot(x, z) && k++ < 400); const best = i % 5 === 4, e = this.unit('nk', x, z, Math.random() * 6, { name: (best ? '정예 봇 ' : '봇 ') + (i + 1), accuracy: best ? 0.7 : 0.42 + Math.random() * 0.2, damage: best ? 12 : 10, range: best ? 130 : 105, runSpeed: 5 + Math.random() * 0.9, alertAlways: true, noGrenade: Math.random() < 0.45 }); e.bot = true; e.squad = sq; e.hp = best ? 150 : 100; if (boss) { e.boss = true; e.name = '전갈 대장'; e.hp = 420; e.cfg.accuracy = 0.8; e.cfg.damage = 13; e.cfg.range = 130; } g.enemies.push(e); nap(e, g); } this.total = n; this.botsLeft = n; }
  addItem(kind, x, z, lid, y) { const g = this.g, o = new THREE.Mesh(itemGeo(kind), this.itemMat || (this.itemMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp, emissive: 0x222222 }))); o.scale.setScalar(kind === 'ammo' ? 1.15 : 1.5); y = y ?? heightAt(x, z) + 0.06; o.position.set(x, y, z); o.rotation.y = x; o.visible = false; const s = new THREE.Sprite((this.glowM = this.glowM || {})[kind] || (this.glowM[kind] = new THREE.SpriteMaterial({ map: g.fx.glowTex, color: KINDS[kind][1], transparent: true, depthWrite: false, opacity: 0.55 }))); s.position.y = 0.2; s.scale.setScalar(0.9); o.add(s); g.scene.add(o); this.items.push({ kind, x, z, y, lid, o }); }
  // ---------- picking up, dropping ----------
  spawnDrop(item, pos) {
    const mp = this.g.mp; if (item.lid === undefined) { if (mp && mp.isClient) { mp.toHost({ t: 'dl', k: TYPES.indexOf(item.type), m: item.mag, r: item.reserve, x: +pos.x.toFixed(1), z: +pos.z.toFixed(1), y: +(item.atY || 0).toFixed(1) }); return; } this.newExtra(TYPES.indexOf(item.type), item.mag, item.reserve, pos.x, pos.z, item.atY); return; }
    super.spawnDrop(item, pos); const d = this.drops[this.drops.length - 1]; d.obj.visible = false;
  }
  // thrown away or left by the dead: numbered 5000 and up by the host
  newExtra(k, m, r, x, z, y) { const e = [5000 + this.extraN++, k, m, r, Math.round(x * 10) / 10, Math.round(z * 10) / 10, Math.round((y ?? heightAt(x, z)) * 10) / 10]; this.extra.push(e); if (this.extra.length > 44) this.gone(this.extra[0][0]); this.showExtra(e, y); }
  showExtra([lid, k, m, r, x, z, h], y) { y = y ?? h; if (k < 100) super.spawnDrop({ type: TYPES[k], mag: m, reserve: r, lid, atY: y }, V3(x, z)); else this.addItem(Object.keys(KINDS)[k - 100], x, z, lid, y); }
  gone(lid) { this.taken.add(lid); let i = this.extra.findIndex(e => e[0] === lid); if (i >= 0) this.extra.splice(i, 1); i = this.drops.findIndex(d => d.lid === lid); if (i >= 0) { this.g.scene.remove(this.drops[i].obj); this.drops.splice(i, 1); } i = this.items.findIndex(d => d.lid === lid); if (i >= 0) { this.g.scene.remove(this.items[i].o); this.items.splice(i, 1); } }
  took(lid) { this.taken.add(lid); const mp = this.g.mp; if (mp && mp.isClient) mp.toHost({ t: 'lt', i: lid }); else this.gone(lid); }
  takeDrop(d) { const p = this.g.player, same = p.inv.find((w, i) => w && w.type === d.type); if (same) { p.saveCur(); same.reserve = Math.min(WEAPONS[d.type].maxRes, same.reserve + d.mag + d.reserve); p.loadCur(); this.g.scene.remove(d.obj); this.drops.splice(this.drops.indexOf(d), 1); sfx.pickup(); this.g.hud.toast(WEAPONS[d.type].name + ' 탄약만 챙겼다'); this.took(d.lid); return; } const n = this.drops.length; super.takeDrop(d); if (this.drops.length < n) this.took(d.lid); }
  itemStep() {
    const g = this.g, p = g.player; if (!p.alive || p.inVehicle || g.intro.active) return;
    for (let i = this.items.length - 1; i >= 0; i--) { const q = this.items[i]; if (Math.abs(q.x - p.pos.x) > 1.3 || Math.abs(q.z - p.pos.z) > 1.3 || Math.abs(q.y - p.pos.y) > 1.8) continue; if (q.kind === 'ammo') { this.refill(0, 1); p.saveCur(); for (const w of p.inv) if (w && w.type !== 'rpg') w.reserve = Math.min(WEAPONS[w.type].maxRes, w.reserve + WEAPONS[w.type].mag * 2); p.loadCur(); g.hud.toast('탄약을 챙겼다'); } else if (q.kind === 'nade') { if (p.grenades >= 5) continue; p.grenades++; g.hud.toast('수류탄 +1' + key('G')); } else if (q.kind === 'shield') { p.shields++; g.hud.toast('방패 +1' + key('V')); } else { if (this.bag[q.kind] >= 6) continue; this.bag[q.kind]++; g.hud.toast(`${KINDS[q.kind][0]} +1${key({ hp: 'U', speed: 'I', power: 'O' }[q.kind])}`); }
      sfx.pickup(); this.items.splice(i, 1); g.scene.remove(q.o); this.took(q.lid); }
  }
  addEnemyDrop(rifle) { this.g.scene.remove(rifle); }
  leaveLoot(pos, guns) { for (const [k, m, r] of guns) this.newExtra(k, m, r, pos.x + rnd(-0.9, 0.9), pos.z + rnd(-0.9, 0.9)); }
  // ---------- who is alive ----------
  bots() { return this.g.enemies.filter(e => e.bot && !e.dead).length; }
  alive() { const mp = this.g.mp; if (mp && mp.isClient) return (mp.meta && mp.meta.al) || 1; if (mp) return this.bots() + mp.avatarList().filter(a => a.has && a.alive).length; return this.bots() + (this.g.player.alive ? 1 : 0); }
  enemyLeft() { if (this.tm) { const s = this.sides(); return this.me === 2 ? s[0] : s[1]; } return Math.max(0, this.alive() - (this.g.player.alive ? 1 : 0)); }
  // team game: how many are left in team 1 and 2
  sides() { const g = this.g, mp = g.mp; if (mp && mp.isClient) return this.al2 || [1, 1]; const s = [0, 0]; for (const e of g.enemies) if (e.bot && !e.dead) s[e.squad === 2 ? 1 : 0]++; if (mp) { for (const a of mp.avatarList()) if (a.has && a.alive) s[a.squad === 2 ? 1 : 0]++; } else if (g.player.alive) s[0]++; return s; }
  pal(u) { return !!this.tm && !!u && u !== this.g.player && u.squad === this.me; }
  endText(win) { const mp = this.g.mp; if (mp && mp.isHost) return '게임 끝'; return this.tm ? win ? '우리 팀 승리!' : this.g.player.alive ? '우리 팀 패배' : '탈락' : win ? '최후의 생존자! 1위' : `${this.rank || 2}위`; }
  foes() { const g = this.g; if (this.foeF === g.frameNo && this.foeL) return this.foeL; this.foeF = g.frameNo; const L = g.mp ? [...g.enemies, ...g.mp.avatarList()] : g.enemies; return this.foeL = this.tm && !(g.mp && g.mp.isHost) ? L.filter(e => e.squad !== this.me) : L; }   /* your bullets pass through your own team */
  hostiles(who) { const g = this.g; if (this.hosF !== g.frameNo) { this.hosF = g.frameNo; const l = g.enemies.filter(e => !e.dead && !e.sleep); if (g.player.alive && !(g.mp && g.mp.isHost) && !(g.intro && g.intro.active && !g.intro.base)) { g.player.squad = this.me; l.push(g.player); } if (g.mp && g.mp.isHost) l.push(...g.mp.targets()); this.hosL = l; this.hosT = this.tm ? [l, l.filter(u => u.squad !== 1), l.filter(u => u.squad !== 2)] : null; } return this.hosT && who ? this.hosT[who.squad || 0] : this.hosL; }
  botDied(e) { if (e.gone7) return; e.gone7 = true; const k = Math.random() < 0.5 ? 1 : 0; if (!(this.g.mp && this.g.mp.isClient) && e.boss) { this.leaveLoot(e.pos, [[TYPES.indexOf('arinf'), 40, 120], [101, 0, 0], [103, 0, 0]]); this.g.hud.toast('전갈 대장이 쓰러졌다 — AR-INF를 떨어뜨렸다!'); return; } if (!(this.g.mp && this.g.mp.isClient)) this.leaveLoot(e.pos, [[k, WEAPONS[TYPES[k]].mag, 60], [100 + [0, 1, 1, 2, 3][(Math.random() * 5) | 0], 0, 0]]); }
  onUnitKilled(v, by) { this.say7(by && by.name || '자기장', v.name); }
  say7(a, b) { if (this.g.mp && this.g.mp.isHost) { this.feed = [++this.feedN, a, b]; } this.g.hud.kill(b, false, 'squad', false, a); }
  onDeath() { // you are out
    const g = this.g, p = g.player, mp = g.mp; this.rank = Math.max(2, this.alive() + (mp ? 0 : 1)); if (mp) { const by = this.lastHit && g.elapsed - this.lastHit.t < 12 ? this.lastHit : null; this.rank = Math.max(2, (mp.meta && mp.meta.al) || 2); p.saveCur(); const best = p.inv.filter(w => w && w.type !== 'magnum').sort((a, b) => WEAPONS[b.type].dmg - WEAPONS[a.type].dmg)[0]; mp.toHost({ t: 'dead', p: mp.id, by: by ? by.id : '', bn: by ? by.name : '자기장', x: +p.pos.x.toFixed(1), z: +p.pos.z.toFixed(1), g: best ? [TYPES.indexOf(best.type), best.mag, best.reserve] : 0 }); }
    g.hud.banner(this.tm ? '탈락 — 남은 우리 팀을 응원하자' : `${this.rank}위로 탈락`, this.lastHit && g.elapsed - this.lastHit.t < 12 ? `${this.lastHit.name || '상대'}에게 당했다` : '자기장을 조심하자'); g.later(() => g.end(false), 2600);
  }
  checkWin() {
    const g = this.g, mp = g.mp; if (this.done || (mp && mp.isClient)) return; const n = this.alive(), people = mp ? mp.avatarList().filter(a => a.has) : null; if (mp && (this.t < 25 || !people.length)) return;
    if (this.tm) { const s = this.sides(), w = !s[1] ? 1 : !s[0] ? 2 : 0; if (!w || this.t < 5) return; this.done = true; this.won = true; this.wid = 'T' + w; if (!mp) { this.won = w === 1; g.hud.banner(w === 1 ? '우리 팀 승리!' : '우리 팀 패배', 'Last team standing'); sfx.objective(); g.later(() => g.end(w === 1), 2600); } else { g.hud.banner('게임 끝', `${w}팀 승리!`); g.later(() => g.end(true), 6000); } return; }
    if (!mp) { if (n <= 1 && g.player.alive && this.t > 5) { this.done = this.won = true; g.hud.banner('최후의 생존자!', 'You are the last one standing'); sfx.objective(); g.later(() => g.end(true), 2600); } return; }
    const L = people.filter(a => a.alive); if (n <= 1 || !L.length) { this.done = this.won = true; this.wid = n <= 1 && L.length ? L[0].id : '-'; g.hud.banner('게임 끝', L.length ? L[0].name + ' 님이 마지막까지 살아남았다!' : '봇이 이겼다'); g.later(() => g.end(true), 6000); }
  }
  // ---------- the room ----------
  metaExtra() { const N = Math.ceil(this.nLoot / 6); let s = ''; for (let i = 0; i < N; i++) { let c = 0; for (let b = 0; b < 6; b++) if (this.taken.has(i * 6 + b)) c |= 1 << b; s += String.fromCharCode(48 + c); } return { cp: 0, zt: Math.floor(this.zt / 4) * 4, al: this.alive(), lt: s, dr: this.extra.length ? this.extra : null, wid: this.wid || '', kf: this.feed || null, md: this.tm ? 'team' : 'solo', ta: this.tm ? this.sides() : null, sp: this.fun7.mask() }; }
  applyExtra(m) {
    if (m.md && (m.md === 'team') !== this.tm) { this.tm = m.md === 'team'; this.me = this.tm ? this.g.mp.team || 1 : 0; } if (m.ta) this.al2 = m.ta; if (m.sp) this.fun7.sync(m.sp); if (m.zt !== undefined && Math.abs(m.zt - this.zt) > 6) this.zt = m.zt; if (m.lt && m.lt !== this.ltWas) { this.ltWas = m.lt; for (let i = 0; i < m.lt.length; i++) { const c = m.lt.charCodeAt(i) - 48; if (c) for (let b = 0; b < 6; b++) if (c >> b & 1 && !this.taken.has(i * 6 + b)) this.gone(i * 6 + b); } }
    const D = m.dr ? Object.values(m.dr) : [], have = new Set(D.map(e => e[0])); for (const e of D) if (!this.taken.has(e[0]) && !this.extra.some(q => q[0] === e[0])) { this.extra.push(e); this.showExtra(e); } for (const e of [...this.extra]) if (!have.has(e[0])) this.gone(e[0]);
    if (m.kf && m.kf[0] !== this.feedN) { const first = !this.feedN; this.feedN = m.kf[0]; if (!first || m.kf[0] === 1) this.g.hud.kill(m.kf[2], false, 'squad', false, m.kf[1]); }
  }
  winner(m) { return this.tm ? m.wid === 'T' + this.me : m.wid === this.g.mp.id; }
  // host: what players report
  event(ev) {
    const g = this.g, mp = g.mp, av = mp.avatars.get(ev.p);
    if (ev.t === 'lt') { if (!this.taken.has(ev.i)) this.gone(ev.i); } else if (ev.t === 'dl') this.newExtra(ev.k, ev.m, ev.r, ev.x, ev.z, ev.y); else if (ev.t === 'sp') this.fun7.open(ev.i);
    else if (ev.t === 'pp') { const a = mp.avatars.get(ev.to); if (a && a.alive && !a.inPlane && !(this.tm && av && av.squad === a.squad)) mp.toPlayer(ev.to, { t: 'd', n: ev.n, x: ev.x, y: ev.y, z: ev.z, by: ev.p, bn: av ? av.name : '' }); }
    else if (ev.t === 'dead') { if (this.dead.has(ev.p)) return; this.dead.add(ev.p); if (av) { av.alive = false; av.hp = 0; } this.say7(ev.bn || '자기장', av ? av.name : '대원'); if (ev.by && mp.avatars.has(ev.by)) mp.toPlayer(ev.by, { t: 'pk', n: av ? av.name : '상대' }); this.leaveLoot(V3(ev.x, ev.z), [...(ev.g ? [ev.g] : []), [100, 0, 0], [101, 0, 0]]); }
    else return false; return true;
  }
  hostVehicles() { const g = this.g; for (const v of g.vehicles) v.by = null; for (const a of g.mp.avatarList()) { const c = a.car; if (!c || !a.alive) continue; const v = g.vehicles[c[0]]; if (!v || v.dead) continue; v.by = a.id; v.pos.x = a.tgt.x; v.pos.z = a.tgt.z; v.yaw = c[1]; v.turretYaw = c[2]; } }
  busy(v) { const mp = this.g.mp; return !!mp && mp.avatarList().some(a => a.alive && a.flags & 64 && Math.hypot(a.tgt.x - v.pos.x, a.tgt.z - v.pos.z) < 7); }
  // ---------- explosions hurt everybody ----------
  splash(pos, R, dInf, dVeh, src, direct) {
    const g = this.g, p = g.player, up = pos.clone().setY(pos.y + 0.4), mine = src === 'player' || src === 'playerTank', mp = g.mp; if (mine && mp && mp.isClient) mp.noteBoom(pos); if (p.alive && !(mp && mp.isHost)) { const d = pos.distanceTo(p.chest()); if (d < R && hasLOS(g.colliders, up, p.chest())) { if (!mine) this.lastHit = null; p.damage(Math.round(dInf * (mine ? 0.5 : 0.75) * (1 - d / R)), pos, g); } }
    if (!(mp && mp.isClient && !mine)) for (const e of this.foes()) { if (e.dead || e.sleep) continue; const c = e.pos.clone().setY(e.pos.y + 1), d = pos.distanceTo(c); if (d < R && hasLOS(g.colliders, up, c)) { const k = e.damage(Math.round(dInf * (1 - d / R)), pos, g); if (mine) g.hud.hitmarker(k, false); if (k && mine) { p.kills++; g.onKill(e, false, src); } } }
    if (dVeh || src === 'playerTank') for (const v of g.vehicles) { if (v.dead || v === direct || v === p.inVehicle) continue; const c = v.box.clampPoint(pos, new THREE.Vector3()); if (c.distanceTo(pos) < 2.6) v.damage(dVeh || 170, g, mine); } if (direct && dVeh) direct.damage(dVeh, g, mine);
  }
  // ---------- bots ----------
  go(e, to) { const P = this.world.path(e.pos, to); e.cfg.route = P; e.cfg.ri = 0; e.cfg.goal = P[0]; if (!e.sleep && e.state !== 'peek') e.setState('advance', this.g); }
  // who fired since the last look? bots near by come to see
  noise() { const g = this.g, p = g.player, mp = g.mp, L = []; if (mp && mp.isHost) { for (const a of mp.avatarList()) if (a.has && a.alive && a.flags & 4) L.push(a.pos); } else if (p.alive && p.shots !== this.shotsWas) L.push(p.pos); this.shotsWas = p.shots; return L; }
  botTick() {
    const g = this.g, Z = this.zone, N = Z.next || Z, H = this.world.homes, loud = this.noise(); let n = 0;
    for (const e of g.enemies) { if (!e.bot || e.dead) continue; const d = Math.hypot(e.pos.x - Z.x, e.pos.z - Z.z), out = d > Z.r - 6; if (out && this.t > 20) { e.hp -= Z.dmg * 1; if (e.hp <= 0) { e.damage(1, e.pos, g); this.say7('자기장', e.name); continue; } }
      if (!e.sleep && e.cfg.goal && e.state === 'advance') { e.still = e.was && Math.hypot(e.pos.x - e.was.x, e.pos.z - e.was.z) < 0.7 ? (e.still || 0) + 1 : 0; if (e.still > 3) { e.still = 0; e.cfg.goal = e.cfg.route = null; } } e.was = { x: e.pos.x, z: e.pos.z }; if (n > 4) continue;
      const far = Math.hypot(e.pos.x - N.x, e.pos.z - N.z) > N.r * 0.92; if ((out || far) && (e.toZone !== Z.stage + 1 || !e.cfg.goal)) { e.toZone = Z.stage + 1; this.go(e, this.spot(N)); n++; continue; }
      if (!e.sleep && !out) { const q = loud.find(q => { const l = Math.hypot(q.x - e.pos.x, q.z - e.pos.z); return l < 130 && l > 22; }); if (q && Math.random() < 0.045) { this.go(e, V3(q.x + rnd(-9, 9), q.z + rnd(-9, 9))); n++; continue; } }
      if (!e.cfg.goal && !e.boss && Math.random() < 0.35) { const near = H.filter(h => Math.hypot(h[0] - e.pos.x, h[1] - e.pos.z) < 170 && Math.hypot(h[0] - N.x, h[1] - N.z) < Math.max(20, N.r)), h = near[(Math.random() * near.length) | 0]; this.go(e, h ? V3(h[0] + rnd(-1, 1) * (h[2] + 5), h[1] + rnd(-1, 1) * (h[2] + 5)) : this.spot(N)); n++; } }
  }
  spot(N) { let x, z; for (let i = 0; i < 12; i++) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * N.r * 0.8; x = N.x + Math.cos(a) * d; z = N.z + Math.sin(a) * d; if (this.world.okSpot(x, z)) break; } return V3(x, z); }
  updateSleep(e) { const F = this.F; let d = 1e9; for (const p of F) d = Math.min(d, Math.hypot(e.pos.x - p.x, e.pos.z - p.z)); if (!e.sleep && d > ASLEEP) nap(e, this.g); else if (e.sleep && d < AWAKE && !e.dead) { e.sleep = false; e.root.visible = true; if (!e.root.parent) this.g.scene.add(e.root); e.pos.y = groundAt(e.pos.x, e.pos.z, e.pos.y); e.fresh = -99; if (e.cfg.goal) e.setState('advance', this.g); } }
  abstractCombat() { const L = this.g.enemies.filter(e => e.bot && !e.dead && e.sleep); for (const a of L) for (const b of L) if (a !== b && !a.dead && !b.dead && !(this.tm && a.squad === b.squad) && Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) < 45 && Math.random() < 0.012) { b.damage(999, a.pos, this.g); this.say7(a.name, b.name); a.hp = Math.max(25, a.hp - rnd(0, 50)); } }
  // what a bot can bump into: the walls of his square, vehicles, shields (the long list of all colliders is for bullets and looks)
  wallsAt(p) { const L = this.wl || (this.wl = []); L.length = 0; for (const b of this.world.wallsAt(p)) L.push(b); for (const b of this.vehBox) if (p.x > b.min.x - 2 && p.x < b.max.x + 2 && p.z > b.min.z - 2 && p.z < b.max.z + 2) L.push(b); for (const s of this.g.shields) L.push(s.box); return L; }
  // walls and hiding places near somebody
  refresh(force) { const g = this.g, mp = g.mp, F = this.F = mp && mp.isHost ? mp.focusPts() : [g.player.pos], k = F.map(p => ((p.x / 25) | 0) + ',' + ((p.z / 25) | 0)).join(';'); if (!force && k === this.colKey) return; this.colKey = k; const L = g.colliders; L.length = 0; L.push(...(this.vehBox || [])); for (const s of g.shields) L.push(s.box); if (F.length) { this.world.solids(F, mp && mp.isHost ? 150 : 230, L); g.covers.length = 0; this.world.hides(F, 110, g.covers); } }
  update(dt) {
    const g = this.g, p = g.player, mp = g.mp, cl = mp && mp.isClient, host = mp && mp.isHost; this.t += dt; this.zt += dt; const Z = this.zone = zoneNow(this.plan, this.zt);
    if (host && this.botsLeft < 0 && this.t > 1) this.makeBots(Math.max(0, Math.min(MAXBOTS, TOTAL - mp.avatarList().length)));
    if ((this.colT -= dt) <= 0) { this.colT = 0.4; this.refresh(); this.world.show(g.camera.position, g.scene.fog.far + 30); const lf = 90; for (const d of this.drops) d.obj.visible = d.obj.position.distanceTo(g.camera.position) < lf; for (const q of this.items) q.o.visible = q.o.position.distanceTo(g.camera.position) < lf * 0.8; }
    if (host) this.hostVehicles(); for (const v of g.vehicles) { if (!v.dead && (v === p.inVehicle || v.by || cl || !v.set7)) { v.update(dt, g); v.set7 = true; } if (v.root) v.root.visible = v.pos.distanceTo(g.camera.position) < g.scene.fog.far + 60; }
    if (g.intro.stage !== 'heli') g.intro.fly(this.t); this.fun7.update(dt); if (!host) this.egg.update(dt); this.updateRockets(dt); this.itemStep();
    // the zone hurts
    this.wall.position.set(Z.x, -60, Z.z); this.wall.scale.set(Math.max(0.5, Z.r), 260, Math.max(0.5, Z.r)); this.wall.material.uniforms.t.value = this.t; this.wall.material.uniforms.r.value = Math.round(Z.r * 6.283 / 5); const out = this.out = Math.hypot(p.pos.x - Z.x, p.pos.z - Z.z) > Z.r;
    if (out && p.alive && !host && !(g.intro.active && !g.intro.base)) { p.hp -= Z.dmg * dt; p.regenT = 3; if ((this.hurtT = (this.hurtT || 0) - dt) <= 0) { this.hurtT = 1; sfx.hurt(); } if (p.hp <= 0) { p.hp = 0; p.alive = false; if (p.inVehicle) p.exitVehicle(false); g.onPlayerDeath(); } }
    if (!g.intro.active && this.ann !== Z.stage * 2 + (Z.move ? 1 : 0)) { this.ann = Z.stage * 2 + (Z.move ? 1 : 0); if (Z.move) { g.hud.banner('자기장이 줄어든다!', '지도의 하얀 원 안으로 이동하라 · The zone is closing'); sfx.objective(); } else if (Z.stage) g.hud.toast(`다음 자기장까지 ${Math.round(Z.left)}초`); }
    // potions
    for (const k of ['speed', 'power']) if (this.fx[k] > 0 && (this.fx[k] -= dt) <= 0) { this.fx[k] = 0; this.bagSig = ''; g.hud.toast(KINDS[k][0] + ' 효과가 끝났다'); } p.boost = this.fx.speed > 0 ? 1.4 : 1; if (this.heal > 0 && p.alive) { const n = Math.min(this.heal, 32 * dt); this.heal -= n; p.hp = Math.min(100, p.hp + n); if (p.hp >= 100) this.heal = 0; }
    if (!cl) { if ((this.sleepT -= dt) <= 0) { this.sleepT = 0.4; for (const e of g.enemies) this.updateSleep(e); } if ((this.botT -= dt) <= 0) { this.botT = 1; this.botTick(); } if ((this.combatT -= dt) <= 0) { this.combatT = 1; if (this.t > 45) this.abstractCombat(); } for (const e of g.enemies) if (e.bot && e.dead && !e.gone7) this.botDied(e); this.checkWin(); }
    if ((this.cullT -= dt) <= 0) { this.cullT = 2; for (let i = g.enemies.length - 1; i >= 0; i--) { const e = g.enemies[i]; if (e.dead && ((e.deadT || 0) > 12 || e.sleep) && !e.puppet) { g.scene.remove(e.root); g.enemies.splice(i, 1); } } }
    if ((this.hudT -= dt) <= 0) { this.hudT = 0.2; this.paint(); }
  }
  sleepStep(e, dt) { if (e.dead || this.t < 12) return; super.sleepStep(e, dt); }
  // ---------- small map, clock, potions ----------
  drawBack() { const c = document.createElement('canvas'), n = 1024; c.width = c.height = n; const x = c.getContext('2d'), k = 2 * SIZE7 / n, P = v => (v + SIZE7) / k; x.fillStyle = '#7d776c'; x.fillRect(0, 0, n, n); this.world.draw(x, P, k); for (const z of this.world.zips) { x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 1.6; x.setLineDash([6, 4]); x.beginPath(); x.moveTo(P(z.a.x), P(z.a.z)); x.lineTo(P(z.b.x), P(z.b.z)); x.stroke(); } x.setLineDash([]); x.fillStyle = '#ffcf3a'; for (const l of this.world.ladders) x.fillRect(P(l.x) - 3, P(l.z) - 3, 6, 6); x.textAlign = 'center'; for (const [name, a, b] of TOWNS7) { const own = a === -10 && b === 0; x.font = `800 ${own ? 30 : 19}px "Noto Sans KR",sans-serif`; x.strokeStyle = 'rgba(0,0,0,.85)'; x.lineWidth = 5; const y = P(b) + (own ? 64 : 6); x.strokeText(name, P(a), y); x.fillStyle = own ? '#ffd87a' : '#fff'; x.fillText(name, P(a), y); } x.fillStyle = '#111'; x.fillRect(P(THEH.x) - 34, P(THEH.z) - 20, 68, 34); x.font = '900 22px Arial'; x.fillStyle = '#fff'; x.fillText('THE H', P(THEH.x), P(THEH.z) + 5); return c; }
  paint() {
    const g = this.g, p = g.player, Z = this.zone, big = this.el.classList.contains('big'), n = big ? 900 : 352, c = this.map; if (c.width !== n) c.width = c.height = n; const x = c.getContext('2d'), whole = big || g.intro.active && !g.intro.base, span = whole ? 2 * SIZE7 : 330, k = n / span, ox = whole ? -SIZE7 : p.pos.x - span / 2, oz = whole ? -SIZE7 : p.pos.z - span / 2, X = v => (v - ox) * k, Y = v => (v - oz) * k, b = 512 / (2 * SIZE7);
    x.fillStyle = '#1d1a14'; x.fillRect(0, 0, n, n); x.drawImage(this.back, 0, 0, 1024, 1024, X(-SIZE7), Y(-SIZE7), 2 * SIZE7 * k, 2 * SIZE7 * k); void b;
    x.fillStyle = 'rgba(40,80,255,.32)'; x.beginPath(); x.rect(0, 0, n, n); x.moveTo(X(Z.x) + Math.max(0, Z.r * k), Y(Z.z)); x.arc(X(Z.x), Y(Z.z), Math.max(0, Z.r * k), 0, 7, true); x.fill('evenodd'); x.lineWidth = 3; x.strokeStyle = '#5aa8ff'; x.beginPath(); x.arc(X(Z.x), Y(Z.z), Math.max(0, Z.r * k), 0, 7); x.stroke(); if (Z.next) { x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.arc(X(Z.next.x), Y(Z.next.z), Math.max(2, Z.next.r * k), 0, 7); x.stroke(); }
    if (g.intro.heli.visible) { const P = g.intro.path, H = g.intro.heli.position; x.strokeStyle = '#ffe25a'; x.lineWidth = 3; x.setLineDash([9, 6]); x.beginPath(); x.moveTo(X(P.x), Y(P.z)); x.lineTo(X(P.x + P.dx * P.len), Y(P.z + P.dz * P.len)); x.stroke(); x.setLineDash([]); x.fillStyle = '#ffe25a'; x.strokeStyle = '#000'; x.beginPath(); x.arc(X(H.x), Y(H.z), big ? 11 : 8, 0, 7); x.fill(); x.stroke(); }
    this.fun7.paint(x, X, Y, k, big); if (this.tm) for (const u of [...g.enemies, ...(g.mp ? g.mp.avatarList() : [])]) if (this.pal(u) && !u.dead && u.pos) { x.fillStyle = '#5ab8ff'; x.strokeStyle = '#032'; x.lineWidth = 1.5; x.beginPath(); x.arc(X(u.pos.x), Y(u.pos.z), big ? 5 : 4, 0, 7); x.fill(); x.stroke(); }
    this.marks(); for (const v of g.vehicles) if (!v.dead && v !== p.inVehicle && (big || v.pos.distanceTo(p.pos) < 180)) { x.fillStyle = v.gun === 'mg' ? '#ffd36a' : '#ff9a3c'; const s = v.gun === 'mg' ? 3.5 : 5; x.fillRect(X(v.pos.x) - s, Y(v.pos.z) - s, 2 * s, 2 * s); }
    x.save(); x.translate(X(p.pos.x), Y(p.pos.z)); x.rotate(-p.yaw); x.fillStyle = '#7dff8a'; x.strokeStyle = '#063'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -11); x.lineTo(8, 9); x.lineTo(0, 4); x.lineTo(-8, 9); x.closePath(); x.fill(); x.stroke(); x.restore();
    const s = Math.ceil(Z.left), tm = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, el = this.el.querySelector('#brZone'), dN = Z.next ? Math.round(Math.hypot(p.pos.x - Z.next.x, p.pos.z - Z.next.z) - Z.next.r) : 0; el.className = this.out ? 'out' : ''; el.innerHTML = Z.left ? `${Z.move ? '자기장 축소 중' : '자기장 축소까지'} <b>${tm}</b><br>${this.out ? '자기장 밖! 안으로 뛰어라' : dN > 0 ? `하얀 원까지 ${dN} m` : '안전한 곳'}` : '마지막 자기장'; this.el.querySelector('#brBlue').style.opacity = this.out && p.alive ? 1 : 0;
    const al = this.alive(), sd = this.tm ? this.sides() : null; g.hud.text(g.hud.el.objText, sd ? `우리 팀 ${sd[this.me === 2 ? 1 : 0]}명 · 상대 팀 ${sd[this.me === 2 ? 0 : 1]}명 · 처치 ${p.kills}명 — ${this.objText}` : `생존 ${al}명 · 처치 ${p.kills}명 — ${this.objText}`); const sig = JSON.stringify([this.bag, this.fx.speed > 0, this.fx.power > 0]); if (sig !== this.bagSig) { this.bagSig = sig; for (const e of this.el.querySelectorAll('.brP')) { const q = e.dataset.k; e.querySelector('u').textContent = this.bag[q]; e.classList.toggle('no', !this.bag[q] && !(this.fx[q] > 0)); e.classList.toggle('on', this.fx[q] > 0); } }
  }
  // a blue arrow over the bots of your own team
  marks() { const g = this.g; for (const e of g.enemies) { const on = this.pal(e) && !e.dead && !e.sleep; if (on && !e.mk7) { if (!this.mkM) { const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'); q.fillStyle = '#4db2ff'; q.strokeStyle = '#04233c'; q.lineWidth = 6; q.beginPath(); q.moveTo(10, 14); q.lineTo(54, 14); q.lineTo(32, 52); q.closePath(); q.stroke(); q.fill(); this.mkM = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true, fog: false }); } e.mk7 = new THREE.Sprite(this.mkM); e.mk7.position.y = 2.35; e.mk7.scale.setScalar(0.42); e.mk7.renderOrder = 5; e.root.add(e.mk7); } if (e.mk7) e.mk7.visible = on && e.pos.distanceTo(g.camera.position) < 170; } }
  marker() { const Z = this.zone, p = this.g.player; if (!Z || !Z.next || this.g.intro.active || !p.alive || (this.g.mp && this.g.mp.isHost)) return null; const d = Math.hypot(p.pos.x - Z.next.x, p.pos.z - Z.next.z); if (d < Z.next.r) return null; const k = Z.next.r * 0.9 / d, x = Z.next.x + (p.pos.x - Z.next.x) * k, z = Z.next.z + (p.pos.z - Z.next.z) * k; return V3(x, z).add(new THREE.Vector3(0, 6, 0)); }
  boss() { return null; } tankAiming() { return false; } capActive() { return false; } checkpoint() {} respawn() {} unlockCp() {}
  onVehicle() {}
}