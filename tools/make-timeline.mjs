// Writes timeline.json, the single source of timing for picture and sound.
// Every command here is TEXT to be drawn on screen. Nothing is ever executed.
import { writeFileSync } from 'node:fs';
let s = 98; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
const r3 = (x) => Math.round(x * 1000) / 1000;
// One entry per key press: [time, characters visible afterwards]
const type = (text, t0, t1) => {
  const w = [...text].map((c) => 0.7 + rnd() * 0.6 + (c === ' ' ? 0.45 : 0) + (c === '/' ? 0.3 : 0));
  const sum = w.slice(1).reduce((a, b) => a + b, 0);
  let t = t0; return w.map((d, i) => { if (i) t += (d / sum) * (t1 - t0); return [r3(t), i + 1]; });
};
const lsattr = 'lsattr memories/mom_voice.wav';
// dive: the camera flies in. break: the deletion starts. exit: the camera flies out. removed: the line is printed. gone: the hue leaves the film.
// way: where the falling pixels go, for picture and sound. ev: the one thing that happens in this memory.
const files = [
  { name: 'summer_98.jpg',   hue: 'yellow', stem: 'guitar',     in: 8,  dive: [7.55, 9.25],  break: 14.4, exit: [15.75, 16.85], removed: 16.7, out: 18, way: 'right',
    ev: { gust: 10.2, run: [10.7, 14.2] } },
  { name: 'first_bike.mp4',  hue: 'red',    stem: 'percussion', in: 18, dive: [17.6, 19.05],  break: 23.8, exit: [25.0, 26.0],   removed: 25.8, out: 27, way: 'left',
    ev: { wobble: 20.0, letGo: 21.0, stop: 22.5, arm: [22.45, 23.2] } },
  { name: 'dad_dancing.mov', hue: 'blue',   stem: 'bass',       in: 27, dive: [26.7, 28.0],   break: 32.0, exit: [33.05, 33.95], removed: 33.8, out: 35, way: 'down',
    ev: { spin: [28.8, 30.25], fall: 30.9, caught: 31.35 } },
  { name: 'her_laugh.wav',   hue: 'pink',   stem: 'bells',      in: 35, dive: [34.7, 35.85],  break: 39.0, exit: [40.05, 40.9],  removed: 40.8, out: 42, way: 'up',
    ev: { burst: 36.8 } },
  { name: 'my_name.txt',     hue: 'white',  stem: 'pad',        in: 42, dive: [41.7, 42.6],   break: 44.9, exit: [45.45, 46.15], removed: 46.0, out: 47, way: 'away',
    // The pen starts again and again, and gives up sooner every time: [starts, is dust]
    ev: { tries: [[42.0, 43.45], [43.1, 44.0], [43.75, 44.45], [44.25, 44.8], [44.55, 45.1], [44.8, 45.6]] } },
].map((f) => ({ ...f, gone: [r3(f.removed - 0.7), r3(f.removed + 0.8)] }));
const lines = [
  { row: 0,  prompt: true, at: 0,    text: 'ls memories/', keys: type('ls memories/', 0.6, 1.75), enter: 2.2 },
  ...['dad_dancing.mov', 'first_bike.mp4', 'her_laugh.wav', 'mom_voice.wav', 'my_name.txt', 'summer_98.jpg']
    .map((text, i) => ({ row: 1 + i, at: r3(2.25 + i * 0.05), text, file: text })),
  { row: 7,  prompt: true, at: 2.6,  text: 'rm -rfv memories/', keys: type('rm -rfv memories/', 4.0, 5.85), enter: 7.0 },
  ...files.map((f, i) => ({ row: 8 + i, at: f.removed, text: `removed 'memories/${f.name}'`, file: f.name })),
  { row: 13, at: 47.5, text: "rm: cannot remove 'memories/mom_voice.wav': Operation not permitted" },
  { row: 14, prompt: true, at: 47.7, text: 'whoami', keys: type('whoami', 53.9, 54.5), enter: 54.8 },
  { row: 15, at: 54.85, text: 'whoami: cannot find name for user ID 0' },
  // Tab completion, as a practised hand would do it: only one file is left to complete.
  { row: 16, prompt: true, at: 55.1, text: lsattr, enter: 57.05,
    keys: [...type('lsattr me', 56.0, 56.55), [56.67, 'lsattr memories/'.length], [56.82, lsattr.length]] },
  { row: 17, at: 57.1, text: '----i---------e------- memories/mom_voice.wav' },
  // The last prompt is the first one we see whole. Its answer is the last word of the film.
  { row: 18, prompt: true, host: 'I have no name!@home:', at: 57.2, text: 'whoami', keys: type('whoami', 82.0, 82.65), enter: 83.0 },
  { row: 19, answer: true, at: 84.0, text: 'kiki' },
];
writeFileSync(new URL('../timeline.json', import.meta.url), JSON.stringify({
  title: 'rm -rf memories', fps: 30, duration: 88, frames: 2640, bpm: 60, files, lines,
  // The error line: whole first, then the camera glides along it and stays.
  glide: [48.15, 50.0], silence: [49.9, 53.0], pianoNote: 47.0, lastNote: 84.0, fadeOld: [53.1, 54.2],
  dimAllButI: [57.5, 58.2], dimLevel: 0.1, dimOut: [59.0, 60.5], iGlow: [57.4, 58.4],
  // take: which phrase of the recorded hum is heard. One whole phrase of the five is left out; the last colour comes with the chord she lands on.
  hum: { start: 60, end: 76, phrases: [
    { at: 60, hue: 'yellow', stem: 'guitar', take: 0 }, { at: 64, hue: 'red', stem: 'percussion', take: 1 },
    { at: 68, hue: 'blue', stem: 'bass', take: 2 }, { at: 72, hue: 'pink', stem: 'bells', take: 4 }, { at: 76, hue: 'white', stem: 'pad' } ] },
  birds: { first: 36.8, gap: 0.062, count: 20 }, // one small bell per take-off
  pullBack: [78.2, 81.6], cutToBlack: 87,
}, null, 1) + '\n');
