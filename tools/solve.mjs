// THE BOT. Plays every level with a beam search: keep the best few hundred flights, extend each one
// in several directions, repeat. If it clears a level with a single bullet, the level is fair.
// Its flights are saved to src/demos.json and play behind the main menu.
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { LEVELS } from '../src/levels.js';
import { route } from '../src/boss.js';
import { Sim, CFG, TYPES, BALL, sphereBox, yawOf, pitchOf } from '../src/sim.js';

const G = 0.75, STEP = 5, DT = 1 / 60;
function fields(sim) { // flood-filled distance to each enemy through free space
  const [W, H, D] = sim.map.size, nx = Math.ceil(W / G), ny = Math.ceil(H / G), nz = Math.ceil(D / G), N = nx * ny * nz;
  const at = (x, y, z) => (y * nz + z) * nx + x, solid = new Uint8Array(N);
  const cell = (p) => [Math.min(nx - 1, Math.max(0, Math.floor((p[0] + W / 2) / G))), Math.min(ny - 1, Math.max(0, Math.floor(p[1] / G))), Math.min(nz - 1, Math.max(0, Math.floor((p[2] + D / 2) / G)))];
  const mid = (x, y, z) => [(x + 0.5) * G - W / 2, (y + 0.5) * G, (z + 0.5) * G - D / 2];
  for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++)
    for (const b of sim.map.solids) if ((b.kind === 'box' || b.kind === 'mirror' || b.kind === 'window' || (b.kind === 'door' && b.c[1] > 0)) && sphereBox(b, mid(x, y, z), 0.3)) { solid[at(x, y, z)] = 1; break; }
  const links = sim.map.portals.map((p) => ({ in: at(...cell([p.p[0] + p.n[0] * 0.5, p.p[1], p.p[2] + p.n[2] * 0.5])), to: p.to }));
  const flood = (p) => {
    const f = new Int32Array(N).fill(-1), c = at(...cell(p)), Q = [c]; f[c] = 0;
    for (let i = 0; i < Q.length; i++) {
      const c = Q[i], x = c % nx, z = ((c / nx) | 0) % nz, y = (c / (nx * nz)) | 0;
      const go = (k) => { if (f[k] < 0 && !solid[k]) { f[k] = f[c] + 1; Q.push(k); } };
      if (x) go(c - 1); if (x < nx - 1) go(c + 1); if (z) go(c - nx); if (z < nz - 1) go(c + nx); if (y) go(c - nx * nz); if (y < ny - 1) go(c + nx * nz);
      links.forEach((l, i) => { if (l.in === c) go(links[l.to].in); });
    }
    return f;
  };
  return { flood, idx: (p) => at(...cell(p)) };
}

// a fast deep copy for the plain data in sim.s
const copy = (v) => { if (typeof v !== 'object' || v === null) return v; if (Array.isArray(v)) { const a = new Array(v.length); for (let i = 0; i < v.length; i++) a[i] = copy(v[i]); return a; } const o = {}; for (const k in v) o[k] = copy(v[k]); return o; };
const MOVES = []; // steering choices: straight, or full lock in 8 directions, or half
for (const m of [0, 0.5, 1]) for (let i = 0; i < (m ? 8 : 1); i++) MOVES.push([Math.cos((i * Math.PI) / 4) * m, Math.sin((i * Math.PI) / 4) * m]);

export function solve(level, { beam = 500, maxT = 24, starts = 40, seed = 7, trace, prefix } = {}) {
  const sim = new Sim(level, { seed }), T = CFG.TURN * STEP * DT, home = copy(sim.s), maps = new Map(), open = !!level.boss; // boss rooms are open: straight distances will do
  const grid = (s) => { const k = s.door.map((d) => (d ? 1 : 0)).join(''); let m = maps.get(k); if (!m) { sim.s.door = s.door.map((d) => (d ? 1 : 0)); sim.moveSolids(0); maps.set(k, (m = { ...fields(sim), cache: new Map() })); } return m; };
  const dist = (s, p, from) => { // how far to fly, around the walls
    const l = Math.hypot(p[0] - from[0], p[1] - from[1], p[2] - from[2]) / G; if (open) return l;
    const F = grid(s), k = F.idx(p); if (!F.cache.has(k)) F.cache.set(k, F.flood(p)); const v = F.cache.get(k)[F.idx(from)]; return v < 0 ? 200 : Math.max(v, l * 0.7);
  };
  const bend = (b, p) => { // a target beside you, inside your turning circle, is really a whole loop away
    const r = [p[0] - b.p[0], p[1] - b.p[1], p[2] - b.p[2]], l = Math.hypot(...r) || 1e-6, R = CFG.SPEED / CFG.TURN, c = Math.max(-1, Math.min(1, (r[0] * b.d[0] + r[1] * b.d[1] + r[2] * b.d[2]) / l)), a = Math.acos(c), need = c > 0 ? 2 * R * Math.sin(a) : 2 * R;
    return (l >= need - 0.7 ? Math.min(6, l * (a / Math.max(0.2, Math.sin(a)) - 1) * 0.6) : 7 + (need - l) * 1.4) / G;
  };
  const score = (s) => {
    if (s.result === 'won') return 1e9 - s.t;
    if (!s.b || s.result) return -1e9;
    let near = 1e9, sum = 0, armour = 0; const me = [s.b.p]; if (level.twin && !(s.tw?.off > 0)) me.push([-s.b.p[0], s.b.p[1], s.b.p[2]]);
    const want = []; let locked = 0, sparks = 0; for (const e of s.en) { if (e.dead) continue; armour += e.name === 'heart' || e.type === 'last' ? (e.hp - (e.type === 'last' ? 5 : 3)) * (level.boss === 'gun' ? 5 : 1) : e.hp - 1; sim.s = s; if (sim.immune(e) && e.type !== 'ghost') { if (e.ward) locked++; continue; } if (e.boss) { const d = Math.min(...me.map((q) => route(sim, e, q))) / G; sum += d; near = Math.min(near, d + bend(s.b, e.p)); continue; } want.push([e.p[0], e.p[1] + (e.p[1] === undefined || BALL[e.type] !== undefined ? 0 : e.type === 'shard' ? 0.5 : 1), e.p[2]]); }
    s.fuse.forEach((v, i) => { if (v < 0) return; sim.s = s; if ((sim.map.fuses[i].len - v) / sim.sparkSpeed(i) < 2.4) { const p = sim.sparkAt(i); sparks += Math.hypot(p[0] - s.b.p[0], p[1] - s.b.p[1], p[2] - s.b.p[2]) + 30; } });
    if (level.boss === 'gun') for (const e of s.eb) if (!e.you && !e.back) { const q = s.body.p, l = Math.hypot(e.p[0] - q[0], e.p[2] - q[2]) / e.sp; if (l < 2.6) { const a = Math.min(l, Math.hypot(e.p[0] - s.b.p[0], e.p[1] - s.b.p[1], e.p[2] - s.b.p[2]) / 30) * e.sp, p = [e.p[0] + e.d[0] * a, e.p[1] + e.d[1] * a, e.p[2] + e.d[2] * a]; sparks += Math.hypot(p[0] - s.b.p[0], p[1] - s.b.p[1], p[2] - s.b.p[2]) + 30; } }
    // a spark close to the body comes before everything else
    s.sw.forEach((v, i) => { if (!v) want.push(level.switches[i].p); });
    for (const p of want) { const d = Math.min(...me.map((q) => dist(s, p, q))); sum += d; near = Math.min(near, d + (d < 14 && me.length < 2 ? bend(s.b, p) : 0)); } if (near === 1e9) near = 0;
    let danger = 0; const bp = s.body.p;
    for (const e of s.eb) if (!e.you && !e.back) danger += Math.max(0, 22 - Math.hypot(e.p[0] - bp[0], e.p[2] - bp[2])) * (e.slug ? 2 : 1);
    for (const e of s.en) if (!e.dead && TYPES[e.type].blade) danger += Math.max(0, 9 - Math.hypot(e.p[0] - bp[0], e.p[2] - bp[2])) * 3;
    s.fuse.forEach((v, i) => { if (v >= 0) danger += Math.max(0, v - sim.map.fuses[i].len + 26) * 2; });
    return s.kills * 60 - armour * 45 + s.sw.reduce((a, v) => a + v, 0) * 55 - near * 1.6 - sum * 0.25 * Math.min(1, 6 / (want.length || 1)) + s.b.mom * 40 - s.t * 1.5 - danger * 0.8 - locked * 30 - sparks * 5 + (s.boss?.phase || 0) * 400; // a new phase brings new enemies, but it is progress
  };
  let pop = [];
  for (let i = 0; i < starts; i++) {
    sim.s = copy(home); sim.events.length = 0;
    const a = (i / starts) * Math.PI * 2, r = i ? 0.15 + 0.5 * ((i * 0.618) % 1) : 0, y = Math.cos(a) * r, p = Math.max(-0.05, Math.sin(a) * r * 0.7);
    sim.step({ dt: DT, dyaw: y, dpitch: p, fire: true });
    pop.push({ s: copy(sim.s), in: [y, p], prev: null, v: 0 });
  }
  if (prefix) { // carry on from a flight that is already known, instead of searching its beginning again
    sim.s = copy(home); let prev = null; prefix.forEach(([y, p], i) => { sim.step({ dt: i ? STEP * DT : DT, dyaw: y, dpitch: p, fire: !i }); prev = { s: null, in: [y, p], prev, v: 0 }; }); sim.events.length = 0; prev.s = copy(sim.s); pop = [prev];
  }
  let most = 0;
  for (let k = 0; k * STEP * DT < maxT; k++) {
    const next = [], ends = {};
    for (const n of pop) for (const [mx, my] of MOVES) {
      sim.s = copy(n.s); const b = sim.s.b;
      // aim = heading + offset, so the bullet turns all the way through this step
      const p = Math.max(-1.3, Math.min(1.3, pitchOf(b.d) + my * T)), y = yawOf(b.d) + (mx * T) / Math.max(0.3, Math.cos(p));
      const dy = y - b.yaw, dp = p - b.pitch;
      sim.step({ dt: STEP * DT, dyaw: Math.atan2(Math.sin(dy), Math.cos(dy)), dpitch: dp });
      sim.events.length = 0;
      const v = score(sim.s); if (v <= -1e8) { const w = sim.s.why || (sim.s.why ? '' : 'flight over') || sim.s.why; ends[w] = (ends[w] || 0) + 1; if (trace) (ends.at ||= {})[w] = [sim.s.kills, n.s.b.mom.toFixed(2), n.s.b.p.map((v) => +v.toFixed(0)).join(), n.s.en.filter((e) => !e.dead).length]; continue; }
      const node = { s: sim.s, in: [Math.atan2(Math.sin(dy), Math.cos(dy)), dp], prev: n, v };
      most = Math.max(most, sim.s.kills);
      if (v > 1e8) { const path = []; for (let q = node; q; q = q.prev) path.push(q.in.map((x) => +x.toFixed(4))); return { ok: true, t: sim.s.t, path: path.reverse() }; }
      next.push(node);
    }
    next.sort((a, b) => b.v - a.v);
    const seen = new Map(); pop = [];
    for (const n of next) { // keep variety: only a few survivors per place, heading and kill count
      const b = n.s.b, key = [b.p.map((x) => Math.round(x / 1.2)), Math.round(b.d[0] * 1.5), Math.round(b.d[1] * 1.5), Math.round(b.d[2] * 1.5), n.s.en.map((e) => (e.dead ? 0 : e.hp)).join(''), n.s.sw.join('')].join();
      const c = seen.get(key) || 0; if (c >= 1) continue; seen.set(key, c + 1); pop.push(n); if (pop.length >= beam) break;
    }
    trace?.(k, pop, ends);
    if (!pop.length) break;
  }
  return { ok: false, most, of: sim.s.en.length };
}
export function replay(level, path, seed = 7) { // rounded inputs must still win
  const sim = new Sim(level, { seed });
  path.forEach(([y, p], i) => sim.step({ dt: i ? STEP * DT : DT, dyaw: y, dpitch: p, fire: !i }));
  return sim.s;
}
function prove(i) { // widen the search until one bullet is enough
  const t0 = Date.now(); let r;
  for (const beam of [40, 120, 400, 1200]) { r = solve(LEVELS[i - 1], { beam }); if (r.ok) { const s = replay(LEVELS[i - 1], r.path); if (s.result === 'won') break; r = { ok: false, most: 'replay mismatch ' + s.kills }; } }
  return { i, r, secs: (Date.now() - t0) / 1000 };
}
if (!isMainThread) parentPort.on('message', (i) => parentPort.postMessage(prove(i)));
else if (process.argv[1]?.endsWith('solve.mjs')) { // levels are independent, so several are searched at once; only this thread writes the file
  const queue = process.argv[2] ? process.argv[2].split(',').map(Number) : LEVELS.map((_, i) => i + 1).reverse();
  const file = new URL('../src/demos.json', import.meta.url), demos = existsSync(file) ? JSON.parse(readFileSync(file)) : {};
  for (let n = Math.min(queue.length, 6, Math.max(1, availableParallelism() - 2)); n > 0; n--) {
    const w = new Worker(new URL(import.meta.url)), next = () => (queue.length ? w.postMessage(queue.shift()) : w.terminate());
    w.on('message', ({ i, r, secs }) => {
      if (r.ok) { demos[i] = r.path; writeFileSync(file, JSON.stringify(demos)); }
      console.log(String(i).padStart(2), LEVELS[i - 1].name.padEnd(22), r.ok ? `ONE ROUND in ${r.t.toFixed(2)}s` : `failed, best ${r.most}/${r.of}`, `(${secs.toFixed(0)}s)`); next();
    }); w.on('error', (e) => { throw e; }); next();
  }
}
