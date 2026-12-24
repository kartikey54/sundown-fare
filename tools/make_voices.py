"""Generate every character line with Kokoro-82M, a small open voice model run locally.

Usage: python make_voices.py lines.json out_dir
Writes <id>.wav (24 kHz mono). encode_voices.sh turns them into small mp3 files.
Skips lines whose wav already exists, so it can resume.
"""
import json, os, sys
import numpy as np
import soundfile as sf
from mlx_audio.tts.utils import load_model

lines = json.load(open(sys.argv[1]))
out = sys.argv[2]
os.makedirs(out, exist_ok=True)
model = load_model(model_path="mlx-community/Kokoro-82M-bf16")
for i, (lid, d) in enumerate(lines.items()):
    path = os.path.join(out, lid + ".wav")
    if os.path.exists(path):
        continue
    voice = d["voice"]
    chunks = [np.array(r.audio) for r in model.generate(text=d["text"], voice=voice, lang_code=voice[0], speed=1.0)]
    audio = np.concatenate(chunks)
    sf.write(path, audio, 24000)
    print(i, lid, round(len(audio) / 24000, 2), flush=True)
