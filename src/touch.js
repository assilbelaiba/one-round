// Fingers. Dragging anywhere steers, also when the drag starts on a button: so one thumb can hold Speed and steer with it.
// This file only knows where the fingers are. What they mean for the game is decided in main.js.
export const GAIN = 2.4; // a finger has less room than a mouse, so the same distance turns you further
export function fingers({ playing, press, move, hold }) {
  const down = new Map(), sync = () => { const on = [...down.values()].map((f) => f.on); hold(on.includes('t-fire'), on.includes('t-wait')); };
  const quiet = (e) => { if (e.cancelable) e.preventDefault(); }; // no scrolling, no zoom, and no pretend mouse click afterwards
  addEventListener('touchstart', (e) => {
    if (!playing()) return; quiet(e);
    for (const t of e.changedTouches) { const on = t.target.closest?.('button')?.id || ''; if (press(on)) down.set(t.identifier, { x: t.clientX, y: t.clientY, on }); } sync();
  }, { passive: false });
  addEventListener('touchmove', (e) => {
    if (!playing()) return; quiet(e);
    for (const t of e.changedTouches) { const f = down.get(t.identifier); if (!f) { down.set(t.identifier, { x: t.clientX, y: t.clientY, on: '' }); continue; } move((t.clientX - f.x) * GAIN, (t.clientY - f.y) * GAIN); f.x = t.clientX; f.y = t.clientY; }
  }, { passive: false });
  const up = (e) => { for (const t of e.changedTouches) down.delete(t.identifier); if (!e.touches.length) down.clear(); if (playing()) quiet(e); sync(); };
  addEventListener('touchend', up, { passive: false }); addEventListener('touchcancel', up, { passive: false });
}

// The texts are written for a mouse. On a touch screen these parts are said differently.
const SAY = [
  ['Click to fire. Then steer with the mouse.', 'Tap Fire. Then drag anywhere to steer.'],
  ['Hold the mouse still and time crawls. Hold left click for full speed.', 'Stop dragging and time crawls. Hold Speed to fly at full speed.'],
  ['Hold {W} before you fire', 'Hold Wait before you fire'],
  ['Click fires you.', 'Fire launches you.'],
  ['Hold the mouse still to stop and think.', 'Stop dragging to stop and think.'],
  ['Hold left click to fly at full speed.', 'Hold Speed to fly at full speed.'],
  ['Hold left click or {W} for full speed. R restarts.', 'Drag to steer. Hold Speed to fly at full speed.'],
];
export const say = (t) => SAY.reduce((s, [a, b]) => s.replace(a, b), t);
