// Turns the state of the rules (sim.js) into a picture, and moves the camera.
import * as THREE from 'three';
import { buildWorld, inkFlat, makeEnv } from './world.js';
import { Figure, redMat, bulletMesh, pistol } from './actors.js';
import { FX } from './fx.js';
import { Post } from './post.js';
import { CFG, dirOf, yawOf } from './sim.js';

const V = (a) => new THREE.Vector3(a[0], a[1], a[2]), damp = (k, dt) => 1 - Math.exp(-k * dt);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class View {
  constructor(canvas) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }));
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = true;
    const s = (this.scene = new THREE.Scene()); s.background = new THREE.Color(0xe9ebee); s.fog = new THREE.Fog(0xe9ebee, 26, 92);
    this.cam = new THREE.PerspectiveCamera(78, 1, 0.03, 160); this.cam.rotation.order = 'YXZ'; s.add(this.cam);
    s.add(new THREE.HemisphereLight(0xffffff, 0xe4e6ea, 2.45));
    const sun = (this.sun = new THREE.DirectionalLight(0xfffaf4, 1.0)); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035; sun.shadow.radius = 3; s.add(sun, sun.target);
    makeEnv(r); this.fx = new FX(s); this.post = new Post(r); this.figs = new Map(); this.world = null;
    this.bullet = bulletMesh(); s.add(this.bullet); this.body = new Figure('body', inkFlat); s.add(this.body.g);
    this.hand = new THREE.Group(); const gun = (this.gun = pistol()), arm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.055, 0.42, 6).toNonIndexed(), inkFlat); arm.geometry.computeVertexNormals();
    arm.rotation.x = 1.25; arm.position.set(0.02, -0.15, 0.21); const fist = new THREE.Mesh(new THREE.IcosahedronGeometry(0.052, 0), inkFlat); fist.position.set(0, -0.062, 0.03); this.hand.add(gun, arm, fist); this.cam.add(this.hand);
    this.hand.traverse((o) => { o.castShadow = false; });
    this.q = { yaw: 0, pitch: 0, roll: 0, fov: 78, shake: 0, kick: 0, ret: 1 }; this.flash = 0; this.hurt = 0; this.dark = 0; this.calm = false; this.quality = 1; this.scale = 1; this.pos = new THREE.Vector3(); this.time = 0;
  }
  resize(w, h) {
    this.w = w; this.h = h; const pr = Math.min(devicePixelRatio || 1, 1.75) * this.scale; this.r.setPixelRatio(pr); this.r.setSize(w, h, false);
    this.post.size(Math.round(w * pr), Math.round(h * pr)); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }
  setQuality(scale, low) { if (scale === this.scale && low === this.low) return; this.scale = scale; this.low = low; this.post.samples(low ? 0 : 4); const n = low ? 1024 : 2048; if (this.sun.shadow.mapSize.x !== n) { this.sun.shadow.mapSize.set(n, n); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; } this.resize(this.w, this.h); }

  load(sim, key) {
    if (this.world) { this.scene.remove(this.world.group); this.world.dispose(); }
    for (const f of this.figs.values()) this.scene.remove(f.g); this.figs.clear(); this.fx.clear();
    this.world = buildWorld(sim.map, key); this.scene.add(this.world.group);
    const [W, H, D] = sim.size || sim.map.size, R = Math.hypot(W, D) / 2 + 1, c = this.sun.shadow.camera;
    this.sun.position.set(-R * 0.45, R * 1.5 + H, R * 0.62); this.sun.target.position.set(0, 0, 0); this.sun.target.updateMatrixWorld();
    c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = R * 3.4 + H * 2; c.updateProjectionMatrix();
    const b = sim.s.body; Object.assign(this.q, { yaw: b.yaw, pitch: b.pitch, roll: 0, fov: 78, shake: 0, kick: 0, ret: 1, blend: null }); this.hurt = 0; this.flash = 0; this.dark = 0; this.broken = false; this.last = null; this.orbit = null; this.inv = 0; this.sting = 0; this.rip = null; this.pos.set(b.p[0], b.p[1] + CFG.EYE, b.p[2]);
    this.syncFigures(sim, 0);
  }
  fig(e) { let f = this.figs.get(e.id); if (!f) { f = new Figure(e.type, redMat()); this.figs.set(e.id, f); this.scene.add(f.g); } return f; }

  handle(ev, sim) { // things that happened in the rules since the last frame
    const fx = this.fx, q = this.q;
    switch (ev.type) {
      case 'fire': fx.wave(ev.p, 0.7, 0.12, 0x0b0b0d); fx.trail.cut(); fx.heat.cut(); this.ripple(ev.p, 0.7); q.kick = 1; q.shake += 0.25; break;
      case 'hurt': fx.burst(fx.ink, ev.p, ev.d, 18, 5, 0.06); fx.wave(ev.p, 1.2, 0.2, 0xff2010); fx.glow(ev.p, 60); this.sting = 1; q.shake += 1.1; break;
      case 'kill': {
        const f = this.figs.get(ev.id); if (f) { const at = ev.by === 'bullet' && sim.s.b ? sim.s.b.p : [ev.p[0] - ev.d[0], ev.p[1] + 0.8, ev.p[2] - ev.d[2]]; f.g.visible = true; fx.figure(f, ev.d, at, ev.by === 'blast' ? 1.5 : 1); if (f.dark.length) fx.figure(f, ev.d, at, 0.8, fx.ink, f.dark); this.scene.remove(f.g); this.figs.delete(ev.id); }
        const mid = [ev.p[0], ev.p[1] + (ev.kind === 'drone' ? 0 : 1), ev.p[2]]; fx.wave(mid, 1.9 + ev.chain * 0.12, 0.24, 0xff2010); if (ev.by !== 'blast') fx.cut(mid, ev.d, 5 + Math.min(4, ev.chain * 0.5), ev.by === 'return'); fx.glow(mid, 48 + 8 * Math.min(8, ev.chain)); this.ripple(mid, 1); q.fov -= 7; q.shake += 0.42 + Math.min(0.3, ev.chain * 0.04); if (sim.level.endless ? ev.chain % 5 === 0 : !ev.left) this.inv = 1; this.killAt = mid; break;
      }
      case 'crack': { const f = this.figs.get(ev.id); if (f) { for (const p of f.plates) p.visible = true; fx.figure(f, ev.d, ev.p, 1, fx.ink, f.plates); } fx.wave(ev.p, 1.1, 0.18, 0x0b0b0d); this.flash = 0.2; q.shake += 0.4; break; }
      case 'blocked': fx.burst(fx.ink, ev.p, ev.n, 16, 5, 0.07); fx.wave(ev.p, 0.9, 0.16, 0x0b0b0d, ev.n); q.shake += 0.5; break;
      case 'glass': fx.pane(sim.map.glass[ev.id], ev.p, ev.d); q.shake += 0.12; break;
      case 'graze': fx.burst(fx.white, ev.p, ev.n, 9, 3.5, 0.05); fx.wave(ev.p, 0.4, 0.12, 0x222226, ev.n); q.shake += 0.16; break;
      case 'ceiling': fx.wave(ev.p, 1.4, 0.25, 0x9aa0a8, [0, -1, 0]); break;
      case 'parry': this.ripple(ev.p, 0.5); fx.glow(ev.p, 50); q.fov -= 4; fx.burst(fx.ink, ev.p, [0, 0.4, 0], 14, 5, 0.06); fx.burst(fx.red, ev.p, [0, 0.3, 0], 10, 4, 0.05); fx.wave(ev.p, 1.1, 0.18, 0xff2010); this.flash = Math.max(this.flash, 0.15); break;
      case 'perfect': fx.cut(ev.p, ev.d, 9, true); fx.glow(ev.p, 130, true); fx.wave(ev.p, 1.3, 0.25, 0x00a63e); fx.wave(ev.p, 3, 0.45, 0x00a63e); fx.burst(fx.white, ev.p, ev.d, 16, 7, 0.05); fx.burst(fx.ink, ev.p, ev.d, 8, 6, 0.05); this.ripple(ev.p, 1.5); this.flash = 0.55; q.fov -= 13; q.shake += 0.5; break;
      case 'boom': fx.boom(ev.p); fx.glow(ev.p, 200); this.ripple(ev.p, 1.6); q.shake += 1.1 / (1 + this.cam.position.distanceTo(V(ev.p)) * 0.08); break;
      case 'ring': this.ripple(ev.p, 0.6); q.fov += 14; fx.wave(ev.p, 2.4, 0.3, 0x0b0b0d); break;
      case 'portal': fx.trail.cut(); fx.heat.cut(); q.yaw = wrap(q.yaw + ev.turn); this.jump = true; this.flash = 0.35; break;
      case 'won': for (const e of ev.bullets) { fx.burst(fx.ink, e.p, e.d, 12, 4, 0.06, 0); fx.burst(fx.red, e.p, e.d, 10, 5, 0.05, 0); fx.wave(e.p, 0.9, 0.2, 0xff2010); } break; // their last bullets break with them
      case 'spent': fx.burst(fx.ink, ev.p, ev.n || [0, 0.5, 0], 22, 5, 0.06); if (ev.n) { fx.burst(fx.white, ev.p, ev.n, 26, 5, 0.09); fx.wave(ev.p, 0.8, 0.2, 0x0b0b0d, ev.n); } q.shake += 0.7; break;
      case 'eshot': { // muzzle flash: a blade of light towards the target, a red glow and a ring
        const to = ev.you && sim.s.b ? sim.s.b.p : [sim.s.body.p[0], sim.s.body.p[1] + 1.2, sim.s.body.p[2]], d = V(to).sub(V(ev.p)).normalize(); fx.cut(ev.p, [d.x, d.y, d.z], ev.you ? 1.8 : 1.3); fx.wave(ev.p, ev.you ? 0.9 : 0.65, 0.2, 0xff2010); fx.glow(ev.p, ev.you ? 40 : 26); fx.burst(fx.ink, ev.p, [d.x, d.y, d.z], 5, 5, 0.04, ev.p[1] - 1.4); break;
      }
      case 'near': q.shake += 0.3; fx.wave(ev.p, 0.7, 0.14, 0x0b0b0d); break;
      case 'eimpact': fx.burst(fx.white, ev.p, [0, 0.4, 0], 5, 2, 0.05); break;
      case 'spawn': fx.wave([ev.p[0], ev.p[1] + 0.05, ev.p[2]], 1.6, 0.5, 0xff2010, [0, 1, 0]); break;
      case 'lost': if (ev.why !== 'empty') { this.hurt = 1; q.shake += 1.2; const f = this.body; if (sim.s.mode === 'fly') { f.g.visible = true; fx.figure(f, [0, 0.4, 0.6], ev.p || [0, 1, 0], 1, fx.ink); } this.broken = true; } break;
    }
  }

  ripple(p, k) { const v = this.project(p); this.rip = { x: v.back ? 0.5 : v.x * 0.5 + 0.5, y: v.back ? 0.5 : v.y * 0.5 + 0.5, t: 0, k }; }

  syncFigures(sim, dt) {
    const s = sim.s, lines = [], chest = [s.body.p[0], s.body.p[1] + 1.2, s.body.p[2]];
    for (const e of s.en) {
      if (e.dead) continue; const f = this.fig(e); f.g.position.set(...e.p); f.g.rotation.y = e.yaw; e.lean = e.dv[0] > 0 ? -1 : 1; f.pose(e, s.t);
      f.g.scale.setScalar(e.spawn > 0 ? Math.max(0.01, 1 - (e.spawn / 1.1) ** 3) : 1);
      if (e.aim > 0.05 && f.gun && !s.result) { f.g.updateMatrixWorld(true); const p = new THREE.Vector3(0, 0.03, -0.2).applyMatrix4(f.gun.matrixWorld); const to = e.type === 'hunter' ? s.b?.p : chest; if (to) lines.push([[p.x, p.y, p.z], to, e.aim]); }
    }
    this.fx.lasers(lines); this.world.sync(sim);
  }

  // mode: 'play' follows the player, 'film' is the looser camera of replays and the menu
  update(sim, dt, real, { film = false, fast = 0, slow = 0, phase = null, phaseT = 0, win = null } = {}) {
    const s = sim.s, q = this.q, c = this.cam, b = s.b; this.time += real;
    this.syncFigures(sim, dt);
    let want, yaw, pitch, fov = 78, roll = 0, k = 1;
    const eye = V(s.body.p); eye.y += CFG.EYE;
    this.bullet.visible = !!b; const flying = !!b || phase === 'impact';
    this.body.g.visible = (flying || film || phase === 'return') && !this.broken; if (this.body.g.visible) { this.body.g.position.set(...s.body.p); this.body.g.rotation.y = s.body.yaw; this.body.pose({ aim: 1, v: s.body.v, phase: 0, stun: 0 }, s.t); }
    if (b) {
      const p = V(b.p); this.bullet.position.copy(p); this.bullet.rotation.set(0, 0, 0); this.bullet.lookAt(p.x - b.d[0], p.y - b.d[1], p.z - b.d[2]); this.bullet.userData.spin.rotation.y = b.dist * 2.5; this.fx.trail.push(p); this.fx.heat.push(p);
      const T = film ? b.d : dirOf(b.yaw, b.pitch), ty = yawOf(T), tp = Math.asin(T[1]), r = film ? 7 : 20; const dy = wrap(ty - q.yaw);
      q.yaw = wrap(q.yaw + dy * damp(r, real)); q.pitch += (tp - q.pitch) * damp(r, real);
      const turn = wrap(yawOf(b.d) - ty); roll = THREE.MathUtils.clamp(film ? dy * 0.7 : -turn * 0.32, -0.42, 0.42);
      const d = V(dirOf(q.yaw, q.pitch)), back = (film ? 2.7 : 1.75) + fast * 0.35, up = film ? 0.55 : 0.42; want = p.clone().addScaledVector(d, -back); want.y += up;
      const o = want.clone().sub(p), len = o.length(); o.divideScalar(len); const free = sim.ray(b.p, [o.x, o.y, o.z], len + 0.2) - 0.2; if (free < len) want.copy(p).addScaledVector(o, Math.max(0.12, free)); want.y = Math.max(want.y, 0.12);
      yaw = q.yaw; pitch = q.pitch; fov = 80 + fast * 17; const flown = b.dist; if (flown < 2.2 && !film) { k = flown / 2.2; want.lerpVectors(eye, want, k * k * (3 - 2 * k)); }
      this.last = { p: want.clone(), yaw, pitch }; this.pos.copy(want); this.bullet.visible = this.pos.distanceTo(p) > 0.3;
    } else if (phase === 'impact' && this.last) { this.pos.copy(this.last.p); yaw = this.last.yaw; pitch = this.last.pitch; fov = 74; }
    else if (phase === 'return' && this.last) { const t = phaseT * phaseT * (3 - 2 * phaseT); this.pos.lerpVectors(this.last.p, eye, t); yaw = this.last.yaw + wrap(s.body.yaw - this.last.yaw) * t; pitch = this.last.pitch + (s.body.pitch - this.last.pitch) * t; fov = 78 + 34 * Math.sin(t * Math.PI); }
    else { this.pos.copy(eye); this.pos.y += Math.sin(this.time * 1.5) * 0.008; yaw = q.yaw = s.body.yaw; pitch = q.pitch = s.body.pitch; if (film) { const d = V(dirOf(yaw, 0)); this.pos.addScaledVector(d, -Math.min(2.4, sim.ray([eye.x, eye.y, eye.z], [-d.x, 0, -d.z], 3) - 0.3)); this.pos.y += 0.35; } }
    if (win) { // last kill: the camera lets go of the bullet and circles the wreckage
      const c0 = V(win.p); if (!this.orbit) { let best = null; for (const o of [0.8, -0.8, 1.6, -1.6, 2.6]) { const a = q.yaw + o, f = sim.ray(win.p, [Math.sin(a) * 0.96, 0.27, Math.cos(a) * 0.96], 4); if (!best || f > best.f + 0.3) best = { a, f }; } this.orbit = { ...best, from: this.pos.clone(), yaw, pitch, s: Math.sign(best.a - q.yaw) || 1 }; }
      const o = this.orbit, e = 1 - (1 - Math.min(1, win.t / 0.8)) ** 3, a = o.a + o.s * win.t * 0.3, r = Math.max(1.2, Math.min(3.6, o.f - 0.35)); this.pos.lerpVectors(o.from, c0.clone().add(new THREE.Vector3(Math.sin(a) * r, 0.27 * r, Math.cos(a) * r)), e);
      const d = c0.sub(this.pos).normalize(); yaw = o.yaw + wrap(yawOf([d.x, d.y, d.z]) - o.yaw) * e; pitch = o.pitch + (Math.asin(d.y) - o.pitch) * e; fov = 64; roll = 0.06 * o.s;
    }
    q.roll += (roll - q.roll) * damp(9, real); q.fov += (fov - q.fov) * damp(phase === 'return' ? 30 : 9, real); q.shake = Math.min(1.6, q.shake) * Math.exp(-5.5 * real); q.kick *= Math.exp(-9 * real);
    const sh = q.shake * (this.calm ? 0.25 : 1) * 0.028, t = this.time;
    c.position.copy(this.pos); c.rotation.set(pitch + Math.sin(t * 61) * sh, yaw + Math.sin(t * 53 + 1) * sh, q.roll + Math.sin(t * 47 + 2) * sh * 0.8); if (Math.abs(c.fov - q.fov) > 0.02) { c.fov = q.fov; c.updateProjectionMatrix(); } c.updateMatrixWorld();
    this.hand.visible = !film && !s.result && phase === null && !b; q.ret = this.hand.visible ? q.ret + (0 - q.ret) * damp(9, real) : 1;
    this.hand.position.set(0.17, -0.17 - q.ret * 0.3 + Math.sin(this.time * 1.3) * 0.003, -0.4 + q.kick * 0.09); this.hand.rotation.set(q.kick * 0.5 - q.ret * 1.1, 0.05, 0);
    this.fx.update(dt, sim, c, real); this.fx.trail.update(c, b ? V(b.p) : null, 1); this.fx.heat.update(c, b ? V(b.p) : null, 0.5 + fast);
    this.flash *= Math.exp(-11 * real); this.hurt += ((s.result === 'lost' && s.why !== 'empty' ? 0.55 : 0) - this.hurt) * damp(3, real);
    const u = this.post.u; u.speed.value += ((phase === 'return' ? 1.5 : flying ? 0.12 + fast * 0.88 : 0) * (this.calm ? 0.4 : 1) - u.speed.value) * damp(10, real); u.slow.value += (slow - u.slow.value) * damp(6, real);
    u.flash.value = this.calm ? this.flash * 0.25 : this.flash; u.hurt.value = this.hurt; u.dark.value = this.dark; this.sting = (this.sting || 0) * Math.exp(-5 * real); u.hurt.value = Math.max(this.hurt, this.sting * 0.6);
    this.inv = (this.inv || 0) - real / (film ? 0.16 : 0.3); u.inv.value = Math.max(0, Math.min(1, this.inv * 2)) * (this.calm ? 0 : 1);
    const rp = this.rip; if (rp && rp.t < 1) { rp.t += real / 0.45; u.rip.value.set(rp.x, rp.y, Math.min(1, rp.t)); u.ripk.value = rp.k * (1 - Math.min(1, rp.t)) * (this.calm ? 0.3 : 1); } else u.ripk.value = 0; u.t.value = this.time % 10; u.ab.value = this.calm ? 0.3 : 1;
  }
  render() { this.post.render(this.scene, this.cam); }
  project(p) { const v = V(p).project(this.cam), back = V(p).sub(this.cam.position).dot(new THREE.Vector3(0, 0, -1).applyQuaternion(this.cam.quaternion)) < 0; return { x: v.x, y: v.y, back }; }
}
