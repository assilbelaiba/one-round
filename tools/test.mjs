// npm test: proves every level can be won with one bullet, that replays are exact, and that endless mode survives abuse.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEVELS, ENDLESS } from '../src/levels.js';
import { Sim, CFG, ramp, sphereBox } from '../src/sim.js';
import { SONGS } from '../src/songs.js';
import { replay } from './solve.mjs';
import * as M from '../src/maths.js';
const demos = JSON.parse(readFileSync(new URL('../src/demos.json', import.meta.url)));
LEVELS.forEach((L, i) => {
  const s = replay(L, demos[i + 1]); assert.equal(s.result, 'won', `level ${i + 1} not won`); assert.equal(s.shots, 1);
  const sim = new Sim(L);
  for (const e of sim.s.en) { // nobody may start inside a wall or float above the floor
    if (e.type === 'drone') continue; assert.ok(Math.abs(sim.floorAt(...e.p) - e.p[1]) < 0.05, `level ${i + 1}: ${e.type} at ${e.p} has no floor`);
    for (const b of sim.map.solids) for (const y of [0.5, 1.2]) assert.ok(!sphereBox(b, [e.p[0], e.p[1] + y, e.p[2]], 0.25), `level ${i + 1}: ${e.type} at ${e.p} is inside a wall`);
  }
  for (const b of sim.map.solids) assert.ok(!sphereBox(b, [L.spawn[0], 1, L.spawn[2]], 0.36), `level ${i + 1}: spawn blocked`);
});
console.log('ok  all levels cleared with one round each, all positions valid');
{ // a hunter's bullet: from the side it hurts, head-on you break it
  const room = { size: [30, 9, 40], spawn: [0, 0, 18], rounds: 3, enemies: [{ type: 'gun', p: [12, 0, -18], passive: 1 }] };
  const meet = (front) => { const sim = new Sim(room); sim.step({ dt: 0.02, fire: true }); sim.s.b.mom = 0.5; sim.s.eb.push({ id: 99, p: front ? [0.3, 1.58, 15] : [-1.35, 1.58, 14.6], d: front ? [0, 0, 1] : [1, 0, 0], age: 0, sp: 13, you: 1 }); const seen = []; for (let i = 0; i < 12; i++) { sim.step({ dt: 1 / 60 }); seen.push(...sim.events.map((e) => e.type)); sim.events.length = 0; } return { seen, mom: sim.s.b?.mom }; };
  const front = meet(true), back = meet(false); assert.ok(front.seen.includes('parry') && front.mom > 0.55, 'head-on ' + JSON.stringify(front)); assert.ok(back.seen.includes('hurt') && back.mom < 0.4, 'from the side ' + JSON.stringify(back));
  const s = new Sim(LEVELS[8]); s.s.body.yaw = 0; for (let i = 0; i < 40; i++) s.step({ dt: 0.02 }); assert.ok(!s.s.eb.some((e) => e.you), 'hunters must ignore a body');
  LEVELS.forEach((L, i) => { assert.ok(L.enemies.some((e) => e.type === 'hunter'), 'level ' + (i + 1) + ' has no hunter'); if (i) { const a = ramp(LEVELS[i - 1].tier), b = ramp(L.tier); assert.ok(b.hunt > a.hunt && b.body > a.body && b.pace < a.pace); } });
  assert.ok(ramp(1).hunt < 0.8 * CFG.SPEED, 'you must always outrun their bullets'); console.log('ok  shooting gets harder from every level to the next');
  { const s = new Sim(ENDLESS, { seed: 5 }), d = JSON.stringify(s.diff); for (const w of [1, 5, 12, 30]) { s.s.wave = w; assert.equal(JSON.stringify(s.diff), d); } assert.equal(s.diff.body, 7.2); assert.equal(s.diff.hunt, 13); console.log('ok  endless bullets keep one speed at every wave'); }
  LEVELS.forEach((L, i) => { // the split: a hood never fires at the body, nobody else ever fires at the bullet
    const sim = new Sim(L), kind = {}; for (const e of sim.s.en) kind[e.id] = e.type; demos[i + 1].forEach(([y, p], k) => sim.step({ dt: k ? 5 / 60 : 1 / 60, dyaw: y, dpitch: p, fire: !k }));
    for (const e of sim.events) if (e.type === 'eshot') assert.equal(!!e.you, kind[e.id] === 'hunter', 'level ' + (i + 1) + ': wrong target for a ' + kind[e.id]);
  }); console.log('ok  hoods only shoot at you, everyone else only at your body');
  { // bullets outlive their shooter, even next to an explosion, and all break when the level is won
    const s = new Sim({ size: [30, 9, 40], spawn: [0, 0, 18], rounds: 3, barrels: [[6, 0, 0]], enemies: [{ type: 'gun', p: [-6, 0, -5], delay: 0.2 }, { type: 'gun', p: [-12, 0, -18], passive: 1 }] }); while (!s.s.eb.length) s.step({ dt: 1 / 60 });
    const id = s.s.eb[0].id; s.kill(s.s.en[0], 'bullet', [0, 0, 1]); s.boom(0); s.s.eb[0].p = [4, 1.5, 1]; for (let i = 0; i < 20; i++) s.step({ dt: 1 / 60 }); assert.ok(s.s.eb.some((e) => e.id === id), 'the bullet vanished with its shooter');
    s.kill(s.s.en[1], 'bullet', [0, 0, 1]); s.step({ dt: 1 / 60 }); assert.equal(s.s.result, 'won'); assert.equal(s.s.eb.length, 0); console.log('ok  bullets outlive their shooter and only clear on a win');
  }
  console.log('ok  incoming bullets: hurt from the side, broken head-on, never fired at a body');
}
{ // the perfect return: dead centre only, straight back at the shooter, and never a danger to you
  const room = { size: [30, 9, 40], spawn: [0, 0, 18], rounds: 1, enemies: [{ type: 'hunter', p: [0, 0, -12], delay: 99 }] };
  const meet = (off) => { const sim = new Sim(room), seen = []; sim.step({ dt: 0.02, fire: true }); const shooter = sim.s.en[0].id; sim.s.eb.push({ id: 99, p: [off, 1.58, 8], d: [0, 0, 1], age: 0, sp: 13, you: 1, from: shooter }); for (let i = 0; i < 400 && !sim.s.result; i++) { if (sim.s.perfects && sim.s.b) sim.endFlight('spent'); sim.step({ dt: 1 / 60 }); seen.push(...sim.events); sim.events.length = 0; } return { sim, seen, types: seen.map((e) => e.type) }; };
  const hit = meet(0.005); assert.ok(hit.types.includes('perfect')); const k = hit.seen.find((e) => e.type === 'kill'); assert.equal(k?.by, 'return', 'the returned bullet must reach him'); assert.equal(hit.sim.s.result, 'won', 'with no rounds left, the game must wait for a returned bullet');
  for (const off of [0.25, 0.4, -0.3]) { const t = meet(off).types; assert.ok(t.includes('parry') && !t.includes('perfect'), 'too generous at ' + off); }
  const s = new Sim({ ...room, enemies: [{ type: 'gun', p: [12, 0, -18], passive: 1 }] }); s.s.eb.push({ id: 9, p: [0, 1.2, 14], d: [0, 0, 1], age: 0, sp: 34, back: 1, from: -1 }); for (let i = 0; i < 60; i++) s.step({ dt: 1 / 60 }); assert.equal(s.s.result === 'lost', false, 'a returned bullet must not hurt your body');
  console.log('ok  a perfect hit sends the bullet back, a near miss only breaks it');
}
{ // the rules may only use our own maths, or the server could disagree with a browser
  const src = readFileSync(new URL('../src/sim.js', import.meta.url), 'utf8'); assert.ok(!/Math\.(sin|cos|tan|a?tan2?|asin|acos|hypot|pow|exp|log|random)/.test(src)); assert.match(src, /const \{ sqrt, abs, min, max, PI, ceil, floor \} = Math;/);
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
