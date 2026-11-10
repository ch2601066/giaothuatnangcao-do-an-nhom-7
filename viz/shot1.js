const { chromium } = require('playwright'); const fs = require('fs');
(async () => { const html = fs.readFileSync('vector-search.html', 'utf8'); const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 950 } });
  await p.setContent('<!doctype html><html><head><meta charset="utf-8"></head><body>' + html + '</body></html>');
  await p.click('[data-ex="2"]'); await p.screenshot({ path: 's_top.png' }); await b.close(); })();
