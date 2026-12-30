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
  } catch (e) { ctx = null; }
}
export function setVolume(v) { audio.volume = v; if (master) master.gain.value = v; }

function noise(t0, dur, freq, q, gain, type = 'lowpass', pan = 0) {
  const src = ctx.createBufferSource(); src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  src.connect(f); f.connect(g);
  if (p) { p.pan.value = pan || 0; g.connect(p); p.connect(master); } else g.connect(master);
  src.start(t0, Math.random() * 0.5, dur + 0.05);
}
function thump(t0, f0, f1, dur, gain) {
  const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
}
const ok = () => ctx && audio.enabled;
let bT = 0, bN = 0; const budget = () => { const n = performance.now(); if (n - bT > 70) { bT = n; bN = 0; } return ++bN <= 3; };

// ---- recorded / prepared sounds (assets/snd): voices, shouts, engine ----
const NAMES = ['heart', 'tank_start', 'tank_idle'];
const buf = {}, pend = {}; const url = n => (window.ASSET_URLS && window.ASSET_URLS[n + '.mp3']) || 'assets/snd/' + n + '.mp3';
function load(n) { return pend[n] || (pend[n] = fetch(url(n)).then(r => { if (!r.ok) throw new Error(n); return r.arrayBuffer(); }).then(a => ctx.decodeAudioData(a)).then(b => (buf[n] = b)).catch(() => (buf[n] = null))); }
function loadSamples() { setTimeout(() => NAMES.forEach(load), 300); }
// one long recording with a clock (the opening story): play(at) from any second, time() while it runs
export function track(name, bed = false) {   // bed: music that runs under a voice, with its own level
  let raw = null, b = null, bad = false, s = null, g = null, t0 = 0, dec = false; const get = () => raw || (raw = fetch(url(name)).then(r => { if (!r.ok) throw new Error(name); return r.arrayBuffer(); }).catch(() => { bad = true; }));
  const T = { preload: get, playing: () => !!s && ctx.state === 'running', time: () => ctx.currentTime - t0, stop() { if (s) { const o = s; s = null; o.onended = null; try { o.stop(); } catch (e) {} if (master && !bed) master.gain.setTargetAtTime(audio.volume, ctx.currentTime, 0.3); } },
    level(v) { if (s) g.gain.setTargetAtTime(audio.volume * 1.45 * v, ctx.currentTime, v ? 0.5 : 0.04); }, fade(sec) { if (!s) return; const o = s; s = null; o.onended = null; const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, sec / 3); try { o.stop(t + sec * 1.6); } catch (e) {} },
    loading() { if (!ctx || bad || b) return false; if (!dec) { dec = true; get().then(a => a && ctx.decodeAudioData(a)).then(x => { if (x) b = x; else bad = true; }).catch(() => { bad = true; }); } return true; },
    play(at) { if (!ok() || !b || ctx.state !== 'running' || at >= b.duration) return false; T.stop(); s = ctx.createBufferSource(); s.buffer = b; g = ctx.createGain(); g.gain.value = bed ? 0 : Math.min(1, audio.volume * 1.45); s.connect(g); g.connect(ctx.destination); s.start(0, at); t0 = ctx.currentTime - at; if (!bed) master.gain.setTargetAtTime(audio.volume * 0.5, ctx.currentTime, 0.2); s.onended = () => { s = null; if (!bed) master.gain.setTargetAtTime(audio.volume, ctx.currentTime, 0.4); }; return true; } };
  return T;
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
  ak(dist = 20, pan = 0) { if (!ok() || (dist > 6 && !budget())) return; const t = ctx.currentTime; const k = Math.max(0.06, 1 - dist / 90);
    noise(t, 0.22, 1800 * k + 400, 0.6, 0.5 * k, 'lowpass', pan); thump(t, 110, 40, 0.2, 0.3 * k); },
  m4far(dist = 20, pan = 0) { if (!ok() || !budget()) return; const t = ctx.currentTime; const k = Math.max(0.05, 1 - dist / 90); noise(t, 0.14, 2900, 0.7, 0.42 * k, 'lowpass', pan); thump(t, 130, 45, 0.14, 0.3 * k); },
  hit() { if (!ok()) return; const t = ctx.currentTime; const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = 1800;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.06); },
  kill() { if (!ok()) return; const t = ctx.currentTime; for (const [d, f] of [[0, 1400], [0.07, 2100]]) { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.16, t + d); g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.12); o.connect(g); g.connect(master); o.start(t + d); o.stop(t + d + 0.14); } },
  click() { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.04, 5000, 2, 0.25, 'highpass'); },
  reload() { if (!ok()) return; const t = ctx.currentTime; noise(t + 0.3, 0.05, 2500, 3, 0.3, 'bandpass'); noise(t + 1.2, 0.06, 1800, 3, 0.35, 'bandpass'); noise(t + 1.9, 0.08, 3000, 3, 0.4, 'bandpass'); },
  hurt() { if (!ok()) return; const t = ctx.currentTime; thump(t, 90, 50, 0.25, 0.5); noise(t, 0.1, 600, 1, 0.2); },
  heart() { playSample('heart', { gain: 1.1 }); },
  tankStart() { playSample('tank_start', { gain: 0.75 }); },
  mg(dist = 5, pan = 0) { if (!ok() || (dist > 6 && !budget())) return; const t = ctx.currentTime, k = Math.max(0.06, 1 - dist / 100); noise(t, 0.12, 2300, 0.7, 0.5 * k, 'lowpass', pan); noise(t, 0.24, 650, 0.5, 0.3 * k, 'lowpass', pan); thump(t, 120, 42, 0.13, 0.42 * k); },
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
