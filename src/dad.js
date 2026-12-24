// How dad moves in the kitchen. The plan is a list of steps, weight shifts and arm swings on the beat of the music.
// Springs turn the plan into a body: weight arrives before the foot lands, arms and head follow late and swing past.
// It is worked out once, 240 steps a second, and then only read. So the picture is still a pure function of t.
import * as THREE from 'three';
import TL from '../timeline.json';
import { DIM as D, FB, boneTo } from './figure.js';
import { smooth, lerp, clamp } from './util.js';
const { wind: WIND, spin: SPIN, steps: ST, caught: CAUGHT, settle: SETTLE } = TL.files[2].ev;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), T0 = 25.6, T1 = 34.8, HZ = 240, N = Math.round((T1 - T0) * HZ) + 1, TAU = 2 * Math.PI, L3 = 1 / 3;
const turn = (x, z, a) => [x * Math.cos(a) + z * Math.sin(a), z * Math.cos(a) - x * Math.sin(a)]; // about the upright axis
// One turn: a push, then nothing but momentum. He comes out of it a little too far round.
const YAW = (() => { const f = [0], v = (u) => smooth(0, 0.17, u) * (1 - u) ** 1.25; for (let i = 1; i <= 400; i++) f.push(f[i - 1] + v((i - 0.5) / 400)); return (t) => { const x = clamp((t - SPIN[0]) / (SPIN[1] + 0.3 - SPIN[0])) * 400, i = Math.min(399, Math.floor(x)); return (f[i] + (f[i + 1] - f[i]) * (x - i)) / f[400]; }; })();
const FROM = -0.62, whirl = (t) => (TAU - FROM + 0.16) * YAW(t), HUB = 0.16; // HUB: where he turns, in x

// Feet. [lands at, seconds in the air, x, z, how high, only touches the floor]
const around = (t, side) => turn(side * 0.2, 0, FROM + whirl(t)), FEET = {
  L: [[25, 0.3, -0.16, 0, 0.08], [26 + 2 * L3, 0.3, 0.1, 0.05, 0.07, 1], [27, 0.27, -0.27, 0, 0.1], [WIND, 0.28, -0.1, 0.1, 0.08], [ST[0], 0.56, HUB + around(ST[0], -1)[0], around(ST[0], -1)[1], 0.2], [ST[2], 0.26, 0.1, 0.1, 0.09],
    [ST[4], 0.27, 0.56, 0.12, 0.1], [SETTLE, 0.6, 0.46, 0, 0.34], [32, 0.24, 0.36, 0, 0.07], [33 + 2 * L3, 0.3, 0.74, 0.05, 0.07, 1]],
  R: [[26, 0.3, 0.3, 0, 0.1], [27 + 2 * L3, 0.3, -0.07, 0.05, 0.07, 1], [28, 0.27, 0.24, 0, 0.1], [ST[1], 0.25, HUB + around(ST[1], 1)[0], around(ST[1], 1)[1], 0.08], [ST[3], 0.27, 0.7, 0, 0.1], [CAUGHT, 0.29, 1.12, 0, 0.15], [32 + 2 * L3, 0.56, 0.58, 0.05, 0.08, 1], [33, 0.27, 0.98, 0, 0.1]] };
function foot(k, t) {
  const S = FEET[k], sd = k === 'L' ? -1 : 1; let i = 0; while (i < S.length - 1 && t >= S[i + 1][0] - S[i + 1][1]) i++; const [land, air, x, z, h, touch] = S[i], p = S[i - 1], u = p ? clamp((t - land + air) / air) : 1, e = smooth(0, 1, u), up = Math.sin(Math.PI * u);
  const turned = t > SPIN[0] && t < ST[2] ? whirl(t) + FROM : 0, heel = lerp(p?.[5] ? 0.05 : 0, touch ? 0.05 : 0, e), swing = land === ST[0]; let X = p ? lerp(p[2], x, e) : x, Z = p ? lerp(p[3], z, e) : z;
  if (swing && u > 0 && u < 1) { const q = around(t, -1), near = smooth(0, 0.3, u); X = lerp(p[2], HUB + q[0] * 1.25, near); Z = lerp(p[3], q[1] * 1.25, near); X = lerp(X, x, smooth(0.75, 1, u)); Z = lerp(Z, z, smooth(0.75, 1, u)); }
  return { p: V(X, 0.055 + heel + h * up, Z), yaw: turned + sd * 0.95, tip: -0.1 - heel * 9 - 0.5 * up * (1 - 0.6 * u), loose: smooth(0, 0.35, u) * (1 - smooth(0.7, 1, u)) };
}
// Plan of one track: it changes to the next value a little before its time, so the body gets there on it.
const track = (keys, lead = 0.2) => { const K = [...keys].sort((a, b) => a[0] - b[0]); return (t) => { let i = 0; while (i < K.length - 1 && t >= K[i + 1][0] - lead) i++; const a = K[Math.max(0, i - 1)], b = K[i], u = smooth(b[0] - lead, b[0] - lead + 0.1, t); return b.slice(1).map((v, n) => lerp(a[n + 1], v, u)); }; };
// The groove: step and touch, long and short like the bass. s = 1: the step goes to the right.
const UP = [0.31, 0.38, 0.12], MID = [0.36, 0.08, 0.26], LOW = [0.27, -0.25, 0.2], BEATS = [[26, 1], [27, -1], [28, 1], [32, -1], [33, 1], [34, -1]], groove = (f) => BEATS.flatMap(([b, s]) => [[b, ...f(s, 0)], [b + 2 * L3, ...f(s, 1)]]).filter(([t]) => t < WIND - 0.1 || t > SETTLE);
const W = { 26: 0.2, 27: -0.19, 28: 0.15, 32: 0.52, 33: 0.9, 34: 0.7 };
const PLAN = {
  // where the weight is: x, z
  hip: [track([...BEATS.map(([b]) => [b, W[b], 0]), [WIND, -0.02, 0.05], [SPIN[0] + 0.15, HUB, 0], [ST[2], 0.3, 0.02], [ST[3], 0.56, 0.02], [ST[4], 0.8, 0.02], [CAUGHT + 0.05, 0.98, 0], [CAUGHT + 0.4, 0.88, 0], [SETTLE + 0.05, 0.74, 0]], 0.21), 11, 0.8],
  // the spine: to the side, forward
  lean: [track([...groove((s, k) => [k ? 0.03 * s : -0.1 * s, k ? 0.05 : 0.13]), [WIND, -0.13, 0.16], [SPIN[0] + 0.2, 0.05, 0.02], [ST[1], -0.05, 0.02], [ST[2], 0.13, 0.05], [ST[3], 0.33, 0.1], [ST[4], 0.6, 0.12], [CAUGHT, 0.5, 0.2], [CAUGHT + 0.3, -0.26, 0.1], [SETTLE, 0.02, 0.0]], 0.19), 12, 0.62],
  // turned: hips, chest against the hips; tilted: hips, shoulders
  twist: [track([...groove((s, k) => (k ? [-0.1 * s, 0.1 * s, 0.05 * s, -0.05 * s] : [0.24 * s, -0.4 * s, -0.17 * s, 0.24 * s])), [WIND, FROM, -0.3, 0, -0.1], [SPIN[0] + 0.12, FROM, 0.3, 0, 0], [ST[2], FROM + 0.55, 0, 0, 0.06], [ST[4], FROM + 0.5, 0.15, -0.1, 0.14], [CAUGHT, FROM + 0.4, -0.1, 0.1, -0.1], [SETTLE, FROM + 0.46, 0, 0, 0]], 0.2), 12, 0.6],
  head: [track([...groove((s, k) => [k ? -0.05 * s : 0.17 * s]), [WIND, 0.12], [SPIN[0] + 0.3, -0.1], [ST[2], -0.2], [ST[4], 0.24], [CAUGHT, 0.32], [CAUGHT + 0.35, -0.2], [SETTLE, 0.1]], 0.12), 9.5, 0.42],
};
// Hands, seen from their own shoulder: outwards, up, forward.
const hands = (sd) => track([...groove((s, k) => (k ? MID : s === sd ? UP : LOW)), [WIND, ...(sd < 0 ? [0.44, -0.02, 0.06] : [-0.26, -0.03, 0.34])], [SPIN[0] + 0.16, ...(sd < 0 ? [-0.1, -0.05, 0.36] : [0.5, 0.08, 0.05])], [SPIN[0] + 0.46, 0.02, -0.12, 0.27], [ST[1] - 0.05, 0.47, 0.02, 0.1], [ST[2], 0.5, 0.12, 0.05], [CAUGHT + 0.02, 0.48, 0.2, 0.1], [CAUGHT + 0.34, 0.5, sd > 0 ? 0.16 : -0.02, 0.08], [SETTLE - 0.05, 0.4, -0.02, 0.22]], 0.17);
const mill = (t, sd) => { const a = 0.42 + 1.12 * Math.sin((t - ST[2]) * TAU * 1.6 + (sd > 0 ? 0.3 : 3.2)); return [0.5 * Math.cos(a), 0.5 * Math.sin(a), 0.12]; }; // arms beating like wings, one up and one down, while he falls
const wide = (t) => smooth(ST[1], ST[2], t) * (1 - smooth(CAUGHT + 0.3, SETTLE, t)); // arms flung out: the elbows point back, so they never flip over
const milling = (t) => smooth(ST[2] - 0.05, ST[2] + 0.2, t) * (1 - smooth(CAUGHT - 0.12, CAUGHT + 0.06, t));
for (const [k, sd] of [['handL', -1], ['handR', 1]]) { const f = hands(sd); PLAN[k] = [(t) => { const a = f(t), m = milling(t), b = mill(t, sd); return a.map((v, i) => lerp(v, b[i], m)); }, 15, 0.55]; }
// Every landing gives in the knees. [when, how deep, how long]
const GIVE = [...BEATS.flatMap(([b]) => [[b, 0.06, 0.12], [b + 2 * L3, 0.03, 0.09]]).filter(([t]) => t < WIND - 0.1 || t > SETTLE), [WIND + 0.1, 0.11, 0.17], [ST[0], 0.03, 0.1], [ST[1], 0.03, 0.09], [ST[2], 0.05, 0.1], [ST[3], 0.06, 0.1], [ST[4], 0.05, 0.1], [CAUGHT, 0.2, 0.17], [CAUGHT + 0.22, 0.09, 0.2], [SETTLE, 0.05, 0.12]];
PLAN.high = [(t) => [0.842 + 0.04 * smooth(SPIN[0], SPIN[0] + 0.25, t) * (1 - smooth(ST[2], ST[3], t)) - GIVE.reduce((s, [a, d, w]) => s + d * Math.exp(-(((t + 0.05 - a) / w) ** 2)), 0)], 24, 0.75];

const RUN = (() => { // the springs
  const out = {}; for (const k in PLAN) { const [want, w, z] = PLAN[k], x = want(T0).slice(), v = x.map(() => 0), a = new Float32Array(N * x.length); for (let i = 0; i < N; i++) { const g = want(T0 + i / HZ); for (let n = 0; n < x.length; n++) { a[i * x.length + n] = x[n]; v[n] += (w * w * (g[n] - x[n]) - 2 * z * w * v[n]) / HZ; x[n] += v[n] / HZ; } } out[k] = [a, x.length]; }
  // The person holding the camera follows him, a little late.
  const cam = new Float32Array(N * 2), s = [0.05, 0, 0, 0], [h, m] = out.hip, [l, q] = out.lean; for (let i = 0; i < N; i++) { cam[i * 2] = s[0]; cam[i * 2 + 1] = s[2]; s[1] += (22 * (h[i * m] * 0.86 - s[0]) - 8.6 * s[1]) / HZ; s[0] += s[1] / HZ; s[3] += (40 * (l[i * q] * -0.11 - s[2]) - 8.5 * s[3]) / HZ; s[2] += s[3] / HZ; } out.cam = [cam, 2]; return out;
})();
export const read = (k, t) => { const [a, n] = RUN[k], x = clamp((t - T0) * HZ, 0, N - 1.001), i = Math.floor(x), u = x - i; return Array.from({ length: n }, (_, j) => a[i * n + j] + (a[(i + 1) * n + j] - a[i * n + j]) * u); };

// Two bones in space. pole: where the joint points.
function bend(a, b, l1, l2, pole) { const d = b.clone().sub(a), len = Math.min(d.length(), (l1 + l2) * 0.998), dir = d.normalize(), c = (l1 * l1 + len * len - l2 * l2) / (2 * l1 * len), side = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize(); const k = a.clone().addScaledVector(dir, l1 * c).addScaledVector(side, l1 * Math.sqrt(Math.max(0, 1 - c * c))); return [k, a.clone().addScaledVector(dir, len)]; }
// All joints at time t, in the kitchen.
export function body(t) {
  const [hx, hz] = read('hip', t), [lx, lz] = read('lean', t), [ty, tw, rh, rs] = read('twist', t), [hd] = read('head', t), yaw = ty + whirl(t), F = { L: foot('L', t), R: foot('R', t) };
  const frame = (up, y) => { const f = V(Math.sin(y), 0, Math.cos(y)), r = up.clone().cross(f).normalize(); return [r, up, r.clone().cross(up).normalize()]; }, mix = ([r, u, f], x, y2, z) => V().addScaledVector(r, x).addScaledVector(u, y2).addScaledVector(f, z);
  const pel = frame(V(Math.sin(rh), Math.cos(rh), 0).normalize(), yaw), up = V(lx, 1, lz).normalize(), chest = frame(up, yaw + tw), P = V(hx, 0, hz), hip = (s) => P.clone().add(mix(pel, s * D.hip, 0, 0));
  // Never higher than a standing leg can reach: planted feet stay where they are.
  let high = read('high', t)[0]; for (const [k, s] of [['L', -1], ['R', 1]]) { const f = F[k], h = hip(s), r2 = (D.thigh + D.shin) ** 2 * 0.985 - (h.x - f.p.x) ** 2 - (h.z - f.p.z) ** 2, top = f.p.y + Math.sqrt(Math.max(0.02, r2)) - h.y, free = 0.35 * f.loose, over = high - top - free; high -= 0.5 * (over + Math.sqrt(over * over + 0.0004)); }
  P.y = high; const C = P.clone().addScaledVector(up, D.torso), J = { P, C, yaw: yaw + tw, F }, tilt = frame(up.clone().addScaledVector(chest[0], rs).normalize(), yaw + tw);
  const hu = up.clone().multiplyScalar(0.7).add(V(0, 0.45, 0)).addScaledVector(V(Math.cos(0), 0, 0), hd).normalize(); J.N = C.clone().addScaledVector(up, 0.055); J.H = J.N.clone().add(hu);
  const back = wide(t); for (const [k, s] of [['L', -1], ['R', 1]]) {
    const S = P.clone().addScaledVector(up, D.torso - 0.05).add(mix(tilt, s * D.sh, 0, 0)), [x, y2, z] = read('hand' + k, t), G = S.clone().add(mix(chest, s * x, y2, z)); J['S' + k] = S; [J['E' + k], J['W' + k]] = bend(S, G, D.uarm, D.farm, mix(chest, s * lerp(0.75, 0.3, back), lerp(-0.75, -0.3, back), lerp(-0.35, -1, back)));
    const H = hip(s), f = F[k], fy = yaw + s * 0.8; J['H' + k] = H; [J['K' + k], J['A' + k]] = bend(H, f.p, D.thigh, D.shin, V(Math.sin(fy), 0.1, Math.cos(fy)));
  } return J;
}
const [TORSO, HEAD, UAL, FAL, HAL, UAR, FAR, HAR, THL, SHL, FTL, THR, SHR, FTR] = [...Array(FB).keys()];
// Puts him in front of a camera that has walked round by `view`. Each part of him turns its flat side to it.
export function poseDad(bones, b, t, view) {
  const J = body(t), Q = (p) => p.clone().applyAxisAngle(Y, -view), M = (i) => bones[b + i], j = {}; for (const k in J) if (J[k].isVector3) j[k] = Q(J[k]);
  const c = Math.cos(J.yaw - view), wide = Math.sqrt(c * c + 0.42 * (1 - c * c)), thin = (i, k) => { for (let q = 0; q < 3; q++) M(i).elements[q] *= k; }; boneTo(M(TORSO), j.P, j.C); boneTo(M(HEAD), j.N, j.H); thin(TORSO, wide); thin(HEAD, Math.max(0.86, wide));
  for (const [k, ia, ib, ic, ua, fa, ha, s] of [['L', THL, SHL, FTL, UAL, FAL, HAL, -1], ['R', THR, SHR, FTR, UAR, FAR, HAR, 1]]) {
    boneTo(M(ia), j['H' + k], j['K' + k]); boneTo(M(ib), j['K' + k], j['A' + k]); boneTo(M(ua), j['S' + k], j['E' + k]); boneTo(M(fa), j['E' + k], j['W' + k]); boneTo(M(ha), j['W' + k], j['W' + k].clone().multiplyScalar(2).sub(j['E' + k]));
    // Shoes: the sole stays down whichever way they point.
    const f = J.F[k], a = f.yaw - view, y = V(Math.sin(a) * Math.cos(f.tip), Math.sin(f.tip), Math.cos(a) * Math.cos(f.tip)), x = V(0, -s, 0).addScaledVector(y, y.y * s); x.x += Math.abs(y.z) * 0.6; x.normalize(); M(ic).makeBasis(x, y, V(0, 0, 1)).setPosition(j['A' + k]);
  }
}
export const follow = (t) => read('cam', t);
