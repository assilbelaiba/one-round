// Made by `npm run build` from server/edge.js. Change that file, not this one.

// src/maths.js
var { sqrt, abs, floor } = Math;
var PI = Math.PI;
var S = [-0.16666666666666632, 0.00833333333332249, -1984126982985795e-19, 27557313707070068e-22, -25050760253406863e-24, 158969099521155e-24];
var C = [0.0416666666666666, -0.001388888888887411, 2480158728947673e-20, -27557314351390663e-23, 2087572321298175e-24, -11359647557788195e-27];
var ks = (x) => {
  const z = x * x;
  return x + x * z * (S[0] + z * (S[1] + z * (S[2] + z * (S[3] + z * (S[4] + z * S[5])))));
};
var kc = (x) => {
  const z = x * x;
  return 1 - (0.5 * z - z * z * (C[0] + z * (C[1] + z * (C[2] + z * (C[3] + z * (C[4] + z * C[5]))))));
};
function wave(x, shift) {
  const k = floor(x / (PI / 2) + 0.5), r = x - k * 1.5707963267341256 - k * 6077100506506192e-26, q = ((k + shift) % 4 + 4) % 4;
  return q === 0 ? ks(r) : q === 1 ? kc(r) : q === 2 ? -ks(r) : -kc(r);
}
var sin = (x) => wave(x, 0);
var cos = (x) => wave(x, 1);
var A = [0.3333333333333293, -0.19999999999876483, 0.14285714272503466, -0.11111110405462356, 0.09090887133436507, -0.0769187620504483, 0.06661073137387531, -0.058335701337905735, 0.049768779946159324, -0.036531572744216916, 0.016285820115365782];
function atan(x) {
  if (x < 0) return -atan(-x);
  let hi = 0, lo = 0;
  if (x >= 2.4375) {
    hi = 1.5707963267948966;
    lo = 6123233995736766e-32;
    x = -1 / x;
  } else if (x >= 1.1875) {
    hi = 0.982793723247329;
    lo = 13903311031230998e-33;
    x = (x - 1.5) / (1 + 1.5 * x);
  } else if (x >= 0.6875) {
    hi = 0.7853981633974483;
    lo = 3061616997868383e-32;
    x = (x - 1) / (x + 1);
  } else if (x >= 0.4375) {
    hi = 0.4636476090008061;
    lo = 22698777452961687e-33;
    x = (2 * x - 1) / (2 + x);
  }
  const z = x * x;
  let s = 0;
  for (let i = 10; i >= 0; i--) s = A[i] + z * s;
  return hi - (x * z * s - lo - x);
}
function atan2(y, x) {
  if (x === 0) return y > 0 ? PI / 2 : y < 0 ? -PI / 2 : 0;
  const a = atan(abs(y / x)), q = x > 0 ? a : PI - a;
  return y < 0 ? -q : q;
}
var asin = (x) => atan2(x, sqrt((1 - x) * (1 + x)));
var acos = (x) => atan2(sqrt((1 - x) * (1 + x)), x);
var hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c);

// src/sim.js
var CFG = {
  SPEED: 24,
  // bullet speed, metres per game-second
  TURN: 8.2,
  // how fast the bullet can turn, radians per game-second (radius = SPEED / TURN)
  MAX_DEV: 1.45,
  // how far the aim can lead the bullet's heading, radians
  RANGE: 62,
  // metres one full tank of momentum lasts
  KILL_MOM: 0.42,
  // momentum given back by a kill
  GRAZE: 0.56,
  // hit a wall flatter than this (sin of the angle) and you skip off it
  BULLET_R: 0.07,
  ENEMY_R: 0.62,
  // generous: near misses feel bad
  EYE: 1.58,
  BLAST: 4.4,
  // THE PERFECT RETURN: meet a hood's bullet dead centre and it flies back at him, as yours.
  EXACT_OFF: 0.015,
  // how far off centre you may be, metres (breaking it allows 0.6)
  EXACT_FACE: 0.99966,
  // how squarely you must face it: the cosine of 1.5 degrees. Together: aim within about 1 degree
  BACK_SPEED: 34,
  // speed of a returned bullet
  BACK_TURN: 9
  // how hard it bends towards its target, radians per game-second
};
var ramp = (t) => ({
  body: 6.8 + 2.4 * t,
  // speed of bullets aimed at your body, metres per game-second
  hunt: 10.5 + 7.5 * t,
  // speed of bullets aimed at you, the bullet (you fly at 24)
  curve: 1.2 + 0.7 * t,
  // how hard those bend after you, radians per game-second
  pace: 1.1 - 0.35 * t,
  // multiplies aiming and reloading time
  hurt: 0.1 + 0.08 * t,
  // momentum lost when one catches you from the side
  first: 0.85 - 0.15 * t,
  // multiplies the wait before the first shot at your body
  burst: t >= 1 ? 3 : t >= 0.6 ? 2 : 1,
  // shots in a row
  hAim: 0.42,
  hReload: 1.15,
  hFirst: 0.4
  // hooded shooters: seconds to aim, to reload, and how much of their first wait counts
});
var ENDLESS_FIRE = { body: 7.2, hunt: 13, curve: 1.5, pace: 1, hurt: 0.15, first: 1, burst: 1, hAim: 0.75, hReload: 2, hFirst: 1 };
var TYPES = {
  gun: { hp: 1, reload: 2.6, aim: 1.1, speed: 0, range: 99 },
  shield: { hp: 1, reload: 3.6, aim: 1.3, speed: 0.9, range: 7 },
  runner: { hp: 1, reload: 9, aim: 9, speed: 3.1, range: 0 },
  armor: { hp: 2, reload: 2.2, aim: 1, speed: 0.5, range: 9 },
  dodger: { hp: 1, reload: 2.6, aim: 1, speed: 0, range: 99 },
  hunter: { hp: 1, reload: 1.15, aim: 0.42, speed: 0, range: 99 },
  // ignores your body, shoots at the bullet
  drone: { hp: 1, reload: 3, aim: 1.2, speed: 0, range: 99 }
};
var { sqrt: sqrt2, abs: abs2, min, max, PI: PI2, ceil, floor: floor2 } = Math;
var clamp = (v, a, b) => v < a ? a : v > b ? b : v;
var dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
var sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
var norm = (a) => {
  const l = hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
var wrap = (a) => {
  while (a > PI2) a -= 2 * PI2;
  while (a < -PI2) a += 2 * PI2;
  return a;
};
var dirOf = (yaw, pitch) => [-sin(yaw) * cos(pitch), sin(pitch), -cos(yaw) * cos(pitch)];
var yawOf = (d) => atan2(-d[0], -d[2]);
var pitchOf = (d) => asin(clamp(d[1], -1, 1));
function rot(ax, a, v) {
  if (!ax) return v;
  const s = sin(a), c = cos(a), [x, y, z] = v;
  if (ax === "y") return [c * x + s * z, y, -s * x + c * z];
  if (ax === "x") return [x, c * y - s * z, s * y + c * z];
  return [c * x - s * y, s * x + c * y, z];
}
function sphereBox(b, p, r) {
  const dx = p[0] - b.c[0], dy = p[1] - b.c[1], dz = p[2] - b.c[2];
  const R2 = b.R + r;
  if (dx * dx + dy * dy + dz * dz > R2 * R2) return null;
  const l = b.ax ? rot(b.ax, -b.a, [dx, dy, dz]) : [dx, dy, dz], h = b.h;
  const q = [clamp(l[0], -h[0], h[0]), clamp(l[1], -h[1], h[1]), clamp(l[2], -h[2], h[2])];
  const d = [l[0] - q[0], l[1] - q[1], l[2] - q[2]];
  const d2 = dot(d, d);
  if (d2 > r * r) return null;
  let n, depth;
  if (d2 > 1e-10) {
    const len = sqrt2(d2);
    n = [d[0] / len, d[1] / len, d[2] / len];
    depth = r - len;
  } else {
    let k = 0, best = Infinity;
    for (let i = 0; i < 3; i++) {
      const e = h[i] - abs2(l[i]);
      if (e < best) {
        best = e;
        k = i;
      }
    }
    n = [0, 0, 0];
    n[k] = l[k] < 0 ? -1 : 1;
    depth = best + r;
  }
  return { n: b.ax ? rot(b.ax, b.a, n) : n, depth };
}
function rayBox(b, o, d, len) {
  let l = sub(o, b.c), v = d;
  if (b.ax) {
    l = rot(b.ax, -b.a, l);
    v = rot(b.ax, -b.a, d);
  }
  let t0 = 0, t1 = len;
  for (let i = 0; i < 3; i++) {
    if (abs2(v[i]) < 1e-9) {
      if (abs2(l[i]) > b.h[i]) return Infinity;
      continue;
    }
    let a = (-b.h[i] - l[i]) / v[i], c = (b.h[i] - l[i]) / v[i];
    if (a > c) {
      const s = a;
      a = c;
      c = s;
    }
    if (a > t0) t0 = a;
    if (c < t1) t1 = c;
    if (t0 > t1) return Infinity;
  }
  return t0;
}
function compile(level) {
  const [W, H, D] = level.size, T = 1, solids = [];
  const add = (c, h, x = {}) => solids.push({ c, h, base: c.slice(), R: hypot(...h), kind: "box", id: solids.length, ...x });
  add([0, -T / 2, 0], [W / 2 + T, T / 2, D / 2 + T], { kind: "floor" });
  add([-W / 2 - T / 2, H / 2, 0], [T / 2, H / 2, D / 2 + T], { kind: "room" });
  add([W / 2 + T / 2, H / 2, 0], [T / 2, H / 2, D / 2 + T], { kind: "room" });
  add([0, H / 2, -D / 2 - T / 2], [W / 2, H / 2, T / 2], { kind: "room" });
  add([0, H / 2, D / 2 + T / 2], [W / 2, H / 2, T / 2], { kind: "room" });
  for (const b of level.boxes || []) add([b[0], b[1] + b[4] / 2, b[2]], [b[3] / 2, b[4] / 2, b[5] / 2]);
  for (const m of level.movers || []) add([m.p[0], m.p[1] + m.s[1] / 2, m.p[2]], m.s.map((v) => v / 2), { kind: "mover", m });
  for (const m of level.rotors || []) add(m.p.slice(), m.s.map((v) => v / 2), { kind: "rotor", m, ax: m.axis, a: 0 });
  const glass = (level.glass || []).map((g, i) => ({ id: i, c: [g[0], g[1] + g[4] / 2, g[2]], h: [g[3] / 2, g[4] / 2, g[5] / 2], R: hypot(g[3], g[4], g[5]) / 2 }));
  const portals = [];
  for (const [i, [a, b]] of (level.portals || []).entries()) {
    const mk = (q) => ({ p: q.p, yaw: q.yaw, n: dirOf(q.yaw, 0), r: 1.45, pair: i });
    const A2 = mk(a), B = mk(b);
    A2.to = portals.length + 1;
    B.to = portals.length;
    portals.push(A2, B);
  }
  const rings = (level.rings || []).map((r) => ({ p: r.p, yaw: r.yaw || 0, pitch: r.pitch || 0, n: dirOf(r.yaw || 0, r.pitch || 0), r: 1.35 }));
  return { level, size: level.size, solids, moving: solids.filter((s) => s.m), glass, portals, rings, barrels: level.barrels || [] };
}
var Sim = class {
  constructor(level, opts = {}) {
    this.level = level;
    this.map = compile(level);
    this.events = [];
    this.navKey = "";
    const sp = level.spawn;
    this.s = {
      t: 0,
      mode: "body",
      result: null,
      why: "",
      rng: (opts.seed ?? 7) >>> 0,
      fireCd: 0,
      rounds: level.rounds ?? 3,
      shots: 0,
      kills: 0,
      score: 0,
      best: 0,
      perfects: 0,
      body: { p: [sp[0], sp[1], sp[2]], yaw: level.yaw || 0, pitch: 0, v: 0 },
      b: null,
      en: [],
      eb: [],
      nextId: 1,
      glass: this.map.glass.map(() => 0),
      barrels: this.map.barrels.map(() => 0),
      rings: this.map.rings.map(() => 0),
      wave: 0,
      queue: [],
      spawnCd: 0
    };
    for (const e of level.enemies || []) this.addEnemy(e);
    this.moveSolids(0);
    if (level.endless) this.nextWave();
  }
  get diff() {
    return this.level.endless ? ENDLESS_FIRE : ramp(this.level.tier || 0);
  }
  rand() {
    let a = this.s.rng = this.s.rng + 1831565813 >>> 0;
    a = Math.imul(a ^ a >>> 15, a | 1);
    a ^= a + Math.imul(a ^ a >>> 7, a | 61);
    return ((a ^ a >>> 14) >>> 0) / 4294967296;
  }
  points(n) {
    if (!this.s.result) this.s.score += n;
  }
  // nothing counts after the end
  emit(type, data) {
    this.events.push({ type, ...data });
  }
  addEnemy(e, fresh = false) {
    const s = this.s, T = TYPES[e.type], p = [e.p[0], e.p[1], e.p[2]];
    const to = sub(s.body.p, p), n = s.en.length;
    s.en.push({
      id: s.nextId++,
      type: e.type,
      p,
      home: p.slice(),
      yaw: e.yaw ?? atan2(-to[0], -to[2]),
      hp: T.hp,
      dead: 0,
      spawn: fresh ? 1.1 : 0,
      passive: e.passive ? 1 : 0,
      aim: 0,
      cd: (e.delay ?? 1.6 + n % 4 * 0.7) * (e.type === "hunter" ? this.diff.hFirst : this.diff.first),
      v: 0,
      inv: 0,
      stun: 0,
      dodgeCd: 0,
      dodgeT: 0,
      left: 0,
      dv: [0, 0],
      walk: e.walk || null,
      wi: 0,
      phase: n * 1.7
    });
  }
  moveSolids(t) {
    for (const b of this.map.moving) {
      const m = b.m;
      if (b.kind === "rotor") b.a = (m.a0 || 0) + t * m.speed;
      else {
        const k = clamp(1.5 * sin(2 * PI2 * (t / m.period + (m.phase || 0))), -1, 1) * m.amp;
        const i = m.axis === "x" ? 0 : m.axis === "y" ? 1 : 2;
        b.c[i] = b.base[i] + k;
      }
    }
  }
  clear(a, b) {
    const d = sub(b, a), len = hypot(...d);
    if (len < 1e-6) return true;
    const u = [d[0] / len, d[1] / len, d[2] / len];
    for (const s of this.map.solids) if (rayBox(s, a, u, len) < len) return false;
    return true;
  }
  ray(o, d, len) {
    let best = len;
    for (const s of this.map.solids) {
      const t = rayBox(s, o, d, best);
      if (t < best) best = t;
    }
    return best;
  }
  impact(o, d, len) {
    let best = len, hit = null;
    for (const s of this.map.solids) {
      const t = rayBox(s, o, d, best);
      if (t < best) {
        best = t;
        hit = s;
      }
    }
    if (!hit) return null;
    const p = [o[0] + d[0] * best, o[1] + d[1] * best, o[2] + d[2] * best], c = sphereBox(hit, [p[0] - d[0] * 0.02, p[1] - d[1] * 0.02, p[2] - d[2] * 0.02], 0.1);
    return c ? { t: best, p, steep: -dot(d, c.n) >= CFG.GRAZE } : null;
  }
  floorAt(x, y, z) {
    let best = -50;
    for (const b of this.map.solids) {
      if (b.ax || abs2(x - b.c[0]) > b.h[0] || abs2(z - b.c[2]) > b.h[2]) continue;
      const top = b.c[1] + b.h[1];
      if (top <= y + 0.12 && top > best) best = top;
    }
    return best;
  }
  step(input) {
    const n = max(1, ceil(input.dt / (1 / 60) - 1e-6)), h = input.dt / n;
    for (let i = 0; i < n; i++) this.tick(h, i === 0 ? input : { ...input, dyaw: 0, dpitch: 0, fire: false });
  }
  tick(dt, inp) {
    const s = this.s;
    s.t += dt;
    s.fireCd = max(0, s.fireCd - dt);
    this.moveSolids(s.t);
    if (s.mode === "body") this.tickBody(dt, inp);
    else if (s.mode === "fly") this.tickBullet(dt, inp);
    this.tickEnemies(dt);
    this.tickEnemyBullets(dt);
    this.tickBarrels(dt);
    for (let i = 0; i < s.rings.length; i++) s.rings[i] = max(0, s.rings[i] - dt);
    if (this.level.endless) this.tickWaves(dt);
    if (s.result) return;
    if (!this.level.endless && s.en.every((e) => e.dead)) {
      s.result = "won";
      s.wonAt = s.t;
      this.emit("won", { bullets: s.eb.map((e) => ({ p: e.p.slice(), d: e.d.slice() })) });
      s.eb = [];
    } else if (s.mode === "body" && s.rounds <= 0 && !s.barrels.some((v) => v > 0) && !s.eb.some((e) => e.back)) this.lose("empty");
  }
  lose(why, p) {
    if (this.s.result) return;
    this.s.result = "lost";
    this.s.why = why;
    this.emit("lost", { why, p });
  }
  // --- You, on foot
  slide(p, r) {
    for (let k = 0; k < 2; k++) for (const b of this.map.solids) for (const y of [0.55, 1.3]) {
      const h = sphereBox(b, [p[0], p[1] + y, p[2]], r);
      if (h) {
        const l = hypot(h.n[0], h.n[2]);
        if (l > 0.3) {
          p[0] += h.n[0] / l * h.depth;
          p[2] += h.n[2] / l * h.depth;
        }
      }
    }
  }
  tickBody(dt, inp) {
    const s = this.s, b = s.body;
    b.yaw = wrap(b.yaw + (inp.dyaw || 0));
    b.pitch = clamp(b.pitch + (inp.dpitch || 0), -1.4, 1.4);
    if (s.result) return;
    if (inp.fire && s.rounds > 0 && s.fireCd <= 0) this.fire();
  }
  fire() {
    const s = this.s, b = s.body, d = dirOf(b.yaw, b.pitch);
    const eye = [b.p[0], b.p[1] + CFG.EYE, b.p[2]];
    const reach = max(0, min(0.7, this.ray(eye, d, 1.2) - 0.25));
    s.rounds--;
    s.shots++;
    s.b = { p: [eye[0] + d[0] * reach, eye[1] + d[1] * reach, eye[2] + d[2] * reach], d, yaw: b.yaw, pitch: b.pitch, mom: 1, dist: 0, kills: 0, skip: 0, port: 0, safe: 0.12 };
    s.mode = "fly";
    this.emit("fire", { p: s.b.p.slice(), d });
  }
  // --- You, as the bullet
  tickBullet(dt, inp) {
    const s = this.s, b = s.b;
    b.yaw = wrap(b.yaw + (inp.dyaw || 0));
    b.pitch = clamp(b.pitch + (inp.dpitch || 0), -1.35, 1.35);
    let T = dirOf(b.yaw, b.pitch), ang = acos(clamp(dot(b.d, T), -1, 1));
    if (ang > CFG.MAX_DEV) {
      T = this.turn(b.d, T, CFG.MAX_DEV, ang);
      this.aimAt(b, T);
      ang = CFG.MAX_DEV;
    }
    const a = min(ang, CFG.TURN * dt);
    if (ang > 1e-5) b.d = this.turn(b.d, T, a, ang);
    b.skip = max(0, b.skip - dt);
    b.port = max(0, b.port - dt);
    b.safe = max(0, b.safe - dt);
    const drain = this.level.endless ? 1 + min(0.6, s.wave * 0.03) : 1;
    const dist = CFG.SPEED * dt, n = ceil(dist / 0.13), st = dist / n;
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) b.p[k] += b.d[k] * st;
      b.dist += st;
      b.mom -= st / CFG.RANGE * drain;
      if (!this.touch(b)) return;
    }
    if (b.mom <= 0) this.endFlight("spent");
  }
  turn(d, T, a, ang) {
    if (ang > 3.1) T = norm([T[0] + 0.1, T[1], T[2] + 0.1]);
    const sn = sin(ang) || 1e-6, k0 = sin(ang - a) / sn, k1 = sin(a) / sn;
    return norm([d[0] * k0 + T[0] * k1, d[1] * k0 + T[1] * k1, d[2] * k0 + T[2] * k1]);
  }
  aimAt(b, T) {
    b.yaw = yawOf(T);
    b.pitch = clamp(pitchOf(T), -1.35, 1.35);
  }
  bounce(b, n, k) {
    const c = -dot(b.d, n);
    b.d = norm([b.d[0] + n[0] * c * k, b.d[1] + n[1] * c * k, b.d[2] + n[2] * c * k]);
    let T = dirOf(b.yaw, b.pitch);
    const q = dot(T, n);
    if (q < 0.05) {
      T = norm([T[0] + n[0] * (0.05 - q), T[1] + n[1] * (0.05 - q), T[2] + n[2] * (0.05 - q)]);
      this.aimAt(b, T);
    }
  }
  endFlight(why, n) {
    const s = this.s, b = s.b;
    this.emit("spent", { why, p: b.p.slice(), d: b.d.slice(), n, kills: b.kills });
    s.b = null;
    s.mode = "body";
    s.fireCd = 0.05;
  }
  // everything the bullet can meet at its current position; false when the flight is over
  touch(b) {
    const s = this.s, m = this.map, p = b.p;
    for (let i = 0; i < m.portals.length; i++) {
      const a = m.portals[i];
      if (b.port > 0) break;
      const r = sub(p, a.p), k = dot(r, a.n);
      if (k > 0.22 || k < -0.6 || dot(b.d, a.n) >= 0) continue;
      const side = [r[0] - a.n[0] * k, r[1], r[2] - a.n[2] * k];
      if (dot(side, side) > a.r * a.r) continue;
      const o = m.portals[a.to], turn = o.yaw - a.yaw + PI2, from = p.slice();
      const sd = rot("y", turn, side);
      b.p = [o.p[0] + sd[0] * 0.8 + o.n[0] * 0.4, o.p[1] + side[1] * 0.8, o.p[2] + sd[2] * 0.8 + o.n[2] * 0.4];
      b.d = rot("y", turn, b.d);
      b.yaw = wrap(b.yaw + turn);
      b.port = 0.06;
      this.emit("portal", { from, p: b.p.slice(), turn });
      return true;
    }
    if (p[1] > m.size[1] - 0.15) {
      p[1] = m.size[1] - 0.15;
      if (b.d[1] > 0) {
        this.bounce(b, [0, -1, 0], 1.15);
        this.emit("ceiling", { p: p.slice() });
      }
    }
    for (const g of m.glass) if (!s.glass[g.id] && sphereBox(g, p, CFG.BULLET_R)) this.smash(g.id, p, b.d);
    for (let i = 0; i < m.rings.length; i++) {
      const g = m.rings[i];
      if (s.rings[i] > 0) continue;
      const r = sub(p, g.p), k = dot(r, g.n);
      if (abs2(k) < 0.15 && dot(r, r) < g.r * g.r + 0.02) {
        s.rings[i] = 1.2;
        b.mom = 1;
        this.emit("ring", { i, p: g.p });
      }
    }
    for (let i = 0; i < m.barrels.length; i++) if (!s.barrels[i]) {
      const q = m.barrels[i], dy = clamp(p[1], q[1], q[1] + 1.1) - p[1];
      if (hypot(p[0] - q[0], dy, p[2] - q[2]) < 0.55) this.boom(i);
    }
    for (let i = s.eb.length - 1; i >= 0; i--) {
      const e = s.eb[i];
      if (e.back) continue;
      if (hypot(p[0] - e.p[0], p[1] - e.p[1], p[2] - e.p[2]) >= 0.6) continue;
      if (e.you && dot(b.d, e.d) > -0.3) {
        s.eb.splice(i, 1);
        b.mom -= this.diff.hurt;
        b.d = norm([b.d[0] + e.d[0] * 0.25, b.d[1], b.d[2] + e.d[2] * 0.25]);
        this.emit("hurt", { p: e.p.slice(), d: e.d.slice(), loss: this.diff.hurt });
        continue;
      }
      if (e.you && this.exact(b, e)) {
        this.sendBack(b, e);
        continue;
      }
      {
        s.eb.splice(i, 1);
        b.mom = min(1, b.mom + (e.you ? 0.25 : 0.12));
        this.points(e.you ? 100 : 50);
        this.emit("parry", { p: e.p.slice(), d: b.d.slice(), you: e.you });
      }
    }
    for (const e of s.en) {
      if (e.dead || e.inv > 0) continue;
      if (this.enemyDist(e, p) > CFG.ENEMY_R) continue;
      if (e.type === "shield" && !e.passive) {
        const f = dirOf(e.yaw, 0);
        if (dot(b.d, f) < -0.2) {
          this.bounce(b, norm([f[0], 0.15, f[2]]), 2);
          b.mom -= 0.18;
          e.stun = 0.5;
          e.inv = 0.12;
          this.emit("blocked", { id: e.id, p: p.slice(), n: f });
          continue;
        }
      }
      e.hp--;
      if (e.hp > 0) {
        e.inv = 0.22;
        e.stun = 0.7;
        b.mom = min(1, b.mom + 0.2);
        this.emit("crack", { id: e.id, p: p.slice(), d: b.d.slice() });
      } else this.kill(e, "bullet", b.d);
    }
    for (const o of m.solids) {
      const h = sphereBox(o, p, CFG.BULLET_R);
      if (!h) continue;
      const into = -dot(b.d, h.n);
      for (let k = 0; k < 3; k++) p[k] += h.n[k] * (h.depth + 2e-3);
      if (into <= 0) continue;
      if (into < CFG.GRAZE || b.safe > 0) {
        this.bounce(b, h.n, 1.35);
        if (b.skip <= 0) {
          b.mom -= 0.05;
          this.emit("graze", { p: p.slice(), n: h.n });
        }
        b.skip = 0.12;
      } else {
        this.endFlight("wall", h.n);
        return false;
      }
    }
    return true;
  }
  exact(b, e) {
    const r = sub(e.p, b.p), k = dot(r, b.d);
    return k > 0 && -dot(b.d, e.d) >= CFG.EXACT_FACE && dot(r, r) - k * k <= CFG.EXACT_OFF ** 2;
  }
  target(e) {
    let best = null, far = Infinity;
    for (const q of this.s.en) {
      if (q.dead) continue;
      if (q.id === e.from) return q;
      const l = hypot(q.p[0] - e.p[0], q.p[1] - e.p[1], q.p[2] - e.p[2]);
      if (l < far) {
        far = l;
        best = q;
      }
    }
    return best;
  }
  sendBack(b, e) {
    const q = this.target(e);
    e.you = 0;
    e.back = 1;
    e.age = 0;
    e.sp = CFG.BACK_SPEED;
    e.d = q ? norm([q.p[0] - e.p[0], q.p[1] + (q.type === "drone" ? 0 : 1.1) - e.p[1], q.p[2] - e.p[2]]) : [-e.d[0], -e.d[1], -e.d[2]];
    b.mom = min(1, b.mom + 0.4);
    this.s.perfects++;
    this.points(500);
    this.emit("perfect", { id: e.id, p: e.p.slice(), d: e.d.slice() });
  }
  enemyDist(e, p) {
    if (e.type === "drone") return max(0, hypot(p[0] - e.p[0], p[1] - e.p[1], p[2] - e.p[2]) - 0.15);
    const y = clamp(p[1], e.p[1] + 0.35, e.p[1] + 1.6);
    return hypot(p[0] - e.p[0], p[1] - y, p[2] - e.p[2]);
  }
  kill(e, by, d) {
    const s = this.s;
    e.dead = 1;
    s.kills++;
    let chain = 1;
    if (s.b) {
      chain = ++s.b.kills;
      s.b.mom = min(1, s.b.mom + (by === "blast" ? 0.2 : CFG.KILL_MOM));
    }
    if (!s.result) s.best = max(s.best, chain);
    this.points(100 * chain);
    this.emit("kill", { id: e.id, kind: e.type, p: e.p.slice(), yaw: e.yaw, d: d.slice(), by, chain, left: s.en.filter((x) => !x.dead).length });
  }
  smash(id, p, d) {
    this.s.glass[id] = 1;
    this.emit("glass", { id, p: p.slice(), d: d.slice() });
  }
  // --- Barrels. State: 0 = intact, above 0 = fuse burning, -1 = gone
  boom(i, fuse = 1e-3) {
    if (!this.s.barrels[i]) this.s.barrels[i] = fuse;
  }
  tickBarrels(dt) {
    const s = this.s, m = this.map;
    for (let i = 0; i < s.barrels.length; i++) {
      if (!(s.barrels[i] > 0)) continue;
      s.barrels[i] -= dt;
      if (s.barrels[i] > 0) continue;
      s.barrels[i] = -1;
      const q = m.barrels[i], c = [q[0], q[1] + 0.6, q[2]];
      this.emit("boom", { i, p: c });
      for (const e of s.en) {
        if (e.dead) continue;
        const r = sub([e.p[0], e.p[1] + (e.type === "drone" ? 0 : 0.9), e.p[2]], c);
        if (hypot(...r) < CFG.BLAST) this.kill(e, "blast", norm([r[0], r[1] + 1, r[2]]));
      }
      m.barrels.forEach((o, k) => {
        if (!s.barrels[k] && hypot(o[0] - q[0], o[1] - q[1], o[2] - q[2]) < CFG.BLAST) this.boom(k, 0.13);
      });
      m.glass.forEach((g) => {
        if (!s.glass[g.id] && sphereBox(g, c, CFG.BLAST)) this.smash(g.id, g.c, norm(sub(g.c, c)));
      });
      const bp = s.body.p;
      if (!s.result && hypot(bp[0] - c[0], bp[1] + 0.9 - c[1], bp[2] - c[2]) < CFG.BLAST * 0.75) this.lose("blast", c);
    }
  }
  // --- Enemies
  tickEnemies(dt) {
    const D = this.diff, s = this.s, body = s.body.p, chest = [body[0], body[1] + 1.25, body[2]], over = !!s.result;
    for (const e of s.en) {
      if (e.dead) continue;
      const T = TYPES[e.type], drone = e.type === "drone";
      e.inv = max(0, e.inv - dt);
      e.dodgeCd = max(0, e.dodgeCd - dt);
      e.v = 0;
      if (e.spawn > 0) {
        e.spawn = max(0, e.spawn - dt);
        continue;
      }
      if (e.stun > 0) {
        e.stun -= dt;
        e.aim = 0;
        continue;
      }
      const dx = body[0] - e.p[0], dz = body[2] - e.p[2], far = hypot(dx, dz);
      let face = atan2(-dx, -dz), rate = 5;
      const hunting = e.type === "hunter" && s.b;
      if (hunting) {
        face = atan2(-(s.b.p[0] - e.p[0]), -(s.b.p[2] - e.p[2]));
        rate = 9;
      }
      if (e.type === "shield" && s.b) {
        const r = sub(s.b.p, e.p);
        if (hypot(...r) < 15) {
          face = atan2(-r[0], -r[2]);
          rate = 1.7;
        }
      }
      e.yaw = wrap(e.yaw + clamp(wrap(face - e.yaw), -rate * dt, rate * dt));
      if (e.type === "dodger") {
        if (e.dodgeT > 0) {
          e.dodgeT -= dt;
          this.walk(e, e.dv[0] * dt, e.dv[1] * dt);
          e.v = 6;
          continue;
        }
        if (s.b && e.dodgeCd <= 0) {
          const r = [e.p[0] - s.b.p[0], e.p[1] + 1 - s.b.p[1], e.p[2] - s.b.p[2]], l = hypot(...r);
          if (l < 6.5 && l > 1.5 && dot(r, s.b.d) / l > 0.94) {
            const side = this.rand() < 0.5 ? 1 : -1, q = [-s.b.d[2], s.b.d[0]], k = hypot(...q) || 1;
            e.dv = [q[0] / k * side * 9, q[1] / k * side * 9];
            e.dodgeT = 0.24;
            e.dodgeCd = 2.4;
            e.aim = 0;
            this.emit("dodge", { id: e.id, p: e.p.slice() });
            continue;
          }
        }
      }
      if (e.walk) {
        const q = e.walk[e.wi % e.walk.length], r = drone ? sub(q, e.p) : [q[0] - e.p[0], 0, q[2] - e.p[2]], l = hypot(...r), v = 1.7;
        if (l < 0.15) e.wi++;
        else {
          const k = min(1, v * dt / l);
          for (let i = 0; i < 3; i++) e.p[i] += r[i] * k;
          e.v = v;
        }
      }
      if (e.passive || over) continue;
      const eye = drone ? e.p : [e.p[0], e.p[1] + 1.45, e.p[2]];
      if (e.type === "hunter") {
        this.hunt(e, dt, eye, D);
        continue;
      }
      const sees = e.type !== "runner" && this.clear(eye, chest);
      if (T.speed && !e.walk && (far > T.range || !sees) && abs2(e.p[1] - body[1]) < 0.5) {
        const g = this.path(e.p, body, far);
        this.walk(e, g[0] * T.speed * dt, g[1] * T.speed * dt);
        e.v = T.speed;
      }
      if (e.type === "runner") {
        if (far < 1.15 && abs2(e.p[1] - body[1]) < 1.2) this.lose("melee", e.p.slice());
        continue;
      }
      e.cd = max(0, e.cd - dt);
      if (sees && e.cd <= 0) {
        e.aim += dt / (T.aim * D.pace);
        if (e.aim >= 1) {
          const f = dirOf(e.yaw, 0), from = drone ? [e.p[0] + f[0] * 0.5, e.p[1], e.p[2] + f[2] * 0.5] : [e.p[0] + f[0] * 0.75, e.p[1] + 1.42, e.p[2] + f[2] * 0.75];
          s.eb.push({ id: s.nextId++, p: from, d: norm(sub(chest, from)), sp: D.body, age: 0 });
          e.aim = 0;
          e.cd = T.reload * D.pace;
          this.emit("eshot", { id: e.id, p: from.slice() });
        }
      } else e.aim = max(0, e.aim - dt);
    }
  }
  hunt(e, dt, eye, D) {
    const s = this.s, b = s.b;
    if (!b) {
      e.aim = max(0, e.aim - dt * 2);
      e.left = 0;
      return;
    }
    e.cd = max(0, e.cd - dt);
    const sees = this.clear(eye, b.p), r = hypot(b.p[0] - eye[0], b.p[1] - eye[1], b.p[2] - eye[2]);
    if (!sees || e.cd > 0 || r < 3) {
      e.aim = max(0, e.aim - dt);
      return;
    }
    e.aim += e.left ? dt / 0.17 : dt / (D.hAim * D.pace) * (this.level.endless ? min(1.7, 1 + max(0, s.wave - 6) * 0.06) : 1);
    if (e.aim < 1) return;
    const f = dirOf(e.yaw, 0), from = [e.p[0] + f[0] * 0.8, e.p[1] + 1.42, e.p[2] + f[2] * 0.8], lead = min(9, r / (D.hunt + CFG.SPEED) * CFG.SPEED);
    const at = [b.p[0] + b.d[0] * lead, max(0.3, b.p[1] + b.d[1] * lead), b.p[2] + b.d[2] * lead];
    s.eb.push({ id: s.nextId++, p: from, d: norm(sub(at, from)), sp: D.hunt, age: 0, you: 1, from: e.id });
    e.left = (e.left || D.burst) - 1;
    e.aim = 0;
    e.cd = e.left ? 0 : D.hReload * D.pace;
    this.emit("eshot", { id: e.id, p: from.slice(), you: 1 });
  }
  walk(e, dx, dz) {
    const p = [e.p[0] + dx, e.p[1], e.p[2] + dz];
    this.slide(p, 0.36);
    if (abs2(this.floorAt(p[0], p[1], p[2]) - e.p[1]) < 0.1) e.p = p;
  }
  // Path finding: a flood fill from your body over a grid; walkers step to the neighbour with the lowest number.
  path(from, to, far) {
    const a = [from[0], from[1] + 0.6, from[2]], b = [to[0], to[1] + 0.6, to[2]];
    const straight = [(to[0] - from[0]) / far, (to[2] - from[2]) / far];
    if (far < 1.5) return straight;
    const side = [-straight[1] * 0.4, straight[0] * 0.4];
    if (this.clear([a[0] + side[0], a[1], a[2] + side[1]], [b[0] + side[0], b[1], b[2] + side[1]]) && this.clear([a[0] - side[0], a[1], a[2] - side[1]], [b[0] - side[0], b[1], b[2] - side[1]])) return straight;
    const N = this.nav(to), c = floor2((from[0] + N.w / 2) / N.g), r = floor2((from[2] + N.d / 2) / N.g);
    let best = Infinity, go = straight;
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
      const cx = c + x, cy = r + y;
      if (!x && !y || cx < 0 || cy < 0 || cx >= N.nx || cy >= N.ny) continue;
      const v = N.f[cy * N.nx + cx];
      if (v < 0) continue;
      const cost = v + (x && y ? 0.41 : 0);
      if (cost < best) {
        best = cost;
        const gx = (cx + 0.5) * N.g - N.w / 2 - from[0], gz = (cy + 0.5) * N.g - N.d / 2 - from[2], l = hypot(gx, gz) || 1;
        go = [gx / l, gz / l];
      }
    }
    return go;
  }
  nav(to) {
    const [w, , d] = this.map.size, g = 0.5, nx = ceil(w / g), ny = ceil(d / g);
    const tx = clamp(floor2((to[0] + w / 2) / g), 0, nx - 1), tz = clamp(floor2((to[2] + d / 2) / g), 0, ny - 1), key2 = tx + "," + tz;
    if (this.navKey === key2) return this.navMap;
    if (!this.walls) {
      this.walls = new Uint8Array(nx * ny);
      for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
        const q = [(x + 0.5) * g - w / 2, to[1] + 0.9, (y + 0.5) * g - d / 2];
        for (const b of this.map.solids) if (b.kind === "box" && sphereBox(b, q, 0.42)) {
          this.walls[y * nx + x] = 1;
          break;
        }
      }
    }
    const f = new Int32Array(nx * ny).fill(-1), Q = [tz * nx + tx];
    f[Q[0]] = 0;
    for (let i = 0; i < Q.length; i++) {
      const c = Q[i], x = c % nx, y = c / nx | 0;
      for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + ax, Y = y + ay;
        if (X < 0 || Y < 0 || X >= nx || Y >= ny) continue;
        const k = Y * nx + X;
        if (f[k] >= 0 || this.walls[k]) continue;
        f[k] = f[c] + 1;
        Q.push(k);
      }
    }
    this.navKey = key2;
    return this.navMap = { f, w, d, g, nx, ny };
  }
  // A bullet outlives whoever fired it. It is only gone when it hits something, you break it, or the level is won.
  tickEnemyBullets(dt) {
    const s = this.s, bp = s.body.p;
    for (let i = s.eb.length - 1; i >= 0; i--) {
      const e = s.eb[i], sp = e.sp, n = ceil(sp * dt / 0.2);
      e.age += dt;
      if (e.you && s.b && !e.near && hypot(s.b.p[0] - e.p[0], s.b.p[1] - e.p[1], s.b.p[2] - e.p[2]) < 1.8) {
        e.near = 1;
        this.emit("near", { p: e.p.slice() });
      }
      if (e.you && s.b) {
        const T = norm(sub(s.b.p, e.p)), a = acos(clamp(dot(e.d, T), -1, 1));
        if (a > 1e-4 && a < 1.9) e.d = this.turn(e.d, T, min(a, this.diff.curve * dt), a);
      }
      if (e.back) {
        const q = this.target(e);
        if (q) {
          const T = norm([q.p[0] - e.p[0], q.p[1] + (q.type === "drone" ? 0 : 1.1) - e.p[1], q.p[2] - e.p[2]]), a = acos(clamp(dot(e.d, T), -1, 1));
          if (a > 1e-4) e.d = this.turn(e.d, T, min(a, CFG.BACK_TURN * dt), a);
        }
      }
      let gone = e.p[1] > this.map.size[1] + 1 || e.back && e.age > 4;
      for (let k = 0; k < n && !gone; k++) {
        for (let j = 0; j < 3; j++) e.p[j] += e.d[j] * sp * dt / n;
        const y = clamp(e.p[1], bp[1] + 0.3, bp[1] + 1.55);
        if (e.back && this.strike(e)) {
          gone = true;
          break;
        }
        if (!e.you && !e.back && !s.result && hypot(e.p[0] - bp[0], e.p[1] - y, e.p[2] - bp[2]) < 0.34) {
          this.lose("shot", e.p.slice());
          gone = true;
          break;
        }
        for (const g of this.map.glass) if (!s.glass[g.id] && sphereBox(g, e.p, 0.06)) this.smash(g.id, e.p, e.d);
        for (const b of this.map.solids) if (sphereBox(b, e.p, 0.05)) {
          gone = true;
          this.emit("eimpact", { p: e.p.slice() });
          break;
        }
      }
      if (gone) s.eb.splice(i, 1);
    }
  }
  strike(e) {
    for (const q of this.s.en) {
      if (q.dead || this.enemyDist(q, e.p) > 0.45) continue;
      if (q.type === "shield" && !q.passive && dot(e.d, dirOf(q.yaw, 0)) < -0.2) this.emit("eimpact", { p: e.p.slice() });
      else if (--q.hp > 0) {
        q.inv = 0.22;
        q.stun = 0.7;
        this.emit("crack", { id: q.id, p: e.p.slice(), d: e.d.slice() });
      } else this.kill(q, "return", e.d);
      return true;
    }
    return false;
  }
  // --- Endless mode
  nextWave() {
    const s = this.s, w = ++s.wave, n = min(14, 2 + ceil(w * 0.9)), pool = ["gun", "gun"];
    if (w >= 2) pool.push("runner");
    if (w >= 3) pool.push("drone", "drone");
    if (w >= 4) pool.push("shield");
    if (w >= 5) pool.push("dodger");
    if (w >= 6) pool.push("armor");
    if (w >= 6) pool.push("hunter");
    if (w >= 8) pool.push("dodger", "shield", "armor", "hunter");
    if (w >= 11) pool.push("hunter", "hunter");
    for (let i = 0; i < n; i++) s.queue.push(pool[floor2(this.rand() * pool.length)]);
    if (w > 1) {
      s.rounds = min(6, s.rounds + 2);
      this.points(250 * (w - 1));
    }
    s.spawnCd = 0;
    this.emit("wave", { wave: w, n });
  }
  tickWaves(dt) {
    const s = this.s;
    if (s.result) return;
    s.spawnCd -= dt;
    const alive = s.en.filter((e) => !e.dead).length;
    if (s.queue.length && s.spawnCd <= 0 && alive < 9) {
      const type = s.queue[0], air = type === "drone", pts = (air ? this.level.air : this.level.ground).filter((p) => !s.en.some((e) => !e.dead && hypot(e.p[0] - p[0], e.p[2] - p[2]) < 1.5) && hypot(p[0] - s.body.p[0], p[2] - s.body.p[2]) > 10 && (type === "gun" || type === "dodger" || type === "hunter" || air || p[1] < 0.1) && (!s.b || hypot(p[0] - s.b.p[0], p[2] - s.b.p[2]) > 4));
      if (pts.length) {
        s.queue.shift();
        const p = pts[floor2(this.rand() * pts.length)];
        this.addEnemy({ type, p, delay: 1.4 + this.rand() * 2.2 }, true);
        const e = s.en[s.en.length - 1];
        this.emit("spawn", { id: e.id, p: e.p.slice() });
        s.spawnCd = 0.22;
      } else s.spawnCd = 0.3;
    }
    if (!s.queue.length && alive <= 1) {
      s.en = s.en.filter((e) => !e.dead);
      this.nextWave();
    }
  }
};

// src/levels.js
var S2 = Math.PI;
var R = -Math.PI / 2;
var L = Math.PI / 2;
var LEVELS = [
  {
    name: "Leave the barrel",
    hint: "Click to fire. Then steer with the mouse. Black hoods shoot at you, the others at your body.",
    line: "You were never the one holding the gun.",
    size: [22, 9, 38],
    spawn: [0, 0, 16],
    rounds: 3,
    boxes: [[-8, 0, 4, 3, 2.2, 3], [8, 0, -2, 3, 3.2, 5], [-8.5, 0, -10, 3, 4.5, 4], [7.5, 0, -14, 4, 1.4, 4], [0, 0, 7, 5, 0.8, 1]],
    enemies: [{ type: "gun", p: [-3, 0, 1], passive: 1 }, { type: "gun", p: [3.6, 0, -7], delay: 4 }, { type: "hunter", p: [-2.6, 0, -14.5], delay: 0.9 }]
  },
  {
    name: "Around",
    hint: "Hold the mouse still and time crawls. Hold left click for full speed.",
    line: "Walls are only a problem for people who fly straight.",
    size: [20, 8, 42],
    spawn: [0, 0, 18],
    rounds: 3,
    boxes: [[-3.5, 0, 9, 13, 5, 1], [3.5, 0, 0, 13, 5, 1], [-3.5, 0, -9, 13, 5, 1], [8.8, 0, -16, 2.4, 1.2, 2.4], [-8.5, 0, 13, 2, 1.2, 2]],
    enemies: [{ type: "gun", p: [6.4, 0, 4.4], delay: 3 }, { type: "hunter", p: [-5, 0, -4.4], delay: 0.6 }, { type: "gun", p: [3.5, 0, -13.5], delay: 2 }, { type: "hunter", p: [-4, 0, -17.5], delay: 0.8 }]
  },
  {
    name: "What you left behind",
    hint: "They shoot your body while you fly. Take out whoever aims first, or fly into their bullets to break them.",
    line: "The body stays. The body is slow. Protect the body.",
    size: [28, 9, 36],
    spawn: [0, 0, 15],
    rounds: 3,
    boxes: [[-4.2, 0, 10.5, 3, 2.4, 0.8], [4.2, 0, 10.5, 3, 2.4, 0.8], [-9, 0, 0, 1.6, 9, 1.6], [9, 0, 0, 1.6, 9, 1.6], [0, 0, -4, 4, 1.1, 1.6], [-9, 0, -11, 1.6, 9, 1.6], [9, 0, -11, 1.6, 9, 1.6]],
    enemies: [{ type: "gun", p: [0, 0, -7], delay: 0.7 }, { type: "gun", p: [-6, 0, -2], delay: 2 }, { type: "gun", p: [6.5, 0, -6], delay: 2.6 }, { type: "gun", p: [-10.5, 0, -14], delay: 3.2 }, { type: "hunter", p: [3, 0, -14.5], delay: 0.8 }]
  },
  {
    name: "Office hours",
    hint: "Glass costs you nothing.",
    line: "Do not use the door. Doors are for bodies.",
    size: [30, 7, 38],
    spawn: [0, 0, 17],
    rounds: 3,
    boxes: [
      [-9.5, 0, 8, 11, 7, 0.4],
      [9.5, 0, 8, 11, 7, 0.4],
      [-9.5, 0, -4, 11, 7, 0.4],
      [9.5, 0, -4, 11, 7, 0.4],
      [-9, 0, 2, 3.6, 0.8, 1.6],
      [9, 0, 3, 3.6, 0.8, 1.6],
      [-8, 0, -11, 3.6, 0.8, 1.6],
      [8, 0, -12, 3.6, 0.8, 1.6],
      [0, 0, -15.5, 5, 0.8, 1.2]
    ],
    glass: [[0, 0, 8, 8, 4, 0.12], [-4, 0, 2, 0.12, 4, 11.4], [4, 0, 2, 0.12, 4, 11.4], [0, 0, -4, 8, 4, 0.12], [-4, 0, -10, 0.12, 4, 11.4], [4, 0, -10, 0.12, 4, 11.4]],
    enemies: [{ type: "gun", p: [0, 0, 1], delay: 1.6 }, { type: "gun", p: [-9, 0, 0], delay: 2.5 }, { type: "hunter", p: [9, 0, 1], delay: 0.7 }, { type: "hunter", p: [-8, 0, -13], delay: 0.7 }, { type: "gun", p: [8, 0, -10], delay: 3 }, { type: "gun", p: [0, 0, -13], delay: 3.4 }]
  },
  {
    name: "Manners",
    hint: "A shield blocks the front. Curve round and hit him from behind.",
    line: "He was watching the front. Everyone watches the front.",
    size: [28, 9, 38],
    spawn: [0, 0, 16],
    rounds: 4,
    boxes: [[0, 0, 11, 4, 1, 0.8], [-10, 0, 2, 3, 9, 3], [10, 0, 2, 3, 9, 3], [0, 0, -5, 2, 9, 2], [-8, 0, -13, 5, 1.2, 1.2], [8, 0, -13, 5, 1.2, 1.2]],
    enemies: [{ type: "shield", p: [0, 0, 2], delay: 2.4 }, { type: "hunter", p: [-6, 0, -4], delay: 0.8 }, { type: "shield", p: [6, 0, -7], delay: 3.6 }, { type: "gun", p: [-7, 0, -15.5], delay: 3.6 }, { type: "hunter", p: [7, 0, -15.5], delay: 0.8 }]
  },
  {
    name: "Upstairs",
    hint: "Black rings refill your momentum.",
    line: "There is no up. There is only forward.",
    size: [22, 24, 26],
    spawn: [0, 0, 10.5],
    rounds: 4,
    boxes: [[-7, 5, -8, 8, 0.6, 10], [7, 9.5, -8, 8, 0.6, 10], [-7, 14, 2, 8, 0.6, 14], [-7.5, 0, -2, 2, 5, 2], [7.5, 0, -2, 2, 9.5, 2], [0, 0, -9, 3, 1.2, 3]],
    rings: [{ p: [3.4, 8, 3], pitch: 1.2 }, { p: [1.5, 15, -6], yaw: 1.2, pitch: 0.4 }],
    enemies: [{ type: "gun", p: [0, 0, -6], delay: 1.6 }, { type: "gun", p: [-6, 5.6, -5.5], delay: 3 }, { type: "drone", p: [2, 7, -7], delay: 3, walk: [[2, 7, -7], [-1.5, 8.5, -7]] }, { type: "hunter", p: [6, 10.1, -5.5], delay: 0.9 }, { type: "drone", p: [3, 14, -1], delay: 4, walk: [[3, 14, -1], [3, 16, 3]] }, { type: "hunter", p: [-6, 14.6, 0], delay: 0.9 }]
  },
  {
    name: "Timing",
    hint: "Black walls only move when time does. Hold {W} before you fire to let time run.",
    line: "Patience is just very slow violence.",
    size: [18, 8, 48],
    spawn: [0, 0, 21],
    rounds: 4,
    boxes: [[-6.5, 0, 10, 5, 8, 1.2], [6.5, 0, 10, 5, 8, 1.2], [-6.5, 0, -1, 5, 8, 1.2], [6.5, 0, -1, 5, 8, 1.2], [-6.5, 0, -12, 5, 8, 1.2], [6.5, 0, -12, 5, 8, 1.2], [-5, 0, 16, 2.4, 1.4, 1], [5, 0, 16, 2.4, 1.4, 1]],
    movers: [{ p: [0, 0, 10], s: [4, 5.4, 0.7], axis: "x", amp: 3.4, period: 3.2 }, { p: [0, 2.2, -1], s: [8, 3.4, 0.7], axis: "y", amp: 2.2, period: 2.6, phase: 0.25 }, { p: [0, 0, -12], s: [4, 5.4, 0.7], axis: "x", amp: 3.4, period: 2.2, phase: 0.5 }],
    enemies: [{ type: "gun", p: [4, 0, 5], delay: 2 }, { type: "gun", p: [-4.5, 0, 3], delay: 2 }, { type: "hunter", p: [4.5, 0, -6], delay: 0.5 }, { type: "shield", p: [-3, 0, -8], delay: 3 }, { type: "gun", p: [-4, 0, -18], delay: 2 }, { type: "hunter", p: [4, 0, -20], delay: 0.5 }]
  },
  {
    name: "Handle with care",
    hint: "Black barrels do the rest.",
    line: "One of you. Eleven of them. Unfair, but they started it.",
    size: [32, 10, 40],
    spawn: [0, 0, 18],
    rounds: 3,
    boxes: [[0, 0, 13, 5, 1.3, 0.8], [-8, 0, 4, 1, 4, 7], [8, 0, 4, 1, 4, 7], [0, 0, -6, 9, 3, 1], [-11, 0, -8, 5, 2, 5], [11, 0, -8, 5, 2, 5]],
    barrels: [[-11.5, 0, 4], [11.5, 0, 3], [0, 0, -11], [3, 0, -12.5], [-11, 2, -8], [0, 0, 1.5]],
    enemies: [
      { type: "gun", p: [-12.5, 0, 6], delay: 3 },
      { type: "gun", p: [-10.5, 0, 1.5], delay: 3 },
      { type: "gun", p: [12.5, 0, 5], delay: 3 },
      { type: "gun", p: [10.6, 0, 0.6], delay: 3 },
      { type: "gun", p: [-1.8, 0, -0.4], delay: 1.8 },
      { type: "gun", p: [2, 0, 0], delay: 2.5 },
      { type: "gun", p: [-2.5, 0, -11.5], delay: 3 },
      { type: "gun", p: [1.5, 0, -14], delay: 3 },
      { type: "hunter", p: [5.5, 0, -13], delay: 0.9 },
      { type: "hunter", p: [-12.4, 2, -9], delay: 0.7 },
      { type: "hunter", p: [11, 2, -8], delay: 1 }
    ]
  },
  {
    name: "Incoming",
    hint: "The hoods now fire twice in a row. Turn towards the red ! and break both bullets head-on.",
    line: "Now they are aiming at the right one.",
    size: [28, 9, 42],
    spawn: [0, 0, 18],
    rounds: 4,
    boxes: [[-5, 0, 12, 4, 1.4, 1], [5, 0, 12, 4, 1.4, 1], [-7, 0, 3, 2, 9, 2], [7, 0, 0, 2, 9, 2], [-2, 0, -8, 2, 9, 2], [9, 0, -14, 4, 1.2, 1.2], [-10, 0, -14, 4, 1.2, 1.2]],
    enemies: [{ type: "gun", p: [2, 0, 4], delay: 2.4 }, { type: "hunter", p: [-5, 0, -5], delay: 0.5 }, { type: "gun", p: [10, 0, -5], delay: 3.4 }, { type: "hunter", p: [5, 0, -12], delay: 0.9 }, { type: "gun", p: [-9, 0, -16], delay: 4 }, { type: "hunter", p: [0, 0, -18], delay: 1.3 }]
  },
  {
    name: "Say it twice",
    hint: "Armour takes two hits. Fly through, turn round, hit him again.",
    line: "The first time is a question.",
    size: [30, 10, 34],
    spawn: [0, 0, 14.5],
    rounds: 4,
    boxes: [[-3.2, 0, 10, 2.6, 2.4, 0.8], [3.2, 0, 10, 2.6, 2.4, 0.8], [-8, 0, 0, 2, 10, 2], [8, 0, 0, 2, 10, 2], [0, 0, -9, 2, 10, 2]],
    rings: [{ p: [0, 2.4, -13.5], yaw: L }],
    enemies: [{ type: "armor", p: [0, 0, 0], delay: 1.8 }, { type: "hunter", p: [-10, 0, -6], delay: 0.5 }, { type: "armor", p: [-5, 0, -10], delay: 3.4 }, { type: "hunter", p: [10, 0, -6], delay: 0.9 }, { type: "armor", p: [6, 0, -11], delay: 4.4 }]
  },
  {
    name: "They learn",
    hint: "Some jump aside when you come straight at them. Some come straight at you.",
    line: "Good. It was getting boring.",
    size: [30, 9, 42],
    spawn: [0, 0, 17],
    rounds: 4,
    boxes: [[-6, 0, 11, 4, 1.4, 1], [6, 0, 11, 4, 1.4, 1], [-9, 0, 0, 5, 3, 1], [9, 0, 0, 5, 3, 1], [0, 0, -6, 3, 9, 3], [-10, 0, -12, 1, 4, 6], [10, 0, -12, 1, 4, 6]],
    enemies: [{ type: "dodger", p: [0, 0, 2], delay: 1.8 }, { type: "runner", p: [-10, 0, -5] }, { type: "runner", p: [11, 0, -9] }, { type: "dodger", p: [6, 0, -7], delay: 3 }, { type: "dodger", p: [-5, 0, -12], delay: 3.6 }, { type: "runner", p: [0, 0, -18] }, { type: "hunter", p: [5, 0, -16], delay: 1 }, { type: "hunter", p: [-9, 0, -18], delay: 0.6 }]
  },
  {
    name: "Elsewhere",
    hint: "Fly into a black gate and you come out of its twin.",
    line: "You are already there.",
    size: [34, 10, 36],
    spawn: [-8.5, 0, 15],
    rounds: 4,
    boxes: [[0, 0, 0, 1, 10, 36], [-8.5, 0, -3, 7, 1, 1], [8.5, 0, 3, 16, 10, 1], [-13, 0, 5, 3, 1.4, 1], [12, 0, 11, 3, 1.2, 3], [5, 0, -9, 2, 10, 2], [12, 0, -9, 2, 10, 2]],
    portals: [
      [{ p: [-8.5, 2.3, -17.95], yaw: S2 }, { p: [16.95, 2, 10.5], yaw: L }],
      [{ p: [0.55, 2, 14], yaw: R }, { p: [8.5, 2, -17.95], yaw: S2 }]
    ],
    enemies: [{ type: "gun", p: [-8.5, 0, 2], delay: 2 }, { type: "hunter", p: [-12, 0, -9], delay: 0.5 }, { type: "gun", p: [8, 0, 9], delay: 2 }, { type: "gun", p: [3.5, 0, 12.6], delay: 2 }, { type: "shield", p: [8.5, 0, -6.5], delay: 2 }, { type: "hunter", p: [14, 0, -2], delay: 0.6 }, { type: "gun", p: [3, 0, -1], delay: 2 }]
  },
  {
    name: "One round",
    hint: "Everything you know. One of you.",
    line: "There is one round in the chamber. It is you. It was always you.",
    size: [34, 13, 52],
    spawn: [0, 0, 23],
    rounds: 5,
    boxes: [
      [-3.4, 0, 18.5, 2.6, 2.4, 0.8],
      [3.4, 0, 18.5, 2.6, 2.4, 0.8],
      [-12, 0, 11, 10, 13, 1],
      [12, 0, 11, 10, 13, 1],
      [-13, 0, 2, 6, 3, 6],
      [13, 0, 2, 6, 3, 6],
      [-10.5, 0, -8, 13, 13, 1],
      [10.5, 0, -8, 13, 13, 1],
      [-12, 0, -18, 5, 4, 5],
      [12, 0, -18, 5, 4, 5],
      [0, 0, -23, 6, 1.6, 2]
    ],
    rotors: [{ p: [0, 3, 11], s: [13, 1, 0.5], axis: "z", speed: 1.3 }, { p: [0, 4, -8], s: [0.7, 8, 7.4], axis: "y", speed: 1 }],
    glass: [[-8.5, 0, -18, 0.12, 5, 8], [8.5, 0, -18, 0.12, 5, 8]],
    barrels: [[-13, 3, 3], [13, 0, -14]],
    rings: [{ p: [0, 5.5, 2] }, { p: [0, 3, -13] }],
    enemies: [
      { type: "gun", p: [0, 0, 4], delay: 2.2 },
      { type: "shield", p: [-6, 0, 0], delay: 4 },
      { type: "gun", p: [-12, 3, 0.8], delay: 3 },
      { type: "dodger", p: [7, 0, -2], delay: 3.4 },
      { type: "hunter", p: [13, 3, 2], delay: 0.8 },
      { type: "drone", p: [0, 6, -1], delay: 3.4, walk: [[-4, 6, -1], [4, 7, -1]] },
      { type: "armor", p: [0, 0, -16], delay: 3 },
      { type: "hunter", p: [-12, 4, -18], delay: 0.6 },
      { type: "hunter", p: [12, 4, -18], delay: 1.2 },
      { type: "gun", p: [14, 0, -12], delay: 3 },
      { type: "drone", p: [0, 6, -20], delay: 3 },
      { type: "gun", p: [-4, 0, -21], delay: 4 }
    ]
  }
];
LEVELS.forEach((l, i) => {
  l.tier = i / (LEVELS.length - 1);
});
var pillars = [[-8, 0, 8, 2, 7, 2], [8, 0, 8, 2, 7, 2], [-8, 0, -8, 2, 7, 2], [8, 0, -8, 2, 7, 2], [0, 0, 0, 3, 11, 3]];
var ENDLESS = {
  name: "Endless",
  endless: true,
  hint: "Every kill refills your momentum, so one flight can last for ever.",
  line: "",
  size: [40, 11, 40],
  spawn: [0, 0, 16.5],
  rounds: 5,
  boxes: [...pillars, [-3, 0, 12.6, 2.4, 1.5, 0.8], [3, 0, 12.6, 2.4, 1.5, 0.8], [-16, 0, -4, 5, 3, 8], [16, 0, -4, 5, 3, 8], [0, 0, -16, 9, 2, 4], [-15, 0, 9, 4, 1.2, 1.2], [15, 0, 9, 4, 1.2, 1.2]],
  rings: [{ p: [-14, 6, -16], yaw: 0.8 }, { p: [14, 6, -16], yaw: -0.8 }, { p: [0, 7, 7] }],
  ground: [[-4, 0, -4], [4, 0, -5], [-12, 0, 2], [12, 0, 2], [-16, 3, -4], [16, 3, -4], [-10, 0, -13], [10, 0, -13], [0, 2, -16], [-3, 2, -16], [3, 2, -16], [-17, 0, -15], [17, 0, -15], [-12, 0, -17], [12, 0, -17], [0, 0, -10], [-17, 0, 4], [17, 0, 4], [5, 0, 3], [-5, 0, 3]],
  air: [[-6, 6, 0], [6, 6, 0], [0, 7, -9], [-13, 6, -11], [13, 6, -11], [-14, 5, 5], [14, 5, 5]]
};

// src/run.js
var MAX_STEPS = 9e4;
var MAX_CHARS = 12e5;
function unpack(text) {
  const raw = atob(text), log = [];
  let i = 0;
  const get = () => {
    let n = 0, k = 1, c;
    do {
      if (i >= raw.length || k > 2 ** 35) throw new Error("broken recording");
      c = raw.charCodeAt(i++);
      n += c % 128 * k;
      k *= 128;
    } while (c > 127);
    return n;
  }, sign = (n) => n % 2 ? -(n + 1) / 2 : n / 2;
  while (i < raw.length) {
    const a = get(), e = { dt: Math.floor(a / 2) / 1e6, dyaw: sign(get()) / 1e5, dpitch: sign(get()) / 1e5, fire: a % 2 === 1 };
    if (e.dt > 0.05 || Math.abs(e.dyaw) > 7 || Math.abs(e.dpitch) > 7 || log.push(e) > MAX_STEPS) throw new Error("impossible input");
  }
  return log;
}
function judge(seed, log) {
  const sim = new Sim(ENDLESS, { seed });
  for (const e of log) {
    sim.step(e);
    sim.events.length = 0;
    if (sim.s.result) {
      const s = sim.s;
      return { score: s.score, wave: s.wave, chain: s.best, perfects: s.perfects };
    }
  }
  return null;
}

// server/scores.js
var HEAD = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET, POST, OPTIONS", "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
var reply = (status, data) => new Response(JSON.stringify(data), { status, headers: HEAD });
var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
var cleanName = (v) => typeof v === "string" ? v.normalize("NFKC").replace(/[^\p{L}\p{N} _.-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 14).trim() : "";
async function handle(req, db2, rules) {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: HEAD });
  try {
    if (req.method === "GET") return reply(200, { top: await db2.top() });
    if (req.method !== "POST") return reply(405, { error: "Use GET or POST." });
    if (+(req.headers.get("content-length") || 0) > MAX_CHARS + 2e3) return reply(413, { error: "That run is too long to check." });
    const text = await req.text();
    if (text.length > MAX_CHARS + 2e3) return reply(413, { error: "That run is too long to check." });
    let q;
    try {
      q = JSON.parse(text);
    } catch {
      return reply(400, { error: "That was not a run." });
    }
    const name = cleanName(q?.name);
    if (name.length < 2) return reply(400, { error: "Pick a name with 2 to 14 letters or numbers." });
    if (q.rules !== rules) return reply(409, { error: "The game was updated since you opened it. Reload the page and play again." });
    if (!UUID.test(q.player) || !Number.isInteger(q.seed) || q.seed < 0 || q.seed > 1e9 || typeof q.run !== "string") return reply(400, { error: "That was not a run." });
    let real;
    try {
      real = judge(q.seed, unpack(q.run));
    } catch {
      real = null;
    }
    if (!real || real.score <= 0) return reply(422, { error: "That run could not be checked." });
    const mine = await db2.submit({ player: q.player, name, ...real });
    return reply(200, { ...real, best: mine.best, rank: mine.rank, top: await db2.top() });
  } catch (e) {
    console.error(e);
    return reply(500, { error: "The leaderboard is having trouble. Try again in a moment." });
  }
}

// server/edge.js
var url = Deno.env.get("SUPABASE_URL");
var keys = Deno.env.get("SUPABASE_SECRET_KEYS");
var key = keys && JSON.parse(keys).default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
var call = async (path, body) => {
  const head = { apikey: key, "content-type": "application/json" };
  if (!key.startsWith("sb_")) head.authorization = "Bearer " + key;
  const r = await fetch(url + "/rest/v1/" + path, { method: body ? "POST" : "GET", headers: head, body: body && JSON.stringify(body) });
  if (!r.ok) throw new Error("database said " + r.status + " " + await r.text());
  return r.json();
};
var db = {
  top: () => call("scores?select=name,score,wave,chain,perfects&order=score.desc,played_at.asc&limit=20"),
  submit: async (s) => {
    const r = await call("rpc/submit_score", Object.fromEntries(Object.entries(s).map(([k, v]) => ["p_" + k, v])));
    return r[0];
  }
};
Deno.serve((req) => handle(req, db, "29eae09e9f"));
