// Prints tools/deck.html to a PDF. Usage: node tools/deck.js <out.pdf>
const { chromium } = require('/Users/zach/tools-pw/node_modules/playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
    await p.goto('file://' + path.resolve(__dirname, 'deck.html'));
    await p.waitForTimeout(800);
    await p.pdf({ path: process.argv[2], width: '1920px', height: '1080px', printBackground: true });
    await p.screenshot({ path: process.argv[2].replace(/\.pdf$/, '-p1.png') });
  } finally { await b.close(); }
})();
