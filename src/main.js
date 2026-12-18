import * as THREE from 'three';
import { OutlineEffect } from 'three/examples/jsm/effects/OutlineEffect.js';
import { loadAssets, buildTemplate, toon } from './assets.js';
import { buildWorld, coverSpots, hasLOS, rayWorld, heightAt } from './world.js';
import { Enemy } from './enemy.js';
import { Player } from './player.js';
import { HUD } from './hud.js';
import { FX } from './fx.js';
import { initAudio, sfx, setVolume, audio } from './audio.js';
import { Mission } from './mission.js';

const $ = id => document.getElementById(id);
const TEST = /[?&]test/.test(location.search);
const isChromebook = /CrOS/.test(navigator.userAgent);

// ---------- settings ----------
const defaults = { quality: 'low', aimAssist: true, sens: 1, volume: 0.6, showFps: true };
let settings = { ...defaults };
try { settings = { ...defaults, ...JSON.parse(localStorage.getItem('rokSettings') || '{}') }; } catch (e) {}
const saveSettings = () => { try { localStorage.setItem('rokSettings', JSON.stringify(settings)); } catch (e) {} };
const QUALITY = {
  low: { pixelRatio: 0.75, minRatio: 0.45, shadows: false, outline: false, aa: false, enemyDetail: 'vlo', vmDetail: 'lo', shadowSize: 0 },
  medium: { pixelRatio: 1, minRatio: 0.55, shadows: false, outline: 'chars', aa: false, enemyDetail: 'lo', vmDetail: 'lo', shadowSize: 0 },
  high: { pixelRatio: Math.min(1.5, window.devicePixelRatio || 1), minRatio: 0.7, shadows: true, outline: true, aa: true, enemyDetail: 'hi', vmDetail: 'hi', shadowSize: 2048 },
};


class Game {
  constructor() {
    this.settings = settings; this.q = QUALITY[settings.quality];
    this.state = 'loading'; this.shake = 0; this.noiseAt = null; this.noiseT = 0; this.grenades = []; this.grenadeDanger = false; this.elapsed = 0;
  }
  async init() {
    const q = this.q;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: q.aa, powerPreference: 'high-performance', preserveDrawingBuffer: TEST });
    r.setPixelRatio(q.pixelRatio); r.setSize(innerWidth, innerHeight); r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
    r.shadowMap.enabled = q.shadows; r.shadowMap.type = THREE.PCFSoftShadowMap;
    $('game').appendChild(r.domElement);
    this.outline = q.outline ? new OutlineEffect(r, { defaultThickness: 0.0035, defaultColor: [0.04, 0.04, 0.06] }) : null;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(74, innerWidth / innerHeight, 0.08, 1200);
    this.vmCam = new THREE.PerspectiveCamera(74, innerWidth / innerHeight, 0.01, 10);
    addEventListener('resize', () => this.resize());
    // lights
    this.scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x5a5238, 1.25));
    const sun = this.sun = new THREE.DirectionalLight(0xfff0d8, 2.6); sun.position.set(30, 45, -55);
    if (q.shadows) { sun.castShadow = true; sun.shadow.mapSize.set(q.shadowSize, q.shadowSize); Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 160 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; }
    this.scene.add(sun); this.scene.add(sun.target);
    const w = buildWorld(this.scene, q); this.colliders = w.colliders; this.covers = coverSpots(this.colliders);
    this.fx = new FX(this.scene); this.fx.addSmoke(w.plumes.slice(0, q.shadows ? 9 : 6));
    this.assets = await loadAssets(p => { $('loadBar').style.width = Math.round(p * 100) + '%'; });
    this.tplRok = buildTemplate(this.assets, 'rok', q.vmDetail);
    this.tplNk = buildTemplate(this.assets, 'nk', q.enemyDetail);
    this.hudReady = true;
    const bc = document.createElement('canvas'); bc.width = bc.height = 64; const bg = bc.getContext('2d'); const gr = bg.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); bg.fillStyle = gr; bg.fillRect(0, 0, 64, 64);
    this.blobGeo = new THREE.PlaneGeometry(1.3, 1.3); this.blobMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bc), transparent: true, depthWrite: false });
    this.blobMat.userData.outlineParameters = { visible: false };
    this.ratio = q.pixelRatio; this.perfT = 0; this.perfN = 0;
    this.player = new Player(this, this.tplRok, this.assets.clips, this.camera);
    this.hud = new HUD(this);
    this.mission = new Mission(this);
    this.resetLevel();
    this.state = 'menu';
    $('loading').classList.add('hidden'); $('menu').classList.remove('hidden');
  }
  resize() { const r = this.renderer; r.setSize(innerWidth, innerHeight); for (const c of [this.camera, this.vmCam]) { c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); } }
  los(a, b) { return hasLOS(this.colliders, a, b); }

  resetLevel() {
    for (const g of this.grenades) this.scene.remove(g.mesh); this.grenades = [];
    for (const c of this.covers) c.taken = null;
    const p = this.player; Object.assign(p, { hp: 100, alive: true, reloading: 0, grenades: 2, yaw: 0, pitch: 0, vy: 0, shots: 0, hits: 0, heads: 0, kills: 0, crouch: false,
      rpgReload: 0, switchT: 0 });
    p.resetInventory();
    p.pos.set(0, heightAt(0, 40), 40); p.y = p.pos.y; p.vel.set(0, 0, 0); p.vm.play('Idle', { fade: 0 });
    this.elapsed = 0; this.shake = 0;
    this.mission.setup();
  }
  start() {
    initAudio(); setVolume(settings.volume);
    $('menu').classList.add('hidden'); $('pause').classList.add('hidden'); $('end').classList.add('hidden'); $('hud').classList.remove('hidden');
    this.state = 'play'; input.lock();
  }
  pause() { if (this.state !== 'play') return; this.state = 'pause'; $('pause').classList.remove('hidden'); }
  onKill(en, head, by = 'player') { this.hud.kill(en.name, head, by); }
  onVehicleDestroyed(v, byPlayer) { this.hud.kill(v.name, false, byPlayer ? 'player' : 'ally', true); if (byPlayer) this.player.kills++; }
  fireRocket(a, b, c) { this.mission.fireRocket(a, b, c); }
  splash(...a) { this.mission.splash(...a); }
  enemyShot(...a) { this.mission.enemyShot(...a); }
  onPlayerDeath() { setTimeout(() => this.end(false), 1800); }
  continueFromCheckpoint() { this.mission.respawn(); $('end').classList.add('hidden'); $('hud').classList.remove('hidden'); this.state = 'play'; input.lock(); }
  end(win) {
    if (this.state !== 'play') return; this.state = 'end'; input.unlock();
    const p = this.player, acc = p.shots ? Math.round(p.hits / p.shots * 100) : 0;
    $('endTitle').textContent = win ? '구역 확보!' : '전사했습니다'; $('endTitle').className = win ? 'win' : 'lose';
    $('endStats').innerHTML = `<div><span>처치</span><b>${p.kills} / ${this.enemies.length}</b></div><div><span>헤드샷</span><b>${p.heads}</b></div><div><span>명중률</span><b>${acc}%</b></div><div><span>시간</span><b>${Math.floor(this.elapsed / 60)}:${String(Math.floor(this.elapsed % 60)).padStart(2, '0')}</b></div>`;
    $('btnCheckpoint').classList.toggle('hidden', win); $('end').classList.remove('hidden');
  }

  throwGrenade(from, target, byPlayer, vel) {
    const mesh = new THREE.Group(); const gm = this.grenadeMat ||= toon(0x4a5a32); this.assets.grenadeScene.traverse(o => { if (o.isMesh) mesh.add(new THREE.Mesh(o.geometry, gm)); });
    mesh.scale.setScalar(1.3); mesh.position.copy(from); this.scene.add(mesh);
    let v = vel;
    if (!v) { // ballistic solve for a fixed flight time
      const T = 1.25; const d = target.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, 0, (Math.random() - 0.5) * 3)).sub(from);
      v = new THREE.Vector3(d.x / T, (d.y + 0.5 * 13 * T * T) / T, d.z / T);
    }
    this.grenades.push({ mesh, v: v.clone(), fuse: byPlayer ? 2.0 : 2.4, byPlayer });
  }
  explode(g) {
    const p = g.mesh.position.clone(); this.scene.remove(g.mesh); this.fx.explosion(p);
    const pd = p.distanceTo(this.player.chest()); sfx.boom(pd); this.shake = Math.max(this.shake, Math.max(0, 1.2 - pd / 20));
    this.mission.splash(p, 6.5, 130, g.byPlayer ? 15 : 0, g.byPlayer ? 'player' : 'enemy');
  }
  updateGrenades(dt) {
    this.grenadeDanger = false;
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i]; g.fuse -= dt; g.v.y -= 13 * dt;
      const m = g.mesh.position; const step = g.v.clone().multiplyScalar(dt); const len = step.length();
      if (len > 0) { const t = rayWorld(this.colliders, m, step.clone().divideScalar(len), len); if (t >= 0) { g.v.x *= -0.4; g.v.z *= -0.4; } else m.add(step); }
      const gh = heightAt(m.x, m.z) + 0.07; if (m.y < gh) { m.y = gh; g.v.y = Math.abs(g.v.y) * 0.3; g.v.x *= 0.6; g.v.z *= 0.6; }
      g.mesh.rotation.x += dt * 8;
      if (!g.byPlayer && m.distanceTo(this.player.pos) < 8) this.grenadeDanger = true;
      if (g.fuse <= 0) { this.explode(g); this.grenades.splice(i, 1); }
    }
  }

  step(dt, inp) {
    if (this.state === 'play') {
      this.elapsed += dt;
      this.player.update(dt, inp);
      for (const e of this.enemies) e.update(dt, this);
      this.updateGrenades(dt);
      this.mission.update(dt);
      if (this.noiseT > 0) { this.noiseT -= dt; if (this.noiseT <= 0) this.noiseAt = null; }
    } else if (this.player) this.player.updateCamera(dt);
    this.shake = Math.max(0, this.shake - dt * 1.5);
    this.fx.update(dt);
    // keep the shadow camera around the player
    if (this.q.shadows && this.player) { const p = this.player.pos; this.sun.position.set(p.x + 30, 45, p.z - 55); this.sun.target.position.set(p.x, 0, p.z); }
  }
  render() {
    const r = this.renderer;
    this.vmCam.position.copy(this.camera.position); this.vmCam.quaternion.copy(this.camera.quaternion);
    if (this.vmCam.fov !== this.camera.fov) { this.vmCam.fov = this.camera.fov; this.vmCam.updateProjectionMatrix(); }
    r.autoClear = true;
    if (this.outline) { this.outline.autoClear = true; this.outline.render(this.scene, this.camera); } else r.render(this.scene, this.camera);
    if (this.player && this.player.alive && this.state !== 'menu') {
      r.autoClear = false; r.clearDepth();
      if (this.outline) { this.outline.autoClear = false; this.outline.render(this.player.vmScene, this.vmCam); } else r.render(this.player.vmScene, this.vmCam);
      r.autoClear = true;
    }
  }
}

// ---------- input ----------
const input = {
  keys: {}, edge: {}, wheel: 0, mdx: 0, mdy: 0, mouseL: false, mouseR: false, adsToggle: false, crouchToggle: false, firePrev: false, locked: false, mouseMoved: false,
  lock() { if (TEST) return; const c = game.renderer.domElement; try { const p = c.requestPointerLock && c.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {} },
  unlock() { try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {} },
  read(dt) {
    const k = this.keys; const sens = 0.0022 * settings.sens;
    let dx = this.mdx * sens, dy = this.mdy * sens; this.mouseMoved = this.mdx !== 0 || this.mdy !== 0; this.mdx = this.mdy = 0;
    const kl = 2.4 * settings.sens * dt; let turning = false;
    if (k.ArrowLeft) { dx -= kl; turning = true; } if (k.ArrowRight) { dx += kl; turning = true; }
    if (k.ArrowUp) { dy -= kl * 0.6; turning = true; } if (k.ArrowDown) { dy += kl * 0.6; turning = true; }
    const fire = this.mouseL || !!k.KeyF || !!k.KeyJ;
    const o = { dx, dy, lookScale: 1, turning, keyboardLook: turning, mouseMoved: this.mouseMoved,
      mz: (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0), mx: (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0),
      sprint: !!(k.ShiftLeft || k.ShiftRight), jump: !!k.Space, crouch: this.crouchToggle || !!k.ControlLeft,
      ads: this.mouseR || this.adsToggle || !!k.KeyK, fire, firePressed: fire && !this.firePrev, reload: !!k.KeyR, grenade: !!k.KeyG,
      slot: [1, 2, 3, 4, 5, 6, 7, 8].findIndex(n => this.edge['Digit' + n]), swap: !!this.edge.KeyQ, cycle: this.wheel, drop: !!this.edge.KeyX, interact: !!this.edge.KeyE };
    this.wheel = 0;
    this.edge = {};
    this.firePrev = fire; return o;
  },
};
addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  if (!input.keys[e.code]) {
    if (e.code === 'KeyC') input.crouchToggle = !input.crouchToggle;
    if (e.code === 'KeyZ') input.adsToggle = !input.adsToggle;
    if (e.code === 'Tab') game.hud && game.hud.toggleInv();
    input.edge[e.code] = true;
    if (e.code === 'Escape' || e.code === 'KeyP') { if (game.state === 'play') game.pause(); }
  }
  input.keys[e.code] = true;
});
addEventListener('keyup', e => { input.keys[e.code] = false; });
addEventListener('blur', () => { input.keys = {}; input.mouseL = input.mouseR = false; });
addEventListener('mousemove', e => {
  if (game.state !== 'play') return;
  if (document.pointerLockElement || e.buttons) { input.mdx += e.movementX || 0; input.mdy += e.movementY || 0; }
});
addEventListener('mousedown', e => { if (game.state !== 'play') return; if (!document.pointerLockElement) input.lock(); if (e.button === 0) input.mouseL = true; if (e.button === 2) input.mouseR = true; });
addEventListener('mouseup', e => { if (e.button === 0) input.mouseL = false; if (e.button === 2) input.mouseR = false; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('wheel', e => { if (game.state === 'play') input.wheel = e.deltaY > 0 ? 1 : -1; }, { passive: true });
document.addEventListener('pointerlockchange', () => { input.locked = !!document.pointerLockElement; });

// ---------- UI wiring ----------
const game = new Game(); window.__game = game;
function bindSettings() {
  $('optQuality').value = settings.quality; $('optAssist').checked = settings.aimAssist; $('optSens').value = settings.sens; $('optVol').value = settings.volume; $('optFps').checked = settings.showFps;
  $('fps').style.display = settings.showFps ? 'block' : 'none';
  $('optQuality').onchange = e => { settings.quality = e.target.value; saveSettings(); $('qNote').style.display = 'block'; };
  $('optAssist').onchange = e => { settings.aimAssist = e.target.checked; saveSettings(); };
  $('optSens').oninput = e => { settings.sens = +e.target.value; saveSettings(); };
  $('optVol').oninput = e => { settings.volume = +e.target.value; setVolume(settings.volume); saveSettings(); };
  $('optFps').onchange = e => { settings.showFps = e.target.checked; $('fps').style.display = settings.showFps ? 'block' : 'none'; saveSettings(); };
}
bindSettings();
$('btnStart').onclick = () => game.start();
$('btnResume').onclick = () => { $('pause').classList.add('hidden'); game.state = 'play'; input.lock(); };
$('btnRestart').onclick = () => { game.resetLevel(); game.start(); };
$('btnCheckpoint').onclick = () => game.continueFromCheckpoint();
$('btnAgain').onclick = () => { game.resetLevel(); game.state = 'menu'; input.unlock(); input.keys = {}; input.adsToggle = input.crouchToggle = false;
  $('end').classList.add('hidden'); $('hud').classList.add('hidden'); $('menu').classList.remove('hidden'); };
$('btnApply').onclick = () => location.reload();
document.querySelectorAll('.qualityTag').forEach(e => e.textContent = { low: '저', medium: '중', high: '고' }[settings.quality]);

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const realDt = Math.min(0.1, (now - last) / 1000); last = now;
  if (game.state !== 'loading') {
    const inp = input.read(realDt);
    game.step(Math.min(realDt, 1 / 30), inp);
    game.render(); game.hud.update(realDt, realDt);
    if (game.state === 'play') { // dynamic resolution: keep ~45+ fps
      game.perfT += realDt; game.perfN++;
      if (game.perfT > 1.5) { const fps = game.perfN / game.perfT; game.perfT = 0; game.perfN = 0;
        let r = game.ratio; if (fps < 40) r = Math.max(game.q.minRatio, r * (fps < 25 ? 0.8 : 0.9)); else if (fps > 57) r = Math.min(game.q.pixelRatio, r * 1.06);
        if (Math.abs(r - game.ratio) > 0.01) { game.ratio = r; game.renderer.setPixelRatio(r); } } }
  }
  requestAnimationFrame(frame);
}
game.init().then(() => {
  if (!TEST) requestAnimationFrame(frame);
}).catch(err => { $('loadMsg').textContent = '불러오기 실패: ' + err; console.error(err); });

// ---------- test hooks (only used for automated screenshots) ----------
window.__test = {
  ready: () => game.state !== 'loading',
  start: () => { game.start(); },
  step: (n, o = {}, dt = 1 / 30) => { for (let i = 0; i < n; i++) { const base = { slot: -1, swap: false, cycle: 0, drop: false, interact: false, dx: 0, dy: 0, lookScale: 1, turning: false, keyboardLook: false, mouseMoved: false, mz: 0, mx: 0, sprint: false, jump: false, crouch: false, ads: false, fire: false, firePressed: false, reload: false, grenade: false };
    game.step(dt, { ...base, ...o }); game.hud.update(dt, dt); } },
  set: (fn) => fn(game),
  shotFrom: (x, y, z, tx, ty, tz) => { const c = game.camera.clone(); c.position.set(x, y, z); c.lookAt(tx, ty, tz); c.updateMatrixWorld(); game.renderer.autoClear = true; if (game.outline) game.outline.autoClear = true; if (game.outline) game.outline.render(game.scene, c); else game.renderer.render(game.scene, c); return game.renderer.domElement.toDataURL('image/jpeg', 0.85); },
  shot: () => { game.render(); return game.renderer.domElement.toDataURL('image/jpeg', 0.85); },
  info: () => ({ phase: game.mission.phase, cap: +game.mission.capture.toFixed(2), state: game.state, hp: game.player.hp, mag: game.player.mag, enemies: game.enemies.map(e => [e.state, Math.round(e.hp), e.pos.x.toFixed(1), e.pos.z.toFixed(1)]), kills: game.player.kills }),
};
