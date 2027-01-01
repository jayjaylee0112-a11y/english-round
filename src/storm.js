// Blizzards over Seoul and Incheon: for about forty seconds nobody sees farther than a few steps, unless he wears night vision. The enemy is just as blind.
import { setWind } from './audio.js';
const WHITE = { 4: [0.33, 0.37, 0.43], 6: [0.43, 0.47, 0.52] };
export class Storm {
  constructor(g) { this.g = g; this.col = WHITE[g.map]; this.reset(); }
  reset() { this.k = 0; this.on = false; this.t = 135 + Math.random() * 45; this.left = 0; this.windT = 0; this.g.sightK = 1; }
  start(sec = 42) { if (this.on) return; this.on = true; this.left = sec; if (!(this.g.mp && this.g.mp.isHost)) { this.g.hud.banner('눈보라가 몰아친다!', this.g.nvg ? '야간투시경을 벗지 마라 · Blizzard' : '앞이 안 보인다 — / 키로 야간투시경을 써라 · Blizzard'); } }
  stop() { if (!this.on) return; this.on = false; this.t = 120 + Math.random() * 80; if (this.k > 0.3 && !(this.g.mp && this.g.mp.isHost)) this.g.hud.toast('눈보라가 지나갔다'); }
  // `own`: this computer decides about the weather (alone, or the host of a room)
  step(dt, own) {
    const g = this.g, p = g.player, out = !p.underground && !p.zip && !p.aboard && !p.inJet && p.alive;
    if (own) { if (this.on) { if ((this.left -= dt) <= 0) this.stop(); } else if ((g.mp || out) && (this.t -= dt) <= 0) this.start(38 + Math.random() * 12); }
    this.k = Math.max(0, Math.min(1, this.k + (this.on ? dt / 5 : -dt / 6)));
    g.sightK = g.dark > 0.5 ? 0.4 : 1 - 0.62 * this.k;
    if (this.k > 0.02 || this.blew) { if ((this.windT -= dt) <= 0) { this.windT = 0.4; if (!p.zip && !(g.intro && g.intro.active)) { const v = p.underground ? 0 : this.k; setWind(v * 0.42, 0.55); this.blew = v > 0; } } }
  }
}
