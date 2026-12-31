// The ground of map 7: hills between the big roads outside, and the raised ground of the THE H Xi Gaepo apartments (every house on a flat step of its own, roads going up and down between them).
// Also the small helpers that everything about this map needs: the turned axes of the complex, polygons, repeatable random numbers.
import { B as OSM_B, R as OSM_R, A as OSM_A } from './geo_gaepo.js';

export const SIZE7 = 500, FL = 2.9, G0 = 3.3;   // half the width of the map; height of a storey; height of the ground floor
export const rng = s => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
export const hash = (i, j, k) => { let h = ((i | 0) * 374761393 + (j | 0) * 668265263 + k * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const pip = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
export const pairs = a => { const P = []; for (let i = 0; i < a.length; i += 2) P.push([a[i], a[i + 1]]); return P; };
export const turn = P => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return s < 0 ? P.slice().reverse() : P; };
export const mid = P => [P.reduce((a, p) => a + p[0], 0) / P.length, P.reduce((a, p) => a + p[1], 0) / P.length];
// the complex stands turned: u runs along Gaepo-ro (east-north-east), v along Yeongdong-daero (south-south-east)
export const YAW = 0.3995, U = [Math.cos(YAW), -Math.sin(YAW)], W = [Math.sin(YAW), Math.cos(YAW)];
export const off = (x, z, u, v) => [x + U[0] * u + W[0] * v, z + U[1] * u + W[1] * v];
export const rect = (x, z, w, d) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => off(x, z, a * w / 2, b * d / 2));
const edgeD = (P, x, z) => { let d = 1e9; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const ex = P[i][0] - P[j][0], ez = P[i][1] - P[j][1], t = Math.max(0, Math.min(1, ((x - P[j][0]) * ex + (z - P[j][1]) * ez) / (ex * ex + ez * ez || 1))); d = Math.min(d, Math.hypot(P[j][0] + ex * t - x, P[j][1] + ez * t - z)); } return d; };
const smooth = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };

// ---------- the apartments ----------
export const CP7 = pairs(OSM_A.find(a => a[0] === 'home' && pip(pairs(a[1]), -10, 0))[1]);   // the edge of the complex
export const inC = (x, z, m = 0) => { const d = edgeD(CP7, x, z); return pip(CP7, x, z) ? d > m : d < -m; };
// the towers OpenStreetMap does not know: number, floors, place, turned how (two wings and a core)
export const H7 = [['803', 33, -100, 60, 0], ['804', 35, -36, 10, 1], ['808', 28, 22, -120, 2], ['809', 26, 72, -141, 2], ['810', 33, 97, -80, 3], ['812', 35, 52, -33, 1], ['813', 33, 122, -10, 3], ['814', 35, 16, 24, 0]];
export const wings = ([name, f, x, z, q]) => { const sx = q & 1 ? -1 : 1, sz = q & 2 ? -1 : 1, a = off(x, z, sx * 9, 0), b = off(x, z, 0, sz * 10); return { name, f, sx, sz, A: rect(a[0], a[1], 28, 12.5), B: rect(b[0], b[1], name === '803' ? 15 : 12.5, 30) }; };
// the long low houses: along Gaepo-ro and along the east side. place, size, floors, the number painted on the end
export const LOW7 = [...[[152, 20, 9, '807'], [177, 17, 8, '808'], [226, 20, 9, '808'], [274, 17, 8, '809']].map(([t, w, f, n]) => { const [x, z] = off(-172, -69, t, 13); return { P: rect(x, z, w, 14), f, n, side: 0 }; }), ...[[48, 9, '809'], [92, 8, '810'], [134, 9, '812'], [172, 8, '813']].map(([t, f, n]) => ({ P: rect(91 + 0.401 * t - 11, -180 + 0.916 * t + 4.8, 13, 19), f, n, side: 1 })), ...[[68, 12], [153, 16]].map(([t, l]) => ({ P: rect(91 + 0.401 * t - 11, -180 + 0.916 * t + 4.8, 11, l), f: 2, n: '', side: 1 }))];   // the last two: long low glass shops between them
export const T806 = rect(-129.7, -8, 17, 38);

// ---------- hills outside ----------
const HG = 8, HO = 520; export const HN = 130; export const GRID = { HG, HO };   // ground squares of 8 m; the picture and the walking use the same triangles
let HT = null; export const HILLS7 = [];
function hills() {
  const big = []; for (const [, w, , , , q] of OSM_R) if (w >= 12) for (let i = 0; i < q.length - 2; i += 2) { const L = Math.hypot(q[i + 2] - q[i], q[i + 3] - q[i + 1]), n = Math.ceil(L / 8); for (let k = 0; k <= n; k++) big.push([q[i] + (q[i + 2] - q[i]) * k / n, q[i + 1] + (q[i + 3] - q[i + 1]) * k / n, w / 2]); }
  const C = []; for (let x = -430; x <= 430; x += 14) for (let z = -430; z <= 430; z += 14) { let r = Math.min(112, Math.hypot(x + 5, z) - 205); for (const b of big) { const d = Math.hypot(b[0] - x, b[1] - z) - b[2] - 5; if (d < r) r = d; } if (r > 34) C.push([x, z, r]); }
  C.sort((a, b) => b[2] - a[2]); for (const [x, z, r] of C) { if (HILLS7.length > 13) break; if (HILLS7.some(h => Math.hypot(h[0] - x, h[1] - z) < h[2] + r + 6)) continue; HILLS7.push([x, z, r, r * (HILLS7.length % 3 === 1 ? 0.5 : 0.42)]); }
  HT = new Float32Array((HN + 1) * (HN + 1)); for (let j = 0; j <= HN; j++) for (let i = 0; i <= HN; i++) { const x = i * HG - HO, z = j * HG - HO; let y = 0; for (const [a, b, r, h] of HILLS7) { const d = Math.hypot(x - a, z - b) / r; if (d < 1) { const k = Math.min(1, (1 - d) * 1.12), c = k * k * (3 - 2 * k); y = Math.max(y, h * c * (0.94 + hash(i, j, 21) * 0.1)); } } HT[j * (HN + 1) + i] = y; }
}
export const onHill = (x, z, m = 0) => { if (!HT) hills(); return HILLS7.some(h => Math.hypot(h[0] - x, h[1] - z) < h[2] + m); };

// ---------- the raised ground of the apartments: squares of 2.5 m ----------
export const PX = -182.5, PZ = -190, PS = 2.5, PI7 = 150, PJ7 = 152; const PEAKS = [[-2, -20, 78, 10.5], [74, -60, 58, 7.5], [-62, 18, 40, 4]];   // two long backs with a dip between them, and a small one in the west
export const KNOLL = [[-2, -19, 24, 5], [-65, 45, 16, 3.6], [80, 25, 21, 5.5], [74, -56, 13, 3]];   // little lookout hills in the gardens: x, z, radius, height
let PT = null; export const PADS = [];
function steps() {
  const F = []; for (const [n, , k, q] of OSM_B) { const P = pairs(q), c = mid(P); if (k === 'H' && pip(CP7, c[0], c[1])) F.push([n, P]); } for (const h of H7) { const w = wings(h); F.push([h[0], w.A], [h[0], w.B]); } F.push(['806', T806]); LOW7.forEach((l, i) => F.push(['L' + i, l.P]));
  const S = (x, z) => pip(CP7, x, z) ? smooth((edgeD(CP7, x, z) - 7) / 34) * (3.5 + PEAKS.reduce((a, [px, pz, r, h]) => a + h * smooth(1 - Math.hypot(x - px, z - pz) / r), 0)) : 0;
  // houses whose steps would touch stand on the same step
  const g = F.map((_, i) => i), top = i => g[i] === i ? i : top(g[i]), gap = (A, B) => { let d = 1e9; for (const [P, Q] of [[A, B], [B, A]]) for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2) || 1; for (let k = 0; k < n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; d = Math.min(d, pip(Q, x, z) ? 0 : edgeD(Q, x, z)); } } return d; };
  for (let i = 0; i < F.length; i++) for (let j = 0; j < i; j++) if (gap(F[i][1], F[j][1]) < 7.4) g[top(i)] = top(j);
  const G = new Map(); F.forEach((f, i) => { const k = top(i); if (!G.has(k)) G.set(k, []); G.get(k).push(f); });
  for (const L of G.values()) { let s = 0, n = 0, low = 1e9; for (const [, P] of L) { const c = mid(P); s += S(c[0], c[1]) * P.length; n += P.length; for (const p of P) low = Math.min(low, pip(CP7, p[0], p[1]) ? edgeD(CP7, p[0], p[1]) : 0); } const y = low < 9 ? 0 : Math.round(s / n * 2) / 2; for (const [name, P] of L) PADS.push({ name, P, y, x0: Math.min(...P.map(p => p[0])) - 12, x1: Math.max(...P.map(p => p[0])) + 12, z0: Math.min(...P.map(p => p[1])) - 12, z1: Math.max(...P.map(p => p[1])) + 12 }); }
  PT = new Float32Array((PI7 + 1) * (PJ7 + 1)); for (let j = 0; j <= PJ7; j++) for (let i = 0; i <= PI7; i++) { const x = PX + i * PS, z = PZ + j * PS; if (!pip(CP7, x, z)) continue; let w = 0, sw = 0, sy = 0; for (const p of PADS) { if (x < p.x0 || x > p.x1 || z < p.z0 || z > p.z1) continue; const d = pip(p.P, x, z) ? 0 : edgeD(p.P, x, z), q = 1 - smooth((d - 3.6) / 6.4); if (q >= 1) { w = 1; sw = 1; sy = p.y; break; } w = Math.max(w, q); sw += q; sy += q * p.y; }
    let y = S(x, z); if (w < 1) for (const [a, b, r, h] of KNOLL) y += h * smooth((1 - Math.hypot(x - a, z - b) / r) * 1.15); PT[j * (PI7 + 1) + i] = w ? y * (1 - w) + w * sy / sw : y; }
}
const tri = (T, n, u, v) => { const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * (n + 1) + i, p = T[k], q = T[k + n + 2]; return a > b ? p + (T[k + 1] - p) * a + (q - T[k + 1]) * b : p + (T[k + n + 1] - p) * b + (q - T[k + n + 1]) * a; };
export function height7(x, z) {
  if (!HT) hills(); if (!PT) steps(); const a = (x - PX) / PS, b = (z - PZ) / PS; let y = 0; if (a >= 0 && b >= 0 && a < PI7 && b < PJ7) y = tri(PT, PI7, a, b); if (y > 0) return y;
  const u = (x + HO) / HG, v = (z + HO) / HG; return u < 0 || v < 0 || u >= HN || v >= HN ? 0 : tri(HT, HN, u, v);
}
export function hill7(x, z) { if (!HT) hills(); const u = (x + HO) / HG, v = (z + HO) / HG; return u < 0 || v < 0 || u >= HN || v >= HN ? 0 : tri(HT, HN, u, v); }   // without the complex: the big ground lies under it
export const slope7 = (x, z, d = 1.5) => Math.hypot(height7(x + d, z) - height7(x - d, z), height7(x, z + d) - height7(x, z - d)) / (2 * d);
