// Builds what you see of a level: white boxes with baked soft shadows, plus glass, black movers, barrels, gates and rings.
import * as THREE from 'three';

const PAPER = 0xf2f3f5;
// A tiny studio (white walls, two bright strips) that black and red surfaces reflect, so their facets catch the light.
export const env = { value: null };
export function makeEnv(renderer) {
  const s = new THREE.Scene(), box = (w, h, d, x, y, z, v) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); };
  box(20, 12, 20, 0, 4, 0, 0.42); box(20, 0.1, 20, 0, -1.9, 0, 0.75); box(9, 0.2, 3, 0, 9, 3, 7); box(0.2, 5, 7, -9, 5, -1, 4); box(0.2, 3, 3, 9, 3, 4, 2.4);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.03).texture; p.dispose();
  for (const m of [ink, inkFlat]) { m.envMap = t; m.needsUpdate = true; } pane.envMap = t; env.value = t; return t;
}

// 24 fixed directions spread over a hemisphere, used to measure how enclosed each point is
const DIRS = Array.from({ length: 24 }, (_, i) => {
  const u = (i + 0.5) / 24, a = i * 2.39996, r = Math.sqrt(u);
  return [Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(1 - u)];
});
function hit(boxes, ox, oy, oz, dx, dy, dz, far) {
  let best = far;
  for (const b of boxes) {
    let t0 = 0, t1 = best, ok = true;
    for (let i = 0; i < 3; i++) {
      const o = (i === 0 ? ox : i === 1 ? oy : oz) - b.c[i], d = i === 0 ? dx : i === 1 ? dy : dz;
      if (Math.abs(d) < 1e-7) { if (Math.abs(o) > b.h[i]) { ok = false; break; } continue; }
      let a = (-b.h[i] - o) / d, c = (b.h[i] - o) / d; if (a > c) { const s = a; a = c; c = s; }
      if (a > t0) t0 = a; if (c < t1) t1 = c;
      if (t0 > t1) { ok = false; break; }
    }
    if (ok) best = t0;
  }
  return best;
}
const inside = (boxes, p) => boxes.some((b) => Math.abs(p[0] - b.c[0]) < b.h[0] - 0.001 && Math.abs(p[1] - b.c[1]) < b.h[1] - 0.001 && Math.abs(p[2] - b.c[2]) < b.h[2] - 0.001);

function bake(map, kinds) { // one mesh for all static boxes, with the enclosure stored as vertex colour
  const pos = [], nor = [], col = [], idx = [], all = map.solids.filter((b) => !b.m), FAR = 4.5;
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
      const ao = [];
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const p = [0, 0, 0]; p[ax] = b.c[ax] + sg * b.h[ax]; p[u] = b.c[u] - b.h[u] + (2 * b.h[u] * i) / nu; p[v] = b.c[v] - b.h[v] + (2 * b.h[v] * j) / nv;
        pos.push(...p); nor.push(...n);
        const o = p.slice(); o[ax] += sg * 0.03;
        if (inside(near, o)) { ao.push(-1); continue; }
        let sum = 0;
        for (const d of DIRS) { const w = [0, 0, 0]; w[u] = d[0]; w[v] = d[1]; w[ax] = d[2] * sg; sum += hit(near, o[0], o[1], o[2], w[0], w[1], w[2], FAR) / FAR; }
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

const paper = new THREE.MeshStandardMaterial({ color: PAPER, vertexColors: true, roughness: 0.92, metalness: 0 });
paper.onBeforeCompile = (s) => { // thin panel lines every 2 m: without them you cannot feel your speed in a white room
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vN2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;vN2=normal;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vW;varying vec3 vN2;
float ln(float x,float e,float w){float d=abs(fract(x/e-.5)-.5)*e;float f=max(fwidth(x),1e-4);return (1.-smoothstep(w,w+f*1.2,d))*clamp(w*3./f,0.,1.);}
float hs(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}`).replace('#include <color_fragment>', `#include <color_fragment>
vec3 q=abs(vN2);vec2 uv=q.y>.5?vW.xz:(q.x>.5?vW.zy:vW.xy);
float l=max(ln(uv.x,2.,.012),ln(uv.y,2.,.012));
vec2 cell=floor(uv/2.);float tone=(hs(cell)-.5)*.022;
diffuseColor.rgb*=1.-.2*l+tone+(hs(floor(uv*90.))-.5)*.014;`);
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

const cache = new Map();
export function buildWorld(map, key) {
  const g = new THREE.Group();
  if (!cache.has(key)) cache.set(key, [bake(map, ['floor', 'room']), bake(map, ['box'])]);
  const [room, boxes] = cache.get(key);
  const a = new THREE.Mesh(room, paper), b = new THREE.Mesh(boxes, paper);
  a.receiveShadow = b.receiveShadow = b.castShadow = true; g.add(a, b);
  const own = []; // geometry made for this instance, thrown away with it
  const make = (geo, mat, shadow = true) => { own.push(geo); const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = shadow; return m; };
  const movers = map.moving.map((s) => { const m = make(new THREE.BoxGeometry(s.h[0] * 2, s.h[1] * 2, s.h[2] * 2), ink); g.add(m); return m; });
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
      glass.forEach((m, i) => { m.visible = !sim.s.glass[i]; });
      barrels.forEach((m, i) => { const v = sim.s.barrels[i]; m.visible = v >= 0; m.scale.setScalar(v > 0 ? 1.12 : 1); });
      portals.forEach((p) => { p.userData.mat.uniforms.t.value = sim.s.t; });
      rings.forEach((r, i) => { const used = sim.s.rings[i] > 0; r.userData.k.rotation.z = sim.s.t * 2.2; r.scale.setScalar(used ? 1.25 - 0.2 * sim.s.rings[i] : 1); });
    },
    dispose() { own.forEach((x) => x.dispose()); },
  };
}
export { inkFlat };
