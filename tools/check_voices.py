"""Listen to every voice line with a speech-to-text model and compare it with the script.

Usage: python check_voices.py lines.json wav_dir
Prints a word-match score per line; anything under 0.8 needs a fresh take.
"""
import json, os, re, sys
from mlx_audio.stt.utils import load_model

lines = json.load(open(sys.argv[1]))
model = load_model("mlx-community/whisper-large-v3-turbo")
norm = lambda s: re.findall(r"[a-z']+", s.lower())
bad = 0
for lid, d in lines.items():
    out = model.generate(os.path.join(sys.argv[2], lid + ".wav"))
    heard = norm(out.text)
    want = norm(d["text"])
    hit = sum(1 for w in want if w in heard) / max(1, len(want))
    flag = "" if hit >= 0.8 else "  <-- check"
    bad += hit < 0.8
    print(f"{hit:.2f} {lid}: {out.text.strip()}{flag}", flush=True)
print("lines under 0.8:", bad)
