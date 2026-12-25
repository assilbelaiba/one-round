// While the mouse is captured, Chrome on Windows now and then reports one big movement that never happened, and the view jumps to the floor.
// A hand cannot do that: a real flick is fast for several events in a row. So a sudden big step is held back for one event.
// If the next one carries on the same way, both count. If not, the big one was not real and is thrown away. Everything else passes untouched.
export function steady() {
  let speeds = [], last = -1e9, held = null;
  return {
    reset() { speeds = []; last = -1e9; held = null; },
    move(dx, dy, t) { // t: when it happened, in ms. Gives back the movement to use now
      const size = Math.hypot(dx, dy), gap = Math.min(50, Math.max(4, t - last)), speed = size / gap;
      if (t - last > 120) speeds = [];
      const usual = Math.max(0.6, ...speeds), sudden = size > 90 && speed > 2.5 * usual; last = t;
      if (held) {
        const h = held, carriesOn = t - h.t < 60 && size > 0.35 * h.size && dx * h.dx + dy * h.dy > 0.5 * size * h.size; held = null;
        if (carriesOn) { speeds.push(h.speed, speed); speeds = speeds.slice(-4); return [dx + h.dx, dy + h.dy]; }
      }
      if (sudden) { held = { dx, dy, size, speed, t }; return [0, 0]; }
      speeds.push(speed); speeds = speeds.slice(-4); return [dx, dy];
    },
  };
}
