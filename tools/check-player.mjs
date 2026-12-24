// Plays the live page for real (sound card muted) across every hand-over and measures frame rate and sync. Then tries the controls.
import { execFileSync } from 'node:child_process';
import { open } from './browser.mjs';
const b = await open(1280, 720, { player: true }), p = b.page, smi = (q) => execFileSync('nvidia-smi', [`--query-gpu=${q}`, '--format=csv,noheader,nounits']).toString().trim();
await p.waitForFunction('!document.getElementById("play").disabled', null, { timeout: 30000 }); console.log(b.gpu);
await p.evaluate(() => { window.log = []; let last = -1, at = 0; const s = () => { const h = player.heard(), f = player.frame; if (h !== null && f !== last) { const n = performance.now(); log.push([f, h - f / 30, n - at]); last = f; at = n; } requestAnimationFrame(s); }; s(); });
const seek = (t) => p.evaluate((t) => { const s = document.getElementById('seek'); s.value = Math.round(t * 30); s.dispatchEvent(new Event('input')); s.dispatchEvent(new Event('change')); }, t);
const parts = [[[6.5, 20], [23, 30]], [[31.5, 48]], [[58, 65], [71, 80], [83, 88]]]; // give 0, 1 or 2 to play only that part
let bad = 0; const say = (ok, s) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + s); };
for (const [a, z] of (parts[process.argv[2]] ?? parts.flat())) {
  await seek(a); await p.evaluate(() => { log.length = 0; player.stats.skipped = player.stats.slowest = 0; }); await p.click('#play'); await p.waitForTimeout((z - a) * 1000 + 300);
  if (await p.evaluate('player.playing')) await p.click('#play'); const r = await p.evaluate(() => { const L = log.slice(3), o = L.map((x) => x[1]).sort((a, b) => a - b), g = L.map((x) => x[2]); return { n: L.length, off: [o[0], o[o.length >> 1], o[o.length - 1]], gap: Math.max(...g), fps: 1000 / (g.reduce((a, b) => a + b, 0) / g.length), skipped: player.stats.skipped, slow: player.stats.slowest }; });
  say(r.fps > 29 && r.fps < 31 && r.off[2] < 0.1, `${a}-${z} s: ${r.fps.toFixed(1)} fps, ${r.skipped} frames skipped, longest wait ${r.gap.toFixed(0)} ms, slowest draw ${r.slow.toFixed(0)} ms, picture behind sound ${r.off.map((x) => (x * 1000).toFixed(0)).join(' / ')} ms (min / middle / max)`); }
if (process.argv[2] && process.argv[2] !== '2') { console.log(`GPU memory ${smi('memory.used')} MiB, ${smi('temperature.gpu')} C`); say(!b.errors.length, 'no page errors ' + b.errors.slice(0, 3).join(' | ')); await b.close(); process.exit(bad ? 1 : 0); }
say((await p.evaluate('player.frame')) === 2640 && !(await p.evaluate('player.playing')), 'stops by itself at the end'); console.log(`GPU memory ${smi('memory.used')} MiB, ${smi('temperature.gpu')} C`);
await seek(20); await p.keyboard.press('Space'); await p.waitForTimeout(400); say(await p.evaluate('player.playing'), 'space bar plays'); await p.click('#mute'); say((await p.textContent('#mute')) === 'Sound off' && (await p.evaluate('player.playing')), 'mute keeps playing'); await p.click('#mute');
await seek(60); await p.waitForTimeout(400); say((await p.evaluate('player.playing')) && (await p.evaluate('player.frame')) > 1800, 'scrubbing while playing continues from the new place');
await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); say(!(await p.evaluate('player.playing')), 'pauses when the tab is hidden');
const f0 = await p.evaluate('player.frame'); await p.keyboard.press('ArrowRight'); say((await p.evaluate('player.frame')) === f0 + 30, 'arrow key moves one second'); say((await p.evaluate('film.live.size')) <= 2, 'at most two memories on the GPU');
await p.goto(p.url().replace(/\?.*/, '') + '?t=42.5'); await p.waitForFunction('window.ready===true'); say((await p.evaluate('player.frame')) === 1275, '?t=42.5 opens that frame'); say(!b.errors.length, 'no page errors ' + b.errors.slice(0, 3).join(' | '));
await b.close(); process.exit(bad ? 1 : 0);
