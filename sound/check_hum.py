"""Is it a person humming, or a synth pad, a siren, a robot? Measures the finished audio, not the recipe.
The same numbers are taken from three deliberate fakes, to show that the tests can tell them apart."""
import sys
import numpy as np
from scipy import signal
from common import SR, TL, midi, rng, smooth_noise, ss
import hum

def pitch(x, hop=240, lo=140, hi=460):
    """Autocorrelation pitch and harmonicity every 5 ms."""
    x = signal.sosfiltfilt(signal.butter(2, [80, 3000], 'band', fs=SR, output='sos'), x)[::4]; sr = SR // 4; hop //= 4; w = 480; win = np.hanning(w); f = []; h = []; a0 = np.fft.irfft(np.abs(np.fft.rfft(win, 2048)) ** 2)[:w]
    for i in range(0, len(x) - w, hop):
        s = x[i:i + w] * win; e = (s ** 2).sum()
        if e < 1e-6: f.append(0); h.append(0); continue
        a = np.fft.irfft(np.abs(np.fft.rfft(s, 2048)) ** 2)[:w]; a = a / a[0] / (a0 / a0[0] + 1e-3); l0, l1 = int(sr / hi), int(sr / lo); k = l0 + np.argmax(a[l0:l1] - .0004 * np.arange(l1 - l0)); 
        if k <= l0 or k >= l1 - 1: f.append(0); h.append(0); continue
        d = (a[k - 1] - a[k + 1]) / (2 * (a[k - 1] - 2 * a[k] + a[k + 1]) - 1e-12); f.append(sr / (k + d)); h.append(min(a[k], .9999))
    return np.array(f), np.array(h), hop * 4 / SR

def cycles(x, t0, t1):
    """Cycle lengths and peak heights in a steady stretch, for jitter and shimmer."""
    s = x[int(t0 * SR):int(t1 * SR)]; f, h, _ = pitch(s); f = np.median(f[f > 0]) if (f > 0).any() else 200
    y = signal.sosfiltfilt(signal.butter(2, [f * .6, f * 1.5], 'band', fs=SR, output='sos'), s); z = np.where((y[:-1] < 0) & (y[1:] >= 0))[0]; z = z - y[z] / (y[z + 1] - y[z]); T = np.diff(z)
    A = np.array([np.sqrt((s[int(a):int(b)] ** 2).mean()) for a, b in zip(z[:-1], z[1:])]); return np.abs(np.diff(T)).mean() / T.mean() * 100, np.abs(np.diff(A)).mean() / A.mean() * 100

def measure(x, name, notes, t0):
    f, h, hop = pitch(x); T = t0 + np.arange(len(f)) * hop + .02; e = np.sqrt(np.maximum(1e-12, signal.sosfiltfilt(signal.butter(1, 12, fs=SR, output='sos'), x ** 2)))[::240][:len(f)]; e = 20 * np.log10(e / e.max() + 1e-6)
    v = (f > 0) & (h > .5) & (e > -30); c = np.where(f > 0, 1200 * np.log2(np.maximum(f, 1) / 440) + 6900, np.nan); err = []; sd = []; J = []; S = []; mv = []
    for s in notes:
        m = v & (T > s['t'] + .16) & (T < s['end'] - .16)
        if m.sum() > 12:
            d = c[m] - 100 * s['n']; err.append(np.median(d)); sd.append(np.std(d)); a, b = s['t'] - t0 + .15, s['end'] - t0 - .12
            if b - a > .3: j, q = cycles(x, a, b); J.append(j); S.append(q)
            seg = x[int(a * SR):int(b * SR)]; F, _, P = signal.stft(seg, SR, nperseg=2048, noverlap=1536); P = 20 * np.log10(np.abs(P[(F > 200) & (F < 4000)]) + 1e-9); P -= P.mean(0); mv.append(P.std(1).mean())
    g = []
    for a, b in zip(notes, notes[1:]):
        if a['p'] == b['p'] and b['how'] == 's' and abs(b['n'] - a['n']) > 1:
            m = (T > b['t'] - .2) & (T < b['t'] + .25) & (f > 0); u = (c[m] - 100 * a['n']) / (100 * (b['n'] - a['n'])); up = np.where(u > .1)[0]; dn = np.where(u > .9)[0]
            if len(up) and len(dn): g.append((dn[0] - up[0]) * hop * 1000)
    near = np.nanmin(np.abs(c[v][:, None] - 100 * np.array(sorted({s['n'] for s in notes}))), 1); hnr = 10 * np.log10(h[v] / (1 - h[v])); dips = []
    for s in notes:
        if s['how'] == 'm': m = np.abs(T - s['t']) < .07; w = (np.abs(T - s['t']) < .3) & (np.abs(T - s['t']) > .12); dips.append(np.median(e[w]) - e[m].min())
    gate = np.interp(np.arange(len(x)), np.arange(len(v)) * hop * SR + 960, v.astype(float)); xv = x * gate                 # the voice itself, without the breaths between phrases
    X = np.abs(np.fft.rfft(xv)) ** 2; F = np.fft.rfftfreq(len(x), 1 / SR); band = lambda a, b: 10 * np.log10(X[(F >= a) & (F < b)].sum() / X[(F > 100) & (F < 12000)].sum() + 1e-12)
    r = {'on a note %': (near < 60).mean() * 100, 'note error cents': np.median(np.abs(err)) if err else 0, 'wander in a note cents': np.median(sd) if sd else 0, 'glide ms': np.median(g) if g else 0, 'jitter %': np.median(J) if J else 0, 'shimmer %': np.median(S) if S else 0, 'harmonic/noise dB': np.median(hnr),
         'timbre motion dB': np.median(mv) if mv else 0, 're-hum dip dB': np.median(dips) if dips else 0, '100-500 Hz dB': band(100, 500), '0.5-1.5k': band(500, 1500), '1.5-4k': band(1500, 4000), '4-12k': band(4000, 12000)}
    return r

HUMAN = {'on a note %': (72, 97), 'note error cents': (0, 25), 'wander in a note cents': (7, 38), 'glide ms': (50, 170), 'jitter %': (.25, 1.6), 'shimmer %': (1.2, 7), 'harmonic/noise dB': (9, 24), 'timbre motion dB': (2.0, 9), 're-hum dip dB': (3, 14), '0.5-1.5k': (-20, -6), '1.5-4k': (-38, -18), '4-12k': (-60, -34)}

def fakes(notes):
    """The three failures, played on the same melody."""
    n = int(hum.LEN * SR); T = hum.T0 + np.arange(n) / SR; k = np.zeros(n) + notes[0]['n']; prev = notes[0]['n']; on = np.zeros(n)
    for s in notes: k += (s['n'] - prev) * (T >= s['t']); prev = s['n']; on = np.maximum(on, ss(s['t'] - .01, s['t'] + .02, T) * (1 - ss(s['end'] + .1, s['end'] + .3, T)))
    slow = signal.sosfiltfilt(signal.butter(1, .55, fs=SR, output='sos'), k); ph = np.cumsum(midi(slow)) / SR; siren = sum(np.sin(2 * np.pi * h * ph) / h ** 2 for h in range(1, 6)) * on
    pad = sum(sum(np.sin(2 * np.pi * h * np.cumsum(midi(k + d)) / SR + d * 40) / h ** 1.6 for h in range(1, 12)) for d in (-.09, -.03, .04, .10)) * signal.sosfiltfilt(signal.butter(1, 2, fs=SR, output='sos'), on)
    robot = 2 * ((np.cumsum(midi(k)) / SR) % 1) - 1; sos = np.vstack([signal.tf2sos(*signal.iirpeak(f, q, fs=SR)) for f, q in ((500, 4),)]); robot = (signal.sosfilt(sos, robot) + .1 * robot) * on
    return {'siren': siren, 'pad': pad, 'robot': robot}

if __name__ == '__main__':
    N = hum.notes(); y = hum.dry(); res = {'HUM': measure(y, 'hum', N, hum.T0)}; res.update({k: measure(v, k, N, hum.T0) for k, v in fakes(N).items()}); print(f"{'':26}" + ''.join(f'{k:>9}' for k in res) + '   human range')
    bad = {k: 0 for k in res}
    for key in res['HUM']:
        lo, hi = HUMAN.get(key, (-99, 99)); row = ''
        for k in res: v = res[k][key]; ok = lo <= v <= hi; bad[k] += not ok; row += f"{v:8.1f}{' ' if ok else '*'}"
        print(f'{key:26}{row}   {lo}..{hi}')
    print('outside the human range:  ' + ''.join(f'{bad[k]:8d} ' for k in res)); sys.exit(1 if bad['HUM'] else 0)
