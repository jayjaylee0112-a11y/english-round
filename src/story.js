// Captain Cole on the radio: recorded English speeches with subtitles (EN + KR), triggered by what happens in the battle.
import * as THREE from 'three';
import { playSample, stopVoice, voiceBusy, sfx } from './audio.js';

// Miller, Delta Force: his lines start with m_ and are recorded in his own voice (miller_*.mp3)
export const LINES = {
"k_gear": ["Check your gear. This is our home, and we’re taking it back today.", "장비 챙겨라. 여긴 우리 고향이고, 오늘 반드시 되찾는다."],
"k_intro": ["Captain Kang, ROK 1st Unit. Stay on my six and keep moving!", "대한민국 제1부대 강태훈 대위다. 내 뒤를 바짝 따르며 계속 전진해!"],
"k_museum": ["We’re clear at the museum plaza! Push north toward Samgakji!", "박물관 광장 확보 완료! 삼각지 방향으로 북진한다!"],
"k_roof": ["Damn it, enemy ambush from the rooftops! Take cover!", "젠장, 옥상에서 적 매복이다! 엄폐해!"],
"k_gate": ["Eyes on Sungnyemun! Keep your heads down and push through the smoke!", "전방에 숭례문 보인다! 머리 숙이고 연막을 뚫고 돌파해!"],
"k_sharp": ["Stay sharp, everyone! Don’t let them pin us down!", "다들 정신 바짝 차려! 적에게 발 묶이지 마!"],
"k_reload": ["Reloading! Cover the left flank!", "재장전! 왼쪽 측면 엄호해!"],
"k_hall": ["We’re right outside City Hall. One last push—let’s end this!", "시청 바로 앞이다. 마지막 돌파다—여기서 끝내자!"],
"k_win": ["City Hall is secure. Headquarters, the heart of Seoul is beating again!", "시청 탈환 완료. 본부, 서울의 심장이 다시 뛴다!"],
"p_set": ["Range is set. One shot, one kill. Advancing with the squad.", "거리 조정 완료. 한 발에 한 명. 분대와 함께 전진한다."],
"p_roof": ["Enemy sniper on the third-floor rooftop. Give me two seconds.", "3층 옥상에 적 저격수. 2초만 줘."],
"p_down": ["Target down. You’re clear to move.", "표적 제거. 움직여도 좋다."],
"p_peek": ["Don’t peek that corner, Miller. I’ve got the angle.", "그 모퉁이로 고개 내밀지 마, 밀러. 내 각도에 들어와 있다."],
"p_reload": ["Switching magazines. Keep their heads down.", "탄창 교체. 놈들이 고개 못 들게 해."],
"p_smoke": ["Multiple hostiles advancing behind the smoke. Dropping the lead.", "연막 뒤로 적 다수 접근 중. 선두부터 쓰러뜨린다."],
"p_out": ["Sniper out. Left flank is clean, Captain.", "저격수 이상 무. 왼쪽 측면 정리됐습니다, 대위님."],
"m_key": ["No need to knock—my shotgun’s the master key! Move, you rats!", "노크는 필요 없어. 내 샷건이 만능열쇠거든! 비켜, 이 쥐새끼들아!"],
"m_door": ["Crap, they really locked this place down! Coming through, let me clear the doorway!", "제길, 아주 꽁꽁 틀어막아 놨네! 지나간다, 입구는 내가 뚫을게!"],
"m_shells": ["Shit, that’s a whole lot of bad guys! Good thing I brought extra shells!", "젠장, 적이 아주 바글바글하네! 탄을 넉넉히 챙겨 오길 잘했지!"],
"m_nade": ["Did he just toss a grenade at me? What an asshole!", "저 자식 지금 나한테 수류탄 던진 거야? 진짜 재수 없는 놈이네!"],
"m_bring": ["Bring it on, you rats! Let’s show ’em how we do it in Seoul!", "덤벼, 이 쥐새끼들아! 서울에서는 어떻게 싸우는지 보여 주자고!"],
"m_reload": ["Damn it, reloading! Cover my back for three seconds!", "젠장, 장전 중! 3초만 엄호해 줘!"],
"m_graze": ["Shit, grazed me! Don’t worry, still breathing!", "젠장, 스쳤어! 걱정 마, 아직 숨 쉬고 있으니까!"],
"m_dry": ["Crap, I’m dry! Hold on a second, you rats!", "제길, 탄이 떨어졌어! 잠깐만 기다려, 이 쥐새끼들아!"],
"m_chicken": ["See that? That’s how Delta and ROK roll! Damn, Captain, you owe me fried chicken after this!", "봤지? 이게 델타랑 국군의 실력이야! 젠장, 대위님, 이거 끝나면 치킨 쏘셔야 합니다!"],
"civil": [
"They were not soldiers. They were just trying to get home. We will not forget them. Keep moving.",
"저들은 군인이 아니었다. 그저 집에 가던 사람들이었다. 우리는 잊지 않는다. 계속 가자."
],
"cable": [
"The cable line still works. Ride it up to Namsan Tower. They are blinding our radios from up there.",
"케이블이 아직 움직인다. 타고 남산타워로 올라가라. 놈들이 거기서 우리 통신을 막고 있다."
],
"tower": [
"The jammer is down! All units, this is Captain Cole. Seoul is still breathing. I repeat, Seoul is still breathing!",
"전파방해기가 꺼졌다! 전 부대, 여기는 콜 대위. 서울은 아직 숨 쉬고 있다. 반복한다, 서울은 아직 숨 쉬고 있다!"
],
"view": [
"From up here, you can see everything they destroyed. And you can see everything we are going to save.",
"여기 위에서는 놈들이 무너뜨린 모든 것이 보인다. 그리고 우리가 지켜 낼 모든 것도 보인다."
],
"tank": [
"Armor is here! Stay close to that tank. We take City Hall Station together.",
"전차가 왔다! 전차 옆에 붙어라. 시청역은 함께 되찾는다."
],
"hit": [
"You are hit! Get to cover, now!",
"맞았다! 당장 엄폐해!"
],
"camp1": [
"This is Captain Cole. The base is lost. Get to the helicopter, and do not stop for anything!",
"여기는 콜 대위. 기지는 함락됐다. 헬기로 가라, 무슨 일이 있어도 멈추지 마라!"
],
"camp2": [
"They came through the tunnels. We never saw them. Keep running. I will not lose you too.",
"놈들은 땅굴로 왔다. 우리는 보지도 못했다. 계속 달려라. 너희까지 잃을 순 없다."
],
"camp3": [
"The bird is coming in. Hold the pad. Just a little longer!",
"헬기가 들어온다. 착륙장을 지켜라. 조금만 더 버텨!"
],
"camp4": [
"You made it out. Remember this place. One day, we are coming back.",
"빠져나왔구나. 이곳을 기억해라. 언젠가 우리는 돌아온다."
]
};
export const DUR = {"p_set": 4.26, "p_roof": 3.51, "p_down": 1.97, "p_peek": 2.52, "p_reload": 2.35, "p_smoke": 3.31, "p_out": 2.7, "view": 6.06, "k_gear": 4.01, "k_intro": 4.83, "k_museum": 3.31, "k_roof": 3.68, "k_gate": 3.4, "k_sharp": 3.34, "k_reload": 1.97, "k_hall": 3.71, "k_win": 4.24, "m_key": 4.2, "m_door": 4.63, "m_shells": 4.42, "m_nade": 3.22, "m_bring": 3.15, "m_reload": 3.31, "m_graze": 3.46, "m_dry": 3.06, "m_chicken": 6.46, "civil": 5.93, "cable": 5.68, "tower": 8.49, "tank": 5.0, "hit": 2.28, "camp1": 6.06, "camp2": 5.16, "camp3": 3.61, "camp4": 4.84, "raid2": 1.98};
const css = `#cole{position:fixed;left:50%;bottom:19vh;transform:translate(-50%,12px);z-index:6;width:min(660px,72vw);display:flex;gap:14px;align-items:center;padding:10px 16px;background:linear-gradient(90deg,rgba(10,14,20,.88),rgba(10,14,20,.62));border-left:4px solid #ffcf6a;border-radius:4px;opacity:0;transition:opacity .25s,transform .25s;pointer-events:none;color:#eef2f6;font-family:"Noto Sans KR",system-ui,sans-serif}
#cole.miller{border-left-color:#7fc487} #cole.miller .tag{color:#9fd3a0;min-width:62px} #cole.miller .wave i{background:#9fd3a0}
#cole.park{border-left-color:#d9b36a} #cole.park .tag{color:#efd095;min-width:62px} #cole.park .wave i{background:#efd095}
#cole.kang{border-left-color:#6fb0ea} #cole.kang .tag{color:#9fcdf5} #cole.kang .wave i{background:#9fcdf5}
#cole.on{opacity:1;transform:translate(-50%,0)} #cole .tag{flex:none;text-align:center;font:800 11px/1.3 ui-monospace,monospace;letter-spacing:1px;color:#ffcf6a} #cole .tag b{display:block;font-size:22px;letter-spacing:0;line-height:1} #cole .wave{display:flex;gap:2px;justify-content:center;height:14px;align-items:center;margin-top:3px} #cole .wave i{width:3px;height:14px;transform:scaleY(.29);background:#ffcf6a} #cole.on .wave i{animation:cw .5s infinite alternate ease-in-out} #cole .wave i:nth-child(2){animation-delay:.12s} #cole .wave i:nth-child(3){animation-delay:.27s} #cole .wave i:nth-child(4){animation-delay:.18s} @keyframes cw{to{transform:none}}
#cole .en{font:700 17px/1.35 Georgia,"Times New Roman",serif} #cole .ko{font-size:13px;line-height:1.4;color:#b9c4d0;margin-top:2px}
@media (max-height:620px){#cole{bottom:21vh;padding:7px 12px} #cole .en{font-size:15px} #cole .ko{font-size:12px}}`;

export class Story {
  constructor(game) {
    this.g = game; const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    this.el = document.createElement('div'); this.el.id = 'cole'; this.el.innerHTML = '<div class="tag"><b>★</b>CPT. COLE<div class="wave"><i></i><i></i><i></i><i></i></div></div><div><div class="en"></div><div class="ko"></div></div>'; document.body.appendChild(this.el);
    this.en = this.el.querySelector('.en'); this.ko = this.el.querySelector('.ko'); this.star = this.el.querySelector('.tag b'); this.tag = this.star.nextSibling; this.reset();
  }
  reset() { this.said = new Set(); this.q = []; this.t = 0; this.lineT = 0; this.gap = 0; this.landT = 0; this.hitT = 0; this.barkAt = 40; this.duel = null; this.pk = {}; this.leftT = 0; this.calm = 0; this.hide(); stopVoice(); }
  hide() { this.lineT = 0; this.el.classList.remove('on'); }
  // once: story beats are said once per run. minor lines (raids, "you are hit") are dropped when somebody is already talking
  say(key, { once = true, minor = false, delay = 0, go = null } = {}) { if (once && this.said.has(key)) return; if (minor && (this.lineT > 0 || this.q.length)) return; this.said.add(key); this.q.push({ key, delay, go }); if (this.q.length > 3) this.q.shift(); }
  // things Miller shouts in a fight: only when nobody else is talking; says whether it was said
  // and at most one shout in a minute and a half, so the talk never gets in the way
  bark(key, { gap = 90, go = null } = {}) { if (this.t < (this.barkAt || 0) || this.lineT > 0 || this.q.length || this.gap > 0) return false; this.say(key, { once: false, minor: true, go }); this.barkAt = this.t + gap; return true; }
  // ---------- Park, the sniper: he only speaks when what he says is really happening ----------
  // his shot: he turns to the target, waits as long as his words need, and hits it. `then` is said only if it was he who got him
  aim(P, e, wait, then) { this.duel = { P, e, t: wait, late: 3, then }; }
  duelStep(dt) {
    const g = this.g, D = this.duel, P = D.P, e = D.e; if (P.dead || e.dead || e.sleep || P.air || P.aboard) { this.duel = null; return; }
    P.T = e; P.retarget = 0.6; P.faceTo(e.pos, dt, 7); P.fireCd = Math.max(P.fireCd || 0, 0.3); if ((D.t -= dt) > 0) return;
    if (!g.los(P.eye(new THREE.Vector3()), e.chest(new THREE.Vector3()))) { if ((D.late -= dt) < 0) this.duel = null; return; }
    const w = P.muzzleWorld(new THREE.Vector3()), c = e.chest(new THREE.Vector3()); g.fx.muzzle(w, 1.3); g.fx.tracer(w, c); sfx.m4far(Math.max(5, w.distanceTo(g.player.pos))); e.damage(999, P.pos, g); if (e.dead) g.onUnitKilled(e, P); this.duel = null; if (e.dead && D.then) this.say(D.then, { once: false, delay: 0.1 });
  }
  can(key, n = 2, wait = 150) { const c = (this.pk = this.pk || {})[key]; return !c || (c.n < n && this.t - c.t > wait); }
  used(key) { const c = this.pk[key] || (this.pk[key] = { n: 0, t: 0 }); c.n++; c.t = this.t; }
  parkStep(dt) {
    const g = this.g, M = g.mission, p = g.player; if (g.mp || M.done || !p.alive) return; if (this.duel) this.duelStep(dt);
    if (!this.fxOn) { this.fxOn = true; const f = g.fx, ex = f.explosion.bind(f); this.booms = []; f.explosion = q => { this.booms.push({ x: q.x, z: q.z, t: this.t }); if (this.booms.length > 12) this.booms.shift(); return ex(q); }; }
    if ((this.pkT = (this.pkT || 0) - dt) > 0) return; this.pkT = 0.4; const B = M.buddies || [], P = B.find(b => b.side === 'park'); if (!P || P.dead || P.air || P.aboard || this.duel || p.zip || p.inJet || p.aboard) return;
    const near = Math.hypot(P.pos.x - p.pos.x, P.pos.z - p.pos.z); if (near > 40) return; const V = () => new THREE.Vector3(), eye = P.eye(V()), sees = e => g.los(eye, e.chest(V()));
    const L = []; for (const e of g.enemies) if (!e.dead && !e.sleep) { const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, d = Math.hypot(dx, dz); if (d < 95 && Math.abs(e.pos.y - p.pos.y) < 24) L.push({ e, d, dx, dz }); }
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), ahead = q => (q.dx * fx + q.dz * fz) / (q.d || 1), left = q => q.dx * fz - q.dz * fx > 0;
    // a rifleman on a roof: right after Kang has warned of them, and never without one that Park can really see
    if (g.map === 4 && this.said.has('k_roof') && this.can('p_roof', 2, 170) && !this.lineT && !this.q.length) { const R = L.filter(q => q.e.roofY !== undefined && q.d > 12 && q.d < 80 && ahead(q) > 0.1 && sees(q.e)).sort((a, b) => a.d - b.d)[0];
      if (R) { this.used('p_roof'); this.barkAt = Math.max(this.barkAt, this.t + 45); this.say('p_roof', { once: false, delay: 0.1, go: () => this.aim(P, R.e, 3.7, 'p_down') }); return; } }
    // Miller next to a wall, somebody waiting beyond it, and Park sees him
    if (this.can('p_peek')) { const m = B.find(b => b.side === 'miller'); if (m && !m.dead && !m.air && !m.aboard && (m.state === 'peek' || m.state === 'cover' || m.state === 'fight') && Math.hypot(m.pos.x - p.pos.x, m.pos.z - p.pos.z) < 24 && Math.hypot(m.pos.x - P.pos.x, m.pos.z - P.pos.z) < 26) {
      const y = m.pos.y + 1.4, wall = g.colliders.some(b => b.max.y > y + 1 && b.min.y < y && m.pos.x > b.min.x - 2.2 && m.pos.x < b.max.x + 2.2 && m.pos.z > b.min.z - 2.2 && m.pos.z < b.max.z + 2.2); const E = wall && L.map(q => ({ ...q, m: Math.hypot(q.e.pos.x - m.pos.x, q.e.pos.z - m.pos.z) })).filter(q => q.m > 8 && q.m < 48 && q.e.roofY === undefined).sort((a, b) => a.m - b.m).slice(0, 4).find(q => sees(q.e));
      if (E && this.bark('p_peek', { gap: 60, go: () => this.aim(P, E.e, 2.4) })) { this.used('p_peek'); return; } } }
    // men running in behind the smoke of a shell that has just come down
    if (this.can('p_smoke')) for (const b of this.booms) { if (this.t - b.t > 3.2) continue; const bx = b.x - p.pos.x, bz = b.z - p.pos.z, bd = Math.hypot(bx, bz); if (bd < 14 || bd > 62) continue; const R = L.filter(q => q.d > bd + 1 && q.d < 95 && ahead(q) > 0.35 && (q.dx * bx + q.dz * bz) / (q.d * bd) > 0.93 && (q.e.state === 'advance' || q.e.lite)); if (R.length < 3) continue;
      R.sort((a, c) => a.d - c.d); const E = R.find(q => sees(q.e)) || R[0]; if (this.bark('p_smoke', { gap: 60, go: () => this.aim(P, E.e, 3.2) })) { this.used('p_smoke'); return; } break; }
    // the left side was full of them a moment ago and now nobody is there
    const close = L.filter(q => q.d < 65), lf = close.filter(left).length; if (lf >= 3) this.leftT = this.t; this.calm = close.length <= 1 && !lf ? (this.calm || 0) + 0.4 : 0; const k = B.find(b => b.side === 'kang');
    if (this.calm > 2 && this.leftT && this.t - this.leftT < 40 && k && !k.dead && this.can('p_out') && this.bark('p_out', { gap: 60 })) { this.used('p_out'); this.leftT = 0; }
  }
  hasPark() { const P = ((this.g.mission || {}).buddies || []).find(b => b.side === 'park'); return !!P && !P.dead && !P.air; }
  raid() { if (!this.said.has('k_sharp')) this.bark('k_sharp'); }
  update(dt) {
    const g = this.g, M = g.mission, p = g.player; if (!M) return; this.t += dt;
    if (this.lineT > 0 && (this.lineT -= dt) <= 0) { this.hide(); this.gap = 0.8; }
    if (this.gap > 0) this.gap -= dt;
    if (!this.lineT && this.gap <= 0 && this.q.length && (this.q[0].delay -= dt) <= 0) { const { key, go } = this.q.shift(), [en, ko] = LINES[key]; this.cur = key; this.lineT = (DUR[key] || 4) + 0.7; this.en.textContent = en; this.ko.textContent = ko; const mi = key.startsWith('m_'), ka = key.startsWith('k_'); this.el.classList.toggle('miller', mi); this.el.classList.toggle('kang', ka); const pa = key.startsWith('p_'); this.el.classList.toggle('park', pa); if (go) go(); this.tag.nodeValue = mi ? 'MILLER' : pa ? 'PARK' : ka ? 'CPT. KANG' : 'CPT. COLE'; this.star.textContent = mi ? '✚' : pa ? '⌖' : ka ? '◆' : '★'; this.el.classList.add('on'); playSample(mi ? 'miller_' + key.slice(2) : pa ? 'park_' + key.slice(2) : ka ? 'kang_' + key.slice(2) : 'cole_' + key, { voice: true, gain: 1.15, text: en }); }
    if (g.mp && g.mp.isHost) return; const inIntro = g.intro && g.intro.active; if (inIntro) return; const cp = M.cpIndex ?? -1; this.parkStep(dt);
    if (p.alive && p.hp < 35 && (this.hitT -= dt) <= 0) { this.hitT = 60; this.bark('hit'); }
    if (g.map === 4) {
      // about one line a minute: only what moves the story on
      this.landT += dt; if (this.landT > 1.2) this.say('k_intro');
      if (M.waveGo && this.landT > 25 && !this.said.has('k_museum') && (this.cntT = (this.cntT || 0) - dt) <= 0) { this.cntT = 1; let w = 0; for (const e of g.enemies) if (e.wave && !e.dead) w++; if (w <= 12 || cp >= 1) this.say('k_museum'); }
      if (this.said.has('k_museum') && this.hasPark()) this.say('p_set', { delay: 1.2 });
      if (this.said.has('k_museum') && !this.said.has('k_roof') && (this.roofT = (this.roofT || 0) - dt) <= 0) { this.roofT = 0.5; if (g.enemies.some(e => e.roofY !== undefined && !e.dead && !e.sleep && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 55)) this.say('k_roof', { delay: 0.2 }); }
      if (g.civs && this.said.has('k_roof') && cp >= 1 && this.civNear < 9) this.say('civil');
      if (cp >= 2) this.say('cable', { delay: 1 });
      if (M.factories && M.factories.some(f => f.team === 'enemy' && f.ri > 20 && f.core.dead)) this.say('tower', { delay: 1 });
      if (p.zip && p.zip.k === 1 && p.zip.lift >= 1) { this.say('view'); if (p.zip.t > 0.5) this.say('k_gate'); }   /* over the city, on the way from Namsan down to City Hall */ if (cp >= 4 && !p.zip) this.say('tank', { delay: 0.6 });
      if (cp >= 5 && p.underground) this.say('m_key', { delay: 0.6 }); if (cp >= 6) this.say('k_hall');
      if (M.won && !this.said.has('k_win')) { this.q = []; this.say('k_win'); this.say('m_chicken', { delay: 0.1 }); }
    } else if (g.map === 6) {
      this.landT += dt; if (p.pos.x < -1200 && this.landT > 2) this.say('k_gear'); if (M.landed || (M.sent && ((M.sent.a && M.lane !== 'B') || M.sent.b))) { this.say('m_shells', { delay: 2.5 }); if (this.hasPark() && !p.aboard && !p.inJet && p.pos.x > -790) this.say('p_set', { delay: 6 }); }
      if (M.sent && !p.inJet && Math.abs(p.pos.x) < 124 && Math.abs(p.pos.z) < 40 && p.pos.y < 20) this.say('m_door', { delay: 0.3 }); if (M.won) this.say('m_chicken', { delay: 0.6 });
    } else if (g.map === 5) { if (M.hold > 0) { if (this.t > 4.5) this.say('m_shells'); if (M.hold < 42) this.say('k_sharp'); return; } if (M.retreat) this.say('camp1', { delay: 0.8 }); if (cp >= 2) this.say('camp2'); if (M.phase >= 1) this.say('camp3', { delay: 1.5 }); if (M.phase >= 3 && M.done) this.say('camp4', { delay: 0.3 }); }
  }
}
