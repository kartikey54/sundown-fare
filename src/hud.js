// SUNDOWN FARE: heads-up display, portraits, minimap, menus and touch buttons.
(function (root) {
  'use strict';
  const SF = root.SF;
  const TAU = Math.PI * 2;
  const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

  function rr(ctx, x, y, w, h, r) { SF.Render.roundRect(ctx, x, y, w, h, r); }
  function panel(ctx, x, y, w, h, r, a) { ctx.fillStyle = 'rgba(12,14,34,' + (a == null ? 0.78 : a) + ')'; rr(ctx, x, y, w, h, r); ctx.fill(); }
  function txt(ctx, s, x, y, size, color, align, weight) {
    ctx.font = (weight || 600) + ' ' + size + 'px ' + FONT; ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(s, x, y);
  }

  function portrait(ctx, look, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s / 40, s / 40);
    ctx.beginPath(); ctx.arc(0, 0, 20, 0, TAU); ctx.clip();
    const bg = ctx.createLinearGradient(0, -20, 0, 20); bg.addColorStop(0, '#ff9a5a'); bg.addColorStop(1, '#6a3d9a');
    ctx.fillStyle = bg; ctx.fillRect(-20, -20, 40, 40);
    ctx.fillStyle = look.shirt; ctx.beginPath(); ctx.ellipse(0, 22, 17, 12, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = look.skin; ctx.fillRect(-3.5, 4, 7, 7);
    if (look.style === 'long') { ctx.fillStyle = look.hair; ctx.beginPath(); ctx.ellipse(0, 2, 11.5, 14, 0, 0, TAU); ctx.fill(); }
    ctx.fillStyle = look.skin; ctx.beginPath(); ctx.ellipse(0, -2, 9, 10.5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = look.hair;
    switch (look.style) {
      case 'bun': ctx.beginPath(); ctx.arc(0, -6, 9.5, Math.PI, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(0, -15, 4.5, 0, TAU); ctx.fill(); break;
      case 'curly': for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.arc(i * 2.4, -10 + Math.abs(i) * 0.6, 3.6, 0, TAU); ctx.fill(); } break;
      case 'short': ctx.beginPath(); ctx.arc(0, -5, 9.6, Math.PI * 1.05, TAU * 0.98); ctx.fill(); break;
      case 'crop': ctx.beginPath(); ctx.arc(0, -5, 9.3, Math.PI * 1.1, TAU * 0.95); ctx.fill(); break;
      case 'spiky': for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * 3 - 2, -8); ctx.lineTo(i * 3.4, -17); ctx.lineTo(i * 3 + 2, -8); ctx.fill(); } ctx.beginPath(); ctx.arc(0, -6, 9, Math.PI, TAU); ctx.fill(); break;
      case 'long': ctx.beginPath(); ctx.arc(0, -5, 9.8, Math.PI, TAU); ctx.fill(); break;
      default: break;
    }
    // face
    ctx.fillStyle = '#1b1b1b';
    ctx.beginPath(); ctx.arc(-3.3, -2, 1.2, 0, TAU); ctx.arc(3.3, -2, 1.2, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#7a3b2e'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 3, 3, 0.2, Math.PI - 0.2); ctx.stroke();
    switch (look.extra) {
      case 'headset': ctx.strokeStyle = '#222'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -3, 11, Math.PI, TAU); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-5, 6); ctx.stroke(); break;
      case 'headphones': ctx.strokeStyle = '#ff5fa2'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, -3, 11, Math.PI, TAU); ctx.stroke(); ctx.fillStyle = '#ff5fa2'; ctx.fillRect(-12, -4, 4, 7); ctx.fillRect(8, -4, 4, 7); break;
      case 'glasses': ctx.strokeStyle = '#333'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(-3.5, -2, 2.8, 0, TAU); ctx.moveTo(6.3, -2); ctx.arc(3.5, -2, 2.8, 0, TAU); ctx.stroke(); break;
      case 'cap': ctx.fillStyle = '#264653'; ctx.beginPath(); ctx.arc(0, -6, 9.8, Math.PI, TAU); ctx.fill(); ctx.fillRect(0, -8, 13, 3); break;
      case 'bandana': ctx.fillStyle = '#e63946'; ctx.fillRect(-9.5, -9, 19, 3.5); break;
      case 'captain': ctx.fillStyle = '#f8f9fa'; ctx.fillRect(-10, -13, 20, 6); ctx.fillStyle = '#1d3557'; ctx.fillRect(-11, -8, 22, 2.5); ctx.fillStyle = '#ffd23f'; ctx.fillRect(-2, -12, 4, 3); break;
      default: break;
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, s / 2, 0, TAU); ctx.stroke();
  }

  function stars(ctx, n, x, y, size) {
    for (let i = 0; i < 5; i++) {
      const fill = SF.clamp(n - i, 0, 1);
      SF.Render.icon(ctx, 'star', x + i * size * 1.15, y, size * 0.95, 'rgba(255,255,255,0.22)');
      if (fill > 0) {
        ctx.save(); ctx.beginPath(); ctx.rect(x + i * size * 1.15 - size, y - size, size * 2 * fill, size * 2); ctx.clip();
        SF.Render.icon(ctx, 'star', x + i * size * 1.15, y, size * 0.95, '#ffd23f'); ctx.restore();
      }
    }
  }

  function buildMini(world) {
    const c = document.createElement('canvas');
    c.width = world.W * 2; c.height = world.H * 2;
    const g = c.getContext('2d');
    const col = { 0: '#8a8578', 1: '#e8e4d8', 2: '#1f5f8b', 3: '#d9bf86', 4: '#4f8f4c', 5: '#b08a5a' };
    for (let y = 0; y < world.H; y++) for (let x = 0; x < world.W; x++) { g.fillStyle = col[world.tile(x, y)]; g.fillRect(x * 2, y * 2, 2, 2); }
    return c;
  }

  // ---------------------------------------------------------------------------
  function draw(ctx, r, s, ui) {
    const W = r.w, H = r.h;
    const u = SF.clamp(Math.min(W, H) / 720, 0.68, 1.35);
    const C = SF.Cast.CHARACTERS;
    const pad = 14 * u;
    const narrow = W < 560;

    // money and streak
    panel(ctx, pad, pad, (narrow ? 112 : 150) * u, 56 * u, 12 * u);
    txt(ctx, '$' + s.money, pad + 14 * u, pad + 22 * u, 26 * u, '#7CFC9A', 'left', 800);
    txt(ctx, s.streak > 0 ? 'Streak x' + (1 + Math.min(s.streak, 5) * 0.2).toFixed(1) : s.rides.length + ' rides', pad + 14 * u, pad + 44 * u, 12 * u, s.streak > 0 ? '#ffd23f' : '#c9c9d9');

    // tonight's challenge, under the money
    if (s.challenge && narrow && s.t < 12) {
      txt(ctx, 'Challenge: ' + s.challenge.text, W / 2, H * 0.31, 12 * u, '#ffd23f', 'center', 800);
    }
    if (s.challenge && !narrow) {
      const ok = s.challenge.done(s);
      const ct = (ok ? '\u2713 ' : 'Challenge: ') + s.challenge.text;
      ctx.font = '700 ' + 12 * u + 'px ' + FONT;
      panel(ctx, pad + 160 * u, pad + 14 * u, ctx.measureText(ct).width + 22 * u, 28 * u, 14 * u, 0.94);
      txt(ctx, ct, pad + 171 * u, pad + 28 * u, 12 * u, ok ? '#7CFC9A' : '#e8e8f0', 'left', 700);
    }

    // clock and the sun track
    const cw = (narrow ? 150 : 230) * u, cx = W / 2 - cw / 2;
    panel(ctx, cx, pad, cw, 50 * u, 12 * u);
    txt(ctx, SF.Sim.clockText(s.t), W / 2, pad + 17 * u, 18 * u, '#fff', 'center', 800);
    const prog = SF.clamp(s.t / SF.Sim.SHIFT, 0, 1);
    const tx0 = cx + 16 * u, tx1 = cx + cw - 16 * u, ty = pad + 37 * u;
    const g = ctx.createLinearGradient(tx0, 0, tx1, 0);
    g.addColorStop(0, '#ffcf6e'); g.addColorStop(0.5, '#ff5f8f'); g.addColorStop(0.62, '#6a3d9a'); g.addColorStop(1, '#14183a');
    ctx.fillStyle = g; rr(ctx, tx0, ty - 3 * u, tx1 - tx0, 6 * u, 3 * u); ctx.fill();
    const sx = SF.lerp(tx0, tx1, prog);
    ctx.fillStyle = prog < 0.555 ? '#ffd23f' : '#e8ecff';
    ctx.beginPath(); ctx.arc(sx, ty, 6 * u, 0, TAU); ctx.fill();
    // beacon mark at the end
    SF.Render.icon(ctx, 'beacon', tx1 + 2 * u, ty - 1 * u, 6 * u, s.beacon ? '#fff3b0' : '#9aa0c0');

    // pause, mute, radio buttons (top right)
    const bs = 40 * u, by = pad;
    ui.buttons = [];
    const button = (id, x, drawIcon) => {
      panel(ctx, x, by, bs, bs, 10 * u);
      drawIcon(x + bs / 2, by + bs / 2);
      ui.buttons.push({ id, x, y: by, w: bs, h: bs });
    };
    const bx = W - pad - bs;
    button('pause', bx, (x, y) => { ctx.fillStyle = '#fff'; ctx.fillRect(x - 7 * u, y - 9 * u, 5 * u, 18 * u); ctx.fillRect(x + 2 * u, y - 9 * u, 5 * u, 18 * u); });
    button('mute', bx - bs - 8 * u, (x, y) => {
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x - 9 * u, y - 4 * u); ctx.lineTo(x - 4 * u, y - 4 * u); ctx.lineTo(x + 2 * u, y - 10 * u); ctx.lineTo(x + 2 * u, y + 10 * u); ctx.lineTo(x - 4 * u, y + 4 * u); ctx.lineTo(x - 9 * u, y + 4 * u); ctx.fill();
      ctx.strokeStyle = ui.muted ? '#ff6b6b' : '#fff'; ctx.lineWidth = 2 * u; ctx.beginPath();
      if (ui.muted) { ctx.moveTo(x + 5 * u, y - 5 * u); ctx.lineTo(x + 11 * u, y + 5 * u); ctx.moveTo(x + 11 * u, y - 5 * u); ctx.lineTo(x + 5 * u, y + 5 * u); }
      else { ctx.arc(x + 3 * u, y, 7 * u, -0.8, 0.8); }
      ctx.stroke();
    });
    const rw = (narrow ? 118 : 150) * u, rx = narrow ? W - pad - rw : bx - bs - 16 * u - rw;
    const ry = narrow ? by + bs + 8 * u : by;
    panel(ctx, rx, ry, rw, bs, 10 * u);
    const station = ['Radio off', 'Sunset 98.1', 'Harbor Lo-Fi'][s.radio];
    txt(ctx, 'R', rx + 16 * u, ry + bs / 2, 12 * u, '#9aa0c0', 'center', 800);
    txt(ctx, station, rx + 30 * u, ry + bs / 2, 13 * u, s.radio ? '#ffd23f' : '#9aa0c0', 'left', 700);
    ui.buttons.push({ id: 'radio', x: rx, y: ry, w: rw, h: bs });
    if (ui.touch) {
      // horn button on touch
      const hw = 50 * u;
      panel(ctx, rx - hw - 8 * u, ry, hw, bs, 10 * u);
      txt(ctx, 'HONK', rx - hw / 2 - 8 * u, ry + bs / 2, 11 * u, '#fff', 'center', 800);
      ui.buttons.push({ id: 'horn', x: rx - hw - 8 * u, y: ry, w: hw, h: bs });
    }

    // fare card
    const fy = pad + 66 * u, fw = 260 * u;
    if (s.ride) {
      const h = s.ride.hail, ch = C[h.char], ride = s.ride;
      const fh = 112 * u;
      panel(ctx, pad, fy, fw, fh, 12 * u);
      portrait(ctx, ch.look, pad + 34 * u, fy + 36 * u, 48 * u);
      txt(ctx, ch.name + (h.kind === 'regular' ? '' : '  \u2605'), pad + 66 * u, fy + 22 * u, 16 * u, h.kind === 'regular' ? '#fff' : ch.color, 'left', 800);
      txt(ctx, ch.role, pad + 66 * u, fy + 41 * u, 11.5 * u, '#c9c9d9');
      const tgt = SF.Sim.target(s);
      const dist = metres(ui.route && ui.route.riding ? ui.route.len : Math.hypot(tgt.x - s.player.x, tgt.y - s.player.y));
      txt(ctx, 'To ' + tgt.name + '  ' + dist, pad + 14 * u, fy + 72 * u, 12.5 * u, '#7CFC9A', 'left', 700);
      // twist meter
      const my = fy + 94 * u, mx = pad + 14 * u, mw = fw - 28 * u;
      const label = SF.Cast.TWIST_LABEL[h.twist];
      let v = null, info = '';
      if (h.twist === 'fragile') { v = ride.cargo / 5; info = (SF.Cast.CARGO[h.char] || 'Cargo') + ': ' + ride.cargo + '/5'; }
      else if (h.twist === 'scenic') { v = Math.min(1, ride.scenic / h.scenic); info = 'Sea view ' + ride.scenic.toFixed(0) + '/' + h.scenic + ' s'; }
      else if (h.twist === 'rush') { v = Math.max(0, ride.timer) / SF.Sim.rushTime(ride.len); info = (h.char === 'kofi' ? 'Ferry leaves in ' : 'Late in ') + Math.max(0, ride.timer).toFixed(0) + ' s'; }
      else if (h.twist === 'quiet') { v = s.radio ? 0.2 : 1; info = s.radio ? 'Turn the radio off (R)' : 'Quiet ride'; }
      else if (h.twist === 'thrill') { v = Math.min(1, ride.thrill / Math.max(1, ride.t) / 0.3); info = 'Thrill: speed and slides'; }
      else if (h.twist === 'errand') { v = ride.stage === 0 ? 0.5 : 1; info = ride.stage === 0 ? 'Stop 1 of 2: Marina' : 'Stop 2 of 2: Night Market'; }
      else if (h.twist === 'finale') { v = 1 - SF.clamp(s.t / SF.Sim.SHIFT, 0, 1); info = 'Beacon lights at 9:00'; }
      else { v = SF.clamp(1 - ride.t / ride.par, 0, 1); info = 'Tip shrinks with time'; }
      txt(ctx, label.toUpperCase() + '  ' + info, mx, my - 1 * u, 11 * u, '#fff', 'left', 700);
      ctx.fillStyle = 'rgba(255,255,255,0.15)'; rr(ctx, mx, my + 8 * u, mw, 5 * u, 2.5 * u); ctx.fill();
      ctx.fillStyle = v > 0.5 ? '#7CFC9A' : v > 0.25 ? '#ffd23f' : '#ff6b6b';
      rr(ctx, mx, my + 8 * u, Math.max(4 * u, mw * v), 5 * u, 2.5 * u); ctx.fill();
    } else if (s.phase === 'play') {
      const stories = s.hails.filter((h) => h.kind !== 'regular');
      panel(ctx, pad, fy, fw, (34 + Math.max(1, stories.length) * 19) * u, 12 * u);
      txt(ctx, 'Vacant', pad + 14 * u, fy + 17 * u, 13 * u, '#ffd23f', 'left', 800);
      if (!stories.length) txt(ctx, 'Find a fare: stop next to a waving person', pad + 14 * u, fy + 36 * u, 11.5 * u, '#e8e8f0');
      stories.forEach((h, i) => {
        const wt = Math.floor(s.t - h.born);
        const late = h.kind === 'story' && wt > 30;
        txt(ctx, '\u2605 ' + C[h.char].name + ' at ' + h.from.name, pad + 14 * u, fy + (36 + i * 19) * u, 11.5 * u, h.kind === 'finale' ? '#fff3b0' : '#e8e8f0');
        txt(ctx, Math.floor(wt / 60) + ':' + String(wt % 60).padStart(2, '0'), pad + fw - 14 * u, fy + (36 + i * 19) * u, 11.5 * u, late ? '#ff6b6b' : '#9aa0c0', 'right', 700);
      });
    }

    // where to go: arrow around the taxi and at the screen edge
    const goal = SF.Sim.suggestedGoal(s);
    if (goal) {
      const p = SF.Render.toScreen(r, s.player.x, s.player.y);
      const q = SF.Render.toScreen(r, goal.x, goal.y);
      const a = Math.atan2(q.y - p.y, q.x - p.x);
      const onScreen = q.x > 30 && q.x < W - 30 && q.y > 90 * u && q.y < H - 30;
      const col = s.ride ? '#7CFC9A' : '#ffd23f';
      const ringR = 46 * u;
      ctx.save(); ctx.translate(p.x + Math.cos(a) * ringR, p.y + Math.sin(a) * ringR); ctx.rotate(a);
      ctx.fillStyle = col; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.moveTo(10 * u, 0); ctx.lineTo(-6 * u, -7 * u); ctx.lineTo(-3 * u, 0); ctx.lineTo(-6 * u, 7 * u); ctx.closePath(); ctx.fill();
      ctx.restore(); ctx.globalAlpha = 1;
      if (!onScreen) {
        const m = 34 * u;
        const ex = SF.clamp(p.x + Math.cos(a) * 2000, m, W - m), ey = SF.clamp(p.y + Math.sin(a) * 2000, 80 * u, H - m);
        const k = Math.min(Math.abs((W / 2 - m) / (Math.cos(a) || 1e-6)), Math.abs((H / 2 - m) / (Math.sin(a) || 1e-6)));
        const ax = SF.clamp(W / 2 + Math.cos(a) * k, m + 20 * u, W - m - 20 * u), ay = SF.clamp(H / 2 + Math.sin(a) * k, 120 * u, H - (ui.touch ? 280 : 200) * u);
        void ex; void ey;
        ctx.save(); ctx.translate(ax, ay); ctx.rotate(a);
        ctx.fillStyle = 'rgba(12,14,34,0.8)'; ctx.beginPath(); ctx.arc(0, 0, 16 * u, 0, TAU); ctx.fill();
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(11 * u, 0); ctx.lineTo(-5 * u, -8 * u); ctx.lineTo(-5 * u, 8 * u); ctx.closePath(); ctx.fill();
        ctx.restore();
        const dm = metres(ui.route && ui.route.len != null ? ui.route.len : Math.hypot(goal.x - s.player.x, goal.y - s.player.y));
        txt(ctx, dm, ax - Math.cos(a) * 34 * u, ay - Math.sin(a) * 30 * u, 11 * u, col, 'center', 800);
      }
    }

    // minimap
    if (!ui.mini) ui.mini = buildMini(s.world);
    const ms = (W < 700 ? 120 : 170) * u, mh = ms * s.world.H / s.world.W;
    const mx = W - pad - ms, myy = H - pad - mh - (ui.touch ? 200 * u : 0);
    panel(ctx, mx - 6 * u, myy - 6 * u, ms + 12 * u, mh + 12 * u, 10 * u, 0.7);
    ctx.imageSmoothingEnabled = false; ctx.drawImage(ui.mini, mx, myy, ms, mh); ctx.imageSmoothingEnabled = true;
    const toM = (x, y) => [mx + (x / s.world.width) * ms, myy + (y / s.world.height) * mh];
    for (const h of s.hails) { const [x, y] = toM(h.from.x, h.from.y); ctx.fillStyle = h.kind === 'regular' ? '#fff' : '#ffd23f'; ctx.beginPath(); ctx.arc(x, y, (h.kind === 'regular' ? 2.5 : 4) * u, 0, TAU); ctx.fill(); }
    if (ui.route) {
      ctx.strokeStyle = s.ride ? '#7CFC9A' : '#ffd23f'; ctx.lineWidth = 2 * u; ctx.beginPath();
      ui.route.pts.forEach((pt, i) => { const [x, y] = toM(pt.x, pt.y); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
      ctx.stroke();
    }
    const tg = SF.Sim.target(s);
    if (tg) { const [x, y] = toM(tg.x, tg.y); ctx.strokeStyle = '#7CFC9A'; ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.arc(x, y, 5 * u, 0, TAU); ctx.stroke(); }
    { const [x, y] = toM(s.player.x, s.player.y); ctx.save(); ctx.translate(x, y); ctx.rotate(s.player.a); ctx.fillStyle = '#ffcc1a'; ctx.beginPath(); ctx.moveTo(6 * u, 0); ctx.lineTo(-4 * u, -4 * u); ctx.lineTo(-4 * u, 4 * u); ctx.fill(); ctx.restore(); }
    txt(ctx, s.world.districtName(s.player.x, s.player.y), mx + ms / 2, myy - 16 * u, 11 * u, '#fff', 'center', 700);

    // speed
    if (!ui.touch) {
      panel(ctx, pad, H - pad - 48 * u, 96 * u, 48 * u, 12 * u);
      txt(ctx, Math.round(s.player.speed * 0.32) + '', pad + 48 * u, H - pad - 28 * u, 22 * u, '#fff', 'center', 800);
      txt(ctx, 'km/h', pad + 48 * u, H - pad - 10 * u, 10 * u, '#9aa0c0', 'center');
    }

    // subtitles
    if (ui.sub && ui.subT > 0 && ui.subtitles) {
      const sw = Math.min(W - 40, 620 * u), sh = 64 * u;
      const sxx = W / 2 - sw / 2, syy = H - pad - sh - (ui.touch ? 150 * u : 0);
      ctx.globalAlpha = Math.min(1, ui.subT * 3);
      panel(ctx, sxx, syy, sw, sh, 12 * u, 0.82);
      const ch = C[ui.sub.who];
      portrait(ctx, ch.look, sxx + 32 * u, syy + sh / 2, 40 * u);
      txt(ctx, ch.name + (ui.sub.who === 'lou' ? ' (dispatch radio)' : ''), sxx + 62 * u, syy + 16 * u, 12 * u, ch.color, 'left', 800);
      wrap(ctx, ui.sub.text, sxx + 62 * u, syy + 36 * u, sw - 76 * u, 14 * u, 2, ui.sub.len ? SF.clamp(1 - (ui.subT - 0.8) / ui.sub.len, 0, 1) : 0);
      ctx.globalAlpha = 1;
    }

    // dropoff rating card
    if (ui.rating && ui.rating.t > 0) {
      const res = ui.rating.res, ch = C[res.char];
      const why = res.why || [];
      const w = 300 * u, h = (128 + Math.min(2, why.length) * 18) * u, x = W < 760 ? W / 2 - w / 2 : W - pad - w, y = W < 760 ? H * 0.2 : pad + 52 * u;
      ctx.globalAlpha = Math.min(1, ui.rating.t * 2.5);
      panel(ctx, x, y, w, h, 14 * u, 0.88);
      portrait(ctx, ch.look, x + 40 * u, y + 44 * u, 52 * u);
      txt(ctx, ch.name, x + 78 * u, y + 24 * u, 16 * u, '#fff', 'left', 800);
      stars(ctx, res.stars, x + 88 * u, y + 52 * u, 10 * u);
      txt(ctx, 'Fare $' + res.fare + '   Tip $' + res.tip + (res.style ? '   Style $' + res.style : ''), x + 20 * u, y + 88 * u, 12.5 * u, '#c9c9d9');
      txt(ctx, '+$' + res.total, x + w - 20 * u, y + 88 * u, 18 * u, '#7CFC9A', 'right', 800);
      if (!why.length) txt(ctx, 'Perfect ride', x + 20 * u, y + 112 * u, 12 * u, '#7CFC9A', 'left', 700);
      why.slice(0, 2).forEach((wl, i) => txt(ctx, wl, x + 20 * u, y + (112 + i * 18) * u, 12 * u, '#ffb3a7', 'left', 600));
      if (why.length > 2) txt(ctx, '+' + (why.length - 2) + ' more', x + w - 20 * u, y + 112 * u, 11 * u, '#ffb3a7', 'right', 600);
      if (res.mult > 1) txt(ctx, 'streak x' + res.mult.toFixed(1), x + w - 20 * u, y + 24 * u, 11 * u, '#ffd23f', 'right', 700);
      ctx.globalAlpha = 1;
    }

    // toasts
    if (ui.toast && ui.toast.t > 0) {
      ctx.globalAlpha = Math.min(1, ui.toast.t * 2);
      ctx.font = '800 ' + 15 * u + 'px ' + FONT;
      const w = ctx.measureText(ui.toast.text).width + 36 * u;
      const ty0 = narrow ? H * 0.24 : pad + 60 * u;
      panel(ctx, W / 2 - w / 2, ty0, w, 32 * u, 16 * u, 0.85);
      txt(ctx, ui.toast.text, W / 2, ty0 + 16 * u, 15 * u, ui.toast.color || '#fff', 'center', 800);
      ctx.globalAlpha = 1;
    }

    if (ui.touch && s.phase !== 'end') drawTouch(ctx, ui, W, H, u);
  }


  function metres(px) {
    const m = px / 48 * 10; // one tile is about ten metres
    return m >= 1000 ? (m / 1000).toFixed(1) + ' km' : Math.round(m / 10) * 10 + ' m';
  }

  function wrap(ctx, text, x, y, maxW, size, maxLines, progress) {
    ctx.font = '500 ' + size + 'px ' + FONT; ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const words = text.split(' '); let line = '', ln = 0;
    const lines = [];
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
    }
    lines.push(line);
    // long lines page through in step with the voice
    const pages = Math.ceil(lines.length / maxLines);
    const pg = Math.min(pages - 1, Math.floor((progress || 0) * pages));
    const show = lines.slice(pg * maxLines, pg * maxLines + maxLines);
    for (const l of show) { ctx.fillText(l, x, y + ln * size * 1.3 - (show.length - 1) * size * 0.4); ln++; }
  }

  function touchLayout(W, H, u) {
    const s = 74 * u, m = 18 * u;
    return {
      left: { x: m, y: H - m - s, w: s, h: s },
      right: { x: m + s + 12 * u, y: H - m - s, w: s, h: s },
      gas: { x: W - m - s, y: H - m - s, w: s, h: s },
      brake: { x: W - m - s * 2 - 12 * u, y: H - m - s, w: s, h: s },
      drift: { x: W - m - s, y: H - m - s * 2 - 12 * u, w: s, h: s * 0.8 },
    };
  }

  function drawTouch(ctx, ui, W, H, u) {
    const L = touchLayout(W, H, u);
    ui.touchLayout = L;
    const btn = (b, label, on) => {
      ctx.fillStyle = on ? 'rgba(255,210,63,0.55)' : 'rgba(12,14,34,0.45)'; rr(ctx, b.x, b.y, b.w, b.h, 16 * u); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2; rr(ctx, b.x, b.y, b.w, b.h, 16 * u); ctx.stroke();
      txt(ctx, label, b.x + b.w / 2, b.y + b.h / 2, 15 * u, '#fff', 'center', 800);
    };
    const t = ui.touchState || {};
    btn(L.left, '<', t.left); btn(L.right, '>', t.right); btn(L.gas, 'GO', t.gas); btn(L.brake, 'BRAKE', t.brake); btn(L.drift, 'DRIFT', t.drift);
  }

  // --- screens ----------------------------------------------------------------
  function title(ctx, W, H, ui, t) {
    const u = SF.clamp(Math.min(W, H) / 720, 0.6, 1.5);
    const vg = ctx.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.42, Math.max(W, H) * 0.7);
    vg.addColorStop(0, 'rgba(10,8,30,0.62)'); vg.addColorStop(1, 'rgba(10,8,30,0.2)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, H * 0.18, 0, H * 0.34);
    g.addColorStop(0, '#ffe08a'); g.addColorStop(0.5, '#ff7a59'); g.addColorStop(1, '#ff3d8b');
    ctx.font = '900 ' + Math.min(96 * u, W / 7.5) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 10 * u; ctx.strokeStyle = 'rgba(30,10,50,0.6)'; ctx.strokeText('SUNDOWN FARE', W / 2, H * 0.27);
    ctx.fillStyle = g; ctx.fillText('SUNDOWN FARE', W / 2, H * 0.27);
    txt(ctx, 'One evening in Port Halcyon. One taxi. Everyone needs a ride before the Last Light.', W / 2, H * 0.36, Math.min(18 * u, W / 34), '#fff', 'center', 600);
    const pulse = 0.6 + 0.4 * Math.sin(t * 3);
    ctx.globalAlpha = pulse;
    txt(ctx, ui.touch ? 'Tap to start your shift' : 'Press Enter or Space to start your shift', W / 2, H * 0.5, 20 * u, '#ffd23f', 'center', 800);
    ctx.globalAlpha = 1;
    const lines = ui.touch
      ? ['Steer with < >, GO and BRAKE. Hold DRIFT to slide.', 'Stop next to a waving person to pick them up.']
      : ['Drive: WASD or arrows. Space: handbrake slide. H: horn. R: radio.', 'Stop next to a waving person to pick them up. Gamepad works too.', 'P or Esc: pause. M: mute.'];
    lines.forEach((l, i) => txt(ctx, l, W / 2, H * 0.6 + i * 24 * u, 14 * u, '#e8e8f0', 'center', 500));
    if (ui.best) txt(ctx, 'Best shift: $' + ui.best.money + '  (' + ui.best.rank + ')', W / 2, H * 0.6 + lines.length * 24 * u + 18 * u, 14 * u, '#7CFC9A', 'center', 700);
    const med = ui.medals || {}, all = SF.Cast.STORY.map((d) => d.char).concat(['marisol']);
    const five = all.filter((c) => med[c] >= 5).length;
    if (Object.keys(med).length) txt(ctx, 'Five-star passengers: ' + five + ' / 7', W / 2, H * 0.6 + lines.length * 24 * u + 42 * u, 14 * u, '#ffd23f', 'center', 700);
    if (ui.loading) txt(ctx, 'Voices loading: ' + ui.loading, W / 2, H - 24 * u, 11 * u, '#9aa0c0', 'center', 500);
  }

  function pause(ctx, W, H, ui) {
    const u = SF.clamp(Math.min(W, H) / 720, 0.7, 1.4);
    ctx.fillStyle = 'rgba(8,8,24,0.6)'; ctx.fillRect(0, 0, W, H);
    txt(ctx, 'PAUSED', W / 2, H * 0.28, 40 * u, '#fff', 'center', 900);
    ui.menu = [];
    const items = ['Resume', 'Restart shift', 'Reduced motion: ' + (ui.reduced ? 'on' : 'off'), 'Subtitles: ' + (ui.subtitles ? 'on' : 'off'), 'Sound: ' + (ui.muted ? 'off' : 'on')];
    items.forEach((it, i) => {
      const w = 300 * u, h = 44 * u, x = W / 2 - w / 2, y = H * 0.38 + i * 54 * u;
      ctx.fillStyle = i === ui.menuSel ? 'rgba(255,210,63,0.9)' : 'rgba(20,22,50,0.85)'; rr(ctx, x, y, w, h, 12 * u); ctx.fill();
      txt(ctx, it, W / 2, y + h / 2, 16 * u, i === ui.menuSel ? '#1a1240' : '#fff', 'center', 700);
      ui.menu.push({ x, y, w, h, i });
    });
    txt(ctx, 'Up / Down and Enter, or tap. P or Esc resumes.', W / 2, H * 0.38 + items.length * 54 * u + 14 * u, 12 * u, '#c9c9d9', 'center', 500);
  }

  function summary(ctx, W, H, s, ui, t) {
    const u = SF.clamp(Math.min(W, H) / 760, 0.6, 1.3);
    const sum = SF.Sim.summary(s), C = SF.Cast.CHARACTERS;
    ctx.fillStyle = 'rgba(8,8,24,0.72)'; ctx.fillRect(0, 0, W, H);
    const w = Math.min(W - 24, 640 * u), h = Math.min(H - 24, 620 * u), x = W / 2 - w / 2, y = H / 2 - h / 2;
    panel(ctx, x, y, w, h, 18 * u, 0.92);
    txt(ctx, sum.beacon ? 'THE LAST LIGHT IS LIT' : 'END OF SHIFT', W / 2, y + 40 * u, 30 * u, sum.beacon ? '#fff3b0' : '#ffd23f', 'center', 900);
    txt(ctx, sum.rank + '   \u00b7   Evening #' + s.seed, W / 2, y + 74 * u, 18 * u, '#ff7a59', 'center', 800);
    const cols = [['Earned', '$' + sum.money], ['Rides', '' + sum.rides], ['Avg rating', sum.avg.toFixed(1)], ['Best streak', '' + sum.bestStreak]];
    cols.forEach(([k, v], i) => {
      const cx = x + (i + 0.5) * (w / 4);
      txt(ctx, v, cx, y + 116 * u, 24 * u, '#fff', 'center', 800);
      txt(ctx, k, cx, y + 140 * u, 11 * u, '#9aa0c0', 'center', 600);
    });
    // the people you drove
    const story = s.rides.filter((r) => r.kind !== 'regular');
    const all = SF.Cast.STORY.map((d) => d.char).concat(['marisol']);
    const rowH = Math.min(44 * u, (h - 230 * u) / all.length);
    all.forEach((c, i) => {
      const ry = y + 168 * u + i * rowH;
      const res = story.find((r) => r.char === c);
      const ch = C[c];
      portrait(ctx, ch.look, x + 36 * u, ry + rowH / 2, rowH * 0.78);
      txt(ctx, ch.name, x + 62 * u, ry + rowH / 2 - 7 * u, 13 * u, res ? ch.color : '#6b6f8a', 'left', 800);
      const quote = res ? SF.Cast.LINES[c + (res.good ? '_good' : '_bad')][1] : (c === 'marisol' && !s.finale ? 'Never got the call.' : 'Missed this ride.');
      ctx.save(); ctx.beginPath(); ctx.rect(x + 62 * u, ry, w - 200 * u, rowH); ctx.clip();
      txt(ctx, quote, x + 62 * u, ry + rowH / 2 + 9 * u, 11 * u, res ? '#d8d8e8' : '#6b6f8a', 'left', 500);
      ctx.restore();
      if (res) stars(ctx, res.stars, x + w - 118 * u, ry + rowH / 2, 8 * u);
      const best = (ui.medalsBefore || {})[c] || 0;
      if (res && res.stars > best) txt(ctx, 'NEW', x + w - 24 * u, ry + rowH / 2, 10 * u, '#7CFC9A', 'right', 800);
    });
    const pulse = 0.6 + 0.4 * Math.sin(t * 3);
    ctx.globalAlpha = pulse;
    txt(ctx, ui.touch ? 'Tap to drive another evening' : 'Press Enter to drive another evening', W / 2, y + h - 26 * u, 15 * u, '#ffd23f', 'center', 800);
    ctx.globalAlpha = 1;
    if (ui.newBest) txt(ctx, 'New best shift!', W / 2, y + h - 52 * u, 13 * u, '#7CFC9A', 'center', 800);
    const med = ui.medals || {};
    const five = all.filter((c) => med[c] >= 5).length;
    txt(ctx, (sum.challengeDone ? '\u2713 Challenge done: ' : '\u2717 Challenge missed: ') + sum.challenge + '     Five-star passengers: ' + five + ' / 7',
      W / 2, y + h - 78 * u, 13 * u, sum.challengeDone ? '#7CFC9A' : '#c9c9d9', 'center', 700);
  }

  SF.HUD = { draw, title, pause, summary, portrait, touchLayout };
})(typeof globalThis !== 'undefined' ? globalThis : this);
