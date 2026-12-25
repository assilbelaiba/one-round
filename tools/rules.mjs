// A short fingerprint of the endless rules. The game sends it with every score; when it differs from the server's, the
// two would replay a run differently, so the server asks the player to reload instead of rejecting an honest score.
import { createHash } from 'node:crypto'; import { readFileSync } from 'node:fs';
import { ENDLESS } from '../src/levels.js';
export const rules = () => { const h = createHash('sha256'); for (const f of ['maths', 'vec', 'sim', 'run']) h.update(readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8').replaceAll('\r', '')); const { hint, line, ...room } = ENDLESS; return h.update(JSON.stringify(room)).digest('hex').slice(0, 10); };
