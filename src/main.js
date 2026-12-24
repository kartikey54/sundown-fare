// SUNDOWN FARE: screens, the fixed-step loop, and glue between the pure sim
// and the browser (drawing, sound, voices, input).
(function (root) {
  'use strict';
  const SF = root.SF;
  const STEP = 1 / 60;
  const params = new URLSearchParams(root.location.search);
  const canvas = document.getElementById('game');
  const world = SF.World.build(7);
  const store = {
    get(k, d) { try { const v = root.localStorage.getItem('sundownfare.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { root.localStorage.setItem('sundownfare.' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
  };
  const reducedPref = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ui = {
    screen: 'title', touch: ('ontouchstart' in root) && root.matchMedia('(pointer: coarse)').matches,
    muted: store.get('muted', false) || params.get('mute') === '1', subtitles: store.get('subtitles', true),
    reduced: store.get('reduced', reducedPref), best: store.get('best', null), medals: store.get('medals', {}), menuSel: 0,
    sub: null, subT: 0, toast: null, rating: null, buttons: [], loading: '',
  };
  const r = SF.Render.create(canvas);
  r.reduced = ui.reduced;
  r.onFirework = () => SF.Audio.firework();
  const input = SF.Input.create(canvas, ui);
  let s = null, bot = SF.Bot.create(), auto = params.get('auto') === '1';
  const capture = params.get('capture') === '1';
  let voiceQ = [], voiceUntil = 0, clock = 0, endAt = 0;

  function newShift(seed, attract) {
    s = SF.Sim.create(seed, { world, tutorial: !attract });
    if (attract) s.t = 228; // the title screen plays at dusk
    bot = SF.Bot.create();
    voiceQ = []; voiceUntil = 0;
    r.cam.init = false; r.skids.length = 0; r.particles.length = 0; r.fireworks.length = 0;
    ui.rating = null; ui.toast = null; ui.sub = null; ui.newBest = false;
  }
  newShift(+params.get('seed') || (Date.now() % 100000), true);

  function start() {
    SF.Audio.init();
    SF.Audio.setMuted(ui.muted);
    newShift(+params.get('seed') || (Date.now() % 100000), false);
    ui.screen = 'play';
  }

  function toast(text, color, t) { ui.toast = { text, color, t: t || 2.6 }; }

  // --- sim events -> sound, voices, effects, HUD -------------------------------
  function handle(events) {
    const playing = ui.screen === 'play' || ui.screen === 'end';
    for (const e of events) {
      SF.Render.fx(r, e, s);
      if (!playing) continue;
      SF.Audio.sfxEvent(e, s);
      const C = SF.Cast.CHARACTERS;
      switch (e.type) {
        case 'voice': {
          const quick = /_bump|_horn|_radio|_slow/.test(e.id);
          voiceQ.push({ id: e.id, at: clock + e.delay, quick });
          break;
        }
        case 'hail': if (e.hail.kind === 'story') toast(C[e.hail.char].name + ' is waiting at ' + e.hail.from.name, '#ffd23f');
          else if (e.hail.kind === 'finale') toast('Captain Marisol needs a ride to Lighthouse Point!', '#fff3b0', 4); break;
        case 'pickup': if (e.hail.hint) toast(e.hail.hint, '#ffd23f', 3.5); break;
        case 'dropoff': ui.rating = { res: e.result, t: 3.2 }; break;
        case 'sunset': toast('The sun has set. Lights on.', '#ff9ec7', 3); break;
        case 'expire': toast('A fare gave up waiting', '#c9c9d9', 2); break;
        case 'end': {
          endAt = clock + (e.reason === 'beacon' ? 0.5 : 2.2);
          const sum = SF.Sim.summary(s);
          if (!ui.best || sum.money > ui.best.money) { ui.best = { money: sum.money, rank: sum.rank }; store.set('best', ui.best); ui.newBest = true; }
          ui.medalsBefore = Object.assign({}, ui.medals);
          for (const res of s.rides) if (res.kind !== 'regular') ui.medals[res.char] = Math.max(ui.medals[res.char] || 0, res.stars);
          store.set('medals', ui.medals);
          break;
        }
        default: break;
      }
    }
  }

  // radio hosts talk between songs now and then, when nobody else is talking
  let djAt = 25, djN = { 1: 0, 2: 0 };
  function radioHost() {
    if (!s.radio || ui.screen !== 'play' || voiceQ.length || clock < voiceUntil + 2) return;
    if (s.ride && s.ride.t < 8) return; // let the passenger talk first
    if (clock < djAt) return;
    djAt = clock + 38 + Math.random() * 20;
    if (s.radio === 1) {
      const night = s.t > SF.Sim.SUNSET_T;
      const id = night && djN[1] > 0 && !s.said.djnight ? (s.said.djnight = 1, 'djsun_4') : 'djsun_' + (djN[1]++ % 4);
      voiceQ.push({ id, at: clock, quick: true });
    } else voiceQ.push({ id: 'djlofi_' + (djN[2]++ % 4), at: clock, quick: true });
  }

  function runVoices() {
    radioHost();
    if (!voiceQ.length || clock < voiceUntil) return;
    voiceQ.sort((a, b) => a.at - b.at);
    while (voiceQ.length && voiceQ[0].quick && clock > voiceQ[0].at + 0.8) voiceQ.shift(); // stale reactions
    const v = voiceQ[0];
    if (!v || clock < v.at) return;
    voiceQ.shift();
    const line = SF.Cast.LINES[v.id];
    const len = SF.Audio.say(v.id, line[1]);
    voiceUntil = clock + len + 0.35;
    ui.sub = { who: line[0], text: line[1], len }; ui.subT = len + 0.8;
  }

  // --- actions ---------------------------------------------------------------
  function act(a) {
    if (a.a === 'blur') { if (ui.screen === 'play') setPause(true); return; }
    if (ui.screen === 'title') {
      if (a.a === 'confirm' || a.a === 'space' || a.a === 'tap') start();
      if (a.a === 'mute') toggleMute();
      return;
    }
    if (ui.screen === 'end') {
      if (clock > endAt + 1 && (a.a === 'confirm' || a.a === 'tap' || a.a === 'space')) start();
      return;
    }
    if (ui.screen === 'pause') {
      if (a.a === 'pause') return setPause(false);
      if (a.a === 'up') ui.menuSel = (ui.menuSel + 4) % 5;
      if (a.a === 'down') ui.menuSel = (ui.menuSel + 1) % 5;
      if (a.a === 'mute') toggleMute();
      if (a.a === 'confirm' || a.a === 'space') menuPick(ui.menuSel);
      if (a.a === 'tap' && ui.menu) for (const m of ui.menu) if (SF.Input.inRect(a, m)) { ui.menuSel = m.i; menuPick(m.i); }
      return;
    }
    // playing
    if (a.a === 'pause') return setPause(true);
    if (a.a === 'mute') return toggleMute();
    if (a.a === 'tap') for (const b of ui.buttons) if (SF.Input.inRect(a, b)) {
      if (b.id === 'pause') setPause(true);
      if (b.id === 'mute') toggleMute();
      if (b.id === 'radio') pending.radio = true;
      if (b.id === 'horn') pending.horn = true;
    }
    if (a.a === 'horn') pending.horn = true;
    if (a.a === 'radio') pending.radio = true;
  }
  const pending = { horn: false, radio: false };

  function menuPick(i) {
    if (i === 0) setPause(false);
    if (i === 1) { setPause(false); start(); }
    if (i === 2) { ui.reduced = !ui.reduced; r.reduced = ui.reduced; store.set('reduced', ui.reduced); }
    if (i === 3) { ui.subtitles = !ui.subtitles; store.set('subtitles', ui.subtitles); }
    if (i === 4) toggleMute();
  }
  function setPause(on) {
    if (on && ui.screen === 'play') { ui.screen = 'pause'; ui.menuSel = 0; SF.Audio.pause(true); }
    else if (!on && ui.screen === 'pause') { ui.screen = 'play'; SF.Audio.pause(false); }
  }
  function toggleMute() {
    ui.muted = !ui.muted; store.set('muted', ui.muted);
    SF.Audio.init(); SF.Audio.setMuted(ui.muted);
    if (SF.Audio.voiceEl) SF.Audio.voiceEl.volume = ui.muted ? 0 : 1;
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) setPause(true); });

  // --- loop --------------------------------------------------------------------
  let last = 0, acc = 0, driveIn = { throttle: 0, steer: 0, handbrake: false };
  function simStep() {
    let inp;
    if (ui.screen === 'title' || auto) inp = SF.Bot.drive(s, bot, STEP);
    else inp = Object.assign({}, driveIn);
    if (ui.screen === 'play') {
      if (pending.horn) { inp.horn = true; pending.horn = false; }
      if (pending.radio) { inp.radio = true; pending.radio = false; }
    }
    if (ui.screen === 'title') inp.radio = false;
    SF.Sim.update(s, STEP, inp);
    handle(s.events.slice());
    if (ui.screen === 'title' && s.phase === 'end') newShift(Date.now() % 100000, true);
  }

  function tick(now) {
    root.requestAnimationFrame(tick);
    if (capture) return; // a capture script drives frames itself
    const dt = Math.min(0.1, last ? (now - last) / 1000 : STEP);
    last = now;
    frame(dt);
  }

  function frame(dt) {
    const polled = SF.Input.poll(input);
    driveIn = polled.drive;
    r.input = driveIn;
    for (const a of polled.actions) act(a);
    const running = ui.screen === 'play' || ui.screen === 'title' || (ui.screen === 'end' && s.phase !== 'end');
    if (running) {
      acc += dt;
      while (acc >= STEP) { simStep(); acc -= STEP; clock += STEP; }
    } else if (ui.screen === 'end') clock += dt;
    if (ui.screen === 'play' && s.phase === 'end') ui.screen = 'end';
    if (ui.screen === 'play' || ui.screen === 'end') runVoices();
    SF.Audio.drive(s.player, driveIn.throttle, ui.screen === 'play');
    if (ui.screen !== 'pause') {
      if (ui.subT > 0) ui.subT -= dt;
      if (ui.toast) ui.toast.t -= dt;
      if (ui.rating) ui.rating.t -= dt;
    }
    updateRoute(dt);

    SF.Render.frame(r, s, ui.screen === 'pause' ? 0 : dt, running ? acc / STEP : 1);
    const ctx = r.ctx;
    if (ui.clean) return; // clean frames for the trailer and cover
    if (ui.screen === 'title') SF.HUD.title(ctx, r.w, r.h, ui, r.t);
    else {
      SF.HUD.draw(ctx, r, s, ui);
      if (ui.screen === 'pause') SF.HUD.pause(ctx, r.w, r.h, ui);
      if (ui.screen === 'end' && clock > endAt) SF.HUD.summary(ctx, r.w, r.h, s, ui, r.t);
    }
  }

  // the route to the current goal, along the roads (refreshed a few times a second)
  let routeT = 0;
  function updateRoute(dt) {
    routeT -= dt;
    if (routeT > 0 && ui.route && ui.route.key === goalKey()) return;
    routeT = 1;
    const g = goal();
    if (!g || s.phase === 'end') { ui.route = r.route = null; return; }
    const pts = SF.findPath(world, s.player.x, s.player.y, g.x, g.y);
    if (!pts) { ui.route = r.route = null; return; }
    pts.push({ x: g.x, y: g.y });
    // keep only the corners
    const out = [{ x: s.player.x, y: s.player.y }];
    for (let i = 1; i < pts.length - 1; i++) {
      const a = pts[i - 1], b = pts[i], c = pts[i + 1];
      if ((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x) !== 0) out.push(b);
    }
    out.push(pts[pts.length - 1]);
    ui.route = r.route = { pts: out, len: SF.pathLength(out), key: goalKey(), riding: !!s.ride };
  }
  function goal() { return SF.Sim.suggestedGoal(s); }
  function goalKey() { const g = goal(); return g ? Math.round(g.x) + ',' + Math.round(g.y) : ''; }

  // voices load in the background; the game is playable at once
  SF.Audio.loadVoices(Object.keys(SF.Cast.LINES), (n, total) => { ui.loading = n < total ? n + ' / ' + total : ''; });

  // hooks for automated playtests and screenshots
  root.__sf = {
    get state() { return s; }, get screen() { return ui.screen; }, ui, render: r,
    start, newShift, setAuto(v) { auto = v; },
    step(ms) { const n = Math.round(ms / (STEP * 1000)); for (let i = 0; i < n; i++) { simStep(); clock += STEP; if (ui.screen === 'play' && s.phase === 'end') { ui.screen = 'end'; } } r.cam.init = false; frame(0.0001); },
    frame,
  };
  if (params.get('play') === '1') start();
  root.requestAnimationFrame(tick);
})(typeof globalThis !== 'undefined' ? globalThis : this);
