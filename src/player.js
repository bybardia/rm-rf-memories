// The player on the live page. The sound card is the clock and the picture follows it, so the two cannot drift apart.
import TL from '../timeline.json';
import mixUrl from '../audio/rm-rf-memories.mp3?url';
import { clamp } from './util.js';
const $ = (id) => document.getElementById(id), clock = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
export async function start(film, t0) {
  const play = $('play'), seek = $('seek'), mute = $('mute'), time = $('time'), begin = $('start'), full = $('full'), last = TL.frames; let frame = clamp(Math.round(t0 * TL.fps), 0, last), src = null, began = 0, muted = false, held = false, ctx = null, gain = null, mix = null;
  const stats = { drawn: 0, skipped: 0, slowest: 0 }; seek.max = last;
  const draw = (f) => { const a = performance.now(); film.renderAt(f / TL.fps); stats.slowest = Math.max(stats.slowest, performance.now() - a); stats.drawn++; frame = f; seek.value = f; time.textContent = `${clock(f / TL.fps)} / ${clock(TL.duration)}`; };
  const face = () => { play.textContent = src ? 'Pause' : 'Play'; mute.textContent = muted ? 'Sound off' : 'Sound on'; mute.setAttribute('aria-pressed', muted); };
  // What the speakers are playing right now, in film seconds.
  const heard = () => { const s = ctx.getOutputTimestamp(); return (s.performanceTime ? s.contextTime + (performance.now() - s.performanceTime) / 1000 : ctx.currentTime - (ctx.outputLatency || 0)) - began; };
  // While the film plays and nobody touches anything, the controls and the pointer go away.
  let timer = 0; const wake = () => { document.body.classList.remove('idle'); clearTimeout(timer); timer = setTimeout(() => document.body.classList.toggle('idle', !!src), 2200); }; for (const e of ['pointermove', 'pointerdown', 'keydown']) addEventListener(e, wake);
  function pause() { if (!src) return; const s = src; src = null; s.fade.gain.setTargetAtTime(0, ctx.currentTime, 0.006); s.stop(ctx.currentTime + 0.05); face(); wake(); }
  async function go() {
    if (src || !mix) return; if (frame >= last) draw(0); const from = frame / TL.fps, s = ctx.createBufferSource(); s.buffer = mix; s.fade = ctx.createGain(); s.connect(s.fade).connect(gain); src = s; begin.hidden = true; face(); wake(); await ctx.resume(); if (src !== s) return;
    const when = ctx.currentTime + 0.06; began = when - from; s.start(when, from); requestAnimationFrame(tick);
  }
  // At most 30 pictures a second: a new one is drawn only when the sound has reached the next frame.
  function tick() { if (!src) return; const f = Math.floor(heard() * TL.fps + 0.01); if (f > frame) { if (f - frame > 1) stats.skipped += f - frame - 1; draw(Math.min(f, last)); } if (frame >= last) return pause(); requestAnimationFrame(tick); }
  const jump = (f) => { const on = !!src; pause(); draw(clamp(f, 0, last)); if (on) go(); }, toggle = () => (src ? pause() : go());
  play.onclick = begin.onclick = film.r.domElement.onclick = toggle; $('size').textContent = `${film.h}p`; $('size').onclick = () => { const big = film.h < 1080; location.search = `?w=${big ? 1920 : 1280}&h=${big ? 1080 : 720}&t=${(frame / TL.fps).toFixed(2)}`; };
  full.hidden = !document.fullscreenEnabled; full.onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());  mute.onclick = () => { muted = !muted; gain.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.01); face(); };
  seek.oninput = () => { if (src) { held = true; pause(); } draw(Number(seek.value)); }; seek.onchange = () => { if (held) { held = false; go(); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey || !mix) return; const step = { ArrowLeft: -TL.fps, ArrowRight: TL.fps, ',': -1, '.': 1 }[e.key];
    if (e.key === ' ' && e.target.tagName !== 'BUTTON') toggle(); else if (step) jump(frame + step * (e.shiftKey ? 5 : 1)); else if (e.key === 'm') mute.click(); else if (e.key === 'f' && !full.hidden) full.click(); else return; e.preventDefault(); });
  window.player = { stats, heard: () => (src ? heard() : null), get frame() { return frame; }, get playing() { return !!src; } };
  draw(frame); time.textContent = 'Getting ready…';
  try { ctx = new AudioContext(); gain = ctx.createGain(); gain.connect(ctx.destination); const r = await fetch(mixUrl); if (!r.ok) throw new Error(`the sound file could not be loaded (${r.status})`); mix = await ctx.decodeAudioData(await r.arrayBuffer()); await film.prepare(); }
  catch (e) { time.textContent = `Something went wrong: ${e.message}`; $('sorry').hidden = false; throw e; }
  stats.drawn = stats.skipped = stats.slowest = 0; draw(frame); for (const b of [play, seek, mute]) b.disabled = false; face(); begin.hidden = false; begin.focus();
}
