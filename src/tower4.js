// Buildings you fight through floor by floor in Seoul: the apartment house on Sejong-daero (five storeys); the cable car station on Namsan (ropeway.js) puts itself into the same list.
// Local axes: x along the front, +z = the front with the door. The stairs run along the back wall and change sides on every floor, so each floor has to be crossed.
import * as THREE from 'three';
import { toonRamp } from './assets.js';
import { UNDER } from './world.js';
import { VSoup } from './station.js';
import { SITES, inBlock } from './route4.js';
export { inBlock };

export const BLOCKS = [];

function sign(scene, s, y) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 200; const c = cv.getContext('2d'); c.fillStyle = '#' + s.band.toString(16).padStart(6, '0'); c.fillRect(0, 0, 1024, 200); c.fillStyle = '#f6f0e2'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 92px "Noto Sans KR","Malgun Gothic",sans-serif'; c.fillText(s.title, 512, 82); c.font = '700 40px "Noto Sans KR","Malgun Gothic",sans-serif'; c.fillText(s.sub, 512, 160);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 1.4), new THREE.MeshBasicMaterial({ map: t })); m.position.set(s.x, y, s.z + s.d / 2 + 0.3); m.userData.outlineParameters = { visible: false }; scene.add(m);
}

export function buildBlocks(scene) {
  BLOCKS.length = 0;
  for (const s of SITES) {
    const V = new VSoup(), boxes = [], { x: cx, z: cz, n, H, F0 } = s, hw = s.w / 2, hd = s.d / 2, st = hw - 7.9, en = hw - 2.3, sb = -hd + 2.1, TH = 0.22; let q = 91 + n * 7; const R = () => ((q = (q * 16807) % 2147483647) / 2147483647);
    const col = (x0, x1, y0, y1, z0, z1) => boxes.push(new THREE.Box3(new THREE.Vector3(cx + Math.min(x0, x1), y0, cz + Math.min(z0, z1)), new THREE.Vector3(cx + Math.max(x0, x1), y1, cz + Math.max(z0, z1))));
    const box = (x0, x1, y0, y1, z0, z1, hex, c = false) => { V.box(cx + Math.min(x0, x1), cx + Math.max(x0, x1), y0, y1, cz + Math.min(z0, z1), cz + Math.max(z0, z1), hex); if (c) col(x0, x1, y0, y1, z0, z1); };
    const F = k => F0 + k * H, side = k => (k % 2 ? 1 : -1), T = 0.25, GREY = 0x8f8a80, IN = [0xd8d0bf, 0xc9d1cf, 0xd6c8b8, 0xcdd2c2, 0xd2c6c6];
    // floors. The hole over each flight of stairs lies between `st + 1.6` and `en`
    box(-hw, hw, F0 - 3.4, F0, -hd, hd, GREY); col(-hw, hw, F0 - 3.4, F0 - 0.75, -hd, hd); box(-1.6, 1.6, F0 - 1.2, F0 - 0.28, hd, hd + 1.3, 0x9c978c); box(-1.6, 1.6, F0 - 1.2, F0 - 0.05, hd, hd + 0.65, 0xa8a398);
    for (let k = 1; k <= n; k++) { const u = side(k - 1), y = F(k), a = st + 1.6, hex = k === n ? 0x77736b : 0xa58e6c;
      box(-hw, hw, y - TH, y, sb, hd, hex); col(-hw, hw, y - TH, y, sb + 0.1, hd); box(u * -hw, u * a, y - TH, y, -hd, sb, hex); col(u * -hw, u * (a - 0.1), y - TH, y, -hd, sb); box(u * en, u * hw, y - TH, y, -hd, sb, hex); col(u * (en + 0.8), u * hw, y - TH, y, -hd, sb);
      box(u * (a - 0.1), u * a, y, y + 1, -hd + T, sb, 0x5d6168, true); box(u * (a - 0.1), u * en, y, y + 1, sb, sb + 0.1, 0x5d6168, true); }   // railing round the hole
    for (let k = 0; k < n; k++) { const u = side(k), y = F(k); for (let i = 0; i < 10; i++) { const a = st + (en - st) * i / 10, b = st + (en - st) * (i + 1) / 10, t = y + H * (i + 1) / 10; box(u * a, u * b, t - 0.34, t, -hd + T, sb, i % 2 ? 0xa39c8e : 0xb3ac9e); }
      box(u * (st + 0.5), u * en, y, y + H - TH, sb, sb + 0.1, IN[k % 5], true); box(u * en, u * (en + 0.1), y, y + H - 0.5, -hd + T, sb, IN[k % 5], true); }
    // outside walls: solid at the back, window bands on the other three sides, piers in between
    const top = F(n) + 1.0; box(-hw, hw, F0 - 0.5, top, -hd, -hd + T, s.wall, true); for (let k = 0; k < n; k++) for (let x = -hw + 2; x < hw - 1; x += 3.6) box(x, x + 1.1, F(k) + 1.2, F(k) + 2.3, -hd - 0.04, -hd, 0x232a33);
    const bands = [[F0, F0 + 0.9]]; for (let k = 0; k < n; k++) bands.push([F(k) + 2.25, F(k + 1) + (k === n - 1 ? 1.0 : 0.9)]);
    bands.forEach(([a, b], i) => { const hex = i % 2 ? s.wall : i ? s.wall : s.band, strip = i && i < n + 1;
      if (i) box(-hw, hw, a, b, hd - T, hd, hex, true); else { box(-hw, -1.25, a, b, hd - T, hd, hex, true); box(1.25, hw, a, b, hd - T, hd, hex, true); }
      box(-hw, -hw + T, a, b, -hd, hd, hex, true); box(hw - T, hw, a, b, -hd, hd, hex, true);
      if (strip) { box(-hw - 0.05, hw + 0.05, b - 0.95, b - 0.72, hd, hd + 0.06, s.band); box(hw, hw + 0.06, b - 0.95, b - 0.72, -hd, hd, s.band); box(-hw - 0.06, -hw, b - 0.95, b - 0.72, -hd, hd, s.band); } });
    for (let x = -hw, m = Math.round(s.w / 3.66), i = 0; i <= m; i++) { const a = x + s.w * i / m; if (Math.abs(a) < 1.2) continue; box(Math.max(-hw, a - 0.26), Math.min(hw, a + 0.26), F0, top - 0.2, hd - T - 0.02, hd + 0.02, s.wall, true); }
    for (const u of [-1, 1]) for (let i = 0; i < 4; i++) { const z = -hd + s.d * i / 3; box(u * (hw - T - 0.02), u * (hw + 0.02), F0, top - 0.2, Math.max(-hd, z - 0.26), Math.min(hd, z + 0.26), s.wall, true); }
    // broken panes, curtains, air conditioners
    for (let k = 0; k < n; k++) for (let x = -hw + 0.8; x < hw - 1.6; x += 1.9) { if (k === 0 && Math.abs(x + 0.5) < 2) continue; if (R() < 0.4) box(x, x + 0.5 + R() * 0.5, F(k) + 0.9 + R() * 0.5, F(k) + 2.25, hd - 0.2, hd - 0.17, [0xb8463a, 0x4a6a8c, 0xd9c48f, 0x6d8a6a][(R() * 4) | 0]); if (k && R() < 0.3) box(x, x + 0.9, F(k) + 0.1, F(k) + 0.75, hd, hd + 0.4, 0xd6d8d6); }
    // rooms
    for (let k = 0; k < n; k++) { const u = side(k), y = F(k), c = y + H - TH;
      if (s.parts) for (const v of [-1, 1]) { const x = v * 3.3, g0 = v === -u || k === 0 ? hd - 2.3 : sb + 1.4, g1 = g0 + 1.6, w = IN[(k + 2) % 5]; box(x - 0.08, x + 0.08, y, c, sb + (v === u ? 0 : 0.1), g0, w, true); if (g1 < hd - T) box(x - 0.08, x + 0.08, y, c, g1, hd - T, w, true); box(x - 0.08, x + 0.08, y + 2.25, c, g0, g1, w); }
      const SOFA = [0x6a4a3a, 0x4a5a6a, 0x5d6a4a][k % 3]; if (s.parts) for (const v of [-1, 1]) { const x = v * 7.1; /* sofa and low table, kitchen block, wardrobe, bed */
        box(x - 1.1, x + 1.1, y, y + 0.45, 0.2, 1.1, SOFA, true); box(x - 1.1, x + 1.1, y + 0.45, y + 0.95, 0.9, 1.1, SOFA, true); box(x - 0.6, x + 0.6, y, y + 0.4, -1.4, -0.8, 0x6b5138); box(v * (hw - 0.95), v * (hw - T), y, y + 1.9, 2.4, 3.6, k % 2 ? 0xe3e3df : 0x8a6a4a, true); if (k % 2) box(x - 1.6, x + 0.3, y, y + 0.5, hd - 2.2, hd - 0.4, v > 0 ? 0xd6dbe4 : 0xb8463a, true); }
      if (s.parts) { box(-0.9, 0.9, y, y + 0.72, 0.4, 1.3, 0x7a5c3e, true); for (const v of [-1, 1]) box(v * 1.5 - 0.22, v * 1.5 + 0.22, y, y + 0.45, 0.6, 1.05, 0x5a4330); }
      else { for (const v of [-1, 1]) { box(v * 5 - 1.2, v * 5 + 1.2, y, y + 0.45, 1.6, 2.1, 0x6a5034, true); box(v * 5 - 1.2, v * 5 + 1.2, y + 0.45, y + 0.95, 2.0, 2.1, 0x6a5034); } box(u * -2.6, u * -4.4, y, y + 1.1, -0.9, -0.3, 0x2c6e62, true); } }
    // the roof: water tank, aerials, sandbags for the marksmen
    { const y = F(n); if (s.parts) { box(-9.4, -7.2, y, y + 2, 1.4, 3.6, 0x3f6f9c, true); box(-4.6, -3.2, y, y + 1.1, 2.4, 3.4, 0x8f959c, true); box(5.6, 7.8, y, y + 0.95, 0.6, 1.1, 0xa89468, true); } else { box(-2.4, -0.4, y, y + 0.95, 0.3, 0.8, 0xa89468, true); box(3.4, 5.4, y, y + 1.2, -0.4, 0.9, 0x8f959c, true); }
      box(hw - 1, hw - 0.94, y, y + 4.2, -hd + 0.9, -hd + 0.96, 0x9aa0a6); box(hw - 1.7, hw - 0.3, y + 3.6, y + 3.66, -hd + 0.9, -hd + 0.96, 0x9aa0a6); }
    const rx = s.parts ? 3.6 : 5.8; box(rx - 0.03, rx + 0.03, F0 - 0.3, F(n) + 1.5, hd + 0.5, hd + 0.56, 0xd9c48f); box(rx - 0.06, rx + 0.06, F(n) + 1.4, F(n) + 1.55, hd - 0.9, hd + 0.6, 0x3e434a); box(rx - 0.06, rx + 0.06, F(n), F(n) + 1.5, hd - 0.95, hd - 0.83, 0x3e434a);
    const m = V.mesh(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp })); m.name = 'station'; m.geometry.computeBoundingSphere(); scene.add(m); sign(scene, s, F(1) + 0.05);
    // what one stands on
    const at = (X, Z, y) => { const x = X - cx, z = Z - cz; let best = -1e9, low = 1e9; const put = f => { if (f <= y + 0.75 && f > best) best = f; if (f < low) low = f; }; for (let k = 0; k <= n; k++) { const u = k ? side(k - 1) : 0, hx = u * x; if (!k || !(z < sb && hx > st + 1.6 && hx < en)) put(F(k)); if (k < n && z < sb) { const v = side(k) * x; if (v > st && v < en) put(F(k) + H * (v - st) / (en - st)); } } return best > -1e8 ? best : low; };
    UNDER.zones.push({ x0: cx - hw, x1: cx + hw, z0: cz - hd, z1: cz + hd, at, floor: () => F0 });
    // the way up, for the yellow arrows
    const P = [[0, hd + 3.2, F0 - 0.3], [0, hd - 1, F0]], W = (x, z, y) => P.push([x, z, y]), lane = sb + 1.1;
    for (let k = 0; k < n; k++) { const u = side(k), y = F(k); if (k) { W(-u * (hw - 1.15), lane, y); if (s.parts) { W(-u * 4.9, lane, y); W(-u * 4.9, hd - 2.9, y); W(-u * 4.3, hd - 1.5, y); W(-u * 2.4, hd - 1.5, y); } } if (s.parts) W(u * 1.9, 3.2, y); W(u * (st - 1.1), lane, y); W(u * (st - 0.9), -hd + 1.25, y); W(u * st, -hd + 1.25, y); W(u * en, -hd + 1.25, F(k + 1)); W(u * (en + 1.1), -hd + 1.25, F(k + 1)); }
    { const u = side(n - 1); W(u * (en + 1.1), lane, F(n)); } W(s.parts ? 2.5 : 1, 1.8, F(n));
    const world = P.map(([x, z, y]) => [cx + x, cz + z, y]), rope = new THREE.Vector3(cx + rx, F(n), cz + hd - 0.8), foot = new THREE.Vector3(cx + rx, 0, cz + hd + 1.1);
    BLOCKS.push({ ...s, boxes, F, path: world, rope, foot, mesh: m, men: men(s, F, hw, hd, side) });
  }
  return BLOCKS;
}
// who waits inside: [x, z, floor height, facing, settings]
function men(s, F, hw, hd, side) {
  const L = [], put = (x, z, k, tx, tz, cfg = {}) => L.push({ x: s.x + x, z: s.z + z, y: F(k), yaw: Math.atan2(tx - x, tz - z), cfg });
  if (s.parts) { for (let k = 0; k < s.n; k++) { const u = k ? side(k) : 1; put(-u * 1.2, 2.3, k, k ? -u * 8 : 0, k ? 0 : hd); put(u * 7.4, -0.3, k, 0, 0.5); if (k === 2 || k === 4) put(-u * 5.4, 2.4, k, -u * 9.6, -4); }
    put(8.9, 4.9, s.n, 30, 10, { name: '북한군 저격수', accuracy: 0.9, damage: 16, range: 120, drop: 'amr', sniper: true }); put(6.7, 1.6, s.n, -6, -4); put(-6, 2.9, s.n, 4, -5); }
  else { put(-5.4, 2.6, 0, 0, hd); put(5.2, 2.7, 1, -4, -4); put(-3.4, 0.2, 1, 5, -4); put(-6.9, 4.5, s.n, -2, 30, { name: '북한군 저격수', accuracy: 0.9, damage: 15, range: 120, drop: 'amr', sniper: true }); put(6.9, 1.8, s.n, 30, 6, { name: '북한군 저격수', accuracy: 0.88, damage: 15, range: 120, sniper: true }); put(-1.4, 1.6, s.n, 4, -4); }
  return L;
}
