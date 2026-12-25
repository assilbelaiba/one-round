// Small helpers for points and directions, written as [x, y, z].
import { sin, cos, atan2, asin, hypot } from './maths.js';
const { PI } = Math;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const far = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const norm = (a) => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const wrap = (a) => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };
export const dirOf = (yaw, pitch) => [-sin(yaw) * cos(pitch), sin(pitch), -cos(yaw) * cos(pitch)];
export const yawOf = (d) => atan2(-d[0], -d[2]);
export const pitchOf = (d) => asin(clamp(d[1], -1, 1));
export function rot(ax, a, v) { // turn v by angle a around one axis
  if (!ax) return v;
  const s = sin(a), c = cos(a), [x, y, z] = v;
  if (ax === 'y') return [c * x + s * z, y, -s * x + c * z];
  if (ax === 'x') return [x, c * y - s * z, s * y + c * z];
  return [c * x - s * y, s * x + c * y, z];
}
export function toLine(p, a, b) { // distance from p to the line piece a-b, and how far along it (0..1)
  const d = sub(b, a), l = dot(d, d) || 1e-9, k = clamp(dot(sub(p, a), d) / l, 0, 1); return [far(p, plus(a, d, k)), k];
}
