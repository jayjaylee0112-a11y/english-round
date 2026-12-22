// Synthesised sounds (no files needed yet; Pixabay sounds can replace these later)
let ctx = null, master = null, noiseBuf = null;
export const audio = { volume: 0.6, enabled: true };

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = audio.volume; master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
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
  if (p) { p.pan.value = pan; g.connect(p); p.connect(master); } else g.connect(master);
  src.start(t0, Math.random() * 0.5, dur + 0.05);
}
function thump(t0, f0, f1, dur, gain) {
  const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
}
const ok = () => ctx && audio.enabled;
let bT = 0, bN = 0; const budget = () => { const n = performance.now(); if (n - bT > 70) { bT = n; bN = 0; } return ++bN <= 3; };

export const sfx = {
  m4() { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.16, 3200, 0.7, 0.55); noise(t, 0.35, 700, 0.5, 0.35); thump(t, 140, 45, 0.18, 0.5); },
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
  sniper() { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.6, 2200, 0.6, 0.8); noise(t, 1.2, 500, 0.5, 0.5); thump(t, 120, 35, 0.4, 0.8); },
  pistol() { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.25, 2600, 0.8, 0.6); thump(t, 160, 50, 0.2, 0.55); },
  cannon(dist = 20) { if (!ok()) return; const t = ctx.currentTime; const k = Math.max(0.15, 1 - dist / 120); noise(t, 0.9, 900, 0.5, 0.9 * k); thump(t, 90, 28, 0.7, 1.0 * k); },
  rocket() { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.5, 1400, 0.8, 0.6); thump(t, 120, 50, 0.3, 0.5); },
  objective() { if (!ok()) return; const t = ctx.currentTime; for (const [d, f] of [[0, 660], [0.12, 880], [0.24, 1100]]) { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.14, t + d); g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.35); o.connect(g); g.connect(master); o.start(t + d); o.stop(t + d + 0.4); } },
  pickup() { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.08, 2500, 3, 0.3, 'bandpass'); noise(t + 0.1, 0.08, 3500, 3, 0.3, 'bandpass'); },
  boom(dist = 10) { if (!ok()) return; const t = ctx.currentTime; const k = Math.max(0.15, 1 - dist / 80); noise(t, 1.3, 500, 0.4, 0.9 * k); thump(t, 70, 25, 0.9, 0.9 * k); },
  whiz(pan) { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.12, 4000, 6, 0.12, 'bandpass', pan); },
  pin() { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.05, 6000, 4, 0.2, 'bandpass'); },
};

// looping wind (airdrop): level 0..1, brightness 0..1
let wind = null;
// jet engine: two detuned saw oscillators (whine + rumble) through a low-pass, no hiss
let jetN = null;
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
