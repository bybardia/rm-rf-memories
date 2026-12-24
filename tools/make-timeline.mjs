// Writes timeline.json, the single source of timing for picture and sound.
// Every command here is TEXT to be drawn on screen. Nothing is ever executed.
import { writeFileSync } from 'node:fs';
const r3 = (x) => Math.round(x * 1000) / 1000;
// The music never stops, and everything that happens on screen happens on one of its notes. One beat is a second, six notes to a beat.
const n6 = (beat, n = 0) => r3(beat + n / 6);
// One entry per key press: [time, characters visible afterwards]. A key on every note, starting at beat + n/6.
const type = (text, beat, n = 0, from = 0) => [...text].map((_, i) => [n6(beat, n + i), from + i + 1]);
const lsattr = 'lsattr memories/mom_voice.wav';
// in: the camera passes through the file's name, on the beat (dive is the whole flight). break: the deletion starts. exit: the camera flies out.
// removed: the line is printed. gone: the hue leaves the film. way: where the falling pixels go, for picture and sound. ev: what happens in this memory.
const files = [
  { name: 'summer_98.jpg',   hue: 'yellow', stem: 'guitar',     in: 8,  dive: [7.22, 8.74],   break: n6(14, 2), exit: [15.65, 16.75], removed: n6(16, 4), out: 18, way: 'right',
    ev: { gust: 10, run: [n6(10, 4), 14], steps: [n6(11, 2), 12, n6(12, 4), n6(13, 2), 14] } },
  { name: 'first_bike.mp4',  hue: 'red',    stem: 'percussion', in: 18, dive: [17.29, 18.49], break: n6(23, 4), exit: [25.03, 26.08], removed: 26, out: 27, way: 'left',
    ev: { wobble: 20, letGo: 21, stop: n6(22, 2), arm: [n6(22, 2), 23] } },
  { name: 'dad_dancing.mov', hue: 'blue',   stem: 'bass',       in: 27, dive: [26.36, 27.46], break: 32, exit: [33.08, 34.08], removed: 34, out: 35, way: 'down',
    // He winds up, spins, stumbles (every landing foot), catches himself and settles.
    ev: { wind: n6(28, 2), spin: [28.62, 30], steps: [n6(29, 2), n6(29, 4), 30, n6(30, 2), n6(30, 4)], caught: 31, settle: n6(31, 4) } },
  { name: 'her_laugh.wav',   hue: 'pink',   stem: 'bells',      in: 35, dive: [34.42, 35.52], break: 39, exit: [40.02, 41.02], removed: 41, out: 42, way: 'up',
    // Every "ha" is a bell and a jump of the wave. Then a breath, and it bursts.
    ev: { ha: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => n6(35, 2 + i)), burst: 37 } },
  { name: 'my_name.txt',     hue: 'white',  stem: 'pad',        in: 42, dive: [41.52, 42.42], break: 45, exit: [45.37, 46.07], removed: 46, out: 47, way: 'away',
    // The pen starts again and again, faster, and gives up sooner every time: when each letter begins, and when the pen lifts.
    ev: { tries: [[42, n6(42, 2), n6(42, 4), n6(42, 5), 43, n6(43, 2)], [n6(43, 3), n6(43, 4), n6(43, 5), 44], [n6(44, 1), n6(44, 2), n6(44, 3), n6(44, 3.5)], [n6(44, 4), n6(44, 4.5), n6(44, 5)], [45, n6(45, 1)]] } },
].map((f) => ({ ...f, gone: [r3(f.removed - 0.7), r3(f.removed + 0.8)] }));
const lines = [
  { row: 0,  prompt: true, at: 0,    text: 'ls memories/', keys: type('ls memories/', 0, 3), enter: n6(2, 4) },
  ...['dad_dancing.mov', 'first_bike.mp4', 'her_laugh.wav', 'mom_voice.wav', 'my_name.txt', 'summer_98.jpg']
    .map((text, i) => ({ row: 1 + i, at: n6(2, 4.5 + i / 2), text, file: text })),
  { row: 7,  prompt: true, at: n6(3, 2), text: 'rm -rfv memories/', keys: type('rm -rfv memories/', 4), enter: 7 },
  ...files.map((f, i) => ({ row: 8 + i, at: f.removed, text: `removed 'memories/${f.name}'`, file: f.name })),
  { row: 13, at: 47, text: "rm: cannot remove 'memories/mom_voice.wav': Operation not permitted" },
  { row: 14, prompt: true, at: n6(47, 2), text: 'whoami', keys: type('whoami', 54), enter: 55 },
  { row: 15, at: 55, text: 'whoami: cannot find name for user ID 0' },
  // Tab completion, as a practised hand would do it: only one file is left to complete.
  { row: 16, prompt: true, at: n6(55, 1), text: lsattr, enter: 57,
    keys: [...type('lsattr m', 55, 2), [n6(56, 3.5), 9], [n6(56, 4), 'lsattr memories/'.length], [n6(56, 5), lsattr.length]] },
  { row: 17, at: 57, text: '----i---------e------- memories/mom_voice.wav' },
  // The last prompt is the first one we see whole. Its answer is the last word of the film.
  { row: 18, prompt: true, host: 'I have no name!@home:', at: n6(57, 1), text: 'whoami', keys: type('whoami', 82), enter: 83 },
  { row: 19, answer: true, at: 84, text: 'kiki' },
];
writeFileSync(new URL('../timeline.json', import.meta.url), JSON.stringify({
  title: 'rm -rf memories', fps: 30, duration: 88, frames: 2640, bpm: 60, files, lines,
  // The error line: whole first. Two pushes of the camera, one on each beat, then its last three words are struck one by one.
  // Then it fades, the camera goes back in the dark, and the next prompt appears on a note.
  push: [48, 49], words: [50, 51, 52], fadeOld: [53, n6(53, 2)], newPrompt: [r3(n6(53, 4) - 0.04), n6(53, 4)],
  dimAllButI: [n6(57, 2), 58.1], dimLevel: 0.1, dimOut: [59.0, 60.5], iGlow: [n6(57, 2), n6(58, 2)],
  // take: which phrase of the recorded hum is heard. One whole phrase of the five is left out; the last colour comes with the chord she lands on.
  hum: { start: 60, end: 76, phrases: [
    { at: 60, hue: 'yellow', stem: 'guitar', take: 0 }, { at: 64, hue: 'red', stem: 'percussion', take: 1 },
    { at: 68, hue: 'blue', stem: 'bass', take: 2 }, { at: 72, hue: 'pink', stem: 'bells', take: 4 }, { at: 76, hue: 'white', stem: 'pad' } ] },
  birds: { first: 37.0, gap: 0.062, count: 20 }, // one small bell per take-off
  pullBack: [78, n6(81, 4)], cutToBlack: 87, // the climax: the answer at 84, and the last chord on the cut
}, null, 1) + '\n');
