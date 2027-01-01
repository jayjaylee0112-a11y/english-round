// The charge: when North Korean soldiers come running (a human wave, a tsunami, a raid out of an alley) somebody shouts the order to charge and the whole crowd joins in.
// At random, never all the time. It comes from where the men are: quiet and dull from far away, loud and clear close by, and it moves with them.
import { shout } from './audio.js';
import { hasLOS, heightAt } from './world.js';

const rnd = (a, b) => a + Math.random() * (b - a), FAR = 260;
export const loud = d => d >= FAR ? 0 : (1 - d / FAR) / (1 + Math.pow(Math.max(0, d - 9) / 44, 1.35));   // 1 beside you, half at 45 m, a tenth at 150 m, nothing beyond 260 m
export const clear = d => 420 + 11000 * Math.exp(-d / 62);   // air swallows the high notes first

export class Cries {
  constructor(g) { this.g = g; this.now = []; this.reset(); }
  reset() { for (const c of this.now) c.s.stop(); this.now.length = 0; this.t = 1; this.next = rnd(4, 9); this.was = 0; this.ban = 0; this.count = 0; }
  // who: the man everybody follows; n: how many run with him
  start(who, n) {
    const g = this.g, d = who.pos.distanceTo(g.player.pos); if (d >= FAR) return false; const late = d / 343, k = Math.min(1, 0.34 + n / 26);   // sound needs a third of a second for a hundred metres
    const add = (name, gain, rate, at) => { const s = shout(name, rate, at + late); if (s) { const c = { s, who, pos: who.pos.clone(), gain, wall: 1, wT: 0 }; this.now.push(c); this.place(c); } };
    add('banzai', 0.5, rnd(0.94, 1.04), 0); if (n > 14) add('banzai', 0.3, rnd(0.84, 0.92), rnd(0.25, 0.5));
    add('battlecry', 0.42 * k, rnd(0.95, 1.03), rnd(0.5, 0.8)); if (n > 7) add('battlecry', 0.3 * k, rnd(0.82, 0.9), rnd(1.1, 1.9)); if (n > 24) add('battlecry', 0.24 * k, rnd(1.07, 1.14), rnd(0.2, 0.7));   // the same recording at other speeds: a bigger crowd
    this.count++; this.ban = 5; return true;
  }
  place(c) {
    const g = this.g, p = g.player; if (!c.who.dead && !c.who.sleep) c.pos.copy(c.who.pos); const d = c.pos.distanceTo(p.pos);
    if ((c.wT -= 1) <= 0) { c.wT = 4; const a = p.eye(), b = c.pos.clone(); b.y += 1.5; c.wall = d < 120 && !hasLOS(g.colliders, a, b) ? 0.6 : 1; }   // behind a house it sounds muffled
    const deep = c.pos.y < heightAt(c.pos.x, c.pos.z) - 2.5, under = deep !== !!p.underground ? 0.3 : 1, shut = p.inVehicle ? 0.5 : p.inJet || p.aboard ? 0.55 : 1;
    c.s.set(c.gain * loud(d) * c.wall * under * shut, g.panOf(c.pos), clear(d) * (c.wall < 1 ? 0.45 : 1) * shut);
  }
  update(dt) {
    const g = this.g; if (g.state !== 'play' || g.map < 4 || g.mission.br) { if (this.now.length) { for (const c of this.now) c.s.stop(); this.now.length = 0; } return; }
    this.next -= dt; this.ban -= dt; if ((this.t -= dt) > 0) return; this.t = 0.15;
    for (let i = this.now.length - 1; i >= 0; i--) { const c = this.now[i]; if (c.s.over) this.now.splice(i, 1); else this.place(c); }
    if ((this.scan = (this.scan || 0) + 1) % 3) return; const P = g.player.pos, run = []; let raid = null;
    for (const e of g.enemies) { if (e.dead || e.sleep || e.held || e.cur !== 'Run') continue; const d = e.pos.distanceTo(P); if (d > FAR - 20) continue; run.push(e); if (!e.cried && e.riseT > 0 && d < 75) { e.cried = true; raid = e; } }
    const n = run.length; if (n >= 12 && this.was < 5) this.next = Math.min(this.next, rnd(0.3, 2.2)); this.was = n;   // a new wave always announces itself
    if (raid && n < 12 && this.ban <= 0 && Math.random() < 0.6) { this.start(raid, 3); return; }   // men who jump out somewhere: more often than not
    if (this.next > 0 || this.ban > 0 || n < 5) return;
    /* one of them, a near one rather than a far one; those around him shout too */ let who = null, best = 1e9; for (let i = 0; i < 4; i++) { const e = run[(Math.random() * n) | 0], d = e.pos.distanceTo(P); if (d < best) { best = d; who = e; } } let m = 0; for (const e of run) if (e.pos.distanceTo(who.pos) < 34) m++;
    this.start(who, m); this.next = n > 25 ? rnd(8, 17) : rnd(13, 30);
  }
}
