// A recorded run: the seed plus every input, packed small enough to send. The leaderboard server unpacks it and plays
// it again with the same rules, so nobody can simply type in a score.
import { Sim } from './sim.js';
import { ENDLESS } from './levels.js';

export const MAX_STEPS = 90000, MAX_CHARS = 1.2e6; // about 10 minutes at 144 frames per second

// Inputs are rounded to whole numbers (a millionth of a second, a hundred-thousandth of a radian) before the game uses
// them, so the recording holds exactly what happened. What rounding cuts off is carried over to the next step.
export function rounder() {
  const left = [0, 0, 0], cut = (i, v, k) => { const x = v * k + left[i], n = Math.round(x); left[i] = x - n; return (n + 0) / k; };
  return (dt, dyaw, dpitch, fire) => ({ dt: Math.max(0, cut(0, dt, 1e6)), dyaw: cut(1, dyaw, 1e5), dpitch: cut(2, dpitch, 1e5), fire });
}

export function pack(log) {
  const out = [], put = (n) => { while (n > 127) { out.push((n % 128) + 128); n = Math.floor(n / 128); } out.push(n); }, sign = (v) => { const n = Math.round(v * 1e5); return n < 0 ? -2 * n - 1 : 2 * n; };
  for (const e of log) { put(Math.round(e.dt * 1e6) * 2 + (e.fire ? 1 : 0)); put(sign(e.dyaw)); put(sign(e.dpitch)); }
  let s = ''; for (let i = 0; i < out.length; i += 8192) s += String.fromCharCode(...out.slice(i, i + 8192)); return btoa(s);
}
export function unpack(text) {
  const raw = atob(text), log = []; let i = 0;
  const get = () => { let n = 0, k = 1, c; do { if (i >= raw.length || k > 2 ** 35) throw new Error('broken recording'); c = raw.charCodeAt(i++); n += (c % 128) * k; k *= 128; } while (c > 127); return n; }, sign = (n) => (n % 2 ? -(n + 1) / 2 : n / 2);
  while (i < raw.length) {
    const a = get(), e = { dt: Math.floor(a / 2) / 1e6, dyaw: sign(get()) / 1e5, dpitch: sign(get()) / 1e5, fire: a % 2 === 1 };
    if (e.dt > 0.05 || Math.abs(e.dyaw) > 7 || Math.abs(e.dpitch) > 7 || log.push(e) > MAX_STEPS) throw new Error('impossible input');
  }
  return log;
}

// Plays a recording from start to finish and returns what really happened, or null when it never ends.
export function judge(seed, log) {
  const sim = new Sim(ENDLESS, { seed });
  for (const e of log) { sim.step(e); sim.events.length = 0; if (sim.s.result) { const s = sim.s; return { score: s.score, wave: s.wave, chain: s.best, perfects: s.perfects }; } }
  return null;
}
