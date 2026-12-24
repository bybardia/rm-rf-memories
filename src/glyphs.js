// Builds one 1024 px distance-field atlas from the bundled JetBrains Mono, so text stays sharp at any zoom.
import * as THREE from 'three';
import fontUrl from './fonts/JetBrainsMono-Medium.woff2?url';
export const CW = 0.6, CELL = [64, 112], EM = 72, COLS = 16, SPREAD = 9, S = 4;
export const CURSOR = 127;
function edt1(f, n, d, v, z) {
  let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
  for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1);
    k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; }
  k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[q] = (q - r) * (q - r) + f[r]; }
}
function edt(g, w, h) {
  const m = Math.max(w, h), f = new Float64Array(m), d = new Float64Array(m), v = new Int32Array(m), z = new Float64Array(m + 1);
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = g[y * w + x]; edt1(f, h, d, v, z); for (let y = 0; y < h; y++) g[y * w + x] = d[y]; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = g[y * w + x]; edt1(f, w, d, v, z); for (let x = 0; x < w; x++) g[y * w + x] = d[x]; }
}
export async function buildAtlas(chars) {
  const font = new FontFace('FilmMono', `url(${fontUrl})`); await font.load(); document.fonts.add(font);
  const [cw, ch] = CELL, W = cw * S, H = ch * S, out = new Uint8Array(1024 * 1024), index = {};
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d', { willReadFrequently: true });
  c.font = `${EM * S}px FilmMono`; c.textBaseline = 'alphabetic'; c.fillStyle = '#fff'; c.fontVariantLigatures = 'none';
  const base = 82 * S, left = (cw - EM * CW) / 2 * S;
  [...chars].forEach((chr, i) => {
    index[chr] = i; c.clearRect(0, 0, W, H); c.fillText(chr, left, base);
    const a = c.getImageData(0, 0, W, H).data, inn = new Float64Array(W * H), ext = new Float64Array(W * H);
    for (let p = 0; p < W * H; p++) { const on = a[p * 4 + 3] > 127; inn[p] = on ? 1e20 : 0; ext[p] = on ? 0 : 1e20; }
    edt(inn, W, H); edt(ext, W, H);
    const ox = (i % COLS) * cw, oy = ((i / COLS) | 0) * ch;
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      let s = 0; for (let j = 0; j < S; j++) for (let k = 0; k < S; k++) { const p = (y * S + j) * W + x * S + k; s += Math.sqrt(ext[p]) - Math.sqrt(inn[p]); }
      out[(oy + y) * 1024 + ox + x] = Math.max(0, Math.min(255, 128 - (s / (S * S) / S / SPREAD) * 127));
    }
  });
  const tex = new THREE.DataTexture(out, 1024, 1024, THREE.RedFormat, THREE.UnsignedByteType);
  tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true;
  return { tex, index };
}
