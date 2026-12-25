// THE LEADERBOARD SERVER. The browser asks, this answers.
//   GET   gives the top 20
//   POST  takes a recorded run, plays it again, and saves the score the rules give it
// It only talks to the database through `db`, so the same code runs online (edge.js) and on your own PC (local.mjs).
import { unpack, judge, MAX_CHARS } from '../src/run.js';

const HEAD = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };
const reply = (status, data) => new Response(JSON.stringify(data), { status, headers: HEAD });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const cleanName = (v) => (typeof v === 'string' ? v.normalize('NFKC').replace(/[^\p{L}\p{N} _.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14).trim() : '');

export async function handle(req, db, rules) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: HEAD });
  try {
    if (req.method === 'GET') return reply(200, { top: await db.top() });
    if (req.method !== 'POST') return reply(405, { error: 'Use GET or POST.' });
    if (+(req.headers.get('content-length') || 0) > MAX_CHARS + 2000) return reply(413, { error: 'That run is too long to check.' });
    const text = await req.text(); if (text.length > MAX_CHARS + 2000) return reply(413, { error: 'That run is too long to check.' });
    let q; try { q = JSON.parse(text); } catch { return reply(400, { error: 'That was not a run.' }); }
    const name = cleanName(q?.name);
    if (name.length < 2) return reply(400, { error: 'Pick a name with 2 to 14 letters or numbers.' });
    if (q.rules !== rules) return reply(409, { error: 'The game was updated since you opened it. Reload the page and play again.' });
    if (!UUID.test(q.player) || !Number.isInteger(q.seed) || q.seed < 0 || q.seed > 1e9 || typeof q.run !== 'string') return reply(400, { error: 'That was not a run.' });
    let real; try { real = judge(q.seed, unpack(q.run)); } catch { real = null; }
    if (!real || real.score <= 0) return reply(422, { error: 'That run could not be checked.' });
    const mine = await db.submit({ player: q.player, name, ...real }); // keeps only this player's best
    return reply(200, { ...real, best: mine.best, rank: mine.rank, top: await db.top() });
  } catch (e) { console.error(e); return reply(500, { error: 'The leaderboard is having trouble. Try again in a moment.' }); }
}
