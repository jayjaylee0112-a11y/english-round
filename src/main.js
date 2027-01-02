import { Cine6 } from './cine6.js';
import * as THREE from 'three';
import { OutlineEffect } from 'three/examples/jsm/effects/OutlineEffect.js';
import { loadAssets, buildTemplate, toon } from './assets.js';
import { buildWorld, coverSpots, hasLOS, rayWorld, heightAt, groundAt, underFloor, rectPoly, setMap } from './world.js';
import { Mission2 } from './mission2.js';
import { Mission3 } from './mission3.js';
import { Mission4, CLEAR4 } from './mission4.js';
import { Mission6, lcacGeo } from './mission6.js';
import { buildIncheon } from './world6.js';
import { Mission5 } from './mission5.js';
import { Mission7, soloMode, Drop7 } from './mission7.js';
import { buildWaste, wasteSky } from './world7.js';
import { Opening } from './opening.js';
import { loadHeroes, faceTick, setHands, headLod } from './heroes.js';
import { MenuScene, SETS } from './menu3d.js';
import { setupMenu } from './menu.js';
import { Feats } from './feats.js';
import { Juice } from './juice.js';
import { buildCamp } from './world5.js';
import { setRuinKit, RUIN } from './ruins.js';
import { decorate4 } from './deco45.js';
import { Jet } from './jet.js';
import { setHeliParts } from './heli.js';
import { Strike } from './strike.js';
import { MP } from './mp.js';
import { setupLobby } from './lobby.js';
import { touch, setupTouch } from './touch.js';
import { Crowd, weldAll } from './crowd.js';
import { buildStation } from './station.js';
import { initShops } from './shops.js';
import { patchShaders, snowScene, snowOn, Snowfall } from './winter.js';
import { Civilians, loadCivs } from './civ.js';
import { Story } from './story.js';
import { buildBlocks, inBlock } from './tower4.js';
import { Storm } from './storm.js';
import { Cries } from './cry.js';
import { Inserts } from './ceramic.js';
import { Notes, allNotes, lastPage } from './notes.js';
import { underStation, stationView, STATION } from './station.js';
import { propMat } from './world3.js';
import { buildDetails, detailSkip } from './details.js';
import { inWay } from './ropeway.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { collapsedRuins } from './world4.js';
import { STRIP, SEOUL, blockedAt, busySpot, height4, groundMat as groundMat4, civSpots } from './world4.js';
import { initSeoul, FarCity, ChunkManager4, buildLandmarks, landmarkSkip, duskSky } from './world4.js';
import { WEAPONS } from './player.js';
import { Intro } from './intro.js';
import { ChunkManager, nightSky, FACTORIES3 } from './world3.js';
import { Enemy, Soldier } from './enemy.js';
import { Player } from './player.js';
import { HUD } from './hud.js';
import { FX } from './fx.js';
import { initAudio, sfx, setVolume, audio, setWind, setJet, setRotor, setEngine, stopVoice } from './audio.js';
import { Mission } from './mission.js';

const $ = id => document.getElementById(id);
const TEST = /[?&]test/.test(location.search);
patchShaders();
const isChromebook = /CrOS/.test(navigator.userAgent);

// ---------- settings ----------
const defaults = { map: 1, quality: 'low', aimAssist: true, sens: 1, volume: 0.6, showFps: true, touch: null, touchSens: 1, touchSize: 1, diff: 'normal' };
let settings = { ...defaults };
try { settings = { ...defaults, ...JSON.parse(localStorage.getItem('rokSettings') || '{}') }; } catch (e) {}
const URL_MAP = (/[?&]map=(\d)/.exec(location.search) || [])[1] || window.EG_MAP;   /* without a number: the mission of last time, chosen in index.html */
const saveSettings = () => { try { localStorage.setItem('rokSettings', JSON.stringify(settings)); } catch (e) {} };
const QUALITY = {
  low: { pixelRatio: 0.75, minRatio: 0.45, shadows: false, outline: false, aa: false, enemyDetail: 'vlo', vmDetail: 'lo', shadowSize: 0 },
  medium: { pixelRatio: 1, minRatio: 0.55, shadows: false, outline: 'chars', aa: false, enemyDetail: 'lo', vmDetail: 'lo', shadowSize: 0 },
  high: { pixelRatio: Math.min(1.5, window.devicePixelRatio || 1), minRatio: 0.7, shadows: true, outline: true, aa: true, enemyDetail: 'hi', vmDetail: 'hi', shadowSize: 2048 },
};

// a phone has few but very fine pixels: draw about as many as on the school Chromebook, or it looks like mosaic (the frame rate still lowers it by itself)
if (touch.phone) for (const k of ['low', 'medium']) { const q = QUALITY[k], r = Math.min(window.devicePixelRatio || 1, Math.max(q.pixelRatio, Math.sqrt(1024 * 576 / (screen.width * screen.height)) * (k === 'low' ? 1 : 1.25))); q.minRatio = Math.max(q.minRatio, r * 0.55); q.pixelRatio = r; }

class Game {
  constructor() {
    this.settings = settings; this.q = QUALITY[settings.quality];
    this.map = URL_MAP ? +URL_MAP : 4; setMap(this.map);
    if (this.map === 7) { const n = document.querySelector('#status .name'); if (n) { n.lastChild.textContent = '전갈부대 훈련병'; const f = n.querySelector('.flag'); if (f) f.style.display = 'none'; } }
    this.nvg = false; this.allies = []; this.allUnits = [];
    this.frustum = new THREE.Frustum(); this.frMat = new THREE.Matrix4(); this.frSphere = new THREE.Sphere(new THREE.Vector3(), 1.6); this.frameNo = 0;
    this.state = 'loading'; this.shake = 0; this.noiseAt = null; this.noiseT = 0; this.grenades = []; this.shields = []; this.grenadeDanger = false; this.elapsed = 0;
  }
  async init() {
    const q = this.q;
    let r = null; for (let k = 0; !r; k++) try { r = new THREE.WebGLRenderer({ antialias: q.aa, powerPreference: 'high-performance', preserveDrawingBuffer: TEST }); } catch (e) { if (k > 4) throw e; await new Promise(ok => setTimeout(ok, 1500)); }   /* a busy graphics card can say no the first time: ask again instead of hanging on the loading screen */
    this.renderer = r; r.debug.checkShaderErrors = TEST;   /* asking the graphics card for its error text makes the picture wait */
    r.setPixelRatio(q.pixelRatio); r.setSize(innerWidth, innerHeight); r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
    r.shadowMap.enabled = q.shadows; r.shadowMap.type = THREE.PCFSoftShadowMap;
    $('game').appendChild(r.domElement);
    this.outline = q.outline ? new OutlineEffect(r, { defaultThickness: 0.0035, defaultColor: [0.04, 0.04, 0.06] }) : null;
    this.scene = new THREE.Scene(); this.scene.updateMatrixWorld = function (force) { for (const c of this.children) if (c.visible) c.updateMatrixWorld(force); };   // the scene itself never moves; what is hidden needs no matrices until it is shown
    this.camera = new THREE.PerspectiveCamera(74, innerWidth / innerHeight, 0.08, 1200);
    this.vmCam = new THREE.PerspectiveCamera(74, innerWidth / innerHeight, 0.01, 10);
    addEventListener('resize', () => this.resize());
    // lights
    const M5 = this.map === 5, M6 = this.map === 6, M7 = this.map === 7, M3 = this.map >= 3 && !M5 && !M6 && !M7, M4 = this.map === 4, DUSK = M4 || M5 || M6;
    this.scene.add(new THREE.HemisphereLight(DUSK ? 0xb6c4e0 : M3 ? 0x8494b8 : 0xdfe8ff, DUSK ? 0x5c6270 : M3 ? 0x24241c : 0x5a5238, DUSK ? 1.75 : M3 ? 1.15 : 1.25));
    const sun = this.sun = new THREE.DirectionalLight(DUSK ? 0xdfe6f6 : M3 ? 0xb4c4ff : 0xfff0d8, DUSK ? 1.55 : M3 ? 1.5 : 2.6); sun.position.set(DUSK ? -50 : 30, DUSK ? 22 : 45, DUSK ? -40 : -55);
    if (q.shadows) { sun.castShadow = true; sun.shadow.mapSize.set(q.shadowSize, q.shadowSize); Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 160 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; }
    this.scene.add(sun); this.scene.add(sun.target);
    let w;
    if (M4) { // Seoul at dusk, real OSM buildings streamed in chunks
      $('loadBar').style.width = '3%';
      const json = await fetch((window.ASSET_URLS && window.ASSET_URLS['seoul.json']) || 'assets/seoul.json').then(r => r.json()); await initSeoul(json); initShops(this.settings.quality !== 'low');
      try { setRuinKit(await new GLTFLoader().loadAsync((window.ASSET_URLS && window.ASSET_URLS['ruin_kit.glb']) || 'assets/ruin_kit.glb')); } catch (e) { console.warn('ruin kit', e); }
      this.colliders = []; this.sky = duskSky(this.scene); this.scene.fog = new THREE.Fog(0x4a5464, 12, 150); r.toneMappingExposure = 1.35;
      this.landmarkBoxes = []; const lmSkip = landmarkSkip();
      const skip = b => lmSkip(b) || detailSkip(b) || inBlock(b.cx, b.cz, 7) || inWay(b) || CLEAR4.some(([x, z, rr]) => Math.hypot(b.cx - x, b.cz - z) < rr);
      buildStation(this.scene, this.landmarkBoxes);
      for (const B of buildBlocks(this.scene)) { const o = new THREE.Box3(); for (const q of B.boxes) o.union(q); o.parts = B.boxes; this.landmarkBoxes.push(o); }
      this.landmarks = buildLandmarks(this.scene, this.landmarkBoxes); this.details = buildDetails(this.scene, this.landmarkBoxes); this.colliders.push(...this.landmarkBoxes); this.deco = decorate4(this.scene, null, heightAt, (x, z, r) => blockedAt(x, z, r) || inBlock(x, z, 3 + (r || 0)), busySpot);
      this.chunks = new ChunkManager4(this.scene, this.colliders, skip); this.farCity = new FarCity(this.scene, skip); this.covers = [];
      w = { plumes: [[-560, -1890], [-380, -2300], [560, -1300], [60, -1560], [-470, -2050], [-300, -1690]].map(([x, z]) => new THREE.Vector3(x, heightAt(x, z) + 14, z)) };
    } else if (M5) { // Camp Page, Yanggu: dawn in a mountain valley
      setHeliParts(await new GLTFLoader().loadAsync((window.ASSET_URLS && window.ASSET_URLS['air.glb']) || 'assets/air.glb'));
      this.colliders = []; this.sky = duskSky(this.scene); this.scene.fog = new THREE.Fog(0x7a8494, 24, 420); r.toneMappingExposure = 1.3;
      w = buildCamp(this.scene, this.colliders); this.deco = w.deco; this.campBoxes = this.colliders.slice(); this.covers = coverSpots(this.colliders);
    } else if (M6) { // Incheon: a grey winter morning over the bay
      const load = async n => new GLTFLoader().loadAsync((window.ASSET_URLS && window.ASSET_URLS[n]) || 'assets/' + n); this.lcacGeo = lcacGeo(await load('lcac.glb')); try { this.jetGltf = await load('f16.glb'); } catch (e) { console.warn('f16', e); }
      this.colliders = []; this.sky = duskSky(this.scene); this.scene.fog = new THREE.Fog(0x7f8b98, 40, 330); r.toneMappingExposure = 1.35;
      this.cvGltf = await load('carrier.glb'); this.airGltf = await load('air.glb'); setHeliParts(this.airGltf);
      w = this.icn = buildIncheon(this.scene, this.colliders, this.cvGltf, this.airGltf); this.icnBoxes = this.colliders.slice(); this.covers = coverSpots(this.colliders);
    } else if (M7) { // Gaepo-dong on a clear day
      setHeliParts(await new GLTFLoader().loadAsync((window.ASSET_URLS && window.ASSET_URLS['air.glb']) || 'assets/air.glb'));
      this.colliders = []; this.sky = wasteSky(duskSky(this.scene)); this.scene.fog = new THREE.Fog(0xcfe0ec, 90, 620); r.toneMappingExposure = 1.12; w = this.waste = buildWaste(this.scene); this.covers = [];
    } else if (M3) { // night, streamed chunks
      this.colliders = []; this.sky = nightSky(this.scene); this.scene.fog = new THREE.Fog(0x141b24, 10, 70); r.toneMappingExposure = 1.3;
      this.chunks = new ChunkManager(this.scene, this.colliders); this.covers = [];
      w = { plumes: FACTORIES3.map(f => new THREE.Vector3(f.x + (f.team === 'enemy' ? 6 : -6), heightAt(f.x, f.z) + 16, f.z + (f.team === 'enemy' ? -3 : 3))) };
    } else { w = buildWorld(this.scene, q); this.colliders = w.colliders; this.covers = coverSpots(this.colliders); }
    if (M4 || M5 || M6) { // deep winter over Seoul, Yanggu and Incheon
      if (!M6) { snowScene(this.scene); snowOn([groundMat4, propMat, RUIN.mat]); } this.snow = new Snowfall(this.scene, this.settings.quality === 'low' ? 1100 : this.settings.quality === 'medium' ? 1900 : 2800);
      if (M4) { try { await loadCivs((window.ASSET_URLS && window.ASSET_URLS['civ.json']) || 'assets/civ.json'); const L = civSpots(); this.civs = new Civilians(this.scene, L.filter(c => !c[4]), heightAt); const inside = new Civilians(this.scene, L.filter(c => c[4]), (x, z) => { const u = underFloor(x, z); return u === null ? heightAt(x, z) : u; }); this.civs.items.push(...inside.items); } catch (e) { console.warn('civ', e); } }
      try { await loadHeroes(); } catch (e) { console.warn('heroes', e); }
      this.story = new Story(this); }
    this.fx = new FX(this.scene); this.fx.addSmoke(w.plumes.slice(0, q.shadows ? 9 : 6));
    this.assets = await loadAssets(p => { $('loadBar').style.width = Math.round(p * 100) + '%'; }, { lowTanks: this.map >= 2, map3: M3 || M5 || M6 || M7 });
    if (M3 || M5 || M6) { this.nkMats = []; }
    { const L = k => { const a = []; this.assets.meshes[k].traverse(o => { if (o.isSkinnedMesh) a.push(o.geometry); }); return a; }; if (q.enemyDetail === 'vlo') Soldier.nearGeo = L('lo'); Soldier.fineGeo = L('hi'); setHands(this.assets.meshes); }
    if (this.assets.meshes.xlo) { Soldier.farGeo = []; this.assets.meshes.xlo.traverse(o => { if (o.isSkinnedMesh) Soldier.farGeo.push(o.geometry); }); }
    if (q.enemyDetail === 'vlo' && !/[?&]nocrowd/.test(location.search)) Soldier.crowd = new Crowd(this.scene);   // quality low: no outlines and no shadows, so the soldiers can be drawn all together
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
    if (M6 && this.jetGltf) this.jet = new Jet(this, this.jetGltf, new THREE.Vector3(-1290, 0, 168), Math.PI);
    this.mission = M7 ? new Mission7(this) : M6 ? new Mission6(this) : M5 ? new Mission5(this) : M4 ? new Mission4(this) : this.map === 3 ? new Mission3(this) : this.map === 2 ? new Mission2(this) : new Mission(this);
    if (M3) { this.intro = new Intro(this); if (M4) { this.intro.dropXZ = [-195, -272]; this.intro.picks = ['m4', 'k13', 'amr', 'rpg', 'magnum']; this.intro.weapons = WEAPONS; this.intro.names = Object.fromEntries(Object.entries(WEAPONS).map(([k, v]) => [k, v.name])); } }
    if (M4) try { setHeliParts(await new GLTFLoader().loadAsync((window.ASSET_URLS && window.ASSET_URLS['air.glb']) || 'assets/air.glb')); } catch (e) { console.warn('air', e); }
    if (M7) this.intro = new Drop7(this);
    if (this.map >= 3 && !M7) this.strike = new Strike(this);
    if (M5 && (!TEST || location.search.includes('cine'))) { this.film = new Opening(this); this.film.done = () => { this.last5 = 0; const p = this.player; if (this.mp && this.mp.isHost) return; if (this.story) this.story.reset(); void p; this.mission.blast(); }; }
    if (M6) { this.intro = new Intro(this); this.intro.skip(); if (!TEST || location.search.includes('cine')) { this.film = new Cine6(this); this.film.done = () => { if (this.mp && this.mp.isHost) return; if (this.story) this.story.reset(); this.mission.sailT = 40; this.hud.banner('인천 앞바다 · 항공모함', '상륙정을 타고 마시안 해변으로 · Operation Incheon'); sfx.objective(); }; } }   // only for the parachute after an ejection
    if (M3 || M5 || M6) { const seen = new Set(); this.tplNk.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (!seen.has(m)) { seen.add(m); this.nkMats.push(m); m.defines = { ...(m.defines || {}), NVG_HOT: '' }; m.needsUpdate = true; } }); }
    if (Soldier.crowd) for (const t of [this.tplNk, this.tplAlly, this.map === 7 ? null : this.tplUs]) if (t) Soldier.crowd.prepare(t, [Soldier.nearGeo, Soldier.farGeo, Soldier.fineGeo]);
    this.fogDay = this.scene.fog ? this.scene.fog.color.clone() : null; if (this.map >= 3) this.player.vmScene.fog = new THREE.Fog(0, 900, 1800);
    this.cries = new Cries(this); this.inserts = new Inserts(this); if (this.map >= 4) this.juice = new Juice(this); if (M4 || M6) { this.notes = new Notes(this); const L = M4 ? this.landmarkBoxes : this.icnBoxes; L.push(...this.notes.boxes); this.colliders.push(...this.notes.boxes); this.storm = new Storm(this); } this.resetLevel(); await this.prewarm(); if (!TEST) await this.warmHud(); this.menu3 = new MenuScene(this); this.menu3.fade = $('mFade'); if (!TEST || /[?&]menu/.test(location.search)) this.menu3.begin();
    this.state = 'menu'; ui.show(); if (TEST) $('loading').classList.add('hidden'); else { $('loading').classList.add('gone'); setTimeout(() => $('loading').classList.add('hidden'), 950); }
  }
  // every shader, picture and mesh of the first minutes goes to the graphics card while the loading screen is still up. It used to happen in the middle of the fight (freezes of 0.1 to 0.3 s)
  async prewarm() {
    const r = this.renderer, cam = this.camera.clone(), scn = this.scene; $('loadMsg').textContent = '전투 준비 중…';
    try {
      const seen = new Set(); for (const e of [...this.enemies, ...this.allies]) if (!e.root.parent && !seen.has(e.side || e.team)) { seen.add(e.side || e.team); r.compile(e.root, cam, scn); }
      for (const t of [this.tplNk, this.tplRok]) r.compile(t, cam, scn);
      await Promise.race([Promise.all([r.compileAsync(scn, cam), r.compileAsync(this.player.vmScene, this.vmCam)]), new Promise(ok => setTimeout(ok, 12000))]);
      const p = this.player.pos, at = this.map === 4 ? [[-195, -318]] : this.map === 6 ? [[p.x, p.z], [-776, -62]] : [[p.x, p.z]]; r.setViewport(0, 0, 64, 36);
      for (const [x, z] of at) for (let k = 0; k < 6; k++) { cam.position.set(x, heightAt(x, z) + 1.6, z); cam.rotation.set(0, k * Math.PI / 3, 0, 'YXZ'); cam.updateMatrixWorld(); Soldier.tick++; r.render(scn, cam); await new Promise(ok => setTimeout(ok, 0)); }
      r.render(this.player.vmScene, this.vmCam);
      /* everything that stands anywhere on this map is drawn once, however far away; the crowd and the heroes' heads in every size. Nothing is left to be sent to the graphics card in the middle of a fight */
      { const cull = [], hid = [], face = []; scn.traverse(o => { if (o.isMesh || o.isLine || o.isPoints) { if (o.frustumCulled) { o.frustumCulled = false; cull.push(o); } if (!o.visible && (o.name === 'PATCH' || o.name === 'RIFLE' || o.name === 'BLOB')) { o.visible = true; hid.push(o); } if (o.name === 'FACE') face.push([o, o.geometry]); } });
        if (Soldier.crowd) Soldier.crowd.warm = true; for (const d of [2, 8, 25]) { for (const [f] of face) headLod(f, d, false); Soldier.tick++; r.render(scn, cam); await new Promise(ok => setTimeout(ok, 0)); if (d === 2) for (const o of cull) o.frustumCulled = true; /* the heads are never culled: the other two sizes cost next to nothing */ } if (Soldier.crowd) Soldier.crowd.warm = false; for (const [f, g] of face) f.geometry = g; for (const o of hid) o.visible = false; }
      { const o = this.warmRing = new THREE.Mesh(new THREE.RingGeometry(1, 2, 8), new THREE.MeshBasicMaterial({ color: 0xff3a28, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide })); o.position.copy(cam.position); o.position.z -= 5; o.frustumCulled = false; scn.add(o); this.fx.explosion(o.position.clone()); this.fx.tracer(o.position, cam.position); r.render(scn, cam); scn.remove(o); for (const it of this.fx.items) it.t = 1e9; this.fx.update(0.01); this.fx.light.intensity = 0; this.fx.lightT = 0; this.fx.light.distance = 8; }   /* the red rings of falling shells, sparks and tracers too */
    } catch (e) { console.warn('prewarm', e); }
    r.setViewport(0, 0, innerWidth, innerHeight); await this.enlist();
  }
  // the browser draws every letter and box of the fight once, behind the loading picture: the first banner with a toast and hits used to stop the game for up to 0.1 s
  async warmHud() {
    const h = this.hud, H = $('hud'), L = $('loading'), p = this.player.pos, next = () => new Promise(ok => { const t = setTimeout(ok, 150); requestAnimationFrame(() => { clearTimeout(t); ok(); }); }), shown = [];
    try { H.classList.remove('hidden'); L.style.opacity = 0.99; h.banner('0123456789 연속 처치! 웨이브 성공', '방패 보충 · 체력 회복 · 체크포인트 · Operation Homecoming'); h.toast('공중 지원 준비 완료 — Y 키로 조준한 곳에 폭격! 탄약 수류탄 획득'); for (let i = 0; i < 4; i++) h.kill('북한군 해안 수비대', i % 2 === 0, i === 3 ? 'foe' : 'player'); for (const [x, z] of [[9, 0], [-9, 3], [0, -9]]) h.damageFrom(p.clone().add(new THREE.Vector3(x, 0, z))); h.hitmarker(true, true);
      for (const [id, txt] of [['pickPrompt', '<kbd>Z</kbd> AK-Ø 탄약 줍기 (30 | 90)'], ['prompt', '<kbd>R</kbd> 재장전'], ['nadeWarn', ''], ['combo', '트리플 킬!'], ['boss', ''], ['capture', '']]) { const e = $(id); if (!e) continue; shown.push([e, e.style.display, e.className, txt ? e.innerHTML : null]); e.style.display = 'block'; e.classList.add('on'); if (txt) e.innerHTML = txt; }
      h.update(0.016, 0.016); for (let i = 0; i < 4; i++) await next(); } catch (e) { console.warn('hud', e); }
    for (const [e, d, c, t] of shown) { e.style.display = d; e.className = c; if (t !== null) e.innerHTML = t; } h.fresh(); H.classList.add('hidden'); L.style.opacity = '';
  }
  // soldiers for the big attacks are made here, on the loading screen: fifty at once used to stop the picture for 0.2 s
  async enlist() {
    const n = { 4: { nk: 16, rok: 4 }, 5: { nk: 40, rok: 6 }, 6: { nk: 64, rok: 14 } }[this.map], R = { nk: [], rok: [], us: [] }; if (!n) return;
    for (const s of ['nk', 'rok']) for (let i = 0; i < n[s]; i++) { R[s].push(this.mission.unit(s, 0, 0, 0, { y: 0 })); if (i % 8 === 7) await new Promise(ok => setTimeout(ok, 0)); }
    this.reserve = R;
  }
  resize() { const r = this.renderer; r.setSize(innerWidth, innerHeight); for (const c of [this.camera, this.vmCam]) { c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); } }
  los(a, b) { return hasLOS(this.colliders, a, b); }

  // delayed ending that belongs to this round only: restarting (or respawning) in the meantime cancels it
  later(fn, ms) { const n = this.round || 0; setTimeout(() => { if ((this.round || 0) === n) fn(); }, ms); }
  resetLevel() { this.round = (this.round || 0) + 1; this.fellAt = ''; this.fell = 0; if (this.strike) this.strike.reset();
    for (const g of this.grenades) this.scene.remove(g.mesh); this.grenades = []; for (const s of [...this.shields]) this.dropShield(s); setJet(0); setWind(0); setEngine(0); this.daze = 0; if (this.whiteEl) this.whiteEl.style.display = 'none'; this.streak = 0; this.slowT = 0; if (this.storm) this.storm.reset(); if (this.cries) { this.cries.reset(); this.inserts.reset(); } this.dark = 0; if (this.sky && this.sky.material.uniforms.haze) this.sky.material.uniforms.haze.value.set(0, 0, 0, 0); if (this.story) this.story.reset();
    if (this.player.inVehicle) this.player.exitVehicle(false);
    if (this.player.inJet) { this.player.inJet.pilot = null; this.player.inJet = null; }
    for (const c of this.covers) c.taken = null;
    const p = this.player; Object.assign(p, { hp: 100, alive: true, reloading: 0, grenades: 2, yaw: 0, pitch: 0, vy: 0, shots: 0, hits: 0, heads: 0, kills: 0, crouch: false,
      rpgReload: 0, switchT: 0 });
    p.resetInventory();
    p.pos.set(0, heightAt(0, 40), 40); p.y = p.pos.y; p.vel.set(0, 0, 0); p.vm.play('Idle', { fade: 0 });
    this.elapsed = 0; this.shake = 0; if (this.hud) this.hud.fresh(); if (this.feats) this.feats.reset(); if (this.juice) this.juice.reset();
    if (this.chunks) this.chunks.update(this.map === 4 ? -195 : 0, this.map === 4 ? -318 : 540, true);
    this.mission.setup(); weldAll(this.scene); weldAll(this.player.vmScene);
    if (this.intro) { this.setNvg(false); if (this.map === 6) this.intro.skip(); else this.intro.start(); }
  }
  // ---- ballistic shields (V key). `owner` = 'me' or a player id; at most 6 per owner stay up ----
  addShield(s, owner) {
    if (!this.shieldProto) { const g = new THREE.Group(), dark = toon(0x2c3036), rim = toon(0x5d636b), win = toon(0x7fa7bd);
      const add = (w, h, d, x, y, z, mt) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mt); o.position.set(x, y, z); g.add(o); };
      add(1.36, 1.16, 0.1, 0, 0.62, 0, dark); add(1.4, 0.08, 0.12, 0, 1.22, 0, rim); add(1.4, 0.08, 0.12, 0, 0.04, 0, rim); add(0.5, 0.14, 0.11, 0, 1.0, -0.005, win); for (const sx of [-0.55, 0.55]) add(0.06, 0.5, 0.06, sx, 0.25, 0.28, rim);
      const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.16), new THREE.MeshBasicMaterial({ color: 0xffd36a })); tag.position.set(0, 0.62, -0.056); tag.rotation.y = Math.PI; g.add(tag); this.shieldProto = g; }
    const mesh = this.shieldProto.clone(); mesh.position.set(s.x, s.y, s.z); mesh.rotation.y = s.w; this.scene.add(mesh);
    const box = new THREE.Box3(new THREE.Vector3(s.x - 0.75, s.y - 0.1, s.z - 0.75), new THREE.Vector3(s.x + 0.75, s.y + 1.24, s.z + 0.75)); box.poly = rectPoly(s.x, s.z, 0.7, 0.08, s.w); box.temp = true;
    this.colliders.push(box); this.shields.push({ mesh, box, owner }); const own = this.shields.filter(o => o.owner === owner); if (own.length > 6) this.dropShield(own[0]);
  }
  dropShield(o) { this.scene.remove(o.mesh); let i = this.colliders.indexOf(o.box); if (i >= 0) this.colliders.splice(i, 1); i = this.shields.indexOf(o); if (i >= 0) this.shields.splice(i, 1); }
  start() {
    if (this.menu3) this.menu3.end(); initAudio(); setVolume(settings.volume);
    ui.hide(); ui.pause(false); $('end').classList.add('hidden'); $('hud').classList.remove('hidden');
    this.state = 'play'; input.lock(); this.feats.begin();
    const I = this.intro; input.edge = {}; input.crouchToggle = input.adsToggle = false; if (this.map === 5 && !window.FILM && !(this.film && this.film.start()) && !(this.mp && this.mp.isHost)) this.mission.blast(); if (this.map === 6 && this.film) this.film.start();
    if (I && I.active && I.stage === 'plane') {
      if (this.map !== 4) { if (I.t < 0.5) this.hud.banner('C-17 · 고도 4,200m', '강하 준비 — 야간투시경 지급 (착지 후 / 키)'); }
      else if (this.briefed || (TEST && !location.search.includes('cine'))) I.jump(); else { this.briefed = true; I.narrate(); }
      if (this.map === 4 && this.mp && this.mp.cole) this.later(() => this.hud.toast('당신은 COLE 대위 — T 키: 집결 지점 표시'), 400);
    }
  }
  // thrown down by the shell: the picture comes back from white while you get up
  dazeStep(dt) { const k = Math.min(1, (this.daze -= dt) / 2.2), c = this.camera, w = this.whiteEl; if (k > 0) { const s = k * k * (3 - 2 * k); c.position.y -= s * 1.12; c.rotateZ(s * 0.62 + Math.sin(this.elapsed * 3.1) * 0.05 * s); c.rotateX(Math.sin(this.elapsed * 2.3) * 0.09 * s + s * 0.16); c.updateMatrixWorld(); const r = this.player.vmRoot; r.position.copy(c.position); r.quaternion.copy(c.quaternion); r.translateY(-0.28 * s); r.updateMatrixWorld(true); }
    if (w) { const o = Math.max(0, Math.min(1, (this.daze - 1.5) / 1.1)); w.style.opacity = o; if (this.daze <= 0) { w.style.display = 'none'; this.daze = 0; } } }
  // cheap "is this point roughly on screen" test (refreshed once per frame)
  inView(p) { if (this.frFrame !== this.frameNo) { this.frFrame = this.frameNo; this.camera.updateMatrixWorld(); this.frMat.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse); this.frustum.setFromProjectionMatrix(this.frMat); }
    this.frSphere.center.set(p.x, p.y + 1, p.z); return this.frustum.intersectsSphere(this.frSphere); }
  setNvg(on) {
    this.nvg = on; this.nvgAnim = 0.4; this.nvgDir = on ? 1 : -1;
    if (!this.nvgModel && this.assets && this.assets.nvg) { const g = new THREE.Group(); const m = this.assets.nvg.clone(true); m.traverse(o => { if (o.isMesh) { const n = (o.material.name || '').toLowerCase(); o.material = toon(n.includes('helmet') ? 0x5a5644 : n.includes('lens') ? 0x2f6b45 : 0x24262a); } });
      const b = new THREE.Box3().setFromObject(m); m.position.sub(b.getCenter(new THREE.Vector3())); g.add(m); g.visible = false; this.nvgModel = g; this.player.vmScene.add(g); }
    if (on) setTimeout(() => { if (this.nvg) document.body.classList.add('nvgOn'); }, 300); else document.body.classList.remove('nvgOn');
    if (this.fogDay && this.scene.fog) { this.player.vmScene.fog.color.setRGB(0, on ? 9 : 0, 0); if (on) this.scene.fog.color.setRGB(0, 9, 0); else this.scene.fog.color.copy(this.fogDay); }   // switches every material to night vision (winter.js); only NK soldiers stay hot
    if (this.sky && this.sky.material.uniforms && this.sky.material.uniforms.dim) this.sky.material.uniforms.dim.value = on ? 0.16 : 1;
    if (on) { sfx.click(); this.hud.toast('야간투시경 ON — 북한군만 빛난다'); } else if (this.hudReady && this.state === 'play') this.hud.toast('야간투시경 OFF');
  }
  updateFog(dt) {
    { const G = this.mission && this.mission.guide; if (G) G.mesh.material.color.setHex(this.nvg ? 0x747474 : 0xffc83a); }   // the arrows must not shine like a soldier in night vision
    const f = this.scene.fog; if (!f || this.map < 3) return; const p = this.player;
    let near = this.map === 4 ? 14 : this.map === 5 ? 24 : this.map === 7 ? 90 : 10, far = this.map === 7 ? 600 : this.map === 4 ? 140 : this.map === 5 ? 380 : this.map === 6 ? (this.player.pos.x < -800 || this.player.aboard ? 560 : 330) : 72; if (this.map === 6) near = 40;
    if (p.inJet) { const a = p.pos.y - heightAt(p.pos.x, p.pos.z); near = 90; far = Math.max(450, a * 2.6 + 450); if (p.inJet.isHeli) { near = 60; far = 420 + a * 2; } }
    else if (this.intro && this.intro.active && this.intro.stage !== 'plane') { const a = this.player.pos.y - heightAt(this.player.pos.x, this.player.pos.z); near = Math.min(260, 40 + a * 0.4); far = this.map === 7 ? 600 + a * 2.2 : Math.max(this.map === 4 ? 260 : 160, a * 3.4 + 300); }
    else { if (this.nvg) { near = 22; far = this.map === 4 ? 210 : this.map === 6 ? 300 : 150; } if (p.ads && p.wdef && p.wdef.scope && !p.inVehicle) { near *= 2.2; far *= 3.2; } if (p.inVehicle && p.tankZoom > 0.5) far *= 1.6; const s = this.stormK(); if (s > 0) { near += ((this.nvg ? 8 : 1.5) - near) * s; far += ((this.nvg ? 105 : 25) - far) * s; } }
    const k = Math.min(1, dt * 4); f.near += (near - f.near) * k; f.far += (far - f.far) * k;
  }
  // how much of the blizzard reaches the eye (nothing under the ground, half of it high up in a cable car)
  stormK() { const S = this.storm, p = this.player; return !S || (this.mp && this.mp.isHost) || p.underground || p.inJet ? 0 : S.k * (p.zip ? 0.55 : p.aboard ? 0.4 : 1); }
  // how far a soldier can see now, 1 = as always: less in the dark station and in a blizzard
  sightOf(e) { if (this.map === 4 && underStation(e.pos.x, e.pos.y, e.pos.z)) return e.team === 'enemy' ? 0.45 : 0.6; const k = this.storm ? this.storm.k : 0; return k ? 1 - (e.team === 'enemy' ? 0.62 : 0.5) * k : 1; }
  relock() { input.lock(); }
  // City Hall Station has no power: every material goes dark and a torch lights up the middle of the view (winter.js). In a blizzard the air and the sky turn white
  air(dt) {
    if (this.map !== 4 && this.map !== 6) return; const p = this.player, f = this.scene.fog, vf = this.player.vmScene.fog, sky = this.sky && this.sky.material.uniforms, deep = this.map === 4 && p.underground && !(this.mp && this.mp.isHost) && underStation(p.pos.x, p.pos.y, p.pos.z);
    if (deep) { if (this.nvg) this.setNvg(false); if (this.darkRound !== this.round && this.state === 'play') { this.darkRound = this.round; this.hud.banner('정전된 시청역', '손전등만 켜고 싸워라 · Blackout — torch only'); sfx.click(); } }
    const was = this.dark || 0, d = this.dark = Math.max(0, Math.min(1, was + (deep ? dt / 0.7 : -dt / 0.5))), s = this.stormK(); this.seeM = this.nvg ? 70 : 70 - 44 * s;
    if (STATION.sos) STATION.sos.visible = deep || d > 0; if (this.map === 4) stationView(this.camera.position, f.far);
    if (d > 0) { const c = this.renderer.domElement; f.color.setRGB(3 + d, c.width / 2, c.height / 2, THREE.SRGBColorSpace); /* three.js turns it back into these numbers on the way to the shader */ vf.color.copy(f.color); }
    else if (!this.nvg) { f.color.copy(this.fogDay); if (s > 0) { const w = this.storm.col; f.color.r += (w[0] - f.color.r) * s; f.color.g += (w[1] - f.color.g) * s; f.color.b += (w[2] - f.color.b) * s; } if (was > 0) vf.color.setRGB(0, 0, 0); }
    if (sky && sky.haze) { if (this.nvg || d > 0) sky.haze.value.set(0, 0, 0, this.nvg ? 0 : d); else { const q = f.color.getRGB(this.hazeC || (this.hazeC = {}), THREE.SRGBColorSpace); sky.haze.value.set(q.r, q.g, q.b, Math.min(1, s * 1.05)); } }
  }
  pause() { if (this.state !== 'play') return; if (this.mp) { this.menuOpen = true; input.unlock(); ui.pause(true); return; }   // the war goes on without you: only the controls stop
    this.state = 'pause'; input.unlock(); setJet(0); setWind(0); setEngine(0); stopVoice(); setRotor(0); if (this.intro && this.intro.cine) this.intro.cine.pause(); if (this.film) this.film.pause(); ui.pause(true); }
  onKill(en, head, by = 'player') { if ((by === 'player' || by === 'tank') && en && en.pos && en.isUnit) this.inserts.fallen(en.pos, this.mission.br ? 0.6 : 0.2); this.hud.kill(en.name, head, by); if (by === 'player') this.mission.br ? this.mission.fun7.kill() : this.killStreak(en); if (by === 'player' || by === 'tank') this.feats.kill(en, by); }
  // quick kills in a row are rewarded: ammo, a grenade, fresh shields
  killStreak(en) {
    const t = this.elapsed; this.streak = t - (this.streakT ?? -99) < 5 ? (this.streak || 0) + 1 : 1; this.streakT = t; const p = this.player, n = this.streak;
    if (n === 3) { if (p.wdef && p.weapon !== 'rpg') p.reserve += p.wdef.mag; this.hud.toast('3연속 처치! 탄약 +' + (p.wdef ? p.wdef.mag : 0)); sfx.kill(); } else if (n === 6) { p.grenades++; p.takeInsert(1); this.hud.toast('6연속 처치! 수류탄 +1 · 세라믹 인서트 +1'); sfx.kill(); } else if (n === 10) { p.shields = 3; this.hud.banner('10연속 처치!', '방패 3개 보충 · UNSTOPPABLE'); sfx.objective(); } else if (n === 15 && this.strike) { this.strike.n = 14; this.hud.toast('15연속 처치! 공중 지원 즉시 충전 — Y'); sfx.objective(); } else if (n === 25) { p.grenades = Math.max(4, p.grenades + 2); p.hp = 100; this.hud.banner('25연속 처치!', '체력 회복 · 수류탄 보충 — 쓰나미 브레이커'); sfx.objective(); }
  }
  panOf(q) { const p = this.player; const a = Math.atan2(-(q.x - p.pos.x), -(q.z - p.pos.z)) - p.yaw; return -Math.sin(a) * 0.8; }
  ambience(dt) {
    const p = this.player, quiet = this.state === 'menu' && this.menu3 && this.menu3.on, out = quiet || !(this.intro && this.intro.active && this.intro.stage === 'plane');
    if (this.snow) this.snow.update(dt, quiet || out && !p.underground && !(this.map === 4 && this.mission.covered && this.mission.covered(p.pos)) && !(this.map === 6 && Math.abs(p.pos.x) < 121 && Math.abs(p.pos.z) < 27 && p.pos.y < 16), this.nvg, this.renderer.domElement.height, this.storm && !quiet ? this.stormK() : 0);
    if ((this.ambT2 = (this.ambT2 || 0) - dt) > 0) return; this.ambT2 = 0.25;
    if (this.civs) { const d = this.civs.update(p.pos, Math.min(110, this.scene.fog.far)); if (this.story) this.story.civNear = this.state === 'play' && p.alive ? d : 1e9; }
    // engines: yours, or the closest tank that is moving
    const v = p.inVehicle; if (this.state !== 'play' || (this.mp && this.mp.isHost)) { setEngine(0); return; }
    if (v) { if ((p.engT = (p.engT || 0) - 0.25) <= 0) setEngine(v.gun === 'mg' ? 0.2 : 0.34, (v.gun === 'mg' ? 1.7 : 1) + Math.abs(v.vel || 0) * 0.07); return; }
    let best = null, bd = 48; if (!p.underground) for (const w of this.vehicles || []) { if (w.kind === 'core' || w.dead || !w.active || w.gun === 'mg' || (!w.crew && w.team !== 'enemy')) continue; const d = w.pos.distanceTo(p.pos); if (d < bd) { bd = d; best = w; } }
    setEngine(best ? 0.2 * (1 - bd / 48) : 0, 1, best ? this.panOf(best.pos) : 0);
    // breath in the cold air
    if (this.snow && p.alive && !p.underground && !p.zip && (this.breathT = (this.breathT || 0) - 0.25) <= 0) { this.breathT = p.sprint ? 1.5 : 3.2; const f = p.forward(); this.fx.sprite(this.fx.smokeTex, p.eye().addScaledVector(f, 0.75).add(new THREE.Vector3(0, -0.2, 0)), 0.16, 0.9, { fade: 0.2, grow: 0.5, rise: 0.25 }); }
  }
  onUnitKilled(victim, killer) { if (this.mission.br) { this.mission.onUnitKilled(victim, killer); return; } this.hud.squadGun = killer && killer.side === 'miller' ? '기관총' : '소총';
    if (victim.team === 'enemy') this.hud.kill(victim.name, false, 'squad', false, killer && killer.name);
    else this.hud.kill(victim.name, false, 'foe', false, killer && killer.name);
  }
  onVehicleDestroyed(v, byPlayer) { if (this.mission.br) { this.hud.toast(v.name + ' 파괴!'); return; }
    if (v.team === 'ally') { this.hud.kill(v.name, false, 'foe', true, '적 전차 T-90'); this.hud.toast(v.name + ' 격파당함!'); return; }
    this.hud.kill(v.name, false, byPlayer ? (this.player.inVehicle ? 'tank' : 'player') : 'ally', true); if (byPlayer) this.player.kills++; }
  // who a soldier of `team` may shoot at
  hostiles(team, who) { if (this.mission.br) return this.mission.hostiles(who); // rebuilt once per frame, shared by every soldier
    if (this.hosF !== this.frameNo) { this.hosF = this.frameNo; const l = this.allies.filter(a => a.alive && !a.sleep); if (this.player.alive && !this.player.inJet) l.push(this.player); if (this.mp && this.mp.isHost) l.push(...this.mp.targets());
      this.hosE = l.length ? l : [this.player]; this.hosA = this.enemies.filter(e => !e.dead && !e.sleep && e.active !== false); }
    return team === 'enemy' ? this.hosE : this.hosA; }
  teamUnits(team) { return team === 'enemy' ? this.enemies : this.allies; }
  fireRocket(a, b, c) { this.mission.fireRocket(a, b, c); }
  splash(...a) { this.mission.splash(...a); }
  enemyShot(...a) { this.mission.enemyShot(...a); }
  onPlayerDeath() { if (this.strike) this.strike.deaths++; if (this.mission.br) { this.mission.onDeath(); return; }
    if (this.mp && this.mp.isClient) { this.hud.banner('전사했습니다', '5초 뒤 최근 체크포인트에서 재투입'); return; }   // MP.update counts the 5 seconds
    this.later(() => this.end(false), 1800); }
  // multiplayer: called by the lobby when the host presses start
  startMP(o) {
    this.mp = new MP(this, o.net, o); this.resetLevel();
    if (this.mp.isHost) { if (this.intro) this.intro.skip(); const p = this.player; if (p.vmRoot) p.vmRoot.visible = false; p.alive = false; p.hp = 0; document.body.classList.add('spectator'); this.hud.banner('호스트 관전 모드', 'WASD 이동 · 마우스 시점 · Shift 빠르게 · Space/C 위아래 · N 플레이어 따라가기'); }
    else this.mission.clientSetup && this.mission.clientSetup();
    this.mp.start(); this.start();
    if (this.mp.isHost) { const w = document.getElementById('wpnPick'); if (w) w.style.display = 'none'; hostClock(); }
  }
  continueFromCheckpoint() {
    document.body.classList.remove('stopped'); this.mission.respawn(); this.feats.on = true; $('end').classList.add('hidden'); $('hud').classList.remove('hidden'); this.state = 'play'; input.lock();
    /* back with new shields; whoever falls twice at the same place gets two more grenades as well */ const p = this.player, M = this.mission; if (this.mp || this.map < 4 || M.br) return; const k = M.cpIndex + '/' + (M.bIndex ?? ''); this.fell = this.fellAt === k ? this.fell + 1 : 1; this.fellAt = k;
    if (p.shields < 3) { p.shields = 3; this.hud.toast('방패 3개 충전 (V) — 세우고 C로 앉으면 총알을 막아요'); } if (this.fell > 1) p.grenades = Math.max(p.grenades, 4);
  }
  end(win) {
    if (this.state === 'end' && win && this.mission.tm) { $('endTitle').textContent = this.mission.endText(true); $('endTitle').className = 'win'; }   // you were out, but your team has won
    if (this.state !== 'play') return; this.state = 'end'; input.unlock(); setJet(0); setWind(0); this.menuOpen = false; ui.pause(false);
    const title = this.mission.br ? this.mission.endText(win) : win ? (this.map === 6 ? '인천 탈환 성공!' : this.map === 5 ? '캠프 페이지 탈출 성공!' : this.map === 4 ? '서울 탈환 성공!' : this.map === 3 ? '북한군 공장 전부 파괴!' : this.map === 2 ? '351고지 점령!' : '구역 확보!') : (this.map >= 3 && this.mission.done ? '기지 함락' : '전사했습니다');
    $('btnCheckpoint').classList.toggle('hidden', win || !!this.mp || !!this.mission.br || !!this.mission.done); if (this.mp) $('btnAgain').textContent = '메뉴로 (방 나가기)'; ui.result(win, title, this.feats.finish(win)); if (win && this.notes && allNotes()) setTimeout(() => { if (this.state === 'end') lastPage(); }, TEST ? 50 : 4200);
  }

  throwGrenade(from, target, byPlayer, vel, team = 'enemy') {
    const mesh = new THREE.Group(); const gm = this.grenadeMat ||= toon(0x4a5a32); this.assets.grenadeScene.traverse(o => { if (o.isMesh) mesh.add(new THREE.Mesh(o.geometry, gm)); });
    mesh.scale.setScalar(1.3); mesh.position.copy(from); this.scene.add(mesh);
    let v = vel;
    if (!v) { // ballistic solve for a fixed flight time
      const T = 1.25; const d = target.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, 0, (Math.random() - 0.5) * 3)).sub(from);
      v = new THREE.Vector3(d.x / T, (d.y + 0.5 * 13 * T * T) / T, d.z / T);
    }
    { const m = (this.mission.buddies || [])[0]; if (m && !m.dead && team === 'enemy' && target && !m.sleep && m.barkT <= 0 && m.pos.distanceTo(target) < 14 && this.story && this.story.bark('m_nade')) m.barkT = 120; }
    this.grenades.push({ mesh, v: v.clone(), fuse: byPlayer ? 2.0 : 2.4, byPlayer, team });
  }
  explode(g) {
    const p = g.mesh.position.clone(); this.scene.remove(g.mesh); this.fx.explosion(p); if (g.byPlayer) this.feats.blast = { k: 'nade', n: 0 }; if (this.mp && g.byPlayer) this.mp.noteBoom(p);
    const pd = p.distanceTo(this.player.chest()); sfx.boom(pd); this.shake = Math.max(this.shake, Math.max(0, 1.2 - pd / 20));
    this.mission.splash(p, 6.5, 130, g.byPlayer ? 15 : 0, g.byPlayer ? 'player' : g.team === 'ally' ? 'ally' : 'enemy'); this.feats.blast = null;
  }
  updateGrenades(dt) {
    this.grenadeDanger = false;
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i]; g.fuse -= dt; g.v.y -= 13 * dt;
      const m = g.mesh.position; const step = g.v.clone().multiplyScalar(dt); const len = step.length();
      if (len > 0) { const t = rayWorld(this.colliders, m, step.clone().divideScalar(len), len); if (t >= 0) { g.v.x *= -0.4; g.v.z *= -0.4; g.v.y = Math.min(g.v.y, 0); } else m.add(step); }
      const gh = groundAt(m.x, m.z, m.y + 0.3) + 0.07; if (m.y < gh) { m.y = gh; g.v.y = Math.abs(g.v.y) * 0.3; g.v.x *= 0.6; g.v.z *= 0.6; }
      g.mesh.rotation.x += dt * 8;
      if (!g.byPlayer && m.distanceTo(this.player.pos) < 8) this.grenadeDanger = true;
      if (g.fuse <= 0) { this.explode(g); this.grenades.splice(i, 1); }
    }
  }

  // one confused soldier must never stop the whole game: reset him, and take him out if it keeps happening
  unitStep(M, e, dt) {
    try { if (e.sleep) M.sleepStep(e, dt); else if (!e.dead && !e.aboard && !e.puppet && (e.lag || (!e.buddy && (this.half || !e.lite) && e.pos.distanceToSquared(this.camera.position) > (this.half ? 225 : 1225)))) {
      /* at 60 pictures a second a man more than 15 m away still thinks 30 times a second, as he always did at 30; in between he slides on smoothly. On a slow computer that is true for men beyond 35 m (never for the light ones: they already take double steps, and four at once could carry them through a wall) */
      e.lagT = (e.lagT || 0) + dt; if ((this.frameNo + e.id) % (e.lag ? 3 : 2) === 0) { const d = e.lagT, x = e.pos.x, y = e.pos.y, z = e.pos.z; e.lagT = 0; e.update(d, this); const q = e.slide || (e.slide = new THREE.Vector3()); q.set(e.pos.x - x, e.pos.y - y, e.pos.z - z); if (q.lengthSq() > d * d * 80) q.set(0, 0, 0); else q.divideScalar(d); } else if (e.slide && e.root.visible) e.root.position.addScaledVector(e.slide, dt); }
    else { const d = dt + (e.lagT || 0); e.lagT = 0; e.update(d, this); } }
    catch (err) { this.unitErr = (this.unitErr || 0) + 1; e.errs = (e.errs || 0) + 1; if (this.unitErr < 6) console.error('unit', e.state, err);
      e.cfg.goal = null; e.cover = null; e.T = null; e.state = 'fight'; e.stateT = 0; if (e.errs > 3 && !e.dead) { try { e.die(this); } catch (e2) { e.dead = true; e.deadT = 99; e.root.visible = false; } } }
  }
  step(dt, inp) { this.lastInp = inp;
    this.frameNo++;
    if (this.state === 'play' && this.film && this.film.on) { // the opening film: the battle waits, the room stays connected
      this.film.update(dt, inp); if (this.mp) { this.mp.update(dt); if (this.film.on && this.mp.isHost && this.mp.filmDone()) this.film.stop(); } return; }
    if (this.state === 'play' && this.film && this.mp && this.mp.isHost && !this.mp.filmDone()) { this.mp.spectate(dt, inp); this.mp.update(dt); this.fx.update(dt); if ((this.waitT = (this.waitT || 0) - dt) <= 0) { this.waitT = 2; this.hud.toast('대원들이 오프닝 영상을 보는 중…'); } return; }
    if (this.state === 'play') {
      this.elapsed += dt;
      const intro = this.intro && this.intro.active ? this.intro : null;
      if (intro) { intro.update(dt, inp); if (intro.stage === 'plane') { this.fx.update(dt); return; } }
      else if (this.mp && this.mp.isHost) this.mp.spectate(dt, inp);
      else {
        if (this.map >= 3 && this.map < 7 && inp.chute) { if (this.dark > 0.2) this.hud.toast('지하에서는 손전등만 쓴다'); else this.setNvg(!this.nvg); }
        if (this.daze > 0) inp = { ...inp, mz: this.daze > 1.1 ? 0 : inp.mz, mx: this.daze > 1.1 ? 0 : inp.mx, sprint: false, fire: this.daze > 1.4 ? false : inp.fire };
        this.player.update(dt, inp); if (this.daze > 0) this.dazeStep(dt);
      }
      if (this.mp) this.mp.update(dt);
      // building walls around the player are always solid, even before their chunk finishes streaming in
      if (this.chunks && this.chunks.extraCenters && !(this.mp && this.mp.isHost) && (this.colT = (this.colT || 0) - dt) <= 0) { this.colT = 0.5; this.chunks.extraCenters([this.player.pos]); }
      if (this.landmarks && this.landmarks.outer) this.landmarks.outer.visible = !!(intro || this.player.inJet);
      if (this.farCity && (this.frameNo & 15) === 0) this.farCity.update(this.player.pos.x, this.player.pos.z, intro || this.player.inJet ? 2600 : this.scene.fog.far);
      if (this.chunks) { this.chunks.update(this.player.pos.x, this.player.pos.z); if (this.chunks.dirty && (this.covT = (this.covT || 0) - dt) <= 0) { this.covT = 0.6; this.chunks.dirty = false; this.covers = coverSpots(this.colliders); } }   // cover list: at most every 0.6 s while streets stream in
      this.allUnits.length = 0; for (const e of this.enemies) if (!e.sleep && !e.dead) this.allUnits.push(e); for (const a of this.allies) if (!a.sleep && !a.dead) this.allUnits.push(a);
      { const G = this.grid || (this.grid = new Map()); if (G.size > 1500) G.clear(); else for (const c of G.values()) c.length = 0; for (const u of this.allUnits) { const k = Math.floor(u.pos.x / 2) * 100003 + Math.floor(u.pos.z / 2), c = G.get(k); if (c) c.push(u); else G.set(k, [u]); } }
      const M = this.mission; this.half = dt < 1 / 42;
      for (const e of this.enemies) this.unitStep(M, e, dt);
      for (const a of this.allies) this.unitStep(M, a, dt);
      { const S = this.story, say = S && S.lineT > 0.6 && S.cur ? (S.cur.startsWith('m_') ? 'miller' : S.cur.startsWith('k_') ? 'kang' : S.cur.startsWith('p_') ? 'park' : '') : '', c = this.camera.position; for (const a of this.allies) if ((a.buddy || a.puppet) && a.side !== 'rok' && !a.dead && a.root.visible && a.pos.distanceToSquared(c) < 900) faceTick(a, dt, a.side === say, this.elapsed); }
      this.updateGrenades(dt);
      this.mission.muster(); this.mission.update(dt); if (this.storm && !(this.intro && this.intro.active)) this.storm.step(dt, !(this.mp && this.mp.isClient)); if (this.notes) this.notes.update();
      if (this.noiseT > 0) { this.noiseT -= dt; if (this.noiseT <= 0) this.noiseAt = null; }
    } else if (this.state === 'menu' && this.menu3 && this.menu3.on) this.menu3.update(Math.min(dt, 0.1));
    else if (this.player) this.player.updateCamera(dt);
    this.shake = Math.max(0, this.shake - dt * 1.5);
    if (this.jet) this.jet.update(dt); if (this.strike) this.strike.update(dt); this.feats.update(dt); if (this.mission.mortars) this.mission.mortars.update(dt); if (this.heli) this.heli.update(dt); setRotor(this.rotorL || 0, this.rotorR || 1); this.rotorL = 0;
    if (this.details && this.details.update) { this.details.update(dt); if (this.details.rope) this.details.rope.update(dt, this.player, this.mission.motor, this.camera.position, this.scene.fog.far); }
    { const loud = !!(this.player && this.player.inJet) || !!(this.intro && this.intro.active); if (this.wasLoud && !loud) { setWind(0); setJet(0); } this.wasLoud = loud; }  // never leave wind/engine sound running
    if (this.story && (this.state === 'play' || (this.state === 'end' && this.mission.won && (this.map === 4 || this.map === 6)))) this.story.update(dt);   // the last words are spoken over the result screen
    this.cries.update(dt); if (this.state === 'play') this.inserts.update(dt);   // charging crowds, armour plates on the ground
    this.ambience(dt);   // snow, civilians, engine sounds
    if (this.deco && (this.frameNo & 15) === 0) this.deco.update(this.camera.position, this.scene.fog.far);
    if (this.icn) this.icn.update(dt, this.camera.position, this.scene.fog.far);
    this.fx.update(dt); if (this.juice) this.juice.update(dt); if (!(this.state === 'menu' && this.menu3 && this.menu3.on)) { this.updateFog(dt); this.air(dt); } if (this.sky) this.sky.position.copy(this.camera.position);
    { const wantFar = (this.intro && this.intro.active && this.intro.stage !== 'plane') || this.player.inJet || this.state === 'menu' ? 3600 : 1200; if (this.camera.far !== wantFar) { this.camera.far = wantFar; this.camera.updateProjectionMatrix(); } }
    if (this.nvgModel) { // goggles flip down in front of the eyes (or up and away)
      if (this.nvgAnim > 0) { this.nvgAnim -= dt; const k = 1 - Math.max(0, this.nvgAnim) / 0.4; const t = this.nvgDir > 0 ? k : 1 - k; this.nvgModel.visible = this.nvgAnim > 0;
        const off = new THREE.Vector3(0, 0.3 - t * 0.2, -0.24).applyQuaternion(this.camera.quaternion); this.nvgModel.position.copy(this.camera.position).add(off);
        this.nvgModel.quaternion.copy(this.camera.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.9 + t * 0.9, Math.PI / 2, 0))); this.nvgModel.scale.setScalar(0.55); }
      else this.nvgModel.visible = false; }
    // keep the shadow camera around the player
    if (this.q.shadows && this.player) { const p = this.player.pos; this.sun.position.set(p.x + 30, 45, p.z - 55); this.sun.target.position.set(p.x, 0, p.z); }
  }
  render() {
    const r = this.renderer; if (this.film && this.film.on && this.film.covers !== false) return; if (this.intro && this.intro.cine && this.intro.cine.covers) return;   // the story map covers everything
    this.vmCam.position.copy(this.camera.position); this.vmCam.quaternion.copy(this.camera.quaternion);
    if (this.vmCam.fov !== this.camera.fov) { this.vmCam.fov = this.camera.fov; this.vmCam.updateProjectionMatrix(); }
    r.autoClear = true;
    const inPlane = this.intro && this.intro.active && this.intro.stage === 'plane' && !(this.state === 'menu' && this.menu3 && this.menu3.on);
    const scn = inPlane ? this.intro.scene : this.scene;
    Soldier.tick++;
    if (this.outline) { this.outline.autoClear = true; this.outline.render(scn, this.camera); } else r.render(scn, this.camera);
    if (this.player && this.player.alive && !this.player.inVehicle && !this.player.inJet && !(this.player.aboard && this.player.aboard.kind === 'heli') && this.state !== 'menu' && !(this.intro && this.intro.active) && !(this.film && this.film.on)) {
      r.autoClear = false; r.clearDepth();
      if (this.outline) { this.outline.autoClear = false; this.outline.render(this.player.vmScene, this.vmCam); } else r.render(this.player.vmScene, this.vmCam);
      r.autoClear = true;
    }
  }
}

// ---------- input ----------
const input = {
  keys: {}, edge: {}, wheel: 0, mdx: 0, mdy: 0, mouseL: false, mouseR: false, adsToggle: false, crouchToggle: false, firePrev: false, locked: false, mouseMoved: false,
  lock() { if (touch.on) { if (touch.coarse) touch.goFull(); return; } if (TEST) return; const c = game.renderer.domElement; try { const p = c.requestPointerLock && c.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {} },
  unlock() { try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {} },
  read(dt) { if (touch.on) touch.tick();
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
      slot: [1, 2, 3, 4, 5, 6, 7, 8].findIndex(n => this.edge['Digit' + n]), plate: !!k.KeyQ, plateP: !!this.edge.KeyQ, cycle: this.wheel, drop: !!this.edge.KeyX, scopeT: !!this.edge.KeyB, shield: !!this.edge.KeyV, interact: !!this.edge.KeyZ, chute: !!(this.edge.Slash || this.edge.NumpadDivide), skip: !!(this.edge.Space || this.edge.Enter) };
    this.wheel = 0;
    this.edge = {};
    this.firePrev = fire; return touch.on ? touch.fill(o) : o;
  },
};
// somebody who writes a name or an opinion does not play: no key may reach the game (Space and / belong to the text, a "C" in a name must not make you crouch)
const typing = e => { const t = e.target; return !!t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && t.type !== 'range' && t.type !== 'checkbox')); };
addEventListener('keydown', e => {
  if (typing(e)) return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Slash'].includes(e.code)) e.preventDefault();
  if (!input.keys[e.code]) {
    if (game.state === 'play') { if (e.code === 'KeyC') input.crouchToggle = !input.crouchToggle; if (e.code === 'KeyE') input.adsToggle = !input.adsToggle; if (e.code === 'Tab') game.hud && game.hud.toggleInv(); }
    input.edge[e.code] = true;
    if (e.code === 'Escape' || e.code === 'KeyP') { if (game.state === 'play') game.pause(); }
  }
  input.keys[e.code] = true;
});
addEventListener('keyup', e => { input.keys[e.code] = false; });
addEventListener('blur', () => { input.keys = {}; input.mouseL = input.mouseR = false; });
addEventListener('mousemove', e => {
  if (game.state !== 'play' || touch.on) return;
  if (document.pointerLockElement || e.buttons) { input.mdx += e.movementX || 0; input.mdy += e.movementY || 0; }
});
addEventListener('mousedown', e => { if (game.state !== 'play' || touch.on) return; if (!document.pointerLockElement) input.lock(); if (e.button === 0) input.mouseL = true; if (e.button === 2) input.mouseR = true; });
addEventListener('mouseup', e => { if (touch.on) return; if (e.button === 0) input.mouseL = false; if (e.button === 2) input.mouseR = false; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('wheel', e => { if (game.state === 'play') input.wheel = e.deltaY > 0 ? 1 : -1; }, { passive: true });
// the browser itself uses the first Esc to give the mouse back: that is the moment to pause, not the second Esc
document.addEventListener('pointerlockchange', () => { const was = input.locked; input.locked = !!document.pointerLockElement; if (was && !input.locked && game.state === 'play' && !game.menuOpen && !touch.on && !TEST) game.pause(); });

// ---------- UI wiring ----------
const game = new Game(); window.__game = game; game.heightAt = heightAt; game.collapsedRuins = collapsedRuins; game.RUIN = RUIN; game.SETS = SETS; game.feats = new Feats(game);
const ui = game.ui = setupMenu(game, { settings, save: saveSettings, soloMode, version: 'v' + (typeof VERSION === 'undefined' ? '' : VERSION), test: TEST });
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
setupTouch(game, input, settings, saveSettings, initAudio);
$('btnStart').onclick = () => { if (ui.busy) return; initAudio(); setVolume(settings.volume); if (touch.on && touch.coarse) touch.goFull(); ui.card(() => game.start()); };
const lobby = setupLobby(game, ui); $('btnMp').onclick = () => lobby.open();
$('btnResume').onclick = () => { ui.pause(false); if (game.menuOpen) { game.menuOpen = false; input.lock(); return; } game.state = 'play'; input.lock(); };
$('btnRestart').onclick = () => { if (game.mp) { location.reload(); return; } game.resetLevel(); game.start(); };
$('btnCheckpoint').onclick = () => game.continueFromCheckpoint();
const toMenu = () => { if (game.mp) { location.reload(); return; } ui.pause(false); game.resetLevel(); game.state = 'menu'; input.unlock(); input.keys = {}; input.adsToggle = input.crouchToggle = false;
  $('end').classList.add('hidden'); $('hud').classList.add('hidden'); ui.show(); if (!TEST) game.menu3.begin(); };
$('btnAgain').onclick = $('btnQuit').onclick = toMenu; $('btnRetry').onclick = () => $('btnRestart').onclick(); $('btnTell').onclick = () => { toMenu(); ui.open('fb'); };
$('btnApply').onclick = () => location.reload();
document.querySelectorAll('.qualityTag').forEach(e => e.textContent = { low: '저', medium: '중', high: '고' }[settings.quality]);

// ---------- loop ----------
const IDLE = { dx: 0, dy: 0, turning: false, keyboardLook: false, mouseMoved: false, mz: 0, mx: 0, sprint: false, jump: false, ads: false, fire: false, firePressed: false, reload: false, grenade: false, slot: -1, plate: false, plateP: false, cycle: 0, drop: false, scopeT: false, shield: false, interact: false, chute: false };
let last = performance.now(), menuT = 0;
// How fine the picture is drawn. Below 40 pictures a second it is made coarser, but only if that really helps: when the processor is the slow part a blurred picture is not
// one bit faster, so it goes back to sharp. And a picture that was made coarser once is tried finer again from time to time (it used to stay blurred until the game ran at 57).
const sharp = window.__sharp = { dir: 0, r: 0, f: 0, down: 0, up: 0, dW: 30, uW: 20,
  reset() { this.dir = this.down = this.up = 0; this.dW = 30; this.uW = 20; },
  next(r, fps, lo, cap) { this.down -= 1.5; this.up -= 1.5; const d = this.dir; this.dir = 0;
    if (d < 0 && fps < this.f * 1.1) { this.down = this.dW; this.dW = Math.min(150, this.dW * 2); return this.r; }          /* coarser, and no faster: back */
    if (d > 0 && fps < this.f * 0.93) { this.up = this.uW; this.uW = Math.min(160, this.uW * 2); return this.r; }         /* finer, and slower: back */
    this.r = r; this.f = fps; if (fps > 57) return Math.min(cap, r * 1.06);
    if (fps < 40 && r > lo + 0.005 && this.down <= 0) { this.dir = -1; return Math.max(lo, r * 0.8); }
    if (r < cap - 0.005 && this.up <= 0 && d >= 0) { this.dir = 1; return Math.min(cap, r * 1.13); }
    return r; } };
function frame(now) {
  let realDt = Math.min(0.1, (now - last) / 1000); last = now;
  if (game.state !== 'loading') { touch.update();
    /* the menu: 30 pictures a second are enough for a slow camera, */ if (game.state === 'menu') { menuT += realDt; if (menuT < 0.03) { requestAnimationFrame(frame); return; } realDt = Math.min(0.1, menuT); menuT = 0; }
    let inp = input.read(realDt); if (game.menuOpen) inp = { ...inp, ...IDLE };
    // each part on its own: if one fails the picture keeps moving instead of freezing
    for (const part of [() => { let d = Math.min(realDt, 1 / 30); if (game.slowT > 0) { game.slowT -= realDt; d *= 0.3; } if (touch.turned && !game.mp) return; game.step(d, inp); }, () => game.render(), () => game.hud.update(realDt, realDt)]) try { part(); }
    catch (err) { if (!game.errShown) { game.errShown = true; console.error(err); game.hud.toast('오류: ' + String(err && err.message || err).slice(0, 90) + ' @' + ((err && err.stack || '').split('\n')[1] || '').trim().slice(0, 60)); } }
    { const f = !!(game.film && game.film.on) || !!(game.menu3 && game.menu3.on); if (f !== !!Soldier.cine) { Soldier.cine = f; if (f) { game.ratio0 = game.ratio; game.ratio = Math.max(game.ratio, 1.1); } else game.ratio = Math.min(game.ratio0 || game.q.pixelRatio, game.q.pixelRatio); game.renderer.setPixelRatio(game.ratio); game.perfT = game.perfN = 0; sharp.reset(); } }   // the films are drawn finer (smooth outlines); a slow computer comes down again by itself
    if (game.state === 'play') { // dynamic resolution: keep ~45+ fps
      game.perfT += realDt; game.perfN++;
      if (game.perfT > 1.5) { const fps = game.perfN / game.perfT; game.perfT = 0; game.perfN = 0; const r = sharp.next(game.ratio, fps, game.q.minRatio, Math.max(game.film && game.film.on ? 1.25 : 0, game.q.pixelRatio));
        if (Math.abs(r - game.ratio) > 0.01) { game.ratio = r; game.renderer.setPixelRatio(r); } } }
  }
  requestAnimationFrame(frame);
}
function hostClock() {
  try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),40)'], { type: 'text/javascript' }))); let lt = 0;
    w.onmessage = () => { if (!document.hidden) { lt = 0; return; } const n = performance.now(), dt = lt ? Math.min(0.1, (n - lt) / 1000) : 0.04; lt = n; last = n; if (game.state === 'play') for (let k = dt; k > 0.001; k -= 1 / 30) game.step(Math.min(k, 1 / 30), { ...IDLE, lookScale: 1, crouch: false }); };
  } catch (e) { console.warn('host clock', e); } }
// if the GPU runs out of memory the canvas goes black: say so instead of leaving a dead screen
addEventListener('webglcontextlost', e => { e.preventDefault(); const el = $('loadMsg'); game.hud && game.hud.banner('그래픽 메모리가 부족해요', '설정에서 그래픽 품질을 "저"로 낮추고 새로고침하세요'); }, true);
game.init().then(() => {
  lobby.autoJoin();
  if (!TEST) requestAnimationFrame(frame);
}).catch(err => { $('loadMsg').textContent = '불러오기 실패: ' + err; console.error(err); });

// ---------- test hooks (only used for automated screenshots) ----------
window.__test = { SEOUL, height4, height: heightAt,
  ready: () => game.state !== 'loading',
  start: () => { game.start(); },
  step: (n, o = {}, dt = 1 / 30) => { for (let i = 0; i < n; i++) { const base = { slot: -1, plate: false, cycle: 0, drop: false, interact: false, dx: 0, dy: 0, lookScale: 1, turning: false, keyboardLook: false, mouseMoved: false, mz: 0, mx: 0, sprint: false, jump: false, crouch: false, ads: false, fire: false, firePressed: !!o.fire && i === 0, reload: false, grenade: false };
    game.step(dt, { ...base, ...o }); game.hud.update(dt, dt); } },
  set: (fn) => fn(game),
  shotFrom: (x, y, z, tx, ty, tz) => { Soldier.tick += 50; const c = game.camera.clone(); c.position.set(x, y, z); if (game.sky) game.sky.position.set(x, y, z); if (game.farCity) game.farCity.update(x, z, y > 60 ? 2600 : game.scene.fog.far); if (game.landmarks && game.landmarks.outer) game.landmarks.outer.visible = y > 60; c.lookAt(tx, ty, tz); c.updateMatrixWorld(); game.renderer.autoClear = true; if (game.outline) game.outline.autoClear = true; if (game.outline) game.outline.render(game.scene, c); else game.renderer.render(game.scene, c); return game.renderer.domElement.toDataURL('image/jpeg', 0.85); },
  shot: () => { game.render(); return game.renderer.domElement.toDataURL('image/jpeg', 0.85); },
  info: () => ({ allies: game.allies.map(a => [a.state, Math.round(a.hp), a.pos.x.toFixed(1), a.pos.z.toFixed(1)]), veh: (game.vehicles || []).map(v => [v.name, Math.round(v.hp), v.pos.x.toFixed(1), v.pos.z.toFixed(1)]), inVeh: !!game.player.inVehicle, phase: game.mission.phase, cap: +game.mission.capture.toFixed(2), state: game.state, hp: game.player.hp, mag: game.player.mag, enemies: game.enemies.map(e => [e.state, Math.round(e.hp), e.pos.x.toFixed(1), e.pos.z.toFixed(1)]), kills: game.player.kills }),
};
