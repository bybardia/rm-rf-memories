"""The music. B flat, 60 bpm, a rocking 2:1 lilt. One stream that never stops, from the first cursor to the last cut.
Every memory brings an instrument, and nothing that has joined ever leaves: the files go, their music stays.
Everything that happens on screen happens on a note (all times come from timeline.json), and it all climbs to the last word."""
import numpy as np
import hum
from common import DUR, EV, FILES, N, PHRASE, SR, TL, bus, db, filt, put, rng, smooth_noise, ss
from instruments import bass, bell, boom, brush, crash, flutter, guitar, gust, key, pad, piano, pixels, pluck, riser, scratch, snap, sweep, thump, tick

T = np.arange(N) / SR; L3 = 1 / 3; S6 = 1 / 6
LINE = {l['row']: l for l in TL['lines']}; DENIED = LINE[13]['at']; HUM, HOME = TL['hum']['start'], TL['hum']['end']; ENTER, ANSWER, CUT = LINE[18]['enter'], LINE[19]['at'], TL['cutToBlack']; PUSH, WORDS = TL['push'], TL['words']
IN = {k: f['in'] for k, f in FILES.items()}; GONE = {k: f['removed'] for k, f in FILES.items()}; BREAK = {k: f['break'] for k, f in FILES.items()}
# (bass note, guitar voicing, pad notes)
CH = {'Bb': (34, [46, 53, 58, 62, 65], [46, 53, 58, 62]), 'F/A': (33, [45, 53, 57, 60, 65], [45, 53, 57, 60]), 'Gm': (31, [43, 50, 58, 62, 67], [43, 50, 58, 62]), 'Eb': (39, [51, 55, 58, 62, 67], [51, 55, 58, 65]),
      'Eb/G': (31, [43, 51, 58, 63, 67], [43, 51, 58, 63]), 'Bb/D': (38, [50, 53, 58, 62, 65], [50, 53, 58, 65]), 'Cm7': (36, [48, 55, 58, 63, 67], [48, 55, 58, 63]), 'F': (29, [41, 53, 57, 60, 65], [41, 53, 57, 60]),
      'EbM': (39, [51, 55, 58, 63, 67], [51, 55, 58, 63]), 'F7': (29, [41, 53, 57, 63, 65], [41, 53, 57, 63])}
LOOP = ['Bb', 'F/A', 'Gm', 'Eb', 'Eb/G', 'Bb/D', 'Cm7', 'Gm', 'Eb', 'F']          # one round of her song: five phrases, two chords each
SONG = [(0, 'Bb'), (2, 'F/A'), (4, 'Gm'), (6, 'Eb'), (7, 'F')] + [(8 + 2 * i, LOOP[i % 10]) for i in range(20)]            # 8-47: twice round
SONG += [(DENIED, 'Gm'), (WORDS[0], 'Eb'), (WORDS[1], 'Cm7'), (WORDS[2], 'Bb/D'), (54, 'Cm7'), (56, 'Eb/G'), (57, 'Eb'), (58, 'F')]                             # the door that does not open: F should go home, and goes to G minor
SONG += [(p['at'] + 2 * j, LOOP[2 * p['take'] + j]) for p in hum.TAKES for j in (0, 1)]                                      # with her
SONG += [(HOME, 'Bb'), (78, 'F/A'), (80, 'Gm'), (81, 'EbM'), (82, 'F'), (ENTER, 'F7'), (ANSWER, 'Bb'), (85, 'EbM'), (86, 'F7'), (CUT, 'Bb')]           # the climb, and home
SPAN = [(t, (SONG[i + 1][0] if i + 1 < len(SONG) else DUR) - t, c) for i, (t, c) in enumerate(SONG)]
def chord_at(t): return [c for a, _, c in SPAN if t >= a - 1e-6][-1]
def tones(t, lo, hi): p = {n % 12 for n in CH[chord_at(t)][1]}; return [n for n in range(lo, hi + 1) if n % 12 in p]
TUNE = [[(n, d) for n, d, _, _ in ph] for ph in hum.SONG]                # her melody, as (note, beats)
low = lambda n: n + 12 if n < 31 else n
def curve(pts, t): return float(np.interp(t, [a for a, _ in pts], [b for _, b in pts]))
def tune(phrase, t0, a=0, z=99):
    t = t0
    for n, d in TUNE[phrase]:
        if a <= t + .01 < z: yield n, t, d
        t += d
# The last three beats: everybody plays this. (note, when)
PEAK = [(74, ANSWER), (77, ANSWER + 2 * L3), (79, 85), (82, 85 + 2 * L3), (81, 86), (84, 86 + 2 * L3), (86, CUT)]
FELT = {}
def felt(n, dur=2.0):                                                      # the same hammer gives the same note
    if (n, dur) not in FELT: FELT[n, dur] = piano(n, rng(600 + n), dur)
    return FELT[n, dur]

def st_stream():
    """The thread through the whole film: a felt piano that never stops, three notes to a beat, later six."""
    r = rng(1); b = bus(); order = [0, 2, 1, 3, 2, 4]
    loud = [(0, .55), (2, .72), (3.4, .72), (4, .56), (7, .70), (8, .46), (18, .44), (27, .40), (35, .42), (42, .55), (46, .75), (DENIED, .80), (50, .72), (53, .66), (57, .70), (59.9, .95), (60, .42), (68, .40), (76, .62), (82, .95), (ANSWER, 1.0), (CUT, 1.0)]
    half = [(0, 0), (2, 0), (2.1, .85), (2.6, .85), (2.61, 0), (6, 0), (7, .75), (7.99, .85), (8, 0), (17, 0), (18, .30), (34, .35), (42, .75), (47, .8), (47.01, 0), (55, 0), (57, .4), (59.9, .95), (60, 0), (67, .1), (72, .55), (76, .7), (82, 1), (CUT, 1)]       # how much of the six is played
    for k in range(int(CUT * 6)):
        t = k * S6; c = tones(t, 58, 79 if t < 76 else 86); i = order[k % 6] + (1 if (k // 6) % 2 else 0); v = curve(loud, t) * (1.0 if k % 6 == 0 else .82 if k % 6 == 4 else .66)
        if k % 2: v *= curve(half, t)
        if DENIED <= t < 54 and k % 6: v *= .42                              # here the beats belong to the picture
        if v < .03: continue
        put(b, t + (r.normal(0, .003) if t < 76 else 0), felt(c[min(i, len(c) - 1)], 1.8), v * r.uniform(.92, 1.06), -.18 + .07 * (i - 2))
        if t >= 82 and k % 2 == 0: put(b, t, felt(c[min(i, len(c) - 1)] + 12, 1.4), v * .6, .25)
    for t, d, c in SPAN:                                                     # a soft left hand under every change
        for n in (low(CH[c][0]) + 12, CH[c][1][1]): put(b, t, felt(n, 3.0), curve(loud, t) * .62, -.25)
    # the melody where nobody else has it
    for p, at, a, z, up, v in ((2, 16, 18, 99, 12, .75), (3, 20, 0, 99, 12, .78), (4, 24, 0, 27, 12, .80), (3, 40, 42, 99, 12, .95), (4, 44, 0, DENIED, 12, 1.05), (0, HOME, 0, 99, 12, 1.0), (0, HOME, 0, 99, 24, .6), (1, 80, 0, 82, 12, 1.15), (1, 80, 0, 82, 24, .8)):
        for n, t, d in tune(p, at, a, z): put(b, t, felt(n + up, 2.6), v, .06)
    for t, n, v in ((PUSH[0], 55, 1.0), (PUSH[1], 58, 1.05), (WORDS[0], 63, 1.15), (WORDS[1], 67, 1.2), (WORDS[2], 70, 1.35)): put(b, t, felt(n, 3.0), v, -.06)       # an octave below, so the three words weigh something
    for t, n, v in ((DENIED, 74, 1.25), (PUSH[0], 67, 1.0), (PUSH[1], 70, 1.05), (WORDS[0], 75, 1.2), (WORDS[1], 79, 1.25), (WORDS[2], 82, 1.4), (53, 77, .9), (TL['newPrompt'][1], 74, .85), (56, 79, .8), (57, 75, .85), (58, 77, .95), (59, 81, 1.05), (59 + 2 * L3, 84, 1.05)): put(b, t, felt(n, 3.0), v, .06)       # the denied door: one note for each thing that happens, always higher
    for n, t in PEAK:
        for o, v in ((0, 1.25), (12, .7), (-12, .9)): put(b, t, felt(n + o, 2.6), v, .06)
    for t in (ANSWER, 85, 86, CUT):
        for n in [low(CH[chord_at(t)][0])] + CH[chord_at(t)][1]: put(b, t, felt(n, 3.0), .8, -.1)
    return b

def st_touch():
    """A wooden note for everything a finger, a foot or a pen does."""
    r = rng(2); b = bus()
    def walk(ts, lo, hi, v, up=True, k0=0):                                   # quick notes are short, so every one of them is heard on its own
        for k, t in enumerate(ts): c = tones(t, lo, hi); m = len(c); j = (k0 + k) % (2 * m - 2); j = j if j < m else 2 * m - 2 - j; put(b, t, pluck(c[j if up else m - 1 - j], v * (1.12 if abs(t - round(t)) < .01 else r.uniform(.9, 1)), r, 1.1, .32 if len(ts) > 1 and min(abs(t - u) for u in ts if u != t) < .3 else 1), 1, -.25 + .5 * k / max(1, len(ts) - 1))
    keys = lambda row: [k[0] for k in LINE[row]['keys']]
    walk(keys(0), 65, 82, .62); walk(keys(7), 62, 82, .72, False); walk(keys(14), 60, 79, .74); walk(keys(16), 60, 84, .74, True, 2)
    for t, n in zip(keys(18), (77, 79, 81, 82, 84, 86)): put(b, t, pluck(n, 1.0, r, 1.1, .4), 1, 0); put(b, t, pluck(n - 12, .8, r, 1.1, .4), 1, 0)             # the last six keys climb to the top
    for row in (0, 7, 14, 16, 18):
        t = LINE[row]['enter']; [put(b, t, pluck(n, .85, r, 1.6), 1, p) for n, p in zip(tones(t, 53, 70)[:4], (-.3, -.1, .1, .3))]
    for row in (7, 14, 16, 18): t = LINE[row]['at']; put(b, t, pluck(tones(t, 70, 84)[0], .42, r), 1, -.4)                                 # a new prompt
    e = EV['guitar']; walk(e['steps'], 58, 77, .85)                            # the child runs
    for t in np.arange(IN['percussion'], EV['percussion']['stop'] + .01, 1.0): put(b, t, pluck(tones(t, 58, 70)[int(t) % 2], .5, r), 1, .1)       # the pedals
    e = EV['percussion']; walk([e['wobble'] + k * S6 for k in range(6)], 65, 84, .5); [put(b, t, pluck(n, .8, r, 1.6), 1, .2) for t, n in ((e['letGo'], 74), (e['stop'], 70), (e['arm'][1], 82))]
    e = EV['bass']; walk([e['wind'], *e['steps'], e['caught'], e['settle']], 58, 82, .8)
    for i, t in enumerate(EV['bells']['ha']): put(b, t, pluck((79, 75, 70, 67)[i % 4], .85 - .05 * (i % 4), r, 1.1, .3), 1, .3 - .1 * (i % 4))         # ha ha ha ha
    for k, ts in enumerate(EV['pad']['tries']): walk(ts, 65 + k, 89, .68 + .06 * k, True, k)                                                  # every letter of the pen
    for t, v in ((PUSH[0], .85), (PUSH[1], .9), (WORDS[0], 1.0), (WORDS[1], 1.05), (WORDS[2], 1.15), (TL['fadeOld'][0], .6), (TL['newPrompt'][1], .7), (TL['iGlow'][0], .9), (TL['iGlow'][1], .9)): [put(b, t + .0 * j, pluck(n, v * .7, r, 1.8), 1, .2 * j) for j, n in enumerate(tones(t, 70, 84)[:2])]
    return b

def st_guitar():
    """Joins with the summer, and stays."""
    r = rng(101); b = bus(); put(b, LINE[6]['at'], guitar(65, .5, r), .9, -.1); f = FILES['guitar']; e = EV['guitar']
    amt = [(8, 1), (17.9, 1), (18.5, .62), (42, .55), (46.9, .62), (47.1, .30), (56, .34), (60, .55), (72, .62), (76, .9), (82, 1.1), (CUT, 1.2)]
    for t0, d, c in SPAN:
        if t0 < 8 or t0 >= CUT: continue
        v = CH[c][1]; pat = (0, 2, 3, 4, 3, 2) if not HUM <= t0 < HOME else (0, None, 2, 3, None, 4)
        for k in range(int(round(d * 3))):
            i = pat[k % 6]; t = t0 + k * L3
            if i is None or (DENIED <= t < 53 and k % 3): continue               # one string to a beat while the door stays shut
            put(b, t + r.normal(0, .004), guitar(v[i], .36 + .14 * (k % 3 == 0) + r.uniform(-.04, .04), r, 2.4), .74 * curve(amt, t), -.22 + .06 * i)
    for k in range(10): put(b, e['gust'] + k * S6 / 2, guitar([46, 53, 58, 60, 65, 69, 72, 77, 81, 84][k], .36 + .03 * k, r, 2.4), .72, -.5 + .11 * k)       # the gust runs across the strings
    for p, at, a, z, g, up in ((0, 8, 0, 99, 1, 12), (1, 12, 0, 99, 1, 12), (2, 16, 0, 18, 1, 12), (0, 28, 0, 99, .5, 12), (1, 32, 0, 34, .5, 12), (0, HOME, 0, 99, 1.1, 12), (1, 80, 0, 82, 1.2, 12)):
        for n, t, d in tune(p, at, a, z): put(b, t + r.normal(0, .005), guitar(n + up, .76 + r.uniform(-.06, .05), r, 3.2), .95 * g, .05)
    for k in range(8): put(b, f['break'] + k * S6, guitar(tones(f['break'], 55, 89)[-1 - k], .72, r, 1.2), (1.15 if k == 0 else .85) * (1 - .07 * k), -.4 + .12 * k)                 # the string is gone: it tumbles away to the right
    for t in np.arange(82, CUT - .01, L3):                                   # the climb is strummed
        v = CH[chord_at(t)][1]; acc = abs(t - round(t)) < .01; [put(b, t + .011 * j, guitar(n + (12 if t >= ANSWER else 0), .55 + .25 * acc, r, 1.6), (.62 if acc else .38), -.3 + .15 * j) for j, n in enumerate(v)]
    for n, t in PEAK: put(b, t, guitar(n, .95, r, 3.0), 1.2, .05)
    [put(b, CUT + .014 * j, guitar(n, .95, r, 3.0), 1.0, -.3 + .1 * j) for j, n in enumerate((34, 41, 46, 53, 58, 62, 65, 70))]
    return b

def st_percussion():
    """Joins with the bike, and stays. Small drums, a brush and a shaker, and wood in the street."""
    r = rng(201); b = bus(); put(b, LINE[2]['at'], tick(r, 1500, 7), 1.2, .3); f = FILES['percussion']; e = EV['percussion']
    amt = [(8, .28), (17, .34), (18, 1), (26, .95), (45.9, 1), (46, .8), (46.99, .8), (47, .30), (55, .38), (59.9, .75), (60, .42), (64, .75), (76, .95), (82, 1.05), (84, 1.2), (CUT, 1.2)]
    for s in range(8, int(CUT)):
        for off, kind in ((0, 'kick' if s % 2 == 0 else 'brush'), (2 * L3, 'shake'), (0, 'shake'), (L3, 'soft'), (S6, 'tiny'), (3 * S6, 'tiny'), (5 * S6, 'tiny')):
            t = s + off; g = curve(amt, t) * r.uniform(.9, 1.06); t += r.normal(0, .003)
            if kind == 'kick' and (g > .25): put(b, t, np.tanh(1.6 * thump(r, 92, 58, .30, .7)) / 1.6, .66 * g, 0)
            elif kind == 'brush': put(b, t - .02, brush(r, .24, 900, 6000, .25), .75 * g, .18); put(b, t, thump(r, 170, 130, .10, 1.2), .24 * g, .1)
            elif kind == 'shake': put(b, t - .015, brush(r, .11, 3800, 9500, .45), .44 * g, -.38)
            elif kind == 'soft': put(b, t - .01, brush(r, .08, 4200, 9500, .5), .24 * g, -.38)
            elif kind == 'tiny' and (35 <= t < 47 or t >= 72): put(b, t - .008, brush(r, .05, 5200, 11000, .5), .20 * g, .34)
    for t in np.arange(f['in'], e['stop'] + .01, L3): put(b, t, thump(r, 150, 96, .10, 1.1), .30 if t < e['letGo'] + .5 else .22, -.12)                         # dad runs: three steps to a beat
    for s in range(int(f['in']), 24):                                        # a street full of small wooden things
        for off, fr in (((0, 620), (2 * L3, 830), (1 + L3, 740), (1 + 2 * L3, 620)) if s % 2 == 0 else ()): put(b, s + off, tick(r, fr, 14, .09), .85 * r.uniform(.7, 1), .42)
    for k in range(12): put(b, e['wobble'] - .5 + k * S6 / 2, tick(r, (1250, 1500, 1900)[k % 3], 9, .05), .6 * np.sin(np.pi * (k + .5) / 12), (-1) ** k * .2)            # the wobble rattles
    t = e['letGo']                                                           # the free wheel ticks away down the street
    while t < f['removed'] - .3: u = (t - e['letGo']) / (f['removed'] - e['letGo']); put(b, t, tick(r, 3300, 5, .02), .34 * (1 - .75 * u), .1 + .7 * u); t += S6 / 2
    for to, big in ((8, .5), (18, .7), (27, .8), (35, .8), (42, .9), (DENIED, 1.0), (HUM, .7), (64, .6), (68, .7), (72, .8), (HOME, .9)):       # four quick strokes lead into everything new
        for k in range(4): put(b, to - (4 - k) * S6, thump(r, 210 - 26 * k, 150 - 20 * k, .16, .8), big * (.35 + .14 * k), -.3 + .2 * k)
    for t in np.arange(78, ANSWER - .01, S6): u = (t - 78) / 6; k = int(round(t * 6)); put(b, t, thump(r, 150 if k % 2 else 118, 84, .22, .6), (.16 + .85 * u ** 1.5) * (1 if k % 6 == 0 else .72 if k % 6 == 4 else .46), .25 * (-1) ** k)       # the drums that carry the climb
    for t in np.arange(ANSWER, CUT - .01, L3): put(b, t, np.tanh(2 * thump(r, 118, 62, .34, .7)) / 1.7, .95 if abs(t - round(t)) < .01 else .55, .1 * (-1) ** int(round(t * 3)))
    return b

def st_bass():
    """Joins with dad's dance, and stays."""
    r = rng(301); b = bus(); f = FILES['bass']; e = EV['bass']; put(b, LINE[1]['at'], bass(34, .8, r, 1.0), .9)
    for t0, d, c in SPAN:                                                    # before and after the dance: roots, and a step into the next chord
        if 27 <= t0 < 34 or t0 >= ANSWER: continue
        root = low(CH[c][0]); g = curve([(0, .0), (3.9, .45), (4, .55), (8, .62), (34, .95), (46, 1), (HUM, .75), (68, 1.0), (82, 1.2)], t0); put(b, t0 + .008, bass(root, .62, r, min(2.0, d + .2)), g)
        if d >= 2 and t0 >= 8 and not DENIED <= t0 < 56: put(b, t0 + 2 * L3, bass(root + 12 if root < 36 else root, .40, r, .6), .7 * g); put(b, t0 + 1 + 2 * L3, bass(root + 7 if root < 36 else root - 5, .44, r, .5), .75 * g)
    def walk(a, z):                                                          # dad's dance: a walk that trips over its own feet
        for s in np.arange(a, z):
            root = low(CH[chord_at(s)][0]); nxt = low(CH[chord_at(s + 1)][0]); odd = s % 2
            for dt, n, v, sl in ((0, (root + 7 if root < 37 else root - 5) if odd else root, .92, 0), (2 * L3, nxt + (1 if r.random() < .5 else -1) if odd else root + 12, .62, 2 if r.random() < .5 else 0)): put(b, s + dt, bass(n, v * r.uniform(.92, 1.05), r, .95 if dt else 1.2, sl), 1.15, .04)
    walk(27.0, 28.0); [put(b, t, bass(n, v, r, d), 1.15, .04) for t, n, v, d in ((28, 34, .95, 1.0), (e['wind'], 38, .6, .6), (28 + 2 * L3, 41, .7, .5))]
    a, z = e['spin']; run = [38, 41, 43, 46, 48, 50, 53]                     # he spins: the bass climbs in circles
    for k, n in enumerate(run): put(b, z - (len(run) - k) * S6, bass(n, .62 + .04 * k, r, .42), 1.1, -.35 + .1 * k)     # six to a beat, so every foot lands on a note
    put(b, z, bass(41, .95, r, 1.35, -14, .26), 1.15, .1); [put(b, z + (2 + k) * S6, bass(n, .55, r, .4), 1.0, .04) for k, n in enumerate((36, 34, 31, 29))]                      # he loses his balance: one long slide down, all the way to the floor
    [put(b, t, bass(n, v, r, d), 1.2, .04) for t, n, v, d in ((e['caught'], 33, .98, .8), (e['caught'] + L3, 45, .7, .5), (e['settle'], 30, .72, .5))]
    walk(32.0, 34.0); [put(b, t, bass(n, .85, r, 1.0), 1.0) for t, n in ((PUSH[0], 31), (PUSH[1], 34))]
    for t in np.arange(HOME, 82, 1.0): put(b, t + 2 * L3, bass(low(CH[chord_at(t)][0]) + 12, .6, r, .4), .7)
    for t in np.arange(82, ANSWER - .01, L3): put(b, t, bass(41 if t < ENTER else 29, .7, r, .45), .9)
    for t in np.arange(ANSWER, CUT - .01, L3): put(b, t, bass(low(CH[chord_at(t)][0]) + (0 if abs(t - round(t)) < .01 else 12), .95, r, .6), 1.25)
    put(b, CUT, bass(34, 1.0, r, 2.0), 1.3); return b

def st_bells():
    """Join with her laugh, and stay."""
    r = rng(401); b = bus(); put(b, LINE[3]['at'], bell(77, .7, r), .9, .25); f = FILES['bells']; B = TL['birds']; first = B['first']
    for t0, d, c in SPAN:                                                    # one small light on every chord from the start
        if t0 < f['in'] and d >= 1: put(b, t0 + (1 if int(t0) % 4 == 0 else 1 + L3 if d > 1.4 else 2 * L3), bell(CH[c][1][3] + 12, .24, r), .8, .35)
    for p, at, a, z, v in ((0, 28, 0, 99, .30), (1, 32, 0, 35, .34), (2, 36, 38, 99, .62), (3, 40, 0, 42, .60), (3, 40, 42, 99, .28), (4, 44, 0, DENIED, .30), (0, HOME, 0, 99, .55), (1, 80, 0, 82, .65)):
        for n, t, d in tune(p, at, a, z): put(b, t, bell(n + 24, v, r), .85, .12); (put(b, t + 2 * L3, bell(n + 24, v * .32, r, 2.0), .8, -.45) if d > .9 else None)
    for i, t in enumerate(EV['bells']['ha']): k = i % 4; put(b, t, bell((91, 87, 82, 79)[k], .70 - .05 * k, r, .30), .85, .3 - .1 * k)                     # ha ha ha ha, twice
    scale = [58, 63, 65, 67, 70, 72, 75, 77, 79, 82, 84, 87, 89, 91, 94, 96, 99, 101, 103, 106]
    for i in range(B['count']): put(b, first + i * B['gap'], bell(scale[i], .46 - .010 * i, r, 1.9), .85, (.15 + .8 * i / B['count']) * (1 if i % 2 else -1))      # the burst: one note for every bird
    for k in range(8): put(b, BREAK['bells'] + k * S6, bell(tones(BREAK['bells'], 74, 110)[k], .40 - .02 * k, r, 1.4), .85, (-1) ** k * .1 * k)                 # and up it goes
    for t0, d, c in SPAN:                                                    # from here on they glitter above everything
        if t0 < 42 or t0 >= ANSWER: continue
        thin = DENIED <= t0 < HUM
        for k in range(int(round(d * 3))):
            if (k % 3 == 1 and not thin) or (thin and k % 3 == 0): c2 = tones(t0, 77, 96); put(b, t0 + k * L3, bell(c2[(k * 2 + int(t0)) % len(c2)], .15 if thin or t0 < 72 else .22, r, 2.0), .8, (-1) ** k * .5)
    for t in np.arange(82, CUT - .01, S6): c2 = tones(t, 82, 104); k = int(round((t - 82) * 6)); put(b, t, bell(c2[k % len(c2)], .34 if t >= ANSWER else .16 + .1 * (t - 82), r, 1.6), .8, (-1) ** k * .55)
    for n, t in PEAK: put(b, t, bell(n + 12, .8, r, 3.0), .9, .1)
    return b

def st_pad():
    """The air of the room. It opens wide with the name, and widest at the end."""
    r = rng(501); b = bus(); put(b, LINE[5]['at'], pad([58, 65], .9, r, 900, .05, .9), .6)
    for t, d, c in SPAN:
        if t >= CUT: put(b, t, pad(CH[c][2] + [65, 70, 74, 77], 1.0, r, 2300, .02, .6), 2.1); continue
        wide = curve([(0, 0), (34, .1), (42, 1), (53, 1.05), (54, .7), (59.9, .9), (60, .25), (72, .45), (76, .8), (82, 1.2), (ANSWER, 1.5), (CUT, 1.5)], t); hi = [CH[c][2][1] + 24, CH[c][2][2] + 12]
        put(b, t - .12, pad(CH[c][2] + (hi if wide > .4 else []), d + .10, r, 640 + 1100 * wide, .30 if t else .15, .6), .62 + .72 * wide)
    for a, z in ((57, HUM), (81, ANSWER)): put(b, a, pad(CH['F'][2] + [65, 72, 77], z - a, r, 2100, (z - a) * .95, .08) * (.62 + .38 * np.sign(np.sin(2 * np.pi * 6 * np.arange(int((z - a + .08) * SR)) / SR)))[:, None], 1.7 if a > 60 else 1.0)       # bows shaking on the open chord
    for t, n in ((ANSWER, [70, 74, 77, 82]), (85, [70, 75, 79, 82]), (86, [69, 72, 77, 81])): put(b, t, pad(n, .96, r, 3200, .03, .12), 1.6)
    return b

def st_hits():
    """The weight on the big moments, and the breath that pulls towards them."""
    r = rng(901); b = bus(); door = {IN[k]: v for k, v in zip(IN, (.62, .58, .6, .6, .66))}
    for t, v in {LINE[0]['enter']: .28, LINE[7]['enter']: .7, **door, DENIED: 1.0, PUSH[0]: .6, PUSH[1]: .65, WORDS[0]: .8, WORDS[1]: .85, WORDS[2]: 1.05, 55: .42, 57: .5, HUM: .55, 64: .45, 68: .5, 72: .55, HOME: .7, 80: .5, 82: .7, ENTER: 1.0, ANSWER: 1.2, 85: .9, 86: .95, CUT: 1.25}.items():
        put(b, t, boom(r, 1.0 + .5 * v), v); put(b, t, crash(r, 1.2 + 1.1 * v), .30 * v ** 1.2)
    for k, f in FILES.items(): put(b, f['removed'], boom(r, .8, 120, 46), .55); put(b, f['removed'], thump(r, 210, 90, .16, 1.4), .5)      # "removed"
    for t, d, v in ((7, .9, .16), *((x, .75, .22) for x in door), (16 + S6, .4, .10), (25.5, .4, .10), (33.5, .4, .10), (40.5, .4, .10), (45 + 4 * S6, .3, .10), (DENIED, .9, .30), (HUM, 2.9, .34), (64, .8, .15), (68, .8, .15), (72, .8, .18), (HOME, 1.0, .22), (82, 1.5, .24), (ENTER, .9, .24), (ANSWER, 2.6, .62), (CUT, .6, .26)): put(b, t - d, riser(r, d), v)
    return b

def st_keys():
    r = rng(701); b = bus()
    for l in TL['lines']:
        prev = 0
        for t, n in l.get('keys', []): ch = l['text'][n - 1]; tab = n - prev > 1; put(b, t - .010, key(r, 'space' if ch == ' ' or tab else 'key'), r.uniform(.75, 1.0) * (1.1 if tab else 1), r.uniform(-.10, .14)); prev = n
        if 'enter' in l: put(b, l['enter'] - .010, key(r, 'enter'), 1.25, .16)
    return b

def st_heart():
    r = rng(801); b = bus(); g = [(0, 1.0), (7, .8), (8, .42), (27, .46), (42, .74), (46, .85), (47, 1.0), (59, .95), (60, .40), (76, .5), (82, .9), (CUT, 1.0)]
    for s in range(0, int(CUT) + 1): put(b, s, thump(r, 72, 46, .34, .10), curve(g, s)); put(b, s + L3, thump(r, 60, 41, .28, .06), curve(g, s) * .55 * (s < CUT))
    return b

def st_life():
    """The one thing that happens in each memory, as a sound."""
    r = rng(1201); b = bus(); g = EV['guitar']; put(b, g['gust'] - .5, gust(r, 2.6, .36), .95); put(b, g['run'][0] + 1.0, gust(r, 3.2, .75, 300, 1900), .70); put(b, BREAK['guitar'] - .004, snap(r), 1.0, .25); put(b, BREAK['guitar'] + .05, gust(r, 2.3, .3, 340, 2400), .8)
    for k, t in enumerate(g['steps']): put(b, t - .02, brush(r, .13, 700, 3800, .3), .42, -.3 + .12 * k); put(b, t, thump(r, 170, 110, .10, 1.2), .30, -.3 + .12 * k)                      # small feet in long grass
    for t, v in ((PUSH[0], .9), (PUSH[1], 1.0)): put(b, t - .01, gust(r, .95, .10, 320, 2600), v)                                              # the camera rushes forward
    e = EV['percussion']; n = int(2.6 * SR); put(b, e['letGo'] + .1, sweep(filt(r.standard_normal(n), 'band', [500, 2100], 1) * ss(0, .3, np.arange(n) / n) * (1 - ss(.3, 1, np.arange(n) / n)), np.linspace(.0, .9, n)), .34)
    e = EV['bass']; a, z = e['spin']; m = int((z - a + .3) * SR); u = np.arange(m) / m; put(b, a, sweep(filt(r.standard_normal(m), 'band', [380, 1500], 1) * np.sin(np.pi * u ** .7) ** 1.2 * (.4 + .6 * np.sin(2 * np.pi * u) ** 2), .8 * np.sin(2 * np.pi * u)), .42)           # one turn
    for t, v in [*zip(e['steps'], (.24, .30, .50, .65, .80)), (e['wind'], .3), (e['settle'], .42), (27 + 2 * L3, .22), (28.0, .24), (32.0, .3), (32 + 2 * L3, .2), (33.0, .22)]: put(b, t, thump(r, 150, 95, .12, 1.1), v, .12)      # his feet: round, round, and then they stumble
    put(b, e['caught'], thump(r, 120, 70, .24, 1.2), 1.0, .2)
    t0 = EV['bells']['burst']
    for k in range(15): d = r.uniform(.7, 1.1); s = r.choice([-1, 1]); q = int(d * SR); put(b, t0 + .05 + .11 * k + r.uniform(-.04, .04), sweep(flutter(r, d, r.uniform(9, 13), .62), s * np.linspace(.05, 1.0, q)), 1.0 * r.uniform(.6, 1.1))
    put(b, t0 + .2, gust(r, 1.9, .5, 420, 2600), .75); put(b, t0 - .42, riser(r, .42, 650, 2600, 1.8), .30)                                    # the breath before the burst
    for k, ts in enumerate(EV['pad']['tries']):                               # one scratch for every letter, and it moves with the pen
        for j, (a, z) in enumerate(zip(ts, ts[1:])): put(b, a, scratch(r, (z - a) * .9, r.uniform(2300, 3600)), (.55 + .09 * k) * r.uniform(.8, 1), (-.45 + .9 * j / max(1, len(ts) - 2)) * (1 - .15 * k))
    return b

def st_pixels():
    b = bus(); low_ = {'guitar': 0, 'percussion': 1, 'bass': 0, 'bells': 1, 'pad': 0}; scale = {'guitar': [58, 60, 62, 65, 67], 'percussion': [57, 60, 62, 65, 69], 'bass': [46, 50, 53, 55, 58], 'bells': [65, 67, 70, 72, 74], 'pad': [58, 62, 65, 67, 70]}
    for k, (s, f) in enumerate(FILES.items()): put(b, f['break'], pixels(rng(900 + k), f['removed'] + .55 - f['break'], scale[s], 460 if s != 'pad' else 360, low_[s], f['way']), .85 + .09 * k)
    return b

def st_hum(): b = bus(); put(b, hum.IN, hum.render()); return b
def st_voices(): b = bus(); put(b, ANSWER - hum.LEAD, hum.finale()); return b                     # the last word: her voice again, five of her

def st_air():
    """A room that is barely there: the sound of someone being home."""
    r = rng(1001); x = filt(filt(r.standard_normal((N, 2)), 'low', 520, 1), 'high', 60, 1); return x / x.std() * (1 + .2 * smooth_noise(r, N, SR, .3))[:, None]

STEMS = dict(stream=st_stream, touch=st_touch, guitar=st_guitar, percussion=st_percussion, bass=st_bass, bells=st_bells, pad=st_pad, hits=st_hits, keys=st_keys, heart=st_heart, life=st_life, pixels=st_pixels, hum=st_hum, voices=st_voices, air=st_air)
