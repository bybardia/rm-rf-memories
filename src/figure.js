// The skeleton of a simple human silhouette. A pose is a set of joints; each limb is one bone matrix. No faces, ever.
// The body itself is made of light, see silhouette.js.
import * as THREE from 'three';
export const FB = 14; // bones per figure
const [TORSO, HEAD, UAL, FAL, HAL, UAR, FAR, HAR, THL, SHL, FTL, THR, SHR, FTR] = [...Array(FB).keys()];
export const DIM = { thigh: 0.43, shin: 0.43, torso: 0.54, uarm: 0.29, farm: 0.26, hand: 0.09, foot: 0.17, sh: 0.185, hip: 0.085 };
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z), Z = V(0, 0, 1);
export function boneTo(m, a, b, s = 1) {
  const y = b.clone().sub(a).normalize(), z = Z.clone().addScaledVector(y, -y.dot(Z)).normalize(), x = y.clone().cross(z);
  return m.makeBasis(x.multiplyScalar(s), y.multiplyScalar(s), z.multiplyScalar(s)).setPosition(a);
}
// Two-bone reach in the picture plane; bend picks which way the joint folds.
export function reach(a, b, l1, l2, bend) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.min(Math.hypot(dx, dy), (l1 + l2) * 0.999), t = Math.atan2(dy, dx), c = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  return V(a.x + Math.cos(t + bend * c) * l1, a.y + Math.sin(t + bend * c) * l1, (a.z + b.z) / 2);
}
export const mixPose = (A, B, u) => { const j = {}; for (const k in A) j[k] = B[k] === undefined ? A[k] : Array.isArray(A[k]) ? A[k].map((v, n) => v + (B[k][n] - v) * u) : typeof A[k] === 'number' ? A[k] + (B[k] - A[k]) * u : A[k]; return j; };
// j: pelvis, lean, headTilt, side, feet/hands (targets), bends, turn (about the body's own axis, seen from the front); s = overall scale.
export function poseFigure(bones, base, j, s = 1, parent = null) {
  const D = DIM, M = (i) => bones[base + i], q = (v) => v.multiplyScalar(s), up = V(Math.sin(j.lean), Math.cos(j.lean)), rt = V(Math.cos(j.lean + (j.tilt || 0)), -Math.sin(j.lean + (j.tilt || 0)));
  const P = V(...j.pelvis), C = P.clone().addScaledVector(up, D.torso), sz = j.side ? 0.1 : 0, cs = Math.cos(j.turn || 0), wide = Math.sqrt(cs * cs + 0.4 * (1 - cs * cs)), sw = j.side ? 0 : D.sh * cs, hw = j.side ? 0 : D.hip * cs;
  boneTo(M(TORSO), q(P.clone()), q(C.clone()), s); const h = V(Math.sin(j.lean * 0.5 + (j.head || 0)), Math.cos(j.lean * 0.5 + (j.head || 0))), N = C.clone().addScaledVector(h, 0.055); boneTo(M(HEAD), q(N.clone()), q(N.clone().add(h)), s * (j.headScale || 1));
  if (j.turn) for (const i of [TORSO, HEAD]) for (let k = 0; k < 3; k++) M(i).elements[k] *= i === HEAD ? Math.max(wide, 0.86) : wide; // a body seen from the side is narrower
  const limb = (o, tgt, l1, l2, bend, ia, ib, ic, endDir, endLen) => { const k = reach(o, tgt, l1, l2, bend), v = tgt.clone().sub(k), e = k.clone().add(v.setLength(l2)); boneTo(M(ia), q(o.clone()), q(k.clone()), s); boneTo(M(ib), q(k.clone()), q(e.clone()), s); boneTo(M(ic), q(e.clone()), q(e.clone().add(endDir || e.clone().sub(k).setLength(endLen))), s); return e; };
  const S = (k) => C.clone().addScaledVector(rt, k * sw).addScaledVector(up, -0.05).setZ(k * sz), H = (k) => P.clone().addScaledVector(rt, k * hw).setZ(k * sz * 0.6);
  limb(S(-1), V(...j.handL, -sz), D.uarm, D.farm, j.bendAL, UAL, FAL, HAL, j.hdL && V(...j.hdL), D.hand); limb(S(1), V(...j.handR, sz), D.uarm, D.farm, j.bendAR, UAR, FAR, HAR, j.hdR && V(...j.hdR), D.hand);
  limb(H(-1), V(...j.footL, -sz * 0.6), D.thigh, D.shin, j.bendLL, THL, SHL, FTL, V(...(j.toeL || [1, -0.1])), D.foot); limb(H(1), V(...j.footR, sz * 0.6), D.thigh, D.shin, j.bendLR, THR, SHR, FTR, V(...(j.toeR || [1, -0.1])), D.foot);
  if (parent) for (let i = 0; i < FB; i++) M(i).premultiply(parent);
}
