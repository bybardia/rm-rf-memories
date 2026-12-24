// Opens the film. ?t=42.5 shows one frame. The tools add ?bare: no controls, no sound, they call film.renderAt(t) themselves.
import { Film, TL } from './film.js';
const q = new URLSearchParams(location.search), num = (k, d) => { const v = Number(q.get(k) ?? d); return Number.isFinite(v) ? v : d; }, cv = document.getElementById('film'), t = num('t', 0);
const film = await (async () => new Film(cv, num('w', 1280), num('h', 720)).init())().catch((e) => { document.getElementById('sorry').hidden = false; document.getElementById('bar').hidden = true; throw e; }); window.film = film; window.TL = TL; film.renderAt(t);
if (q.has('bare')) document.getElementById('bar').remove(); else (await import('./player.js')).start(film, t);
window.ready = true;
