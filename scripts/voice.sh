#!/bin/bash
# SaDina V0.13.2 (fixed in V0.14): start Kokoro (natural voices, free, runs on this Mac) in its own Terminal window.  Run:  npm run voice
# It installs what it needs the first time (a few minutes, about 1 GB), tells SaDina where the voices are (in .env), then runs.
# Leave the window open, like the Whisper one. Nothing leaves this Mac.
# Voices: April and James (US), Jennifer and David (UK), and Hindi.
set -e
cd "$(dirname "$0")/.."
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:$PATH"
DIR="$HOME/kokoro"

if ! command -v brew >/dev/null; then echo "Homebrew is needed first: https://brew.sh"; exit 1; fi
for t in git uv espeak-ng; do command -v "$t" >/dev/null || { echo "Installing $t..."; brew install "$t"; }; done
if [ ! -d "$DIR/.git" ]; then
  echo "Downloading Kokoro (once only)..."
  git clone --depth 1 https://github.com/remsky/Kokoro-FastAPI.git "$DIR"
fi
# Tell SaDina where the voices are, once.
touch .env
if ! grep -q '^TTS_BASE_URL=' .env; then
  printf '\nTTS_BASE_URL=http://127.0.0.1:8880/v1\nTTS_API_KEY=local\nTTS_MODEL=kokoro\n' >> .env
  echo "Added the voices to .env. Restart SaDina (control+C in its window, then npm start) so it uses them."
fi

echo ""
echo "Starting Kokoro. Leave this window open. SaDina finds it at http://127.0.0.1:8880"
cd "$DIR"
# V0.14: Kokoro's own add-ons (on 23 Nov it stopped with "No module named huggingface_hub" without this). Quick when already done.
echo "Checking Kokoro's add-ons..."; uv sync --extra cpu
if [ "$(uname -m)" = "arm64" ] && [ -x ./start-gpu_mac.sh ]; then exec ./start-gpu_mac.sh; else exec ./start-cpu.sh; fi
