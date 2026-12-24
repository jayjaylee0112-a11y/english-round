import * as THREE from 'three';
import { OutlineEffect } from 'three/examples/jsm/effects/OutlineEffect.js';
import { loadAssets, buildTemplate, toon } from './assets.js';
import { buildWorld, coverSpots, hasLOS, rayWorld, heightAt, setMap } from './world.js';
import { Mission2 } from './mission2.js';
import { Mission3 } from './mission3.js';
import { Mission4, CLEAR4 } from './mission4.js';
import { Mission5 } from './mission5.js';
import { buildCamp } from './world5.js';
import { setRuinKit, RUIN } from './ruins.js';
import { Jet } from './jet.js';
import { MP } from './mp.js';
import { setupLobby } from './lobby.js';
import { showBriefing } from './briefing.js';
import { buildStation } from './station.js';
import { buildDetails, detailSkip } from './details.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { collapsedRuins } from './world4.js';
import { STRIP } from './world4.js';
import { initSeoul, FarCity, ChunkManager4, buildLandmarks, landmarkSkip, duskSky } from './world4.js';
import { WEAPONS } from './player.js';
import { Intro } from './intro.js';
import { ChunkManager, nightSky, FACTORIES3 } from './world3.js';
import { Enemy } from './enemy.js';
import { Player } from './player.js';
import { HUD } from './hud.js';
import { FX } from './fx.js';
import { initAudio, sfx, setVolume, audio, setWind, setJet } from './audio.js';
import { Mission } from './mission.js';

const $ = id => document.getElementById(id);
const TEST = /[?&]test/.test(location.search);
const isChromebook = /CrOS/.test(navigator.userAgent);

// ---------- settings ----------
const defaults = { map: 1, quality: 'low', aimAssist: true, sens: 1, volume: 0.6, showFps: true };
let settings = { ...defaults };
try { settings = { ...defaults, ...JSON.parse(localStorage.getItem('rokSettings') || '{}') }; } catch (e) {}
const URL_MAP = (/[?&]map=(\d)/.exec(location.search) || [])[1];
const saveSettings = () => { try { localStorage.setItem('rokSettings', JSON.stringify(settings)); } catch (e) {} };
const QUALITY = {
  low: { pixelRatio: 0.75, minRatio: 0.45, shadows: false, outline: false, aa: false, enemyDetail: 'vlo', vmDetail: 'lo', shadowSize: 0 },
  medium: { pixelRatio: 1, minRatio: 0.55, shadows: false, outline: 'chars', aa: false, enemyDetail: 'lo', vmDetail: 'lo', shadowSize: 0 },
  high: { pixelRatio: Math.min(1.5, window.devicePixelRatio || 1), minRatio: 0.7, shadows: true, outline: true, aa: true, enemyDetail: 'hi', vmDetail: 'hi', shadowSize: 2048 },
};


class Game {
  constructor() {
    this.settings = settings; this.q = QUALITY[settings.quality];
    this.map = URL_MAP ? +URL_MAP : 4; setMap(this.map);
    if (this.map === 5) for (const h of document.querySelectorAll('h1')) if (h.lastChild && /서울 탈환/.test(h.lastChild.textContent)) h.lastChild.textContent = '캠프 페이지 탈출';
    for (const a of document.querySelectorAll('#mapPick a')) if (a.getAttribute('href') === '?map=' + this.map) a.style.outline = '2px solid #ffd36a'; this.nvg = false; this.allies = []; this.allUnits = [];
    this.frustum = new THREE.Frustum(); this.frMat = new THREE.Matrix4(); this.frSphere = new THREE.Sphere(new THREE.Vector3(), 1.6); this.frameNo = 0;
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
    const M5 = this.map === 5, M3 = this.map >= 3 && !M5, M4 = this.map === 4, DUSK = M4 || M5;
    this.scene.add(new THREE.HemisphereLight(DUSK ? 0xb4b8d8 : M3 ? 0x8494b8 : 0xdfe8ff, DUSK ? 0x5a4a3c : M3 ? 0x24241c : 0x5a5238, DUSK ? 1.75 : M3 ? 1.15 : 1.25));
    const sun = this.sun = new THREE.DirectionalLight(DUSK ? 0xffc8a0 : M3 ? 0xb4c4ff : 0xfff0d8, DUSK ? 1.9 : M3 ? 1.5 : 2.6); sun.position.set(DUSK ? -50 : 30, DUSK ? 22 : 45, DUSK ? -40 : -55);
    if (q.shadows) { sun.castShadow = true; sun.shadow.mapSize.set(q.shadowSize, q.shadowSize); Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 160 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; }
    this.scene.add(sun); this.scene.add(sun.target);
    let w;
    if (M4) { // Seoul at dusk, real OSM buildings streamed in chunks
      $('loadBar').style.width = '3%';
      const json = await fetch((window.ASSET_URLS && window.ASSET_URLS['seoul.json']) || 'assets/seoul.json').then(r => r.json()); await initSeoul(json);
      try { this.jetGltf = await new GLTFLoader().loadAsync((window.ASSET_URLS && window.ASSET_URLS['f16.glb']) || 'assets/f16.glb'); } catch (e) { console.warn('f16', e); }
      try { setRuinKit(await new GLTFLoader().loadAsync((window.ASSET_URLS && window.ASSET_URLS['ruin_kit.glb']) || 'assets/ruin_kit.glb')); } catch (e) { console.warn('ruin kit', e); }
      this.colliders = []; this.sky = duskSky(this.scene); this.scene.fog = new THREE.Fog(0x3a3c48, 12, 150); r.toneMappingExposure = 1.35;
      this.landmarkBoxes = []; const lmSkip = landmarkSkip();
      const skip = b => lmSkip(b) || detailSkip(b) || CLEAR4.some(([x, z, rr]) => Math.hypot(b.cx - x, b.cz - z) < rr);
      buildStation(this.scene, this.landmarkBoxes);
      this.landmarks = buildLandmarks(this.scene, this.landmarkBoxes); this.details = buildDetails(this.scene, this.landmarkBoxes); this.colliders.push(...this.landmarkBoxes);
      this.chunks = new ChunkManager4(this.scene, this.colliders, skip); this.farCity = new FarCity(this.scene, skip); this.covers = [];
      w = { plumes: [[-560, -1890], [-380, -2300], [560, -1300], [60, -1560], [-470, -2050], [-300, -1690]].map(([x, z]) => new THREE.Vector3(x, heightAt(x, z) + 14, z)) };
    } else if (M5) { // Camp Page, Yanggu: dawn in a mountain valley
      this.colliders = []; this.sky = duskSky(this.scene); this.scene.fog = new THREE.Fog(0x6a6068, 24, 420); r.toneMappingExposure = 1.3;
      w = buildCamp(this.scene, this.colliders); this.campBoxes = this.colliders.slice(); this.covers = coverSpots(this.colliders);
    } else if (M3) { // night, streamed chunks
      this.colliders = []; this.sky = nightSky(this.scene); this.scene.fog = new THREE.Fog(0x141b24, 10, 70); r.toneMappingExposure = 1.3;
      this.chunks = new ChunkManager(this.scene, this.colliders); this.covers = [];
      w = { plumes: FACTORIES3.map(f => new THREE.Vector3(f.x + (f.team === 'enemy' ? 6 : -6), heightAt(f.x, f.z) + 16, f.z + (f.team === 'enemy' ? -3 : 3))) };
    } else { w = buildWorld(this.scene, q); this.colliders = w.colliders; this.covers = coverSpots(this.colliders); }
    this.fx = new FX(this.scene); this.fx.addSmoke(w.plumes.slice(0, q.shadows ? 9 : 6));
    this.assets = await loadAssets(p => { $('loadBar').style.width = Math.round(p * 100) + '%'; }, { lowTanks: this.map >= 2, map3: M3 || M5 });
    if (M3 || M5) { this.nkMats = []; }
    this.tplRok = buildTemplate(this.assets, 'rok', q.vmDetail);
    this.tplNk = buildTemplate(this.assets, 'nk', q.enemyDetail, q.enemyDetail !== 'hi');
    this.hudReady = true;
    const bc = document.createElement('canvas'); bc.width = bc.height = 64; const bg = bc.getContext('2d'); const gr = bg.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); bg.fillStyle = gr; bg.fillRect(0, 0, 64, 64);
    this.blobGeo = new THREE.PlaneGeometry(1.3, 1.3); this.blobMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bc), transparent: true, depthWrite: false });
    this.blobMat.userData.outlineParameters = { visible: false };
    this.ratio = q.pixelRatio; this.perfT = 0; this.perfN = 0;
    this.player = new Player(this, this.tplRok, this.assets.clips, this.camera);
    this.hud = new HUD(this);
    if (M4 && this.jetGltf && !this.jet) this.jet = new Jet(this, this.jetGltf, new THREE.Vector3(STRIP.x, 0, STRIP.z0 - 60), Math.PI);
    this.mission = M5 ? new Mission5(this) : M4 ? new Mission4(this) : this.map === 3 ? new Mission3(this) : this.map === 2 ? new Mission2(this) : new Mission(this);
    if (M3) { this.intro = new Intro(this); if (M4) { this.intro.dropXZ = [-195, -272]; this.intro.picks = ['m4', 'k13', 'amr', 'rpg', 'magnum']; this.intro.weapons = WEAPONS; this.intro.names = Object.fromEntries(Object.entries(WEAPONS).map(([k, v]) => [k, v.name])); } const seen = new Set(); this.tplNk.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (!seen.has(m)) { seen.add(m); this.nkMats.push(m); } }); }
    this.resetLevel();
    this.state = 'menu';
    $('loading').classList.add('hidden'); $('menu').classList.remove('hidden');
  }
  resize() { const r = this.renderer; r.setSize(innerWidth, innerHeight); for (const c of [this.camera, this.vmCam]) { c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); } }
  los(a, b) { return hasLOS(this.colliders, a, b); }

  resetLevel() {
    for (const g of this.grenades) this.scene.remove(g.mesh); this.grenades = [];
    if (this.player.inVehicle) this.player.exitVehicle(false);
    if (this.player.inJet) { this.player.inJet.pilot = null; this.player.inJet = null; }
    for (const c of this.covers) c.taken = null;
    const p = this.player; Object.assign(p, { hp: 100, alive: true, reloading: 0, grenades: 2, yaw: 0, pitch: 0, vy: 0, shots: 0, hits: 0, heads: 0, kills: 0, crouch: false,
      rpgReload: 0, switchT: 0 });
    p.resetInventory();
    p.pos.set(0, heightAt(0, 40), 40); p.y = p.pos.y; p.vel.set(0, 0, 0); p.vm.play('Idle', { fade: 0 });
    this.elapsed = 0; this.shake = 0;
    if (this.chunks) this.chunks.update(this.map === 4 ? -195 : 0, this.map === 4 ? -318 : 540, true);
    this.mission.setup();
    if (this.intro) { this.setNvg(false); this.intro.start(); }
  }
  start() {
    // Captain Cole's briefing before the Seoul drop (once per session; the host only watches, so no briefing for them)
    if (this.map === 4 && !TEST && !this.briefed && this.intro && this.intro.active && this.intro.stage === 'plane' && !(this.mp && this.mp.isHost)) {
      this.briefed = true; $('menu').classList.add('hidden'); showBriefing(this, this.mp ? (this.mp.cole ? 'cole' : 'squad') : 'solo').then(() => this.start()); return; }
    initAudio(); setVolume(settings.volume);
    $('menu').classList.add('hidden'); $('pause').classList.add('hidden'); $('end').classList.add('hidden'); $('hud').classList.remove('hidden');
    this.state = 'play'; input.lock();
    if (this.intro && this.intro.active && this.intro.stage === 'plane' && this.intro.t < 0.5) this.hud.banner('C-17 · 고도 4,200m', '강하 준비 — 야간투시경 지급 (착지 후 / 키)');
  }
  // cheap "is this point roughly on screen" test (refreshed once per frame)
  inView(p) { if (this.frFrame !== this.frameNo) { this.frFrame = this.frameNo; this.camera.updateMatrixWorld(); this.frMat.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse); this.frustum.setFromProjectionMatrix(this.frMat); }
    this.frSphere.center.set(p.x, p.y + 1, p.z); return this.frustum.intersectsSphere(this.frSphere); }
  setNvg(on) {
    this.nvg = on; this.nvgAnim = 0.4; this.nvgDir = on ? 1 : -1;
    if (!this.nvgModel && this.assets && this.assets.nvg) { const g = new THREE.Group(); const m = this.assets.nvg.clone(true); m.traverse(o => { if (o.isMesh) { const n = (o.material.name || '').toLowerCase(); o.material = toon(n.includes('helmet') ? 0x5a5644 : n.includes('lens') ? 0x2f6b45 : 0x24262a); } });
      const b = new THREE.Box3().setFromObject(m); m.position.sub(b.getCenter(new THREE.Vector3())); g.add(m); g.visible = false; this.nvgModel = g; this.player.vmScene.add(g); }
    if (on) setTimeout(() => { if (this.nvg) document.body.classList.add('nvgOn'); }, 300); else document.body.classList.remove('nvgOn');
    for (const m of this.nkMats || []) { m.emissive.set(on ? 0x9dff9d : 0x000000); m.emissiveIntensity = on ? 1.2 : 1; }
    if (on) { sfx.click(); this.hud.toast('야간투시경 ON — 북한군이 빛나 보인다'); } else if (this.hudReady && this.state === 'play') this.hud.toast('야간투시경 OFF');
  }
  updateFog(dt) {
    const f = this.scene.fog; if (!f || this.map < 3) return; const p = this.player;
    let near = this.map === 4 ? 14 : this.map === 5 ? 24 : 10, far = this.map === 4 ? 140 : this.map === 5 ? 380 : 72;
    if (p.inJet) { const a = p.pos.y - heightAt(p.pos.x, p.pos.z); near = 90; far = Math.max(450, a * 2.6 + 450); }
    else if (this.intro && this.intro.active && this.intro.stage !== 'plane') { const a = this.player.pos.y - heightAt(this.player.pos.x, this.player.pos.z); near = Math.min(260, 40 + a * 0.4); far = Math.max(this.map === 4 ? 260 : 160, a * 3.4 + 300); }
    else { if (this.nvg) { near = 22; far = this.map === 4 ? 210 : 150; } if (p.ads && p.wdef && p.wdef.scope && !p.inVehicle) { near *= 2.2; far *= 3.2; } if (p.inVehicle && p.tankZoom > 0.5) far *= 1.6; }
    const k = Math.min(1, dt * 4); f.near += (near - f.near) * k; f.far += (far - f.far) * k;
  }
  pause() { if (this.state !== 'play') return; this.state = 'pause'; $('pause').classList.remove('hidden'); }
  onKill(en, head, by = 'player') { this.hud.kill(en.name, head, by); }
  onUnitKilled(victim, killer) {
    if (victim.team === 'enemy') this.hud.kill(victim.name, false, 'squad', false, killer && killer.name);
    else this.hud.kill(victim.name, false, 'foe', false, killer && killer.name);
  }
  onVehicleDestroyed(v, byPlayer) {
    if (v.team === 'ally') { this.hud.kill(v.name, false, 'foe', true, '적 전차 T-90'); this.hud.toast(v.name + ' 격파당함!'); return; }
    this.hud.kill(v.name, false, byPlayer ? (this.player.inVehicle ? 'tank' : 'player') : 'ally', true); if (byPlayer) this.player.kills++; }
  // who a soldier of `team` may shoot at
  hostiles(team) { if (team === 'enemy') { const l = this.allies.filter(a => a.alive); if (this.player.alive && !this.player.inJet) l.push(this.player); if (this.mp && this.mp.isHost) l.push(...this.mp.targets()); return l.length ? l : [this.player]; } return this.enemies.filter(e => !e.dead && e.active !== false); }
  teamUnits(team) { return team === 'enemy' ? this.enemies : this.allies; }
  fireRocket(a, b, c) { this.mission.fireRocket(a, b, c); }
  splash(...a) { this.mission.splash(...a); }
  enemyShot(...a) { this.mission.enemyShot(...a); }
  onPlayerDeath() {
    if (this.mp && this.mp.isClient) { this.hud.banner('전사했습니다', '5초 뒤 최근 체크포인트에서 재투입'); setTimeout(() => { if (this.state === 'play') this.mission.respawn(); }, 5000); return; }
    setTimeout(() => this.end(false), 1800); }
  // multiplayer: called by the lobby when the host presses start
  startMP(o) {
    this.mp = new MP(this, o.net, o); this.resetLevel();
    if (this.mp.isHost) { if (this.intro) this.intro.skip(); const p = this.player; if (p.vmRoot) p.vmRoot.visible = false; p.alive = false; p.hp = 0; document.body.classList.add('spectator'); this.hud.banner('호스트 관전 모드', 'WASD 이동 · 마우스 시점 · Shift 빠르게 · Space/C 위아래 · N 플레이어 따라가기'); }
    else this.mission.clientSetup && this.mission.clientSetup();
    this.mp.start(); this.start();
    if (this.mp.isHost) { const w = document.getElementById('wpnPick'); if (w) w.style.display = 'none'; }
  }
  continueFromCheckpoint() { this.mission.respawn(); $('end').classList.add('hidden'); $('hud').classList.remove('hidden'); this.state = 'play'; input.lock(); }
  end(win) {
    if (this.state !== 'play') return; this.state = 'end'; input.unlock();
    const p = this.player, acc = p.shots ? Math.round(p.hits / p.shots * 100) : 0;
    $('endTitle').textContent = win ? (this.map === 5 ? '캠프 페이지 탈출 성공!' : this.map === 4 ? '서울 탈환 성공!' : this.map === 3 ? '북한군 공장 전부 파괴!' : this.map === 2 ? '351고지 점령!' : '구역 확보!') : (this.map >= 3 && this.mission.done ? '기지 함락' : '전사했습니다'); $('endTitle').className = win ? 'win' : 'lose';
    $('endStats').innerHTML = `<div><span>처치</span><b>${p.kills} / ${this.enemies.length}</b></div><div><span>헤드샷</span><b>${p.heads}</b></div><div><span>명중률</span><b>${acc}%</b></div><div><span>시간</span><b>${Math.floor(this.elapsed / 60)}:${String(Math.floor(this.elapsed % 60)).padStart(2, '0')}</b></div>`;
    $('btnCheckpoint').classList.toggle('hidden', win); $('end').classList.remove('hidden');
  }

  throwGrenade(from, target, byPlayer, vel, team = 'enemy') {
    const mesh = new THREE.Group(); const gm = this.grenadeMat ||= toon(0x4a5a32); this.assets.grenadeScene.traverse(o => { if (o.isMesh) mesh.add(new THREE.Mesh(o.geometry, gm)); });
    mesh.scale.setScalar(1.3); mesh.position.copy(from); this.scene.add(mesh);
    let v = vel;
    if (!v) { // ballistic solve for a fixed flight time
      const T = 1.25; const d = target.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, 0, (Math.random() - 0.5) * 3)).sub(from);
      v = new THREE.Vector3(d.x / T, (d.y + 0.5 * 13 * T * T) / T, d.z / T);
    }
    this.grenades.push({ mesh, v: v.clone(), fuse: byPlayer ? 2.0 : 2.4, byPlayer, team });
  }
  explode(g) {
    const p = g.mesh.position.clone(); this.scene.remove(g.mesh); this.fx.explosion(p);
    const pd = p.distanceTo(this.player.chest()); sfx.boom(pd); this.shake = Math.max(this.shake, Math.max(0, 1.2 - pd / 20));
    this.mission.splash(p, 6.5, 130, g.byPlayer ? 15 : 0, g.byPlayer ? 'player' : g.team === 'ally' ? 'ally' : 'enemy');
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

  step(dt, inp) { this.lastInp = inp;
    this.frameNo++;
    if (this.state === 'play') {
      this.elapsed += dt;
      const intro = this.intro && this.intro.active ? this.intro : null;
      if (intro) { intro.update(dt, inp); if (intro.stage === 'plane') { this.fx.update(dt); return; } }
      else if (this.mp && this.mp.isHost) this.mp.spectate(dt, inp);
      else {
        if (this.map >= 3 && inp.chute) this.setNvg(!this.nvg);
        this.player.update(dt, inp);
      }
      if (this.mp) this.mp.update(dt);
      // building walls around the player are always solid, even before their chunk finishes streaming in
      if (this.chunks && this.chunks.extraCenters && !(this.mp && this.mp.isHost) && (this.colT = (this.colT || 0) - dt) <= 0) { this.colT = 0.5; this.chunks.extraCenters([this.player.pos]); }
      if (this.landmarks && this.landmarks.outer) this.landmarks.outer.visible = !!(intro || this.player.inJet);
      if (this.farCity && (this.frameNo & 15) === 0) this.farCity.update(this.player.pos.x, this.player.pos.z, intro || this.player.inJet ? 2600 : this.scene.fog.far);
      if (this.chunks) { this.chunks.update(this.player.pos.x, this.player.pos.z); if (this.chunks.dirty) { this.chunks.dirty = false; this.covers = coverSpots(this.colliders); } }
      this.allUnits.length = 0; for (const e of this.enemies) this.allUnits.push(e); for (const a of this.allies) this.allUnits.push(a);
      const M = this.mission;
      for (const e of this.enemies) if (e.sleep) M.sleepStep(e, dt); else e.update(dt, this);
      for (const a of this.allies) if (a.sleep) M.sleepStep(a, dt); else a.update(dt, this);
      this.updateGrenades(dt);
      this.mission.update(dt);
      if (this.noiseT > 0) { this.noiseT -= dt; if (this.noiseT <= 0) this.noiseAt = null; }
    } else if (this.player) this.player.updateCamera(dt);
    this.shake = Math.max(0, this.shake - dt * 1.5);
    if (this.jet) this.jet.update(dt);
    if (this.details && this.details.update) this.details.update(dt);
    { const loud = !!(this.player && this.player.inJet) || !!(this.intro && this.intro.active); if (this.wasLoud && !loud) { setWind(0); setJet(0); } this.wasLoud = loud; }  // never leave wind/engine sound running
    this.fx.update(dt); this.updateFog(dt); if (this.sky) this.sky.position.copy(this.camera.position);
    { const wantFar = (this.intro && this.intro.active && this.intro.stage !== 'plane') || this.player.inJet ? 3600 : 1200; if (this.camera.far !== wantFar) { this.camera.far = wantFar; this.camera.updateProjectionMatrix(); } }
    if (this.nvgModel) { // goggles flip down in front of the eyes (or up and away)
      if (this.nvgAnim > 0) { this.nvgAnim -= dt; const k = 1 - Math.max(0, this.nvgAnim) / 0.4; const t = this.nvgDir > 0 ? k : 1 - k; this.nvgModel.visible = this.nvgAnim > 0;
        const off = new THREE.Vector3(0, 0.3 - t * 0.2, -0.24).applyQuaternion(this.camera.quaternion); this.nvgModel.position.copy(this.camera.position).add(off);
        this.nvgModel.quaternion.copy(this.camera.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.9 + t * 0.9, Math.PI / 2, 0))); this.nvgModel.scale.setScalar(0.55); }
      else this.nvgModel.visible = false; }
    // keep the shadow camera around the player
    if (this.q.shadows && this.player) { const p = this.player.pos; this.sun.position.set(p.x + 30, 45, p.z - 55); this.sun.target.position.set(p.x, 0, p.z); }
  }
  render() {
    const r = this.renderer;
    this.vmCam.position.copy(this.camera.position); this.vmCam.quaternion.copy(this.camera.quaternion);
    if (this.vmCam.fov !== this.camera.fov) { this.vmCam.fov = this.camera.fov; this.vmCam.updateProjectionMatrix(); }
    r.autoClear = true;
    const inPlane = this.intro && this.intro.active && this.intro.stage === 'plane';
    const scn = inPlane ? this.intro.scene : this.scene;
    if (this.outline) { this.outline.autoClear = true; this.outline.render(scn, this.camera); } else r.render(scn, this.camera);
    if (this.player && this.player.alive && !this.player.inVehicle && !this.player.inJet && this.state !== 'menu' && !(this.intro && this.intro.active)) {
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
      slot: [1, 2, 3, 4, 5, 6, 7, 8].findIndex(n => this.edge['Digit' + n]), swap: !!this.edge.KeyQ, cycle: this.wheel, drop: !!this.edge.KeyX, scopeT: !!this.edge.KeyB, shield: !!this.edge.KeyV, interact: !!this.edge.KeyZ, chute: !!(this.edge.Slash || this.edge.NumpadDivide) };
    this.wheel = 0;
    this.edge = {};
    this.firePrev = fire; return o;
  },
};
addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Slash'].includes(e.code)) e.preventDefault();
  if (!input.keys[e.code]) {
    if (e.code === 'KeyC') input.crouchToggle = !input.crouchToggle;
    if (e.code === 'KeyE') input.adsToggle = !input.adsToggle;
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
const game = new Game(); window.__game = game; game.heightAt = heightAt; game.collapsedRuins = collapsedRuins; game.RUIN = RUIN;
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
if (game.map === 2) {
  document.querySelectorAll('#loading h1, #menu h1').forEach(h => h.innerHTML = '<small>PLAY TEST · 2</small>지옥의 참호전 · 351고지');
  document.querySelector('#menu .sub').textContent = '국군·미군 연합 부대가 참호를 지킨다. 북한군 T-90 전차 10대와 보병이 돌격해 온다! 아군 전차 4대와 RPG로 막아낸 뒤 북한군 1차 참호를 탈환하고 351고지 정상을 점령하라. 아군 전차 옆에서 E를 누르면 직접 몰 수 있어요.';
}
$('btnStart').onclick = () => game.start();
const lobby = setupLobby(game); { const b = document.createElement('button'); b.className = 'btn'; b.id = 'btnMp'; b.style.background = '#2b6cb0'; b.style.marginLeft = '10px'; b.textContent = '멀티플레이 ▶'; $('btnStart').after(b); b.onclick = () => { if (game.map !== 4 && game.map !== 5) { alert('멀티플레이는 서울 탈환 · 캠프 페이지 맵에서 돼요'); return; } lobby.open(); }; }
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
    try { game.step(Math.min(realDt, 1 / 30), inp); game.render(); game.hud.update(realDt, realDt); }
    catch (err) { if (!game.errShown) { game.errShown = true; console.error(err); game.hud.banner('오류가 났어요', String(err && err.message || err).slice(0, 120)); } }
    if (game.state === 'play') { // dynamic resolution: keep ~45+ fps
      game.perfT += realDt; game.perfN++;
      if (game.perfT > 1.5) { const fps = game.perfN / game.perfT; game.perfT = 0; game.perfN = 0;
        let r = game.ratio; if (fps < 40) r = Math.max(game.q.minRatio, r * (fps < 25 ? 0.8 : 0.9)); else if (fps > 57) r = Math.min(game.q.pixelRatio, r * 1.06);
        if (Math.abs(r - game.ratio) > 0.01) { game.ratio = r; game.renderer.setPixelRatio(r); } } }
  }
  requestAnimationFrame(frame);
}
// if the GPU runs out of memory the canvas goes black: say so instead of leaving a dead screen
addEventListener('webglcontextlost', e => { e.preventDefault(); const el = $('loadMsg'); game.hud && game.hud.banner('그래픽 메모리가 부족해요', '설정에서 그래픽 품질을 "저"로 낮추고 새로고침하세요'); }, true);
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
  shotFrom: (x, y, z, tx, ty, tz) => { const c = game.camera.clone(); c.position.set(x, y, z); if (game.sky) game.sky.position.set(x, y, z); if (game.farCity) game.farCity.update(x, z, y > 60 ? 2600 : game.scene.fog.far); if (game.landmarks && game.landmarks.outer) game.landmarks.outer.visible = y > 60; c.lookAt(tx, ty, tz); c.updateMatrixWorld(); game.renderer.autoClear = true; if (game.outline) game.outline.autoClear = true; if (game.outline) game.outline.render(game.scene, c); else game.renderer.render(game.scene, c); return game.renderer.domElement.toDataURL('image/jpeg', 0.85); },
  shot: () => { game.render(); return game.renderer.domElement.toDataURL('image/jpeg', 0.85); },
  info: () => ({ allies: game.allies.map(a => [a.state, Math.round(a.hp), a.pos.x.toFixed(1), a.pos.z.toFixed(1)]), veh: (game.vehicles || []).map(v => [v.name, Math.round(v.hp), v.pos.x.toFixed(1), v.pos.z.toFixed(1)]), inVeh: !!game.player.inVehicle, phase: game.mission.phase, cap: +game.mission.capture.toFixed(2), state: game.state, hp: game.player.hp, mag: game.player.mag, enemies: game.enemies.map(e => [e.state, Math.round(e.hp), e.pos.x.toFixed(1), e.pos.z.toFixed(1)]), kills: game.player.kills }),
};
