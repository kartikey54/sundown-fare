// SUNDOWN FARE: city traffic. Cars keep to the right lane, follow the road
// graph, stop at red lights, slow down for whatever is in front of them and
// honk when the taxi blocks them. Pure code.
(function (root) {
  'use strict';
  const SF = root.SF;

  const LANE = 24;          // lane centre offset from the road centre line
  const STOP = 1.25;        // stop line, in tiles from the crossing centre
  const CYCLE = 9;          // traffic light cycle in seconds
  const COLORS = ['#e94f37', '#3f88c5', '#f6f7eb', '#44bba4', '#393e41', '#e3b505', '#9b5de5', '#f15bb5', '#00bbf9', '#7d8491', '#2a9d8f', '#e76f51'];

  // Which axis is green at a node: 'ns', 'ew' or null (all red).
  function lightState(node, t) {
    const p = (t + node.light) % CYCLE;
    if (p < 4) return 'ns';
    if (p < 4.5) return null;
    if (p < 8.5) return 'ew';
    return null;
  }

  function laneSeg(world, A, B) {
    const T = world.T;
    const dx = Math.sign(B.x - A.x), dy = Math.sign(B.y - A.y);
    const rx = -dy, ry = dx; // right hand side of travel
    const off = STOP * T;
    return {
      ax: A.x + dx * off + rx * LANE, ay: A.y + dy * off + ry * LANE,
      bx: B.x - dx * off + rx * LANE, by: B.y - dy * off + ry * LANE,
      dx, dy, axis: dx !== 0 ? 'ew' : 'ns',
    };
  }

  function planNext(world, car, rnd) {
    const B = world.nodes[car.to];
    const options = B.edges.filter((e) => e !== car.from);
    const next = options.length ? rnd.pick(options) : car.from;
    const s1 = laneSeg(world, world.nodes[car.from], B);
    const s2 = laneSeg(world, B, world.nodes[next]);
    // turn through the crossing on a curve (control point where the lanes meet)
    let cx, cy;
    if (s1.dx !== 0 && s2.dy !== 0) { cx = s2.ax; cy = s1.by; }
    else if (s1.dy !== 0 && s2.dx !== 0) { cx = s1.bx; cy = s2.ay; }
    else { cx = (s1.bx + s2.ax) / 2; cy = (s1.by + s2.ay) / 2; }
    const pts = [];
    const turning = s1.dx !== s2.dx || s1.dy !== s2.dy;
    if (next === car.from) {
      // U-turn at a dead end: swing wide
      pts.push({ x: B.x + s1.dx * 20 - s1.dy * 0, y: B.y + s1.dy * 20, cross: true, turn: true });
    } else {
      for (let i = 1; i <= 5; i++) {
        const t = i / 6, u = 1 - t;
        pts.push({ x: u * u * s1.bx + 2 * u * t * cx + t * t * s2.ax, y: u * u * s1.by + 2 * u * t * cy + t * t * s2.ay, cross: true, turn: turning });
      }
    }
    pts.push({ x: s2.ax, y: s2.ay, cross: true });
    pts.push({ x: s2.bx, y: s2.by, stopLine: true, node: next, axis: s2.axis });
    car.from = car.to; car.to = next;
    car.path.push(...pts);
  }

  function spawn(world, rnd, n, avoid) {
    const cars = [];
    let guard = 0;
    while (cars.length < n && guard++ < n * 40) {
      const A = rnd.pick(world.nodes);
      if (!A.edges.length) continue;
      const B = world.nodes[rnd.pick(A.edges)];
      const s = laneSeg(world, A, B);
      const t = rnd.range(0.1, 0.9);
      const x = SF.lerp(s.ax, s.bx, t), y = SF.lerp(s.ay, s.by, t);
      if (avoid && Math.hypot(x - avoid.x, y - avoid.y) < 500) continue;
      if (cars.some((c) => Math.hypot(c.x - x, c.y - y) < 120)) continue;
      const a = Math.atan2(s.dy, s.dx);
      const car = { x, y, a, px: x, py: y, pa: a, vx: 0, vy: 0, speed: 0, from: A.id, to: B.id,
        path: [{ x: s.bx, y: s.by, stopLine: true, node: B.id, axis: s.axis }],
        cruise: rnd.range(120, 175), color: rnd.pick(COLORS), stun: 0, blocked: 0, honk: 0,
        kind: rnd() < 0.12 ? 'van' : rnd() < 0.1 ? 'bus' : 'car', id: cars.length };
      cars.push(car);
    }
    return cars;
  }

  function step(world, cars, player, t, dt, rnd, events) {
    for (const c of cars) {
      c.px = c.x; c.py = c.y; c.pa = c.a;
      if (c.path.length < 8) planNext(world, c, rnd);
      const wp = c.path[0];
      const dx = wp.x - c.x, dy = wp.y - c.y, d = Math.hypot(dx, dy);
      let target = c.cruise;
      if (c.path.some((p, i) => i < 3 && p.turn)) target = Math.min(target, 95); // slow for turns
      // red light ahead?
      if (wp.stopLine) {
        const L = lightState(world.nodes[wp.node], t);
        const lit = world.nodes[wp.node].lit;
        if (lit && L !== wp.axis && d < 90) target = Math.min(target, Math.max(0, (d - 6) * 2.2));
      }
      // something in front?
      const fx = Math.cos(c.a), fy = Math.sin(c.a);
      const look = 48 + c.speed * 0.45;
      const check = (ox, oy, oa, isPlayer) => {
        const rx = ox - c.x, ry = oy - c.y;
        const f = rx * fx + ry * fy, l = Math.abs(rx * -fy + ry * fx);
        if (f <= 0 || f > look || l > 19) return;
        if (!isPlayer && Math.abs(SF.wrapAngle(oa - c.a)) > 1.2) return;
        target = Math.min(target, Math.max(0, (f - 34) * 2.5));
        if (isPlayer && f < 70) c.blocked += dt;
      };
      for (const o of cars) if (o !== c) check(o.x, o.y, o.a, false);
      if (player) check(player.x, player.y, player.a, true);
      if (c.stun > 0) { c.stun -= dt; target = 0; }

      c.speed += SF.clamp(target - c.speed, -420 * dt, 160 * dt);
      if (c.speed < 0) c.speed = 0;
      let move = c.speed * dt;
      // walk along the path
      while (move > 0 && c.path.length) {
        const p = c.path[0];
        const ddx = p.x - c.x, ddy = p.y - c.y, dd = Math.hypot(ddx, ddy);
        if (dd <= move) {
          c.x = p.x; c.y = p.y; move -= dd; c.path.shift();
          if (c.path.length < 8) planNext(world, c, rnd);
        } else {
          c.x += (ddx / dd) * move; c.y += (ddy / dd) * move; move = 0;
          const want = Math.atan2(ddy, ddx);
          c.a = SF.wrapAngle(c.a + SF.wrapAngle(want - c.a) * Math.min(1, dt * 10));
        }
      }
      c.vx = (c.x - c.px) / dt; c.vy = (c.y - c.py) / dt;
      if (c.honk > 0) c.honk -= dt;
      if (c.blocked > 1.6 && c.honk <= 0) {
        events.push({ type: 'honk', x: c.x, y: c.y, id: c.id });
        c.honk = 2.5 + rnd() * 2; c.blocked = 0;
      }
      if (player && Math.hypot(player.x - c.x, player.y - c.y) > 90) c.blocked = Math.max(0, c.blocked - dt);
    }
  }

  SF.Traffic = { spawn, step, lightState, laneSeg, LANE, CYCLE };
  if (typeof module !== 'undefined' && module.exports) module.exports = SF.Traffic;
})(typeof globalThis !== 'undefined' ? globalThis : this);
