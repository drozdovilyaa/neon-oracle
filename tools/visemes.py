"""Offline lip-sync track for each voice clip: 30 frames/s of VRM mouth shapes (aa, ih, ou, ee, oh).
Per frame: loudness (RMS) gives how far the mouth opens; LPC formants F1/F2 pick the vowel shape
(F1 = jaw opening, F2 = front/spread vs. rounded). Fricatives (noisy, high zero-crossing) get a
narrow 'ih' (teeth). Output: voice/visemes.json  {clip_id: "aiueo aiueo ..." as digits 0-9, 5 per frame}."""
import json, subprocess, sys, glob, os
import numpy as np

FPS, SR = 30, 11025
PROTO = {'aa': (800, 1350), 'ih': (420, 1950), 'ou': (330, 850), 'ee': (320, 2350), 'oh': (560, 950)}
KEYS = ['aa', 'ih', 'ou', 'ee', 'oh']

def load(path):
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)

def lpc(x, order):
    r = np.correlate(x, x, 'full')[len(x) - 1:len(x) + order]
    if r[0] <= 1e-12: return None
    a = np.zeros(order + 1); a[0] = 1; e = r[0]
    for i in range(1, order + 1):
        k = -(r[i] + np.dot(a[1:i], r[i - 1:0:-1])) / e
        a[1:i + 1] = a[1:i + 1] + k * np.concatenate([a[i - 1:0:-1], [1]])
        e *= 1 - k * k
        if e <= 0: return None
    return a

def formants(frame):
    x = np.append(frame[0], frame[1:] - 0.63 * frame[:-1]) * np.hamming(len(frame))
    a = lpc(x, 10)
    if a is None: return None
    roots = [z for z in np.roots(a) if np.imag(z) > 0.01]
    out = []
    for z in roots:
        f = np.angle(z) * SR / (2 * np.pi); bw = -SR / np.pi * np.log(abs(z))
        if 180 < f < 3800 and bw < 500: out.append(f)
    out.sort()
    return out[:2] if len(out) >= 2 else None

def track(path):
    y = load(path); hop = SR // FPS; win = int(SR * 0.032)
    n = max(1, int(np.ceil(len(y) / hop)))
    y = np.pad(y, (win // 2, win))
    rms, zcr, fm = np.zeros(n), np.zeros(n), [None] * n
    for i in range(n):
        f = y[i * hop:i * hop + win]
        rms[i] = np.sqrt(np.mean(f * f)); zcr[i] = np.mean(np.abs(np.diff(np.sign(f)))) / 2
        if rms[i] > 1e-3: fm[i] = formants(f)
    ref = np.percentile(rms[rms > 1e-4], 90) if np.any(rms > 1e-4) else 1
    out = np.zeros((n, 5))
    for i in range(n):
        loud = min(1.0, rms[i] / ref)
        open_ = np.clip((loud - 0.08) / 0.75, 0, 1) ** 0.8
        if open_ <= 0: continue
        if zcr[i] > 0.28:  # s, sh, f, t: teeth, mouth nearly closed
            out[i, KEYS.index('ih')] = 0.35 * open_ + 0.15; continue
        if fm[i] is None:
            out[i, 0] = 0.5 * open_; continue
        F1, F2 = fm[i]
        d = np.array([((np.log(F1) - np.log(p[0])) / 0.25) ** 2 + ((np.log(F2) - np.log(p[1])) / 0.3) ** 2 for p in (PROTO[k] for k in KEYS)])
        w = np.exp(-0.5 * d); w = w / (w.sum() + 1e-9)
        w = w ** 1.6; w = w / w.sum()  # sharpen towards the closest vowel
        out[i] = w * open_ * (0.75 + 0.25 * np.clip((F1 - 300) / 500, 0, 1))
    # smooth (3-tap), then lead by one frame: mouths move slightly before the sound
    sm = out.copy(); sm[1:-1] = 0.25 * out[:-2] + 0.5 * out[1:-1] + 0.25 * out[2:]
    sm = np.vstack([sm[1:], sm[-1:]])
    return ''.join(''.join(str(int(round(min(1, v) * 9))) for v in row) for row in sm)

voice_dir = sys.argv[1]
res = {os.path.basename(p)[:-4]: track(p) for p in sorted(glob.glob(os.path.join(voice_dir, '*.mp3')))}
json.dump({'fps': FPS, 'keys': KEYS, 'clips': res}, open(os.path.join(voice_dir, 'visemes.json'), 'w'), separators=(',', ':'))
g = res['greeting']; print(len(res), 'clips; greeting frames', len(g) // 5)
print(' '.join(g[i:i + 5] for i in range(0, 5 * 40, 5)))
