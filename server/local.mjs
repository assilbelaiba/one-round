// The leaderboard on your own PC: the same server code with a small SQLite database in server/scores.db.
// Start it with `npm run scores`, then open http://localhost:4173/?scores=http://localhost:4174
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { handle } from './scores.js';
import { rules } from '../tools/rules.mjs';

export function sqlite(file) {
  const d = new DatabaseSync(file);
  d.exec('create table if not exists scores (player text primary key, name text not null, score integer not null, wave integer not null, chain integer not null, perfects integer not null, played_at text not null default current_timestamp)');
  const top = d.prepare('select name, score, wave, chain, perfects from scores order by score desc, played_at asc limit 20'), best = d.prepare('select score from scores where player = ?'), rank = d.prepare('select count(*) + 1 as n from scores where score > ?');
  const put = d.prepare('insert into scores (player, name, score, wave, chain, perfects) values (?, ?, ?, ?, ?, ?) on conflict (player) do update set name = excluded.name, score = excluded.score, wave = excluded.wave, chain = excluded.chain, perfects = excluded.perfects, played_at = current_timestamp where excluded.score > scores.score');
  return { top: () => top.all(), submit: (s) => { put.run(s.player, s.name, s.score, s.wave, s.chain, s.perfects); const b = best.get(s.player).score; return { best: b, rank: rank.get(b).n }; }, close: () => d.close() };
}
export function serve(db, port) {
  const server = createServer(async (q, r) => {
    const parts = []; for await (const c of q) parts.push(c); const body = Buffer.concat(parts);
    const a = await handle(new Request('http://localhost' + q.url, { method: q.method, headers: q.headers, body: q.method === 'POST' ? body : undefined }), db, rules());
    r.writeHead(a.status, Object.fromEntries(a.headers)); r.end(Buffer.from(await a.arrayBuffer()));
  });
  return new Promise((ok) => server.listen(port, '127.0.0.1', () => ok(server)));
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) { await serve(sqlite(fileURLToPath(new URL('./scores.db', import.meta.url))), 4174); console.log('leaderboard on http://localhost:4174'); }
