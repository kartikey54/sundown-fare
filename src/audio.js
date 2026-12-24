// SUNDOWN FARE: sound. Engine, tyres, horn, city sounds and two radio
// stations are synthesised live with the Web Audio API. Character voices are
// small mp3 files made offline (see README).
(function (root) {
  'use strict';
  const SF = root.SF;
  const A = { ctx: null, muted: false, voices: {}, voiceEl: null, current: null, loaded: 0, total: 0, station: 1, step: 0, nextT: 0 };

  A.init = function () {
    if (A.ctx) { if (A.ctx.state === 'suspended' && !A.paused) A.ctx.resume(); return; }
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return;
    const c = A.ctx = new AC();
    A.master = c.createGain(); A.master.gain.value = A.muted ? 0 : 0.9;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    A.master.connect(comp).connect(c.destination);
    A.music = c.createGain(); A.music.gain.value = 0.3;
    A.musicDuck = c.createGain(); A.musicDuck.gain.value = 1;
    A.radioTone = c.createBiquadFilter(); A.radioTone.type = 'lowpass'; A.radioTone.frequency.value = 5200;
    A.music.connect(A.radioTone).connect(A.musicDuck).connect(A.master);
    A.sfx = c.createGain(); A.sfx.gain.value = 0.6; A.sfx.connect(A.master);
    A.voice = c.createGain(); A.voice.gain.value = 1.0; A.voice.connect(A.master);
    // noise buffer shared by tyres, drums and effects
    A.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = A.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // engine: two detuned saws through a low-pass
    A.eng = c.createGain(); A.eng.gain.value = 0;
    A.engF = c.createBiquadFilter(); A.engF.type = 'lowpass'; A.engF.frequency.value = 400; A.engF.Q.value = 3;
    A.o1 = c.createOscillator(); A.o1.type = 'sawtooth'; A.o1.frequency.value = 40;
    A.o2 = c.createOscillator(); A.o2.type = 'square'; A.o2.frequency.value = 20;
    const g2 = c.createGain(); g2.gain.value = 0.5;
    A.o1.connect(A.engF); A.o2.connect(g2).connect(A.engF); A.engF.connect(A.eng).connect(A.sfx);
    A.o1.start(); A.o2.start();
    // tyres: looping filtered noise
    A.tyre = c.createGain(); A.tyre.gain.value = 0;
    const tf = c.createBiquadFilter(); tf.type = 'bandpass'; tf.frequency.value = 1500; tf.Q.value = 2.5;
    const tn = c.createBufferSource(); tn.buffer = A.noise; tn.loop = true; tn.connect(tf).connect(A.tyre).connect(A.sfx); tn.start();
    A.vinyl = c.createGain(); A.vinyl.gain.value = 0;
    const vf = c.createBiquadFilter(); vf.type = 'highpass'; vf.frequency.value = 3000;
    const vn = c.createBufferSource(); vn.buffer = A.noise; vn.loop = true; vn.playbackRate.value = 0.37; vn.connect(vf).connect(A.vinyl).connect(A.music); vn.start();
    A.nextT = c.currentTime + 0.1;
    A.timer = setInterval(schedule, 25);
    decodeRaw();
  };

  A.setMuted = function (m) {
    A.muted = m;
    if (A.master) A.master.gain.setTargetAtTime(m ? 0 : 0.9, A.ctx.currentTime, 0.03);
  };
  A.pause = function (on) {
    A.paused = on;
    if (!A.ctx) return;
    if (on) A.ctx.suspend(); else A.ctx.resume();
    if (A.voiceEl) { if (on) A.voiceEl.pause(); else if (A.voiceEl.src && !A.voiceEl.ended) A.voiceEl.play().catch(() => {}); }
  };

  function tone(f, dur, type, vol, when, bus, slide, attack) {
    if (!A.ctx) return;
    const c = A.ctx, t = when || c.currentTime;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + (attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus || A.sfx); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, vol, when, type, freq, bus, q) {
    if (!A.ctx) return;
    const c = A.ctx, t = when || c.currentTime;
    const s = c.createBufferSource(); s.buffer = A.noise;
    const f = c.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = freq || 1000; if (q) f.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(bus || A.sfx); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }

  // per frame: engine and tyres follow the car
  A.drive = function (p, throttle, active) {
    if (!A.ctx) return;
    const t = A.ctx.currentTime;
    const sp = Math.abs(p.fwd) / 380;
    const gear = Math.min(3, Math.floor(sp * 4));
    const rpm = 0.25 + ((sp * 4) - gear) * 0.55 + gear * 0.06 + Math.max(0, throttle) * 0.12;
    const f = 34 + rpm * 70;
    A.o1.frequency.setTargetAtTime(f, t, 0.05); A.o2.frequency.setTargetAtTime(f / 2, t, 0.05);
    A.engF.frequency.setTargetAtTime(260 + rpm * 900 + Math.max(0, throttle) * 400, t, 0.06);
    A.eng.gain.setTargetAtTime(active ? 0.1 + Math.max(0, throttle) * 0.06 : 0, t, 0.1);
    const slip = active ? SF.clamp((p.slip - 50) / 160, 0, 1) * (p.surface === 'road' ? 1 : 0.4) : 0;
    A.tyre.gain.setTargetAtTime(slip * 0.22, t, 0.04);
  };

  A.sfxEvent = function (e, s) {
    if (!A.ctx) return;
    const c = A.ctx, t = c.currentTime;
    const near = (x, y) => SF.clamp(1 - Math.hypot(x - s.player.x, y - s.player.y) / 700, 0, 1);
    switch (e.type) {
      case 'bump': {
        const v = SF.clamp(e.impact / 250, 0.2, 1);
        tone(110, 0.25, 'sine', 0.5 * v, t, null, 40);
        noise(0.18, 0.4 * v, t, 'lowpass', e.what === 'water' ? 2400 : 700);
        if (e.what === 'car') tone(900, 0.06, 'square', 0.05 * v, t + 0.01);
        break;
      }
      case 'horn': tone(392, 0.32, 'square', 0.09, t, null, null, 0.01); tone(494, 0.32, 'square', 0.07, t, null, null, 0.01); break;
      case 'honk': { const v = near(e.x, e.y); if (v > 0.05) { tone(330, 0.22, 'sawtooth', 0.05 * v, t); tone(415, 0.22, 'sawtooth', 0.04 * v, t); } break; }
      case 'pickup': [523, 659, 784].forEach((f, i) => tone(f, 0.18, 'triangle', 0.18, t + i * 0.07)); break;
      case 'stop': [659, 784].forEach((f, i) => tone(f, 0.15, 'triangle', 0.16, t + i * 0.07)); break;
      case 'dropoff': {
        const n = Math.round(e.result.stars);
        noise(0.08, 0.2, t, 'highpass', 5000);
        tone(1568, 0.25, 'sine', 0.14, t + 0.03); tone(2093, 0.35, 'sine', 0.12, t + 0.09);
        for (let i = 0; i < n; i++) tone([523, 587, 659, 784, 880][i], 0.18, 'triangle', 0.12, t + 0.25 + i * 0.09);
        break;
      }
      case 'nearmiss': noise(0.35, 0.18, t, 'bandpass', 900, null, 1.5); break;
      case 'gulls': for (let i = 0; i < 3; i++) tone(1400 + Math.random() * 300, 0.16, 'sawtooth', 0.025, t + i * 0.12, null, 800); break;
      case 'radio': noise(0.22, 0.2, t, 'bandpass', 2400, null, 0.7); A.station = e.station; break;
      case 'hail': tone(988, 0.12, 'sine', 0.06, t); tone(1319, 0.16, 'sine', 0.05, t + 0.08); break;
      case 'sunset': [392, 494, 587, 740].forEach((f, i) => tone(f, 0.9, 'triangle', 0.06, t + i * 0.18, null, null, 0.2)); break;
      case 'beacon': [523, 659, 784, 1047].forEach((f, i) => tone(f, 1.2, 'triangle', 0.12, t + i * 0.2, null, null, 0.05)); break;
      default: break;
    }
  };
  A.firework = function () {
    if (!A.ctx) return;
    const t = A.ctx.currentTime;
    noise(0.9, 0.35, t, 'lowpass', 300);
    for (let i = 0; i < 6; i++) noise(0.05, 0.08, t + 0.3 + Math.random() * 0.5, 'highpass', 4000);
  };

  // --- radio ------------------------------------------------------------------
  const MIDI = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const STATIONS = {
    1: { bpm: 100, chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], swing: 0 },           // Am F C G
    2: { bpm: 76, chords: [[50, 53, 57, 60, 64], [55, 59, 62, 65, 69], [48, 52, 55, 59, 62], [57, 61, 64, 67, 70]], swing: 0.18 }, // Dm9 G13 Cmaj9 A7
  };
  function schedule() {
    if (!A.ctx || A.paused) return;
    const c = A.ctx;
    A.vinyl.gain.setTargetAtTime(A.station === 2 ? 0.05 : 0, c.currentTime, 0.2);
    while (A.nextT < c.currentTime + 0.12) {
      const st = STATIONS[A.station];
      const bpm = st ? st.bpm : 100;
      const dur = 60 / bpm / 4; // 16th note
      if (st) playStep(st, A.step, A.nextT + (A.step % 2 ? st.swing * dur : 0), dur);
      A.nextT += dur; A.step++;
    }
  }
  function playStep(st, step, t, dur) {
    const bar = Math.floor(step / 16) % 4, s16 = step % 16;
    const ch = st.chords[bar], M = A.music;
    if (st.bpm === 100) {
      if (s16 % 2 === 0) tone(MIDI(ch[0] - 24), dur * 1.8, 'sawtooth', 0.12, t, M, null, 0.01);       // bass 8ths
      if (s16 === 0) ch.forEach((n) => tone(MIDI(n), dur * 15, 'triangle', 0.05, t, M, null, 0.25));    // pad
      if (s16 === 0 || s16 === 8) tone(120, 0.18, 'sine', 0.35, t, M, 45);                             // kick
      if (s16 === 4 || s16 === 12) noise(0.16, 0.16, t, 'bandpass', 1800, M, 0.8);                     // snare
      if (s16 % 2 === 1) noise(0.04, 0.05, t, 'highpass', 7000, M);                                     // hats
      if (s16 % 4 === 2) tone(MIDI(ch[(s16 / 2) % 3] + 12), dur * 1.6, 'square', 0.025, t, M);         // arp
    } else {
      if (s16 === 0 || s16 === 10) tone(MIDI(ch[0] - 12), dur * 6, 'sine', 0.16, t, M, null, 0.02);      // soft bass
      if (s16 === 0 || s16 === 7) ch.forEach((n, i) => tone(MIDI(n), dur * 6, 'sine', 0.04, t + i * 0.012, M, null, 0.02)); // keys
      if (s16 === 0 || s16 === 9) tone(90, 0.2, 'sine', 0.22, t, M, 40);
      if (s16 === 4 || s16 === 12) noise(0.08, 0.08, t, 'bandpass', 2500, M, 2);
      if (s16 % 4 === 2) noise(0.03, 0.03, t, 'highpass', 8000, M);
    }
  }

  // Renders a stretch of a radio station offline (used to score the trailer).
  A.renderRadio = function (seconds, station) {
    const sr = 44100, off = new OfflineAudioContext(1, sr * seconds, sr);
    const saved = { ctx: A.ctx, music: A.music, noise: A.noise };
    A.ctx = off; A.music = off.createGain(); A.music.gain.value = 0.5; A.music.connect(off.destination);
    A.noise = off.createBuffer(1, sr * 2, sr);
    const d = A.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const st = STATIONS[station || 1], dur = 60 / st.bpm / 4;
    for (let step = 0, t = 0; t < seconds - 0.5; step++, t += dur) playStep(st, step, t + (step % 2 ? st.swing * dur : 0), dur);
    Object.assign(A, saved);
    return off.startRendering().then((buf) => Array.from(buf.getChannelData(0)));
  };

  // --- voices -----------------------------------------------------------------
  A.loadVoices = function (ids, onProgress) {
    A.total = ids.length;
    const http = /^https?:/.test(root.location.protocol);
    if (!http) { A.fileMode = true; A.loaded = ids.length; onProgress && onProgress(A.loaded, A.total); return; }
    let i = 0;
    const next = () => {
      if (i >= ids.length) return;
      const id = ids[i++];
      fetch('voices/' + id + '.mp3').then((r) => r.arrayBuffer()).then((buf) => new Promise((res, rej) => {
        if (!A.ctx) { A.raw = A.raw || {}; A.raw[id] = buf; res(); return; }
        A.ctx.decodeAudioData(buf, (b) => { A.voices[id] = b; res(); }, rej);
      })).catch(() => {}).then(() => { A.loaded++; onProgress && onProgress(A.loaded, A.total); next(); });
    };
    for (let k = 0; k < 3; k++) next();
  };
  function decodeRaw() {
    if (!A.raw || !A.ctx) return;
    for (const id in A.raw) { const buf = A.raw[id]; delete A.raw[id]; A.ctx.decodeAudioData(buf, (b) => { A.voices[id] = b; }, () => {}); }
  }

  // plays a line; returns its length in seconds (or an estimate)
  A.say = function (id, text) {
    const est = 1.2 + text.split(' ').length * 0.34;
    if (!A.ctx) return est;
    decodeRaw();
    const c = A.ctx, t = c.currentTime;
    if (A.current) { try { A.current.stop(); } catch (e) { /* already stopped */ } A.current = null; }
    if (A.voiceEl && !A.voiceEl.paused) A.voiceEl.pause();
    const b = A.voices[id];
    let len = est;
    if (b) {
      const src = c.createBufferSource(); src.buffer = b;
      src.connect(A.voice); src.start(t + 0.05); A.current = src; len = b.duration;
    } else {
      // not decoded yet (or opened from disk): stream the file instead
      if (!A.voiceEl) A.voiceEl = new Audio();
      A.voiceEl.src = 'voices/' + id + '.mp3';
      A.voiceEl.volume = A.muted ? 0 : 1;
      A.voiceEl.play().catch(() => {});
    }
    // duck the radio under speech
    A.musicDuck.gain.cancelScheduledValues(t);
    A.musicDuck.gain.setTargetAtTime(0.3, t, 0.08);
    A.musicDuck.gain.setTargetAtTime(1, t + len + 0.2, 0.4);
    return len;
  };

  SF.Audio = A;
})(typeof globalThis !== 'undefined' ? globalThis : this);
