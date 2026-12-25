// npm test: proves every level can be won with one bullet, that replays are exact, and that endless mode survives abuse.
import assert from 'node:assert/strict';
import { steady } from '../src/mouse.js';
import { readFileSync } from 'node:fs';
import { LEVELS, ACTS, ENDLESS } from '../src/levels.js';
import { Sim, CFG, BALL, ramp, sphereBox } from '../src/sim.js';
import { track, health } from '../src/boss.js';
import { SONGS } from '../src/songs.js';
import { replay } from './solve.mjs';
import * as M from '../src/maths.js';
const demos = JSON.parse(readFileSync(new URL('../src/demos.json', import.meta.url)));
LEVELS.forEach((L, i) => {
  const s = replay(L, demos[i + 1]); assert.equal(s.result, 'won', `level ${i + 1} not won`); assert.equal(s.shots, 1);
  const sim = new Sim(L);
  for (const e of sim.s.en) { // nobody may start inside a wall or float above the floor
    if (BALL[e.type] !== undefined) continue; assert.ok(Math.abs(sim.floorAt(...e.p) - e.p[1]) < 0.05, `level ${i + 1}: ${e.type} at ${e.p} has no floor`);
    for (const b of sim.map.solids) if (b.kind !== 'limb') for (const y of [0.5, 1.2]) assert.ok(!sphereBox(b, [e.p[0], e.p[1] + y, e.p[2]], 0.25), `level ${i + 1}: ${e.type} at ${e.p} is inside a wall`);
  }
  for (const b of sim.map.solids) assert.ok(!sphereBox(b, [L.spawn[0], 1, L.spawn[2]], 0.36), `level ${i + 1}: spawn blocked`);
});
console.log('ok  all levels cleared with one round each, all positions valid');
{ // a hunter's bullet: from the side it hurts, head-on you break it
  const room = { size: [30, 9, 40], spawn: [0, 0, 18], rounds: 3, enemies: [{ type: 'gun', p: [12, 0, -18], passive: 1 }] };
  const meet = (front) => { const sim = new Sim(room); sim.step({ dt: 0.02, fire: true }); sim.s.b.mom = 0.5; sim.s.eb.push({ id: 99, p: front ? [0.3, 1.58, 15] : [-1.35, 1.58, 14.6], d: front ? [0, 0, 1] : [1, 0, 0], age: 0, sp: 13, you: 1 }); const seen = []; for (let i = 0; i < 12; i++) { sim.step({ dt: 1 / 60 }); seen.push(...sim.events.map((e) => e.type)); sim.events.length = 0; } return { seen, mom: sim.s.b?.mom }; };
  const front = meet(true), back = meet(false); assert.ok(front.seen.includes('parry') && front.mom > 0.5, 'head-on ' + JSON.stringify(front)); assert.ok(back.seen.includes('hurt') && back.mom < 0.3, 'from the side ' + JSON.stringify(back));
  { // close is not safe: it bursts as it slips past, far away or behind a wall it does nothing, and a burst of shots counts once
    const pass = (off, n = 1, walls = []) => { const q = new Sim({ ...room, walls }); q.step({ dt: 0.02, fire: true }); q.s.b.safe = 0; let h = 0; for (let i = 0; i < n; i++) q.s.eb.push({ id: 90 + i, p: [off, q.s.b.p[1], 13.5 - i * 0.5], d: [0, 0, 1], age: 0, sp: 13, you: 1 }); q.s.b.p[0] = 0; q.s.b.d = [0, 0, -1]; q.s.b.yaw = q.s.b.pitch = 0; const keep = Object.getOwnPropertyDescriptor(Sim.prototype, 'diff').get.call(q); Object.defineProperty(q, 'diff', { value: { ...keep, curve: 0 } }); for (let i = 0; i < 14; i++) { q.step({ dt: 1 / 60 }); h += q.events.filter((e) => e.type === 'hurt').length; q.events.length = 0; } return h; };
    assert.equal(pass(1.2), 1, 'a near miss must burst'); assert.equal(pass(2), 0, 'well clear must be safe'); assert.equal(pass(1.2, 3), 1, 'three in a row count once');
    const t = (k) => ramp(k).hurt; assert.ok(t(0) > 0.2 && t(1.15) < CFG.KILL_MOM, 'a hit must matter, but never cost more than a kill gives');
  }
  const s = new Sim(LEVELS[8]); s.s.body.yaw = 0; for (let i = 0; i < 40; i++) s.step({ dt: 0.02 }); assert.ok(!s.s.eb.some((e) => e.you), 'hunters must ignore a body');
  LEVELS.forEach((L, i) => { assert.ok(L.boss || L.enemies.some((e) => e.type === 'hunter' || e.type === 'sniper'), 'level ' + (i + 1) + ': nobody shoots at you'); if (!ACTS.some((a) => a.at === i + 1)) { const a = ramp(LEVELS[i - 1].tier), b = ramp(L.tier); assert.ok(b.hunt > a.hunt && b.body > a.body && b.pace < a.pace, 'level ' + (i + 1) + ' is easier than the one before'); } });
  const peaks = ACTS.map((_, k) => LEVELS[(ACTS[k + 1]?.at || LEVELS.length + 1) - 2].tier); for (let k = 1; k < peaks.length; k++) { assert.ok(peaks[k] > peaks[k - 1] || k === 1, 'act ' + (k + 1) + ' must peak higher'); assert.ok(LEVELS[ACTS[k].at - 1].tier < peaks[k - 1], 'act ' + (k + 1) + ' must start easier'); }
  assert.ok(ramp(Math.max(...LEVELS.map((l) => l.tier))).hunt < 0.8 * CFG.SPEED, 'you must always outrun their bullets'); console.log('ok  shooting gets harder inside every act, and each act starts easier and peaks higher');
  { const s = new Sim(ENDLESS, { seed: 5 }), d = JSON.stringify(s.diff); for (const w of [1, 5, 12, 30]) { s.s.wave = w; assert.equal(JSON.stringify(s.diff), d); } assert.equal(s.diff.body, 7.2); assert.equal(s.diff.hunt, 13); console.log('ok  endless bullets keep one speed at every wave'); }
  LEVELS.forEach((L, i) => { // the split: a hood never fires at the body, nobody else ever fires at the bullet
    const sim = new Sim(L), kind = {}; for (const e of sim.s.en) kind[e.id] = e.type; demos[i + 1].forEach(([y, p], k) => sim.step({ dt: k ? 5 / 60 : 1 / 60, dyaw: y, dpitch: p, fire: !k }));
    for (const e of sim.events) if (e.type === 'eshot') if (e.id && kind[e.id] !== 'head') assert.equal(!!e.you, kind[e.id] === 'hunter' || kind[e.id] === 'sniper', 'level ' + (i + 1) + ': wrong target for a ' + kind[e.id]);
  }); console.log('ok  hoods only shoot at you, everyone else only at your body');
  { // bullets outlive their shooter, even next to an explosion, and all break when the level is won
    const s = new Sim({ size: [30, 9, 40], spawn: [0, 0, 18], rounds: 3, barrels: [[6, 0, 0]], enemies: [{ type: 'gun', p: [-6, 0, -5], delay: 0.2 }, { type: 'gun', p: [-12, 0, -18], passive: 1 }] }); while (!s.s.eb.length) s.step({ dt: 1 / 60 });
    const id = s.s.eb[0].id; s.kill(s.s.en[0], 'bullet', [0, 0, 1]); s.boom(0); s.s.eb[0].p = [4, 1.5, 1]; for (let i = 0; i < 20; i++) s.step({ dt: 1 / 60 }); assert.ok(s.s.eb.some((e) => e.id === id), 'the bullet vanished with its shooter');
    s.kill(s.s.en[1], 'bullet', [0, 0, 1]); s.step({ dt: 1 / 60 }); assert.equal(s.s.result, 'won'); assert.equal(s.s.eb.length, 0); console.log('ok  bullets outlive their shooter and only clear on a win');
  }
  console.log('ok  incoming bullets: hurt from the side, broken head-on, never fired at a body');
}
{ // the mouse: jumps that never happened are dropped, everything a hand does arrives in full
  const feed = (list) => { const h = steady(); let t = 0, x = 0, y = 0; for (const [dx, dy, gap = 8] of list) { t += gap; const m = h.move(dx, dy, t); x += m[0]; y += m[1]; } return [x, y]; }, many = (n, m) => Array.from({ length: n }, () => m);
  assert.deepEqual(feed([...many(10, [6, 2]), [20, 330], ...many(10, [6, 2])]), [120, 40], 'a jump in the middle of a turn'); assert.deepEqual(feed([...many(6, [0, 30]), [5, 380], ...many(3, [1, 0])]), [3, 180], 'a jump at the end of a fast turn, as in the video');
  assert.deepEqual(feed([[0, 0], [0, 300, 900], [1, 0], [1, 0]]), [2, 0], 'a jump from rest'); assert.deepEqual(feed([[30, 0], [110, 0], [190, 5], [220, 5], [160, 0], [60, 0], [10, 0]]), [780, 10], 'a real flick');
  assert.deepEqual(feed([[140, 0, 500], [180, 0], [90, 0], [20, 0]]), [430, 0], 'a real flick from rest'); assert.deepEqual(feed([...many(6, [25, 0]), [150, 0, 48], ...many(6, [25, 0])]), [450, 0], 'one late event after a pause of the computer'); assert.deepEqual(feed(many(50, [3, 1, 16])), [150, 50], 'calm aiming');
  console.log('ok  mouse jumps that never happened are dropped, real flicks arrive in full');
}
{ // headshots: more momentum, and anything worn on the head has to break first
  const shoot = (type, y, n = 1, mom = 0.1) => { const sim = new Sim({ size: [30, 9, 40], spawn: [0, 0, 18], rounds: 3, enemies: [{ type, p: [0, 0, 0], passive: 1, yaw: Math.PI }, { type: 'gun', p: [12, 0, -18], passive: 1 }] }), out = []; const e = sim.s.en[0];
    sim.step({ dt: 1 / 60, fire: true }); for (let k = 0; k < n; k++) { const b = sim.s.b, m = (e.p = [0, 0, 0], e.inv = 0, e.dodgeCd = 9, sim.s.eb = [], b.p = [0, y, 3], b.d = [0, 0, -1], b.yaw = b.pitch = 0, b.mom = mom); sim.events.length = 0; let ev; for (let i = 0; i < 40 && !ev; i++) { const was = b.mom; sim.step({ dt: 1 / 120 }); ev = sim.events.find((q) => ['kill', 'hat', 'crack'].includes(q.type) && q.id === e.id); if (ev) out.push([ev.type + (ev.head ? ' head' : ''), b.mom - was]); sim.events.length = 0; } } return { out, heads: sim.s.heads, sim }; };
  const [body] = shoot('gun', 1.1).out, [head] = shoot('gun', 1.67).out; assert.equal(body[0], 'kill'); assert.equal(head[0], 'kill head'); assert.ok(Math.abs(head[1] - body[1] - (CFG.HEAD_MOM - CFG.KILL_MOM)) < 0.01, 'a headshot gives back more: ' + head[1] + ' against ' + body[1]);
  assert.equal(shoot('gun', 1.35).out[0][0], 'kill', 'the shoulders are not the head');
  for (const type of ['hunter', 'sniper', 'dodger', 'host']) { assert.deepEqual(shoot(type, 1.67, 2).out.map((q) => q[0]), ['hat', 'kill head'], type); assert.deepEqual(shoot(type, 1.1).out.map((q) => q[0]), ['kill'], type + ': one hit to the body'); }
  assert.deepEqual(shoot('armor', 1.67, 2).out.map((q) => q[0]), ['crack', 'kill head']); console.log('ok  headshots give back more, and headgear breaks first');
}
{ // the perfect return: dead centre only, straight back at the shooter, and never a danger to you
  const room = { size: [30, 9, 40], spawn: [0, 0, 18], rounds: 1, enemies: [{ type: 'hunter', p: [0, 0, -12], delay: 99 }] };
  const meet = (off) => { const sim = new Sim(room), seen = []; sim.step({ dt: 0.02, fire: true }); const shooter = sim.s.en[0].id; sim.s.eb.push({ id: 99, p: [off, 1.58, 8], d: [0, 0, 1], age: 0, sp: 13, you: 1, from: shooter }); for (let i = 0; i < 400 && !sim.s.result; i++) { if (sim.s.perfects && sim.s.b) sim.endFlight('spent'); sim.step({ dt: 1 / 60 }); seen.push(...sim.events); sim.events.length = 0; } return { sim, seen, types: seen.map((e) => e.type) }; };
  const hit = meet(0.005); assert.ok(hit.types.includes('perfect')); const k = hit.seen.find((e) => e.type === 'kill'); assert.equal(k?.by, 'return', 'the returned bullet must reach him'); assert.equal(hit.sim.s.result, 'won', 'with no rounds left, the game must wait for a returned bullet');
  for (const off of [0.25, 0.4, -0.3]) { const t = meet(off).types; assert.ok(t.includes('parry') && !t.includes('perfect'), 'too generous at ' + off); }
  const s = new Sim({ ...room, enemies: [{ type: 'gun', p: [12, 0, -18], passive: 1 }] }); s.s.eb.push({ id: 9, p: [0, 1.2, 14], d: [0, 0, 1], age: 0, sp: 34, back: 1, from: -1 }); for (let i = 0; i < 60; i++) s.step({ dt: 1 / 60 }); assert.equal(s.s.result === 'lost', false, 'a returned bullet must not hurt your body');
  console.log('ok  a perfect hit sends the bullet back, a near miss only breaks it');
}
{ // the new machines, one small room each
  const room = (more) => ({ size: [30, 9, 40], spawn: [0, 0, 18], rounds: 3, enemies: [{ type: 'gun', p: [12, 0, -18], passive: 1 }], ...more });
  const fly = (L, n = 90, set) => { const s = new Sim(L), seen = []; s.step({ dt: 1 / 60, fire: true }); set?.(s); for (let i = 0; i < n && !s.s.result; i++) { s.step({ dt: 1 / 60 }); seen.push(...s.events); s.events.length = 0; } return { s, seen, types: seen.map((e) => e.type) }; };
  const end = (r) => r.s.s.b?.p || r.seen.find((e) => e.type === 'spent').p, wall = [[-8.5, 0, 0, 13, 9, 1], [8.5, 0, 0, 13, 9, 1]], door = { boxes: wall, doors: [{ box: [0, 0, 0, 4, 9, 0.8], sw: [0] }] };
  let r = fly(room({ ...door, switches: [{ p: [0, 1.58, 10] }] })); assert.ok(r.types.includes('switch') && r.types.includes('door')); assert.ok(end(r)[2] < -10, 'an open door lets you through');
  r = fly(room({ ...door, switches: [{ p: [10, 5, 10] }] })); assert.ok(end(r)[2] > 0, 'a closed door stops you');
  r = fly(room({ mirrors: [[0, 0, 0, 8, 9, 0.4]] }), 60); assert.ok(r.types.includes('mirror') && !r.types.includes('spent') && r.s.s.b.d[2] > 0.99, 'chrome turns you back');
  r = fly(room({ trips: [{ a: [-3, 1.58, 5], b: [3, 1.58, 5] }] }), 50); assert.ok(r.types.includes('trip'));
  r = fly(room({ wells: [{ p: [3, 1.58, 0], r: 8, k: 5 }] }), 60); assert.ok(end(r)[0] > 0.3, 'a black sun bends your path');
  r = fly(room({ wells: [{ p: [0, 1.58, 0], r: 8, k: 5 }] }), 60); assert.equal(r.seen.find((e) => e.type === 'spent')?.why, 'well');
  const fuse = { fuses: [{ speed: 8, path: [[-8, 1.58, 6], [8, 1.58, 6], [2, 0.4, 17]] }] }; { const s = new Sim(room(fuse)); while (!s.s.result && s.s.t < 9) s.step({ dt: 1 / 60 }); assert.equal(s.s.why, 'fuse'); } r = fly(room(fuse), 60); assert.ok(!r.types.includes('snuff'), 'the line cannot be cut ahead of the spark');
  { const seen = []; r = fly(room(fuse), 100, (s) => { s.s.fuse[0] = 5.2; }); const s = r.s; s.s.fuse[0] = 3; s.s.b = { p: s.sparkAt(0), d: [0, 0, -1], yaw: 0, pitch: 0, mom: 0.5, dist: 9, kills: 0, skip: 0, port: 0, safe: 0 }; s.s.mode = 'fly'; const v = s.sparkSpeed(0); for (let i = 0; i < 60 * (CFG.RELIGHT + 0.5); i++) { s.step({ dt: 1 / 60 }); seen.push(...s.events.map((e) => e.type)); s.events.length = 0; } assert.ok(seen.includes('snuff') && seen.includes('relight'), 'a caught spark lights again'); assert.ok(s.sparkSpeed(0) > v, 'and it is faster'); }
  const two = room({ enemies: [{ type: 'gun', p: [0, 0, 0], passive: 1 }, { type: 'warden', p: [12, 0, -18], leash: [0] }] }); r = fly(two, 60); assert.ok(r.types.includes('warded') && !r.types.includes('kill'), 'a leash protects'); r = fly(two, 60, (s) => s.kill(s.s.en[1], 'bullet', [0, 0, -1])); assert.ok(r.types.includes('kill') && r.s.s.kills === 2);
  r = fly(room({ enemies: [{ type: 'splitter', p: [0, 0, 0], delay: 9 }] }), 50); assert.equal(r.s.s.en.filter((e) => e.type === 'shard').length, 2);
  r = fly(room({ enemies: [{ type: 'bomber', p: [0, 0, 0] }, { type: 'gun', p: [2.5, 0, 0], passive: 1 }] }), 60); assert.equal(r.s.s.result, 'won', 'a bomber takes his neighbour with him');
  r = fly(room({ twin: 1, boxes: [], enemies: [{ type: 'gun', p: [-4, 0, 0], passive: 1 }] }), 60, (s) => { s.s.b.p[0] = 4; }); assert.equal(r.s.s.result, 'won', 'your reflection kills too');
  console.log('ok  doors, chrome, beams, black suns, fuses, leashes, splitters, bombers and the reflection');
}
{ // levels 17 and 25 only work if their rule holds
  const M = new Sim(LEVELS.find((l) => l.name === 'Management')), W = M.s.en.filter((e) => e.type === 'warden'), top = W.find((e) => !e.ward); assert.equal(W.length, 3); assert.ok(W.filter((e) => e !== top).every((e) => e.ward === top.id && M.immune(e) === 'ward'), 'the boss protects his managers');
  M.kill(top, 'bullet', [0, 0, -1]); assert.ok(W.filter((e) => e !== top).every((e) => !M.immune(e))); assert.ok(M.s.en.filter((e) => e.type === 'gun').every((e) => M.immune(e) === 'ward'), 'the managers still protect their workers');
  const R = LEVELS.find((l) => l.twin); for (let z = -22.5; z < 15.5; z += 0.5) for (const y of [0.5, 5, 9.5]) assert.ok(!new Sim(R).clear([3, y, z], [-3, y, z]), 'a hole in the glass at ' + z); console.log('ok  the chain of command and the sealed mirror');
}
{ // halves born on a moving train drop down and reach your body, wherever the train goes
  const L = LEVELS.find((l) => l.name === 'Rush hour'), k = L.enemies.findIndex((e) => e.type === 'splitter');
  for (const at of [0.3, 3, 6]) { const s = new Sim(L); s.s.en.forEach((e, j) => { if (j !== k) e.dead = 1; else e.cd = 999; }); for (let i = 0; i < at * 60; i++) s.step({ dt: 1 / 60 }); s.kill(s.s.en[k], 'bullet', [0, 0, -1]); for (let i = 0; i < 1800 && !s.s.result; i++) s.step({ dt: 1 / 60 }); assert.equal(s.s.why, 'melee', 'a half got stuck'); }
  console.log('ok  halves never hang in the air');
}
{ // the Colossus fights back: each attack costs momentum, and losing the part ends the attack
  const L = LEVELS.find((l) => l.boss === 'giant'), fly = (pitch, yaw, prep) => { const s = new Sim(L), by = new Set(), did = new Set(); prep?.(s.s.boss, s.s); s.s.body.pitch = pitch; s.s.body.yaw = yaw; for (let i = 0; i < 150; i++) { s.step({ dt: 1 / 60, fire: !i }); for (const e of s.events) { if (e.type === 'wind') did.add(e.k); if (e.type === 'hurt' && e.by) by.add(e.by); } s.events.length = 0; } return { by, did }; };
  assert.ok(fly(0.05, 0.3, (B) => { B.hits = 3; }).by.has('beam')); assert.ok(!fly(0.05, 0.3).did.has('beam'), 'the eyes wait until he is hurt');
  assert.ok(fly(-0.02, 0.25).did.has('stomp')); assert.ok(!fly(-0.02, 0.25, (B, s) => s.en.forEach((e) => { if (e.name.startsWith('knee')) e.dead = 1; })).did.has('stomp'), 'no knees, no stomp');
  let hit = 0; for (let y = -0.2; y <= 0.2; y += 0.02) for (const p of [0.05, 0.1, 0.15]) hit += fly(p, y).by.has('swat'); assert.ok(hit > 3, 'his arms never hit anything'); assert.ok(!fly(0.1, 0.08, (B) => { B.cut = { left: 1, right: 1 }; }).did.has('swat'), 'no arms, no swing');
  console.log('ok  the Colossus swings, stomps and burns, until you break the part that does it');
}
{ // the last level: one round, five phases, and every danger to the body is real
  const L = LEVELS[LEVELS.length - 1], s = new Sim(L), seen = []; assert.equal(L.rounds, 1, 'the last level gives one bullet');
  demos[LEVELS.length].forEach(([y, p], k) => { s.step({ dt: k ? 5 / 60 : 1 / 60, dyaw: y, dpitch: p, fire: !k }); for (const e of s.events) if (e.type === 'phase') seen.push(e.n); s.events.length = 0; }); assert.deepEqual(seen, [2, 3, 4, 5]); assert.ok(s.s.t > 14, 'the last level must be long');
  const at = (phase) => { const q = new Sim(L); q.step({ dt: 1 / 60, fire: true }); while (q.s.boss.phase < phase) { const e = q.s.en.find((x) => x.boss && !x.dead); e.hp = 1; q.s.b.p = [0, 14, 28]; q.kill(e, 'bullet', [0, 0, -1]); } for (let i = 0; i < 60 * 20 && !q.s.result; i++) { q.s.eb = []; q.s.b.p = [0, 14, 28]; q.s.b.mom = 1; q.step({ dt: 1 / 60 }); } return q.s.why; };
  assert.equal(at(3), 'ring', 'the ring must close'); assert.equal(at(5), 'last', 'the last round must arrive'); { // the drum kicks you off, and shut chambers cannot be broken
    const q = new Sim(L), by = new Set(); q.step({ dt: 1 / 60, fire: true }); for (let i = 0; i < 200; i++) { q.s.b.p = [0, 11.5, -27.4]; q.s.b.d = [0, 1, 0]; q.s.b.mom = 1; q.s.eb = []; q.step({ dt: 1 / 60 }); for (const e of q.events) if (e.by) by.add(e.by); q.events.length = 0; } assert.ok(by.has('kick'), 'the drum must kick');
    while (q.s.boss.phase < 2) q.kill(q.s.en.find((x) => x.boss && !x.dead), 'bullet', [0, 0, -1]); const c = q.s.en.filter((x) => x.boss && !x.dead), open = c.filter((e) => !q.immune(e)); assert.equal(open.length, 3); q.s.t += 1; assert.ok(open.every((e) => q.immune(e)), 'the chambers swap every second');
  }
  console.log('ok  the last level: one bullet, five phases');
}
{ // the bosses: every health bar runs from full to empty along the recorded win, and nothing hits a pillar
  LEVELS.forEach((L, i) => { if (!L.boss) return; const s = new Sim(L), [a, b] = health(s.s); assert.equal(a, b, L.name + ' starts full'); let last = a; demos[i + 1].forEach(([y, p], k) => { s.step({ dt: k ? 5 / 60 : 1 / 60, dyaw: y, dpitch: p, fire: !k }); const n = health(s.s)[0]; assert.ok(n <= last, L.name + ' healed'); last = n; }); assert.equal(last, 0); });
  const q = new Sim(LEVELS.find((l) => l.boss === 'snake')); for (let d = 0; d < 200; d += 0.4) for (const b of q.map.solids) assert.ok(!sphereBox(b, track(d), 0.6), 'the snake flies through a wall'); console.log('ok  four bosses, each beaten with one bullet');
}
{ // the rules may only use our own maths, or the server could disagree with a browser
  const src = readFileSync(new URL('../src/sim.js', import.meta.url), 'utf8'); for (const f of ['sim', 'boss', 'vec']) assert.ok(!/Math\.(sin|cos|tan|a?tan2?|asin|acos|hypot|pow|exp|log|random)/.test(readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8')), f); assert.match(src, /const \{ sqrt, abs, min, max, PI, ceil, floor \} = Math;/);
  for (let i = -4000; i < 4000; i++) { const x = i * 0.0731, y = i / 4000; for (const f of ['sin', 'cos']) assert.ok(Math.abs(M[f](x) - Math[f](x)) < 1e-14); for (const f of ['asin', 'acos']) assert.ok(Math.abs(M[f](y) - Math[f](y)) < 1e-14); assert.ok(Math.abs(M.atan2(x, y) - Math.atan2(x, y)) < 1e-14); }
  console.log('ok  our own maths matches the real thing and is the only maths the rules use');
}
{ // every level has its own song, and no two songs share a riff
  const all = [...LEVELS.map((l) => l.name), 'Endless']; for (const n of all) assert.ok(SONGS[n], 'no song for ' + n); assert.equal(Object.keys(SONGS).length, all.length + 1);
  for (const [n, s] of Object.entries(SONGS)) { const len = s.bass.split(' ').length; for (const k of ['fill', 'lead']) if (s[k]) assert.equal(s[k].split(' ').length, len, n + ' ' + k); for (const k of ['kick', 'hat', 'clap']) assert.equal(s[k].length, len, n + ' ' + k); }
  assert.equal(new Set(all.map((n) => SONGS[n].lead)).size, all.length); console.log('ok ', all.length, 'songs plus the menu theme, all different');
}
const run = (seed, forever) => { // random mouse mashing with uneven frame times
  const sim = new Sim(ENDLESS, { seed }); let r = seed; const rnd = () => ((r = (r * 48271) % 2147483647) / 2147483647), log = []; let alive = 0;
  for (let i = 0; i < 20000 && !sim.s.result; i++) {
    if (forever) { sim.s.rounds = 5; sim.s.eb.length = 0; sim.s.en.forEach((e) => { if (e.type === 'runner' && Math.hypot(e.p[0] - sim.s.body.p[0], e.p[2] - sim.s.body.p[2]) < 3 && !e.dead) sim.kill(e, 'blast', [0, 1, 0]); }); if (i % 90 === 0) { const e = sim.s.en.find((x) => !x.dead); if (e) sim.kill(e, 'blast', [0, 1, 0]); } }
    const e = { dt: 0.001 + rnd() * 0.04, dyaw: (rnd() - 0.5) * 0.6, dpitch: (rnd() - 0.5) * 0.3, fire: rnd() < 0.05 }; log.push(e); sim.step(e); sim.events.length = 0;
    const p = (sim.s.b || sim.s.body).p; assert.ok(p.every(Number.isFinite) && Math.abs(p[0]) < 21 && Math.abs(p[2]) < 21 && p[1] > -0.2 && p[1] < 12, 'escaped the room: ' + p);
    for (const q of sim.s.en) assert.ok(q.p.every(Number.isFinite) && Math.abs(q.p[0]) < 20.5 && Math.abs(q.p[2]) < 20.5, 'enemy escaped'); alive = Math.max(alive, sim.s.en.filter((x) => !x.dead).length);
  }
  return { s: sim.s, log, alive };
};
for (let k = 1; k <= 25; k++) { const a = run(k * 7919), b = new Sim(ENDLESS, { seed: k * 7919 }); for (const e of a.log) b.step(e); assert.deepEqual(b.s, a.s); }
console.log('ok  25 random endless runs replay exactly');
const long = [1, 2, 3].map((k) => run(k * 104729, true)); console.log('ok  long runs reach waves', long.map((x) => x.s.wave).join(', '), 'with at most', Math.max(...long.map((x) => x.alive)), 'enemies at once');
{ // the leaderboard: recordings survive packing, honest runs get exactly their score, everything else is refused
  const { pack, unpack, judge, rounder } = await import('../src/run.js'), { handle, cleanName } = await import('../server/scores.js'), { sqlite } = await import('../server/local.mjs');
  const play = (seed) => { const sim = new Sim(ENDLESS, { seed }), round = rounder(), log = []; let r = seed; const rnd = () => ((r = (r * 48271) % 2147483647) / 2147483647); while (!sim.s.result) { const e = round(rnd() * 0.03, (rnd() - 0.5) * 0.4, (rnd() - 0.5) * 0.2, rnd() < 0.05); sim.step(e); sim.events.length = 0; log.push(e); } return { seed, log, s: sim.s }; };
  const runs = []; for (let k = 1; runs.length < 8; k++) { const a = play(k * 6151); assert.deepEqual(unpack(pack(a.log)), a.log); if (a.s.score > 0) runs.push(a); }
  for (const a of runs) assert.deepEqual(judge(a.seed, unpack(pack(a.log))), { score: a.s.score, wave: a.s.wave, chain: a.s.best, perfects: a.s.perfects });
  runs.sort((a, b) => b.s.score - a.s.score); const db = sqlite(':memory:'), id = (n) => `00000000-0000-4000-8000-00000000000${n}`;
  const send = async (x, raw) => { const r = await handle(new Request('http://x/', { method: 'POST', body: raw ?? JSON.stringify({ name: 'Tester', player: id(1), rules: 'R', seed: x.seed, run: pack(x.log), ...x.more }) }), db, 'R'); return { status: r.status, ...(await r.json()) }; };
  const [hi, lo] = [runs[0], runs.at(-1)]; assert.ok(hi.s.score > lo.s.score);
  let a = await send(lo); assert.equal(a.status, 200); assert.equal(a.score, lo.s.score); assert.equal(a.rank, 1);
  a = await send({ ...hi, more: { player: id(2), name: '  <b>Zoé</b>  ' } }); assert.equal(a.rank, 1); assert.equal(a.top[0].name, 'bZoéb'); assert.ok(!JSON.stringify(a).includes(id(2)), 'player ids must stay secret');
  a = await send(hi); assert.equal(a.best, hi.s.score); a = await send(lo); assert.equal(a.best, hi.s.score, 'a worse run must not replace a better one'); assert.equal(a.top.length, 2);
  a = await send({ ...lo, more: { score: 999999 } }); assert.equal(a.score, lo.s.score, 'a typed-in score is ignored');
  for (const [more, status] of [[{ name: '!' }, 400], [{ player: 'me' }, 400], [{ seed: -1 }, 400], [{ rules: 'old' }, 409], [{ run: 'AAAA' }, 422], [{ run: '%%%' }, 422], [{ run: pack(hi.log.slice(0, 40)) }, 422], [{ run: pack([{ dt: 9, dyaw: 0, dpitch: 0 }]) }, 422]]) assert.equal((await send({ ...lo, more })).status, status, JSON.stringify(more).slice(0, 60));
  assert.equal((await send(lo, 'x'.repeat(1.3e6))).status, 413); assert.equal((await send(lo, '{')).status, 400); assert.equal((await send(lo, 'null')).status, 400); assert.equal(cleanName('A'.repeat(40)).length, 14);
  db.close(); console.log('ok  leaderboard replays honest runs exactly and refuses broken or invented ones');
}
