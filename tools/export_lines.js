// Prints every spoken line with its voice as JSON, for tools/make_voices.py.
require('../src/core.js');
const C = require('../src/cast.js');
const out = {};
for (const id in C.LINES) { const [who, text] = C.LINES[id]; out[id] = { voice: C.CHARACTERS[who].voice, text }; }
process.stdout.write(JSON.stringify(out, null, 1));
