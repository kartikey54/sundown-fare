// Captures the trailer: a real evening driven by the scripted driver, filmed
// on the game clock at 30 fps. Quiet stretches are skipped; pickups, arrivals,
// sunset and the finale are filmed. Writes frames, a voice log and a radio bed.
// Usage: node tools/trailer.js <out_dir> <http_base>
const { chromium } = require('/Users/zach/tools-pw/node_modules/playwright');
const fs = require('fs');
const OUT = process.argv[2], BASE = process.argv[3];
fs.mkdirSync(OUT + '/frames', { recursive: true });
(async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
    await p.goto(BASE + '/index.html?seed=3&mute=1&capture=1');
    await p.waitForFunction(() => window.__sf && window.__sf.screen === 'title');
    await p.waitForFunction(() => !window.__sf.ui.loading, null, { timeout: 60000 }).catch(() => {});
    await p.evaluate(() => {
      window.__out = 0; window.__rec = false; window.__voices = []; window.__ev = [];
      const say = SF.Audio.say;
      SF.Audio.say = (id, text) => { window.__voices.push({ id, out: window.__out, rec: window.__rec }); return say(id, text); };
      const fx = SF.Render.fx;
      SF.Render.fx = (r, e, s) => { window.__ev.push({ type: e.type, kind: e.hail ? e.hail.kind : e.result ? e.result.kind : null }); return fx(r, e, s); };
    });
    let n = 0;
    const shot = async () => { await p.screenshot({ path: `${OUT}/frames/f${String(n).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 82 }); n++; };
    const step = (rec) => p.evaluate((rec) => {
      window.__rec = rec; window.__ev = [];
      window.__sf.frame(1 / 30);
      if (rec) window.__out++;
      const s = window.__sf.state, pl = s.player;
      const tgt = SF.Sim.target(s);
      let near = 1e9;
      for (const h of s.hails) if (h.kind !== 'regular') near = Math.min(near, Math.hypot(h.from.x - pl.x, h.from.y - pl.y));
      return { ev: window.__ev, screen: window.__sf.screen, phase: s.phase, t: s.t,
        ride: s.ride ? { kind: s.ride.hail.kind, d: Math.hypot(tgt.x - pl.x, tgt.y - pl.y) } : null, near };
    }, rec);
    // title
    for (let i = 0; i < 30 * 5; i++) { await step(true); await shot(); }
    await p.evaluate(() => { window.__sf.start(); window.__sf.setAuto(true); });
    let rec = 30 * 30; // the opening: Lou's call and Rosa
    let endFrames = 0;
    const MAX = 30 * 215;
    while (n < MAX) {
      const st = await step(rec > 0);
      if (rec > 0) { await shot(); rec--; }
      for (const e of st.ev) {
        if (e.type === 'pickup' && e.kind !== 'regular') rec = Math.max(rec, 30 * 9);
        if (e.type === 'dropoff' && e.kind !== 'regular') rec = Math.max(rec, 30 * 4.5);
        if (e.type === 'sunset') rec = Math.max(rec, 30 * 7);
        if (e.type === 'beacon') rec = Math.max(rec, 30 * 13);
      }
      const story = st.ride && st.ride.kind !== 'regular';
      if ((story && st.ride.d < 520) || (!st.ride && st.near < 300)) rec = Math.max(rec, 6);
      if (st.ride && st.ride.kind === 'finale' && st.ride.d < 1500) rec = Math.max(rec, 6);
      if (st.screen === 'end') { rec = Math.max(rec, 1); if (++endFrames > 30 * 8) break; }
      if (n % 300 === 0 && rec > 0) console.log('frames', n, 't', st.t.toFixed(0));
    }
    const voices = await p.evaluate(() => window.__voices.filter((v) => v.rec));
    fs.writeFileSync(OUT + '/voices.json', JSON.stringify(voices));
    // a radio bed: 16 bars of the Sunset station, rendered offline, as 16-bit PCM
    const b64 = await p.evaluate(async () => {
      const f = await SF.Audio.renderRadio(38.4, 1);
      const i16 = new Int16Array(f.length);
      for (let i = 0; i < f.length; i++) i16[i] = Math.max(-1, Math.min(1, f[i])) * 32767;
      const u8 = new Uint8Array(i16.buffer); let s = '';
      for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
      return btoa(s);
    });
    fs.writeFileSync(OUT + '/radio.s16', Buffer.from(b64, 'base64'));
    console.log('done frames', n, 'voices', voices.length);
  } finally { await b.close(); }
})();
