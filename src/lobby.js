// Multiplayer lobby: make a room (host = spectator) or join with a 4-digit code, see who's in, pick squads, start.
import { makeNet, createRoom, joinRoom, MAX_PLAYERS, cleanName } from './net.js';
import { makeLobbyBg } from './lobbybg.js';

const css = `
#lobby{position:fixed;inset:0;display:flex;align-items:flex-start;justify-content:flex-end;background:#05040a;z-index:60;font-family:"Noto Sans KR",system-ui,sans-serif;color:#efe9e2;overflow:hidden}
#lobby.hidden{display:none}
#lbBg{position:absolute;inset:0;z-index:0}
#lbStory{position:absolute;left:4vw;top:7vh;z-index:1;max-width:46vw;pointer-events:none;text-shadow:0 2px 12px #000}
#lbStory .en{font:600 clamp(20px,2.6vw,34px)/1.3 Georgia,"Times New Roman",serif;color:#fff4e6;letter-spacing:.3px}
#lbStory .ko{font:500 clamp(13px,1.3vw,17px)/1.5 "Noto Sans KR",system-ui;color:#d9c9b8;margin-top:8px}
#lbStory.on{animation:lbfade 6.5s ease-in-out both} @keyframes lbfade{0%{opacity:0;transform:translateY(8px)}14%{opacity:1;transform:none}82%{opacity:1}100%{opacity:0}}
#lbWrap{position:relative;z-index:2;margin:4vh 3vw 0 0}
#lbMute{position:absolute;left:18px;bottom:16px;z-index:3;background:rgba(0,0,0,.45)!important;font-size:14px!important;padding:8px 14px!important}
#lobby .lc{width:min(480px,92vw);max-height:88vh;box-sizing:border-box;overflow:auto;background:rgba(12,10,14,.62);backdrop-filter:blur(6px);border:1px solid rgba(255,200,150,.18);border-radius:14px;padding:22px 24px;box-shadow:0 20px 60px rgba(0,0,0,.55)}
#lobby .tag{display:inline-flex;align-items:center;gap:6px;margin:3px;padding:5px 12px 5px 9px;border-radius:14px 6px 6px 14px;background:linear-gradient(#c9ccd1,#8d939b);color:#1b1d21;font:800 13px ui-monospace,monospace;box-shadow:inset 0 1px 0 #fff8,0 2px 4px #0008}
#lobby .tag::before{content:"";width:6px;height:6px;border-radius:50%;background:#2a2d33}
#lobby .tag small{font-size:16px;padding:0 3px;color:#3a4048!important;font-weight:700;cursor:pointer;margin-left:4px}
#lobby .tag.me{background:linear-gradient(#f3d58a,#b88a2e)}
#lobby .bar{position:sticky;bottom:-22px;background:#0c0a0ee0;padding:10px 0;margin:8px 0 0}
#lobby h2{margin:0 0 4px;font-size:28px} #lobby .muted{color:#9aa8b8;font-size:14px;margin-bottom:16px}
#lobby input{font:700 18px inherit;padding:11px 14px;border-radius:8px;border:1px solid #3a4a5e;background:#0b1118;color:#fff;width:220px}
#lobby .row{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin:12px 0}
#lobby button{font:800 16px inherit;padding:12px 22px;border-radius:8px;border:0;cursor:pointer;background:#c0392b;color:#fff}
#lobby button.blue{background:#2b6cb0} #lobby button.ghost{background:#2a3646} #lobby button:disabled{opacity:.45;cursor:default}
#lobby .code{font:900 54px/1 ui-monospace,monospace;letter-spacing:10px;color:#ffd36a;margin:6px 0 2px;text-shadow:0 0 18px rgba(255,170,60,.45)}
#lobby .sq{display:grid;grid-template-columns:1fr;gap:10px;margin-top:12px}
#lobby .sqb{background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:10px 12px;min-height:56px}
#lobby .sqb h4{margin:0 0 8px;font-size:15px} #lobby .pl{display:flex;justify-content:space-between;align-items:center;padding:5px 8px;border-radius:6px;margin:3px 0;background:#18222e;font-weight:700}
#lobby .pl small{color:#8aa0b5;font-weight:600;cursor:pointer} #lobby .err{color:#ff7b6b;font-weight:700;min-height:22px}
`;

export function setupLobby(game) {
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const el = document.createElement('div'); el.id = 'lobby'; el.className = 'hidden'; document.body.appendChild(el);
  let net = null, room = null, role = null, players = {}, myName = '', mode = 'solo';
  el.innerHTML = '<div id="lbWrap"></div><button class="ghost" id="lbMute"></button>'; const wrap = el.querySelector('#lbWrap'); const bg = makeLobbyBg(el);
  const muteBtn = el.querySelector('#lbMute'); const muteTxt = () => { muteBtn.textContent = bg.muted ? '🔇 소리 켜기' : '🔊 소리 끄기'; }; muteTxt(); muteBtn.onclick = () => { bg.toggleSound(); muteTxt(); };
  const show = html => { wrap.innerHTML = `<div class="lc">${html}</div>`; if (el.classList.contains('hidden')) { el.classList.remove('hidden'); bg.start(); } };
  const close = () => { el.classList.add('hidden'); bg.stop(); };
  const q = s => el.querySelector(s), saved = () => { try { return localStorage.getItem('mpName') || ''; } catch (e) { return ''; } };

  function home(err = '') {
    show(`<h2>Operation: Homecoming</h2><div class="muted">${game.map === 7 ? '전갈부대: 훈련 (개인전 · 팀전)' : game.map === 5 ? '캠프 페이지 탈출' : game.map === 6 ? '인천 탈환 작전' : '서울 탈환 작전'} · 분대당 13명<br>호스트(지휘관)는 방을 만들고 전투를 지켜봐요. 대원들은 방 번호로 합류해요.</div>
      <div class="row"><input id="lbName" maxlength="12" placeholder="이름" value="${esc(saved())}"></div>
      <div class="row"><button id="lbCreate">방 만들기 (호스트 · 관전)</button></div>
      <div class="row"><input id="lbCode" maxlength="4" inputmode="numeric" placeholder="방 번호 4자리"><button class="blue" id="lbJoin">참가하기</button></div>
      <div class="err" id="lbErr">${err}</div><div class="row"><button class="ghost" id="lbBack">← 메뉴로</button></div>`);
    q('#lbBack').onclick = close; bg.setSquad(myName ? [{ n: myName, me: true }] : []);
    const name = () => { const raw = q('#lbName').value.trim(), n = raw && cleanName(raw); if (!n) { q('#lbErr').textContent = '이름을 먼저 써줘'; return null; } try { localStorage.setItem('mpName', n); } catch (e) {} myName = n; return n; };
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
      const li = ([id, p]) => `<span class="tag${id === room.id ? ' me' : ''}">${p.cole ? '★ Cole 대위 · ' : ''}${esc(p.n)}${role === 'host' ? `<small data-cole="${id}" title="Cole 대위로 정하기">★</small><small data-id="${id}" title="분대 바꾸기">⇄</small>` : ''}</span>`;
      bg.setSquad(ps.map(([id, p]) => ({ n: p.n, me: id === room.id })));
      if (game.map === 7) { // survival: the host chooses everybody for himself or two teams
        const T = mode === 'team', list = (n, L, c) => `<div class="sqb"><h4 style="color:${c}">${n} — ${L.length}명</h4>${L.map(li).join('')}</div>`;
        show(`<h2>${role === 'host' ? '지휘관 — 관전 & 운영' : '집결지'}</h2><div class="muted">${role === 'host' ? '친구들에게 이 번호를 알려줘' : '방 번호'}</div><div class="code">${room.code}</div>
          <div class="row" id="lbMode" style="margin:6px 0">${[['solo', '개인전', '모두가 적'], ['team', '팀전', '1팀 대 2팀']].map(([k, n, s]) => role === 'host' ? `<button data-m="${k}" style="${mode === k ? 'background:#c0392b;outline:2px solid #ffd36a' : 'background:#2a3646'}">${n}<br><span style="font-size:12px;font-weight:600">${s}</span></button>` : mode === k ? `<b style="font-size:20px;color:#ffd36a">${n} · ${s}</b>` : '').join('')}</div>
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
