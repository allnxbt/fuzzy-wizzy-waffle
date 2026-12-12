# Music bed + SFX for the hamster myths episode -> ep/hamster/mix.wav
import json, wave, sys
import numpy as np
EP = sys.argv[1] if len(sys.argv) > 1 else "hamster"; D = f"ep/{EP}"
SR = 48000
segs = json.load(open(f"{D}/lines.json")); S = {s["id"]: s for s in segs}
DUR = segs[-1]["e"] + 1.6; N = int(DUR * SR)
rng = np.random.default_rng(3)
def put(tr, sig, t, g=1.):
    i = int(t * SR); j = min(N, i + len(sig))
    if 0 <= i < N: tr[i:j] += sig[:j - i] * g
def env(n, a, d): tt = np.arange(n) / SR; return np.minimum(tt / a, 1) * np.exp(-tt / d)
note = lambda m: 440 * 2 ** ((m - 69) / 12)
def marimba(f, d=.8):
    n = int(d * SR); tt = np.arange(n) / SR
    return (np.sin(2*np.pi*f*tt)*np.exp(-tt*5) + .35*np.sin(2*np.pi*f*4*tt)*np.exp(-tt*18)) * np.minimum(tt/.002, 1)
def pizz(f, d=.5):
    n = int(d * SR); tt = np.arange(n) / SR
    return sum(np.sin(2*np.pi*f*k*tt)/k**1.3 for k in range(1, 6)) * np.exp(-tt*8) * .5
def noise(n, smooth=1):
    x = rng.normal(0, 1, n)
    return np.convolve(x, np.ones(smooth)/smooth, "same") if smooth > 1 else x
# --- music: bouncy quiz-show bed, 116 bpm, F major ---
music = np.zeros(N); beat = 60 / 116; step = beat / 2
prog = [(53, [65, 69, 72]), (50, [62, 65, 69]), (46, [58, 62, 65]), (48, [60, 64, 67])]
mel = [72, 74, 77, None, 76, 74, 72, None, 69, 72, 74, None, 72, None, 69, 67]
cache = {}
def C(fn, f):
    k = (fn.__name__, round(f, 2))
    if k not in cache: cache[k] = fn(f)
    return cache[k]
t = 0.; k = 0
while t < DUR:
    root, ch = prog[int(t / (beat * 4)) % 4]
    if k % 4 == 0: put(music, C(pizz, note(root - 12)), t, .6)
    if k % 4 == 2: put(music, C(pizz, note(root - 5)), t, .35)
    if k % 2 == 1: put(music, C(marimba, note(ch[(k // 2) % 3])), t, .12)
    m = mel[k % 16]
    if m and (k // 16) % 2 == 0: put(music, C(marimba, note(m)), t, .2)
    put(music, noise(int(.05*SR)) * np.exp(-np.arange(int(.05*SR))/SR*70), t, .03 if k % 2 else .015)
    t += step; k += 1
fo = int(1.2 * SR); music[-fo:] *= np.linspace(1, 0, fo); fi = int(.5*SR); music[:fi] *= np.linspace(0, 1, fi)
# --- sfx ---
sfx = np.zeros(N)
def whoosh(d=.35):
    n = int(d*SR); x = noise(n, 6) - noise(n, 40); return x * np.sin(np.linspace(0, np.pi, n))**2
def buzzer(d=.45):
    n = int(d*SR); tt = np.arange(n)/SR; return np.sign(np.sin(2*np.pi*140*tt)) * .4 * env(n, .005, .25) + np.sin(2*np.pi*95*tt)*env(n, .005, .2)
def ding(d=1.):
    n = int(d*SR); tt = np.arange(n)/SR; return (np.sin(2*np.pi*1318*tt) + .5*np.sin(2*np.pi*1975*tt)) * env(n, .002, .35)
def thunk(d=.25):
    n = int(d*SR); tt = np.arange(n)/SR; f = 180*np.exp(-tt*12)+60
    return np.sin(2*np.pi*np.cumsum(f)/SR) * env(n, .001, .07) + noise(n)*env(n, .001, .015)*.6
def squeak(d=.18, f0=2600):
    n = int(d*SR); tt = np.arange(n)/SR; f = f0 + 700*np.sin(np.linspace(0, np.pi, n))
    return np.sin(2*np.pi*np.cumsum(f)/SR) * np.sin(np.linspace(0, np.pi, n)) * .6
def sneeze(): return np.concatenate([squeak(.12, 2200)*.5, noise(int(.15*SR), 3) * env(int(.15*SR), .005, .05)])
def rattle(d):
    n = int(d*SR); tt = np.arange(n)/SR; return noise(n, 2) * (.5 + .5*np.sign(np.sin(2*np.pi*14*tt))) * .25
def bonk(): return thunk() * 1.2
for s in segs:
    put(sfx, whoosh(), s["s"] - .05, .35)
    if "claimEnd" in s:
        put(sfx, thunk(), s["claimEnd"] + .25, .9)
        put(sfx, ding() if s["id"] == "teeth" else buzzer(), s["claimEnd"] + .3, .45)
u = lambda i, k: S[i]["s"] + k
c = lambda i: S[i].get("claimEnd", S[i]["s"])
def meow(d=.55, f0=620, f1=900):           # vowel-ish "mee-ow": pitch rises then falls, two formants
    n = int(d*SR); tt = np.arange(n)/SR; x = np.linspace(0, 1, n)
    f = f0 + (f1 - f0) * np.sin(x * np.pi) ** .7
    ph = 2*np.pi*np.cumsum(f)/SR
    sig = np.sin(ph) + .5*np.sin(2*ph) + .3*np.sin(3*ph) * (1 - x)
    return sig * np.sin(x * np.pi) ** .6 * .5
def purr(d):
    n = int(d*SR); tt = np.arange(n)/SR
    return noise(n, 30) * (.55 + .45*np.sin(2*np.pi*25*tt)) * np.minimum(1, np.minimum(tt, d - tt) * 6) * .9
def hiss(d=.8):
    n = int(d*SR); x = noise(n) - noise(n, 3); return x * np.sin(np.linspace(0, np.pi, n)) ** .4 * .5
def trill(): return np.concatenate([meow(.12, 700, 820), meow(.12, 760, 900), meow(.18, 820, 1000)])
pop = lambda: squeak(.08, 1500) * .8
if EP == "hamster":
    put(sfx, squeak(), u("intro", .7), .5)
    put(sfx, squeak(.25, 3100), c("held") - .5, .6)
    put(sfx, rattle(S["wheel"]["e"] - S["wheel"]["s"] - .3), u("wheel", .2), .5)
    for k in range(3): put(sfx, sneeze(), c("dust") + .35 + k * .9, .5)
    for k in range(10): put(sfx, squeak(.1, 2400 + 300 * (k % 3)), c("pair") + .2 + k * .17, .35)
    for k in range(5): put(sfx, bonk(), u("ball", 1 + k * 1.95), .4)
    put(sfx, ding(.6) * .4, u("sleep", (S["sleep"]["e"] - S["sleep"]["s"]) * .55), .3)
    for k in range(14): put(sfx, thunk(.08) * .6, c("teeth") + 1.2 + k * .14, .25)
elif EP == "cat":
    for s in segs:   # bubble pop when the translation appears
        if "bubble" in s: put(sfx, pop(), s["s"] + (s["e"] - s["s"]) * .35, .5)
    put(sfx, meow(), u("intro", 2.8), .45)
    put(sfx, meow(.4, 700, 950), u("up", 1.5), .4)
    put(sfx, trill(), u("hook", 1.2), .4)
    put(sfx, purr(S["quiver"]["e"] - S["quiver"]["s"]), u("quiver", 0), .35)
    for k in range(4): put(sfx, whoosh(.5) * .6, u("swish", .5 + k * 1.45), .4)
    for k in range(int((S["thump"]["e"] - S["thump"]["s"]) / .57)): put(sfx, thunk(.15), u("thump", .3 + k * .57), .5)
    put(sfx, hiss(), u("puff", .4), .55)
    put(sfx, meow(.5, 520, 560) * .6, u("tuck", 2.5), .3)
    put(sfx, purr(S["wrap"]["e"] - S["wrap"]["s"] + 1.2), u("wrap", 1.2), .4)
# --- voice + duck + mix ---
with wave.open(f"{D}/voice.wav") as w:
    v = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(float) / 32768; vr = w.getframerate()
v = np.interp(np.arange(int(len(v) * SR / vr)) / SR, np.arange(len(v)) / vr, v)
voice = np.zeros(N); voice[:min(N, len(v))] = v[:N]
lvl = np.convolve(np.abs(voice), np.ones(int(.15*SR))/(.15*SR), "same")
mix = voice * 1.05 + music * (1 - .55*np.clip(lvl/.05, 0, 1)) * .5 + sfx * .55
mix /= max(1., np.abs(mix).max() / .95)
st = np.repeat((mix * 32767).astype(np.int16)[:, None], 2, axis=1)
with wave.open(f"{D}/mix.wav", "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(st.tobytes())
print("mix", round(DUR, 2))
