const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const html = fs.readFileSync(process.argv[2] || 'vector-search.html', 'utf8');
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 950 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setContent('<!doctype html><html><head><meta charset="utf-8"></head><body>' + html + '</body></html>');
  for (const id of ['bf', 'km', 'ivf', 'cx', 'res']) { await p.evaluate(id => document.getElementById(id).scrollIntoView(), id); await p.screenshot({ path: `s_${id}.png` }); }
  await p.setViewportSize({ width: 390, height: 800 }); console.log('errs', errs, 'sw', await p.evaluate(() => document.documentElement.scrollWidth)); await b.close();
})();
