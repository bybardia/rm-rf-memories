// Walks through every frame of the film in small size. Reports sudden jumps (hard cuts), stretches with almost nothing on screen,
// and stretches where nothing happens: compared with half a second earlier, hardly any part of the picture has changed.
import { readFileSync } from 'node:fs';
import { open } from './browser.mjs';
const TL = JSON.parse(readFileSync(new URL('../timeline.json', import.meta.url), 'utf8')), b = await open(480, 270), F = TL.frames, rows = [];
for (let f = 0; f < F; f += 120) rows.push(...(await b.page.evaluate(([f, n]) => { const g = film.r.getContext(), W = film.w, H = film.h, p = new Uint8Array(W * H * 4), out = [], old = (window.old ??= []); for (let k = 0; k < n; k++) { film.renderAt((f + k) / 30); g.readPixels(0, 0, W, H, g.RGBA, g.UNSIGNED_BYTE, p);
  const c = new Float32Array((W / 4) * Math.floor(H / 4)); let lit = 0; for (let y = 0; y < H - 2; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, l = (p[i] + p[i + 1] + p[i + 2]) / 3; if (l > 40) lit++; c[((y >> 2) * (W / 4)) + (x >> 2)] += l / 16; }
  let d = 0, moved = 0; const prev = old[old.length - 1], half = old[old.length - 15]; if (prev) for (let i = 0; i < c.length; i++) d += Math.abs(c[i] - prev[i]); if (half) for (let i = 0; i < c.length; i++) if (Math.abs(c[i] - half[i]) > 6) moved++; old.push(c); if (old.length > 15) old.shift(); out.push([d / c.length, lit / (W * H), moved / c.length]); } return out; }, [f, Math.min(120, F - f)])));
await b.close(); const T = (f) => (f / 30).toFixed(2), jumps = [];
const runs = (test, min) => { const out = []; for (let f = 0, s = -1; f <= F; f++) { const e = f < F && test(rows[f]); if (e && s < 0) s = f; if (!e && s >= 0) { if (f - s > min) out.push(`${T(s)}-${T(f - 1)} s (${((f - s) / 30).toFixed(2)} s)`); s = -1; } } return out; };
for (let f = 1; f < F; f++) { const near = []; for (let k = -4; k <= 4; k++) if (k && rows[f + k]) near.push(rows[f + k][0]); near.sort((a, c) => a - c); const m = near[near.length >> 1]; if (rows[f][0] > 1.2 && rows[f][0] > 3.5 * m) jumps.push(`${T(f)} s: change ${rows[f][0].toFixed(1)}, usual ${m.toFixed(1)}`); }
const show = (s, l) => console.log(`${s} (${l.length}):\n  ${l.join('\n  ')}`);
console.log('fastest frames:', rows.map((r, f) => [r[0], f]).sort((a, c) => c[0] - a[0]).slice(0, 12).map(([d, f]) => `${T(f)}=${d.toFixed(0)}`).join(' ')); show('jumps', jumps); show('nearly empty for more than 4 frames', runs((r) => r[1] < 0.0012, 4)); show('hardly any change (under 0.4% of the picture) for more than 1.5 s', runs((r) => r[2] < 0.004, 45));
