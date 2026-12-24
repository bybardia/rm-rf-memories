// dad_dancing.mov — a silhouette dances badly in a kitchen. He spins, almost falls, catches himself and keeps dancing.
import * as THREE from 'three';
import TL from '../../timeline.json';
import { PB } from '../particles.js';
import { BLUE, PINK } from '../palette.js';
import { poseFigure, mixPose } from '../figure.js';
import { silhouette } from '../silhouette.js';
import { lerp, smooth, smoother, bump } from '../util.js';
const { spin: SPIN, fall: FALL, caught: CAUGHT } = TL.files[2].ev, BRK = TL.files[2].break;
// Four poses, one per beat. None of them is a dance step anyone ever taught.
const MOVES = [
  { pelvis: [0.1, 0.82], lean: 0.27, tilt: -0.2, head: -0.36, handL: [-0.4, 1.7], handR: [0.72, 1.0], bendAL: 1, bendAR: -1, footL: [-0.47, 0.36], footR: [0.2, 0.05], bendLL: -1, bendLR: 1, toeL: [-0.7, 0.55], toeR: [0.95, -0.12] }, // kick, one arm up
  { pelvis: [0.02, 0.68], lean: -0.1, tilt: 0.14, head: 0.2, handL: [-0.26, 1.0], handR: [0.32, 1.06], bendAL: -1.25, bendAR: 1.25, footL: [-0.36, 0.05], footR: [0.32, 0.05], bendLL: 0.55, bendLR: -0.75, toeL: [-0.9, -0.12], toeR: [0.9, -0.12] }, // knock knees, chicken wings
  { pelvis: [-0.1, 0.835], lean: -0.31, tilt: 0.25, head: 0.42, handL: [-0.78, 0.98], handR: [0.2, 1.74], bendAL: 1, bendAR: -1, footL: [-0.19, 0.055], footR: [0.45, 0.43], bendLL: -1, bendLR: 1, toeL: [-0.95, -0.12], toeR: [0.55, 0.8] }, // off balance on one leg
  { pelvis: [-0.02, 0.7], lean: 0.12, tilt: -0.18, head: -0.24, handL: [0.02, 1.02], handR: [0.62, 1.42], bendAL: -1, bendAR: -1, footL: [-0.33, 0.05], footR: [0.34, 0.05], bendLL: -1, bendLR: 1, toeL: [-0.9, -0.12], toeR: [0.9, -0.12] }, // both arms to one side
];
export function danceAt(t) {
  const i = Math.floor(t), f = t - i, A = MOVES[((i % 4) + 4) % 4], B = MOVES[(((i + 1) % 4) + 4) % 4], hop = Math.sin(Math.PI * smooth(0.2, 0.9, f)), w = Math.sin(t * 6.2831853 + 0.6), j = mixPose(A, B, smooth(0.2, 0.86, f));
  j.pelvis[1] += 0.03 * hop; j.lean += 0.035 * w; j.head += 0.06 * Math.sin(t * 12.566); j.handL[1] += 0.03 * w; j.handR[0] += 0.03 * Math.cos(t * 12.566); return j;
}
export const poseDancer = (bones, b, t, s = 1, parent = null) => poseFigure(bones, b, danceAt(t), s, parent);
// The night he spun: two quick turns, dizzy, nearly over, one big step, and on with the dance.
function night(t) {
  const [A, Z] = SPIN, base = danceAt((t - 28) * 2); if (t < A || t > CAUGHT + 0.6) return base;
  const u = smooth(A + 0.05, Z + 0.1, t), th = 4 * Math.PI * u, c = Math.cos(th), s = Math.sin(th), n = (v, w) => v + w * Math.sin(t * 9);
  const spin = { pelvis: [0.02 + 0.03 * s, 0.855], lean: 0.03 * s, tilt: 0, head: 0.08 * c, turn: th, handL: [0.02 - 0.71 * c, 1.27 + 0.06 * s], handR: [0.02 + 0.71 * c, 1.27 - 0.06 * s], bendAL: c, bendAR: -c, footL: [0.02 - 0.24 * c, 0.3], footR: [0.03, 0.05], bendLL: -c, bendLR: 0.25, toeL: [-0.8 * c, -0.45], toeR: [0.95 * c + 0.01, -0.12] };
  const reel = (t - FALL) * 15, over = { pelvis: [0.36, 0.8], lean: 0.78, tilt: 0.12, head: 0.3, turn: 0, handL: [0.13 + 0.12 * Math.cos(reel), 1.42 + 0.27 * Math.sin(reel)], handR: [1.27 + 0.1 * Math.cos(reel + 2.4), 0.98 + 0.27 * Math.sin(reel + 2.4)], bendAL: 1, bendAR: -1, footL: [-0.4, 0.62], footR: [0.1, 0.05], bendLL: -0.9, bendLR: 0.6, toeL: [-0.9, 0.35], toeR: [0.95, -0.12] };
  const wide = { pelvis: [0.42, 0.62], lean: 0.12, tilt: -0.1, head: -0.1, turn: 0, handL: [-0.16, n(1.3, 0.05)], handR: [1.0, n(1.22, -0.05)], bendAL: 1, bendAR: -1, footL: [-0.02, 0.05], footR: [0.9, 0.05], bendLL: -1, bendLR: 1, toeL: [-0.9, -0.12], toeR: [0.95, -0.12] };
  const off = (p) => (p === spin && u >= 1 ? { ...p, turn: 0 } : p), s0 = off(spin), k = [smooth(A, A + 0.22, t), smooth(Z - 0.05, FALL, t), smooth(FALL + 0.12, CAUGHT, t), smooth(CAUGHT + 0.1, CAUGHT + 0.6, t)];
  if (t < Z - 0.05) return { ...mixPose(s0, base, 1 - k[0]), turn: th }; if (t < FALL + 0.12) return { ...mixPose(s0, over, k[1]), turn: u < 1 ? th : 0 }; if (t < CAUGHT + 0.1) return mixPose(over, wide, k[2]); return mixPose(wide, base, k[3]);
}
const angle = (t) => lerp(-0.33, 0.27, smoother(SPIN[0] - 1.2, CAUGHT + 1.6, t));
export default {
  file: 'dad_dancing.mov', air: [0.004, 0.009, 0.024], pace: 1.95, fall: [0, -2.4, 0], sweep: [0, 0.12, 0], stay: 0.45, // straight down; he is the last to go
  build() {
    const pb = new PB(41), r = pb.r, z = -1.7, B = { pal: BLUE }, line = (a, b, n, e = {}) => pb.chalk([...a, z], [...b, z], Math.round(n * 1.1), { ...B, w: 0.0065, ...e, sh: (e.sh ?? 0.5) * 0.42 }, 0.007);
    const box = (x0, y0, x1, y1, n, e) => { line([x0, y0], [x1, y0], n, e); line([x1, y0], [x1, y1], n, e); line([x1, y1], [x0, y1], n, e); line([x0, y1], [x0, y0], n, e); };
    const wash = (x0, y0, x1, y1, n, e) => { for (let i = 0; i < n; i++) pb.add(r.range(x0, x1), r.range(y0, y1), z - 0.02, { ...B, w: r.range(0.03, 0.07), a: 0.7, ...e, sh: (e.sh ?? 0.1) * 0.5 }); };
    for (let i = 0; i < 260; i++) pb.add(r.gauss() * 1.3, 1.5 + r.gauss() * 0.7, z - 0.4, { ...B, w: r.range(0.3, 0.7), sh: 0.016, a: 0.55 });
    // Checkered floor.
    for (let i = 0; i < 17000; i++) { const x = r.range(-3.6, 3.6), q = -1.7 + 3.4 * r(), on = (Math.floor(x / 0.48) + Math.floor(q / 0.48)) & 1, lit = Math.exp(-(x * x) / 1.5 - (q * q) / 1.1); pb.add(x, 0, q, { ...B, w: r.range(0.006, 0.011), sh: (on ? 0.3 : 0.018) * (0.1 + 1.5 * lit) * r.range(0.5, 1.5), a: 0.85, occ: 0.3 }); }
    wash(-1.62, 1.18, -0.62, 1.98, 900, { sh: 0.34, w: 0.045 }); for (let i = 0; i < 420; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 0.092; pb.add(-0.86 + Math.cos(a) * d, 1.78 + Math.sin(a) * d, z, { ...B, w: 0.0105, sh: 0.6 }); }
    box(-1.62, 1.18, -0.62, 1.98, 46, { sh: 1.1, w: 0.01 }); line([-1.12, 1.18], [-1.12, 1.98], 38, { sh: 1.0 }); line([-1.62, 1.6], [-0.62, 1.6], 40, { sh: 1.0 });
    // Curtains. Next to this much blue a true pink looks red, so every pink stroke carries a little blue light of its own.
    const cloth = (x, y, e, blue) => { pb.add(x, y, z + 0.03, { pal: PINK, ...e }); pb.add(x, y, z + 0.03, { pal: BLUE, ...e, sh: e.sh * blue, occ: 0 }); };
    for (const [x, d] of [[-1.74, 1], [-0.5, -1]]) { const X = (q, v) => x + d * (q * 0.27 * (1 - 0.3 * Math.sin(v * 3.1))); for (let i = 0; i < 150; i++) { const v = r(), q = r(); cloth(X(q, v), 2.07 - v * 0.97, { w: r.range(0.026, 0.04), sh: 0.3, a: 0.85, occ: 1 }, 0.75); }
      for (let i = 0; i < 520; i++) { const v = r(), q = r(), f = 0.5 + 0.5 * Math.sin(q * 26 + 0.6); cloth(X(q, v), 2.07 - v * 0.97, { w: 0.0085, dir: [0, 0.022, 0], sh: 0.22 + 0.62 * f, a: 0.75, occ: 0.6 }, 0.8); } }
    line([-1.84, 2.08], [-0.4, 2.08], 44, { sh: 1.1, w: 0.009 });
    wash(-3.4, 0, 1.05, 0.9, 900, { sh: 0.05 }); line([-3.6, 0.92], [1.05, 0.92], 170, { sh: 1.05, w: 0.011 }); line([-3.6, 0.86], [1.05, 0.86], 150, { sh: 0.4 });
    for (let k = 0; k < 6; k++) { const x = -3.5 + k * 0.75; box(x, 0.12, x + 0.66, 0.78, 20, { sh: 0.42 }); line([x + 0.56, 0.42], [x + 0.56, 0.56], 6, { sh: 0.9 }); }
    box(-2.75, 0.95, -2.13, 1.2, 18, { sh: 0.85 }); for (const x of [-2.61, -2.27]) pb.ring([x, 1.07, z], 0.075, 40, { ...B, w: 0.006, sh: 0.5 }); line([-2.19, 1.2], [-2.0, 1.48], 12, { sh: 0.8, w: 0.005 });
    wash(1.2, 0.02, 2.05, 1.86, 1500, { sh: 0.13, occ: 0.6 }); box(1.2, 0.02, 2.05, 1.86, 60, { sh: 0.85, w: 0.009 }); line([1.2, 1.22], [2.05, 1.22], 34, { sh: 0.75 }); line([1.3, 1.32], [1.3, 1.62], 14, { sh: 1.3, w: 0.011 }); line([1.3, 0.72], [1.3, 1.12], 18, { sh: 1.3, w: 0.011 });
    // Hanging lamp and its soft cone of light.
    pb.line([0.1, 3.1, -0.4], [0.1, 2.52, -0.4], 30, { ...B, w: 0.005, sh: 0.35 }); for (let i = 0; i < 1100; i++) { const v = r(), w = 0.05 + 0.25 * v; pb.add(0.1 + r.range(-w, w), 2.52 - v * 0.2, -0.4, { ...B, w: 0.013, sh: 0.18 + 0.75 * v ** 2, occ: 0.6 }); }
    for (let i = 0; i < 1500; i++) { const v = r() ** 0.8, w = 0.28 + 0.95 * v; pb.add(0.1 + r.range(-w, w), 2.3 - v * 2.25, -0.4 + r.range(-0.4, 0.2), { ...B, w: r.range(0.05, 0.12), sh: 0.05 * (1 - 0.8 * v), a: 0.5 }); }
    for (let i = 0; i < 700; i++) { const a = r() * 6.283, d = Math.sqrt(r()); pb.add(Math.cos(a) * d * 0.62, 0.004, Math.sin(a) * d * 0.22, { ...B, w: 0.035, sh: 0.012, a: 0.6, occ: 1 }); }
    pb.glow(silhouette(1, 21000, { sh: 1.1 }), { pal: BLUE });
    return pb.build();
  },
  // A falling pixel covers its own blue light, and bare pink on dark blue looks red. So the pink itself turns cooler and lighter as the curtains break.
  tint: (i, c, t) => (i === PINK ? c.map((v, j) => lerp(v, [1.5, 0.52, 1.45][j], smooth(BRK + 0.05, BRK + 0.4, t))) : c),
  update(o, t) { poseFigure(o.bones, 1, night(t), 1, new THREE.Matrix4().makeRotationY(angle(t))); o.u.uJit.value = 0.008; o.u.uForget.value = 0.4; o.u.uTrail.value.set(-0.5 * Math.sin(t * Math.PI), 0.12, 0); },
  // The camera walks around him, and nearly falls over when he does.
  cam(t) { const a = angle(t), R = 5.05 - 0.5 * smooth(SPIN[0], FALL, t), k = bump(FALL + 0.05, 0.6, t), x = 0.34 * smooth(SPIN[1] - 0.1, FALL + 0.1, t) * (1 - smooth(CAUGHT + 0.2, CAUGHT + 1.2, t)); return { pos: [Math.sin(a) * R + 0.12 + x, 1.3 - 0.2 * k, Math.cos(a) * R], target: [0.04 + x, 1.13 - 0.05 * k, 0], roll: -0.15 * k }; },
};
