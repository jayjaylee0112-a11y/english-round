// Synthesised sounds (no files needed yet; Pixabay sounds can replace these later)
let ctx = null, master = null, noiseBuf = null;
export const audio = { volume: 0.6, enabled: true };

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = audio.volume; master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
    loadSamples();
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    prepareShots();
  } catch (e) { ctx = null; }
}
export function setVolume(v) { audio.volume = v; if (master) { master.gain.cancelScheduledValues(0); master.gain.value = v; } }
// deafened by a blast: everything is quiet at once and comes back slowly
export function deafen(k, sec) { if (!ctx || !master) return; const t = ctx.currentTime, g = master.gain; g.cancelScheduledValues(t); g.setValueAtTime(audio.volume, t + 0.35); g.linearRampToValueAtTime(audio.volume * k, t + 0.6); g.setValueAtTime(audio.volume * k, t + sec * 0.55); g.linearRampToValueAtTime(audio.volume, t + sec); }

function noise(t0, dur, freq, q, gain, type = 'lowpass', pan = 0, c = ctx, out = master) {
  const src = c.createBufferSource(); src.buffer = noiseBuf;
  const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = c.createGain(); g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  const p = c === ctx && c.createStereoPanner ? c.createStereoPanner() : null;
  src.connect(f); f.connect(g);
  if (p) { p.pan.value = pan || 0; g.connect(p); p.connect(out); } else g.connect(out);
  src.start(t0, Math.random() * 0.5, dur + 0.05);
}
function thump(t0, f0, f1, dur, gain, c = ctx, out = master) {
  const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  const g = c.createGain(); g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + dur + 0.02);
}
// The shots of other soldiers: up to forty a second, and each one was built from six parts. Now they are worked out once, on short tapes
// (3 guns, 8 distances, 2 takes on each tape), and a shot only plays its piece. The low thud is baked in a little louder because the panner takes 3 dB from the middle.
const GUNS = {
  ak: (t, k, c, o) => { noise(t, 0.22, 1800 * k + 400, 0.6, 0.5 * k, 'lowpass', 0, c, o); thump(t, 110, 40, 0.2, 0.42 * k, c, o); },
  m4: (t, k, c, o) => { noise(t, 0.14, 2900, 0.7, 0.42 * k, 'lowpass', 0, c, o); thump(t, 130, 45, 0.14, 0.42 * k, c, o); },
  mg: (t, k, c, o) => { noise(t, 0.12, 2300, 0.7, 0.5 * k, 'lowpass', 0, c, o); noise(t, 0.24, 650, 0.5, 0.3 * k, 'lowpass', 0, c, o); thump(t, 120, 42, 0.13, 0.59 * k, c, o); },
};
const NEAR = [0.055, 0.11, 0.2, 0.32, 0.46, 0.62, 0.8, 1], PIECE = 0.32, tapes = {};
async function prepareShots() {   // one after the other: a single long tape took twenty times as long
  const O = window.OfflineAudioContext, r = ctx.sampleRate; if (!O || !ctx.createStereoPanner) return;
  try { for (const n of Object.keys(GUNS)) { const L = []; for (const k of NEAR) { const c = new O(1, Math.ceil(r * PIECE * 2), r); GUNS[n](0.002, k, c, c.destination); GUNS[n](PIECE + 0.002, k, c, c.destination); L.push(await c.startRendering()); } tapes[n] = L; } } catch (e) {}
}
function gun(name, k, pan) {
  const T = tapes[name]; if (!T) return GUNS[name](ctx.currentTime, k, ctx, master); let i = 0; while (i < NEAR.length - 1 && k > (NEAR[i] + NEAR[i + 1]) / 2) i++;
  const s = ctx.createBufferSource(), p = ctx.createStereoPanner(); s.buffer = T[i]; s.playbackRate.value = 0.96 + Math.random() * 0.08; p.pan.value = pan || 0; s.connect(p); p.connect(master);
  s.start(0, Math.random() < 0.5 ? PIECE : 0, PIECE - 0.01);
}
const ok = () => ctx && audio.enabled;
let bT = 0, bN = 0; const budget = () => { const n = performance.now(); if (n - bT > 70) { bT = n; bN = 0; } return ++bN <= 3; };

// ---- recorded / prepared sounds (assets/snd): voices, shouts, engine ----
const NAMES = ['heart', 'tank_start', 'tank_idle', 'banzai', 'battlecry'];
const buf = {}, pend = {}; const url = n => (window.ASSET_URLS && window.ASSET_URLS[n + '.mp3']) || 'assets/snd/' + n + '.mp3';
function load(n) { return pend[n] || (pend[n] = fetch(url(n)).then(r => { if (!r.ok) throw new Error(n); return r.arrayBuffer(); }).then(a => ctx.decodeAudioData(a)).then(b => (buf[n] = b)).catch(() => (buf[n] = null))); }
function loadSamples() { setTimeout(() => NAMES.forEach(load), 300); }
// one long recording with a clock (the opening story): play(at) from any second, time() while it runs
export function track(name, bed = false) {   // bed: music that runs under a voice, with its own level
  let raw = null, b = null, bad = false, s = null, g = null, t0 = 0, dec = false; const get = () => raw || (raw = fetch(url(name)).then(r => { if (!r.ok) throw new Error(name); return r.arrayBuffer(); }).catch(() => { bad = true; }));
  const T = { preload: get, playing: () => !!s && ctx.state === 'running', time: () => ctx.currentTime - t0, stop() { if (s) { const o = s; s = null; o.onended = null; try { o.stop(); } catch (e) {} if (master && !bed) master.gain.setTargetAtTime(audio.volume, ctx.currentTime, 0.3); } },
    level(v) { if (s) g.gain.setTargetAtTime(audio.volume * 1.45 * v, ctx.currentTime, v ? 0.5 : 0.04); }, fade(sec) { if (!s) return; const o = s; s = null; o.onended = null; const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, sec / 3); try { o.stop(t + sec * 1.6); } catch (e) {} },
    loading() { if (!ctx || bad || b) return false; if (!dec) { dec = true; get().then(a => a && ctx.decodeAudioData(a)).then(x => { if (x) b = x; else bad = true; }).catch(() => { bad = true; }); } return true; },
    play(at) { if (!ok() || !b || ctx.state !== 'running' || at >= b.duration - 0.25) return false;   /* the last crumb of a recording is never started again */ T.stop(); s = ctx.createBufferSource(); s.buffer = b; g = ctx.createGain(); g.gain.value = bed ? 0 : Math.min(1, audio.volume * 1.45); s.connect(g); g.connect(ctx.destination); s.start(0, at); t0 = ctx.currentTime - at; if (!bed) master.gain.setTargetAtTime(audio.volume * 0.5, ctx.currentTime, 0.2); s.onended = () => { s = null; if (!bed) master.gain.setTargetAtTime(audio.volume, ctx.currentTime, 0.4); }; return true; } };
  return T;
}
// The song of the menu. It is four minutes long, so it is streamed by the browser instead of being unpacked in memory (that would take 100 MB)
export function song(name) {
  const a = new Audio(); a.loop = true; a.preload = 'none'; let on = false, want = false, k = 0, id = null, busy = false, out = 0.06; const KEY = 'eg_' + name;
  const tick = () => { k = Math.max(0, Math.min(1, k + (on ? 0.03 : -out))); a.volume = Math.min(1, audio.volume * 0.2) * k * k; if (!on && k === 0) { clearInterval(id); id = null; a.pause(); } };
  addEventListener('pagehide', () => { try { sessionStorage.setItem(KEY, on ? a.currentTime.toFixed(1) : '0'); } catch (e) { /* private mode */ } });   // the next mission page goes on where this one was
  return { get on() { return on; }, el: a,
    play() { want = true; if (on || busy) return; busy = true; if (!a.src) { a.src = url(name); let t = 0; try { t = +sessionStorage.getItem(KEY) || 0; } catch (e) { /* private mode */ } if (t > 1) a.addEventListener('loadedmetadata', () => { if (t < a.duration - 5) a.currentTime = t; }, { once: true }); } a.volume = 0;
      a.play().then(() => { busy = false; if (!want) { a.pause(); return; } /* the game has begun while the song was still loading: it used to start then, in the middle of the fight, and nobody stopped it */ on = true; if (!id) id = setInterval(tick, 60); }, () => { busy = false; }); },   // refused before the first click: tried again later
    stop(fast) { want = on = false; out = fast ? 0.25 : 0.06; if (!id && !a.paused) id = setInterval(tick, 60); } };
}
// a recording that comes from a place on the map: the one who plays it says again and again how loud, from which side and how clear it is
export function shout(name, rate = 1, at = 0) {
  if (!ok()) return null; const b = buf[name]; if (!b) { load(name); return null; }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null, H = { over: false, name, level: 0, pan: 0, cut: 0 }; let first = true; s.buffer = b; s.playbackRate.value = rate; f.type = 'lowpass'; f.Q.value = 0.4; g.gain.value = 0;
  s.connect(f); f.connect(g); if (p) { g.connect(p); p.connect(master); } else g.connect(master); s.onended = () => { H.over = true; }; s.start(ctx.currentTime + at);
  H.set = (level, pan, cut) => { const t = ctx.currentTime, T = first ? 0.01 : 0.14; first = false; H.level = level; H.pan = pan = Math.max(-1, Math.min(1, pan || 0)); H.cut = cut; g.gain.setTargetAtTime(level, t, T); f.frequency.setTargetAtTime(cut, t, T); if (p) p.pan.setTargetAtTime(pan, t, T); };
  H.stop = () => { if (H.over) return; H.over = true; const t = ctx.currentTime; g.gain.setTargetAtTime(0, t, 0.08); try { s.stop(t + 0.4); } catch (e) { /* over already */ } };
  return H;
}
let voice = null, duck = 0;
export const voiceBusy = () => !!voice;
export function stopVoice() { if (voice) { try { voice.stop(); } catch (e) {} voice = null; } try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) {} }
export function playSample(name, { gain = 1, pan = 0, rate = 1, voice: isVoice = false, text = '' } = {}) {
  if (!ok()) return; const round = isVoice ? ++duck : 0;
  const go = b => {
    if (isVoice && round !== duck) return;
    if (!b) { if (isVoice && window.speechSynthesis) { try { const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = 0.95; u.pitch = 0.7; u.volume = Math.min(1, audio.volume * 1.4); speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {} } return; }   // no file (offline copy): the browser reads the line
    if (isVoice) stopVoice(); const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate; const g = ctx.createGain(); g.gain.value = gain; s.connect(g); let out = g; if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan || 0)); g.connect(p); out = p; }
    out.connect(isVoice ? ctx.destination : master); if (isVoice) { g.gain.value = gain * Math.min(1, audio.volume * 1.3); voice = s; const t = ctx.currentTime; master.gain.setTargetAtTime(audio.volume * 0.62, t, 0.15); s.onended = () => { if (voice === s) { voice = null; master.gain.setTargetAtTime(audio.volume, ctx.currentTime, 0.3); } }; }   // the battle steps back while Cole speaks
    s.start(); };
  if (name in buf) go(buf[name]); else load(name).then(go);
}
// tank / truck engine loop: one engine at a time (yours, or the nearest one)
let eng = null;
export function setEngine(level, rate = 1, pan = 0) {
  level = level || 0; rate = rate || 1; pan = pan || 0;
  if (!ctx) return; if (!eng) { if (level <= 0 || !buf.tank_idle) return; const s = ctx.createBufferSource(); s.buffer = buf.tank_idle; s.loop = true; s.loopStart = 0.08; s.loopEnd = 0.08 + 54 / 24; const g = ctx.createGain(); g.gain.value = 0; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500; const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null; s.connect(f); f.connect(g); if (p) { g.connect(p); p.connect(master); } else g.connect(master); s.start(); eng = { s, g, f, p }; }
  const t = ctx.currentTime; eng.g.gain.setTargetAtTime(level, t, 0.2); eng.s.playbackRate.setTargetAtTime(rate, t, 0.25); eng.f.frequency.setTargetAtTime(500 + level * 3200, t, 0.2); if (eng.p) eng.p.pan.setTargetAtTime(Math.max(-0.8, Math.min(0.8, pan)), t, 0.2);
}
export const sfx = {
  m4() { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.16, 3200, 0.7, 0.55); noise(t, 0.35, 700, 0.5, 0.35); thump(t, 140, 45, 0.18, 0.5); },
  arinf() { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.09, 4600, 0.8, 0.5); noise(t, 0.3, 1000, 0.5, 0.34); thump(t, 175, 52, 0.15, 0.52); noise(t + 0.045, 0.03, 5200, 5, 0.1, 'bandpass'); },   // sharper and shorter than the M4, and as loud
  ak(dist = 20, pan = 0) { if (ok() && (dist <= 6 || budget())) gun('ak', Math.max(0.06, 1 - dist / 90), pan); },
  m4far(dist = 20, pan = 0) { if (ok() && budget()) gun('m4', Math.max(0.05, 1 - dist / 90), pan); },
  hit() { if (!ok()) return; const t = ctx.currentTime; const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = 1800;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.06); },
  kill() { if (!ok()) return; const t = ctx.currentTime; for (const [d, f] of [[0, 1400], [0.07, 2100]]) { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.16, t + d); g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.12); o.connect(g); g.connect(master); o.start(t + d); o.stop(t + d + 0.14); } },
  click() { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.04, 5000, 2, 0.25, 'highpass'); },
  reload() { if (!ok()) return; const t = ctx.currentTime; noise(t + 0.3, 0.05, 2500, 3, 0.3, 'bandpass'); noise(t + 1.2, 0.06, 1800, 3, 0.35, 'bandpass'); noise(t + 1.9, 0.08, 3000, 3, 0.4, 'bandpass'); },
  hurt() { if (!ok()) return; const t = ctx.currentTime; thump(t, 90, 50, 0.25, 0.5); noise(t, 0.1, 600, 1, 0.2); },
  plate(broken) { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.05, 3400, 2, 0.3, 'bandpass'); thump(t, 210, 120, 0.07, 0.3); if (broken) { noise(t + 0.02, 0.22, 5200, 1.5, 0.34, 'bandpass'); noise(t + 0.09, 0.16, 2600, 3, 0.26, 'bandpass'); thump(t, 130, 50, 0.2, 0.4); } },   // a bullet on the ceramic; the last one cracks it
  insert() { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.16, 1500, 0.8, 0.16, 'bandpass'); noise(t + 0.17, 0.05, 2200, 3, 0.42, 'bandpass'); thump(t + 0.17, 170, 80, 0.09, 0.34); },   // cloth, then the plate sits
  heart() { playSample('heart', { gain: 1.1 }); },
  tankStart() { playSample('tank_start', { gain: 0.75 }); },
  mg(dist = 5, pan = 0) { if (ok() && (dist <= 6 || budget())) gun('mg', Math.max(0.06, 1 - dist / 100), pan); },
  sniper() { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.6, 2200, 0.6, 0.8); noise(t, 1.2, 500, 0.5, 0.5); thump(t, 120, 35, 0.4, 0.8); },
  pistol() { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.25, 2600, 0.8, 0.6); thump(t, 160, 50, 0.2, 0.55); },
  cannon(dist = 20) { if (!ok()) return; const t = ctx.currentTime; const k = Math.max(0.15, 1 - dist / 120); noise(t, 0.9, 900, 0.5, 0.9 * k); thump(t, 90, 28, 0.7, 1.0 * k); },
  rocket() { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.5, 1400, 0.8, 0.6); thump(t, 120, 50, 0.3, 0.5); },
  objective() { if (!ok()) return; const t = ctx.currentTime; for (const [d, f] of [[0, 660], [0.12, 880], [0.24, 1100]]) { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.14, t + d); g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.35); o.connect(g); g.connect(master); o.start(t + d); o.stop(t + d + 0.4); } },
  siren() { if (!ok()) return; const t = ctx.currentTime, o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 900; o.frequency.setValueAtTime(240, t); for (const [d, q] of [[1.1, 520], [2.0, 500], [2.9, 300], [3.8, 530], [5, 220]]) o.frequency.linearRampToValueAtTime(q, t + d); g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.11, t + 0.5); g.gain.setValueAtTime(0.11, t + 3.9); g.gain.linearRampToValueAtTime(0.001, t + 5.2); o.connect(f); f.connect(g); g.connect(master); o.start(t); o.stop(t + 5.3); },
  pickup() { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.08, 2500, 3, 0.3, 'bandpass'); noise(t + 0.1, 0.08, 3500, 3, 0.3, 'bandpass'); },
  mortar(dist = 10) { if (!ok()) return; const t = ctx.currentTime, k = Math.max(0.06, 1 - dist / 130); thump(t, 150, 52, 0.22, 0.55 * k); noise(t, 0.16, 620, 0.5, 0.28 * k); },   // the hollow thud of a tube
  boom(dist = 10) { if (!ok()) return; const t = ctx.currentTime; const k = Math.max(0.15, 1 - dist / 80); noise(t, 1.3, 500, 0.4, 0.9 * k); thump(t, 70, 25, 0.9, 0.9 * k); },
  rumble(sec = 3, k = 1) { if (!ok()) return; const t = ctx.currentTime; for (let i = 0; i < sec * 2.4; i++) { const q = k * Math.exp(-i / sec / 1.6); noise(t + i * 0.4, 1.1, 150 + Math.random() * 110, 0.6, 1.1 * q); if (i % 2 === 0) thump(t + i * 0.4, 52, 24, 0.7, 0.55 * q); noise(t + i * 0.4 + Math.random() * 0.3, 0.09, 900 + Math.random() * 900, 1, 0.16 * q); } },   // a roof coming down
  stone(dist = 8) { if (!ok() || !budget()) return; const t = ctx.currentTime, k = Math.max(0.1, 1 - dist / 30); noise(t, 0.12, 700, 0.8, 0.34 * k); thump(t, 130, 60, 0.1, 0.3 * k); },
  drip(pan = 0) { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.035, 2600 + Math.random() * 1500, 9, 0.16, 'bandpass', pan); noise(t + 0.05, 0.05, 1500, 7, 0.06, 'bandpass', pan); },
  crawl() { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.26, 520, 0.7, 0.2); noise(t + 0.08, 0.22, 1700, 1.2, 0.07, 'bandpass'); },   // cloth and shallow water
  rung() { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.05, 2300, 7, 0.24, 'bandpass'); thump(t, 320, 210, 0.07, 0.14); },
  lid() { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.75, 640, 3, 0.4, 'bandpass'); noise(t + 0.78, 0.18, 1900, 5, 0.42, 'bandpass'); thump(t + 0.78, 190, 90, 0.2, 0.42); },   // an iron lid pushed aside
  whiz(pan) { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.12, 4000, 6, 0.12, 'bandpass', pan); },
  pin() { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.05, 6000, 4, 0.2, 'bandpass'); },
};

// looping wind (airdrop): level 0..1, brightness 0..1
let wind = null;
// jet engine: two detuned saw oscillators (whine + rumble) through a low-pass, no hiss
let jetN = null;
// helicopter: soft noise and a low hum, chopped by the blades
let rotN = null; export function setRotor(level, rate = 1) {
  if (!ctx) return; if (!rotN) { if (level <= 0) return; const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; const h = ctx.createOscillator(); h.type = 'triangle'; h.frequency.value = 58; const hg = ctx.createGain(); hg.gain.value = 0.35; const chop = ctx.createGain(); chop.gain.value = 0.55; const l = ctx.createOscillator(); l.type = 'sine'; l.frequency.value = 11; const lg = ctx.createGain(); lg.gain.value = 0.45; l.connect(lg); lg.connect(chop.gain); const g = ctx.createGain(); g.gain.value = 0; s.connect(f); f.connect(chop); h.connect(hg); hg.connect(chop); chop.connect(g); g.connect(master); s.start(); h.start(); l.start(); rotN = { g, l, s }; }
  const t = ctx.currentTime; rotN.g.gain.setTargetAtTime(level * 0.42, t, 0.25); rotN.l.frequency.setTargetAtTime(11 * rate, t, 0.3);
}
export function setJet(level, rpm = 0.5) {
  if (!ctx) return;
  if (!jetN) { const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(); o1.type = 'sawtooth'; o2.type = 'triangle'; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 1.2; const g = ctx.createGain(); g.gain.value = 0;
    o1.connect(f); o2.connect(f); f.connect(g); g.connect(master); o1.start(); o2.start(); jetN = { o1, o2, f, g }; }
  const t = ctx.currentTime; jetN.g.gain.setTargetAtTime(level * 0.16, t, 0.2); jetN.o1.frequency.setTargetAtTime(55 + rpm * 70, t, 0.3); jetN.o2.frequency.setTargetAtTime(420 + rpm * 900, t, 0.3); jetN.f.frequency.setTargetAtTime(500 + rpm * 1600, t, 0.3);
}
export function setWind(level, bright = 0.5) {
  if (!ctx) return;
  if (!wind) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.7; const g = ctx.createGain(); g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(master); src.start(); wind = { src, f, g };
  }
  const t = ctx.currentTime; wind.g.gain.setTargetAtTime(level * 0.32, t, 0.15); wind.f.frequency.setTargetAtTime(220 + bright * 1300, t, 0.2);
}
