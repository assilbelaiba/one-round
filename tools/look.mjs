// Opens the game in a hidden, muted Chrome, lets it run by itself and photographs what a player would see.
// Fails if the 3D picture is blank. Use: node tools/look.mjs [address]
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const url = process.argv[2] || new URL('../dist/index.html', import.meta.url).href, port = 9700 + Math.floor(Math.random() * 200), nap = (ms) => new Promise((r) => setTimeout(r, ms));
const exe = process.env.CHROME || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
const dir = mkdtempSync(join(tmpdir(), 'one-round-')), chrome = spawn(exe, ['--headless=new', '--mute-audio', '--no-first-run', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--window-size=1280,640', 'about:blank'], { stdio: 'ignore' });
let bad = 0;
try {
  let page; for (let i = 0; i < 50 && !page; i++) { await nap(200); try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); } catch { /* still starting */ } }
  const ws = new WebSocket(page.webSocketDebuggerUrl), wait = new Map(); let id = 0; await new Promise((r) => { ws.onopen = r; });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) wait.get(d.id)(d.result); else if (d.method === 'Runtime.exceptionThrown') { bad++; console.log('ERROR', d.params.exceptionDetails.exception?.description?.slice(0, 200)); } };
  const send = (method, params = {}) => new Promise((r) => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); }), run = async (code) => (await send('Runtime.evaluate', { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true })).result.value;
  await send('Runtime.enable'); await send('Page.enable'); await send('Page.navigate', { url });
  for (let i = 0; i < 200 && !(await run(`return !!window.__one && !document.getElementById('load')`)); i++) await nap(100);
  for (const [name, go] of [['the menu', ''], ['level 3', '__one.start(3)'], ['level 30', '__one.start(30)'], ['endless', '__one.start(0)']]) {
    await run(go); await nap(1500); const shot = (await send('Page.captureScreenshot', { format: 'png' })).data;
    const colours = await run(`const m = new Image(); m.src = 'data:image/png;base64,${shot}'; await m.decode(); const c = document.createElement('canvas'); c.width = m.width; c.height = m.height; const x = c.getContext('2d'); x.drawImage(m, 0, 0); const d = x.getImageData(m.width * 0.76, m.height * 0.2, m.width * 0.22, m.height * 0.7).data, s = new Set(); for (let i = 0; i < d.length; i += 4) s.add((d[i] >> 2) + ',' + (d[i + 1] >> 2)); return s.size;`);
    if (!(colours > 25)) bad++; console.log(colours > 25 ? 'ok   ' : 'BLANK', name, `(${colours} colours)`);
  }
  await Promise.race([send('Browser.close'), nap(1500)]); ws.close();
} finally { await nap(800); chrome.kill(); try { rmSync(dir, { recursive: true, force: true }); } catch { /* Windows still holds it */ } }
process.exit(bad ? 1 : 0);
