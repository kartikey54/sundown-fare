// Quick headless check: loads the game, collects console errors, saves a few frames.
const { chromium } = require('/Users/zach/tools-pw/node_modules/playwright');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const OUT = process.argv[2] || '/tmp';
(async () => {
  const b = await chromium.launch();
  const errors = [];
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    p.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    const t0 = Date.now();
    await p.goto('file://' + ROOT + '/index.html?seed=3&mute=1');
    await p.waitForFunction(() => window.__sf && window.__sf.screen === 'title');
    console.log('title in', Date.now() - t0, 'ms');
    await p.evaluate(() => window.__sf.step(3000));
    await p.screenshot({ path: OUT + '/s0-title.png' });
    await p.evaluate(() => { window.__sf.start(); window.__sf.setAuto(true); });
    for (const [t, name] of [[25, 's1'], [120, 's2'], [215, 's3'], [265, 's4'], [330, 's5']]) {
      await p.evaluate((t) => { const s = window.__sf; while (s.state.t < t && s.screen === 'play') s.step(1000); }, t);
      await p.screenshot({ path: OUT + '/' + name + '.png' });
      const info = await p.evaluate(() => { const s = window.__sf.state; return { t: s.t.toFixed(0), money: s.money, rides: s.rides.length, ride: s.ride && s.ride.hail.char, phase: s.phase }; });
      console.log(name, JSON.stringify(info));
    }
    // fps estimate on real frames
    const fps = await p.evaluate(() => new Promise((res) => { let n = 0; const t = performance.now(); const f = () => { n++; if (performance.now() - t < 2000) requestAnimationFrame(f); else res(n / 2); }; requestAnimationFrame(f); }));
    console.log('fps', fps);
  } finally { await b.close(); }
  console.log('errors', errors.length, errors.slice(0, 8).join('\n'));
})();
