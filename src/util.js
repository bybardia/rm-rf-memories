export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
export const smoother = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * u * (u * (u * 6 - 15) + 10); };
// The integral of smooth(a, b): how far something has come that starts to move at a and is at full speed at b.
export const ramp = (a, b, t) => { const u = clamp((t - a) / (b - a)); return (b - a) * (u * u * u - (u * u * u * u) / 2) + Math.max(0, t - b); };
// 0 outside, 1 at the middle c, w seconds to each side.
export const bump = (c, w, t) => smooth(c - w, c, t) * (1 - smooth(c, c + w, t));
// Seeded generator: the only source of randomness in the film.
export function rng(seed) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.gauss = () => Math.sqrt(-2 * Math.log(1 - f())) * Math.cos(6.2831853 * f());
  return f;
}
// Heartbeat, 60 bpm: a strong beat on each second, a softer one just after.
export function heartbeat(t) {
  const p = ((t % 1) + 1) % 1, g = (c, a, d) => { let x = p - c; if (x < -0.5) x += 1; if (x > 0.5) x -= 1;
    return x < 0 ? Math.exp(-(x * x) / (a * a)) : Math.exp(-(x * x) / (d * d)); };
  return Math.max(g(0, 0.035, 0.15), 0.62 * g(0.3, 0.045, 0.17));
}
