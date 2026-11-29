#!/bin/bash
# SaDina V0.12: start Whisper (speech to text) on this Mac, in its own Terminal window.  Run:  npm run whisper
# It installs Whisper and ffmpeg if needed, downloads the speech model once (about 1.6 GB), tells SaDina where Whisper is
# (in .env), and then runs Whisper. Leave the window open. Recordings never leave this Mac.
set -e
cd "$(dirname "$0")/.."
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
MODEL="$HOME/whisper/ggml-large-v3-turbo.bin"

if ! command -v whisper-server >/dev/null || ! command -v ffmpeg >/dev/null; then
  echo "Installing Whisper and ffmpeg (a few minutes)..."
  brew install whisper-cpp ffmpeg
fi
if [ ! -s "$MODEL" ]; then
  echo "Downloading the speech model (about 1.6 GB, once only)..."
  mkdir -p "$HOME/whisper"
  curl -L --fail -o "$MODEL.part" https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo.bin
  mv "$MODEL.part" "$MODEL"
fi
# Tell SaDina where Whisper is, once. Remove the old "send no language" line from V0.11: V0.12 handles Fijian itself.
touch .env
if ! grep -q '^STT_BASE_URL=' .env; then
  printf '\nSTT_BASE_URL=http://127.0.0.1:8080/v1\nSTT_API_KEY=local\nSTT_MODEL=whisper\n' >> .env
  echo "Added Whisper to .env. Restart SaDina (control+C, then npm start) so it uses it."
fi
sed -i '' '/^STT_SEND_LANGUAGE=0$/d' .env 2>/dev/null || true

echo ""
echo "Starting Whisper. Leave this window open. SaDina finds it at http://127.0.0.1:8080"
# -l auto: work out the language (Whisper has no Fijian code; it hears it as the nearest language, helped by SaDina's word hints)
# -nf: no "fallback" retries, which made long hints loop forever on phone recordings
# --convert: turn phone audio (webm, m4a) into what Whisper reads, using ffmpeg
exec whisper-server -m "$MODEL" --host 127.0.0.1 --port 8080 -l auto -nf --convert --inference-path /v1/audio/transcriptions
