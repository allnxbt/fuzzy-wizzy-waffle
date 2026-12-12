# Procedural music bed + SFX, timed off build/lines.json, mixed with the narration -> build/mix.wav
import json, wave
import numpy as np

SR = 48000
lines = json.load(open("build/lines.json"))
L = lambda i: lines[i]
DUR = lines[-1]["e"] + 1.4
N = int(DUR * SR)
rng = np.random.default_rng(7)

def env(n, a=0.005, d=0.3):
    t = np.arange(n) / SR
    return np.minimum(t / a, 1) * np.exp(-t / d)

def pluck(freq, dur=1.2, bright=0.5):
    # Karplus-Strong plucked string
    n = int(dur * SR); p = int(SR / freq)
    buf = rng.uniform(-1, 1, p); out = np.zeros(n)
    for i in range(n):
        out[i] = buf[i % p]
        buf[i % p] = 0.5 * (out[i] + buf[(i + 1) % p]) * 0.996
    return out * env(n, 0.002, dur / 2.5)

def put(track, sig, t, gain=1.0):
    i = int(t * SR); j = min(N, i + len(sig))
    if i < N: track[i:j] += sig[: j - i] * gain

music = np.zeros(N)
note = lambda m: 440 * 2 ** ((m - 69) / 12)
bpm = 96; beat = 60 / bpm
prog = [[60, 64, 67, 72], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]]   # C Am F G
cache = {}
t = 0.0; k = 0
while t < DUR:
    chord = prog[(k // 8) % 4]
    m = chord[[0, 2, 1, 3, 2, 1, 3, 2][k % 8]] + (12 if k % 16 >= 8 and k % 2 else 0)
    if m not in cache: cache[m] = pluck(note(m), 1.4)
    put(music, cache[m], t, 0.22 if k % 2 == 0 else 0.15)
    if k % 8 == 0:                                  # soft bass
        b = chord[0] - 24
        tt = np.arange(int(beat * 4 * SR)) / SR
        put(music, np.sin(2 * np.pi * note(b) * tt) * env(len(tt), 0.02, 1.2), t, 0.25)
    t += beat / 2; k += 1
# fade music in/out
fade = np.ones(N); fi = int(0.6 * SR); fo = int(1.2 * SR)
fade[:fi] = np.linspace(0, 1, fi); fade[-fo:] = np.linspace(1, 0, fo)
music *= fade

sfx = np.zeros(N)
def thud(f0=90, d=0.35):
    n = int(d * SR); tt = np.arange(n) / SR
    f = f0 * np.exp(-tt * 6)
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) + rng.normal(0, .25, n) * np.exp(-tt * 40)) * env(n, 0.002, d / 3)
def click(f=2400, d=0.06):
    n = int(d * SR); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * f * tt) * 0.6 + rng.normal(0, 1, n) * 0.5) * np.exp(-tt * 90)
def whoosh(d=0.5, up=True):
    n = int(d * SR); x = rng.normal(0, 1, n)
    # crude band-pass sweep via moving average of varying width
    y = np.convolve(x, np.ones(12) / 12, "same") - np.convolve(x, np.ones(60) / 60, "same")
    e = np.sin(np.linspace(0, np.pi, n)) ** 2
    return y * e
def pop(d=0.18):
    n = int(d * SR); tt = np.arange(n) / SR
    f = 500 + 900 * (1 - np.exp(-tt * 30))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.002, 0.05)
def slither(d):
    n = int(d * SR); x = rng.normal(0, 1, n)
    y = x - np.convolve(x, np.ones(8) / 8, "same")
    return y * (0.5 + 0.5 * np.sin(np.arange(n) / SR * 2 * np.pi * 3)) * np.sin(np.linspace(0, np.pi, n))

put(sfx, slither(2.4), L(2)["s"] - .1, 0.10)                 # escape
put(sfx, whoosh(0.5), L(3)["s"] - .35, 0.25)                 # cut
drop = L(4)["s"] + .55
put(sfx, whoosh(0.55), drop, 0.3)
put(sfx, thud(110, .4), drop + .6, 0.9)                       # lid lands
put(sfx, thud(70, .25), drop + .78, 0.3)
for i in range(2):
    put(sfx, click(), L(5)["s"] - .35 + i * .3 + .12, 0.7)    # clips snap
put(sfx, slither(1.1), L(6)["s"] - .2, 0.08)
put(sfx, thud(180, .2), L(6)["s"] + 1.08, 0.6)                # head bonks lid
put(sfx, pop(), 19.25 if DUR > 19.5 else L(7)["s"], 0.5)      # label pops

# voice
with wave.open("build/voice.wav") as w:
    v = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float64) / 32768
    vr = w.getframerate()
v = np.interp(np.arange(int(len(v) * SR / vr)) / SR, np.arange(len(v)) / vr, v)
voice = np.zeros(N); voice[: min(N, len(v))] = v[:N]

# duck music under the voice
lvl = np.convolve(np.abs(voice), np.ones(int(.15 * SR)) / (.15 * SR), "same")
duck = 1 - 0.55 * np.clip(lvl / 0.05, 0, 1)
mix = voice * 1.0 + music * duck * 0.55 + sfx * 0.6
mix /= max(1.0, np.abs(mix).max() / 0.95)
stereo = np.repeat((mix * 32767).astype(np.int16)[:, None], 2, axis=1)
with wave.open("build/mix.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(stereo.tobytes())
print("mix", round(DUR, 2), "s")
