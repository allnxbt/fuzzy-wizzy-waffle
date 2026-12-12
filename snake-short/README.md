# Snake tank short — scene 1 ("the locking lid")

Vertical 1080x1920 cartoon short, built with three.js (rendering), Python (narration, music, SFX, mixing) and ffmpeg (encoding).

- `scene.js`: the scene and its timeline. Every beat is keyed to the narration timings in `build/lines.json`.
- `tts.py`: narration with Gemini TTS, one clip per caption line, writes `build/voice.wav` and `build/lines.json`
- `audio.py`: procedural plucked-guitar music bed, SFX (lid thud, clip snaps, bonk, pop), ducking, writes `build/mix.wav`
- `render.mjs`: headless Chromium renders each frame at a locked time and pipes the frames into ffmpeg
- `build.sh`: runs the whole pipeline and writes `scene1.mp4`

Preview: `npm i`, then `python3 -m http.server`, open `index.html` and click to play with sound.
