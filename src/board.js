// The leaderboard, seen from the player's side: asks the server for the top 20 and sends it recorded runs.
import { SCORES_URL } from './config.js';
import { pack, MAX_STEPS } from './run.js';

const RULES = typeof __RULES__ === 'undefined' ? 'dev' : __RULES__; // a fingerprint of the rules, filled in by tools/build.mjs
const local = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).get('scores');
const URL_ = local || SCORES_URL;
export const online = !!URL_;

async function ask(options) {
  let r; try { r = await fetch(URL_, { ...options, signal: AbortSignal.timeout(20000) }); } catch { throw new Error('The leaderboard can’t be reached. Check your connection and try again.'); }
  const data = await r.json().catch(() => null); if (!r.ok || !data) throw new Error(data?.error || 'The leaderboard is having trouble. Try again in a moment.'); return data;
}
export const top = () => ask({});
export function post({ name, player, seed, log }) {
  if (log.length > MAX_STEPS) return Promise.reject(new Error('That run is too long to check online.'));
  return ask({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, player, seed, rules: RULES, run: pack(log) }) });
}
export const newPlayer = () => crypto.randomUUID?.() ?? [8, 4, 4, 4, 12].map((n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => (b % 16).toString(16)).join('')).join('-');

const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text, className: cls || '' });
export function rows(list, me) { // names come from strangers, so they only ever go in as plain text
  return list.map((s, i) => { const li = el('li', '', me && s.name === me.name && s.score === me.score ? 'me' : ''); li.append(el('b', i + 1), el('span', s.name), el('small', `Wave ${s.wave}`), el('strong', s.score.toLocaleString('en'))); return li; });
}
