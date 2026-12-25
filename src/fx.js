// Everything that breaks, trails or flashes. All of it runs on game time, so debris hangs in the air when time slows.
import * as THREE from 'three';
import { env } from './world.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), AX = new THREE.Vector3();
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a)), sr = (a) => (Math.random() - 0.5) * 2 * a;

function chunk(flat) { // an irregular splinter
  const v = flat ? [[-0.6, -0.5, 0], [0.7, -0.3, 0], [0.1, 0.8, 0], [0, 0, 0.06]] : [[-0.5, -0.4, -0.3], [0.6, -0.3, -0.2], [0, 0.75, -0.05], [0.05, -0.05, 0.55]];
  const f = [0, 2, 1, 0, 1, 3, 1, 2, 3, 2, 0, 3], g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(f.flatMap((i) => v[i]), 3)); g.computeVertexNormals(); return g;
}

class Shards {
  constructor(scene, n, mat, flat = false, shadow = true) {
    this.n = n; this.i = 0; this.live = 0; this.m = new THREE.InstancedMesh(chunk(flat), mat, n); this.m.frustumCulled = false; this.m.castShadow = shadow;
    this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.ax = new Float32Array(n * 3); this.a = new Float32Array(n); this.w = new Float32Array(n);
    this.s = new Float32Array(n * 3); this.life = new Float32Array(n); this.fl = new Float32Array(n); this.rest = new Uint8Array(n);
    this.m.count = 0; this.m.visible = false; this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(this.m);
  }
  add(x, y, z, vx, vy, vz, size, life, floor) {
    const i = this.i; this.i = (i + 1) % this.n; const k = i * 3;
    this.p[k] = x; this.p[k + 1] = y; this.p[k + 2] = z; this.v[k] = vx; this.v[k + 1] = vy; this.v[k + 2] = vz;
    AX.set(sr(1), sr(1), sr(1)).normalize(); this.ax[k] = AX.x; this.ax[k + 1] = AX.y; this.ax[k + 2] = AX.z; this.a[i] = rnd(6.3); this.w[i] = sr(11);
    this.s[k] = size * rnd(0.6, 1.3); this.s[k + 1] = size * rnd(0.6, 1.7); this.s[k + 2] = size * rnd(0.5, 1.1); this.life[i] = life * rnd(0.7, 1.2); this.fl[i] = floor; this.rest[i] = 0;
  }
  clear() { this.life.fill(0); this.m.count = 0; this.m.visible = false; }
  update(dt, sim) {
    let c = 0; // the living are packed at the front, and only those are drawn
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      const k = i * 3; this.life[i] -= dt;
      if (this.life[i] <= 0) continue;
      if (!this.rest[i]) {
        const p = this.p, v = this.v; v[k + 1] -= 11 * dt; const drag = Math.exp(-0.7 * dt); v[k] *= drag; v[k + 2] *= drag;
        p[k] += v[k] * dt; p[k + 1] += v[k + 1] * dt; p[k + 2] += v[k + 2] * dt; this.a[i] += this.w[i] * dt;
        if (p[k + 1] < this.fl[i] + 0.03 && v[k + 1] < 0) {
          const f = sim ? sim.floorAt(p[k], this.fl[i], p[k + 2]) : this.fl[i];
          if (f < this.fl[i] - 0.05) this.fl[i] = Math.max(f, -40);
          else { p[k + 1] = this.fl[i] + 0.03; v[k + 1] *= -0.32; v[k] *= 0.55; v[k + 2] *= 0.55; this.w[i] *= 0.5; if (Math.abs(v[k + 1]) < 0.35) this.rest[i] = 1; }
        }
      }
      const z = Math.min(1, this.life[i] / 0.7);
      P.set(this.p[k], this.p[k + 1], this.p[k + 2]); AX.set(this.ax[k], this.ax[k + 1], this.ax[k + 2]); Q.setFromAxisAngle(AX, this.a[i]); S.set(this.s[k] * z, this.s[k + 1] * z, this.s[k + 2] * z);
      this.m.setMatrixAt(c++, M.compose(P, Q, S));
    }
    this.m.count = c; this.m.visible = c > 0; if (c) { const a = this.m.instanceMatrix; a.clearUpdateRanges(); a.addUpdateRange(0, c * 16); a.needsUpdate = true; }
  }
}

class Trail { // a camera-facing ribbon through the last positions of the bullet
  constructor(scene, n, color, width) {
    this.n = n; this.w = width; this.pts = []; const g = (this.g = new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('al', new THREE.BufferAttribute(new Float32Array(n * 2), 1));
    const ix = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(ix);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(color) } }, vertexShader: 'attribute float al;varying float a;void main(){a=al;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float a;uniform vec3 c;void main(){gl_FragColor=vec4(c,a);}' }));
    this.m.frustumCulled = false; this.m.renderOrder = 3; scene.add(this.m);
  }
  push(p) { const l = this.pts[0]; if (l && l !== null && l.distanceToSquared(p) < 0.03) return; this.pts.unshift(p.clone()); if (this.pts.length > this.n) this.pts.pop(); }
  cut() { this.pts.length = 0; }
  update(cam, head, fade = 1, near = 0.5) {
    const L = head ? [head, ...this.pts] : this.pts, n = Math.min(L.length, this.n); this.m.visible = n > 2 && fade > 0; if (!this.m.visible) return;
    const a = this.g.attributes.position.array, b = this.g.attributes.al.array, d = P, s = S, e = AX;
    for (let i = 0; i < n; i++) {
      d.copy(L[Math.max(0, i - 1)]).sub(L[Math.min(n - 1, i + 1)]); e.copy(cam.position).sub(L[i]); const far = e.length(); s.crossVectors(d, e).normalize(); const t = i / (n - 1), w = this.w * (0.35 + 0.9 * t) ; s.multiplyScalar(w);
      a[i * 6] = L[i].x + s.x; a[i * 6 + 1] = L[i].y + s.y; a[i * 6 + 2] = L[i].z + s.z; a[i * 6 + 3] = L[i].x - s.x; a[i * 6 + 4] = L[i].y - s.y; a[i * 6 + 5] = L[i].z - s.z;
      b[i * 2] = b[i * 2 + 1] = Math.min(1, i / 5) * (1 - t) * near * fade * Math.min(1, Math.max(0, (far - 0.5) / 1.5));
    }
    this.g.setDrawRange(0, (n - 1) * 6); this.g.attributes.position.needsUpdate = true; this.g.attributes.al.needsUpdate = true;
  }
}

export class FX {
  constructor(scene) {
    this.scene = scene;
    const red = new THREE.MeshStandardMaterial({ color: 0xe00d04, emissive: 0xff1004, emissiveIntensity: 0.12, roughness: 0.3, metalness: 0.25, flatShading: true, envMap: env.value, envMapIntensity: 0.7 });
    this.red = new Shards(scene, 4200, red); this.ink = new Shards(scene, 900, new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.3, metalness: 0.35, flatShading: true, envMap: env.value }));
    this.white = new Shards(scene, 260, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, flatShading: true }));
    this.glass = new Shards(scene, 1100, new THREE.MeshStandardMaterial({ color: 0xa9bac6, transparent: true, opacity: 0.5, roughness: 0.05, metalness: 0.3, flatShading: true }), true, false);
    this.trail = new Trail(scene, 150, 0x0a0a0c, 0.05); this.heat = new Trail(scene, 40, 0xff2010, 0.034);
    this.greens = Array.from({ length: 3 }, () => Object.assign(new Trail(scene, 110, 0x00a63e, 0.085), { id: 0, fade: 0 })); // the path of a returned bullet
    this.cuts = Array.from({ length: 8 }, () => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })); m.visible = false; m.userData = { t: 9 }; m.renderOrder = 4; scene.add(m); return m; }); this.ci = 0;
    this.lamp = new THREE.PointLight(0xff1a08, 0, 15, 1.5); scene.add(this.lamp); // red light that washes over the white room on a kill
    this.tr = new THREE.InstancedMesh(new THREE.ConeGeometry(0.05, 1, 5).translate(0, -0.5, 0), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.7, depthWrite: false }), 40); this.hot = new THREE.Color(1.6, 0.05, 0.02); this.lime = new THREE.Color(0.0, 0.62, 0.14); for (let i = 0; i < 40; i++) this.tr.setColorAt(i, this.hot);
    this.sl = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.075, 0), new THREE.MeshStandardMaterial({ color: 0x101012, roughness: 0.3, metalness: 0.6 }), 40);
    this.ls = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 4).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.05, 0.02), transparent: true, opacity: 0.55, depthWrite: false, fog: false }), 24);
    for (const m of [this.tr, this.sl, this.ls]) { m.frustumCulled = false; m.count = 0; scene.add(m); } this.sl.castShadow = true;
    this.waves = Array.from({ length: 12 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 56), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.visible = false; m.userData = { t: 1, d: 1, r: 1 }; scene.add(m); return m; }); this.wi = 0;
    this.balls = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })); m.visible = false; m.userData = { t: 1 }; scene.add(m); return m; }); this.bi = 0;
  }
  ghosts(twin, rival, cam) { // the paths of your reflection and of the other bullet
    this.pair ||= [new Trail(this.scene, 90, 0xffffff, 0.06), new Trail(this.scene, 90, 0xf41d0c, 0.12)];
    [twin, rival].forEach((p, i) => { const t = this.pair[i]; if (p) t.push(new THREE.Vector3(...p)); else if (t.pts.length) t.pts.pop(); t.update(cam, p ? new THREE.Vector3(...p) : null, 1, i ? 0.85 : 0.5); });
  }
  // the cut: a blade of light along the bullet's path through the target
  cut(p, d, len = 5.5, green = false) { const m = this.cuts[this.ci++ % 8]; m.position.set(...p); P.set(p[0] + d[0], p[1] + d[1], p[2] + d[2]); m.lookAt(P); m.userData = { t: 0, len, green }; m.visible = true; }
  glow(p, k = 90, green = false) { this.lamp.color.set(green ? 0x00d050 : 0xff1a08); this.lamp.position.set(...p); this.lamp.intensity = Math.max(this.lamp.intensity, k); }
  clear() { this.lamp.intensity = 0; this.heat.cut(); for (const t of this.greens) { t.cut(); t.id = 0; t.fade = 0; } for (const t of this.pair || []) t.cut(); for (const m of this.cuts) m.visible = false; for (const s of [this.red, this.ink, this.white, this.glass]) s.clear(); this.trail.cut(); for (const m of [...this.waves, ...this.balls]) { m.visible = false; m.userData.t = 9; } }
  wave(p, r, d, color, n) { const m = this.waves[this.wi++ % this.waves.length]; m.position.set(...p); m.material.color.set(color); m.userData = { t: 0, d, r }; m.visible = true; if (n) { P.set(p[0] + n[0], p[1] + n[1], p[2] + n[2]); m.lookAt(P); m.userData.fix = 1; } }
  figure(fig, d, at, power = 1, pool = this.red, list = fig.parts) { // break a figure exactly where its limbs were
    fig.g.updateMatrixWorld(true); const floor = fig.type === 'drone' ? fig.g.position.y - 0.5 : fig.g.position.y;
    for (const o of list) {
      if (!o.visible) continue; const v = o.geometry.attributes.position, n = Math.min(24, 8 + Math.round(v.count / 6));
      for (let i = 0; i < n; i++) {
        const a = (Math.random() * v.count) | 0, b = (Math.random() * v.count) | 0, t = Math.random();
        P.set(v.getX(a) * t + v.getX(b) * (1 - t), v.getY(a) * t + v.getY(b) * (1 - t), v.getZ(a) * t + v.getZ(b) * (1 - t)).applyMatrix4(o.matrixWorld);
        const x = P.x - at[0], y = P.y - at[1], z = P.z - at[2], l = Math.hypot(x, y, z) + 0.15, k = (2.4 / (0.35 + l)) * power, u = rnd(1.5, 7) * power / (0.6 + l * 0.8);
        pool.add(P.x, P.y, P.z, (x / l) * k + d[0] * u + sr(0.9), (y / l) * k + d[1] * u + rnd(0.3, 2.2), (z / l) * k + d[2] * u + sr(0.9), i ? rnd(0.04, 0.14) : rnd(0.16, 0.26), 5.5, floor);
      }
    }
  }
  pane(g, p, d) {
    const n = Math.min(260, 60 + g.h[0] * g.h[1] * g.h[2] * 900);
    for (let i = 0; i < n; i++) {
      const near = i < n * 0.35, x = near ? p[0] + sr(0.8) : g.c[0] + sr(g.h[0]), y = near ? p[1] + sr(0.8) : g.c[1] + sr(g.h[1]), z = near ? p[2] + sr(0.8) : g.c[2] + sr(g.h[2]);
      const X = Math.min(g.c[0] + g.h[0], Math.max(g.c[0] - g.h[0], x)), Y = Math.min(g.c[1] + g.h[1], Math.max(0.05, y)), Z = Math.min(g.c[2] + g.h[2], Math.max(g.c[2] - g.h[2], z));
      const l = Math.hypot(X - p[0], Y - p[1], Z - p[2]), k = 7 * Math.exp(-l * 0.9);
      this.glass.add(X, Y, Z, d[0] * k * rnd() + sr(0.7), d[1] * k * rnd() + sr(0.5) + k * 0.1, d[2] * k * rnd() + sr(0.7), rnd(0.06, 0.26), 3.2, 0);
    }
  }
  burst(pool, p, n, count, sp, size, floor = 0) { for (let i = 0; i < count; i++) pool.add(p[0], p[1], p[2], n[0] * rnd(sp) + sr(sp * 0.5), n[1] * rnd(sp) + sr(sp * 0.5) + 0.6, n[2] * rnd(sp) + sr(sp * 0.5), rnd(size * 0.5, size), 2.2, Math.min(floor, p[1])); }
  boom(p) { const m = this.balls[this.bi++ % 4]; m.position.set(...p); m.userData.t = 0; m.visible = true; this.wave(p, 6, 0.5, 0x0b0b0d); this.wave(p, 4.4, 0.35, 0xff2010); this.burst(this.ink, p, [0, 0.7, 0], 70, 9, 0.17); this.burst(this.white, p, [0, 0.6, 0], 40, 8, 0.1); }
  update(dt, sim, cam, real = dt) {
    this.lamp.intensity *= Math.exp(-9 * real); if (this.lamp.intensity < 0.05) this.lamp.intensity = 0;
    for (const m of this.cuts) { if (!m.visible) continue; const u = m.userData; u.t += real / 0.3; if (u.t >= 1) { m.visible = false; continue; } const w = 0.045 * (1 - u.t) ** 2; m.scale.set(w, w, u.len * (0.5 + 0.5 * (1 - (1 - u.t) ** 4))); m.material.opacity = 1 - u.t * u.t; if (u.t < 0.25) m.material.color.setRGB(1, 1, 1); else if (u.green) m.material.color.setRGB(0, 0.62, 0.14); else m.material.color.setRGB(1.6, 0.08, 0.03); }
    for (const s of [this.red, this.ink, this.white, this.glass]) s.update(dt, sim);
    for (const m of this.waves) { if (!m.visible) continue; const u = m.userData; u.t += dt / u.d; if (u.t >= 1) { m.visible = false; continue; } const e = 1 - (1 - u.t) ** 3; m.scale.setScalar(Math.max(0.01, u.r * e)); m.material.opacity = (1 - u.t) * 0.6; if (!u.fix) m.quaternion.copy(cam.quaternion); }
    for (const m of this.balls) { if (!m.visible) continue; m.userData.t += dt / 0.32; const t = m.userData.t; if (t >= 1) { m.visible = false; continue; } m.scale.setScalar(0.6 + 3.4 * (1 - (1 - t) ** 3)); m.material.opacity = (1 - t) * 0.95; m.material.color.setRGB(2 - t, 1.9 * (1 - t) ** 2, 1.8 * (1 - t) ** 3); }
    const eb = sim.s.eb, up = new THREE.Vector3(0, 1, 0); let n = Math.min(40, eb.length); this.tr.count = this.sl.count = n;
    for (let i = 0; i < n; i++) { const e = eb[i]; P.set(...e.p); Q.setFromUnitVectors(up, AX.set(...e.d)); const big = e.slug ? 3.4 : e.you || e.back ? 1.7 : 1; this.tr.setColorAt(i, e.back ? this.lime : this.hot); this.sl.setMatrixAt(i, M.compose(P, Q, S.set(big, 1.7 * big, big))); this.tr.setMatrixAt(i, M.compose(P, Q, S.set(big, Math.min(e.bolt ? 14 : e.slug ? 2.2 : e.you || e.back ? 5.5 : 4, e.age * e.sp + 0.05), big))); }
    for (const e of eb) if (e.back && !this.greens.some((t) => t.id === e.id)) { const t = this.greens.find((x) => !x.id) || this.greens[0]; t.cut(); t.id = e.id; t.fade = 1; }
    for (const t of this.greens) { // draw the green path, and let it fade once the bullet has landed
      if (!t.id) { t.m.visible = false; continue; } const e = eb.find((x) => x.id === t.id); if (e) t.push(new THREE.Vector3(...e.p)); else if ((t.fade -= real / 0.9) <= 0) { t.id = 0; t.cut(); }
      t.update(cam, e ? new THREE.Vector3(...e.p) : null, Math.max(0, t.fade), 0.95);
    }
    this.tr.instanceColor.needsUpdate = true; this.tr.instanceMatrix.needsUpdate = this.sl.instanceMatrix.needsUpdate = true;
  }
  lasers(list) { // [from, to, strength]
    const up = new THREE.Vector3(0, 1, 0); this.ls.count = Math.min(24, list.length);
    for (let i = 0; i < this.ls.count; i++) { const [a, b, k] = list[i]; P.set(...a); AX.set(...b).sub(P); const l = AX.length(); Q.setFromUnitVectors(up, AX.normalize()); const w = 0.002 + 0.007 * k; this.ls.setMatrixAt(i, M.compose(P, Q, S.set(w, l, w))); }
    this.ls.instanceMatrix.needsUpdate = true;
  }
}
