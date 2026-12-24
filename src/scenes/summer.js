// summer_98.jpg — a sunlit field, a kite, long grass. A gust pulls the kite, the child runs after it, the string snaps.
import * as THREE from 'three';
import TL from '../../timeline.json';
import { PB, K } from '../particles.js';
import { YELLOW, BLUE } from '../palette.js';
import { buildKite } from '../objects.js';
import { poseFigure, mixPose } from '../figure.js';
import { silhouette } from '../silhouette.js';
import { smooth, smoother, lerp, ramp, bump } from '../util.js';
// STEP: a step takes two thirds of a beat, so every foot lands on a note.
const { ev: { gust: GUST, run: RUN }, break: SNAP } = TL.files[0], S = 1.16, STEP = 2 / 3, SPEED = (0.88 * S) / STEP,  SUN = [-8.1, 3.2, -14];
const hill = (x, z) => 1.02 * Math.exp(-((x + 2.7) ** 2) / 9 - (z * z) / 7) + 0.1 * Math.sin(x * 0.7 + z * 0.4);
export default {
  file: 'summer_98.jpg', air: [0.02, 0.0115, 0.003], pace: 1.5, fall: [3.6, 0.9, 0], sweep: [-0.09, 0.03, 0], stay: 0.25, // blown away with the wind
  build() {
    const pb = new PB(1998), r = pb.r;
    for (let i = 0; i < 420; i++) { const a = r() * 6.283, d = Math.abs(r.gauss()) * 5; pb.add(SUN[0] + Math.cos(a) * d * 2.1, SUN[1] + Math.sin(a) * d * 0.62, SUN[2] - 3, { w: r.range(1.1, 2.8), sh: 0.034 * Math.exp(-d * d / 60), a: 0.6 }); }
    for (let i = 0; i < 90; i++) pb.add(r.range(-4, 16), r.range(6, 12), -20, { w: r.range(2, 3.4), pal: BLUE, sh: 0.0052, a: 0.6 });
    for (let i = 0; i < 2600; i++) { const a = r() * 6.283, d = r() ** 0.62 * 1.85; pb.add(SUN[0] + Math.cos(a) * d, SUN[1] + Math.sin(a) * d, SUN[2], { w: r.range(0.03, 0.11), sh: 0.62 * (1.15 - d * 0.42), a: 0.42 }); }
    for (let i = 0; i < 1500; i++) { const x = r.range(-15, 15), h = 0.85 + 0.4 * Math.sin(x * 0.5 + 1) + 0.2 * Math.sin(x * 1.3), g = Math.exp(-((x - SUN[0]) ** 2) / 26); pb.add(x, h - Math.abs(r.gauss()) * 0.55, -11, { w: r.range(0.1, 0.22), sh: 0.018 + 0.13 * g, a: 0.85, occ: 0.95 }); }
    // Grass: far rows first, near blades last. The low sun only reaches the tips.
    const blades = []; for (let i = 0; i < 4900; i++) { const u = r(), z = -9 + 17 * u ** 0.7; blades.push([1 + r.range(-1, 1) * (12.5 - z) * 0.7, z]); } blades.sort((a, b) => a[1] - b[1]);
    let kid = false; const child = () => { kid = true; pb.glow(silhouette(2, 7000, { view: 'side', look: 'child', fist: true, sh: 1.25, w: 0.0105, under: 0.027 }), { pal: YELLOW }); };
    for (const [x, z] of blades) { if (!kid && z > 0.05) child(); const near = smooth(-7, 7, z), front = smooth(1.5, 7, z), path = smooth(-3.4, -2.5, x) * (1 - smooth(3.4, 4.6, x)) * Math.exp(-((z - 1) ** 2) / 9);
      const H = r.range(0.45, 1.0) * (0.72 + 0.5 * near) * (1 - 0.5 * path), n = near > 0.7 ? 7 : near > 0.4 ? 6 : 4, lean = r.gauss() * 0.2, ph = r(), y0 = hill(x, z);
      const g = Math.exp(-((x + 1.1) ** 2) / (17 + 15 * near)), b = (0.05 + 1.0 * g) * (1 - 0.85 * front);
      for (let j = 0; j < n; j++) { const h = (j + 0.5) / n; pb.add(x + lean * h * h * H * 2, y0 + h * H, z, { kind: K.GRASS, dir: [lean * h * 2 * H * 0.6 / n, (H * 0.62) / n, 0], w: (0.0095 + 0.003 * near) * (1.2 - h), sh: b * (0.03 + 1.15 * h ** 3) * r.range(0.4, 1.7), a: 0.9, occ: 0.9, x: [h, ph, 0.36 * H, 1 / n * 0.6 * H] }); }
      if (r() < 0.16 && z < 6) for (let j = 0; j < 5; j++) pb.add(x + lean * H * 2 + r.gauss() * 0.012, y0 + H * (0.95 + 0.03 * j), z, { kind: K.GRASS, w: r.range(0.007, 0.014), sh: 0.12 + 1.5 * b, a: 0.8, occ: 0.2, x: [1, ph, 0.36 * H, 0] }); }
    for (let i = 0; i < 420; i++) pb.add(0, 0, 0, { kind: K.STRING, w: 0.0045, sh: 0.85, a: 0.7, x: [(i + 0.5) / 420, 0.42, 0.7 / 420, 0] });
    buildKite(pb, 1, 12000);
    for (let i = 0; i < 520; i++) pb.add(r.range(-8, 8), 0.9 + Math.abs(r.gauss()) * 1.7, r.range(-5, 4), { kind: K.SCROLL, w: r.range(0.005, 0.015), sh: 1.0, a: r.range(0.1, 0.6), x: [16, r.range(0.55, 1.1), 3, 0] }); // seeds in the air
    return pb.build();
  },
  // The gust: how hard it blows, and how far its front has come across the field.
  wind(t) { return 0.12 * smooth(GUST - 1, GUST, t) + 0.95 * smooth(GUST, GUST + 0.7, t) * (1 - 0.35 * smooth(GUST + 1.2, SNAP - 0.8, t)) + 0.5 * smooth(SNAP - 0.7, SNAP + 0.3, t); },
  child(t) { const x = -2.2 + SPEED * (ramp(RUN[0], RUN[0] + 0.6, t) - ramp(RUN[1] - 0.15, RUN[1] + 0.75, t)) - 0.12 * smooth(GUST + 0.25, GUST + 0.5, t); return [x, hill(x, 0) + 0.02, 0]; },
  kite(t) {
    const pull = smooth(GUST + 0.1, GUST + 0.65, t), free = Math.max(0, t - SNAP), k = this.child(t)[0], tug = pull * (0.3 * Math.sin((t * 4 * Math.PI) / 3) + 0.16 * Math.sin(t * 2 * Math.PI));
    const x = k + lerp(4.5, 4.6, pull) + 0.9 * bump(GUST + 0.6, 0.55, t) + 0.25 * Math.sin(t * 0.5) + tug * 0.5 + free * 2.1 + 2.3 * free * free, y = 4.95 + 0.2 * Math.sin(t * 0.9) + 0.55 * bump(GUST + 0.7, 0.8, t) - 0.35 * bump(GUST + 1.9, 0.7, t) + tug * 0.55 + free * 1.0 + 0.5 * free * free;
    return new THREE.Matrix4().compose(new THREE.Vector3(x, y, -0.6), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.18, -0.42 + 0.2 * Math.sin(t * 0.8 + pull * 3), -0.36 - 0.22 * pull + 0.09 * Math.sin(t * 1.1) + tug * 0.5 - free * 1.5)), new THREE.Vector3(1.12, 1.12, 1.12));
  },
  pose(t) {
    const x = this.child(t)[0], ph = ((x - this.child(RUN[1] - 0.2)[0]) / S) * (Math.PI / 2 / 0.44) + (Math.PI * (RUN[1] - 0.2 - 12)) / STEP, st = (p) => [Math.cos(p) * 0.44, 0.06 + Math.max(0, -Math.sin(p)) * 0.42], a = st(ph), b = st(ph + Math.PI), hop = 0.035 * Math.cos(ph * 2), w = Math.sin(t * 5) * 0.02;
    const stand = { side: true, headScale: 1.25, pelvis: [0, 0.85], lean: -0.06, head: -0.18, handR: [0.42, 1.36 + w], handL: [0.36, 1.24 + w], bendAR: -1, bendAL: -1, footL: [-0.15, 0.06], footR: [0.13, 0.06], bendLL: 1, bendLR: 1, toeL: [1, -0.1], toeR: [1, -0.1] };
    const yank = { ...stand, pelvis: [0.05, 0.82], lean: 0.12, head: -0.35, handR: [0.6, 1.62], handL: [0.52, 1.5], footL: [-0.34, 0.07], footR: [0.2, 0.06] };
    const run = { ...stand, pelvis: [0, 0.82 + hop], lean: 0.3, head: -0.42, handR: [0.62, 1.5 + 0.05 * Math.sin(ph * 2)], handL: [0.12 - 0.34 * Math.cos(ph), 0.98 + 0.12 * Math.abs(Math.cos(ph))], footL: a, footR: b, toeL: [1, a[1] > 0.12 ? -0.7 : -0.1], toeR: [1, b[1] > 0.12 ? -0.7 : -0.1] };
    const lost = { ...stand, pelvis: [0.06, 0.83], lean: 0.2, head: -0.5, handR: [0.66, 1.72 + w], handL: [-0.2, 0.95], footL: [-0.34, 0.09], footR: [0.24, 0.06] };
    const go = smooth(RUN[0], RUN[0] + 0.35, t) * (1 - smooth(RUN[1] + 0.2, RUN[1] + 0.6, t)); return mixPose(mixPose(mixPose(stand, yank, smooth(GUST + 0.15, GUST + 0.4, t)), lost, smooth(RUN[1], RUN[1] + 0.4, t)), run, go);
  },
  update(o, t) {
    const M = this.kite(t), blow = this.wind(t); o.bones[1].copy(M); poseFigure(o.bones, 2, this.pose(t), S, new THREE.Matrix4().makeTranslation(...this.child(t)));
    const hand = new THREE.Vector3(0, 0.05, 0).applyMatrix4(o.bones[9]); o.u.uB.value.set(0, 0.25, 0.02).applyMatrix4(M); o.u.uA.value.copy(hand); o.u.uSnap.value = Math.max(0, t - SNAP);
    o.u.uGust.value.set(blow, -13 + 15 * Math.max(0, t - GUST + 0.35), 9 * ramp(GUST, GUST + 0.8, t), 1 - 0.85 * smooth(GUST + 0.1, GUST + 0.6, t)); o.u.uScroll.value = -0.35 * t - 6.5 * ramp(GUST - 0.1, GUST + 0.7, t);
    o.u.uJit.value = 0.012; o.u.uForget.value = 0.5; o.u.uTrail.value.set(lerp(-0.1, -0.5, blow), 0.1, 0);
  },
  // The camera runs alongside, a little late.
  cam(t) { const u = smoother(RUN[0] - 0.1, SNAP + 0.9, t), k = smooth(SNAP - 0.2, SNAP + 1.6, t); return { pos: [-0.5 + 3.8 * u, 1.75 - 0.35 * u, 11.4 - 0.9 * u], target: [-0.1 + 4.2 * u, 3.3 - 0.25 * u + 0.35 * k, 0] }; },
};
