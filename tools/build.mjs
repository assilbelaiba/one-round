// Packs every module, the font and the styles into one file: dist/index.html. It opens with a double click.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { rules } from './rules.mjs';
const at = (p) => new URL('../' + p, import.meta.url);
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false, loader: { '.json': 'json' }, legalComments: 'eof', define: { __RULES__: JSON.stringify(rules()) } });
// the leaderboard server is packed with the very same rules
await build({ entryPoints: ['server/edge.js'], bundle: true, format: 'esm', target: 'es2022', outfile: 'supabase/functions/scores/index.ts', define: { __RULES__: JSON.stringify(rules()) }, banner: { js: '// Made by `npm run build` from server/edge.js. Change that file, not this one.' } });
const font = readFileSync(at('node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2')).toString('base64');
const logo = 'data:image/svg+xml,' + encodeURIComponent(readFileSync(at('src/logo.svg'), 'utf8').trim()); // the picture in the browser tab
const css = readFileSync(at('src/style.css'), 'utf8').replace('FONT', () => 'data:font/woff2;base64,' + font);
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script');
const html = readFileSync(at('src/index.html'), 'utf8').replace('LOGO', () => logo).replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
mkdirSync(at('dist'), { recursive: true }); writeFileSync(at('dist/index.html'), html);
mkdirSync(at('demo'), { recursive: true }); writeFileSync(at('demo/index.html'), html.replace('<title>One Round</title>', '<title>One Round Demo</title>').replace('</head>', '<script>window.ONE_ROUND_DEMO = true</script>\n</head>')); // the same game with every level open; kept out of dist because dist goes online
console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' KB');
