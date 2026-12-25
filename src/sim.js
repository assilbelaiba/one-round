// THE RULES. Everything that decides who lives and who dies is in this file.
// It knows nothing about graphics or the browser, so the same code runs the game,
// the end-of-level replay (it re-runs your recorded inputs), the bot that tests the levels and the leaderboard server.
import { sin, atan2, acos, hypot } from './maths.js';
import { clamp, dot, sub, plus, far as dist3, norm, wrap, dirOf, yawOf, pitchOf, rot, toLine } from './vec.js';
import * as Boss from './boss.js';
export { dirOf, yawOf, pitchOf };

export const CFG = {
  SPEED: 24,          // bullet speed, metres per game-second
  TURN: 8.2,          // how fast the bullet can turn, radians per game-second (radius = SPEED / TURN)
  MAX_DEV: 1.45,      // how far the aim can lead the bullet's heading, radians
  RANGE: 62,          // metres one full tank of momentum lasts
  KILL_MOM: 0.42,     // momentum given back by a kill
  HEAD_MOM: 0.6,      // momentum given back by a headshot
  HAT_MOM: 0.1,       // momentum given back by breaking what he wears on his head
  HEAD_R: 0.2,        // a headshot: your flight line passes this close to the middle of his head
  GRAZE: 0.56,        // hit a wall flatter than this (sin of the angle) and you skip off it
  BULLET_R: 0.07,
  ENEMY_R: 0.62,      // generous: near misses feel bad
  EYE: 1.58,
  BLAST: 4.4,
  HEAD_ON: 0.77,      // how squarely you must face a hood's bullet to break it: the cosine of 40 degrees. Any wider and it hurts you
  BURST: 1.6,         // a hood's bullet that slips past you closer than this bursts and hurts you. Break it, or stay well clear
  BREAK: 0.1,         // momentum given back by breaking one
  BOLT: 0.38,         // momentum a sniper's bolt costs
  NUMB: 0.4,          // seconds after a hit in which another bullet cannot hurt you, so a burst counts once
  // THE PERFECT RETURN: meet a hood's bullet dead centre and it flies back at him, as yours.
  EXACT_OFF: 0.12,   // how far off centre you may be, metres (breaking it allows 0.6)
  EXACT_FACE: 0.9945, // how squarely you must face it: the cosine of 6 degrees. Rare by accident, reachable if you go for it
  BACK_SPEED: 34,     // speed of a returned bullet
  SPARK_R: 1.2,       // how close you must pass to put a spark out
  HURRY: 0.1,         // how much faster it burns after each catch
  RELIGHT: 3,         // seconds before a fuse you put out starts again
  BACK_TURN: 9,       // how hard it bends towards its target, radians per game-second
};

// THE RAMP, for the levels only. t is a level's `tier`: 0 in level 1, 1 in level 13, up to 1.15 at the last boss.
// Two kinds of shooter, never mixed: black hoods aim only at you, everyone else only at your body.
// Shots at your body speed up gently, because a body cannot dodge. Shots at YOU speed up a lot, because you can break them.
export const ramp = (t) => ({
  body: 6.8 + 2.4 * t,      // speed of bullets aimed at your body, metres per game-second
  hunt: 10.5 + 7.5 * t,     // speed of bullets aimed at you, the bullet (you fly at 24)
  curve: 1.2 + 0.7 * t,     // how hard those bend after you, radians per game-second
  pace: 1.1 - 0.35 * t,     // multiplies aiming and reloading time
  hurt: 0.24 + 0.15 * t,    // momentum lost when one gets you: nearly what a kill gives back
  first: 0.85 - 0.15 * t,   // multiplies the wait before the first shot at your body
  burst: t >= 1 ? 3 : t >= 0.6 ? 2 : 1, // shots in a row
  hAim: 0.42, hReload: 1.15, hFirst: 0.4, // hooded shooters: seconds to aim, to reload, and how much of their first wait counts
});
// Endless is hard enough through its numbers: bullets there never get faster, and only the hoods shoot at you.
export const ENDLESS_FIRE = { body: 7.2, hunt: 13, curve: 1.5, pace: 1, hurt: 0.2, first: 1, burst: 1, hAim: 0.75, hReload: 2, hFirst: 1 };

export const TYPES = {
  gun:    { hp: 1, reload: 2.6, aim: 1.1, speed: 0,   range: 99 },
  shield: { hp: 1, reload: 3.6, aim: 1.3, speed: 0.9, range: 7 },
  runner: { hp: 1, reload: 9,   aim: 9,   speed: 3.1, range: 0, blade: 1 },
  armor:  { hp: 2, reload: 2.2, aim: 1.0, speed: 0.5, range: 9 },
  dodger: { hp: 1, reload: 2.6, aim: 1.0, speed: 0,   range: 99 },
  hunter: { hp: 1, reload: 1.15, aim: 0.42, speed: 0,  range: 99 }, // ignores your body, shoots at the bullet
  drone:  { hp: 1, reload: 3.0, aim: 1.2, speed: 0,   range: 99 },
  bomber: { hp: 1, reload: 9,   aim: 9,   speed: 2.4, range: 0, blade: 1 },  // carries a barrel to your body; it goes off when he dies
  warden: { hp: 1, calm: 1 },                                                // nobody on his leash can die while he lives
  splitter: { hp: 1, reload: 2.8, aim: 1.1, speed: 0, range: 99 },           // breaks into two halves
  shard:  { hp: 1, reload: 9,   aim: 9,   speed: 3.3, range: 0, blade: 1 },  // a half, running for your body
  ghost:  { hp: 1, reload: 2.2, aim: 0.9, speed: 0,   range: 99 },           // only there part of the time
  sniper: { hp: 1, reload: 1.7, aim: 0.95, speed: 0,  range: 99 },           // a hood: one very fast, straight shot at you
  core: { hp: 1, part: 1 }, segment: { hp: 1, part: 1 }, head: { hp: 1, part: 1 }, rival: { hp: 5, part: 1 }, last: { hp: 5, part: 1 }, host: { hp: 1, calm: 1 }, // bosses, moved by boss.js
};

const { sqrt, abs, min, max, PI, ceil, floor } = Math;
// --- Boxes. Every obstacle is a box: centre c, half-size h, optionally turned by angle a around one axis.
export function sphereBox(b, p, r) {
  const dx = p[0] - b.c[0], dy = p[1] - b.c[1], dz = p[2] - b.c[2];
  const R = b.R + r;
  if (dx * dx + dy * dy + dz * dz > R * R) return null;
  const l = b.ax ? rot(b.ax, -b.a, [dx, dy, dz]) : [dx, dy, dz], h = b.h;
  const q = [clamp(l[0], -h[0], h[0]), clamp(l[1], -h[1], h[1]), clamp(l[2], -h[2], h[2])];
  const d = [l[0] - q[0], l[1] - q[1], l[2] - q[2]];
  const d2 = dot(d, d);
  if (d2 > r * r) return null;
  let n, depth;
  if (d2 > 1e-10) { const len = sqrt(d2); n = [d[0] / len, d[1] / len, d[2] / len]; depth = r - len; }
  else {
    let k = 0, best = Infinity;
    for (let i = 0; i < 3; i++) { const e = h[i] - abs(l[i]); if (e < best) { best = e; k = i; } }
    n = [0, 0, 0]; n[k] = l[k] < 0 ? -1 : 1; depth = best + r;
  }
  return { n: b.ax ? rot(b.ax, b.a, n) : n, depth };
}
export function rayBox(b, o, d, len) {
  let l = sub(o, b.c), v = d;
  if (b.ax) { l = rot(b.ax, -b.a, l); v = rot(b.ax, -b.a, d); }
  let t0 = 0, t1 = len;
  for (let i = 0; i < 3; i++) {
    if (abs(v[i]) < 1e-9) { if (abs(l[i]) > b.h[i]) return Infinity; continue; }
    let a = (-b.h[i] - l[i]) / v[i], c = (b.h[i] - l[i]) / v[i];
    if (a > c) { const s = a; a = c; c = s; }
    if (a > t0) t0 = a;
    if (c < t1) t1 = c;
    if (t0 > t1) return Infinity;
  }
  return t0;
}

export const HATS = ['hunter', 'sniper', 'dodger', 'host']; // something on their head: the first head hit only breaks that (armour works the same way, through its two hits)
export const BALL = { drone: 0.15, core: 0.2, segment: 0.35, head: 0.5, rival: 0.15, last: 0.75 }; // round enemies and their extra size
// The middle of a head. The ones who run lean forward
export const headOf = (e) => { const k = e.type === 'runner' || e.type === 'bomber' ? 0.24 : 0, f = dirOf(e.yaw, 0); return [e.p[0] + f[0] * k, e.p[1] + (k ? 1.62 : 1.67), e.p[2] + f[2] * k]; };
// How solid a ghost is: 1 while he can be hit, 0 while he is gone, in between as a warning
export const ghostly = (e, t) => { const k = (t + e.phase) % 2.3; return k < 1.05 ? 1 : k < 1.25 ? 1 - (k - 1.05) / 0.2 : k < 2.1 ? 0 : (k - 2.1) / 0.2; };

// Turns a level description into the fixed list of boxes the rules work with.
export function compile(level) {
  const [W, H, D] = level.size, T = 1, solids = [];
  const add = (c, h, x = {}) => solids.push({ c, h, base: c.slice(), R: hypot(...h), kind: 'box', id: solids.length, ...x });
  add([0, -T / 2, 0], [W / 2 + T, T / 2, D / 2 + T], { kind: 'floor' });
  add([-W / 2 - T / 2, H / 2, 0], [T / 2, H / 2, D / 2 + T], { kind: 'room' });
  add([W / 2 + T / 2, H / 2, 0], [T / 2, H / 2, D / 2 + T], { kind: 'room' });
  add([0, H / 2, -D / 2 - T / 2], [W / 2, H / 2, T / 2], { kind: 'room' });
  add([0, H / 2, D / 2 + T / 2], [W / 2, H / 2, T / 2], { kind: 'room' });
  for (const b of level.boxes || []) add([b[0], b[1] + b[4] / 2, b[2]], [b[3] / 2, b[4] / 2, b[5] / 2]);
  for (const b of level.windows || []) add([b[0], b[1] + b[4] / 2, b[2]], [b[3] / 2, b[4] / 2, b[5] / 2], { kind: 'window' });
  for (const m of level.movers || []) add([m.p[0], m.p[1] + m.s[1] / 2, m.p[2]], m.s.map((v) => v / 2), { kind: 'mover', m });
  for (const m of level.rotors || []) add(m.p.slice(), m.s.map((v) => v / 2), { kind: 'rotor', m, ax: m.axis, a: 0 });
  for (const [i, { box: b }] of (level.doors || []).entries()) add([b[0], b[1] + b[4] / 2, b[2]], [b[3] / 2, b[4] / 2, b[5] / 2], { kind: 'door', m: { door: i } });
  for (const b of level.mirrors || []) add([b[0], b[1] + b[4] / 2, b[2]], [b[3] / 2, b[4] / 2, b[5] / 2], { kind: 'mirror', ...(b[6] ? { ax: 'y', a: b[6] } : {}) });
  for (const [i, L] of Boss.limbs(level.boss).entries()) add([0, -99, 0], L.h, { kind: 'limb', m: { limb: L, i }, ax: L.ax, a: L.a0 });
  const glass = (level.glass || []).map((g, i) => ({ id: i, c: [g[0], g[1] + g[4] / 2, g[2]], h: [g[3] / 2, g[4] / 2, g[5] / 2], R: hypot(g[3], g[4], g[5]) / 2 }));
  const portals = [];
  for (const [i, [a, b]] of (level.portals || []).entries()) {
    const mk = (q) => ({ p: q.p, yaw: q.yaw, n: dirOf(q.yaw, 0), r: 1.45, pair: i });
    const A = mk(a), B = mk(b); A.to = portals.length + 1; B.to = portals.length; portals.push(A, B);
  }
  const rings = (level.rings || []).map((r) => ({ p: r.p, yaw: r.yaw || 0, pitch: r.pitch || 0, n: dirOf(r.yaw || 0, r.pitch || 0), r: 1.35 }));
  return { level, size: level.size, solids, moving: solids.filter((s) => s.m), glass, portals, rings, barrels: level.barrels || [], switches: level.switches || [], doors: level.doors || [], trips: level.trips || [], wells: level.wells || [],
    fuses: (level.fuses || []).map((f) => { let len = 0; const at = [0]; for (let i = 1; i < f.path.length; i++) at.push(len += dist3(f.path[i], f.path[i - 1])); return { ...f, at, len }; }) };
}

export class Sim {
  constructor(level, opts = {}) {
    this.level = level;
    this.map = compile(level);
    this.events = [];
    this.navKey = '';
    const sp = level.spawn;
    this.s = {
      t: 0, mode: 'body', result: null, why: '', rng: (opts.seed ?? 7) >>> 0, fireCd: 0,
      rounds: level.rounds ?? 3, shots: 0, kills: 0, score: 0, best: 0, perfects: 0, heads: 0,
      body: { p: [sp[0], sp[1], sp[2]], yaw: level.yaw || 0, pitch: 0, v: 0 },
      b: null, en: [], eb: [], nextId: 1,
      glass: this.map.glass.map(() => 0), barrels: this.map.barrels.map(() => 0), rings: this.map.rings.map(() => 0),
      wave: 0, queue: [], spawnCd: 0,
      sw: this.map.switches.map(() => 0), door: this.map.doors.map(() => 0), trip: this.map.trips.map(() => 0), fuse: this.map.fuses.map(() => 0), lit: this.map.fuses.map(() => 0), bombs: [], tw: null, boss: Boss.init(level),
    };
    for (const e of level.enemies || []) this.addEnemy(e);
    for (const [i, e] of this.s.en.entries()) if (e.type === 'warden') for (const k of level.enemies[i].leash) this.s.en[k].ward = e.id;
    Boss.spawn(this); this.moveSolids(0);
    if (level.endless) this.nextWave();
  }

  get diff() { return this.level.endless ? ENDLESS_FIRE : ramp(this.level.tier || 0); }
  rand() { // small seeded random generator, so a replay gets the same "random" numbers
    let a = (this.s.rng = (this.s.rng + 0x6d2b79f5) >>> 0);
    a = Math.imul(a ^ (a >>> 15), a | 1); a ^= a + Math.imul(a ^ (a >>> 7), a | 61);
    return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
  }
  points(n) { if (!this.s.result) this.s.score += n; } // nothing counts after the end
  emit(type, data) { this.events.push({ type, ...data }); }

  addEnemy(e, fresh = false, more) { // `more`: extra facts about a boss piece
    const s = this.s, T = TYPES[e.type], p = [e.p[0], e.p[1], e.p[2]];
    const to = sub(s.body.p, p), n = s.en.length;
    const q = {
      id: s.nextId++, type: e.type, p, home: p.slice(), yaw: e.yaw ?? atan2(-to[0], -to[2]), hp: T.hp, dead: 0,
      spawn: fresh ? 1.1 : 0, passive: e.passive ? 1 : 0, aim: 0, cd: (e.delay ?? 1.6 + (n % 4) * 0.7) * (e.type === 'hunter' ? this.diff.hFirst : this.diff.first), v: 0, inv: 0,
      hat: HATS.includes(e.type) ? 1 : 0, stun: 0, dodgeCd: 0, dodgeT: 0, left: 0, dv: [0, 0], walk: e.walk || null, wi: 0, phase: n * 1.7,
    };
    if (e.ride !== undefined) q.ride = e.ride; if (more) Object.assign(q, { boss: 1 }, more); s.en.push(q); return q;
  }

  moveSolids(t) {
    for (const b of this.map.moving) {
      const m = b.m;
      if (b.kind === 'rotor') b.a = (m.a0 || 0) + t * m.speed;
      else if (b.kind === 'door') b.c[1] = b.base[1] - b.h[1] * 2.02 * this.s.door[m.door];
      else if (b.kind === 'limb') Boss.placeLimb(b, this.s.boss);
      else {
        const k = clamp(1.5 * sin(2 * PI * (t / m.period + (m.phase || 0))), -1, 1) * m.amp;
        const i = m.axis === 'x' ? 0 : m.axis === 'y' ? 1 : 2;
        b.c[i] = b.base[i] + k;
      }
    }
  }

  clear(a, b) { // is there a straight line between two points with no solid in the way?
    const d = sub(b, a), len = hypot(...d); if (len < 1e-6) return true;
    const u = [d[0] / len, d[1] / len, d[2] / len];
    for (const s of this.map.solids) if (rayBox(s, a, u, len) < len) return false;
    return true;
  }
  ray(o, d, len) { let best = len; for (const s of this.map.solids) { const t = rayBox(s, o, d, best); if (t < best) best = t; } return best; }
  impact(o, d, len) { // what the bullet would hit if it kept this heading: where, and is the angle too steep to skip off?
    let best = len, hit = null; for (const s of this.map.solids) { const t = rayBox(s, o, d, best); if (t < best) { best = t; hit = s; } }
    if (!hit) return null; const p = [o[0] + d[0] * best, o[1] + d[1] * best, o[2] + d[2] * best], c = sphereBox(hit, [p[0] - d[0] * 0.02, p[1] - d[1] * 0.02, p[2] - d[2] * 0.02], 0.1);
    return c ? { t: best, p, steep: hit.kind !== 'mirror' && -dot(d, c.n) >= CFG.GRAZE } : null;
  }
  floorAt(x, y, z) { // top of the highest box at or just below this point
    let best = -50;
    for (const b of this.map.solids) {
      if (b.ax || abs(x - b.c[0]) > b.h[0] || abs(z - b.c[2]) > b.h[2]) continue;
      const top = b.c[1] + b.h[1]; if (top <= y + 0.12 && top > best) best = top;
    }
    return best;
  }

  step(input) {
    const n = max(1, ceil(input.dt / (1 / 60) - 1e-6)), h = input.dt / n;
    for (let i = 0; i < n; i++) this.tick(h, i === 0 ? input : { ...input, dyaw: 0, dpitch: 0, fire: false });
  }

  tick(dt, inp) {
    const s = this.s;
    s.t += dt; s.fireCd = max(0, s.fireCd - dt);
    if (s.door.length) this.tickDoors(dt);
    this.moveSolids(s.t);
    if (s.boss) Boss.tick(this, dt);
    if (s.mode === 'body') this.tickBody(dt, inp);
    else if (s.mode === 'fly') this.tickBullet(dt, inp);
    this.tickEnemies(dt);
    this.tickEnemyBullets(dt);
    this.tickBarrels(dt);
    if (s.fuse.length) this.tickFuses(dt);
    for (let i = 0; i < s.trip.length; i++) s.trip[i] = max(0, s.trip[i] - dt);
    for (let i = 0; i < s.rings.length; i++) s.rings[i] = max(0, s.rings[i] - dt);
    if (this.level.endless) this.tickWaves(dt);
    if (s.result) return;
    if (!this.level.endless && s.en.every((e) => e.dead)) { s.result = 'won'; s.wonAt = s.t; this.emit('won', { bullets: s.eb.map((e) => ({ p: e.p.slice(), d: e.d.slice() })) }); s.eb = []; }
    else if (s.mode === 'body' && s.rounds <= 0 && !s.barrels.some((v) => v > 0) && !s.bombs.length && !s.eb.some((e) => e.back)) this.lose('empty');
  }
  lose(why, p) { if (this.s.result) return; this.s.result = 'lost'; this.s.why = why; this.emit('lost', { why, p }); }

  // --- You, on foot
  slide(p, r) { // push a walking figure out of anything it overlaps
    for (let k = 0; k < 2; k++) for (const b of this.map.solids) for (const y of [0.55, 1.3]) {
      const h = sphereBox(b, [p[0], p[1] + y, p[2]], r);
      if (h) { const l = hypot(h.n[0], h.n[2]); if (l > 0.3) { p[0] += (h.n[0] / l) * h.depth; p[2] += (h.n[2] / l) * h.depth; } }
    }
  }
  tickBody(dt, inp) { // you cannot walk: the only way to cross a room is as the bullet
    const s = this.s, b = s.body;
    b.yaw = wrap(b.yaw + (inp.dyaw || 0)); b.pitch = clamp(b.pitch + (inp.dpitch || 0), -1.4, 1.4);
    if (s.result) return;
    if (inp.fire && s.rounds > 0 && s.fireCd <= 0) this.fire();
  }
  fire() {
    const s = this.s, b = s.body, d = dirOf(b.yaw, b.pitch);
    const eye = [b.p[0], b.p[1] + CFG.EYE, b.p[2]];
    const reach = max(0, min(0.7, this.ray(eye, d, 1.2) - 0.25));
    s.rounds--; s.shots++;
    s.b = { p: [eye[0] + d[0] * reach, eye[1] + d[1] * reach, eye[2] + d[2] * reach], d, yaw: b.yaw, pitch: b.pitch, mom: 1, dist: 0, kills: 0, skip: 0, port: 0, safe: 0.12, numb: 0 };
    s.mode = 'fly';
    this.emit('fire', { p: s.b.p.slice(), d });
  }

  // --- You, as the bullet
  tickBullet(dt, inp) {
    const s = this.s, b = s.b;
    b.yaw = wrap(b.yaw + (inp.dyaw || 0)); b.pitch = clamp(b.pitch + (inp.dpitch || 0), -1.35, 1.35);
    let T = dirOf(b.yaw, b.pitch), ang = acos(clamp(dot(b.d, T), -1, 1));
    if (ang > CFG.MAX_DEV) { T = this.turn(b.d, T, CFG.MAX_DEV, ang); this.aimAt(b, T); ang = CFG.MAX_DEV; }
    const a = min(ang, CFG.TURN * dt);
    if (ang > 1e-5) b.d = this.turn(b.d, T, a, ang);
    b.skip = max(0, b.skip - dt); b.port = max(0, b.port - dt); b.safe = max(0, b.safe - dt); b.numb = max(0, b.numb - dt);
    let drain = this.level.endless ? 1 + min(0.6, s.wave * 0.03) : 1;
    for (const w of this.map.wells) { // a black sun pulls your nose towards it, and falling is free
      const r = sub(w.p, b.p), l = hypot(r[0], r[1], r[2]); if (l >= w.r) continue; drain = 0;
      const C = [r[0] / l, r[1] / l, r[2] / l], g = acos(clamp(dot(b.d, C), -1, 1)); if (g > 1e-4 && g < 3.1) b.d = this.turn(b.d, C, min(g, w.k * (1 - l / w.r) * dt), g);
    }
    const dist = CFG.SPEED * dt, n = ceil(dist / 0.13), st = dist / n;
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) b.p[k] += b.d[k] * st;
      b.dist += st; b.mom -= (st / CFG.RANGE) * drain;
      if (!this.touch(b)) return;
    }
    if (this.level.twin) this.tickTwin(dt, b);
    if (b.mom <= 0) this.endFlight('spent');
  }
  turn(d, T, a, ang) { // rotate d towards T by angle a
    if (ang > 3.1) T = norm([T[0] + 0.1, T[1], T[2] + 0.1]);
    const sn = sin(ang) || 1e-6, k0 = sin(ang - a) / sn, k1 = sin(a) / sn;
    return norm([d[0] * k0 + T[0] * k1, d[1] * k0 + T[1] * k1, d[2] * k0 + T[2] * k1]);
  }
  aimAt(b, T) { b.yaw = yawOf(T); b.pitch = clamp(pitchOf(T), -1.35, 1.35); }
  bounce(b, n, k) { // reflect the heading off a surface and stop the aim from pointing back into it
    const c = -dot(b.d, n); b.d = norm([b.d[0] + n[0] * c * k, b.d[1] + n[1] * c * k, b.d[2] + n[2] * c * k]);
    let T = dirOf(b.yaw, b.pitch); const q = dot(T, n);
    if (q < 0.05) { T = norm([T[0] + n[0] * (0.05 - q), T[1] + n[1] * (0.05 - q), T[2] + n[2] * (0.05 - q)]); this.aimAt(b, T); }
  }
  endFlight(why, n) {
    const s = this.s, b = s.b;
    this.emit('spent', { why, p: b.p.slice(), d: b.d.slice(), n, kills: b.kills });
    s.b = null; s.tw = null; s.mode = 'body'; s.fireCd = 0.05;
  }
  // everything the bullet can meet at its current position; false when the flight is over
  touch(b) {
    const s = this.s, m = this.map, p = b.p;
    for (let i = 0; i < m.portals.length; i++) {
      const a = m.portals[i]; if (b.port > 0) break;
      const r = sub(p, a.p), k = dot(r, a.n);
      if (k > 0.22 || k < -0.6 || dot(b.d, a.n) >= 0) continue;
      const side = [r[0] - a.n[0] * k, r[1], r[2] - a.n[2] * k];
      if (dot(side, side) > a.r * a.r) continue;
      const o = m.portals[a.to], turn = o.yaw - a.yaw + PI, from = p.slice();
      const sd = rot('y', turn, side); b.p = [o.p[0] + sd[0] * 0.8 + o.n[0] * 0.4, o.p[1] + side[1] * 0.8, o.p[2] + sd[2] * 0.8 + o.n[2] * 0.4];
      b.d = rot('y', turn, b.d); b.yaw = wrap(b.yaw + turn); b.port = 0.06;
      this.emit('portal', { from, p: b.p.slice(), turn });
      return true;
    }
    if (p[1] > m.size[1] - 0.15) { p[1] = m.size[1] - 0.15; if (b.d[1] > 0) { this.bounce(b, [0, -1, 0], 1.15); this.emit('ceiling', { p: p.slice() }); } }
    for (const g of m.glass) if (!s.glass[g.id] && sphereBox(g, p, CFG.BULLET_R)) this.smash(g.id, p, b.d);
    for (let i = 0; i < m.rings.length; i++) {
      const g = m.rings[i]; if (s.rings[i] > 0) continue;
      const r = sub(p, g.p), k = dot(r, g.n);
      if (abs(k) < 0.15 && dot(r, r) < g.r * g.r + 0.02) { s.rings[i] = 1.2; b.mom = 1; this.emit('ring', { i, p: g.p }); }
    }
    for (let i = 0; i < m.barrels.length; i++) if (!s.barrels[i]) {
      const q = m.barrels[i], dy = clamp(p[1], q[1], q[1] + 1.1) - p[1];
      if (hypot(p[0] - q[0], dy, p[2] - q[2]) < 0.55) this.boom(i);
    }
    for (let i = 0; i < m.switches.length; i++) if (!s.sw[i] && dist3(p, m.switches[i].p) < 0.8) this.press(i);
    for (let i = 0; i < m.trips.length; i++) { // a tripwire: it costs momentum and wakes everyone up
      if (s.trip[i] > 0) continue; const [a, c] = this.wire(i); if (toLine(p, a, c)[0] > 0.12) continue;
      s.trip[i] = 0.6; b.mom -= 0.18; for (const e of s.en) e.cd = min(e.cd, 0.1); this.emit('trip', { i, p: p.slice(), loss: 0.18 });
    }
    for (let i = 0; i < m.fuses.length; i++) if (s.fuse[i] >= 0) { // only the spark itself counts, not the line in front of it
      const f = m.fuses[i]; for (let k = 1; k < f.path.length; k++) { const [l, u] = toLine(p, f.path[k - 1], f.path[k]), at = f.at[k - 1] + u * (f.at[k] - f.at[k - 1]); if (at < s.fuse[i] - 0.9 || at > s.fuse[i] + 0.9 || dist3(p, this.sparkAt(i)) > CFG.SPARK_R) continue; s.fuse[i] = -CFG.RELIGHT; s.lit[i]++; b.mom = 1; this.emit('snuff', { i, p: p.slice() }); break; }
    }
    for (const w of m.wells) if (dist3(p, w.p) < 0.75) { this.endFlight('well'); return false; }
    for (let i = s.eb.length - 1; i >= 0; i--) {
      const e = s.eb[i]; if (e.back) continue;
      const r = sub(e.p, p), l = hypot(r[0], r[1], r[2]); if (l >= (e.you ? CFG.BURST : 0.6)) continue;
      if (l >= 0.6 && (e.bolt || dot(r, [e.d[0] * e.sp - b.d[0] * CFG.SPEED, e.d[1] * e.sp - b.d[1] * CFG.SPEED, e.d[2] * e.sp - b.d[2] * CFG.SPEED]) <= 0 || !this.clear(p, e.p))) continue; // still coming closer, or behind a wall
      if (e.you && (l >= 0.6 || dot(b.d, e.d) > -CFG.HEAD_ON)) { // you were not facing it: it hurts. Head-on, you win.
        const loss = e.bolt ? CFG.BOLT : this.diff.hurt; s.eb.splice(i, 1); if (b.numb > 0) { this.emit('eimpact', { p: e.p.slice() }); continue; } b.numb = CFG.NUMB; b.mom -= loss; b.d = norm([b.d[0] + e.d[0] * 0.25, b.d[1], b.d[2] + e.d[2] * 0.25]); this.emit('hurt', { p: e.p.slice(), d: e.d.slice(), loss }); continue;
      }
      if (e.you && this.exact(b, e)) { this.sendBack(b, e); continue; }
      { s.eb.splice(i, 1); b.mom = min(1, b.mom + (e.you ? CFG.BREAK : 0.12)); this.points(e.you ? 100 : 50); this.emit('parry', { p: e.p.slice(), d: b.d.slice(), you: e.you }); }
    }
    for (const e of s.en) {
      if (e.dead || e.inv > 0) continue;
      if (this.enemyDist(e, p) > CFG.ENEMY_R) continue;
      if (e.type === 'rival') { Boss.meetRival(this, b, e); continue; }
      const no = this.immune(e); if (no) { if (no !== 'ghost') { e.inv = 0.3; if (no === 'ward') b.mom -= 0.05; this.emit('warded', { id: e.id, p: p.slice(), ward: e.ward }); } continue; }
      if (e.type === 'shield' && !e.passive) {
        const f = dirOf(e.yaw, 0);
        if (dot(b.d, f) < -0.2) {
          this.bounce(b, norm([f[0], 0.15, f[2]]), 2); b.mom -= 0.18; e.stun = 0.5; e.inv = 0.12;
          this.emit('blocked', { id: e.id, p: p.slice(), n: f }); continue;
        }
      }
      if (e.type === 'last' && !Boss.nose(b, e)) { e.inv = 0.35; const n = norm(sub(p, e.p)); this.bounce(b, n, 1.4); b.safe = 0.3; this.emit('clash', { p: p.slice(), n }); continue; }
      const head = this.onHead(b, e);
      if (head && e.hat) { e.hat = 0; e.inv = 0.22; e.stun = 0.7; b.mom = min(1, b.mom + CFG.HAT_MOM); this.emit('hat', { id: e.id, p: headOf(e), d: b.d.slice() }); continue; }
      e.hp--; if (e.boss) b.safe = 0.3; // the armour right behind a crystal bounces you off instead of breaking you
      if (e.hp > 0) { e.inv = 0.22; e.stun = 0.7; b.mom = min(1, b.mom + 0.2); this.emit('crack', { id: e.id, p: p.slice(), d: b.d.slice() }); if (e.boss) Boss.cracked(this, e); }
      else this.kill(e, 'bullet', b.d, head);
    }
    for (const o of m.solids) {
      const h = sphereBox(o, p, CFG.BULLET_R); if (!h) continue;
      const into = -dot(b.d, h.n);
      for (let k = 0; k < 3; k++) p[k] += h.n[k] * (h.depth + 0.002);
      if (into <= 0) continue;
      if (o.kind === 'mirror') { this.bounce(b, h.n, 2); this.aimAt(b, b.d); this.emit('mirror', { p: p.slice(), n: h.n }); continue; }
      if (o.m?.limb && Boss.swinging(s.boss, o.m.limb.part)) Boss.swatted(this, b);
      if (into < CFG.GRAZE || b.safe > 0) {
        this.bounce(b, h.n, 1.35);
        if (b.skip <= 0) { b.mom -= 0.05; this.emit('graze', { p: p.slice(), n: h.n }); }
        b.skip = 0.12;
      } else { this.endFlight('wall', h.n); return false; }
    }
    return true;
  }
  onHead(b, e) { // does the line you fly go through his head?
    if (BALL[e.type] !== undefined || e.type === 'shard') return false;
    const r = sub(headOf(e), b.p), k = dot(r, b.d); return k > 0 && dot(r, r) - k * k <= CFG.HEAD_R ** 2;
  }
  exact(b, e) { // is this bullet on your nose? Both the line you fly and the way you face have to match
    const r = sub(e.p, b.p), k = dot(r, b.d);
    return k > 0 && -dot(b.d, e.d) >= CFG.EXACT_FACE && dot(r, r) - k * k <= CFG.EXACT_OFF ** 2;
  }
  target(e) { // a returned bullet wants whoever fired it, or the nearest enemy if he is already gone
    let best = null, far = Infinity;
    for (const q of this.s.en) { if (q.dead || this.immune(q)) continue; if (q.id === e.from) return q; const l = hypot(q.p[0] - e.p[0], q.p[1] - e.p[1], q.p[2] - e.p[2]); if (l < far) { far = l; best = q; } }
    return best;
  }
  sendBack(b, e) {
    const q = this.target(e); e.you = 0; e.back = 1; e.age = 0; e.sp = CFG.BACK_SPEED;
    e.d = q ? norm([q.p[0] - e.p[0], q.p[1] + (BALL[q.type] !== undefined ? 0 : 1.1) - e.p[1], q.p[2] - e.p[2]]) : [-e.d[0], -e.d[1], -e.d[2]];
    b.mom = min(1, b.mom + 0.4); this.s.perfects++; this.points(500); this.emit('perfect', { id: e.id, p: e.p.slice(), d: e.d.slice() });
  }
  enemyDist(e, p) { if (e.type === 'rival') return dist3(e.p, p) - 0.5; // he is fast, so he is generous to touch // distance from a point to the enemy's spine
    const ball = BALL[e.type]; if (ball !== undefined) return max(0, hypot(p[0] - e.p[0], p[1] - e.p[1], p[2] - e.p[2]) - ball);
    const y = clamp(p[1], e.p[1] + (e.type === 'shard' ? 0.15 : 0.35), e.p[1] + (e.type === 'shard' ? 0.8 : 1.6));
    return hypot(p[0] - e.p[0], p[1] - y, p[2] - e.p[2]);
  }
  immune(e) { // why this enemy cannot be hurt right now, or nothing
    if (e.ward && this.s.en.some((x) => x.id === e.ward && !x.dead)) return 'ward';
    if (e.type === 'ghost' && ghostly(e, this.s.t) < 0.5) return 'ghost';
    const B = this.s.boss; if (Boss.shut(this.s, e)) return 'part'; return B?.kind === 'snake' && e.boss && (B.safe > 0 || e.id !== B.tail) ? 'part' : '';
  }
  press(i) { const s = this.s; s.sw[i] = 1; if (s.b) s.b.mom = min(1, s.b.mom + 0.25); this.emit('switch', { i, p: this.map.switches[i].p }); }
  wire(i) { const w = this.map.trips[i], m = w.m; if (!m) return [w.a, w.b]; const k = m.amp * sin(2 * PI * (this.s.t / m.period + (m.phase || 0))), o = m.axis === 'x' ? [k, 0, 0] : m.axis === 'y' ? [0, k, 0] : [0, 0, k]; return [plus(w.a, o), plus(w.b, o)]; }
  tickDoors(dt) { // a door sinks into the floor once all its switches are hit
    const s = this.s; for (let i = 0; i < s.door.length; i++) { const d = this.map.doors[i]; if (s.door[i] >= 1 || !d.sw.every((k) => s.sw[k])) continue; if (!s.door[i]) this.emit('door', { i, p: [d.box[0], d.box[1] + 1, d.box[2]] }); s.door[i] = min(1, s.door[i] + dt * 3); }
  }
  sparkSpeed(i) { return this.map.fuses[i].speed * (1 + CFG.HURRY * min(5, this.s.lit[i])); }
  tickFuses(dt) { // state: metres burnt; below 0 it is out, and counts the seconds until it starts again
    const s = this.s; for (let i = 0; i < s.fuse.length; i++) { const f = this.map.fuses[i]; if (s.result) continue; if (s.fuse[i] < 0) { s.fuse[i] += dt; if (s.fuse[i] >= 0) { s.fuse[i] = 0; this.emit('relight', { i, p: f.path[0].slice() }); } continue; } s.fuse[i] += this.sparkSpeed(i) * dt; if (s.fuse[i] >= f.len) { s.fuse[i] = -99; const end = f.path[f.path.length - 1]; this.lose('fuse', end.slice()); this.explode(end); } }
  }
  sparkAt(i) { const f = this.map.fuses[i], l = this.s.fuse[i]; let k = 1; while (k < f.at.length - 1 && f.at[k] < l) k++; return plus(f.path[k - 1], sub(f.path[k], f.path[k - 1]), (l - f.at[k - 1]) / (f.at[k] - f.at[k - 1])); }
  tickTwin(dt, b) { // your reflection: the same flight on the other side of the room
    const s = this.s, m = this.map, p = [-b.p[0], b.p[1], b.p[2]], d = [-b.d[0], b.d[1], b.d[2]], tw = s.tw || (s.tw = { p, d, off: 0 }), solid = m.solids.some((o) => sphereBox(o, p, CFG.BULLET_R)); tw.p = p; tw.d = d;
    if (tw.off > 0) { tw.off -= dt; if (tw.off <= 0 && solid) tw.off = 0.1; return; }
    for (const g of m.glass) if (!s.glass[g.id] && sphereBox(g, p, 0.3)) this.smash(g.id, p, d);
    for (let i = 0; i < m.switches.length; i++) if (!s.sw[i] && dist3(p, m.switches[i].p) < 0.8) this.press(i);
    for (let i = 0; i < m.barrels.length; i++) if (!s.barrels[i] && dist3(p, [m.barrels[i][0], clamp(p[1], m.barrels[i][1], m.barrels[i][1] + 1.1), m.barrels[i][2]]) < 0.6) this.boom(i);
    for (let i = s.eb.length - 1; i >= 0; i--) if (!s.eb[i].you && !s.eb[i].back && dist3(s.eb[i].p, p) < 0.7) { const e = s.eb[i]; s.eb.splice(i, 1); this.points(50); this.emit('parry', { p: e.p.slice(), d }); }
    for (const e of s.en) {
      if (e.dead || e.inv > 0 || this.enemyDist(e, p) > CFG.ENEMY_R || this.immune(e)) continue;
      if (e.type === 'shield' && !e.passive && dot(d, dirOf(e.yaw, 0)) < -0.2) { tw.off = 1.2; e.inv = 0.3; this.emit('twin', { p }); return; }
      if (--e.hp > 0) { e.inv = 0.22; e.stun = 0.7; this.emit('crack', { id: e.id, p, d }); } else this.kill(e, 'twin', d);
    }
    if (solid && s.b) { tw.off = 1.2; this.emit('twin', { p }); } // it breaks where you did not, and comes back a moment later
  }
  hitBox(o, p, r) { return sphereBox(o, p, r); }
  kill(e, by, d, head = false) {
    const s = this.s; e.dead = 1; s.kills++;
    let chain = 1;
    if (s.b) { chain = ++s.b.kills; s.b.mom = min(1, s.b.mom + (by === 'blast' ? 0.2 : head ? CFG.HEAD_MOM : CFG.KILL_MOM)); }
    if (head) s.heads++;
    if (!s.result) s.best = max(s.best, chain); this.points(100 * chain);
    if (e.type === 'bomber') s.bombs.push({ p: [e.p[0], e.p[1] + 0.9, e.p[2]], t: 0.05 });
    if (e.type === 'splitter' && by !== 'blast') for (const k of [-1, 1]) { const l = hypot(d[0], d[2]) || 1, q = [e.p[0] - (d[2] / l) * k * 0.9, e.p[1], e.p[2] + (d[0] / l) * k * 0.9]; this.slide(q, 0.3); const h = this.addEnemy({ type: 'shard', p: q }); h.inv = 0.4; h.stun = 0.5; }
    Boss.fell(this, e);
    this.emit('kill', { id: e.id, kind: e.type, p: e.p.slice(), yaw: e.yaw, d: d.slice(), by, chain, head, left: s.en.filter((x) => !x.dead).length });
  }
  smash(id, p, d) { this.s.glass[id] = 1; this.emit('glass', { id, p: p.slice(), d: d.slice() }); }

  // --- Barrels. State: 0 = intact, above 0 = fuse burning, -1 = gone
  boom(i, fuse = 0.001) { if (!this.s.barrels[i]) this.s.barrels[i] = fuse; }
  tickBarrels(dt) {
    const s = this.s, m = this.map;
    for (let i = 0; i < s.barrels.length; i++) {
      if (!(s.barrels[i] > 0)) continue;
      s.barrels[i] -= dt; if (s.barrels[i] > 0) continue;
      s.barrels[i] = -1;
      const q = m.barrels[i]; this.explode([q[0], q[1] + 0.6, q[2]]);
    }
    for (let i = s.bombs.length - 1; i >= 0; i--) if ((s.bombs[i].t -= dt) <= 0) { const c = s.bombs[i].p; s.bombs.splice(i, 1); this.explode(c); }
  }
  explode(c) { // kills everyone near it, sets off barrels, breaks glass, and does not spare your body
    const s = this.s, m = this.map; this.emit('boom', { p: c }); {
      for (const e of s.en) {
        if (e.dead || TYPES[e.type].part || this.immune(e) === 'ward') continue;
        const r = sub([e.p[0], e.p[1] + (e.type === 'drone' ? 0 : 0.9), e.p[2]], c);
        if (hypot(...r) < CFG.BLAST) this.kill(e, 'blast', norm([r[0], r[1] + 1, r[2]]));
      }
      m.barrels.forEach((o, k) => { if (!s.barrels[k] && dist3([o[0], o[1] + 0.6, o[2]], c) < CFG.BLAST) this.boom(k, 0.13); });
      m.glass.forEach((g) => { if (!s.glass[g.id] && sphereBox(g, c, CFG.BLAST)) this.smash(g.id, g.c, norm(sub(g.c, c))); });
      const bp = s.body.p; if (!s.result && hypot(bp[0] - c[0], bp[1] + 0.9 - c[1], bp[2] - c[2]) < CFG.BLAST * 0.75) this.lose('blast', c);
    }
  }

  // --- Enemies
  tickEnemies(dt) {
    const D = this.diff, s = this.s, body = s.body.p, chest = [body[0], body[1] + 1.25, body[2]], over = !!s.result;
    for (const e of s.en) {
      if (e.dead) continue;
      const T = TYPES[e.type], drone = e.type === 'drone';
      e.inv = max(0, e.inv - dt); e.dodgeCd = max(0, e.dodgeCd - dt); e.v = 0;
      if (e.spawn > 0) { e.spawn = max(0, e.spawn - dt); continue; }
      if (T.part) continue; // boss.js moves these
      if (e.type === 'shard') { const f = this.floorAt(e.p[0], e.p[1], e.p[2]); if (e.p[1] > f + 0.01) { e.fall = (e.fall || 0) + 20 * dt; e.p[1] = max(f, e.p[1] - e.fall * dt); } else e.fall = 0; } // born on a train or a box: it drops to the floor
      if (e.ride !== undefined) { const m = this.map.moving[e.ride]; e.p = plus(e.home, sub(m.c, m.base)); } // standing on a train
      if (e.stun > 0) { e.stun -= dt; e.aim = 0; continue; }
      const dx = body[0] - e.p[0], dz = body[2] - e.p[2], far = hypot(dx, dz);
      let face = atan2(-dx, -dz), rate = 5;
      const hunting = (e.type === 'hunter' || e.type === 'sniper') && s.b;
      if (hunting) { face = atan2(-(s.b.p[0] - e.p[0]), -(s.b.p[2] - e.p[2])); rate = 9; }
      if (e.type === 'shield' && s.b) {
        const r = sub(s.b.p, e.p); if (hypot(...r) < 15) { face = atan2(-r[0], -r[2]); rate = 1.7; }
      }
      e.yaw = wrap(e.yaw + clamp(wrap(face - e.yaw), -rate * dt, rate * dt));
      // the dodger jumps sideways when it is about to be hit head-on
      if (e.type === 'dodger') {
        if (e.dodgeT > 0) { e.dodgeT -= dt; this.walk(e, e.dv[0] * dt, e.dv[1] * dt); e.v = 6; continue; }
        if (s.b && e.dodgeCd <= 0) {
          const r = [e.p[0] - s.b.p[0], e.p[1] + 1 - s.b.p[1], e.p[2] - s.b.p[2]], l = hypot(...r);
          if (l < 6.5 && l > 1.5 && dot(r, s.b.d) / l > 0.94) {
            const side = this.rand() < 0.5 ? 1 : -1, q = [-s.b.d[2], s.b.d[0]], k = hypot(...q) || 1;
            e.dv = [(q[0] / k) * side * 9, (q[1] / k) * side * 9]; e.dodgeT = 0.24; e.dodgeCd = 2.4; e.aim = 0;
            this.emit('dodge', { id: e.id, p: e.p.slice() }); continue;
          }
        }
      }
      if (e.walk) { // patrol between fixed points
        const q = e.walk[e.wi % e.walk.length], r = drone ? sub(q, e.p) : [q[0] - e.p[0], 0, q[2] - e.p[2]], l = hypot(...r), v = 1.7;
        if (l < 0.15) e.wi++; else { const k = min(1, (v * dt) / l); for (let i = 0; i < 3; i++) e.p[i] += r[i] * k; e.v = v; }
      }
      if (e.passive || over || T.calm) continue;
      if (e.type === 'ghost' && ghostly(e, s.t) < 0.5) { e.aim = 0; continue; }
      const eye = drone ? e.p : [e.p[0], e.p[1] + 1.45, e.p[2]];
      if (e.type === 'hunter') { this.hunt(e, dt, eye, D); continue; }
      if (e.type === 'sniper') { this.snipe(e, dt, eye, D); continue; }
      const sees = !T.blade && this.clear(eye, chest);
      if (T.speed && !e.walk && e.ride === undefined && (far > T.range || !sees) && (e.type === 'shard' || abs(e.p[1] - body[1]) < 0.5)) {
        const g = this.path(e.p, body, far); this.walk(e, g[0] * T.speed * dt, g[1] * T.speed * dt); e.v = T.speed;
      }
      if (e.type === 'bomber' && far < 1.7 && abs(e.p[1] - body[1]) < 1.5) { e.dead = 1; this.explode([e.p[0], e.p[1] + 0.9, e.p[2]]); continue; }
      if (T.blade) { if (far < 1.15 && abs(e.p[1] - body[1]) < 1.2) this.lose('melee', e.p.slice()); continue; }
      e.cd = max(0, e.cd - dt);
      if (sees && e.cd <= 0) {
        e.aim += dt / (T.aim * D.pace);
        if (e.aim >= 1) {
          const f = dirOf(e.yaw, 0), from = drone ? [e.p[0] + f[0] * 0.5, e.p[1], e.p[2] + f[2] * 0.5] : [e.p[0] + f[0] * 0.75, e.p[1] + 1.42, e.p[2] + f[2] * 0.75];
          s.eb.push({ id: s.nextId++, p: from, d: norm(sub(chest, from)), sp: D.body, age: 0 });
          e.aim = 0; e.cd = T.reload * D.pace; this.emit('eshot', { id: e.id, p: from.slice() });
        }
      } else e.aim = max(0, e.aim - dt);
    }
  }
  hunt(e, dt, eye, D) { // hunters only care about the bullet in the air, and aim ahead of it
    const s = this.s, b = s.b;
    if (!b) { e.aim = max(0, e.aim - dt * 2); e.left = 0; return; }
    e.cd = max(0, e.cd - dt); const r = hypot(b.p[0] - eye[0], b.p[1] - eye[1], b.p[2] - eye[2]), sees = !(this.level.dark && r > 12) && this.clear(eye, b.p); // in the dark they only see you up close
    if (!sees || e.cd > 0 || r < 3) { e.aim = max(0, e.aim - dt); return; }
    e.aim += e.left ? dt / 0.17 : (dt / (D.hAim * D.pace)) * (this.level.endless ? min(1.7, 1 + max(0, s.wave - 6) * 0.06) : 1);
    if (e.aim < 1) return;
    const f = dirOf(e.yaw, 0), from = [e.p[0] + f[0] * 0.8, e.p[1] + 1.42, e.p[2] + f[2] * 0.8], lead = min(9, (r / (D.hunt + CFG.SPEED)) * CFG.SPEED);
    const at = [b.p[0] + b.d[0] * lead, max(0.3, b.p[1] + b.d[1] * lead), b.p[2] + b.d[2] * lead];
    s.eb.push({ id: s.nextId++, p: from, d: norm(sub(at, from)), sp: D.hunt, age: 0, you: 1, from: e.id });
    e.left = (e.left || D.burst) - 1; e.aim = 0; e.cd = e.left ? 0 : D.hReload * D.pace; this.emit('eshot', { id: e.id, p: from.slice(), you: 1 });
  }
  snipe(e, dt, eye, D) { // his line follows you, then freezes for a blink, then he fires along it. Turn, and he misses
    const s = this.s, b = s.b; if (!b) { e.aim = 0; e.lock = null; return; }
    e.cd = max(0, e.cd - dt); const r = dist3(b.p, eye); if (e.cd > 0 || (e.aim < 0.78 && (r < 4 || !this.clear(eye, b.p)))) { e.aim = max(0, e.aim - dt); if (e.aim < 0.78) e.lock = null; return; }
    if (e.aim < 0.78) { const lead = CFG.SPEED * (0.22 * TYPES.sniper.aim * D.pace + r / 60); e.lock = plus(b.p, b.d, lead); }
    e.aim += dt / (TYPES.sniper.aim * D.pace); if (e.aim < 1) return;
    const f = dirOf(e.yaw, 0), from = [e.p[0] + f[0] * 0.8, e.p[1] + 1.42, e.p[2] + f[2] * 0.8];
    s.eb.push({ id: s.nextId++, p: from, d: norm(sub(e.lock, from)), sp: 60, age: 0, you: 1, bolt: 1, from: e.id }); e.aim = 0; e.lock = null; e.cd = TYPES.sniper.reload * D.pace; this.emit('eshot', { id: e.id, p: from.slice(), you: 1, bolt: 1 });
  }
  walk(e, dx, dz) {
    const p = [e.p[0] + dx, e.p[1], e.p[2] + dz]; this.slide(p, 0.36);
    const f = this.floorAt(p[0], p[1], p[2]); if (abs(f - e.p[1]) < 0.1 || (e.type === 'shard' && f < e.p[1])) e.p = p; // halves jump down, everyone else stays on his level
  }
  // Path finding: a flood fill from your body over a grid; walkers step to the neighbour with the lowest number.
  path(from, to, far) {
    const a = [from[0], from[1] + 0.6, from[2]], b = [to[0], to[1] + 0.6, to[2]];
    const straight = [(to[0] - from[0]) / far, (to[2] - from[2]) / far];
    if (far < 1.5) return straight;
    const side = [-straight[1] * 0.4, straight[0] * 0.4];
    if (this.clear([a[0] + side[0], a[1], a[2] + side[1]], [b[0] + side[0], b[1], b[2] + side[1]]) && this.clear([a[0] - side[0], a[1], a[2] - side[1]], [b[0] - side[0], b[1], b[2] - side[1]])) return straight;
    const N = this.nav(to), c = floor((from[0] + N.w / 2) / N.g), r = floor((from[2] + N.d / 2) / N.g);
    let best = Infinity, go = straight;
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
      const cx = c + x, cy = r + y; if ((!x && !y) || cx < 0 || cy < 0 || cx >= N.nx || cy >= N.ny) continue;
      const v = N.f[cy * N.nx + cx]; if (v < 0) continue;
      const cost = v + (x && y ? 0.41 : 0);
      if (cost < best) { best = cost; const gx = (cx + 0.5) * N.g - N.w / 2 - from[0], gz = (cy + 0.5) * N.g - N.d / 2 - from[2], l = hypot(gx, gz) || 1; go = [gx / l, gz / l]; }
    }
    return go;
  }
  nav(to) {
    const [w, , d] = this.map.size, g = 0.5, nx = ceil(w / g), ny = ceil(d / g);
    const tx = clamp(floor((to[0] + w / 2) / g), 0, nx - 1), tz = clamp(floor((to[2] + d / 2) / g), 0, ny - 1), key = tx + ',' + tz;
    if (this.navKey === key) return this.navMap;
    if (!this.walls) {
      this.walls = new Uint8Array(nx * ny);
      for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
        const q = [(x + 0.5) * g - w / 2, to[1] + 0.9, (y + 0.5) * g - d / 2];
        for (const b of this.map.solids) if ((b.kind === 'box' || b.kind === 'window') && sphereBox(b, q, 0.42)) { this.walls[y * nx + x] = 1; break; }
      }
    }
    const f = new Int32Array(nx * ny).fill(-1), Q = [tz * nx + tx]; f[Q[0]] = 0;
    for (let i = 0; i < Q.length; i++) {
      const c = Q[i], x = c % nx, y = (c / nx) | 0;
      for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + ax, Y = y + ay; if (X < 0 || Y < 0 || X >= nx || Y >= ny) continue;
        const k = Y * nx + X; if (f[k] >= 0 || this.walls[k]) continue; f[k] = f[c] + 1; Q.push(k);
      }
    }
    this.navKey = key; return (this.navMap = { f, w, d, g, nx, ny });
  }
  // A bullet outlives whoever fired it. It is only gone when it hits something, you break it, or the level is won.
  tickEnemyBullets(dt) {
    const s = this.s, bp = s.body.p;
    for (let i = s.eb.length - 1; i >= 0; i--) {
      const e = s.eb[i], sp = e.sp, n = ceil((sp * dt) / 0.2); e.age += dt;
      if (e.you && s.b && !e.near && hypot(s.b.p[0] - e.p[0], s.b.p[1] - e.p[1], s.b.p[2] - e.p[2]) < 1.8) { e.near = 1; this.emit('near', { p: e.p.slice() }); }
      let eaten = false; for (const w of this.map.wells) { // black suns bend every bullet and swallow the ones that touch them
        const r = sub(w.p, e.p), l = hypot(r[0], r[1], r[2]); if (l < 0.8) { eaten = true; this.emit('eimpact', { p: e.p.slice() }); break; } if (l >= w.r || e.back) continue;
        const C = [r[0] / l, r[1] / l, r[2] / l], g = acos(clamp(dot(e.d, C), -1, 1)); if (g > 1e-4 && g < 3.1) e.d = this.turn(e.d, C, min(g, w.k * 0.8 * (1 - l / w.r) * dt), g);
      }
      if (eaten) { s.eb.splice(i, 1); continue; }
      if (e.you && !e.bolt && s.b) { const T = norm(sub(s.b.p, e.p)), a = acos(clamp(dot(e.d, T), -1, 1)); if (a > 1e-4 && a < 1.9) e.d = this.turn(e.d, T, min(a, this.diff.curve * dt), a); }
      if (e.back) { // yours now: it bends towards its target and gives up after a few seconds
        const q = this.target(e); if (q) { const T = norm([q.p[0] - e.p[0], q.p[1] + (BALL[q.type] !== undefined ? 0 : 1.1) - e.p[1], q.p[2] - e.p[2]]), a = acos(clamp(dot(e.d, T), -1, 1)); if (a > 1e-4) e.d = this.turn(e.d, T, min(a, CFG.BACK_TURN * dt), a); }
      }
      let gone = e.p[1] > this.map.size[1] + 1 || (e.back && e.age > 4);
      for (let k = 0; k < n && !gone; k++) {
        for (let j = 0; j < 3; j++) e.p[j] += (e.d[j] * sp * dt) / n;
        const y = clamp(e.p[1], bp[1] + 0.3, bp[1] + 1.55);
        if (e.back && this.strike(e)) { gone = true; break; }
        if (!e.you && !e.back && !s.result && hypot(e.p[0] - bp[0], e.p[1] - y, e.p[2] - bp[2]) < 0.34) { this.lose('shot', e.p.slice()); gone = true; break; }
        for (const g of this.map.glass) if (!s.glass[g.id] && sphereBox(g, e.p, 0.06)) this.smash(g.id, e.p, e.d);
        for (const b of this.map.solids) if (sphereBox(b, e.p, 0.05)) { gone = true; this.emit('eimpact', { p: e.p.slice() }); break; }
      }
      if (gone) s.eb.splice(i, 1);
    }
  }

  strike(e) { // a returned bullet meets someone: true when it is used up
    for (const q of this.s.en) {
      if (q.dead || q.type === 'rival' || this.enemyDist(q, e.p) > 0.45 || this.immune(q)) continue;
      if (q.type === 'shield' && !q.passive && dot(e.d, dirOf(q.yaw, 0)) < -0.2) this.emit('eimpact', { p: e.p.slice() });
      else if (--q.hp > 0) { q.inv = 0.22; q.stun = 0.7; this.emit('crack', { id: q.id, p: e.p.slice(), d: e.d.slice() }); if (q.boss) Boss.cracked(this, q); }
      else this.kill(q, 'return', e.d);
      return true;
    }
    return false;
  }

  // --- Endless mode
  nextWave() {
    const s = this.s, w = ++s.wave, n = min(14, 2 + ceil(w * 0.9)), pool = ['gun', 'gun'];
    if (w >= 2) pool.push('runner'); if (w >= 3) pool.push('drone', 'drone'); if (w >= 4) pool.push('shield');
    if (w >= 5) pool.push('dodger'); if (w >= 6) pool.push('armor'); if (w >= 6) pool.push('hunter'); if (w >= 8) pool.push('dodger', 'shield', 'armor', 'hunter'); if (w >= 11) pool.push('hunter', 'hunter');
    for (let i = 0; i < n; i++) s.queue.push(pool[floor(this.rand() * pool.length)]);
    if (w > 1) { s.rounds = min(6, s.rounds + 2); this.points(250 * (w - 1)); }
    s.spawnCd = 0; this.emit('wave', { wave: w, n });
  }
  tickWaves(dt) {
    const s = this.s; if (s.result) return;
    s.spawnCd -= dt;
    const alive = s.en.filter((e) => !e.dead).length;
    if (s.queue.length && s.spawnCd <= 0 && alive < 9) {
      const type = s.queue[0], air = type === 'drone', pts = (air ? this.level.air : this.level.ground).filter((p) =>
        !s.en.some((e) => !e.dead && hypot(e.p[0] - p[0], e.p[2] - p[2]) < 1.5) && hypot(p[0] - s.body.p[0], p[2] - s.body.p[2]) > 10
        && (type === 'gun' || type === 'dodger' || type === 'hunter' || air || p[1] < 0.1) && (!s.b || hypot(p[0] - s.b.p[0], p[2] - s.b.p[2]) > 4));
      if (pts.length) {
        s.queue.shift(); const p = pts[floor(this.rand() * pts.length)];
        this.addEnemy({ type, p, delay: 1.4 + this.rand() * 2.2 }, true);
        const e = s.en[s.en.length - 1]; this.emit('spawn', { id: e.id, p: e.p.slice() });
        s.spawnCd = 0.22;
      } else s.spawnCd = 0.3;
    }
    if (!s.queue.length && alive <= 1) { s.en = s.en.filter((e) => !e.dead); this.nextWave(); }
  }
}
