// Buttons made of the same broken red crystal as the enemies: a mesh of shaded triangles
// that cracks open under the cursor and shatters when clicked.
const RED = ['#8f0702', '#b80b03', '#d41006', '#ea180a', '#ff3a26'], PALE = ['#c9ccd3', '#dcdfe4', '#eceef1', '#f8f9fa', '#ffffff'];
const NS = 'http://www.w3.org/2000/svg', el = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };

function draw(btn) {
  const w = btn.offsetWidth, h = btn.offsetHeight; if (!w || !h) return;
  const c = btn.crystal; if (c.w === w && c.h === h) return; c.w = w; c.h = h;
  let s = 7; for (const ch of btn.textContent) s = (s * 31 + ch.charCodeAt(0)) % 9973; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647, colors = btn.matches('#grid button:not(.one),#acts button:not(.on)') ? PALE : RED;
  // three rows of points; the ends come to a point and the edges are uneven, like a splinter
  const cols = Math.max(3, Math.round(w / Math.min(h * 0.62, 46))), P = [0, 1, 2].map((r) => Array.from({ length: cols + 1 }, (_, i) => {
    const end = i === 0 ? 1 : i === cols ? -1 : 0, tip = h * (0.14 + rnd() * 0.12);
    return [(i * w) / cols + (end ? (r === 1 ? 0 : end * tip) : (rnd() - 0.5) * (w / cols) * 0.55), r === 1 ? h * (0.4 + rnd() * 0.2) : r === 0 ? rnd() * h * 0.09 : h - rnd() * h * 0.09];
  }));
  const kids = [el('polygon', { class: 'back', points: [...P[0], P[1][cols], ...P[2].slice().reverse(), P[1][0]].join(' ') })]; c.tris = [];
  for (let r = 0; r < 2; r++) for (let i = 0; i < cols; i++) {
    const a = P[r][i], b = P[r][i + 1], d = P[r + 1][i], e = P[r + 1][i + 1];
    for (const t of rnd() < 0.5 ? [[a, b, e], [a, e, d]] : [[a, b, d], [b, e, d]]) {
      const x = (t[0][0] + t[1][0] + t[2][0]) / 3, y = (t[0][1] + t[1][1] + t[2][1]) / 3, edge = x < h * 0.35 || x > w - h * 0.35 || y < h * 0.22;
      const light = 0.62 - (y / h) * 0.42 + (rnd() - 0.5) * 0.75, fill = colors[Math.max(0, Math.min(edge ? 4 : 3, Math.round(light * 4)))]; // brightest facets stay off the text
      const p = el('polygon', { points: t.join(' '), fill, stroke: fill }), out = 3 + rnd() * 4, k = Math.hypot((x - w / 2) / w, (y - h / 2) / h) || 1;
      p.style.cssText = `--x:${(((x - w / 2) / w / k) * out).toFixed(1)}px;--y:${(((y - h / 2) / h / k) * out).toFixed(1)}px;--r:${((rnd() - 0.5) * 10).toFixed(1)}deg;--w:${(rnd() * 5).toFixed(1)}s`; kids.push(p); c.tris.push({ t, fill, x, y });
    }
  }
  c.svg.setAttribute('viewBox', `0 0 ${w} ${h}`); c.svg.replaceChildren(...kids);
}
const watch = new ResizeObserver((list) => { for (const e of list) draw(e.target); });
export function crystallise(root = document) { for (const b of root.querySelectorAll('button')) if (!b.crystal) { b.crystal = { svg: el('svg', { class: 'cr', 'aria-hidden': 'true' }) }; b.prepend(b.crystal.svg); watch.observe(b); } }

// --- Shattering: the button's own triangles fly off across the screen
const cv = document.getElementById('shards'), g = cv.getContext('2d'); let bits = [], last = 0;
export function shatter(btn, x, y) {
  const c = btn.crystal; if (!c?.tris || matchMedia('(prefers-reduced-motion: reduce)').matches) return; const b = btn.getBoundingClientRect(); if (!b.width) return;
  const hx = x ? x - b.left : b.width / 2, hy = y ? y - b.top : b.height / 2;
  for (const q of c.tris) for (let n = 0; n < 3; n++) { // each facet breaks into three splinters
    const mid = [q.x, q.y], t = [q.t[n], q.t[(n + 1) % 3], mid], cx = (t[0][0] + t[1][0] + t[2][0]) / 3, cy = (t[0][1] + t[1][1] + t[2][1]) / 3, dx = cx - hx, dy = cy - hy, l = Math.hypot(dx, dy) + 14, v = 420 / (0.6 + l / 70);
    bits.push({ p: t.map((o) => [o[0] - cx, o[1] - cy]), x: b.left + cx, y: b.top + cy, vx: (dx / l) * v + (Math.random() - 0.3) * 240, vy: (dy / l) * v - Math.random() * 260, a: 0, w: (Math.random() - 0.5) * 16, life: 0.55 + Math.random() * 0.35, fill: q.fill });
  }
  if (bits.length > 900) bits = bits.slice(-900); if (!last) { last = performance.now(); requestAnimationFrame(fly); }
}
function fly(now) {
  const dt = Math.min(0.04, (now - last) / 1000), d = Math.min(2, devicePixelRatio || 1); last = now; if (cv.width !== Math.round(innerWidth * d) || cv.height !== Math.round(innerHeight * d)) { cv.width = innerWidth * d; cv.height = innerHeight * d; }
  g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight); bits = bits.filter((b) => (b.life -= dt) > 0);
  for (const b of bits) { b.vy += 1500 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt; const z = Math.min(1, b.life / 0.25); g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.scale(z, z); g.fillStyle = b.fill; g.beginPath(); b.p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); g.restore(); }
  if (bits.length) requestAnimationFrame(fly); else last = 0;
}
