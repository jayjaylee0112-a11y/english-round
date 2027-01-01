// Opening of the Incheon mission: the same story as Seoul up to Yeoncheon (Cole's recording), then what happened at Incheon Airport.
// Maps explain it; the landing, the evacuation, the shooting and the speech on the carrier are played by the soldiers of the game.
// Times follow the lines below: when a recording of the second half exists, only the lengths (and VOICE) change.
import * as THREE from 'three';
import { Cine, SUBS, CAM, OCC, ARROWS, PLACES, rings, my, cl, ss, ramp } from './cine.js';
import { COAST } from './geo_ich.js';
import { toonRamp } from './assets.js';
import { heightAt } from './world.js';
import { heliPart } from './heli.js';
import { makeJeep } from './vehicles.js';
import { grip, faceTick } from './heroes.js';
import { lowGun } from './pose.js';
import { track, sfx } from './audio.js';

const VOICE = 'cole_incheon2';   // Cole's second half in assets/snd: the lengths below are the lengths of its lines ('' = subtitles and music only)
const T1 = 48.62;   // up to here the picture runs on the recording of the Seoul film
const TB = T1 + 0.42;   // here the second recording starts: one breath between the two
// the second half: [English, Korean, seconds, pause after it]
export const LINES = [
  ['Yeoncheon fell. Then Ganghwa Island.', '연천이 무너졌고, 강화도도 점령당했다.', 3.10, 0.60],
  ['The ROK Army moved its people into Incheon Airport, and pulled together every soldier who made it out of Ganghwa.', '국군은 국민을 인천공항으로 대피시키고, 강화도에서 후퇴한 군인들을 모두 모았다.', 6.74, 0.68],
  ['They turned that airport into a fortress.', '그리고 공항을 요새로 만들었다.', 2.46, 0.54],
  ['But the government sent its troops and supplies to Chuncheon and Yeoncheon. The airport got almost nothing.', '하지만 정부는 춘천과 연천에 병력과 보급을 몰아줬고, 인천공항에는 거의 아무것도 오지 않았다.', 6.20, 0.52],
  ['That’s when North Korea landed at Wangsan Harbor.', '바로 그때, 북한군이 왕산항에 상륙했다.', 2.78, 0.50],
  ['They hit hard, and they came to wipe out every last defender.', '거세게 몰아치며 국군을 괴멸시키려 했다.', 4.04, 0.52],
  ['Our army blew up the Incheon Bridge,', '국군은 인천대교를 폭파하고,', 2.12, 0.06],
  ['and rushed the civilians out on the airport expressway.', '공항고속도로로 민간인을 급히 대피시켰다.', 2.74, 0.60],
  ['But the enemy was too fast. Only one in four made it out.', '하지만 북한군이 너무 빨랐다. 빠져나온 사람은 네 명 중 한 명뿐이었다.', 3.84, 0.58],
  ['The rest were killed without mercy.', '나머지는 무참히 학살당했다.', 2.12, 0.50],
  ['And nobody had time to blow the expressway.', '그리고 공항고속도로는 끝내 폭파하지 못했다.', 2.22, 0.50],
  ['The enemy drove straight across it, into the heart of Incheon.', '북한군은 그 길을 그대로 건너 인천 시내까지 돌파했다.', 3.48, 0.68],
  ['Five hours later, Incheon City Hall was gone.', '다섯 시간 뒤, 인천시청이 점령됐다.', 3.42, 0.56],
  ['That’s why we’re here.', '그래서 우리가 왔다.', 1.14, 0.46],
  ['We launch from this carrier, hit the beach, and take that airport back.', '이 항공모함에서 출발해 해변에 상륙하고, 공항을 되찾는다.', 4.28, 0.54],
  ['Get to the landing craft. Let’s move!', '상륙정으로 가라. 출발!', 1.90, 0.00],
];
const L = []; { let t = TB + 0.06;  for (const [, , d, p] of LINES) { L.push([t, t + d]); t += d + p; } } const s = i => L[i][0], e = i => L[i][1];
export const END = e(15) + 1.3;
// pictures in 3D: [name, from, to]; everything else is the map
const SHOTS = [['fort', s(2) - 0.15, e(2) + 0.2], ['land', s(4) + 1.75, e(5) + 0.25], ['evac', s(7) - 0.1, e(8) + 0.25], ['fire', e(8) + 0.25, e(9) + 0.45], ['deck', s(13) - 0.35, END + 1]];
const WANG = [126.352, 37.458], AIR = [126.452, 37.462], HALL = [126.7052, 37.4562], RED = '#f04a3e', BLUE = '#5fb2f0';
const BRIDGE = [126.497, 37.437, 126.53, 37.418, 126.567, 37.411, 126.602, 37.397, 126.634, 37.387], ROAD = [126.452, 37.458, 126.487, 37.476, 126.524, 37.502, 126.556, 37.527, 126.583, 37.546, 126.612, 37.553, 126.636, 37.548], CITY = [126.636, 37.548, 126.652, 37.52, 126.668, 37.497, 126.688, 37.474, 126.7052, 37.4562];
const cut = a => a.filter(q => q[0] < 48.4), late = (q, t) => [...q.slice(0, q.length - 1), t];
const STORY = {
  end: 1e9, smooth: T1, SUBS: [...SUBS.filter(q => q[0] < 48), ...LINES.map((q, i) => [s(i), e(i) + 0.12, q[0], q[1]])],
  CAM: [...cut(CAM), [s(0) + 0.6, 126.95, 37.98, 1.45], [e(0), 126.62, 37.78, 0.85], [s(1) + 1.6, 126.55, 37.6, 0.64], [e(1), 126.5, 37.55, 0.52], [s(3), 126.62, 37.6, 0.6], [s(3) + 2.2, 127.12, 37.74, 1.35], [e(3) - 0.4, 126.95, 37.7, 1.1], [s(4) + 0.5, 126.46, 37.48, 0.4], [s(4) + 1.8, 126.4, 37.465, 0.27], [e(5), 126.53, 37.45, 0.36], [s(6) + 0.4, 126.555, 37.43, 0.27], [e(6), 126.56, 37.425, 0.24], [e(9), 126.54, 37.49, 0.32], [s(10) + 0.4, 126.56, 37.5, 0.27], [e(10), 126.575, 37.51, 0.25], [s(11) + 1.2, 126.62, 37.505, 0.29], [e(11), 126.66, 37.49, 0.27], [e(12), 126.7, 37.462, 0.2], [e(12) + 9, 126.7, 37.462, 0.19]],
  OCC: [...OCC.slice(0, 5), [s(0) + 0.6, [37.85, 37.85, 37.9, 37.92, 37.95, 37.95, 37.96, 37.93, 37.72, 37.83, 37.9, 37.88]], [e(0) + 0.2, [37.6, 37.6, 37.6, 37.84, 37.9, 37.9, 37.92, 37.9, 37.72, 37.83, 37.9, 37.88]], [s(4) + 1.2, [37.6, 37.6, 37.6, 37.84, 37.9, 37.9, 37.92, 37.9, 37.72, 37.83, 37.9, 37.88]], [e(5) + 0.4, [37.3, 37.37, 37.53, 37.8, 37.88, 37.88, 37.9, 37.88, 37.72, 37.83, 37.9, 37.88]], [e(9), [37.3, 37.3, 37.4, 37.74, 37.86, 37.87, 37.88, 37.86, 37.7, 37.82, 37.9, 37.88]], [s(11) + 0.6, [37.3, 37.3, 37.37, 37.68, 37.84, 37.86, 37.88, 37.86, 37.7, 37.82, 37.9, 37.88]], [e(12) - 1.2, [37.25, 37.25, 37.3, 37.4, 37.56, 37.7, 37.8, 37.84, 37.7, 37.82, 37.9, 37.88]], [e(12), [37.25, 37.25, 37.3, 37.38, 37.52, 37.68, 37.8, 37.84, 37.7, 37.82, 37.9, 37.88]]],
  ARROWS: [...cut(ARROWS), [s(0) + 1.5, 126.6, 38.05, 126.49, 37.79, -0.15, RED, 3], [s(1) + 0.9, 126.47, 37.68, 126.46, 37.49, 0.14, BLUE, 4.5], [s(1) + 0.4, 126.78, 37.58, 126.5, 37.475, 0.12, BLUE, 5], [s(3) + 1.5, 127.0, 37.6, 127.07, 38.02, -0.08, BLUE, 4.2, 1.5], [s(3) + 1.2, 127.05, 37.58, 127.65, 37.85, -0.1, BLUE, 4.4, 1.5],
    [s(4) + 0.5, 126.2, 37.56, 126.335, 37.465, 0.12, RED, 2], [s(4) + 0.75, 126.18, 37.45, 126.33, 37.452, -0.1, RED, 2]],
  PLACES: [...PLACES.filter(q => q[4] < 45).map(q => q[2] === 'CHUNCHEON' ? late(q, s(4)) : q), late(PLACES.find(q => q[2] === 'YEONCHEON'), s(4)).map((v, i) => i === 5 ? s(0) + 1.1 : v), [126.45, 37.735, 'GANGHWA', '강화도', s(0) + 1.4, e(0), -1, e(6)], [...AIR, 'INCHEON AIRPORT', '인천국제공항', s(1) + 1.0, e(8), 1, e(11)], [...WANG, 'WANGSAN HARBOR', '왕산항', s(4) + 0.3, s(4) + 1.5, -1, e(6)], [...HALL, 'INCHEON CITY HALL', '인천시청', s(11) + 0.6, e(12) - 0.9, 1, 1e9]].map(q => q[2] === 'SEOUL' ? late(q, s(4)) : q),
  // the fine coast fades in over the coarse outline
coast(C, t, span, lw) { const k = t > T1 ? ramp(1.6 - span, 0, 0.45) : 0, o = Math.min(1, k * 8); C.fine = k; if (!k) return; const x = C.x; x.globalAlpha = k; x.fillStyle = '#0a1017'; x.fillRect(126.1, my(38.05), 1.2, my(37.1) - my(38.05)); x.globalAlpha = o; x.fillStyle = '#1c2732'; x.fill(C.geo.nk); x.globalAlpha = o * 0.85; x.fillStyle = '#8f1d24'; x.fill(C.geo.nk); x.globalAlpha = o; x.fillStyle = '#274a6b'; x.fill(C.fineP); x.save(); x.beginPath(); x.rect(126.11, my(38.04), 1.17, my(37.11) - my(38.04)); x.clip(); x.globalAlpha = k; x.strokeStyle = '#6f9cc4'; x.lineWidth = lw(1.4); x.stroke(C.fineP); x.restore(); x.globalAlpha = 1; },
  clips(C, t, span) { const x = C.x, box = new Path2D(); box.rect(120, my(42), 12, my(30) - my(42)); box.rect(126.1, my(38.05), 1.2, my(37.1) - my(38.05)); return C.fine > 0.5 ? [() => { x.clip(box, 'evenodd'); x.clip(C.geo.sk); }, () => x.clip(C.fineP)] : [() => x.clip(C.geo.sk)]; },
  extra(C, t, px, U, span, W, H) {
    const x = C.x; if (t < T1) return; const way = (P, k = 1) => { x.beginPath(); const n = P.length / 2 - 1, q = k * n; for (let i = 0; i <= n; i++) { if (i > q + 1) break; let a = P[i * 2], b = P[i * 2 + 1]; if (i > q) { const f = 1 - (i - q); a = P[i * 2 - 2] + (a - P[i * 2 - 2]) * f; b = P[i * 2 - 1] + (b - P[i * 2 - 1]) * f; } const p = px(a, b); i ? x.lineTo(...p) : x.moveTo(...p); } x.stroke(); }, at = (P, k) => { const n = P.length / 2 - 1, q = cl(k) * n, i = Math.min(n - 1, q | 0), f = q - i; return px(P[i * 2] + (P[i * 2 + 2] - P[i * 2]) * f, P[i * 2 + 1] + (P[i * 2 + 3] - P[i * 2 + 1]) * f); };
    // roads
    const v = ramp(0.75 - span, 0, 0.2); if (v) { x.lineCap = 'round'; x.lineJoin = 'round'; const hot = ramp(t, s(10), s(10) + 0.5); x.globalAlpha = v; x.strokeStyle = '#0a1017'; x.lineWidth = 8 * U; way(ROAD); way(CITY); way(BRIDGE); x.strokeStyle = hot ? '#ffd36a' : '#c9d6e2'; x.lineWidth = (3.4 + 2.2 * hot) * U; way(ROAD); x.lineWidth = 3 * U; x.strokeStyle = '#c9d6e2'; way(CITY);
      const gone = t > s(6) + 0.8; x.lineWidth = 3.4 * U; if (!gone) way(BRIDGE); else { x.setLineDash([9 * U, 11 * U]); x.globalAlpha = v * 0.55; way(BRIDGE); x.setLineDash([]); x.globalAlpha = v; const p = px(126.567, 37.411), r = 8 * U; x.strokeStyle = '#0a1017'; x.lineWidth = 12 * U; x.beginPath(); x.moveTo(...px(126.548, 37.4145)); x.lineTo(...px(126.584, 37.404)); x.stroke(); x.strokeStyle = '#ff6b5e'; x.lineWidth = 4 * U; x.beginPath(); x.moveTo(p[0] - r, p[1] - r); x.lineTo(p[0] + r, p[1] + r); x.moveTo(p[0] + r, p[1] - r); x.lineTo(p[0] - r, p[1] + r); x.stroke(); }
      x.globalAlpha = 1; }
    const lab = (en, ko, lo, la, a, b, side, dy = 0, col = '#fff') => { const k = ramp(t, a, a + 0.35) * (1 - ramp(t, b - 0.4, b)); if (!k) return; const p = px(lo, la); x.globalAlpha = k; C.label(en, ko, p[0] + side * 16 * U, p[1] + dy * U, U, side > 0 ? 'left' : side < 0 ? 'right' : 'center', col); x.globalAlpha = 1; };
    lab('INCHEON BRIDGE', '인천대교', 126.567, 37.411, s(6) + 0.1, e(7), 0, 46, t > s(6) + 0.8 ? '#ffc9c1' : '#fff'); lab('AIRPORT EXPRESSWAY', '인천국제공항고속도로', 126.53, 37.507, s(6) + 0.9, e(6) + 0.4, -1, -14); lab('AIRPORT EXPRESSWAY', '인천국제공항고속도로', 126.53, 37.507, s(10) + 0.1, e(11) + 1, -1, -14, '#ffe2a0');
    // the bridge goes down
    { const u = (t - s(6) - 0.8) / 1.5; if (u > 0 && u < 1) for (let j = 0; j < 3; j++) { const p = px(126.552 + j * 0.015, 37.414 - j * 0.004), k = cl(u * 1.4 - j * 0.15); if (k <= 0) continue; x.globalAlpha = 1 - k; x.fillStyle = '#ffb45a'; x.beginPath(); x.arc(p[0], p[1], (6 + 44 * k) * U, 0, 7); x.fill(); x.strokeStyle = '#ffe2a0'; x.lineWidth = 3 * U; x.beginPath(); x.arc(p[0], p[1], (10 + 90 * k) * U, 0, 7); x.stroke(); } x.globalAlpha = 1; }
    // people and soldiers on their way to the airport
    if (t > s(1) + 0.8 && t < s(2) + 0.2) { const o = ramp(t, s(1) + 0.8, s(1) + 1.4), G = [[126.45, 37.7], [126.42, 37.62], [126.44, 37.55], AIR].flat(), P = [...ROAD].reduce((a, _, i, r) => i % 2 ? a : [r[i], r[i + 1], ...a], []); x.fillStyle = '#eaf4ff'; for (let j = 0; j < 26; j++) { const k = ((t - s(1)) * 0.16 + j / 13) % 1, p = at(j & 1 ? G : P, k); x.globalAlpha = o * Math.min(1, 5 * (1 - k), 8 * k); x.beginPath(); x.arc(p[0] + Math.sin(j * 7) * 5 * U, p[1] + Math.cos(j * 5) * 5 * U, 2.6 * U, 0, 7); x.fill(); } x.globalAlpha = 1; }
    // supplies: a flood to the north-east, a trickle to the airport
    { const k = ramp(t, s(3) + 1.3, s(3) + 1.8) * (1 - ramp(t, e(3), e(3) + 0.4)); if (k) { const go = (a, b, n, r) => { for (let j = 0; j < n; j++) { const f = ((t * 0.42 + j / n) % 1), p = px(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f); x.globalAlpha = k * Math.min(1, 6 * f, 6 * (1 - f)); x.fillStyle = '#dff0ff'; x.fillRect(p[0] - r * U, p[1] - r * U, 2 * r * U, 2 * r * U); } }; go([127.0, 37.6], [127.07, 38.02], 7, 4); go([127.05, 37.58], [127.65, 37.85], 8, 4); x.globalAlpha = k * 0.8; x.strokeStyle = BLUE; x.lineWidth = 2 * U; x.setLineDash([5 * U, 9 * U]); x.lineDashOffset = -t * 10; x.beginPath(); x.moveTo(...px(126.9, 37.56)); x.lineTo(...px(126.5, 37.475)); x.stroke(); x.setLineDash([]); go([126.9, 37.56], [126.5, 37.475], 1, 2.6); x.globalAlpha = k; C.big('SUPPLIES', '보급', W * 0.2, H * 0.24, U * 0.8, '#bfe0fb'); x.globalAlpha = 1; } }
    // straight across the expressway, into the city
    if (t > s(11)) { const k = ramp(t, s(11) + 0.2, e(11) - 1.4), c = ramp(t, e(11) - 1.5, e(12) - 1.2); x.lineCap = 'round'; x.strokeStyle = RED; x.lineWidth = 8 * U; way(ROAD, k); if (c) way(CITY, c); const p = c ? at(CITY, c) : at(ROAD, k); x.fillStyle = '#ffd9d2'; x.beginPath(); x.arc(p[0], p[1], 8 * U, 0, 7); x.fill(); }
    if (t > s(12)) { const h = 5 * cl((t - s(12)) / (e(12) - 1.0 - s(12))), k = ramp(t, s(12), s(12) + 0.3), m = Math.floor(h * 60); x.globalAlpha = k; C.big(`${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, '상륙 후 시간 · HOURS', W * 0.25, H * 0.27, U, '#ffb3a8'); x.globalAlpha = 1; }
  },
};

const MOUTH = '22995123676334411543110000000000278555665213553259430257642111000000791173376412100015310244941168305741154310087311100000000000496172756764531156310000000494135985210000';   // how loud he speaks on the carrier, 20 times a second
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a);
const tm = (hex, o = {}) => new THREE.MeshToonMaterial({ color: hex, gradientMap: toonRamp, ...o });
function nkFlag() { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#024fa2'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#fff'; x.fillRect(0, 21, 256, 86); x.fillStyle = '#ed1c27'; x.fillRect(0, 25, 256, 78); x.fillStyle = '#fff'; x.beginPath(); x.arc(85, 64, 29, 0, 7); x.fill(); x.fillStyle = '#ed1c27'; x.beginPath(); for (let i = 0; i < 10; i++) { const r = i & 1 ? 10.6 : 27.5, a = -Math.PI / 2 + i * Math.PI / 5; x.lineTo(85 + Math.cos(a) * r, 64 + Math.sin(a) * r); } x.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
// a plain low-poly civilian: coat, trousers, hair; legs and arms swing when he runs
const COATS = [0xb8483e, 0x3f6f9e, 0xd8a53a, 0x5d8a5a, 0x7d5a8c, 0xc9c2b4, 0x2f3e55, 0xa8643a], SKIN = 0xe2b48f;
function civilian(i) {
  const G = new THREE.Group(), coat = tm(COATS[i % 8]), pants = tm([0x2b3038, 0x4a4238, 0x38475a][i % 3]), skin = tm(SKIN), hair = tm([0x1d1a19, 0x2a211c, 0x8a8580][i % 5 === 4 ? 2 : i % 2]), k = i % 6 === 5 ? 0.72 : 0.95 + (i % 3) * 0.04, put = (g, m, x, y, z, p = G) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
  put(new THREE.CylinderGeometry(0.17, 0.23, 0.62, 8), coat, 0, 1.13, 0).scale.z = 0.75; put(new THREE.SphereGeometry(0.175, 8, 6), coat, 0, 1.42, 0).scale.set(1.12, 0.5, 0.75); put(new THREE.SphereGeometry(0.115, 9, 7), skin, 0, 1.62, 0.01).scale.y = 1.15; put(new THREE.SphereGeometry(0.13, 9, 7, 0, 6.3, 0, i % 2 ? 1.9 : 1.55), hair, 0, 1.645, -0.015); if (i % 3 === 0) put(new THREE.BoxGeometry(0.3, 0.36, 0.16), tm(0x55606c), 0, 1.2, -0.23);
  const limb = (x, y, len, r, m, end) => { const p = new THREE.Group(); p.position.set(x, y, 0); G.add(p); put(new THREE.CylinderGeometry(r, r * 0.8, len, 6), m, 0, -len / 2, 0, p); end && put(new THREE.BoxGeometry(...end[0]), end[1], 0, -len - 0.02, end[2], p); return p; };
  G.legs = [limb(-0.095, 0.86, 0.8, 0.085, pants, [[0.11, 0.09, 0.25], hair, 0.05]), limb(0.095, 0.86, 0.8, 0.085, pants, [[0.11, 0.09, 0.25], hair, 0.05])]; G.arms = [limb(-0.23, 1.4, 0.56, 0.06, coat, [[0.07, 0.1, 0.08], skin, 0]), limb(0.23, 1.4, 0.56, 0.06, coat, [[0.07, 0.1, 0.08], skin, 0])]; G.scale.setScalar(k); G.ph = i * 1.7; return G;
}
const pose = (c, t, run) => { const w = Math.sin(t * 10 + c.ph) * run; c.legs[0].rotation.x = w * 0.9; c.legs[1].rotation.x = -w * 0.9; c.arms[0].rotation.x = -w * 0.8; c.arms[1].rotation.x = w * 0.8; };
const sit = c => { for (const l of c.legs) l.rotation.x = -1.45; c.arms[0].rotation.x = -0.9; c.arms[1].rotation.x = -0.9; };

export class Cine6 extends Cine {
  constructor(g) { super(g, STORY); this.fineP = rings(COAST, 10000); this.aud2 = VOICE ? track(VOICE) : null; this.aud.preload(); if (this.aud2) this.aud2.preload(); this.seen = false; this.shot = null; this.grp = null; this.shotsList = SHOTS; this.old = document.createElement('canvas'); this.old.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;opacity:0;z-index:0'; this.bgm2 = track('bgm_opening', true); this.dark = document.createElement('div'); this.dark.style.cssText = 'position:absolute;inset:0;background:#05080b;opacity:0;z-index:0'; this.el.insertBefore(this.dark, this.el.firstChild); this.el.insertBefore(this.old, this.dark); }
  get covers() { return !this.shot; }
  start() { if (this.seen) return false; this.seen = true; this.made = 0; super.start(() => {}); this.over = false; this.fire = []; this.mixT = 0; this.old.style.opacity = 0; return true; }
  stop() { if (!this.on) return; if (this.aud2) this.aud2.stop(); if (this.bgm2.playing()) this.bgm2.fade(0.6); else this.bgm2.stop(); super.stop(false); this.strike(); this.done && this.done(); }
  pause() { super.pause(); this.bgm2.stop(); if (this.aud2) this.aud2.stop(); }
  // one picture melts into the next: the last one is kept on a canvas of its own and fades away
  keep(was3) {
    const g = this.g, o = this.old, W = Math.min(this.lite ? 960 : 1280, innerWidth) | 0, H = W * innerHeight / innerWidth | 0; if (o.width !== W || o.height !== H) { o.width = W; o.height = H; }
    try { const x = o.getContext('2d'); if (was3) { g.render(); x.drawImage(g.renderer.domElement, 0, 0, W, H); if (was3 === 'evac') x.drawImage(this.cv, 0, 0, W, H); } else x.drawImage(this.cv, 0, 0, W, H); this.mixT = 0.65; } catch (e) { this.mixT = 0; }
  }
  update(dt, inp) {
    if (!this.on) return; const A = this.aud, B = this.aud2, g = this.g;
    if (this.t < T1) { if (A.playing()) this.clock(A, dt); else if (A.loading() && this.wait < 8) this.wait += dt; else { A.play(this.t); this.t += dt; } }
    else { if (A.playing()) A.stop(); if (this.t < TB) this.t += dt; else if (B && B.playing()) this.clock(B, dt, TB); else if (!(B && B.loading() && this.wait < 8)) { if (B) B.play(this.t - TB); this.t += dt; } }
    if (inp && inp.skip && this.t > 0.3) return this.stop(); const t = this.t; if (t >= END) return this.stop();
    if (t < 90) { if (!this.bgm.playing() && !this.bgm.loading()) this.bgm.play(t); this.bgm.level(t > 29.75 && t < 31.9 ? 0 : 0.25); } else { if (this.bgm.playing()) this.bgm.fade(4); if (!this.bgm2.playing() && !this.bgm2.loading()) this.bgm2.play(t - 84); this.bgm2.level(0.25); }   /* the music is 95 seconds long: its beginning comes in under its end */
    const S = this.S.SUBS; let n = -1; for (let i = 0; i < S.length; i++) if (t >= S[i][0] && t < S[i][1]) n = i; if (n !== this.sub) { this.sub = n; this.en.textContent = n < 0 ? '' : S[n][2]; this.ko.textContent = n < 0 ? '' : S[n][3]; const q = this.en.parentNode; q.classList.remove('new'); if (n >= 0) { void q.offsetWidth; q.classList.add('new'); } }
    if (B && t > 15 && t < T1) B.loading(); if (t > 70 && t < 90) this.bgm2.loading();   /* decoded before it is needed */
    this.prepare(); let sh = null, k = 0; for (const q of SHOTS) { if (t >= q[1] && t < q[2]) sh = q; if (q[0] === 'fire') k = Math.max(1 - Math.abs(t - q[1]) / 0.3, 1 - Math.abs(t - q[2]) / 0.4); } this.dark.style.opacity = ss(cl(k));   /* black only around the shooting; everything else melts */
    if (this.mixT > 0) { this.mixT -= dt; this.old.style.opacity = ss(cl(this.mixT / 0.65)); }
    if ((sh && sh[0]) !== (this.shot && this.shot[0])) { if (k < 0.5) this.keep(this.shot && this.shot[0]); this.shot = sh; this.cv.style.display = sh ? 'none' : 'block'; this.enter(sh && sh[0]); this.drawT = 0; if (sh && sh[0] === 'evac') this.cv.style.display = 'block'; }
    if (this.shot) this.play3(dt, t); else if ((this.drawT -= dt) <= 0) { this.drawT = this.lite ? 1 / 21 : 1 / 31; this.draw(t); this.cv.style.opacity = 1; }
    if (this.t > s(6) + 0.8 && !this.bang) { this.bang = true; this.hear('boom', 14); }
  }
  // ---------------- people and machines, made a few at a time while the map is on ----------------
  prepare() {
    const g = this.g, M = g.mission; if (this.t < 6 && !this.shot) return; if (!this.grp) { this.grp = new THREE.Group(); g.scene.add(this.grp); this.nk = []; this.rok = []; this.civ = []; this.cars = []; this.boats = []; this.cast = {}; }
    const jobs = this.jobs || (this.jobs = [...Array(26).fill('nk'), ...Array(14).fill('rok'), ...Array(16).fill('civ'), 'cole', 'kang', 'miller', 'car', 'car', 'car', 'boat', 'boat', 'boat', 'far', 'bags']); if (this.made >= jobs.length) return; if (!this.shot && (this.mkT = (this.mkT || 0) + 1) % 4) return;
    for (let q = this.shot ? 99 : 1; q > 0 && this.made < jobs.length; q--) { const j = jobs[this.made++], n = this.made;
      if (j === 'nk' || j === 'rok' || j === 'cole' || j === 'kang' || j === 'miller') { const u = M.unit(j, 0, 0, 0, {}); u.root.visible = false; u.film = true; g.scene.add(u.root); if (j === 'nk') this.nk.push(u); else if (j === 'rok') this.rok.push(u); else this.cast[j] = u; }
      else if (j === 'civ') { const c = civilian(n); c.visible = false; this.grp.add(c); this.civ.push(c); }
      else if (j === 'car') { const v = makeJeep(g, V(0, 0, 0), 0, '험비', true); v.film = true; if (!v.root.parent) g.scene.add(v.root); v.root.visible = false; this.cars.push(v.root); }
      else if (j === 'boat' || j === 'far') this.boat(j === 'far'); else if (j === 'bags') { const m = tm(0xb59a6a), b = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.24, 0.36), m, 210), X = new THREE.Matrix4(); let i = 0; for (const [x0, w] of [[-13, 7], [-2, 6], [8, 7]]) for (let r = 0; r < 4; r++) for (let c = 0; c < Math.round(w / 0.64) - (r & 1); c++) if (i < 210) b.setMatrixAt(i++, X.makeTranslation(x0 + c * 0.64 + (r & 1) * 0.32, 0.12 + r * 0.24, 0)); b.count = i; b.position.set(0, heightAt(0, 46.2), 46.2); b.visible = false; this.grp.add(b); this.bags = b; } }
  }
  boat(far) {
    const g = this.g; if (!this.flagT) { this.flagT = nkFlag(); this.flagM = new THREE.MeshToonMaterial({ map: this.flagT, gradientMap: toonRamp, side: THREE.DoubleSide }); this.boatM = new THREE.MeshToonMaterial({ vertexColors: true, color: 0x93a07e, gradientMap: toonRamp }); this.poleM = tm(0x8f969c); }
    for (let i = 0; i < (far ? 7 : 1); i++) { const G = new THREE.Group(); G.rotation.order = 'YXZ'; const b = new THREE.Mesh(far ? heliPart('lcaclo') : g.lcacGeo, this.boatM); G.add(b); G.flags = [];
      const flag = (x, y, z, w, h, ry, wave) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h, wave ? 10 : 1, 1).translate(wave ? w / 2 : 0, 0, 0), this.flagM); o.position.set(x, y, z); o.rotation.y = ry; o.userData.outlineParameters = { visible: false }; G.add(o); if (wave) G.flags.push(o); };
      for (const q of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 6.6, 5), this.poleM); p.position.set(q * 6.2, 6.6, -5.2); G.add(p); flag(q * 6.2, 8.9, -5.2, 3.6, 1.8, Math.PI / 2 * 0 - Math.PI / 2, true); } G.visible = false; G.far = far; this.grp.add(G); this.boats.push(G); }
  }
  strike() { const g = this.g; this.shot = null; for (const v of this.hid || []) v.visible = true; this.hid = null; for (const u of [...(this.nk || []), ...(this.rok || []), ...Object.values(this.cast || {})]) g.scene.remove(u.root); for (const c of this.cars || []) g.scene.remove(c); if (this.grp) g.scene.remove(this.grp); this.nk = this.rok = this.civ = this.cars = this.boats = null; this.grp = null; this.jobs = []; const m = g.camera; m.fov = g.settings.fov || 72; m.updateProjectionMatrix(); }
  enter(k) {
    if (!k) return; const g = this.g, on = (o, x, z, yaw) => { (o.root || o).visible = true; const y = heightAt(x, z); if (o.pos) { o.pos.set(x, y, z); o.yaw = yaw; o.root.position.copy(o.pos); o.root.rotation.y = yaw; } else { o.position.set(x, y, z); o.rotation.y = yaw; } return o; }; this.set = k; this.act = []; this.fT = 0; this.bT = 0.5;
    this.prepare(); for (const u of [...this.nk, ...this.rok, ...Object.values(this.cast)]) { u.root.visible = false; } for (const c of [...this.civ, ...this.cars, ...this.boats]) c.visible = false; this.bags.visible = k === 'fort'; const A = (u, o) => this.act.push({ u, ...o });
    if (k === 'fort') { [[-11, 47.4], [-8.2, 47.3], [-1, 47.4], [1.6, 47.3], [9.6, 47.4], [12.4, 47.3]].forEach(([x, z], i) => A(on(this.rok[i], x, 45.2, 0), { an: 'CrouchAim' })); [[-5.4, 43.6, 0.3], [4.9, 43.2, -0.2], [6.2, 42.4, 0.4], [-14.6, 43.4, 0.2]].forEach(([x, z, y], i) => A(on(this.rok[6 + i], x, z, y), { an: 'Idle', low: 1 })); on(this.cars[0], -19, 44.5, 0.35); on(this.cars[1], 17.5, 44.5, -0.4); this.civ.slice(0, 7).forEach((c, i) => { on(c, -9 + i * 2.7, 37.5 + (i % 3) * 1.1, i * 1.1); pose(c, 0, 0); }); }
    if (k === 'land') { this.boats.forEach((b, i) => { on(b, -900, 0, 0); b.k = i; }); this.nk.forEach((u, i) => A(u, { an: 'Run', men: i })); this.rok.slice(0, 6).forEach((u, i) => A(on(u, -737 + (i % 2) * 1.5, -78 + i * 5.4, -Math.PI / 2), { an: 'CrouchAim', gun: 'm4' })); }
    if (k === 'evac') { this.cars.forEach(c => on(c, 300, 52, Math.PI / 2)); this.civ.forEach(c => on(c, 300, 52, Math.PI / 2)); this.nk.slice(0, 12).forEach((u, i) => A(u, { an: 'Run', chase: i })); this.rok.slice(0, 3).forEach((u, i) => A(u, { an: 'Run', esc: i })); }
    if (k === 'fire') this.nk.slice(0, 8).forEach((u, i) => A(on(u, -12 + i * 1.75, 42.6 + (i % 2) * 0.7 + Math.sin(i * 3) * 0.3, 0.62), { an: 'Idle', gun: 'ak', t0: 0.25 + (i % 3) * 0.12 }));
    if (k === 'deck') { this.hid = []; for (const u of [...(g.mission.buddies || []), ...(g.mission.pax || []).map(q => q.e)]) if (u.root.visible) { u.root.visible = false; this.hid.push(u.root); } const C = this.cast; A(on(C.cole, -1279, 34, Math.PI / 2), { an: 'Idle', low: 1, who: 'cole' }); A(on(C.kang, -1280.3, 31.7, Math.PI / 2), { an: 'Idle', low: 1 }); A(on(C.miller, -1280.4, 36.4, Math.PI / 2), { an: 'Idle', low: 1 }); this.rok.slice(0, 12).forEach((u, i) => A(on(u, -1273.4 + Math.floor(i / 4) * 2.2, 30.4 + (i % 4) * 2.2 + (Math.floor(i / 4) % 2) * 0.8, -Math.PI / 2), { an: 'Idle', low: 1, run: i })); }
  }
  shotAt(p, far) { const c = this.g.camera.position; return Math.max(far || 7, p.distanceTo(c) * 1.3); }
  /* one explosion */
  boom(x, z, y) { const g = this.g, p = V(x, y ?? Math.max(0.2, heightAt(x, z)), z); g.fx.explosion(p); this.hear('boom', this.shotAt(p, 16)); }
  hear(k, d) { sfx[k](d); if (window.SFXLOG) window.SFXLOG.push([+this.t.toFixed(3), k, +d.toFixed(1)]); }
  play3(dt, t) {
    const g = this.g, c = g.camera, k = this.set, q = this.shot, u = t - q[1], look = (x, y, z, a, b, d, f) => { c.position.set(x, y, z); c.lookAt(a, b, d); if (c.fov !== f) { c.fov = f; c.updateProjectionMatrix(); } }, m = (a, b, f) => a + (b - a) * ss(f), H = heightAt;
    if (k === 'fort') { const f = u / (q[2] - q[1]), y = H(8, 60); look(m(33, 25, f), y + m(2.2, 3.0, f), m(69, 66, f), m(-1, -3, f), y + 5.0, 32, 44); }
    if (k === 'land') this.landing(dt, u, look, m);
    if (k === 'evac') this.evac(dt, u, look, m, t);
    if (k === 'fire') { const f = u / (q[2] - q[1]), y = H(-4, 48); look(m(3.4, 2.2, f), y + 1.25, m(47.6, 46.6, f), -8.5, y + 1.55, 41.6, 40); }
    if (k === 'deck') { const y = H(-1279, 34); if (t < s(14) - 0.2) look(-1266.5, y + m(2.6, 2.3, u / 2.4), m(29, 30.6, u / 2.4), -1279, y + 1.5, 34.2, 38); else if (t < s(15) - 0.15) { const f = (t - s(14)) / 5.4; look(m(-1276.4, -1276.9, f), y + 1.62, m(35.0, 34.7, f), -1279, y + 1.4, 34.05, 34); } else { const f = (t - s(15)) / 3.2; look(-1284.5, y + 2.5, m(29.5, 30.6, f), -1258, y + 2.4, 38, 52); } }
    // soldiers
    for (const a of this.act) { const e = a.u, r = e.root; if (!r.visible) continue; let sp = 1;
      if (a.run !== undefined && t > s(15) + 0.35 + (a.run % 4) * 0.12) { a.an = 'Run'; a.low = 0; const tx = -1246, tz = 40 + (a.run % 4) * 1.6, dx = tx - e.pos.x, dz = tz - e.pos.z, d = Math.hypot(dx, dz); e.yaw += Math.atan2(Math.sin(Math.atan2(dx, dz) - e.yaw), Math.cos(Math.atan2(dx, dz) - e.yaw)) * Math.min(1, dt * 7); if (d > 1) { e.pos.x += Math.sin(e.yaw) * 4.6 * dt; e.pos.z += Math.cos(e.yaw) * 4.6 * dt; } }
      e.play(a.an, { fade: 0.18, speed: sp }); r.position.copy(e.pos); r.rotation.y = e.yaw; const d = c.position.distanceTo(e.pos); if ((a.lod = (a.lod || 0) - dt) <= 0) { a.lod = 0.5; e.applyLod(d); } e.offView = false; e.poseN = u < 0.5 ? 1 : Math.min(2, e.poseN); if (u < 0.1) e.fresh = -99; e.mixer.update(dt); if (d < 16) grip(e); if (a.low) lowGun(e, 1);
      if (a.who) { const i = L.findIndex(w => t >= w[0] && t < w[1]); const on = i >= 0, ph = Math.sin(t * 2.3); if (e.bones) { e.bones.head.rotation.y += 0.16 * ph; e.bones.head.rotation.x += on ? 0.05 * Math.sin(t * 5.3) : 0; } faceTick(e, dt, on, t, VOICE && k === 'deck' ? +(MOUTH[Math.floor((t - s(13)) * 20)] || 0) / 9 : -1); } else if (e.side !== 'nk' && e.side !== 'rok' && !this.lite) faceTick(e, dt, false, t);
      if (a.gun && u > (a.t0 || 0)) { a.cd = (a.cd ?? Math.random() * 0.5) - dt; if (a.cd <= 0) { a.b = (a.b || 0) - 1; if (a.b <= 0) { a.b = 3 + (Math.random() * 5 | 0); a.cd = k === 'fire' ? 0.18 + Math.random() * 0.3 : 0.4 + Math.random() * 0.8; } else a.cd = 0.1; r.updateMatrixWorld(true); const w = e.muzzleWorld(V()), dir = V(Math.sin(e.yaw + rnd(-0.03, 0.03)), rnd(-0.025, 0.02), Math.cos(e.yaw + rnd(-0.03, 0.03))); g.fx.sprite(g.fx.flashTex, w, 0.6, 0.05, { add: true }); g.fx.muzzle(w, 0.9); g.fx.tracer(w, w.clone().addScaledVector(dir, 70)); this.hear(a.gun === 'ak' ? 'ak' : 'm4far', this.shotAt(w, 12)); } } }
    // the world goes on around them
    c.updateMatrixWorld(); g.fx.update(dt); if (g.icn) g.icn.update(dt, c.position, g.scene.fog.far); if (g.deco) g.deco.update(c.position, g.scene.fog.far); if (g.sky) g.sky.position.copy(c.position); if (g.snow) g.snow.update(dt, true, false, g.renderer.domElement.height); if (g.q.shadows) { const p = c.position; g.sun.position.set(p.x + 30, 45, p.z - 55); g.sun.target.position.set(p.x, 0, p.z); }
  }
  // the North Koreans come ashore: boats out of the haze, ramps down, straight up the beach
  landing(dt, u, look, m) {
    const g = this.g, T = u, HIT = 2.55; for (const b of this.boats) { const i = b.k, far = b.far, z0 = far ? -190 + (i - 3) * 46 : [-62, -84, -38][i], stop = far ? -806 - (i % 3) * 9 : [-782, -786, -789][i], arr = far ? 4.6 + (i % 3) * 0.8 : HIT + [0, 0.55, 0.9][i], d = Math.max(0, arr - T), x = stop - (d > 1.2 ? (d - 1.2) * 23 + 12 : d * d * 8.5), gx = Math.max(0, heightAt(x, z0)), gf = Math.max(0, heightAt(x + 14, z0)), gb = Math.max(0, heightAt(x - 14, z0)); b.position.set(x, Math.max(0.12, (gx * 2 + gf + gb) / 4) + (gx > 0 ? 0 : 0.14 * Math.sin(T * 2.4 + i)), z0); b.rotation.set(Math.atan2(gf - gb, 28), -Math.PI / 2, 0.014 * Math.sin(T * 1.7 + i));
      for (const f of b.flags) { const p = f.geometry.attributes.position; for (let j = 0; j < p.count; j++) { const w = p.getX(j); p.setZ(j, Math.sin(T * 9 - w * 2.4 + i) * 0.12 * w); } p.needsUpdate = true; f.rotation.y = 1.15 - 0.2 * Math.sin(T); } if (d > 0 && Math.random() < dt * (far ? 4 : 14)) g.fx.sprite(g.fx.dustTex, V(x - 13 + rnd(-3, 3), 0.7, z0 + rnd(-7, 7)), 2.6, 0.9, { grow: 2, rise: 0.8 }); }
    for (const a of this.act) if (a.men !== undefined) { const i = a.men, b = this.boats[i % 3], go = HIT + 0.02 + [0, 0.55, 0.9][i % 3] + Math.floor(i / 6) * 0.42 + (i % 2) * 0.14, r = T - go, e = a.u; if (r < 0) { e.root.visible = false; continue; } if (!e.root.visible) { e.root.visible = true; a.lane = ((i * 7) % 6 - 2.5) * 1.1; a.sp = rnd(4.6, 5.6); } const z0 = b.position.z, x = b.position.x + 12 + r * a.sp, z = z0 + a.lane * Math.min(1.9, 0.75 + r * 0.35) + (i % 3 - 1) * r * 0.4; const gy = heightAt(x, z); e.pos.set(x, Math.max(gy, r < 0.6 ? b.position.y + 1.3 * (1 - r / 0.6) : gy), z); e.yaw = Math.PI / 2 + (i % 3 - 1) * -0.08; if (r > 1.0) a.gun = i % 3 ? null : 'ak'; }
    if ((this.bT -= dt) <= 0) { this.bT = rnd(0.35, 1.1); const z = rnd(0, 1) < 0.5 ? rnd(-135, -98) : rnd(-20, 14); this.boom(rnd(-796, -748), z); }
    if (T < 2.35) look(m(-772, -775, T / 3), 3.1, m(-40, -43, T / 3), -835, 3.4, -66, m(46, 42, T / 3)); else { const f = (T - 2.35) / 4.4; look(m(-756, -751.5, f), heightAt(-752, -52) + 1.9, m(-51.5, -53, f), m(-782, -774, f), heightAt(-776, -66) + 2.3, -68, 52); }
  }
  // Humvees full of people race down the expressway; the enemy is already on it
  evac(dt, u, look, m, t) {
    const g = this.g, X = 250 + u * 12.5, late_ = t > s(8) - 0.1, y0 = heightAt(X, 55); const R = this.cars; R.forEach((c, i) => { const x = X - i * 14.5, z = [51.4, 57.6, 52.2][i]; c.position.set(x, heightAt(x, z), z); c.rotation.set(0, Math.PI / 2, 0.01 * Math.sin(u * 7 + i)); if (Math.random() < dt * 6) g.fx.sprite(g.fx.dustTex, V(x - 3, heightAt(x, z) + 0.3, z + rnd(-1, 1)), 1.2, 0.7, { grow: 1.8, rise: 0.4 }); });
    this.civ.forEach((c, i) => { if (i < 12) { const v = R[i % 3], n = Math.floor(i / 3); c.position.set(v.position.x + SEAT[n][0], v.position.y + SEAT[n][1], v.position.z + SEAT[n][2]); c.rotation.y = SEAT[n][3]; sit(c); } else { const j = i - 12, x = 262 + j * 3.3 + u * 4.2, z = 47.0 + (j % 3) * 0.9; c.position.set(x, heightAt(x, z), z); c.rotation.y = Math.PI / 2 + 0.05 * Math.sin(j); pose(c, u, 1); } });
    for (const a of this.act) { const e = a.u; e.root.visible = true; if (a.chase !== undefined) { const i = a.chase, x = X - 66 + Math.floor(i / 4) * -5 + (i % 4) * 1.4 + u * -3.5, z = 49 + (i % 4) * 3.4 + (i % 3); e.pos.set(x, heightAt(x, z), z); e.yaw = Math.PI / 2; a.gun = i % 2 ? null : 'ak'; } else { const x = 259 + a.esc * 9 + u * 4.0, z = 45.6; e.pos.set(x, heightAt(x, z), z); e.yaw = Math.PI / 2; } }
    if (late_ && (this.bT -= dt) <= 0) { this.bT = rnd(0.5, 1.1); this.boom(X - rnd(48, 78), rnd(44, 66)); }
    if (!late_) look(X + m(5.5, 2.5, u / 4), y0 + 2.7, 62.4, X - m(6, 4.5, u / 4), y0 + 1.9, 53, 50); else { const f = (t - s(8)) / 5; look(X + m(13, 10, f), y0 + m(2.6, 3.2, f), m(56.2, 55, f), X - 40, y0 + 1.2, 54, 40); }
    // one in four
    const x = this.x, cv = this.cv, W = Math.min(this.lite ? 960 : 1280, innerWidth) | 0, H = W * innerHeight / innerWidth | 0; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H); cv.style.opacity = 1; const k = ramp(t, s(8) + 1.7, s(8) + 2.1); if (!k) return; const U = W / 1280, gone = ramp(t, s(8) + 2.5, s(8) + 3.3);
    const cx = W / 2, cy = H * 0.215; x.globalAlpha = 0.72 * k; x.fillStyle = '#070b10'; x.fillRect(cx - 330 * U, cy - 62 * U, 660 * U, 124 * U);
    for (let i = 0; i < 4; i++) { const px = cx - 268 * U + i * 66 * U, py = cy - 26 * U, a = i ? 1 - 0.7 * gone : 1; x.globalAlpha = k * a; x.fillStyle = i ? '#c7d0d9' : '#6fc3ff'; x.beginPath(); x.arc(px, py, 12 * U, 0, 7); x.fill(); x.beginPath(); x.roundRect(px - 17 * U, py + 16 * U, 34 * U, 44 * U, [15 * U, 15 * U, 5 * U, 5 * U]); x.fill(); } x.globalAlpha = k; this.big('1 in 4', '대피에 성공한 민간인', cx + 166 * U, cy - 14 * U, U * 0.8, '#cfe9ff'); x.globalAlpha = 1;
  }
}
const SEAT = [[-1.0, 1.75, 0.85, 0.2], [-1.9, 1.75, 0.8, -0.3], [-1.5, 1.75, -0.8, Math.PI], [-2.5, 1.7, 0.1, -Math.PI / 2]];   // on the edge of the roof, legs over the side
