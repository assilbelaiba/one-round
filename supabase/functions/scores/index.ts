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

// src/vec.js
var { PI: PI2 } = Math;
var clamp = (v, a, b) => v < a ? a : v > b ? b : v;
var dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
var sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
var plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
var far = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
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
function toLine(p, a, b) {
  const d = sub(b, a), l = dot(d, d) || 1e-9, k = clamp(dot(sub(p, a), d) / l, 0, 1);
  return [far(p, plus(a, d, k)), k];
}

// src/boss.js
var { PI: PI3, min, max } = Math;
var GIANT = {
  limbs: [
    [-1.1, 1.5, 0, 1.1, 3, 1.2, "kneeL"],
    [1.1, 1.5, 0, 1.1, 3, 1.2, "kneeR"],
    [0, 3.35, 0, 2.7, 0.8, 1.3],
    [0, 5, 0, 3.3, 2.4, 1.5],
    [0, 7, 0, 1.05, 1.25, 1.1],
    [-2.35, 5.35, 0, 0.95, 1.7, 0.95, "left"],
    [-2.35, 4.45, -1.5, 0.8, 0.8, 2.6, "left"],
    [2.35, 5.35, 0, 0.95, 1.7, 0.95, "right"],
    [2.35, 4.45, -1.5, 0.8, 0.8, 2.6, "right"]
  ],
  // 6 and 8 are the forearms
  cores: { kneeL: [-1.1, 2, 1.05], kneeR: [1.1, 2, 1.05], left: [-2.6, 6.75, 0], right: [2.6, 6.75, 0], back: [0, 5.3, 1.2], belly: [0, 3.5, -1.1] },
  heart: [[0, 5.3, -1.25], [0, 5.3, 1.25], [0, 8.1, 0]]
  // chest, then back, then the top of his head
};
var FIGHT = {
  swat: { wind: 0.3, hit: 0.22, rest: 0.25, loss: 0.25 },
  // an arm: he swings at your height when you fly close
  stomp: { wind: 0.36, hit: 0.08, rest: 0.1, loss: 0.22, speed: 17, reach: 17, high: 2.2 },
  // a knee: a ring runs over the floor, fly above it
  beam: { wind: 0.45, hit: 0.9, rest: 0.1, loss: 1.1, wide: 0.5, turn: 1.4 }
  // the eyes, once he is hurt: a beam that follows you. loss is per second
};
var EYES = [0, 7.1, -0.75];
var GUN = {
  at: [0, 7, -24],
  reach: 3.3,
  drum: [0, -0.6, -3.4],
  long: 12,
  limbs: [
    [0, 1.45, 6, 3.3, 0.4, 12],
    [0, -1.45, 6, 3.3, 0.4, 12],
    [-1.45, 0, 6, 0.4, 2.5, 12],
    [1.45, 0, 6, 0.4, 2.5, 12],
    [0, 0, -0.5, 3.3, 3.3, 1],
    [0, -0.6, -3.4, 4.9, 2.6, 3.6, "spin", 0],
    [0, -0.6, -3.4, 4.9, 2.6, 3.6, "spin", PI3 / 3],
    [0, -0.6, -3.4, 4.9, 2.6, 3.6, "spin", 2 * PI3 / 3],
    [0, 0, -6.2, 4.2, 5, 0.9],
    [0, -3.6, -8, 1.9, 6.6, 2.7, "grip", 0.3],
    [0, 3.1, -6.6, 0.9, 1.7, 0.9, "grip", -0.5]
  ]
};
var PHASES = ["", "Six", "Reload", "The ring", "The heart", "The last round"];
var SIGHT = [0, 3.1, 1];
var PORTS = [[-4.4, 2.6, -3.4], [4.4, 2.6, -3.4]];
var HEART = [[0, 0, 0.9], [0, 5, -6.6], [0, 0, 0.9]];
var LASTGUN = { ring: 12, close: 1.5, blast: { wind: 0.65, hit: 0.2, loss: 0.5, again: 2.1 }, kick: { wind: 0.6, reach: 6, loss: 0.3 }, refill: 0.5, hits: 5, back: 2 };
var lastSpeed = (e) => 8.5 + 1.4 * (LASTGUN.hits - e.hp);
var SETS = { giant: GIANT.limbs, gun: GUN.limbs };
var limbs = (kind) => (SETS[kind] || []).map(([x, y, z, w, h, d, part, a]) => ({ at: [x, y, z], h: [w / 2, h / 2, d / 2], part, a0: a || 0, ax: kind === "giant" ? "y" : part === "spin" ? "z" : part === "grip" ? "x" : void 0 }));
var TRACK = (() => {
  const at = (u) => [12.5 * sin(u), 6 + 2.9 * cos(u), -4 + 12.5 * sin(2 * u)], pts = [at(0)], len = [0];
  for (let i = 1; i <= 720; i++) {
    pts.push(at(i / 720 * 2 * PI3));
    len.push(len[i - 1] + far(pts[i], pts[i - 1]));
  }
  return { pts, len, total: len[720] };
})();
function track(d) {
  d = (d % TRACK.total + TRACK.total) % TRACK.total;
  let a = 0, b = 720;
  while (b - a > 1) {
    const m = a + b >> 1;
    if (TRACK.len[m] <= d) a = m;
    else b = m;
  }
  const k = (d - TRACK.len[a]) / (TRACK.len[b] - TRACK.len[a]);
  return plus(TRACK.pts[a], sub(TRACK.pts[b], TRACK.pts[a]), k);
}
var GAP = 1.25;
function init(level) {
  const kind = level.boss;
  if (!kind) return null;
  if (kind === "giant") return { kind, p: [0, 0, -9], yaw: PI3, cut: {}, knees: 0, you: 1.2, left: 0, body: 4, open: 0, hits: 0, act: null, wait: 0.3, gaze: null, rest: 0.3, ring: null, volley: 0, arm: { left: [0, 0, 0], right: [0, 0, 0] }, leg: { kneeL: 0, kneeR: 0 } };
  if (kind === "snake") return { kind, d: 6, safe: 0, eaten: 0, you: 1.4, body: 5, tail: 0, p: null, f: [0, 0, 1] };
  if (kind === "rival") return { kind, mode: "wait", t: 0, daze: 0 };
  return { kind, x: 0, w: 0, amp: 2.2, spin: 0, body: 4.5, open: 0, hits: 0, turn: 1, phase: 1, gone: 0, you: 1.4, left: 0, volley: 0, r: 0, spinR: 0, way: 0, gaze: null, rest: 1, cock: 0, kick: 2.5 };
}
function spawn(sim) {
  const B = sim.s.boss;
  if (!B) return;
  const put = (type, p, more = {}) => sim.addEnemy({ type, p }, false, more);
  if (B.kind === "giant") for (const k in GIANT.cores) put("core", [0, 0, 0], { part: GIANT.cores[k], name: k });
  if (B.kind === "gun") for (let i = 0; i < 6; i++) put("core", [0, 0, 0], { k: i });
  if (B.kind === "snake") {
    const head = put("head", track(B.d));
    B.head = head.id;
    for (let i = 1; i <= 15; i++) B.tail = put("segment", track(B.d - i * GAP), { i }).id;
  }
  if (B.kind === "rival") {
    const [x, , z] = sim.level.host, r = put("rival", [x, 4, z + 5], { hp: 5, d: [0, 0, 1] });
    put("host", sim.level.host, { ward: r.id });
  }
  place(sim);
}
var world = (B, v) => B.kind === "giant" ? plus(B.p, rot("y", B.yaw, v)) : [GUN.at[0] + B.x + v[0], GUN.at[1] + v[1], GUN.at[2] + v[2]];
function placeLimb(b, B) {
  const L2 = b.m.limb;
  if (B.gone || B.cut?.[L2.part]) {
    b.c = [0, -99, 0];
    return;
  }
  if (B.kind === "giant" && L2.at[2] === -1.5) {
    const [a, lift, reach] = B.arm[L2.part];
    b.c = world(B, plus([L2.at[0], L2.at[1] + lift, 0], rot("y", a, [0, 0, -1.5 - reach])));
    b.a = wrap(B.yaw + a);
    return;
  }
  if (B.leg?.[L2.part]) {
    b.c = world(B, [L2.at[0], L2.at[1] + B.leg[L2.part], L2.at[2]]);
    b.a = B.yaw;
    return;
  }
  b.c = world(B, L2.at);
  b.a = B.kind === "giant" ? B.yaw : L2.part === "spin" ? B.spin + L2.a0 : L2.a0;
}
function place(sim) {
  const s = sim.s, B = s.boss;
  for (const e of s.en) {
    if (e.dead || !e.boss) continue;
    if (e.orb !== void 0) {
      const a = B.spinR + e.orb * PI3 / 3, c = s.body.p;
      e.p = [c[0] + cos(a) * B.r, 2.6 + 0.9 * sin(a * 2 + s.t), c[2] + sin(a) * B.r];
    } else if (e.type === "last") {
      const q = lastAt(s, B.way), n = lastAt(s, B.way + 0.3);
      e.d = norm(sub(n, q));
      e.p = q;
    } else if (e.part) e.p = world(B, B.leg?.[e.name] ? [e.part[0], e.part[1] + B.leg[e.name], e.part[2]] : e.part);
    else if (e.type === "core") {
      const a = B.spin + e.k * PI3 / 3, D = GUN.drum;
      e.p = world(B, [D[0] + cos(a) * GUN.reach, D[1] + sin(a) * GUN.reach, D[2]]);
    } else if (e.type === "segment") e.p = track(B.d - e.i * GAP);
    else if (e.type === "head") {
      if (B.p) e.p = B.p.slice();
      else {
        e.p = track(B.d);
        B.f = norm(sub(track(B.d + 0.4), e.p));
      }
    }
  }
}
function lastAt(s, w) {
  const A2 = [0, 7, -22], c = [s.body.p[0], s.body.p[1] + 1.2, s.body.p[2]], D = sub(c, A2), l = far(c, A2), u = clamp(w / l, 0, 1), k = 3.4 * (1 - u) * min(1, w / 6);
  return plus(plus(A2, D, u), [sin(w * 0.33) * k * 1.5, sin(w * 0.21) * k * 0.7, 0]);
}
function atYou(sim, from, id) {
  const s = sim.s, b = s.b, D = sim.diff, r = far(b.p, from), lead = min(9, r / (D.hunt + 24) * 24);
  s.eb.push({ id: s.nextId++, p: from, d: norm(sub([b.p[0] + b.d[0] * lead, max(0.3, b.p[1] + b.d[1] * lead), b.p[2] + b.d[2] * lead], from)), sp: D.hunt, age: 0, you: 1, from: id });
  sim.emit("eshot", { id: 0, p: from.slice(), you: 1 });
}
function atBody(sim, from) {
  const s = sim.s, c = [s.body.p[0], s.body.p[1] + 1.25, s.body.p[2]];
  s.eb.push({ id: s.nextId++, p: from, d: norm(sub(c, from)), sp: sim.diff.body, age: 0, slug: 1 });
  sim.emit("eshot", { id: 0, p: from.slice(), slug: 1 });
}
var steer = (sim, d, to, rate) => {
  const a = acos(clamp(dot(d, to), -1, 1));
  return a < 1e-4 ? d : sim.turn(d, to, min(a, rate), a);
};
function fight(sim, dt, B, b, rage) {
  const s = sim.s, A2 = B.act, R2 = B.ring;
  if (R2) {
    R2.r += FIGHT.stomp.speed * dt;
    if (R2.r > FIGHT.stomp.reach) B.ring = null;
    else if (b && !R2.done && b.p[1] < FIGHT.stomp.high && Math.abs(far([b.p[0], 0, b.p[2]], R2.p) - R2.r) < 0.7) {
      R2.done = 1;
      const o = norm(sub([b.p[0], 0, b.p[2]], R2.p));
      hit(sim, b, "stomp", FIGHT.stomp.loss, [b.d[0] * 0.5 + o[0] * 0.4, 0.9, b.d[2] * 0.5 + o[2] * 0.4]);
    }
  }
  if (A2) {
    const F = FIGHT[A2.k];
    A2.t += dt;
    const u = A2.t - F.wind, end = u > F.hit + F.rest;
    if (A2.k === "swat") {
      const arm = B.arm[A2.part], side = A2.part === "right" ? 1 : -1;
      if (B.cut[A2.part]) {
        B.act = null;
        B.wait = 0.15;
        return;
      }
      if (u < -0.08 && b) aimArm(B, b, A2, -u);
      if (u < 0) {
        const k = min(1, dt * 20);
        arm[0] += (A2.aim - side * 1.25 - arm[0]) * k;
        arm[1] += (A2.lift - arm[1]) * k;
        arm[2] += (1.7 - arm[2]) * k;
      } else if (u < F.hit) {
        arm[0] = A2.aim + side * (2.5 * (u / F.hit) - 1.25);
        const box = sim.map.moving.find((m) => m.m.limb?.part === A2.part && m.m.limb.at[2] === -1.5);
        placeLimb(box, B);
        if (b && !A2.done && sim.hitBox(box, b.p, 0.7)) swatted(sim, b);
      } else {
        const k = min(1, dt * 11);
        for (let i = 0; i < 3; i++) arm[i] -= arm[i] * k;
      }
      if (end) B.arm[A2.part] = [0, 0, 0];
    } else if (A2.k === "stomp") {
      if (!s.en.some((e) => e.name === A2.part && !e.dead)) {
        B.leg[A2.part] = 0;
        B.act = null;
        B.wait = 0.15;
        return;
      }
      if (u < 0) B.leg[A2.part] = 0.9 * min(1, A2.t / (F.wind * 0.7));
      else B.leg[A2.part] = max(0, 0.9 * (1 - u / F.hit));
      if (u >= F.hit && !A2.done) {
        A2.done = 1;
        B.leg[A2.part] = 0;
        const p = world(B, [A2.part === "kneeL" ? -1.1 : 1.1, 0, 0]);
        B.ring = { p, r: 0.8, done: 0 };
        sim.emit("slam", { p: p.slice() });
      }
    }
    if (end) {
      B.act = null;
      B.wait = 0.4 * rage;
    }
  } else if ((B.wait -= dt) <= 0 && b) limbsTurn(sim, B, b);
}
function stare(sim, dt, B, b, rage) {
  const s = sim.s, A2 = B.gaze, F = FIGHT.beam, gun = B.kind === "gun";
  if (!b) {
    B.gaze = null;
    B.rest = 0.4;
    return;
  }
  if (A2) {
    A2.t += dt;
    const u = A2.t - F.wind;
    const eye2 = eyeOf(B), T2 = norm(sub(b.p, eye2));
    if (gun || dot(T2, dirOf(B.yaw, 0)) > -0.15) A2.d = steer(sim, A2.d, T2, (u < 0 ? 4 : FIGHT.beam.turn) * dt);
    A2.len = sim.ray(eye2, A2.d, 60);
    if (u >= 0 && !A2.done) {
      A2.done = 1;
      A2.tick = 0;
      sim.emit("beam", { p: eye2 });
    }
    if (u >= 0 && u < F.hit && toLine(b.p, eye2, plus(eye2, A2.d, A2.len))[0] < F.wide) {
      b.mom -= F.loss * dt;
      A2.tick -= dt;
      if (A2.tick <= 0) {
        A2.tick = 0.14;
        sim.emit("hurt", { p: b.p.slice(), d: A2.d.slice(), loss: F.loss * 0.14, by: "beam" });
      }
    }
    if (u > F.hit + F.rest) {
      B.gaze = null;
      B.rest = 1.1 * rage;
    }
    return;
  }
  if (!gun && B.hits < 3 || (B.rest -= dt) > 0) return;
  const eye = eyeOf(B), T = norm(sub(b.p, eye));
  if ((gun || dot(T, dirOf(B.yaw, 0)) > 0.1) && far(eye, b.p) > 3 && sim.clear(eye, b.p)) begin(sim, B, { k: "beam", t: 0, d: T, len: 1, tick: 0 }, eye);
}
var eyeOf = (B) => world(B, B.kind === "gun" ? SIGHT : EYES);
function limbsTurn(sim, B, b) {
  const s = sim.s, soon = plus(b.p, b.d, 8), flat = far([b.p[0], 0, b.p[2]], B.p);
  let part = "", best = 5.2;
  for (const k of ["left", "right"]) if (!B.cut[k]) {
    const l = far([soon[0], clamp(soon[1], 1.9, 8.2), soon[2]], world(B, [k === "left" ? -2.35 : 2.35, clamp(soon[1], 1.9, 8.2), 0]));
    if (l < best && soon[1] < 9.6) {
      best = l;
      part = k;
    }
  }
  if (part) {
    const A2 = { k: "swat", t: 0, part, aim: 0, lift: 0 };
    aimArm(B, b, A2, FIGHT.swat.wind);
    return begin(sim, B, A2, world(B, [part === "left" ? -2.35 : 2.35, 4.45, 0]));
  }
  const knee = b.p[1] < 4 && flat < 15 && s.en.filter((e) => !e.dead && (e.name === "kneeL" || e.name === "kneeR")).sort((x, y) => far(x.p, b.p) - far(y.p, b.p))[0];
  if (knee) return begin(sim, B, { k: "stomp", t: 0, part: knee.name }, knee.p);
  B.wait = 0.05;
}
function begin(sim, B, A2, p) {
  B[A2.k === "beam" ? "gaze" : "act"] = A2;
  sim.emit("wind", { k: A2.k, p: p.slice() });
}
function aimArm(B, b, A2, left) {
  const side = A2.part === "right" ? 1 : -1, q = plus(b.p, b.d, 24 * (left + 0.08)), l = rot("y", -B.yaw, sub(q, B.p)), a = yawOf([l[0] - side * 2.35, 0, l[2]]);
  A2.aim = side > 0 ? clamp(a, -2.4, 0.7) : clamp(a, -0.7, 2.4);
  A2.lift = clamp(q[1] - 4.45, -2.6, 3.5);
}
function hit(sim, b, by, loss, d) {
  b.mom -= loss;
  b.d = norm(d);
  b.safe = 0.35;
  sim.emit("hurt", { p: b.p.slice(), d: b.d.slice(), loss, by });
}
function swatted(sim, b) {
  const B = sim.s.boss, A2 = B.act;
  if (A2.done) return;
  A2.done = 1;
  const side = A2.part === "right" ? 1 : -1, a = B.yaw + B.arm[A2.part][0], out = dirOf(a, 0), along = dirOf(a + side * PI3 / 2, 0);
  hit(sim, b, "swat", FIGHT.swat.loss, [along[0] + out[0] * 0.7, 0.35, along[2] + out[2] * 0.7]);
}
var swinging = (B, part) => B?.act?.k === "swat" && B.act.part === part && B.act.t > FIGHT.swat.wind && B.act.t < FIGHT.swat.wind + FIGHT.swat.hit;
function tick(sim, dt) {
  const s = sim.s, B = s.boss, D = sim.diff, b = s.b, body = s.body.p, over = !!s.result;
  if (B.kind === "giant") {
    const at = b ? b.p : body, face = yawOf([at[0] - B.p[0], 0, at[2] - B.p[2]]), slow = 1 - B.knees * 0.35;
    B.yaw = wrap(B.yaw + clamp(wrap(face - B.yaw), -0.6 * slow * dt, 0.6 * slow * dt));
    B.v = 0;
    if (!over && body[2] - B.p[2] > 11) {
      B.p = [B.p[0], 0, B.p[2] + 0.5 * slow * dt];
      B.v = 0.5 * slow;
    }
    place(sim);
    if (over) return;
    const rage = max(0.55, 1 - 0.07 * B.hits), busy = B.act?.k === "swat" ? B.act.part : "";
    fight(sim, dt, B, b, rage);
    stare(sim, dt, B, b, rage);
    if (B.volley > 0 && b) {
      B.you -= dt;
      if (B.you <= 0) {
        B.you = 0.1;
        const from = [-2.6, 2.6].map((x) => world(B, [x, 6.4, 0])).sort((p, q) => far(p, b.p) - far(q, b.p)).find((p) => far(p, b.p) > 4 && sim.clear(p, b.p));
        if (from) {
          atYou(sim, from, 0);
          B.volley--;
        }
      }
    }
    if (!B.cut.right && b && busy !== "right") {
      B.you -= dt;
      if (B.you <= 0) {
        const from = world(B, [2.35, 4.45, -3.1]);
        if (far(from, b.p) > 3 && sim.clear(from, b.p)) {
          atYou(sim, from, 0);
          B.left = (B.left || 3) - 1;
          B.you = B.left ? 0.16 : 1.9 * D.pace * rage;
        } else B.you = 0.1;
      }
    }
    if (!B.cut.left && busy !== "left" || B.open) {
      B.body -= dt;
      if (B.body <= 0) {
        const from = world(B, B.cut.left ? EYES : [-2.35, 4.45, -3.1]);
        if (sim.clear(from, [body[0], body[1] + 1.25, body[2]])) {
          atBody(sim, from);
          B.body = 5.8 * D.pace * rage;
        } else B.body = 0.15;
      }
    }
  } else if (B.kind === "gun") {
    const P = B.phase;
    B.amp += ((P === 4 ? 0.8 : P > 1 ? 4 : 2.2) - B.amp) * min(1, dt * 1.5);
    B.w += dt * (P > 1 ? 0.75 : 0.55);
    B.x = B.amp * sin(B.w);
    B.spin = wrap(B.spin + B.turn * (0.6 + 0.09 * min(8, B.hits)) * dt);
    if (P === 3 && !over) {
      B.r -= LASTGUN.close * dt;
      B.spinR = wrap(B.spinR + 0.75 * dt);
    }
    if (P === 5 && !over) {
      const e = s.en.find((q) => q.type === "last" && !q.dead);
      if (e) B.way += lastSpeed(e) * dt;
    }
    place(sim);
    if (over) return;
    if (P === 3 && B.r < 1.3) return sim.lose("ring", [body[0], body[1] + 1.2, body[2]]);
    if (P === 5) {
      const e = s.en.find((q) => q.type === "last" && !q.dead);
      if (e && far(e.p, [body[0], body[1] + 1.2, body[2]]) < 1.1) return sim.lose("last", e.p.slice());
      if (e && b) {
        B.you -= dt;
        if (B.you <= 0) {
          B.you = 1.5;
          if (far(e.p, b.p) > 6 && sim.clear(e.p, b.p)) atYou(sim, plus(e.p, e.d, 1), e.id);
        }
      }
      return;
    }
    if (b) {
      B.you -= dt;
      if (B.you <= 0) {
        const from = PORTS.map((q) => world(B, q)).sort((p, q) => far(p, b.p) - far(q, b.p)).find((p) => far(p, b.p) > 4 && sim.clear(p, b.p));
        if (from) {
          atYou(sim, from, 0);
          B.left = (B.left || (P === 3 ? 2 : P + 1)) - 1;
          B.you = B.left ? 0.15 : P === 3 ? 2.4 : 1.7;
        } else B.you = 0.1;
      }
    }
    if (P === 2 || P === 4) stare(sim, dt, B, b, 0.9);
    if (P === 4) {
      const K = LASTGUN.blast;
      if (B.cock > 0) {
        const was = B.cock;
        B.cock -= dt;
        if (was > K.hit && B.cock <= K.hit) {
          atBody(sim, world(B, [0, 0, 12.6]));
          sim.emit("blast", { p: world(B, [0, 0, 12.2]) });
        }
        if (b && B.cock > 0 && B.cock <= K.hit) {
          const q = sub(b.p, world(B, [0, 0, 0]));
          if (Math.abs(q[0]) < 1.3 && Math.abs(q[1]) < 1.3 && q[2] > 0 && q[2] < 15) {
            B.cock = 0;
            hit(sim, b, "blast", K.loss, [b.d[0] * 0.2, 0.15, 1]);
          }
        }
      } else {
        B.body -= dt;
        if (B.body <= 0) {
          B.body = K.again;
          B.cock = K.wind + K.hit;
          sim.emit("wind", { k: "blast", p: world(B, [0, 0, 12.2]) });
        }
      }
    } else if (P < 3) {
      B.body -= dt;
      if (B.body <= 0) {
        atBody(sim, world(B, [0, 0, 12.4]));
        B.body = (P === 1 ? 5.4 : 4.8) * D.pace;
      }
      const K = LASTGUN.kick;
      B.kick -= dt;
      if (B.kick <= K.wind && B.kick + dt > K.wind) sim.emit("wind", { k: "kick", p: world(B, GUN.drum) });
      if (B.kick <= 0) {
        B.kick = P === 1 ? 2.3 : 2;
        const c = world(B, GUN.drum);
        sim.emit("kick", { p: c.slice(), r: K.reach });
        if (b && far(b.p, c) < K.reach) {
          const o = norm(sub(b.p, c));
          hit(sim, b, "kick", K.loss, [o[0] + b.d[0] * 0.3, o[1] + b.d[1] * 0.3, o[2] + b.d[2] * 0.3]);
        }
      }
    }
  } else if (B.kind === "snake") {
    B.safe = max(0, B.safe - dt);
    const v = 7.5 + 1.6 * Math.floor(B.eaten / 5), head = s.en.find((e) => e.id === B.head);
    if (B.p) {
      const T = norm(sub([body[0], body[1] + 1.2, body[2]], B.p));
      B.f = steer(sim, B.f, T, 2.2 * dt);
      B.p = plus(B.p, B.f, 9 * dt);
      if (!over && far(B.p, [body[0], body[1] + 1.2, body[2]]) < 1.3) sim.lose("melee", B.p.slice());
    } else B.d += v * dt;
    place(sim);
    if (over || !head || head.dead) return;
    if (b) {
      B.you -= dt;
      if (B.you <= 0) {
        if (far(head.p, b.p) > 4 && sim.clear(head.p, b.p)) {
          atYou(sim, plus(head.p, B.f, 0.9), head.id);
          B.you = 1.5 * D.pace;
        } else B.you = 0.12;
      }
    }
    B.body -= dt;
    if (B.body <= 0 && !B.p) {
      if (sim.clear(head.p, [body[0], body[1] + 1.25, body[2]])) {
        atBody(sim, plus(head.p, B.f, 0.9));
        B.body = 6.2 * D.pace;
      } else B.body = 0.15;
    }
  } else rival(sim, dt, B);
}
function rival(sim, dt, B) {
  const s = sim.s, e = s.en.find((q) => q.type === "rival"), b = s.b, body = s.body.p;
  if (!e || e.dead) return;
  const home = [sim.level.host[0], 4.5, sim.level.host[2] + 6], chest = [body[0], body[1] + 1.2, body[2]], rage = (5 - e.hp) / 4;
  B.t += dt;
  let goal;
  if (B.mode === "wait") {
    goal = [home[0] + 5 * sin(s.t * 1.6), home[1], home[2] + 5 * cos(s.t * 1.6)];
    if (s.shots) {
      B.mode = "hunt";
      B.t = 0;
    }
  } else if (B.mode === "flee") {
    goal = home;
    if (B.t > 0.9) {
      B.mode = "hunt";
      B.t = 0;
    }
  } else if (B.mode === "hunt") {
    goal = b ? plus(b.p, b.d, -1.5) : home;
    if (B.t > 2.6 - rage) {
      B.mode = "strike";
      B.t = 0;
      sim.emit("rage", { p: e.p.slice() });
    }
  } else goal = chest;
  if (s.result) goal = home;
  let T = norm(sub(goal, e.p));
  if (B.mode !== "strike" || far(e.p, chest) > 4) for (const a of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9]) {
    const q = rot("y", a, T);
    if (sim.ray(e.p, q, 4.5) >= 4.4) {
      T = q;
      break;
    }
  }
  B.daze = max(0, B.daze - dt);
  const k = B.daze > 0 ? 0.3 : 1;
  e.d = steer(sim, e.d, T, (3.4 + rage) * k * dt);
  e.p = plus(e.p, e.d, (14 + 3 * rage) * (k < 1 ? 0.4 : 1) * dt);
  e.p[1] = clamp(e.p[1], 0.5, sim.map.size[1] - 0.6);
  for (const o of sim.map.solids) {
    const h = sim.hitBox(o, e.p, 0.3);
    if (h) e.p = plus(e.p, h.n, h.depth);
  }
  if (B.mode === "strike" && !s.result && far(e.p, chest) < 0.8) sim.lose("rival", e.p.slice());
}
function meetRival(sim, b, e) {
  const to = norm(sub(e.p, b.p)), B = sim.s.boss, mine = dot(b.d, to) > 0.3, his = B.daze <= 0 && -dot(e.d, to) > 0.75;
  e.inv = 0.7;
  const away = norm([-to[0], 0.3, -to[2]]);
  if (mine && !his) {
    e.hp--;
    b.mom = min(1, b.mom + 0.42);
    e.d = norm([b.d[0], 0.5, b.d[2]]);
    B.mode = "flee";
    B.t = 0;
    if (e.hp <= 0) return sim.kill(e, "bullet", b.d);
    sim.emit("crack", { id: e.id, p: e.p.slice(), d: b.d.slice() });
  } else if (mine) {
    sim.bounce(b, away, 1.2);
    e.d = norm([to[0], 0.4, to[2]]);
    B.daze = 1;
    if (B.mode === "strike") {
      B.mode = "flee";
      B.t = 0;
    }
    sim.emit("clash", { p: e.p.slice(), n: away });
  } else {
    b.mom -= 0.22;
    e.d = norm([e.d[0], 0.4, e.d[2]]);
    sim.emit("hurt", { p: e.p.slice(), d: e.d.slice(), loss: 0.22 });
  }
}
var shut = (s, e) => s.boss?.kind === "gun" && s.boss.phase === 2 && e.k !== void 0 && (Math.floor(s.t) + e.k) % 2 === 1;
function nose(b, e) {
  return dot(b.d, e.d) < -0.3;
}
function cracked(sim, e) {
  const B = sim.s.boss;
  if (B?.kind === "gun" && sim.s.b) sim.s.b.mom = 1;
  if (e.type === "last") {
    B.way = max(0, B.way - LASTGUN.back);
    e.inv = 0.6;
    B.you = 0.5;
    sim.emit("roar", { p: e.p.slice() });
    return;
  }
  if (e.name === "heart" && B?.kind === "gun") {
    e.part = HEART[3 - e.hp];
    e.inv = 0.5;
    e.p = world(B, e.part);
    B.you = 0.3;
    B.left = 5;
    B.cock = 0;
    B.body = 1.6;
    sim.emit("roar", { p: e.p.slice() });
    return;
  }
  if (e.name !== "heart" || B?.kind !== "giant") return;
  e.part = GIANT.heart[3 - e.hp];
  e.inv = 0.5;
  e.p = world(B, e.part);
  B.volley = 4;
  B.you = 0.45;
  sim.emit("roar", { p: e.p.slice() });
}
function fell(sim, e) {
  const s = sim.s, B = s.boss;
  if (!B || !e.boss) return;
  if (B.kind === "giant") {
    B.hits++;
    if (e.name === "left" || e.name === "right") {
      B.cut[e.name] = 1;
      sim.emit("limb", { p: e.p.slice(), part: e.name });
    }
    if (e.name === "kneeL" || e.name === "kneeR") B.knees++;
    if (!B.act) B.wait = min(B.wait, 0.06);
    if (B.hits === 6) {
      B.open = 1;
      B.body = max(B.body, 2.5);
      const h = GIANT.heart[0];
      sim.addEnemy({ type: "core", p: world(B, h) }, false, { part: h, name: "heart", hp: 3 });
      sim.emit("open", { p: world(B, h) });
    }
  } else if (B.kind === "gun") {
    B.hits++;
    if (s.en.some((q) => q.boss && !q.dead)) return;
    if (B.phase === 5) {
      for (const q of s.en) if (!q.dead) sim.kill(q, "blast", [0, 1, 0]);
      return;
    }
    const P = ++B.phase, put = (more, type = "core") => sim.addEnemy({ type, p: [0, 0, 0] }, false, more);
    B.gaze = null;
    B.rest = 1.2;
    B.you = 1.2;
    B.left = 0;
    B.body = 2.4;
    B.kick = 1.6;
    if (P === 2) {
      B.turn = -1.25;
      for (let i = 0; i < 6; i++) put({ k: i }).inv = 0.6;
      sim.emit("reload", { p: world(B, GUN.drum) });
    }
    if (P === 3) {
      B.r = LASTGUN.ring;
      B.spinR = 0.4;
      for (let i = 0; i < 6; i++) put({ orb: i }).inv = 0.4;
    }
    if (P === 4) {
      B.open = 1;
      put({ part: HEART[0], name: "heart", hp: 3 });
      sim.emit("open", { p: world(B, [0, 0, 12]) });
    }
    if (P === 5) {
      B.gone = 1;
      B.way = 0;
      B.cock = 0;
      put({ name: "last", hp: LASTGUN.hits, d: [0, 0, 1] }, "last").inv = 0.8;
    }
    place(sim);
    if (s.b) {
      s.b.mom = min(1, s.b.mom + LASTGUN.refill);
      s.b.safe = 0.5;
    }
    sim.emit("phase", { n: P, name: PHASES[P], p: e.p.slice() });
  } else if (B.kind === "snake" && e.type === "segment") {
    B.eaten++;
    let last = null;
    for (const q of s.en) if (!q.dead && q.type === "segment" && (!last || q.i > last.i)) last = q;
    B.tail = last ? last.id : B.head;
    if (!last) {
      B.p = track(B.d);
      B.safe = 0.5;
      sim.emit("roar", { p: B.p.slice() });
    } else if (B.eaten % 5 === 0) {
      B.safe = 0.8;
      sim.emit("roar", { p: track(B.d) });
    }
  }
}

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
  HEAD_MOM: 0.6,
  // momentum given back by a headshot
  HAT_MOM: 0.1,
  // momentum given back by breaking what he wears on his head
  HEAD_R: 0.2,
  // a headshot: your flight line passes this close to the middle of his head
  GRAZE: 0.56,
  // hit a wall flatter than this (sin of the angle) and you skip off it
  BULLET_R: 0.07,
  ENEMY_R: 0.62,
  // generous: near misses feel bad
  EYE: 1.58,
  BLAST: 4.4,
  HEAD_ON: 0.77,
  // how squarely you must face a hood's bullet to break it: the cosine of 40 degrees. Any wider and it hurts you
  BURST: 1.6,
  // a hood's bullet that slips past you closer than this bursts and hurts you. Break it, or stay well clear
  BREAK: 0.1,
  // momentum given back by breaking one
  BOLT: 0.38,
  // momentum a sniper's bolt costs
  NUMB: 0.4,
  // seconds after a hit in which another bullet cannot hurt you, so a burst counts once
  // THE PERFECT RETURN: meet a hood's bullet dead centre and it flies back at him, as yours.
  EXACT_OFF: 0.12,
  // how far off centre you may be, metres (breaking it allows 0.6)
  EXACT_FACE: 0.9945,
  // how squarely you must face it: the cosine of 6 degrees. Rare by accident, reachable if you go for it
  BACK_SPEED: 34,
  // speed of a returned bullet
  SPARK_R: 1.2,
  // how close you must pass to put a spark out
  HURRY: 0.1,
  // how much faster it burns after each catch
  RELIGHT: 3,
  // seconds before a fuse you put out starts again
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
  hurt: 0.24 + 0.15 * t,
  // momentum lost when one gets you: nearly what a kill gives back
  first: 0.85 - 0.15 * t,
  // multiplies the wait before the first shot at your body
  burst: t >= 1 ? 3 : t >= 0.6 ? 2 : 1,
  // shots in a row
  hAim: 0.42,
  hReload: 1.15,
  hFirst: 0.4
  // hooded shooters: seconds to aim, to reload, and how much of their first wait counts
});
var ENDLESS_FIRE = { body: 7.2, hunt: 13, curve: 1.5, pace: 1, hurt: 0.2, first: 1, burst: 1, hAim: 0.75, hReload: 2, hFirst: 1 };
var TYPES = {
  gun: { hp: 1, reload: 2.6, aim: 1.1, speed: 0, range: 99 },
  shield: { hp: 1, reload: 3.6, aim: 1.3, speed: 0.9, range: 7 },
  runner: { hp: 1, reload: 9, aim: 9, speed: 3.1, range: 0, blade: 1 },
  armor: { hp: 2, reload: 2.2, aim: 1, speed: 0.5, range: 9 },
  dodger: { hp: 1, reload: 2.6, aim: 1, speed: 0, range: 99 },
  hunter: { hp: 1, reload: 1.15, aim: 0.42, speed: 0, range: 99 },
  // ignores your body, shoots at the bullet
  drone: { hp: 1, reload: 3, aim: 1.2, speed: 0, range: 99 },
  bomber: { hp: 1, reload: 9, aim: 9, speed: 2.4, range: 0, blade: 1 },
  // carries a barrel to your body; it goes off when he dies
  warden: { hp: 1, calm: 1 },
  // nobody on his leash can die while he lives
  splitter: { hp: 1, reload: 2.8, aim: 1.1, speed: 0, range: 99 },
  // breaks into two halves
  shard: { hp: 1, reload: 9, aim: 9, speed: 3.3, range: 0, blade: 1 },
  // a half, running for your body
  ghost: { hp: 1, reload: 2.2, aim: 0.9, speed: 0, range: 99 },
  // only there part of the time
  sniper: { hp: 1, reload: 1.7, aim: 0.95, speed: 0, range: 99 },
  // a hood: one very fast, straight shot at you
  core: { hp: 1, part: 1 },
  segment: { hp: 1, part: 1 },
  head: { hp: 1, part: 1 },
  rival: { hp: 5, part: 1 },
  last: { hp: 5, part: 1 },
  host: { hp: 1, calm: 1 }
  // bosses, moved by boss.js
};
var { sqrt: sqrt2, abs: abs2, min: min2, max: max2, PI: PI4, ceil, floor: floor2 } = Math;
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
var HATS = ["hunter", "sniper", "dodger", "host"];
var BALL = { drone: 0.15, core: 0.2, segment: 0.35, head: 0.5, rival: 0.15, last: 0.75 };
var headOf = (e) => {
  const k = e.type === "runner" || e.type === "bomber" ? 0.24 : 0, f = dirOf(e.yaw, 0);
  return [e.p[0] + f[0] * k, e.p[1] + (k ? 1.62 : 1.67), e.p[2] + f[2] * k];
};
var ghostly = (e, t) => {
  const k = (t + e.phase) % 2.3;
  return k < 1.05 ? 1 : k < 1.25 ? 1 - (k - 1.05) / 0.2 : k < 2.1 ? 0 : (k - 2.1) / 0.2;
};
function compile(level) {
  const [W, H, D] = level.size, T = 1, solids = [];
  const add = (c, h, x = {}) => solids.push({ c, h, base: c.slice(), R: hypot(...h), kind: "box", id: solids.length, ...x });
  add([0, -T / 2, 0], [W / 2 + T, T / 2, D / 2 + T], { kind: "floor" });
  add([-W / 2 - T / 2, H / 2, 0], [T / 2, H / 2, D / 2 + T], { kind: "room" });
  add([W / 2 + T / 2, H / 2, 0], [T / 2, H / 2, D / 2 + T], { kind: "room" });
  add([0, H / 2, -D / 2 - T / 2], [W / 2, H / 2, T / 2], { kind: "room" });
  add([0, H / 2, D / 2 + T / 2], [W / 2, H / 2, T / 2], { kind: "room" });
  for (const b of level.boxes || []) add([b[0], b[1] + b[4] / 2, b[2]], [b[3] / 2, b[4] / 2, b[5] / 2]);
  for (const b of level.windows || []) add([b[0], b[1] + b[4] / 2, b[2]], [b[3] / 2, b[4] / 2, b[5] / 2], { kind: "window" });
  for (const m of level.movers || []) add([m.p[0], m.p[1] + m.s[1] / 2, m.p[2]], m.s.map((v) => v / 2), { kind: "mover", m });
  for (const m of level.rotors || []) add(m.p.slice(), m.s.map((v) => v / 2), { kind: "rotor", m, ax: m.axis, a: 0 });
  for (const [i, { box: b }] of (level.doors || []).entries()) add([b[0], b[1] + b[4] / 2, b[2]], [b[3] / 2, b[4] / 2, b[5] / 2], { kind: "door", m: { door: i } });
  for (const b of level.mirrors || []) add([b[0], b[1] + b[4] / 2, b[2]], [b[3] / 2, b[4] / 2, b[5] / 2], { kind: "mirror", ...b[6] ? { ax: "y", a: b[6] } : {} });
  for (const [i, L2] of limbs(level.boss).entries()) add([0, -99, 0], L2.h, { kind: "limb", m: { limb: L2, i }, ax: L2.ax, a: L2.a0 });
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
  return {
    level,
    size: level.size,
    solids,
    moving: solids.filter((s) => s.m),
    glass,
    portals,
    rings,
    barrels: level.barrels || [],
    switches: level.switches || [],
    doors: level.doors || [],
    trips: level.trips || [],
    wells: level.wells || [],
    fuses: (level.fuses || []).map((f) => {
      let len = 0;
      const at = [0];
      for (let i = 1; i < f.path.length; i++) at.push(len += far(f.path[i], f.path[i - 1]));
      return { ...f, at, len };
    })
  };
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
      heads: 0,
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
      spawnCd: 0,
      sw: this.map.switches.map(() => 0),
      door: this.map.doors.map(() => 0),
      trip: this.map.trips.map(() => 0),
      fuse: this.map.fuses.map(() => 0),
      lit: this.map.fuses.map(() => 0),
      bombs: [],
      tw: null,
      boss: init(level)
    };
    for (const e of level.enemies || []) this.addEnemy(e);
    for (const [i, e] of this.s.en.entries()) if (e.type === "warden") for (const k of level.enemies[i].leash) this.s.en[k].ward = e.id;
    spawn(this);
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
  addEnemy(e, fresh = false, more) {
    const s = this.s, T = TYPES[e.type], p = [e.p[0], e.p[1], e.p[2]];
    const to = sub(s.body.p, p), n = s.en.length;
    const q = {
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
      hat: HATS.includes(e.type) ? 1 : 0,
      stun: 0,
      dodgeCd: 0,
      dodgeT: 0,
      left: 0,
      dv: [0, 0],
      walk: e.walk || null,
      wi: 0,
      phase: n * 1.7
    };
    if (e.ride !== void 0) q.ride = e.ride;
    if (more) Object.assign(q, { boss: 1 }, more);
    s.en.push(q);
    return q;
  }
  moveSolids(t) {
    for (const b of this.map.moving) {
      const m = b.m;
      if (b.kind === "rotor") b.a = (m.a0 || 0) + t * m.speed;
      else if (b.kind === "door") b.c[1] = b.base[1] - b.h[1] * 2.02 * this.s.door[m.door];
      else if (b.kind === "limb") placeLimb(b, this.s.boss);
      else {
        const k = clamp(1.5 * sin(2 * PI4 * (t / m.period + (m.phase || 0))), -1, 1) * m.amp;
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
    let best = len, hit2 = null;
    for (const s of this.map.solids) {
      const t = rayBox(s, o, d, best);
      if (t < best) {
        best = t;
        hit2 = s;
      }
    }
    if (!hit2) return null;
    const p = [o[0] + d[0] * best, o[1] + d[1] * best, o[2] + d[2] * best], c = sphereBox(hit2, [p[0] - d[0] * 0.02, p[1] - d[1] * 0.02, p[2] - d[2] * 0.02], 0.1);
    return c ? { t: best, p, steep: hit2.kind !== "mirror" && -dot(d, c.n) >= CFG.GRAZE } : null;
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
    const n = max2(1, ceil(input.dt / (1 / 60) - 1e-6)), h = input.dt / n;
    for (let i = 0; i < n; i++) this.tick(h, i === 0 ? input : { ...input, dyaw: 0, dpitch: 0, fire: false });
  }
  tick(dt, inp) {
    const s = this.s;
    s.t += dt;
    s.fireCd = max2(0, s.fireCd - dt);
    if (s.door.length) this.tickDoors(dt);
    this.moveSolids(s.t);
    if (s.boss) tick(this, dt);
    if (s.mode === "body") this.tickBody(dt, inp);
    else if (s.mode === "fly") this.tickBullet(dt, inp);
    this.tickEnemies(dt);
    this.tickEnemyBullets(dt);
    this.tickBarrels(dt);
    if (s.fuse.length) this.tickFuses(dt);
    for (let i = 0; i < s.trip.length; i++) s.trip[i] = max2(0, s.trip[i] - dt);
    for (let i = 0; i < s.rings.length; i++) s.rings[i] = max2(0, s.rings[i] - dt);
    if (this.level.endless) this.tickWaves(dt);
    if (s.result) return;
    if (!this.level.endless && s.en.every((e) => e.dead)) {
      s.result = "won";
      s.wonAt = s.t;
      this.emit("won", { bullets: s.eb.map((e) => ({ p: e.p.slice(), d: e.d.slice() })) });
      s.eb = [];
    } else if (s.mode === "body" && s.rounds <= 0 && !s.barrels.some((v) => v > 0) && !s.bombs.length && !s.eb.some((e) => e.back)) this.lose("empty");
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
    const reach = max2(0, min2(0.7, this.ray(eye, d, 1.2) - 0.25));
    s.rounds--;
    s.shots++;
    s.b = { p: [eye[0] + d[0] * reach, eye[1] + d[1] * reach, eye[2] + d[2] * reach], d, yaw: b.yaw, pitch: b.pitch, mom: 1, dist: 0, kills: 0, skip: 0, port: 0, safe: 0.12, numb: 0 };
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
    const a = min2(ang, CFG.TURN * dt);
    if (ang > 1e-5) b.d = this.turn(b.d, T, a, ang);
    b.skip = max2(0, b.skip - dt);
    b.port = max2(0, b.port - dt);
    b.safe = max2(0, b.safe - dt);
    b.numb = max2(0, b.numb - dt);
    let drain = this.level.endless ? 1 + min2(0.6, s.wave * 0.03) : 1;
    for (const w of this.map.wells) {
      const r = sub(w.p, b.p), l = hypot(r[0], r[1], r[2]);
      if (l >= w.r) continue;
      drain = 0;
      const C2 = [r[0] / l, r[1] / l, r[2] / l], g = acos(clamp(dot(b.d, C2), -1, 1));
      if (g > 1e-4 && g < 3.1) b.d = this.turn(b.d, C2, min2(g, w.k * (1 - l / w.r) * dt), g);
    }
    const dist = CFG.SPEED * dt, n = ceil(dist / 0.13), st = dist / n;
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) b.p[k] += b.d[k] * st;
      b.dist += st;
      b.mom -= st / CFG.RANGE * drain;
      if (!this.touch(b)) return;
    }
    if (this.level.twin) this.tickTwin(dt, b);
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
    s.tw = null;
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
      const o = m.portals[a.to], turn = o.yaw - a.yaw + PI4, from = p.slice();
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
    for (let i = 0; i < m.switches.length; i++) if (!s.sw[i] && far(p, m.switches[i].p) < 0.8) this.press(i);
    for (let i = 0; i < m.trips.length; i++) {
      if (s.trip[i] > 0) continue;
      const [a, c] = this.wire(i);
      if (toLine(p, a, c)[0] > 0.12) continue;
      s.trip[i] = 0.6;
      b.mom -= 0.18;
      for (const e of s.en) e.cd = min2(e.cd, 0.1);
      this.emit("trip", { i, p: p.slice(), loss: 0.18 });
    }
    for (let i = 0; i < m.fuses.length; i++) if (s.fuse[i] >= 0) {
      const f = m.fuses[i];
      for (let k = 1; k < f.path.length; k++) {
        const [l, u] = toLine(p, f.path[k - 1], f.path[k]), at = f.at[k - 1] + u * (f.at[k] - f.at[k - 1]);
        if (at < s.fuse[i] - 0.9 || at > s.fuse[i] + 0.9 || far(p, this.sparkAt(i)) > CFG.SPARK_R) continue;
        s.fuse[i] = -CFG.RELIGHT;
        s.lit[i]++;
        b.mom = 1;
        this.emit("snuff", { i, p: p.slice() });
        break;
      }
    }
    for (const w of m.wells) if (far(p, w.p) < 0.75) {
      this.endFlight("well");
      return false;
    }
    for (let i = s.eb.length - 1; i >= 0; i--) {
      const e = s.eb[i];
      if (e.back) continue;
      const r = sub(e.p, p), l = hypot(r[0], r[1], r[2]);
      if (l >= (e.you ? CFG.BURST : 0.6)) continue;
      if (l >= 0.6 && (e.bolt || dot(r, [e.d[0] * e.sp - b.d[0] * CFG.SPEED, e.d[1] * e.sp - b.d[1] * CFG.SPEED, e.d[2] * e.sp - b.d[2] * CFG.SPEED]) <= 0 || !this.clear(p, e.p))) continue;
      if (e.you && (l >= 0.6 || dot(b.d, e.d) > -CFG.HEAD_ON)) {
        const loss = e.bolt ? CFG.BOLT : this.diff.hurt;
        s.eb.splice(i, 1);
        if (b.numb > 0) {
          this.emit("eimpact", { p: e.p.slice() });
          continue;
        }
        b.numb = CFG.NUMB;
        b.mom -= loss;
        b.d = norm([b.d[0] + e.d[0] * 0.25, b.d[1], b.d[2] + e.d[2] * 0.25]);
        this.emit("hurt", { p: e.p.slice(), d: e.d.slice(), loss });
        continue;
      }
      if (e.you && this.exact(b, e)) {
        this.sendBack(b, e);
        continue;
      }
      {
        s.eb.splice(i, 1);
        b.mom = min2(1, b.mom + (e.you ? CFG.BREAK : 0.12));
        this.points(e.you ? 100 : 50);
        this.emit("parry", { p: e.p.slice(), d: b.d.slice(), you: e.you });
      }
    }
    for (const e of s.en) {
      if (e.dead || e.inv > 0) continue;
      if (this.enemyDist(e, p) > CFG.ENEMY_R) continue;
      if (e.type === "rival") {
        meetRival(this, b, e);
        continue;
      }
      const no = this.immune(e);
      if (no) {
        if (no !== "ghost") {
          e.inv = 0.3;
          if (no === "ward") b.mom -= 0.05;
          this.emit("warded", { id: e.id, p: p.slice(), ward: e.ward });
        }
        continue;
      }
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
      if (e.type === "last" && !nose(b, e)) {
        e.inv = 0.35;
        const n = norm(sub(p, e.p));
        this.bounce(b, n, 1.4);
        b.safe = 0.3;
        this.emit("clash", { p: p.slice(), n });
        continue;
      }
      const head = this.onHead(b, e);
      if (head && e.hat) {
        e.hat = 0;
        e.inv = 0.22;
        e.stun = 0.7;
        b.mom = min2(1, b.mom + CFG.HAT_MOM);
        this.emit("hat", { id: e.id, p: headOf(e), d: b.d.slice() });
        continue;
      }
      e.hp--;
      if (e.boss) b.safe = 0.3;
      if (e.hp > 0) {
        e.inv = 0.22;
        e.stun = 0.7;
        b.mom = min2(1, b.mom + 0.2);
        this.emit("crack", { id: e.id, p: p.slice(), d: b.d.slice() });
        if (e.boss) cracked(this, e);
      } else this.kill(e, "bullet", b.d, head);
    }
    for (const o of m.solids) {
      const h = sphereBox(o, p, CFG.BULLET_R);
      if (!h) continue;
      const into = -dot(b.d, h.n);
      for (let k = 0; k < 3; k++) p[k] += h.n[k] * (h.depth + 2e-3);
      if (into <= 0) continue;
      if (o.kind === "mirror") {
        this.bounce(b, h.n, 2);
        this.aimAt(b, b.d);
        this.emit("mirror", { p: p.slice(), n: h.n });
        continue;
      }
      if (o.m?.limb && swinging(s.boss, o.m.limb.part)) swatted(this, b);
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
  onHead(b, e) {
    if (BALL[e.type] !== void 0 || e.type === "shard") return false;
    const r = sub(headOf(e), b.p), k = dot(r, b.d);
    return k > 0 && dot(r, r) - k * k <= CFG.HEAD_R ** 2;
  }
  exact(b, e) {
    const r = sub(e.p, b.p), k = dot(r, b.d);
    return k > 0 && -dot(b.d, e.d) >= CFG.EXACT_FACE && dot(r, r) - k * k <= CFG.EXACT_OFF ** 2;
  }
  target(e) {
    let best = null, far2 = Infinity;
    for (const q of this.s.en) {
      if (q.dead || this.immune(q)) continue;
      if (q.id === e.from) return q;
      const l = hypot(q.p[0] - e.p[0], q.p[1] - e.p[1], q.p[2] - e.p[2]);
      if (l < far2) {
        far2 = l;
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
    e.d = q ? norm([q.p[0] - e.p[0], q.p[1] + (BALL[q.type] !== void 0 ? 0 : 1.1) - e.p[1], q.p[2] - e.p[2]]) : [-e.d[0], -e.d[1], -e.d[2]];
    b.mom = min2(1, b.mom + 0.4);
    this.s.perfects++;
    this.points(500);
    this.emit("perfect", { id: e.id, p: e.p.slice(), d: e.d.slice() });
  }
  enemyDist(e, p) {
    if (e.type === "rival") return far(e.p, p) - 0.5;
    const ball = BALL[e.type];
    if (ball !== void 0) return max2(0, hypot(p[0] - e.p[0], p[1] - e.p[1], p[2] - e.p[2]) - ball);
    const y = clamp(p[1], e.p[1] + (e.type === "shard" ? 0.15 : 0.35), e.p[1] + (e.type === "shard" ? 0.8 : 1.6));
    return hypot(p[0] - e.p[0], p[1] - y, p[2] - e.p[2]);
  }
  immune(e) {
    if (e.ward && this.s.en.some((x) => x.id === e.ward && !x.dead)) return "ward";
    if (e.type === "ghost" && ghostly(e, this.s.t) < 0.5) return "ghost";
    const B = this.s.boss;
    if (shut(this.s, e)) return "part";
    return B?.kind === "snake" && e.boss && (B.safe > 0 || e.id !== B.tail) ? "part" : "";
  }
  press(i) {
    const s = this.s;
    s.sw[i] = 1;
    if (s.b) s.b.mom = min2(1, s.b.mom + 0.25);
    this.emit("switch", { i, p: this.map.switches[i].p });
  }
  wire(i) {
    const w = this.map.trips[i], m = w.m;
    if (!m) return [w.a, w.b];
    const k = m.amp * sin(2 * PI4 * (this.s.t / m.period + (m.phase || 0))), o = m.axis === "x" ? [k, 0, 0] : m.axis === "y" ? [0, k, 0] : [0, 0, k];
    return [plus(w.a, o), plus(w.b, o)];
  }
  tickDoors(dt) {
    const s = this.s;
    for (let i = 0; i < s.door.length; i++) {
      const d = this.map.doors[i];
      if (s.door[i] >= 1 || !d.sw.every((k) => s.sw[k])) continue;
      if (!s.door[i]) this.emit("door", { i, p: [d.box[0], d.box[1] + 1, d.box[2]] });
      s.door[i] = min2(1, s.door[i] + dt * 3);
    }
  }
  sparkSpeed(i) {
    return this.map.fuses[i].speed * (1 + CFG.HURRY * min2(5, this.s.lit[i]));
  }
  tickFuses(dt) {
    const s = this.s;
    for (let i = 0; i < s.fuse.length; i++) {
      const f = this.map.fuses[i];
      if (s.result) continue;
      if (s.fuse[i] < 0) {
        s.fuse[i] += dt;
        if (s.fuse[i] >= 0) {
          s.fuse[i] = 0;
          this.emit("relight", { i, p: f.path[0].slice() });
        }
        continue;
      }
      s.fuse[i] += this.sparkSpeed(i) * dt;
      if (s.fuse[i] >= f.len) {
        s.fuse[i] = -99;
        const end = f.path[f.path.length - 1];
        this.lose("fuse", end.slice());
        this.explode(end);
      }
    }
  }
  sparkAt(i) {
    const f = this.map.fuses[i], l = this.s.fuse[i];
    let k = 1;
    while (k < f.at.length - 1 && f.at[k] < l) k++;
    return plus(f.path[k - 1], sub(f.path[k], f.path[k - 1]), (l - f.at[k - 1]) / (f.at[k] - f.at[k - 1]));
  }
  tickTwin(dt, b) {
    const s = this.s, m = this.map, p = [-b.p[0], b.p[1], b.p[2]], d = [-b.d[0], b.d[1], b.d[2]], tw = s.tw || (s.tw = { p, d, off: 0 }), solid = m.solids.some((o) => sphereBox(o, p, CFG.BULLET_R));
    tw.p = p;
    tw.d = d;
    if (tw.off > 0) {
      tw.off -= dt;
      if (tw.off <= 0 && solid) tw.off = 0.1;
      return;
    }
    for (const g of m.glass) if (!s.glass[g.id] && sphereBox(g, p, 0.3)) this.smash(g.id, p, d);
    for (let i = 0; i < m.switches.length; i++) if (!s.sw[i] && far(p, m.switches[i].p) < 0.8) this.press(i);
    for (let i = 0; i < m.barrels.length; i++) if (!s.barrels[i] && far(p, [m.barrels[i][0], clamp(p[1], m.barrels[i][1], m.barrels[i][1] + 1.1), m.barrels[i][2]]) < 0.6) this.boom(i);
    for (let i = s.eb.length - 1; i >= 0; i--) if (!s.eb[i].you && !s.eb[i].back && far(s.eb[i].p, p) < 0.7) {
      const e = s.eb[i];
      s.eb.splice(i, 1);
      this.points(50);
      this.emit("parry", { p: e.p.slice(), d });
    }
    for (const e of s.en) {
      if (e.dead || e.inv > 0 || this.enemyDist(e, p) > CFG.ENEMY_R || this.immune(e)) continue;
      if (e.type === "shield" && !e.passive && dot(d, dirOf(e.yaw, 0)) < -0.2) {
        tw.off = 1.2;
        e.inv = 0.3;
        this.emit("twin", { p });
        return;
      }
      if (--e.hp > 0) {
        e.inv = 0.22;
        e.stun = 0.7;
        this.emit("crack", { id: e.id, p, d });
      } else this.kill(e, "twin", d);
    }
    if (solid && s.b) {
      tw.off = 1.2;
      this.emit("twin", { p });
    }
  }
  hitBox(o, p, r) {
    return sphereBox(o, p, r);
  }
  kill(e, by, d, head = false) {
    const s = this.s;
    e.dead = 1;
    s.kills++;
    let chain = 1;
    if (s.b) {
      chain = ++s.b.kills;
      s.b.mom = min2(1, s.b.mom + (by === "blast" ? 0.2 : head ? CFG.HEAD_MOM : CFG.KILL_MOM));
    }
    if (head) s.heads++;
    if (!s.result) s.best = max2(s.best, chain);
    this.points(100 * chain);
    if (e.type === "bomber") s.bombs.push({ p: [e.p[0], e.p[1] + 0.9, e.p[2]], t: 0.05 });
    if (e.type === "splitter" && by !== "blast") for (const k of [-1, 1]) {
      const l = hypot(d[0], d[2]) || 1, q = [e.p[0] - d[2] / l * k * 0.9, e.p[1], e.p[2] + d[0] / l * k * 0.9];
      this.slide(q, 0.3);
      const h = this.addEnemy({ type: "shard", p: q });
      h.inv = 0.4;
      h.stun = 0.5;
    }
    fell(this, e);
    this.emit("kill", { id: e.id, kind: e.type, p: e.p.slice(), yaw: e.yaw, d: d.slice(), by, chain, head, left: s.en.filter((x) => !x.dead).length });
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
      const q = m.barrels[i];
      this.explode([q[0], q[1] + 0.6, q[2]]);
    }
    for (let i = s.bombs.length - 1; i >= 0; i--) if ((s.bombs[i].t -= dt) <= 0) {
      const c = s.bombs[i].p;
      s.bombs.splice(i, 1);
      this.explode(c);
    }
  }
  explode(c) {
    const s = this.s, m = this.map;
    this.emit("boom", { p: c });
    {
      for (const e of s.en) {
        if (e.dead || TYPES[e.type].part || this.immune(e) === "ward") continue;
        const r = sub([e.p[0], e.p[1] + (e.type === "drone" ? 0 : 0.9), e.p[2]], c);
        if (hypot(...r) < CFG.BLAST) this.kill(e, "blast", norm([r[0], r[1] + 1, r[2]]));
      }
      m.barrels.forEach((o, k) => {
        if (!s.barrels[k] && far([o[0], o[1] + 0.6, o[2]], c) < CFG.BLAST) this.boom(k, 0.13);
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
      e.inv = max2(0, e.inv - dt);
      e.dodgeCd = max2(0, e.dodgeCd - dt);
      e.v = 0;
      if (e.spawn > 0) {
        e.spawn = max2(0, e.spawn - dt);
        continue;
      }
      if (T.part) continue;
      if (e.type === "shard") {
        const f = this.floorAt(e.p[0], e.p[1], e.p[2]);
        if (e.p[1] > f + 0.01) {
          e.fall = (e.fall || 0) + 20 * dt;
          e.p[1] = max2(f, e.p[1] - e.fall * dt);
        } else e.fall = 0;
      }
      if (e.ride !== void 0) {
        const m = this.map.moving[e.ride];
        e.p = plus(e.home, sub(m.c, m.base));
      }
      if (e.stun > 0) {
        e.stun -= dt;
        e.aim = 0;
        continue;
      }
      const dx = body[0] - e.p[0], dz = body[2] - e.p[2], far2 = hypot(dx, dz);
      let face = atan2(-dx, -dz), rate = 5;
      const hunting = (e.type === "hunter" || e.type === "sniper") && s.b;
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
          const k = min2(1, v * dt / l);
          for (let i = 0; i < 3; i++) e.p[i] += r[i] * k;
          e.v = v;
        }
      }
      if (e.passive || over || T.calm) continue;
      if (e.type === "ghost" && ghostly(e, s.t) < 0.5) {
        e.aim = 0;
        continue;
      }
      const eye = drone ? e.p : [e.p[0], e.p[1] + 1.45, e.p[2]];
      if (e.type === "hunter") {
        this.hunt(e, dt, eye, D);
        continue;
      }
      if (e.type === "sniper") {
        this.snipe(e, dt, eye, D);
        continue;
      }
      const sees = !T.blade && this.clear(eye, chest);
      if (T.speed && !e.walk && e.ride === void 0 && (far2 > T.range || !sees) && (e.type === "shard" || abs2(e.p[1] - body[1]) < 0.5)) {
        const g = this.path(e.p, body, far2);
        this.walk(e, g[0] * T.speed * dt, g[1] * T.speed * dt);
        e.v = T.speed;
      }
      if (e.type === "bomber" && far2 < 1.7 && abs2(e.p[1] - body[1]) < 1.5) {
        e.dead = 1;
        this.explode([e.p[0], e.p[1] + 0.9, e.p[2]]);
        continue;
      }
      if (T.blade) {
        if (far2 < 1.15 && abs2(e.p[1] - body[1]) < 1.2) this.lose("melee", e.p.slice());
        continue;
      }
      e.cd = max2(0, e.cd - dt);
      if (sees && e.cd <= 0) {
        e.aim += dt / (T.aim * D.pace);
        if (e.aim >= 1) {
          const f = dirOf(e.yaw, 0), from = drone ? [e.p[0] + f[0] * 0.5, e.p[1], e.p[2] + f[2] * 0.5] : [e.p[0] + f[0] * 0.75, e.p[1] + 1.42, e.p[2] + f[2] * 0.75];
          s.eb.push({ id: s.nextId++, p: from, d: norm(sub(chest, from)), sp: D.body, age: 0 });
          e.aim = 0;
          e.cd = T.reload * D.pace;
          this.emit("eshot", { id: e.id, p: from.slice() });
        }
      } else e.aim = max2(0, e.aim - dt);
    }
  }
  hunt(e, dt, eye, D) {
    const s = this.s, b = s.b;
    if (!b) {
      e.aim = max2(0, e.aim - dt * 2);
      e.left = 0;
      return;
    }
    e.cd = max2(0, e.cd - dt);
    const r = hypot(b.p[0] - eye[0], b.p[1] - eye[1], b.p[2] - eye[2]), sees = !(this.level.dark && r > 12) && this.clear(eye, b.p);
    if (!sees || e.cd > 0 || r < 3) {
      e.aim = max2(0, e.aim - dt);
      return;
    }
    e.aim += e.left ? dt / 0.17 : dt / (D.hAim * D.pace) * (this.level.endless ? min2(1.7, 1 + max2(0, s.wave - 6) * 0.06) : 1);
    if (e.aim < 1) return;
    const f = dirOf(e.yaw, 0), from = [e.p[0] + f[0] * 0.8, e.p[1] + 1.42, e.p[2] + f[2] * 0.8], lead = min2(9, r / (D.hunt + CFG.SPEED) * CFG.SPEED);
    const at = [b.p[0] + b.d[0] * lead, max2(0.3, b.p[1] + b.d[1] * lead), b.p[2] + b.d[2] * lead];
    s.eb.push({ id: s.nextId++, p: from, d: norm(sub(at, from)), sp: D.hunt, age: 0, you: 1, from: e.id });
    e.left = (e.left || D.burst) - 1;
    e.aim = 0;
    e.cd = e.left ? 0 : D.hReload * D.pace;
    this.emit("eshot", { id: e.id, p: from.slice(), you: 1 });
  }
  snipe(e, dt, eye, D) {
    const s = this.s, b = s.b;
    if (!b) {
      e.aim = 0;
      e.lock = null;
      return;
    }
    e.cd = max2(0, e.cd - dt);
    const r = far(b.p, eye);
    if (e.cd > 0 || e.aim < 0.78 && (r < 4 || !this.clear(eye, b.p))) {
      e.aim = max2(0, e.aim - dt);
      if (e.aim < 0.78) e.lock = null;
      return;
    }
    if (e.aim < 0.78) {
      const lead = CFG.SPEED * (0.22 * TYPES.sniper.aim * D.pace + r / 60);
      e.lock = plus(b.p, b.d, lead);
    }
    e.aim += dt / (TYPES.sniper.aim * D.pace);
    if (e.aim < 1) return;
    const f = dirOf(e.yaw, 0), from = [e.p[0] + f[0] * 0.8, e.p[1] + 1.42, e.p[2] + f[2] * 0.8];
    s.eb.push({ id: s.nextId++, p: from, d: norm(sub(e.lock, from)), sp: 60, age: 0, you: 1, bolt: 1, from: e.id });
    e.aim = 0;
    e.lock = null;
    e.cd = TYPES.sniper.reload * D.pace;
    this.emit("eshot", { id: e.id, p: from.slice(), you: 1, bolt: 1 });
  }
  walk(e, dx, dz) {
    const p = [e.p[0] + dx, e.p[1], e.p[2] + dz];
    this.slide(p, 0.36);
    const f = this.floorAt(p[0], p[1], p[2]);
    if (abs2(f - e.p[1]) < 0.1 || e.type === "shard" && f < e.p[1]) e.p = p;
  }
  // Path finding: a flood fill from your body over a grid; walkers step to the neighbour with the lowest number.
  path(from, to, far2) {
    const a = [from[0], from[1] + 0.6, from[2]], b = [to[0], to[1] + 0.6, to[2]];
    const straight = [(to[0] - from[0]) / far2, (to[2] - from[2]) / far2];
    if (far2 < 1.5) return straight;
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
        for (const b of this.map.solids) if ((b.kind === "box" || b.kind === "window") && sphereBox(b, q, 0.42)) {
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
      let eaten = false;
      for (const w of this.map.wells) {
        const r = sub(w.p, e.p), l = hypot(r[0], r[1], r[2]);
        if (l < 0.8) {
          eaten = true;
          this.emit("eimpact", { p: e.p.slice() });
          break;
        }
        if (l >= w.r || e.back) continue;
        const C2 = [r[0] / l, r[1] / l, r[2] / l], g = acos(clamp(dot(e.d, C2), -1, 1));
        if (g > 1e-4 && g < 3.1) e.d = this.turn(e.d, C2, min2(g, w.k * 0.8 * (1 - l / w.r) * dt), g);
      }
      if (eaten) {
        s.eb.splice(i, 1);
        continue;
      }
      if (e.you && !e.bolt && s.b) {
        const T = norm(sub(s.b.p, e.p)), a = acos(clamp(dot(e.d, T), -1, 1));
        if (a > 1e-4 && a < 1.9) e.d = this.turn(e.d, T, min2(a, this.diff.curve * dt), a);
      }
      if (e.back) {
        const q = this.target(e);
        if (q) {
          const T = norm([q.p[0] - e.p[0], q.p[1] + (BALL[q.type] !== void 0 ? 0 : 1.1) - e.p[1], q.p[2] - e.p[2]]), a = acos(clamp(dot(e.d, T), -1, 1));
          if (a > 1e-4) e.d = this.turn(e.d, T, min2(a, CFG.BACK_TURN * dt), a);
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
      if (q.dead || q.type === "rival" || this.enemyDist(q, e.p) > 0.45 || this.immune(q)) continue;
      if (q.type === "shield" && !q.passive && dot(e.d, dirOf(q.yaw, 0)) < -0.2) this.emit("eimpact", { p: e.p.slice() });
      else if (--q.hp > 0) {
        q.inv = 0.22;
        q.stun = 0.7;
        this.emit("crack", { id: q.id, p: e.p.slice(), d: e.d.slice() });
        if (q.boss) cracked(this, q);
      } else this.kill(q, "return", e.d);
      return true;
    }
    return false;
  }
  // --- Endless mode
  nextWave() {
    const s = this.s, w = ++s.wave, n = min2(14, 2 + ceil(w * 0.9)), pool = ["gun", "gun"];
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
      s.rounds = min2(6, s.rounds + 2);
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
    hint: "The hoods now fire twice in a row, and their bullets burst when they pass close to you. Face the red ! and break them.",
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
  },
  // --- Act 2: machines
  {
    name: "Locked",
    tier: 0.55,
    hint: "Fly through a black diamond to open the black door.",
    line: "The key is velocity.",
    size: [26, 9, 44],
    spawn: [0, 0, 19],
    rounds: 4,
    boxes: [[-3.5, 0, 14.6, 2.6, 1.4, 0.8], [3.5, 0, 14.6, 2.6, 1.4, 0.8], [-7.5, 0, 8, 11, 9, 0.8], [7.5, 0, 8, 11, 9, 0.8], [-11, 0, -6, 4, 9, 0.8], [4, 0, -6, 18, 9, 0.8], [5, 0, 1, 4, 1.2, 1.2], [3, 0, -13, 1.6, 9, 1.6]],
    switches: [{ p: [-9.5, 3, 12] }, { p: [9.5, 5, -2] }],
    doors: [{ box: [0, 0, 8, 4, 9, 0.7], sw: [0] }, { box: [-7, 0, -6, 4, 9, 0.7], sw: [1] }],
    enemies: [{ type: "gun", p: [8, 0, 11.5], delay: 3 }, { type: "hunter", p: [-7, 0, 2], delay: 0.8 }, { type: "gun", p: [5, 0, -1], delay: 3 }, { type: "hunter", p: [-8, 0, -14], delay: 0.8 }, { type: "gun", p: [0, 0, -11], delay: 3 }, { type: "gun", p: [8, 0, -18], delay: 3 }]
  },
  {
    name: "Hand luggage",
    tier: 0.65,
    hint: "Bombers blow up when they die. Do it next to their friends, never next to your body.",
    line: "Somebody asked him to hold something.",
    size: [32, 10, 44],
    spawn: [0, 0, 19],
    rounds: 4,
    boxes: [[-4, 0, 14, 3, 1.4, 0.8], [4, 0, 14, 3, 1.4, 0.8], [-4.5, 0, 3, 1.6, 10, 1.6], [4.5, 0, 3, 1.6, 10, 1.6], [0, 0, -14, 9, 2, 5]],
    enemies: [
      { type: "bomber", p: [0, 0, -4] },
      { type: "gun", p: [-10.5, 0, 0], delay: 3 },
      { type: "gun", p: [-8, 0, -2.5], delay: 3.4 },
      { type: "bomber", p: [-10.5, 0, -4.5] },
      { type: "hunter", p: [9, 0, -2], delay: 0.8 },
      { type: "bomber", p: [9, 0, -6] },
      { type: "gun", p: [11.5, 0, -6], delay: 3.6 },
      { type: "gun", p: [-2, 2, -14], delay: 3.4 },
      { type: "hunter", p: [2, 2, -14.5], delay: 0.8 },
      { type: "bomber", p: [6, 0, -19] }
    ]
  },
  {
    name: "Red tape",
    tier: 0.75,
    hint: "Red beams cost momentum and wake everyone up. Slip between them.",
    line: "Please do not touch the procedure.",
    size: [18, 9, 52],
    spawn: [0, 0, 23],
    rounds: 4,
    boxes: [[-6, 0, 11, 6, 9, 0.8], [6, 0, 11, 6, 9, 0.8], [-6, 0, -3, 6, 9, 0.8], [6, 0, -3, 6, 9, 0.8], [-6, 0, -16, 6, 9, 0.8], [6, 0, -16, 6, 9, 0.8], [-4, 0, 17, 2.4, 1.4, 0.8], [4, 0, 17, 2.4, 1.4, 0.8]],
    trips: [
      { a: [-3, 0.9, 11], b: [3, 0.9, 11] },
      { a: [-3, 2.2, 11], b: [3, 2.2, 11] },
      { a: [-3, 5, 11], b: [3, 5, 11] },
      { a: [-0.8, 0, -3], b: [-0.8, 9, -3], m: { axis: "x", amp: 2, period: 3.4 } },
      { a: [2.4, 0, -3], b: [2.4, 9, -3], m: { axis: "x", amp: 0.6, period: 2.6 } },
      { a: [-3, 0.4, -16], b: [3, 5.4, -16] },
      { a: [-3, 5.4, -16], b: [3, 0.4, -16] }
    ],
    enemies: [{ type: "gun", p: [-5, 0, 6], delay: 3 }, { type: "hunter", p: [5.5, 0, 3], delay: 0.9 }, { type: "dodger", p: [0, 0, 1], delay: 3 }, { type: "gun", p: [6, 0, -8], delay: 3 }, { type: "hunter", p: [-6, 0, -11], delay: 0.9 }, { type: "gun", p: [0, 0, -20], delay: 3 }, { type: "hunter", p: [5, 0, -23], delay: 0.9 }]
  },
  {
    name: "Management",
    tier: 0.85,
    hint: "A red leash protects whoever is on it. Follow the leashes up, and start with the boss.",
    line: "Please respect the chain of command.",
    size: [36, 17, 42],
    spawn: [0, 0, 18],
    rounds: 4,
    boxes: [[-3.4, 0, 13.5, 2.6, 1.6, 0.8], [3.4, 0, 13.5, 2.6, 1.6, 0.8], [0, 0, -8, 24, 3, 16], [0, 3, -9, 15, 3, 10], [0, 6, -10, 6.5, 3, 5]],
    enemies: [
      { type: "gun", p: [-8, 0, 4], delay: 3 },
      { type: "gun", p: [8, 0, 3], delay: 3.4 },
      { type: "hunter", p: [-9.5, 3, -3], delay: 0.9 },
      { type: "gun", p: [9.8, 3, -10], delay: 4 },
      { type: "gun", p: [4, 0, -18.5], delay: 5 },
      { type: "warden", p: [-5.5, 6, -7], leash: [0, 2, 4] },
      { type: "warden", p: [5.5, 6, -12], leash: [1, 3] },
      { type: "warden", p: [0, 9, -10], leash: [5, 6] },
      { type: "hunter", p: [-14, 0, -8], delay: 1 }
    ]
  },
  {
    name: "The Colossus",
    tier: 1,
    boss: "giant",
    hint: "He hits back. Every crystal you break takes one of his attacks away.",
    line: "They sent the adult.",
    size: [40, 15, 52],
    spawn: [0, 0, 23],
    rounds: 6,
    boxes: [[-4, 0, 18, 3, 1.5, 0.8], [4, 0, 18, 3, 1.5, 0.8], [-14, 0, 6, 2, 15, 2], [14, 0, 6, 2, 15, 2], [-14, 0, -18, 2, 15, 2], [14, 0, -18, 2, 15, 2]],
    rings: [{ p: [-9, 5, 8] }, { p: [9, 5, 8] }],
    enemies: []
  },
  // --- Act 3: moving parts
  {
    name: "Bank shot",
    tier: 0.65,
    hint: "Chrome walls bounce you at any angle.",
    line: "Finally, a wall that agrees with you.",
    size: [30, 8, 46],
    spawn: [-11.7, 0, 20],
    rounds: 4,
    boxes: [[-8.5, 0, 5.5, 1, 8, 35], [2, 0, -5.5, 1, 8, 35], [-13.4, 0, 15, 2, 1.4, 0.8], [-10, 0, 15, 2, 1.4, 0.8]],
    mirrors: [[-13.2, 0, -21.2, 5.4, 8, 0.4, Math.PI / 4], [-0.2, 0, -21.2, 5.4, 8, 0.4, -Math.PI / 4], [-6.2, 0, 21.2, 5.4, 8, 0.4, -Math.PI / 4], [13.2, 0, 21.2, 5.4, 8, 0.4, Math.PI / 4]],
    enemies: [{ type: "gun", p: [-11, 0, 4], delay: 3 }, { type: "hunter", p: [-13, 0, -9], delay: 0.9 }, { type: "gun", p: [-6.5, 0, -18.5], delay: 3 }, { type: "hunter", p: [-1, 0, -6], delay: 0.9 }, { type: "gun", p: [-5, 0, 5], delay: 3 }, { type: "gun", p: [6, 0, 17], delay: 3 }, { type: "hunter", p: [11, 0, 2], delay: 0.9 }, { type: "gun", p: [6, 0, -14], delay: 3 }]
  },
  {
    name: "Two for one",
    tier: 0.75,
    hint: "They are all around you. Some break in two, and both halves run for your body.",
    line: "Cut a problem in half and you have two problems.",
    size: [40, 11, 40],
    spawn: [0, 0, 0],
    rounds: 4,
    boxes: [[-9, 0, -9, 2, 11, 2], [9, 0, -9, 2, 11, 2], [-9, 0, 9, 2, 11, 2], [9, 0, 9, 2, 11, 2], [0, 0, -17, 8, 2, 3], [0, 0, 17, 8, 2, 3]],
    glass: [[0, 0, -3, 6, 3.4, 0.12], [0, 0, 3, 6, 3.4, 0.12], [-3, 0, 0, 0.12, 3.4, 6], [3, 0, 0, 0.12, 3.4, 6]],
    enemies: [{ type: "splitter", p: [0, 0, -14], delay: 3.6 }, { type: "hunter", p: [10, 0, -14], delay: 0.9 }, { type: "splitter", p: [17, 0, -2], delay: 4 }, { type: "hunter", p: [15, 0, 12], delay: 0.9 }, { type: "gun", p: [2, 0, 14], delay: 4.4 }, { type: "hunter", p: [-12, 0, 14], delay: 0.9 }, { type: "splitter", p: [-16, 0, 2], delay: 4.8 }, { type: "hunter", p: [-13, 0, -12], delay: 0.9 }]
  },
  {
    name: "Rush hour",
    tier: 0.9,
    hint: "They ride the black trains. Watch them pass, then cut across.",
    line: "Mind the gap.",
    size: [40, 10, 46],
    spawn: [0, 0, 20],
    rounds: 4,
    boxes: [[-4, 0, 15, 3, 1.4, 0.8], [4, 0, 15, 3, 1.4, 0.8], [-9, 0, 0, 1.4, 10, 1.4], [9, 0, 0, 1.4, 10, 1.4], [0, 0, -9.3, 1.4, 10, 1.4]],
    movers: [{ p: [0, 0, 6], s: [13, 1.7, 3], axis: "x", amp: 12, period: 12 }, { p: [0, 0, -4.5], s: [13, 1.7, 3], axis: "x", amp: 12, period: 10, phase: 0.5 }, { p: [0, 0, -15], s: [13, 1.7, 3], axis: "x", amp: 12, period: 9 }],
    enemies: [{ type: "gun", p: [-4, 1.7, 6], delay: 3, ride: 0 }, { type: "gun", p: [4, 1.7, 6], delay: 3.4, ride: 0 }, { type: "hunter", p: [0, 1.7, -4.5], delay: 1, ride: 1 }, { type: "armor", p: [5, 1.7, -4.5], delay: 4, ride: 1 }, { type: "hunter", p: [-5, 1.7, -15], delay: 0.8, ride: 2 }, { type: "splitter", p: [1, 1.7, -15], delay: 4, ride: 2 }, { type: "gun", p: [14, 0, -20], delay: 4 }]
  },
  {
    name: "The Queue",
    tier: 1.05,
    boss: "snake",
    hint: "Only the tail is soft. Eat it from the back.",
    line: "Please wait your turn.",
    size: [38, 14, 44],
    spawn: [0, 0, 19],
    rounds: 5,
    boxes: [[-3.6, 0, 14.5, 3, 1.6, 0.8], [3.6, 0, 14.5, 3, 1.6, 0.8], [-7.5, 0, -4, 1.8, 14, 1.8], [7.5, 0, -4, 1.8, 14, 1.8], [0, 0, -16, 1.8, 14, 1.8]],
    rings: [{ p: [0, 6, 6] }],
    enemies: []
  },
  // --- Act 4: strange physics
  {
    name: "Heavy",
    tier: 0.75,
    hint: "Black suns bend your path, and falling costs no momentum. Just do not touch them.",
    line: "Everything falls. You just fall forward.",
    size: [38, 14, 46],
    spawn: [0, 0, 20],
    rounds: 4,
    boxes: [[-4, 0, 15, 3, 1.4, 0.8], [4, 0, 15, 3, 1.4, 0.8], [0, 0, -3, 7, 3.4, 1], [-13, 0, -6, 4, 3, 4], [13, 0, 2, 4, 4, 4]],
    wells: [{ p: [0, 6.5, 5], r: 8, k: 5 }, { p: [-8, 5, -12], r: 7.5, k: 5 }, { p: [9, 6, -9], r: 7.5, k: 5 }],
    enemies: [{ type: "gun", p: [-7, 0, 5], delay: 3 }, { type: "hunter", p: [13, 4, 2], delay: 0.8 }, { type: "gun", p: [0, 0, -6], delay: 3 }, { type: "drone", p: [4, 9, -2], delay: 4 }, { type: "hunter", p: [-13, 3, -6], delay: 0.8 }, { type: "gun", p: [-9, 0, -18], delay: 3.6 }, { type: "splitter", p: [10, 0, -16], delay: 4 }]
  },
  {
    name: "Lights out",
    tier: 0.85,
    dark: 1,
    hint: "Look around now: the lights go out when you fire. Every kill and every skip off a wall sends out light.",
    line: "You had one look.",
    tips: ["In the dark, hoods only see you up close. Their red line gives them away.", "Lost? Skip off a wall and look at what lights up."],
    size: [32, 9, 44],
    spawn: [0, 0, 19],
    rounds: 4,
    boxes: [[-3.6, 0, 14, 2.6, 1.4, 0.8], [3.6, 0, 14, 2.6, 1.4, 0.8], [-6, 0, 5, 1.6, 9, 5], [6, 0, 5, 1.6, 9, 5], [0, 0, -3, 7, 9, 1.4], [-10, 0, -9, 6, 2.4, 1.2], [10, 0, -9, 6, 2.4, 1.2], [0, 0, -13, 1.6, 9, 5]],
    enemies: [{ type: "gun", p: [0, 0, 3], delay: 3 }, { type: "hunter", p: [-11, 0, 0], delay: 0.6 }, { type: "gun", p: [11, 0, 1], delay: 3.4 }, { type: "hunter", p: [4, 0, -9], delay: 0.6 }, { type: "gun", p: [-4, 0, -14], delay: 4 }, { type: "gun", p: [11, 0, -15], delay: 4.4 }, { type: "hunter", p: [-10, 0, -18], delay: 0.6 }]
  },
  {
    name: "Reflection",
    tier: 0.95,
    twin: 1,
    mirror: 1,
    hint: "That glass does not break. Your white reflection flies behind it: steer for both of you.",
    line: "Nobody does it alone.",
    size: [32, 10, 46],
    spawn: [0, 0, 20.5],
    rounds: 4,
    windows: [[0, 0, -3.5, 0.4, 10, 39]],
    boxes: [[-4.5, 0, 17, 3, 1.4, 0.8], [4.5, 0, 17, 3, 1.4, 0.8], [8, 0, 3, 1.8, 10, 1.8], [-10, 0, 4, 1.8, 10, 1.8], [-5, 0, -9, 1.8, 4, 1.8], [10, 0, -10, 1.8, 4, 1.8]],
    enemies: [{ type: "gun", p: [5, 0, 7], delay: 3 }, { type: "gun", p: [-5, 0, 5.5], delay: 3 }, { type: "hunter", p: [11, 0, -3], delay: 0.9 }, { type: "gun", p: [-10.5, 0, -2], delay: 4 }, { type: "gun", p: [-9, 0, -8], delay: 4 }, { type: "hunter", p: [5, 0, -13], delay: 0.9 }, { type: "armor", p: [-6, 0, -15], delay: 4 }, { type: "gun", p: [5, 0, -20], delay: 4 }]
  },
  {
    name: "The Other One",
    tier: 1.1,
    boss: "rival",
    host: [0, 0, -20],
    hint: "He is a bullet too. Hit him when he is not facing you.",
    line: "He also thinks he is the hero.",
    size: [38, 13, 50],
    spawn: [0, 0, 22],
    rounds: 5,
    boxes: [[-4, 0, 17, 3, 1.4, 0.8], [4, 0, 17, 3, 1.4, 0.8], [-9, 0, 4, 2, 13, 2], [9, 0, 4, 2, 13, 2], [-9, 0, -10, 2, 13, 2], [9, 0, -10, 2, 13, 2], [0, 0, -3, 5, 2, 1.2]],
    rings: [{ p: [0, 6, 6] }, { p: [0, 6, -11] }],
    enemies: []
  },
  // --- Act 5: the end of the line
  {
    name: "Short fuse",
    tier: 0.9,
    hint: "Two sparks run to your body. Catch them, and keep coming back: they light again, faster each time.",
    line: "You have as long as it takes. It takes four seconds.",
    tips: ["You cannot cut the line. You have to hit the spark itself.", "A spark you catch refills your momentum."],
    size: [28, 10, 48],
    spawn: [0, 0, 21],
    rounds: 5,
    boxes: [[-3.6, 0, 15.5, 2.6, 1.4, 0.8], [3.6, 0, 15.5, 2.6, 1.4, 0.8], [0, 0, 5, 10, 10, 1], [-8, 0, -6, 7, 3, 1], [8, 0, -6, 7, 3, 1], [0, 0, -14, 3, 10, 3]],
    fuses: [{ speed: 10, path: [[-10, 4.4, -12], [-10, 3, 9], [-5, 1.6, 13], [0, 0.4, 20]] }, { speed: 8.5, path: [[2, 4.4, -19], [10, 4.4, -12], [10, 3, 9], [5, 1.6, 13], [0, 0.4, 20]] }],
    enemies: [{ type: "gun", p: [9, 0, 7], delay: 3.4 }, { type: "hunter", p: [-9, 0, 2], delay: 0.9 }, { type: "bomber", p: [6, 0, -2] }, { type: "gun", p: [3, 0, -8.5], delay: 3.6 }, { type: "hunter", p: [-6, 0, -10], delay: 0.9 }, { type: "dodger", p: [7, 0, -14], delay: 4 }, { type: "gun", p: [-7, 0, -20], delay: 4 }]
  },
  {
    name: "Long distance",
    tier: 0.97,
    fog: 1,
    hint: "You cannot see them, but they see you. When a sniper\u2019s red line stops moving, turn.",
    line: "He has practised all his life for this second.",
    tips: ["Follow a red line back through the white: a sniper stands at the end of it.", "A ghost is only there half the time. Hit him while he is solid."],
    size: [22, 11, 72],
    spawn: [0, 0, 33],
    rounds: 4,
    boxes: [[-3.4, 0, 28, 2.6, 1.4, 0.8], [3.4, 0, 28, 2.6, 1.4, 0.8], [-6, 0, 16, 3, 11, 1.2], [5, 0, 7, 3, 11, 1.2], [-3, 0, -4, 3, 11, 1.2], [7, 0, -14, 3, 11, 1.2], [-8, 0, -22, 5, 4, 4], [8, 0, -31, 5, 5, 5]],
    rings: [{ p: [0, 5, 1] }],
    enemies: [{ type: "gun", p: [5, 0, 18], delay: 3 }, { type: "gun", p: [-5, 0, 8], delay: 3.4 }, { type: "sniper", p: [2, 0, -9], delay: 0.8 }, { type: "dodger", p: [-7, 0, -8], delay: 4 }, { type: "sniper", p: [-8, 4, -22], delay: 0.8 }, { type: "ghost", p: [3, 0, -21], delay: 4 }, { type: "sniper", p: [8, 5, -31], delay: 0.8 }, { type: "gun", p: [-4, 0, -31], delay: 4 }]
  },
  {
    name: "Everything at once",
    tier: 1,
    hint: "Halo first. The rest is yours to plan.",
    line: "You know all of this. That was the problem.",
    size: [38, 13, 52],
    spawn: [0, 0, 23],
    rounds: 5,
    boxes: [[-4, 0, 18, 3, 1.4, 0.8], [4, 0, 18, 3, 1.4, 0.8], [-12, 0, -8, 14, 13, 0.9], [12, 0, -8, 14, 13, 0.9], [-13, 0, 5, 4, 4, 4], [12, 0, -19, 4, 5, 4]],
    switches: [{ p: [14, 7, 8] }],
    doors: [{ box: [0, 0, -8, 10, 13, 0.7], sw: [0] }],
    movers: [{ p: [0, 0, -15], s: [11, 1.7, 3], axis: "x", amp: 8, period: 10 }],
    mirrors: [[16.6, 0, -4.8, 6, 13, 0.4, -Math.PI / 4]],
    wells: [{ p: [0, 7, 6], r: 7.5, k: 5 }],
    trips: [{ a: [-5, 3, -9.2], b: [5, 3, -9.2], m: { axis: "y", amp: 2.2, period: 4 } }],
    rings: [{ p: [-9, 6, -14] }, { p: [-7, 6, 13] }],
    enemies: [
      { type: "gun", p: [6, 0, 6], delay: 7.5 },
      { type: "gun", p: [-7, 0, 0], delay: 8.5 },
      { type: "warden", p: [-13, 4, 5], leash: [0, 1] },
      { type: "hunter", p: [7, 0, -4], delay: 0.8 },
      { type: "splitter", p: [-3, 1.7, -15], delay: 4, ride: 0 },
      { type: "hunter", p: [3, 1.7, -15], delay: 0.9, ride: 0 },
      { type: "bomber", p: [-6, 0, -21] },
      { type: "gun", p: [-8.5, 0, -22], delay: 6 },
      { type: "sniper", p: [12, 5, -19], delay: 1 }
    ]
  },
  {
    name: "Back in the barrel",
    tier: 1.15,
    boss: "gun",
    hint: "Five phases. One bullet. There is no second try.",
    line: "One round. It was always going to be one round.",
    size: [38, 17, 72],
    spawn: [0, 0, 16],
    rounds: 1,
    boxes: [[-4, 0, 11, 3, 1.4, 0.8], [4, 0, 11, 3, 1.4, 0.8], [-14, 0, -10, 5, 5, 5], [14, 0, -10, 5, 5, 5]],
    rings: [{ p: [-9, 8, -4] }, { p: [9, 8, -4] }, { p: [0, 3.5, 5] }],
    enemies: [{ type: "hunter", p: [-14, 5, -10], delay: 1 }, { type: "hunter", p: [14, 5, -10], delay: 2 }]
  }
];
LEVELS.forEach((l, i) => {
  l.tier ??= i / 12;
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
Deno.serve((req) => handle(req, db, "e5c61e90a3"));
