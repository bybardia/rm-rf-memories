// The film. renderAt(t) is a pure function of t: open any frame in any order and get the same picture.
import * as THREE from 'three';
import TL from '../timeline.json';
import { Terminal, ROW, I_POS } from './terminal.js';
import { CW } from './glyphs.js';
import { Post } from './post.js';
import { PB } from './particles.js';
import { palette, warmth, HUES, hueOf, amount } from './palette.js';
import { smooth, smoother, lerp, clamp } from './util.js';
import summer from './scenes/summer.js';
import bike from './scenes/bike.js';
import dance from './scenes/dance.js';
import laugh from './scenes/laugh.js';
import name from './scenes/name.js';
import lullaby from './scenes/lullaby.js';
const FOV = 35, DW = 2 * Math.tan((FOV * Math.PI) / 360) * (16 / 9), DEEP = 60;
const LISTED = TL.lines.filter((l) => l.row >= 1 && l.row <= 6);
// door: the opening above the "_" of the file's name in the listing. The camera flies in and out through it.
const MEMORIES = [summer, bike, dance, laugh, name].map((s) => { const f = TL.files.find((x) => x.name === s.file), row = LISTED.find((l) => l.text === s.file).row;
  return { s, f, at: [s.file.length * 0.3, -row * ROW + 0.33, -DEEP], door: [(s.file.indexOf('_') + 0.5) * CW, -row * ROW + 0.36], from: f.dive[0] - 0.05, to: f.exit[1] + 0.35 }; });
// How far the camera is inside a memory: 0 = at the terminal, 1 = at rest in the scene.
const inside = (m, t) => smoother(...m.f.dive, t) * (1 - smoother(...m.f.exit, t)), leaving = (m, t) => t > m.f.exit[0];
const K0 = 2.6, warp = (z) => Math.asinh(z / K0), unwarp = (w) => K0 * Math.sinh(w); // even zoom far away, unhurried through the letters
const HUM = { s: lullaby, at: [I_POS[0], I_POS[1], 0], from: TL.hum.start - 0.6, to: TL.pullBack[0] + 2.8 };
const y = (row) => -row * ROW + 0.35, left = (x, w) => x + w / 2;
// Terminal framing: [time, centre x, centre y, visible width]. The left edge hides the host name until the end.
// A fifth value: the move starts with a hit, at full speed, and runs out.
// Between two memories the frame waits where the camera comes out: on the line that has just been printed.
const [OUT0, OUT1, OUT2, OUT3, OUT4] = TL.files.map((f) => f.exit[0]), PB0 = TL.pullBack[0], PB1 = TL.pullBack[1], ANSWER = TL.lines.find((l) => l.answer).at, { push: PUSH, words: WORDS } = TL, F1 = 1 / TL.fps; // F1: one frame early, so the first moved picture is there with the hit
const FRAMES = [[0, left(-1.35, 14), y(0), 14], [2.3, left(-1.35, 14.6), y(0) - 0.1, 14.6], [3.8, left(-1.6, 23.5), -5.0, 23.5], [7.0, left(-1.6, 22.8), -5.3, 22.8], [OUT0, left(-1.5, 26), y(5.5), 26], [OUT1, left(-1.5, 27), y(6.4), 27], [OUT2, left(-1.5, 27), y(7.7), 27], [OUT3, left(-1.5, 27), y(8.6), 27], [OUT4, left(-1.6, 29), y(9.2), 29],
  [46.95, left(-1.35, 43.2), y(11.7), 43.2], [PUSH[0] - F1, left(-1.35, 43.2), y(11.7), 43.2, 1], [PUSH[0] + 0.93, 27.9, y(12.5), 27.6], [PUSH[1] - F1, 27.9, y(12.5), 27.6, 1], [PUSH[1] + 0.93, 33.32, y(13) + 0.05, 17],
  ...WORDS.flatMap((w, i) => [[w - F1, 33.32, y(13) + 0.05, 17 - 0.55 * i, 1], [w + 0.8, 33.32, y(13) + 0.05, 16.45 - 0.55 * i]]), [TL.fadeOld[1] - F1, 33.32, y(13) + 0.05, 15.35], [TL.newPrompt[1], left(-1.6, 27), y(15.2), 27], [54.9, left(-1.6, 27), y(15.25), 27], [56.6, left(-1.6, 29.8), y(16.1), 29.8], [58.2, left(-1.6, 29.6), y(16.2), 29.6], [60.1, I_POS[0], I_POS[1] + 0.12, 8.6], [61.7, I_POS[0], I_POS[1] + 1.95, 16.6], [PB0, I_POS[0], I_POS[1] + 1.95, 18.4],
  [PB1, -3.6, y(18.4), 22.6], [ANSWER, -3.6, y(18.5), 21.8],
  // The answer can be read for a second. Then the camera eases towards it and arrives just before the cut.
  [ANSWER + 1.1, -3.6, y(18.5), 21.6], [TL.cutToBlack, -8.2, y(18.75), 12.8], [TL.duration, -8.2, y(18.75), 12.8]];
function terminalPose(t) {
  let i = 0; while (i < FRAMES.length - 2 && t > FRAMES[i + 1][0]) i++; const a = FRAMES[i], b = FRAMES[i + 1], s = (t - a[0]) / (b[0] - a[0]), u = a[4] ? 1 - (1 - s) ** 3 : a[0] > ANSWER ? smooth(0, 1, s) : smoother(0, 1, s), v = (k) => lerp(a[k], b[k], u);
  const x = v(1), yy = v(2), d = v(3) / DW; return { pos: [x + 0.16 * Math.sin(t * 0.23), yy + 0.1 * Math.sin(t * 0.31), d], target: [x, yy, 0] };
}
export class Film {
  constructor(canvas, w = 1280, h = 720) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }); this.r.setPixelRatio(1); this.r.setSize(w, h, false); this.r.autoClear = false; this.r.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.w = w; this.h = h; this.cam = new THREE.PerspectiveCamera(FOV, w / h, 0.05, 200); this.scene = new THREE.Scene(); this.post = new Post(this.r, w, h); this.live = new Map();
    const g = this.r.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); this.gpu = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown';
  }
  async init() { this.term = await new Terminal().init(); this.scene.add(this.term.mesh); return this; }
  pose(t) {
    const a = terminalPose(t), m = MEMORIES.find((k) => inside(k, t) > 0); if (!m) return a; const u = inside(m, t), c = m.s.cam(t), add = (o, p) => p.map((v, i) => v + o[i]);
    const roll = (c.roll ?? 0) * u; if (u >= 1) return { pos: add(m.at, c.pos), target: add(m.at, c.target), m, o: m.at, roll };
    // While travelling, the scene waits right behind the door, close enough to fill the view once the letters have passed.
    const D = m.door, o = [D[0] - c.target[0], D[1] - c.target[1], -2.3 * c.pos[2]], w0 = warp(a.pos[2]), w1 = warp(o[2] + c.pos[2]), w = lerp(w0, w1, u), z = unwarp(w);
    if (w >= 0) { const k = 1 - smooth(0, 0.72, 1 - w / w0), s = [0, 1].map((i) => ((D[i] - a.pos[i]) / a.pos[2]) * k * z), tilt = [0, 1].map((i) => ((a.target[i] - a.pos[i]) / a.pos[2]) * k); return { pos: [D[0] - s[0], D[1] - s[1], z], target: [D[0] - s[0] + tilt[0] * 10, D[1] - s[1] + tilt[1] * 10, z - 10], m, o, roll }; }
    const g = smooth(0, 1, w / w1); return { pos: [D[0] + (c.pos[0] - c.target[0]) * g, D[1] + (c.pos[1] - c.target[1]) * g, z], target: add(o, c.target), m, o, roll };
  }
  // For the live page only: build every scene's numbers once, up front, and keep the compiled shader, so nothing stutters while playing.
  // Only main memory is kept. On the GPU there is still one memory at a time.
  async prepare() {
    this.kept = new Map(); const pb = new PB(0); pb.add(0, 0, 0, { a: 0 }); this.scene.add(pb.build().pts);
    for (const m of [...MEMORIES, HUM]) { this.kept.set(m, this.live.get(m) ?? m.s.build()); await new Promise((ok) => setTimeout(ok)); }
    for (const m of [...MEMORIES, HUM]) { this.renderAt((m.from + m.to) / 2); await new Promise((ok) => setTimeout(ok)); }
  }
  // At most one memory is alive, two while one hands over to the next. Everything else is disposed.
  sync(t) {
    const want = [...MEMORIES, HUM].filter((m) => t >= m.from && t <= m.to); for (const [m, o] of this.live) if (!want.includes(m)) { this.scene.remove(o.pts); o.dispose(); this.live.delete(m); }
    for (const m of want) if (!this.live.has(m)) { const o = this.kept?.get(m) ?? m.s.build(); this.scene.add(o.pts); this.live.set(m, o); }
  }
  renderAt(t) {
    t = clamp(t, 0, TL.duration); const frame = Math.round(t * TL.fps), p = this.pose(t), pal = palette(t); this.sync(t); this.term.update(t);
    const roll = p.roll ?? 0; this.cam.up.set(Math.sin(roll), Math.cos(roll), 0); this.cam.position.set(...p.pos); this.cam.lookAt(...p.target); this.cam.updateMatrixWorld();
    const wm = warmth(t), air = [0.0034, lerp(0.0034, 0.003, wm), lerp(0.0034, 0.0025, wm)]; this.count = 0;
    for (const [m, o] of this.live) { const u = o.u, hum = m === HUM; m.s.update(o, t); u.uT.value = t; u.uRes.value.set(this.w, this.h); u.uPx.value = this.h / 2 / Math.tan((FOV * Math.PI) / 360); u.uPal.value.forEach((v, i) => v.set(...(m.s.tint?.(i, pal[i], t) ?? pal[i])));
      const deep = hum ? 1 : inside(m, t), seen = hum ? smooth(TL.hum.start - 0.12, TL.hum.start + 0.12, t) : leaving(m, t) ? smooth(0.02, 0.5, deep) : smooth(0.22, 0.6, deep);
      // During the pull back the lullaby stays in view and gets smaller, instead of sliding out at the side.
      o.pts.position.set(...(p.m === m ? p.o : m.at)); if (hum && t > TL.pullBack[0]) { const [x, y] = p.target; o.pts.position.add({ x: (x - I_POS[0]) * 0.92, y: (y - I_POS[1] - 1.95) * 0.7, z: -16 * smoother(PB0, PB1 - 0.4, t) }); }
      u.uFar.value = 1 - deep; if (!hum) { u.uFall.value.set(...m.s.fall); u.uSweep.value.set(...m.s.sweep); u.uStay.value = m.s.stay ?? 0; } u.uReveal.value = seen; u.uBreak.value = hum ? -9 : (t - m.f.break) * m.s.pace; o.pts.visible = seen > 0.001;
      const h = hum ? 1 - smooth(PB0, PB1 - 0.4, t) : amount(hueOf(m.s.file), t), g = m.s.air.reduce((a, b) => a + b, 0) / 3; m.s.air.forEach((v, i) => { air[i] += lerp(g * 0.4, v, h) * seen * 0.55; }); this.count += o.pts.visible ? o.count : 0; }
    this.post.render(this.scene, this.cam, { frame, air, black: t >= TL.cutToBlack ? 0 : 1 });
  }
}
export { TL };
