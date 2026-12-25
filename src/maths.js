// Our own sin, cos and friends. Browsers may round the built-in ones differently in the last digit, and after a few
// thousand steps that tiny difference becomes a different game. These use only + - * / and sqrt, which every machine
// rounds the same way, so the leaderboard server can replay a run and always reach the same score.
// The constants are the classic ones from fdlibm (Sun Microsystems, free to use).
const { sqrt, abs, floor } = Math, PI = Math.PI;
const S = [-1.66666666666666324348e-1, 8.33333333332248946124e-3, -1.98412698298579493134e-4, 2.75573137070700676789e-6, -2.50507602534068634195e-8, 1.58969099521155010221e-10];
const C = [4.16666666666666019037e-2, -1.38888888888741095749e-3, 2.48015872894767294178e-5, -2.75573143513906633035e-7, 2.08757232129817482790e-9, -1.13596475577881948265e-11];
const ks = (x) => { const z = x * x; return x + x * z * (S[0] + z * (S[1] + z * (S[2] + z * (S[3] + z * (S[4] + z * S[5]))))); };
const kc = (x) => { const z = x * x; return 1 - (0.5 * z - z * z * (C[0] + z * (C[1] + z * (C[2] + z * (C[3] + z * (C[4] + z * C[5])))))); };
function wave(x, shift) { // fold the angle into -45..45 degrees, then pick the matching curve
  const k = floor(x / (PI / 2) + 0.5), r = x - k * 1.57079632673412561417 - k * 6.07710050650619224932e-11, q = (((k + shift) % 4) + 4) % 4;
  return q === 0 ? ks(r) : q === 1 ? kc(r) : q === 2 ? -ks(r) : -kc(r);
}
export const sin = (x) => wave(x, 0), cos = (x) => wave(x, 1);
const A = [3.33333333333329318027e-1, -1.99999999998764832476e-1, 1.42857142725034663711e-1, -1.11111104054623557880e-1, 9.09088713343650656196e-2, -7.69187620504482999495e-2, 6.66107313738753120669e-2, -5.83357013379057348645e-2, 4.97687799461593236017e-2, -3.65315727442169155270e-2, 1.62858201153657823623e-2];
function atan(x) {
  if (x < 0) return -atan(-x);
  let hi = 0, lo = 0;
  if (x >= 2.4375) { hi = 1.57079632679489655800; lo = 6.12323399573676603587e-17; x = -1 / x; }
  else if (x >= 1.1875) { hi = 9.82793723247329054082e-1; lo = 1.39033110312309984516e-17; x = (x - 1.5) / (1 + 1.5 * x); }
  else if (x >= 0.6875) { hi = 7.85398163397448278999e-1; lo = 3.06161699786838301793e-17; x = (x - 1) / (x + 1); }
  else if (x >= 0.4375) { hi = 4.63647609000806093515e-1; lo = 2.26987774529616870924e-17; x = (2 * x - 1) / (2 + x); }
  const z = x * x; let s = 0; for (let i = 10; i >= 0; i--) s = A[i] + z * s;
  return hi - (x * z * s - lo - x);
}
export function atan2(y, x) {
  if (x === 0) return y > 0 ? PI / 2 : y < 0 ? -PI / 2 : 0;
  const a = atan(abs(y / x)), q = x > 0 ? a : PI - a; return y < 0 ? -q : q;
}
export const asin = (x) => atan2(x, sqrt((1 - x) * (1 + x))), acos = (x) => atan2(sqrt((1 - x) * (1 + x)), x);
export const hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c);
