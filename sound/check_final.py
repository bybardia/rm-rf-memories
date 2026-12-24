# The sound inside the finished MP4 against the approved mix: same place in time, same loudness.
import subprocess, sys, re, numpy as np
from scipy.io import wavfile
mp4 = sys.argv[1] if len(sys.argv) > 1 else '../render/rm-rf-memories_1080p.mp4'
raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', mp4, '-vn', '-f', 'f32le', '-ac', '2', '-ar', '48000', '-'], capture_output=True).stdout
a = np.frombuffer(raw, np.float32).reshape(-1, 2); sr, b = wavfile.read('../audio/rm-rf-memories_full-mix.wav')
b = b / (float(np.iinfo(b.dtype).max) if b.dtype.kind == 'i' else 1.0); bad = 0
def say(ok, s):
    global bad; bad += not ok; print(('ok   ' if ok else 'FAIL ') + s)
say(sr == 48000 and abs(len(a) - 88 * sr) <= 2048, f'{len(a) / sr:.3f} s of sound')
lags = []
for t in (0.6, 10, 21, 33, 47, 54, 63, 74, 83.5):
    x, y = b[int(t * sr):int((t + 2) * sr)].mean(1), a[int(t * sr):int((t + 2) * sr)].mean(1); n = 2 ** 18; c = np.fft.irfft(np.fft.rfft(y, n) * np.conj(np.fft.rfft(x, n)), n); k = int(np.argmax(c)); lags.append(k - n if k > n // 2 else k)
say(max(map(abs, lags)) <= 48, 'sound late by ' + ' '.join(f'{l / sr * 1000:.2f}' for l in lags) + ' ms at nine places')
q = min(np.sqrt((a[int(t * sr):int((t + .2) * sr)] ** 2).mean()) for t in np.arange(.05, 87.3, .05)); say(q > .01, f'the music never stops: quietest fifth of a second {20 * np.log10(q):.0f} dB')
r = subprocess.run(['ffmpeg', '-hide_banner', '-i', mp4, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr; I = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', r)[-1]); P = float(re.findall(r'Peak:\s+(-?[\d.]+) dBFS', r)[-1])
say(abs(I + 14) < 0.5 and P < -1, f'{I} LUFS, true peak {P} dB'); print('problems:', bad); sys.exit(bool(bad))
