// The terminal: one instanced quad per character, laid out so that x = 0 is the "~" of the prompt.
import * as THREE from 'three';
import TL from '../timeline.json';
import { buildAtlas, CW, CELL, EM, COLS, SPREAD } from './glyphs.js';
import { baseText, fileText, hueOf, amber } from './palette.js';
import { smooth, lerp, heartbeat } from './util.js';
export const ROW = 1.5, rowY = (r) => -r * ROW, colX = (c) => c * CW;
const I_COL = 4, I_ROW = 17, DENIED = TL.lines.find((l) => l.text.endsWith('not permitted')), FROM = DENIED.text.indexOf('Operation'), wordAt = (i) => (i < FROM ? -1 : DENIED.text.slice(FROM, i + 1).split(' ').length - 1);
// Column 0 is the "~". Where the line really begins, left of the host name:
const START = -TL.lines.find((l) => l.host).host.length;
export const I_POS = [colX(I_COL) + CW / 2, rowY(I_ROW) + 0.33];
const VERT = `
in vec4 aPos; in vec4 aUV; in vec4 aColor; in vec2 aFx; out vec2 vUv; out vec4 vC; out vec2 vFx; out vec2 vL; flat out vec4 vCell;
void main(){ vL=position.xy; vCell=aUV; vUv=mix(aUV.xy,aUV.zw,vec2(vL.x,1.-vL.y)); vC=aColor; vFx=aFx;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(aPos.xy+vL*aPos.zw,0.,1.);}`;
const FRAG = `
precision highp float; uniform sampler2D uTex; in vec2 vUv; in vec4 vC; in vec2 vFx; in vec2 vL; flat in vec4 vCell; out vec4 o;
void main(){ float a,g=0.;
 if(vFx.y>1.5){ vec2 q=(vL-.5)*2.; float r=dot(q,q); a=exp(-r*7.03)*smoothstep(1.,.4,r); }
 else if(vFx.y>.5){ vec2 e=fwidth(vL); vec2 b=smoothstep(vec2(0.),e*1.5,vL)*smoothstep(vec2(0.),e*1.5,1.-vL); a=b.x*b.y; }
 else { float d=texture(uTex,vUv).r-.5; float w=max(fwidth(d)*.75,1e-4); a=smoothstep(-w,w,d+.004); g=smoothstep(-.5,0.,d); g=g*g*vFx.x; }
 float k=vC.a*max(a,g*.55); o=vec4(vC.rgb*(a*(1.+vFx.x*1.6)+g*.5)*vC.a, k*step(vFx.y,1.)); }`;
export class Terminal {
  async init() {
    const chars = [...new Set(TL.lines.map((l) => (l.host || '') + l.text).join('') + '~# ')].join('');
    this.atlas = await buildAtlas(chars);
    const N = 640, q = new THREE.InstancedBufferGeometry();
    q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); q.setIndex([0, 1, 2, 0, 2, 3]);
    this.buf = {}; for (const [k, n] of [['aPos', 4], ['aUV', 4], ['aColor', 4], ['aFx', 2]]) {
      this.buf[k] = new THREE.InstancedBufferAttribute(new Float32Array(N * n), n); this.buf[k].setUsage(THREE.DynamicDrawUsage); q.setAttribute(k, this.buf[k]); }
    this.mesh = new THREE.Mesh(q, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, uniforms: { uTex: { value: this.atlas.tex } },
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; this.geo = q; return this;
  }
  quad(x, y, w, h, uv, rgb, a, glow, kind) {
    if (a <= 0.002) return; const i = this.n++, b = this.buf; if (kind === 2) { x -= w / 8; y -= h / 8; w *= 1.25; h *= 1.25; } // room for a soft end
    b.aPos.array.set([x, y, w, h], i * 4); b.aUV.array.set(uv, i * 4); b.aColor.array.set([...rgb, a], i * 4); b.aFx.array.set([glow, kind], i * 2);
  }
  glyph(ch, col, row, rgb, a, glow = 0) {
    if (ch === ' ') return; const i = this.atlas.index[ch], [cw, h] = CELL, e = 0.75, u = (i % COLS) * cw, v = ((i / COLS) | 0) * h;
    const x = colX(col) - (cw / EM - CW) / 2, y = rowY(row) - (h - 82) / EM;
    this.quad(x, y, cw / EM, h / EM, [(u + e) / 1024, (v + e) / 1024, (u + cw - e) / 1024, (v + h - e) / 1024], rgb, a, glow, 0);
  }
  // Whole frame is rebuilt from t; nothing is remembered between frames.
  update(t) {
    this.n = 0; const base = baseText(t), dim = lerp(1, TL.dimLevel, smooth(TL.dimAllButI[0], TL.dimAllButI[1], t)) * (1 - smooth(TL.dimOut[0], TL.dimOut[1], t)), reveal = smooth(TL.pullBack[0] + 1.9, TL.pullBack[0] + 2.5, t);
    let cur = null;
    for (const l of TL.lines) {
      if (t < l.at) continue;
      if (l.answer) { cur = null; const g = smooth(l.at, l.at + 0.5, t) * (0.85 + 0.15 * heartbeat(t)), am = amber();
        // The last word, warm like the i. With the last chords its light opens over the whole screen: a push on every chord, each from a brighter ground.
        const push = [0, 1, 2].reduce((s, k) => s + (t < l.at + k ? 0 : (0.7 + 0.15 * k) * smooth(0, 0.07, t - l.at - k) * Math.exp(-(t - l.at - k) * 2.4)), 0), open = smooth(l.at, TL.cutToBlack - 0.2, t), W = 15 + 9 * open, H = 0.72 * W;
        this.quad(colX(START) + 1.2 - W / 2, rowY(l.row) + 0.3 - H / 2, W, H, [0, 0, 0, 0], am, 0.035 * g + 0.04 * open + 0.065 * push, 0, 2);
        [...l.text].forEach((c, i) => this.glyph(c, i + START, l.row, am.map((v) => v * 1.25), 1, g * (1 + 0.15 * open + 0.2 * push)));
        this.quad(colX(START) - 1.5, rowY(l.row) - 1.9, 5.4, 4.4, [0, 0, 0, 0], am, 0.14 * g, 0, 2); continue; }
      const last = !!l.host, old = l.row < 14 ? 1 - smooth(TL.fadeOld[0], TL.fadeOld[1], t) : l.row === 14 && t > TL.fadeOld[0] ? smooth(TL.newPrompt[0], TL.newPrompt[1], t) : 1, k = old * (last ? Math.max(dim, reveal) : dim);
      let col = 0, n = l.text.length;
      if (l.prompt) { n = 0; for (const [kt, c] of l.keys || []) if (t >= kt) n = c;
        if (l.host) [...l.host].forEach((c, i) => this.glyph(c, i - l.host.length, l.row, base, reveal));
        this.glyph('~', 0, l.row, base, k); this.glyph('#', 1, l.row, base, k); col = 3;
        if (l.enter === undefined || t < l.enter) cur = { col: 3 + n, row: l.row, k }; else cur = { col: l.host ? START : 0, row: l.row + 1, k };
      } else if (cur && l.row >= cur.row) cur = { col: 0, row: l.row + 1, k };
      const s = l.file ? l.text.indexOf(l.file) : -1;
      for (let i = 0; i < n; i++) {
        // The error line goes dim as the camera arrives. Then each of its last words is struck on a beat, and stays lit.
        if (l === DENIED && t > TL.push[1]) { const w = wordAt(i), hit = w < 0 ? 0 : smooth(TL.words[w] - 0.034, TL.words[w], t), ring = w < 0 ? 0 : hit * Math.exp(-Math.max(0, t - TL.words[w]) * 3.2), wait = lerp(1, w < 0 ? 0.12 : 0.2, smooth(TL.push[1], TL.push[1] + 0.7, t));
          this.glyph(l.text[i], i, l.row, base.map((v) => v * (1 + 0.9 * ring)), k * lerp(wait, 1, hit), ring); continue; }
        const isI = l.row === I_ROW && i === I_COL;
        if (isI) { const g = smooth(TL.iGlow[0], TL.iGlow[1], t) * (0.85 + 0.15 * heartbeat(t)), off = 1 - smooth(TL.hum.start + 0.05, TL.hum.start + 0.5, t), halo = 1 - smooth(TL.hum.start, TL.hum.start + 2.5, t), am = amber();
          this.glyph('i', i, l.row, base.map((v, j) => lerp(v, am[j] * 1.25, g)), off, g); this.quad(I_POS[0] - 2.1, I_POS[1] - 2.1, 4.2, 4.2, [0, 0, 0, 0], am, 0.17 * g * halo, 0, 2); continue; }
        this.glyph(l.text[i], col + i, l.row, s >= 0 && i >= s && i < s + l.file.length ? fileText(hueOf(l.file), t) : base, k);
      }
    }
    if (cur && t < TL.cutToBlack) { const p = heartbeat(t), x = colX(cur.col) + 0.03, y = rowY(cur.row) - 0.2;
      this.quad(x - 7, y - 6.4, 14.6, 13.9, [0, 0, 0, 0], base, 0.016 * p * cur.k, 0, 2);
      this.quad(x, y, CW - 0.06, 1.08, [0, 0, 0, 0], base, (0.05 + 0.87 * p) * cur.k, 0, 1); }
    for (const k in this.buf) this.buf[k].needsUpdate = true; this.geo.instanceCount = this.n;
  }
}
