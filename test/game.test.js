const test = require('node:test');
const assert = require('node:assert');
const SF = require('./load.js');

const world = SF.World.build(7);
const DT = 1 / 60;

function play(seed, maxT = 460) {
  const s = SF.Sim.create(seed, { world });
  const b = SF.Bot.create();
  let bumps = 0;
  while (s.phase !== 'end' && s.t < maxT) {
    SF.Sim.update(s, DT, SF.Bot.drive(s, b, DT));
    for (const e of s.events) if (e.type === 'bump') bumps++;
  }
  return { s, bumps };
}

function stopAt(s, x, y) {
  s.player.x = x; s.player.y = y; s.player.vx = 0; s.player.vy = 0;
  for (let i = 0; i < 40; i++) SF.Sim.update(s, DT, {});
}

test('city: every landmark sits on a road and can be reached from the depot', () => {
  const depot = world.landmark('depot');
  for (const l of world.landmarks) {
    assert.ok(world.drivable(world.tileAt(l.x, l.y)), l.name + ' is not on a road');
    if (l.id === 'depot') continue;
    const path = SF.findPath(world, depot.x, depot.y, l.x, l.y);
    assert.ok(path && path.length > 1, 'no route to ' + l.name);
  }
});

test('city: same seed builds the same city', () => {
  const a = SF.World.build(7), b = SF.World.build(7);
  assert.equal(a.buildings.length, b.buildings.length);
  assert.deepEqual(a.buildings.slice(0, 5), b.buildings.slice(0, 5));
  assert.ok(a.buildings.length > 300, 'city has ' + a.buildings.length + ' buildings');
});

test('city: traffic graph is one connected network with lights at crossings', () => {
  const seen = new Set([0]), stack = [0];
  while (stack.length) for (const n of world.nodes[stack.pop()].edges) if (!seen.has(n)) { seen.add(n); stack.push(n); }
  assert.equal(seen.size, world.nodes.length);
  assert.ok(world.nodes.filter((n) => n.lit).length > 40);
});

test('car: accelerates on a straight road and tops out near max speed', () => {
  const d = world.landmark('depot');
  const c = SF.Car.create(d.x + 24, 40 * 48, -Math.PI / 2);
  for (let i = 0; i < 60 * 2.5; i++) SF.Car.step(c, { throttle: 1 }, world, DT, [], []);
  assert.ok(c.speed > 300 && c.speed <= SF.Car.CAR.maxSpeed + 1, 'speed ' + c.speed);
});

test('car: handbrake turns grip into a slide', () => {
  const c = SF.Car.create(20 * 48, 31 * 48, 0);
  c.vx = 330;
  let slid = false;
  for (let i = 0; i < 40; i++) { SF.Car.step(c, { throttle: 0.6, steer: 1, handbrake: true }, world, DT, [], []); if (c.drifting) slid = true; }
  assert.ok(slid, 'no slide');
});

test('car: cannot drive through a building, and the hit is reported as a bump', () => {
  const b = world.buildings.find((x) => x.district === 'downtown' && x.w > 60 && x.h > 60);
  const c = SF.Car.create(b.x - 40, b.y + b.h / 2, 0);
  c.vx = 300;
  const ev = [];
  for (let i = 0; i < 60; i++) SF.Car.step(c, { throttle: 1 }, world, DT, [], ev);
  assert.ok(c.x < b.x + 2, 'car went inside the building');
  assert.ok(ev.some((e) => e.type === 'bump' && e.what === 'wall'));
});

test('traffic: cars keep moving over a minute and stop at red lights', () => {
  const rnd = SF.rng(5);
  const cars = SF.Traffic.spawn(world, rnd, 30, null);
  const start = cars.map((c) => [c.x, c.y]);
  let stoppedAtRed = 0;
  for (let i = 0; i < 60 * 60; i++) {
    SF.Traffic.step(world, cars, null, i * DT, DT, rnd, []);
    for (const c of cars) if (c.speed < 5 && c.path[0].stopLine && world.nodes[c.path[0].node].lit) stoppedAtRed++;
  }
  const moved = cars.filter((c, i) => Math.hypot(c.x - start[i][0], c.y - start[i][1]) > 200).length;
  assert.ok(moved >= 27, moved + ' of 30 cars moved');
  assert.ok(stoppedAtRed > 0);
  for (const c of cars) assert.ok(world.drivable(world.tileAt(c.x, c.y)), 'car left the road');
});

test('fares: a passenger boards only after the taxi stops next to them', () => {
  const s = SF.Sim.create(11, { world });
  for (let i = 0; i < 200; i++) SF.Sim.update(s, DT, {});
  const h = s.hails[0];
  assert.equal(h.char, 'rosa');
  // rolling past at speed: no pickup
  s.player.x = h.from.x - 40; s.player.y = h.from.y; s.player.vx = 200; s.player.vy = 0; s.player.a = 0;
  SF.Sim.update(s, DT, { throttle: 1 });
  assert.equal(s.ride, null);
  stopAt(s, h.from.x, h.from.y);
  assert.ok(s.ride && s.ride.hail.char === 'rosa');
});

test('fares: errand needs both stops, then pays and rates', () => {
  const s = SF.Sim.create(11, { world });
  for (let i = 0; i < 200; i++) SF.Sim.update(s, DT, {});
  const h = s.hails[0];
  stopAt(s, h.from.x, h.from.y);
  stopAt(s, h.to.x, h.to.y); // market first: does not count
  assert.ok(s.ride && s.ride.stage === 0);
  stopAt(s, h.via.x, h.via.y);
  assert.equal(s.ride.stage, 1);
  stopAt(s, h.to.x, h.to.y);
  assert.equal(s.ride, null);
  assert.equal(s.rides.length, 1);
  assert.ok(s.money >= 34);
  assert.equal(s.storyIdx, 1);
});

test('moods: fragile cargo loses records on bumps; quiet rider hates the radio; scenic needs the sea', () => {
  const mk = (twist, extra) => ({ hail: Object.assign({ twist, kind: 'story', fare: 30, scenic: 6 }, extra || {}), t: 20, par: 30, bumps: 0, cargo: 5, scenic: 0, thrill: 0, radioOn: 0, horns: 0, timer: 5 });
  const s = { };
  const fragile = mk('fragile'); fragile.cargo = 2; fragile.bumps = 3;
  assert.equal(SF.Sim.rate(s, fragile), 2);
  const quiet = mk('quiet'); quiet.radioOn = 6; quiet.horns = 1;
  assert.equal(SF.Sim.rate(s, quiet), 2);
  const scenic = mk('scenic'); scenic.scenic = 6;
  assert.equal(SF.Sim.rate(s, scenic), 5);
  const noSea = mk('scenic');
  assert.equal(SF.Sim.rate(s, noSea), 2.5);
  const late = mk('rush'); late.timer = -1;
  assert.equal(SF.Sim.rate(s, late), 1.5);
});

test('shift: same seed and same driving give the same evening', () => {
  const a = play(21).s, b = play(21).s;
  assert.equal(a.phase, 'end');
  assert.equal(a.money, b.money);
  assert.deepEqual(a.rides.map((r) => [r.char, r.stars, r.total]), b.rides.map((r) => [r.char, r.stars, r.total]));
  assert.equal(a.player.x, b.player.x);
  assert.equal(a.traffic[5].x, b.traffic[5].x);
});

test('shift: the scripted driver works a full evening on several seeds and lights the beacon on most', () => {
  let beacons = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const { s } = play(seed);
    assert.equal(s.phase, 'end');
    assert.ok(s.rides.length >= 6, 'seed ' + seed + ' only ' + s.rides.length + ' rides');
    assert.ok(s.rides.filter((r) => r.kind === 'story').length >= 3, 'seed ' + seed + ' story rides');
    if (s.beacon) beacons++;
  }
  assert.ok(beacons >= 4, 'beacon lit on ' + beacons + ' of 6');
});

test('shift: parking all evening earns nothing and ends at 9 PM', () => {
  const s = SF.Sim.create(9, { world, traffic: 10 });
  while (s.phase !== 'end') SF.Sim.update(s, DT * 4, {});
  assert.equal(s.money, 0);
  assert.equal(s.endReason, 'time');
  assert.equal(SF.Sim.clockText(s.t), '9:00 PM');
});

test('cast: every spoken line has a voice file and every character has a voice', () => {
  const fs = require('fs'), path = require('path');
  for (const id in SF.Cast.LINES) {
    const [who] = SF.Cast.LINES[id];
    assert.ok(SF.Cast.CHARACTERS[who].voice, who);
    assert.ok(fs.existsSync(path.join(__dirname, '..', 'voices', id + '.mp3')), 'missing voices/' + id + '.mp3');
  }
});

test('story: Rosa always opens, the rest come in a different order on different evenings', () => {
  const orders = new Set();
  for (let seed = 1; seed <= 8; seed++) {
    const s = SF.Sim.create(seed, { world });
    assert.equal(s.storyOrder[0], 0);
    orders.add(s.storyOrder.join(','));
  }
  assert.ok(orders.size >= 4, orders.size + ' different orders');
});

test('story: if you ignore a story passenger, the next one calls anyway and you choose who goes first', () => {
  const s = SF.Sim.create(3, { world, traffic: 0 });
  while (s.t < 60) SF.Sim.update(s, DT, {});
  const stories = s.hails.filter((h) => h.kind === 'story');
  assert.equal(stories.length, 2);
});

test('story: a passenger kept waiting rates the ride lower', () => {
  const base = { hail: { twist: 'fragile', kind: 'story', fare: 30 }, t: 20, par: 30, bumps: 0, cargo: 5, scenic: 0, thrill: 0, radioOn: 0, horns: 0, waited: 10 };
  const kept = Object.assign({}, base, { waited: 120 });
  assert.equal(SF.Sim.rate({}, base), 5);
  assert.equal(SF.Sim.rate({}, kept), 3.5);
});

test('radio: one press turns any station off, the next press tunes the other station', () => {
  const s = SF.Sim.create(2, { world, traffic: 0 });
  assert.equal(s.radio, 1);
  SF.Sim.update(s, DT, { radio: true }); assert.equal(s.radio, 0);
  SF.Sim.update(s, DT, { radio: true }); assert.equal(s.radio, 2);
  SF.Sim.update(s, DT, { radio: true }); assert.equal(s.radio, 0);
  SF.Sim.update(s, DT, { radio: true }); assert.equal(s.radio, 1);
});

test('challenge: each evening has one extra goal, checked at the end', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 12; seed++) seen.add(SF.Sim.create(seed, { world, traffic: 0 }).challenge.id);
  assert.equal(seen.size, SF.Sim.CHALLENGES.length);
  const s = SF.Sim.create(6, { world, traffic: 0 });
  s.money = 450;
  const money = SF.Sim.CHALLENGES.find((c) => c.id === 'money');
  assert.ok(money.done(s));
});

test('ratings: the drop-off card explains every lost star', () => {
  const r = { hail: { twist: 'regular', kind: 'story', fare: 20 }, t: 40, par: 30, bumps: 2, cargo: 5, scenic: 0, thrill: 0, radioOn: 0, horns: 0, waited: 75 };
  const d = SF.Sim.rateDetail({}, r);
  assert.equal(d.why.length, 3);
  assert.ok(d.why[0].startsWith('Bumps x2'));
  assert.ok(d.why.some((w) => w.startsWith('Slow by 10 s')));
  assert.ok(d.why.some((w) => w.startsWith('Kept waiting 75 s')));
  const perfect = SF.Sim.rateDetail({}, Object.assign({}, r, { t: 20, bumps: 0, waited: 5 }));
  assert.deepEqual(perfect, { stars: 5, why: [] });
});
