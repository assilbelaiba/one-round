// THE BOT. Plays every level with a beam search: keep the best few hundred flights, extend each one
// in several directions, repeat. If it clears a level with a single bullet, the level is fair.
// Its flights are saved to src/demos.json and play behind the main menu.
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { LEVELS } from '../src/levels.js';
import { Sim, CFG, sphereBox, dirOf, yawOf, pitchOf } from '../src/sim.js';

const G = 0.75, STEP = 5, DT = 1 / 60;
function fields(sim) { // flood-filled distance to each enemy through free space
  const [W, H, D] = sim.map.size, nx = Math.ceil(W / G), ny = Math.ceil(H / G), nz = Math.ceil(D / G), N = nx * ny * nz;
  const at = (x, y, z) => (y * nz + z) * nx + x, solid = new Uint8Array(N);
  const cell = (p) => [Math.min(nx - 1, Math.max(0, Math.floor((p[0] + W / 2) / G))), Math.min(ny - 1, Math.max(0, Math.floor(p[1] / G))), Math.min(nz - 1, Math.max(0, Math.floor((p[2] + D / 2) / G)))];
  const mid = (x, y, z) => [(x + 0.5) * G - W / 2, (y + 0.5) * G, (z + 0.5) * G - D / 2];
  for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++)
    for (const b of sim.map.solids) if (b.kind === 'box' && sphereBox(b, mid(x, y, z), 0.3)) { solid[at(x, y, z)] = 1; break; }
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

const MOVES = []; // steering choices: straight, or full lock in 8 directions, or half
for (const m of [0, 0.5, 1]) for (let i = 0; i < (m ? 8 : 1); i++) MOVES.push([Math.cos((i * Math.PI) / 4) * m, Math.sin((i * Math.PI) / 4) * m]);

export function solve(level, { beam = 500, maxT = 14, starts = 40, seed = 7 } = {}) {
  const sim = new Sim(level, { seed }), F = fields(sim), T = CFG.TURN * STEP * DT;
  const home = structuredClone(sim.s), cache = new Map();
  const field = (e) => { const p = [e.p[0], e.p[1] + (e.type === 'drone' ? 0 : 1), e.p[2]], k = F.idx(p); if (!cache.has(k)) cache.set(k, F.flood(p)); return cache.get(k); };
  const score = (s) => {
    if (s.result === 'won') return 1e9 - s.t;
    if (!s.b || s.result) return -1e9;
    const alive = s.en.filter((e) => !e.dead), here = F.idx(s.b.p);
    let near = 1e9, sum = 0;
    for (const e of alive) { const v = field(e)[here]; const d = v < 0 ? 200 : v; sum += d; near = Math.min(near, d); }
    const hp = alive.reduce((a, e) => a + e.hp, 0);
    let danger = 0; const bp = s.body.p;
    for (const e of s.eb) if (!e.you && !e.back) danger += Math.max(0, 22 - Math.hypot(e.p[0] - bp[0], e.p[2] - bp[2]));
    return -hp * 60 - near * 1.6 - sum * 0.25 + s.b.mom * 40 - s.t * 1.5 - danger * 0.8;
  };
  let pop = [];
  for (let i = 0; i < starts; i++) {
    sim.s = structuredClone(home); sim.events.length = 0;
    const a = (i / starts) * Math.PI * 2, r = i ? 0.15 + 0.5 * ((i * 0.618) % 1) : 0, y = Math.cos(a) * r, p = Math.max(-0.05, Math.sin(a) * r * 0.7);
    sim.step({ dt: DT, dyaw: y, dpitch: p, fire: true });
    pop.push({ s: structuredClone(sim.s), in: [y, p], prev: null, v: 0 });
  }
  let most = 0;
  for (let k = 0; k * STEP * DT < maxT; k++) {
    const next = [];
    for (const n of pop) for (const [mx, my] of MOVES) {
      sim.s = structuredClone(n.s); const b = sim.s.b;
      // aim = heading + offset, so the bullet turns all the way through this step
      const p = Math.max(-1.3, Math.min(1.3, pitchOf(b.d) + my * T)), y = yawOf(b.d) + (mx * T) / Math.max(0.3, Math.cos(p));
      const dy = y - b.yaw, dp = p - b.pitch;
      sim.step({ dt: STEP * DT, dyaw: Math.atan2(Math.sin(dy), Math.cos(dy)), dpitch: dp });
      sim.events.length = 0;
      const v = score(sim.s); if (v <= -1e8) continue;
      const node = { s: sim.s, in: [Math.atan2(Math.sin(dy), Math.cos(dy)), dp], prev: n, v };
      most = Math.max(most, sim.s.kills);
      if (v > 1e8) { const path = []; for (let q = node; q; q = q.prev) path.push(q.in.map((x) => +x.toFixed(4))); return { ok: true, t: sim.s.t, path: path.reverse() }; }
      next.push(node);
    }
    next.sort((a, b) => b.v - a.v);
    const seen = new Map(); pop = [];
    for (const n of next) { // keep variety: only a few survivors per place, heading and kill count
      const b = n.s.b, key = [b.p.map((x) => Math.round(x / 1.2)), Math.round(b.d[0] * 1.5), Math.round(b.d[1] * 1.5), Math.round(b.d[2] * 1.5), n.s.en.map((e) => e.hp).join('')].join();
      const c = seen.get(key) || 0; if (c >= 1) continue; seen.set(key, c + 1); pop.push(n); if (pop.length >= beam) break;
    }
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
  for (const beam of [120, 150, 500, 1500]) { r = solve(LEVELS[i - 1], { beam }); if (r.ok) { const s = replay(LEVELS[i - 1], r.path); if (s.result === 'won') break; r = { ok: false, most: 'replay mismatch ' + s.kills }; } }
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
