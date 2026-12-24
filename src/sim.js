// SUNDOWN FARE: one evening shift. The clock, fares, passengers and their
// moods, scoring, gulls and the finale. Pure code: no browser APIs, so the
// whole shift can be played by a bot in Node tests.
(function (root) {
  'use strict';
  const SF = root.SF;
  const C = () => SF.Cast;

  const SHIFT = 420;              // real seconds from 18:00 to 21:00
  const SUNSET_T = SHIFT * (100 / 180); // 19:40
  const LATE_T = SHIFT * (150 / 180);   // 20:30
  const FINALE_AT = SHIFT * (135 / 180); // 20:15: the finale call comes in no matter what
  const STOP_SPEED = 34, ZONE = 62, BOARD_TIME = 0.45;

  function rushTime(len) { return len / 185 + 12; }

  // One extra goal per evening, picked by the seed.
  const CHALLENGES = [
    { id: 'money', text: 'Earn $400', done: (s) => s.money >= 400 },
    { id: 'streak', text: 'Three five-star rides in a row', done: (s) => s.bestStreak >= 3 },
    { id: 'story', text: 'Drive all seven story passengers', done: (s) => s.rides.filter((r) => r.kind !== 'regular').length >= 7 },
    { id: 'careful', text: 'Fewer than 8 bumps all evening', done: (s) => s.phase === 'end' && s.bumps < 8 && s.rides.length >= 5 },
    { id: 'early', text: 'Light the beacon before 8:40', done: (s) => s.beacon && s.beaconAt <= SHIFT * (160 / 180) },
    { id: 'drift', text: 'Slide for 20 seconds in total', done: (s) => s.drift >= 20 },
  ];

  function clockMinutes(t) { return 18 * 60 + (SF.clamp(t, 0, SHIFT) / SHIFT) * 180; }
  function clockText(t) {
    const m = Math.floor(clockMinutes(t)), h = Math.floor(m / 60), mm = m % 60;
    return (h > 12 ? h - 12 : h) + ':' + String(mm).padStart(2, '0') + ' PM';
  }

  function curbSpot(world, x, y) {
    // where a waiting passenger stands: the nearest pavement next to the road
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const r of [56, 64, 76]) for (const [dx, dy] of dirs) {
      const v = world.tileAt(x + dx * r, y + dy * r);
      const T = world.T_TYPES;
      if (v === T.LAND || v === T.PARK || v === T.SAND) return { x: x + dx * (r - 8), y: y + dy * (r - 8) };
    }
    return { x: x + 40, y };
  }

  function place(world, id) {
    const l = world.landmark(id);
    return { x: l.x, y: l.y, name: l.name, id };
  }

  function create(seed, opts) {
    opts = opts || {};
    const world = opts.world || SF.World.build(7);
    const rnd = SF.rng(seed || 1);
    const depot = world.landmark('depot');
    const player = SF.Car.create(depot.x + 24, depot.y + 40, -Math.PI / 2);
    const s = {
      seed, rnd, world, t: 0, phase: 'play', player,
      traffic: SF.Traffic.spawn(world, rnd, opts.traffic != null ? opts.traffic : 38, player),
      gulls: makeGulls(world, rnd), hails: [], ride: null, money: 0, rides: [], storyIdx: 0, storySpawned: 0, nextStoryAt: 1.5,
      storyOrder: [0].concat(shuffle([1, 2, 3, 4, 5], rnd)), lastStation: 1, bumps: 0,
      finale: null, beacon: false, streak: 0, bestStreak: 0, radio: 1, events: [], said: {}, style: 0,
      nearCd: {}, nextRegularAt: 22, hailId: 0, fireworksT: 0, endReason: null, distance: 0, drift: 0,
      tutorial: opts.tutorial !== false, beaconAt: null,
    };
    s.challenge = CHALLENGES[(seed >>> 0) % CHALLENGES.length];
    say(s, 'lou_intro', 0.6);
    return s;
  }

  function shuffle(a, rnd) {
    for (let i = a.length - 1; i > 0; i--) { const j = rnd.int(i + 1); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  function makeGulls(world, rnd) {
    const out = [];
    const spots = [];
    for (let i = 0; i < 9; i++) spots.push({ x: (30 + i * 6.5 + rnd() * 2) * world.T, y: (61 + rnd() * 1.2) * world.T });
    spots.push({ x: 7 * world.T, y: 63 * world.T }, { x: 17 * world.T, y: 62 * world.T }, { x: 47 * world.T, y: 26.5 * world.T }, { x: 88 * world.T, y: 22 * world.T });
    spots.forEach((p, f) => {
      const n = 3 + rnd.int(4);
      for (let i = 0; i < n; i++) {
        const hx = p.x + rnd.range(-30, 30), hy = p.y + rnd.range(-20, 20);
        out.push({ x: hx, y: hy, hx, hy, z: 0, vx: 0, vy: 0, state: 'sit', t: rnd() * 5, flock: f, a: rnd() * 6.28 });
      }
    });
    return out;
  }

  // queue a spoken line (with optional delay in seconds)
  function say(s, id, delay) {
    if (!C().LINES[id]) return;
    s.events.push({ type: 'voice', id, delay: delay || 0 });
  }

  function newHail(s, def, kind) {
    const w = s.world;
    // story passengers can start or end at a few places, picked per evening
    const pickId = (v) => (Array.isArray(v) ? s.rnd.pick(v) : v);
    const from = def.from.x != null ? def.from : place(w, pickId(def.from));
    const to = def.to.x != null ? def.to : place(w, pickId(def.to));
    const via = def.via ? place(w, def.via) : null;
    const h = {
      id: ++s.hailId, kind, char: def.char, twist: def.twist, fare: def.fare, hint: def.hint, scenic: def.scenic || 0,
      from, to, via, spot: curbSpot(w, from.x, from.y), born: s.t, expires: kind === 'regular' ? s.t + 80 : Infinity,
    };
    s.hails.push(h);
    s.events.push({ type: 'hail', hail: h });
    return h;
  }

  function randomPoint(s) {
    const w = s.world, r = s.rnd;
    if (r() < 0.55) { const l = r.pick(w.landmarks.filter((l) => l.id !== 'depot')); return { x: l.x, y: l.y, name: l.name, id: l.id }; }
    for (let k = 0; k < 20; k++) {
      const A = r.pick(w.nodes);
      if (!A.edges.length) continue;
      const B = w.nodes[r.pick(A.edges)];
      const t = r.range(0.3, 0.7);
      const x = SF.lerp(A.x, B.x, t), y = SF.lerp(A.y, B.y, t);
      if (w.drivable(w.tileAt(x, y))) return { x, y, name: w.placeName(x, y), id: 'pt' + k };
    }
    return { x: w.landmarks[1].x, y: w.landmarks[1].y, name: w.landmarks[1].name, id: w.landmarks[1].id };
  }

  function spawnRegular(s) {
    const p = s.player;
    for (let k = 0; k < 30; k++) {
      const from = randomPoint(s), to = randomPoint(s);
      const d = Math.hypot(to.x - from.x, to.y - from.y);
      if (d < 1200 || d > 3600) continue;
      const dp = Math.hypot(from.x - p.x, from.y - p.y);
      if (dp < 300 || dp > 2600) continue;
      if (s.hails.some((h) => Math.hypot(h.from.x - from.x, h.from.y - from.y) < 300)) continue;
      const ch = s.rnd.pick(C().REGULARS);
      const hint = { thrill: 'Wants speed and slides', fragile: 'Fragile cakes: avoid bumps', rush: 'In a hurry: beat the clock' }[C().REGULAR_TWIST[ch]];
      return newHail(s, { char: ch, from, to, twist: C().REGULAR_TWIST[ch] || 'regular', fare: Math.round(10 + d / 130), hint }, 'regular');
    }
    return null;
  }

  function target(s) {
    if (!s.ride) return null;
    return s.ride.stage === 0 ? s.ride.hail.via : s.ride.hail.to;
  }

  function startRide(s, h) {
    s.hails.splice(s.hails.indexOf(h), 1);
    const w = s.world;
    const goal = h.via || h.to;
    const p1 = SF.findPath(w, h.from.x, h.from.y, goal.x, goal.y) || [];
    let len = SF.pathLength(p1);
    if (h.via) len += SF.pathLength(SF.findPath(w, h.via.x, h.via.y, h.to.x, h.to.y) || []);
    const par = len / 185 + 8 + (h.via ? 5 : 0);
    const ride = { hail: h, t: 0, bumps: 0, cargo: 5, scenic: 0, thrill: 0, radioOn: 0, horns: 0, waited: s.t - h.born,
      stage: h.via ? 0 : 1, par, len, timer: h.twist === 'rush' ? rushTime(len) : null, said: {}, lastLine: -9, style: 0 };
    s.ride = ride;
    s.events.push({ type: 'pickup', hail: h });
    if (h.kind === 'regular') say(s, h.char + '_pick' + s.rnd.int(2));
    else {
      if (ride.waited > 30 && C().LINES[h.char + '_late']) say(s, h.char + '_late');
      say(s, h.char + '_pick', ride.waited > 30 ? 0.2 : 0);
    }
    if (s.tutorial && !s.said.tut_drop) { s.said.tut_drop = 1; say(s, 'lou_tut_drop', 6); }
    if (h.twist === 'quiet' && s.radio) ride.radioGrace = 6;
  }

  // Stars for a ride, and the reasons any were lost (shown on the drop-off card).
  function rateDetail(s, r) {
    const h = r.hail, why = [];
    let st = 5;
    const lose = (n, text) => { if (n > 0.04) { st -= n; why.push(text + '  -' + (Math.round(n * 2) / 2)); } };
    if (h.twist === 'fragile') lose(5 - r.cargo, (C().CARGO[h.char] || 'Cargo') + ' lost: ' + (5 - r.cargo));
    else lose(r.bumps * 0.5, 'Bumps x' + r.bumps);
    if (h.twist === 'rush') { if (r.timer <= 0) { lose(st - Math.min(st, 1.5), 'Too late'); } }
    else if (h.twist !== 'finale' && r.t > r.par) lose(Math.min(2, ((r.t - r.par) / r.par) * 4), 'Slow by ' + Math.round(r.t - r.par) + ' s');
    if (h.twist === 'scenic' && r.scenic < h.scenic) lose(2.5 * (1 - r.scenic / h.scenic), 'Sea view ' + r.scenic.toFixed(0) + '/' + h.scenic + ' s');
    if (h.twist === 'thrill') lose(SF.clamp((0.3 - r.thrill / Math.max(1, r.t)) * 8, 0, 3), 'Not thrilling enough');
    if (h.twist === 'quiet') { lose(r.horns, 'Horn x' + r.horns); lose(Math.min(2, r.radioOn / 3), 'Radio on ' + Math.round(r.radioOn) + ' s'); }
    if (h.kind === 'story' && r.waited > 30) lose(Math.min(1.5, (r.waited - 30) / 60), 'Kept waiting ' + Math.round(r.waited) + ' s');
    return { stars: SF.clamp(Math.round(st * 2) / 2, 0.5, 5), why };
  }
  function rate(s, r) { return rateDetail(s, r).stars; }

  // Where the player should head next: the drop-off, or the best waiting fare.
  function suggestedGoal(s) {
    if (s.phase !== 'play') return null;
    if (s.ride) return target(s);
    let best = null, bd = 1e9;
    for (const h of s.hails) {
      let d = Math.hypot(h.from.x - s.player.x, h.from.y - s.player.y);
      if (h.kind !== 'regular') d *= 0.3;
      if (d < bd) { bd = d; best = h.from; }
    }
    return best;
  }

  function dropoff(s) {
    const r = s.ride, h = r.hail;
    const rd = rateDetail(s, r), stars = rd.stars;
    if (stars >= 4.5) s.streak++; else s.streak = 0;
    s.bestStreak = Math.max(s.bestStreak, s.streak);
    const mult = 1 + Math.min(s.streak, 5) * 0.2;
    const tip = Math.round(h.fare * Math.max(0, stars - 2.5) * 0.3 * mult);
    const style = Math.round(r.style);
    const total = h.fare + tip + style;
    s.money += total;
    const good = stars >= 4;
    const res = { char: h.char, kind: h.kind, twist: h.twist, stars, fare: h.fare, tip, style, total, t: r.t, to: h.to.name, good, mult, why: rd.why };
    s.rides.push(res);
    s.ride = null;
    s.events.push({ type: 'dropoff', result: res });
    say(s, h.char + (good ? '_good' : '_bad'));
    if (s.streak === 3) say(s, 'lou_streak', 3.5);
    if (h.kind === 'story') { s.storyIdx++; s.nextStoryAt = Math.min(s.nextStoryAt, s.t + 2.5); }
    if (!s.said.rich && s.money >= 200) { s.said.rich = 1; say(s, 'lou_rich', 4); }
    if (h.kind === 'finale') {
      s.beacon = true; s.beaconAt = s.t; s.phase = 'fireworks'; s.fireworksT = 0; s.endReason = 'beacon';
      s.events.push({ type: 'beacon' });
      say(s, 'lou_end_good', 5);
    }
  }

  function update(s, dt, input) {
    input = input || {};
    s.events.length = 0;
    if (s.phase === 'end') return s;
    s.t += dt;
    const p = s.player, w = s.world;
    const prevX = p.x, prevY = p.y;

    // horn and radio
    if (input.horn) {
      s.events.push({ type: 'horn' });
      if (s.ride && s.ride.hail.twist === 'quiet') { s.ride.horns++; if (!s.ride.said.horn) { s.ride.said.horn = 1; say(s, 'nadia_horn', 0.3); } }
    }
    if (input.radio) {
      if (s.radio) { s.lastStation = s.radio; s.radio = 0; } else s.radio = s.lastStation === 1 ? 2 : 1;
      s.events.push({ type: 'radio', station: s.radio });
    }

    SF.Car.step(p, input, w, dt, s.traffic, s.events);
    s.distance += Math.hypot(p.x - prevX, p.y - prevY);
    SF.Traffic.step(w, s.traffic, p, s.t, dt, s.rnd, s.events);

    // bumps upset passengers; bumped cars stop for a moment
    for (const e of s.events) {
      if (e.type !== 'bump') continue;
      if (e.other) { e.other.stun = 1.2; e.other.honk = 0; e.other.blocked = 2; }
      s.bumps++;
      if (s.bumps === 14 && !s.said.dents) { s.said.dents = 1; say(s, 'lou_dents', 2); }
      const r = s.ride;
      if (r) {
        r.bumps++;
        if (r.hail.twist === 'fragile') r.cargo = Math.max(0, r.cargo - (e.impact > 160 ? 2 : 1));
        if (s.t - r.lastLine > 4) {
          r.lastLine = s.t;
          const alt = r.hail.char + '_bump2';
          say(s, r.bumps > 1 && C().LINES[alt] && r.bumps % 2 === 0 ? alt : r.hail.char + '_bump', 0.15);
        }
      }
    }

    // near misses: fast pass close to a car without touching it
    if (p.speed > 230) for (const c of s.traffic) {
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d < 44 && d > 26 && !(s.nearCd[c.id] > s.t)) {
        s.nearCd[c.id] = s.t + 3;
        s.events.push({ type: 'nearmiss', x: c.x, y: c.y });
        if (s.ride && s.ride.hail.twist !== 'fragile' && s.ride.hail.twist !== 'quiet') s.ride.style += 3;
      }
    }
    if (p.drifting) { s.drift += dt; if (s.ride && s.ride.hail.twist !== 'fragile' && s.ride.hail.twist !== 'quiet') s.ride.style += dt * 1.5; }

    updateGulls(s, dt);

    // the story: one special passenger at a time
    if (s.phase === 'play') {
      // Story passengers call in one after another. If you are slow, the next
      // one calls anyway (every 55 s), so you choose who to serve first.
      const storyLeft = s.storySpawned < C().STORY.length;
      const storyOpen = s.hails.filter((h) => h.kind === 'story').length + (s.ride && s.ride.hail.kind === 'story' ? 1 : 0);
      if (!s.finale && ((!storyLeft && storyOpen === 0) || s.t >= FINALE_AT)) {
        s.finale = newHail(s, C().FINALE, 'finale');
        say(s, 'lou_finale', 0.5);
      } else if (!s.finale && storyLeft && storyOpen < 2 && s.t >= s.nextStoryAt) {
        newHail(s, C().STORY[s.storyOrder[s.storySpawned]], 'story');
        s.storySpawned++;
        s.nextStoryAt = s.t + 55;
        if (s.storySpawned === 1 && s.tutorial) say(s, 'lou_tut_pick', 9);
        if (s.hails.filter((h) => h.kind === 'story').length === 2 && !s.said.two) { s.said.two = 1; say(s, 'lou_two', 3); }
      }
      if (!s.said.soon && s.t >= FINALE_AT - 25 && !s.finale) { s.said.soon = 1; say(s, 'lou_soon'); }
      // regular fares keep the streets busy
      const regs = s.hails.filter((h) => h.kind === 'regular').length;
      if (s.t >= s.nextRegularAt && regs < 2 && !(s.ride && s.ride.hail.kind === 'finale')) { spawnRegular(s); s.nextRegularAt = s.t + 7; }
      s.hails = s.hails.filter((h) => h.expires > s.t || (s.events.push({ type: 'expire', hail: h }), false));
    }

    // pick up, ride, drop off
    // a passenger gets in after the taxi has stood still next to them for a moment
    let near = null;
    if (!s.ride && s.phase === 'play' && p.speed < STOP_SPEED) for (const h of s.hails) if (Math.hypot(h.from.x - p.x, h.from.y - p.y) < ZONE) { near = h; break; }
    if (near && s.boarding && s.boarding.id === near.id) {
      s.boarding.t += dt;
      if (s.boarding.t >= BOARD_TIME) { s.boarding = null; startRide(s, near); }
    } else s.boarding = near ? { id: near.id, t: 0 } : null;
    const r = s.ride;
    if (r) {
      r.t += dt;
      const tw = r.hail.twist;
      if (tw === 'scenic' && w.onBoardwalk(p.x, p.y) && p.speed > 40) {
        r.scenic += dt;
        if (r.scenic > 2 && !r.said.mid) { r.said.mid = 1; say(s, 'june_mid'); }
      }
      if (tw === 'thrill') {
        if (p.speed > SF.Car.CAR.maxSpeed * 0.62 || p.drifting) r.thrill += dt;
        if (p.drifting && !r.said.mid) { r.said.mid = 1; say(s, 'ziggy_mid'); }
        if (r.t > 9 && r.thrill / r.t < 0.25 && !r.said.slow) { r.said.slow = 1; say(s, 'ziggy_slow'); }
      }
      if (tw === 'quiet' && s.radio) {
        if (r.radioGrace > 0) r.radioGrace -= dt;
        else {
          r.radioOn += dt;
          if (r.radioOn > 1 && !r.said.radio) { r.said.radio = 1; say(s, 'nadia_radio'); }
        }
      }
      if (tw === 'fragile' && r.t > 12 && r.bumps === 0 && !r.said.mid) { r.said.mid = 1; say(s, 'theo_mid'); }
      if (r.timer != null) {
        r.timer -= dt;
        if (r.timer < 10 && r.timer > 0 && !r.said.mid) { r.said.mid = 1; say(s, 'kofi_mid'); }
      }
      if (tw === 'finale' && p.x > 74 * w.T && !r.said.mid) { r.said.mid = 1; say(s, 'marisol_mid'); }
      const g = target(s);
      if (g && p.speed < STOP_SPEED && Math.hypot(g.x - p.x, g.y - p.y) < ZONE) {
        if (r.stage === 0) { r.stage = 1; s.events.push({ type: 'stop', at: g }); say(s, r.hail.char + '_mid', 0.4); }
        else dropoff(s);
      }
    }

    // the evening
    if (!s.said.sunset && s.t >= SUNSET_T) { s.said.sunset = 1; say(s, 'lou_sunset'); s.events.push({ type: 'sunset' }); }
    if (!s.said.late && s.t >= LATE_T && !s.beacon) { s.said.late = 1; say(s, 'lou_late'); }
    if (s.phase === 'fireworks') {
      s.fireworksT += dt;
      if (s.fireworksT > 12) end(s, 'beacon');
    } else if (s.t >= SHIFT) {
      if (s.ride && s.ride.hail.kind === 'finale') say(s, 'marisol_bad');
      say(s, 'lou_end_bad', 1.5);
      end(s, 'time');
    }
    return s;
  }

  function end(s, why) {
    s.phase = 'end';
    s.endReason = s.endReason || why;
    s.events.push({ type: 'end', reason: s.endReason });
  }

  function updateGulls(s, dt) {
    const p = s.player;
    let scattered = -1;
    for (const g of s.gulls) {
      g.t += dt;
      const d = Math.hypot(g.x - p.x, g.y - p.y);
      if (g.state === 'sit') {
        if (d < 120 && p.speed > 50) {
          g.state = 'fly'; g.t = 0; scattered = g.flock;
          const a = Math.atan2(g.y - p.y, g.x - p.x) + s.rnd.range(-0.6, 0.6);
          const sp = s.rnd.range(140, 220);
          g.vx = Math.cos(a) * sp; g.vy = Math.sin(a) * sp; g.a = a;
        }
      } else {
        g.x += g.vx * dt; g.y += g.vy * dt; g.z = Math.min(1, g.t * 1.5);
        g.vx *= 1 + dt * 0.3; g.vy *= 1 + dt * 0.3;
        if (g.t > 6 && Math.hypot(g.hx - p.x, g.hy - p.y) > 500) { g.state = 'sit'; g.x = g.hx; g.y = g.hy; g.z = 0; g.t = 0; }
      }
    }
    if (scattered >= 0) s.events.push({ type: 'gulls', flock: scattered });
  }

  function summary(s) {
    const n = s.rides.length;
    const avg = n ? s.rides.reduce((a, r) => a + r.stars, 0) / n : 0;
    const story = s.rides.filter((r) => r.kind !== 'regular').length;
    let rank = 'Rookie';
    if (s.beacon && avg >= 4.3 && story >= 7) rank = 'Legend of Port Halcyon';
    else if (s.beacon && avg >= 3.5) rank = 'Night Owl';
    else if (s.beacon || s.money >= 250) rank = 'Regular';
    return { money: s.money, rides: n, avg, story, beacon: s.beacon, bestStreak: s.bestStreak, rank, distance: s.distance,
      challenge: s.challenge.text, challengeDone: s.challenge.done(s) };
  }

  SF.Sim = { CHALLENGES, rateDetail, suggestedGoal, create, update, target, clockText, clockMinutes, summary, rate, rushTime, SHIFT, SUNSET_T, ZONE, STOP_SPEED, BOARD_TIME };
  if (typeof module !== 'undefined' && module.exports) module.exports = SF.Sim;
})(typeof globalThis !== 'undefined' ? globalThis : this);
