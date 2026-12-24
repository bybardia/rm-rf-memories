// node tools/stills.mjs [out folder] [times...]  Renders 1080p stills plus a 400 px copy for the phone check.
import { writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { open } from './browser.mjs';
const [out = 'stills', ...ts] = process.argv.slice(2), times = ts.length ? ts.map(Number) : [5, 12.5, 21.5, 30.9, 37.9, 44.1, 66];
mkdirSync(`${out}/phone`, { recursive: true }); const b = await open(); console.log(b.gpu);
for (const t of times) { const r = await b.page.evaluate((t) => { const a = performance.now(); film.renderAt(t); const url = document.getElementById('film').toDataURL('image/png'); return { url, n: film.count, live: film.live.size, ms: Math.round(performance.now() - a) }; }, t);
  const f = `${out}/t${String(t).padStart(3, '0')}.png`; writeFileSync(f, Buffer.from(r.url.split(',')[1], 'base64')); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', f, '-vf', 'scale=400:-1:flags=area', `${out}/phone/t${String(t).padStart(3, '0')}.png`]); console.log(`t=${t} particles=${r.n} live=${r.live} ${r.ms} ms`); }
if (b.errors.length) console.log('PAGE ERRORS:\n' + [...new Set(b.errors)].join('\n')); await b.close();
