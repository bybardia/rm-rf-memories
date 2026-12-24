// Checks that need no picture: particle budget per scene, birds never clump, birds that stay are in frame, the lullaby's birds keep clear of kite and hands.
import { createServer } from 'vite';
import * as THREE from 'three';
import { outlines, gap } from './bird-gaps.mjs';
const v = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' }), L = (f) => v.ssrLoadModule(f);
let bad = 0; const say = (ok, s) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + s); };
const { PB, MAX } = await L('/src/particles.js'), build = PB.prototype.build; let n = 0; PB.prototype.build = function () { n = this.n; return build.call({ ...this, n: 0, d: this.d, lit: null }); };
for (const s of ['summer', 'bike', 'dance', 'laugh', 'name', 'lullaby']) { n = 0; try { (await L(`/src/scenes/${s}.js`)).default.build(); } catch (e) { console.log(e.message); } say(n > 0 && n <= MAX, `${s}: ${n} particles`); }
const A = await L('/src/scenes/laugh.js'); let worst = [1e9], out = [1e9], most = [0], past = new Set();
for (let t = 37; t < 39; t += 1 / 15) { const o = outlines(A, THREE, t), F = o.map((_, i) => A.flight(i, t)); let touch = 0; o.forEach((b, i) => { if (!b) return; if (!F[i].stay) past.add(i); if (F[i].stay) for (const [x, y] of b) { const e = Math.min(x, y, 1920 - x); if (t > A.FIRST + 1.6 && e < out[0]) out = [e, i, t.toFixed(2)]; }
  for (let j = 0; j < i; j++) if (o[j]) { const g = gap(b, o[j]); if (g < 6) touch++; if (F[i].stay && F[j].stay && g < worst[0]) worst = [g, j, i, t.toFixed(2)]; } }); if (touch > most[0]) most = [touch, t.toFixed(2)]; }
say(past.size >= 10, `${past.size} birds fly past the camera`); say(most[0] <= 2, `birds touching each other on screen while they burst out: at most ${most[0]} pairs${most[1] ? ` (${most[1]} s)` : ''}`);
say(worst[0] > 5, `birds that stay: closest ${worst[0].toFixed(0)} px apart at 1080p (birds ${worst[1]} and ${worst[2]} at ${worst[3]} s)`); say(out[0] > 5, `nearest wing tip to the frame edge: ${out[0].toFixed(0)} px (bird ${out[1]} at ${out[2]} s)`);
// Lullaby, worst case: every bird at the far end of its drift (0.34) and wings fully open.
const { SKY, DAD } = await L('/src/scenes/lullaby.js'), { danceAt } = await L('/src/scenes/dance.js'), span = (b) => b[2] * 1.15 + 0.34, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]); let pair = 9, hand = 9, kite = 9;
SKY.forEach((a, i) => { for (let j = 0; j < i; j++) pair = Math.min(pair, dist(a, SKY[j]) - span(a) - span(SKY[j])); kite = Math.min(kite, dist(a, [-1.35, 4.5]) - span(a) - 1.3); for (let t = 71; t < 81; t += 0.05) { const p = danceAt(t * DAD.step); for (const h of [p.handL, p.handR]) for (const up of [0, 0.7]) hand = Math.min(hand, dist(a, [DAD.x + h[0] * DAD.s, h[1] * DAD.s + up]) - span(a) - 0.2); } });
say(pair > 0 && hand > 0.1 && kite > 0, `lullaby birds: ${pair.toFixed(2)} apart, ${hand.toFixed(2)} from dad's hands, ${kite.toFixed(2)} from the kite (all worst case, 1 = a tenth of the picture height)`);
await v.close(); process.exit(bad ? 1 : 0);
