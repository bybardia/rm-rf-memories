"""Guitar, percussion, upright bass, bells, pad, piano, keys, heart and falling pixels. All built from noise, sines and strings."""
import numpy as np
from scipy import signal
from common import SR, db, filt, midi, rng, smooth_noise, ss

def string(f, dur, r, bright=.5, decay=.996, pick=.18, soft=.0035, out=1.0):
    """A plucked string: a shaped burst going round a damped loop."""
    n = int(dur * SR); s = .5 * (1 - bright) * .8 + .04; P = SR / f - s; d = int(P); fr = P - d; L = d + 2
    e = np.zeros(n); m = int(SR / f); b = r.standard_normal(m) * np.hanning(m) ** .3; b = signal.sosfilt(signal.butter(2, min(9000, 900 + 7000 * bright), fs=SR, output='sos'), b); k = max(2, int(soft * SR)); b = np.convolve(b, np.hanning(k + 2) / np.hanning(k + 2).sum())[k // 2:][:m]
    e[:m] = b; q = int(SR / f * pick); e[q:] -= .85 * e[:-q].copy()
    a = np.zeros(L + 1); a[0] = 1; g = decay                    # s: how fast the highs die
    for off, w in ((d, 1 - fr), (d + 1, fr)): a[off] -= g * w * (1 - s); a[min(off + 1, L)] -= g * w * s
    y = signal.lfilter([1], a, e); return y / (np.abs(y).max() + 1e-9) * (1 - ss(dur - .08, dur, np.arange(n) / SR)) * out

def body(x, modes):
    y = x * .55
    for f, q, g in modes: b, a = signal.iirpeak(f, q, fs=SR); y += g * signal.lfilter(b, a, x)
    return y

GUITAR = [(98, 9, .9), (196, 11, .75), (402, 8, .45), (980, 5, .22)]
BASS = [(62, 5, .8), (110, 7, .7), (205, 6, .5), (700, 3, .2)]

def guitar(n, vel, r, dur=3.0):
    f = midi(n + r.normal(0, .02)); y = body(string(f, dur, r, bright=.24 + .42 * vel, decay=.9966 - .0006 * (n - 50) / 12, pick=r.uniform(.15, .27)), GUITAR)
    k = int(.03 * SR); y[:k] += filt(r.standard_normal(k) * np.exp(-np.arange(k) / (.006 * SR)), 'band', [300, 2200], 1) * .10 * vel; return y * vel

def bass(n, vel, r, dur=1.7, slide=0.0, tc=.09):
    f = midi(n); y = string(f, dur, r, bright=.20 + .22 * vel, decay=.9948, pick=.30, soft=.007)
    if slide:                                                                                     # a finger sliding up into the note, or down into it if negative
        t = np.arange(len(y)) / SR; w = t + (2 ** (-slide / 12) - 1) * tc * (1 - np.exp(-t / tc)); y = np.interp(w, t, y)
    y = body(y, BASS); k = int(.05 * SR); y[:k] += filt(r.standard_normal(k) * np.exp(-np.arange(k) / (.010 * SR)), 'band', [180, 900], 1) * .16 * vel
    return np.tanh(y * 1.5) / 1.5 * vel

def bell(n, vel, r, dur=3.4):
    """A small music-box tine: a clear partial and a few inharmonic ones that fade fast."""
    f = midi(n); t = np.arange(int(dur * SR)) / SR; y = np.zeros(len(t))
    for ratio, g, d in ((1, 1, 1.25), (2.0, .22, .8), (2.76, .30, .42), (5.40, .16, .20), (8.93, .07, .09)):
        if f * ratio < 15000: y += g * np.exp(-t / (d * (880 / f) ** .35)) * np.sin(2 * np.pi * f * ratio * (1 + r.normal(0, .0004)) * t + r.uniform(0, 6.28))
    k = int(.006 * SR); y[:k] *= np.linspace(0, 1, k) ** .5; y[:k * 2] += filt(r.standard_normal(k * 2), 'high', 4000, 1) * np.hanning(k * 2) * .05; return y * vel * .6 * (1 - ss(dur * .55, dur, t))

def pad(ns, dur, r, dark=900, att=.7, rel=1.1):
    """Slow bowed glass: a few detuned voices per note, low-passed, each drifting on its own."""
    n = int((dur + rel) * SR); t = np.arange(n) / SR; out = np.zeros((n, 2)); env = ss(0, att, t) * (1 - ss(dur, dur + rel, t))
    for m in ns:
        for v in range(4):
            f = midi(m + (-.07, -.025, .03, .075)[v]) * (1 + .0009 * smooth_noise(r, n, SR, .5)); ph = 2 * np.pi * (np.cumsum(f) / SR + r.random()); y = np.zeros(n); f0 = f.mean()
            for h in range(1, 13):
                if h * f0 > 6000: break
                y += np.sin(h * ph) / h ** 1.15 / (1 + (h * f0 / dark) ** 2.4)
            a = (r.uniform(.15, .85)) * np.pi / 2; y *= 1 + .16 * smooth_noise(r, n, SR, .8); out += np.stack([y * np.cos(a), y * np.sin(a)], 1)
    return out * env[:, None] / (len(ns) * 4) ** .7

def piano(n, r, dur=3.0):
    """One felt-hammer note: three strings slightly apart, stiff partials, two-stage decay."""
    f = midi(n); t = np.arange(int(dur * SR)) / SR; out = np.zeros((len(t), 2)); B = .00042
    for s, det in enumerate((-.35, 0, .42)):
        y = np.zeros(len(t))
        for h in range(1, 19):
            fh = h * f * np.sqrt(1 + B * h * h) * 2 ** (det / 1200)
            if fh > 9000: break
            g = np.abs(np.sin(np.pi * h * .122)) / h ** 1.05 * np.exp(-fh / 1700); d = 2.3 / (1 + .32 * (h - 1)); y += g * (.72 * np.exp(-t / (d * .34)) + .28 * np.exp(-t / (d * 1.5))) * np.sin(2 * np.pi * fh * t + r.uniform(0, 6.28))
        out += np.stack([y * (1 - .16 * (s - 1)), y * (1 + .16 * (s - 1))], 1)
    k = int(.09 * SR); th = filt(r.standard_normal(k), 'low', 420, 2) * np.exp(-np.arange(k) / (.018 * SR)); out[:k] += (th / np.abs(th).max() * .16)[:, None]; m = int(.004 * SR); out[:m] *= np.linspace(0, 1, m)[:, None]
    return out / np.abs(out).max()

def thump(r, f0=74, f1=47, dur=.32, felt=.25):
    """Low soft hit, with a little second harmonic so that a phone can hint at it."""
    t = np.arange(int(dur * SR)) / SR; ph = 2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t / .035)) / SR; y = np.sin(ph) * np.exp(-t / (dur * .26)) * ss(0, .006, t); y = y + .30 * np.sin(2 * ph + .4) * np.exp(-t / (dur * .17)) + .13 * np.sin(3 * ph) * np.exp(-t / (dur * .12))
    n = filt(r.standard_normal(len(t)), 'band', [120, 700], 1) * np.exp(-t / .016); return (y + felt * n * ss(0, .003, t)) * (1 - ss(dur - .05, dur, t))

def brush(r, dur=.26, lo=1800, hi=7500, peak=.35):
    n = int(dur * SR); t = np.arange(n) / n; return filt(r.standard_normal(n), 'band', [lo, hi], 1) * ss(0, peak, t) * (1 - ss(peak, 1, t)) ** 1.6

def tick(r, f=2300, q=9, dur=.05):
    n = int(dur * SR); x = r.standard_normal(n) * np.exp(-np.arange(n) / (.0016 * SR)); b, a = signal.iirpeak(f, q, fs=SR); return signal.lfilter(b, a, x) * (1 - ss(.7, 1, np.arange(n) / n))

def key(r, kind='key'):
    """A soft key: the press, the bottom of the travel, the release."""
    n = int(.16 * SR); y = np.zeros(n); f = {'key': 1.0, 'space': .72, 'enter': .62}[kind] * r.uniform(.93, 1.07)
    def hit(at, g, body_f, bw, top):
        m = int(.045 * SR); i = int(at * SR); x = r.standard_normal(m) * np.exp(-np.arange(m) / (.0022 * SR)); z = np.zeros(m)
        for ff, qq, gg in ((body_f, bw, 1.0), (body_f * 2.7, 6, .45), (top, 4, .30)): b, a = signal.iirpeak(ff, qq, fs=SR); z += gg * signal.lfilter(b, a, x)
        y[i:i + m] += z * g * (1 - ss(.6, 1, np.arange(m) / m))
    hit(0, .35, 900 * f, 5, 4200 * f); hit(r.uniform(.007, .011), 1.0, 330 * f, 5, 2900 * f); hit(r.uniform(.062, .092), .28, 620 * f, 5, 3700 * f); return y

def crumble(x, t0, a, b, r):
    """The dying layer: coarser and coarser, with more and more holes, until nothing is left at b."""
    y = x.copy(); i, j = int((a - t0) * SR), int((b - t0) * SR); seg = x[i:j]; n = len(seg); u = np.arange(n) / n
    step = 1 + 15 * ss(.05, .9, u); idx = np.minimum((np.floor(np.cumsum(1 / step)) / np.maximum(1e-9, np.cumsum(1 / step)) * np.arange(n)).astype(int), n - 1); held = filt(seg[idx], 'low', 5200, 2); mix = ss(.05, .55, u)[:, None]
    hole = np.ones(n); g = int(.055 * SR); keep = [r.random() > 1.1 * ss(.12, 1.0, k * g / n) for k in range(n // g + 2)]; hole = np.interp(np.arange(n), (np.arange(len(keep)) + .5) * g, np.array(keep, float)); hole = np.clip((hole - .5) * 3 + .5, 0, 1)
    y[i:j] = (seg * (1 - mix) + held * mix) * (hole * (1 - ss(.80, 1.0, u)))[:, None]; y[j:] = 0; return y

def pixels(r, dur, scale, count=420, low=0, way='down'):
    """Square grains of the dying picture. They move the way the picture's pixels move: across, down, up or away into the distance."""
    n = int((dur + .6) * SR); out = np.zeros((n, 2)); w = r.beta(1.9, 2.3, count) * dur; bend = dict(down=-2.2, up=2.6).get(way, 0); drift = dict(down=-.10, up=.16, away=-.05).get(way, 0)
    for t in w:
        m = int(r.uniform(.012, .042) * SR); tt = np.arange(m) / SR; u = t / dur; f = midi(r.choice(scale) + 12 * r.integers(2 + low, 4 + low)) * (1 + drift * u); ph = np.cumsum(f * (1 + bend * tt)) / SR; y = np.sign(np.sin(2 * np.pi * ph)) * np.exp(-tt / (.0075)) * ss(0, .0012, tt)
        q = r.uniform(.05, .95); side = np.clip(ss(.1, .9, u) + r.normal(0, .14), .03, .97); q = dict(right=side, left=1 - side, away=.5 + (q - .5) * (1 - u)).get(way, q); a = q * np.pi / 2
        i = int(t * SR); g = r.uniform(.15, 1) ** 1.6 * (1 - .75 * u if way == 'away' else 1); out[i:i + m] += np.stack([y * np.cos(a), y * np.sin(a)], 1) * g
    return filt(filt(out, 'low', 4300, 2), 'high', 500, 1)

def sweep(x, p):
    """Place a mono sound along a moving pan p (-1..1 per sample)."""
    a = (np.clip(p, -1, 1) + 1) * np.pi / 4; return np.stack([x * np.cos(a), x * np.sin(a)], 1)

def gust(r, dur, peak=.4, lo=260, hi=1500):
    """Wind: noise through a band that opens and closes, passing from left to right."""
    n = int(dur * SR); u = np.arange(n) / n; e = ss(0, peak, u) * (1 - ss(peak, 1, u)) ** 1.3 * (1 + .25 * smooth_noise(r, n, SR, 3)); x = r.standard_normal(n); a = filt(x, 'band', [lo * .5, lo * 1.4], 1); b = filt(x, 'band', [lo * 1.5, hi], 1); c = filt(x, 'band', [hi, hi * 3], 1)
    return sweep((a * .9 + b * e * .8 + c * e ** 2 * .22) * e, -.7 + 1.4 * u)

def snap(r):
    """A kite string giving way: a dry crack and a short falling twang."""
    n = int(.7 * SR); t = np.arange(n) / SR; k = filt(r.standard_normal(n) * np.exp(-t / .004), 'band', [900, 7000], 1); f = 880 * 2 ** (-2.2 * (1 - np.exp(-t / .16))); y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .10) * .35; return k * .9 + y * ss(0, .002, t)

def flutter(r, dur, rate=11, near=.5):
    """Wings going past: soft beats of air, closest at `near`."""
    n = int(dur * SR); t = np.arange(n) / SR; u = t / dur; ph = 2 * np.pi * np.cumsum(rate * (1 + .06 * smooth_noise(r, n, SR, 2))) / SR; beat = np.clip(np.sin(ph), 0, 1) ** 1.7; e = np.exp(-((u - near) / .20) ** 2); x = r.standard_normal(n)
    return (filt(x, 'band', [160, 700], 1) * .9 + filt(x, 'band', [900, 4200], 1) * .55 * e) * beat * e

def scratch(r, dur, f=3200):
    """One pen stroke on paper."""
    n = int(dur * SR); u = np.arange(n) / n; e = ss(0, .15, u) * (1 - ss(.7, 1, u)) * (.7 + .3 * np.sin(2 * np.pi * (2.2 * u + r.random()))); return filt(filt(r.standard_normal(n), 'band', [f * .55, f * 1.7], 1), 'high', 1200, 1) * e

def pluck(n, vel, r, dur=1.1, ring=1.0):
    """A small wooden tongue, for everything a finger or a foot does."""
    f = midi(n); t = np.arange(int(dur * SR)) / SR; y = sum(g * np.exp(-t / (d * ring * (440 / f) ** .4)) * np.sin(2 * np.pi * f * q * t + r.uniform(0, 6.28)) for q, g, d in ((1, 1, .34), (3.0, .16, .09), (5.95, .10, .035)))
    k = int(.012 * SR); y[:k] += filt(r.standard_normal(k), 'band', [900, 5000], 1) * np.hanning(k) * .34; return y * ss(0, .0015, t) * (1 - ss(dur - .1, dur, t)) * vel

def boom(r, dur=1.3, f0=96, f1=38):
    """A big soft drum in a hall."""
    t = np.arange(int(dur * SR)) / SR; ph = 2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t / .055)) / SR; y = np.sin(ph) * np.exp(-t / (dur * .30)) + .35 * np.sin(2 * ph) * np.exp(-t / .16)
    n = filt(r.standard_normal(len(t)), 'band', [90, 900], 1) * np.exp(-t / .045); return np.tanh((y + .5 * n) * 1.4) / 1.4 * ss(0, .003, t) * (1 - ss(dur - .15, dur, t))

def crash(r, dur=2.2, lo=2600):
    """Light breaking: a wide shimmer that dies slowly."""
    n = int(dur * SR); t = np.arange(n) / SR; x = r.standard_normal((n, 2)); return (filt(x, 'band', [lo, 11000], 1) * np.exp(-t / (dur * .22))[:, None] + .4 * filt(x, 'high', 6500, 1) * np.exp(-t / .07)[:, None]) * (ss(0, .004, t) * (1 - ss(dur * .7, dur, t)))[:, None]

def riser(r, dur, lo=300, hi=6500, curve=2.0):
    """Air drawn towards the next beat: it opens, climbs and stops exactly at the end."""
    n = int(dur * SR); u = np.arange(n) / n; x = r.standard_normal((n, 2)); y = np.zeros((n, 2)); edges = np.geomspace(lo, hi, 7)
    for i in range(6): y += filt(x, 'band', [edges[i], edges[i + 1]], 1) * (np.exp(-((u * 6.4 - i - .4) / 1.5) ** 2))[:, None]
    return y * (u ** curve * (1 - ss(1 - .012 / dur, 1, u)))[:, None]
