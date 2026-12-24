// Screenshots and the 16:9 cover, taken from a real shift driven by the
// scripted driver. Usage: node tools/shots.js <out_dir>
const { chromium } = require('/Users/zach/tools-pw/node_modules/playwright');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const OUT = process.argv[2] || path.join(ROOT, 'docs');
(async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
    await p.goto('file://' + ROOT + '/index.html?seed=3&mute=1&capture=1');
    await p.waitForFunction(() => window.__sf && window.__sf.screen === 'title');
    await p.evaluate(() => { for (let i = 0; i < 90; i++) window.__sf.frame(1 / 30); });
    await p.screenshot({ path: OUT + '/title.png' });
    await p.evaluate(() => { window.__sf.start(); window.__sf.setAuto(true); });
    // run until a condition holds, then a little longer so the camera settles
    const until = async (fn, arg) => p.evaluate(({ fn, arg }) => {
      const f = new Function('s', 'arg', 'return ' + fn);
      let n = 0;
      while (!f(window.__sf.state, arg) && n++ < 30 * 500 && window.__sf.state.phase !== 'end') window.__sf.frame(1 / 30);
      for (let i = 0; i < 20; i++) window.__sf.frame(1 / 30);
      return { t: window.__sf.state.t, ride: window.__sf.state.ride && window.__sf.state.ride.hail.char };
    }, { fn, arg });
    console.log(await until("s.ride && s.ride.hail.char === 'theo' && s.ride.t > 4"));
    await p.screenshot({ path: OUT + '/screen-1-theo.png' });
    console.log(await until("s.ride && s.player.y > 2760 && s.player.x > 1500 && s.player.speed > 120"));
    await p.screenshot({ path: OUT + '/screen-2-boardwalk.png' });
    console.log(await until("s.t > 236 && s.player.speed > 150"));
    await p.screenshot({ path: OUT + '/screen-3-dusk.png' });
    await p.evaluate(() => { window.__sf.ui.clean = true; window.__sf.frame(1 / 30); });
    await p.screenshot({ path: OUT + '/dusk-clean.png' });
    await p.evaluate(() => { window.__sf.ui.clean = false; });
    console.log(await until("s.ride && s.ride.hail.kind === 'finale' && s.ride.t > 3"));
    await p.screenshot({ path: OUT + '/screen-4-night.png' });
    console.log(await until("s.phase === 'fireworks' && s.fireworksT > 3"));
    await p.screenshot({ path: OUT + '/screen-5-beacon.png' });
    await p.evaluate(() => { window.__sf.ui.clean = true; window.__sf.frame(1 / 30); });
    await p.screenshot({ path: OUT + '/cover-bg.png' });
    await p.evaluate(() => { window.__sf.ui.clean = false; });
    await p.evaluate(() => { for (let i = 0; i < 30 * 14; i++) window.__sf.frame(1 / 30); });
    await p.screenshot({ path: OUT + '/screen-6-summary.png' });
    const c = await b.newPage({ viewport: { width: 1920, height: 1080 } });
    await c.goto('file://' + ROOT + '/tools/cover.html?img=' + encodeURIComponent('file://' + OUT + '/cover-bg.png'));
    await c.waitForTimeout(400);
    await c.screenshot({ path: OUT + '/cover-1920x1080.png' });
  } finally { await b.close(); }
})();
