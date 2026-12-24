import TL from '../timeline.json';
import { smooth, lerp } from './util.js';
const lin = (h) => [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
export const HUES = ['yellow', 'red', 'blue', 'pink', 'white', 'amber'];
export const [YELLOW, RED, BLUE, PINK, WHITE, AMBER] = [0, 1, 2, 3, 4, 5];
const BASE = { yellow: lin('#F6BC3C'), red: lin('#EE4A30'), blue: lin('#4F8DF0'), pink: lin('#F57FB2'), white: lin('#FFFFFF'), amber: lin('#FFA24E') };
// Same hues, lifted for thin text so each file name has a similar weight.
const TEXT = { yellow: lin('#F2C14E'), red: lin('#F0705A'), blue: lin('#74A5F5'), pink: lin('#F396BE'), white: lin('#FFFFFF'), amber: lin('#EDA766') };
const LAST = TL.files.at(-1).gone; // with the last file the world goes gray
const gray = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
// How much of a hue still exists in the world at time t.
export function amount(hue, t) {
  if (hue === 'amber') return 1 - smooth(...LAST, t) + smooth(TL.iGlow[0], TL.iGlow[1], t);
  const f = TL.files.find((x) => x.hue === hue), p = TL.hum.phrases.find((x) => x.hue === hue);
  return 1 - smooth(f.gone[0], f.gone[1], t) + smooth(p.at - 0.6, p.at + 1.8, t);
}
const fade = (c, k, dim) => { const g = gray(c) * dim; return c.map((v) => lerp(g, v, k)); };
export const palette = (t) => HUES.map((h) => fade(BASE[h], amount(h, t), 0.7));
// White has no hue to lose, so it has to lose more light than the others to end in the same gray.
export const fileText = (hue, t) => fade(TEXT[hue], hue === 'amber' ? 1 - smooth(...LAST, t) : amount(hue, t), hue === 'white' ? 0.27 : 0.62);
const WARM = lin('#F0E4CF'), GRAY = lin('#BDBDBD');
export const warmth = (t) => ['yellow', 'red', 'pink', 'blue', 'white'].reduce((s, h, i) => s + amount(h, t) * [0.3, 0.25, 0.15, 0.1, 0.2][i], 0);
export const baseText = (t) => WARM.map((v, i) => lerp(GRAY[i], v, warmth(t)));
export const amber = () => BASE.amber;
export const hueOf = (file) => (file === 'mom_voice.wav' ? 'amber' : TL.files.find((f) => f.name === file).hue);
