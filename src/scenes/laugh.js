// her_laugh.wav — a laugh as a waveform. It bursts into birds that fly past the camera. Three bars become one bird.
import * as THREE from 'three';
import TL from '../../timeline.json';
import { PB, K, NB } from '../particles.js';
import { PINK, WHITE } from '../palette.js';
import { birdUV } from '../objects.js';
import { rng, smooth, smoother, clamp, lerp, bump } from '../util.js';
export const { first: FIRST, gap: GAP, count: BIRDS } = TL.birds, PER = 3, BARS = BIRDS * PER, W = 13.6;
// Loudness of a laugh: a breath in, then "ha ha ha ha", each a little softer.
export const laugh = (u) => { let e = 0.09; for (const [c, a, w] of [[0.1, 0.5, 0.045], [0.215, 0.95, 0.052], [0.33, 1, 0.055], [0.445, 0.86, 0.052], [0.555, 0.95, 0.054], [0.66, 0.88, 0.052], [0.76, 0.76, 0.048], [0.85, 0.56, 0.044], [0.925, 0.36, 0.04]]) e = Math.max(e, a * Math.exp(-(((u - c) / w) ** 2))); return e; };
const barX = (b) => ((b + 0.5) / BARS - 0.5) * W;
// The wave bursts from the middle outwards. Three birds of five fly at the camera and past it, the others climb into the sky and stay.
const EYE = 9.4, OPEN = [[-5.5, 3.1], [-3.7, 4.75], [-2.2, 2.7], [-0.75, 4.3], [1.0, 3.0], [2.55, 4.7], [4.0, 2.75], [5.6, 4.1]];
// How each of them passes the camera: [x, y, seconds, how high it arches]. Found by search: on screen they never cover each other.
const PAST = [[-3.17, 2.77, 1.14, 0.16], [-1.28, 3.81, 1.08, 1.11], [-1.19, 0.63, 1.39, -0.22], [-2.82, 3.71, 1.29, 1.24], [-3.85, 3.47, 1.18, 0.74], [-2.2, 3.12, 1.28, 1.69], [2.14, 3.27, 1.07, 1.68], [4.43, 2.63, 1.09, 1.58], [2.12, 3.34, 1.32, 1.59], [1.55, 0.39, 1.84, -0.83], [4.45, 1.14, 1.85, -0.87], [3.82, 3.96, 1.18, 0.98]];
const FLOCK = (() => {
  const r = rng(805718), f = Array.from({ length: BIRDS }, (_, i) => { const hx = barX(i * PER + 1), stay = i % 5 === 1 || i % 5 === 3; return { hx, stay, sz: stay ? 0.4 + 0.1 * r() : 0.44 + 0.16 * r(), a: r(), b: r(), c: r(), d: r() }; });
  [...f].sort((p, q) => Math.abs(p.hx) - Math.abs(q.hx)).forEach((b, k) => { b.at = FIRST + k * GAP; });
  f.filter((b) => b.stay).forEach((b, k) => { [b.x, b.y] = OPEN[k]; b.z = -0.6 * b.c; });
  f.filter((b) => !b.stay).forEach((b, k) => { b.side = Math.sign(b.hx); [b.x, b.y, b.T, b.bend] = PAST[k]; });
  return f;
})();
const place = (b, t) => { const e = Math.max(0, t - b.at);
  if (!b.stay) { const q = Math.min(1.25, (e / b.T) ** 1.2), n = 1 - q, P = [b.hx * 0.7 + b.x * 0.2, 1.7 + b.y * 0.35 + b.bend, EYE * 0.42]; return [n * n * b.hx + 2 * n * q * P[0] + q * q * b.x, 2 * n * q * P[1] + q * q * b.y, 2 * n * q * P[2] + q * q * (EYE + 1.6)]; }
  const q = clamp(e / 1.7, 0, 1), up = 1 - (1 - q) ** 2.4, across = smooth(0.05, 1.9, e), g = smooth(0.3, 1.8, e); return [lerp(b.hx, b.x, across) + g * (0.13 * Math.sin(t * 0.9 + b.a * 6.28) + 0.12 * (t - 38)), b.y * up + g * 0.11 * Math.sin(t * 1.1 + b.b * 6.28), b.z * across]; };
// Position, heading and wing pose of bird i at time t. Used by the picture and by the overlap test.
export function flight(i, t) {
  const b = FLOCK[i], p = place(b, t), q = place(b, t - 0.12), e = t - b.at, calm = b.stay ? smooth(1.1, 2.2, e) : 0, glide = calm * smooth(-0.1, 0.7, Math.sin(t * 1.1 + b.c * 6.28)), ph = t * (b.stay ? 11 : 15 + 3 * b.b) + b.a * 6.28, s = Math.sin(ph);
  const th = Math.atan2(p[1] - q[1] + 0.05, p[0] - q[0] + 0.06), side = clamp(th, -0.5, 1.45) * (1 - 0.45 * calm) + (b.d - 0.5) * 0.9 * calm + 0.18 * Math.sin(t * 0.7 + b.b * 6.28), on = b.stay ? 0 : smooth(0.05, 0.55, e);
  return { p, sz: b.sz, on: e, stay: b.stay, gone: !b.stay && e > b.T * 1.02, head: lerp(side, Math.PI / 2 - 0.42 * (b.side ?? 0), on), bank: lerp(lerp(0.5 * (b.b - 0.5), (b.b * 2 - 1) * 1.15, calm) + 0.25 * Math.sin(t * 0.6 + b.c * 9), 0.3 * (b.c - 0.5), on), pitch: lerp(0.5 * (b.a - 0.5), 1.02, on),
    a1: lerp(0.2 + 0.85 * s, 0.12 + 0.6 * (b.c - 0.25), glide), a2: lerp(0.1 + 1.0 * Math.sin(ph - 0.9), -0.15 + 0.4 * b.d, glide), fold: lerp(0.5 * Math.max(0, Math.cos(ph)), 0.1 + 0.75 * b.a, glide) };
}
export function birdMatrix(m, f) {
  const c = Math.cos(f.head), s = Math.sin(f.head), cp = Math.cos(f.pitch), sp = Math.sin(f.pitch), X = new THREE.Vector3(c * cp, s * cp, sp), S = new THREE.Vector3(-s, c, 0), N = S.clone().cross(X), cb = Math.cos(f.bank), sb = Math.sin(f.bank);
  const up = N.clone().multiplyScalar(cb).addScaledVector(S, -sb), sd = S.clone().multiplyScalar(cb).addScaledVector(N, sb); return m.makeBasis(X.multiplyScalar(f.sz), up.multiplyScalar(f.sz), sd.multiplyScalar(f.sz)).setPosition(...f.p);
}
export default {
  file: 'her_laugh.wav', air: [0.014, 0.0055, 0.0095], pace: 1.9, fall: [0.25, 2.7, 0], sweep: [0.05, 0.06, 0], // up, where birds go
  build() {
    const pb = new PB(530), r = pb.r, still = { pal: PINK, bone: NB - 1 }; // bones 0-19 belong to the birds
    for (let i = 0; i < 260; i++) pb.add(r.range(-9, 9), r.gauss() * 1.3 + 0.4, -5, { ...still, w: r.range(0.8, 2.0), sh: 0.0065, a: 0.55 });
    pb.chalk([-W * 0.62, 0, 0], [W * 0.62, 0, 0], 420, { ...still, w: 0.0055, sh: 0.22, a: 0.7 }, 0.008);
    for (let b = 0; b < BARS; b++) { const id = (b / PER) | 0, B = FLOCK[id], x = barX(b), h = laugh((b + 0.5) / BARS) * 1.72 * r.range(0.8, 1.08) + 0.04, m = Math.round(560 * (0.55 + 1.1 * B.sz) * (B.stay ? 0.85 : 1.15));
      for (let i = 0; i < m; i++) { const uv = birdUV(r, i, m), under = r() < 0.26, up = (uv[3] ? r.range(-1, 1) : uv[0]) * h, edge = Math.abs(uv[0]);
        pb.add(x + r.range(-1, 1) * 0.066, up, 0, { ...still, pal: !under && r() < 0.05 ? WHITE : PINK, kind: K.BIRD, dir: [id, B.hx, b], w: under ? (B.stay ? 0.02 : 0.03) : 0.0078 * r.range(0.6, 1.4), sh: under ? 0.3 : (uv[3] ? 0.95 : 0.55 + 0.55 * edge) * r.range(0.5, 1.5), a: 0.85, occ: under ? 0.75 : 0.15, x: [uv[0], uv[1], under ? 0.02 : 0, uv[3]] }); }
      for (let i = 0; i < 70; i++) pb.add(x + r.range(-1, 1) * 0.055, r.range(-1, 1) * h, 0, { ...still, kind: K.BIRD, dir: [id, B.hx, b], w: 0.0085, sh: 0.32, a: 0.5, x: [0, 0, 0, 2] }); }
    return pb.build();
  },
  update(o, t) {
    const P = o.u.uBirdP.value; for (let i = 0; i < BIRDS; i++) { const f = flight(i, t); birdMatrix(o.bones[i], f); P[i].set(f.on, f.a1, f.a2, f.fold); }
    // She laughs: the wave jumps with every "ha", holds its breath, and bursts.
    let ha = 0; for (const c of [35.35, 35.52, 35.7, 35.89, 36.02, 36.19, 36.37]) ha = Math.max(ha, bump(c, 0.11, t)); o.u.uGust.value.set(0.42 * ha, 0, 0, (1 + 0.28 * ha) * (1 - 0.62 * smooth(FIRST - 0.34, FIRST - 0.06, t)) + 0.9 * smooth(FIRST - 0.06, FIRST + 0.1, t)); o.u.uJit.value = 0.005; o.u.uForget.value = 0.3;
  },
  // Pushes in on the laugh, is caught by the flock, and is thrown back and up into the sky.
  cam(t) { const a = smoother(FIRST - 1.9, FIRST, t), u = smoother(FIRST - 0.05, FIRST + 1.75, t); return { pos: [lerp(-1.1, 0.2, a), lerp(0.7, 0.55, a) + 1.45 * u, lerp(11.4, 8.2, a) + 3.4 * u], target: [lerp(-0.4, 0.1, a), 0.15 + 2.2 * u + 0.5 * bump(FIRST + 1.05, 0.7, t), 0], roll: 0.05 * bump(FIRST + 0.8, 0.8, t) }; },
};
