// Headless playtest through the real input paths: keyboard, touch and pause.
// Prints PASS/FAIL per check. Runs on file:// so no server is needed.
const { chromium, devices } = require('/Users/zach/tools-pw/node_modules/playwright');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const OUT = process.argv[2];
let fails = 0;
const check = (ok, name) => { console.log((ok ? 'PASS ' : 'FAIL ') + name); if (!ok) fails++; };
(async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto('file://' + ROOT + '/index.html?seed=4');
    await p.waitForFunction(() => window.__sf && window.__sf.screen === 'title');
    await p.waitForTimeout(500);
    if (OUT) await p.screenshot({ path: OUT + '/title.png' });
    await p.keyboard.press('Enter'); await p.waitForTimeout(100);
    check(await p.evaluate(() => window.__sf.screen) === 'play', 'Enter starts a shift');
    const y0 = await p.evaluate(() => window.__sf.state.player.y);
    await p.keyboard.down('ArrowUp'); await p.waitForTimeout(1500); await p.keyboard.up('ArrowUp');
    const st = await p.evaluate(() => ({ y: window.__sf.state.player.y, sp: window.__sf.state.player.speed }));
    check(st.y < y0 - 150, 'holding Up drives north (moved ' + Math.round(y0 - st.y) + ' px)');
    await p.keyboard.down('ArrowDown'); await p.waitForTimeout(1800); await p.keyboard.up('ArrowDown');
    check(await p.evaluate(() => window.__sf.state.player.fwd) < -20, 'holding Down brakes, then reverses');
    await p.keyboard.press('KeyR');
    await p.waitForTimeout(100);
    check(await p.evaluate(() => window.__sf.state.radio) === 0, 'R turns the radio off in one press');
    await p.keyboard.press('KeyR'); await p.waitForTimeout(100);
    check(await p.evaluate(() => window.__sf.state.radio) === 2, 'R again tunes the other station');
    await p.keyboard.press('KeyP'); await p.waitForTimeout(100);
    check(await p.evaluate(() => window.__sf.screen) === 'pause', 'P pauses');
    const t1 = await p.evaluate(() => window.__sf.state.t);
    await p.waitForTimeout(600);
    check(await p.evaluate(() => window.__sf.state.t) === t1, 'clock stops while paused');
    if (OUT) await p.screenshot({ path: OUT + '/pause.png' });
    await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await p.waitForTimeout(100);
    check(await p.evaluate(() => window.__sf.ui.reduced) === true, 'pause menu toggles reduced motion with the keyboard');
    await p.keyboard.press('Escape'); await p.waitForTimeout(100);
    check(await p.evaluate(() => window.__sf.screen) === 'play', 'Esc resumes');
    await p.keyboard.press('KeyM'); await p.waitForTimeout(100);
    check(await p.evaluate(() => window.__sf.ui.muted) === true, 'M mutes');
    // drive to Rosa with the bot, then let the evening run out fast
    await p.evaluate(() => { window.__sf.setAuto(true); window.__sf.step(70000); });
    check(await p.evaluate(() => window.__sf.state.rides.length >= 1), 'first ride completes');
    await p.evaluate(() => { const s = window.__sf; while (s.screen === 'play') s.step(2000); s.step(4000); });
    check(await p.evaluate(() => window.__sf.screen) === 'end', 'shift ends on the summary screen');
    if (OUT) await p.screenshot({ path: OUT + '/summary.png' });
    check(errors.length === 0, 'no page errors (' + errors.join('; ') + ')');

    // phone: touch controls
    const ctx = await b.newContext({ ...devices['iPhone 13'] });
    const m = await ctx.newPage();
    const merr = [];
    m.on('pageerror', (e) => merr.push(e.message));
    await m.goto('file://' + ROOT + '/index.html?seed=5&mute=1');
    await m.waitForFunction(() => window.__sf && window.__sf.screen === 'title');
    await m.touchscreen.tap(200, 400); await m.waitForTimeout(100);
    check(await m.evaluate(() => window.__sf.screen) === 'play', 'tap starts on a phone');
    await m.evaluate(() => window.__sf.step(200));
    const L = await m.evaluate(() => window.__sf.ui.touchLayout);
    check(!!L, 'touch buttons are laid out');
    const cdp = await ctx.newCDPSession(m);
    const gx = L.gas.x + L.gas.w / 2, gy = L.gas.y + L.gas.h / 2;
    const sp0 = await m.evaluate(() => window.__sf.state.player.speed);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: gx, y: gy, id: 1 }] });
    await m.waitForTimeout(1200);
    const sp1 = await m.evaluate(() => window.__sf.state.player.speed);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    check(sp1 > sp0 + 100, 'holding GO accelerates (' + Math.round(sp1) + ')');
    await m.waitForTimeout(300);
    if (OUT) await m.screenshot({ path: OUT + '/phone.png' });
    check(merr.length === 0, 'no page errors on phone (' + merr.join('; ') + ')');
  } finally { await b.close(); }
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
