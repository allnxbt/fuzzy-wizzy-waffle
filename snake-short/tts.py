# Narration: one Gemini TTS clip per caption line -> build/voice.wav + build/lines.json (timings)
import json, base64, subprocess, sys, wave, time, os
LINES = [
 "Your corn snake already has a home in a glass tank.",
 "But at dusk, it rears up...",
 "and slips right out over the rim.",
 "Corn snakes roam at dusk,",
 "so you clip on a mesh lid.",
 "The mesh lets air through,",
 "and the clips hold it shut.",
 "That's the locking lid.",
]
GAP = 0.25; RATE = 24000
pcm = b""; timing = []; t = 0.0
def fetch(i, line):
    cache = f"build/line{i}.pcm"
    if os.path.exists(cache): return open(cache,"rb").read()
    for attempt in range(6):
        clip = request(line)
        if clip: open(cache,"wb").write(clip); return clip
        time.sleep(25)
    sys.exit("TTS failed")
def request(line):
    body = {"contents":[{"parts":[{"text": "Say in a calm, friendly, documentary narrator voice: " + line}]}],
            "generationConfig":{"responseModalities":["AUDIO"],
              "speechConfig":{"voiceConfig":{"prebuiltVoiceConfig":{"voiceName":"Charon"}}}}}
    out = subprocess.run(["curl","-s","-X","POST",
      "https://generativelanguage.googleapis.com/v1beta/models/" + os.environ.get("TTS_MODEL","gemini-2.5-flash-preview-tts") + ":generateContent",
      "-H","x-goog-api-key: dummy","-H","Content-Type: application/json","-d",json.dumps(body)],
      capture_output=True, check=True).stdout
    d = json.loads(out)
    try: return base64.b64decode(d["candidates"][0]["content"]["parts"][0]["inlineData"]["data"])
    except Exception: print(str(d)[:120]); return None
import array
def trim(clip, thr=500, pad=0.08):
    a = array.array("h", clip); n = len(a)
    loud = [k for k in range(0, n, 240) if max(abs(x) for x in a[k:k+240]) > thr]
    if not loud: return clip
    s = max(0, loud[0] - int(pad*RATE)); e = min(n, loud[-1] + 240 + int(pad*RATE))
    return a[s:e].tobytes()
for i, line in enumerate(LINES):
    clip = trim(fetch(i, line))
    dur = len(clip) / 2 / RATE
    timing.append({"text": line, "s": round(t, 3), "e": round(t + dur, 3)})
    pcm += clip + b"\0\0" * int(GAP * RATE); t += dur + GAP
    print(i, round(dur, 2))
with wave.open("build/voice.wav", "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE); w.writeframes(pcm)
json.dump(timing, open("build/lines.json", "w"), indent=1)
print("total", round(t, 2))
