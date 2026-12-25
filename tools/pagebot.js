// Runs inside the page: helpers for the automated play tests.
(() => {
  window.AudioContext = window.webkitAudioContext = undefined; // tests are silent
  const o = window.__one; o.G.manual = true; document.getElementById('wipe').remove = 0; document.getElementById('wipe').style.display = 'none';
  window.drive = (k, n) => { o.start(k); const log = []; o.DEMOS[k].forEach(([y, p], i) => { const m = i ? 5 : 1; for (let j = 0; j < m; j++) log.push({ dt: 1 / 60, dyaw: j ? 0 : y, dpitch: j ? 0 : p, fire: !i }); }); window.LG = log; window.IX = 0; return go(n); };
  window.go = (n) => { for (let i = 0; i < n && IX < LG.length && o.G.state === 'play'; i++) o.playFrame(1 / 30, LG[IX++]); o.view.render(); o.overlay(); const s = o.G.sim.s; return JSON.stringify({ IX, len: LG.length, kills: s.kills, res: s.result, state: o.G.state }); };
  window.till = (k, n) => { while (o.G.sim.s.kills < k && IX < LG.length) go(1); return go(n); };
  window.sheet = (list, cols = 4) => { let c = document.getElementById('sheet'); if (!c) { c = document.createElement('canvas'); c.id = 'sheet'; c.style.cssText = 'position:fixed;inset:0;z-index:99;width:100%;height:100%;background:#000'; document.body.append(c); } c.style.display = 'block'; const w = 460, h = 345, rows = Math.ceil(list.length / cols); c.width = w * cols; c.height = h * rows; const g = c.getContext('2d'); list.forEach((f, i) => { const t = f(), x = (i % cols) * w, y = ((i / cols) | 0) * h; g.drawImage(document.getElementById('gl'), x, y, w, h); g.drawImage(document.getElementById('over'), x, y, w, h); g.fillStyle = '#000'; g.fillRect(x, y, 210, 24); g.fillStyle = '#fff'; g.font = '16px sans-serif'; g.fillText(t, x + 6, y + 17); }); };
  window.nosheet = () => { const c = document.getElementById('sheet'); if (c) c.style.display = 'none'; };
  // A clumsy human: sees the nearest enemy in view, reacts 0.18 s late, hand speed limited, never perfectly accurate.
  window.human = (k, { tries = 1, hand = 4, lag = 9, gain = 4.5, maxReal = 90 } = {}) => {
    const out = []; const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    for (let t = 0; t < tries; t++) {
      o.start(k); const Q = []; let real = 0, seed = t * 77 + 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5; let wait = 0.4 + t * 0.1, maxScale = 0;
      while (o.G.state === 'play' && real < maxReal && !(o.G.ended === 'lost' && o.G.endT > 0.4)) {
        const s = o.G.sim.s, b = s.b, sim = o.G.sim, eye = b ? b.p : [s.body.p[0], s.body.p[1] + 1.58, s.body.p[2]], yaw = b ? b.yaw : s.body.yaw, pitch = b ? b.pitch : s.body.pitch; let best = null, bv = 1e9;
        const goals = s.en.filter((e) => !e.dead && !sim.immune(e)).map((e) => [e.p[0], e.p[1] + (e.type === 'drone' || (e.boss && e.type !== 'host') ? 0 : e.type === 'shard' ? 0.5 : 1.1), e.p[2]]); s.sw.forEach((v, i) => { if (!v) goals.push(sim.map.switches[i].p); });
        for (const q of goals) { const r = [q[0] - eye[0], q[1] - eye[1], q[2] - eye[2]], l = Math.hypot(...r), dy = wrap(Math.atan2(-r[0], -r[2]) - yaw), dp = Math.asin(r[1] / l) - pitch; const v = l + Math.abs(dy) * 6 + (sim.clear(eye, q) ? 0 : 25); if (v < bv) { bv = v; best = [dy, dp]; } }
        Q.push(best || [0, 0]); const aim = Q.length > lag ? Q.shift() : [0, 0]; const lim = (v) => Math.max(-hand, Math.min(hand, v * gain + rnd() * 0.35)) / 60;
        o.mouse.x = -lim(aim[0]) / 0.0021; o.mouse.y = -lim(aim[1]) / 0.0021;
        if (!b && !o.G.phase) { wait -= 1 / 60; if (wait < 0 && best && Math.abs(best[0]) < 0.15) { o.mouse.fire = true; wait = 0.7; } }
        o.playFrame(1 / 60); real += 1 / 60; maxScale = Math.max(maxScale, o.G.scale);
      }
      const s = o.G.sim.s; out.push(`${s.result || 'timeout'}${s.why ? ':' + s.why : ''} kills ${s.kills}/${k ? s.en.length : '-'} shots ${s.shots} real ${real.toFixed(1)}s world ${s.t.toFixed(1)}s${k ? '' : ' wave ' + s.wave + ' score ' + s.score}`);
    }
    return out;
  };
})();
