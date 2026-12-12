# One-shot narration: the whole script in ONE Gemini TTS request (one model, one voice -> consistent delivery),
# then word timings from a Gemini transcription pass. Writes ep/<name>/voice.wav and lines.json.
import json, base64, subprocess, sys, wave, os, re, array
EP = sys.argv[1]; D = f"ep/{EP}"; VOICE = sys.argv[2] if len(sys.argv) > 2 else "Sadachbia"
SEG = json.load(open(f"{D}/script.json")); RATE = 24000
def call(model, body):
    out = subprocess.run(["curl", "-s", "-X", "POST", f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
        "-H", "x-goog-api-key: dummy", "-H", "Content-Type: application/json", "-d", "@-"], input=json.dumps(body).encode(), capture_output=True).stdout
    return json.loads(out)
pcm_path = f"{D}/voice.pcm"
if not os.path.exists(pcm_path):
    # paragraph breaks between segments give natural pauses
    text = "\n\n".join(s["text"] for s in SEG)
    for model in ["gemini-2.5-pro-preview-tts", "gemini-2.5-flash-preview-tts", "gemini-3.1-flash-tts-preview", "gemini-3.8-flash-tts"]:
        d = call(model, {"contents": [{"parts": [{"text": text}]}], "generationConfig": {"responseModalities": ["AUDIO"],
              "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": VOICE}}}}})
        try:
            open(pcm_path, "wb").write(base64.b64decode(d["candidates"][0]["content"]["parts"][0]["inlineData"]["data"])); print("voice via", model); break
        except Exception: print(model, str(d)[:120])
    else: sys.exit("no TTS available")
pcm = open(pcm_path, "rb").read()
with wave.open(f"{D}/voice.wav", "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE); w.writeframes(pcm)
# word timings: ask for JSON from a transcription model (cached in words.json)
if not os.path.exists(f"{D}/words.json"):
  if True:
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", f"{D}/voice.wav", "-ac", "1", "-b:a", "48k", f"{D}/v.mp3"], check=True)
    b64 = base64.b64encode(open(f"{D}/v.mp3", "rb").read()).decode()
    prompt = ('Transcribe this narration word by word. Return ONLY JSON: a list of {"w": word, "s": start_seconds, "e": end_seconds} '
              'with times in seconds as decimal numbers (e.g. 63.42, never minutes). Be precise to 0.05 s.')
    d = call("gemini-3.5-flash-lite", {"contents": [{"parts": [{"inline_data": {"mime_type": "audio/mp3", "data": b64}}, {"text": prompt}]}],
              "generationConfig": {"responseMimeType": "application/json"}})
    json.dump(json.loads(d["candidates"][0]["content"]["parts"][0]["text"]), open(f"{D}/words.json", "w"))
words = json.load(open(f"{D}/words.json"))
for i, w in enumerate(words):        # some entries come back without an end time: use the next word's start
    w["s"] = float(w["s"]); w["e"] = float(w.get("e", words[i + 1]["s"] if i + 1 < len(words) else w["s"] + .35))
    w["e"] = min(w["e"], w["s"] + .9)
# align words to segments in order
norm = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())
lines = []; wi = 0
for s in SEG:
    toks = [norm(x) for x in s["text"].split() if norm(x)]
    start = None; seg_words = []
    for tk in toks:
        # advance to the next matching word (tolerate small transcription differences)
        j = wi
        while j < len(words) and j < wi + 4 and norm(words[j]["w"]) != tk: j += 1
        if j < len(words) and j < wi + 4: wi = j
        if wi < len(words):
            seg_words.append({"w": words[wi]["w"], "s": float(words[wi]["s"]), "e": float(words[wi]["e"])}); wi += 1
    seg = {**s, "s": seg_words[0]["s"], "e": seg_words[-1]["e"], "words": seg_words}
    lines.append(seg)
json.dump(lines, open(f"{D}/lines.json", "w"), indent=1)
print("duration", round(len(pcm) / 2 / RATE, 2))
for l in lines: print(l["id"], round(l["s"], 2), round(l["e"], 2), len(l["words"]))

# --- snap segment boundaries to real silences in the audio, then rescale each segment's word times ---
import numpy as np
a = np.frombuffer(pcm, np.int16).astype(float); w = int(.02 * RATE)
loud = np.array([np.abs(a[k:k + w]).max() for k in range(0, len(a) - w, w)]) > 700
sil = []; run = 0                                   # (silence start, silence end) pairs
for i, l in enumerate(loud):
    if not l: run += 1
    else:
        if run * .02 >= .25: sil.append(((i - run) * .02, i * .02))
        run = 0
first_sound = next(i for i, l in enumerate(loud) if l) * .02
for k, seg in enumerate(lines):
    ns = first_sound if k == 0 else lines[k - 1]["e_snap_next"]
    cands = [g for g in sil if seg["e"] - 1.3 <= g[0] <= seg["e"] + .15]
    ne, nxt = (cands[-1][0], cands[-1][1]) if cands and k < len(lines) - 1 else (len(a) / RATE - .05, None)
    if k == len(lines) - 1: ne = (len(loud) - next(i for i, l in enumerate(loud[::-1]) if l)) * .02   # end of the last sound
    os_, oe = seg["s"], seg["e"]
    for wd in seg["words"]:
        wd["s"] = round(ns + (wd["s"] - os_) / max(.01, oe - os_) * (ne - ns), 3)
        wd["e"] = round(ns + (wd["e"] - os_) / max(.01, oe - os_) * (ne - ns), 3)
    seg["s"], seg["e"] = round(ns, 3), round(ne, 3); seg["e_snap_next"] = nxt if nxt else ne
for seg in lines: seg.pop("e_snap_next", None)
json.dump(lines, open(f"{D}/lines.json", "w"), indent=1)
print("snapped:"); [print(" ", l["id"], l["s"], l["e"]) for l in lines]
