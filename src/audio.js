import { SONGS } from './songs.js';
// Every sound is synthesised here; there are no audio files. The music is driven by GAME time,
// so the beat slows down when time does.
let ctx, out, lp, mus, musVol = 0.8, noise, whoosh, whooshF, drone, vol = 0.8;
const now = () => ctx.currentTime;
export const Sound = {
  start() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try { ctx = new C(); } catch { ctx = null; return; }
    out = ctx.createGain(); out.gain.value = vol; lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 18000; const c = ctx.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 5; lp.connect(c); mus = ctx.createGain(); mus.gain.value = musVol; mus.connect(lp); c.connect(out); out.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = ctx.createBufferSource(); n.buffer = noise; n.loop = true; whooshF = ctx.createBiquadFilter(); whooshF.type = 'bandpass'; whooshF.Q.value = 1.1; whooshF.frequency.value = 300; whoosh = ctx.createGain(); whoosh.gain.value = 0; n.connect(whooshF); whooshF.connect(whoosh); whoosh.connect(lp); n.start();
    drone = ctx.createGain(); drone.gain.value = 0; for (const f of [41.2, 41.5, 82.7]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const k = ctx.createBiquadFilter(); k.type = 'lowpass'; k.frequency.value = 170; o.connect(k); k.connect(drone); o.start(); } drone.connect(lp);
  },
  volume(v) { vol = v; if (ctx) out.gain.setTargetAtTime(v, now(), 0.02); },
  music(v) { musVol = v; if (ctx) mus.gain.setTargetAtTime(v, now(), 0.02); },
  quiet() { if (ctx) { whoosh.gain.setTargetAtTime(0, now(), 0.05); drone.gain.setTargetAtTime(0, now(), 0.1); } },
  frame(scale, flying, on = true) { if (!ctx) return; const t = now(); lp.frequency.setTargetAtTime(700 + 17000 * Math.min(1, scale * 1.4) ** 1.5, t, 0.05); whoosh.gain.setTargetAtTime(flying ? 0.05 + scale * 0.3 : 0, t, 0.06); whooshF.frequency.setTargetAtTime(160 + scale * 1500, t, 0.06); drone.gain.setTargetAtTime(on ? 0.11 * (1.1 - Math.min(1, scale)) : 0, t, 0.12); },
};
function tone(type, f0, f1, dur, g, when = 0, dest = lp) { const t = now() + when, o = ctx.createOscillator(), a = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(Math.max(1, f0), t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur); a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(g, t + 0.004); a.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(a); a.connect(dest); o.start(t); o.stop(t + dur + 0.02); }
function hiss(type, f0, f1, q, dur, g, when = 0, dest = lp) { const t = now() + when, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), a = ctx.createGain(); s.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(g, t + 0.003); a.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(a); a.connect(dest); s.start(t, Math.random()); s.stop(t + dur + 0.02); }
const pings = (n, lo, hi, spread, g) => { for (let i = 0; i < n; i++) { const f = lo + Math.random() * (hi - lo); tone('sine', f, f * 0.96, 0.12 + Math.random() * 0.3, g * (0.4 + Math.random() * 0.6), Math.random() * spread, out); } };
const SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24];
const S = {
  fire() { hiss('lowpass', 7000, 300, 0.7, 0.35, 1, 0, out); tone('square', 190, 38, 0.22, 0.5, 0, out); hiss('highpass', 2500, 5000, 0.5, 0.06, 0.6, 0, out); },
  kill(e) { hiss('bandpass', 3800, 900, 0.8, 0.28, 0.8, 0, out); hiss('highpass', 5000, 9000, 0.7, 0.05, 0.9, 0, out); pings(11, 1800, 7500, 0.3, 0.07); pings(8, 2600, 5200, 0.7, 0.03); tone('sine', 150, 30, 0.55, 1, 0, out); hiss('bandpass', 900, 200, 1.4, 0.18, 0.6, 0.03, out); const n = SCALE[Math.min(SCALE.length - 1, (e.chain || 1) - 1)], f = 164.8 * 2 ** (n / 12); tone('sawtooth', f, f * 0.995, 0.5, 0.16, 0.01, out); tone('square', f * 2, f * 2, 0.3, 0.06, 0.01, out); },
  hat() { S.crack(); S.blocked(); },
  hurt() { tone('sawtooth', 220, 55, 0.3, 0.4, 0, out); hiss('bandpass', 1200, 300, 1, 0.2, 0.8, 0, out); tone('square', 880, 440, 0.12, 0.12, 0, out); },
  alarm() { tone('square', 988, 988, 0.05, 0.1, 0, out); tone('square', 988, 988, 0.05, 0.1, 0.09, out); },
  star(e) { const f = 392 * 2 ** ((e.n * 4) / 12); tone('triangle', f, f, 0.5, 0.35, 0, out); tone('sine', f * 2, f * 2, 0.6, 0.16, 0.01, out); hiss('highpass', 5000, 8000, 1, 0.12, 0.25, 0, out); tone('sine', 110, 40, 0.18, 0.5, 0, out); },
  hover() { tone('square', 440, 520, 0.03, 0.03, 0, out); },
  crack() { hiss('bandpass', 1700, 500, 2, 0.22, 0.8, 0, out); tone('triangle', 520, 130, 0.25, 0.5, 0, out); pings(4, 900, 2400, 0.08, 0.06); },
  blocked() { for (const f of [410, 623, 987, 1490]) tone('triangle', f, f * 0.98, 0.5, 0.18, 0, out); hiss('highpass', 3000, 2000, 1, 0.08, 0.5, 0, out); },
  glass() { hiss('highpass', 4200, 6500, 0.6, 0.35, 0.45, 0, out); pings(14, 2600, 9000, 0.35, 0.06); },
  graze() { tone('sine', 2100 + Math.random() * 900, 3600, 0.16, 0.14, 0, out); hiss('bandpass', 3000, 1500, 3, 0.09, 0.4, 0, out); },
  parry() { tone('triangle', 1320, 1980, 0.22, 0.3, 0, out); pings(4, 3000, 6000, 0.05, 0.08); hiss('highpass', 4000, 4000, 1, 0.07, 0.5, 0, out); },
  perfect() { hiss('highpass', 6000, 9000, 0.8, 0.09, 0.9, 0, out); for (const f of [1568, 2349, 3136]) tone('triangle', f, f * 0.995, 0.9, 0.16, 0, out); for (const [i, n] of [0, 7, 12, 19].entries()) { const f = 329.6 * 2 ** (n / 12); tone('sawtooth', f, f, 0.4, 0.11, 0.05 + i * 0.05, out); } tone('sine', 120, 34, 0.4, 0.9, 0, out); hiss('bandpass', 700, 6500, 2, 0.45, 0.5, 0.04, out); pings(9, 3000, 8000, 0.4, 0.05); }, // a clean ring, a rising chord, and the bullet leaving
  switch() { tone('square', 440, 440, 0.07, 0.2, 0, out); tone('square', 660, 660, 0.12, 0.2, 0.07, out); hiss('bandpass', 2400, 900, 2, 0.12, 0.6, 0, out); pings(5, 1800, 4200, 0.15, 0.06); },
  door() { hiss('lowpass', 900, 120, 0.8, 0.8, 0.9, 0.05, out); tone('sawtooth', 70, 38, 0.8, 0.3, 0.05, out); },
  trip() { tone('square', 1200, 1200, 0.09, 0.2, 0, out); tone('square', 900, 900, 0.16, 0.2, 0.1, out); hiss('highpass', 5000, 3000, 1, 0.2, 0.5, 0, out); },
  snuff() { hiss('highpass', 7000, 1500, 0.7, 0.5, 0.7, 0, out); tone('sine', 700, 180, 0.3, 0.3, 0, out); },
  relight() { hiss('highpass', 1500, 6500, 0.7, 0.4, 0.5, 0, out); tone('square', 520, 1040, 0.12, 0.12, 0, out); },
  warded() { for (const f of [740, 1110, 1480]) tone('triangle', f, f * 0.99, 0.35, 0.12, 0, out); },
  mirror() { tone('sine', 1760, 2640, 0.4, 0.2, 0, out); tone('triangle', 880, 1320, 0.3, 0.14, 0, out); pings(5, 3000, 7000, 0.1, 0.06); },
  twin() { tone('triangle', 900, 300, 0.2, 0.2, 0, out); hiss('bandpass', 2200, 700, 2, 0.15, 0.4, 0, out); },
  clash() { hiss('highpass', 4000, 7000, 0.8, 0.12, 0.9, 0, out); for (const f of [620, 933, 1480, 2210]) tone('triangle', f, f * 0.98, 0.7, 0.15, 0, out); tone('sine', 140, 40, 0.3, 0.7, 0, out); },
  rage() { tone('sawtooth', 110, 330, 0.35, 0.22, 0, out); tone('square', 988, 988, 0.05, 0.12, 0.3, out); },
  wind(e) { if (e.k === 'kick') { hiss('highpass', 2200, 1100, 1, 0.07, 0.8, 0, out); tone('sawtooth', 70, 180, 0.55, 0.26, 0.05, out); } else if (e.k === 'blast') { hiss('highpass', 2600, 1200, 1, 0.07, 0.8, 0, out); hiss('highpass', 1900, 3200, 1, 0.09, 0.8, 0.16, out); tone('sawtooth', 55, 220, 0.75, 0.3, 0.1, out); } else if (e.k === 'swat') { hiss('bandpass', 260, 1500, 2, 0.34, 0.7, 0, out); tone('sawtooth', 90, 210, 0.3, 0.2, 0, out); } else if (e.k === 'stomp') { tone('sawtooth', 60, 130, 0.38, 0.3, 0, out); hiss('lowpass', 300, 900, 1, 0.36, 0.5, 0, out); } else { tone('sine', 420, 1900, 0.45, 0.16, 0, out); tone('square', 210, 950, 0.45, 0.05, 0, out); } }, // each attack has its own rising sound, so you can hear which one is coming
  lights() { tone('square', 120, 40, 0.16, 0.5, 0, out); hiss('lowpass', 900, 90, 1, 0.3, 0.9, 0, out); tone('sawtooth', 240, 30, 1.1, 0.14, 0.05, out); }, // the power goes down
  slam() { S.boom(); }, kick() { S.boom(); }, blast() { S.boom(); hiss('lowpass', 7000, 200, 0.7, 0.6, 1.2, 0, out); tone('square', 120, 26, 0.5, 0.6, 0, out); },
  phase(e) { S.roar(); for (const [i, n] of [0, 3, 7, 12].entries()) { const f = 82.4 * 2 ** ((n + e.n) / 12); tone('sawtooth', f, f, 1.1 - i * 0.12, 0.14, 0.1 + i * 0.09, out); } }, // every phase a little higher beam() { tone('sawtooth', 1250, 900, 0.85, 0.16, 0, out); tone('sawtooth', 624, 440, 0.85, 0.16, 0, out); hiss('highpass', 3000, 5200, 0.8, 0.8, 0.4, 0, out); },
  limb() { S.boom(); hiss('bandpass', 1500, 200, 1, 0.7, 0.9, 0, out); pings(14, 900, 4000, 0.6, 0.06); },
  roar() { tone('sawtooth', 95, 42, 1, 0.5, 0, out); tone('sawtooth', 142, 60, 0.9, 0.3, 0, out); hiss('bandpass', 500, 160, 1.5, 0.9, 0.8, 0, out); },
  open() { S.roar(); for (const [i, f] of [82.4, 116.5, 164.8].entries()) tone('sawtooth', f, f, 1, 0.16, 0.15 + i * 0.1, out); },
  reload() { hiss('highpass', 2600, 1200, 1, 0.08, 0.9, 0, out); hiss('highpass', 1900, 3000, 1, 0.1, 0.9, 0.24, out); for (let i = 0; i < 6; i++) tone('square', 300 + i * 40, 260, 0.03, 0.2, 0.36 + i * 0.05, out); tone('sine', 110, 40, 0.4, 0.8, 0.24, out); },
  boom() { hiss('lowpass', 1800, 50, 0.6, 1, 1.3, 0, out); tone('sine', 90, 22, 0.9, 1.1, 0, out); },
  ring() { tone('sine', 330, 990, 0.3, 0.25, 0, out); tone('triangle', 495, 1480, 0.35, 0.14, 0.04, out); },
  portal() { tone('sine', 1200, 90, 0.3, 0.35, 0, out); hiss('bandpass', 400, 5000, 2, 0.3, 0.4, 0, out); },
  spent() { hiss('lowpass', 2600, 120, 0.8, 0.25, 0.9, 0, out); tone('sine', 160, 45, 0.2, 0.6, 0, out); hiss('bandpass', 300, 2600, 1.2, 0.42, 0.35, 0.32, out); },
  eshot(e) { hiss('lowpass', 5200, 260, 0.8, 0.26, e.you ? 0.75 : 0.5, 0, out); tone('square', e.you ? 330 : 230, 48, 0.17, e.you ? 0.3 : 0.2, 0, out); hiss('highpass', 3200, 6000, 0.6, 0.04, 0.35, 0, out); },
  near() { hiss('bandpass', 4200, 700, 3, 0.24, 0.7, 0, out); tone('sine', 1500, 380, 0.2, 0.1, 0, out); },
  dodge() { hiss('bandpass', 700, 2600, 1.5, 0.16, 0.4, 0, out); },
  spawn() { hiss('bandpass', 400, 2200, 4, 0.3, 0.2); tone('sawtooth', 70, 210, 0.3, 0.08); },
  wave() { for (const [i, f] of [82.4, 123.5, 164.8].entries()) tone('sawtooth', f, f, 0.7, 0.16, i * 0.07, out); },
  won() { for (const [i, f] of [164.8, 247, 329.6, 494].entries()) { tone('sawtooth', f, f, 0.9, 0.1, i * 0.09, out); tone('square', f / 2, f / 2, 0.7, 0.07, i * 0.09, out); } },
  lost() { tone('sawtooth', 164, 40, 1.1, 0.35, 0, out); hiss('lowpass', 3000, 60, 1, 0.9, 0.8, 0, out); },
  ui() { tone('square', 660, 660, 0.04, 0.05, 0, out); }, go() { tone('square', 330, 660, 0.09, 0.08, 0, out); },
  smash() { hiss('highpass', 3800, 7000, 0.7, 0.16, 0.35, 0, out); pings(8, 2200, 7000, 0.16, 0.05); tone('sine', 170, 50, 0.16, 0.4, 0, out); },
  empty() { tone('square', 900, 700, 0.03, 0.12, 0, out); },
};
export function play(name, e = {}) { if (ctx && ctx.state === 'running' && S[name]) S[name](e); }

// --- Music. songs.js holds the notes; this plays them.
const parse = (p) => p && (p.includes(' ') ? p.split(' ').map((v) => (v === '.' ? null : +v)) : [...p].map((v) => v === 'x'));
const READY = Object.fromEntries(Object.entries(SONGS).map(([k, s]) => [k, { ...s, ...Object.fromEntries(['bass', 'fill', 'lead', 'kick', 'hat', 'clap'].map((n) => [n, parse(s[n])])) }]));
let song = READY.menu, name = 'menu', step = 0, left = 0;
export const nowPlaying = () => name;
export function setSong(n) { if (n === name || !READY[n]) return; name = n; song = READY[n]; step = 0; left = 0.12; } // a retry keeps the song running

function beat(heat, at, slow) { // one step of the current song, "at" seconds from now
  const S = song, n = S.bass.length, i = step % n, bar = Math.floor(step / n), L = S.step, f = S.root * 2 ** ((S.move ? S.move[bar % S.move.length] : 0) / 12), hot = heat > 0.5; step++;
  if (S.kick[i]) tone('sine', 130, 34, 0.2, 0.6, at, mus);
  if (S.hat[i]) hiss('highpass', 8000, 8000, 1, 0.035, 0.12 + heat * 0.1, at, mus);
  if (hot && i % 2) hiss('highpass', 9500, 9500, 1, 0.02, 0.09, at, mus);
  if (S.clap[i]) hiss('bandpass', 1900, 1200, 0.8, 0.12, 0.2 + heat * 0.15, at, mus);
  const line = S.fill && bar % 4 === 3 ? S.fill : S.bass, b = line[S.turn ? (i + bar) % n : i];
  if (b !== null) { const p = f * 2 ** (b / 12) * 2; tone('sawtooth', p * (heat > 0.6 && i % 8 > 5 ? 2 : 1), p, 0.13, 0.17, at, mus); }
  if (!S.lead) return; // the riff waits two bars, then grows louder as your kill chain does
  const l = S.lead[i]; if (l === null || (bar < 2 && !hot)) return;
  const p = f * S.oct * 2 ** (l / 12), g = (S.soft ? 0.066 : 0.095) * (S.wave === 'triangle' ? 2 : 1) * (0.75 + heat * 0.7), w = S.wave || 'square';
  tone(w, p, p, 0.2, g, at, mus); tone(w, p, p, 0.12, g * 0.4, at + (3 * L) / slow, mus); // second one is the echo
}
// real: seconds since the last frame. rate: how fast time runs (1 = normal). heat 0..1 opens up more layers.
export function music(real, rate, heat) {
  if (!ctx || ctx.state !== 'running') return;
  left -= real * rate; // notes are booked slightly early with an exact start time, so the beat does not wobble with the frame rate
  while (left <= 0.04 * rate) { beat(heat, Math.max(0, left / rate), rate); left += song.step; }
}
export async function renderSong(n, secs, heat = 0.3) { // draws a song into memory instead of the speakers, to measure it
  const keep = [ctx, mus, noise, song, step], C = new OfflineAudioContext(1, 44100 * secs, 44100); ctx = C; mus = C.createDynamicsCompressor(); mus.threshold.value = -16; mus.ratio.value = 5; mus.connect(C.destination);
  noise = C.createBuffer(1, 88200, 44100); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  song = READY[n]; step = 0; for (let t = 0; t < secs - 0.3; t += song.step) beat(heat, t, 1); [ctx, mus, noise, song, step] = keep;
  return (await C.startRendering()).getChannelData(0);
}
