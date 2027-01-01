// Multiplayer lobby: make a room (host = spectator) or join with a 4-digit code, see who's in, pick squads, start.
import { makeNet, createRoom, joinRoom, MAX_PLAYERS, cleanName } from './net.js';
import { INFO, MODES } from './menu.js';

// The room lies over the living scene of the menu, in the same style. Lines about waiting for each other come and go.
const TOGETHER = [['Nobody goes home alone.', '아무도 혼자 돌아가지 않는다.'], ['Say your name. We will remember it.', '이름을 말해 줘. 우리가 기억할게.'], ['We wait for the last one of us.', '마지막 한 사람까지 기다린다.']];
const LINES = {
  4: [['Gangwon fell. Incheon fell. Then Seoul.', '강원도가, 인천이, 그리고 서울이 무너졌다.'], ['One plan is left. It needs every one of us.', '남은 작전은 하나. 우리 모두가 필요하다.']],
  5: [['It began during training in Gangwon.', '강원도 특수훈련 중, 모든 것이 시작됐다.'], ['Stay close. The night is long.', '서로 곁에 있어라. 밤은 길다.']],
  6: [['Beyond the fog, people are still waiting.', '안개 너머에 아직 기다리는 사람들이 있다.'], ['We land together. We come back together.', '함께 상륙하고, 함께 돌아온다.']],
  7: [['Today we are friends. In the air, we are rivals.', '지금은 친구. 뛰어내리는 순간, 상대다.'], ['Sixty jump. One walks home.', '60명이 뛰어내리고, 한 명만 걸어서 돌아간다.']],
};
const css = `
#lobby{position:fixed;inset:0;z-index:30;overflow-y:auto;box-sizing:border-box;padding:max(16px,2.6vh) clamp(18px,4vw,64px) max(20px,4vh);color:#f2efe8;word-break:keep-all;animation:artIn .6s ease both}
#lobby.hidden{display:none} body.inLobby #menu .in,body.inLobby #mPanel,body.inLobby #home{visibility:hidden!important}
#lobby .lbHead{display:flex;align-items:center;gap:10px} #lobby .lbHead .mLogo{margin-right:auto}
#lobby h1{font-size:clamp(28px,4.6vw,62px);margin-top:clamp(10px,4vh,44px)} #lbStory{margin-top:16px} #lbStory.on>div{animation-duration:6.5s}
#lbWrap{margin-top:16px;max-width:560px}
#lobby .lc{box-sizing:border-box;background:rgba(8,11,16,.58);border:1px solid rgba(255,255,255,.13);border-top:3px solid var(--acc);padding:18px 22px}
@media (max-height:620px){#lobby h1{font-size:26px;margin-top:8px} #lobby .mEn{display:none} #lbStory{margin-top:8px;min-height:42px} #lbWrap{margin-top:8px}}
@keyframes tagIn{from{opacity:0;transform:translateY(10px)}}
#lobby .tag{display:inline-flex;align-items:center;gap:6px;margin:3px;padding:5px 12px 5px 9px;border-radius:14px 6px 6px 14px;background:linear-gradient(#c9ccd1,#8d939b);color:#1b1d21;font:800 13px ui-monospace,monospace;box-shadow:inset 0 1px 0 #fff8,0 2px 4px #0008}
#lobby .tag::before{content:"";width:6px;height:6px;border-radius:50%;background:#2a2d33}
#lobby .tag small{font-size:16px;padding:0 3px;color:#3a4048!important;font-weight:700;cursor:pointer;margin-left:4px}
#lobby .tag.me{background:linear-gradient(#f3d58a,#b88a2e)}
#lobby .tag.fresh{animation:tagIn .5s ease both}
#lobby .bar{margin:12px -22px -18px;padding:12px 22px;position:sticky;bottom:calc(-1 * max(20px,4vh));background:rgba(8,11,16,.94);z-index:1}
#lobby h2{margin:0 0 4px;font-size:22px} #lobby .muted{color:#9aa8b8;font-size:14px;margin-bottom:16px}
#lobby input::placeholder{color:#7d8894;font-weight:600} #lobby input:focus{outline:2px solid #ffd36a;outline-offset:1px} #lobby button:hover:not(:disabled){filter:brightness(1.14)}
#lobby input{font-family:inherit;font-weight:700;font-size:18px;padding:11px 14px;border-radius:8px;border:1px solid #3a4a5e;background:#0b1118;color:#fff;width:220px}
#lobby .row{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin:12px 0}
#lobby button{font-family:inherit;font-weight:800;font-size:16px;padding:12px 22px;border-radius:4px;border:0;cursor:pointer;background:var(--acc);color:#fff}
#lobby button.blue{background:rgba(255,255,255,.2)} #lobby button.ghost{background:rgba(255,255,255,.12)} #lobby .lbHead button{font-size:12.5px;font-weight:700;padding:9px 13px;background:rgba(10,13,18,.5);border:1px solid rgba(255,255,255,.18)} #lobby button:disabled{opacity:.45;cursor:default}
#lobby .code{font:900 54px/1 ui-monospace,monospace;letter-spacing:10px;color:var(--acc2);margin:6px 0 2px}
#lobby .sq{display:grid;grid-template-columns:1fr;gap:10px;margin-top:12px}
#lobby .sqb{background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:10px 12px;min-height:56px}
#lobby .sqb h4{margin:0 0 8px;font-size:15px} #lobby .pl{display:flex;justify-content:space-between;align-items:center;padding:5px 8px;border-radius:6px;margin:3px 0;background:#18222e;font-weight:700}
#lobby .pl small{color:#8aa0b5;font-weight:600;cursor:pointer} #lobby .err{color:#ff7b6b;font-weight:700;min-height:22px}
`;

export function setupLobby(game, ui) {
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const el = document.createElement('div'); el.id = 'lobby'; el.className = 'hidden'; document.body.appendChild(el);
  let net = null, room = null, role = null, players = {}, myName = '', mode = 'solo';
  const I = INFO[game.map] || INFO[4], M = MODES[I.mode], L = [...(LINES[game.map] || []), ...TOGETHER]; let li = 0, lt = null, known = new Set();
  el.innerHTML = `<div class="lbHead"><div class="mLogo">MULTIPLAYER</div><button type="button" class="mMusic"></button></div><h1><small>${M.en} · ${M.ko}${I.mode === 'origin' ? ' · ' + I.no : ''}</small>${I.ko}</h1><div class="mEn">${I.mode === 'clash' ? I.card : I.en}</div><div class="mLine" id="lbStory"><div class="en"></div><div class="ko"></div></div><div id="lbWrap"></div>`;
  const wrap = el.querySelector('#lbWrap'), story = el.querySelector('#lbStory'); el.querySelector('.mMusic').onclick = ui.music; ui.mTxt();
  const say = ([en, ko]) => { story.children[0].textContent = en; story.children[1].textContent = ko; story.classList.remove('on'); void story.offsetWidth; story.classList.add('on'); clearTimeout(lt); lt = setTimeout(() => say(L[li++ % L.length]), 6500); };
  // somebody new has come into the room: the line speaks about them
  const arrived = ps => { const now = new Set(ps.map(([id]) => id)); for (const [id, p] of ps) if (!known.has(id) && known.size && id !== room.id) say(['One more of us is here.', `${p.n}, 합류했다. 이제 함께다.`]); const old = known; known = now; known.add('room'); return id => !old.has(id); };
  const show = html => { wrap.innerHTML = `<div class="lc">${html}</div>`; if (el.classList.contains('hidden')) { el.classList.remove('hidden'); document.body.classList.add('inLobby'); ui.open('', false); li = 0; say(L[li++]); } };
  const close = () => { el.classList.add('hidden'); document.body.classList.remove('inLobby'); clearTimeout(lt); };
  const q = s => el.querySelector(s), saved = () => { try { return localStorage.getItem('mpName') || ''; } catch (e) { return ''; } };

  function home(err = '') {
    known = new Set(); show(`<h2>함께할 사람들</h2><div class="muted">호스트(지휘관)는 방을 만들고 전투를 지켜봐요. 대원들은 방 번호로 합류해요.</div>
      <div class="row"><input id="lbName" maxlength="12" placeholder="이름" value="${esc(saved())}"></div>
      <div class="row"><button id="lbCreate">방 만들기 (호스트 · 관전)</button></div>
      <div class="row"><input id="lbCode" maxlength="4" inputmode="numeric" placeholder="방 번호 4자리"><button class="blue" id="lbJoin">참가하기</button></div>
      <div class="err" id="lbErr">${err}</div><div class="row"><button class="ghost" id="lbBack">← 메뉴로</button></div>`);
    q('#lbBack').onclick = close;
    const name = () => { const raw = q('#lbName').value.trim(), n = raw && cleanName(raw); if (!n) { q('#lbErr').textContent = '이름을 먼저 써줘'; return null; } try { localStorage.setItem('mpName', n); } catch (e) {} myName = n; return n; };
    q('#lbCode').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) q('#lbJoin').click(); };
    q('#lbCreate').onclick = async () => { const n = name(); if (!n) return; busy(); try { net = net || makeNet(); room = await createRoom(net, n, game.map); role = 'host'; inRoom(); } catch (e) { home('방 만들기 실패: ' + (e.message || e)); } };
    q('#lbJoin').onclick = async () => { const n = name(); if (!n) return; const code = q('#lbCode').value.trim(); if (!/^\d{4}$/.test(code)) { q('#lbErr').textContent = '방 번호는 숫자 4자리'; return; } busy(); try { net = net || makeNet(); room = await joinRoom(net, code, n, game.map); role = 'client'; inRoom(); } catch (e) { if (e.map) { goMap(e.map, code); return; } home((e.message || e) + ''); } };
  }
  // the room plays another map: load that map and join by itself
  function goMap(map, code) { const u = new URLSearchParams(location.search); u.set('map', map); u.set('join', code); location.search = u.toString(); }
  const busy = () => { const e = q('#lbErr'); if (e) e.textContent = '연결 중…'; };

  function inRoom() {
    const B = `rooms/${room.code}`;
    const render = () => {
      const ps = Object.entries(players); const s1 = ps.filter(([, p]) => p.team !== 2), s2 = ps.filter(([, p]) => p.team === 2);
      const fresh = arrived(ps), li = ([id, p]) => `<span class="tag${id === room.id ? ' me' : ''}${fresh(id) ? ' fresh' : ''}">${p.cole ? '★ Cole 대위 · ' : ''}${esc(p.n)}${role === 'host' ? `<small data-cole="${id}" title="Cole 대위로 정하기">★</small><small data-id="${id}" title="분대 바꾸기">⇄</small>` : ''}</span>`;
      if (game.map === 7) { // survival: the host chooses everybody for himself or two teams
        const T = mode === 'team', list = (n, L, c) => `<div class="sqb"><h4 style="color:${c}">${n} — ${L.length}명</h4>${L.map(li).join('')}</div>`;
        show(`<h2>${role === 'host' ? '지휘관 — 관전 & 운영' : '집결지'}</h2><div class="muted">${role === 'host' ? '친구들에게 이 번호를 알려줘' : '방 번호'}</div><div class="code">${room.code}</div>
          <div class="row" id="lbMode" style="margin:6px 0">${[['solo', '개인전', '모두가 적'], ['team', '팀전', '1팀 대 2팀']].map(([k, n, s]) => role === 'host' ? `<button data-m="${k}" style="${mode === k ? 'outline:2px solid var(--acc2)' : 'background:rgba(255,255,255,.12)'}">${n}<br><span style="font-size:12px;font-weight:600">${s}</span></button>` : mode === k ? `<b style="font-size:20px;color:#ffd36a">${n} · ${s}</b>` : '').join('')}</div>
          <div class="muted">${ps.length}명 합류 · ${role === 'host' ? (T ? '이름 옆 ⇄: 팀 바꾸기' : '모두 모이면 시작하세요') + ' · 빈 자리는 봇이 채워요' : '호스트가 시작하기를 기다리는 중…'}</div>
          <div class="sq">${T ? list('1팀', s1, '#9fd2ff') + list('2팀', s2, '#ffc98a') : list('참가자', ps, '#efe9e2')}</div>
          <div class="row bar">${role === 'host' ? `<button id="lbStart" ${ps.length ? '' : 'disabled'}>훈련 시작 ▶</button>` : ''}<button class="ghost" id="lbLeave">나가기</button></div><div class="err" id="lbErr"></div>`);
        el.querySelectorAll('#lbMode button').forEach(b => b.onclick = () => { mode = b.dataset.m; net.set(`${B}/meta`, { md: mode }); render(); });
      } else show(`<h2>${role === 'host' ? '지휘관 — 관전 & 운영' : '집결지'}</h2><div class="muted">${role === 'host' ? '대원들에게 이 번호를 알려줘' : '작전 번호'}</div><div class="code">${room.code}</div>
        <div class="muted">${ps.length}명 합류 · ${role === 'host' ? '★ 를 눌러 Cole 대위를 정하고, 모두 모이면 작전 시작' : '지휘관의 명령을 기다리는 중…'}</div>
        <div class="sq"><div class="sqb"><h4>1분대${game.map === 5 ? '' : game.map === 6 ? ' · 인천' : ' · 서울'} — ${s1.length}/13</h4>${s1.map(li).join('')}</div><div class="sqb"><h4>2분대${game.map === 5 ? '' : game.map === 6 ? ' · 인천' : ' · 서울'} — ${s2.length}/13</h4>${s2.map(li).join('')}<div class="muted" style="margin:6px 0 0">${game.map === 5 ? '캠프 페이지는 두 분대가 함께 탈출해요' : game.map === 6 ? '4명은 헬기 옆에 서면 고속도로로 가요 (ASSAULT 3)' : '서울팀과 인천팀은 방을 따로 만들어요'}</div></div></div>
        <div class="row bar">${role === 'host' ? `<button id="lbStart" ${ps.length ? '' : 'disabled'}>작전 시작 ▶</button>` : ''}<button class="ghost" id="lbLeave">나가기</button></div><div class="err" id="lbErr"></div>`);
      q('#lbLeave').onclick = () => { net.remove(role === 'host' ? B : `${B}/players/${room.id}`).finally(() => location.reload()); };
      if (role === 'host') { q('#lbStart').onclick = () => { net.set(`${B}/state`, 'play').then(() => go()); };
        el.querySelectorAll('small[data-id]').forEach(s => s.onclick = () => { const id = s.dataset.id; net.set(`${B}/players/${id}/team`, players[id].team === 2 ? 1 : 2); });
        el.querySelectorAll('small[data-cole]').forEach(s => s.onclick = () => { const id = s.dataset.cole, on = !players[id].cole; for (const [k, p] of Object.entries(players)) if (p.cole && k !== id) net.set(`${B}/players/${k}/cole`, false); net.set(`${B}/players/${id}/cole`, on); }); }
    };
    net.on(`${B}/players`, ps => { players = ps || {}; if (role === 'client' && !players[room.id] && !started) { home('방에서 나가졌어요'); return; } if (!started) render(); });
    if (role === 'host' && game.map === 7) net.set(`${B}/meta`, { md: mode });
    if (role === 'client' && game.map === 7) net.on(`${B}/meta`, m => { if (m && m.md && !started && m.md !== mode) { mode = m.md; render(); } });
    if (role === 'client') net.on(`${B}/state`, s => { if (s === 'play' && !started) go(); else if (s === null && !started) home('호스트가 방을 닫았어요'); });
    render();
  }
  let started = false;
  function go() { if (started) return; started = true; close(); game.startMP({ net, role, code: room.code, id: room.id, name: myName, mode, team: (players[room.id] || {}).team || 1, cole: !!(players[room.id] || {}).cole }); }
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); }
  const auto = new URLSearchParams(location.search).get('join');
  return { open: () => home(), autoJoin: () => { if (!/^\d{4}$/.test(auto || '')) return; home(); q('#lbCode').value = auto; if (q('#lbName').value) q('#lbJoin').click(); } };
}
