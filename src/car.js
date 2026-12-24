// SUNDOWN FARE: arcade car handling and collisions. Pure code.
// The taxi grips on roads, slides with the handbrake, slows on grass and sand,
// and bounces off walls, trees, water and other cars.
(function (root) {
  'use strict';
  const SF = root.SF;

  const CAR = {
    maxSpeed: 380, reverseMax: 130, accel: 640, brake: 980, reverseAccel: 320,
    drag: 0.12, grip: 13, driftGrip: 2.4, steerRate: 2.9, radius: 10, axle: 10,
  };

  function create(x, y, a) {
    return { x, y, a: a || 0, vx: 0, vy: 0, px: x, py: y, pa: a || 0, steer: 0, slip: 0, speed: 0, fwd: 0,
      drifting: false, surface: 'road', bumpCooldown: 0 };
  }

  // input: { throttle: -1..1, steer: -1..1, handbrake: bool }
  function step(car, input, world, dt, others, events) {
    car.px = car.x; car.py = car.y; car.pa = car.a;
    const fx = Math.cos(car.a), fy = Math.sin(car.a);
    const rx = -fy, ry = fx;
    let vf = car.vx * fx + car.vy * fy;
    let vl = car.vx * rx + car.vy * ry;

    const tileV = world.tileAt(car.x, car.y);
    const T = world.T_TYPES;
    const surface = world.drivable(tileV) ? 'road' : tileV === T.PARK ? 'grass' : tileV === T.SAND ? 'sand' : 'kerb';
    car.surface = surface;
    const rough = surface === 'grass' ? 0.62 : surface === 'sand' ? 0.5 : surface === 'kerb' ? 0.85 : 1;
    const maxS = CAR.maxSpeed * rough;

    const th = SF.clamp(input.throttle || 0, -1, 1);
    if (th > 0) {
      if (vf < 0) vf += CAR.brake * th * dt;
      else vf += CAR.accel * th * Math.max(0, 1 - vf / maxS) * dt;
    } else if (th < 0) {
      if (vf > 15) vf -= CAR.brake * -th * dt;
      else vf = Math.max(-CAR.reverseMax, vf - CAR.reverseAccel * -th * dt);
    }
    // rolling drag, heavier off road
    vf -= vf * (CAR.drag + (1 - rough) * 2.2) * dt;
    if (Math.abs(vf) < 2 && th === 0) vf = 0;

    // steering, smoothed so a tap is not a jerk
    car.steer += (SF.clamp(input.steer || 0, -1, 1) - car.steer) * Math.min(1, dt * 12);
    const sp = Math.abs(vf);
    const turn = CAR.steerRate * car.steer * SF.clamp(vf / 110, -1, 1) * (1 - 0.38 * Math.min(1, sp / CAR.maxSpeed));
    car.a = SF.wrapAngle(car.a + turn * dt * (input.handbrake ? 1.35 : 1));

    // velocity stays in the world frame (inertia); the nose turns under it
    let wvx = fx * vf + rx * vl, wvy = fy * vf + ry * vl;
    const nfx = Math.cos(car.a), nfy = Math.sin(car.a);
    vf = wvx * nfx + wvy * nfy;
    vl = wvx * -nfy + wvy * nfx;
    // sideways grip: low with the handbrake, which is what makes a slide
    const grip = input.handbrake ? CAR.driftGrip : CAR.grip * (surface === 'road' ? 1 : 0.7);
    vl *= Math.exp(-grip * dt);
    if (input.handbrake) vf -= vf * 0.9 * dt;
    car.vx = nfx * vf + -nfy * vl;
    car.vy = nfy * vf + nfx * vl;
    car.x += car.vx * dt;
    car.y += car.vy * dt;

    car.slip = Math.abs(vl);
    car.fwd = vf;
    car.speed = Math.hypot(car.vx, car.vy);
    car.drifting = car.slip > 70 && car.speed > 140;
    if (car.bumpCooldown > 0) car.bumpCooldown -= dt;

    collide(car, world, others, events);
  }

  function circles(car) {
    const c = Math.cos(car.a) * CAR.axle, s = Math.sin(car.a) * CAR.axle;
    return [[car.x + c, car.y + s], [car.x - c, car.y - s]];
  }

  function hit(car, nx, ny, depth, events, what, other) {
    car.x += nx * depth; car.y += ny * depth;
    const vn = car.vx * nx + car.vy * ny;
    if (vn < 0) {
      const e = 0.35;
      car.vx -= (1 + e) * vn * nx;
      car.vy -= (1 + e) * vn * ny;
      // scrape: lose some speed along the wall too
      car.vx *= 0.92; car.vy *= 0.92;
      const impact = -vn;
      if (impact > 55 && car.bumpCooldown <= 0 && events) {
        events.push({ type: 'bump', impact, what, x: car.x - nx * CAR.radius, y: car.y - ny * CAR.radius, other });
        car.bumpCooldown = 0.35;
      }
    }
  }

  function collide(car, world, others, events) {
    const R = CAR.radius;
    for (let pass = 0; pass < 2; pass++) {
      for (const [cx, cy] of circles(car)) {
        // water and map edge: solid tiles
        const T = world.T;
        const tx = Math.floor(cx / T), ty = Math.floor(cy / T);
        for (let y = ty - 1; y <= ty + 1; y++) for (let x = tx - 1; x <= tx + 1; x++) {
          if (world.tile(x, y) !== world.T_TYPES.WATER) continue;
          const nx0 = SF.clamp(cx, x * T, (x + 1) * T), ny0 = SF.clamp(cy, y * T, (y + 1) * T);
          let dx = cx - nx0, dy = cy - ny0, d = Math.hypot(dx, dy);
          if (d < R) {
            if (d < 0.001) { dx = 0; dy = -1; d = 0; }
            hit(car, dx / (d || 1), dy / (d || 1), R - d, events, 'water');
          }
        }
        for (const o of world.solidNear(cx, cy)) {
          if (o.w != null) {
            const nx0 = SF.clamp(cx, o.x, o.x + o.w), ny0 = SF.clamp(cy, o.y, o.y + o.h);
            let dx = cx - nx0, dy = cy - ny0, d = Math.hypot(dx, dy);
            if (d < R) {
              if (d < 0.001) { // centre inside: push out the short way
                const l = cx - o.x, r = o.x + o.w - cx, t = cy - o.y, b = o.y + o.h - cy;
                const m = Math.min(l, r, t, b);
                if (m === l) hit(car, -1, 0, l + R, events, 'wall');
                else if (m === r) hit(car, 1, 0, r + R, events, 'wall');
                else if (m === t) hit(car, 0, -1, t + R, events, 'wall');
                else hit(car, 0, 1, b + R, events, 'wall');
              } else hit(car, dx / d, dy / d, R - d, events, 'wall');
            }
          } else {
            const dx = cx - o.x, dy = cy - o.y, d = Math.hypot(dx, dy), m = R + o.r;
            if (d < m && d > 0.001) hit(car, dx / d, dy / d, m - d, events, 'tree');
          }
        }
        if (others) for (const o of others) {
          for (const [ox, oy] of circles(o)) {
            const dx = cx - ox, dy = cy - oy, d = Math.hypot(dx, dy), m = R * 2;
            if (d < m && d > 0.001) {
              // relative velocity so a parked car still registers a bump
              const ovx = o.vx || 0, ovy = o.vy || 0;
              car.vx -= ovx; car.vy -= ovy;
              hit(car, dx / d, dy / d, m - d, events, 'car', o);
              car.vx += ovx; car.vy += ovy;
            }
          }
        }
      }
    }
    // keep inside the map
    car.x = SF.clamp(car.x, 20, world.width - 20);
    car.y = SF.clamp(car.y, 20, world.height - 20);
  }

  SF.Car = { CAR, create, step, circles };
  if (typeof module !== 'undefined' && module.exports) module.exports = SF.Car;
})(typeof globalThis !== 'undefined' ? globalThis : this);
