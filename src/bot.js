// SUNDOWN FARE: a scripted driver. It plans a route on the road grid, follows
// it with a look-ahead point, brakes for corners and traffic, backs out when
// stuck and respects each passenger's wish. Used for the title screen demo
// and by the tests, which play whole shifts with it. Pure code.
(function (root) {
  'use strict';
  const SF = root.SF;

  function create() { return { path: null, goalKey: '', idx: 0, replan: 0, stuck: 0, reverse: 0, lastSteer: 0, via: null }; }

  function chooseGoal(s, b) {
    const p = s.player;
    if (s.ride) {
      const r = s.ride, g = SF.Sim.target(s);
      // scenic passenger: swing along the boardwalk first
      if (r.hail.twist === 'scenic' && r.scenic < r.hail.scenic && r.stage === 1) {
        const w = s.world;
        if (!b.via && !w.onBoardwalk(p.x, p.y)) b.via = { x: 28 * w.T, y: w.streetY(w.boardwalk), name: 'scenic' };
        if (b.via && Math.hypot(b.via.x - p.x, b.via.y - p.y) < 90) b.via = { done: true };
        if (b.via && !b.via.done) return b.via;
      }
      return g;
    }
    b.via = null;
    let best = null, bd = 1e9;
    for (const h of s.hails) {
      let d = Math.hypot(h.from.x - p.x, h.from.y - p.y);
      if (h.kind === 'finale') d *= 0.1; else if (h.kind === 'story') d *= 0.3; // story first
      if (h.kind === 'regular' && h.expires - s.t < d / 200 + 4) continue;
      if (d < bd) { bd = d; best = h.from; }
    }
    return best;
  }

  function drive(s, b, dt) {
    const p = s.player, w = s.world;
    const input = { throttle: 0, steer: 0, handbrake: false, horn: false, radio: false };
    // quiet passenger: radio off. Everyone else: radio on.
    if (s.ride && s.ride.hail.twist === 'quiet') { if (s.radio !== 0) input.radio = true; }
    else if (s.radio === 0) input.radio = true;

    if (s.phase !== 'play') { input.throttle = p.fwd > 2 ? -1 : 0; return input; } // watch the fireworks
    const goal = chooseGoal(s, b);
    if (!goal) { input.throttle = p.speed > 5 ? -0.5 : 0; return input; }
    const key = Math.round(goal.x) + ',' + Math.round(goal.y);
    b.replan -= dt;
    if (key !== b.goalKey || !b.path || b.replan <= 0) {
      b.path = SF.findPath(w, p.x, p.y, goal.x, goal.y) || [{ x: goal.x, y: goal.y }];
      b.path.push({ x: goal.x, y: goal.y });
      b.goalKey = key; b.idx = 0; b.replan = 2.5;
    }
    const path = b.path;
    // nearest point ahead on the path
    let bi = b.idx, bd = 1e9;
    for (let i = b.idx; i < Math.min(path.length, b.idx + 14); i++) {
      const d = Math.hypot(path[i].x - p.x, path[i].y - p.y);
      if (d < bd) { bd = d; bi = i; }
    }
    b.idx = bi;
    if (bd > 120) b.replan = 0;
    // look-ahead point
    const L = 40 + p.speed * 0.26;
    let acc = 0, li = bi, lx = path[bi].x, ly = path[bi].y;
    while (li < path.length - 1 && acc < L) {
      acc += Math.hypot(path[li + 1].x - path[li].x, path[li + 1].y - path[li].y);
      li++; lx = path[li].x; ly = path[li].y;
    }
    const want = Math.atan2(ly - p.y, lx - p.x);
    const diff = SF.wrapAngle(want - p.a);
    input.steer = SF.clamp(diff * 2.6, -1, 1);

    // corner ahead?
    let turn = 0, dsum = 0;
    for (let i = bi; i < path.length - 2 && dsum < 60 + p.speed * 0.9; i++) {
      const a1 = Math.atan2(path[i + 1].y - path[i].y, path[i + 1].x - path[i].x);
      const a2 = Math.atan2(path[i + 2].y - path[i + 1].y, path[i + 2].x - path[i + 1].x);
      turn += Math.abs(SF.wrapAngle(a2 - a1));
      dsum += Math.hypot(path[i + 1].x - path[i].x, path[i + 1].y - path[i].y);
    }
    let target = turn > 1.2 ? 125 : turn > 0.6 ? 200 : 360;
    if (Math.abs(diff) > 0.9) target = Math.min(target, 120);
    const twist = s.ride && s.ride.hail.twist;
    if (twist === 'fragile') target = Math.min(target, 210);
    if (twist === 'scenic' && w.onBoardwalk(p.x, p.y)) target = Math.min(target, 190);
    const dg = Math.hypot(goal.x - p.x, goal.y - p.y);
    const final = goal.name !== 'scenic';
    if (final && dg < 260) target = Math.min(target, Math.max(0, (dg - 18) * 1.3));
    // traffic in front
    const fx = Math.cos(p.a), fy = Math.sin(p.a);
    for (const c of s.traffic) {
      const rx = c.x - p.x, ry = c.y - p.y;
      const f = rx * fx + ry * fy, l = Math.abs(rx * -fy + ry * fx);
      if (f > 0 && f < 70 + p.speed * 0.45 && l < 26) target = Math.min(target, Math.max(0, (f - 42) * 2));
    }
    input.throttle = SF.clamp((target - p.fwd) / 45, -1, 1);
    if (final && dg < SF.Sim.ZONE * 0.7) input.throttle = p.fwd > 2 ? -1 : 0;

    // stuck: back up and try again
    const wantsToMove = !(final && dg < SF.Sim.ZONE);
    if (wantsToMove && p.speed < 14) b.stuck += dt; else b.stuck = Math.max(0, b.stuck - dt * 2);
    if (b.stuck > 1.1) { b.reverse = 0.8; b.stuck = 0; b.lastSteer = -input.steer || 1; }
    if (b.reverse > 0) { b.reverse -= dt; input.throttle = -1; input.steer = b.lastSteer; }
    return input;
  }

  SF.Bot = { create, drive };
  if (typeof module !== 'undefined' && module.exports) module.exports = SF.Bot;
})(typeof globalThis !== 'undefined' ? globalThis : this);
