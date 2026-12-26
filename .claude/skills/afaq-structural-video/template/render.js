const { chromium } = require('playwright');
const [a, b] = process.argv.slice(2).map(Number);
(async () => {
  const br = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await br.newPage({ viewport: { width: 1080, height: 1920 } });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://localhost:8790/index.html'); await p.waitForFunction(() => window.READY && window.renderAt, null, { timeout: 60000 });
  for (let f = a; f < b; f++) { await p.evaluate(t => window.renderAt(t), f / 30); await p.screenshot({ path: `fr/${String(f).padStart(5,'0')}.jpg`, type: 'jpeg', quality: 93 }); if (f % 100 === 0) console.log(f); }
  await br.close(); console.log('done', a, b);
})();
