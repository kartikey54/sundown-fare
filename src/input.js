// SUNDOWN FARE: keyboard, touch and gamepad, merged into one input per frame.
// Presses are queued, so a tap shorter than a frame is never lost.
(function (root) {
  'use strict';
  const SF = root.SF;

  function create(canvas, ui) {
    const I = { keys: {}, queue: [], pointers: new Map(), touch: false, padPrev: [], ui };
    const press = (a, x, y) => I.queue.push({ a, x, y });
    const map = { KeyH: 'horn', KeyR: 'radio', KeyP: 'pause', Escape: 'pause', KeyM: 'mute', Enter: 'confirm', Space: 'space',
      ArrowUp: 'up', ArrowDown: 'down', KeyW: 'up', KeyS: 'down' };
    root.addEventListener('keydown', (e) => {
      if (e.repeat && !/Arrow/.test(e.code)) { I.keys[e.code] = true; return; }
      I.keys[e.code] = true;
      if (map[e.code]) press(map[e.code]);
      if (/Arrow|Space/.test(e.code)) e.preventDefault();
    });
    root.addEventListener('keyup', (e) => { I.keys[e.code] = false; });
    root.addEventListener('blur', () => { I.keys = {}; I.pointers.clear(); press('blur'); });

    const pos = (e) => ({ x: e.clientX, y: e.clientY });
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') I.touch = ui.touch = true;
      canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
      const p = pos(e);
      I.pointers.set(e.pointerId, p);
      press('tap', p.x, p.y);
      e.preventDefault();
    });
    canvas.addEventListener('pointermove', (e) => { if (I.pointers.has(e.pointerId)) I.pointers.set(e.pointerId, pos(e)); });
    const up = (e) => { I.pointers.delete(e.pointerId); };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    return I;
  }

  function inRect(p, b) { return b && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h; }

  // Returns { drive: {throttle, steer, handbrake}, actions: [...] }
  function poll(I) {
    const k = I.keys;
    let steer = (k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0);
    let throttle = (k.ArrowUp || k.KeyW ? 1 : 0) - (k.ArrowDown || k.KeyS ? 1 : 0);
    let handbrake = !!k.Space || !!k.ShiftLeft;
    const actions = I.queue.splice(0);
    // touch buttons
    const L = I.ui.touchLayout, ts = {};
    if (L) for (const p of I.pointers.values()) {
      if (inRect(p, L.left)) ts.left = true;
      if (inRect(p, L.right)) ts.right = true;
      if (inRect(p, L.gas)) ts.gas = true;
      if (inRect(p, L.brake)) ts.brake = true;
      if (inRect(p, L.drift)) ts.drift = true;
    }
    I.ui.touchState = ts;
    if (ts.left || ts.right) steer = (ts.right ? 1 : 0) - (ts.left ? 1 : 0);
    if (ts.gas || ts.brake) throttle = (ts.gas ? 1 : 0) - (ts.brake ? 1 : 0);
    if (ts.drift) { handbrake = true; if (!ts.brake) throttle = Math.max(throttle, 0.6); }
    // gamepad
    const pads = root.navigator && root.navigator.getGamepads ? root.navigator.getGamepads() : [];
    for (const gp of pads) {
      if (!gp) continue;
      const b = (i) => gp.buttons[i] && (gp.buttons[i].value > 0.4 || gp.buttons[i].pressed);
      const edge = (i, a) => { const on = b(i); if (on && !I.padPrev[i]) actions.push({ a }); I.padPrev[i] = on; };
      const ax = gp.axes[0] || 0;
      if (Math.abs(ax) > 0.15) steer = SF.clamp((Math.abs(ax) - 0.15) / 0.85, 0, 1) * Math.sign(ax);
      if (b(14)) steer = -1; if (b(15)) steer = 1;
      const rt = gp.buttons[7] ? gp.buttons[7].value : 0, lt = gp.buttons[6] ? gp.buttons[6].value : 0;
      if (rt > 0.05 || lt > 0.05) throttle = rt - lt;
      if (b(0)) handbrake = true;
      edge(0, 'confirm'); edge(1, 'horn'); edge(3, 'radio'); edge(9, 'pause'); edge(8, 'pause'); edge(12, 'up'); edge(13, 'down');
      break;
    }
    return { drive: { throttle, steer, handbrake }, actions };
  }

  SF.Input = { create, poll, inRect };
})(typeof globalThis !== 'undefined' ? globalThis : this);
