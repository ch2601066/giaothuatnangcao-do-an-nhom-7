// Xuất khung hình cho GIF và ảnh tĩnh từ trang trực quan hóa (chế độ sáng)
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const html = fs.readFileSync('vector-search.html', 'utf8');
  fs.mkdirSync('frames', { recursive: true }); fs.mkdirSync('../results/viz', { recursive: true });
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1180, height: 900 }, deviceScaleFactor: 1.4 });
  await p.setContent('<!doctype html><html><head><meta charset="utf-8"><style>.grid2{align-items:stretch}</style></head><body>' + html + '</body></html>');
  await p.waitForTimeout(300);
  const snap = async (sel, name) => { await p.locator(sel).first().screenshot({ path: name }); };
  let k = 0;
  for (let s = 0; s <= 360; s += 40) { await p.evaluate(s => { BF.seen = s; renderBF(); }, Math.min(s, 360)); await snap('#bf .grid2', `frames/bf_${String(k++).padStart(2, '0')}.png`); }
  await p.evaluate(() => { BF.seen = 360; renderBF(); }); await snap('#bf .grid2', `frames/bf_${String(k++).padStart(2, '0')}.png`);
  const nK = await p.evaluate(() => KH.length);
  for (let i = 0; i < nK; i++) { await p.evaluate(i => { KM.it = i; renderKM(); }, i); await snap('#km .grid2', `frames/km_${String(i).padStart(2, '0')}.png`); }
  k = 0;
  for (let s = 0; s < 5; s++) { await p.evaluate(s => { IV.np = 1; IV.step = s; renderIVF(); }, s); await snap('#ivf .grid2', `frames/ivf_${String(k++).padStart(2, '0')}.png`); }
  for (const np of [2, 3, 4]) { await p.evaluate(np => { IV.np = np; IV.step = 4; renderIVF(); }, np); await snap('#ivf .grid2', `frames/ivf_${String(k++).padStart(2, '0')}.png`); }
  // ảnh tĩnh cho báo cáo
  await p.evaluate(() => { BF.seen = 360; renderBF(); }); await snap('#bf-svg svg', '../results/viz/bf_done.png');
  await p.evaluate(() => { KM.it = 0; renderKM(); }); await snap('#km-svg svg', '../results/viz/km_init.png');
  await p.evaluate(() => { KM.it = KH.length - 1; renderKM(); }); await snap('#km-svg svg', '../results/viz/km_final.png');
  for (const [np, st] of [[1, 1], [1, 2], [1, 4], [3, 4]]) { await p.evaluate(([np, st]) => { IV.np = np; IV.step = st; renderIVF(); }, [np, st]); await snap('#ivf-svg svg', `../results/viz/ivf_np${np}_s${st}.png`); }
  await snap('#cx-svg svg', '../results/viz/complexity.png');
  await snap('#pipe', '../results/viz/pipeline.png');
  await b.close();
})();
