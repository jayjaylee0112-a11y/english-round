// Opening of the Seoul mission: the recorded story (assets/snd/narration.mp3, 87 s) over an animated war map, then inside the C-17,
// and on the word "Jump!" the player is out of the aircraft. Everything is driven by the clock of the recording.
import { GEO } from './geo_kr.js';
import { drawMap } from './briefing.js';
import { track } from './audio.js';

export const T_PLANE = 62.45, T_ROUTE = 74.2, T_GO = 82.4, T_JUMP = 86.22;
// [from, to, English, Korean]
const SUBS = [
  [0, 2.95, 'It all started in a dark room in Shanghai.', '모든 것은 상하이의 어두운 방에서 시작됐다.'],
  [3.1, 5.95, 'North Korea. Russia. China.', '북한. 러시아. 중국.'],
  [6.3, 9.4, 'All three nations signed a Crimson Alliance.', '세 나라는 크림슨 동맹을 맺었다.'],
  [9.65, 12.2, 'Not long after, in Vladivostok,', '얼마 지나지 않아, 블라디보스토크.'],
  [12.4, 14.3, 'at a summit meant for peace,', '평화를 위한 정상회담에서'],
  [14.35, 19.1, 'the president and prime minister of South Korea were executed on the spot.', '대한민국 대통령과 국무총리가 그 자리에서 처형당했다.'],
  [19.35, 25.6, 'In that exact moment, Russia’s cutting‑edge weapon, Sputnik-S, blanketed the skies.', '바로 그 순간, 러시아의 최신 무기 스푸트니크-S가 하늘을 뒤덮었다.'],
  [25.8, 28.8, 'Satellites. Radar. Communications.', '위성. 레이더. 통신.'],
  [29, 31.8, 'Everything went dead in a single second.', '모든 것이 단 1초 만에 꺼졌다.'],
  [32, 36.85, 'While we were blind and deaf, North Korea launched a full-scale invasion.', '우리가 눈과 귀를 잃은 사이, 북한이 전면 침공을 시작했다.'],
  [37, 42.9, 'The coast of Sokcho fell, and the defense lines at Chuncheon and the Soyang River collapsed.', '속초 해안이 무너졌고, 춘천과 소양강 방어선도 붕괴됐다.'],
  [43.1, 48.55, 'While the battle in Chuncheon was raging, North Korean forces began pushing into Yeoncheon.', '춘천에서 전투가 한창일 때, 북한군은 연천으로 밀고 들어왔다.'],
  [48.75, 54.1, 'Yeoncheon fell, followed by Ganghwa Island and Incheon International Airport.', '연천이 함락되고, 강화도와 인천국제공항도 뒤따라 무너졌다.'],
  [54.3, 62.6, 'In the end, the heart of South Korea, Seoul, was surrounded on three sides, its northern half completely paralyzed.', '결국 대한민국의 심장 서울은 세 방향에서 포위됐고, 북쪽 절반은 완전히 마비됐다.'],
  [62.8, 67.9, 'That’s why we’re here: the ROK 1st Unit and my Delta Force.', '그래서 우리가 왔다. 국군 제1부대, 그리고 나의 델타포스.'],
  [68.1, 74.2, 'This plane took off from Gimpo, and right now we’re heading straight over the National Museum of Korea.', '이 비행기는 김포에서 이륙했고, 지금 국립중앙박물관 바로 위로 가고 있다.'],
  [74.4, 82.6, 'We push through the museum, past Samgakji and Sungnyemun, and we raise the South Korean flag back over Seoul City Hall.', '박물관을 뚫고 삼각지와 숭례문을 지나, 서울시청에 태극기를 다시 올린다.'],
  [82.85, 86.05, 'Lock and load! We’re taking this city back!', '장전! 이 도시를 되찾는다!'],
  [86.15, 88, 'Jump!', '뛰어!'],
];
// camera over the map: [time, lon, lat, visible height in degrees]
const CAM = [[0, 121.47, 31.4, 3.6], [2.9, 121.47, 31.4, 5], [4.6, 121, 43, 21], [9.5, 122, 42.5, 20], [12, 131.4, 43, 5.5], [19.2, 131.7, 43.05, 4.2], [22, 127.6, 37.6, 15], [28.8, 127.6, 37.4, 8.5], [32, 127.6, 38, 6.5], [36.6, 127.7, 38.2, 4.4], [39, 128.1, 38.05, 2.5], [43, 127.8, 38, 2.1], [47.4, 127.15, 38.02, 1.7], [50.4, 126.75, 37.86, 1.45], [53.6, 126.75, 37.68, 1.35], [57, 126.98, 37.58, 1.05], [62.6, 126.98, 37.57, 0.86]];
// how far south the enemy holds: latitude at each longitude of FX, by time
const FX = [125.8, 126.3, 126.52, 126.68, 126.85, 127, 127.18, 127.4, 127.75, 128.15, 128.6, 129.4];
const OCC = [[34.8, [38.8, 38.8, 38.8, 38.8, 38.8, 38.8, 38.8, 38.8, 38.8, 38.8, 38.8, 38.8]], [37.6, [37.9, 37.9, 37.95, 38, 38.1, 38.18, 38.22, 38.25, 38.2, 38.25, 38.3, 38.3]], [38.8, [37.9, 37.9, 37.95, 38, 38.1, 38.18, 38.22, 38.25, 38.2, 38.2, 38.0, 37.95]],
  [42.4, [37.9, 37.9, 37.95, 38, 38.1, 38.18, 38.2, 38.08, 37.78, 37.86, 37.93, 37.9]], [47.5, [37.9, 37.9, 37.95, 38, 38.05, 38.12, 38.12, 38.0, 37.74, 37.84, 37.9, 37.88]], [49.6, [37.85, 37.85, 37.9, 37.92, 37.95, 37.95, 37.96, 37.93, 37.72, 37.83, 37.9, 37.88]],
  [51.2, [37.62, 37.62, 37.64, 37.86, 37.9, 37.9, 37.92, 37.9, 37.72, 37.83, 37.9, 37.88]], [53, [37.36, 37.36, 37.44, 37.76, 37.86, 37.87, 37.88, 37.86, 37.7, 37.82, 37.9, 37.88]], [58.4, [37.3, 37.3, 37.36, 37.5, 37.7, 37.74, 37.72, 37.6, 37.55, 37.75, 37.88, 37.86]], [61.5, [37.28, 37.28, 37.32, 37.44, 37.6, 37.565, 37.57, 37.4, 37.5, 37.74, 37.88, 37.86]]];
// arrows: [start, from lon, lat, to lon, lat, bend]
const ARROWS = [[34.7, 127.0, 38.75, 127.0, 38.28, 0.05], [34.9, 127.75, 38.9, 127.75, 38.36, -0.05], [35.2, 128.25, 39.15, 128.38, 38.62, -0.1], [36.9, 128.38, 38.62, 128.56, 38.25, 0.12], [39.6, 127.55, 38.42, 127.71, 37.93, 0.1], [40.6, 128.2, 38.42, 127.86, 37.98, -0.12],
  [45.8, 126.98, 38.42, 127.05, 38.14, 0.1], [49.9, 126.6, 38.05, 126.49, 37.79, -0.15], [51.5, 126.44, 37.72, 126.45, 37.5, 0.12], [57.95, 126.55, 37.44, 126.84, 37.52, 0.15], [58.35, 126.98, 37.83, 126.985, 37.66, 0], [58.75, 127.38, 37.66, 127.13, 37.58, -0.12]];
// places: [lon, lat, English, Korean, appears, falls, side, disappears]
const PLACES = [[121.47, 31.23, 'SHANGHAI', '상하이', 0.5, 0, 1, 9.5], [131.89, 43.12, 'VLADIVOSTOK', '블라디보스토크', 10.6, 17.4, 1, 21.5], [128.59, 38.21, 'SOKCHO', '속초', 37.4, 38.3, 1, 56], [127.73, 37.88, 'CHUNCHEON', '춘천', 39.4, 41.9, 1, 57], [127.07, 38.1, 'YEONCHEON', '연천', 45.6, 49.2, 1, 57],
  [126.49, 37.75, 'GANGHWA', '강화도', 49.6, 51, -1, 62.6], [126.45, 37.46, 'INCHEON AIRPORT', '인천국제공항', 51.2, 53, 1, 62.6], [126.985, 37.566, 'SEOUL', '서울', 32.6, 0, 1, 99]];
const HAN = [126.6, 37.68, 126.72, 37.62, 126.83, 37.575, 126.93, 37.527, 127, 37.513, 127.06, 37.531, 127.11, 37.553, 127.18, 37.57, 127.24, 37.55, 127.31, 37.53];
const SOYANG = [127.7, 37.89, 127.76, 37.92, 127.82, 37.945, 127.9, 37.97, 127.99, 37.98, 128.08, 38.0, 128.15, 38.06];

const SEOUL = { SUBS, CAM, OCC, ARROWS, PLACES, end: T_PLANE };
export { SUBS, CAM, FX, OCC, ARROWS, PLACES };
const D = Math.PI / 180;
export const my = lat => -Math.log(Math.tan(Math.PI / 4 + lat * D / 2)) / D;       // Mercator, in degrees, y down
export const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = x => { x = cl(x); return x * x * (3 - 2 * x); }, ramp = (t, a, b) => ss((t - a) / (b - a));
const css = `
#cine{position:fixed;inset:0;z-index:5;display:none;pointer-events:none;font-family:"Noto Sans KR",system-ui,sans-serif;color:#eef2f6}
#cine canvas.war{position:absolute;z-index:-1;inset:0;width:100%;height:100%}
#cine::before{content:'';position:absolute;left:0;right:0;bottom:0;height:34vh;background:linear-gradient(#0000,#05080bd9);z-index:0}#cine>*{z-index:1}
#cine .bar{position:absolute;left:0;right:0;height:7vh;background:#000}#cine .bar.a{top:0}#cine .bar.b{bottom:0}
#cine canvas.route{position:absolute;right:3vw;top:10vh;height:62vh;aspect-ratio:3/4;border-radius:4px;box-shadow:0 14px 50px #000c;opacity:0;transform:translateX(30px) rotate(1.2deg);transition:opacity .6s,transform .6s}
#cine canvas.route.on{opacity:1;transform:rotate(1.2deg)}
#cine .sub{position:absolute;left:50%;bottom:9.5vh;transform:translateX(-50%);width:min(900px,86vw);text-align:center;text-shadow:0 2px 3px #000,0 0 14px #000}
#cine .en{font:700 clamp(17px,2.05vw,26px)/1.35 Georgia,"Times New Roman",serif;color:#fff;text-wrap:balance}
#cine .ko{font-size:clamp(13px,1.3vw,17px);line-height:1.5;color:#d3dae2;margin-top:4px;text-wrap:balance}
#cine .who{position:absolute;left:24px;top:0;height:7vh;display:flex;align-items:center;font:800 12px ui-monospace,monospace;letter-spacing:2px;color:#ffcf6a}
#cine .skip{position:absolute;right:24px;bottom:0;height:7vh;display:flex;align-items:center;gap:8px;font-size:13px;color:#aeb9c6}
#cine .skip kbd{border:1px solid #66727f;border-radius:4px;padding:1px 8px;color:#fff;font:700 12px system-ui}
#cine .sub.new>div{animation:cineSub .32s ease both} @keyframes cineSub{from{opacity:0;transform:translateY(5px)}}
body.cine #hud>*:not(#wpnPick){visibility:hidden!important} body.cine.cineMap #wpnPick{visibility:hidden} body.cine #cole{display:none}`;

export const rings = (L, u) => { const p = new Path2D(); for (const r of L) { let a = 0, b = 0; for (let i = 0; i < r.length; i += 2) { a += r[i]; b += r[i + 1]; i ? p.lineTo(a / u, my(b / u)) : p.moveTo(a / u, my(b / u)); } p.closePath(); } return p; };

// a camera that does not stop at every point of its way: a cubic through the points that never swings past them
function glide(P, i, t, f) {
  const h = j => P[j + 1][0] - P[j][0], m = j => (f(P[j + 1]) - f(P[j])) / h(j), v = j => { if (j <= 0 || j >= P.length - 1) return 0; const a = m(j - 1), b = m(j); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  const d = h(i), u = cl((t - P[i][0]) / d), u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * f(P[i]) + (u3 - 2 * u2 + u) * d * v(i) + (3 * u2 - 2 * u3) * f(P[i + 1]) + (u3 - u2) * d * v(i + 1);
}
export class Cine {
  constructor(game, story = SEOUL) {
    this.S = story; this.g = game; this.on = false; this.t = 0; this.aud = track('narration'); this.bgm = track('bgm_opening', true); this.lite = game.settings.quality === 'low';
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    const el = this.el = document.createElement('div'); el.id = 'cine';
    el.innerHTML = '<canvas class="war"></canvas><div class="bar a"></div><div class="bar b"></div><canvas class="route"></canvas><div class="who">CPT. COLE · DELTA FORCE</div><div class="sub"><div class="en"></div><div class="ko"></div></div><div class="skip"><kbd>Space</kbd> 건너뛰기</div>';
    document.body.appendChild(el); const q = s => el.querySelector(s); this.cv = q('.war'); this.x = this.cv.getContext('2d'); this.route = q('.route'); this.en = q('.en'); this.ko = q('.ko'); this.skipEl = q('.skip'); this.who = q('.who');
    this.geo = {}; for (const k in GEO) this.geo[k] = rings(GEO[k], 1000);
  }
  // the map hides the 3D picture completely: nothing else has to be drawn
  get covers() { return this.on && this.t < T_PLANE; }
  start(done) { this.on = true; this.t = 0; this.wait = 0; this.done = done; this.sub = -2; this.drawT = 0; this.routeOn = false; this.el.style.display = 'block'; this.cv.style.display = 'block'; this.route.classList.remove('on'); document.body.classList.add('cine', 'cineMap'); this.skipEl.style.display = ''; this.draw(0); }
  stop(keepVoice) { if (!this.on) return; this.on = false; this.el.style.display = 'none'; document.body.classList.remove('cine', 'cineMap'); if (!keepVoice) this.aud.stop(); this.bgm.fade(keepVoice ? 3 : 0.4); }
  pause() { if (this.on) { this.aud.stop(); this.bgm.stop(); } }
  seek(t) { this.t = t; this.aud.stop(); }
  // the recording is the clock. A sound card can stand still (unplugged headphones, a tired computer): then the picture goes on by itself, and the voice joins again at the right place
  clock(A, dt, off = 0) {
    const a = off + A.time(), runs = a > (this.la ?? -1) + 1e-4; this.la = a; if (a > this.t) { this.t = a; this.still = 0; return; }
    if ((this.still = (this.still || 0) + dt) < 0.5) return; this.t += dt; if (runs && this.t - a > 0.4 && A.play(this.t - off)) this.still = 0;
  }
  update(dt, inp) {
    if (!this.on) return; const A = this.aud;
    if (A.playing()) this.clock(A, dt);
    else if (A.loading() && this.wait < 8) this.wait += dt;         // slow network: hold the first picture
    else { A.play(this.t); this.t += dt; }                          // no sound possible: the subtitles still run. The clock moves in any case: a recording that ends before the next picture would start its last piece for ever
    if (inp && inp.skip && this.t > 0.3) this.t < T_GO ? this.seek(T_GO) : (this.t = T_JUMP);
    const t = this.t; if (t >= T_JUMP) { const d = this.done; this.stop(A.playing()); d && d(); return; }
    // the music: under the voice from the first word, gone for the second in which everything goes dead
    if (!this.bgm.playing() && !this.bgm.loading() && t < 80) this.bgm.play(t); this.bgm.level(t > 29.75 && t < 31.9 ? 0 : 0.25);
    let n = -1; for (let i = 0; i < SUBS.length; i++) if (t >= SUBS[i][0] && t < SUBS[i][1]) n = i;
    if (n !== this.sub) { this.sub = n; this.en.textContent = n < 0 ? '' : SUBS[n][2]; this.ko.textContent = n < 0 ? '' : SUBS[n][3]; }
    document.body.classList.toggle('cineMap', t < T_PLANE + 0.6);
    if (t < T_PLANE + 0.8) { if ((this.drawT -= dt) <= 0) { this.drawT = this.lite ? 1 / 21 : 1 / 31; this.draw(t); } } else if (this.cv.style.display !== 'none') this.cv.style.display = 'none';
    if (t > T_PLANE && !this.routeDrawn) { this.routeDrawn = true; drawMap(this.route); }
    const r = t > T_ROUTE && t < T_GO - 0.2; if (r !== this.routeOn) { this.routeOn = r; this.route.classList.toggle('on', r); }
  }
  // ---------------- the war map ----------------
  draw(t) {
    const cv = this.cv, x = this.x, W0 = Math.min(this.lite ? 960 : 1280, innerWidth), W = W0 | 0, H = (W0 * innerHeight / innerWidth) | 0; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const { CAM, OCC, ARROWS, PLACES } = this.S; cv.style.opacity = 1 - ramp(t, this.S.end, this.S.end + 0.75);
    let i = 0; while (i < CAM.length - 2 && t > CAM[i + 1][0]) i++; const a = CAM[i], b = CAM[i + 1], k = ramp(t, a[0], b[0]), mix = (p, q) => p + (q - p) * k, G4 = this.S.smooth && a[0] >= this.S.smooth, at = f => G4 ? glide(CAM, i, t, f) : mix(f(a), f(b));
    const lon = at(q => q[1]), lat = at(q => q[2]), span = Math.exp(at(q => Math.log(q[3]))), cy = my(lat), S = H * Math.cos(lat * D) / span;   // pixels per degree of longitude
    const px = (lo, la) => [W / 2 + (lo - lon) * S, H * 0.46 + (my(la) - cy) * S], U = W / 1280;
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.fillStyle = '#0a1017'; x.fillRect(0, 0, W, H);
    // the second everything went dead
    if (t > 29.9 && t < 32) { if (t < 30.25) { for (let y = 0; y < H; y += 5) { x.fillStyle = `rgba(200,215,230,${Math.random() * 0.22})`; x.fillRect(0, y, W, 3); } } else { x.globalAlpha = 0.85; this.big('NO SIGNAL', '신호 없음', W / 2, H * 0.44, U, '#8b97a4'); x.globalAlpha = 1; } return; }
    const world = () => x.setTransform(S, 0, 0, S, W / 2 - lon * S, H * 0.46 - cy * S), flat = () => x.setTransform(1, 0, 0, 1, 0, 0), lw = p => p * U / S, G = this.geo;
    // graticule
    const st = span > 12 ? 5 : span > 4 ? 1 : span > 1.6 ? 0.5 : 0.25; x.strokeStyle = 'rgba(120,150,180,.09)'; x.lineWidth = 1; x.beginPath(); for (let g = Math.floor((lon - W / S) / st) * st; g < lon + W / S; g += st) { const q = px(g, lat)[0]; x.moveTo(q, 0); x.lineTo(q, H); } for (let g = Math.floor((lat - span) / st) * st; g < lat + span; g += st) { const q = px(lon, g)[1]; x.moveTo(0, q); x.lineTo(W, q); } x.stroke();
    // countries: the three of the alliance turn crimson as they are named
    world(); x.lineJoin = 'round';
    const red = { nk: ramp(t, 3.2, 3.6), ru: ramp(t, 4.45, 4.85), cn: ramp(t, 5.12, 5.5) }, calm = 1 - 0.55 * ramp(t, 9.5, 12);
    for (const k of ['mn', 'jp', 'cn', 'ru', 'nk', 'sk']) { x.fillStyle = k === 'sk' ? '#274a6b' : '#1c2732'; x.fill(G[k]); if (red[k]) { x.globalAlpha = red[k] * (k === 'nk' ? 0.85 : 0.75 * calm); x.fillStyle = '#8f1d24'; x.fill(G[k]); x.globalAlpha = 1; } x.strokeStyle = k === 'sk' ? '#6f9cc4' : red[k] > 0.5 ? '#c8464b' : '#41525f'; x.lineWidth = lw(k === 'sk' || k === 'nk' ? 1.5 : 1.1); x.stroke(G[k]); }
    if (this.S.coast) this.S.coast(this, t, span, lw);   // finer coastline close up
    // rivers near the front
    if (span < 4) { x.globalAlpha = ramp(4 - span, 0, 1.6); x.strokeStyle = '#6fb4e6'; x.lineCap = 'round'; for (const [r, w] of [[HAN, 4], [SOYANG, 3]]) { x.lineWidth = lw(w); x.beginPath(); for (let j = 0; j < r.length; j += 2) j ? x.lineTo(r[j], my(r[j + 1])) : x.moveTo(r[j], my(r[j + 1])); x.stroke(); } x.globalAlpha = 1; }
    // occupied ground, cut out of South Korea
    if (t > 34.8) {
      let n = 0; while (n < OCC.length - 2 && t > OCC[n + 1][0]) n++; const A = OCC[n], B = OCC[n + 1], f = ramp(t, A[0], B[0]), F = FX.map((_, j) => A[1][j] + (B[1][j] - A[1][j]) * f);
      const line = () => { x.moveTo(FX[0], my(F[0])); for (let j = 1; j < FX.length; j++) { const mx = (FX[j - 1] + FX[j]) / 2; x.bezierCurveTo(mx, my(F[j - 1]), mx, my(F[j]), FX[j], my(F[j])); } };
      for (const clip of this.S.clips ? this.S.clips(this, t, span) : [() => x.clip(G.sk)]) { x.save(); clip(); x.beginPath(); line(); x.lineTo(130, my(40)); x.lineTo(125, my(40)); x.closePath(); x.globalAlpha = 0.62; x.fillStyle = '#a3222a'; x.fill(); x.globalAlpha = 1; x.beginPath(); line(); x.strokeStyle = '#ff6b5e'; x.lineWidth = lw(3); x.stroke(); x.restore(); }
    }
    flat();
    // Seoul's northern half
    if (t > 55 && this.S === SEOUL) { const [sx, sy] = px(126.985, 37.56), R = 0.14 * S; x.strokeStyle = '#ffffff'; x.globalAlpha = 0.75 * ramp(t, 55, 56); x.lineWidth = 2 * U; x.setLineDash([8 * U, 6 * U]); x.beginPath(); x.ellipse(sx, sy, R, R * 0.98, 0, 0, 7); x.stroke(); x.setLineDash([]); const h = ramp(t, 60.1, 61.6); if (h) { x.save(); x.beginPath(); x.ellipse(sx, sy, R, R * 0.98, 0, Math.PI, 0); x.clip(); x.globalAlpha = 0.55 * h; x.strokeStyle = '#ff5a4e'; x.lineWidth = 3 * U; x.beginPath(); for (let q = -R * 2; q < R * 2; q += 13 * U) { x.moveTo(sx + q, sy); x.lineTo(sx + q + R, sy - R); } x.stroke(); x.restore(); } x.globalAlpha = 1; }
    // lines of the alliance
    const al = ramp(t, 6.4, 8) * (1 - ramp(t, 9.3, 10)); if (al) { const P = [[116.4, 39.9], [125.75, 39.02], [131.9, 48]].map(p => px(...p)); x.globalAlpha = al; x.strokeStyle = '#ffb3a8'; x.lineWidth = 2.5 * U; x.setLineDash([10 * U, 7 * U]); x.lineDashOffset = -t * 30; x.beginPath(); P.forEach((p, j) => j ? x.lineTo(...p) : x.moveTo(...p)); x.closePath(); x.stroke(); x.setLineDash([]); for (const p of P) { x.fillStyle = '#ffd9d2'; x.beginPath(); x.arc(p[0], p[1], 5 * U, 0, 7); x.fill(); } x.globalAlpha = 1; }
    for (const [n, k, q, w] of [['NORTH KOREA', '북한', px(126.6, 40.4), 3.2], ['RUSSIA', '러시아', px(127, 52), 4.45], ['CHINA', '중국', px(111, 36), 5.12]]) { const v = ramp(t, w, w + 0.3) * (1 - ramp(t, 9.2, 10)); if (v) { x.globalAlpha = v; this.label(n, k, q[0], q[1], U * 1.15, 'center', '#ffe3dd'); x.globalAlpha = 1; } }
    // Sputnik-S: satellites sweep over and the jamming spreads
    if (t > 20.8 && t < 29.9) { const [sx, sy] = px(127.6, 37.5), f = ramp(t, 23.4, 25.4); if (f) for (let j = 0; j < 4; j++) { const c = ((t * 0.35 + j / 4) % 1), R = c * f * H * 0.62; x.globalAlpha = (1 - c) * 0.32 * f; x.fillStyle = '#c23a3f'; x.beginPath(); x.arc(sx, sy, R, 0, 7); x.fill(); x.globalAlpha = (1 - c) * 0.8 * f; x.strokeStyle = '#ff8d80'; x.lineWidth = 1.5 * U; x.stroke(); }
      x.globalAlpha = 1; for (let j = 0; j < 5; j++) { const u = (t - 20.8 - j * 0.35) / 5.5; if (u < 0 || u > 1.25) continue; const qx = W * (0.02 + u * 0.96), qy = H * (0.16 + 0.07 * j) + Math.pow(u - 0.5, 2) * H * 0.35; x.strokeStyle = 'rgba(255,190,180,.35)'; x.lineWidth = 1.2 * U; x.beginPath(); x.moveTo(qx - 90 * U, qy + (u - 0.5) * -26 * U + 6 * U); x.lineTo(qx, qy); x.stroke(); x.save(); x.translate(qx, qy); x.rotate((u - 0.5) * 0.5); x.fillStyle = '#ffd9d2'; x.fillRect(-4 * U, -4 * U, 8 * U, 8 * U); x.fillStyle = '#e0665d'; x.fillRect(-20 * U, -3 * U, 13 * U, 6 * U); x.fillRect(7 * U, -3 * U, 13 * U, 6 * U); x.restore(); } }
    // arrows of the attack
    for (const [t0, ax, ay, bx, by, bend, col = '#f04a3e', life = 6.5, fat = 1] of ARROWS) { const f = ramp(t, t0, t0 + 1.3), out = 1 - ramp(t, t0 + life, t0 + life + 1.5); if (!f || !out) continue; const p = px(ax, ay), q = px(bx, by), dx = q[0] - p[0], dy = q[1] - p[1], cx = p[0] + dx / 2 - dy * bend * 2, cyy = p[1] + dy / 2 + dx * bend * 2; const at = u => [(1 - u) * (1 - u) * p[0] + 2 * u * (1 - u) * cx + u * u * q[0], (1 - u) * (1 - u) * p[1] + 2 * u * (1 - u) * cyy + u * u * q[1]];
      const L = Math.hypot(dx, dy), w = Math.min(15 * U, L * 0.12) * fat, l = [], r = []; for (let j = 0; j <= 14; j++) { const u = f * j / 14 * 0.86, c = at(u), n = at(u + 0.02), h = Math.atan2(n[1] - c[1], n[0] - c[0]), ww = w * (0.35 + 0.65 * j / 14); l.push([c[0] - Math.sin(h) * ww, c[1] + Math.cos(h) * ww]); r.unshift([c[0] + Math.sin(h) * ww, c[1] - Math.cos(h) * ww]); }
      const e = at(f), c = at(f * 0.86), h = Math.atan2(e[1] - c[1], e[0] - c[0]); x.globalAlpha = 0.95 * out; x.fillStyle = col; x.beginPath(); l.forEach((v, j) => j ? x.lineTo(...v) : x.moveTo(...v)); x.lineTo(c[0] - Math.sin(h) * w * 2, c[1] + Math.cos(h) * w * 2); x.lineTo(...e); x.lineTo(c[0] + Math.sin(h) * w * 2, c[1] - Math.cos(h) * w * 2); r.forEach(v => x.lineTo(...v)); x.closePath(); x.fill(); x.globalAlpha = 1; }
    if (this.S.extra) this.S.extra(this, t, px, U, span, W, H, S);
    // places; a place that falls gets a red cross and one ring
    for (const [lo, la, en, ko, t0, tf, side, t1] of PLACES) { const v = ramp(t, t0, t0 + 0.4) * (1 - ramp(t, t1 - 0.6, t1)); if (!v) continue; const [qx, qy] = px(lo, la), dead = tf && t > tf, s = 6 * U; x.globalAlpha = v;
      if (dead && t < tf + 1.1) { const u = (t - tf) / 1.1; x.strokeStyle = '#ff6b5e'; x.globalAlpha = v * (1 - u); x.lineWidth = 3 * U; x.beginPath(); x.arc(qx, qy, 8 * U + u * 70 * U, 0, 7); x.stroke(); x.globalAlpha = v; }
      if (dead) { x.strokeStyle = '#ffd9d2'; x.lineWidth = 4 * U; x.lineCap = 'butt'; x.beginPath(); x.moveTo(qx - s, qy - s); x.lineTo(qx + s, qy + s); x.moveTo(qx + s, qy - s); x.lineTo(qx - s, qy + s); x.stroke(); } else { x.fillStyle = '#fff'; x.beginPath(); x.arc(qx, qy, 5 * U, 0, 7); x.fill(); x.strokeStyle = '#ffffff88'; x.lineWidth = 1.5 * U; x.beginPath(); x.arc(qx, qy, (9 + 2 * Math.sin(t * 4)) * U, 0, 7); x.stroke(); }
      this.label(en, ko, qx + side * 18 * U, qy, U, side > 0 ? 'left' : 'right', dead ? '#ffc9c1' : '#fff'); x.globalAlpha = 1; }
    // the summit
    { const v = ramp(t, 12.6, 13.1) * (1 - ramp(t, 17.2, 17.4)); if (v) { const q = px(131.89, 43.12); x.globalAlpha = v; this.label('PEACE SUMMIT', '평화 정상회담', q[0], q[1] - 62 * U, U * 1.2, 'center', '#cfe6ff'); x.globalAlpha = 1; } }
    if (t > 17.4 && t < 19) { x.globalAlpha = 0.4 * (1 - ramp(t, 17.4, 19)); x.fillStyle = '#b01820'; x.fillRect(0, 0, W, H); x.globalAlpha = 1; }
    { const v = ramp(t, 7.9, 8.2) * (1 - ramp(t, 9.4, 9.9)); if (v) { x.globalAlpha = v; this.big('CRIMSON ALLIANCE', '크림슨 동맹', W / 2, H * 0.2, U, '#ff9c8f'); x.globalAlpha = 1; } }
    { const v = ramp(t, 22.6, 23) * (1 - ramp(t, 25.5, 25.9)); if (v) { x.globalAlpha = v; this.big('SPUTNIK-S', '전파방해 위성 무기', W / 2, H * 0.6, U, '#ffb3a8'); x.globalAlpha = 1; } }
    // the three systems go offline as they are named
    [['SATELLITES', '위성', 25.87], ['RADAR', '레이더', 26.91], ['COMMUNICATIONS', '통신', 27.59]].forEach(([en, ko, t0], j) => { const v = ramp(t, t0, t0 + 0.15); if (!v || t > 29.9) return; const w = 330 * U, h = 50 * U, qx = W / 2 - w / 2, qy = H * 0.28 + j * 62 * U; x.globalAlpha = v; x.fillStyle = 'rgba(8,12,17,.86)'; x.fillRect(qx, qy, w, h); x.fillStyle = '#e0483f'; x.fillRect(qx, qy, 5 * U, h); x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = `800 ${17 * U}px ui-monospace,monospace`; x.fillText(en, qx + 18 * U, qy + h * 0.36); x.fillStyle = '#aab6c2'; x.font = `600 ${12 * U}px "Noto Sans KR",sans-serif`; x.fillText(ko, qx + 18 * U, qy + h * 0.76); x.textAlign = 'right'; x.fillStyle = '#ff7c70'; x.font = `800 ${16 * U}px ui-monospace,monospace`; x.fillText('OFFLINE', qx + w - 14 * U, qy + h / 2); x.globalAlpha = 1; });
    // edges fall into the dark; the first seconds are a dark room
    if (!this.vig || this.vigW !== W || this.vigH !== H) { this.vigW = W; this.vigH = H; const g = this.vig = x.createRadialGradient(W / 2, H * 0.46, H * 0.3, W / 2, H * 0.46, W * 0.62); g.addColorStop(0, 'rgba(4,7,10,0)'); g.addColorStop(1, 'rgba(4,7,10,.9)'); }
    x.fillStyle = this.vig; x.fillRect(0, 0, W, H);
    const dk = t < 4 ? 1 - ramp(t, 0.6, 3.6) * 0.999 : t > 32 && t < 33 ? 1 - (t - 32) : 0; if (dk > 0.01) { if (t < 4) { const g = x.createRadialGradient(W / 2, H * 0.47, 0, W / 2, H * 0.47, H * (0.15 + 0.5 * ramp(t, 0.2, 3))); g.addColorStop(0, `rgba(2,3,5,${0.1 * dk})`); g.addColorStop(1, `rgba(2,3,5,${dk})`); x.fillStyle = g; } else x.fillStyle = `rgba(2,3,5,${dk})`; x.fillRect(0, 0, W, H); }
  }
  label(en, ko, qx, qy, U, al, col) { const x = this.x; x.textAlign = al; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.strokeStyle = 'rgba(6,9,13,.85)'; x.lineWidth = 4 * U; x.font = `800 ${17 * U}px system-ui,sans-serif`; x.strokeText(en, qx, qy - 8 * U); x.fillStyle = col; x.fillText(en, qx, qy - 8 * U); x.font = `700 ${13 * U}px "Noto Sans KR",sans-serif`; x.strokeText(ko, qx, qy + 10 * U); x.fillText(ko, qx, qy + 10 * U); }
  big(en, ko, qx, qy, U, col) { const x = this.x; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = col; x.strokeStyle = 'rgba(6,9,13,.8)'; x.lineWidth = 7 * U; x.lineJoin = 'round'; x.font = `900 ${54 * U}px Georgia,serif`; x.strokeText(en, qx, qy); x.fillText(en, qx, qy); x.font = `700 ${19 * U}px "Noto Sans KR",sans-serif`; x.lineWidth = 5 * U; x.strokeText(ko, qx, qy + 44 * U); x.fillText(ko, qx, qy + 44 * U); }
}
// where the player walks inside the hold while the last lines are spoken: [time, z]
const WALK = [[T_PLANE, -12.5], [79, -1.5], [T_GO, 2], [84.3, 6.2], [T_JUMP, 12.4]];
export function walkZ(t) { let i = 0; while (i < WALK.length - 2 && t > WALK[i + 1][0]) i++; const a = WALK[i], b = WALK[i + 1]; return a[1] + (b[1] - a[1]) * cl((t - a[0]) / (b[0] - a[0])); }
