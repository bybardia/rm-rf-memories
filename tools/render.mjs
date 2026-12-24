// Final render, 1080p, in 10-second segments. Stop it at any time (Ctrl+C) and start it again: finished segments are skipped.
//   node tools/render.mjs              all missing segments, then join them and add the sound
//   node tools/render.mjs --only 1     just these segments (0 = 0-10 s, 1 = 10-20 s ...), no joining
//   node tools/render.mjs --redo 4,8   render these again, after a fix, then join
// Frames go from the graphics card straight into ffmpeg. Nothing but the finished segments is written to disk.
import { spawn, execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, unlinkSync, readdirSync, appendFileSync, statSync } from 'node:fs';
import os from 'node:os';
import { open } from './browser.mjs';
import { receiver } from './frames.mjs';
const run = promisify(execFile), sleep = (s) => new Promise((ok) => setTimeout(ok, s * 1000));
const W = 1920, H = 1080, CHUNK = 10, HOT = 80, COOL = 65, REST = 30, REST_BLIND = 60, DIR = 'render/segments', OUT = 'render/rm-rf-memories_1080p.mp4', LOCK = 'render/.lock';
// Constant quality. A variable setting starts every segment richer than the last one ended, and the film grain shows it as a seam.
// Dark, even areas get more care (aq), faint tints too (cb, cr). Dithering keeps the near-black glow from turning into coloured steps.
const VF = 'vflip,format=gbrp,zscale=matrixin=gbr:rangein=full:matrix=709:range=limited:dither=error_diffusion,format=yuv420p', ENC = ['-c:v', 'h264_nvenc', '-preset', 'p7', '-tune', 'hq', '-profile:v', 'high', '-rc', 'constqp', '-qp', '20', '-spatial-aq', '1', '-aq-strength', '8', '-qp_cb_offset', '-9', '-qp_cr_offset', '-9', '-i_qfactor', '1', '-i_qoffset', '1', '-b_qfactor', '1', '-b_qoffset', '0', '-bf', '2', '-g', '60', '-forced-idr', '1'];
const TL = JSON.parse(readFileSync('timeline.json', 'utf8')), PER = 10 * TL.fps, COUNT = Math.ceil(TL.frames / PER);
const arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1].split(',').map(Number); }, only = arg('--only'), redo = arg('--redo') ?? [];
const file = (s, end = 'mp4') => `${DIR}/seg_${String(s).padStart(2, '0')}.${end}`;
mkdirSync(DIR, { recursive: true }); const say = (s) => { const l = `${new Date().toTimeString().slice(0, 8)}  ${s}`; console.log(l); appendFileSync('render/log.txt', l + '\n'); };
// Never two renders at once.
if (existsSync(LOCK)) { const pid = Number(readFileSync(LOCK, 'utf8')); let alive = true; try { process.kill(pid, 0); } catch { alive = false; } if (alive) { console.error(`Another render is running (process ${pid}). Stopping.`); process.exit(2); } }
writeFileSync(LOCK, String(process.pid)); os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL);
// What the picture is made from (not the page around it). A segment made from older code or with another encoder setting is reported, so old and new are never mixed unnoticed.
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`])), stamp = createHash('sha256').update(['timeline.json', 'audio/hum_envelope.json', ...walk('src').filter((f) => !/\/(main|player)\.js$/.test(f))].filter(existsSync).sort().map((f) => createHash('sha256').update(readFileSync(f)).digest('hex')).join() + VF + ENC.join()).digest('hex').slice(0, 12);
// Heat guard: every 5 s. Hot: wait until it is cool again. Memory is sampled along the way.
const stat = { temp: null, peakTemp: 0, vram: 0, ram: 0, minFree: Infinity, waits: 0, load: [] }; let hot = false, stop = false, pids = new Set(), beat = 0;
async function look() {
  try { const [t, m, u] = (await run('nvidia-smi', ['--query-gpu=temperature.gpu,memory.used,utilization.gpu', '--format=csv,noheader,nounits'])).stdout.split(',').map(Number); if (!Number.isFinite(t)) throw 0;
    stat.temp = t; stat.peakTemp = Math.max(stat.peakTemp, t); stat.vram = Math.max(stat.vram, m); stat.load.push(u); if (!hot && t >= HOT) { hot = true; stat.waits++; say(`${t} C: pausing until it is below ${COOL} C`); } else if (hot && t < COOL) { hot = false; say(`${t} C: going on`); } } catch { stat.temp = null; }
  stat.minFree = Math.min(stat.minFree, os.freemem()); if (beat++ % 3 === 0 && pids.size) try { const rows = (await run('tasklist', ['/FO', 'CSV', '/NH'], { maxBuffer: 1e7 })).stdout.split('\n').map((l) => l.split('","')); stat.ram = Math.max(stat.ram, rows.reduce((s, r) => s + (pids.has(Number(r[1])) ? Number((r[4] ?? '').replace(/\D/g, '')) * 1024 : 0), 0)); } catch { /* next time */ }
}
await look(); const guard = setInterval(look, 5000);
// Everything this render has started: low priority too, and counted for memory.
async function family() { const ps = `$a=Get-CimInstance Win32_Process|Select ProcessId,ParentProcessId,Name;$k=@(${process.pid});for($i=0;$i -lt 6;$i++){$k+=@($a|?{$k -contains $_.ParentProcessId -and $k -notcontains $_.ProcessId}|%{$_.ProcessId})};$k|%{$p=Get-Process -Id $_ -EA 0;if($p){try{$p.PriorityClass='BelowNormal'}catch{};"$($p.Id),$($p.ProcessName),$($p.PriorityClass)"}}`;
  const rows = (await run('powershell', ['-NoProfile', '-Command', ps])).stdout.trim().split(/\r?\n/).map((l) => l.split(',')); pids = new Set(rows.map((r) => Number(r[0]))); return rows; }
let ff = null, b = null, server = null; const clean = async () => { clearInterval(guard); try { ff?.kill(); } catch { /* gone */ } try { await b?.close(); } catch { /* gone */ } server?.close(); try { unlinkSync(LOCK); } catch { /* gone */ } };
process.on('SIGINT', () => { if (stop) process.exit(130); stop = true; say('stopping after this moment; finished segments are kept'); });
async function segment(s) {
  const from = s * PER, to = Math.min(TL.frames, from + PER), n = to - from, part = file(s, 'part.mp4'), t0 = Date.now(), waits0 = stat.waits;
  b = await open(W, H); // refuses to start on anything but the NVIDIA card
  ff = spawn('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(TL.fps), '-i', '-', '-an', '-vf', VF,
    ...ENC, '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-video_track_timescale', '30000', part], { stdio: ['pipe', 'inherit', 'pipe'] });
  let err = ''; ff.stderr.on('data', (d) => { err += d; }); ff.stdin.on('error', () => {}); const ended = new Promise((ok) => ff.on('close', ok)); let next = from, bad = null;
  // The page keeps at most two frames on their way, and each one is answered when ffmpeg has taken it. So nothing overtakes and nothing piles up.
  server = await receiver(W * H * 4, async (f, px) => { if (f !== next) bad = `frame ${f} came instead of ${next}`; if (px.length !== W * H * 4) bad = `frame ${f} has ${px.length} bytes`; next = f + 1; await Promise.race([new Promise((ok) => ff.stdin.write(px, ok)), ended]); });
  const port = server.port, fam = await family(); say(`segment ${s} (${from / TL.fps}-${to / TL.fps} s) on ${b.gpu.replace(/^ANGLE \(NVIDIA, |\s*\(0x.*$/g, '')}, ${stat.temp ?? '?'} C, ${fam.length} processes, ${[...new Set(fam.map((r) => r[2]))].join('/')} priority`);
  let paused = 0; for (let f = from; f < to && !stop && !bad; f += CHUNK) { while (hot && !stop) { await sleep(1); paused++; }
    await b.page.evaluate(async ([f, n, port]) => { const g = film.r.getContext(), size = film.w * film.h * 4; let s = window.sock;
      if (!s) { s = window.sock = new WebSocket(`ws://127.0.0.1:${port}`); s.binaryType = 'arraybuffer'; s.box = new ArrayBuffer(size + 4); s.way = 0; s.onmessage = () => { s.way--; s.go?.(); }; await new Promise((ok, no) => { s.onopen = ok; s.onerror = () => no(new Error('no connection')); }); s.onclose = () => { s.lost = true; s.go?.(); }; }
      const room = async (max) => { while (s.way > max) { if (s.lost) throw new Error('connection lost'); await new Promise((ok) => { s.go = ok; }); } }, no = new Uint32Array(s.box, 0, 1), px = new Uint8Array(s.box, 4, size);
      for (let k = f; k < f + n; k++) { await room(1); film.renderAt(k / TL.fps); g.readPixels(0, 0, film.w, film.h, g.RGBA, g.UNSIGNED_BYTE, px); if (g.getError()) throw new Error('GL error at frame ' + k); no[0] = k; s.way++; s.send(s.box); } await room(0); }, [f, Math.min(CHUNK, to - f), port]); if (ff.exitCode !== null) bad = 'ffmpeg stopped: ' + err; }
  ff.stdin.end(); await ended; const errors = b.errors.slice(); await b.close(); b = null; server.close(); server = null; pids = new Set();
  if (stop || bad || err || errors.length || next !== to) { if (existsSync(part)) unlinkSync(part); if (stop) return false; throw new Error(bad || err || errors.join(' | ') || `only ${next - from} of ${n} frames`); }
  const got = Number(execFileSync('ffprobe', ['-v', 'error', '-count_packets', '-select_streams', 'v', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', part]).toString()); if (got !== n) throw new Error(`segment ${s}: ${got} frames in the file, expected ${n}`);
  renameSync(part, file(s)); const sec = (Date.now() - t0) / 1000; writeFileSync(file(s, 'json'), JSON.stringify({ segment: s, from, to, stamp, seconds: +sec.toFixed(1) }));
  say(`segment ${s} done: ${n} frames in ${sec.toFixed(0)} s (${(n / (sec - paused)).toFixed(1)} per second${paused ? `, ${paused} s cooling` : ''}), ${(statSync(file(s)).size / 1e6).toFixed(0)} MB, now ${stat.temp ?? '?'} C, peak ${stat.peakTemp} C`); return true;
}
let ok = true; const t0 = Date.now();
try { const all = [...Array(COUNT).keys()], todo = (only ?? all).filter((s) => only || redo.includes(s) || !existsSync(file(s))); say(`code ${stamp}; to render: ${todo.join(', ') || 'nothing'}`);
  for (const [i, s] of todo.entries()) { if (i) { const r = stat.temp === null ? REST_BLIND : REST; say(`resting ${r} s`); for (let k = 0; k < r && !stop; k++) await sleep(1); while (hot && !stop) await sleep(1); } if (stop || !(await segment(s))) { ok = false; break; } }
  const mean = stat.load.reduce((p, q) => p + q, 0) / stat.load.length; say(`total ${((Date.now() - t0) / 1000).toFixed(0)} s; peak ${stat.peakTemp} C, ${stat.waits} heat pauses; graphics memory in use on the whole computer at most ${stat.vram} MiB; memory of all render processes at most ${(stat.ram / 2 ** 30).toFixed(2)} GB, least free memory ${(stat.minFree / 2 ** 30).toFixed(1)} GB; mean graphics load ${mean.toFixed(0)}%`);
  if (ok && !only) { const old = all.filter((s) => JSON.parse(readFileSync(file(s, 'json'))).stamp !== stamp); if (old.length) say(`note: segments ${old.join(', ')} were made from an earlier version of the code`);
    writeFileSync(`${DIR}/list.txt`, all.map((s) => `file '${file(s).split('/').pop()}'`).join('\n') + '\n');
    execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', `${DIR}/list.txt`, '-i', 'audio/rm-rf-memories_full-mix.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-movflags', '+faststart', OUT]); say(`joined without re-encoding: ${OUT}, ${(statSync(OUT).size / 1e6).toFixed(0)} MB`); }
} catch (e) { ok = false; say('STOPPED: ' + (e.message || e)); } finally { await clean(); } process.exit(ok ? 0 : 1);
