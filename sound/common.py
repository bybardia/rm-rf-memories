"""Shared helpers. All timing comes from timeline.json; every random number is seeded."""
import json
from pathlib import Path
import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 48000
ROOT = Path(__file__).resolve().parent.parent
TL = json.loads((ROOT / 'timeline.json').read_text('utf8'))
DUR = TL['duration']
N = SR * DUR
FILES = {f['stem']: f for f in TL['files']}
EV = {f['stem']: f['ev'] for f in TL['files']}
PHRASE = {p['stem']: p['at'] for p in TL['hum']['phrases']}

midi = lambda n: 440.0 * 2 ** ((np.asarray(n, float) - 69) / 12)
db = lambda x: 10 ** (np.asarray(x, float) / 20)
rng = np.random.default_rng

def ss(a, b, x):
    u = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return u * u * (3 - 2 * u)

def smooth_noise(r, n, rate, cutoff):
    """Slow random wander, unit variance."""
    k = max(8, int(n / rate * cutoff * 4) + 8)
    y = signal.resample_poly(np.convolve(r.standard_normal(k + 8), np.hanning(7), 'same')[4:-4], 8, 1)
    y = np.interp(np.linspace(0, len(y) - 1, n), np.arange(len(y)), y)
    return (y - y.mean()) / (y.std() + 1e-9)

def bus():
    return np.zeros((N, 2))

def put(b, t, x, gain=1.0, pan=0.0):
    """Add mono or stereo x at time t. pan -1..1, equal power."""
    i = int(round(t * SR))
    if i >= len(b): return
    if x.ndim == 1:
        a = (pan + 1) * np.pi / 4
        x = np.stack([x * np.cos(a), x * np.sin(a)], 1) * 1.0
    j = max(0, -i); i = max(0, i); m = min(len(x) - j, len(b) - i)
    if m > 0: b[i:i + m] += x[j:j + m] * gain

def filt(x, kind, f, order=2):
    return signal.sosfilt(signal.butter(order, f, kind, fs=SR, output='sos'), x, axis=0)

def room(seed, rt=0.9, bright=0.45, pre=0.016, early=8, size=1.0):
    """A small synthetic room: a few early reflections, then a diffuse tail whose highs die first."""
    r = rng(seed); n = int(SR * rt * 1.35); t = np.arange(n) / SR; ir = np.zeros((n, 2))
    edges = [60, 250, 700, 1800, 4500, 11000]
    for k in range(5):
        dec = rt * (1.0 - (1 - bright) * k / 4)
        sos = signal.butter(2, [edges[k], edges[k + 1]], 'band', fs=SR, output='sos')
        ir += signal.sosfilt(sos, r.standard_normal((n, 2)), axis=0) * (10 ** (-3 * t / dec))[:, None] * [1.0, 0.95, 0.8, 0.55, 0.3][k]
    ir *= ss(pre, pre + 0.03 * size, t)[:, None]; ir /= np.sqrt((ir ** 2).sum(0)).mean()
    for i in range(early):
        d = int(SR * (0.005 + 0.0048 * size * (i + r.random()))); g = 0.42 * 0.8 ** i
        ir[d, 0] += g * r.uniform(-1, 1); ir[d + r.integers(5, 40), 1] += g * r.uniform(-1, 1)
    return ir

def wet(x, ir):
    if x.ndim == 1: x = np.stack([x, x], 1)
    return np.stack([signal.fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in (0, 1)], 1)

def save(path, x, bits=24):
    """24-bit WAV."""
    x = np.clip(x, -1, 1 - 2 ** -23); path = Path(path); path.parent.mkdir(parents=True, exist_ok=True)
    y = np.round(x * (2 ** 23 - 1)).astype(np.int32); b = y.reshape(-1, 1).view(np.uint8).reshape(-1, 4)[:, :3].tobytes(); ch = 1 if x.ndim == 1 else 2
    import struct
    with open(path, 'wb') as f:
        f.write(b'RIFF' + struct.pack('<I', 36 + len(b)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, ch, SR, SR * ch * 3, ch * 3, 24) + b'data' + struct.pack('<I', len(b))); f.write(b)
