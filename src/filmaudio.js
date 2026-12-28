// Offline mix of the film's battle with the game's own sounds. window.bounce(log, seconds) → base64 float32 stereo
import { initAudio, sfx, setVolume } from './audio.js';
window.bounce = async (log, sec) => {
  const O = new OfflineAudioContext(2, Math.ceil(sec * 48000), 48000); window.AudioContext = function () { return O; }; window.fetch = () => Promise.reject(1); performance.now = () => O.currentTime * 1000 + 1e6; Object.defineProperty(O, 'resume', { value: () => OfflineAudioContext.prototype.resume.call(O) });
  Object.defineProperty(O, 'state', { get: () => 'running' }); initAudio(); setVolume(0.8);
  const by = new Map(); for (const [t, n, ...a] of log) { if (t < 0 || t > sec - 0.1 || !sfx[n] || n === 'heart' || n === 'tankStart') continue; const q = Math.max(1, Math.round(t * 48000 / 128)); if (!by.has(q)) by.set(q, []); by.get(q).push([n, a]); }
  for (const [q, L] of by) O.suspend(q * 128 / 48000).then(() => { for (const [n, a] of L) sfx[n](...a.map(v => v === null ? undefined : v)); OfflineAudioContext.prototype.resume.call(O); });
  const b = await O.startRendering(), l = b.getChannelData(0), r = b.getChannelData(1), f = new Float32Array(l.length * 2); for (let i = 0; i < l.length; i++) { f[i * 2] = l[i]; f[i * 2 + 1] = r[i]; } const u = new Uint8Array(f.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
