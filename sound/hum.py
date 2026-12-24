"""Her hum: glottal pulses -> a nasal tract that keeps moving -> a small room.
The melody is original. Five phrases of four seconds each, in B flat at 60 bpm with a rocking 2:1 lilt.
The recording keeps its own clock (REC). The film plays whole phrases of it, chosen by "take" in timeline.json, and never changes their speed."""
import numpy as np
from scipy import signal
from common import SR, TL, db, midi, rng, room, smooth_noise, ss, wet

REC = 88.0                              # when phrase 0 starts on the recording's own clock
T0 = REC - 1.2                          # the recording starts with her first breath in
TAKES = [p for p in TL['hum']['phrases'] if 'take' in p]
IN = TL['hum']['start'] - 1.2           # where the heard version starts in the film
LEN = 23.2
CR = 1000                               # control rate, Hz
D4, G3, BB3, C4, F3, EB4, F4, A3 = 62, 55, 58, 60, 53, 63, 65, 57
# (pitch, beats, how it starts, how far the lips part 0..1)   h: from a breath, m: re-hummed, s: slid into
SONG = [
    [(D4, 1.0, 'h', .42), (G3, .36, 's', .10), (BB3, .64, 'm', .25), (C4, 1.36, 's', .50)],
    [(C4, .66, 'h', .30), (D4, .34, 's', .20), (BB3, 1.0, 's', .45), (G3, .62, 'm', .15), (F3, .92, 's', .32)],
    [(BB3, .64, 'h', .25), (EB4, .36, 's', .30), (F4, 1.02, 's', .62), (D4, .66, 'm', .35), (C4, .34, 's', .15), (G3, .58, 's', .28)],
    [(EB4, 1.0, 'h', .45), (BB3, .34, 's', .10), (C4, .68, 'm', .25), (D4, 1.40, 's', .52)],
    [(C4, .68, 'h', .30), (D4, .36, 's', .22), (BB3, 1.02, 's', .42), (G3, .68, 'm', .12), (A3, .44, 's', .20), (BB3, 1.28, 's', .38)],
]
LOUD = [-4.0, -3.2, -1.4, -2.0, -3.2]    # one arc over the whole lullaby
LATE = [0.05, 0.07, 0.03, 0.08, 0.10]   # she is never quite on the beat

def notes():
    r = rng(8); out = []
    for p, ph in enumerate(SONG):
        t = REC + 4 * p + LATE[p]
        for i, (n, d, how, op) in enumerate(ph):
            stretch = 1.0 + (0.05 * (i / len(ph)) if p == 4 else 0.0)
            out.append(dict(t=t + (r.uniform(-.018, .022) if i else 0), d=d * stretch, n=n, how=how, open=op, p=p, first=i == 0, last=i == len(ph) - 1))
            t += d * stretch
    for a, b in zip(out, out[1:]):
        a['end'] = b['t'] if not a['last'] else a['t'] + a['d']
    out[-1]['end'] = out[-1]['t'] + out[-1]['d']
    return out

def contours():
    """Pitch, loudness, lip opening, tenseness and breath as slow curves."""
    r = rng(21); n = int(LEN * CR); t = T0 + np.arange(n) / CR; S = notes()
    pit = np.full(n, float(S[0]['n'])); lvl = np.full(n, -90.0); opn = np.zeros(n); vib = np.zeros(n); asp = np.zeros(n)
    prev = S[0]['n']; sour = r.normal(0, .085, len(S)); q = 0                              # nobody hums dead in tune
    for s in S:                                                    # pitch: glides of human length, tiny overshoot, scoops
        jump = s['n'] - prev; g = {'h': .05, 'm': .10, 's': .155}[s['how']] + .008 * abs(jump) + r.uniform(-.012, .015)
        c = s['t'] - (.02 if s['how'] == 's' else .035); u = np.clip((t - c) / g + .5, 0, 1); e = u ** 3 * (10 - 15 * u + 6 * u * u)
        if s['first']: e = (t > s['t'] - .3).astype(float)
        pit += jump * e
        after = np.clip(t - c - g / 2, 0, None); on = t > c
        if not s['first']: pit += on * np.sign(jump) * min(.16, .035 * abs(jump)) * np.sin(after * 21) * np.exp(-after * 13)
        if s['how'] != 's':
            k = np.clip(t - s['t'] + .03, 0, None); pit += (t > s['t'] - .03) * (-1.35 if s['how'] == 'h' else -.42) * np.exp(-k / (.062 if s['how'] == 'h' else .045)) * (t < s['end'])
        pit += sour[q] * ss(s['t'], s['t'] + .12, t) * (1 - ss(s['end'] - .06, s['end'] + .06, t)); q += 1
        if s['last']: pit -= .75 * ss(s['end'] - .17, s['end'] + .06, t) * (t < s['end'] + .3)
        long = ss(.55, 1.2, s['end'] - s['t']); vib = np.maximum(vib, (.10 + .24 * long) * ss(s['t'] + .24, s['t'] + .72, t) * (1 - ss(s['end'] - .14, s['end'], t)))
        prev = s['n']
    for p in range(5):                                             # loudness: one breath per phrase, dips where she re-hums
        q = [s for s in S if s['p'] == p]; a, b = q[0]['t'], q[-1]['end']; x = np.clip((t - a) / (b - a), 0, 1)
        arc = LOUD[p] + 2.6 * np.sin(np.pi * x ** .8) - 2.4 * x; tail = .34 if p == 4 else .17
        env = arc + 20 * np.log10(np.maximum(1e-5, ss(a - .035, a + .15, t) ** 1.15 * (1 - ss(b - tail * 1.15, b + tail * .5, t)) ** 1.25))
        lvl = np.maximum(lvl, env)
    for s in S:
        if not s['first']:
            w = .034 if s['how'] == 'm' else .045; depth = {'m': 7.5, 's': 1.6}[s['how']] * r.uniform(.8, 1.2); lvl -= depth * np.exp(-((t - s['t'] + .012) / w) ** 2)
        body = 1.4 * np.exp(-((t - s['t'] - .16) / .13) ** 2) - 1.5 * ss(s['t'] + .25, s['end'], t) * (t < s['end']); lvl += body
        up = .11 if s['how'] != 's' else .16; o = s['open'] * ss(s['t'] + .02, s['t'] + .02 + up * 1.7, t) * (1 - ss(s['end'] - .17, s['end'] - .015, t)); opn = np.maximum(opn, o)
        asp += (.9 if s['how'] == 'h' else .25 if s['how'] == 'm' else 0) * np.exp(-((t - s['t'] - .015) / .055) ** 2) + (.8 * ss(s['end'] - .30, s['end'], t) * (t < s['end'] + .2) if s['last'] else 0)
    catch = np.exp(-((t - S[-1]['t'] - .02) / .05) ** 2); pit -= .38 * catch; lvl -= 3.2 * catch; asp += .5 * catch     # her voice almost catches before the last note
    rate = 5.15 + .28 * smooth_noise(r, n, CR, .8); ph = 2 * np.pi * np.cumsum(rate) / CR
    v = np.sin(ph) * vib * (1 + .22 * smooth_noise(r, n, CR, 1.2)); lvl += 1.5 * vib / .34 * np.sin(ph + .9)
    pit += v + .075 * smooth_noise(r, n, CR, 1.1) + .045 * smooth_noise(r, n, CR, 5.0); lvl += .55 * smooth_noise(r, n, CR, 3.0)
    return t, pit, lvl, np.clip(opn * (1 + .12 * smooth_noise(r, n, CR, 1.5)), 0, 1), np.clip(asp, 0, 1.2)

def lf_table(rds, size=8192, harmonics=70):
    """One period of the LF glottal flow derivative for each softness value Rd, band limited."""
    out = []
    for rd in rds:
        ra, rk = (-1 + 4.8 * rd) / 100, (22.4 + 11.8 * rd) / 100; rg = rk / (4 * ((0.11 * rd / (0.5 + 1.2 * rk)) - ra))
        tp = 1 / (2 * rg); te = tp * (1 + rk); ta = ra; wg = np.pi / tp; tc = 1.0
        eps = 1 / ta
        for _ in range(60): eps = (1 - np.exp(-eps * (tc - te))) / ta
        x = np.arange(size) / size
        ret = lambda y: -(np.exp(-eps * (y - te)) - np.exp(-eps * (tc - te))) / (eps * ta)
        area_ret = np.trapezoid(ret(np.linspace(te, tc, 800)), np.linspace(te, tc, 800)); g = np.linspace(0, te, 1600)
        def bal(a):
            e0 = -1 / (np.exp(a * te) * np.sin(wg * te)); return np.trapezoid(e0 * np.exp(a * g) * np.sin(wg * g), g) + area_ret
        lo, hi = -30.0, 60.0
        for _ in range(70):
            m = (lo + hi) / 2
            if bal(m) > 0: lo = m
            else: hi = m
        a = (lo + hi) / 2; e0 = -1 / (np.exp(a * te) * np.sin(wg * te)); y = np.where(x < te, e0 * np.exp(a * x) * np.sin(wg * x), ret(np.maximum(x, te)))
        F = np.fft.rfft(y); F[0] = 0; F[harmonics:] = 0; y = np.fft.irfft(F, size); out.append(y / np.sqrt((y ** 2).mean()))
    return np.array(out)

# Resonances in Hz with bandwidths. Closed lips: the nose does the talking. Parted lips: a small, dark "oo".
CLOSED = dict(p=[(300, 150), (1010, 170), (1380, 230), (2230, 240), (3050, 280), (4150, 420)], z=(760, 260))
PARTED = dict(p=[(455, 120), (960, 130), (1380, 230), (2760, 190), (3520, 260), (4500, 420)], z=(1380, 230))

def tract(x, op, wobble):
    """Time varying cascade, refreshed every 8 samples so that it never buzzes."""
    B = 8; nb = len(x) // B; y = np.zeros(nb * B); zi = np.zeros((7, 2)); idx = np.minimum(np.arange(nb) * B + B // 2, len(op) - 1); o = op[idx]; w = wobble[:, idx]
    P = np.array([[(1 - o) * a[0] + o * b[0], (1 - o) * a[1] + o * b[1]] for a, b in zip(CLOSED['p'], PARTED['p'])]); Z = np.array([(1 - o) * a + o * b for a, b in zip(CLOSED['z'], PARTED['z'])])
    P[:, 0] *= 1 + w[:6]; Z[0] *= 1 + w[6]
    def coef(f, bw):
        c = -np.exp(-2 * np.pi * bw / SR); b = 2 * np.exp(-np.pi * bw / SR) * np.cos(2 * np.pi * f / SR); return 1 - b - c, b, c
    sos = np.zeros((nb, 7, 6)); sos[:, :, 3] = 1
    for k in range(6):
        a, b, c = coef(P[k, 0], P[k, 1]); sos[:, k, 0] = a; sos[:, k, 4] = -b; sos[:, k, 5] = -c
    a, b, c = coef(Z[0], Z[1]); sos[:, 6, 0] = 1 / a; sos[:, 6, 1] = -b / a; sos[:, 6, 2] = -c / a
    for i in range(nb): y[i * B:(i + 1) * B], zi = signal.sosfilt(sos[i], x[i * B:(i + 1) * B], zi=zi)
    return np.concatenate([y, np.zeros(len(x) - len(y))])

def inhale(r, dur, level):
    """Air drawn in through nose and slightly parted lips."""
    n = int(dur * SR); t = np.arange(n) / n; x = r.standard_normal(n); y = np.zeros(n)
    for f, bw, g in [(620, 380, .5), (1450, 500, 1.0), (2550, 700, .75), (3900, 1100, .5), (6200, 2400, .28)]:
        b, a = signal.iirpeak(f, f / bw, fs=SR); y += g * signal.lfilter(b, a, x)
    env = ss(0, .55, t) ** 1.5 * (1 - ss(.80, 1.0, t)) * (1 + .22 * smooth_noise(r, n, SR, 9)); return y * env / (y.std() + 1e-9) * level

def dry():
    r = rng(5); t, pit, lvl, op, asp = contours(); n = int(LEN * SR); T = T0 + np.arange(n) / SR; up = lambda c: np.interp(T, t, c)
    f0 = midi(up(pit)); cyc = np.cumsum(f0) / SR; k = int(cyc[-1]) + 3                       # every cycle is a little different
    jit = signal.lfilter([1], [1, -.35], r.standard_normal(k)) * .0075; shim = signal.lfilter([1], [1, -.45], r.standard_normal(k)) * .036
    f0 = f0 * (1 + np.interp(cyc, np.arange(k), jit)); cyc = np.cumsum(f0) / SR; ph = cyc % 1; A = db(up(lvl)); a_n = up(asp)
    amp = A * (1 + np.interp(cyc, np.arange(k) + .5, shim))
    rds = np.linspace(1.0, 2.65, 23); tab = lf_table(rds); rd = np.clip(1.34 - .070 * (up(lvl) + 3) + .75 * a_n + .10 * smooth_noise(r, n, SR, 2.0), 1.05, 2.6)   # softer = rounder pulses
    fi = (rd - rds[0]) / (rds[1] - rds[0]); i0 = np.clip(fi.astype(int), 0, len(rds) - 2); fr = fi - i0; x = ph * 8192; j = x.astype(int) % 8192; fx = x - np.floor(x); j1 = (j + 1) % 8192
    src = ((tab[i0, j] * (1 - fx) + tab[i0, j1] * fx) * (1 - fr) + (tab[i0 + 1, j] * (1 - fx) + tab[i0 + 1, j1] * fx) * fr) * amp
    puff = .28 + .72 * np.clip(np.sin(np.pi * np.clip(ph / .82, 0, 1)), 0, 1) ** 1.6; air = r.standard_normal(n); air = signal.sosfilt(signal.butter(1, 420, 'high', fs=SR, output='sos'), air)
    noise = air * puff * A ** .82 * (.36 + .85 * a_n)                                       # breath rides on the open phase of every cycle
    opn = up(op); wob = np.stack([smooth_noise(r, n, SR, 1.6) * s for s in (.030, .035, .03, .022, .02, .02, .05)])
    y = tract(src + noise, opn, wob); y = signal.sosfilt(signal.butter(4, 90, 'high', fs=SR, output='sos'), y); y = signal.sosfilt(signal.butter(1, 7500, 'low', fs=SR, output='sos'), y)
    lev = np.sqrt(np.maximum(1e-9, signal.sosfiltfilt(signal.butter(1, 5, fs=SR, output='sos'), y ** 2))); want = .16 * db(up(lvl)); ratio = np.where(want > .16 * db(-32), np.clip(want / (lev + 1e-6), .25, 4), 0)
    ratio = signal.sosfiltfilt(signal.butter(1, 4, fs=SR, output='sos'), np.maximum(ratio, 0)); base = np.median(ratio[want > .16 * db(-10)]); y = y * np.where(ratio > 0, (np.maximum(ratio, .25 * base) / base) ** .6, 1) * base
    y *= ss(-60, -38, up(lvl)) + 0; S = notes(); ends = [max(s['end'] for s in S if s['p'] == p) for p in range(5)]
    for p in range(5):                                                                     # she breathes in before each phrase
        st = REC + 4 * p + LATE[p]; room_ = .62 if p == 0 else max(.24, min(.44, st - ends[p - 1] - .09)); d = room_ * r.uniform(.93, 1.0); b = inhale(r, d, .0125 * (1.25 if p in (0, 2) else .9)); i = int((st - .055 - d - T0) * SR); BREATH[p] = i
        if i + len(b) <= n: y[i:i + len(b)] += b
    return y

BREATH = {}                             # sample where the breath before each phrase begins

def take():
    """The heard version, dry: whole phrases, each with its own breath, joined where she is about to breathe in."""
    y = dry(); last = TAKES[-1]; out = np.zeros(int((last['at'] - IN + 6.6) * SR)); f = int(.012 * SR)
    for p in TAKES:
        k = p['take']; a = 0 if k == 0 else BREATH[k] - f; b = BREATH.get(k + 1, len(y)); x = y[a:b].copy(); j = int(round((p['at'] - IN - (REC + 4 * k - T0)) * SR)) + a
        if k: x[:f] *= np.linspace(0, 1, f)
        if k + 1 in BREATH: x[-f:] *= np.linspace(1, 0, f)
        n = min(len(x), len(out) - j); out[j:j + n] += x[:n]
    return out

LEAD = 1.2                              # the finale starts this long before its first note, with a breath
def finale():
    """The last three chords and home, hummed by five of her."""
    global SONG, LEN, rng; keep = SONG, LEN, rng; LEN = 6.4; out = np.zeros((int(5.4 * SR), 2)); w = room(33, rt=1.5, bright=.5, pre=.018, size=1.2)
    parts = [((65, 67, 69, 70), .15, .95), ((62, 63, 63, 65), -.35, 1.0), ((58, 58, 57, 58), .42, .95), ((53, 55, 53, 53), -.6, .8), ((74, 75, 77, 82), .0, .34)]
    for k, (ns, side, g) in enumerate(parts):
        SONG = [[(ns[0], 1.0, 'h', .6), (ns[1], 1.0, 's', .6), (ns[2], 1.0, 's', .65), (ns[3], 1.02, 's', .7)]] + keep[0][1:]; rng = lambda s, k=k: keep[2](s + 1000 * (k + 1)); BREATH.clear()
        y = dry()[:len(out)] ; a = (side + 1) * np.pi / 4; out += np.stack([y * np.cos(a), y * np.sin(a)], 1) * g
    SONG, LEN, rng = keep; BREATH.clear(); u = np.arange(len(out)) / SR; out *= (1 - ss(5.05, 5.35, u))[:, None]; return out + .35 * wet(out, w)

def render():
    """Stereo hum in its room. Starts at IN."""
    y = take(); y = np.concatenate([y, np.zeros(SR)]); w = wet(y, room(31, rt=.85, bright=.4, pre=.012, size=.9)); w = signal.sosfilt(signal.butter(1, 180, 'high', fs=SR, output='sos'), w, axis=0)
    return np.stack([y, y], 1) + .20 * w

if __name__ == '__main__':
    import sys, time; from common import save, ROOT; t = time.time(); y = render(); print(f'{time.time() - t:.1f} s, peak {np.abs(y).max():.3f}'); save(ROOT / (sys.argv[1] if len(sys.argv) > 1 else 'audio/hum_draft.wav'), y / np.abs(y).max() * .7)
