"""The music. B flat, 60 bpm, a rocking 2:1 lilt. Each memory's instrument carries a scrap of her lullaby;
the chord that is cut off when the last file goes only resolves when she lands on her last note."""
import numpy as np
import hum
from common import DUR, EV, FILES, N, PHRASE, SR, TL, bus, db, filt, put, rng, room, save, smooth_noise, ss, wet, ROOT
from instruments import bass, bell, brush, crumble, flutter, guitar, gust, key, pad, piano, pixels, scratch, snap, sweep, thump, tick

T = np.arange(N) / SR
START, STOP, HUM, HOME = 8.0, FILES['pad']['removed'], TL['hum']['start'], TL['hum']['end']      # HOME: the chord she lands on
# Two seconds each. (bass note, guitar voicing, pad notes)
CH = {'Bb': (34, [46, 53, 58, 62, 65], [46, 53, 58, 62]), 'F/A': (33, [45, 53, 57, 60, 65], [45, 53, 57, 60]), 'Gm': (31, [43, 50, 58, 62, 67], [43, 50, 58, 62]), 'Eb': (39, [51, 55, 58, 62, 67], [51, 55, 58, 65]),
      'Eb/G': (31, [43, 51, 58, 63, 67], [43, 51, 58, 63]), 'Bb/D': (38, [50, 53, 58, 62, 65], [50, 53, 58, 65]), 'Cm7': (36, [48, 55, 58, 63, 67], [48, 55, 58, 63]), 'F': (29, [41, 53, 57, 60, 65], [41, 53, 57, 60])}
LOOP = ['Bb', 'F/A', 'Gm', 'Eb', 'Eb/G', 'Bb/D', 'Cm7', 'Gm', 'Eb', 'F']
LAST = {42.0: 'Eb', 44.0: 'F'}                                               # the loop breaks off on its open chord
def chords(a, b): return [(t, LAST.get(t, LOOP[int((t - START) // 2) % 10])) for t in np.arange(START + 2 * ((a - START) // 2), b, 2.0)]
def chord_at(t): return LAST.get(START + 2 * ((t - START) // 2), LOOP[int((t - START) // 2) % 10])
TUNE = [[(n, d) for n, d, _, _ in ph] for ph in hum.SONG]                # her melody, as (note, beats)
L3 = 1 / 3
low = lambda n: n + 12 if n < 31 else n
near = lambda t, lo, hi, s=1.0: ss(lo - s, lo + s, t) * (1 - ss(hi - s, hi + s, t))      # 1 while a memory is in front
# What her accompaniment plays: two chords for every phrase that is heard.
UNDER = [(p['at'] + 2 * j, LOOP[2 * p['take'] + j]) for p in hum.TAKES for j in (0, 1)]

def tune(phrase, t0, limit=99):
    t = t0
    for n, d in TUNE[phrase]:
        if t < limit: yield n, t, d
        t += d

def st_guitar():
    r = rng(101); b = bus(); f = FILES['guitar']
    for n, t in ((58, 2.4), (65, 4.0), (62, 5.0), (58, 5.67), (60, 6.0), (53, 7.0)): put(b, t, guitar(n, .30 if t > 3 else .36, r), .8, -.12)
    for t0, c in chords(START, f['removed']):
        v = CH[c][1]
        for k, i in enumerate((0, 2, 3, 4, 3, 2)): t = t0 + k * L3 + r.normal(0, .007); put(b, t, guitar(v[i], .34 + .12 * (k == 0) + r.uniform(-.05, .05), r, 2.6), .72, -.22 + .06 * i)
    for k in range(9): t = EV['guitar']['gust'] + .25 + k * .055; put(b, t, guitar([46, 53, 58, 62, 65, 70, 74, 77, 82][k], .30 + .03 * k, r, 2.4), .62, -.5 + .12 * k)      # the gust runs across the strings
    for p, at in ((0, 8.0), (1, 12.0), (2, 16.0)):
        for n, t, d in tune(p, at): put(b, t + r.normal(0, .010), guitar(n + 12, .74 + r.uniform(-.07, .05), r, 3.2), .95, .05)
    b = crumble(b, 0, f['break'], f['removed'], r); r = rng(102)
    for q, (t0, c) in enumerate(UNDER):                                      # with her: open, sparse, never on top of the melody
        v = CH[c][1]; pat = ((0, 0), (2 * L3 + .02, 2), (1.0, 3), (1 + 2 * L3, 2)) if q > 1 else ((0, 0), (1.0, 2), (1 + 2 * L3, 3))
        for dt, k in pat: put(b, t0 + dt + r.normal(0, .012), guitar(v[k], .40 + r.uniform(-.05, .05), r, 3.0), .80, -.25 + .08 * k)
    for dt, n, v in ((0, 46, .40), (.05, 53, .38), (.10, 58, .38), (.16, 62, .38), (1.0, 65, .30), (1 + 2 * L3, 62, .26), (2.0, 58, .30), (2 + 2 * L3, 53, .22), (3.0, 46, .24)): put(b, HOME + dt, guitar(n, v, r, 3.4), .85, -.15)
    return b

def st_percussion():
    r = rng(201); b = bus(); f = FILES['percussion']; e = EV['percussion']; a = f['in']; front = lambda t: .50 + .50 * near(t, a, f['removed'])
    put(b, 2.3, tick(r, 1500, 7), .5, .3)
    for s in range(int(START), int(f['removed']) + 1):
        for off, kind in ((0, 'kick' if s % 2 == 0 else 'brush'), (2 * L3, 'shake'), (0, 'shake'), (L3, 'soft')):
            t = s + off + r.normal(0, .006); g = float(front(t)) * r.uniform(.85, 1.1)
            if t >= f['removed'] or (s == e['letGo'] and kind != 'shake'): continue        # he lets go: the floor drops out for one beat
            if kind == 'kick': put(b, t, np.tanh(1.6 * thump(r, 92, 58, .30, .7)) / 1.6, .62 * g, 0)
            elif kind == 'brush': put(b, t - .02, brush(r, .24, 900, 6000, .25), .75 * g, .18); put(b, t, thump(r, 170, 130, .10, 1.2), .20 * g, .1)
            elif kind == 'shake': put(b, t - .015, brush(r, .11, 3800, 9500, .45), .42 * g, -.38)
            else: put(b, t - .01, brush(r, .08, 4200, 9500, .5), .20 * g * (s >= a), -.38)
    for s in range(int(a), 25):                                              # a street full of small wooden things
        for off, fr in (((0, 620), (2 * L3, 830), (1 + L3, 740), (1 + 2 * L3, 620)) if s % 2 else ()): put(b, s + off + r.normal(0, .008), tick(r, fr, 14, .09), .85 * r.uniform(.6, 1), .42)
    for t in np.arange(e['wobble'] - .45, e['letGo'] - .1, .083): put(b, t + r.normal(0, .012), tick(r, r.choice([1250, 1500, 1900]), 9, .05), .55 * r.uniform(.4, 1) * np.sin(np.pi * (t - e['wobble'] + .45) / 1.36) ** .5, r.uniform(-.2, .2))       # the wobble rattles
    t = e['letGo']                                                           # the free wheel ticks away down the street
    while t < f['removed']: u = (t - e['letGo']) / (f['removed'] - e['letGo']); put(b, t, tick(r, 3300, 5, .02), .30 * (1 - .75 * u) * r.uniform(.7, 1), .1 + .7 * u); t += .072 + .008 * np.sin(t * 2.5)
    b = crumble(b, 0, f['break'], f['removed'], r); r = rng(202)
    for s in range(int(PHRASE['percussion']), int(HOME) + 3):
        g = float(ss(PHRASE['percussion'] - .5, PHRASE['percussion'] + 2, s) * .9) * (1 - .35 * (s - HOME) / 2 if s > HOME else 1)
        if s % 2 == 0: put(b, s, thump(r, 84, 54, .30, .35), .60 * g)
        else: put(b, s - .02, brush(r, .26, 900, 5200, .3), .42 * g, .18)
        put(b, s + 2 * L3 - .015 + r.normal(0, .006), brush(r, .11, 3800, 9000, .45), .24 * g, -.38)
    return b

def st_bass():
    r = rng(301); b = bus(); f = FILES['bass']; e = EV['bass']; put(b, 2.25, bass(34, .5, r), .7)
    for t0, c in chords(START, f['in'] - .5):
        root = low(CH[c][0]); put(b, t0 + .01, bass(root, .52, r, 1.9), .8)
        if r.random() < .6 and t0 < 26: put(b, t0 + 1 + 2 * L3, bass(root + 7 if root < 36 else root - 5, .32, r, .5), .7)
    def walk(a, z):                                                          # dad's dance: a walk that trips over its own feet
        for s in np.arange(a, z):
            root = low(CH[chord_at(s)][0]); nxt = low(CH[chord_at(s + 1)][0]); odd = s % 2
            for dt, n, v, sl in ((0, (root + 7 if root < 37 else root - 5) if odd else root, .92, 0), (2 * L3, nxt + (1 if r.random() < .5 else -1) if odd else root + 12, .62, 2 if r.random() < .5 else 0)):
                if s + dt < f['removed']: put(b, s + dt + r.normal(.012, .010), bass(n, v * r.uniform(.92, 1.05), r, .95 if dt else 1.2, sl), 1.0, .04)
    walk(27.0, 28.0); put(b, 28.0, bass(34, .95, r, 1.1), 1.0, .04); put(b, 28 + L3, bass(38, .6, r, .6), 1.0, .04); put(b, 28 + 2 * L3, bass(41, .7, r, .5), 1.0, .04)
    a, z = e['spin']; run = [34, 38, 41, 43, 46, 48, 50, 53]                 # he spins: the bass climbs in circles
    for k, n in enumerate(run): put(b, a + .2 + (z - a - .2) * (k / len(run)) ** 1.08, bass(n, .62 + .04 * k, r, .42), 1.0, -.35 + .1 * k)
    put(b, z + .05, bass(41, .95, r, 1.0, -14, .26), 1.05, .1)                 # he loses his balance: one long slide down, then nothing
    put(b, e['caught'], bass(34, .98, r, .5), 1.1, .04); put(b, e['caught'] + .30, bass(33, .7, r, .4), 1.0, .04)
    walk(32.0, 34.0)
    b = crumble(b, 0, f['break'], f['removed'], r); r = rng(302)
    for q, (t, c) in enumerate(x for x in UNDER if x[0] >= PHRASE['bass']):
        root = low(CH[c][0]); put(b, t + .015, bass(root, .55, r, 2.0), .85)
        if q % 2: put(b, t + 1 + 2 * L3, bass(root + 7 if root < 36 else root - 5, .30, r, .6), .7)
    put(b, HOME, bass(34, .55, r, 2.4), .9); put(b, HOME + 2, bass(34, .40, r, 2.6), .8); return b

def st_bells():
    r = rng(401); b = bus(); f = FILES['bells']; put(b, 2.45, bell(77, .45, r), .8, .25)
    for t0, c in chords(START, f['in']): put(b, t0 + (1 if int(t0) % 4 == 0 else 1 + L3) + r.normal(0, .01), bell(CH[c][1][3 + int(r.integers(0, 2))] + 12, .26, r), .8, .35)
    B = TL['birds']; first = B['first']
    for p, at, end in ((0, f['in'], first), (4, 38.0, 41.0)):               # her laugh: the tune skipping, with little echoes
        for n, t, d in tune(p, at, end): put(b, t + r.normal(0, .008), bell(n + 24, .62, r), .85, .12); (put(b, t + 2 * L3, bell(n + 24, .20, r, 2.0), .8, -.45) if d > .9 else None)
    for t0 in (35.33, 36.0):                                                 # ha ha ha ha
        for k, n in enumerate((89, 86, 82, 79)): put(b, t0 + .15 * k * (1 + .06 * k), bell(n, .36 - .05 * k, r, 1.6), .8, .3 - .1 * k)
    scale = [58, 62, 65, 67, 70, 72, 74, 77, 79, 82, 84, 86, 89, 91, 94, 96, 98, 101, 103, 106]
    for i in range(B['count']): put(b, first + i * B['gap'], bell(scale[i], .40 - .009 * i, r, 1.9), .85, (.15 + .8 * i / B['count']) * (1 if i % 2 else -1))      # the burst: one note for every bird
    for k, (t, n) in enumerate(((38.33, 94), (38.67, 98), (39.4, 91), (39.9, 96), (40.3, 101))): put(b, t, bell(n, .2, r, 1.6), .8, (-1) ** k * .6)
    b = crumble(b, 0, f['break'], f['removed'], r); r = rng(402); p = PHRASE['bells']
    for t, n, v in ((p + .05, 87, .30), (p + 1 + L3, 82, .26), (p + 2.7, 81, .20), (p + 3.4, 82, .30), (HOME + .04, 86, .34), (HOME + 1, 79, .26), (HOME + 1 + L3, 82, .28), (HOME + 2, 89, .24), (HOME + 3, 94, .14)): put(b, t, bell(n, v, r, 3.6), .85, .3 if n % 2 else -.25)
    return b

def st_pad():
    r = rng(501); b = bus(); f = FILES['pad']; put(b, 2.35, pad([58, 65], 1.2, r, 700, .5, 1.5), .5); put(b, 4.0, pad([46, 53, 60], 2.7, r, 600, 1.6, 1.4), .55)
    for t0, c in chords(START, STOP): fr = float(near(t0 + 1, f['in'], 60, .8)); put(b, t0 - .25, pad(CH[c][2] + ([CH[c][2][1] + 24, CH[c][2][2] + 12] if fr > .5 else []), 2.05, r, 620 + 900 * fr, .55, .9), .62 + .62 * fr)
    b *= (1 + .55 * ss(43.6, STOP, T))[:, None]; b[int(STOP * SR):] = 0; b = crumble(b, 0, f['break'], STOP, r); r = rng(502)
    put(b, HOME - .45, pad(CH['Bb'][2] + [70, 74], 3.0, r, 1100, 1.0, 1.9), .95); return b

def st_piano():
    b = bus(); put(b, TL['pianoNote'], piano(62, rng(601), 3.0), .8)         # the first note of her lullaby, alone
    put(b, TL['lastNote'], piano(58, rng(602), 3.9), .30); return b          # and the note it was looking for: home

def st_keys():
    r = rng(701); b = bus()
    for l in TL['lines']:
        prev = 0
        for t, n in l.get('keys', []): ch = l['text'][n - 1]; tab = n - prev > 1; put(b, t - .010, key(r, 'space' if ch == ' ' or tab else 'key'), r.uniform(.75, 1.0) * (1.1 if tab else 1), r.uniform(-.10, .14)); prev = n
        if 'enter' in l: put(b, l['enter'] - .010, key(r, 'enter'), 1.25, .16)
    return b

def st_heart():
    r = rng(801); b = bus(); s0, s1 = TL['silence']; steps = [(0, .95), (7, .62), (8, .30), (18, .36), (27, .42), (35, .50), (42, .74), (46, .80)]
    for s in range(0, DUR):
        g = [v for a, v in steps if s >= a][-1] if s < 47 else .8 * (1 - ss(46.5, 49, s)) if s < s0 else 0 if s < s1 else .85 if s < HUM else .34 if s < 78 else .34 + .66 * float(ss(78, 82, s))
        if g > .02 and s <= TL['cutToBlack']: put(b, s, thump(r, 72, 46, .34, .10), g); put(b, s + .30, thump(r, 60, 41, .28, .06), g * .55 * (s < TL['cutToBlack']))
    return b

def st_tension():
    """What gathers under the deletions: a low F that never resolves, one more voice for every file, and a pulse that hurries."""
    r = rng(1101); b = bus(); fs = list(FILES.values()); voices = [([29, 41], 300, .55), ([48], 420, .42), ([53, 54], 460, .34), ([60, 66], 620, .26), ([65, 72, 78], 900, .24)]
    for f, (ns, dark, g) in zip(fs, voices): t0 = f['break'] - .2; put(b, t0, pad(ns, STOP - t0 + .2, r, dark, min(2.6, (STOP - t0) * .9), .05), g)
    b *= (.55 + .45 * ss(14, 34, T) + .75 * ss(38, STOP, T) ** 2)[:, None]
    t = 18.0
    while t < STOP - .05:
        step = 1.0 if t < 26.9 else L3 * (2 if round((t % 1) * 3) % 3 == 0 else 1) if t < 34.9 else L3 if t < 41.9 else max(.105, L3 * (1 - .72 * (t - 42) / 4)); put(b, t, thump(r, 96, 82, .20, .22), .13 + .42 * ((t - 18) / 28) ** 1.6 * r.uniform(.85, 1.1), .12 * np.sin(t * 2)); t += step
    i = int(STOP * SR); k = int(.03 * SR); b[i - k:i] *= np.linspace(1, 0, k)[:, None]; b[i:] = 0; return b

def st_life():
    """The one thing that happens in each memory, as a sound."""
    r = rng(1201); b = bus(); g = EV['guitar']; put(b, g['gust'] - .5, gust(r, 2.6, .36), .95); put(b, g['run'][0] + 1.0, gust(r, 3.2, .75, 300, 1900), .70); put(b, FILES['guitar']['break'] - .02, snap(r), 1.0, .25); put(b, FILES['guitar']['break'] + .05, gust(r, 2.3, .3, 340, 2400), .8)
    for k in range(9): put(b, g['run'][0] + .25 + k * .36, brush(r, .13, 700, 3800, .3), .30, -.3 + .07 * k)                      # small feet in long grass
    e = EV['percussion']; n = int(2.6 * SR); put(b, e['letGo'] + .1, sweep(filt(r.standard_normal(n), 'band', [500, 2100], 1) * ss(0, .3, np.arange(n) / n) * (1 - ss(.3, 1, np.arange(n) / n)), np.linspace(.0, .9, n)), .34)
    e = EV['bass']; a, z = e['spin']; m = int((z - a + .3) * SR); u = np.arange(m) / m; put(b, a, sweep(filt(r.standard_normal(m), 'band', [380, 1500], 1) * np.sin(np.pi * u) ** 1.2 * (.4 + .6 * np.sin(2 * np.pi * u * 2) ** 2), .8 * np.sin(2 * np.pi * u * 2)), .42)
    for dt, v in ((.10, .5), (.24, .65), (.42, .8)): put(b, z + dt, thump(r, 150, 95, .12, 1.1), v, .15)                       # stumbling steps
    put(b, e['caught'], thump(r, 120, 70, .24, 1.2), 1.0, .2)
    t0 = EV['bells']['burst']
    for k in range(15): d = r.uniform(.7, 1.1); s = r.choice([-1, 1]); q = int(d * SR); put(b, t0 + .05 + .11 * k + r.uniform(-.04, .04), sweep(flutter(r, d, r.uniform(9, 13), .62), s * np.linspace(.05, 1.0, q)), 1.0 * r.uniform(.6, 1.1))
    put(b, t0 + .2, gust(r, 1.9, .5, 420, 2600), .75)
    for k, (a, z) in enumerate(EV['pad']['tries']):
        m = 7 if k == 0 else 5
        for j in range(m): put(b, a + (z - a) * .62 * (j + r.uniform(0, .3)) / m, scratch(r, (z - a) * .75 / m, r.uniform(2300, 3600)), (.55 + .09 * k) * r.uniform(.6, 1), -.45 + .9 * j / m)
    return b

def st_pixels():
    b = bus(); low_ = {'guitar': 0, 'percussion': 1, 'bass': 0, 'bells': 1, 'pad': 0}; scale = {'guitar': [58, 60, 62, 65, 67], 'percussion': [57, 59, 62, 64, 68], 'bass': [46, 50, 53, 55, 58], 'bells': [65, 67, 70, 72, 74], 'pad': [58, 62, 65, 69, 70]}
    for k, (s, f) in enumerate(FILES.items()): put(b, f['break'], pixels(rng(900 + k), f['removed'] + .55 - f['break'], scale[s], 460 if s != 'pad' else 360, low_[s], f['way']), .85 + .09 * k)
    return b

def st_hum():
    b = bus(); put(b, hum.IN, hum.render()); return b

def st_air():
    """A room that is barely there: the sound of someone being home."""
    r = rng(1001); x = filt(filt(r.standard_normal((N, 2)), 'low', 520, 1), 'high', 60, 1); return x / x.std() * (1 + .2 * smooth_noise(r, N, SR, .3))[:, None]

STEMS = dict(guitar=st_guitar, percussion=st_percussion, bass=st_bass, bells=st_bells, pad=st_pad, piano=st_piano, keys=st_keys, heart=st_heart, tension=st_tension, life=st_life, pixels=st_pixels, hum=st_hum, air=st_air)
