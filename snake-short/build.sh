#!/usr/bin/env bash
# Full pipeline: narration -> music/SFX mix -> frame render -> final mp4
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p build
[ -e node_modules/playwright ] || ln -s "$(npm root -g)/playwright" node_modules/playwright
[ -f build/voice.wav ] || python3 tts.py      # needs Gemini TTS access; cached after first run
python3 audio.py
node render.mjs
ffmpeg -loglevel error -y -i build/video.mp4 -i build/mix.wav -c:v copy -c:a aac -b:a 192k -shortest scene1.mp4
echo "done -> scene1.mp4"
