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
// The wave bursts from the middle outwards. Three birds of five fly at the camera and past it, the others find each other and circle up as one flock.
const EYE = 9.4, HA = TL.files[3].ev.ha, HZ = 120, TILL = 41.4;
// How each of them passes the camera: [x, y, seconds, how high it arches]. Found by search: on screen they never cover each other.
const PAST = [[-3.17, 2.77, 1.14, 0.16], [-1.28, 3.81, 1.08, 1.11], [-1.19, 0.63, 1.39, -0.22], [-2.82, 3.71, 1.29, 1.24], [-3.85, 3.47, 1.18, 0.74], [-2.2, 3.12, 1.28, 1.69], [2.14, 3.27, 1.07, 1.68], [4.43, 2.63, 1.09, 1.58], [2.12, 3.34, 1.32, 1.59], [1.55, 0.39, 1.84, -0.83], [4.45, 1.14, 1.85, -0.87], [3.82, 3.96, 1.18, 0.98]];
const FLOCK = (() => {
  const r = rng(805718), f = Array.from({ length: BIRDS }, (_, i) => { const hx = barX(i * PER + 1), stay = i % 5 === 1 || i % 5 === 3; return { hx, stay, sz: stay ? 0.4 + 0.1 * r() : 0.44 + 0.16 * r(), a: r(), b: r(), c: r(), d: r() }; });
  [...f].sort((p, q) => Math.abs(p.hx) - Math.abs(q.hx)).forEach((b, k) => { b.at = FIRST + k * GAP; });
  f.filter((b) => !b.stay).forEach((b, k) => { [b.x, b.y, b.T, b.bend] = PAST[k]; });
  return f;
})();
// The flock, step by step: every bird shoots up out of its bar, then steers into a wide rising circle and keeps its distance from the others.
// Worked out once and then only read, so any moment can be opened in any order.
const PATH = (() => {
  const S = FLOCK.filter((b) => b.stay), n = Math.round((TILL - FIRST) * HZ) + 1, len = (v) => Math.hypot(...v);
  S.forEach((b, k) => { b.k = k; b.p = [b.hx, 0, 0]; b.v = [b.hx * -0.12, 5.6 + b.c, -0.4]; b.g = [0, 0, 0]; b.R = 0.86 + 0.34 * ((k * 5) % 8) / 7; b.h = (((k * 3) % 8) / 7 - 0.5) * 2.3; b.track = new Float32Array(n * 9); }); const pan = new Float32Array(n), eye = [0, 0];
  for (let i = 0; i < n; i++) { const t = FIRST + i / HZ, A = S.map((b) => { const e = t - b.at; if (e < 0) return null;
      const cx = 0, cz = -2.4, x = (b.p[0] - cx) / (3.8 * b.R), z = (b.p[2] - cz) / (2.3 * b.R), q = Math.max(0.05, Math.hypot(x, z)), tx = (3.8 * z) / q, tz = (-2.3 * x) / q, l = Math.hypot(tx, tz), on = smooth(0.12, 0.75, e), out = (1 - q) * 2.6;
      const high = 2.95 + b.h + 0.3 * (t - 38.4) + (0.7 * x) / q, want = [(tx / l) * 3.7 + (out * x) / q, clamp(2.2 * (high - b.p[1]), -1.3, 3.6), (tz / l) * 3.7 + (out * z) / q], a = want.map((w, j) => ((w - b.v[j]) / 0.34) * on); a[1] -= 3.2 * (1 - on);
      for (const c of S) if (c !== b && t > c.at) { const d = b.p.map((v, j) => (v - c.p[j]) * (j === 2 ? 0.55 : 1)), m = len(d); if (m < 2.1) d.forEach((v, j) => { a[j] += (v / Math.max(m, 0.2)) * (2.1 - m) * 9 * smooth(0.15, 0.6, e); }); }
      const m = len(a), cap = Math.min(1, 15 / Math.max(m, 0.001)); return a.map((v) => v * cap); });
    S.forEach((b, k) => { const a = A[k]; if (a) for (let j = 0; j < 3; j++) { b.v[j] += a[j] / HZ; b.p[j] += b.v[j] / HZ; b.g[j] += (a[j] - b.g[j]) * (7 / HZ); } b.track.set([...b.p, ...b.v, ...b.g], i * 9); });
    const up = S.filter((b) => t > b.at + 0.3), mid = up.reduce((s, b) => s + b.p[0], 0) / 8; eye[1] += (7 * (mid - eye[0]) - 5 * eye[1]) / HZ; eye[0] += eye[1] / HZ; pan[i] = eye[0]; }
  return { n, pan };
})();
const watch = (t) => { const x = clamp((t - FIRST) * HZ, 0, PATH.n - 1.001), i = Math.floor(x); return lerp(PATH.pan[i], PATH.pan[i + 1], x - i); }; // the camera looks after the flock, a little late
const flown = (b, t) => { const x = clamp((t - FIRST) * HZ, 0, PATH.n - 1.001), i = Math.floor(x), u = x - i; return Array.from({ length: 9 }, (_, j) => lerp(b.track[i * 9 + j], b.track[i * 9 + 9 + j], u)); };
const passing = (b, t) => { const e = Math.max(0, t - b.at), q = Math.min(1.25, (e / b.T) ** 1.2), n = 1 - q, P = [b.hx * 0.7 + b.x * 0.2, 1.7 + b.y * 0.35 + b.bend, EYE * 0.42]; return [n * n * b.hx + 2 * n * q * P[0] + q * q * b.x, 2 * n * q * P[1] + q * q * b.y, 2 * n * q * P[2] + q * q * (EYE + 1.6)]; };
const V = (...a) => new THREE.Vector3(...a);
// Position, direction, upper side and wing pose of bird i at time t. Used by the picture and by the overlap test.
export function flight(i, t) {
  const b = FLOCK[i], e = t - b.at, beats = 2.7 * e + 1.5 * (1 - Math.exp(-Math.max(0, e) / 0.7)) + b.a, ph = 6.2831853 * beats * (b.stay ? 1 : 1.2); let p, fw, up, glide = 0;
  if (b.stay) { const s = flown(b, t), v = V(s[3], s[4], s[5]); p = s.slice(0, 3); fw = v.lengthSq() > 0.01 ? v.clone().normalize() : V(0, 1, 0);
    up = V(s[6] * 1.25, 8.5 + s[7] * 0.5, s[8] * 1.25 - 1.5 - 14 * (1 - smooth(0.25, 1.1, e))); // it leans into the turn; while it climbs we see it from below
    glide = smooth(0.9, 1.7, e) * smooth(0.15, 0.75, Math.sin(t * 2.1 + b.c * 6.28)) * (1 - smooth(0.6, 1.8, s[4])); }
  else { p = passing(b, t); const q = passing(b, t - 0.03), w = passing(b, t + 0.03), at = (o) => [(o[0] - 0.2) / Math.max(0.3, EYE + 2 - o[2]), (o[1] - 1) / Math.max(0.3, EYE + 2 - o[2])], [x0, y0] = at(q), [x1, y1] = at(w), on = smooth(0.05, 0.5, e); // it flies the way it moves across the picture, and towards us
    const K = 26, x = (x1 - x0) * K, y = (y1 - y0) * K, l = Math.hypot(x, y), g = V(x, y, 1.4 * Math.sqrt(0.25 + l * l)).normalize(); fw = V(0, 1, 0).lerp(g, on).normalize(); up = V(-0.5 * g.x, 0.55, -1); }
  const s = Math.sin(ph); return { p, fw, up, sz: b.sz, on: e, stay: b.stay, gone: !b.stay && e > b.T * 1.02,
    a1: lerp(0.18 + 0.8 * s, 0.13 + 0.05 * Math.sin(t * 5 + b.a * 9), glide), a2: lerp(0.08 + 0.95 * Math.sin(ph - 0.9), -0.05, glide), fold: lerp(0.5 * Math.max(0, Math.cos(ph)), 0.12 + 0.2 * b.a, glide) };
}
export function birdMatrix(m, f) { const X = f.fw.clone(), N = f.up.clone().addScaledVector(X, -f.up.dot(X)).normalize(), S = X.clone().cross(N); return m.makeBasis(X.multiplyScalar(f.sz), N.multiplyScalar(f.sz), S.multiplyScalar(f.sz)).setPosition(...f.p); }
// How tall bar b stands: every "ha" of the sound runs through the wave from the middle outwards. A breath in, and the burst lifts bar after bar.
const VOICE = (() => { const r = rng(36); return HA.map(() => { const v = Array.from({ length: BARS + 8 }, () => r()); return Array.from({ length: BARS }, (_, b) => 0.62 + 0.76 * (v[b] * 0.2 + v[b + 1] * 0.6 + v[b + 2] * 0.2)); }); })();
export function bar(b, t) {
  const d = Math.abs(b - (BARS - 1) / 2) / (BARS / 2); let h = 0; HA.forEach((c, k) => { const x = t - c - 0.05 * d; h = Math.max(h, (x < 0 ? Math.exp(-((x / 0.028) ** 2)) : Math.exp(-x / 0.15)) * VOICE[k][b] * (1 - 0.09 * (k % 4))); });
  const hold = smooth(HA[7] + 0.1, FIRST - 0.06, t), go = FIRST + d * BIRDS * GAP * 0.92 - 0.05; return lerp(0.6 + 0.74 * h, 0.24, hold) + 1.05 * smooth(go, go + 0.13, t);
}
export default {
  file: 'her_laugh.wav', air: [0.014, 0.0055, 0.0095], pace: 1.9, fall: [0.25, 2.7, 0], sweep: [0.05, 0.06, 0], // up, where birds go
  build() {
    const pb = new PB(530), r = pb.r, still = { pal: PINK, bone: NB - 1 }; // bones 0-19 belong to the birds
    for (let i = 0; i < 260; i++) pb.add(r.range(-9, 9), r.gauss() * 1.3 + 0.4, -5, { ...still, w: r.range(0.8, 2.0), sh: 0.0065, a: 0.55, x: [0, 0, 0, 7] });
    pb.chalk([-W * 0.62, 0, 0], [W * 0.62, 0, 0], 420, { ...still, w: 0.0055, sh: 0.22, a: 0.7 }, 0.008);
    for (let b = 0; b < BARS; b++) { const id = (b / PER) | 0, B = FLOCK[id], x = barX(b), h = laugh((b + 0.5) / BARS) * 1.72 * r.range(0.8, 1.08) + 0.04, m = Math.round(560 * (0.55 + 1.1 * B.sz) * (B.stay ? 0.85 : 1.15));
      for (let i = 0; i < m; i++) { const uv = birdUV(r, i, m), under = r() < 0.26, up = (uv[3] ? r.range(-1, 1) : uv[0]) * h, edge = Math.abs(uv[0]);
        pb.add(x + r.range(-1, 1) * 0.066, up, 0, { ...still, pal: !under && r() < 0.05 ? WHITE : PINK, kind: K.BIRD, dir: [id, B.hx, b], w: under ? (B.stay ? 0.02 : 0.03) : 0.0078 * r.range(0.6, 1.4), sh: under ? 0.3 : (uv[3] ? 0.95 : 0.55 + 0.55 * edge) * r.range(0.5, 1.5), a: 0.85, occ: under ? 0.75 : 0.15, x: [uv[0], uv[1], under ? 0.02 : 0, uv[3]] }); }
      for (let i = 0; i < 70; i++) pb.add(x + r.range(-1, 1) * 0.055, r.range(-1, 1) * h, 0, { ...still, kind: K.BIRD, dir: [id, B.hx, b], w: 0.0085, sh: 0.32, a: 0.5, x: [0, 0, 0, 2] }); }
    return pb.build();
  },
  update(o, t) {
    const P = o.u.uBirdP.value; for (let i = 0; i < BIRDS; i++) { const f = flight(i, t); if (f.gone && f.on > 2) f.p = [0, 0, 400]; birdMatrix(o.bones[i], f); // far behind us, or the camera would meet them again on its way out
      P[i].set(f.on, f.a1, f.a2, f.fold); }
    for (let b = 0; b < BARS; b++) o.u.uEnv.value[b] = bar(b, t); o.u.uJit.value = 0.005; o.u.uForget.value = 0.3;
  },
  // Pushes in on the laugh, is caught by the flock, is thrown back and up into the sky, and turns after the birds.
  cam(t) { const a = smoother(FIRST - 1.9, FIRST, t), u = smoother(FIRST - 0.05, FIRST + 1.6, t), w = watch(t); return { pos: [lerp(-1.1, 0.2, a) + 0.35 * w, lerp(0.7, 0.55, a) + 1.45 * u, lerp(11.4, 8.2, a) + 3.4 * u], target: [lerp(-0.4, 0.1, a) + 0.8 * w, 0.15 + 2.3 * u + 0.4 * bump(FIRST + 1.0, 0.7, t), 0], roll: 0.05 * bump(FIRST + 0.8, 0.8, t) }; },
};
