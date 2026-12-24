// Plays whole shifts with the scripted driver and prints what happened.
// Usage: node tools/botshift.js [seed ...]
const SF = require('../test/load.js');
const world = SF.World.build(7);
const seeds = process.argv.slice(2).map(Number);
for (const seed of seeds.length ? seeds : [1]) {
  const s = SF.Sim.create(seed, { world });
  const b = SF.Bot.create();
  const dt = 1 / 60;
  let steps = 0, bumps = 0;
  while (s.phase !== 'end' && steps < 60 * 700) {
    const inp = SF.Bot.drive(s, b, dt);
    SF.Sim.update(s, dt, inp);
    for (const e of s.events) if (e.type === 'bump') bumps++;
    steps++;
  }
  const sum = SF.Sim.summary(s);
  console.log('seed', seed, JSON.stringify(sum), 'bumps', bumps, 't', s.t.toFixed(1));
  console.log('  ', s.rides.map((r) => `${r.char}:${r.twist}:${r.stars}*:${r.t.toFixed(0)}s`).join(' '));
}
