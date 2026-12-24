// A person made of light: one continuous body in one tone. No seams and nothing drawn inside.
// Hair, belly, shirt hem and rolled sleeves exist only in the outline, and the outline turns to dust.
// Every point is pulled by two bones at once, so skin and cloth stretch over the joints instead of breaking there.
import { DIM as D } from './figure.js';
import { rng } from './util.js';
const [TORSO, HEAD, UAL, FAL, HAL, UAR, FAR, HAR, THL, SHL, FTL, THR, SHR, FTR] = [...Array(14).keys()];
const ss = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const curve = (pts) => (y) => { let i = 1; while (i < pts.length - 1 && y > pts[i][0]) i++; const [a, b] = [pts[i - 1], pts[i]], s = ss(a[0], b[0], y); return [a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s]; };
const sym = (pts) => curve(pts.map(([y, r]) => [y, -r, r]));
// Where a point sits: on one bone, or gliding from one bone of a limb to the next around the joint at y = len.
const on = (A) => (x, y) => [x, y, A, x, y, A, 0];
const limb = (A, len, B, k = 0.12) => (x, y) => [x, y, A, x, y - len, B, ss(len - k, len + k, y)];
// Shapes: strip = a width that changes along the bone, oval, web = cloth stretched between two bones, tuft = a lock of hair.
const strip = (y0, y1, prof, at, o = {}) => { let m = 0, a = 0; for (let i = 0; i < 24; i++) { const [l, q] = prof(y0 + ((y1 - y0) * (i + 0.5)) / 24); m = Math.max(m, q - l); a += Math.max(0, q - l); } a *= (y1 - y0) / 24;
  return { area: a, fine: o.fine ?? 1, edge: (y1 - y0) * (o.edge ?? 1), dust: o.dust ?? 1, pick(r, out, inset) { let y, l, q, k = 0; if (out != null) { y = r.range(y0, y1); [l, q] = prof(y); return at(r() < 0.5 ? l - out : q + out, y); }
    do { y = r.range(y0, y1); [l, q] = prof(y); } while (r() * m > q - l && ++k < 40); const i = Math.min(inset, (q - l) * 0.35); return at(r.range(l + i, q - i), y); } }; };
const oval = (cx, cy, rx, ry, at, o = {}) => ({ area: Math.PI * rx * ry, fine: o.fine ?? 0.6, edge: (rx + ry) * 2 * (o.edge ?? 1), dust: o.dust ?? 1, pick(r, out, inset) { const a = r() * 6.2831853, q = out != null ? 1 : Math.sqrt(r()), e = out != null ? out : -Math.min(inset, rx * 0.35) * q; return at(cx + Math.cos(a) * (rx * q + e), cy + Math.sin(a) * (ry * q + e)); } });
const web = (p, A, q, B, area) => ({ area, fine: 0.8, edge: 0, dust: 0, pick(r) { const u = r() ** 0.8, v = r(), a = p(u), b = q(u); return [a[0], a[1], A, b[0], b[1], B, v]; } });
const tuft = (x, y, ang, len, w, at, bend = 0) => ({ area: len * w * 0.6, fine: 0.34, edge: len * 1.6, dust: 0.25, pick(r, out) { const u = r() ** (out != null ? 0.8 : 1.3), a = ang + bend * u, h = (w / 2) * (1 - u) ** 0.8, s = out != null ? (r() < 0.5 ? -1 : 1) * (h + out * 0.4) : r.range(-h, h); return at(x + Math.cos(a) * len * u - Math.sin(a) * s, y + Math.sin(a) * len * u + Math.cos(a) * s); } });
const shoe = (flip) => (y) => { const top = curve([[-0.06, 0, 0.012], [-0.02, 0, 0.05], [0.05, 0, 0.046], [0.12, 0, 0.018], [0.182, 0, -0.012]])(y)[1], b = 0.054 - 0.02 * ss(0.12, 0.182, y); return flip ? [-b, top] : [-top, b]; };
function hand(b, F, fist) { const at = on(b), s = [strip(-0.05, 0.085, sym([[-0.05, 0.029], [0.0, 0.031], [0.04, 0.036], [0.085, 0.032]]), at, { fine: 0.55 })];
  if (F) return [...s, ...[0, 1, 2, 3].map((k) => strip(0, 0.098, sym([[0, 0.0135], [0.08, 0.0125], [0.098, 0.007]]), on(F + k), { dust: 0.3, fine: 0.4 })), strip(-0.02, 0.08, sym([[-0.02, 0.018], [0.06, 0.0135], [0.08, 0.008]]), on(F + 4), { dust: 0.3, fine: 0.4 })];
  if (fist) return s;
  for (let k = 0; k < 4; k++) s.push(tuft(-0.027 + k * 0.018, 0.066, Math.PI / 2 - (k - 1.5) * 0.34, 0.1, 0.022, at)); s.push(tuft(0.026, 0.012, 0.55, 0.095, 0.026, at)); return s; }
// Parts of one person. b: first bone, o: { view, look, fingers }
function parts(b, o, group) {
  const side = o.view === 'side', dad = o.look !== 'child', B = (i) => b + i, L = D.thigh, U = D.uarm, near = group !== 'far', far = group !== 'near', P = [];
  const arm = (u, f, h, F) => { P.push(strip(-0.055, U + D.farm + 0.01, dad ? sym([[-0.055, 0.042], [0.0, 0.068], [0.1, 0.064], [0.205, 0.066], [0.25, 0.076], [0.268, 0.044], [0.36, 0.044], [0.46, 0.033], [0.56, 0.026]]) : sym([[-0.05, 0.04], [0.0, 0.07], [0.14, 0.078], [0.17, 0.05], [0.29, 0.043], [0.42, 0.037], [0.56, 0.03]]), limb(B(u), U, B(f), 0.1)), ...hand(B(h), F, o.fist)); };
  const leg = (t, s, f, flip) => { P.push(strip(-0.06, L + (dad ? 0.415 : 0.43), dad ? sym([[-0.06, 0.08], [0.02, 0.098], [0.2, 0.084], [0.43, 0.064], [0.62, 0.058], [0.82, 0.069], [0.845, 0.074]]) : sym([[-0.06, 0.08], [0.03, 0.105], [0.24, 0.103], [0.335, 0.108], [0.36, 0.062], [0.46, 0.06], [0.58, 0.06], [0.86, 0.042]]), limb(B(t), L, B(s), 0.13)), strip(-0.06, 0.182, shoe(flip), on(B(f)), { fine: 0.7 })); };
  if (side) { if (far) { arm(UAL, FAL, HAL); leg(THL, SHL, FTL, false); } if (!near) return P; leg(THR, SHR, FTR, false); }
  else { leg(THL, SHL, FTL, true); leg(THR, SHR, FTR, false); P.push(web((u) => [-0.07, 0.02 + 0.17 * u], B(THL), (u) => [0.07, 0.02 + 0.17 * u], B(THR), 0.012)); arm(UAL, FAL, HAL); }
  const T = on(B(TORSO)), H = on(B(HEAD)), hem = dad ? -0.155 : -0.07;
  const body = side ? (dad ? [[-0.155, -0.152, 0.142], [-0.12, -0.134, 0.15], [-0.03, -0.112, 0.172], [0.07, -0.096, 0.186], [0.17, -0.092, 0.166], [0.3, -0.102, 0.116], [0.42, -0.1, 0.086], [0.5, -0.078, 0.062], [0.55, -0.05, 0.044]]
      : [[-0.07, -0.165, 0.125], [0.03, -0.128, 0.112], [0.22, -0.116, 0.11], [0.38, -0.118, 0.104], [0.48, -0.09, 0.07], [0.55, -0.05, 0.044]])
    : [[-0.155, -0.226, 0.214], [-0.12, -0.214, 0.21], [-0.03, -0.205, 0.212], [0.07, -0.21, 0.222], [0.18, -0.194, 0.204], [0.31, -0.176, 0.178], [0.41, -0.186, 0.186], [0.47, -0.186, 0.186], [0.51, -0.145, 0.145], [0.545, -0.08, 0.08], [0.59, -0.052, 0.052]];
  P.push(strip(hem, side ? 0.55 : 0.59, curve(body), T)); for (const [x, l, a] of side ? [[-0.115, 0.095, -2.35], [-0.05, 0.03, -1.7], [0.05, 0.034, -1.5], [0.11, 0.05, -1.1]] : [[-0.19, 0.075, -2.15], [-0.09, 0.03, -1.7], [0.03, 0.045, -1.5], [0.12, 0.028, -1.6], [0.185, 0.08, -0.95]]) P.push(tuft(x, hem + 0.012, a, l, 0.09, T)); // an uneven, untucked hem
  P.push(strip(-0.12, 0.09, side ? curve([[-0.12, -0.06, 0.05], [0.09, -0.052, 0.036]]) : sym([[-0.12, 0.064], [-0.05, 0.05], [0.09, 0.049]]), (x, y) => [x, y + D.torso + 0.055, B(TORSO), x, y, B(HEAD), ss(-0.1, 0.03, y)], { fine: 0.6, dust: 0.3 })); // neck
  if (side) { P.push(oval(-0.012, 0.155, 0.094, 0.1, H, { edge: 0.5 }), strip(0.026, 0.23, curve([[0.026, -0.03, 0.052], [0.05, -0.05, 0.07], [0.09, -0.08, 0.075], [0.122, -0.088, 0.089], [0.142, -0.09, 0.077], [0.19, -0.09, 0.075], [0.23, -0.07, 0.048]]), H, { edge: 0.4, fine: 0.5 }));
    if (dad) { P.push(oval(-0.026, 0.178, 0.094, 0.094, H, { edge: 0.6 })); for (const [x, y, a, l, w] of [[0.045, 0.235, 1.0, 0.045, 0.05], [0.01, 0.262, 1.35, 0.042, 0.05], [-0.03, 0.264, 1.75, 0.05, 0.045], [-0.07, 0.246, 2.2, 0.045, 0.05], [-0.1, 0.205, 2.7, 0.042, 0.05], [-0.108, 0.15, 3.3, 0.034, 0.05], [-0.098, 0.1, 3.7, 0.032, 0.045]]) P.push(tuft(x, y, a, l, w, H, 0.5)); }
    else { P.push(oval(-0.03, 0.172, 0.104, 0.108, H, { edge: 0.6 })); for (const [x, y, a, l, w] of [[0.05, 0.245, 1.2, 0.05, 0.06], [0.0, 0.27, 1.7, 0.062, 0.06], [-0.05, 0.268, 2.2, 0.075, 0.06], [-0.1, 0.235, 2.6, 0.085, 0.06], [-0.125, 0.185, 2.95, 0.085, 0.06], [-0.128, 0.13, 3.2, 0.075, 0.055], [-0.11, 0.08, 3.45, 0.062, 0.055]]) P.push(tuft(x, y, a, l, w, H, 0.35)); } }
  else { P.push(oval(0, 0.152, 0.075, 0.1, H, { edge: 0.4 }), oval(0, 0.092, 0.057, 0.066, H, { edge: 0.6 }), oval(-0.077, 0.13, 0.013, 0.025, H, { dust: 0 }), oval(0.077, 0.13, 0.013, 0.025, H, { dust: 0 }), oval(-0.003, 0.196, 0.086, 0.08, H, { edge: 0.6 }));
    for (const [x, y, a, l, w] of [[0.07, 0.2, 0.2, 0.05, 0.05], [0.062, 0.228, 0.65, 0.066, 0.055], [0.034, 0.25, 1.0, 0.08, 0.06], [-0.004, 0.262, 1.4, 0.088, 0.06], [-0.036, 0.256, 2.0, 0.066, 0.055], [-0.062, 0.232, 2.5, 0.058, 0.055], [-0.076, 0.196, 2.95, 0.044, 0.05]]) P.push(tuft(x, y, a, l, w, H, 0.55)); }
  // Cloth between arm and chest, so a lifted arm grows out of the body.
  if (!side) { P.push(web((u) => [-0.19, 0.46 - 0.2 * u], B(TORSO), (u) => [-0.06, 0.19 * u], B(UAL), 0.016), web((u) => [0.19, 0.46 - 0.2 * u], B(TORSO), (u) => [0.06, 0.19 * u], B(UAR), 0.016), web((u) => [-0.1 - 0.05 * u, 0.53 - 0.02 * u], B(TORSO), (u) => [0.05, 0.08 * u], B(UAL), 0.008), web((u) => [0.1 + 0.05 * u, 0.53 - 0.02 * u], B(TORSO), (u) => [-0.05, 0.08 * u], B(UAR), 0.008)); }
  arm(UAR, FAR, HAR, o.fingers); return P;
}
// n points of light in the order they are painted: a soft solid body first, then grain, a ragged edge and loose dust.
export function silhouette(b, n, o = {}, group = 'all', seed = 9) {
  const r = rng(seed), P = parts(b, o, group), W = o.w ?? 0.009, U = o.under ?? 0.024, SH = o.sh ?? 1, out = [], pickBy = (key) => { let s = 0; const c = P.map((p) => (s += key(p))); return () => { const x = r() * s; return P[Math.max(0, c.findIndex((v) => v >= x))]; }; }, solid = pickBy((p) => p.area / p.fine ** 1.4), inside = pickBy((p) => p.area), rim = pickBy((p) => p.edge), loose = pickBy((p) => p.edge * p.dust);
  const n0 = Math.round(n * (o.solid ?? 0.3)); for (let i = 0; i < n; i++) { const q = r(); let p, s;
    if (i < n0) { const k = solid(); p = k.pick(r, null, U * k.fine); s = [U * k.fine * r.range(0.8, 1.15), 0.8, 0.93, 1, 0]; }
    else if (q < 0.6) { p = inside().pick(r, null, W); s = [W * r.range(0.6, 1.5), r() < 0.1 ? 1.8 : r.range(0.62, 1.2), 0.6, 0.85, 0.05]; }
    else if (q < 0.83) { p = rim().pick(r, -0.01 - 0.008 * Math.log(1 - 0.98 * r())); s = [W * r.range(0.5, 1.2), r.range(0.5, 1.25), 0.7, 0.5, 0.3]; }
    else { const d = -0.045 * Math.log(1 - 0.98 * r()); p = loose().pick(r, d); s = [W * r.range(0.4, 0.95), r.range(0.6, 1.4), 0.8 * Math.exp(-d * 4), 0, 0.4 + r() ** 2 * 1.8]; }
    out.push({ g: p, w: s[0] * (o.grow ?? 1), sh: SH * s[1], a: s[2], occ: s[3], dust: s[4] }); }
  return out;
}
