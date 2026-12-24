// my_name.txt — handwriting made of light. One pen writes along the line, and the ink turns to dust behind it. It starts again and again, faster and faster. There is never a word to read.
import * as THREE from 'three';
import TL from '../../timeline.json';
import { PB, K } from '../particles.js';
import { WHITE } from '../palette.js';
import { smooth, lerp, clamp, rng } from '../util.js';
const TRIES = TL.files[4].ev.tries, SETS = 2, PENB = 12, S = 1.45; // PENB: the bone that carries the tip of the pen
// Pen strokes on a baseline at 0. No vowels and no capital on purpose: these letters make no name in any order.
const PEN = {
  f: [[[0, 0.1], [0.2, 0.4], [0.36, 0.9], [0.3, 1.14], [0.19, 1.02], [0.17, 0.5], [0.15, -0.1], [0.12, -0.46], [0.22, -0.52], [0.29, -0.3], [0.22, -0.02], [0.38, 0.06], [0.6, 0.22]]],
  g: [[[0.44, 0.44], [0.27, 0.56], [0.08, 0.42], [0.05, 0.16], [0.18, 0.0], [0.36, 0.12], [0.47, 0.52], [0.46, 0.1], [0.38, -0.36], [0.2, -0.5], [0.07, -0.36], [0.24, -0.13], [0.62, 0.12]]],
  x: [[[0, 0.38], [0.1, 0.54], [0.21, 0.44], [0.29, 0.18], [0.4, 0.0], [0.58, 0.14]], [[0.0, -0.02], [0.18, 0.14], [0.34, 0.38], [0.52, 0.54]]],
  w: [[[0, 0.42], [0.06, 0.54], [0.2, 0.02], [0.38, 0.46], [0.54, 0.01], [0.72, 0.5], [0.84, 0.44], [1.04, 0.52]]],
  p: [[[-0.22, 0.02], [-0.04, 0.2], [0.13, 0.56], [0.15, 0.3], [0.1, -0.2], [0.06, -0.5], [0.1, -0.1], [0.17, 0.36], [0.33, 0.55], [0.48, 0.42], [0.43, 0.13], [0.28, 0.01], [0.15, 0.1]]],
};
const CH = Object.keys(PEN), N = CH.length;
const INK = CH.map((ch) => { const curves = PEN[ch].map((pts) => new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3((p[0] - 0.3) * S, (p[1] - 0.35) * S, 0)), false, 'centripetal')), len = curves.map((c) => c.getLength()), xs = PEN[ch].flat().map((p) => (p[0] - 0.3) * S); return { curves, len, all: len.reduce((p, q) => p + q, 0), min: Math.min(...xs), max: Math.max(...xs) }; });
// What each try writes, in order. A half written "f" looks like "l" and a half written "g" like "o" or "a", so every order was checked by eye and also half written: none of them makes a name.
const ORDER = ['fwpxg', 'xfw', 'wpx', 'px', 'f'];
const TURN = 0.55, inkOf = (k) => ORDER[k].split('').map((c) => CH.indexOf(c));
// The way of the pen in try k: strokes, and little hops through the air between them.
const PLAN = TRIES.map((_, k) => {
  let x = 0, q = 0, last = null; const way = [], place = [];
  inkOf(k).forEach((i) => { const L = INK[i], at = x - L.min; place[i] = [at, q]; let done = 0; L.curves.forEach((c, si) => { const from = c.getPointAt(0).x + at, fy = c.getPointAt(0).y; if (last) { const d = Math.hypot(from - last[0], fy - last[1]) * TURN; way.push({ q, d }); q += d; } if (!si) place[i][1] = q; way.push({ q, d: L.len[si], c, i, at, done }); q += L.len[si]; done += L.len[si]; const e = c.getPointAt(1); last = [e.x + at, e.y]; }); x += L.max - L.min + 0.16; });
  const goal = q, end = x - 0.16, beat = inkOf(k).map((i) => place[i][1]).concat(q); beat[0] = 0; const r = rng(700 + k), hurry = k / (TRIES.length - 1);
  return { way, place, goal, beat, x0: -end / 2 + 0.1, y0: [0, 0.16, -0.2, 0.1, -0.08][k], tilt: k ? r.range(-0.05, 0.07) : 0.015, hurry, r: Array.from({ length: N }, () => [r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)]), a: TRIES[k][0], z: TRIES[k].at(-1) };
});
// Ink used up to now. Each letter takes as long as its note.
const inkAt = (k, t) => { const T = TRIES[k], B = PLAN[k].beat; let j = 0; while (j < T.length - 2 && t >= T[j + 1]) j++; return lerp(B[j], B[j + 1], clamp((t - T[j]) / (T[j + 1] - T[j]))); };
function spot(k, q) { const P = PLAN[k], W = P.way; let j = W.findIndex((w) => q < w.q + w.d); if (j < 0) j = W.length - 1; const w = W[j], put = (c, at, v) => { const p = c.getPointAt(v); return [p.x + at, p.y, 0]; }; let p;
  if (w.c) p = put(w.c, w.at, clamp((q - w.q) / w.d)); else { const m = W[j - 1], n = W[j + 1], v = (q - w.q) / w.d, A = put(m.c, m.at, 1), B = put(n.c, n.at, 0); p = [lerp(A[0], B[0], v), lerp(A[1], B[1], v), 0.25 * Math.sin(Math.PI * v)]; }
  const c = Math.cos(P.tilt), s = Math.sin(P.tilt); return [P.x0 + p[0] * c - p[1] * s, P.y0 + p[0] * s + p[1] * c, p[2] + 0.4 * P.hurry]; }
// The tip of the pen: [x, y, z, how bright]. Up between two tries it flies back to the start in one swing. After the last one it wants to begin again, and goes out.
export function pen(t) {
  const k = PLAN.findIndex((p) => t < p.z), last = TRIES.length - 1; if (k >= 0 && t >= TRIES[k][0]) return [...spot(k, inkAt(k, t)), 1];
  const from = k === 0 ? [3.4, 2.6, 3] : spot(k < 0 ? last : k - 1, PLAN[k < 0 ? last : k - 1].goal), to = k < 0 ? [-1.5, 0.5, 0.8] : spot(k, 0), a = k === 0 ? TRIES[0][0] - 0.5 : PLAN[k < 0 ? last : k - 1].z, z = k < 0 ? a + 0.5 : TRIES[k][0], u = clamp((t - a) / (z - a)), e = u * u * (3 - 2 * u), up = Math.sin(Math.PI * u);
  return [lerp(from[0], to[0], e), lerp(from[1], to[1], e) + 0.5 * up, lerp(from[2], to[2], e) + 0.5 * up, k === 0 ? smooth(0, 0.6, u) : k < 0 ? 1 - smooth(0.1, 0.9, u) : 1];
}
const follow = (t) => { let x = 0, y = 0; for (let i = 0; i < 12; i++) { const p = pen(t - i * 0.045); x += p[0] / 12; y += p[1] / 12; } return [x, y]; }; // the eye is a little behind the pen
export default {
  file: 'my_name.txt', pace: 2.3, fall: [0, 0, -9], sweep: [0, 0, 0], // away, into the distance
  air: [0.0105, 0.0108, 0.0115],
  build() {
    const pb = new PB(70), r = pb.r, L = { pal: WHITE, bone: 14 }; // bone 14 is the sheet of paper
    for (let i = 0; i < 260; i++) { const x = r.gauss() * 3.4, y = r.gauss() * 1.7; pb.add(x + 0.4, y + 0.6, -6, { ...L, w: r.range(0.9, 2.3), sh: 0.017 * Math.exp(-(x * x) / 26 - (y * y) / 7), a: 0.55, x: [0, 0, 0, 7] }); }
    for (let k = -2; k < 3; k++) for (let i = 0; i < 420; i++) { const x = r.range(-8.5, 8.5); pb.add(x, k * 1.05 + 0.02 + 0.012 * Math.sin(x * 1.3 + k), -2.2, { ...L, dir: [r.range(0.02, 0.05), 0, 0], w: 0.0062, sh: 0.15 * Math.exp(-(x * x) / 24) * r.range(0.4, 1.5), a: 0.7 }); } // ruled paper
    for (let set = 0; set < SETS; set++) CH.forEach((ch, i) => { const b = set * N + i, all = INK[i].all; let done = 0; INK[i].curves.forEach((c, si) => { const len = INK[i].len[si], from = done / all, part = len / all; done += len;
      const ink = (u, soft) => ({ kind: K.INK, bone: b, x: [from + u * part, b, soft, 9] }), n = Math.round(len * 170);
      for (const pass of ['glow', 'core', 'grain']) for (let i = 0; i < (pass === 'glow' ? n * 0.34 : pass === 'core' ? n : n * 4.2); i++) {
        const u = pass === 'core' ? (i + 0.5) / n : r(), p = c.getPointAt(u), g = c.getTangentAt(u), down = Math.max(0, -g.y), thick = (0.0085 + 0.0215 * down ** 1.4) * smooth(0, 0.08, u + 0.02) * (1 - 0.6 * smooth(0.9, 1, u)), nx = -g.y, ny = g.x;
        if (pass === 'glow') pb.add(p.x, p.y, 0, { ...L, ...ink(u, 0.3), w: r.range(0.06, 0.13), sh: 0.04, a: 0.4 });
        else if (pass === 'core') pb.add(p.x, p.y, 0, { ...L, ...ink(u, 0), dir: [(g.x * len * 0.8) / n, (g.y * len * 0.8) / n, 0], w: thick, sh: (0.2 + 0.24 * down) * r.range(0.6, 1.3), a: 0.8, occ: 0.4 });
        else { const q = r.gauss() * (r() < 0.14 ? 0.075 : 0.021 + thick * 0.4); pb.add(p.x + nx * q, p.y + ny * q, r.gauss() * 0.02, { ...L, ...ink(u, 0), w: r.range(0.004, 0.0105), sh: r.range(0.3, 1.25), a: 0.75 }); } } }); });
    // The tip of the pen: a point of light with a little haze.
    for (let i = 0; i < 90; i++) { const q = Math.abs(r.gauss()); pb.add(r.gauss() * 0.012 * q, r.gauss() * 0.012 * q, 0.01, { ...L, bone: PENB, layer: 1, w: i < 6 ? 0.2 : i < 20 ? 0.07 : r.range(0.006, 0.02), sh: i < 6 ? 0.05 : i < 20 ? 0.16 : 1.5, a: i < 20 ? 0.5 : 0.9 }); }
    for (let i = 0; i < 1500; i++) pb.add(r.gauss() * 3.8, r.gauss() * 1.9 + 0.3, r.range(-3.5, 2.5), { ...L, bone: 15, w: r.range(0.004, 0.012), sh: 0.9, a: r.range(0.06, 0.5) });
    return pb.build();
  },
  update(o, t) {
    const B = o.u.uBirdP.value; for (let i = 0; i < SETS * N; i++) B[i].set(-1, 0, 1, 1);
    // Two sheets of ink take turns, so one try is still dust in the air when the next begins.
    PLAN.forEach(({ a, z }, k) => { const cut = TRIES[k + SETS]?.[0] ?? 99; if (t < a - 0.02 || t >= cut) return; const P = PLAN[k], ink = inkAt(k, t), fast = P.goal / (z - a), start = a + (0.62 - 0.1 * P.hurry) * (z - a), front = (t - start) * fast * (1.05 + 0.2 * P.hurry), rate = lerp(2.6, 5.5, P.hurry) * (1 + 3 * smooth(cut - 0.3, cut, t));
      inkOf(k).forEach((i) => { const b = (k % SETS) * N + i, [at, q0] = P.place[i], all = INK[i].all, [rx, ry, rz] = P.r[i], mid = at + (INK[i].min + INK[i].max) / 2, d = Math.max(0, front - q0 - all * 0.4) / fast, go = d * d * 1.6; // once most of a letter is dust, it lifts off the page
        const c = Math.cos(P.tilt), s = Math.sin(P.tilt), pos = new THREE.Vector3(P.x0 + at * c + (0.25 * (mid + P.x0) + 0.3 * rx) * go, P.y0 + at * s + (0.35 + 0.4 * ry) * go, 0.4 * P.hurry - 0.8 * go); let used = 0; for (const w of P.way) if (w.i === i) used += clamp((ink - w.q) / w.d) * w.d;
        o.bones[b].compose(pos, new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2 * go, 0.5 * rx * go, P.tilt + 0.35 * rz * go)), new THREE.Vector3(1, 1, 1));
        B[b].set(used > 0 ? (used / all) * 1.07 : -1, (front - q0) / all, (rate * all) / fast, 0.12); }); });
    const p = pen(t); o.bones[PENB].makeTranslation(p[0], p[1], p[2]); o.u.uLayer.value[1] = p[3];
    o.bones[14].makeRotationFromEuler(new THREE.Euler(-0.1, 0.12, 0.07)); o.bones[15].makeTranslation(0.1 * (t - 42), 0.08 * (t - 42), 0.5 * (t - 42));
    o.u.uJit.value = 0.014; o.u.uForget.value = 0.35; o.u.uTrail.value.set(0.35, 0.45, 0);
  },
  // Looks over the shoulder of the pen, and comes closer and closer.
  cam(t) { const u = clamp((t - 41.9) / 3.9), k = u ** 1.9, [x, y] = follow(t); return { pos: [0.45 - 0.35 * u + 0.16 * x, 0.45 - 0.2 * u + 0.1 * y, 9.6 - 4.0 * k], target: [0.05 + 0.24 * x, 0.08 + 0.15 * y, 0], roll: -0.045 + 0.12 * k }; },
};
