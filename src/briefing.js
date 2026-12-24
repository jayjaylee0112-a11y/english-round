// Operation briefing by Captain Cole before the Seoul drop: a route map drawn from the real mission data + his orders (EN + KR).
// mode 'solo' (single player), 'cole' (you are Cole: read the lines aloud to your squad), 'squad' (listen to Cole).
import { ROUTE4, CPS4, FACT4 } from './route4.js';
import { SEOUL } from './world4.js';

export const COLE_LINES = [
  ['Listen up. This is Captain Cole.', '잘 들어라. 콜 대위다.'],
  ['We jump from the C-17 over the National Museum. Open your chutes at 250 meters.', 'C-17에서 국립중앙박물관 상공으로 강하한다. 고도 250미터에서 낙하산을 펴라.'],
  ['Push through Yongsan Park and take back N Seoul Tower. It is jamming our radios.', '용산공원을 지나 N서울타워를 탈환한다. 그곳이 우리 통신을 방해하고 있다.'],
  ['Then we go underground. City Hall Station is an enemy fortress.', '그다음 지하로 간다. 시청역은 적의 요새다.'],
  ['Break out into Seoul Plaza and destroy their command post at City Hall.', '서울광장으로 돌파해 서울시청 앞 적 지휘소를 파괴한다.'],
  ['Squad Two is taking Incheon. We hold Seoul until they get here. Move out!', '2분대는 인천을 탈환 중이다. 그들이 올 때까지 서울을 지킨다. 출발!'],
];

const css = `
#brief{position:fixed;inset:0;z-index:70;display:flex;gap:22px;align-items:center;justify-content:center;padding:3vh 3vw;background:radial-gradient(ellipse at center,#1a2230 0%,#07090d 75%);font-family:"Noto Sans KR",system-ui,sans-serif;color:#e9edf2}
#brief canvas{height:min(88vh,760px);width:auto;max-width:46vw;aspect-ratio:3/4;border-radius:10px;border:1px solid #3a4a5e;box-shadow:0 10px 40px #0008;background:#1b2027}
#brief .bc{max-width:min(44vw,600px);max-height:92vh;overflow:auto}
#brief .who{font:800 13px ui-monospace,monospace;letter-spacing:3px;color:#ffcf6a}
#brief h2{margin:4px 0 14px;font:800 30px/1.2 Georgia,serif}
#brief .ln{margin:0 0 9px;padding:8px 14px;border-left:3px solid #2f3e52;background:rgba(255,255,255,.03);border-radius:4px;opacity:.35;transition:opacity .4s,border-color .4s}
#brief .ln.on{opacity:1;border-color:#ffcf6a}
#brief .en{font:600 18px/1.4 Georgia,serif} #brief .ko{font-size:14px;color:#aeb9c6;margin-top:3px}
#brief .tip{color:#9fb0c2;font-size:13px;margin:10px 0} #brief button{font:800 17px inherit;padding:12px 26px;border:0;border-radius:8px;background:#c0392b;color:#fff;cursor:pointer}
#brief button.ghost{background:#2a3646;margin-right:8px}
@media (max-width:820px){#brief{flex-direction:column}#brief canvas{width:70vw}#brief .bc{max-width:90vw}}
`;

function drawMap(cv) {
  const W = cv.width = 600, H = cv.height = 800, x = cv.getContext('2d');
  const xs = ROUTE4.map(p => p[0]), zs = ROUTE4.map(p => p[1]); const minX = Math.min(...xs) - 160, maxX = Math.max(...xs) + 160, minZ = Math.min(...zs) - 120, maxZ = Math.max(...zs) + 120;
  const s = Math.min(W / (maxX - minX), (H - 80) / (maxZ - minZ)), ox = (W - (maxX - minX) * s) / 2, oz = 70 + (H - 80 - (maxZ - minZ) * s) / 2;
  const P = (px, pz) => [ox + (px - minX) * s, oz + (pz - minZ) * s];   // north (−z) is up
  x.fillStyle = '#d9d3c2'; x.fillRect(0, 0, W, H);
  // buildings from the map data, faint
  x.fillStyle = 'rgba(80,70,60,.28)'; if (SEOUL.buildings) for (const b of SEOUL.buildings) { if (b.cx < minX || b.cx > maxX || b.cz < minZ || b.cz > maxZ) continue; x.beginPath(); for (let i = 0; i < b.P.length; i += 2) { const [a, c] = P(b.P[i], b.P[i + 1]); i ? x.lineTo(a, c) : x.moveTo(a, c); } x.fill(); }
  // Namsan as a contour blob, Han River hint at the bottom
  const L = SEOUL.lm || {}; if (L.tower) { const [a, c] = P(L.tower[0], L.tower[1]); for (let r = 5; r > 0; r--) { x.fillStyle = `rgba(90,120,70,${0.08 + (5 - r) * 0.03})`; x.beginPath(); x.ellipse(a, c, r * 26, r * 34, 0, 0, 7); x.fill(); } }
  // route: red marker line as drawn on a field map
  x.strokeStyle = 'rgba(190,30,30,.85)'; x.lineWidth = 5; x.setLineDash([14, 8]); x.beginPath(); ROUTE4.slice().reverse().forEach(([a, c], i) => { const [u, v] = P(a, c); i ? x.lineTo(u, v) : x.moveTo(u, v); }); x.stroke(); x.setLineDash([]);
  x.font = '800 15px "Noto Sans KR",sans-serif'; x.textBaseline = 'middle';
  CPS4.forEach(([a, c, n], i) => { const [u, v] = P(a, c); x.fillStyle = '#1d3c6e'; x.beginPath(); x.arc(u, v, 9, 0, 7); x.fill(); x.fillStyle = '#fff'; x.textAlign = 'center'; x.fillText(String(i + 1), u, v + 1);
    x.textAlign = u > W * 0.6 ? 'right' : 'left'; x.fillStyle = '#18212c'; x.fillText(n.replace(/\s*\(.*\)/, ''), u + (u > W * 0.6 ? -14 : 14), v); });
  for (const f of FACT4) if (f.team === 'enemy') { const [u, v] = P(f.x, f.z); x.strokeStyle = '#b31d1d'; x.lineWidth = 4; x.beginPath(); x.moveTo(u - 10, v - 10); x.lineTo(u + 10, v + 10); x.moveTo(u + 10, v - 10); x.lineTo(u - 10, v + 10); x.stroke(); }
  // drop zone
  const [du, dv] = P(-195, -272); x.strokeStyle = '#1d6e3a'; x.lineWidth = 3; x.beginPath(); x.arc(du, dv, 22, 0, 7); x.stroke(); x.fillStyle = '#1d6e3a'; x.textAlign = 'center'; x.fillText('강하 지점 DZ', du, dv + 36);
  x.fillStyle = 'rgba(217,211,194,.92)'; x.fillRect(0, 0, W, 64); x.fillStyle = '#18212c'; x.font = '900 22px Georgia,serif'; x.textAlign = 'left'; x.fillText('OPERATION HOMECOMING — SEOUL', 18, 28); x.font = '700 13px sans-serif'; x.fillText('▲ N   ✕ 적 거점   ● 체크포인트', 18, 52);
}

export function showBriefing(game, mode = 'solo') {
  return new Promise(res => {
    if (!document.getElementById('briefCss')) { const st = document.createElement('style'); st.id = 'briefCss'; st.textContent = css; document.head.appendChild(st); }
    const el = document.createElement('div'); el.id = 'brief';
    const who = mode === 'cole' ? '당신은 COLE 대위입니다 — 아래 대사를 분대원들에게 크게 읽어주세요' : mode === 'squad' ? 'COLE 대위의 작전 설명을 들으세요' : 'MISSION BRIEFING · CAPTAIN COLE';
    el.innerHTML = `<canvas></canvas><div class="bc"><div class="who">${who}</div><h2>${mode === 'cole' ? 'Your orders, Captain.' : 'Captain Cole’s briefing'}</h2>
      ${COLE_LINES.map(([en, ko], i) => `<div class="ln" data-i="${i}"><div class="en">${en}</div><div class="ko">${ko}</div></div>`).join('')}
      <div class="tip">${mode === 'cole' ? '게임 중 <b>T</b> 키: 보고 있는 곳에 집결 지점 표시 (모든 분대원에게 보여요)' : 'Space/클릭: 다음 줄 · 지도의 빨간 선이 작전 경로예요'}</div>
      <button class="ghost" id="bNext">다음 ▶</button><button id="bGo">작전 시작</button></div>`;
    document.body.appendChild(el); drawMap(el.querySelector('canvas'));
    let i = 0; const lines = el.querySelectorAll('.ln'); const mark = () => lines.forEach((l, k) => l.classList.toggle('on', k <= i));
    mark(); const timer = setInterval(() => { if (i < lines.length - 1) { i++; mark(); } else clearInterval(timer); }, mode === 'cole' ? 6000 : 4200);
    const next = () => { if (i < lines.length - 1) { i++; mark(); } else done(); };
    const key = e => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); next(); } };
    function done() { clearInterval(timer); removeEventListener('keydown', key); el.remove(); res(); }
    el.querySelector('#bNext').onclick = next; el.querySelector('#bGo').onclick = done; addEventListener('keydown', key);
  });
}
