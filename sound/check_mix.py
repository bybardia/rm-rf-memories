"""Checks the finished WAV files: length, format, silence, sync with timeline.json, tuning, what each deletion removes, hum above the band."""
import subprocess, sys
import numpy as np
from scipy import signal
from common import DUR, FILES, PHRASE, ROOT, SR, TL, midi, rng
import instruments as I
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
H0, H1 = TL['hum']['start'], TL['hum']['end']; error = next(l['at'] for l in TL['lines'] if 'not permitted' in l['text'])
a, b = TL['silence']; say(a > error and b - a >= 2 and np.abs(cut(mix, a, b)).max() == 0, f'{a}-{b} s is digital silence (largest sample {np.abs(cut(mix, a, b)).max()})')
k = S['keys'].mean(1); e = np.abs(k); late = []
for l in TL['lines']:
    for t in [x[0] for x in l.get('keys', [])] + ([l['enter']] if 'enter' in l else []):
        w = e[int((t - .03) * SR):int((t + .028) * SR)]; late.append((np.argmax(w) / SR - .03) * 1000)
say(len(late) > 40 and np.abs(late).max() < 17, f'{len(late)} key clicks, furthest from the letter on screen {np.abs(late).max():.0f} ms (one frame is 33 ms)')
h = signal.sosfiltfilt(signal.butter(2, [30, 200], 'band', fs=SR, output='sos'), S['heart'].mean(1)); off = [(np.argmax(np.abs(h[int((s - .05) * SR):int((s + .15) * SR)])) / SR - .05) * 1000 for s in list(range(1, 9)) + list(range(54, 87))]; say(max(off) < 40, f'heartbeats land {min(off):.0f}-{max(off):.0f} ms after the cursor')
for n, f in FILES.items():
    x = S[n]; q = rms(cut(x, f['in'], f['break'])); after = rms(cut(x, f['out'] + .1, f['out'] + 8 if f['out'] < 45 else TL['silence'][0])); back = rms(cut(x, PHRASE[n] + .2, PHRASE[n] + 2.6)); rest = sum(cut(S[o], f['in'], f['break']) for o in S if o != n)
    say(after < -90 and q - rms(rest) > -7 and back > -60, f"{n:10} in front at {q:6.1f} dB ({q - rms(rest):+.1f} dB against everything else), gone after the cut ({after:.0f} dB), back with her at {back:.1f} dB")
band = sum(cut(S[n], H0 + .2, H1) for n in FILES); hum = cut(S['hum'], H0 + .2, H1); hp = lambda x: signal.sosfilt(signal.butter(4, 250, 'high', fs=SR, output='sos'), x, axis=0); say(rms(hum) - rms(band) > 5, f'hum is {rms(hum) - rms(band):.1f} dB above the instruments; {rms(hp(hum)) - rms(hp(band)):.1f} dB on a phone speaker (above 250 Hz)')
r = rng(1); worst = 0
for name, fn, ns in (('guitar', lambda n: I.guitar(n, .5, r), (45, 53, 62, 74, 77)), ('bass', lambda n: I.bass(n, .7, r), (31, 34, 39, 43))):
    for n in ns:
        y = fn(n); y = y[int(.15 * SR):int(1.2 * SR)]; Y = np.abs(np.fft.rfft(y * np.hanning(len(y)), 2 ** 20)); F = np.fft.rfftfreq(2 ** 20, 1 / SR); f0 = midi(n); w = (F > f0 * .95) & (F < f0 * 1.05); worst = max(worst, abs(1200 * np.log2(F[w][np.argmax(Y[w])] / f0)))
say(worst < 9, f'strings in tune within {worst:.1f} cents')
from mix import lufs
print('loudness by scene (LUFS): ' + '  '.join(f'{a}-{b}: {lufs(cut(mix, a, b)):.0f}' for a, b in ((0, 7), (8, 18), (18, 27), (27, 35), (35, 42), (42, 46), (46, 49), (53, 60), (60, 68), (68, 76), (76, 79), (79, 84), (84, 88)))); print('problems:', bad); sys.exit(bool(bad))
