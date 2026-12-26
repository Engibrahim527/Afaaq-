const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => { if (m.type()==='error') console.log('CON', m.text()); });
  await p.goto('http://localhost:8790/index.html'); await p.waitForFunction(() => window.READY && window.renderAt, null, { timeout: 60000 });
  const ts = process.argv.slice(2).map(Number);
  for (const t of ts) { const s = Date.now(); await p.evaluate(t => window.renderAt(t), t); await p.screenshot({ path: `st_${t}.jpg`, type: 'jpeg', quality: 80 }); console.log(t, Date.now() - s, 'ms'); }
  await b.close();
})();
