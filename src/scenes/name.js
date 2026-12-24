// my_name.txt — handwriting made of light. The letters try to form, again and again, faster and faster. There is never a word to read.
import * as THREE from 'three';
import TL from '../../timeline.json';
import { PB, K } from '../particles.js';
import { WHITE } from '../palette.js';
import { smooth, lerp, clamp, rng } from '../util.js';
const TRIES = TL.files[4].ev.tries, SETS = 2, N = 5;
// Pen strokes on a baseline at 0. No vowels and no capital on purpose: these letters make no name in any order.
const PEN = {
  f: [[[0, 0.1], [0.2, 0.4], [0.36, 0.9], [0.3, 1.14], [0.19, 1.02], [0.17, 0.5], [0.15, -0.1], [0.12, -0.46], [0.22, -0.52], [0.29, -0.3], [0.22, -0.02], [0.38, 0.06], [0.6, 0.22]]],
  g: [[[0.44, 0.44], [0.27, 0.56], [0.08, 0.42], [0.05, 0.16], [0.18, 0.0], [0.36, 0.12], [0.47, 0.52], [0.46, 0.1], [0.38, -0.36], [0.2, -0.5], [0.07, -0.36], [0.24, -0.13], [0.62, 0.12]]],
  x: [[[0, 0.38], [0.1, 0.54], [0.21, 0.44], [0.29, 0.18], [0.4, 0.0], [0.58, 0.14]], [[0.52, 0.54], [0.34, 0.38], [0.18, 0.14], [0.0, -0.02]]],
  w: [[[0, 0.42], [0.06, 0.54], [0.2, 0.02], [0.38, 0.46], [0.54, 0.01], [0.72, 0.5], [0.84, 0.44], [1.04, 0.52]]],
  p: [[[-0.22, 0.02], [-0.04, 0.2], [0.13, 0.56], [0.15, 0.3], [0.1, -0.2], [0.06, -0.5], [0.1, -0.1], [0.17, 0.36], [0.33, 0.55], [0.48, 0.42], [0.43, 0.13], [0.28, 0.01], [0.15, 0.1]]],
};
// letter, place on the line, then where it drifts to: x, y, depth, turn, tilt away, how much is ever written, how much is dust by the end
// The order and the timing matter too: a half written "f" looks like "l" and a half written "g" like "o" or "a", so the g comes last and late.
const WORD = [['f', -1.95, -3.35, 0.5, 0.6, 0.3, 0.5, 1.2, 0.8], ['w', -1.1, -1.6, -0.74, -0.6, -0.26, -0.5, 1.2, 0.62], ['x', 0.5, 0.3, 0.95, -0.7, 0.36, 0.5, 0.78, 0.6], ['p', 1.35, 1.75, -0.3, 0.5, -0.3, 0.5, 0.86, 0.6], ['g', 2.2, 2.45, 0.35, -0.2, 0.3, -0.6, 1.2, 0.6]], LATE = [0, 0, 0, 0.1, 0.75];
// Where each letter tries next. Every order was checked by eye: none of them makes a name, not even half written.
const ORDER = [[-1.2, 0.35, -2.1, 2.25, 1.35], [1.35, -2.2, -0.35, -1.15, 2.3], [0.4, 1.35, -1.25, -2.0, 2.4]];
const S = 1.45;
export default {
  file: 'my_name.txt', pace: 2.3, fall: [0, 0, -9], sweep: [0, 0, 0], // away, into the distance
  air: [0.0105, 0.0108, 0.0115],
  build() {
    const pb = new PB(70), r = pb.r, L = { pal: WHITE, bone: 14 }; // bone 14 is the sheet of paper
    for (let i = 0; i < 260; i++) { const x = r.gauss() * 3.4, y = r.gauss() * 1.7; pb.add(x + 0.4, y + 0.6, -6, { ...L, w: r.range(0.9, 2.3), sh: 0.017 * Math.exp(-(x * x) / 26 - (y * y) / 7), a: 0.55 }); }
    for (let k = -2; k < 3; k++) for (let i = 0; i < 420; i++) { const x = r.range(-8.5, 8.5); pb.add(x, k * 1.05 + 0.02 + 0.012 * Math.sin(x * 1.3 + k), -2.2, { ...L, dir: [r.range(0.02, 0.05), 0, 0], w: 0.0062, sh: 0.15 * Math.exp(-(x * x) / 24) * r.range(0.4, 1.5), a: 0.7 }); } // ruled paper
    for (let set = 0; set < SETS; set++) WORD.forEach(([ch], i) => { const b = set * N + i; const len0 = PEN[ch].map((p) => p.slice(1).reduce((q, v, i) => q + Math.hypot(v[0] - p[i][0], v[1] - p[i][1]), 0)), all = len0.reduce((p, q) => p + q, 0); let done = 0; PEN[ch].forEach((pts, si) => { const from = done / all, part = len0[si] / all; done += len0[si];
      const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3((p[0] - 0.3) * S, (p[1] - 0.35) * S, 0)), false, 'centripetal'), len = c.getLength(), ink = (u, soft) => ({ kind: K.INK, bone: b, x: [from + u * part, b, soft, 9] }), n = Math.round(len * 170);
      for (const pass of ['glow', 'core', 'grain']) for (let i = 0; i < (pass === 'glow' ? n * 0.34 : pass === 'core' ? n : n * 4.2); i++) {
        const u = pass === 'core' ? (i + 0.5) / n : r(), p = c.getPointAt(u), g = c.getTangentAt(u), down = Math.max(0, -g.y), thick = (0.0085 + 0.0215 * down ** 1.4) * smooth(0, 0.08, u + 0.02) * (1 - 0.6 * smooth(0.9, 1, u)), nx = -g.y, ny = g.x;
        if (pass === 'glow') pb.add(p.x, p.y, 0, { ...L, ...ink(u, 0.3), w: r.range(0.06, 0.13), sh: 0.04, a: 0.4 });
        else if (pass === 'core') pb.add(p.x, p.y, 0, { ...L, ...ink(u, 0), dir: [(g.x * len * 0.8) / n, (g.y * len * 0.8) / n, 0], w: thick, sh: (0.2 + 0.24 * down) * r.range(0.6, 1.3), a: 0.8, occ: 0.4 });
        else { const q = r.gauss() * (r() < 0.14 ? 0.075 : 0.021 + thick * 0.4); pb.add(p.x + nx * q, p.y + ny * q, r.gauss() * 0.02, { ...L, ...ink(u, 0), w: r.range(0.004, 0.0105), sh: r.range(0.3, 1.25), a: 0.75 }); } } }); });
    for (let i = 0; i < 1500; i++) pb.add(r.gauss() * 3.8, r.gauss() * 1.9 + 0.3, r.range(-3.5, 2.5), { ...L, bone: 15, w: r.range(0.004, 0.012), sh: 0.9, a: r.range(0.06, 0.5) });
    return pb.build();
  },
  update(o, t) {
    const B = o.u.uBirdP.value; for (let i = 0; i < SETS * N; i++) B[i].set(-1, 0, 3, 1);
    // The pen starts again and again. Two sheets of ink take turns, so one try is still dust in the air when the next begins.
    TRIES.forEach(([a, z], k) => { if (t < a || t >= z) return; const u = (t - a) / (z - a), r = rng(700 + k), hurry = k / (TRIES.length - 1);
      WORD.forEach(([, hx, x, y, zz, ra, rb, most, lost], i) => { const b = (k % SETS) * N + i, d = u * u * (0.35 + 0.65 * hurry), jx = r.range(-0.3, 0.3) * (0.4 + hurry), jy = r.range(-0.42, 0.42) * (0.5 + hurry), jr = r.range(-0.22, 0.22) * (0.5 + hurry), home = lerp(hx, ORDER[k % 3][i], k ? 1 : 0);
        o.bones[b].compose(new THREE.Vector3(home + jx + (x - hx) * d, jy + y * d, zz * d + 0.5 * hurry), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2 * d, rb * d, jr + ra * d)), new THREE.Vector3(1, 1, 1));
        B[b].set(most * (0.92 + 0.08 * hurry) * smooth(0.01 + i * 0.022 + LATE[i] * 0.16, 0.6 + i * 0.012 + LATE[i] * 0.1, u) ** 0.8, -0.1 + (0.5 + lost) * smooth(0.36 + ((i * 2) % 5) * 0.02, 0.97, u), lerp(2.6, 11, smooth(0.62, 1, u)), lerp(1.1, 0.3, smooth(0, 0.4, u))); }); });
    o.bones[14].makeRotationFromEuler(new THREE.Euler(-0.1, 0.12, 0.07)); o.bones[15].makeTranslation(0.1 * (t - 42), 0.08 * (t - 42), 0.5 * (t - 42));
    o.u.uJit.value = 0.014; o.u.uForget.value = 0.35; o.u.uTrail.value.set(0.35, 0.45, 0);
  },
  // Falls towards the page, faster and faster, turning a little.
  cam(t) { const u = clamp((t - 41.9) / 3.9), k = u ** 2.3; return { pos: [0.5 - 0.4 * u, 0.4 - 0.15 * u, 9.8 - 4.3 * k], target: [0.05, 0.1, 0], roll: -0.05 + 0.17 * k }; },
};
