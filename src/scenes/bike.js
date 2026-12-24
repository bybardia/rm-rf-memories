// first_bike.mp4 — a small bike wobbles down a street, a hand lets go of the seat, the child rides away alone.
import * as THREE from 'three';
import TL from '../../timeline.json';
import { PB, K } from '../particles.js';
import { RED, BLUE, PINK } from '../palette.js';
import { buildBike, poseBike, pedal, BIKE } from '../objects.js';
import { poseFigure, mixPose } from '../figure.js';
import { silhouette } from '../silhouette.js';
import { smooth, smoother, lerp, ramp, bump } from '../util.js';
const { in: IN, break: BRK, ev: { wobble: WOB, letGo: LG, stop: STOP, arm: ARM } } = TL.files[1], S = 0.62, V = 1.95;
export function poseRider(bones, b, spin, body, sway = 0) {
  const q = (p) => p.map((v) => v / S), f = (far) => { const p = pedal(spin, far); return q([p[0] - 0.03, p[1] + 0.055]); };
  poseFigure(bones, b, { side: true, headScale: 1.28, pelvis: q([-0.262, 0.742]), lean: 0.46 + 0.07 * sway, head: -0.1 - 0.16 * sway, handL: q([BIKE.grip[0] - 0.045, BIKE.grip[1] + 0.02]), handR: q([BIKE.grip[0] - 0.045, BIKE.grip[1] + 0.02]), bendAL: -1, bendAR: -1,
    footL: f(true), footR: f(false), bendLL: 1, bendLR: 1, toeL: [1, -0.12], toeR: [1, -0.12], hdL: [1, -0.1], hdR: [1, -0.1] }, S, body);
}
export default {
  file: 'first_bike.mp4', air: [0.026, 0.006, 0.004], pace: 1.8, fall: [-3.4, -0.5, 0], sweep: [0.13, 0, 0], stay: 0.45, // streams away behind the ride, the far end of the street first
  build() {
    const pb = new PB(77), r = pb.r, sc = (per, soft = 4) => ({ kind: K.SCROLL, x: [per, 1, soft, 0] });
    for (let i = 0; i < 300; i++) { const x = r.gauss() * 5 - 1; pb.add(x, 0.7 + Math.abs(r.gauss()) * 1.5, -17, { pal: RED, w: r.range(1.0, 2.4), sh: 0.0165 * Math.exp(-((x + 1) ** 2) / 90), a: 0.6 }); }
    // Houses across the street: dark shapes against the dusk, a few lit windows.
    // They stand on a lawn that runs down to the kerb, each with a door, a path and light falling on the grass.
    const Lh = 40, zh = -10, yard = { pal: RED, ...sc(Lh, 5) }, HS = []; for (let h = 0; h < 10; h++) HS.push({ x0: -Lh / 2 + h * 4, w: r.range(1.1, 1.45), H: r.range(1.3, 1.6), up: r.range(0.6, 0.85), lit: [0, 1].map(() => (r() < 0.5 ? BLUE : r() < 0.4 ? PINK : RED)) });
    for (let i = 0; i < 2300; i++) { const z = lerp(zh - 0.6, -2.5, r()), d = 4.6 - z; pb.add(r.range(-Lh / 2, Lh / 2), 0, z, { ...yard, w: 0.02 * d * r.range(0.8, 1.2), dir: [0.02 * d, 0, 0], sh: 0.0068, a: 0.95, occ: 0.98 }); }
    for (const { x0, w, H, up, lit } of HS) { const R = H + up, z = zh, o = { ...yard, occ: 0.98 }, e = { ...yard, w: 0.014, sh: 0.1, a: 0.8 };
      for (let i = 0; i < 640; i++) { const x = r.range(-w, w), top = H + (R - H) * (1 - Math.abs(x) / w); pb.add(x0 + x, 0.09 + r() * (top - 0.09), z, { ...o, w: r.range(0.1, 0.15), sh: 0.0055, a: 0.96 }); }
      pb.chalk([x0 - w, 0, z], [x0 - w, H, z], 16, e, 0.016); pb.chalk([x0 + w, 0, z], [x0 + w, H, z], 16, e, 0.016); pb.chalk([x0 - w * 1.03, 0, z], [x0 + w * 1.03, 0, z], 26, { ...e, sh: 0.19 }, 0.012); for (const sd of [-1, 1]) pb.chalk([x0 + sd * w * 1.12, H - 0.06, z], [x0, R + 0.05, z], 26, { ...e, w: 0.018, sh: 0.17 }, 0.016);
      pb.path([[x0 - 0.17, 0, z], [x0 - 0.17, 0.72, z], [x0 + 0.17, 0.72, z], [x0 + 0.17, 0, z]], 8, { ...e, w: 0.012, sh: 0.2 }, 0.006);
      lit.forEach((pal, k) => { const wx = x0 + (k ? 0.58 : -0.58) * w; for (let i = 0; i < 63; i++) { const gx = (i % 7) / 6 - 0.5, gy = ((i / 7) | 0) / 8 - 0.5; if (Math.abs(gx) < 0.05 || Math.abs(gy) < 0.03) continue; pb.add(wx + gx * 0.3, 0.86 + gy * 0.4, z, { ...o, pal, w: 0.025, sh: 0.34 * r.range(0.6, 1.3), a: 0.8 }); }
        for (let i = 0; i < 26; i++) { const q = r(); pb.add(wx + r.range(-0.2, 0.2) * (1 + q), 0.01, z + 0.25 + q * 1.7, { ...yard, pal, dir: [0.05, 0, 0], w: 0.02, sh: 0.085 * (1 - q), a: 0.6 }); } });
      for (const sd of [-1, 1]) pb.line([x0 + sd * 0.17, 0, z], [x0 + sd * 0.26, 0, -3.35], 20, { ...yard, w: 0.008, sh: 0.1, a: 0.7 }, 0.01); // path to the pavement
      for (const sd of [-1, 1]) for (let i = 0; i < 34; i++) { const a = r() * Math.PI, q = Math.sqrt(r()); pb.add(x0 + sd * (w * 0.72) + Math.cos(a) * q * 0.36, Math.sin(a) * q * 0.27, z + 0.5, { ...o, w: r.range(0.03, 0.055), sh: 0.014 + 0.05 * Math.sin(a) * q, a: 0.92 }); } } // bushes at the wall
    for (let i = 0; i < 3000; i++) { const z = -3.35 - 6.5 * r() ** 1.5, d = 4.6 - z; pb.add(r.range(-Lh / 2, Lh / 2), 0.02, z, { ...yard, dir: [r.gauss() * 0.0012 * d, 0.0028 * d, 0], w: 0.0012 * d, sh: r.range(0.015, 0.075), a: 0.7 }); }
    for (const [z, sh] of [[-3.35, 0.1], [-2.42, 0.0]]) if (sh) pb.line([-12, 0.03, z], [12, 0.03, z], 290, { pal: RED, ...sc(24, 4), w: 0.0055, sh }, 0.006);
    const Ll = 24; for (let h = 0; h < 4; h++) { const x = -12 + h * 6, z = -2.9, o = { pal: RED, ...sc(Ll, 3), w: 0.009, sh: 0.17, occ: 0.4 }; pb.chalk([x, 0, z], [x, 2.5, z], 70, o, 0.01); pb.path([[x, 2.5, z], [x + 0.12, 2.62, z], [x + 0.36, 2.6, z]], 8, o); for (let i = 0; i < 40; i++) pb.add(x + r.range(0.3, 0.5), 2.585 + r.gauss() * 0.006, z, { ...o, pal: PINK, w: 0.018, sh: 0.6, a: 0.7 }); for (let i = 0; i < 14; i++) pb.add(x + 0.4 + r.gauss() * 0.06, 2.5 - r() * 0.16, z, { ...o, pal: PINK, w: r.range(0.12, 0.24), sh: 0.022, a: 0.5, occ: 0 }); }
    // Road: brush strokes running with the motion, a kerb and a broken centre line.
    for (let i = 0; i < 9000; i++) { const z = -2.6 + 4.7 * r(), x = r.range(-11, 11), pool = Math.exp(-(z * z) / 0.5); pb.add(x, 0, z, { pal: RED, ...sc(22, 4), dir: [r.range(0.005, 0.028), 0, 0], w: r.range(0.0025, 0.0055), sh: (0.02 + 0.2 * pool) * r.range(0.2, 1.8) * (1 - 0.75 * smooth(0.5, 2, z)), a: 0.75 }); }
    for (const z of [-2.3, -2.42]) pb.line([-11, 0.06, z], [11, 0.06, z], 380, { pal: RED, ...sc(22, 4), w: 0.006, sh: 0.15 }, 0.009);
    for (let d = 0; d < 11; d++) for (let i = 0; i < 80; i++) pb.add(-11 + d * 2 + r() * 0.95, 0.002, -0.95 + r.range(-0.045, 0.045), { pal: RED, ...sc(22, 4), dir: [0.03, 0, 0], w: 0.008, sh: 0.2, a: 0.7 });
    // Dad behind, then the child astride the bike: far limbs, frame, near limbs. Everybody is one body of light.
    pb.glow(silhouette(18, 10500, { view: 'side', sh: 0.78, fingers: 43, w: 0.0086, under: 0.021 }), { pal: RED });
    const kid = { view: 'side', look: 'child', sh: 0.78, fist: true, w: 0.0064, under: 0.0165 };
    pb.glow(silhouette(4, 2600, kid, 'far'), { pal: RED }); buildBike(pb, 0, 1.55); pb.glow(silhouette(4, 8200, kid, 'near'), { pal: RED });
    return pb.build();
  },
  // How far the street has moved, and where the two are on it. The street stops with dad; the child does not.
  ride(t) { const u = t - IN, street = V * (u - ramp(LG + 0.35, STOP + 0.5, t)), dad = V * (u - ramp(LG + 0.2, STOP, t)); return { street, dad, dx: -0.88 + dad - street, kx: 0.12 + V * u - street, kz: -1.9 * smooth(LG + 0.5, LG + 4.4, t) }; },
  shake(t) { return 0.2 + 0.95 * bump(WOB, 0.75, t) + 0.85 * bump(LG + 0.5, 0.5, t) - 0.1 * smooth(LG + 1, LG + 2, t); },
  update(o, t) {
    const { street, dad, dx, kx, kz } = this.ride(t), w = this.shake(t), q = t * 2 * Math.PI - 0.13, spin = (V * (t - IN)) / BIKE.r, M = (x, y, z) => new THREE.Vector3(x, y, z), free = smooth(LG, LG + 0.5, t);
    const body = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.17 * w * Math.sin(q), 0.24 * w * Math.sin(q + 0.9) + 0.22 * smooth(LG + 0.8, LG + 2.6, t), 0.055 * w * Math.sin(q + 0.3), 'YXZ')); body.setPosition(kx + 0.05 * w * Math.sin(q * 0.5), 0, kz);
    poseBike(o.bones, 0, spin, body, 0.62 * w * Math.sin(q + 1.7)); poseRider(o.bones, 4, spin, body, w * Math.sin(q + 2.2)); o.u.uScroll.value = street;
    // Dad: runs, three steps to a beat, with a hand on the seat, lets go, runs out, stands, lifts an arm.
    const g = (dad * Math.PI * 3) / V, st = (p) => [Math.cos(p) * 0.34, 0.08 + Math.max(0, -Math.sin(p)) * 0.24], a = st(g), b = st(g + Math.PI), halt = smooth(STOP - 0.45, STOP + 0.15, t), up = smoother(ARM[0], ARM[1], t), seat = M(-0.36, 0.7, 0).applyMatrix4(body);
    const run = { side: true, pelvis: [dx, 0.85 + 0.025 * Math.cos(g * 2)], lean: 0.42, head: -0.12, handR: [0, 0], bendAR: -1, handL: [0, 0], bendAL: -1, footL: [dx + a[0], a[1]], footR: [dx + b[0], b[1]], bendLL: 1, bendLR: 1, toeL: [1, a[1] > 0.12 ? -0.6 : -0.1], toeR: [1, b[1] > 0.12 ? -0.6 : -0.1] };
    const still = { ...run, pelvis: [dx + 0.02, 0.872 + 0.004 * Math.sin(t * 3)], lean: 0.03, head: 0.04, footL: [dx - 0.13, 0.06], footR: [dx + 0.13, 0.06], toeL: [1, -0.1], toeR: [1, -0.1] }, j = mixPose(run, still, halt);
    // The arm: on the seat, then stretched after it, then down, then up in the air. Angles around the shoulder.
    const sx = j.pelvis[0] + Math.sin(j.lean) * 0.49, sy = j.pelvis[1] + Math.cos(j.lean) * 0.49, ang = lerp(lerp(-0.42, -0.15, bump(LG + 0.45, 0.55, t)) - 0.95 * smooth(LG + 0.7, STOP, t) * (1 - up), 1.0 + 0.17 * Math.sin((t - ARM[1]) * 2 * Math.PI) * smooth(ARM[1] - 0.1, ARM[1] + 0.2, t), up), rad = lerp(0.53, 0.55, up), reach = [sx + Math.cos(ang) * rad, sy + Math.sin(ang) * rad];
    j.handR = [lerp(seat.x - 0.105, reach[0], free), lerp(seat.y + 0.07, reach[1], free)]; j.hdR = [lerp(1, Math.cos(ang + 0.25), up), lerp(-0.45 + 0.45 * free, Math.sin(ang + 0.25), up)];
    // The other hand hovers behind the child too, and later rests on his hip.
    const near = 1 - smooth(LG + 0.4, STOP - 0.2, t); j.handL = [lerp(j.pelvis[0] + 0.05 * halt + 0.24 * Math.cos(g) * (1 - halt), seat.x + 0.05, near), lerp(0.94 + 0.09 * halt, seat.y + 0.3 + 0.03 * Math.sin(g), near)];
    poseFigure(o.bones, 18, j); const H = o.bones[25].clone(), open = Math.max(free * (1 - 0.4 * halt), up); // fingers open as the seat leaves them
    for (let k = 0; k < 5; k++) { const th = k === 4, an = th ? 0.95 : (k - 1.6) * (0.08 + 0.24 * open) + 0.1 - 0.75 * (1 - open); o.bones[43 + k].makeRotationZ(an).setPosition(th ? -0.015 : 0.024 - k * 0.0155, th ? 0.035 : 0.1, 0.01 * k).premultiply(H); }
    o.u.uJit.value = 0.006; o.u.uForget.value = 0.45; o.u.uTrail.value.set(-0.42 * (1 - halt), 0.06, 0);
  },
  // Close and unsteady while he holds on. Once he lets go the camera falls back and gives them the street.
  // When the far end of it goes, it turns back to dad, who still has his arm up.
  cam(t) { const u = smoother(LG - 0.05, LG + 2.6, t), k = smoother(BRK - 0.25, BRK + 1.35, t), w = this.shake(t) * (1 - u); return { pos: [lerp(1.0, 0.75, u) - 1.5 * k + 0.05 * w * Math.sin(t * 5.3), lerp(0.92, 1.5, u) + 0.04 * w * Math.sin(t * 6.9 + 1), lerp(4.05, 8.0, u) - 1.7 * k], target: [lerp(-0.24, 1.05, u) - 2.0 * k + 0.04 * w * Math.sin(t * 4.7 + 2), lerp(0.86, 1.2, u), 0], roll: 0.022 * w * Math.sin(t * 5.9) }; },
};
