// Same t must give the same pixels, whatever was shown before. Also reports GPU memory while rendering.
import { execFileSync } from 'node:child_process';
import { open } from './browser.mjs';
const mem = () => Number(execFileSync('nvidia-smi', ['--query-gpu=memory.used', '--format=csv,noheader,nounits']).toString()); const before = mem();
const b = await open(), hash = (t) => b.page.evaluate(async (t) => { film.renderAt(t); const g = film.r.getContext(), p = new Uint8Array(film.w * film.h * 4); g.readPixels(0, 0, film.w, film.h, g.RGBA, g.UNSIGNED_BYTE, p); const h = await crypto.subtle.digest('SHA-256', p); return [...new Uint8Array(h)].slice(0, 6).map((x) => x.toString(16).padStart(2, '0')).join(''); }, t);
const ts = [5, 14.6, 21.4, 29.5, 32.8, 37.6, 44.3, 50.2, 74, 85], first = {}, peak = [mem()]; for (const t of ts) first[t] = await hash(t);
let bad = 0; for (const t of [...ts].reverse()) { await hash(16.2); const again = await hash(t); peak.push(mem()); if (again !== first[t]) bad++; console.log(`t=${t} ${first[t]} ${again === first[t] ? 'same' : 'DIFFERENT'}`); }
console.log(`different: ${bad}; GPU memory before ${before} MiB, peak ${Math.max(...peak)} MiB; errors: ${b.errors.length}`); await b.close(); process.exit(bad ? 1 : 0);
