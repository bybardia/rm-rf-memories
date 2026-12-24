// mom_voice.wav — the "i" stretches into a hummed waveform. Her voice becomes the ground the other memories stand on.
import * as THREE from 'three';
import TL from '../../timeline.json';
import HUM from '../../audio/hum_envelope.json';
import { PB, K, NB } from '../particles.js';
import { amount, AMBER, YELLOW, RED, BLUE, PINK, WHITE, HUES } from '../palette.js';
import { buildKite, buildBike, poseBike, birdUV, BIKE } from '../objects.js';
import { silhouette } from '../silhouette.js';
import { poseRider } from './bike.js';
import { poseDancer, danceAt } from './dance.js';
import { smooth, smoother, lerp, clamp } from '../util.js';
// The i is pulled open: stretch is how far, formed is how much the slices of the letter have become wave.
const stretch = (t) => smoother(TL.hum.start, TL.hum.start + 3.1, t), formed = (t) => smoother(TL.hum.start + 0.12, TL.hum.start + 1.5, t);
// The letter as horizontal slices: [bottom, top, left, right], measured from its own centre.
const LETTER = [[-0.33, -0.25, -0.225, 0.245], [-0.25, 0.14, -0.045, 0.045], [0.14, 0.22, -0.2, 0.045], [0.295, 0.425, 0, 0]];
const slice = (v, u, r) => { const q = v * 0.68, y = -0.33 + (q < 0.55 ? q : q + 0.075), L = LETTER.find((l) => y <= l[1]) ?? LETTER[3], h = L === LETTER[3] ? Math.sqrt(Math.max(0, 0.065 ** 2 - (y - 0.36) ** 2)) : 0; return [L === LETTER[3] ? (u * 2 - 1) * h : L[2] + (L[3] - L[2]) * u, y, 0]; };
// Loudness of the hum we actually hear, 30 values per second, measured from the finished recording by sound/mix.py.
// Lightly smoothed, and lifted a little so the wave thins out but never vanishes while she breathes in.
const heard = (t) => { let s = 0, w = 0; for (let k = -4; k <= 4; k++) { const x = t * HUM.fps + k * 0.75, i = Math.floor(x), a = HUM.values[i] ?? 0, b = HUM.values[i + 1] ?? 0, g = Math.exp(-k * k / 5); s += g * (a + (b - a) * (x - i)); w += g; } return s / w; };
// When she has finished, the others take her tune up and the wave moves with them, a swell on every beat.
const band = (t) => smooth(TL.hum.end + 0.1, TL.hum.end + 1.5, t) * (0.3 + 0.3 * (0.5 + 0.5 * Math.cos(t * 2 * Math.PI)) ** 2);
export function humLevel(t) { const on = smooth(TL.hum.start - 0.5, TL.hum.start + 0.4, t) * (1 - smooth(TL.hum.end + 0.2, TL.hum.end + 1.6, t)); return 0.05 + on * (0.16 + 0.8 * heard(t) ** 0.7) + band(t); }
// The same wave as in the shader. top() is the highest strand at x, which is what wheels and feet stand on.
const CALM = [-4.6, 0.5, 2.75, 0.45], calm = (x) => 1 - CALM[1] * Math.exp(-((x - CALM[0]) ** 2) * 0.32) - CALM[3] * Math.exp(-((x - CALM[2]) ** 2) * 0.45);
const top = (x, t) => { const a = Math.abs(x), i = Math.min(62.9, a * 2.6), n = Math.floor(i), e0 = humLevel(t - n * 0.075), e = e0 + (humLevel(t - (n + 1) * 0.075) - e0) * (i - n), S0 = stretch(t), open = smooth(0, lerp(0.55, Math.max(0.05, S0 * 7), 1 - smooth(0.7, 1, S0)), S0 * 9 - a), w = Math.exp(-x * x * 0.018) * open, c = calm(x); let m = -9;
  for (let s = 0; s <= 11; s++) { const sp = s / 11 - 0.5, y = Math.sin(a * 1.75 - t * 2.6 + sp * 1.9) * 0.7 + Math.sin(a * 3.9 - t * 4.1 + sp * 3.6) * 0.3 + Math.sin(a * 8.3 - t * 6.7 + sp * 6) * 0.1; m = Math.max(m, y * c * e * w * (1.2 - 1.5 * Math.abs(sp)) + sp * 0.42 * w * (0.12 + e)); } return m; };
// A wheel rests where its rim first meets the wave.
const wheel = (x, R, t) => { let m = -9; for (let k = -6; k <= 6; k++) { const a = k * 0.24; m = Math.max(m, top(x + R * Math.sin(a), t) + R * Math.cos(a)); } return m; };
function rideOn(bx, t, s) { const R = 0.303 * s; let a = 0, xr, xf, yr, yf; for (let k = 0; k < 4; k++) { const c = Math.cos(a), n = Math.sin(a); xr = bx + s * (-0.43 * c - 0.3 * n); xf = bx + s * (0.47 * c - 0.3 * n); yr = wheel(xr, R, t); yf = wheel(xf, R, t); a = Math.atan2(yf - yr, xf - xr); }
  return at(xr - s * (-0.43 * Math.cos(a) - 0.3 * Math.sin(a)), yr - s * (-0.43 * Math.sin(a) + 0.3 * Math.cos(a)), 0, s, a); }
function standOn(x, t, s) { const j = danceAt(t * DAD.step + DAD.lead); let y = -9; for (const [f, d] of [[j.footL, j.toeL], [j.footR, j.toeR]]) { const l = Math.hypot(...d); for (const u of [-0.04, 0.03, 0.1, 0.17]) y = Math.max(y, top(x + s * (f[0] + (d[0] / l) * u), t) - s * (f[1] + (d[1] / l) * u - 0.045 + 0.02 * smooth(0.05, 0.17, u))); } return y + 0.03; }
// The birds come back last. Each has its own piece of sky: clear of each other, of the kite and of the dancer's hands. [x, y, size]
export const SKY = [[0.75, 6.05, 0.34], [2.3, 5.15, 0.4], [3.95, 6.1, 0.32], [4.75, 4.45, 0.42], [6.0, 5.75, 0.38], [6.6, 4.05, 0.34], [7.8, 5.25, 0.42], [5.75, 2.75, 0.36], [7.5, 2.7, 0.4], [-4.5, 5.75, 0.36], [-6.2, 4.75, 0.42], [-7.7, 5.9, 0.34]];
export const DAD = { x: 2.65, s: 1.62, step: 1.5, lead: 0.14 }; // lead: a pose is reached on the note, not after it
const at = (x, y, z, s, rz = 0, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, rz)), new THREE.Vector3(s, s, s));
export default {
  file: 'mom_voice.wav', air: [0.013, 0.0072, 0.0034],
  build() {
    const pb = new PB(1), r = pb.r, id = NB - 1;
    buildKite(pb, 0, 6400, { layer: 1, occ: 0.1 });
    for (let i = 0; i < 260; i++) pb.add(0, 0, 0, { pal: YELLOW, kind: K.STRING, layer: 1, bone: id, w: 0.0055, sh: 0.7, a: 0.6, x: [(i + 0.5) / 260, 0.35, 0.6 / 260, 0] });
    const kid = { view: 'side', look: 'child', fist: true, sh: 1.3, w: 0.0062, under: 0.015, solid: 0.13, grow: 1.7 }, red = { pal: RED, layer: 2 };
    pb.glow(silhouette(5, 1900, kid, 'far'), red); buildBike(pb, 1, 0.85, { layer: 2 }); pb.glow(silhouette(5, 5600, kid, 'near'), red);
    pb.glow(silhouette(19, 9500, { sh: 1.4, w: 0.0088, under: 0.021, solid: 0.13, grow: 1.55 }), { pal: BLUE, layer: 3 });
    SKY.forEach(([x, y, sz], b) => { for (let i = 0; i < 330; i++) { const uv = birdUV(r, i, 330); pb.add(x, y, -0.4 - 0.5 * (b % 3), { pal: PINK, kind: K.LOITER, layer: 4, dir: [b, 0, sz], w: 0.0115, sh: r.range(0.5, 1.5), a: 0.85, occ: 0.1, bone: id, x: uv }); } });
    // White light: it has no shape any more. It rises from the wave and falls on everything.
    for (let i = 0; i < 2600; i++) pb.add(r.gauss() * 5.4, r() * 8.2, r.gauss() * 1.2, { pal: WHITE, layer: 5, kind: K.MOTE, bone: id, w: r.range(0.008, 0.02), sh: 0.95, a: 0.12 + 0.8 * r() ** 2, x: [8.2, r.range(0.25, 0.8), 0, 0] });
    const S = 23, N = 640; for (let s = 0; s < S; s++) for (let i = 0; i < N; i++) { const u = (i + 0.5) / N, v = s / (S - 1), c = 1 - Math.abs(v - 0.5) * 2; pb.add((u - 0.5) * 20, 0, 0, { pal: AMBER, kind: K.WAVE, bone: id, dir: slice(Math.min(1, Math.max(0, v + r.range(-0.5, 0.5) / S)), u), w: 0.0038 + 0.0042 * c * c, sh: (0.3 + 0.95 * c ** 2) * r.range(0.8, 1.2), a: 0.45 + 0.4 * c, x: [v, 0, 0.03, 0] }); }
    for (let i = 0; i < 2600; i++) { const x = r.gauss() * 4.8, q = r.gauss(); pb.add(x, 0, r.gauss() * 1.2, { pal: AMBER, kind: K.WAVE, bone: id, dir: slice(r(), r()), w: r.range(0.005, 0.013), sh: 0.75, a: r.range(0.08, 0.5), x: [0.5 + q * 0.75, r.gauss(), 0.002, 0] }); }
    return pb.build();
  },
  update(o, t) {
    const out = 1 - smooth(TL.pullBack[0] + 0.2, TL.pullBack[0] + 2.8, t), L = o.u.uLayer.value, br = 1 + 0.08 * Math.sin(t * 0.8);
    HUES.forEach((h, i) => { if (i < 5) L[1 + i] = smooth(0, 1, amount(h, t)) * [0.34, 0.4, 0.36, 0.6, 1][i] * out * br; }); L[0] = out;
    for (let i = 0; i < 64; i++) o.u.uEnv.value[i] = humLevel(t - i * 0.075);
    o.u.uOpen.value = stretch(t); o.u.uForm.value = formed(t); L[1] *= smooth(TL.hum.start + 0.8, TL.hum.start + 2.6, t); o.bones[NB - 1].identity(); const [YEL, REDS, , PNK] = TL.hum.phrases.map((p) => p.at), rise = smoother(YEL + 0.7, YEL + 3.2, t), ride = 1 - smoother(REDS - 0.7, REDS + 2.6, t); o.u.uGust.value.set(clamp((t - PNK + 0.4) / 2.8), 0, 0, 1);
    const K0 = at(-1.35 + 0.15 * Math.sin(t * 0.5), 1.6 + 2.75 * rise + 0.16 * Math.sin(t * 0.8), -0.8, 1.12, -0.34 + 0.06 * Math.sin(t), -0.3); o.bones[0].copy(K0); o.u.uB.value.set(0, 0.2, 0).applyMatrix4(K0); o.u.uA.value.set(-2.55, top(-2.55, t), 0); o.u.uCalm.value.set(...CALM);
    const bx = -4.9 + 0.045 * (t - REDS) - 5.6 * ride, spin = (t * 0.8 + bx / 1.9) / BIKE.r, B = rideOn(bx, t, 1.9); poseBike(o.bones, 1, spin, B); poseRider(o.bones, 5, spin, B);
    poseDancer(o.bones, 19, t * DAD.step + DAD.lead, 1, at(DAD.x, standOn(DAD.x, t, DAD.s), 0, DAD.s)); o.u.uJit.value = 0.026; o.u.uForget.value = 0.9; o.u.uTrail.value.set(0.5, 0.75, 0);
  },
};
