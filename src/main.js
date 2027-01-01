// The conductor: reads the mouse, decides how fast time runs, steps the rules, then asks for picture and sound.
import { Sim, BALL, dirOf } from './sim.js';
import { health, warnings, LASTGUN, lastSpeed } from './boss.js';
import { LEVELS, ACTS, ENDLESS } from './levels.js';
import { View } from './view.js';
import { steady } from './mouse.js';
import { fingers, say } from './touch.js';
import { prepare } from './world.js';
import { Sound, play, music, setSong, nowPlaying, renderSong } from './audio.js';
import { crystallise, shatter } from './crystal.js';
import { rounder } from './run.js';
import * as Board from './board.js';
import DEMOS from './demos.json';

const $ = (id) => document.getElementById(id), body = document.body;
const WORDS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
const ONFOOT = { shot: 'You waited too long to fire.', melee: 'He got to you before you fired.', blast: 'You were standing too close.', rival: 'He does not wait for you. Fire sooner.', fuse: 'The spark was faster than you.', ring: 'The ring closed on you.', last: 'The last round found you.' };
const WHY = { shot: 'They shot the body you left behind.', melee: 'He reached the body you left behind.', blast: 'You blew up your own body.', empty: 'No rounds left.', rival: 'The other bullet hit the body you left behind.', fuse: 'The spark reached the body you left behind.', ring: 'The ring closed on the body you left behind.', last: 'The last round hit the body you left behind.' };

// --- Saved progress (falls back to memory when the browser blocks storage)
const DEMO = !!window.ONE_ROUND_DEMO; // the demo page opens every level and keeps its own progress
const KEY = DEMO ? 'one-round-demo' : 'one-round', save = { sens: 1, vol: 0.8, mus: 0.8, tips: true, seen: {}, gfx: 'auto', tier: null, inv: false, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, best: {}, last: 0, name: '', player: '', endless: { score: 0, wave: 0, chain: 0 } };
try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const k in save) if (typeof s[k] === typeof save[k] && s[k] !== null) save[k] = s[k]; } catch { /* nothing saved */ }
// older saves numbered the levels; names survive when levels are added
for (const [i, n] of ['Leave the barrel', 'Around', 'What you left behind', 'Office hours', 'Manners', 'Upstairs', 'Timing', 'Handle with care', 'Say it twice', 'They learn', 'Elsewhere', 'One round'].entries()) if (save.best[i + 1]) { save.best[n] ??= save.best[i + 1]; delete save.best[i + 1]; }
const best = (i) => save.best[LEVELS[i - 1]?.name], starsFor = (shots) => Math.max(1, 4 - shots); // 1 round = 3 stars, 2 = 2, 3 or more = 1
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } };
const isOpen = (i) => DEMO || ACTS.some((a) => a.at === i) || !!best(i) || !!best(i - 1); // the first level of every act is open, the rest one by one
const actOf = (i) => ACTS.findLastIndex((a) => a.at <= i), lastOf = (k) => (ACTS[k + 1]?.at || LEVELS.length + 1) - 1;
const nextUp = () => { // what Continue opens: the next uncleared level after the last one you cleared, or the first one left anywhere
  for (let k = 1; k <= LEVELS.length; k++) { const i = ((save.last + k - 1) % LEVELS.length) + 1; if (!best(i) && isOpen(i)) return i; } return 1;
};

let view;
try { view = new View($('gl')); } catch { $('err').hidden = false; $('err').textContent = 'This game needs WebGL, and your browser has it switched off.'; throw new Error('no webgl'); }
view.calm = save.calm; Sound.volume(save.vol); Sound.music(save.mus);

// --- Input
const mouse = { x: 0, y: 0, down: false, armed: true, fire: false, cx: 0, cy: 0, last: null, home: false }, held = new Set(); const hand = steady(); let locked = false, lockWait = 0, wKey = 'W';
let touch = matchMedia('(pointer:coarse)').matches; const byTouch = (v) => { touch = v; body.classList.toggle('touch', v); }; byTouch(touch); // a phone or tablet. A laptop with a touch screen changes over as soon as you use the other one
addEventListener('pointerdown', (e) => { const v = e.pointerType !== 'mouse'; if (v !== touch) byTouch(v); }, true);
navigator.keyboard?.getLayoutMap?.().then((m) => { wKey = (m.get('KeyW') || 'w').toUpperCase(); for (const e of document.querySelectorAll('[data-w]')) e.textContent = wKey; }).catch(() => {});
function lock(n = 0) { // hides the cursor and gives raw movement. The browser refuses for about a second after Esc, so ask again; until it agrees the plain cursor steers
  const el = $('gl'); clearTimeout(lockWait); if (touch || locked || !el.requestPointerLock) return;
  const again = () => { clearTimeout(lockWait); if (n < 6) lockWait = setTimeout(() => { if (G.state === 'play') lock(n + 1); }, 350); };
  try { el.requestPointerLock()?.catch?.(again); } catch { again(); }
}
document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === $('gl'); hand.reset(); body.classList.toggle('locked', locked); if (was && !locked && G.state === 'play' && !G.ended) pause(); });
addEventListener('mousemove', (e) => {
  let dx = 0, dy = 0;
  if (locked) { dx = e.movementX; dy = e.movementY; if (Math.abs(dx) > 400 || Math.abs(dy) > 400) return; [dx, dy] = hand.move(dx, dy, e.timeStamp); } // some browsers report jumps that never happened, see mouse.js
  else { if (mouse.last) { dx = e.clientX - mouse.last[0]; dy = e.clientY - mouse.last[1]; } mouse.last = [e.clientX, e.clientY]; mouse.cx = (e.clientX / innerWidth) * 2 - 1; mouse.cy = (e.clientY / innerHeight) * 2 - 1; if (Math.hypot(mouse.cx, mouse.cy) < 0.5) mouse.home = true; }
  mouse.x += dx; mouse.y += dy;
});
document.addEventListener('mouseleave', () => { mouse.last = null; mouse.cx = mouse.cy = 0; });
addEventListener('mousedown', (e) => { if (e.button !== 0) return; mouse.down = true; if (G.state === 'play') { if (G.ended === 'lost' && !$('fail').hidden) return retry(); if (!locked) lock(); mouse.fire = true; } });
addEventListener('mouseup', (e) => { if (e.button === 0) { mouse.down = false; mouse.armed = true; } });
addEventListener('contextmenu', (e) => { if (G.state === 'play') e.preventDefault(); });
addEventListener('keydown', (e) => {
  if (e.target.matches?.('input,select')) return; const k = e.key.toLowerCase();
  if (G.state === 'play') {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!e.repeat) { if (k === 'r') return retry(); if (k === 'escape' || k === 'p') return pause(); if (e.code === 'Space') { if (G.ended === 'lost' && !$('fail').hidden) return retry(); mouse.fire = true; } }
    held.add(e.code);
  } else if (!e.repeat) {
    if (G.state === 'pause' && (k === 'escape' || k === 'p')) { if (!$('settings').hidden) back(); else resume(); }
    else if (G.state === 'result' && k === 'r') retry(); else if (G.state === 'title' && k === 'escape') back();
  }
});
addEventListener('keyup', (e) => held.delete(e.code)); addEventListener('blur', () => { held.clear(); mouse.down = false; if (G.state === 'play' && !G.ended) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play' && !G.ended) pause(); });
const on = (...c) => c.some((x) => held.has(x));
fingers({
  playing: () => G.state === 'play',
  press(id) { // says whether this finger may also steer
    if (G.ended === 'lost' && !$('fail').hidden) { if (G.endT > 0.9) retry(); return false; } // a finger is often still tapping when you die: wait a moment before it counts
    if (id === 't-pause') { pause(); return false; } if (id === 't-fire' && !G.sim.s.b) mouse.fire = true; return true;
  },
  move(dx, dy) { mouse.x += dx; mouse.y += dy; },
  hold(fire, wait) { if (!fire) mouse.armed = true; mouse.down = fire; if (wait && !G.sim?.s.b) held.add('KeyW'); else held.delete('KeyW'); },
});
let filled = false; function fill() { // Android can hide the browser's own bars and turn the game sideways. An iPhone does not allow it, and an iPad leaves full screen when you drag down
  const el = document.documentElement; if (filled || !touch || !/Android/.test(navigator.userAgent) || !el.requestFullscreen) return; filled = true;
  el.requestFullscreen({ navigationUI: 'hidden' }).then(() => screen.orientation?.lock?.('landscape')).catch(() => { /* not allowed inside some apps: the game works in any shape */ });
}

// --- Game state
const G = { state: 'title', i: 1, sim: null, log: [], film: null, scale: 0.05, act: 0, phase: null, pt: 0, stop: 0, kslow: 0, ended: null, endT: 0, sinceLoad: 0, still: 0, alarm: 0 };
const level = () => (G.i === 0 ? ENDLESS : LEVELS[G.i - 1]);
const show = (id) => { for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id; if (id) $(id).querySelector('button.big,button:not(:disabled)')?.focus({ preventScroll: true }); };

function start(i) {
  fill();
  $('full')?.remove(); // the full screen message is only for the first look at the menu
  Sound.start(); setSong(i ? LEVELS[i - 1].name : 'Endless'); G.i = i; const L = level(); G.seed = i === 0 ? (Math.random() * 1e9) | 0 : 7; G.sim = new Sim(L, { seed: G.seed }); G.log = []; G.film = null; hudKey = ''; G.round = rounder(); G.endAt = 0;
  Object.assign(G, { state: 'play', phase: null, pt: 0, stop: 0, kslow: 0, still: 0, alarm: 0, ended: null, endT: 0, act: 0, scale: 0.05, sinceLoad: 0 });
  view.load(G.sim, 'L' + i); body.classList.remove('night'); show(null); $('fail').hidden = true; $('hud').hidden = false; body.classList.add('playing'); mouse.x = mouse.y = 0; mouse.fire = false; mouse.last = null; mouse.home = false; mouse.armed = !mouse.down;
  Tips.reset([L.hint, ...(L.tips || []), ...(BOSS_TIPS[L.boss] || []), ...(i === 1 ? ['Click fires you. From then on, you are the bullet.'] : []), ...GENERAL]); if (!G.again) wipe();
  const t = $('intro'); t.replaceChildren(...(L.boss ? [Object.assign(document.createElement('i'), { textContent: 'Boss' })] : []), Object.assign(document.createElement('b'), { textContent: L.name }), Object.assign(document.createElement('span'), { textContent: L.line })); if (!G.again) { t.classList.add('on'); clearTimeout(G.tI); G.tI = setTimeout(() => t.classList.remove('on'), 2600); } G.again = false;
  $('word').className = ''; hud(); lock();
}
function retry() { G.again = true; start(G.i); }
function pause() { if (G.state !== 'play') return; G.state = 'pause'; body.classList.remove('playing'); if (locked) document.exitPointerLock(); Sound.quiet(); $('keys').textContent = keys('Hold left click or {W} for full speed. R restarts.'); $('intro').classList.remove('on'); show('pause'); }
function resume() { G.state = 'play'; show(null); body.classList.add('playing'); mouse.x = mouse.y = 0; mouse.last = null; mouse.home = false; mouse.fire = false; mouse.armed = !mouse.down; lock(); }
function title() { G.state = 'title'; body.classList.remove('night'); setSong('menu'); Sound.frame(1, false, false); body.classList.remove('playing'); $('hud').hidden = true; $('fail').hidden = true; $('intro').classList.remove('on'); label('play', LEVELS.some((_, i) => best(i + 1)) && !LEVELS.every((_, i) => best(i + 1)) ? 'Continue' : 'Play'); $('total').textContent = `${LEVELS.reduce((a, _, i) => a + (best(i + 1) ? starsFor(best(i + 1).shots) : 0), 0)} of ${LEVELS.length * 3}`; show('title'); demo(); }
const wipe = () => { const w = $('wipe'); w.className = ''; void w.offsetWidth; w.className = 'go'; };
let wordAt = 0;
function word(t, red) { // printed twice, each copy showing one half, so the word can be cut in two
  const w = $('word'); w.replaceChildren(...[0, 1].map(() => Object.assign(document.createElement('span'), { textContent: t }))); w.style.fontSize = `min(${Math.min(27, 104 / String(t).length).toFixed(1)}vw, 46vh)`; w.className = ''; void w.offsetWidth; w.className = red === 'perfect' ? 'perfect' : 'go' + (red ? ' red' : ''); wordAt = performance.now(); }

function finish() { // the level is over and won, or an endless run ended
  const s = G.sim.s, endless = G.i === 0; G.state = 'result'; body.classList.remove('playing'); $('hud').hidden = true; $('fail').hidden = true; $('word').className = ''; if (locked) document.exitPointerLock(); Sound.frame(1, false, false);
  const rows = []; let head, line;
  if (endless) {
    const b = save.endless, rec = s.score > b.score; head = rec ? 'New best' : 'Over'; line = (G.onFoot && ONFOOT[s.why]) || WHY[s.why]; b.score = Math.max(b.score, s.score); b.wave = Math.max(b.wave, s.wave); b.chain = Math.max(b.chain, s.best);
    rows.push(['Score', s.score.toLocaleString('en')], ['Best score', b.score.toLocaleString('en')], ['Wave', s.wave], ['Longest flight', s.best + (s.best === 1 ? ' kill' : ' kills')]); if (s.heads) rows.push(['Headshots', s.heads]); if (s.perfects) rows.push(['Perfect returns', s.perfects]);
  } else {
    const id = LEVELS[G.i - 1].name, o = save.best[id] || { shots: 99, t: 999 }, one = s.shots === 1; save.best[id] = { shots: Math.min(o.shots, s.shots), t: Math.min(o.t, +s.wonAt.toFixed(2)) }; save.last = G.i;
    head = one ? 'One round' : 'Clear'; line = one ? (LEVELS[G.i - 1].boss ? 'One shot. One boss down.' : 'One shot. Everyone down.') : s.shots === 2 ? 'Two rounds, two stars. One round earns the third.' : `${s.shots} rounds, one star. Use fewer rounds for more stars.`;
    rows.push(['Rounds used', s.shots], ['World time', s.wonAt.toFixed(2) + ' s'], ['Best time', save.best[id].t.toFixed(2) + ' s']);
    if (s.heads) rows.push(['Headshots', s.heads]); if (s.perfects) rows.push(['Perfect returns', s.perfects]);
    if (G.i === LEVELS.length) line = 'That was the last room. ' + line; else if (G.i === lastOf(actOf(G.i))) line += ` Next act: ${ACTS[actOf(G.i) + 1].name}.`;
  }
  $('stars').hidden = endless; if (!endless) { const n = starsFor(s.shots); $('stars').setAttribute('aria-label', `${n} of 3 stars`); $('stars').replaceChildren(...[0, 1, 2].map((k) => { const e = document.createElement('i'); e.className = k < n ? 'on' : ''; e.style.setProperty('--d', 0.25 + k * 0.28 + 's'); if (k < n) setTimeout(() => { if (G.state === 'result') play('star', { n: k }); }, 330 + k * 280); return e; })); }
  store(); $('r-title').textContent = head; $('r-line').textContent = line; $('r-stats').replaceChildren(...rows.map(([a, b]) => { const d = document.createElement('div'); d.append(Object.assign(document.createElement('dt'), { textContent: a }), Object.assign(document.createElement('dd'), { textContent: b })); return d; }));
  label('next', endless ? 'Again' : G.i === LEVELS.length ? 'Endless' : 'Next'); $('again').hidden = endless; postForm(endless && s.score > 0); show('result');
  G.film = new Film(level(), G.seed, G.log, 'L' + G.i, endless ? 1.4 : 0.9); G.film.loud = G.film.words = true;
}

// --- Leaderboard: after an endless run you can send the recording. The server plays it again to get the score.
function postForm(on) { const f = $('post'); f.hidden = !on || !Board.online; $('p-msg').textContent = ''; $('p-msg').className = ''; $('p-see').hidden = true; $('p-name').value = save.name; $('p-name').disabled = $('p-send').disabled = false; }
$('post').onsubmit = async (e) => {
  e.preventDefault(); const name = $('p-name').value.trim(), msg = $('p-msg'); if (name.length < 2) { msg.className = 'bad'; msg.textContent = 'Pick a name with 2 to 14 letters or numbers.'; return $('p-name').focus(); }
  save.name = name; save.player ||= Board.newPlayer(); store(); $('p-name').disabled = $('p-send').disabled = true; msg.className = ''; msg.textContent = 'The server is replaying your run…'; const run = G.log;
  try { const r = await Board.post({ name, player: save.player, seed: G.seed, log: G.log.slice(0, G.endAt) }); if (G.log !== run) return; msg.textContent = r.score < r.best ? `Your best is still ${r.best.toLocaleString('en')}, at number ${r.rank}.` : `You are number ${r.rank}.`; $('p-see').hidden = false; }
  catch (err) { if (G.log !== run) return; msg.className = 'bad'; msg.textContent = err.message; $('p-name').disabled = $('p-send').disabled = false; }
};
async function board() {
  show('board'); const list = $('top'), msg = $('b-msg'); list.replaceChildren(); msg.textContent = 'Loading…';
  try { const { top } = await Board.top(); list.replaceChildren(...Board.rows(top, { name: save.name, score: save.endless.score })); msg.textContent = top.length ? '' : 'Nobody is on the board yet. Play endless and be the first.'; } catch (err) { msg.textContent = err.message; }
}

// --- Film: runs a recorded flight again at normal speed. Same rules + same inputs = same result.
class Film {
  constructor(L, seed, log, key, speed) { Object.assign(this, { L, seed, log, key, speed }); this.reset(); }
  reset() { this.sim = new Sim(this.L, { seed: this.seed }); this.i = 0; this.owed = 0; this.wait = 0; this.slow = 0; view.load(this.sim, this.key); }
  frame(real) {
    music(real, 1, Math.min(1, (this.sim.s.b?.kills || 0) / 6 + 0.15));
    this.slow = Math.max(0, this.slow - real); let used = 0; const rate = this.slow > 0 ? 0.22 : this.speed; this.owed += real * rate;
    while (this.i < this.log.length && this.owed > 0) { const e = this.log[this.i++]; this.sim.step(e); this.owed -= e.dt; used += e.dt; }
    for (const ev of this.sim.events) { if (ev.type === 'perfect' && this.words) { word('Perfect', 'perfect'); this.slow = 0.12; } view.handle(ev, this.sim); if (this.loud && ev.type !== 'ceiling' && ev.type !== 'won' && ev.type !== 'lost' && ev.type !== 'eshot') play(ev.type, ev); if (ev.type === 'kill' && ev.by === 'bullet') this.slow = 0.09; if (ev.type === 'kill' && this.words && !($('word').className === 'perfect' && performance.now() - wordAt < 900)) word(ev.head ? 'Headshot' : this.key === 'L0' ? ev.chain : WORDS[this.sim.s.kills - 1]); } this.sim.events.length = 0;
    if (this.i >= this.log.length) { this.wait += real; used = real * 0.25; this.owed = 0; if (this.wait > 1.3) { if (this.next) return this.next(); this.loud = false; this.reset(); } }
    view.update(this.sim, used, real, { film: true, fast: 0.35, slow: 0.1, phase: this.sim.s.b || this.i < this.log.length ? null : 'impact' });
  }
}
let demoAt = 0;
function demo() {
  const ks = [3, 18, 9, 7, 22, 8, 15, 26, 4, 19, 5, 30, 12, 21, 10, 23, 13, 27].filter((k) => DEMOS[k]); if (!ks.length) { G.film = new Film(LEVELS[0], 7, [], 'L1', 0.5); return; }
  const k = ks[demoAt++ % ks.length], log = [];
  DEMOS[k].forEach(([y, p], i) => { const n = i ? 5 : 1; for (let j = 0; j < n; j++) log.push({ dt: 1 / 60, dyaw: j ? 0 : y, dpitch: j ? 0 : p, fire: !i }); });
  G.film = new Film(LEVELS[k - 1], 7, log, 'L' + k, 0.5); G.film.next = demo;
}

// --- Playing
function playFrame(real, forced) { // forced: inputs from a test bot instead of the mouse
  const sim = G.sim, s = sim.s, look = 0.0021 * save.sens; let dyaw = -mouse.x * look, dpitch = -mouse.y * look * (save.inv ? -1 : 1); mouse.x = mouse.y = 0;
  if (!touch && !locked && mouse.home) { const push = (v) => Math.sign(v) * Math.max(0, Math.abs(v) - 0.55) ** 1.4 * 7; dyaw -= push(mouse.cx) * real; dpitch -= push(mouse.cy) * real * 0.7 * (save.inv ? -1 : 1); } // no pointer lock: the screen edges keep turning (once the cursor has left the menu button and visited the middle)
  const speed = Math.hypot(dyaw, dpitch) / Math.max(real, 0.004); G.act = Math.max(G.act * Math.exp(-7 * real), Math.min(1, speed / 1.6));
  const flying = s.mode === 'fly', wait = on('KeyW', 'ArrowUp'), hold = on('KeyW', 'ArrowUp') || (mouse.down && mouse.armed); let want, fire = false;
  if (G.ended) want = G.ended === 'won' ? (G.endT < 0.9 ? 0.06 : 0.3) : 0.12;
  else if (flying) { // TIME: crawls while you hold still, runs while you steer or while the bullet is still turning to where you look
    const T = dirOf(s.b.yaw, s.b.pitch), off = Math.acos(Math.min(1, T[0] * s.b.d[0] + T[1] * s.b.d[1] + T[2] * s.b.d[2]));
    want = hold ? 1 : 0.085 + 0.5 * Math.max(G.act, Math.min(1, off / 0.35)); if (s.b.dist < 3) want = Math.max(want, 0.45);
  } else want = wait || s.rounds <= 0 ? 1 : 0.015 + 0.08 * G.act;
  if (mouse.fire && !flying && !G.phase && !G.ended) { if (s.rounds > 0) { fire = true; mouse.armed = !mouse.down; } } mouse.fire = false;
  G.scale += (want - G.scale) * (1 - Math.exp(-(want > G.scale ? 16 : 11) * real)); G.stop = Math.max(0, G.stop - real);
  G.kslow = Math.max(0, G.kslow - real); const scale = G.stop > 0 ? 0.02 : G.scale * (G.kslow > 0 ? 1 - 0.6 * (G.kslow / 0.3) : 1); let dt = real * scale, fxdt = dt;
  if (G.phase) { // the bullet is spent: hold on the impact, then fall back into the body
    G.pt += real; dt = 0; fxdt = real * 0.4; const len = G.phase === 'impact' ? 0.3 : 0.4;
    if (G.pt >= len && !G.ended) { G.pt = 0; G.phase = G.phase === 'impact' ? 'return' : null; if (!G.phase) G.scale = 0.02; }
  } else { const e = forced || G.round(dt, dyaw, dpitch, fire); if (forced) fxdt = dt = forced.dt; sim.step(e); G.log.push(e); if (s.result && !G.endAt) G.endAt = G.log.length; }
  // the beat never stops: full tempo while you aim, dragged down with time while you fly
  music(real, s.b && !G.ended ? 0.45 + 0.55 * Math.min(1, scale) : 1, Math.min(1, (s.b?.kills || 0) / 6 + (flying && hold ? 0.3 : 0)));
  for (const ev of sim.events) event(ev); sim.events.length = 0;
  if (G.ended) { G.endT += real; if (G.ended === 'won' && G.endT > 2.1) return finish(); if (G.ended === 'lost' && G.endT > (s.why === 'empty' ? 0.55 : 0.45) && $('fail').hidden) { if (G.i === 0) { if (G.endT > 1.3) return finish(); } else { $('f-title').textContent = s.why === 'empty' ? 'Empty' : 'Dead'; $('f-why').textContent = (G.onFoot && ONFOOT[s.why]) || WHY[s.why]; $('fail').classList.toggle('empty', s.why === 'empty'); $('fail').hidden = false; } } }
  const fast = Math.max(0, Math.min(1, (G.scale - 0.1) / 0.9)); Sound.frame(s.b ? scale : 1, !!s.b, !!s.b && !G.ended); Tips.live(real, scale, hold);
  view.update(sim, fxdt, real, { fast, slow: s.b && !G.ended ? 1 - Math.min(1, scale * 1.6) : 0, phase: G.phase, phaseT: G.phase === 'return' ? Math.min(1, G.pt / 0.4) : 0, win: G.ended === 'won' && view.killAt ? { p: view.killAt, t: G.endT } : null }); hud(); if (touch) thumbs(!!s.b);
}
function event(ev) {
  view.handle(ev, G.sim); const s = G.sim.s; if (ev.type !== 'ceiling') play(ev.type, ev);
  if (ev.type === 'kill') { G.stop = Math.max(G.stop, 0.085 + Math.min(0.05, ev.chain * 0.008)); G.kslow = 0.3; pop(); if (performance.now() - (G.title || 0) < 900 || ($('word').className === 'perfect' && performance.now() - wordAt < 900)) { /* let PERFECT, or the name of a phase, finish */ } else if (ev.head && (G.i === 0 || ev.left)) { G.stop = Math.max(G.stop, 0.14); G.kslow = 0.45; pop(true); word('Headshot', true); } else if (G.i === 0) word(ev.chain > 12 ? ev.chain : WORDS[ev.chain - 1], ev.chain >= 5); else if (ev.left) word(WORDS[s.kills - 1] || s.kills); }
  if (ev.type === 'phase') { G.stop = 0.2; G.kslow = 0.9; G.title = performance.now(); word(ev.name, true); $('b-name').dataset.n = ev.n; }
  if (ev.type === 'perfect') { G.stop = 0.17; G.kslow = 0.6; pop(true); word('Perfect', 'perfect'); }
  if (ev.type === 'fire') { $('intro').classList.remove('on'); if (level().dark) play('lights'); }
  if (ev.type === 'crack' || ev.type === 'hat' || ev.type === 'blocked') G.stop = 0.07; if (ev.type === 'parry') { G.stop = 0.07; pop(); } if (ev.type === 'hurt') { G.stop = 0.09; bite = { t: performance.now(), loss: ev.loss }; }
  Tips.event(ev, s);
  if (ev.type === 'wave' && ev.wave > 1) word('Wave ' + ev.wave, true);
  if (ev.type === 'spent' && !G.ended) { G.phase = 'impact'; G.pt = 0; }
  if (ev.type === 'won') { G.ended = 'won'; G.endT = 0; word(s.shots === 1 ? 'One round' : 'Clear', s.shots === 1); $('word').className = 'end'; }
  if (ev.type === 'lost') { $('intro').classList.remove('on'); G.onFoot = s.mode === 'body'; G.ended = 'lost'; G.endT = 0; if (ev.why === 'empty') G.phase = 'impact'; Tips.hide(); }
}

let flew = null; function thumbs(fly) { if (fly === flew) return; flew = fly; label('t-fire', fly ? 'Speed' : 'Fire'); $('t-wait').hidden = fly; if (fly) held.delete('KeyW'); } // the same button fires and then flies you faster

// --- Heads-up display
const over = $('over'), g2 = over.getContext('2d'); let hudKey = '', popT = 0, greenT = -9999, bite = { t: -9999, loss: 0 }; const pop = (green) => { popT = performance.now(); if (green) greenT = popT; };
function hud() {
  const s = G.sim.s, key = [G.i, G.ended, !!s.b, s.shots, s.rounds, s.en.length, s.kills, s.score, s.wave, s.en.reduce((a, e) => a + (e.dead ? 0 : e.hp), 0)].join(); if (key === hudKey && G.sinceLoad > 0.1) return; hudKey = key;
  const max = Math.max(level().rounds, s.rounds), pip = (n, m) => Array.from({ length: m }, (_, i) => { const e = document.createElement('i'); if (i >= n) e.className = 'x'; return e; });
  $('rounds').replaceChildren(...pip(s.rounds, max));
  $('pips').hidden = G.i === 0; if (G.i === 0) { $('ticks').replaceChildren(); $('score').replaceChildren(s.score.toLocaleString('en'), Object.assign(document.createElement('small'), { textContent: 'Wave ' + s.wave })); }
  else { const now = starsFor(Math.max(1, s.shots + (s.b || G.ended ? 0 : 1))); $('pips').replaceChildren(...[0, 1, 2].map((k) => { const e = document.createElement('i'); if (k < now) e.className = 'on'; return e; })); const live = s.en.filter((e) => !e.dead).length; $('ticks').replaceChildren(...(s.boss ? [] : pip(live, s.en.length))); $('score').textContent = ''; }
  $('boss').hidden = !s.boss; if (s.boss) { const [n, of] = health(s); $('b-name').textContent = level().name + (s.boss.phase ? ' ' + s.boss.phase + '/5' : ''); $('b-bar').style.setProperty('--n', of); $('b-bar').firstChild.style.width = (100 * n) / of + '%'; }
}
function darkSide() { // are you looking at the black half of the mirror level? Then the sights turn white
  if (!level().mirror) return false; const c = view.cam.position, m = view.cam.matrixWorld.elements, d = [-m[8], -m[9], -m[10]], o = [c.x, c.y, c.z]; return c.x + d[0] * G.sim.ray(o, d, 60) < 0;
}
function overlay() {
  body.classList.toggle('night', !!view.night);
  const dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight; g2.setTransform(dpr, 0, 0, dpr, 0, 0); g2.clearRect(0, 0, W, H); if (G.state !== 'play' || G.ended) return;
  const s = G.sim.s, b = s.b, cx = W / 2, cy = H / 2, night = view.night || darkSide(), ink = night ? '#f3f4f5' : '#0c0c0e', red = '#f41d0c', green = '#00a63e'; g2.lineCap = 'butt';
  const at = (p) => { const q = view.project(p); return { x: cx + q.x * cx, y: cy - q.y * cy, back: q.back }; };
  // where everyone is: a small mark over their head, or an arrow on a circle when they are out of view
  const marks = []; for (const e of s.en) { if (e.dead) continue; const no = G.sim.immune(e); if (no === 'part') continue; if (level().fog && s.b && Math.hypot(e.p[0] - s.b.p[0], e.p[1] - s.b.p[1], e.p[2] - s.b.p[2]) > 22) continue; if (view.night && !(e.seen > 0.12)) continue; marks.push([[e.p[0], e.p[1] + (BALL[e.type] !== undefined ? 0.9 : e.type === 'shard' ? 1.25 : e.type === 'warden' ? 2.4 : 2.05), e.p[2]], red, no === 'ward']); }
  s.sw.forEach((v, i) => { if (!v) { const p = level().switches[i].p; marks.push([[p[0], p[1] + 1.2, p[2]], ink]); } }); // black: something to open, not someone to kill
  for (const [p, color, safe] of marks) {
    const q = at(p), off = q.back || q.x < 20 || q.x > W - 20 || q.y < 20 || q.y > H - 20; g2.fillStyle = g2.strokeStyle = color;
    if (!off) { g2.globalAlpha = 0.75; if (safe) { g2.lineWidth = 2.5; g2.beginPath(); g2.arc(q.x, q.y - 3, 5, 0, 7); g2.stroke(); } else { g2.beginPath(); g2.moveTo(q.x - 4, q.y - 5); g2.lineTo(q.x + 4, q.y - 5); g2.lineTo(q.x, q.y + 1); g2.fill(); } }
    else if (safe) { /* protected: no arrow, there is nothing to do there yet */ }
    else if (!G.phase) { let a = Math.atan2(q.y - cy, q.x - cx); if (q.back) a += Math.PI; const R = Math.min(W, H) * 0.2; g2.globalAlpha = 0.85; g2.save(); g2.translate(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g2.rotate(a); g2.beginPath(); g2.moveTo(11, 0); g2.lineTo(-2, 6); g2.lineTo(-2, -6); g2.fill(); g2.restore(); }
  }
  g2.globalAlpha = 1; if (G.phase) return;
  const ms = performance.now(), ring = (r, a0, a1, w, c) => { g2.strokeStyle = c; g2.lineWidth = w; g2.beginPath(); g2.arc(cx, cy, r, a0, a1); g2.stroke(); }, line = (c, w, ...p) => { g2.strokeStyle = c; g2.lineWidth = w; g2.beginPath(); p.forEach(([x, y], i) => (i ? g2.lineTo(x, y) : g2.moveTo(x, y))); g2.stroke(); };
  const bump = Math.max(0, 1 - (ms - popT) / 260), bp = s.body.p, chest = [bp[0], bp[1] + 1.1, bp[2]];
  const hit = b && G.sim.impact(b.p, b.d, 11); // what this heading runs into
  g2.fillStyle = ink; g2.beginPath(); g2.arc(cx, cy, 2.8, 0, 7); g2.fill(); g2.strokeStyle = night ? 'rgba(12,12,14,.85)' : 'rgba(255,255,255,.85)'; g2.lineWidth = 1.2; g2.stroke();
  if (!b) for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + Math.PI / 4; line(ink, 2.5, [cx + Math.cos(a) * 9, cy + Math.sin(a) * 9], [cx + Math.cos(a) * 16, cy + Math.sin(a) * 16]); }
  else {
    const low = b.mom < 0.28, m = Math.max(0, b.mom), blink = low && (ms / 120) % 2 < 1, R = 28 + bump * 9; ring(R, 0, 7, 6, night ? 'rgba(255,255,255,.2)' : 'rgba(12,12,14,.13)'); ring(R, -Math.PI / 2, -Math.PI / 2 + m * Math.PI * 2, 6 + bump * 5, ms - greenT < 700 ? green : bump > 0.35 || low ? (low && !blink ? '#ff7a6d' : red) : ink);
    const ago = (ms - bite.t) / 1000; // the piece a hit just took: it stays red for a moment, then falls away
    if (ago < 1) { const a0 = -Math.PI / 2 + m * Math.PI * 2; g2.globalAlpha = 1 - ago * ago; ring(R + ago * 10, a0, a0 + Math.min(1 - m, bite.loss) * Math.PI * 2, 10, red); g2.font = '900 20px Archivo, Arial, sans-serif'; g2.fillStyle = red; g2.textAlign = 'right'; g2.textBaseline = 'middle'; g2.fillText('−' + Math.round(bite.loss * 100) + '%', cx - R - 14, cy + 1 + ago * 12); g2.globalAlpha = 1; }
    if (b.kills > 1) { g2.font = `900 ${20 + bump * 12}px Archivo, Arial, sans-serif`; g2.fillStyle = red; g2.textAlign = 'left'; g2.textBaseline = 'middle'; g2.fillText('×' + b.kills, cx + R + 12, cy + 1); }
    // where this heading ends: an arrow means you will skip off the wall, a cross means you will break on it. Always inside the circle, and the circle never moves: there is one aim, and it is you
    if (hit && hit.t > 0.3) { { const q = { x: cx, y: cy }, z = Math.min(18, 9 + 28 / (hit.t + 1.5)); g2.lineCap = 'round'; for (const [c, w] of [[night ? 'rgba(12,12,14,.9)' : 'rgba(255,255,255,.9)', 8], [hit.steep ? red : ink, 4.5]]) { if (hit.steep) { line(c, w, [q.x - z, q.y - z], [q.x + z, q.y + z]); line(c, w, [q.x - z, q.y + z], [q.x + z, q.y - z]); } else line(c, w, [q.x - z, q.y - z * 0.6], [q.x, q.y + z * 0.45], [q.x + z, q.y - z * 0.6]); } g2.lineCap = 'butt'; } }
  }
  // every bullet that is a threat gets a red ! at the place it is coming from
  let soon = 99, loud = false;
  for (const e of s.eb) {
    if (e.back) continue; const to = e.you ? b?.p : chest; if (!to) continue; const r = [to[0] - e.p[0], to[1] - e.p[1], to[2] - e.p[2]], l = Math.hypot(...r) || 1, k = (r[0] * e.d[0] + r[1] * e.d[1] + r[2] * e.d[2]) / l; if (k < (e.you ? 0.3 : 0.985)) continue;
    const t = l / e.sp; if (!e.you) soon = Math.min(soon, t); if (e.you) loud = true;
    let q = at(e.p); const mrg = 46; if (q.back || q.x < mrg || q.x > W - mrg || q.y < mrg || q.y > H - mrg) { let a = Math.atan2(q.y - cy, q.x - cx); if (q.back) a += Math.PI; const R = Math.min(W, H) * 0.34; q = { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R, a }; } else {
      let aim = q;
      if (b && e.you && l < 26) { // the sight on an incoming bullet: put your dot exactly inside. It turns green when a hit now would be perfect
        const c = view.cam.position; aim = at([c.x - (r[0] / l) * 90, c.y - (r[1] / l) * 90, c.z - (r[2] / l) * 90]); // the camera floats above you, so this marks the direction to aim in, not the bullet itself
        const on = G.sim.exact(b, { p: [b.p[0] - (r[0] / l) * Math.min(l, 0.5), b.p[1] - (r[1] / l) * Math.min(l, 0.5), b.p[2] - (r[2] / l) * Math.min(l, 0.5)], d: e.d }), z = 9 + Math.min(16, l * 0.7); g2.strokeStyle = on ? green : red; g2.lineWidth = on ? 5 : 3; for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + 0.35; g2.beginPath(); g2.arc(aim.x, aim.y, on ? 13 : z, a, a + 0.87); g2.stroke(); }
      }
      if (b && e.you && Math.hypot(aim.x - cx, aim.y - cy) < 80) continue; // you are facing it: the sight says enough, and the ! would cover it
      q.y -= 30 + (e.you ? 12 : 0);
    }
    bang(q, (e.you ? 1.25 : 0.95) * (1 + 0.16 * Math.sin(ms / 55)) * (1 + Math.max(0, 0.7 - t) * 0.6));
  }
  if (b && s.boss && !s.result) for (const w of warnings(s)) if (w.on <= 1 && Math.hypot(w.p[0] - b.p[0], w.p[2] - b.p[2]) < (w.k === 'beam' ? 60 : 16)) { // the boss winds up: a ! on the arm, the foot or the eyes
    let q = at(w.p); if (q.back || q.x < 46 || q.x > W - 46 || q.y < 46 || q.y > H - 46) { let a = Math.atan2(q.y - cy, q.x - cx); if (q.back) a += Math.PI; const R = Math.min(W, H) * 0.34; q = { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R, a }; } bang(q, 1.1 + 0.5 * w.on);
  }
  if (b) for (const e of s.en) if ((e.type === 'runner' || e.type === 'shard' || e.type === 'bomber') && !e.dead) { const l = Math.hypot(e.p[0] - bp[0], e.p[2] - bp[2]); if (l < 7) soon = Math.min(soon, l / 3.1); }
  if (b) s.fuse.forEach((v, i) => { if (v >= 0) soon = Math.min(soon, (G.sim.map.fuses[i].len - v) / G.sim.sparkSpeed(i)); }); // the spark counts down too
  if (b) s.fuse.forEach((v, i) => { // and gets a ! that grows as it nears your body
    if (v < 0) return; const left = (G.sim.map.fuses[i].len - v) / G.sim.sparkSpeed(i); let q = at(G.sim.sparkAt(i)); if (q.back || q.x < 46 || q.x > W - 46 || q.y < 46 || q.y > H - 46) { let a = Math.atan2(q.y - cy, q.x - cx); if (q.back) a += Math.PI; const R = Math.min(W, H) * 0.34; q = { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R, a }; } else q.y -= 26; bang(q, 0.75 + 0.75 * Math.max(0, 1 - left / 3.5));
  });
  if (b && s.boss?.phase === 3) soon = Math.min(soon, (s.boss.r - 1.3) / LASTGUN.close); // the ring closing on your body
  if (b && s.boss?.phase === 5) { const e = s.en.find((q) => q.type === 'last' && !q.dead); if (e) soon = Math.min(soon, Math.hypot(e.p[0] - bp[0], e.p[1] - chest[1], e.p[2] - bp[2]) / lastSpeed(e)); }
  if (b && s.boss?.mode === 'strike') { const e = s.en.find((q) => q.type === 'rival' && !q.dead); if (e) soon = Math.min(soon, Math.hypot(e.p[0] - bp[0], e.p[1] - chest[1], e.p[2] - bp[2]) / 15); }
  if (loud && !G.alarm) play('alarm'); G.alarm = loud;
  if (b && soon < 99) {
    let q = at(chest); const mrg = 70; if (q.back || q.x < mrg || q.x > W - mrg || q.y < mrg || q.y > H - mrg) { let dx = q.x - cx, dy = q.y - cy; if (q.back) { dx = -dx; dy = Math.abs(dy) + H * 0.4; } const k = Math.min((cx - mrg) / Math.abs(dx || 1), (cy - mrg) / Math.abs(dy || 1)); q = { x: cx + dx * k, y: cy + dy * k }; }
    const txt = `Your body: ${soon.toFixed(1)} s`; g2.font = '800 17px Archivo, Arial, sans-serif'; g2.textAlign = 'left'; g2.textBaseline = 'middle'; const w = g2.measureText(txt).width + 34, x = Math.min(W - w - 10, Math.max(10, q.x - w / 2)), y = Math.min(H - 120, q.y); g2.fillStyle = red; g2.globalAlpha = soon < 0.8 && (ms / 90) % 2 < 1 ? 0.6 : 1; g2.beginPath(); [[0, 0], [8, -18], [w - 12, -18], [w, 2], [w - 9, 18], [10, 18]].forEach(([a, c], i) => (i ? g2.lineTo(x + a, y + c) : g2.moveTo(x + a, y + c))); g2.fill(); g2.fillStyle = '#fff'; g2.fillText(txt, x + 13, y + 1); g2.globalAlpha = 1;
  }
}
function bang(q, z) { // the red ! itself, with an arrow when the bullet is outside the view
  g2.save(); g2.translate(q.x, q.y); g2.scale(z, z); g2.fillStyle = '#f41d0c'; if (q.a !== undefined) { g2.save(); g2.rotate(q.a); g2.beginPath(); g2.moveTo(33, 0); g2.lineTo(17, 12); g2.lineTo(17, -12); g2.fill(); g2.restore(); }
  g2.beginPath(); g2.arc(0, 0, 19, 0, 7); g2.fill(); g2.strokeStyle = '#fff'; g2.lineWidth = 2; g2.stroke(); g2.fillStyle = '#fff'; g2.beginPath(); g2.moveTo(-3.4, -11.5); g2.lineTo(3.4, -11.5); g2.lineTo(2, 3); g2.lineTo(-2, 3); g2.fill(); g2.beginPath(); g2.arc(0, 8, 2.6, 0, 7); g2.fill(); g2.restore();
}

// --- Tips bar: the level's hint first, then general tips while you aim; during a flight it only speaks up when something matters
const keys = (t) => (touch ? say(t) : t).replaceAll('{W}', wKey);
const GENERAL = ['Red cross in your circle: you would break on that wall. Black arrow: you would skip off it.', 'The circle around your aim is your momentum. Hits lower it, kills refill it.', 'Fly through a head for a headshot: more momentum back. Anyone with something black on his head needs two head hits. His body is easier.', 'One round earns 3 stars, two rounds 2, more than that 1.', 'Black hoods shoot at you. Everyone else shoots at your body.', 'A hood’s bullet bursts when it passes close to you, and costs almost as much as a kill gives back. Face it and break it, or stay well clear.', 'A bullet keeps flying after its shooter dies. Break it, or it still lands.', 'Hit a hood’s bullet dead centre and it flies back at him. Its sight turns green when you are lined up.', 'Small red arrows show where everyone is, even behind walls.', 'Hold the mouse still to stop and think. Time waits with you.'];
const BOSS_TIPS = {
  giant: ['His arms swing at you when you fly close. No shoulder, no arm.', 'He stomps when you fly low, and a red ring runs over the floor. Fly above it. No knees, no stomp.', 'Once he is hurt, his eyes burn. Get behind him or behind a pillar.', 'His left hand shoots your body. His right hand shoots you.', 'After six crystals his heart opens. It moves every time you hit it: chest, back, head.'],
  snake: ['Only the glowing tail can be hurt. The next piece becomes the new tail.', 'Its armour shuts for a moment after every five pieces.', 'When only the head is left, it goes for your body.'],
  rival: ['Whoever faces the other one wins. Come at him from the side or from behind.', 'When he turns red and dives, he is going for your body. Cut him off.', 'Nose to nose, you both bounce off. He is dizzy for a second after that: turn fast and hit him.'],
  gun: ['You have one bullet. If it stops, it is over. Every new phase gives back half your momentum.', 'When the drum gets a !, get away from it: the kick throws you off.', 'It shoots at you and at your body. Come back for the heavy shots, or they end the run.', 'The black rings refill your momentum too. Use them between two attacks.'],
};
const Tips = {
  list: [], i: 0, t: 0, lock: 0,
  reset(l) { this.list = l; this.i = 0; this.t = 0; this.lock = 0; this.put(l[0]); },
  put(text, warn) { const el = $('tip'); if (!save.tips || !text) { el.className = ''; return; } text = keys(text); if ($('tip-text').textContent === text && el.className.includes('on')) return; $('tip-text').textContent = text; el.className = ''; void el.offsetWidth; el.className = 'on' + (warn ? ' warn' : ''); },
  say(id, text, { secs = 3.2, times = 3, warn = true } = {}) { const n = save.seen[id] || 0; if (n >= times || this.lock > 0) return; save.seen[id] = n + 1; this.lock = secs; this.put(text, warn); store(); },
  hide() { $('tip').className = ''; this.lock = 0; },
  live(real, scale, hold) {
    const s = G.sim.s, b = s.b; this.lock = Math.max(0, this.lock - real); this.t += real; if (G.ended) return this.hide(); if (this.lock > 0) return;
    if (!b) { G.still = 0; if (G.phase) return; if (this.t > 7) { this.i = (this.i + 1) % this.list.length; this.t = 0; } return this.put(this.list[this.i]); }
    this.i = 0; this.t = 0; if (b.dist < 7 && G.i > 0 && G.i < 3) return; $('tip').className = '';
    if (s.eb.some((e) => e.you)) return this.say('hunter', 'Incoming! Turn towards the red ! and hit that bullet head-on. Dead centre sends it back.', { times: 5 });
    if (s.eb.some((e) => !e.you && !e.back)) this.say('body', 'That bullet is going for your body. Fly into it, or kill everyone before it lands.', { times: 4 });
    if (b.mom < 0.28) this.say('low', G.sim.map.rings.length ? 'Low momentum. Hit someone or fly through a black ring.' : 'Low momentum. Hit someone, quickly.', { times: 4 });
    G.still = scale < 0.16 && !hold ? G.still + real : 0; if (G.still > 2.5) this.say('still', 'Too slow? Hold left click to fly at full speed.', { warn: false, times: 4 });
  },
  event(ev, s) {
    if (ev.type === 'spent') { this.lock = 0; if (ev.why === 'well') return void this.say('well', 'You fell in. Let a black sun bend your path, but steer past its middle.', { times: 5, secs: 4 }); if (ev.why === 'wall') this.say('steep', 'Too steep. Meet a wall at a shallow angle and you skip off it.', { times: 6, secs: 4 }); else this.say('spent', 'Out of momentum. Every kill gives some back.', { times: 4, secs: 4 }); }
    if (ev.type === 'graze') this.say('graze', 'Nice. Shallow angles skip off walls and cost little momentum.', { warn: false, times: 1 });
    if (ev.type === 'blocked') this.say('blocked', 'The shield covers his front. Loop round and come from behind.');
    if (ev.type === 'crack') this.say('crack', 'Armour gone. Turn round and hit him again.');
    if (ev.type === 'dodge') this.say('dodge', 'He jumps when you fly straight at him. Curve in at the last moment.');
    if (ev.type === 'hurt') this.lock = 0; if (ev.type === 'hurt' && ev.by) this.say(ev.by, { swat: 'His arm caught you. When it turns red, change direction or height.', stomp: 'That was his stomp. Fly above the red ring.', beam: G.sim.level.boss === 'gun' ? 'The red sight burns your momentum. Hide below the gun.' : 'His eyes burn your momentum. Get behind him or behind a pillar.', kick: 'The kick threw you off. Leave the drum when it gets a !.', blast: 'It fired with you inside. When the barrel glows, get out.' }[ev.by], { times: 5 }); else if (ev.type === 'hurt') this.say('hurt', 'Their bullets burst when they pass close to you. Face the red ! to break one, or stay well clear.', { times: 4 });
    if (ev.type === 'warded' && ev.ward) this.say('warded', G.sim.level.boss ? 'Nothing can touch that body while his bullet is flying.' : 'He is on a leash, so he cannot die. Kill the one with the halo first.', { times: 5 });
    if (ev.type === 'warded' && !ev.ward) this.say('armoured', G.sim.level.boss === 'gun' ? 'That chamber is shut. Hit the ones that glow.' : 'That part is armoured. Only the glowing tail is soft.', { times: 4 });
    if (ev.type === 'switch') this.say('switch', 'A door just opened.', { warn: false, times: 3 });
    if (ev.type === 'trip') this.say('trip', 'You broke a red beam. It cost momentum, and they all shoot sooner.', { times: 4 });
    if (ev.type === 'snuff') this.say('snuff', 'Caught it. It lights again in a second, and faster.', { warn: false, times: 3 });
    if (ev.type === 'mirror') this.say('mirror', 'Chrome never breaks you, at any angle.', { warn: false, times: 2 });
    if (ev.type === 'clash') this.say('clash', 'Nobody wins nose to nose, but now he is dizzy. Turn round and hit him.', { times: 4 });
    if (ev.type === 'phase') { this.lock = 0; return this.say('phase' + ev.n, ['', '', 'It reloaded. Only the glowing chambers are open, and they swap every second.', 'Six shells are closing in on your body. Break them all before they get there.', 'Fly up the barrel and hit the heart. Get out when it glows. The heart moves after every hit.', 'The last round is coming for your body. Hit it on the nose, five times.'][ev.n], { times: 9, secs: 4.5 }); }
    if (G.sim.level.boss === 'gun' && (ev.type === 'open' || ev.type === 'reload')) return;
    if (ev.type === 'open') this.say('open', 'His heart is open. Three hits.', { times: 5, secs: 4 });
    if (ev.type === 'reload') this.say('reload', 'It reloaded. Six more, turning the other way.', { times: 5, secs: 4 });
    if (ev.type === 'kill' && ev.head) this.say('head', 'Headshot! That gives back more momentum than a normal kill.', { warn: false, times: 2 });
    if (ev.type === 'hat') this.say('hat', 'You broke what he wore on his head. Hit it again for the headshot, or take the body.', { warn: false, times: 4 });
    if (ev.type === 'perfect') { this.lock = 0; this.say('perfect', 'Perfect! Dead centre sends the bullet back at him.', { warn: false, times: 3 }); }
    if (ev.type === 'parry' && ev.you) this.say('parry', 'Bullet broken. Line up until its sight turns green and it flies back at him.', { warn: false, times: 3 });
  },
};

// --- Menus
function levels(k) {
  if (typeof k !== 'number') k = actOf(G.state === 'title' ? nextUp() : G.i || 1); const stars = (i) => (best(i) ? starsFor(best(i).shots) : 0);
  $('acts').replaceChildren(...ACTS.map((a, j) => { const b = document.createElement('button'); let got = 0; for (let i = a.at; i <= lastOf(j); i++) got += stars(i); b.className = j === k ? 'on' : ''; b.setAttribute('aria-pressed', j === k); b.append(Object.assign(document.createElement('b'), { textContent: a.name }), Object.assign(document.createElement('small'), { textContent: `${got} of ${(lastOf(j) - a.at + 1) * 3} stars` })); b.onclick = () => levels(j); return b; })); crystallise($('acts'));
  $('grid').replaceChildren(...LEVELS.map((L, i) => { if (actOf(i + 1) !== k) return null; const b = document.createElement('button'), r = best(i + 1); b.disabled = !isOpen(i + 1); if (r?.shots === 1) b.className = 'one'; if (L.boss) b.classList.add('boss'); const t = r ? `Best time ${r.t.toFixed(2)} s` : !isOpen(i + 1) ? 'Locked' : 'Not cleared yet'; b.append(Object.assign(document.createElement('b'), { textContent: i + 1 }), Object.assign(document.createElement('span'), { textContent: L.name }), Object.assign(document.createElement('small'), { textContent: (L.boss ? 'Boss. ' : '') + t })); const st = document.createElement('em'), got = r ? starsFor(r.shots) : 0; if (r) { st.setAttribute('aria-label', `${got} of 3 stars`); st.append(...[0, 1, 2].map((k) => Object.assign(document.createElement('i'), { className: k < got ? 'on' : '' }))); b.append(st); } b.onclick = () => start(i + 1); return b; }).filter(Boolean)); crystallise($('grid')); show('levels');
}
const label = (id, t) => { for (const n of [...$(id).childNodes]) if (n.nodeType === 3) n.remove(); $(id).append(t); }; // keeps the crystal behind the text
const back = () => show(G.state === 'pause' ? 'pause' : G.state === 'result' ? 'result' : 'title');
$('to-board').hidden = !Board.online; $('to-board').onclick = $('p-see').onclick = board;
$('play').onclick = () => start(nextUp()); $('to-levels').onclick = () => levels(); $('to-endless').onclick = () => start(0); $('to-how').onclick = () => show('how'); $('to-settings').onclick = $('p-settings').onclick = () => show('settings');
for (const b of document.querySelectorAll('[data-back]')) b.onclick = back;
$('resume').onclick = resume; $('restart').onclick = $('again').onclick = retry; $('quit').onclick = $('r-quit').onclick = title;
$('next').onclick = () => start(G.i === 0 ? 0 : G.i === LEVELS.length ? 0 : G.i + 1);
for (const e of ['pointerdown', 'touchend', 'click']) addEventListener(e, () => Sound.start(), true); /* iPhones only allow sound once the finger is lifted */ addEventListener('keydown', () => Sound.start(), true);
crystallise();
document.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && !b.disabled) { shatter(b, e.clientX, e.clientY); play('smash'); } }, true); document.addEventListener('pointerover', (e) => { const b = e.target.closest?.('button'); if (b && !touch && !b.contains(e.relatedTarget)) play('hover'); }); document.querySelector('form').onsubmit = (e) => e.preventDefault();
for (const [id, k, prop] of [['s-sens', 'sens', 'value'], ['s-vol', 'vol', 'value'], ['s-mus', 'mus', 'value'], ['s-tips', 'tips', 'checked'], ['s-gfx', 'gfx', 'value'], ['s-inv', 'inv', 'checked'], ['s-calm', 'calm', 'checked']]) { const el = $(id); el[prop] = save[k]; el.oninput = () => { save[k] = el.type === 'range' ? +el.value : el[prop]; view.calm = save.calm; Sound.volume(save.vol); Sound.music(save.mus); if (k === 'gfx') { save.tier = null; gfx(true); } store(); }; }

// smooth: 4 draws every edge four times, 0 blends the edges of the finished picture
// --- Graphics quality: automatic mode looks for the best picture that still runs smoothly on this screen
const TIERS = [[1, 4, 2048], [1, 0, 2048], [0.85, 0, 1024], [0.7, 0, 1024], [0.55, 0, 1024]].map(([scale, smooth, shadow]) => ({ scale, smooth, shadow })); let tier = 0, slowT = 0, frames = 0, warm = [], goal = 1 / 57, slowest = 1 / 57; // a phone that saves its battery only shows 30 pictures a second, very evenly: a smaller picture would not help it
const GPU = view.gpu, WEAK = /intel|swiftshader|llvmpipe|basic render|mali|adreno|powervr/i.test(GPU) && !/\barc\b/i.test(GPU); // laptops often give the browser their small chip, even when they have a strong one
function gfx(reset) { if (reset) tier = save.gfx === 'low' ? 3 : save.gfx !== 'auto' ? 0 : save.tier?.gpu === GPU && Date.now() - save.tier.at < 6e8 ? Math.min(TIERS.length - 1, save.tier.n) : touch ? (/apple/i.test(GPU) ? 1 : 2) : WEAK ? 1 : 0; view.setQuality(TIERS[tier]); slowT = frames = 0; }
function watch(real) {
  if (save.gfx !== 'auto' || G.sinceLoad < 1 || document.hidden || G.state === 'pause') return; slowT += Math.min(real, goal * 3); frames++; if (frames < 60) return; // one hiccup is not a slow computer. A smaller picture (from step 2 on) is only for a computer that really needs it
  if (slowT / frames > (tier ? slowest : goal) && tier < TIERS.length - 1) { tier++; gfx(); G.sinceLoad = 0; save.tier = { gpu: GPU, n: tier, at: Date.now() }; store(); } slowT = frames = 0;
}

function size() { const d = Math.min(2, devicePixelRatio || 1); over.width = innerWidth * d; over.height = innerHeight * d; view.resize(innerWidth, innerHeight); if (G.state === 'pause') view.render(); }
addEventListener('resize', size); size(); gfx(true);
let last = 0;
// --- Loading: everything that could make the game stutter later is done now, behind a bar
// A phone only prepares what comes first, and the rest when it is needed: nobody waits half a minute for a link they just tapped
const rooms = touch ? [nextUp()] : [...LEVELS.keys()].map((i) => i + 1).concat(0), all = rooms.length; if (touch) view.need = 1; let loading = true, bar = 0; $('ui').inert = true;
function load() {
  const end = performance.now() + 24; view.warm(12); while (rooms.length && performance.now() < end) { const i = rooms.shift(); prepare(new Sim(i ? LEVELS[i - 1] : ENDLESS, { seed: 7 }).map, 'L' + i); }
  bar = Math.max(bar, 0.6 * view.prepared + 0.4 * (1 - rooms.length / all)); const p = Math.round(bar * 100) + '%', el = $('load'); el.querySelector('u').style.width = p; el.querySelector('span').textContent = p; el.setAttribute('aria-valuenow', Math.round(bar * 100));
  if (rooms.length || view.prepared < 1) return;
  view.render(); loading = false; $('ui').inert = false; G.sinceLoad = 0; el.classList.add('done'); setTimeout(() => el.remove(), 400); $('play').focus({ preventScroll: true }); greet();
}
function frame(t) {
  requestAnimationFrame(frame); const raw = (t - last) / 1000; last = t; const real = Math.min(0.05, Math.max(0.001, raw)); G.sinceLoad += real;
  if (warm) { warm.push(raw); if (warm.length < 16) return; const all = warm.slice(4).sort((a, b) => a - b), d = all[5]; goal = d < 1 / 100 ? 1 / 85 : 1 / 57; if (touch && all[0] > 1 / 40 && all[9] < 1 / 27) goal = slowest = 1 / 27; warm = null; } // before anything is drawn: how fast is this screen?
  if (loading) return load(); if (G.manual) return; const busy = view.round < 2 && (G.state === 'title' || G.state === 'result'); if (busy) view.warm(2); if (G.state === 'play') playFrame(real); else if (G.state !== 'pause' && G.film) G.film.frame(real);
  if (G.state !== 'pause' || G.sinceLoad < 1) view.render(); overlay(); if (busy) slowT = frames = 0; else watch(raw); // while it is still preparing, slow says nothing about the phone
}
for (const e of document.querySelectorAll('[data-w]')) e.textContent = wKey;
if (/Mac/.test(navigator.platform)) $('full').firstChild.textContent = 'Ctrl + ⌘ + F'; // F11 does something else on a Mac
let greet; { // the full screen message: slides in once the page is looked at, stays a few seconds, then it is gone for good
  const f = $('full'), on = () => { if (!document.hidden) f.classList.add('on'); }; greet = () => { on(); document.addEventListener('visibilitychange', on); };
  f.onanimationend = () => f.remove(); matchMedia('(display-mode:fullscreen)').addEventListener('change', () => f.remove());
}
$('gl').addEventListener('webglcontextrestored', () => { if (performance.now() > 2e4) location.reload(); }); // a phone may take the graphics memory back while you are in another app. Progress is saved, so a fresh start is the safe way out
title(); requestAnimationFrame(frame);
window.__one = { G, overlay, title, view, start, playFrame, mouse, held, save, finish, DEMOS, LEVELS, ENDLESS, Sim, renderSong, nowPlaying }; // handle for the automated play tests
