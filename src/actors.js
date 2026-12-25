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
const slabs = new Map(), slab = (w, h, d) => { const k = w + ',' + h + ',' + d; if (!slabs.has(k)) slabs.set(k, new THREE.BoxGeometry(w, h, d)); return slabs.get(k); }; // the same box is only ever built once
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
  const g = new THREE.Group(), box = (w, h, d, x, y, z, rx = 0) => { const m = new THREE.Mesh(slab(w, h, d), mat); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; g.add(m); return m; };
  g.userData.slide = box(0.036, 0.042, 0.23, 0, 0.034, -0.07); box(0.03, 0.03, 0.2, 0, 0.004, -0.06); box(0.032, 0.125, 0.052, 0, -0.06, 0.022, 0.24);
  box(0.008, 0.012, 0.012, 0, 0.06, -0.175); box(0.02, 0.012, 0.012, 0, 0.06, 0.035); box(0.01, 0.036, 0.008, 0, -0.022, -0.05, 0.3);
  return g;
}

export const redMat = () => {
  const m = new THREE.MeshStandardMaterial({ color: 0xe00d04, emissive: 0xff1004, emissiveIntensity: 0.1, roughness: 0.3, metalness: 0.25, flatShading: true, envMap: env.value, envMapIntensity: 0.7 });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float rim=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.);outgoingLight+=vec3(1.,.16,.06)*rim*.4;\n#include <opaque_fragment>'); };
  return m;
};

const torus = (r, w, seg = 18) => { const g = new THREE.TorusGeometry(r, w, 4, seg).toNonIndexed(); g.computeVertexNormals(); return g; };
Object.assign(G, { halo: torus(0.34, 0.035), band: new THREE.CylinderGeometry(0.218, 0.218, 0.09, 8), keg: new THREE.CylinderGeometry(0.21, 0.21, 0.56, 8), claw: crystal(0.02, 0.09, 0.55, 4, 0.02, 1, 0.5, 21), gem: new THREE.OctahedronGeometry(0.46, 0), rib: torus(0.55, 0.07, 7), skull: crystal(0.3, 0.62, 1.5, 6, 0.09, 1, 0.8, 23), jaw: crystal(0.1, 0.4, 1.1, 5, 0.06, 1, 0.5, 24), crack: slab(0.05, 0.72, 0.3), lens: new THREE.OctahedronGeometry(0.055, 0) });
const glowRed = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 0.09, 0.04) });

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
    if (type === 'core') { // a boss's weak spot: a glowing crystal held by black claws
      this.hub = pivot(this.g, 0, 0, 0); put(G.gem, this.hub, 0, 0, 0).scale.setScalar(1.05); this.fins = pivot(this.g, 0, 0, 0); for (let i = 0; i < 4; i++) { const f = pivot(this.fins, 0, 0, 0); f.rotation.z = (i * Math.PI) / 2; put(G.claw, f, 0.5, 0, 0, inkFlat, this.dark).rotation.z = 0.35; } return;
    }
    if (type === 'segment') { this.hub = pivot(this.g, 0, 0, 0); const b = put(G.gem, this.hub, 0, 0, 0); b.scale.set(1.15, 1.15, 1.35); this.plate = put(G.rib, this.g, 0, 0, 0, inkFlat, this.dark); return; }
    if (type === 'head') {
      this.hub = pivot(this.g, 0, 0, 0); put(G.skull, this.hub, 0, 0.12, -0.35).rotation.x = -Math.PI / 2; this.jaw = pivot(this.hub, 0, -0.2, 0.2); put(G.jaw, this.jaw, 0, -0.08, -0.6).rotation.x = -Math.PI / 2;
      for (const s of [-1, 1]) { const h = put(G.fin, this.hub, 0.42 * s, 0.42, 0.5, inkFlat, this.dark); h.rotation.set(1.9, 0, 0.5 * s); h.scale.set(2, 1.7, 2); put(G.lens, this.hub, 0.24 * s, 0.32, -0.62, inkFlat, this.dark).scale.setScalar(1.8); } return;
    }
    if (type === 'rival' || type === 'last') { this.hub = pivot(this.g, 0, 0, 0); const m = put(new THREE.LatheGeometry([[0, -0.36], [0.06, -0.27], [0.1, -0.12], [0.115, 0.05], [0.115, 0.3], [0, 0.3]].map((p) => new THREE.Vector2(...p)), 7).toNonIndexed(), this.hub, 0, 0, 0); m.geometry.computeVertexNormals(); m.rotation.x = Math.PI / 2; m.scale.setScalar(1.7); put(torus(0.2, 0.035, 9), this.hub, 0, 0, 0.12, inkFlat, this.dark); return; }
    const slim = type === 'shard' ? 0.8 : type === 'splitter' ? 1.2 : type === 'dodger' || type === 'runner' ? 0.86 : type === 'armor' ? 1.12 : 1;
    this.hips = pivot(this.g, 0, 0.93, 0); put(G.waist, this.hips, 0, 0.06, 0); this.spine = pivot(this.hips, 0, 0.12, 0);
    put(G.chest, this.spine, 0, 0.24, 0).scale.set(slim, 1, slim); put(G.neck, this.spine, 0, 0.46, 0); this.head = pivot(this.spine, 0, 0.5, 0); put(G.head, this.head, 0, 0.13, -0.015);
    this.arms = [-1, 1].map((s) => { const a = pivot(this.spine, 0.27 * s * slim, 0.38, 0); put(G.arm, a, 0, -0.13, 0); const e = pivot(a, 0, -0.27, 0); put(G.fore, e, 0, -0.14, 0); const h = pivot(e, 0, -0.31, 0); put(G.hand, h, 0, 0, 0); return { a, e, h }; });
    this.legs = [-1, 1].map((s) => { const a = pivot(this.hips, 0.1 * s, 0, 0); put(G.thigh, a, 0, -0.22, 0); const e = pivot(a, 0, -0.45, 0); put(G.shin, e, 0, -0.21, 0); const f = put(G.foot, e, 0, -0.435, -0.05); f.rotation.x = -Math.PI / 2; return { a, e }; });
    const hand = this.arms[1].h;
    if (type === 'runner' || type === 'shard') for (const q of this.arms) put(G.blade, q.h, 0, -0.32, 0, inkFlat, this.dark).rotation.x = Math.PI;
    else if (type === 'bomber' || type === 'warden') { /* empty hands */ }
    else { this.gun = pistol(); this.gun.rotation.x = -Math.PI / 2; this.gun.position.set(0, -0.05, -0.02); hand.add(this.gun); }
    if (type === 'shard') this.g.scale.setScalar(0.55);
    if (type === 'bomber') { const k = put(G.keg, this.spine, 0, 0.28, 0.3, inkFlat, this.dark); k.rotation.z = Math.PI / 2; this.lamp = put(G.band, this.spine, 0, 0.28, 0.3, glowRed.clone(), this.dark); this.lamp.rotation.z = Math.PI / 2; }
    if (type === 'warden') { this.halo = put(G.halo, this.g, 0, 2.12, 0, inkFlat, this.dark); this.halo.rotation.x = Math.PI / 2; put(G.pad, this.spine, 0, 0.42, 0, inkFlat, this.dark).scale.set(2.1, 1, 1.6); }
    if (type === 'splitter') { this.seam = put(G.crack, this.spine, 0, 0.3, 0, inkFlat, this.dark); this.seam.rotation.z = 0.22; }
    if (type === 'ghost') { mat.transparent = true; for (const o of this.parts) o.castShadow = false; }
    if (type === 'host') put(G.helm, this.head, 0, 0.17, -0.005, inkFlat, this.dark).scale.set(1.12, 1.25, 1.12);
    if (type === 'sniper') { // a hood with one glowing eye and a rifle as long as he is
      put(G.helm, this.head, 0, 0.2, -0.005, inkFlat, this.dark).scale.set(1.2, 1.7, 1.2); put(G.lens, this.head, 0, 0.13, -0.15, glowRed, this.dark); put(G.pad, this.spine, 0, 0.1, 0.12, inkFlat, this.dark).scale.set(1.7, 3.4, 0.9);
      put(slab(0.035, 0.035, 1.25), this.gun, 0, 0.034, -0.7, inkFlat, this.dark); put(slab(0.06, 0.06, 0.22), this.gun, 0, 0.095, -0.05, inkFlat, this.dark); put(slab(0.07, 0.07, 0.12), this.gun, 0, 0.034, -1.34, inkFlat, this.dark);
    }
    if (type === 'hunter') { // black hood and a long rifle: these are the ones that aim at you
      put(G.helm, this.head, 0, 0.17, -0.005, inkFlat, this.dark).scale.set(1.12, 1.25, 1.12); put(G.pad, this.spine, 0, 0.42, 0, inkFlat, this.dark).scale.set(1.9, 0.8, 1.5);
      const b = put(slab(0.03, 0.03, 0.62), this.gun, 0, 0.034, -0.42, inkFlat, this.dark); b.castShadow = true; put(slab(0.04, 0.05, 0.16), this.gun, 0, 0.085, -0.08, inkFlat, this.dark);
    }
    if (type === 'shield') { this.shield = put(G.shield, this.g, -0.04, 1.02, -0.56, inkFlat, this.dark); }
    if (type === 'armor') {
      this.plates = [put(G.plate, this.spine, 0, 0.26, 0, inkFlat, this.dark), put(G.helm, this.head, 0, 0.19, -0.01, inkFlat, this.dark), ...this.arms.map((q) => put(G.pad, q.a, 0, 0.0, 0, inkFlat, this.dark)), ...this.legs.map((q) => put(G.greave, q.a, 0, -0.2, 0, inkFlat, this.dark))];
    }
    if (type === 'dodger') { const b = put(slab(0.2, 0.05, 0.12), this.head, 0, 0.17, -0.07, inkFlat, this.dark); b.rotation.x = 0.06; for (const q of this.legs) put(G.greave, q.e, 0, -0.18, 0, inkFlat, this.dark).scale.set(0.9, 1.1, 0.9); }
    this.hat = this.dark.filter((o) => o.parent === this.head && o.geometry !== G.lens);
  }
  pose(e, t) { // e: { aim 0..1, v speed, stun, dodgeT, phase }
    const s = Math.sin, k = e.phase || 0;
    if (this.type === 'drone') { this.hub.rotation.set(t * 0.9, t * 1.3, 0); this.fins.rotation.y = t * 4 + k; this.g.position.y += s(t * 1.8 + k) * 0.08; this.mat.emissiveIntensity = 0.1 + e.aim * 1.2; return; }
    if (this.type === 'core' && e.shut !== this.shut) { this.shut = e.shut; this.mat.color.set(e.shut ? 0x2b1210 : 0xe00d04); this.mat.emissive.set(e.shut ? 0x000000 : 0xff1004); this.fins.scale.setScalar(e.shut ? 0.62 : 1); } // a closed chamber: dark, claws shut
    if (this.type === 'core') { this.hub.rotation.set(t * 0.8, t * 1.4 + k, 0); this.fins.rotation.z = t * 0.9; this.g.scale.setScalar(e.inv > 0 ? 0.6 : 1 + s(t * 5 + k) * 0.05); this.mat.emissiveIntensity = 0.55 + s(t * 5 + k) * 0.25; return; }
    if (this.type === 'segment') { this.hub.rotation.z = t * 1.2 + k; this.plate.visible = !e.soft; this.g.scale.setScalar(e.soft ? 1.12 + s(t * 9) * 0.07 : 1); this.mat.emissiveIntensity = e.soft ? 0.95 + s(t * 9) * 0.35 : 0.05; return; }
    if (this.type === 'head') { this.jaw.rotation.x = 0.28 + s(t * 6) * 0.16; this.mat.emissiveIntensity = e.soft ? 1.1 : 0.2; return; }
    if (this.type === 'last') { this.g.scale.setScalar(3.4); this.hub.rotation.z = t * 5; this.mat.emissiveIntensity = e.inv > 0 ? 0.1 : 0.7 + s(t * 12) * 0.3; return; }
    if (this.type === 'rival') { this.hub.rotation.set(e.dizzy ? s(t * 14) * 0.7 : 0, e.dizzy ? Math.cos(t * 11) * 0.7 : 0, t * 9); this.mat.emissiveIntensity = e.inv > 0 ? 0.1 : 0.9; return; }
    if (this.type === 'ghost') { this.mat.opacity = 0.07 + 0.93 * e.solid; this.mat.depthWrite = e.solid > 0.5; this.g.position.y += (1 - e.solid) * 0.12; if (this.gun) this.gun.visible = e.solid > 0.3; }
    if (this.lamp) this.lamp.material.color.setRGB(1.7, 0.1, 0.05).multiplyScalar(s(t * 11) > 0 ? 1 : 0.15);
    if (this.halo) { this.halo.position.y = 2.12 + s(t * 2) * 0.04; this.halo.rotation.z = t; }
    const w = Math.min(1, e.v / 2), f = t * (3 + e.v * 2.4) + k, run = this.type === 'runner' || this.type === 'shard' || this.type === 'bomber', idle = s(t * 1.6 + k) * 0.03;
    this.legs.forEach((l, i) => { const q = f + i * Math.PI; l.a.rotation.x = s(q) * 0.75 * w + (i ? -0.12 : 0.12) * (1 - w); l.e.rotation.x = -Math.max(0, -Math.cos(q)) * 1.1 * w - 0.06; l.a.rotation.z = (i ? 1 : -1) * 0.08; });
    this.hips.position.y = 0.93 - 0.04 * w + Math.abs(s(f)) * 0.05 * w; this.spine.rotation.set((run ? -0.42 : -0.05) * (run ? w : 1) + (e.stun > 0 ? 0.35 : 0), s(f) * 0.1 * w, idle);
    const [l, r] = this.arms, up = this.type === 'shield' ? 1.1 : 1.25 + e.aim * 0.3;
    if (this.type === 'warden') { l.a.rotation.set(0.5, 0, -1.9 + idle * 3); r.a.rotation.set(0.5, 0, 1.9 - idle * 3); l.e.rotation.x = r.e.rotation.x = 0.5; }
    else if (this.type === 'host') { l.a.rotation.set(0.1, 0, -0.12); r.a.rotation.set(1.45, 0, 0); r.e.rotation.x = 0.05; }
    else if (this.type === 'bomber') { l.a.rotation.set(-0.7, 0, -0.35); r.a.rotation.set(-0.7, 0, 0.35); l.e.rotation.x = r.e.rotation.x = 1.1; }
    else if (run) { l.a.rotation.set(-s(f) * 0.9 * w + 0.3, 0, -0.25); r.a.rotation.set(s(f) * 0.9 * w + 0.3, 0, 0.25); l.e.rotation.x = r.e.rotation.x = 0.9; }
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
