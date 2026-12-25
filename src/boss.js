// THE BOSSES. A boss is built from things the rules already know: black solids you must fly around (limbs) and red
// pieces you can kill (cores, segments...). This file decides how they move, when they shoot and what happens when a
// piece dies. Everything it remembers lives in sim.s.boss, so replays and the bot work as in any other level.
import { sin, cos, acos } from './maths.js';
import { clamp, dot, sub, plus, far, norm, wrap, dirOf, yawOf, rot, toLine } from './vec.js';
const { PI, min, max } = Math;

// --- The Colossus. Local coordinates: he looks along -z, the numbers are metres.  [x, y, z (centre), width, height, depth, limb]
const GIANT = {
  limbs: [[-1.1, 1.5, 0, 1.1, 3, 1.2, 'kneeL'], [1.1, 1.5, 0, 1.1, 3, 1.2, 'kneeR'], [0, 3.35, 0, 2.7, 0.8, 1.3], [0, 5, 0, 3.3, 2.4, 1.5], [0, 7, 0, 1.05, 1.25, 1.1],
    [-2.35, 5.35, 0, 0.95, 1.7, 0.95, 'left'], [-2.35, 4.45, -1.5, 0.8, 0.8, 2.6, 'left'], [2.35, 5.35, 0, 0.95, 1.7, 0.95, 'right'], [2.35, 4.45, -1.5, 0.8, 0.8, 2.6, 'right']], // 6 and 8 are the forearms
  cores: { kneeL: [-1.1, 2, 1.05], kneeR: [1.1, 2, 1.05], left: [-2.6, 6.75, 0], right: [2.6, 6.75, 0], back: [0, 5.3, 1.2], belly: [0, 3.5, -1.1] },
  heart: [[0, 5.3, -1.25], [0, 5.3, 1.25], [0, 8.1, 0]], // chest, then back, then the top of his head
};
// How he fights back. Every part has its own attack, so breaking a part takes that attack away. Each one shows itself first (wind).
export const FIGHT = {
  swat: { wind: 0.3, hit: 0.22, rest: 0.25, loss: 0.25 },   // an arm: he swings at your height when you fly close
  stomp: { wind: 0.36, hit: 0.08, rest: 0.1, loss: 0.22, speed: 17, reach: 17, high: 2.2 }, // a knee: a ring runs over the floor, fly above it
  beam: { wind: 0.45, hit: 0.9, rest: 0.1, loss: 1.1, wide: 0.5, turn: 1.4 }, // the eyes, once he is hurt: a beam that follows you. loss is per second
};
const EYES = [0, 7.1, -0.75];
// --- The Gun. Local coordinates: the barrel runs along +z, towards you.
const GUN = {
  at: [0, 7, -24], reach: 3.3, drum: [0, -0.6, -3.4], long: 12,
  limbs: [[0, 1.45, 6, 3.3, 0.4, 12], [0, -1.45, 6, 3.3, 0.4, 12], [-1.45, 0, 6, 0.4, 2.5, 12], [1.45, 0, 6, 0.4, 2.5, 12], [0, 0, -0.5, 3.3, 3.3, 1],
    [0, -0.6, -3.4, 4.9, 2.6, 3.6, 'spin', 0], [0, -0.6, -3.4, 4.9, 2.6, 3.6, 'spin', PI / 3], [0, -0.6, -3.4, 4.9, 2.6, 3.6, 'spin', (2 * PI) / 3],
    [0, 0, -6.2, 4.2, 5, 0.9], [0, -3.6, -8, 1.9, 6.6, 2.7, 'grip', 0.3], [0, 3.1, -6.6, 0.9, 1.7, 0.9, 'grip', -0.5]],
};
// The last fight: one bullet, five phases. todo = hits still to come after each phase, for the health bar.
const PHASES = ['', 'Six', 'Reload', 'The ring', 'The heart', 'The last round'], TODO = [0, 20, 14, 8, 5, 0];
const SIGHT = [0, 3.1, 1], PORTS = [[-4.4, 2.6, -3.4], [4.4, 2.6, -3.4]], HEART = [[0, 0, 0.9], [0, 5, -6.6], [0, 0, 0.9]]; // where the red sight sits, where it throws shells out, and where the heart hides
export const LASTGUN = { ring: 12, close: 1.5, blast: { wind: 0.65, hit: 0.2, loss: 0.5, again: 2.1 }, kick: { wind: 0.6, reach: 6, loss: 0.3 }, refill: 0.5, hits: 5, back: 2 };
export const lastSpeed = (e) => 8.5 + 1.4 * (LASTGUN.hits - e.hp); // the last round, metres per second: faster after every hit
const SETS = { giant: GIANT.limbs, gun: GUN.limbs };
export const limbs = (kind) => (SETS[kind] || []).map(([x, y, z, w, h, d, part, a]) => ({ at: [x, y, z], h: [w / 2, h / 2, d / 2], part, a0: a || 0, ax: kind === 'giant' ? 'y' : part === 'spin' ? 'z' : part === 'grip' ? 'x' : undefined }));

// --- The Queue follows a closed figure of eight; the table turns "metres travelled" into a point on it.
const TRACK = (() => {
  const at = (u) => [12.5 * sin(u), 6 + 2.9 * cos(u), -4 + 12.5 * sin(2 * u)], pts = [at(0)], len = [0];
  for (let i = 1; i <= 720; i++) { pts.push(at((i / 720) * 2 * PI)); len.push(len[i - 1] + far(pts[i], pts[i - 1])); }
  return { pts, len, total: len[720] };
})();
export function track(d) {
  d = ((d % TRACK.total) + TRACK.total) % TRACK.total; let a = 0, b = 720; while (b - a > 1) { const m = (a + b) >> 1; if (TRACK.len[m] <= d) a = m; else b = m; }
  const k = (d - TRACK.len[a]) / (TRACK.len[b] - TRACK.len[a]); return plus(TRACK.pts[a], sub(TRACK.pts[b], TRACK.pts[a]), k);
}
export const GAP = 1.25;

export function init(level) {
  const kind = level.boss; if (!kind) return null;
  if (kind === 'giant') return { kind, p: [0, 0, -9], yaw: PI, cut: {}, knees: 0, you: 1.2, left: 0, body: 4, open: 0, hits: 0, act: null, wait: 0.3, gaze: null, rest: 0.3, ring: null, volley: 0, arm: { left: [0, 0, 0], right: [0, 0, 0] }, leg: { kneeL: 0, kneeR: 0 } };
  if (kind === 'snake') return { kind, d: 6, safe: 0, eaten: 0, you: 1.4, body: 5, tail: 0, p: null, f: [0, 0, 1] };
  if (kind === 'rival') return { kind, mode: 'wait', t: 0, daze: 0 };
  return { kind, x: 0, w: 0, amp: 2.2, spin: 0, body: 4.5, open: 0, hits: 0, turn: 1, phase: 1, gone: 0, you: 1.4, left: 0, volley: 0, r: 0, spinR: 0, way: 0, gaze: null, rest: 1, cock: 0, kick: 2.5 };
}
export function spawn(sim) { // the red pieces
  const B = sim.s.boss; if (!B) return; const put = (type, p, more = {}) => sim.addEnemy({ type, p }, false, more);
  if (B.kind === 'giant') for (const k in GIANT.cores) put('core', [0, 0, 0], { part: GIANT.cores[k], name: k });
  if (B.kind === 'gun') for (let i = 0; i < 6; i++) put('core', [0, 0, 0], { k: i });
  if (B.kind === 'snake') { const head = put('head', track(B.d)); B.head = head.id; for (let i = 1; i <= 15; i++) B.tail = put('segment', track(B.d - i * GAP), { i }).id; }
  if (B.kind === 'rival') { const [x, , z] = sim.level.host, r = put('rival', [x, 4, z + 5], { hp: 5, d: [0, 0, 1] }); put('host', sim.level.host, { ward: r.id }); }
  place(sim);
}
const world = (B, v) => (B.kind === 'giant' ? plus(B.p, rot('y', B.yaw, v)) : [GUN.at[0] + B.x + v[0], GUN.at[1] + v[1], GUN.at[2] + v[2]]);
export function placeLimb(b, B) { // where a black part is right now
  const L = b.m.limb; if (B.gone || B.cut?.[L.part]) { b.c = [0, -99, 0]; return; }
  if (B.kind === 'giant' && L.at[2] === -1.5) { const [a, lift, reach] = B.arm[L.part]; b.c = world(B, plus([L.at[0], L.at[1] + lift, 0], rot('y', a, [0, 0, -1.5 - reach]))); b.a = wrap(B.yaw + a); return; }
  if (B.leg?.[L.part]) { b.c = world(B, [L.at[0], L.at[1] + B.leg[L.part], L.at[2]]); b.a = B.yaw; return; }
  b.c = world(B, L.at); b.a = B.kind === 'giant' ? B.yaw : L.part === 'spin' ? B.spin + L.a0 : L.a0;
}
function place(sim) { // where every red piece is right now
  const s = sim.s, B = s.boss;
  for (const e of s.en) {
    if (e.dead || !e.boss) continue;
    if (e.orb !== undefined) { const a = B.spinR + (e.orb * PI) / 3, c = s.body.p; e.p = [c[0] + cos(a) * B.r, 2.6 + 0.9 * sin(a * 2 + s.t), c[2] + sin(a) * B.r]; }
    else if (e.type === 'last') { const q = lastAt(s, B.way), n = lastAt(s, B.way + 0.3); e.d = norm(sub(n, q)); e.p = q; }
    else if (e.part) e.p = world(B, B.leg?.[e.name] ? [e.part[0], e.part[1] + B.leg[e.name], e.part[2]] : e.part);
    else if (e.type === 'core') { const a = B.spin + (e.k * PI) / 3, D = GUN.drum; e.p = world(B, [D[0] + cos(a) * GUN.reach, D[1] + sin(a) * GUN.reach, D[2]]); }
    else if (e.type === 'segment') e.p = track(B.d - e.i * GAP);
    else if (e.type === 'head') { if (B.p) e.p = B.p.slice(); else { e.p = track(B.d); B.f = norm(sub(track(B.d + 0.4), e.p)); } }
  }
}
function lastAt(s, w) { // the last round weaves towards your chest, and flies straighter the closer it gets
  const A = [0, 7, -22], c = [s.body.p[0], s.body.p[1] + 1.2, s.body.p[2]], D = sub(c, A), l = far(c, A), u = clamp(w / l, 0, 1), k = 3.4 * (1 - u) * min(1, w / 6); return plus(plus(A, D, u), [sin(w * 0.33) * k * 1.5, sin(w * 0.21) * k * 0.7, 0]);
}
function atYou(sim, from, id) { // one homing bullet, aimed ahead of you
  const s = sim.s, b = s.b, D = sim.diff, r = far(b.p, from), lead = min(9, (r / (D.hunt + 24)) * 24);
  s.eb.push({ id: s.nextId++, p: from, d: norm(sub([b.p[0] + b.d[0] * lead, max(0.3, b.p[1] + b.d[1] * lead), b.p[2] + b.d[2] * lead], from)), sp: D.hunt, age: 0, you: 1, from: id }); sim.emit('eshot', { id: 0, p: from.slice(), you: 1 });
}
function atBody(sim, from) { // one heavy slug at your body
  const s = sim.s, c = [s.body.p[0], s.body.p[1] + 1.25, s.body.p[2]]; s.eb.push({ id: s.nextId++, p: from, d: norm(sub(c, from)), sp: sim.diff.body, age: 0, slug: 1 }); sim.emit('eshot', { id: 0, p: from.slice(), slug: 1 });
}
const steer = (sim, d, to, rate) => { const a = acos(clamp(dot(d, to), -1, 1)); return a < 1e-4 ? d : sim.turn(d, to, min(a, rate), a); };

// The Colossus chooses an attack, winds up, strikes, rests. His limbs (act) and his eyes (gaze) work at the same time.
function fight(sim, dt, B, b, rage) {
  const s = sim.s, A = B.act, R = B.ring;
  if (R) { // the shockwave of a stomp
    R.r += FIGHT.stomp.speed * dt; if (R.r > FIGHT.stomp.reach) B.ring = null;
    else if (b && !R.done && b.p[1] < FIGHT.stomp.high && Math.abs(far([b.p[0], 0, b.p[2]], R.p) - R.r) < 0.7) { R.done = 1; const o = norm(sub([b.p[0], 0, b.p[2]], R.p)); hit(sim, b, 'stomp', FIGHT.stomp.loss, [b.d[0] * 0.5 + o[0] * 0.4, 0.9, b.d[2] * 0.5 + o[2] * 0.4]); }
  }
  if (A) {
    const F = FIGHT[A.k]; A.t += dt; const u = A.t - F.wind, end = u > F.hit + F.rest;
    if (A.k === 'swat') {
      const arm = B.arm[A.part], side = A.part === 'right' ? 1 : -1;
      if (B.cut[A.part]) { B.act = null; B.wait = 0.15; return; }
      if (u < -0.08 && b) aimArm(B, b, A, -u); // he follows you until just before he strikes: turn late and he misses
      if (u < 0) { const k = min(1, dt * 20); arm[0] += (A.aim - side * 1.25 - arm[0]) * k; arm[1] += (A.lift - arm[1]) * k; arm[2] += (1.7 - arm[2]) * k; }
      else if (u < F.hit) {
        arm[0] = A.aim + side * (2.5 * (u / F.hit) - 1.25); const box = sim.map.moving.find((m) => m.m.limb?.part === A.part && m.m.limb.at[2] === -1.5); placeLimb(box, B);
        if (b && !A.done && sim.hitBox(box, b.p, 0.7)) swatted(sim, b);
      } else { const k = min(1, dt * 11); for (let i = 0; i < 3; i++) arm[i] -= arm[i] * k; }
      if (end) B.arm[A.part] = [0, 0, 0];
    } else if (A.k === 'stomp') {
      if (!s.en.some((e) => e.name === A.part && !e.dead)) { B.leg[A.part] = 0; B.act = null; B.wait = 0.15; return; }
      if (u < 0) B.leg[A.part] = 0.9 * min(1, A.t / (F.wind * 0.7)); else B.leg[A.part] = max(0, 0.9 * (1 - u / F.hit));
      if (u >= F.hit && !A.done) { A.done = 1; B.leg[A.part] = 0; const p = world(B, [A.part === 'kneeL' ? -1.1 : 1.1, 0, 0]); B.ring = { p, r: 0.8, done: 0 }; sim.emit('slam', { p: p.slice() }); }
    }
    if (end) { B.act = null; B.wait = 0.4 * rage; }
  } else if ((B.wait -= dt) <= 0 && b) limbsTurn(sim, B, b);
}
function stare(sim, dt, B, b, rage) { // the eyes, once he has lost three pieces
  const s = sim.s, A = B.gaze, F = FIGHT.beam, gun = B.kind === 'gun'; if (!b) { B.gaze = null; B.rest = 0.4; return; }
  if (A) {
    A.t += dt; const u = A.t - F.wind;
    const eye = eyeOf(B), T = norm(sub(b.p, eye)); if (gun || dot(T, dirOf(B.yaw, 0)) > -0.15) A.d = steer(sim, A.d, T, (u < 0 ? 4 : FIGHT.beam.turn) * dt); // behind him he cannot follow
    A.len = sim.ray(eye, A.d, 60);
    if (u >= 0 && !A.done) { A.done = 1; A.tick = 0; sim.emit('beam', { p: eye }); }
    if (u >= 0 && u < F.hit && toLine(b.p, eye, plus(eye, A.d, A.len))[0] < F.wide) { b.mom -= F.loss * dt; A.tick -= dt; if (A.tick <= 0) { A.tick = 0.14; sim.emit('hurt', { p: b.p.slice(), d: A.d.slice(), loss: F.loss * 0.14, by: 'beam' }); } }
    if (u > F.hit + F.rest) { B.gaze = null; B.rest = 1.1 * rage; }
    return;
  }
  if ((!gun && B.hits < 3) || (B.rest -= dt) > 0) return;
  const eye = eyeOf(B), T = norm(sub(b.p, eye)); if ((gun || dot(T, dirOf(B.yaw, 0)) > 0.1) && far(eye, b.p) > 3 && sim.clear(eye, b.p)) begin(sim, B, { k: 'beam', t: 0, d: T, len: 1, tick: 0 }, eye);
}
const eyeOf = (B) => world(B, B.kind === 'gun' ? SIGHT : EYES);
function limbsTurn(sim, B, b) {
  const s = sim.s, soon = plus(b.p, b.d, 8), flat = far([b.p[0], 0, b.p[2]], B.p); let part = '', best = 5.2;
  for (const k of ['left', 'right']) if (!B.cut[k]) { const l = far([soon[0], clamp(soon[1], 1.9, 8.2), soon[2]], world(B, [k === 'left' ? -2.35 : 2.35, clamp(soon[1], 1.9, 8.2), 0])); if (l < best && soon[1] < 9.6) { best = l; part = k; } }
  if (part) { const A = { k: 'swat', t: 0, part, aim: 0, lift: 0 }; aimArm(B, b, A, FIGHT.swat.wind); return begin(sim, B, A, world(B, [part === 'left' ? -2.35 : 2.35, 4.45, 0])); }
  const knee = b.p[1] < 4 && flat < 15 && s.en.filter((e) => !e.dead && (e.name === 'kneeL' || e.name === 'kneeR')).sort((x, y) => far(x.p, b.p) - far(y.p, b.p))[0];
  if (knee) return begin(sim, B, { k: 'stomp', t: 0, part: knee.name }, knee.p);
  B.wait = 0.05;
}
function begin(sim, B, A, p) { B[A.k === 'beam' ? 'gaze' : 'act'] = A; sim.emit('wind', { k: A.k, p: p.slice() }); }
function aimArm(B, b, A, left) { // where will you be when the arm comes round?
  const side = A.part === 'right' ? 1 : -1, q = plus(b.p, b.d, 24 * (left + 0.08)), l = rot('y', -B.yaw, sub(q, B.p)), a = yawOf([l[0] - side * 2.35, 0, l[2]]);
  A.aim = side > 0 ? clamp(a, -2.4, 0.7) : clamp(a, -0.7, 2.4); A.lift = clamp(q[1] - 4.45, -2.6, 3.5);
}
function hit(sim, b, by, loss, d) { b.mom -= loss; b.d = norm(d); b.safe = 0.35; sim.emit('hurt', { p: b.p.slice(), d: b.d.slice(), loss, by }); }
export function swatted(sim, b) { // also called when you fly into an arm that is mid-swing
  const B = sim.s.boss, A = B.act; if (A.done) return; A.done = 1; const side = A.part === 'right' ? 1 : -1, a = B.yaw + B.arm[A.part][0], out = dirOf(a, 0), along = dirOf(a + side * PI / 2, 0);
  hit(sim, b, 'swat', FIGHT.swat.loss, [along[0] + out[0] * 0.7, 0.35, along[2] + out[2] * 0.7]);
}
export const swinging = (B, part) => B?.act?.k === 'swat' && B.act.part === part && B.act.t > FIGHT.swat.wind && B.act.t < FIGHT.swat.wind + FIGHT.swat.hit;
export const warnings = (s) => { const w = [s.boss?.act, s.boss?.gaze].map((A) => warning(s.boss, A)).filter(Boolean), B = s.boss, K = LASTGUN.blast; if (B?.kind === 'gun' && B.phase < 3 && B.kick <= LASTGUN.kick.wind) w.push({ k: 'kick', on: 1 - max(0, B.kick) / LASTGUN.kick.wind, p: world(B, GUN.drum), to: null }); if (B?.cock > 0) w.push({ k: 'blast', on: B.cock > K.hit ? 1 - (B.cock - K.hit) / K.wind : 1.01, p: world(B, [0, 0, 12.4]), to: null }); return w; };
function warning(B, A) { // for the picture: what he is about to do, how far along (0..1, above 1 = striking) and where
  if (!A) return null; const F = FIGHT[A.k], k = A.t < F.wind ? A.t / F.wind : A.t < F.wind + F.hit ? 1.01 : 2; if (k === 2) return null;
  const eye = eyeOf(B), side = A.part === 'right' ? 1 : -1; let p = eye; if (A.k === 'swat') { const [a, lift, reach] = B.arm[A.part]; p = world(B, plus([side * 2.35, 4.45 + lift, 0], rot('y', a, [0, 0, -1.8 - reach]))); } else if (A.k === 'stomp') p = world(B, [A.part === 'kneeL' ? -1.1 : 1.1, 0.6, 0]);
  return { k: A.k, on: k, p, to: A.k === 'beam' ? plus(eye, A.d, A.len) : null };
}

export function tick(sim, dt) {
  const s = sim.s, B = s.boss, D = sim.diff, b = s.b, body = s.body.p, over = !!s.result;
  if (B.kind === 'giant') {
    const at = b ? b.p : body, face = yawOf([at[0] - B.p[0], 0, at[2] - B.p[2]]), slow = 1 - B.knees * 0.35;
    B.yaw = wrap(B.yaw + clamp(wrap(face - B.yaw), -0.6 * slow * dt, 0.6 * slow * dt)); B.v = 0;
    if (!over && body[2] - B.p[2] > 11) { B.p = [B.p[0], 0, B.p[2] + 0.5 * slow * dt]; B.v = 0.5 * slow; }
    place(sim); if (over) return;
    const rage = max(0.55, 1 - 0.07 * B.hits), busy = B.act?.k === 'swat' ? B.act.part : ''; fight(sim, dt, B, b, rage); stare(sim, dt, B, b, rage);
    if (B.volley > 0 && b) { B.you -= dt; if (B.you <= 0) { B.you = 0.1; const from = [-2.6, 2.6].map((x) => world(B, [x, 6.4, 0])).sort((p, q) => far(p, b.p) - far(q, b.p)).find((p) => far(p, b.p) > 4 && sim.clear(p, b.p)); if (from) { atYou(sim, from, 0); B.volley--; } } } // with his arms gone, the stumps answer every hit on his heart
    if (!B.cut.right && b && busy !== 'right') { B.you -= dt; if (B.you <= 0) { const from = world(B, [2.35, 4.45, -3.1]); if (far(from, b.p) > 3 && sim.clear(from, b.p)) { atYou(sim, from, 0); B.left = (B.left || 3) - 1; B.you = B.left ? 0.16 : 1.9 * D.pace * rage; } else B.you = 0.1; } }
    if ((!B.cut.left && busy !== 'left') || B.open) { B.body -= dt; if (B.body <= 0) { const from = world(B, B.cut.left ? EYES : [-2.35, 4.45, -3.1]); if (sim.clear(from, [body[0], body[1] + 1.25, body[2]])) { atBody(sim, from); B.body = 5.8 * D.pace * rage; } else B.body = 0.15; } }
  } else if (B.kind === 'gun') {
    const P = B.phase; B.amp += ((P === 4 ? 0.8 : P > 1 ? 4 : 2.2) - B.amp) * min(1, dt * 1.5); B.w += dt * (P > 1 ? 0.75 : 0.55); B.x = B.amp * sin(B.w); B.spin = wrap(B.spin + B.turn * (0.6 + 0.09 * min(8, B.hits)) * dt);
    if (P === 3 && !over) { B.r -= LASTGUN.close * dt; B.spinR = wrap(B.spinR + 0.75 * dt); }
    if (P === 5 && !over) { const e = s.en.find((q) => q.type === 'last' && !q.dead); if (e) B.way += lastSpeed(e) * dt; }
    place(sim); if (over) return;
    if (P === 3 && B.r < 1.3) return sim.lose('ring', [body[0], body[1] + 1.2, body[2]]);
    if (P === 5) { const e = s.en.find((q) => q.type === 'last' && !q.dead); if (e && far(e.p, [body[0], body[1] + 1.2, body[2]]) < 1.1) return sim.lose('last', e.p.slice()); if (e && b) { B.you -= dt; if (B.you <= 0) { B.you = 1.5; if (far(e.p, b.p) > 6 && sim.clear(e.p, b.p)) atYou(sim, plus(e.p, e.d, 1), e.id); } } return; }
    if (b) { // spent shells: it throws them at you, more in every phase
      B.you -= dt; if (B.you <= 0) { const from = PORTS.map((q) => world(B, q)).sort((p, q) => far(p, b.p) - far(q, b.p)).find((p) => far(p, b.p) > 4 && sim.clear(p, b.p)); if (from) { atYou(sim, from, 0); B.left = (B.left || (P === 3 ? 2 : P + 1)) - 1; B.you = B.left ? 0.15 : P === 3 ? 2.4 : 1.7; } else B.you = 0.1; }
    }
    if (P === 2 || P === 4) stare(sim, dt, B, b, 0.9);
    if (P === 4) { // it cocks, then fires with you inside the barrel
      const K = LASTGUN.blast; if (B.cock > 0) { const was = B.cock; B.cock -= dt; if (was > K.hit && B.cock <= K.hit) { atBody(sim, world(B, [0, 0, 12.6])); sim.emit('blast', { p: world(B, [0, 0, 12.2]) }); }
        if (b && B.cock > 0 && B.cock <= K.hit) { const q = sub(b.p, world(B, [0, 0, 0])); if (Math.abs(q[0]) < 1.3 && Math.abs(q[1]) < 1.3 && q[2] > 0 && q[2] < 15) { B.cock = 0; hit(sim, b, 'blast', K.loss, [b.d[0] * 0.2, 0.15, 1]); } } }
      else { B.body -= dt; if (B.body <= 0) { B.body = K.again; B.cock = K.wind + K.hit; sim.emit('wind', { k: 'blast', p: world(B, [0, 0, 12.2]) }); } }
    } else if (P < 3) {
      B.body -= dt; if (B.body <= 0) { atBody(sim, world(B, [0, 0, 12.4])); B.body = (P === 1 ? 5.4 : 4.8) * D.pace; }
      const K = LASTGUN.kick; B.kick -= dt; if (B.kick <= K.wind && B.kick + dt > K.wind) sim.emit('wind', { k: 'kick', p: world(B, GUN.drum) }); // the drum kicks: whatever is close to it flies off
      if (B.kick <= 0) { B.kick = P === 1 ? 2.3 : 2; const c = world(B, GUN.drum); sim.emit('kick', { p: c.slice(), r: K.reach }); if (b && far(b.p, c) < K.reach) { const o = norm(sub(b.p, c)); hit(sim, b, 'kick', K.loss, [o[0] + b.d[0] * 0.3, o[1] + b.d[1] * 0.3, o[2] + b.d[2] * 0.3]); } }
    }
  } else if (B.kind === 'snake') {
    B.safe = max(0, B.safe - dt); const v = 7.5 + 1.6 * Math.floor(B.eaten / 5), head = s.en.find((e) => e.id === B.head);
    if (B.p) { // only the head is left, and it goes for your body
      const T = norm(sub([body[0], body[1] + 1.2, body[2]], B.p)); B.f = steer(sim, B.f, T, 2.2 * dt); B.p = plus(B.p, B.f, 9 * dt); if (!over && far(B.p, [body[0], body[1] + 1.2, body[2]]) < 1.3) sim.lose('melee', B.p.slice());
    } else B.d += v * dt;
    place(sim); if (over || !head || head.dead) return;
    if (b) { B.you -= dt; if (B.you <= 0) { if (far(head.p, b.p) > 4 && sim.clear(head.p, b.p)) { atYou(sim, plus(head.p, B.f, 0.9), head.id); B.you = 1.5 * D.pace; } else B.you = 0.12; } }
    B.body -= dt; if (B.body <= 0 && !B.p) { if (sim.clear(head.p, [body[0], body[1] + 1.25, body[2]])) { atBody(sim, plus(head.p, B.f, 0.9)); B.body = 6.2 * D.pace; } else B.body = 0.15; }
  } else rival(sim, dt, B);
}

// The Other One flies by your rules: he turns, he skips around walls, and he only wins from the side.
function rival(sim, dt, B) {
  const s = sim.s, e = s.en.find((q) => q.type === 'rival'), b = s.b, body = s.body.p; if (!e || e.dead) return;
  const home = [sim.level.host[0], 4.5, sim.level.host[2] + 6], chest = [body[0], body[1] + 1.2, body[2]], rage = (5 - e.hp) / 4; B.t += dt; let goal;
  if (B.mode === 'wait') { goal = [home[0] + 5 * sin(s.t * 1.6), home[1], home[2] + 5 * cos(s.t * 1.6)]; if (s.shots) { B.mode = 'hunt'; B.t = 0; } }
  else if (B.mode === 'flee') { goal = home; if (B.t > 0.9) { B.mode = 'hunt'; B.t = 0; } }
  else if (B.mode === 'hunt') { // he aims for your flank, not for your nose
    goal = b ? plus(b.p, b.d, -1.5) : home; if (B.t > 2.6 - rage) { B.mode = 'strike'; B.t = 0; sim.emit('rage', { p: e.p.slice() }); }
  } else goal = chest;
  if (s.result) goal = home;
  let T = norm(sub(goal, e.p));
  if (B.mode !== 'strike' || far(e.p, chest) > 4) for (const a of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9]) { const q = rot('y', a, T); if (sim.ray(e.p, q, 4.5) >= 4.4) { T = q; break; } }
  B.daze = max(0, B.daze - dt); const k = B.daze > 0 ? 0.3 : 1; // after a head-on clash he tumbles slowly: that is your opening
  e.d = steer(sim, e.d, T, (3.4 + rage) * k * dt); e.p = plus(e.p, e.d, (14 + 3 * rage) * (k < 1 ? 0.4 : 1) * dt);
  e.p[1] = clamp(e.p[1], 0.5, sim.map.size[1] - 0.6); for (const o of sim.map.solids) { const h = sim.hitBox(o, e.p, 0.3); if (h) e.p = plus(e.p, h.n, h.depth); }
  if (B.mode === 'strike' && !s.result && far(e.p, chest) < 0.8) sim.lose('rival', e.p.slice());
}
export function meetRival(sim, b, e) { // whoever faces the other one wins
  const to = norm(sub(e.p, b.p)), B = sim.s.boss, mine = dot(b.d, to) > 0.3, his = B.daze <= 0 && -dot(e.d, to) > 0.75;
  e.inv = 0.7; const away = norm([-to[0], 0.3, -to[2]]);
  if (mine && !his) {
    e.hp--; b.mom = min(1, b.mom + 0.42); e.d = norm([b.d[0], 0.5, b.d[2]]); B.mode = 'flee'; B.t = 0;
    if (e.hp <= 0) return sim.kill(e, 'bullet', b.d); sim.emit('crack', { id: e.id, p: e.p.slice(), d: b.d.slice() });
  } else if (mine) { sim.bounce(b, away, 1.2); e.d = norm([to[0], 0.4, to[2]]); B.daze = 1; if (B.mode === 'strike') { B.mode = 'flee'; B.t = 0; } sim.emit('clash', { p: e.p.slice(), n: away }); }
  else { b.mom -= 0.22; e.d = norm([e.d[0], 0.4, e.d[2]]); sim.emit('hurt', { p: e.p.slice(), d: e.d.slice(), loss: 0.22 }); }
}

export const shut = (s, e) => s.boss?.kind === 'gun' && s.boss.phase === 2 && e.k !== undefined && (Math.floor(s.t) + e.k) % 2 === 1; // after the reload only every other chamber is open, and they swap every second
export function nose(b, e) { return dot(b.d, e.d) < -0.3; } // the last round can only be stopped head-on
export function cracked(sim, e) { // the giant's heart slips away to another place each time you hit it
  const B = sim.s.boss; if (B?.kind === 'gun' && sim.s.b) sim.s.b.mom = 1; // the next place is far away
  if (e.type === 'last') { B.way = max(0, B.way - LASTGUN.back); e.inv = 0.6; B.you = 0.5; sim.emit('roar', { p: e.p.slice() }); return; }
  if (e.name === 'heart' && B?.kind === 'gun') { e.part = HEART[3 - e.hp]; e.inv = 0.5; e.p = world(B, e.part); B.you = 0.3; B.left = 5; B.cock = 0; B.body = 1.6; sim.emit('roar', { p: e.p.slice() }); return; } if (e.name !== 'heart' || B?.kind !== 'giant') return; e.part = GIANT.heart[3 - e.hp]; e.inv = 0.5; e.p = world(B, e.part); B.volley = 4; B.you = 0.45; sim.emit('roar', { p: e.p.slice() });
}
// How far a flight to this piece is, going around the black parts. Only the bot asks.
export function route(sim, e, p) {
  const B = sim.s.boss; let l = far(p, e.p);
  if (e.type === 'last') { const k = dot(sub(p, e.p), e.d); return k > 0 ? l : l + 14; }
  if (e.orb !== undefined || e.k !== undefined) { // it moves in a circle: where will it be when you get there?
    const T = min(1.2, l / 24); if (e.k !== undefined) { const a = B.spin + (e.k * PI) / 3 + B.turn * (0.6 + 0.09 * min(8, B.hits)) * T, D = GUN.drum, q = [GUN.at[0] + B.amp * sin(B.w + 0.7 * T), GUN.at[1], GUN.at[2]]; const c = [q[0] + D[0] + cos(a) * GUN.reach, q[1] + D[1] + sin(a) * GUN.reach, q[2] + D[2]]; return far(p, c); }
    const a = B.spinR + (e.orb * PI) / 3 + 0.75 * T, c = sim.s.body.p, R = B.r - LASTGUN.close * T; return far(p, [c[0] + cos(a) * R, 2.6 + 0.9 * sin(a * 2 + sim.s.t + T), c[2] + sin(a) * R]);
  }
  if (e.type === 'segment') { const v = 7.5 + 1.6 * Math.floor(B.eaten / 5); return far(p, track(B.d + (v * l) / 26 - e.i * GAP)); }
  if (B.kind === 'gun') { const q = [p[0] - GUN.at[0] - B.x, p[1] - GUN.at[1], p[2] - GUN.at[2]], side = max(Math.abs(q[0]), Math.abs(q[1]));
    if (e.name === 'heart' && e.hp === 2) return l; if (e.name === 'heart') return q[2] > 0.5 && q[2] <= 12 && side < 1.2 ? q[2] : q[2] > 12 ? far(q, [0, 0, 12.5]) + 12 : 30 - q[2] + max(0, 3 - side) * 2; }
  if (e.part) { const out = norm(e.name === 'heart' && e.hp === 1 ? [0, 1, 0] : e.name === 'left' || e.name === 'right' ? [0, 1, 0] : rot('y', B.yaw, [0, 0, e.part[2]])), k = dot(sub(p, e.p), out); if (k < 0.2) l = 9 - k - min(6, l) * 0.5; }
  return l;
}

export function health(s) { // how much of the boss is left, for the bar at the top: [now, full]
  const B = s.boss; let n = 0; for (const e of s.en) if (e.boss && !e.dead && e.type !== 'host') n += e.hp;
  if (B.kind === 'giant') return [n + (B.hits < 6 ? 3 : 0), 9]; if (B.kind === 'gun') return [n + TODO[B.phase], 26]; return [n, B.kind === 'snake' ? 16 : 5];
}
export function fell(sim, e) { // a piece died: what changes?
  const s = sim.s, B = s.boss; if (!B || !e.boss) return;
  if (B.kind === 'giant') {
    B.hits++; if (e.name === 'left' || e.name === 'right') { B.cut[e.name] = 1; sim.emit('limb', { p: e.p.slice(), part: e.name }); } if (e.name === 'kneeL' || e.name === 'kneeR') B.knees++; if (!B.act) B.wait = min(B.wait, 0.06); // it hurts, so he hits back at once
    if (B.hits === 6) { B.open = 1; B.body = max(B.body, 2.5); const h = GIANT.heart[0]; sim.addEnemy({ type: 'core', p: world(B, h) }, false, { part: h, name: 'heart', hp: 3 }); sim.emit('open', { p: world(B, h) }); }
  } else if (B.kind === 'gun') {
    B.hits++; if (s.en.some((q) => q.boss && !q.dead)) return;
    if (B.phase === 5) { for (const q of s.en) if (!q.dead) sim.kill(q, 'blast', [0, 1, 0]); return; } // it is over for everyone
    const P = ++B.phase, put = (more, type = 'core') => sim.addEnemy({ type, p: [0, 0, 0] }, false, more); B.gaze = null; B.rest = 1.2; B.you = 1.2; B.left = 0; B.body = 2.4; B.kick = 1.6;
    if (P === 2) { B.turn = -1.25; for (let i = 0; i < 6; i++) put({ k: i }).inv = 0.6; sim.emit('reload', { p: world(B, GUN.drum) }); } // six more, turning the other way
    if (P === 3) { B.r = LASTGUN.ring; B.spinR = 0.4; for (let i = 0; i < 6; i++) put({ orb: i }).inv = 0.4; } // six shells close in on your body
    if (P === 4) { B.open = 1; put({ part: HEART[0], name: 'heart', hp: 3 }); sim.emit('open', { p: world(B, [0, 0, 12]) }); }
    if (P === 5) { B.gone = 1; B.way = 0; B.cock = 0; put({ name: 'last', hp: LASTGUN.hits, d: [0, 0, 1] }, 'last').inv = 0.8; }
    place(sim); if (s.b) { s.b.mom = min(1, s.b.mom + LASTGUN.refill); s.b.safe = 0.5; } sim.emit('phase', { n: P, name: PHASES[P], p: e.p.slice() });
  } else if (B.kind === 'snake' && e.type === 'segment') {
    B.eaten++; let last = null; for (const q of s.en) if (!q.dead && q.type === 'segment' && (!last || q.i > last.i)) last = q; B.tail = last ? last.id : B.head;
    if (!last) { B.p = track(B.d); B.safe = 0.5; sim.emit('roar', { p: B.p.slice() }); } else if (B.eaten % 5 === 0) { B.safe = 0.8; sim.emit('roar', { p: track(B.d) }); }
  }
}
