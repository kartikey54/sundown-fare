// SUNDOWN FARE: drawing. Canvas 2D only, everything drawn in code:
// tiles, extruded buildings with sunset shadows, cars, palms, gulls,
// day-to-night lighting with headlights and street lamps, and effects.
(function (root) {
  'use strict';
  const SF = root.SF;
  const TAU = Math.PI * 2;

  const GROUND = {
    road: '#3a3d48', water: '#2b86b8', sand: '#efd29b', park: '#6dbb6a', pier: '#9b7047', walk: '#bdb5a6',
  };
  const LOT = { downtown: '#a9adb3', oldtown: '#d8c2a0', palmhills: '#9fcd87', harbor: '#8f918d', boardwalk: '#e9c9b0', heights: '#b4c9c2' };

  function R(canvas) {
    const r = {
      canvas, ctx: canvas.getContext('2d'), light: document.createElement('canvas'), w: 0, h: 0, dpr: 1,
      cam: { x: 0, y: 0, z: 1, shake: 0 }, particles: [], texts: [], skids: [], fireworks: [], mini: null, t: 0,
      reduced: false,
    };
    r.lctx = r.light.getContext('2d');
    return r;
  }

  function resize(r) {
    const dpr = Math.min(2, root.devicePixelRatio || 1);
    const w = root.innerWidth, h = root.innerHeight;
    if (w === r.w && h === r.h && dpr === r.dpr) return;
    r.w = w; r.h = h; r.dpr = dpr;
    r.canvas.width = Math.round(w * dpr); r.canvas.height = Math.round(h * dpr);
    r.canvas.style.width = w + 'px'; r.canvas.style.height = h + 'px';
    r.light.width = Math.ceil(w / 2); r.light.height = Math.ceil(h / 2);
  }

  // --- evening light -------------------------------------------------------
  function sky(t) {
    // 0..1 progress through the shift
    const m = SF.Sim.clockMinutes(t);
    const dark = SF.clamp((m - 19 * 60 - 20) / 50, 0, 1);            // 19:20 to 20:10
    const gold = SF.clamp(1 - Math.abs(m - (19 * 60 + 15)) / 50, 0, 1); // peaks at 19:15
    const pink = SF.clamp(1 - Math.abs(m - (19 * 60 + 45)) / 30, 0, 1);
    const shadow = SF.clamp(0.25 + (m - 18 * 60) / 100, 0.25, 1.6) * (1 - dark);
    return { dark, gold, pink, shadow, m };
  }

  // --- camera ---------------------------------------------------------------
  function updateCamera(r, s, dt, alpha) {
    const p = s.player;
    const x = SF.lerp(p.px, p.x, alpha), y = SF.lerp(p.py, p.y, alpha);
    const look = 0.42;
    const tx = x + p.vx * look, ty = y + p.vy * look;
    const k = 1 - Math.exp(-dt * 4.5);
    if (!r.cam.init) { r.cam.x = tx; r.cam.y = ty; r.cam.init = true; }
    r.cam.x += (tx - r.cam.x) * k; r.cam.y += (ty - r.cam.y) * k;
    const base = Math.min(r.w, r.h) / (r.w < 700 ? 560 : 720);
    const zt = base * (1 - 0.16 * SF.clamp(p.speed / 380, 0, 1));
    r.cam.z += (zt - r.cam.z) * (1 - Math.exp(-dt * 2));
    r.cam.shake = Math.max(0, r.cam.shake - dt * 3);
  }

  function worldTransform(r) {
    const c = r.cam, z = c.z * r.dpr;
    let sx = 0, sy = 0;
    if (c.shake > 0 && !r.reduced) { sx = (Math.random() - 0.5) * c.shake * 14; sy = (Math.random() - 0.5) * c.shake * 14; }
    r.ctx.setTransform(z, 0, 0, z, r.w * r.dpr / 2 - (c.x + sx) * z, r.h * r.dpr / 2 - (c.y + sy) * z);
  }

  function toScreen(r, x, y) {
    return { x: (x - r.cam.x) * r.cam.z + r.w / 2, y: (y - r.cam.y) * r.cam.z + r.h / 2 };
  }

  // --- ground ---------------------------------------------------------------
  function drawGround(r, s, view) {
    const ctx = r.ctx, w = s.world, T = w.T, TT = w.T_TYPES;
    const x0 = Math.max(0, Math.floor(view.x0 / T)), x1 = Math.min(w.W - 1, Math.floor(view.x1 / T));
    const y0 = Math.max(0, Math.floor(view.y0 / T)), y1 = Math.min(w.H - 1, Math.floor(view.y1 / T));
    const fill = (type, color) => {
      ctx.fillStyle = color;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (w.tile(x, y) === type) ctx.fillRect(x * T - 0.5, y * T - 0.5, T + 1, T + 1);
    };
    fill(TT.WATER, GROUND.water);
    fill(TT.SAND, GROUND.sand);
    fill(TT.PARK, GROUND.park);
    fill(TT.LAND, GROUND.walk);
    fill(TT.ROAD, GROUND.road);
    fill(TT.PIER, GROUND.pier);
    // water shimmer
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (w.tile(x, y) !== TT.WATER) continue;
      const ph = r.t * 1.3 + x * 0.7 + y * 1.3;
      const ox = (Math.sin(ph) * 0.3 + 0.5) * T, oy = ((x * 37 + y * 17) % 40) + 4;
      ctx.moveTo(x * T + ox - 8, y * T + oy); ctx.lineTo(x * T + ox + 8, y * T + oy);
    }
    ctx.stroke();
    // shoreline foam
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (w.tile(x, y) !== TT.WATER || w.tile(x, y - 1) !== TT.SAND) continue;
      ctx.fillRect(x * T, y * T, T, 3 + Math.sin(r.t * 2 + x) * 2);
    }
    // grass texture
    ctx.fillStyle = 'rgba(40,110,50,0.18)';
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (w.tile(x, y) !== TT.PARK) continue;
      const k = (x * 73 + y * 151) % 7;
      ctx.fillRect(x * T + k * 5, y * T + ((k * 11) % 36), 6, 3);
      ctx.fillRect(x * T + 30 - k * 2, y * T + 30 + k, 5, 3);
    }
    // pier planks
    ctx.fillStyle = 'rgba(60,35,15,0.35)';
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (w.tile(x, y) !== TT.PIER) continue;
      const vertical = w.tile(x, y - 1) === TT.PIER && w.tile(x, y + 1) === TT.PIER;
      for (let k = 0; k < 6; k++) vertical ? ctx.fillRect(x * T, y * T + k * 8, T, 1.5) : ctx.fillRect(x * T + k * 8, y * T, 1.5, T);
    }
    // lane markings
    const isRoad = (x, y) => w.tile(x, y) === TT.ROAD;
    const aveSet = new Set(w.aves), stSet = new Set(w.streets);
    ctx.fillStyle = '#f2c14e';
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!isRoad(x, y)) continue;
      const inAve = aveSet.has(x) && isRoad(x + 1, y), inSt = stSet.has(y) && isRoad(x, y + 1);
      const crossV = stSet.has(y) || stSet.has(y - 1), crossH = aveSet.has(x) || aveSet.has(x - 1);
      if (inAve && !(crossV && isRoad(x - 1, y) && isRoad(x + 2, y))) ctx.fillRect((x + 1) * T - 1.5, y * T + 6, 3, T - 12);
      if (inSt && !(crossH && isRoad(x, y - 1) && isRoad(x, y + 2))) ctx.fillRect(x * T + 6, (y + 1) * T - 1.5, T - 12, 3);
    }
    // crosswalks next to crossings
    ctx.fillStyle = 'rgba(240,240,235,0.75)';
    for (const n of w.nodes) {
      if (!n.lit) continue;
      if (n.x < view.x0 - T * 3 || n.x > view.x1 + T * 3 || n.y < view.y0 - T * 3 || n.y > view.y1 + T * 3) continue;
      for (let k = -3; k <= 3; k++) {
        if (k === 0) continue;
        const off = k * 12;
        if (isRoad(n.a, n.s - 1)) ctx.fillRect(n.x + off - 3, n.y - T - 14, 6, 10);
        if (isRoad(n.a, n.s + 2)) ctx.fillRect(n.x + off - 3, n.y + T + 4, 6, 10);
        if (isRoad(n.a - 1, n.s)) ctx.fillRect(n.x - T - 14, n.y + off - 3, 10, 6);
        if (isRoad(n.a + 2, n.s)) ctx.fillRect(n.x + T + 4, n.y + off - 3, 10, 6);
      }
    }
    // curbs: a light edge where pavement meets road
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (w.tile(x, y) !== TT.LAND) continue;
      if (isRoad(x - 1, y)) ctx.fillRect(x * T, y * T, 3, T);
      if (isRoad(x + 1, y)) ctx.fillRect((x + 1) * T - 3, y * T, 3, T);
      if (isRoad(x, y - 1)) ctx.fillRect(x * T, y * T, T, 3);
      if (isRoad(x, y + 1)) ctx.fillRect(x * T, (y + 1) * T - 3, T, 3);
    }
  }

  function inView(view, x, y, m) { return x > view.x0 - m && x < view.x1 + m && y > view.y0 - m && y < view.y1 + m; }

  // --- buildings ------------------------------------------------------------
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
    return 'rgb(' + c(n >> 16) + ',' + c((n >> 8) & 255) + ',' + c(n & 255) + ')';
  }

  function drawShadows(r, s, view, sk) {
    if (sk.shadow < 0.05) return;
    const ctx = r.ctx;
    ctx.fillStyle = 'rgba(20,10,40,' + (0.2 * (1 - sk.dark)).toFixed(3) + ')';
    const dx = 0.55 * sk.shadow, dy = 0.16 * sk.shadow;
    for (const b of s.world.buildings) {
      if (!inView(view, b.x, b.y, 260)) continue;
      const L = b.height;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + b.w, b.y); ctx.lineTo(b.x + b.w + L * dx, b.y + L * dy);
      ctx.lineTo(b.x + b.w + L * dx, b.y + b.h + L * dy); ctx.lineTo(b.x + L * dx, b.y + b.h + L * dy); ctx.lineTo(b.x, b.y + b.h);
      ctx.closePath(); ctx.fill();
    }
    for (const t of s.world.trees) {
      if (!inView(view, t.x, t.y, 120)) continue;
      ctx.beginPath(); ctx.ellipse(t.x + 26 * dx * 1.5, t.y + 26 * dy * 1.5, t.crown * 0.8, t.crown * 0.5, 0.2, 0, TAU); ctx.fill();
    }
  }

  function drawBuildings(r, s, view, sk) {
    const ctx = r.ctx, cam = r.cam;
    const list = [];
    for (const b of s.world.buildings) if (inView(view, b.x + b.w / 2, b.y + b.h / 2, 300)) list.push(b);
    const k = 0.0026;
    list.sort((a, b) => Math.hypot(b.x + b.w / 2 - cam.x, b.y + b.h / 2 - cam.y) - Math.hypot(a.x + a.w / 2 - cam.x, a.y + a.h / 2 - cam.y));
    const night = sk.dark;
    for (const b of list) {
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      const ox = (cx - cam.x) * b.height * k, oy = (cy - cam.y) * b.height * k;
      // lot pad
      ctx.fillStyle = LOT[b.district];
      if (!b.container) ctx.fillRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8);
      const wall = b.wall;
      const quad = (x1, y1, x2, y2, f) => {
        ctx.fillStyle = shade(wall, f);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x2 + ox, y2 + oy); ctx.lineTo(x1 + ox, y1 + oy); ctx.closePath(); ctx.fill();
      };
      if (ox > 0) quad(b.x, b.y, b.x, b.y + b.h, 0.9);
      if (ox < 0) quad(b.x + b.w, b.y, b.x + b.w, b.y + b.h, 1.25);
      if (oy > 0) quad(b.x, b.y, b.x + b.w, b.y, 1.05);
      if (oy < 0) quad(b.x, b.y + b.h, b.x + b.w, b.y + b.h, 0.75);
      // windows on the two visible walls
      if (!b.container && b.height > 16) {
        const floors = Math.min(10, Math.floor(b.height / 14));
        for (let f = 1; f <= floors; f++) {
          const tt = f / (floors + 1);
          const lx = ox * tt, ly = oy * tt;
          const lit = night > 0.2;
          for (let i = 0; i < 6; i++) {
            const on = ((b.seed >> (i + f)) & 3) !== 0;
            ctx.fillStyle = lit && on ? 'rgba(255,214,120,' + (0.55 + 0.4 * night) + ')' : 'rgba(30,40,70,0.35)';
            if (Math.abs(ox) > 2) { const wx = (ox > 0 ? b.x : b.x + b.w) + lx; ctx.fillRect(wx - 1, b.y + ly + (i + 0.5) * b.h / 6 - 2, 2.5, 4); }
            if (Math.abs(oy) > 2) { const wy = (oy > 0 ? b.y : b.y + b.h) + ly; ctx.fillRect(b.x + lx + (i + 0.5) * b.w / 6 - 2, wy - 1, 4, 2.5); }
          }
        }
      }
      // roof
      ctx.fillStyle = b.roof;
      ctx.fillRect(b.x + ox, b.y + oy, b.w, b.h);
      ctx.strokeStyle = shade(b.roof, 0.78); ctx.lineWidth = 2;
      ctx.strokeRect(b.x + ox + 1, b.y + oy + 1, b.w - 2, b.h - 2);
      if (b.container) {
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        for (let i = 1; i < 6; i++) ctx.fillRect(b.x + ox + (i * b.w) / 6, b.y + oy, 1, b.h);
      } else if (b.district === 'downtown' || b.district === 'heights') {
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(b.x + ox + b.w * 0.2, b.y + oy + b.h * 0.25, b.w * 0.18, b.h * 0.18);
        ctx.fillStyle = 'rgba(0,0,0,0.15)';
        ctx.fillRect(b.x + ox + b.w * 0.6, b.y + oy + b.h * 0.55, b.w * 0.2, b.h * 0.2);
        if (b.height > 120 && night > 0.3) {
          ctx.fillStyle = (Math.floor(r.t * 1.2 + b.seed) % 2) ? '#ff3b3b' : '#5a1010';
          ctx.beginPath(); ctx.arc(cx + ox, cy + oy, 3, 0, TAU); ctx.fill();
        }
      } else if (b.district === 'oldtown' || b.district === 'palmhills') {
        // tiled roof ridge
        ctx.strokeStyle = shade(b.roof, 0.7); ctx.lineWidth = 1.5;
        ctx.beginPath();
        if (b.w > b.h) { ctx.moveTo(b.x + ox + 4, cy + oy); ctx.lineTo(b.x + ox + b.w - 4, cy + oy); }
        else { ctx.moveTo(cx + ox, b.y + oy + 4); ctx.lineTo(cx + ox, b.y + oy + b.h - 4); }
        ctx.stroke();
      } else if (b.district === 'boardwalk') {
        // striped awning
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        for (let i = 0; i < b.w; i += 10) ctx.fillRect(b.x + ox + i, b.y + oy + b.h - 8, 5, 8);
      }
    }
  }

  // --- trees, decor, landmarks ----------------------------------------------
  function drawTrees(r, s, view) {
    const ctx = r.ctx, cam = r.cam;
    for (const t of s.world.trees) {
      if (!inView(view, t.x, t.y, 60)) continue;
      const ox = (t.x - cam.x) * 0.03, oy = (t.y - cam.y) * 0.03;
      if (t.palm) {
        ctx.strokeStyle = '#8a6a3d'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(t.x, t.y); ctx.lineTo(t.x + ox, t.y + oy); ctx.stroke();
        ctx.fillStyle = '#2f8f4e';
        const sway = Math.sin(r.t * 1.4 + t.x * 0.01) * 0.12;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU + sway + t.y * 0.01;
          ctx.beginPath();
          ctx.ellipse(t.x + ox + Math.cos(a) * t.crown * 0.5, t.y + oy + Math.sin(a) * t.crown * 0.5, t.crown * 0.55, t.crown * 0.18, a, 0, TAU);
          ctx.fill();
        }
        ctx.fillStyle = '#5b3a1f'; ctx.beginPath(); ctx.arc(t.x + ox, t.y + oy, 3, 0, TAU); ctx.fill();
      } else {
        ctx.fillStyle = '#2e7d46';
        ctx.beginPath(); ctx.arc(t.x + ox, t.y + oy, t.crown, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(160,230,120,0.35)';
        ctx.beginPath(); ctx.arc(t.x + ox - t.crown * 0.3, t.y + oy - t.crown * 0.3, t.crown * 0.55, 0, TAU); ctx.fill();
      }
    }
  }

  function drawDecor(r, s, view) {
    const ctx = r.ctx;
    for (const d of s.world.decor) {
      if (!inView(view, d.x, d.y, 40)) continue;
      if (d.type === 'umbrella') {
        ctx.fillStyle = d.color; ctx.beginPath(); ctx.arc(d.x, d.y, 13, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.arc(d.x, d.y, 13, i * TAU / 4, i * TAU / 4 + TAU / 8); ctx.fill(); }
        ctx.fillStyle = '#ffffff'; ctx.fillRect(d.x + 14, d.y - 4, 14, 7);
      } else if (d.type === 'bench') {
        ctx.fillStyle = '#7a5230'; ctx.fillRect(d.x - 9, d.y - 3, 18, 6);
      }
    }
    // pond ripple
    for (const p of s.world.ponds) {
      if (!inView(view, p.x, p.y, 200)) continue;
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.5;
      const rr = (r.t * 18) % 40;
      ctx.beginPath(); ctx.arc(p.x + p.w / 2, p.y + p.h / 2, rr, 0, TAU); ctx.stroke();
    }
  }

  function icon(ctx, kind, x, y, s, color) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s / 10, s / 10);
    ctx.fillStyle = color || '#fff'; ctx.strokeStyle = color || '#fff'; ctx.lineWidth = 2;
    ctx.beginPath();
    switch (kind) {
      case 'star': for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 4 : 9; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.fill(); break;
      case 'cash': ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('$', 0, 1); break;
      case 'beacon': ctx.moveTo(-4, 8); ctx.lineTo(-2.5, -6); ctx.lineTo(2.5, -6); ctx.lineTo(4, 8); ctx.fill(); ctx.beginPath(); ctx.arc(0, -8, 3, 0, TAU); ctx.fill(); break;
      case 'flag': ctx.moveTo(-5, 9); ctx.lineTo(-5, -9); ctx.lineTo(7, -5); ctx.lineTo(-5, -1); ctx.stroke(); ctx.fill(); break;
      default: ctx.arc(0, 0, 5, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  function drawLandmarks(r, s, view) {
    const ctx = r.ctx;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const l of s.world.landmarks) {
      if (!inView(view, l.x, l.y, 200)) continue;
      if (l.id === 'lighthouse') drawLighthouse(r, s, l);
      // sign post on the pavement
      const sp = landmarkSign(s.world, l);
      ctx.fillStyle = 'rgba(10,15,30,0.78)';
      ctx.font = '600 13px system-ui, sans-serif';
      const tw = ctx.measureText(l.name).width + 26;
      roundRect(ctx, sp.x - tw / 2, sp.y - 11, tw, 22, 11); ctx.fill();
      ctx.fillStyle = l.color; ctx.beginPath(); ctx.arc(sp.x - tw / 2 + 11, sp.y, 4.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(l.name, sp.x + 6, sp.y + 1);
    }
  }

  function landmarkSign(world, l) {
    if (l._sign) return l._sign;
    const dirs = [[0, -1], [1, 0], [-1, 0], [0, 1]];
    for (const [dx, dy] of dirs) {
      const v = world.tileAt(l.x + dx * 70, l.y + dy * 70);
      if (v === world.T_TYPES.LAND || v === world.T_TYPES.PARK || v === world.T_TYPES.SAND) return (l._sign = { x: l.x + dx * 74, y: l.y + dy * 74 });
    }
    return (l._sign = { x: l.x, y: l.y - 60 });
  }

  function drawLighthouse(r, s, l) {
    const ctx = r.ctx, x = l.x + 14, y = l.y - 96;
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(x + 20, y + 8, 26, 12, 0.2, 0, TAU); ctx.fill();
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#d62828' : '#f8f9fa';
      ctx.beginPath(); ctx.arc(x - i * 2, y - i * 7, 17 - i * 1.6, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = s.beacon ? '#fff3b0' : '#4a4a4a';
    ctx.beginPath(); ctx.arc(x - 10, y - 35, 8, 0, TAU); ctx.fill();
  }

  // --- people waiting, zones --------------------------------------------------
  function drawPerson(ctx, x, y, look, wave, t, scale) {
    ctx.save(); ctx.translate(x, y); ctx.scale(scale || 1, scale || 1);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(2, 3, 8, 5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = look.shirt; ctx.beginPath(); ctx.ellipse(0, 0, 8, 6, 0, 0, TAU); ctx.fill();
    // waving arm
    const a = wave ? -1.2 + Math.sin(t * 9) * 0.5 : 0.4;
    ctx.strokeStyle = look.skin; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(6, -2); ctx.lineTo(6 + Math.cos(a) * 9, -2 + Math.sin(a) * 9); ctx.stroke();
    ctx.fillStyle = look.skin; ctx.beginPath(); ctx.arc(0, -1, 4.5, 0, TAU); ctx.fill();
    ctx.fillStyle = look.hair; ctx.beginPath(); ctx.arc(0, -2.5, 4.6, Math.PI, TAU); ctx.fill();
    ctx.restore();
  }

  function drawZones(r, s) {
    const ctx = r.ctx, C = SF.Cast.CHARACTERS;
    for (const h of s.hails) {
      const col = h.kind === 'regular' ? '#ffffff' : h.kind === 'finale' ? '#fff3b0' : '#ffd23f';
      const pulse = 0.5 + 0.5 * Math.sin(r.t * 4 + h.id);
      ctx.strokeStyle = col; ctx.globalAlpha = 0.45 + pulse * 0.4; ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]); ctx.lineDashOffset = -r.t * 20;
      ctx.beginPath(); ctx.arc(h.from.x, h.from.y, SF.Sim.ZONE, 0, TAU); ctx.stroke();
      ctx.setLineDash([]); ctx.globalAlpha = 1;
      drawPerson(ctx, h.spot.x, h.spot.y, C[h.char].look, true, r.t + h.id, 1.25);
      // marker above
      const by = h.spot.y - 34 - pulse * 4;
      ctx.fillStyle = 'rgba(10,15,30,0.85)'; ctx.beginPath(); ctx.arc(h.spot.x, by, 13, 0, TAU); ctx.fill();
      icon(ctx, h.kind === 'regular' ? 'cash' : h.kind === 'finale' ? 'beacon' : 'star', h.spot.x, by, 10, col);
      if (s.boarding && s.boarding.id === h.id) {
        ctx.strokeStyle = '#7CFC9A'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(h.spot.x, by, 16, -Math.PI / 2, -Math.PI / 2 + TAU * (s.boarding.t / SF.Sim.BOARD_TIME)); ctx.stroke();
      }
    }
    const g = SF.Sim.target(s);
    if (g) {
      const pulse = 0.5 + 0.5 * Math.sin(r.t * 5);
      ctx.fillStyle = 'rgba(124,252,154,' + (0.12 + pulse * 0.1) + ')';
      ctx.beginPath(); ctx.arc(g.x, g.y, SF.Sim.ZONE, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#7CFC9A'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(g.x, g.y, SF.Sim.ZONE - pulse * 6, 0, TAU); ctx.stroke();
      icon(ctx, 'flag', g.x, g.y - 4, 14, '#7CFC9A');
    }
  }

  function drawRoute(r, s) {
    const rt = r.route;
    if (!rt || rt.pts.length < 2) return;
    const ctx = r.ctx;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = rt.riding ? 'rgba(124,252,154,0.55)' : 'rgba(255,210,63,0.5)';
    ctx.lineWidth = 7; ctx.setLineDash([2, 16]); ctx.lineDashOffset = -r.t * 40;
    ctx.beginPath(); ctx.moveTo(rt.pts[0].x, rt.pts[0].y);
    for (let i = 1; i < rt.pts.length; i++) ctx.lineTo(rt.pts[i].x, rt.pts[i].y);
    ctx.stroke(); ctx.setLineDash([]);
  }

  // --- cars -----------------------------------------------------------------
  function drawCar(ctx, x, y, a, color, kind, opts) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    const L = kind === 'bus' ? 64 : kind === 'van' ? 44 : 38, Wd = kind === 'bus' ? 22 : 20;
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; roundRect(ctx, -L / 2 + 3, -Wd / 2 + 4, L, Wd, 6); ctx.fill();
    ctx.fillStyle = color; roundRect(ctx, -L / 2, -Wd / 2, L, Wd, 6); ctx.fill();
    // windows
    ctx.fillStyle = 'rgba(20,30,50,0.85)';
    if (kind === 'bus') { for (let i = 0; i < 5; i++) ctx.fillRect(-L / 2 + 8 + i * 10, -Wd / 2 + 3, 7, Wd - 6); }
    else {
      roundRect(ctx, L / 2 - 15, -Wd / 2 + 3, 7, Wd - 6, 2); ctx.fill();
      roundRect(ctx, -L / 2 + 5, -Wd / 2 + 3, 5, Wd - 6, 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; roundRect(ctx, -L / 2 + 11, -Wd / 2 + 3, L - 28, Wd - 6, 3); ctx.fill();
    if (opts && opts.taxi) {
      ctx.fillStyle = '#111'; for (let i = 0; i < 6; i++) ctx.fillRect(-L / 2 + 6 + i * 5, (i % 2 ? -1 : 1) * (Wd / 2 - 2) - 1, 4, 2);
      ctx.fillStyle = opts.vacant ? '#fff6c2' : '#6b5a20'; ctx.fillRect(-4, -6, 8, 12);
      if (opts.vacant) { ctx.fillStyle = 'rgba(255,240,150,0.5)'; ctx.fillRect(-6, -8, 12, 16); }
    }
    // lights
    ctx.fillStyle = '#fff8d0'; ctx.fillRect(L / 2 - 3, -Wd / 2 + 2, 3, 4); ctx.fillRect(L / 2 - 3, Wd / 2 - 6, 3, 4);
    ctx.fillStyle = opts && opts.braking ? '#ff2a2a' : '#8a1c1c';
    ctx.fillRect(-L / 2, -Wd / 2 + 2, 2.5, 4); ctx.fillRect(-L / 2, Wd / 2 - 6, 2.5, 4);
    ctx.restore();
  }

  function drawTraffic(r, s, view, alpha) {
    for (const c of s.traffic) {
      const x = SF.lerp(c.px, c.x, alpha), y = SF.lerp(c.py, c.y, alpha);
      if (!inView(view, x, y, 60)) continue;
      drawCar(r.ctx, x, y, c.a, c.color, c.kind, { braking: c.speed < c.cruise * 0.5 });
    }
  }

  function drawLights(r, s, view) {
    // traffic lights at crossings
    const ctx = r.ctx, T = s.world.T;
    for (const n of s.world.nodes) {
      if (!n.lit || !inView(view, n.x, n.y, 120)) continue;
      const st = SF.Traffic.lightState(n, s.t);
      const corners = [[-1, -1, 'ns'], [1, 1, 'ns'], [1, -1, 'ew'], [-1, 1, 'ew']];
      for (const [dx, dy, axis] of corners) {
        const x = n.x + dx * (T + 6), y = n.y + dy * (T + 6);
        ctx.fillStyle = '#1b1d24'; ctx.fillRect(x - 4, y - 4, 8, 8);
        ctx.fillStyle = st === axis ? '#39ff88' : st === null ? '#ffb020' : '#ff3b3b';
        ctx.beginPath(); ctx.arc(x, y, 2.6, 0, TAU); ctx.fill();
      }
    }
  }

  function drawGulls(r, s, view) {
    const ctx = r.ctx;
    for (const g of s.gulls) {
      if (!inView(view, g.x, g.y, 40)) continue;
      if (g.state === 'sit') {
        ctx.fillStyle = '#f5f5f5'; ctx.beginPath(); ctx.ellipse(g.x, g.y, 4, 2.6, g.a, 0, TAU); ctx.fill();
        ctx.fillStyle = '#f2a33a'; ctx.fillRect(g.x + Math.cos(g.a) * 4 - 1, g.y + Math.sin(g.a) * 4 - 1, 2, 2);
      } else {
        const flap = Math.sin(g.t * 16) * 5;
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
        const up = g.z * 18;
        ctx.save(); ctx.translate(g.x, g.y - up); ctx.rotate(g.a + Math.PI / 2);
        ctx.beginPath(); ctx.moveTo(-8, flap); ctx.quadraticCurveTo(-4, -3, 0, 0); ctx.quadraticCurveTo(4, -3, 8, flap); ctx.stroke();
        ctx.restore();
      }
    }
  }

  // --- effects --------------------------------------------------------------
  function fx(r, e, s) {
    const p = s.player;
    if (e.type === 'bump') {
      r.cam.shake = Math.min(1, r.cam.shake + e.impact / 300);
      for (let i = 0; i < 10; i++) r.particles.push({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 160, life: 0.5, max: 0.5, c: '#ffe08a', sz: 2.5 });
      if (e.what === 'water') for (let i = 0; i < 14; i++) r.particles.push({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 120, vy: (Math.random() - 0.5) * 120, life: 0.8, max: 0.8, c: '#bfe9ff', sz: 3 });
    } else if (e.type === 'nearmiss') {
      text(r, p.x, p.y - 30, 'CLOSE CALL', '#8fd3ff', 14);
    } else if (e.type === 'dropoff') {
      const res = e.result;
      text(r, p.x, p.y - 40, '+$' + res.total, '#7CFC9A', 22);
      if (res.stars >= 4.5) for (let i = 0; i < 40; i++) {
        const a = Math.random() * TAU, sp = 60 + Math.random() * 180;
        r.particles.push({ x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1.2, max: 1.2, c: ['#ffd23f', '#ff5fa2', '#7CFC9A', '#8fd3ff'][i % 4], sz: 3, conf: true });
      }
    } else if (e.type === 'pickup') {
      text(r, p.x, p.y - 40, 'PICKED UP', '#ffd23f', 16);
    } else if (e.type === 'stop') {
      text(r, p.x, p.y - 40, 'STOP 1 DONE', '#7CFC9A', 16);
    }
  }

  function text(r, x, y, str, color, size) { r.texts.push({ x, y, str, color, size, life: 1.4 }); }

  function updateFx(r, s, dt) {
    const p = s.player;
    if (p.drifting || (p.speed > 120 && p.slip > 40)) {
      const c = Math.cos(p.a), sn = Math.sin(p.a);
      for (const side of [-1, 1]) {
        const x = p.x - c * 14 - sn * side * 8, y = p.y - sn * 14 + c * side * 8;
        const last = r.skids[r.skids.length - (side < 0 ? 2 : 1)];
        r.skids.push({ x, y, px: last && last.side === side && last.age < 0.08 ? last.x : x, py: last && last.side === side && last.age < 0.08 ? last.y : y, side, age: 0 });
      }
      if (Math.random() < 0.6) r.particles.push({ x: p.x - c * 18, y: p.y - sn * 18, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, life: 0.9, max: 0.9, c: 'smoke', sz: 6 });
      if (r.skids.length > 900) r.skids.splice(0, r.skids.length - 900);
    }
    for (const k of r.skids) k.age += dt;
    for (const q of r.particles) { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.94; q.vy *= 0.94; q.life -= dt; }
    r.particles = r.particles.filter((q) => q.life > 0);
    for (const t of r.texts) { t.life -= dt; t.y -= 30 * dt; }
    r.texts = r.texts.filter((t) => t.life > 0);
    if (s.phase === 'fireworks' && Math.random() < dt * 5) {
      const l = s.world.landmark('lighthouse');
      const x = l.x + (Math.random() - 0.5) * 900, y = l.y - 200 + (Math.random() - 0.5) * 500;
      const col = ['#ff5fa2', '#ffd23f', '#7CFC9A', '#8fd3ff', '#c59bff', '#ff7a59'][Math.floor(Math.random() * 6)];
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * TAU, sp = 120 + Math.random() * 60;
        r.fireworks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1.6, c: col });
      }
      r.onFirework && r.onFirework(x, y);
    }
    for (const f of r.fireworks) { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 40 * dt; f.vx *= 0.97; f.vy *= 0.97; f.life -= dt; }
    r.fireworks = r.fireworks.filter((f) => f.life > 0);
  }

  function drawSkids(r) {
    const ctx = r.ctx;
    ctx.strokeStyle = 'rgba(20,20,20,0.35)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    for (const k of r.skids) if (k.age < 14) { ctx.moveTo(k.px, k.py); ctx.lineTo(k.x, k.y); }
    ctx.stroke();
  }

  function drawParticles(r) {
    const ctx = r.ctx;
    for (const q of r.particles) {
      const a = q.life / q.max;
      if (q.c === 'smoke') { ctx.fillStyle = 'rgba(230,230,230,' + (a * 0.35) + ')'; ctx.beginPath(); ctx.arc(q.x, q.y, q.sz + (1 - a) * 14, 0, TAU); ctx.fill(); }
      else { ctx.globalAlpha = a; ctx.fillStyle = q.c; ctx.fillRect(q.x - q.sz / 2, q.y - q.sz / 2, q.sz, q.conf ? q.sz * 2 : q.sz); ctx.globalAlpha = 1; }
    }
    for (const t of r.texts) {
      ctx.globalAlpha = Math.min(1, t.life * 2);
      ctx.font = '800 ' + t.size + 'px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.strokeText(t.str, t.x, t.y);
      ctx.fillStyle = t.color; ctx.fillText(t.str, t.x, t.y);
      ctx.globalAlpha = 1;
    }
  }

  // --- lighting -------------------------------------------------------------
  function drawLighting(r, s, view, sk, alpha) {
    const ctx = r.ctx;
    ctx.setTransform(r.dpr, 0, 0, r.dpr, 0, 0);
    // golden hour and pink dusk grade
    const warm = Math.max(sk.gold, 0.35 * (1 - sk.dark)); if (warm > 0.01) { ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = 'rgba(255,140,50,' + (0.7 * warm) + ')'; ctx.fillRect(0, 0, r.w, r.h); }
    if (sk.pink > 0.01) { ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = 'rgba(255,80,150,' + (0.4 * sk.pink) + ')'; ctx.fillRect(0, 0, r.w, r.h); }
    ctx.globalCompositeOperation = 'source-over';
    if (sk.dark < 0.02) return;
    const l = r.lctx, sc = 0.5;
    l.setTransform(1, 0, 0, 1, 0, 0);
    l.globalCompositeOperation = 'source-over';
    l.clearRect(0, 0, r.light.width, r.light.height);
    l.fillStyle = 'rgba(8,12,38,' + (0.8 * sk.dark) + ')';
    l.fillRect(0, 0, r.light.width, r.light.height);
    l.globalCompositeOperation = 'destination-out';
    const z = r.cam.z * sc;
    // one soft dot sprite, scaled, instead of a new gradient per light (cheaper on phones)
    if (!r.dot) r.dot = sprite('rgba(0,0,0,1)', 'rgba(0,0,0,0)');
    if (!r.warm) r.warm = sprite('rgba(255,190,110,1)', 'rgba(255,190,110,0)');
    const glow = (x, y, rad, a) => {
      const p = toScreen(r, x, y), R2 = rad * z;
      l.globalAlpha = a; l.drawImage(r.dot, p.x * sc - R2, p.y * sc - R2, R2 * 2, R2 * 2); l.globalAlpha = 1;
    };
    const lamps = [];
    for (const n of s.world.nodes) if (inView(view, n.x, n.y, 200)) { lamps.push([n.x - 52, n.y - 52], [n.x + 52, n.y + 52]); }
    for (const [x, y] of lamps) glow(x, y, 110, 0.85);
    for (const lm of s.world.landmarks) if (inView(view, lm.x, lm.y, 200)) glow(lm.x, lm.y, 140, 0.7);
    for (const h of s.hails) glow(h.spot.x, h.spot.y, 80, 0.9);
    const g = SF.Sim.target(s); if (g && inView(view, g.x, g.y, 100)) glow(g.x, g.y, 90, 0.8);
    // headlights: player and traffic
    const cone = (x, y, a, len, a0) => {
      const p = toScreen(r, x, y);
      const c = Math.cos(a), sn = Math.sin(a);
      const gx = p.x * sc + c * len * z, gy = p.y * sc + sn * len * z;
      const grad = l.createLinearGradient(p.x * sc, p.y * sc, gx, gy);
      grad.addColorStop(0, 'rgba(0,0,0,' + a0 + ')'); grad.addColorStop(1, 'rgba(0,0,0,0)');
      l.fillStyle = grad; l.beginPath(); l.moveTo(p.x * sc + c * 12 * z, p.y * sc + sn * 12 * z);
      l.lineTo(gx - sn * len * 0.45 * z, gy + c * len * 0.45 * z); l.lineTo(gx + sn * len * 0.45 * z, gy - c * len * 0.45 * z); l.closePath(); l.fill();
    };
    const p = s.player;
    const px = SF.lerp(p.px, p.x, alpha), py = SF.lerp(p.py, p.y, alpha);
    cone(px, py, p.a, 260, 0.95); glow(px, py, 60, 0.6);
    for (const c of s.traffic) if (inView(view, c.x, c.y, 200)) cone(SF.lerp(c.px, c.x, alpha), SF.lerp(c.py, c.y, alpha), c.a, 150, 0.7);
    if (s.beacon) {
      const lh = s.world.landmark('lighthouse');
      const ang = r.t * 1.4;
      cone(lh.x + 4, lh.y - 131, ang, 1400, 1); cone(lh.x + 4, lh.y - 131, ang + Math.PI, 1400, 1); glow(lh.x + 4, lh.y - 131, 200, 1);
    }
    ctx.drawImage(r.light, 0, 0, r.w, r.h);
    // warm additive glow
    ctx.globalCompositeOperation = 'lighter';
    worldTransform(r);
    ctx.globalAlpha = 0.22 * sk.dark;
    for (const [x, y] of lamps) ctx.drawImage(r.warm, x - 70, y - 70, 140, 140);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    // lamp heads
    ctx.fillStyle = 'rgba(255,236,190,' + sk.dark + ')';
    for (const [x, y] of lamps) { ctx.beginPath(); ctx.arc(x, y, 3, 0, TAU); ctx.fill(); }
  }

  function sprite(c0, c1) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, c0); gr.addColorStop(1, c1);
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return c;
  }

  function drawFireworks(r) {
    const ctx = r.ctx;
    ctx.globalCompositeOperation = 'lighter';
    for (const f of r.fireworks) {
      const a = Math.min(1, f.life);
      ctx.globalAlpha = a * 0.35; ctx.fillStyle = f.c; ctx.beginPath(); ctx.arc(f.x, f.y, 9, 0, TAU); ctx.fill();
      ctx.globalAlpha = a; ctx.fillRect(f.x - 2.5, f.y - 2.5, 5, 5);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  // --- main frame -----------------------------------------------------------
  function frame(r, s, dt, alpha) {
    resize(r);
    r.t += dt;
    updateCamera(r, s, dt, alpha);
    updateFx(r, s, dt);
    const ctx = r.ctx, sk = sky(s.t);
    const hw = r.w / 2 / r.cam.z, hh = r.h / 2 / r.cam.z;
    const view = { x0: r.cam.x - hw, x1: r.cam.x + hw, y0: r.cam.y - hh, y1: r.cam.y + hh };
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = GROUND.water; ctx.fillRect(0, 0, r.canvas.width, r.canvas.height);
    worldTransform(r);
    drawGround(r, s, view);
    drawSkids(r);
    drawDecor(r, s, view);
    drawShadows(r, s, view, sk);
    drawRoute(r, s);
    drawZones(r, s);
    drawLights(r, s, view);
    drawTraffic(r, s, view, alpha);
    const p = s.player;
    const px = SF.lerp(p.px, p.x, alpha), py = SF.lerp(p.py, p.y, alpha);
    const pa = p.pa + SF.wrapAngle(p.a - p.pa) * alpha;
    drawCar(ctx, px, py, pa, '#ffcc1a', 'car', { taxi: true, vacant: !s.ride, braking: (r.input && r.input.throttle < 0) });
    drawParticles(r);
    drawGulls(r, s, view);
    drawTrees(r, s, view);
    drawBuildings(r, s, view, sk);
    drawLandmarks(r, s, view);
    drawLighting(r, s, view, sk, alpha);
    worldTransform(r);
    drawFireworks(r); // above the night layer, so bursts read as light
    ctx.setTransform(r.dpr, 0, 0, r.dpr, 0, 0);
    return sk;
  }

  function roundRect(ctx, x, y, w, h, rr) {
    ctx.beginPath();
    ctx.moveTo(x + rr, y); ctx.arcTo(x + w, y, x + w, y + h, rr); ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr); ctx.arcTo(x, y, x + w, y, rr); ctx.closePath();
  }

  SF.Render = { create: R, frame, fx, toScreen, roundRect, drawPerson, icon, sky, resize, drawCar };
})(typeof globalThis !== 'undefined' ? globalThis : this);
