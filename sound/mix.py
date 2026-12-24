"""python sound/mix.py [all | stem names]  Builds the named (or missing) stems in parallel, then mixes, masters and writes the WAV files."""
import json, sys, time
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from scipy import signal
from common import FILES, N, PHRASE, ROOT, SR, TL, db, filt, room, save, ss, wet
import hum

T = np.arange(N) / SR
CACHE = ROOT / 'audio/.cache'
# stem: level in dB (loudest quarter of its active time), reverb send, room
MIX = dict(stream=(-20.0, .26, 'far'), touch=(-21.5, .26, 'warm'), guitar=(-20.5, .22, 'warm'), percussion=(-20.0, .12, 'warm'), bass=(-20.5, .06, 'warm'), bells=(-25.5, .42, 'far'), pad=(-21.0, .30, 'far'), hits=(-20.0, .24, 'far'), voices=(-14.5, .10, 'far'), keys=(-32.0, .10, 'warm'), heart=(-27.0, .04, 'warm'), pixels=(-32.5, .30, 'far'), life=(-27.5, .20, 'warm'), hum=(-15.6, .07, 'warm'), air=(-66.0, 0, 'warm'))

def build(name):
    import score; t = time.time(); y = score.STEMS[name](); CACHE.mkdir(parents=True, exist_ok=True); np.save(CACHE / f'{name}.npy', y.astype(np.float32)); return name, time.time() - t

def level(y):
    e = np.sqrt(np.maximum(1e-14, (y.mean(1) ** 2 + (y[:, 0] - y[:, 1]) ** 2 / 4)))[: N // 4800 * 4800].reshape(-1, 4800); e = np.sqrt((e ** 2).mean(1)); e = e[e > e.max() * db(-35)]; return 20 * np.log10(np.sqrt((np.sort(e)[-max(1, len(e) // 4):] ** 2).mean()))

def kweight(x):
    a = signal.lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585], x, axis=0); return signal.lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], a, axis=0)

def lufs(x):
    p = (kweight(x) ** 2).sum(1); c = np.concatenate([[0], np.cumsum(p)]); w, h = int(.4 * SR), int(.1 * SR); i = np.arange(0, len(x) - w + 1, h); m = (c[i + w] - c[i]) / w; m = m[m > 10 ** ((-70 + .691) / 10)]; return -.691 + 10 * np.log10(m[m > .1 * m.mean()].mean())

def true_peak(x): return 20 * np.log10(np.abs(signal.resample_poly(x, 4, 1, axis=0)).max() + 1e-12)

def limit(x, ceil=-1.6):
    """Look-ahead limiter on the true (4x) peak. It only touches the few loudest moments."""
    p = np.abs(signal.resample_poly(x, 4, 1, axis=0)).max(1)[: len(x) * 4].reshape(-1, 4).max(1); g = np.minimum(1, db(ceil) / np.maximum(p, 1e-9)); from scipy.ndimage import minimum_filter1d
    g = minimum_filter1d(g, int(.012 * SR)); w = np.hanning(int(.010 * SR)); g = np.convolve(g, w / w.sum(), 'same'); s, c = g[::48].copy(), np.exp(-1 / 120)
    for i in range(1, len(s)): s[i] = min(s[i], 1 - (1 - s[i - 1]) * c) if s[i] > s[i - 1] else s[i]
    return x * np.minimum(g, np.interp(np.arange(len(x)), np.arange(len(s)) * 48, s))[:, None]

BAND = ('stream', 'touch', 'guitar', 'percussion', 'bass', 'bells', 'pad', 'hits', 'heart')
# How loud the band should be, in LUFS over about two seconds. One long climb with two steps back to take a run-up. The end is the top.
ARC = [(0, -21.5), (4, -20.5), (6.8, -18.5), (8, -17), (18, -16), (27, -15.5), (35, -15), (42, -14.5), (46, -14), (47.5, -15), (49, -15.5), (50, -15), (52.4, -13.5), (53.4, -17), (56, -17.5), (59.8, -14.5), (60.6, -20.5), (64, -20), (68, -19), (72, -18.5), (75.5, -16), (77, -13), (81, -11.5), (83.5, -10), (84.2, -8), (88, -8)]
def arc(x):
    """A hand on the fader: slow gain that brings the band to ARC, at most 9 dB either way, without flattening the notes themselves."""
    p = (kweight(x) ** 2).sum(1); h = SR // 10; e = p[: N // h * h].reshape(-1, h).mean(1); w = np.hanning(21); now = -.691 + 10 * np.log10(np.convolve(e, w / w.sum(), 'same') / np.convolve(np.ones(len(e)), w / w.sum(), 'same') + 1e-9)
    t = (np.arange(len(e)) + .5) * h / SR; g = np.clip(np.interp(t, *zip(*ARC)) - now, -9, 9); return db(np.interp(T, t, g))

def main():
    t0 = time.time(); order = ['voices', 'pad', 'hum', 'bells', 'guitar', 'stream', 'bass', 'percussion', 'touch', 'hits', 'pixels', 'air', 'keys', 'heart', 'life']
    todo = [n for n in order if 'all' in sys.argv or n in sys.argv or not (CACHE / f'{n}.npy').exists()]
    if todo:
        with ProcessPoolExecutor(min(5, len(todo))) as ex: print('built: ' + ', '.join(f'{n} {t:.0f}s' for n, t in ex.map(build, todo)))
    S = {n: np.load(CACHE / f'{n}.npy').astype(float) for n in order}; rooms = dict(warm=room(11, .7, .42, .010, 8, .8), far=room(12, 1.9, .40, .022, 8, 1.3)); out = {}
    for n in order:
        y = S[n]; lv, send, rm = MIX[n]; y = y * db(lv - level(y)); y = np.tanh(y / .5) * .5 if n in ('percussion', 'hits') else y; w = wet(y, rooms[rm]) * send if send else 0 * y; w = filt(w, 'high', 190, 1) if send else w; y = (filt(y, 'high', 38, 2) if n == 'bass' else y) + w
        out[n] = y
    lead = np.sqrt(signal.sosfiltfilt(signal.butter(1, 3, fs=SR, output='sos'), out['hum'].mean(1) ** 2).clip(0)); duck = 1 - .42 * np.clip(lead / (np.percentile(lead[lead > 1e-4], 70)), 0, 1)       # the others lean back when she hums
    ride = arc(sum(out[n] for n in order if n != 'hum'))
    for n in order: out[n] = out[n] * (ride * (duck if n in BAND else 1) if n != 'hum' else 1 + 0 * ride)[:, None]
    mix = sum(out.values()); mix = filt(mix, 'high', 28, 2); end = TL['duration']; fade = ss(0, .02, T) * (1 - ss(end - .55, end - .005, T)); g = -14 - lufs(mix); y = mix
    for _ in range(4): y = limit(mix * db(g)); g += -14 - lufs(y)
    y = limit(mix * db(g)) * fade[:, None]
    lim = limit(mix * db(g)); gr = 20 * np.log10(np.abs(lim).max(1).clip(1e-6) / np.abs(mix * db(g)).max(1).clip(1e-6)); loud = np.abs(mix * db(g)).max(1) > .25; hers = gr[loud & (T > TL['hum']['start']) & (T < TL['hum']['end'] + 1)]; gr = gr[loud]; print(f'limiter: at most {gr.min():.1f} dB, more than 1 dB for {(gr < -1).mean() * 100:.1f}% of the loud moments; on her voice at most {hers.min():.1f} dB')
    print(f"master gain {g:+.1f} dB, {lufs(y):.2f} LUFS, true peak {true_peak(y):.2f} dB"); save(ROOT / 'audio/rm-rf-memories_full-mix.wav', y)
    for n in order: save(ROOT / f'audio/stems/{n}.wav', out[n] * db(g))
    z = TL['hum']['end'] + 2.6; i, j = int((hum.IN - .1) * SR), int(z * SR); h = out['hum'][i:j] * (1 - ss(z - .7, z, T[i:j]))[:, None]; h = limit(h * db(-16 - lufs(h))); save(ROOT / 'audio/hum_alone.wav', h); print(f'hum alone {len(h) / SR:.1f} s, {lufs(h):.1f} LUFS, true peak {true_peak(h):.1f} dB')
    k = SR // TL['fps']; env = np.sqrt((out['hum'].mean(1)[: N // k * k].reshape(-1, k) ** 2).mean(1)); env = signal.sosfiltfilt(signal.butter(1, 4, fs=TL['fps'], output='sos'), env); (ROOT / 'audio/hum_envelope.json').write_text(json.dumps(dict(fps=TL['fps'], values=[round(float(v), 4) for v in np.clip(env / env.max(), 0, 1)])))
    print(f'total {time.time() - t0:.0f} s')

if __name__ == '__main__': main()
