"""Checks the finished WAV files: length, format, one unbroken stream that peaks at the end, a note for every event in timeline.json, tuning, hum above the band."""
import subprocess, sys
import numpy as np
from scipy import signal
from common import DUR, FILES, ROOT, SR, TL, midi, rng
import instruments as I
from mix import kweight, lufs
A = ROOT / 'audio'; bad = 0

def load(p):
    b = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', str(p), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True).stdout; return np.frombuffer(b, np.float32).reshape(-1, 2).astype(float)
def say(ok, s):
    global bad; bad += not ok; print(('ok    ' if ok else 'FAIL  ') + s)
rms = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9)
mix = load(A / 'rm-rf-memories_full-mix.wav'); S = {p.stem: load(p) for p in sorted((A / 'stems').glob('*.wav'))}; cut = lambda x, a, b: x[int(a * SR):int(b * SR)]
info = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_name,sample_rate,channels,duration_ts', '-of', 'csv=p=0', str(A / 'rm-rf-memories_full-mix.wav')], capture_output=True, text=True).stdout.strip()
say(info == f'pcm_s24le,{SR},2,{DUR * SR}', f'format {info}  (24 bit, 48 kHz, stereo, exactly {DUR} s)')
m = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(A / 'rm-rf-memories_full-mix.wav'), '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr.split('Summary:')[1]; g = lambda k: float(m.split(k)[1].split()[0]); L, P, R = g('I:'), g('Peak:'), g('LRA:')
say(abs(L + 14) < .5 and P < -1, f'ffmpeg says {L} LUFS, true peak {P} dBFS, loudness range {R} LU')
H0, H1, END = TL['hum']['start'], TL['hum']['end'], TL['cutToBlack']
K = np.concatenate([[0], np.cumsum((kweight(mix) ** 2).sum(1))]); loud = lambda a, b: -.691 + 10 * np.log10((K[int(b * SR)] - K[int(a * SR)]) / (int(b * SR) - int(a * SR)) + 1e-12)
holes = [(loud(t, t + .2) - loud(max(0, t - 1.4), min(DUR, t + 1.6)), t) for t in np.arange(.02, END + .4, .02)]; low = min(loud(t, t + .2) for t in np.arange(.02, END + .4, .02)); worst = min(holes)
say(worst[0] > -7 and low > -27, f'the music never stops: quietest fifth of a second {low:.1f} LUFS, deepest dip {worst[0]:.1f} LU against its surroundings (at {worst[1]:.2f} s)')
curve = [(loud(t, t + 3), t) for t in np.arange(0, DUR - 3 + .01, .1)]; top = max(curve); before = max(c for c in curve if c[1] < 79)
say(top[1] > 82 and top[0] - before[0] > 1.5, f'loudest three seconds: {top[0]:.1f} LUFS from {top[1]:.1f} s; the loudest before the last climb is {before[0]:.1f} LUFS from {before[1]:.1f} s')
say(all(rms(cut(S[n], t, t + 2.05)) > -62 for n, f in FILES.items() for t in np.arange(f['in'], END - 2, 2)), 'every instrument that has joined is still playing in every two seconds until the end')
# Every event on screen, and the layer that has to play a note with it.
want = []; hit = lambda layer, *ts: want.extend((layer, float(t)) for t in ts); L = {l['row']: l for l in TL['lines']}; E = TL['files']; e = [f['ev'] for f in E]
for l in TL['lines']: hit('touch', *[k[0] for k in l.get('keys', [])]); hit('touch', *([l['enter']] if 'enter' in l else []))
for row, layer in zip(range(1, 7), ('bass', 'percussion', 'bells', 'stream', 'pad', 'guitar')): hit(layer, L[row]['at'])
hit('hits', *[f['in'] for f in E], *[f['removed'] for f in E], L[13]['at'], *TL['push'], *TL['words'], H0, H1, L[18]['enter'], L[19]['at'], 85, 86, END); hit('touch', *[L[r]['at'] for r in (7, 14, 16, 18)], *TL['iGlow'], TL['newPrompt'][1])
hit('guitar', e[0]['gust'], E[0]['break']); hit('touch', *e[0]['steps'], e[1]['wobble'], e[1]['letGo'], e[1]['stop'], e[1]['arm'][1], e[2]['wind'], *e[2]['steps'], e[2]['caught'], e[2]['settle'], *[t for w in e[4]['tries'] for t in w[:-1]]); hit('touch', *e[3]['ha']); hit('bells', e[3]['burst'], E[3]['break']); hit('hits', *[p['at'] for p in TL['hum']['phrases'] if p['at'] not in (H0, H1)]); hit('stream', TL['pullBack'][0])
H = SR // 500; env = {}
for n in {n for n, _ in want}:
    for hz in (60, 1000): p = signal.sosfilt(signal.butter(2, hz, 'high', fs=SR, output='sos'), S[n].mean(1)); p = p[:len(p) // H * H].reshape(-1, H); env[n, hz] = np.convolve((p ** 2).mean(1), np.ones(5) / 5, 'same')
def attack(n, t):
    """How much louder the layer gets at time t: the 24 ms after it against the 24 ms before it, in dB. Whole sound or only its highs, where a strike shows best."""
    i = int(round(t * 500)); return max(10 * np.log10((q[j + 2:j + 14].mean() + 1e-10) / (q[max(0, j - 14):max(1, j - 2)].mean() + 1e-10)) for q in (env[n, 60], env[n, 1000]) for j in range(max(0, i - 5), i + 6))
got = [attack(n, t) for n, t in want]; miss = [f'{n} {t:.2f}: {g:.1f} dB' for (n, t), g in zip(want, got) if g < 2]; ctrl = [attack(n, t + 1 / 12) >= 2 for n, t in want if n == 'touch' and t < 82 and not any(m == n and abs(u - t - 1 / 12) < .06 for m, u in want)]
say(not miss, f'{len(want)} events on screen, {len(want) - len(miss)} have a note that starts with them (within 10 ms) {miss}; half a note later the same test finds one {np.mean(ctrl) * 100:.0f}% of the time ({len(ctrl)} tries)')
k = S['keys'].mean(1); e = np.abs(k); late = []
for l in TL['lines']:
    for t in [x[0] for x in l.get('keys', [])] + ([l['enter']] if 'enter' in l else []):
        w = e[int((t - .03) * SR):int((t + .028) * SR)]; late.append((np.argmax(w) / SR - .03) * 1000)
say(len(late) > 40 and np.abs(late).max() < 17, f'{len(late)} key clicks, furthest from the letter on screen {np.abs(late).max():.0f} ms (one frame is 33 ms)')
h = signal.sosfiltfilt(signal.butter(2, [30, 200], 'band', fs=SR, output='sos'), S['heart'].mean(1)); off = [(np.argmax(np.abs(h[int((s - .05) * SR):int((s + .15) * SR)])) / SR - .05) * 1000 for s in range(1, 87)]; say(max(off) < 40, f'heartbeats land {min(off):.0f}-{max(off):.0f} ms after the cursor')
band = sum(cut(S[n], H0 + .2, H1) for n in S if n != 'hum'); hum = cut(S['hum'], H0 + .2, H1); hp = lambda x: signal.sosfilt(signal.butter(4, 250, 'high', fs=SR, output='sos'), x, axis=0); say(rms(hum) - rms(band) > 5, f'hum is {rms(hum) - rms(band):.1f} dB above the instruments; {rms(hp(hum)) - rms(hp(band)):.1f} dB on a phone speaker (above 250 Hz)')
r = rng(1); worst = 0
for name, fn, ns in (('guitar', lambda n: I.guitar(n, .5, r), (45, 53, 62, 74, 77)), ('bass', lambda n: I.bass(n, .7, r), (31, 34, 39, 43))):
    for n in ns:
        y = fn(n); y = y[int(.15 * SR):int(1.2 * SR)]; Y = np.abs(np.fft.rfft(y * np.hanning(len(y)), 2 ** 20)); F = np.fft.rfftfreq(2 ** 20, 1 / SR); f0 = midi(n); w = (F > f0 * .95) & (F < f0 * 1.05); worst = max(worst, abs(1200 * np.log2(F[w][np.argmax(Y[w])] / f0)))
say(worst < 9, f'strings in tune within {worst:.1f} cents')
print('loudness by scene (LUFS): ' + '  '.join(f'{a}-{b}: {lufs(cut(mix, a, b)):.0f}' for a, b in ((0, 7), (8, 18), (18, 27), (27, 35), (35, 42), (42, 46), (46, 49), (49, 53), (53, 60), (60, 68), (68, 76), (76, 79), (79, 82), (82, 84), (84, 88)))); print('problems:', bad); sys.exit(bool(bad))
