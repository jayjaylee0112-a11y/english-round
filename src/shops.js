// Street life of Seoul: shop fronts, Korean sign boards, food stalls. One shared sign atlas, so a whole street costs one extra draw call.
import * as THREE from 'three';

const H = [ // horizontal boards: text, background, ink, small line
  ['할매국밥', '#b3261e', '#fff', '24시간'], ['명동 칼국수', '#f2e6c9', '#7a1f12', 'SINCE 1978'], ['한강 치킨', '#f4b400', '#3a1500', 'CHICKEN & BEER'], ['종로 분식', '#e8452c', '#fff', '떡볶이 · 튀김 · 순대'],
  ['왕만두', '#7a1f12', '#ffe9a8', 'DUMPLINGS'], ['24시 편의점', '#0b6e4f', '#fff', 'CONVENIENCE STORE'], ['온누리 약국', '#ffffff', '#0a7a3b', 'PHARMACY'], ['용산 PC방', '#141a33', '#6cf3ff', 'INTERNET CAFE'],
  ['별빛 노래방', '#3a1259', '#ff9bf5', 'KARAOKE'], ['골목 커피', '#2b2320', '#f3dfc0', 'COFFEE'], ['미소 미용실', '#fbd6df', '#8a2445', 'HAIR SALON'], ['후암 부동산', '#f7f7f2', '#1a4fa0', '매매 · 전세 · 월세'],
  ['남산 돈까스', '#ffd54a', '#6b1d0a', 'PORK CUTLET'], ['삼겹살 한판', '#a3231b', '#fff3cf', 'KOREAN BBQ'], ['마을 김밥', '#ff7a1a', '#fff', 'GIMBAP'], ['평양냉면', '#e9f1f5', '#12507a', 'COLD NOODLES'],
  ['동해 횟집', '#0e5a8a', '#fff', 'SEAFOOD'], ['우리동네 빵집', '#f5e2c0', '#6a3b14', 'BAKERY'], ['백양 세탁소', '#ffffff', '#1b6fb8', 'LAUNDRY'], ['서울 철물', '#2f5d3a', '#fff', '열쇠 · 공구'],
  ['한빛 서점', '#22405e', '#fff', 'BOOKS'], ['튼튼 치과', '#e6f6fb', '#0d6f8c', 'DENTAL CLINIC'], ['호랑이 태권도', '#ffffff', '#c41f1f', 'TAEKWONDO'], ['ABC 영어학원', '#ffe24a', '#15357a', 'ENGLISH ACADEMY'],
  ['족발 · 보쌈', '#6a1410', '#ffe1a0', '배달 됩니다'], ['시청 호프', '#3b2a12', '#ffcf5a', 'BEER HOUSE'], ['추억 사진관', '#20242b', '#fff', 'PHOTO STUDIO'], ['꿈나무 문구', '#ff9ec2', '#5a1138', 'STATIONERY'],
  ['남대문 안경', '#ffffff', '#222', 'OPTICAL'], ['장미 꽃집', '#fff0f4', '#c2185b', 'FLOWERS'], ['설렁탕', '#f4ead2', '#8a1a10', 'OX BONE SOUP'], ['해장국', '#c0392b', '#fff7dc', '아침 식사 됩니다'],
  ['순두부찌개', '#d7261e', '#fff', 'TOFU STEW'], ['짜장 · 짬뽕', '#c81912', '#ffe14d', '중화요리'], ['기사식당', '#1f7a3a', '#fff', '주차 가능'], ['남산 기념품', '#5a2d82', '#ffe9b0', 'SOUVENIRS']];
const VT = [['치킨', '#f4b400', '#3a1500'], ['약', '#ffffff', '#0a7a3b'], ['노래방', '#5a1a86', '#ffd0fb'], ['PC방', '#10183a', '#6cf3ff'], ['국밥', '#b3261e', '#fff'], ['커피', '#2b2320', '#f3dfc0'], ['고기', '#8e1b14', '#ffe1a0'], ['미용실', '#d64a7a', '#fff'],
  ['병원', '#0d6f8c', '#fff'], ['학원', '#1a4fa0', '#ffe24a'], ['호프', '#4a3210', '#ffcf5a'], ['당구장', '#0f5c3a', '#fff'], ['횟집', '#0e5a8a', '#fff'], ['분식', '#e8452c', '#fff'], ['찜질방', '#7a3b12', '#ffe9c0'], ['안경', '#f5f5f0', '#222']];
export const SHOP = { mat: null, ready: false };
const F = (s, b = 900) => `${b} ${s}px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif`;
// atlas (1024 units): 4 x 9 boards of 256x72 on top, 16 vertical boards of 64x208 below, then shop-window strips
export function initShops(hi) {
  const K = hi ? 2 : 1, cv = document.createElement('canvas'); cv.width = cv.height = 1024 * K; const x = cv.getContext('2d'); x.scale(K, K); x.fillStyle = '#222'; x.fillRect(0, 0, 1024, 1024);
  const fit = (t, size, w) => { let s = size; do { x.font = F(s); s -= 2; } while (x.measureText(t).width > w && s > 10); };
  x.textAlign = 'center'; x.textBaseline = 'middle';
  H.forEach(([t, bg, ink, sub], i) => { const X = (i % 4) * 256, Y = Math.floor(i / 4) * 72; x.fillStyle = bg; x.fillRect(X, Y, 256, 72); x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 3; x.strokeRect(X + 2, Y + 2, 252, 68); x.fillStyle = ink; fit(t, 40, 236); x.fillText(t, X + 128, Y + 29); x.font = F(13, 700); x.fillText(sub, X + 128, Y + 58); });
  VT.forEach(([t, bg, ink], i) => { const X = i * 64, Y = 648; x.fillStyle = bg; x.fillRect(X, Y, 64, 208); x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 3; x.strokeRect(X + 3, Y + 3, 58, 202); x.fillStyle = ink; const n = [...t]; const s = Math.min(46, 170 / n.length); x.font = F(s); n.forEach((c, k) => x.fillText(c, X + 32, Y + 104 + (k - (n.length - 1) / 2) * s * 1.12)); });
  // eight lit shop windows, 128 x 168
  const G = [['#ffdf9a', '#8a5a2a'], ['#dff3ff', '#3a5a6a'], ['#ffe9c4', '#a3231b'], ['#e8ffe9', '#2f6a44'], ['#ffd0a0', '#5a2a12'], ['#f3e6ff', '#4a2a6a'], ['#2a2520', '#14110e'], ['#30343a', '#1a1c20']];
  G.forEach(([a, b], i) => { const X = i * 128, Y = 856; x.fillStyle = b; x.fillRect(X, Y, 128, 168); const dark = i > 5; x.fillStyle = a; x.fillRect(X + 6, Y + 10, 74, 132); x.fillRect(X + 88, Y + 10, 34, 152);
    x.fillStyle = dark ? '#000' : 'rgba(60,30,10,.45)'; if (dark) { for (let k = 0; k < 5; k++) { x.beginPath(); x.moveTo(X + 20 + k * 12, Y + 40 + k * 9); x.lineTo(X + 34 + k * 9, Y + 24 + k * 14); x.lineTo(X + 30 + k * 11, Y + 70 + k * 8); x.fill(); } }
    else { x.fillRect(X + 12, Y + 96, 62, 8); for (let k = 0; k < 4; k++) { x.fillRect(X + 15 + k * 15, Y + 104, 3, 34); x.beginPath(); x.arc(X + 18 + k * 15, Y + 84, 6, 0, 7); x.fill(); } x.fillStyle = b; x.font = F(15, 800); x.fillText(['영업중', 'OPEN', '메뉴', '환영', '맛집', '2층'][i], X + 43, Y + 32); }
    x.fillStyle = '#c9c2b0'; x.fillRect(X + 116, Y + 84, 3, 24); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  SHOP.mat = new THREE.MeshBasicMaterial({ map: t, vertexColors: true }); SHOP.ready = true;
}
const uvH = i => [(i % 4) / 4, Math.floor(i / 4) * 72 / 1024, 0.25, 72 / 1024], uvV = i => [i / 16, 648 / 1024, 1 / 16, 208 / 1024], uvW = i => [i / 8, 856 / 1024, 1 / 8, 168 / 1024];
export const N_H = H.length, N_V = VT.length;
export class SignSoup {
  constructor() { this.p = []; this.u = []; this.c = []; }
  // quad from bottom-left (x,y,z), along (ax,az) * w, up h; seen from the side the normal points to
  quad(x, y, z, ax, az, w, h, [u, v, du, dv], k = 1, tilt = 0) {
    let X = x + ax * w, Z = z + az * w; { const sx = x, sz = z; x = X; z = Z; X = sx; Z = sz; }   // read left to right from outside
    const e = 0.002, u0 = u + e, u1 = u + du - e, v0 = 1 - v - e, v1 = 1 - v - dv + e;
    this.p.push(x, y, z, X, y + tilt, Z, X, y + h + tilt, Z, x, y, z, X, y + h + tilt, Z, x, y + h, z); this.u.push(u0, v1, u1, v1, u1, v0, u0, v1, u1, v0, u0, v0); for (let i = 0; i < 6; i++) this.c.push(k, k, k);
  }
  board(x, y, z, ax, az, w, h, i, k, tilt) { this.quad(x, y, z, ax, az, w, h, uvH(i), k, tilt); }
  vert(x, y, z, ax, az, w, h, i, k) { this.quad(x, y, z, ax, az, w, h, uvV(i), k); }
  window(x, y, z, ax, az, w, h, i, k) { this.quad(x, y, z, ax, az, w, h, uvW(i), k); }
  mesh() { if (!this.p.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); const m = new THREE.Mesh(g, SHOP.mat); m.userData.outlineParameters = { visible: false }; return m; }
}

const C = h => new THREE.Color(h), AWN = [0xb3261e, 0x1f6b3a, 0x1d4f8f, 0xd98a1a, 0x6a1f5a, 0x8a5a2a].map(C), WHITE = C(0xe9e4d8), STEEL = C(0x70757c), DARK = C(0x26282c), WOOD = C(0x7a5534), ORANGE = C(0xe8691c), RED = C(0xc4281e), BLUE = C(0x2b62b0), PLASTIC = [0xd23a2a, 0x2f6fc0, 0x3a9a55].map(C);
// oriented box into a flat-shaded soup S (quad(a,b,c,d,color,normal)); u = along the wall, n = away from it
export function box(S, x, y, z, ux, uz, w, h, d, col) {
  const nx = uz, nz = -ux, P = (a, b, c) => new THREE.Vector3(x + ux * a + nx * c, y + b, z + uz * a + nz * c), up = new THREE.Vector3(0, 1, 0);
  const a = -w / 2, b = w / 2, f = -d / 2, g = d / 2;
  S.quad(P(a, 0, g), P(b, 0, g), P(b, h, g), P(a, h, g), col, new THREE.Vector3(nx, 0, nz)); S.quad(P(a, 0, f), P(b, 0, f), P(b, h, f), P(a, h, f), col, new THREE.Vector3(-nx, 0, -nz));
  S.quad(P(a, 0, f), P(a, 0, g), P(a, h, g), P(a, h, f), col, new THREE.Vector3(-ux, 0, -uz)); S.quad(P(b, 0, f), P(b, 0, g), P(b, h, g), P(b, h, f), col, new THREE.Vector3(ux, 0, uz)); S.quad(P(a, h, f), P(b, h, f), P(b, h, g), P(a, h, g), col, up);
}
// orange tent food stall (포장마차): counter, stools, striped roof, lamp
export function stall(S, G, x, y, z, ux, uz, R, boxes, rect) {
  const nx = uz, nz = -ux, at = (a, c) => [x + ux * a + nx * c, z + uz * a + nz * c], col = R() < 0.6 ? ORANGE : R() < 0.5 ? RED : BLUE;
  for (const a of [-1.7, 1.7]) for (const c of [-1.1, 1.1]) { const [px, pz] = at(a, c); box(S, px, y, pz, ux, uz, 0.07, 2.3, 0.07, STEEL); }
  box(S, x, y + 2.3, z, ux, uz, 3.9, 0.14, 2.8, col); { const [px, pz] = at(0, 1.42); box(S, px, y + 1.95, pz, ux, uz, 3.9, 0.38, 0.05, WHITE); }
  box(S, x, y, z, ux, uz, 3.0, 0.95, 0.9, WOOD); box(S, x, y + 0.95, z, ux, uz, 3.1, 0.06, 1.0, STEEL);
  for (let k = -1; k <= 1; k++) { const [px, pz] = at(k * 0.9, 0); box(S, px, y + 1.01, pz, ux, uz, 0.5, 0.18, 0.5, k ? DARK : PLASTIC[0]); const [sx, sz] = at(k * 0.9, 1.25); box(S, sx, y, sz, ux, uz, 0.34, 0.45, 0.34, PLASTIC[(R() * 3) | 0]); }
  { const w = 2.6, [px, pz] = at(-w / 2, 1.46); G.board(px, y + 2.0, pz, ux, uz, w, 0.62, [3, 4, 2, 14][(R() * 4) | 0], 0.95, 0); }
  boxes.push(rect(x, z, 1.6, 0.6, ux, uz, y, y + 1.0));
}
// shop fronts along one wall edge: from (x0,z0) direction (ux,uz), length L; outward normal is (nx,nz) = (uz,-ux)
export function shopRow(S, G, x0, z0, ux, uz, L, wallH, R, heightAt, boxes, rect, props = true) {
  const nx = uz, nz = -ux; let s = 0.5; let n = 0;
  while (s < L - 3.2 && n < 14) { const w = Math.min(L - s - 0.4, 4.2 + R() * 2.8); n++;
    const mx = x0 + ux * (s + w / 2), mz = z0 + uz * (s + w / 2), y = Math.max(heightAt(mx, mz), heightAt(mx + nx * 0.6, mz + nz * 0.6), Math.min(heightAt(x0 + ux * s, z0 + uz * s), heightAt(x0 + ux * (s + w), z0 + uz * (s + w)))) + 0.05;
    const at = (a, o) => [x0 + ux * (s + a) + nx * o, z0 + uz * (s + a) + nz * o];
    const dead = R() < 0.3, k = dead ? 0.42 : 0.82 + R() * 0.18, id = (R() * N_H) | 0;
    const [bx, bz] = at(w / 2, 0.14); box(S, bx, y - 0.6, bz, ux, uz, w, 3.35, 0.26, DARK);                                     // shop frame
    { const [px, pz] = at(0.15, 0.29); G.window(px, y + 0.12, pz, ux, uz, w - 0.3, 2.5, dead ? 6 + ((R() * 2) | 0) : (R() * 6) | 0, dead ? 0.6 : 0.85); }
    { const sh = 0.95, yy = y + 2.78; const [cx, cz] = at(w / 2, 0.3); box(S, cx, yy, cz, ux, uz, w, sh, 0.34, STEEL); const [px, pz] = at(0.04, 0.485); G.board(px, yy + 0.02, pz, ux, uz, w - 0.08, sh - 0.04, id, k, dead && R() < 0.5 ? (R() - 0.5) * 0.35 : 0); }
    if (R() < 0.45) { const c = AWN[(R() * AWN.length) | 0], [ax, az] = at(0.1, 0.45), [ex, ez] = at(w - 0.1, 0.45); const o = 1.15; S.quad(new THREE.Vector3(ax, y + 2.75, az), new THREE.Vector3(ex, y + 2.75, ez), new THREE.Vector3(ex + nx * o, y + 2.25, ez + nz * o), new THREE.Vector3(ax + nx * o, y + 2.25, az + nz * o), c, new THREE.Vector3(0, 1, 0)); S.quad(new THREE.Vector3(ax + nx * o, y + 2.0, az + nz * o), new THREE.Vector3(ex + nx * o, y + 2.0, ez + nz * o), new THREE.Vector3(ex + nx * o, y + 2.25, ez + nz * o), new THREE.Vector3(ax + nx * o, y + 2.25, az + nz * o), WHITE, new THREE.Vector3(nx, 0, nz)); }
    if (wallH > 7 && R() < 0.6) { const [px, pz] = at(w - 0.25, 0.3), vh = 2.5, vw = 0.78, vy = y + 4.1, i = (R() * N_V) | 0; const [qx, qz] = at(w - 0.25, 0.3 + vw); box(S, (px + qx) / 2, vy, (pz + qz) / 2, nx, nz, vw, vh, 0.2, STEEL);   // sign sticking out over the pavement, readable from both sides
      G.vert(px - ux * 0.115, vy, pz - uz * 0.115, nx, nz, vw, vh, i, k); G.vert(qx + ux * 0.115, vy, qz + uz * 0.115, -nx, -nz, vw, vh, i, k); }
    if (wallH > 9 && R() < 0.4) { const [px, pz] = at(0.3, 0.16); box(S, ...(([a, b]) => [a, y + 4.25, b])(at(w / 2 - 0.2, 0.08)), ux, uz, w - 0.9, 0.95, 0.12, STEEL); G.board(px, y + 4.27, pz, ux, uz, w - 1.0, 0.9, (R() * N_H) | 0, dead ? 0.4 : 0.75, 0); }
    if (props) { const r = R();
      if (r < 0.14) { const [px, pz] = at(w * 0.3, 1.9); const py = heightAt(px, pz); box(S, px, py + 0.68, pz, ux, uz, 0.85, 0.05, 0.85, PLASTIC[(R() * 3) | 0]); box(S, px, py, pz, ux, uz, 0.08, 0.68, 0.08, STEEL); for (const [a, c] of [[-0.75, 0], [0.75, 0], [0, 0.75]]) box(S, px + ux * a + nx * c, py, pz + uz * a + nz * c, ux, uz, 0.36, 0.44, 0.36, PLASTIC[(R() * 3) | 0]); }
      else if (r < 0.24) { const [px, pz] = at(w * 0.75, 0.75), py = heightAt(px, pz); box(S, px, py, pz, ux, uz, 0.95, 1.85, 0.7, R() < 0.5 ? RED : BLUE); const [qx, qz] = at(w * 0.75 - 0.4, 1.11); G.window(qx, py + 0.7, qz, ux, uz, 0.8, 1.0, 1, 1); boxes.push(rect(px, pz, 0.48, 0.36, ux, uz, py, py + 1.85)); }   // vending machine
      else if (r < 0.34) { const [px, pz] = at(w * 0.2, 1.5), py = heightAt(px, pz); box(S, px, py, pz, ux, uz, 0.7, 1.05, 0.4, DARK); const [qx, qz] = at(w * 0.2 - 0.33, 1.71); G.vert(qx, py + 0.06, qz, ux, uz, 0.66, 0.95, (R() * N_V) | 0, 0.9); }   // A-board
      else if (r < 0.42) { for (let q = 0; q < 3; q++) { const [px, pz] = at(w * 0.5 + q * 0.5, 1.0 + (q % 2) * 0.3); box(S, px, heightAt(px, pz), pz, ux, uz, 0.45, 0.4 + (q % 2) * 0.15, 0.45, q === 1 ? WHITE : DARK); } }   // rubbish bags, boxes
      else if (r < 0.5) { const [px, pz] = at(w * 0.5, 3.1), py = heightAt(px, pz); stall(S, G, px, py, pz, ux, uz, R, boxes, rect); } }
    s += w + 0.35 + (R() < 0.15 ? 2.5 : 0); }
}

// things standing along the walking route: stalls, bus stops, barricades, banners across the street, the Namdaemun market rows
const SAND = [0xb5a077, 0xa89468, 0xbfa97f].map(C), CONC = C(0xaaa79f), RUST = C(0x4a3226), GLASS = C(0x8fb4c8), LAMP = C(0xfff0c0);
export function dressSpot(kind, S, G, x, y, z, ux, uz, R, boxes, rect) { // u = along the street, items face the middle of it
  const nx = uz, nz = -ux, at = (a, c) => [x + ux * a + nx * c, z + uz * a + nz * c];
  if (kind === 'stall') stall(S, G, x, y, z, ux, uz, R, boxes, rect);
  else if (kind === 'bus') { // bus stop shelter with a lit advert
    for (const a of [-2, 2]) { const [px, pz] = at(a, -0.7); box(S, px, y, pz, ux, uz, 0.1, 2.5, 0.1, STEEL); } { const [px, pz] = at(0, -0.72); box(S, px, y + 0.3, pz, ux, uz, 4, 1.9, 0.05, GLASS); } box(S, x, y + 2.5, z, ux, uz, 4.6, 0.12, 1.9, STEEL); { const [px, pz] = at(0, -0.35); box(S, px, y + 0.4, pz, ux, uz, 2.6, 0.08, 0.45, WOOD); }
    const [bx, bz] = at(-2.0, 0.97); G.board(bx, y + 2.12, bz, ux, uz, 2.4, 0.4, (R() * N_H) | 0, 0.9, 0); const [cx, cz] = at(2.3, 0.1); box(S, cx, y, cz, nx, nz, 1.2, 2.2, 0.16, DARK); const [vx, vz] = at(2.3 + 0.09, 0.1 - 0.5); G.vert(vx, y + 0.15, vz, nx, nz, 1.0, 1.95, (R() * N_V) | 0, 1); const [wx, wz] = at(2.3 - 0.09, 0.1 + 0.5); G.vert(wx, y + 0.15, wz, -nx, -nz, 1.0, 1.95, (R() * N_V) | 0, 1);
    const [qx, qz] = at(0, -0.7); boxes.push(rect(qx, qz, 2.05, 0.1, ux, uz, y, y + 2.3)); }
  else if (kind === 'bags') { for (let r = 0; r < 3; r++) for (let k = 0; k < 6 - (r % 2); k++) { const [px, pz] = at((k - (5 - (r % 2)) / 2) * 0.62, 0); box(S, px, y + r * 0.32 - 0.05, pz, ux, uz, 0.6, 0.31, 0.45, SAND[(R() * 3) | 0]); } boxes.push(rect(x, z, 1.85, 0.25, ux, uz, y, y + 0.95)); }
  else if (kind === 'jersey') { for (const a of [-1.55, 1.55]) { const [px, pz] = at(a, R() * 0.4); box(S, px, y, pz, ux, uz, 3, 0.35, 0.62, CONC); box(S, px, y + 0.35, pz, ux, uz, 3, 0.65, 0.3, a < 0 ? CONC : RED); } boxes.push(rect(x, z, 3.1, 0.35, ux, uz, y, y + 1.0)); }
  else if (kind === 'car') { const c = [WHITE, STEEL, RED, BLUE, DARK, RUST][(R() * 6) | 0]; box(S, x, y + 0.25, z, ux, uz, 4.3, 0.75, 1.8, c); box(S, x, y + 1.0, z, ux, uz, 2.3, 0.6, 1.6, DARK); box(S, x, y + 1.55, z, ux, uz, 2.2, 0.08, 1.55, c); for (const a of [-1.35, 1.35]) for (const q of [-0.85, 0.85]) { const [px, pz] = at(a, q); box(S, px, y, pz, ux, uz, 0.62, 0.62, 0.2, DARK); } boxes.push(rect(x, z, 2.15, 0.9, ux, uz, y, y + 1.6)); }
  else if (kind === 'banner') { const w = 9; for (const a of [-w / 2 - 0.2, w / 2 + 0.2]) { const [px, pz] = at(0, a); box(S, px, y, pz, ux, uz, 0.16, 6.2, 0.16, STEEL); } for (const s of [1, -1]) { const [px, pz] = at(-0.03 * s, s > 0 ? -w / 2 : w / 2); G.board(px, y + 4.9, pz, nx * s, nz * s, w, 1.15, (R() * N_H) | 0, 0.85, 0); } }
}
