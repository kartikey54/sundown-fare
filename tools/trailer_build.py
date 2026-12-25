"""Builds the trailer mp4 from the captured frames, the voice log, the radio bed,
the narration and two end cards. The narration is spoken by Kokoro-82M (open voice model, Apache 2.0)
and must already be in <trailer_dir> as n0.wav, build.wav and end.wav.
Usage: python3 tools/trailer_build.py <trailer_dir> <out.mp4>"""
import json, os, subprocess, sys
D = sys.argv[1]; OUT = sys.argv[2]
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FPS = 30
def run(*a): subprocess.run(a, check=True)
def dur(p): return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p], capture_output=True, text=True).stdout)

frames = sorted(f for f in os.listdir(os.path.join(D, 'frames')) if f.endswith('.jpg'))
game_len = len(frames) / FPS
NARR = {
  'n0': "Sundown Fare. One evening. One taxi. Everyone needs a ride.",
  'build': "No engine, and no image files. Everything is drawn in code, the sound effects and radio music are synthesized live, and a scripted driver plays whole evenings in the tests.",
  'end': "Sundown Fare. Play it free in your browser.",
}
for k in NARR:
    if not os.path.exists(os.path.join(D, k + '.wav')): sys.exit('missing narration: ' + k + '.wav says "' + NARR[k] + '"')
card_len = {'build': dur(os.path.join(D, 'build.wav')) + 1.4, 'end': dur(os.path.join(D, 'end.wav')) + 2.2}

# end cards
from_shot = 'file://' + os.path.join(REPO, 'docs', 'screen-3-dusk.jpg')
js = """
const { chromium } = require('/Users/zach/tools-pw/node_modules/playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
for (const c of ['build', 'end']) { await p.goto('file://%s/tools/card.html?card=' + c + '&img=' + encodeURIComponent('%s')); await p.waitForTimeout(400); await p.screenshot({ path: '%s/card-' + c + '.png' }); }
await b.close(); })();""" % (REPO, from_shot, D)
run('node', '-e', js)

# video: gameplay frames, then the cards
run('ffmpeg', '-loglevel', 'error', '-y', '-framerate', str(FPS), '-i', os.path.join(D, 'frames', 'f%05d.jpg'),
    '-vf', 'scale=1920:1080,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-r', str(FPS), os.path.join(D, 'game.mp4'))
parts = [os.path.join(D, 'game.mp4')]
for c in ['build', 'end']:
    p = os.path.join(D, 'card-' + c + '.mp4')
    run('ffmpeg', '-loglevel', 'error', '-y', '-loop', '1', '-t', '%.2f' % card_len[c], '-i', os.path.join(D, 'card-' + c + '.png'),
        '-vf', 'scale=1920:1080,format=yuv420p,fade=t=in:st=0:d=0.4', '-c:v', 'libx264', '-crf', '20', '-r', str(FPS), p)
    parts.append(p)
with open(os.path.join(D, 'parts.txt'), 'w') as f:
    for p in parts: f.write("file '%s'\n" % p)
run('ffmpeg', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', os.path.join(D, 'parts.txt'), '-c', 'copy', os.path.join(D, 'video.mp4'))
total = game_len + card_len['build'] + card_len['end']

# audio: radio bed under the gameplay, voices where they were spoken, narration on the title and the cards
voices = json.load(open(os.path.join(D, 'voices.json')))
inputs = ['-f', 's16le', '-ar', '44100', '-ac', '1', '-stream_loop', '-1', '-i', os.path.join(D, 'radio.s16')]
filters = ['[0]atrim=0:%.2f,volume=0.16,afade=t=out:st=%.2f:d=1.5[bed]' % (game_len, game_len - 1.5)]
labels = ['[bed]']
def add(path, at, vol, i):
    inputs.extend(['-i', path])
    filters.append('[%d]volume=%.2f,adelay=%d|%d,aresample=44100[a%d]' % (i, vol, at * 1000, at * 1000, i))
    labels.append('[a%d]' % i)
i = 1
for v in voices:
    at = v['out'] / FPS + 0.05
    if at > game_len - 0.5: continue
    add(os.path.join(REPO, 'voices', v['id'] + '.mp3'), at, 1.0, i); i += 1
add(os.path.join(D, 'n0.wav'), 0.4, 1.0, i); i += 1
add(os.path.join(D, 'build.wav'), game_len + 0.5, 1.0, i); i += 1
add(os.path.join(D, 'end.wav'), game_len + card_len['build'] + 0.5, 1.0, i); i += 1
filters.append('%samix=inputs=%d:normalize=0:duration=longest,atrim=0:%.2f,loudnorm=I=-16:TP=-1.5[out]' % (''.join(labels), len(labels), total))
run('ffmpeg', '-loglevel', 'error', '-y', *inputs, '-filter_complex', ';'.join(filters), '-map', '[out]', '-ar', '48000', '-c:a', 'aac', '-b:a', '160k', os.path.join(D, 'audio.m4a'))
run('ffmpeg', '-loglevel', 'error', '-y', '-i', os.path.join(D, 'video.mp4'), '-i', os.path.join(D, 'audio.m4a'), '-c:v', 'copy', '-c:a', 'copy', '-shortest', '-movflags', '+faststart', OUT)
print('trailer', OUT, 'length %.1f s' % total, 'voices', len(voices))
