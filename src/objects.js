// The recognisable things: kite, small bike, bird. Shared by their own scene and by the lullaby's faint traces.
import * as THREE from 'three';
import { K } from './particles.js';
import { YELLOW, RED, BLUE, PINK } from './palette.js';
const tri = (pb, A, B, C, n, o) => { for (let i = 0; i < n; i++) { let u = pb.r(), v = pb.r(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
  pb.add(A[0] + (B[0] - A[0]) * u + (C[0] - A[0]) * v, A[1] + (B[1] - A[1]) * u + (C[1] - A[1]) * v, (A[2] || 0) + pb.r.gauss() * 0.01, { ...o, w: o.w * pb.r.range(0.7, 1.25), sh: o.sh * pb.r.range(0.82, 1.18) }); } };
export function buildKite(pb, bone, n, o = {}) {
  const T = [0, 1.15, 0], L = [-0.82, 0.25, 0], R = [0.82, 0.25, 0], B = [0, -1.2, 0], C = [0, 0.25, 0], b = { bone, pal: YELLOW, layer: o.layer ?? 0, x: [0, 0, 0, 9] }, m = n * 0.2;
  // Cloth: a soft underpaint, then fine grains. Four panels, two tones.
  for (const [p, q, k, sh, g] of [[T, L, 1, 0.8, 1], [T, R, 1, 0.3, 1], [B, L, 1.35, 0.34, 1.35], [B, R, 1.35, 0.84, 1.35]]) { tri(pb, p, q, C, Math.round(m * 0.24 * g), { ...b, w: 0.045, sh: sh * 0.5, occ: o.occ ?? 0.8, a: 0.8, x: [0, 0, 0, 0] }); tri(pb, p, q, C, Math.round(m * 0.62 * g), { ...b, w: 0.0115, sh: sh * 1.25, a: 0.8, occ: 0 }); }
  const e = Math.max(14, Math.round(n * 0.011)), k = { ...b, w: 0.0105, sh: 1.35, occ: 0.2 };
  for (const [p, q] of [[T, L], [L, B], [B, R], [R, T]]) pb.chalk(p, q, e, k, 0.012);
  pb.chalk(T, B, e, { ...k, sh: 0.95, w: 0.008 }, 0.006); pb.chalk(L, R, e, { ...k, sh: 0.95, w: 0.008 }, 0.006);
  const N = Math.max(60, Math.round(n * 0.04)); for (let i = 0; i < N; i++) pb.add(0, 0, 0, { ...b, kind: K.TAIL, w: 0.0075, sh: 0.9, occ: 0, x: [(i + 0.5) / N, 1, 1.3 / N, 0] });
  const acc = o.accents || [RED, BLUE, PINK, RED, BLUE], per = Math.round(n * 0.0085);
  acc.forEach((pal, i) => { const s = 0.2 + i * 0.19; for (const sd of [-1, 1]) for (let j = 0; j < per; j++) { const u = pb.r(), v = pb.r.range(-1, 1); pb.add(sd * u * 0.2, v * u * 0.1, 0, { ...b, pal, kind: K.TAIL, w: pb.r.range(0.008, 0.02), sh: 0.75 * pb.r.range(0.6, 1.3), a: 0.75, occ: 0.25, x: [s, 0, 0, 0] }); } });
}
export const BIKE = { r: 0.3, rear: [-0.43, 0.3], front: [0.47, 0.3], bb: [-0.06, 0.27], seat: [-0.19, 0.645], grip: [0.2, 0.845], crank: 0.085 };
export function buildBike(pb, b, q, o = {}) { // b: first of 4 bones (frame, rear wheel, front wheel, crank); q: density
  const c = { pal: RED, layer: o.layer ?? 0, occ: 0.5, bone: b, w: 0.0095, sh: 0.82 }, n = (v) => Math.max(3, Math.round(v * q)), P = (x, y, z = 0) => [x, y, z];
  for (const w of [1, 2]) { const d = { ...c, bone: b + w };
    for (let k = 0; k < 3; k++) pb.ring([0, 0, 0], 0.278 + k * 0.009, n(150), { ...d, w: 0.0068, sh: 0.4 + 0.14 * k }, 0.006);
    pb.ring([0, 0, 0], 0.246, n(110), { ...d, w: 0.0045, sh: 1.5 }, 0.002); pb.ring([0, 0, 0], 0.026, n(24), { ...d, w: 0.01, sh: 1.4 });
    for (let s = 0; s < 14; s++) { const a = (s / 14) * 6.2832; pb.line(P(Math.cos(a) * 0.03, Math.sin(a) * 0.03), P(Math.cos(a) * 0.244, Math.sin(a) * 0.244), n(8), { ...d, w: 0.0028, sh: 1.0, occ: 0 }); } }
  const L = (p, r, k, e = {}) => pb.chalk(P(...p), P(...r), n(k), { ...c, ...e, dust: 2.2 }, 0.0065), top = [-0.155, 0.555], ht = [0.3, 0.665], hb = [0.335, 0.53];
  L(BIKE.bb, BIKE.rear, 34); L(top, BIKE.rear, 36, { w: 0.011 }); L([-0.185, 0.63], BIKE.bb, 36, { w: 0.0115 }); L([0.325, 0.565], BIKE.bb, 44, { w: 0.0135, sh: 1.0 }); L([0.305, 0.635], top, 42, { w: 0.0115, sh: 1.0 }); L(ht, hb, 16, { w: 0.014 });
  for (const z of [-0.03, 0.03]) pb.path([P(...hb, z), P(0.37, 0.47, z), P(...BIKE.front, z)], n(16), { ...c, w: 0.014 }, 0.003);
  L(ht, [0.285, 0.76], 12, { w: 0.013 }); for (const z of [-1, 1]) pb.path([P(0.285, 0.76, 0), P(0.29, 0.825, z * 0.1), P(0.24, 0.85, z * 0.16), P(0.165, 0.84, z * 0.17)], n(10), { ...c, w: 0.01, sh: 1.4 }, 0.002);
  for (const z of [-1, 1]) pb.line(P(0.215, 0.846, z * 0.17), P(0.15, 0.836, z * 0.17), n(8), { ...c, w: 0.0125, pal: PINK, sh: 0.4 });
  // Saddle: a padded back that carries the rider, a narrow nose in front, on its post.
  for (let i = 0; i < n(260); i++) { const u = pb.r(), h = 0.026 * (1 - 0.66 * u ** 0.8); pb.add(-0.345 + 0.25 * u, 0.652 + 0.012 * (1 - u) ** 2 + pb.r.range(-1, 1) * h, 0.02, { ...c, occ: 1, w: 0.0105, sh: 0.8 + 0.7 * pb.r() }); }
  L([-0.21, 0.635], [-0.185, 0.56], 8, { w: 0.01 });
  pb.ring([-0.43, 0.3, 0], 0.325, n(46), { ...c, w: 0.006, sh: 1.1 }, 0.002, 0.7, 3.0); pb.ring([0.47, 0.3, 0], 0.325, n(40), { ...c, w: 0.006, sh: 1.1 }, 0.002, 0.5, 2.5);
  const k = { ...c, bone: b + 3 }; pb.ring([0, 0, 0.02], 0.062, n(40), { ...k, w: 0.008, sh: 1.3 }); pb.line(P(0, 0, 0.05), P(0, -BIKE.crank, 0.05), n(8), { ...k, w: 0.01 }); pb.line(P(0, 0, -0.05), P(0, BIKE.crank, -0.05), n(8), { ...k, w: 0.01 });
}
export function poseBike(bones, b, spin, body, steer = 0) {
  bones[b].copy(body); const w = (i, c, a) => bones[b + i].makeRotationZ(a).setPosition(c[0], c[1], 0).premultiply(body);
  w(1, BIKE.rear, -spin); w(2, BIKE.front, -spin); w(3, BIKE.bb, -spin * 0.42);
  if (steer) bones[b + 2].makeRotationZ(-spin).premultiply(new THREE.Matrix4().makeRotationY(steer)).setPosition(...BIKE.front, 0).premultiply(body);
}
export const pedal = (spin, far) => { const a = -spin * 0.4833 - Math.PI / 2 + (far ? Math.PI : 0); return [BIKE.bb[0] + Math.cos(a) * BIKE.crank, BIKE.bb[1] + Math.sin(a) * BIKE.crank]; };
// Coordinates on a bird: s across the wings (-1..1), v along the chord, last value flags the body.
export function birdUV(r, i, n) {
  if (i < n * 0.24) return [r.range(-1, 1), r.range(-0.5, 0.5), 0, 1]; let u; do { u = r(); } while (r() > (1 - u) ** 0.6 + 0.08); return [(r() < 0.5 ? -1 : 1) * u, r() < 0.2 ? -0.5 + 0.08 * r() : r.range(-0.5, 0.5), 0, 0];
}
export const ident = () => new THREE.Matrix4();
