// The field map of the Seoul operation, drawn from the real mission data (shown inside the C-17).
import { ROUTE4, CPS4, FACT4, ZIPS4 } from './route4.js';
import { SEOUL } from './world4.js';

export function drawMap(cv) {
  const W = cv.width = 600, H = cv.height = 800, x = cv.getContext('2d');
  const xs = ROUTE4.map(p => p[0]), zs = ROUTE4.map(p => p[1]); const minX = Math.min(...xs) - 160, maxX = Math.max(...xs) + 160, minZ = Math.min(...zs) - 120, maxZ = Math.max(...zs) + 230;
  const s = Math.min(W / (maxX - minX), (H - 80) / (maxZ - minZ)), ox = (W - (maxX - minX) * s) / 2, oz = 70 + (H - 80 - (maxZ - minZ) * s) / 2;
  const P = (px, pz) => [ox + (px - minX) * s, oz + (pz - minZ) * s];   // north (−z) is up
  x.fillStyle = '#d9d3c2'; x.fillRect(0, 0, W, H);
  // buildings from the map data, faint
  x.fillStyle = 'rgba(80,70,60,.28)'; if (SEOUL.buildings) for (const b of SEOUL.buildings) { if (b.cx < minX || b.cx > maxX || b.cz < minZ || b.cz > maxZ) continue; x.beginPath(); for (let i = 0; i < b.P.length; i += 2) { const [a, c] = P(b.P[i], b.P[i + 1]); i ? x.lineTo(a, c) : x.moveTo(a, c); } x.fill(); }
  // Namsan as a contour blob, Han River hint at the bottom
  const L = SEOUL.lm || {}; if (L.tower) { const [a, c] = P(L.tower[0], L.tower[1]); for (let r = 5; r > 0; r--) { x.fillStyle = `rgba(90,120,70,${0.08 + (5 - r) * 0.03})`; x.beginPath(); x.ellipse(a, c, r * 26, r * 34, 0, 0, 7); x.fill(); } }
  // route: red marker line as drawn on a field map
  x.strokeStyle = 'rgba(190,30,30,.85)'; x.lineWidth = 5; x.setLineDash([14, 8]); x.beginPath(); { const ni = q => ROUTE4.reduce((b, r, i) => Math.hypot(r[0] - q[0], r[1] - q[1]) < Math.hypot(ROUTE4[b][0] - q[0], ROUTE4[b][1] - q[1]) ? i : b, 0), a0 = ni(CPS4[2]), b0 = ni(CPS4[4]);   // walked parts dashed red, the two rides solid yellow
    for (const part of [ROUTE4.slice(a0), ROUTE4.slice(0, b0 + 1)]) part.reverse().forEach(([a, c], i) => { const [u, v] = P(a, c); i ? x.lineTo(u, v) : x.moveTo(u, v); }); x.stroke(); x.setLineDash([]); x.strokeStyle = '#d89a12'; x.lineWidth = 4; for (const z of ZIPS4) { x.beginPath(); z.pts.forEach(([a, c], i) => { const [u, v] = P(a, c); i ? x.lineTo(u, v) : x.moveTo(u, v); }); x.stroke(); } }
  x.font = '800 23px "Noto Sans KR",sans-serif'; x.textBaseline = 'middle';
  CPS4.forEach(([a, c, n], i) => { const [u, v] = P(a, c); x.fillStyle = '#1d3c6e'; x.beginPath(); x.arc(u, v, 9, 0, 7); x.fill(); x.fillStyle = '#fff'; x.textAlign = 'center'; const F = x.font; x.font = '800 14px sans-serif'; x.fillText(String(i + 1), u, v + 1); x.font = F;
    x.textAlign = u > W * 0.6 ? 'right' : 'left'; x.fillStyle = '#18212c'; if (i !== 5) x.fillText(n.replace(/\s*\(.*\)/, ''), u + (u > W * 0.6 ? -14 : 14), v); });
  for (const f of FACT4) if (f.team === 'enemy') { const [u, v] = P(f.x, f.z); x.strokeStyle = '#b31d1d'; x.lineWidth = 4; x.beginPath(); x.moveTo(u - 10, v - 10); x.lineTo(u + 10, v + 10); x.moveTo(u + 10, v - 10); x.lineTo(u - 10, v + 10); x.stroke(); }
  // drop zone
  const [du, dv] = P(-195, -272); x.strokeStyle = '#1d6e3a'; x.lineWidth = 3; x.beginPath(); x.arc(du, dv, 22, 0, 7); x.stroke(); x.fillStyle = '#1d6e3a'; x.textAlign = 'center'; x.fillText('강하 지점 DZ', du, dv + 36);
  x.fillStyle = 'rgba(217,211,194,.92)'; x.fillRect(0, 0, W, 64); x.fillStyle = '#18212c'; x.font = '900 22px Georgia,serif'; x.textAlign = 'left'; x.fillText('OPERATION HOMECOMING — SEOUL', 18, 28); x.font = '700 13px sans-serif'; x.fillText('▲ N   ✕ 적 거점   ● 체크포인트', 18, 52);
}
