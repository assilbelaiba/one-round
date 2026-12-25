// The figures: red crystal people, the black body you leave behind, the pistol and the bullet itself.
import * as THREE from 'three';
import { inkFlat, env } from './world.js';

function crystal(rt, rb, h, seg, jit, sx = 1, sz = 1, seed = 1) { // a faceted, slightly broken prism
  let g = new THREE.CylinderGeometry(rt, rb, h, seg, 1); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.round(x * 97) * 7.1 + Math.round(y * 97) * 3.7 + Math.round(z * 97) * 5.3 + seed * 11.7;
    const r = (n) => { const v = Math.sin(k * n) * 4375.85; return (v - Math.floor(v) - 0.5) * jit; };
    p.setXYZ(i, (x + r(1.1)) * sx, y + r(2.3), (z + r(3.7)) * sz);
  }
  g = g.toNonIndexed(); g.computeVertexNormals(); return g;
}
const G = {
  head: crystal(0.075, 0.1, 0.27, 6, 0.035, 1, 1.15, 1), neck: crystal(0.05, 0.06, 0.1, 5, 0.01, 1, 1, 2),
  chest: crystal(0.235, 0.15, 0.4, 6, 0.045, 1.05, 0.68, 3), waist: crystal(0.14, 0.155, 0.2, 6, 0.025, 1.05, 0.75, 4),
  arm: crystal(0.068, 0.05, 0.3, 5, 0.02, 1, 1, 5), fore: crystal(0.055, 0.036, 0.3, 5, 0.016, 1, 1, 6), hand: crystal(0.045, 0.04, 0.1, 5, 0.014, 1, 1, 7),
  thigh: crystal(0.1, 0.068, 0.46, 5, 0.024, 1, 1, 8), shin: crystal(0.07, 0.042, 0.44, 5, 0.018, 1, 1, 9), foot: crystal(0.055, 0.065, 0.22, 5, 0.014, 1, 0.6, 10),
  blade: crystal(0.012, 0.05, 0.62, 4, 0.008, 1, 0.35, 11), core: new THREE.OctahedronGeometry(0.42, 0), fin: crystal(0.03, 0.13, 0.62, 4, 0.02, 1, 0.3, 12),
  plate: crystal(0.29, 0.2, 0.36, 6, 0.03, 1.02, 0.74, 13), helm: crystal(0.1, 0.135, 0.22, 6, 0.02, 1, 1.15, 14), pad: crystal(0.06, 0.12, 0.17, 5, 0.02, 1, 1, 15), greave: crystal(0.1, 0.07, 0.3, 5, 0.012, 1, 1, 16),
};
{ // the shield: a tall bent hexagon
  const s = new THREE.Shape([[-0.34, -0.7], [0.34, -0.7], [0.5, -0.45], [0.5, 0.5], [0.3, 0.74], [-0.3, 0.74], [-0.5, 0.5], [-0.5, -0.45]].map((p) => new THREE.Vector2(...p)));
  G.shield = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 }).toNonIndexed(); G.shield.computeVertexNormals();
}
export function pistol(mat = inkFlat) {
  const g = new THREE.Group(), box = (w, h, d, x, y, z, rx = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; g.add(m); return m; };
  g.userData.slide = box(0.036, 0.042, 0.23, 0, 0.034, -0.07); box(0.03, 0.03, 0.2, 0, 0.004, -0.06); box(0.032, 0.125, 0.052, 0, -0.06, 0.022, 0.24);
  box(0.008, 0.012, 0.012, 0, 0.06, -0.175); box(0.02, 0.012, 0.012, 0, 0.06, 0.035); box(0.01, 0.036, 0.008, 0, -0.022, -0.05, 0.3);
  return g;
}

export const redMat = () => {
  const m = new THREE.MeshStandardMaterial({ color: 0xe00d04, emissive: 0xff1004, emissiveIntensity: 0.1, roughness: 0.3, metalness: 0.25, flatShading: true, envMap: env.value, envMapIntensity: 0.7 });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float rim=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.);outgoingLight+=vec3(1.,.16,.06)*rim*.4;\n#include <opaque_fragment>'); };
  return m;
};

export class Figure {
  constructor(type, mat) {
    this.type = type; this.mat = mat; this.g = new THREE.Group(); this.parts = []; this.dark = [];
    const put = (geo, to, x, y, z, m = mat, list = this.parts) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; to.add(o); list.push(o); return o; };
    const pivot = (to, x, y, z) => { const o = new THREE.Group(); o.position.set(x, y, z); to.add(o); return o; };
    if (type === 'drone') {
      this.hub = pivot(this.g, 0, 0, 0); put(G.core, this.hub, 0, 0, 0); this.fins = pivot(this.g, 0, 0, 0);
      for (let i = 0; i < 4; i++) { const f = pivot(this.fins, 0, 0, 0); f.rotation.y = (i * Math.PI) / 2; put(G.fin, f, 0.56, 0, 0, inkFlat, this.dark).rotation.z = 0.5; }
      this.gun = new THREE.Object3D(); this.gun.position.set(0, 0, -0.5); this.g.add(this.gun); return;
    }
    const slim = type === 'dodger' || type === 'runner' ? 0.86 : type === 'armor' ? 1.12 : 1;
    this.hips = pivot(this.g, 0, 0.93, 0); put(G.waist, this.hips, 0, 0.06, 0); this.spine = pivot(this.hips, 0, 0.12, 0);
    put(G.chest, this.spine, 0, 0.24, 0).scale.set(slim, 1, slim); put(G.neck, this.spine, 0, 0.46, 0); this.head = pivot(this.spine, 0, 0.5, 0); put(G.head, this.head, 0, 0.13, -0.015);
    this.arms = [-1, 1].map((s) => { const a = pivot(this.spine, 0.27 * s * slim, 0.38, 0); put(G.arm, a, 0, -0.13, 0); const e = pivot(a, 0, -0.27, 0); put(G.fore, e, 0, -0.14, 0); const h = pivot(e, 0, -0.31, 0); put(G.hand, h, 0, 0, 0); return { a, e, h }; });
    this.legs = [-1, 1].map((s) => { const a = pivot(this.hips, 0.1 * s, 0, 0); put(G.thigh, a, 0, -0.22, 0); const e = pivot(a, 0, -0.45, 0); put(G.shin, e, 0, -0.21, 0); const f = put(G.foot, e, 0, -0.435, -0.05); f.rotation.x = -Math.PI / 2; return { a, e }; });
    const hand = this.arms[1].h;
    if (type === 'runner') for (const q of this.arms) put(G.blade, q.h, 0, -0.32, 0, inkFlat, this.dark).rotation.x = Math.PI;
    else { this.gun = pistol(); this.gun.rotation.x = -Math.PI / 2; this.gun.position.set(0, -0.05, -0.02); hand.add(this.gun); }
    if (type === 'hunter') { // black hood and a long rifle: these are the ones that aim at you
      put(G.helm, this.head, 0, 0.17, -0.005, inkFlat, this.dark).scale.set(1.12, 1.25, 1.12); put(G.pad, this.spine, 0, 0.42, 0, inkFlat, this.dark).scale.set(1.9, 0.8, 1.5);
      const b = put(new THREE.BoxGeometry(0.03, 0.03, 0.62), this.gun, 0, 0.034, -0.42, inkFlat, this.dark); b.castShadow = true; put(new THREE.BoxGeometry(0.04, 0.05, 0.16), this.gun, 0, 0.085, -0.08, inkFlat, this.dark);
    }
    if (type === 'shield') { this.shield = put(G.shield, this.g, -0.04, 1.02, -0.56, inkFlat, this.dark); }
    if (type === 'armor') {
      this.plates = [put(G.plate, this.spine, 0, 0.26, 0, inkFlat, this.dark), put(G.helm, this.head, 0, 0.19, -0.01, inkFlat, this.dark), ...this.arms.map((q) => put(G.pad, q.a, 0, 0.0, 0, inkFlat, this.dark)), ...this.legs.map((q) => put(G.greave, q.a, 0, -0.2, 0, inkFlat, this.dark))];
    }
    if (type === 'dodger') { const b = put(new THREE.BoxGeometry(0.2, 0.05, 0.12), this.head, 0, 0.17, -0.07, inkFlat, this.dark); b.rotation.x = 0.06; for (const q of this.legs) put(G.greave, q.e, 0, -0.18, 0, inkFlat, this.dark).scale.set(0.9, 1.1, 0.9); }
  }
  pose(e, t) { // e: { aim 0..1, v speed, stun, dodgeT, phase }
    const s = Math.sin, k = e.phase || 0;
    if (this.type === 'drone') { this.hub.rotation.set(t * 0.9, t * 1.3, 0); this.fins.rotation.y = t * 4 + k; this.g.position.y += s(t * 1.8 + k) * 0.08; this.mat.emissiveIntensity = 0.1 + e.aim * 1.2; return; }
    const w = Math.min(1, e.v / 2), f = t * (3 + e.v * 2.4) + k, run = this.type === 'runner', idle = s(t * 1.6 + k) * 0.03;
    this.legs.forEach((l, i) => { const q = f + i * Math.PI; l.a.rotation.x = s(q) * 0.75 * w + (i ? -0.12 : 0.12) * (1 - w); l.e.rotation.x = -Math.max(0, -Math.cos(q)) * 1.1 * w - 0.06; l.a.rotation.z = (i ? 1 : -1) * 0.08; });
    this.hips.position.y = 0.93 - 0.04 * w + Math.abs(s(f)) * 0.05 * w; this.spine.rotation.set((run ? -0.42 : -0.05) * (run ? w : 1) + (e.stun > 0 ? 0.35 : 0), s(f) * 0.1 * w, idle);
    const [l, r] = this.arms, up = this.type === 'shield' ? 1.1 : 1.25 + e.aim * 0.3;
    if (run) { l.a.rotation.set(-s(f) * 0.9 * w + 0.3, 0, -0.25); r.a.rotation.set(s(f) * 0.9 * w + 0.3, 0, 0.25); l.e.rotation.x = r.e.rotation.x = 0.9; }
    else { r.a.rotation.set(up + idle, 0.12, 0); r.e.rotation.x = 0.06 + (1 - e.aim) * 0.25; if (this.type === 'shield') { l.a.rotation.set(0.9, 0.5, 0); l.e.rotation.x = 0.7; } else { l.a.rotation.set(up * 0.92, -0.62, 0); l.e.rotation.x = 0.32; } }
    if (e.dodgeT > 0) { this.g.rotation.z = 0.5 * (e.lean || 1); this.hips.position.y -= 0.22; } else this.g.rotation.z = 0;
    if (this.plates) for (const p of this.plates) p.visible = e.hp > 1;
    if (this.mat.emissiveIntensity !== undefined && this.type !== 'body') this.mat.emissiveIntensity = 0.1 + e.aim * 0.9;
  }
}

export function bulletMesh() { // the camera follows from behind, so the base of the case matters most
  const g = new THREE.Group(), prof = [[0, -0.2], [0.028, -0.165], [0.05, -0.1], [0.06, -0.02], [0.06, 0.1], [0.052, 0.112], [0.052, 0.13], [0.06, 0.142], [0.06, 0.17], [0, 0.17]].map((p) => new THREE.Vector2(...p));
  const m = new THREE.Mesh(new THREE.LatheGeometry(prof, 18), new THREE.MeshStandardMaterial({ color: 0x3a3c44, roughness: 0.24, metalness: 1, envMap: env.value })); m.rotation.x = Math.PI / 2; m.castShadow = true;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0615, 0.0615, 0.025, 18), new THREE.MeshBasicMaterial({ color: 0xff1d10 })); band.rotation.x = Math.PI / 2; band.position.z = 0.03;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.004, 14), band.material); cap.rotation.x = Math.PI / 2; cap.position.z = 0.172; g.add(m, band, cap); g.userData.spin = m; return g;
}
