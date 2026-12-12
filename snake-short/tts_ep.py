# Narration for an episode: one TTS clip per segment of ep/<name>/script.json.
# Writes ep/<name>/voice.wav and ep/<name>/lines.json with per-segment timing plus an estimated claim/answer split.
import json, base64, subprocess, sys, wave, time, os, array
EP = sys.argv[1]; D = f"ep/{EP}"
SEG = json.load(open(f"{D}/script.json"))
RATE = 24000; GAP = 0.45
MODELS = ["gemini-2.5-flash-preview-tts", "gemini-3.8-flash-tts", "gemini-3.1-flash-tts-preview", "gemini-2.5-pro-preview-tts"]
STYLE = ""   # some TTS models read instructions aloud, so send only the text

def request(model, text):
    body = {"contents": [{"parts": [{"text": STYLE + text}]}],
            "generationConfig": {"responseModalities": ["AUDIO"],
              "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": "Puck"}}}}}
    out = subprocess.run(["curl", "-s", "-X", "POST",
        f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
        "-H", "x-goog-api-key: dummy", "-H", "Content-Type: application/json", "-d", json.dumps(body)],
        capture_output=True).stdout
    try:
        d = json.loads(out); return base64.b64decode(d["candidates"][0]["content"]["parts"][0]["inlineData"]["data"])
    except Exception:
        print("  ", model, str(out[:140])); return None

def fetch(i, text):
    cache = f"{D}/seg{i}.pcm"
    if os.path.exists(cache): return open(cache, "rb").read()
    for attempt in range(3):
        for m in MODELS:
            clip = request(m, text)
            if clip: open(cache, "wb").write(clip); print(f"seg{i} via {m}"); return clip
        time.sleep(30)
    sys.exit(f"TTS failed on segment {i}")

def trim(clip, thr=500, pad=0.06):
    a = array.array("h", clip); n = len(a)
    loud = [k for k in range(0, n, 240) if max(abs(x) for x in a[k:k+240]) > thr]
    if not loud: return clip
    return a[max(0, loud[0] - int(pad*RATE)): min(n, loud[-1] + 240 + int(pad*RATE))].tobytes()

pcm = b""; t = 0.0; lines = []
for i, s in enumerate(SEG):
    clip = trim(fetch(i, s["text"])); dur = len(clip) / 2 / RATE
    seg = {"id": s["id"], "text": s["text"], "s": round(t, 3), "e": round(t + dur, 3)}
    if "claim" in s:   # estimate when the claim sentence ends (by character share, with a little lead)
        seg["claimEnd"] = round(t + dur * len(s["claim"]) / len(s["text"]) * 1.02, 3)
    lines.append(seg)
    pcm += clip + b"\0\0" * int(GAP * RATE); t += dur + GAP
with wave.open(f"{D}/voice.wav", "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE); w.writeframes(pcm)
json.dump(lines, open(f"{D}/lines.json", "w"), indent=1)
print("total", round(t, 2))
