// Builds what you see of a level: white boxes with baked soft shadows, plus glass, black movers, barrels, gates and rings.
import * as THREE from 'three';
import { FIGHT, warnings } from './boss.js';

const PAPER = 0xf0f1f3;
// A tiny studio (white walls, two bright strips) that black and red surfaces reflect, so their facets catch the light.
export const env = { value: null };
export function makeEnv(renderer) {
  const s = new THREE.Scene(), box = (w, h, d, x, y, z, v) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); };
  box(20, 12, 20, 0, 4, 0, 0.42); box(20, 0.1, 20, 0, -1.9, 0, 0.75); box(9, 0.2, 3, 0, 9, 3, 7); box(0.2, 5, 7, -9, 5, -1, 4); box(0.2, 3, 3, 9, 3, 4, 2.4);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.03).texture; p.dispose();
  for (const m of [ink, inkFlat, chrome]) { m.envMap = t; m.needsUpdate = true; } pane.envMap = t; env.value = t; return t;
}

// 24 fixed directions spread over a hemisphere, used to measure how enclosed each point is
const DIRS = Array.from({ length: 24 }, (_, i) => {
  const u = (i + 0.5) / 24, a = i * 2.39996, r = Math.sqrt(u);
  return [Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(1 - u)];
});
// How far a line goes before it meets one of the n boxes in N, at most far. N holds six numbers per box, measured from
// the start of the line: its near and far side on x, y and z. Plain numbers in one list: this runs millions of times while the game loads
const N = new Float64Array(6 * 512);
function hit(n, dx, dy, dz, far) {
  let best = far;
  for (let k = 0; k < n; k += 6) {
    let t0 = 0, t1 = best, a, c, s;
    if (dx < 1e-7 && dx > -1e-7) { if (N[k] > 0 || N[k + 1] < 0) continue; } else { a = N[k] / dx; c = N[k + 1] / dx; if (a > c) { s = a; a = c; c = s; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue; }
    if (dy < 1e-7 && dy > -1e-7) { if (N[k + 2] > 0 || N[k + 3] < 0) continue; } else { a = N[k + 2] / dy; c = N[k + 3] / dy; if (a > c) { s = a; a = c; c = s; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue; }
    if (dz < 1e-7 && dz > -1e-7) { if (N[k + 4] > 0 || N[k + 5] < 0) continue; } else { a = N[k + 4] / dz; c = N[k + 5] / dz; if (a > c) { s = a; a = c; c = s; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue; }
    best = t0;
  }
  return best;
}
function around(boxes, o, ax, sg, far) { // fills N with the boxes this point can possibly see: close enough, and not behind its own wall
  let n = 0;
  for (const b of boxes) {
    let d = 0, k = n; for (let i = 0; i < 3; i++) { const q = o[i] - b.c[i], lo = -b.h[i] - q, hi = b.h[i] - q; N[k++] = lo; N[k++] = hi; const e = lo > 0 ? lo : hi < 0 ? hi : 0; d += e * e; if (i === ax && (sg > 0 ? hi : -lo) < -1e-6) d = 1e9; }
    if (d < far * far + 1e-6) n = k;
  }
  return n;
}
const inside = (boxes, p) => boxes.some((b) => Math.abs(p[0] - b.c[0]) < b.h[0] - 0.001 && Math.abs(p[1] - b.c[1]) < b.h[1] - 0.001 && Math.abs(p[2] - b.c[2]) < b.h[2] - 0.001);

function bake(map, kinds) { // one mesh for all static boxes, with the enclosure stored as vertex colour
  const pos = [], nor = [], col = [], idx = [], all = map.solids.filter((b) => !b.m && b.kind !== 'window'), FAR = 4.5;
  for (const b of all) {
    if (!kinds.includes(b.kind)) continue;
    for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) {
      if (b.kind === 'floor' && !(ax === 1 && sg === 1)) continue;
      if (b.kind === 'room' && !(ax !== 1 && Math.sign(b.c[ax]) === -sg && Math.abs(b.c[ax]) > 1)) continue;
      if (b.kind === 'box' && ax === 1 && sg === -1 && b.c[1] - b.h[1] < 0.01) continue;
      const u = (ax + 1) % 3, v = (ax + 2) % 3, n = [0, 0, 0]; n[ax] = sg;
      const cell = b.kind === 'box' ? 0.45 : 0.6;
      const nu = Math.max(1, Math.ceil((2 * b.h[u]) / cell)), nv = Math.max(1, Math.ceil((2 * b.h[v]) / cell)), start = pos.length / 3;
      const near = all.filter((o) => o !== b && Math.hypot(...o.c.map((x, i) => Math.max(0, Math.abs(x - b.c[i]) - o.h[i] - b.h[i]))) < FAR);
      const ao = [], rays = DIRS.map((d) => { const w = [0, 0, 0]; w[u] = d[0]; w[v] = d[1]; w[ax] = d[2] * sg; return w; });
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const p = [0, 0, 0]; p[ax] = b.c[ax] + sg * b.h[ax]; p[u] = b.c[u] - b.h[u] + (2 * b.h[u] * i) / nu; p[v] = b.c[v] - b.h[v] + (2 * b.h[v] * j) / nv;
        pos.push(...p); nor.push(...n);
        const o = p.slice(); o[ax] += sg * 0.03;
        if (inside(near, o)) { ao.push(-1); continue; }
        const seen = around(near, o, ax, sg, FAR); if (!seen) { ao.push(1); continue; }
        let sum = 0; for (const w of rays) sum += hit(seen, w[0], w[1], w[2], FAR) / FAR;
        ao.push(sum / DIRS.length);
      }
      const W = nu + 1;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        let a = ao[j * W + i];
        if (a < 0) { // hidden under another box: borrow from visible neighbours so no dark halo leaks out
          let s = 0, c = 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const X = i + x, Y = j + y; if (X < 0 || Y < 0 || X > nu || Y > nv) continue; const q = ao[Y * W + X]; if (q >= 0) { s += q; c++; } }
          a = c ? (s / c) * 0.85 : 0.4;
        }
        const k = 0.3 + 0.7 * Math.pow(a, 1.15), base = b.kind === 'floor' ? 0.93 : 1;
        col.push(k * base, k * base, Math.min(1, k * base * 1.012));
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = start + j * W + i, c = a + 1, d = a + W, e = d + 1; if (sg > 0) idx.push(a, c, d, c, e, d); else idx.push(a, d, c, c, d, e); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  return g;
}

// waves: up to four rings of light running through a dark room, as [x, y, z, radius] plus how strong each still is. half: the left side of the room is black
export const mood = { waves: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, -1)) }, power: { value: [0, 0, 0, 0] }, half: { value: 0 } };
const paper = new THREE.MeshLambertMaterial({ color: PAPER, vertexColors: true });
paper.onBeforeCompile = (s) => { // thin panel lines every 2 m: without them you cannot feel your speed in a white room
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vN2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;vN2=normal;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vW;varying vec3 vN2;uniform vec4 waves[4];uniform float power[4];uniform float half1;
float ln(float x,float e,float w){float d=abs(fract(x/e-.5)-.5)*e;float f=max(fwidth(x),1e-4);return (1.-smoothstep(w,w+f*1.2,d))*clamp(w*3./f,0.,1.);}
float hs(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}`).replace('#include <color_fragment>', `#include <color_fragment>
vec3 q=abs(vN2);vec2 uv=q.y>.5?vW.xz:(q.x>.5?vW.zy:vW.xy);
float l=max(ln(uv.x,2.,.012),ln(uv.y,2.,.012));
vec2 cell=floor(uv/2.);float tone=(hs(cell)-.5)*.022;
diffuseColor.rgb*=1.-.2*l+tone+(hs(floor(uv*90.))-.5)*.014;`).replace('#include <opaque_fragment>', `float lit=0.;for(int i=0;i<4;i++){float k=power[i];if(k<=0.)continue;float d=distance(vW,waves[i].xyz),r=waves[i].w;if(d<r)lit+=k*(exp(-(r-d)*2.2)*.9+exp(-(r-d)*.16)*.3);}
outgoingLight+=vColor.rgb*vec3(.93,.95,1.)*lit*(1.-.35*l);bool dk=half1>.5&&vW.x<0.;if(dk)outgoingLight=outgoingLight*.035+vec3(.5)*l*vColor.rgb;
#include <opaque_fragment>`).replace('#include <fog_fragment>', 'if(!dk){\n#include <fog_fragment>\n}'); Object.assign(s.uniforms, { waves: mood.waves, power: mood.power, half1: mood.half });
};
const ink = new THREE.MeshStandardMaterial({ color: 0x17181c, roughness: 0.42, metalness: 0.3 });
const inkFlat = new THREE.MeshStandardMaterial({ color: 0x17181c, roughness: 0.35, metalness: 0.35, flatShading: true });
const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
const pane = new THREE.MeshStandardMaterial({ color: 0xb9c6cf, transparent: true, opacity: 0.2, roughness: 0.08, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide });
const frame = new THREE.LineBasicMaterial({ color: 0x6d7a84, transparent: true, opacity: 0.8 });
const gate = (pair) => new THREE.ShaderMaterial({
  uniforms: { t: { value: 0 }, k: { value: pair } }, transparent: true,
  vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 u;uniform float t,k;void main(){float r=length(u),a=atan(u.y,u.x);
float w=k<.5?sin(r*16.+t*7.):sin(a*3.+r*9.+t*6.);float l=smoothstep(.72,.98,w)*smoothstep(.02,.3,r);
vec3 c=mix(vec3(.012),vec3(.92),l*.85);gl_FragColor=vec4(c,smoothstep(1.,.97,r));}`,
});

const chrome = new THREE.MeshStandardMaterial({ color: 0xdfe5ec, roughness: 0.06, metalness: 1 });
const beam = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 0.07, 0.03), transparent: true, opacity: 0.85, depthWrite: false });
const cord = new THREE.MeshBasicMaterial({ color: 0x17181c }), burnt = new THREE.MeshBasicMaterial({ color: 0xb9bcc2 }), sparkMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.25, 0.05) });
const inside2 = new THREE.MeshStandardMaterial({ color: 0xe00d04, emissive: 0xff1004, emissiveIntensity: 0.25, roughness: 0.3, metalness: 0.25, flatShading: true }); // the red crystal under a boss's armour
function chamfer(w, h, d, c = 0.12) { // a black slab with cut edges, so the bosses look forged and not like crates
  c = Math.min(c, w / 5, h / 5, d / 5); const s = new THREE.Shape([[-w / 2 + c, -h / 2], [w / 2 - c, -h / 2], [w / 2, -h / 2 + c], [w / 2, h / 2 - c], [w / 2 - c, h / 2], [-w / 2 + c, h / 2], [-w / 2, h / 2 - c], [-w / 2, -h / 2 + c]].map((p) => new THREE.Vector2(...p)));
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * c, bevelEnabled: true, bevelSize: 0, bevelThickness: c, bevelOffset: 0, bevelSegments: 1 }); g.translate(0, 0, -d / 2 + c); return g;
}
const rod = (m, a, b) => { const d = new THREE.Vector3(...b).sub(m.position.set(...a)), l = d.length(); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(l || 1)); m.scale.set(1, l, 1); };
export function samples() { // one tiny thing of every material a room can hold, for View.warm
  const g = new THREE.BoxGeometry(1, 1, 1), basic = (transparent, side, fog = true) => new THREE.MeshBasicMaterial({ transparent, side, fog, opacity: transparent ? 0.5 : 1, depthWrite: !transparent });
  return [...[ink, inkFlat, white, pane, chrome, inside2, gate(0), basic(false, THREE.FrontSide), basic(true, THREE.FrontSide), basic(true, THREE.DoubleSide), basic(false, THREE.DoubleSide), basic(false, THREE.FrontSide, false)].map((m) => new THREE.Mesh(g, m)), new THREE.LineSegments(g, frame)];
}
const cache = new Map();
export function prepare(map, key) { if (!cache.has(key)) cache.set(key, [bake(map, ['floor', 'room']), bake(map, ['box'])]); } // the soft shadows of a room, worked out once
export function buildWorld(map, key) {
  const g = new THREE.Group(); prepare(map, key);
  const [room, boxes] = cache.get(key);
  const a = new THREE.Mesh(room, paper), b = new THREE.Mesh(boxes, paper);
  a.receiveShadow = b.receiveShadow = b.castShadow = true; b.renderOrder = 1; a.renderOrder = 2; g.add(a, b);
  const own = []; // geometry made for this instance, thrown away with it
  const make = (geo, mat, shadow = true) => { own.push(geo); const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = shadow; return m; };
  const movers = map.moving.map((s) => {
    const boss = s.kind === 'limb', m = make(boss ? chamfer(s.h[0] * 2, s.h[1] * 2, s.h[2] * 2, 0.2) : new THREE.BoxGeometry(s.h[0] * 2, s.h[1] * 2, s.h[2] * 2), boss ? inkFlat : ink); g.add(m);
    if (s.kind === 'door') for (const y of [-0.3, 0, 0.3]) { const l = make(new THREE.BoxGeometry(s.h[0] * 2 * 0.8, 0.05, s.h[2] * 2 + 0.03), white, false); l.position.y = y * s.h[1] * 2; m.add(l); }
    if (boss) { const r = make(new THREE.OctahedronGeometry(0.95, 0), inside2, false); r.scale.set(...s.h); m.add(r); }
    return m;
  });
  const giant = map.level.boss === 'giant' ? movers[4] : null; // the head gets two eyes
  if (giant) for (const x of [-0.24, 0.24]) { const e = make(new THREE.OctahedronGeometry(0.13, 0), beam, false); e.position.set(x, 0.1, -0.56); giant.add(e); }
  if (map.level.mirror) { const [W, H, D] = map.size, m = make(new THREE.PlaneGeometry(W / 2, D).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x08080a, fog: false }), false); m.position.set(-W / 4, H, 0); g.add(m); } // the mirror world has a black sky
  let fight = null; if (map.level.boss === 'giant' || map.level.boss === 'gun') { // the beam from his eyes, the ring of his stomp, and red bands on an arm that is about to swing
    const wall = make(new THREE.CylinderGeometry(1, 1, FIGHT.stomp.high, 72, 1, true).translate(0, FIGHT.stomp.high / 2, 0), new THREE.MeshBasicMaterial({ color: 0xff2410, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }), false), foot = make(new THREE.TorusGeometry(1, 0.012, 4, 72).rotateX(Math.PI / 2), beam, false), lip = foot.clone();
    lip.position.y = FIGHT.stomp.high; const ring = new THREE.Group(); ring.add(wall, foot, lip); g.add(ring);
    const tube = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, 0.5, 0), core = make(tube, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.5, 1.3) }), false), glow = make(tube, new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 0.08, 0.03), transparent: true, opacity: 0.5, depthWrite: false }), false); g.add(core, glow);
    const bands = {}; for (const [k, i] of giant ? [['left', 6], ['right', 8]] : []) { const o = new THREE.Group(); for (const z of [-0.95, -0.3, 0.35]) { const m = make(new THREE.BoxGeometry(0.88, 0.88, 0.16), beam, false); m.position.z = z; o.add(m); } movers[i].add(o); bands[k] = o; } let eyes = giant ? giant.children.slice(-2) : [], muzzle = null;
    if (!giant) { // the gun gets a red sight on top, and a barrel that glows before it fires
      const o = new THREE.Group(), lens = make(new THREE.OctahedronGeometry(0.42, 0), beam, false), foot = make(new THREE.BoxGeometry(0.5, 1.3, 0.8), inkFlat); lens.position.set(0, 3.1, 1); foot.position.set(0, 2.2, 0.6); o.add(lens, foot); muzzle = make(new THREE.BoxGeometry(2.46, 2.46, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 0.12, 0.04), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }), false); muzzle.position.z = 6.1; o.add(muzzle); g.add(o); eyes = [lens]; muzzle.userData.o = o;
    }
    fight = { ring, wall, core, glow, bands, eyes, muzzle };
  }
  for (const s of map.solids) if (s.kind === 'window') { // thick glass in a black frame: you see the other side, but you cannot get there
    const m = make(new THREE.BoxGeometry(s.h[0] * 2, s.h[1] * 2, s.h[2] * 2), pane, false); m.position.set(...s.c); m.renderOrder = 2; g.add(m);
    for (let z = -s.h[2]; z <= s.h[2] + 0.01; z += (s.h[2] * 2) / 5) { const p = make(new THREE.BoxGeometry(s.h[0] * 2 + 0.1, s.h[1] * 2, 0.14), inkFlat); p.position.set(s.c[0], s.c[1], s.c[2] + z); g.add(p); }
    for (const y of [0.05, s.h[1] * 2 - 0.05]) { const p = make(new THREE.BoxGeometry(s.h[0] * 2 + 0.1, 0.1, s.h[2] * 2), inkFlat); p.position.set(s.c[0], y, s.c[2]); g.add(p); }
  }
  for (const s of map.solids) if (s.kind === 'mirror') { // chrome in a black frame
    const o = new THREE.Group(), m = make(new THREE.BoxGeometry(s.h[0] * 2, s.h[1] * 2, s.h[2] * 2), chrome); o.add(m); for (const x of [-1, 1]) { const p = make(new THREE.BoxGeometry(0.16, s.h[1] * 2, s.h[2] * 2 + 0.12), inkFlat); p.position.x = x * s.h[0]; o.add(p); }
    for (const y of [-1, 1]) { const p = make(new THREE.BoxGeometry(s.h[0] * 2, 0.16, s.h[2] * 2 + 0.12), inkFlat); p.position.y = y * (s.h[1] - 0.08); o.add(p); } o.position.set(...s.c); o.rotation.y = s.a || 0; g.add(o);
  }
  const switches = map.switches.map((q) => { const o = new THREE.Group(), a = make(new THREE.OctahedronGeometry(0.62, 0), inkFlat), r = make(new THREE.TorusGeometry(0.95, 0.045, 4, 4), inkFlat); o.add(a, r); o.position.set(...q.p); o.userData = { a, r, on: 0 }; g.add(o); return o; });
  const trips = map.trips.map((q) => { const m = make(new THREE.CylinderGeometry(0.035, 0.035, 1, 5).translate(0, 0.5, 0), beam, false), e = [0, 1].map(() => { const x = make(new THREE.BoxGeometry(0.3, 0.3, 0.3), inkFlat); g.add(x); return x; }); g.add(m); return { m, e }; });
  const wells = map.wells.map((q) => {
    const o = new THREE.Group(), core = make(new THREE.IcosahedronGeometry(0.72, 3), new THREE.MeshBasicMaterial({ color: 0x030304 }), false); o.add(core); const rings = [1.15, 1.7, 2.5].map((r, i) => { const m = make(new THREE.TorusGeometry(r, 0.05 - i * 0.012, 4, 48), i ? cord : inkFlat, false); m.rotation.x = 1.2 + i * 0.25; o.add(m); return m; });
    const reach = make(new THREE.IcosahedronGeometry(q.r, 2), new THREE.MeshBasicMaterial({ color: 0x17181c, wireframe: true, transparent: true, opacity: 0.045, depthWrite: false }), false); o.add(reach); o.position.set(...q.p); o.userData = { rings, reach }; g.add(o); return o;
  });
  const fuses = map.fuses.map((f) => { const bits = f.path.slice(1).map((p, i) => { const a = make(new THREE.CylinderGeometry(0.05, 0.05, 1, 5).translate(0, 0.5, 0), cord, false), b = make(new THREE.CylinderGeometry(0.028, 0.028, 1, 5).translate(0, 0.5, 0), burnt, false); g.add(a, b); return { a, b }; }), spark = make(new THREE.OctahedronGeometry(0.24, 0), sparkMat, false), end = make(new THREE.CylinderGeometry(0.17, 0.17, 0.45, 9), inkFlat); { const [x, , z] = f.path[f.path.length - 1]; end.position.set(x, 0.23, z); } g.add(spark, end); return { bits, spark, end }; });
  const glass = map.glass.map((q) => {
    const m = make(new THREE.BoxGeometry(q.h[0] * 2, q.h[1] * 2, q.h[2] * 2), pane, false); m.position.set(...q.c);
    const e = new THREE.EdgesGeometry(m.geometry); own.push(e); m.add(new THREE.LineSegments(e, frame)); m.renderOrder = 2; g.add(m); return m;
  });
  const barrels = map.barrels.map((q) => {
    const o = new THREE.Group(), m = make(new THREE.CylinderGeometry(0.36, 0.36, 1.05, 9), inkFlat); m.position.y = 0.53;
    const r = make(new THREE.CylinderGeometry(0.372, 0.372, 0.13, 9), white); r.position.y = 0.72; o.add(m, r);
    o.position.set(...q); g.add(o); return o;
  });
  const portals = map.portals.map((p) => {
    const o = new THREE.Group(), mat = gate(p.pair); own.push(mat);
    const d = make(new THREE.CircleGeometry(1.45, 48), mat, false), r = make(new THREE.TorusGeometry(1.5, 0.11, 6, 40), inkFlat);
    d.rotation.y = r.rotation.y = Math.PI; o.add(d, r); o.position.set(...p.p); o.rotation.y = p.yaw; g.add(o); o.userData.mat = mat; return o;
  });
  const rings = map.rings.map((p) => {
    const o = new THREE.Group(), r = make(new THREE.TorusGeometry(1.3, 0.085, 6, 32), inkFlat), k = make(new THREE.TorusGeometry(1.02, 0.028, 4, 3), inkFlat);
    o.add(r, k); o.position.set(...p.p); o.rotation.order = 'YXZ'; o.rotation.set(p.pitch, p.yaw, 0); g.add(o); o.userData.k = k; return o;
  });
  return {
    group: g, glass, barrels,
    sync(sim) {
      map.moving.forEach((s, i) => { movers[i].position.set(...s.c); if (s.ax) movers[i].rotation[s.ax] = s.a; });
      const S = sim.s, t = S.t;
      if (fight) {
        const B = S.boss, w = S.result ? [] : warnings(S), swat = w.find((q) => q.k === 'swat'), ray = w.find((q) => q.k === 'beam'), R = S.result ? null : B.ring;
        if (fight.muzzle) { const o = fight.muzzle.userData.o, c = map.moving[4].c, q = w.find((x) => x.k === 'blast'); o.position.set(c[0], c[1], c[2] + 0.5); o.visible = !B.gone; fight.muzzle.material.opacity = q ? (q.on > 1 ? 0.95 : 0.08 + 0.5 * q.on * q.on) : 0; }
        else for (const k of ['left', 'right']) { fight.bands[k].visible = !!swat && B.act.part === k && (swat.on > 1 || (swat.on * 5) % 1 < 0.75); }
        fight.ring.visible = !!R; if (R) { fight.ring.position.set(R.p[0], 0.03, R.p[2]); fight.ring.scale.set(R.r, 1, R.r); fight.wall.material.opacity = 0.38 * (1 - (R.r / FIGHT.stomp.reach) ** 3); }
        const on = !!ray && ray.on > 1; fight.core.visible = on; fight.glow.visible = !!ray; if (ray) { rod(fight.glow, ray.p, ray.to); const r = on ? 0.3 + Math.sin(t * 90) * 0.04 : 0.012 + 0.016 * ray.on; fight.glow.scale.x = fight.glow.scale.z = r; if (on) { rod(fight.core, ray.p, ray.to); fight.core.scale.x = fight.core.scale.z = 0.1; } }
        for (const e of fight.eyes) e.scale.setScalar(ray ? 1.2 + Math.min(1, ray.on) * 1.3 : 1);
      }
      switches.forEach((o, i) => { const u = o.userData; u.on += ((S.sw[i] ? 1 : 0) - u.on) * 0.2; u.a.rotation.y = t * 1.3; u.r.rotation.z = t * 0.8; u.a.scale.setScalar(1 - u.on * 0.75); u.r.scale.setScalar(1 + u.on * 0.7); u.r.visible = u.on < 0.96; });
      trips.forEach((o, i) => { const [a, b] = sim.wire(i); rod(o.m, a, b); o.m.visible = S.trip[i] <= 0 || (S.trip[i] * 20) % 2 < 1; o.e[0].position.set(...a); o.e[1].position.set(...b); });
      wells.forEach((o) => o.userData.rings.forEach((r, i) => { r.rotation.z = t * (1.6 - i * 0.4); r.rotation.y = Math.sin(t * 0.7 + i) * 0.3; }));
      fuses.forEach((o, i) => { const f = map.fuses[i], at = S.fuse[i]; if (at >= 0) o.at = at; o.spark.visible = at >= 0; if (at >= 0) { o.spark.position.set(...sim.sparkAt(i)); o.spark.rotation.set(t * 9, t * 7, 0); o.spark.scale.setScalar(0.8 + Math.sin(t * 40) * 0.3); }
        o.bits.forEach((q, k) => { const l = f.at[k + 1] - f.at[k], u = Math.max(0, Math.min(1, ((o.at || 0) - f.at[k]) / l)), A = f.path[k], B = f.path[k + 1], M = A.map((v, j) => v + (B[j] - v) * u); q.a.visible = u < 0.999; q.b.visible = u > 0.001; if (q.a.visible) rod(q.a, M, B); if (q.b.visible) rod(q.b, A, M); }); });
      glass.forEach((m, i) => { m.visible = !sim.s.glass[i]; });
      barrels.forEach((m, i) => { const v = sim.s.barrels[i]; m.visible = v >= 0; m.scale.setScalar(v > 0 ? 1.12 : 1); });
      portals.forEach((p) => { p.userData.mat.uniforms.t.value = sim.s.t; });
      rings.forEach((r, i) => { const used = sim.s.rings[i] > 0; r.userData.k.rotation.z = sim.s.t * 2.2; r.scale.setScalar(used ? 1.25 - 0.2 * sim.s.rings[i] : 1); });
    },
    fall(fx) { // a boss comes apart
      map.moving.forEach((s, i) => { const c = movers[i].position.toArray(); if (s.kind !== 'limb' || c[1] < -50 || !movers[i].visible) return; movers[i].visible = false; const n = Math.min(60, 14 + s.h[0] * s.h[1] * s.h[2] * 12); for (let k = 0; k < 3; k++) { const p = c.map((v, j) => v + (Math.random() - 0.5) * s.h[j] * 1.4); fx.burst(fx.ink, p, [0, 0.4, 0], n / 3, 6, 0.42, 0); fx.burst(fx.red, p, [0, 0.4, 0], n, 7, 0.2, 0); } });
    },
    dispose() { own.forEach((x) => x.dispose()); },
  };
}
export { inkFlat, paper };
