// The Camp Page opening film (assets/camp_opening.mp4). Plays once before the mission, on every computer in a room; Space or the button skips it.
const css = `#film{position:fixed;inset:0;z-index:5;background:#000;display:none;font-family:"Noto Sans KR",system-ui,sans-serif;color:#eef2f6}
#film video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000}
#film .msg{position:absolute;left:0;right:0;top:46%;text-align:center;font-size:16px;color:#c9d3de}
#film button{position:absolute;right:20px;bottom:16px;display:flex;align-items:center;gap:8px;padding:8px 12px;border:0;border-radius:4px;background:#000a;color:#cfd8e2;font-family:inherit;font-weight:600;font-size:13px;cursor:pointer}
#film kbd{border:1px solid #66727f;border-radius:4px;padding:1px 8px;color:#fff;font:700 12px system-ui}
body.film #hud,body.film #cole{visibility:hidden!important}`;
const FILE = 'camp_opening.mp4', MAX = 165;

export class Opening {
  constructor(g) {
    this.g = g; this.on = false; this.seen = false; this.bad = false; this.got = 0; const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    const el = this.el = document.createElement('div'); el.id = 'film'; el.innerHTML = '<video playsinline></video><div class="msg"></div><button type="button"><kbd>Space</kbd> 건너뛰기</button>'; document.body.appendChild(el);
    this.v = el.querySelector('video'); this.msg = el.querySelector('.msg'); el.querySelector('button').onclick = () => this.stop(); this.v.onerror = () => { if (this.v.src) this.bad = true; }; this.load();
  }
  // the whole file first, then play: no stutter on a slow school network, and it works from the offline cache too
  async load() {
    try { const r = await fetch((window.ASSET_URLS && window.ASSET_URLS[FILE]) || 'assets/' + FILE); if (!r.ok) throw new Error(r.status); const n = +r.headers.get('content-length') || 0, rd = r.body && r.body.getReader(), P = []; let k = 0;
      if (rd) for (;;) { const { done, value } = await rd.read(); if (done) break; P.push(value); k += value.length; this.got = n ? Math.min(1, k / n) : 0; } else P.push(await r.arrayBuffer());
      this.v.src = URL.createObjectURL(new Blob(P, { type: 'video/mp4' })); this.v.preload = 'auto'; } catch (e) { console.warn('film', e); this.bad = true; }
  }
  start() { if (this.seen || this.bad) return false; this.seen = true; this.on = true; this.t = 0; this.wait = 0; this.el.style.display = 'block'; document.body.classList.add('film'); this.play(); return true; }
  play() { const v = this.v; if (!v.src || v.ended || !v.paused || this.trying) return; v.volume = Math.min(1, this.g.settings.volume * 1.35); this.trying = true; v.play().catch(() => { v.muted = true; return v.play().catch(() => { this.bad = true; }); }).finally(() => { this.trying = false; }); }
  pause() { if (this.on) this.v.pause(); }
  stop() { if (!this.on) return; this.on = false; this.v.pause(); this.el.style.display = 'none'; document.body.classList.remove('film'); if (this.v.src) { URL.revokeObjectURL(this.v.src); this.v.removeAttribute('src'); this.v.load(); } this.done && this.done(); }
  update(dt, inp) {
    if (!this.on) return; this.t += dt; const ready = !!this.v.src; this.msg.textContent = ready ? '' : `영상 불러오는 중… ${Math.round(this.got * 100)}%`; if (!ready) this.wait += dt; else this.play();
    if (this.bad || this.v.ended || this.wait > 25 || this.t > MAX + 30 || (inp && inp.skip && this.t > 0.5)) this.stop();
  }
}
