// Loads the pure game modules into Node, in the same order as index.html.
for (const f of ['core', 'world', 'cast', 'car', 'traffic', 'sim', 'bot']) require('../src/' + f + '.js');
module.exports = globalThis.SF;
