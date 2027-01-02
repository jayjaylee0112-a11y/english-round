// The menu over the live scene: names, lines and facts of the missions, tabs, difficulty, records, feedback, music, and the pause and result screens.
// The page itself (what stands where) is in index.html, the moving picture behind it in menu3d.js.
import { notesHtml, bindNotes, noteCount, PAGES } from './notes.js';
import { MEDALS, LEVELS } from './feats.js';
import { song, initAudio, setVolume } from './audio.js';

const $ = id => document.getElementById(id), k = (a, b) => `<kbd class="kK">${a}</kbd><kbd class="kM">${b}</kbd>`;
export const ORDER = [5, 4, 6, 7];
// time and stars are measured with qa/play.py (map 7: a scripted player too), five games each: Camp Page about 1 death, Seoul 4 to 5, Incheon 4, and nobody has won map 7 yet
export const INFO = {
  5: { mode: 'origin', ch: 'CHAPTER 0', no: '0장', ko: '캠프 페이지 탈출', en: 'ESCAPE FROM CAMP PAGE', place: '강원도 양구', time: '8~10분', stars: 2, brief: '밤사이 북한군이 내려왔다. 분대원 다섯 명과 사격선을 지키고, 헬기가 오면 탈출하라.',
    lines: [['Hold the line until the helicopter comes.', '헬기가 올 때까지 이 선을 지켜라.'], ['The first night, we lost everything but each other.', '첫날 밤, 우리는 서로 말고는 모든 것을 잃었다.'], ['Nobody gets left behind. Nobody.', '아무도 두고 가지 않는다. 아무도.'], ['Snow covered the runway. We stayed.', '눈이 활주로를 덮었다. 우리는 남았다.']],
    plan: [['사격선 지키기', '분대원 5명과 함께 북한군 약 100명의 돌격을 막아요.'], ['헬기장까지 후퇴', '방어선이 무너지면 물러나요. 적이 30명씩 계속 오고, 가끔 60명이 한꺼번에 와요.'], ['마지막 헬기', `헬기가 오면 옆에서 ${k('Z', '행동')} 로 타요. 250 m를 벗어나면 성공!`]],
    tips: [`총알이 많이 날아오면 ${k('V', '방패')} 로 방패를 세우고 ${k('C', '앉기')} 로 앉아요.`, `${k('Q', '인서트')} 로 세라믹 인서트를 조끼에 끼워요. 하늘색 칸이 총알을 먼저 막아요.`, '빨간 드럼통을 쏘면 터져서 여러 명을 한 번에 막아요.', `14명을 쓰러뜨리면 ${k('Y', '공중')} 로 공중 지원을 불러요.`],
    win: ['We are still here. We held the line.', '우리는 살아남았다. 끝까지 지켜 냈다.'] },
  4: { mode: 'origin', ch: 'CHAPTER 1-1', no: '1-1장', ko: '서울 탈환', en: 'TAKE BACK SEOUL', place: '서울 용산 → 시청', time: '15~18분', stars: 4, brief: 'C-17에서 뛰어내려 용산에 내린다. 남산을 지나 서울광장까지, 빼앗긴 도시를 되찾아라.',
    lines: [['We are going home. We are taking Seoul back.', '집으로 간다. 서울을 되찾는다.'], ['This street used to be full of people.', '이 거리는 사람들로 가득했다.'], ['The tower is still standing. So are we.', '탑은 아직 서 있다. 우리도 그렇다.'], ['Turn the lights of the city back on.', '이 도시의 불을 다시 켜자.']],
    plan: [['밤하늘 강하', `C-17에서 뛰어내려요. 낙하산은 250 m에서 저절로 펴져요.`], ['박물관 방어', '착지하면 북한군 약 100명이 한 번에 밀려와요.'], ['남산으로', '용산을 지나 케이블카를 타고 올라가요. 승강장 옥상의 저격수를 잡고 첫 번째 코어를 부숴요.'], ['아파트', '케이블카로 세종대로에 내려, 아파트를 1층부터 옥상까지 올라가 저격수를 잡아요.'], ['서울광장', '정전된 시청역을 지하 5층까지 손전등만 켜고 지나가요. 출구가 무너지면 하수도를 기어서 나가 두 번째 코어를 부숴요!']],
    tips: [`바닥의 노란 화살표가 길이에요.`, `${k('Q', '인서트')} 로 세라믹 인서트를 조끼에 끼워요. 하늘색 칸이 총알을 먼저 막아요.`, `눈보라가 오면 ${k('/', '야투경')} 로 야간투시경을 써요.`, `전차가 노리면 엄폐하고, RPG 3발이면 부서져요.`, '길가의 빨간 드럼통을 쏘면 크게 터져요. 체크포인트를 지나면 앞쪽에 주황색 낙하산으로 보급품이 떨어져요.'],
    win: ['The lights of Seoul are on again.', '서울의 불이 다시 켜졌다.'] },
  6: { mode: 'origin', ch: 'CHAPTER 1-2', no: '1-2장', ko: '인천 탈환', en: 'THE INCHEON LANDING', place: '영종도 · 인천국제공항', time: '12~14분', stars: 4, brief: '항공모함에서 출발해 마시안 해변에 상륙한다. 공항을 되찾아 사람들에게 돌아갈 길을 열어라.',
    lines: [['The sea is cold. The beach is waiting.', '바다는 차갑고, 해변은 기다린다.'], ['One airport. One morning. One chance.', '공항 하나. 아침 하나. 기회도 한 번.'], ['They were waiting for a plane that never came.', '그들은 오지 않는 비행기를 기다리고 있었다.'], ['We came back for them.', '우리는 그들을 위해 돌아왔다.']],
    plan: [['갑판에서 출발', '상륙정을 타면 마시안 해변, 헬기를 타면 공항고속도로로 가요. KF-16 전투기도 탈 수 있어요.'], ['보호막 끄기', '레이더 기지나 톨게이트를 먼저 점령해야 터미널의 보호막이 풀려요.'], ['제1여객터미널', '코어를 부수고 60초 동안 지키면 승리!']],
    tips: ['해변에서는 멈추지 말고 엄폐물 사이로 뛰어요.', `${k('Q', '인서트')} 로 세라믹 인서트를 조끼에 끼워요. 하늘색 칸이 총알을 먼저 막아요.`, `눈보라가 오면 ${k('/', '야투경')} 로 야간투시경을 써요.`, `톨게이트에서는 적 전차에 ${k('Z', '행동')} 로 올라타 빼앗을 수 있어요.`, `14명을 쓰러뜨리면 ${k('Y', '공중')} 로 공중 지원을 불러요.`, '빨간 드럼통을 쏘면 크게 터져요. 체크포인트를 지나면 앞쪽에 보급품이 떨어져요.'],
    win: ['The flag is back over the airport.', '공항에 태극기가 다시 올랐다.'] },
  7: { mode: 'clash', ch: 'CLASH', no: '맵 1', card: '디에이치 자이 개포', ko: '전갈부대: 훈련', en: 'THE TRAINING GROUND', place: '디에이치 자이 개포', time: '2~9분', stars: 5, brief: '전쟁 전, 한국을 본떠 만든 비밀 훈련장. 60명이 뛰어내리고 한 명만 남는다.',
    lines: [['Sixty jump. One walks home.', '60명이 뛰어내리고, 한 명만 걸어서 돌아간다.'], ['Before the war, there was a training ground.', '전쟁이 시작되기 전, 훈련장이 있었다.'], ['Learn the streets. Trust no window.', '거리를 외워라. 어떤 창문도 믿지 마라.'], ['It was only practice. Until it wasn’t.', '그저 연습이었다. 그날이 오기 전까지는.']],
    plan: [['원하는 곳에 낙하', `헬기가 맵을 가로질러 날아요. ${k('Space', '낙하!')} 로 뛰어내리면 낙하산은 저절로 펴져요. 옥상에 내려도 돼요. 가진 건 권총 한 자루!`], ['무기와 물약 찾기', `건물 1층과 열린 층에 있어요. ${k('U', '브로멜라인')} 치유 · ${k('I', '베타알라닌')} 신속 · ${k('O', '루테인 +')} 적이 빛나 보여요.`], ['자기장 안으로', `지도<span class="kK">(<kbd>N</kbd>)</span>의 하얀 원 안으로 들어가요. 밖에서는 체력이 줄어요.`], ['마지막 한 명', '개인전은 마지막 한 명, 팀전은 마지막 한 팀이 이겨요. 빈자리는 봇이 채워요.']],
    tips: ['가장 좋은 총은 THE H 단지에 많아요.', `건물에서 세라믹 인서트를 찾아 ${k('Q', '인서트')} 로 끼워요. 총을 많이 들면 느려져요.`, `낮은 건물은 사다리, 높은 동은 엘리베이터나 짚라인. 전차와 험비는 ${k('Z', '행동')} 로 타요.`, '총을 쏘면 소리를 듣고 상대가 몰려와요.', '<b style="color:#4db2ff">파란 화살표</b>는 우리 편, <b style="color:#ff6a55">빨간 표시</b>는 적이에요.', '보급 상자, 주황색 점프대, 지도의 "?"(809동)도 찾아보세요.'],
    win: ['You are the last one standing.', '마지막까지 서 있는 사람은 너다.'] },
};
// the two games. A card without a number is a mission that is still to come
export const MODES = {
  clash: { en: 'CLASH', ko: '클래시', cards: [7, ['맵 2', '미정'], ['맵 3', '미정']] },
  origin: { en: 'ORIGIN', ko: '오리진', cards: [5, 4, 6, ['2장', '평양 침투']] },
};
const LOST = { story: ['Get up. They still need you.', '일어나. 아직 네가 필요해.'], br: ['You fell. The training goes on.', '쓰러졌다. 훈련은 계속된다.'], base: ['The base is gone. We will come back.', '기지를 잃었다. 우리는 다시 온다.'] };
const stars = n => `<span class="stars">${'★'.repeat(n)}<i>${'★'.repeat(5 - n)}</i></span>`, clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
export const medalHtml = (m, got) => `<div class="medal${got ? ' got' : ''}">${svg(m[3])}<b>${m[1]}</b><span>${m[2]}</span></div>`;
const goalHtml = L => L.length ? `<div class="hh">보너스 목표</div><div class="bon">${L.map(q => `<div class="${q.done ? 'ok' : ''}">${q.txt}<em>${q.done ? '완료' : q.n > 1 ? `${q.at} / ${q.n}` : ''}</em></div>`).join('')}</div>` : '';

export function setupMenu(game, { settings, save, soloMode, version, test }) {
  const map = game.map, I = INFO[map], F = game.feats, body = document.body; let tab = '', li = 0, lt = 0;
  const mode = I ? I.mode : 'origin'; body.dataset.map = map; body.dataset.mode = mode; const put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } }, had = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }; if (I && !test) { put('egMap', map); put('egMap_' + mode, map); } $('ver').textContent = version;
  // ---------- names, lines, facts ----------
  if (I) { for (const e of document.querySelectorAll('.mapName')) e.textContent = I.ko; $('mCh').textContent = I.ch; $('mEn').textContent = I.en; $('mBrief').textContent = I.brief; }
  else { const n = { 1: '연천 147고지', 2: '지옥의 참호전 · 351고지', 3: '야간 강하' }[map] || ''; for (const e of document.querySelectorAll('.mapName')) e.textContent = n; $('mCh').textContent = 'ENGLISH-GROUND'; $('mBrief').textContent = '처음에 만든 맵이에요. 멀티플레이와 기록은 아래의 네 작전에서 돼요.'; $('btnMp').style.display = 'none'; $('diff').style.display = 'none'; }
  const line = $('mLine'); const say = () => { if (!I) return; const [en, ko] = I.lines[li++ % I.lines.length]; line.children[0].textContent = en; line.children[1].textContent = ko; line.classList.remove('on'); void line.offsetWidth; line.classList.add('on'); };
  const facts = () => { if (!I) return; const r = F.d.rec[map] || {}; $('mFacts').innerHTML = `<span><b>장소</b>${I.place}</span><span><b>시간</b>${I.time}</span><span><b>난이도</b>${stars(I.stars)}</span>${r.best ? `<span><b>최고</b>${r.rank || ''} ${r.best.toLocaleString()}점</span>` : ''}`; };
  const cards = () => { const box = $('mapPick'), L = MODES[mode].cards; box.style.gridTemplateColumns = innerWidth > 760 ? `repeat(${Math.max(4, L.length)}, minmax(0, 1fr))` : ''; box.innerHTML = L.map(m => { if (Array.isArray(m)) return `<div class="lock"><span class="tx"><span class="no">${m[0]}</span><span class="ti">${m[1]}</span><span class="me"><span>${m[1] === '미정' ? '준비 중' : '예정'}</span></span></span></div>`;
      const q = INFO[m], r = F.d.rec[m] || {}; return `<a href="?map=${m}" class="${m === map ? 'on' : ''}"><i style="background-image:url(assets/menu${m}.jpg)"></i>${r.rank ? `<span class="rk">${r.rank}</span>` : ''}<span class="tx"><span class="no">${q.no}</span><span class="ti">${q.card || q.ko}</span><span class="me"><span>${q.time}</span>${stars(q.stars)}</span></span></a>`; }).join(''); };
  $('mapPick').addEventListener('click', e => { const a = e.target.closest('a'); if (!a) return; e.preventDefault(); if (!a.classList.contains('on')) toMap(+a.getAttribute('href').slice(-1)); });
  // ---------- CLASH or ORIGIN ----------
  const toMap = m => { const u = new URLSearchParams(location.search); u.set('map', m); u.delete('join'); body.classList.add('leaving'); location.search = u.toString(); };
  const home = on => body.classList.toggle('home', on);
  const pick = key => { if (key === mode && I) { home(false); return; } const o = +had('egMap_' + key); toMap(MODES[key].cards.includes(o) ? o : MODES[key].cards[0]); };
  for (const b of document.querySelectorAll('#mModes button, #home button')) { b.onclick = () => pick(b.dataset.mode); b.classList.toggle('on', b.dataset.mode === mode); } $('mHome').onclick = () => { open('', false); home(true); };
  if (!test && !/[?&](map|join)=/.test(location.search)) home(true);
  addEventListener('pageshow', () => body.classList.remove('leaving'));
  // ---------- alone: difficulty, and on map 7 everybody for himself or two teams ----------
  const diff = () => { const d = $('diff'); d.innerHTML = Object.entries(LEVELS).filter(([, v]) => v.maps.includes(map)).map(([key, v]) => `<button type="button" data-k="${key}" class="${key === F.levelKey ? 'on' : ''}" title="${v.en}">${v.ko}</button>`).join('') + `<p>${F.level.txt} (혼자 할 때)</p>`; for (const b of d.querySelectorAll('button')) b.onclick = () => { settings.diff = b.dataset.k; save(); diff(); }; };
  if (map === 7) { const d = $('soloMode'); d.style.display = ''; const mark = () => { d.innerHTML = [['solo', '개인전'], ['team', '팀전 (30 대 30)']].map(([key, t]) => `<button type="button" data-k="${key}" class="${key === soloMode() ? 'on' : ''}">${t}</button>`).join(''); for (const b of d.children) b.onclick = () => { try { localStorage.setItem('duty7mode', b.dataset.k); } catch (e) { /* private mode */ } mark(); if (game.state === 'menu') { if (game.menu3) game.menu3.end(); game.resetLevel(); if (game.menu3) game.menu3.begin(); } }; }; mark(); }
  // ---------- the panel ----------
  const P = $('mPanel'), open = (key, on = true) => { tab = on ? key : ''; P.classList.toggle('on', on); for (const b of document.querySelectorAll('#mNav button, .pTabs button[data-p]')) b.classList.toggle('on', on && b.dataset.p === key); if (!on) return; for (const s of P.querySelectorAll('.pBody > section')) s.classList.toggle('on', s.id === 'p-' + key); P.querySelector('.pBody').scrollTop = 0; if (key === 'rec') records(); if (key === 'fb') talk(); };
  for (const b of document.querySelectorAll('#mNav button, .pTabs button[data-p]')) b.onclick = () => open(b.dataset.p, !(b.parentNode.id === 'mNav' && tab === b.dataset.p)); $('pClose').onclick = () => open('', false);
  addEventListener('keydown', e => { if (e.code === 'Escape' && tab && game.state === 'menu') open('', false); });
  if (I) $('p-plan').innerHTML = `<div class="hh">${I.en}</div><ol class="plan">${I.plan.map(([a, b]) => `<li><b>${a}</b>${b}</li>`).join('')}</ol><div class="tips">${I.tips.map(t => `<p>${t}</p>`).join('')}</div>`;
  for (const [c, L] of [['m456', [4, 5, 6]], ['m7', [7]], ['m46', [4, 6]]]) if (!L.includes(map)) for (const e of document.querySelectorAll('#p-keys .' + c)) e.style.display = 'none';
  // the settings stand in the menu and, while the game is paused, in the pause screen
  const setHome = $('p-set'), box = $('setBox');
  function records() {
    const got = MEDALS.filter(m => F.d.medals[m[0]]).length; $('p-rec').innerHTML = ORDER.map(m => { const r = F.d.rec[m] || {}, q = INFO[m]; return `${m === 5 || m === 7 ? `<div class="hh">${MODES[q.mode].en}</div>` : ''}<div class="rec"><div class="r${r.rank ? '' : ' no'}">${r.rank || '–'}</div><b>${q.ko}</b><span class="v">${r.best ? r.best.toLocaleString() + '점' : '아직 없음'}</span><span>${[r.wins ? r.wins + '번 성공' : '', r.place ? `최고 ${r.place}위` : ''].filter(Boolean).join(' · ') || q.place}</span><span class="v" style="font-weight:600;color:#aeb3b9">${r.time ? '가장 빠른 성공 ' + clock(r.time) : ''}</span></div>`; }).join('') +
      `<div class="hh">훈장<em>${got} / ${MEDALS.length}</em></div><div class="medals">${MEDALS.map(m => medalHtml(m, F.d.medals[m[0]])).join('')}</div>${notesHtml()}<p class="note">기록과 훈장은 이 컴퓨터의 이 브라우저에만 저장돼요.</p>`; bindNotes($('p-rec'));
  }
  // ---------- what do you think? (copied to the clipboard, nothing is sent) ----------
  const A = { fun: '', hard: '', lag: '' };
  function talk() {
    const q = (key, t, L) => `<label>${t}</label><div class="seg" data-q="${key}">${L.map(v => `<button type="button" class="${A[key] === v ? 'on' : ''}">${v}</button>`).join('')}</div>`, el = $('p-fb'), old = el.querySelector('textarea');
    el.innerHTML = `<div class="hh">친구들의 의견</div><p class="note" style="margin-top:0">해 보고 느낀 점을 골라 주세요. "복사하기"를 누르면 글이 복사돼요. 카톡 같은 곳에 붙여 넣어 만든 사람에게 보내 주세요. 저절로 보내지는 것은 없어요.</p>` + q('fun', '재미있었나요?', ['★1', '★2', '★3', '★4', '★5']) + q('hard', '난이도는?', ['너무 쉬움', '쉬움', '딱 좋음', '어려움', '너무 어려움']) + q('lag', '렉(끊김)이 있었나요?', ['없음', '가끔', '자주']) + `<label>고치면 좋을 점이나 이상했던 곳</label><textarea id="fbText" maxlength="1500" placeholder="예: 남산에서 길을 잃었어요"></textarea><div class="go"><button type="button" class="btn small" id="fbCopy">복사하기</button><span class="note" id="fbMsg" style="margin:0"></span></div>`;
    if (old) $('fbText').value = old.value; for (const s of el.querySelectorAll('[data-q]')) for (const b of s.children) b.onclick = () => { A[s.dataset.q] = b.textContent; for (const o of s.children) o.classList.toggle('on', o === b); };
    $('fbCopy').onclick = async () => { const H = game.hud, L = game.last, t = [`[english-ground ${version}] ${I ? I.ko : 'map ' + map}`, `재미 ${A.fun || '-'} · 난이도 ${A.hard || '-'} · 렉 ${A.lag || '-'}`, `의견: ${$('fbText').value.trim() || '-'}`, L ? `마지막 판: ${L.title} · 등급 ${L.rank} · ${L.score}점 · ${clock(L.time)} · ${L.level}` : '마지막 판: 없음', `평균 FPS ${H.fpsCnt ? Math.round(H.fpsSum / H.fpsCnt) : '-'} · 품질 ${settings.quality} · 화면 ${innerWidth}x${innerHeight}`, `기기 ${/CrOS/.test(navigator.userAgent) ? 'Chromebook' : /iPhone|iPad/.test(navigator.userAgent) ? 'iPhone/iPad' : /Android/.test(navigator.userAgent) ? 'Android' : /Mac/.test(navigator.userAgent) ? 'Mac' : 'Windows/기타'}`].join('\n');
      let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch (e) { const a = document.createElement('textarea'); a.value = t; body.append(a); a.select(); try { ok = document.execCommand('copy'); } catch (e2) { /* old browser */ } a.remove(); } $('fbMsg').textContent = ok ? '복사했어요! 이제 붙여 넣으세요.' : '복사가 안 돼요. 글을 직접 적어 주세요.'; game.fbText = t; };
  }
  // ---------- music: one song for the menu and the rooms, after the first click ----------
  const T = song('menu_song'); let mute = had('menuMute') === '1', woke = false, mt = null;
  const mTxt = () => { for (const e of document.querySelectorAll('.mMusic')) e.textContent = mute ? '♪ 음악 꺼짐' : '♪ 음악 켜짐'; }, quiet = fast => { clearInterval(mt); mt = null; T.stop(fast); }; game.song = T;
  const loud = () => { if (mute || mt || test) return; const f = () => { if (game.state !== 'menu') { quiet(true); return; } if (document.hidden) T.stop(); else T.play(); }; mt = setInterval(f, 400); f(); };
  const music = () => { mute = !mute; put('menuMute', mute ? '1' : '0'); mTxt(); initAudio(); setVolume(settings.volume); mute ? quiet() : loud(); }; $('mMusic').classList.add('mMusic'); $('mMusic').onclick = music; mTxt();
  addEventListener('pointerup', e => { if (game.state !== 'menu' || (e.target && e.target.closest && e.target.closest('#btnStart, #lbStart, .mMusic'))) return; if (!woke) { woke = true; initAudio(); setVolume(settings.volume); } loud(); });
  $('mFull').onclick = () => { const d = document.documentElement; try { document.fullscreenElement ? document.exitFullscreen() : d.requestFullscreen && d.requestFullscreen({ navigationUI: 'hide' }); } catch (e) { /* iPhone */ } }; if (!document.documentElement.requestFullscreen) $('mFull').style.display = 'none';
  // ---------- the chapter card: black, the name of the mission, then the war ----------
  const C = $('chapter'); let ct = null;
  function card(then) {
    if (!I || test) { then(); return; } quiet(); C.children[0].textContent = I.mode === 'clash' ? 'CLASH · 클래시' : 'ORIGIN · ' + I.ch; C.children[1].textContent = I.ko; C.children[2].textContent = I.en.charAt(0) + I.en.slice(1).toLowerCase(); C.children[2].textContent = I.lines[0][0]; C.classList.add('on');
    const go = () => { if (!ct) return; clearTimeout(ct); ct = null; C.onclick = null; then(); setTimeout(() => C.classList.remove('on'), 120); }; ct = setTimeout(go, 1900); C.onclick = go;
  }
  const U = {
    card, music, mTxt, get busy() { return !!ct; },
    show() { open('', false); facts(); cards(); diff(); li = 0; say(); clearInterval(lt); lt = setInterval(() => { if (game.state === 'menu' && !document.hidden) say(); }, 7500); loud(); $('menu').classList.remove('hidden'); body.classList.remove('stopped'); },
    hide() { quiet(true); clearInterval(lt); $('menu').classList.add('hidden'); }, open,
    pause(on) { if (on) { $('pauseSet').append(box); $('pauseBonus').innerHTML = goalHtml(F.goals); $('btnQuit').textContent = game.mp ? '방 나가기' : '메인 메뉴'; $('btnRestart').style.display = game.mp ? 'none' : ''; } else setHome.append(box); $('pause').classList.toggle('hidden', !on); body.classList.toggle('stopped', on); },
    // R: what feats.finish() found out (nothing for the host of a room)
    result(win, title, R) {
      const p = game.player, E = $('end'), acc = p.shots ? Math.round(p.hits / p.shots * 100) : 0, br = game.mission.br, st = game.strike, more = !win && !br && !game.mp && !game.mission.done, cell = (a, b, c = '') => `<div class="${c}"><span>${a}</span><b>${b}</b></div>`;
      $('endTitle').textContent = title; $('endTitle').className = win ? 'win' : 'lose'; const L = win ? I && I.win : br ? LOST.br : game.mission.done ? LOST.base : LOST.story; $('endLine').innerHTML = L ? `${L[0]}<br><span style="font:500 14px/1.6 'Noto Sans KR',system-ui;color:#aeb3b9">${L[1]}</span>` : '';
      body.classList.add('stopped'); /* fallen, but the game goes on from the checkpoint: no rank yet */ const rk = $('rank'); rk.style.display = R && !more ? '' : 'none'; if (R) { rk.className = R.rank; rk.textContent = R.rank; rk.style.animation = 'none'; void rk.offsetWidth; rk.style.animation = ''; }
      $('endStats').innerHTML = (R && !more ? cell('점수', R.score.toLocaleString()) + cell(R.record ? '신기록!' : '최고 기록', R.best.toLocaleString(), R.record ? 'new' : '') : '') + cell('쓰러뜨린 적', p.kills) + cell('헤드샷', p.heads) + cell('명중률', acc + '%') + cell(br ? '살아남은 시간' : '시간', clock(br && R ? F.s.t : game.elapsed)) + (br || !st ? '' : cell('최고 연속 킬', st.best)) + (R && !game.mp ? cell('난이도', R.level.ko) : '') + (game.notes ? cell('전우의 수첩', `${noteCount()}/${PAGES.length}`) : '');
      $('endMore').innerHTML = R ? `<div>${goalHtml(R.goals)}</div><div>${R.fresh.length ? `<div class="hh">새 훈장</div><div class="medals">${R.fresh.map(m => medalHtml(m, true)).join('')}</div>` : ''}</div>` : '';
      if (R) game.last = { title, rank: R.rank, score: R.score, time: game.elapsed, level: R.level.ko }; $('btnRetry').style.display = game.mp ? 'none' : ''; $('btnRetry').classList.toggle('ghost', !$('btnCheckpoint').classList.contains('hidden')); $('btnTell').style.display = game.mp ? 'none' : ''; E.scrollTop = 0; E.classList.remove('hidden');
    },
  };
  U.show(); $('menu').classList.add('hidden'); return U;
}
