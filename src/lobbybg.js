// Emotional backdrop for the multiplayer lobby: Seoul burning at dusk, seen from a ridge where the squad stands.
// Plain 2D canvas (cheap on Chromebooks) + a quiet synthesized score. Every player who joins appears as a silhouette.

const LINES = [
  ['It began during training in Gangwon.', '강원도 특수훈련 중, 모든 것이 시작됐다.'],
  ['The North came through the tunnels — without warning.', '북한군은 땅굴을 통해 예고 없이 내려왔다.'],
  ['Gangwon fell. Incheon fell. Then Seoul.', '강원도가, 인천이, 그리고 서울이 무너졌다.'],
  ['Commander Cole has one plan left.', '콜 지휘관에게 남은 작전은 단 하나.'],
  ['And it needs every one of us.', '그리고 그 작전에는 우리 모두가 필요하다.'],
  ['We are going home. We are taking Seoul back.', '집으로 간다. 서울을 되찾는다.'],
];

export function makeLobbyBg(host) {
  const cv = document.createElement('canvas'); cv.id = 'lbBg'; host.prepend(cv);
  const cx = cv.getContext('2d');
  const story = document.createElement('div'); story.id = 'lbStory'; host.appendChild(story);
  let W = 0, H = 0, DPR = 1, sky = null, city = null, ridge = null, running = false, t = 0, last = 0;
  let squad = [], flash = 0;
  const smoke = [], embers = [], fires = [], planes = [];
  const R = (a, b) => a + Math.random() * (b - a);

  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight;
    cv.width = W * DPR; cv.height = H * DPR; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    bake();
  }
  const hz = () => H * 0.62;                       // horizon line
  function layer() { const c = document.createElement('canvas'); c.width = W * DPR; c.height = H * DPR; const g = c.getContext('2d'); g.scale(DPR, DPR); return [c, g]; }

  const puff = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(34,24,28,1)'); gr.addColorStop(0.5, 'rgba(34,24,28,.5)'); gr.addColorStop(1, 'rgba(34,24,28,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c; })();
  function bake() {
    // sky: night at the top, smoke-red fire glow at the horizon
    let g; [sky, g] = layer();
    const gr = g.createLinearGradient(0, 0, 0, hz());
    gr.addColorStop(0, '#0b0f22'); gr.addColorStop(0.45, '#2a1d3a'); gr.addColorStop(0.78, '#7a2d2a'); gr.addColorStop(1, '#d4652e');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,255,255,${R(0.15, 0.6)})`; g.fillRect(R(0, W), R(0, hz() * 0.4), 1.2, 1.2); }
    // far mountains (Bukhansan)
    g.fillStyle = '#3b2230'; g.beginPath(); g.moveTo(0, hz());
    for (let x = 0; x <= W; x += 8) g.lineTo(x, hz() - 40 - 55 * Math.max(0, Math.sin(x / W * 5.2 + 1)) - 18 * Math.sin(x / 37));
    g.lineTo(W, hz()); g.fill();

    // city skyline with a few landmarks; some towers broken
    [city, g] = layer(); const base = hz() + 6;
    const fill = '#140d14';
    // Namsan hill + N Seoul Tower
    const nx = W * 0.62; g.fillStyle = fill; g.beginPath(); g.moveTo(nx - 190, base); g.quadraticCurveTo(nx, base - 150, nx + 190, base); g.fill();
    const tb = base - 112; g.fillRect(nx - 3, tb - 95, 6, 95); g.fillRect(nx - 13, tb - 78, 26, 14); g.fillRect(nx - 1, tb - 135, 2, 40);
    // Lotte Tower (far right, tapered)
    const lx = W * 0.86; g.beginPath(); g.moveTo(lx - 22, base); g.lineTo(lx - 5, base - 300); g.lineTo(lx, base - 318); g.lineTo(lx + 5, base - 300); g.lineTo(lx + 22, base); g.fill();
    // 63 Building (left, slab)
    const sx = W * 0.18; g.beginPath(); g.moveTo(sx - 26, base); g.lineTo(sx - 20, base - 175); g.lineTo(sx + 14, base - 190); g.lineTo(sx + 20, base); g.fill();
    // apartment blocks and towers
    let x = -20; while (x < W + 20) {
      const w = R(18, 48), h = R(30, 120) * (Math.abs(x - nx) < 200 ? 0.6 : 1), broken = Math.random() < 0.3;
      g.beginPath(); g.moveTo(x, base); g.lineTo(x, base - h);
      if (broken) { const n = 4; for (let k = 1; k <= n; k++) g.lineTo(x + w * k / n, base - h + R(0, h * 0.35) * (k % 2)); }
      else g.lineTo(x + w, base - h);
      g.lineTo(x + w, base); g.fill();
      // windows: mostly dark, a few still lit
      for (let wy = base - h + 8; wy < base - 6; wy += 9) for (let wx = x + 4; wx < x + w - 4; wx += 7) if (Math.random() < 0.035) { g.fillStyle = Math.random() < 0.5 ? '#ffcf7a' : '#ff8a4a'; g.fillRect(wx, wy, 3, 4); g.fillStyle = fill; }
      if (Math.random() < 0.22) fires.push({ x: x + w / 2, y: base - h * R(0.2, 0.9), r: R(10, 26), p: R(0, 6) });
      x += w + R(2, 10);
    }
    g.fillRect(0, base, W, H - base);
    // Han River: a dull band reflecting the fire
    const rv = g.createLinearGradient(0, base + 8, 0, base + 40); rv.addColorStop(0, 'rgba(200,90,40,.35)'); rv.addColorStop(1, 'rgba(60,20,20,.0)');
    g.fillStyle = rv; g.fillRect(0, base + 10, W, 26);

    // foreground ridge where the squad stands
    [ridge, g] = layer(); g.fillStyle = '#07060a'; g.beginPath(); g.moveTo(0, H);
    for (let xx = 0; xx <= W; xx += 10) g.lineTo(xx, ridgeY(xx)); g.lineTo(W, H); g.fill();
    smoke.length = 0; for (const f of fires) if (Math.random() < 0.6) for (let i = 0; i < 5; i++) smoke.push(newSmoke(f, true));
  }
  const ridgeY = x => H * 0.86 - 26 * Math.sin(x / W * Math.PI) - 8 * Math.sin(x / 90);
  function newSmoke(f, spread) { return { x: f.x + R(-6, 6), y: f.y - (spread ? R(0, 200) : 0), r: R(8, 16), vx: R(4, 12), vy: R(-14, -8), a: R(0.55, 0.85), f }; }

  // one soldier silhouette: helmet, pack, rifle slung; breathing bob
  function soldier(x, y, s, ph, name, me) {
    const b = Math.sin(t * 1.3 + ph) * 0.6; cx.save(); cx.translate(x, y + b); cx.scale(s, s); cx.fillStyle = '#050407';
    cx.fillRect(-4, -24, 3, 24); cx.fillRect(1, -24, 3, 24);                      // legs
    cx.beginPath(); cx.moveTo(-7, -24); cx.lineTo(-6, -44); cx.lineTo(6, -44); cx.lineTo(7, -24); cx.fill();   // torso
    cx.fillRect(-10, -43, 5, 15);                                                // pack
    cx.beginPath(); cx.arc(0, -49, 5, 0, Math.PI * 2); cx.fill();               // head
    cx.beginPath(); cx.ellipse(0, -52, 7, 4, 0, Math.PI, 0); cx.fill();          // helmet
    cx.save(); cx.translate(6, -40); cx.rotate(-1.1); cx.fillRect(0, -1, 26, 2.4); cx.restore();   // rifle
    cx.restore();
    if (name) { cx.font = `700 ${me ? 13 : 11}px "Noto Sans KR",system-ui`; cx.textAlign = 'center'; cx.fillStyle = me ? 'rgba(255,214,120,.95)' : 'rgba(230,220,210,.6)'; cx.fillText(name, x, y - 62 * s); }
  }

  function frame(now) {
    if (!running) return; requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; t += dt;
    cx.setTransform(DPR, 0, 0, DPR, 0, 0); cx.drawImage(sky, 0, 0, W, H);
    // slow searchlights
    for (let i = 0; i < 2; i++) { const ox = W * (0.35 + i * 0.3), ang = -Math.PI / 2 + Math.sin(t * 0.25 + i * 2) * 0.55;
      const gr = cx.createLinearGradient(ox, hz(), ox + Math.cos(ang) * H, hz() + Math.sin(ang) * H); gr.addColorStop(0, 'rgba(255,240,200,.16)'); gr.addColorStop(1, 'rgba(255,240,200,0)');
      cx.fillStyle = gr; cx.beginPath(); cx.moveTo(ox, hz()); cx.lineTo(ox + Math.cos(ang - 0.04) * H * 1.2, hz() + Math.sin(ang - 0.04) * H * 1.2); cx.lineTo(ox + Math.cos(ang + 0.04) * H * 1.2, hz() + Math.sin(ang + 0.04) * H * 1.2); cx.fill(); }
    // distant artillery flashes on the horizon
    if (Math.random() < dt * 0.35) { flash = 1; audio.boom(R(0.6, 1.6)); }
    if (flash > 0) { cx.fillStyle = `rgba(255,170,90,${flash * 0.22})`; cx.fillRect(0, 0, W, hz() + 10); flash -= dt * 2.2; }
    // C-17s crossing high up
    if (Math.random() < dt * 0.04 && planes.length < 3) planes.push({ x: -80, y: R(H * 0.08, H * 0.25), v: R(18, 28) });
    for (let i = planes.length - 1; i >= 0; i--) { const p = planes[i]; p.x += p.v * dt; cx.fillStyle = '#0a0812';
      for (let k = 0; k < 3; k++) { const px = p.x - k * 34, py = p.y + k * 10; cx.fillRect(px - 14, py - 1.5, 28, 3); cx.beginPath(); cx.moveTo(px - 3, py); cx.lineTo(px - 9, py - 10); cx.lineTo(px + 3, py - 10); cx.lineTo(px + 5, py); cx.fill(); cx.fillRect(px - 15, py - 6, 3, 5); }
      if (p.x > W + 120) planes.splice(i, 1); }
    // fire glows behind and on the skyline
    for (const f of fires) { const k = 0.75 + 0.25 * Math.sin(t * 7 + f.p) * Math.sin(t * 3.1 + f.p * 2);
      const gr = cx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 3 * k); gr.addColorStop(0, 'rgba(255,190,90,.55)'); gr.addColorStop(0.4, 'rgba(240,90,30,.25)'); gr.addColorStop(1, 'rgba(200,40,20,0)');
      cx.fillStyle = gr; cx.fillRect(f.x - f.r * 3, f.y - f.r * 3, f.r * 6, f.r * 6); }
    cx.drawImage(city, 0, 0, W, H);
    for (const f of fires) { cx.fillStyle = `rgba(255,${150 + 60 * Math.sin(t * 11 + f.p) | 0},70,.85)`; cx.beginPath(); cx.ellipse(f.x, f.y, f.r * 0.25, f.r * 0.35 * (1 + 0.2 * Math.sin(t * 9 + f.p)), 0, 0, Math.PI * 2); cx.fill(); }
    // smoke columns drifting with the wind
    for (const s of smoke) { s.x += s.vx * dt; s.y += s.vy * dt; s.r += dt * 5; s.a -= dt * 0.03;
      if (s.a <= 0 || s.y < -60) Object.assign(s, newSmoke(s.f, false));
      cx.globalAlpha = Math.max(0, s.a); cx.drawImage(puff, s.x - s.r * 1.6, s.y - s.r * 1.6, s.r * 3.2, s.r * 3.2); }
    cx.globalAlpha = 1;
    // embers rising
    if (embers.length < 90) embers.push({ x: R(0, W), y: H + 5, v: R(18, 45), w: R(0, 6), s: R(1, 2.4) });
    for (const e of embers) { e.y -= e.v * dt; e.x += Math.sin(t * 1.5 + e.w) * 12 * dt + 6 * dt; if (e.y < hz() * 0.5) { e.y = H + 5; e.x = R(0, W); }
      cx.fillStyle = `rgba(255,${140 + (e.w * 15 | 0)},60,${0.35 + 0.35 * Math.sin(t * 6 + e.w)})`; cx.fillRect(e.x, e.y, e.s, e.s); }
    // the ridge and the squad on it, looking at the city
    cx.drawImage(ridge, 0, 0, W, H);
    const n = squad.length; if (n) { const gap = Math.min(80, (W * 0.8) / n), x0 = W / 2 - gap * (n - 1) / 2, s = Math.max(1.1, Math.min(2.2, H / 400));
      squad.forEach((m, i) => { const x = x0 + i * gap; soldier(x, ridgeY(x) + 2, s, i * 1.7, m.n, m.me); }); }
    // vignette
    const vg = cx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.95); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.65)');
    cx.fillStyle = vg; cx.fillRect(0, 0, W, H);
  }

  // story text: English line + Korean subtitle, fading in one after another
  let li = 0, storyT = null;
  function nextLine() {
    const [en, ko] = LINES[li % LINES.length]; story.innerHTML = `<div class="en">${en}</div><div class="ko">${ko}</div>`;
    story.classList.remove('on'); void story.offsetWidth; story.classList.add('on'); li++;
    storyT = setTimeout(nextLine, 6500);
  }

  // quiet score: low strings pad, a slow minor piano-like motif, wind, far thunder of guns
  const audio = (() => {
    let ac = null, master = null, timer = null, step = 0, muted = (() => { try { return localStorage.getItem('lbMute') === '1'; } catch (e) { return false; } })();
    const CH = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];       // Am F C G
    const hzOf = m => 440 * Math.pow(2, (m - 69) / 12);
    function start() {
      if (ac) { ac.resume(); return; }
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
      master = ac.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ac.destination);
      const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const wind = ac.createBufferSource(); wind.buffer = buf; wind.loop = true; const wf = ac.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 380; const wg = ac.createGain(); wg.gain.value = 0.05;
      wind.connect(wf).connect(wg).connect(master); wind.start(); audio.noise = buf;
      timer = setInterval(tick, 625); tick();
    }
    function tone(f, t0, dur, vol, type = 'sine', att = 0.01) {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + att); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g).connect(master); o.start(t0); o.stop(t0 + dur + 0.05);
    }
    function tick() {
      if (!ac || ac.state !== 'running') return; const now = ac.currentTime, bar = Math.floor(step / 8) % 4, beat = step % 8, ch = CH[bar];
      if (beat === 0) for (const m of ch) { tone(hzOf(m - 12), now, 5.2, 0.05, 'triangle', 1.5); tone(hzOf(m - 12) * 1.003, now, 5.2, 0.035, 'sawtooth', 1.8); }   // pad
      const arp = [0, 1, 2, 1, 2, 1, 0, 2][beat]; if (beat !== 7) { const f = hzOf(ch[arp] + 12); tone(f, now, 2.4, 0.07); tone(f * 2, now, 1.2, 0.012); }   // motif
      step++;
    }
    function boom(dist) {
      if (!ac || !audio.noise || ac.state !== 'running') return; const t0 = ac.currentTime + dist * 0.6;
      const s = ac.createBufferSource(); s.buffer = audio.noise; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 140; const g = ac.createGain();
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.5 / dist, t0 + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.2);
      s.connect(f).connect(g).connect(master); s.start(t0); s.stop(t0 + 2.3);
    }
    function stop() { if (!ac) return; const now = ac.currentTime; master.gain.cancelScheduledValues(now); master.gain.setValueAtTime(master.gain.value, now); master.gain.linearRampToValueAtTime(0, now + 1.5);
      setTimeout(() => { clearInterval(timer); ac.close(); ac = null; }, 1700); }
    function toggle() { muted = !muted; try { localStorage.setItem('lbMute', muted ? '1' : '0'); } catch (e) {} if (master) master.gain.value = muted ? 0 : 0.5; return muted; }
    return { start, stop, boom, toggle, get muted() { return muted; } };
  })();

  addEventListener('resize', () => { if (running) resize(); });
  return {
    start() { if (running) return; running = true; resize(); last = performance.now(); requestAnimationFrame(frame); li = 0; nextLine(); audio.start(); },
    stop() { running = false; clearTimeout(storyT); audio.stop(); },
    setSquad(list) { squad = list; },
    toggleSound: () => audio.toggle(), get muted() { return audio.muted; },
  };
}
