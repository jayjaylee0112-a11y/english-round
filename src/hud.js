// Apex-style HUD built from DOM elements
const $ = (id) => document.getElementById(id);
import { heightAt } from './world.js';
import { WEAPONS } from './player.js';
import { PLATE, WORN, CARRY, FIT } from './ceramic.js';
import { sfx } from './audio.js';

const cleanTxt = s => String(s || '').replace(/[<>&]/g, '');
export class HUD {
  constructor(game) {
    this.g = game; this.hmT = 0; this.vig = 0; this.dmg = []; this.feed = [];
    this.el = { hp: $('hpFill'), hpGhost: $('hpGhost'), hpNum: $('hpNum'), mag: $('mag'), res: $('reserve'), gren: $('gren'), wpn: $('wpnName'),
      cross: $('cross'), hm: $('hitmarker'), vig: $('vignette'), dmgWrap: $('dmgWrap'), feed: $('killfeed'), comp: $('compassStrip'), compNum: $('compassNum'),
      left: $('enemyLeft'), prompt: $('prompt'), fps: $('fps'), nade: $('nadeWarn'), obj: $('objective'), objText: $('objText'), objStep: $('objStep'),
      banner: $('banner'), toast: $('toast'), marker: $('marker'), markerDist: $('markerDist'), boss: $('boss'), bossName: $('bossName'), bossFill: $('bossFill'),
      cap: $('capture'), capFill: $('capFill'), capText: $('capText'), tankWarn: $('tankWarn'), slots: $('slots'), hotbar: $('hotbar'), inv: $('invPanel'), invGrid: $('invGrid'), pick: $('pickPrompt') };
    this.invSig = ''; this.invOpen = false;
    this.bannerT = 0; this.toastT = 0;
    this.ap = [...document.querySelectorAll('#armor .ap')].map(b => ({ b, i: b.firstElementChild })); this.armN = $('armorN'); this.armQ = $('armorQ'); this.slow = $('slow'); this.load = $('invLoad');
    this.buildCompass(); this.ghost = 100; this.fpsAcc = 0; this.fpsN = 0;
  }
  buildCompass() {
    const marks = []; const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
    for (let rep = 0; rep < 3; rep++) for (let d = 0; d < 360; d += 15) {
      const big = names[d] !== undefined;
      marks.push(`<span class="ctick${big ? ' big' : ''}" style="left:${(rep * 360 + d) * 4}px">${big ? names[d] : (d % 45 === 0 ? '' : '·')}</span>`);
    }
    this.el.comp.innerHTML = marks.join('');
  }
  html(el, s) { if (el._h !== s) { el._h = s; el.innerHTML = s; } }   // touch the page only when something changed
  text(el, s) { s = String(s); if (el._t !== s) { el._t = s; el.textContent = s; } }
  hitmarker(kill, head) { this.hmT = kill ? 0.35 : 0.15; const c = kill ? 'kill' : head ? 'head' : ''; if (this.el.hm.className !== c) this.el.hm.className = c; }
  damageFrom(pos, red = 0.45) { this.vig = Math.min(1, this.vig + red); this.dmg.push({ pos: pos.clone(), t: 1.2 }); }
  // a new round: nothing of the last one stays on the screen
  fresh() { this.bannerT = this.toastT = 0; this.el.banner.classList.remove('show'); this.el.toast.classList.remove('show'); this.el.feed.innerHTML = ''; this.dmg.length = 0; this.vig = 0; this.ghost = 100; this.fpsSum = this.fpsCnt = 0; if (this.invOpen) this.toggleInv(); }
  kill(name, head, by = 'player', vehicle = false, killer = null) {
    const d = document.createElement('div'); d.className = 'feedItem' + (by === 'foe' ? ' lost' : '');
    const who = by === 'ally' ? '<b class="ally">아군 전차</b>' : by === 'squad' ? `<b class="ally">${cleanTxt(killer) || '아군'}</b>` : by === 'foe' ? `<b class="foe">${killer || '북한군'}</b>` : `<b class="me">${this.g.mission.br ? '나' : '특전사 (나)'}</b>`;
    const gun = by === 'ally' || by === 'tank' ? '120mm 포' : by === 'squad' ? (this.squadGun || '소총') : by === 'foe' ? (vehicle ? '125mm 포' : '공격') : vehicle ? 'RPG-7' : this.g.player.wdef.name;
    name = cleanTxt(name); d.innerHTML = `${who} <span class="gun">${gun}${head ? ' <i>✚ 헤드샷</i>' : ''}</span> <b class="${by === 'foe' ? 'ally' : 'foe'}">${name}</b>`;
    this.el.feed.prepend(d); while (this.el.feed.children.length > 5) this.el.feed.lastChild.remove(); setTimeout(() => d.classList.add('out'), 3500); setTimeout(() => d.remove(), 4200);
  }
  // ceramic inserts: three bars over the health, each one is an insert; how many are left in the bag
  armor(p) {
    const fit = p.fitT > 0 && p.fitT > FIT * 0.3 ? 1 - (p.fitT - FIT * 0.3) / (FIT * 0.7) : 0, to = Math.min(PLATE * WORN, p.armor + PLATE * fit);
    for (let i = 0; i < WORN; i++) { const a = this.ap[i]; this.css(a.i, 'transform', `scaleX(${(Math.max(0, Math.min(1, to / PLATE - i))).toFixed(2)})`); }
    this.text(this.armN, p.spare); const ask = p.spare > 0 && p.armor <= PLATE * (WORN - 1) && !(p.fitT > 0); if (this.armAsk !== ask) { this.armAsk = ask; this.armQ.classList.toggle('ask', ask); } if (this.armNone !== !p.spare) { this.armNone = !p.spare; this.armQ.classList.toggle('none', !p.spare); }
    const s = Math.round((1 - p.pace) * 100), low = s >= 8 && !p.inVehicle && !p.inJet; this.see(this.slow, low); if (low) this.text(this.slow, `속도 −${s}%`);
  }
  blink(c) { const e = this.ap[0].b.parentNode; e.classList.remove('hit', 'crack', 'up'); void e.offsetWidth; e.classList.add(c); }
  armorHit(broke) { const n = performance.now(); if (!broke && n - (this.armT || 0) < 160) return; this.armT = n; this.blink(broke ? 'crack' : 'hit'); }
  armorUp() { this.blink('up'); }
  // the line on top of the bag: why you are slow
  loadLine(p) {
    const a = Math.round((1 - p.loadPace) * 100), b = Math.round((1 - p.hurtPace) * 100), s = Math.round((1 - p.pace) * 100);
    this.html(this.load, `<span>총 무게 <b>${p.kg.toFixed(1)} kg</b></span><span>이동 속도 <b class="${s >= 8 ? 'bad' : ''}">${100 - s}%</b></span><span>총 무게 때문에 <b class="${a ? 'bad' : ''}">−${a}%</b></span><span>부상 때문에 <b class="${b ? 'bad' : ''}">−${b}%</b></span><span>세라믹 인서트 <b>조끼 ${Math.ceil(p.armor / PLATE)}/${WORN} · 가방 ${p.spare}/${CARRY}</b></span>`);
  }
  toggleInv() { this.invOpen = !this.invOpen; this.el.inv.classList.toggle('show', this.invOpen); this.invSig = ''; }
  ammoText(w) { return w.type === 'rpg' ? `${w.mag} | ${w.reserve}` : `${w.mag} | ${w.reserve}`; }
  renderInv(p) {
    p.saveCur(); if (this.invOpen) this.loadLine(p);
    const sig = p.cur + '|' + p.inv.map(w => w ? w.type + w.mag + '/' + w.reserve : '-').join(',') + this.invOpen;
    if (sig === this.invSig) return; this.invSig = sig;
    /* a shot changes one number, not the whole bar */ const form = p.cur + '|' + p.inv.map(w => w ? w.type : '-').join(','); if (form === this.invForm && !this.invOpen) { p.inv.forEach((w, i) => { if (w) this.text(this.el.hotbar.children[i].lastChild, w.mag + '|' + w.reserve); }); return; } this.invForm = this.invOpen ? '' : form;
    this.el.hotbar.innerHTML = p.inv.map((w, i) => `<div class="hs${i === p.cur ? ' on' : ''}${w ? '' : ' empty'}"><em>${i + 1}</em>${w ? `<b>${WEAPONS[w.type].short}</b><small>${w.mag}|${w.reserve}</small>` : ''}</div>`).join('');
    if (this.invOpen) this.el.invGrid.innerHTML = p.inv.map((w, i) => {
      if (!w) return `<div class="ic empty"><em>${i + 1}</em><span>빈 칸</span></div>`;
      const d = WEAPONS[w.type];
      const stat = w.type === 'rpg' ? '대전차 로켓 · 차량에 큰 피해' : `피해 ${d.dmg} · 연사 ${Math.round(60 / d.rof)}발/분`;
      return `<div class="ic${i === p.cur ? ' on' : ''}"><em>${i + 1}</em><b>${d.name}</b><span>${stat} · ${d.kg} kg</span><i>탄약 ${this.ammoText(w)}</i></div>`;
    }).join('');
  }
  objective(text, n, total) { this.text(this.el.objText, text); this.text(this.el.objStep, `작전 목표 ${n}/${total}`); this.el.obj.classList.remove('flash'); void this.el.obj.offsetWidth; this.el.obj.classList.add('flash'); }
  banner(title, sub) { this.el.banner.innerHTML = `<b>${title}</b><span>${sub || ''}</span>`; this.el.banner.classList.add('show'); this.bannerT = 3.2; }
  toast(text) { this.el.toast.textContent = text; this.el.toast.classList.add('show'); this.toastT = 1.8; }
  vehicleHit() { this.el.boss.classList.remove('hit'); void this.el.boss.offsetWidth; this.el.boss.classList.add('hit'); }
  // the page is only touched when a value really changed: every change makes the browser lay out and paint again
  css(el, k, v) { const c = el._c || (el._c = {}); if (c[k] !== v) { c[k] = v; if (k[0] === '-') el.style.setProperty(k, v); else el.style[k] = v; } }
  see(el, on) { this.css(el, 'display', on ? 'block' : 'none'); }
  low(on) { if (this.magLow !== on) { this.magLow = on; this.el.mag.classList.toggle('low', on); } }
  // ---- one step of the HUD. Every part runs in every situation (in the helicopter, next to a mortar, at a ladder …); it used to stop half way ----
  update(dt, realDt) {
    const g = this.g, p = g.player, E = this.el;
    if (this.bannerT > 0 && (this.bannerT -= realDt) <= 0) E.banner.classList.remove('show');
    if (this.toastT > 0 && (this.toastT -= realDt) <= 0) E.toast.classList.remove('show');
    this.fpsAcc += realDt; this.fpsN++; if (this.fpsAcc > 0.5) { const f = this.fpsN / this.fpsAcc; this.text(E.fps, Math.round(f) + ' FPS'); this.fpsAcc = 0; this.fpsN = 0; if (g.state === 'play' && g.elapsed > 3) { this.fpsSum = (this.fpsSum || 0) + f; this.fpsCnt = (this.fpsCnt || 0) + 1; } }
    if (g.state === 'menu') return;
    this.targets(g); this.health(p, dt); this.armor(p); this.gun(p); this.renderInv(p);
    const pick = this.pickText(p); this.see(E.pick, !!pick); if (pick) this.html(E.pick, pick);
    this.text(E.gren, '× ' + p.grenades); this.aim(p, dt); this.danger(p, dt, realDt); this.compass(p);
    const left = g.mission && g.mission.enemyLeft ? g.mission.enemyLeft() : g.enemies.filter(e => !e.dead).length + (g.mission ? g.vehicles.filter(v => v.team === 'enemy' && v.active && !v.dead).length : 0); this.text(E.left, left);
    this.html(E.prompt, this.hint(p)); this.see(E.nade, !!g.grenadeDanger);
  }
  // the yellow marker, the bar of an enemy tank, the bar of a zone
  targets(g) {
    const E = this.el, p = g.player, mk = g.mission && g.state === 'play' ? g.mission.marker() : null;
    if (mk) {
      const v = (this.v0 || (this.v0 = mk.clone())).copy(mk).project(g.camera), behind = v.z > 1; let x = v.x, y = v.y; if (behind) { x = -x; y = -1; }
      const k = Math.max(Math.abs(x) / 0.9, Math.abs(y) / 0.9, 1); x /= k; y /= k;
      this.see(E.marker, true); this.css(E.marker, 'transform', `translate3d(${Math.round((x + 1) * innerWidth) / 2}px,${Math.round((1 - y) * innerHeight) / 2}px,0) translate(-50%,-50%)`);
      this.text(E.markerDist, Math.round(mk.distanceTo(p.pos)) + 'm');
    } else this.see(E.marker, false);
    const boss = g.mission && g.mission.boss(); this.see(E.boss, !!boss);
    if (boss) { this.text(E.bossName, boss.name); this.css(E.bossFill, 'width', Math.round(Math.max(0, boss.hp / (boss.maxHp || 100) * 100)) + '%'); }
    const mi = g.mission, cap = !!(mi && (mi.capActive ? mi.capActive() : mi.phase === 3 && (mi.inZone || mi.capture > 0))); this.see(E.cap, cap);
    if (cap) { this.css(E.capFill, 'width', (mi.capture * 100).toFixed(1) + '%'); this.text(E.capText, mi.contested ? '적이 구역 안에 있다!' : mi.inZone ? (mi.capLabel || '147고지') + ' 점령 중…' : '점령 구역으로 돌아가라'); }
    const tank = mi && mi.tank; this.see(E.tankWarn, !!(mi && mi.tankAiming ? mi.tankAiming() : tank && tank.active && !tank.dead && tank.aiming));
  }
  // health, with a "ghost" bar that drains slowly
  health(p, dt) {
    const E = this.el, hp = Math.max(0, p.hp); this.ghost = Math.max(hp, this.ghost - dt * 40); this.css(E.hp, 'width', hp.toFixed(1) + '%'); this.css(E.hpGhost, 'width', this.ghost.toFixed(1) + '%'); this.text(E.hpNum, Math.ceil(hp));
    if (this.hpLow !== hp < 35) { this.hpLow = hp < 35; E.hp.classList.toggle('low', this.hpLow); }
  }
  // what you hold or drive, bottom right
  gun(p) {
    const E = this.el, tv = p.inVehicle, jt = p.inJet, pct = v => Math.max(0, Math.round(v.hp / v.maxHp * 100)), set = (a, b, c, low) => { this.text(E.wpn, a); this.text(E.mag, b); this.text(E.res, c); this.low(!!low); };
    if (jt && jt.isHeli) set('헬기 · 기관총 ' + jt.ammo + ' · 로켓 ' + jt.nBomb, Math.round(jt.speed * 3.6), `km/h · 고도 ${Math.max(0, Math.round(jt.alt()))}m · 기체 ${pct(jt)}%`, jt.hp < jt.maxHp * 0.35);
    else if (jt) set('KF-16' + (jt.padName ? ' · 조종기' : '') + (jt.speed < 52 && !jt.onGround ? ' · 실속!' : ''), Math.round(jt.speed * 3.6), `km/h · 고도 ${Math.max(0, Math.round(jt.pos.y - heightAt(jt.pos.x, jt.pos.z) - 1.75))}m · 스로틀 ${Math.round(jt.thr * 100)}% · 기관포 ${jt.ammo} · 폭탄 ${jt.nBomb}/4`, !jt.onGround && jt.speed < 60);
    else if (tv && tv.gun === 'mg') set('험비 기관총' + (tv.overheat ? ' · 과열!' : ''), Math.round(Math.abs(tv.vel) * 3.6), 'km/h · 열 ' + Math.round(tv.heat) + '% · 차체 ' + pct(tv) + '%', tv.overheat || tv.hp < tv.maxHp * 0.3);
    else if (tv) set('120mm 전차포', p.tankCd > 0 ? p.tankCd.toFixed(1) : '발사', '장갑 ' + pct(tv) + '%', p.tankCd > 0);
    else if (p.weapon === 'rpg') set('RPG-7', p.rpgLoaded, p.rpgAmmo, !p.rpgLoaded);
    else if (p.weapon === 'none') set('맨손', '-', '', false);
    else set(p.wdef.name, p.mag, p.reserve, p.mag <= Math.max(1, Math.floor(p.wdef.mag * 0.25)));
  }
  // what the Z key would do here ('' = nothing)
  pickText(p) {
    if (!p.alive) return ''; const tv = p.inVehicle, jt = p.inJet, nd = p.nearDrop, g = this.g;
    if (jt && jt.isHeli) { const low = jt.alt() < 3 && jt.speed < 7 && jt.helpT < 5; return low ? '<kbd>Z</kbd> 하차 · <kbd>Space</kbd> 상승' : jt.helpT < 0 ? '' : '<kbd>Space</kbd> 상승 · <kbd>C</kbd> 하강 · <kbd>G</kbd> 로켓 · <kbd>V</kbd> 시점'; }
    if (jt) return jt.onGround ? '<kbd>Z</kbd> 하차 (정지 시) · <kbd>V</kbd> 시점' : '<kbd>Space</kbd> 폭탄 · <kbd>Z</kbd> 비상탈출 · <kbd>V</kbd> 시점';
    if (tv) return tv.gun === 'mg' ? '<kbd>Z</kbd> 하차 · <kbd>우클릭</kbd> 확대' : '<kbd>Z</kbd> 하차 · <kbd>우클릭</kbd> 조준경';
    if (!nd && p.nearMortar) return g.mission.mortars.text(p.nearMortar);
    if (!nd && p.nearRide) return `<kbd>Z</kbd> ${p.nearRide.text}`;
    if (p.nearUse) return `<kbd>Z</kbd> ${p.nearUse.text}`;
    if (!nd && p.nearZip && p.nearZip.no) return '승강장 옥상의 저격수를 먼저 잡아라';
    if (!nd && p.nearZip) return `<kbd>Z</kbd> ${p.nearZip.name} 타기 → ${p.nearZip.to}`;
    if (p.nearJet && (p.nearJet.isHeli || !nd)) return p.nearJet.isHeli ? '<kbd>Z</kbd> 헬기 직접 조종하기' : '<kbd>Z</kbd> KF-16 전투기 탑승';
    if (nd) { const have = p.inv.some(w => w && w.type === nd.type); return `<kbd>Z</kbd> ${WEAPONS[nd.type].name} ${have ? '탄약 챙기기' : '줍기'} <small>(${nd.mag} | ${nd.reserve})</small>${have || p.inv.some(w => !w) ? '' : ' — <b>인벤토리 가득</b>'}`; }
    if (p.nearTank) return `<kbd>Z</kbd> ${p.nearTank.name} 탑승 <small>(장갑 ${Math.round(p.nearTank.hp / p.nearTank.maxHp * 100)}%)</small>`;
    return '';
  }
  // crosshair, red dot, scope, hit marker
  aim(p, dt) {
    const E = this.el, tv = p.inVehicle, jt = p.inJet, foot = !tv && !jt, D = this.dot || (this.dot = document.getElementById('reddot')), S = this.scope || (this.scope = document.getElementById('scope'));
    const spread = (p.ads ? 0 : 1) * (14 + p.spreadK * 18 + (p.speed2d > 1 ? 10 : 0) + (p.airborne ? 16 : 0)) * (p.crouch ? 0.75 : 1);
    this.css(E.cross, '--s', (jt ? 10 : tv ? 8 : Math.round(spread)) + 'px'); this.css(E.cross, 'opacity', !foot ? 1 : p.ads || !p.alive || p.sprint ? 0 : 1);
    this.css(D, 'opacity', foot && p.adsK > 0.85 && p.alive && p.weapon === 'm4' ? 1 : 0); this.see(S, !!(foot && p.adsK > 0.85 && p.alive && p.wdef && p.wdef.scope));
    this.hmT -= dt; this.css(E.hm, 'opacity', this.hmT > 0 ? 1 : 0);
  }
  // red edges, heartbeat, the order to take cover, and where the shots come from
  danger(p, dt, realDt) {
    const g = this.g, E = this.el, hp = Math.max(0, p.hp), hurtK = p.alive && hp < 40 && g.state === 'play' ? 1 - hp / 40 : 0, low = hurtK ? 0.5 + hurtK * 0.4 + 0.1 * Math.sin(performance.now() / 170) : 0;
    this.vig = Math.max(0, this.vig - dt * 0.8); this.css(E.vig, 'opacity', Math.max(this.vig, low).toFixed(2));
    if (hurtK) { if ((this.beatT = (this.beatT || 0) - realDt) <= 0) { this.beatT = 1.05 - hurtK * 0.4; sfx.heart(); } } else this.beatT = 0;
    if (!this.coverEl) this.coverEl = $('coverWarn'); const cw = hurtK > 0 && !p.inVehicle && !p.inJet && !(this.bannerT > 0); if (cw !== this.cwOn) { this.cwOn = cw; this.coverEl.classList.toggle('on', cw); }   // never on top of a banner
    const A = this.arcs || (this.arcs = [0, 1, 2, 3, 4].map(() => { const e = document.createElement('div'); e.className = 'dmgArc'; e.style.opacity = 0; E.dmgWrap.appendChild(e); return e; }));
    this.dmg = this.dmg.filter(d => (d.t -= dt) > 0); if (this.dmg.length > A.length) this.dmg.splice(0, this.dmg.length - A.length);
    for (let i = 0; i < A.length; i++) { const d = this.dmg[i]; if (!d) { this.css(A[i], 'opacity', 0); continue; } const rel = -(Math.atan2(d.pos.x - p.pos.x, d.pos.z - p.pos.z) - Math.atan2(-Math.sin(p.yaw), -Math.cos(p.yaw))); this.css(A[i], 'transform', `rotate(${rel.toFixed(2)}rad)`); this.css(A[i], 'opacity', Math.min(1, d.t).toFixed(2)); }
  }
  // yaw 0 looks at -Z = north
  compass(p) { let deg = (-p.yaw * 180 / Math.PI) % 360; if (deg < 0) deg += 360; this.css(this.el.comp, 'transform', `translate3d(${-Math.round((360 + deg) * 8) / 2}px,0,0)`); this.text(this.el.compNum, Math.round(deg) % 360 + '°'); }
  hint(p) {
    const tv = p.inVehicle; if (p.inJet || !p.alive) return ''; if (tv) return tv.gun !== 'mg' && p.tankCd > 0 ? '주포 장전 중…' : '';
    if (p.weapon === 'rpg') return p.rpgReload > 0 ? 'RPG 장전 중…' : !p.rpgLoaded && !p.rpgAmmo ? '로켓 없음 — 탄약 상자를 찾아라' : '';
    return p.weapon === 'none' ? '' : p.reloading > 0 ? '재장전 중…' : p.mag === 0 && p.reserve === 0 ? '탄약 없음 — 다른 무기로 바꿔라' : p.mag <= Math.max(1, Math.floor(p.wdef.mag * 0.25)) && p.reserve > 0 ? '<kbd>R</kbd> 재장전' : '';
  }
}
