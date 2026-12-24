// node tools/sheet.mjs out.png columns cellWidth t1 t2 t3 ...   A labelled contact sheet, drawn in one browser. "a:b:n" means n frames from a to b.
// Several sheets in one run: separate them with "--".
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { open } from './browser.mjs';
const jobs = []; let cur = []; for (const a of process.argv.slice(2)) if (a === '--') { jobs.push(cur); cur = []; } else cur.push(a); jobs.push(cur);
const b = await open(1280, 720);
for (const [out, cols, cw, ...rest] of jobs) {
  const ts = rest.flatMap((x) => { if (!x.includes(':')) return [Number(x)]; const [a, c, n] = x.split(':').map(Number); return Array.from({ length: n }, (_, i) => +(a + ((c - a) * i) / Math.max(1, n - 1)).toFixed(3)); });
  const url = await b.page.evaluate(([ts, cols, cw]) => { const ch = Math.round((cw * 9) / 16), lab = 22, gap = 6, rows = Math.ceil(ts.length / cols), c = document.createElement('canvas'), g = c.getContext('2d'), film = window.film, src = document.getElementById('film');
    c.width = cols * (cw + gap) + gap; c.height = rows * (ch + lab + gap) + gap; g.fillStyle = '#1b1b1b'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.font = '15px monospace';
    ts.forEach((t, i) => { const x = gap + (i % cols) * (cw + gap), y = gap + Math.floor(i / cols) * (ch + lab + gap); film.renderAt(t); g.drawImage(src, x, y, cw, ch); g.fillStyle = '#d8d0c0'; g.fillText(`${t.toFixed(2)} s`, x + 3, y + ch + 16); }); return c.toDataURL('image/png'); }, [ts, Number(cols), Number(cw)]);
  mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); console.log(`${out}: ${ts.length} frames`);
}
if (b.errors.length) console.log('PAGE ERRORS:\n' + [...new Set(b.errors)].join('\n')); await b.close();
