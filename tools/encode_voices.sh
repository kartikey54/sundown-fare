#!/bin/sh
# Turn generated wav lines into small mono mp3 files, trimmed and level-matched.
# Usage: tools/encode_voices.sh <wav_dir> <out_dir>
set -e
mkdir -p "$2"
for f in "$1"/*.wav; do
  id=$(basename "$f" .wav)
  ffmpeg -loglevel error -y -i "$f" -af "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,loudnorm=I=-18:TP=-2" -ar 24000 -ac 1 -b:a 40k "$2/$id.mp3"
done
