// What a game leaves behind: the difficulty you play at, three bonus goals per game, a rank, your records and medals.
// Everything is kept in this browser only (localStorage "egFeats"); nothing is sent anywhere.
import { sfx } from './audio.js';

const KEY = 'egFeats', STORY = [4, 5, 6], ALL = [4, 5, 6, 7];
// only when you play alone. Map 7 must never be easier than it is, so there is no recruit there
export const LEVELS = {
  easy: { ko: '훈련병', en: 'Recruit', dmg: 0.65, score: 0.8, maps: STORY, txt: '총에 덜 아파요. 처음 해 보는 사람에게 좋아요.' },
  normal: { ko: '병사', en: 'Soldier', dmg: 1, score: 1, maps: ALL, txt: '원래 난이도예요.' },
  hard: { ko: '정예', en: 'Veteran', dmg: 1.4, score: 1.3, maps: ALL, txt: '총에 1.4배 아파요. 점수는 1.3배.' },
  legend: { ko: '전설', en: 'Legend', dmg: 1.9, score: 1.6, maps: ALL, txt: '총에 거의 2배 아파요. 점수는 1.6배.' },
};
// [id, English name, what it takes, picture (24 x 24 lines)]
export const MEDALS = [
  ['first', 'First Blood', '적을 처음으로 쓰러뜨리기', 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 1v6M12 17v6M1 12h6M17 12h6'],
  ['camp', 'Last Helicopter', '캠프 페이지에서 탈출하기', 'M4 5h16M12 5v4M5 13a5 4 0 0 1 5-4h5l4 4v4H9a4 4 0 0 1-4-4zM15 9v4h4M8 20h10'],
  ['seoul', 'Homecoming', '서울을 되찾기', 'M4 11l8-7 8 7v9H4zM10 20v-6h4v6'],
  ['incheon', 'Beachhead', '인천을 되찾기', 'M12 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12 7v14M5 13a7 8 0 0 0 14 0M8 10h8'],
  ['solo', 'Last One Standing', '전갈부대: 훈련에서 1위 하기', 'M4 18h16l1.500-10-5 4L12 5l-4.500 7-5-4zM4 21h16'],
  ['team', 'Brothers in Arms', '전갈부대: 훈련 팀전에서 이기기', 'M8 5a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM16 5a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM3 20c0-5 2-7 5-7s4 2 4 4c0-2 1-4 4-4s5 2 5 7'],
  ['iron', 'Iron Will', '한 번도 쓰러지지 않고 작전 성공', 'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM8.500 12l2.500 2.500 4.500-5'],
  ['head', 'Headhunter', '한 판에 헤드샷 20번', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 11.500v1'],
  ['tank', 'Tank Buster', '한 판에 적 전차 3대 부수기', 'M3 14h18v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM7 14v-4h7v4M14 11h8M7 16.500v0M12 16.500v0M17 16.500v0'],
  ['strike', 'Rain of Fire', '공중 지원 한 번에 10명', 'M12 2l2 6 7 4v2l-7-1-1 5 3 2v1l-4-1-4 1v-1l3-2-1-5-7 1v-2l7-4z'],
  ['wave', 'Wave Breaker', '25명 연속으로 쓰러뜨리기', 'M3 8c3-3 6 3 9 0s6 3 9 0M3 13c3-3 6 3 9 0s6 3 9 0M3 18c3-3 6 3 9 0s6 3 9 0'],
  ['eagle', 'Eagle Eye', '120 m 넘게 떨어진 적 맞히기', 'M2 12s4-6.500 10-6.500S22 12 22 12s-4 6.500-10 6.500S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'],
  ['zip', 'City of Lights', '도심 케이블카를 타고 서울 하늘 지나가기', 'M2 5l20 5M11 7.500V12M8 12h6v7H8zM10 19v2M12 19v2'],
  ['proto', 'The Prototype', '숨겨진 총 AR-INF 찾기', 'M12 3l2.700 5.700 6.300.9-4.500 4.400 1 6.200L12 17.300 6.500 20.200l1-6.200L3 9.600l6.300-.9z'],
  ['secret', 'The Secret Room', '809동의 비밀 찾기', 'M7.500 11a4 4 0 1 1 3.800-5.200M11 6.500L21 16.500l-2.500 2.500-2-2-2 2-2-2-2 2-3-3.500'],
  ['goals', 'Above and Beyond', '한 판에 보너스 목표 3개 모두 이루기', 'M4 5h16v14H4zM8 10l1.500 1.500L12 9M8 15l1.500 1.500L12 14M14.500 10.500H17M14.500 15.500H17'],
  ['vet', 'Veteran', '"정예" 이상에서 이기기', 'M5 9l7-4 7 4M5 14l7-4 7 4M5 19l7-4 7 4'],
  ['legend', 'Living Legend', '"전설"에서 이기기', 'M12 2c1 4 5.500 5.500 5.500 11a5.500 5.500 0 0 1-11 0c0-2.500 1-4 2-5 .2 2 1 3 2 3 .3-3-.5-6 1.500-9z'],
];
const NAME = Object.fromEntries(MEDALS.map(m => [m[0], m]));
// small extra things to try, three of them drawn at random when you play alone: [id, how many, text, count, maps]
const GOALS = [
  ['head', 8, '헤드샷 8번', s => s.heads, STORY], ['far', 5, '60 m 넘게 떨어진 적 5명', s => s.far, STORY], ['pistol', 3, '.357 권총으로 3명', s => s.pistol, STORY], ['nade', 3, '수류탄 하나로 3명', s => s.nade, STORY],
  ['strike', 8, '공중 지원 한 번에 8명', s => s.strike, STORY], ['clean', 12, '한 대도 안 맞고 12명', s => s.cleanBest, STORY], ['burst', 4, '쿼드라 킬 (4명 연속)', s => s.burst, STORY], ['near', 6, '10 m 안에서 6명', s => s.near, STORY],
  ['guns', 4, '서로 다른 무기 4가지로 쓰러뜨리기', s => s.guns.size, STORY], ['tank', 1, '적 전차 1대 부수기', s => s.tanks, [4, 6]],
  ['head7', 3, '헤드샷 3번', s => s.heads, [7]], ['far7', 2, '60 m 넘게 떨어진 상대 2명', s => s.far, [7]], ['pistol7', 1, '처음 받은 권총으로 1명', s => s.pistol, [7]], ['clean7', 3, '한 대도 안 맞고 3명', s => s.cleanBest, [7]],
  ['guns7', 3, '서로 다른 무기 3가지로 쓰러뜨리기', s => s.guns.size, [7]], ['time7', 180, '3분 동안 살아남기', s => Math.floor(s.t), [7]], ['near7', 2, '10 m 안에서 2명', s => s.near, [7]], ['top7', 1, '10위 안에 들기', s => s.top, [7]],
];
const BONUS = 600;

export class Feats {
  constructor(g) {
    this.g = g; this.d = { medals: {}, rec: {} }; try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d && d.medals && d.rec) this.d = d; else for (const m of STORY) { const b = +localStorage.getItem('best' + m); if (b) this.d.rec[m] = { best: b, plays: 1 }; } } catch (e) { /* private mode */ }
    this.el = document.createElement('div'); this.el.id = 'bonus'; const tl = document.getElementById('topLeft'); if (tl) tl.append(this.el);
    const css = document.createElement('style'); css.textContent = '#bonus{display:none;font-size:12.5px;line-height:1.75;background:rgba(10,14,18,.6);padding:4px 11px;border-left:3px solid #ffd36a;color:#dfe4ea}#bonus b{color:#ffd36a;margin-left:7px}#bonus .ok{color:#ffd36a}body.touch #bonus{font-size:10.5px;padding:2px 8px}'; document.head.append(css); this.reset();
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch (e) { /* private mode */ } }
  get alone() { return !this.g.mp; }
  get levelKey() { const k = this.g.settings.diff; return this.alone && LEVELS[k] && LEVELS[k].maps.includes(this.g.map) ? k : 'normal'; }
  get level() { return LEVELS[this.levelKey]; }
  reset() { this.s = { t: 0, heads: 0, far: 0, near: 0, pistol: 0, nade: 0, strike: 0, clean: 0, cleanBest: 0, burst: 0, tanks: 0, top: 0, guns: new Set() }; this.goals = []; this.fresh = []; this.on = false; this.hp = 100; this.showT = 0; this.line(''); this.g.lvDmg = 1; this.blast = null; }
  // a new game starts
  begin() {
    const g = this.g; this.reset(); if (!ALL.includes(g.map) || (g.mp && g.mp.isHost)) return; this.on = true; g.lvDmg = this.level.dmg;
    const r = this.rec(); r.plays = (r.plays || 0) + 1; this.save();
    if (this.alone) { const P = GOALS.filter(q => q[4].includes(g.map)); while (this.goals.length < 3 && P.length) { const [id, n, txt, get] = P.splice((Math.random() * P.length) | 0, 1)[0]; this.goals.push({ id, n, txt, get, at: 0, done: false }); } }
    this.first = 9;
  }
  rec(map = this.g.map) { return this.d.rec[map] || (this.d.rec[map] = {}); }
  // everybody the player takes out comes through here
  kill(en, by) {
    if (!this.on) return; const g = this.g, p = g.player, s = this.s, d = en.pos.distanceTo(p.pos), w = by === 'tank' ? 'tank' : this.blast ? this.blast.k : p.inVehicle ? 'tank' : p.weapon; s.guns.add(w); s.clean++; s.cleanBest = Math.max(s.cleanBest, s.clean);
    if (this.blast) { this.blast.n++; if (this.blast.k === 'nade') s.nade = Math.max(s.nade, this.blast.n); if (this.blast.k === 'strike') { s.strike = Math.max(s.strike, this.blast.n); if (this.blast.n >= 10) this.give('strike'); } }
    else { if (d >= 60) s.far++; if (d >= 120) this.give('eagle'); if (d <= 10) s.near++; if (w === 'magnum') s.pistol++; }
    this.give('first'); if (p.heads >= 20) this.give('head'); if (g.streak >= 25) this.give('wave');
  }
  tank() { if (!this.on) return; if (++this.s.tanks >= 3) this.give('tank'); }
  give(id) {
    if (this.d.medals[id] || !NAME[id] || (this.g.mp && this.g.mp.isHost)) return; this.d.medals[id] = Date.now(); this.save(); this.fresh.push(id);
    if (this.g.state === 'play') { this.g.hud.toast(`훈장 획득 · ${NAME[id][1]} — ${NAME[id][2]}`); sfx.objective(); }
  }
  // ten times a second is plenty
  update(dt) {
    if (!this.on) return; const g = this.g, p = g.player, s = this.s; if (!(g.intro && g.intro.active) && p.alive && !(g.film && g.film.on)) s.t += dt; if ((this.tick = (this.tick || 0) - dt) > 0) return; this.tick = 0.1;
    if (p.hp < this.hp - 0.5) s.clean = 0; this.hp = p.hp; s.heads = p.heads; if (g.strike) s.burst = Math.max(s.burst, g.strike.best); if (p.zip && p.zip.k === 1 && p.zip.t > 0.4) this.give('zip');
    if (g.mission.br && s.t > 20 && p.alive && !g.mission.tm && g.mission.alive() <= 10) s.top = 1;
    if (this.first > 0 && !(g.intro && g.intro.active) && !(g.film && g.film.on)) { if (this.first === 9 && this.goals.length) { this.line(this.goals.map(q => `<div>${q.txt}</div>`).join('')); this.showT = 9; } this.first = 0; }
    for (const q of this.goals) { const n = Math.min(q.n, q.get(s)); if (n === q.at || q.done) { q.at = n; continue; } q.at = n; if (n >= q.n) { q.done = true; this.reward(q); } else if (q.n < 60 || n % 60 === 0) { this.line(`${q.txt}<b>${n} / ${q.n}</b>`); this.showT = 3.5; } }
    if (this.showT > 0 && (this.showT -= 0.1) <= 0) this.line('');
  }
  line(h) { if (h === this.was) return; this.was = h; this.el.innerHTML = h; this.el.style.display = h ? 'block' : 'none'; }
  reward(q) {
    const g = this.g, p = g.player; let r = ''; if (g.map === 7) { if (p.wdef && p.weapon !== 'rpg') { p.reserve = Math.min(p.wdef.maxRes || 240, p.reserve + 30); r = '탄약 +30'; } } else { const k = this.goals.filter(o => o.done).length % 3; if (k === 1) { p.grenades = Math.min(6, p.grenades + 2); r = '수류탄 +2'; } else if (k === 2) { p.shields = 3; r = '방패 3개'; } else { p.hp = 100; r = '체력 가득'; } }
    this.line(`<span class="ok">보너스 목표 완료</span><b>${q.txt}</b>`); this.showT = 5; g.hud.toast(`보너스 목표 완료! ${r ? r + ' · ' : ''}점수 +${BONUS}`); sfx.objective(); if (this.goals.length === 3 && this.goals.every(o => o.done)) this.give('goals');
  }
  // the game is over: rank, record and medals for the last screen
  finish(win) {
    const g = this.g, p = g.player, st = g.strike, s = this.s, M = g.mission, acc = p.shots ? p.hits / p.shots : 0, lv = this.level, done = this.goals.filter(q => q.done).length * BONUS; if (!this.on) return null; this.on = false; this.line('');
    let score, rank, place = 0; if (M.br) { place = win ? 1 : M.rank || 2; score = p.kills * 200 + p.heads * 50 + Math.max(0, 60 - place) * 60 + s.t * 4 + (win ? 5000 : 0); rank = win ? 'S' : place <= 5 ? 'A' : place <= 15 ? 'B' : 'C'; }
    else { score = p.kills * 100 + p.heads * 50 + acc * 1500 + (win ? 3000 : 0) + (st ? st.best * 150 - st.deaths * 400 : 0); rank = win && score >= 14000 ? 'S' : score >= 9500 ? 'A' : score >= 5500 ? 'B' : 'C'; }
    score = Math.max(0, Math.round((score + done) * lv.score)); const r = this.rec(), was = r.best || 0, record = score > was, rk = 'SABC'; if (record) r.best = score; if (!r.rank || rk.indexOf(rank) < rk.indexOf(r.rank)) r.rank = rank; r.kills = Math.max(r.kills || 0, p.kills); if (place) r.place = Math.min(r.place || 99, place);
    if (win) { r.wins = (r.wins || 0) + 1; r.time = Math.min(r.time || 1e9, Math.round(g.elapsed)); this.give({ 4: 'seoul', 5: 'camp', 6: 'incheon' }[g.map] || (M.tm ? 'team' : 'solo')); if (!M.br && st && !st.deaths) this.give('iron'); if (this.alone && lv.dmg > 1) this.give('vet'); if (this.alone && lv.dmg > 1.5) this.give('legend'); }
    this.save(); return { score, rank, record: record && was > 0, best: r.best, place, goals: this.goals, fresh: this.fresh.map(id => NAME[id]), level: lv };
  }
}
