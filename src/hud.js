// Apex-style HUD built from DOM elements
const $ = (id) => document.getElementById(id);
import { heightAt } from './world.js';
import { WEAPONS } from './player.js';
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
  hitmarker(kill, head) { this.hmT = kill ? 0.35 : 0.15; this.el.hm.className = kill ? 'kill' : head ? 'head' : ''; }
  damageFrom(pos) { this.vig = Math.min(1, this.vig + 0.45); this.dmg.push({ pos: pos.clone(), t: 1.2 }); }
  kill(name, head, by = 'player', vehicle = false, killer = null) {
    const d = document.createElement('div'); d.className = 'feedItem' + (by === 'foe' ? ' lost' : '');
    const who = by === 'ally' ? '<b class="ally">아군 전차</b>' : by === 'squad' ? `<b class="ally">${cleanTxt(killer) || '아군'}</b>` : by === 'foe' ? `<b class="foe">${killer || '북한군'}</b>` : `<b class="me">${this.g.mission.br ? '나' : '특전사 (나)'}</b>`;
    const gun = by === 'ally' || by === 'tank' ? '120mm 포' : by === 'squad' ? (this.squadGun || '소총') : by === 'foe' ? (vehicle ? '125mm 포' : '공격') : vehicle ? 'RPG-7' : this.g.player.wdef.name;
    name = cleanTxt(name); d.innerHTML = `${who} <span class="gun">${gun}${head ? ' <i>✚ 헤드샷</i>' : ''}</span> <b class="${by === 'foe' ? 'ally' : 'foe'}">${name}</b>`;
    this.el.feed.prepend(d); while (this.el.feed.children.length > 5) this.el.feed.lastChild.remove(); setTimeout(() => d.classList.add('out'), 3500); setTimeout(() => d.remove(), 4200);
  }
  toggleInv() { this.invOpen = !this.invOpen; this.el.inv.classList.toggle('show', this.invOpen); this.invSig = ''; }
  ammoText(w) { return w.type === 'rpg' ? `${w.mag} | ${w.reserve}` : `${w.mag} | ${w.reserve}`; }
  renderInv(p) {
    p.saveCur();
    const sig = p.cur + '|' + p.inv.map(w => w ? w.type + w.mag + '/' + w.reserve : '-').join(',') + this.invOpen;
    if (sig === this.invSig) return; this.invSig = sig;
    this.el.hotbar.innerHTML = p.inv.map((w, i) => `<div class="hs${i === p.cur ? ' on' : ''}${w ? '' : ' empty'}"><em>${i + 1}</em>${w ? `<b>${WEAPONS[w.type].short}</b><small>${w.mag}|${w.reserve}</small>` : ''}</div>`).join('');
    if (this.invOpen) this.el.invGrid.innerHTML = p.inv.map((w, i) => {
      if (!w) return `<div class="ic empty"><em>${i + 1}</em><span>빈 칸</span></div>`;
      const d = WEAPONS[w.type];
      const stat = w.type === 'rpg' ? '대전차 로켓 · 차량에 큰 피해' : `피해 ${d.dmg} · 연사 ${Math.round(60 / d.rof)}발/분`;
      return `<div class="ic${i === p.cur ? ' on' : ''}"><em>${i + 1}</em><b>${d.name}</b><span>${stat}</span><i>탄약 ${this.ammoText(w)}</i></div>`;
    }).join('');
  }
  objective(text, n, total) { this.el.objText.textContent = text; this.el.objStep.textContent = `작전 목표 ${n}/${total}`; this.el.obj.classList.remove('flash'); void this.el.obj.offsetWidth; this.el.obj.classList.add('flash'); }
  banner(title, sub) { this.el.banner.innerHTML = `<b>${title}</b><span>${sub || ''}</span>`; this.el.banner.classList.add('show'); this.bannerT = 3.2; }
  toast(text) { this.el.toast.textContent = text; this.el.toast.classList.add('show'); this.toastT = 1.8; }
  vehicleHit() { this.el.boss.classList.remove('hit'); void this.el.boss.offsetWidth; this.el.boss.classList.add('hit'); }
  update(dt, realDt) {
    const g = this.g;
    if ((this.bannerT -= realDt) <= 0) this.el.banner.classList.remove('show');
    if ((this.toastT -= realDt) <= 0) this.el.toast.classList.remove('show');
    // objective marker projected on screen (clamped to the edges)
    const mk = g.mission && g.state === 'play' ? g.mission.marker() : null;
    if (mk) {
      const v = mk.clone().project(g.camera); const behind = v.z > 1; let x = v.x, y = v.y; if (behind) { x = -x; y = -1; }
      const m = 0.9; const k = Math.max(Math.abs(x) / m, Math.abs(y) / m, 1); x /= k; y /= k;
      this.el.marker.style.display = 'block'; this.el.marker.style.left = ((x + 1) / 2 * 100) + '%'; this.el.marker.style.top = ((1 - y) / 2 * 100) + '%';
      this.text(this.el.markerDist, Math.round(mk.distanceTo(g.player.pos)) + 'm');
    } else this.el.marker.style.display = 'none';
    // boss bar (enemy vehicle that is the current target)
    const boss = g.mission && g.mission.boss();
    if (boss) { this.el.boss.style.display = 'block'; this.text(this.el.bossName, boss.name); this.el.bossFill.style.width = Math.max(0, boss.hp / (boss.maxHp || 100) * 100) + '%'; } else this.el.boss.style.display = 'none';
    // capture bar
    const mi = g.mission; if (mi && (mi.capActive ? mi.capActive() : mi.phase === 3 && (mi.inZone || mi.capture > 0))) { this.el.cap.style.display = 'block'; this.el.capFill.style.width = (mi.capture * 100) + '%';
      this.text(this.el.capText, mi.contested ? '적이 구역 안에 있다!' : mi.inZone ? (mi.capLabel || '147고지') + ' 점령 중…' : '점령 구역으로 돌아가라'); } else this.el.cap.style.display = 'none';
    const tank = mi && mi.tank; this.el.tankWarn.style.display = (mi && mi.tankAiming ? mi.tankAiming() : tank && tank.active && !tank.dead && tank.aiming) ? 'block' : 'none';
    const p = this.g.player;
    // health (with "ghost" bar that drains slowly, like Apex)
    const hp = Math.max(0, p.hp); this.ghost = Math.max(hp, this.ghost - dt * 40);
    this.el.hp.style.width = hp + '%'; this.el.hpGhost.style.width = this.ghost + '%'; this.text(this.el.hpNum, Math.ceil(hp));
    this.el.hp.classList.toggle('low', hp < 35);
    const tv = p.inVehicle, jt = p.inJet;
    if (jt && jt.isHeli) { this.text(this.el.wpn, '헬기 · 기관총 ' + jt.ammo + ' · 로켓 ' + jt.nBomb); this.text(this.el.mag, Math.round(jt.speed * 3.6)); this.text(this.el.res, `km/h · 고도 ${Math.max(0, Math.round(jt.alt()))}m · 기체 ${Math.max(0, Math.round(jt.hp / jt.maxHp * 100))}%`); this.el.mag.classList.toggle('low', jt.hp < jt.maxHp * 0.35);
      this.renderInv(p); this.el.pick.style.display = 'block'; const lowA = jt.alt() < 3 && jt.speed < 7 && jt.helpT < 5; this.html(this.el.pick, lowA ? '<kbd>Z</kbd> 하차 · <kbd>Space</kbd> 상승' : '<kbd>Space</kbd> 상승 · <kbd>C</kbd> 하강 · <kbd>G</kbd> 로켓 · <kbd>V</kbd> 시점'); if (!lowA && jt.helpT < 0) this.el.pick.style.display = 'none'; this.el.cross.style.opacity = 1; this.el.cross.style.setProperty('--s', '10px'); this.hmT -= dt; this.el.hm.style.opacity = this.hmT > 0 ? 1 : 0; const lf = g.mission && g.mission.enemyLeft ? g.mission.enemyLeft() : g.enemies.filter(e => !e.dead).length; this.text(this.el.left, lf); let dg = (-p.yaw * 180 / Math.PI) % 360; if (dg < 0) dg += 360; this.el.comp.style.transform = `translateX(${-(360 + dg) * 4}px)`; this.text(this.el.compNum, Math.round(dg) + '°'); return; }
    if (jt) { const alt = Math.max(0, Math.round(jt.pos.y - heightAt(jt.pos.x, jt.pos.z) - 1.75)); this.text(this.el.wpn, 'KF-16' + (jt.padName ? ' · 조종기' : '') + (jt.speed < 52 && !jt.onGround ? ' · 실속!' : ''));
      this.text(this.el.mag, Math.round(jt.speed * 3.6)); this.text(this.el.res, `km/h · 고도 ${alt}m · 스로틀 ${Math.round(jt.thr * 100)}% · 기관포 ${jt.ammo} · 폭탄 ${jt.nBomb}/4`); this.el.mag.classList.toggle('low', !jt.onGround && jt.speed < 60);
      this.renderInv(p); this.el.pick.style.display = 'block'; this.html(this.el.pick, jt.onGround ? '<kbd>Z</kbd> 하차 (정지 시) · <kbd>V</kbd> 시점' : '<kbd>Space</kbd> 폭탄 · <kbd>Z</kbd> 비상탈출 · <kbd>V</kbd> 시점'); return; }
    if (tv && tv.gun === 'mg') { this.text(this.el.wpn, '험비 기관총' + (tv.overheat ? ' · 과열!' : '')); this.text(this.el.mag, Math.round(Math.abs(tv.vel) * 3.6) + ''); this.text(this.el.res, 'km/h · 열 ' + Math.round(tv.heat) + '% · 차체 ' + Math.max(0, Math.round(tv.hp / tv.maxHp * 100)) + '%'); this.el.mag.classList.toggle('low', tv.overheat || tv.hp < tv.maxHp * 0.3); }
    else if (tv) { this.text(this.el.wpn, '120mm 전차포'); this.text(this.el.mag, p.tankCd > 0 ? p.tankCd.toFixed(1) : '발사'); this.text(this.el.res, '장갑 ' + Math.max(0, Math.round(tv.hp / tv.maxHp * 100)) + '%'); this.el.mag.classList.toggle('low', p.tankCd > 0); }
    else if (p.weapon === 'rpg') { this.text(this.el.wpn, 'RPG-7'); this.text(this.el.mag, p.rpgLoaded); this.text(this.el.res, p.rpgAmmo); this.el.mag.classList.toggle('low', !p.rpgLoaded); }
    else if (p.weapon === 'none') { this.text(this.el.wpn, '맨손'); this.text(this.el.mag, '-'); this.text(this.el.res, ''); }
    else { this.text(this.el.wpn, p.wdef.name); this.text(this.el.mag, p.mag); this.text(this.el.res, p.reserve); this.el.mag.classList.toggle('low', p.mag <= Math.max(1, Math.floor(p.wdef.mag * 0.25))); }
    this.renderInv(p);
    const nd = p.nearDrop; this.el.pick.style.display = (nd || p.nearUse || p.nearTank || p.nearJet || p.nearZip || p.nearRide || p.nearMortar || tv) && p.alive ? 'block' : 'none';
    if (!tv && !nd && p.nearMortar) { this.html(this.el.pick, this.g.mission.mortars.text(p.nearMortar)); return; }
    if (!tv && !nd && p.nearRide) { this.html(this.el.pick, `<kbd>Z</kbd> ${p.nearRide.text}`); return; }
    if (!tv && p.nearUse) { this.html(this.el.pick, `<kbd>${p.nearUse.door && !document.body.classList.contains('touch') ? 'E' : 'Z'}</kbd> ${p.nearUse.text}`); return; } if (!tv && !nd && p.nearZip) { this.html(this.el.pick, `<kbd>Z</kbd> ${p.nearZip.name} 타기 → ${p.nearZip.to}`); return; }
    if (!tv && p.nearJet && (p.nearJet.isHeli || !nd)) { this.html(this.el.pick, p.nearJet.isHeli ? '<kbd>Z</kbd> 헬기 직접 조종하기' : '<kbd>Z</kbd> KF-16 전투기 탑승'); return; }
    if (tv) this.html(this.el.pick, tv.gun === 'mg' ? '<kbd>Z</kbd> 하차 · <kbd>우클릭</kbd> 확대' : '<kbd>Z</kbd> 하차 · <kbd>우클릭</kbd> 조준경');
    else if (!nd && p.nearTank) this.html(this.el.pick, `<kbd>Z</kbd> ${p.nearTank.name} 탑승 <small>(장갑 ${Math.round(p.nearTank.hp / p.nearTank.maxHp * 100)}%)</small>`);
    else if (nd) this.html(this.el.pick, `<kbd>Z</kbd> ${WEAPONS[nd.type].name} 줍기 <small>(${nd.mag} | ${nd.reserve})</small>${p.inv.some(w => !w) ? '' : ' — <b>인벤토리 가득</b>'}`);
    this.text(this.el.gren, '× ' + p.grenades);
    // crosshair spread
    const spread = (p.ads ? 0 : 1) * (14 + p.spreadK * 18 + (p.speed2d > 1 ? 10 : 0) + (p.airborne ? 16 : 0)) * (p.crouch ? 0.75 : 1);
    this.el.cross.style.setProperty('--s', spread + 'px'); document.getElementById('reddot').style.opacity = p.adsK > 0.85 && p.alive && p.weapon === 'm4' ? 1 : 0; document.getElementById('scope').style.display = p.adsK > 0.85 && p.alive && p.wdef.scope ? 'block' : 'none'; this.el.cross.style.opacity = tv ? 1 : p.ads || !p.alive || p.sprint ? 0 : 1; if (tv) this.el.cross.style.setProperty('--s', '8px');
    // hitmarker
    this.hmT -= dt; this.el.hm.style.opacity = this.hmT > 0 ? 1 : 0;
    // vignette
    this.vig = Math.max(0, this.vig - dt * 0.8); const hurtK = p.alive && hp < 40 && g.state === 'play' ? 1 - hp / 40 : 0, low = hurtK ? 0.5 + hurtK * 0.4 + 0.1 * Math.sin(performance.now() / 170) : 0;
    this.el.vig.style.opacity = Math.max(this.vig, low);
    // badly hurt: red screen, heartbeat, order to take cover
    if (hurtK) { if ((this.beatT = (this.beatT || 0) - realDt) <= 0) { this.beatT = 1.05 - hurtK * 0.4; sfx.heart(); } } else this.beatT = 0;
    if (!this.coverEl) this.coverEl = $('coverWarn'); const cw = hurtK > 0 && !tv; if (cw !== this.cwOn) { this.cwOn = cw; this.coverEl.classList.toggle('on', cw); }
    // damage direction indicators
    this.dmg = this.dmg.filter(d => (d.t -= dt) > 0); if (this.dmg.length || this.el.dmgWrap.firstChild) this.el.dmgWrap.innerHTML = '';
    for (const d of this.dmg) {
      const ang = Math.atan2(d.pos.x - p.pos.x, d.pos.z - p.pos.z); // world bearing
      const rel = -(ang - Math.atan2(-Math.sin(p.yaw), -Math.cos(p.yaw)));
      const e = document.createElement('div'); e.className = 'dmgArc'; e.style.transform = `rotate(${rel}rad)`; e.style.opacity = Math.min(1, d.t);
      this.el.dmgWrap.appendChild(e);
    }
    // compass: yaw 0 looks at -Z = north
    let deg = (-p.yaw * 180 / Math.PI) % 360; if (deg < 0) deg += 360;
    this.el.comp.style.transform = `translateX(${-(360 + deg) * 4}px)`; this.text(this.el.compNum, Math.round(deg) + '°');
    const left = g.mission && g.mission.enemyLeft ? g.mission.enemyLeft() : this.g.enemies.filter(e => !e.dead).length + (g.mission ? g.vehicles.filter(v => v.team === 'enemy' && v.active && !v.dead).length : 0); this.text(this.el.left, left);
    // prompts
    let pr = '';
    if (tv) pr = tv.gun !== 'mg' && p.tankCd > 0 ? '주포 장전 중…' : '';
    else if (p.weapon === 'rpg') { if (p.rpgReload > 0) pr = 'RPG 장전 중…'; else if (!p.rpgLoaded && !p.rpgAmmo) pr = '로켓 없음 — 탄약 상자를 찾아라'; }
    else if (p.reloading > 0) pr = '재장전 중…'; else if (p.mag === 0 && p.reserve === 0) pr = '탄약 없음'; else if (p.mag <= Math.max(1, Math.floor(p.wdef.mag * 0.25))) pr = '<kbd>R</kbd> 재장전';
    this.html(this.el.prompt, pr);
    this.el.nade.style.display = this.g.grenadeDanger ? 'block' : 'none';
    // fps
    this.fpsAcc += realDt; this.fpsN++;
    if (this.fpsAcc > 0.5) { this.el.fps.textContent = Math.round(this.fpsN / this.fpsAcc) + ' FPS'; this.fpsAcc = 0; this.fpsN = 0; }
  }
}
