// The online version: a Supabase Edge Function in front of a Postgres database. `npm run build` packs it, together with
// the game's rules, into supabase/functions/scores/index.ts.
import { handle } from './scores.js';
const url = Deno.env.get('SUPABASE_URL'), keys = Deno.env.get('SUPABASE_SECRET_KEYS');
const key = (keys && JSON.parse(keys).default) || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'); // stays on the server: it can write to the database
const call = async (path, body) => {
  const head = { apikey: key, 'content-type': 'application/json' }; if (!key.startsWith('sb_')) head.authorization = 'Bearer ' + key;
  const r = await fetch(url + '/rest/v1/' + path, { method: body ? 'POST' : 'GET', headers: head, body: body && JSON.stringify(body) });
  if (!r.ok) throw new Error('database said ' + r.status + ' ' + (await r.text())); return r.json();
};
const db = {
  top: () => call('scores?select=name,score,wave,chain,perfects&order=score.desc,played_at.asc&limit=20'),
  submit: async (s) => { const r = await call('rpc/submit_score', Object.fromEntries(Object.entries(s).map(([k, v]) => ['p_' + k, v]))); return r[0]; },
};
Deno.serve((req) => handle(req, db, __RULES__));
