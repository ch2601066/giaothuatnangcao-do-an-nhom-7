// ===== tiện ích =====
const NS = 'http://www.w3.org/2000/svg';
const el = (t, a = {}, txt) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; return e; };
const fmt = x => Math.round(x).toLocaleString('vi-VN');
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const W = 640, H = 440;
const CLUSTER_COLORS = ['#e07a5f', '#3d9970', '#4f6bed', '#c9a227', '#9b5de5', '#2a9d8f', '#e76f9a', '#6c8ead', '#b5651d', '#5aa02c', '#d1495b', '#00a6ed'];
// ===== dữ liệu đồ chơi: 6 chủ đề, 360 đoạn văn =====
const TOPICS = [['Thể thao', 150, 120], ['Kinh doanh', 470, 110], ['Sức khỏe', 520, 300], ['Pháp luật', 330, 250], ['Vi tính', 130, 330], ['Văn hóa', 300, 390]];
const R = rng(7), gauss = () => { let u = 0, v = 0; while (!u) u = R(); v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const PTS = [];
TOPICS.forEach(([name, cx, cy], ti) => { for (let i = 0; i < 60; i++) PTS.push({ x: Math.max(14, Math.min(W - 14, cx + gauss() * 62)), y: Math.max(14, Math.min(H - 14, cy + gauss() * 48)), t: ti }); });
const N = PTS.length, K5 = 5;
const d2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const trueTop = q => PTS.map((p, i) => [d2(p, q), i]).sort((a, b) => a[0] - b[0]).slice(0, K5).map(x => x[1]);
// ===== k-means 2D có lưu lịch sử =====
const KC = 12;
function kmeans2d(k, iters = 12) {
  const r = rng(11), C = [PTS[Math.floor(r() * N)]].map(p => ({ x: p.x, y: p.y }));
  while (C.length < k) { // k-means++
    const D = PTS.map(p => Math.min(...C.map(c => d2(p, c)))), S = D.reduce((a, b) => a + b, 0); let u = r() * S, j = 0;
    for (; j < N; j++) { u -= D[j]; if (u <= 0) break; } C.push({ x: PTS[Math.min(j, N - 1)].x, y: PTS[Math.min(j, N - 1)].y });
  }
  const hist = []; let prev = null;
  for (let it = 0; it < iters; it++) {
    const a = PTS.map(p => { let b = 0, bd = Infinity; C.forEach((c, j) => { const d = d2(p, c); if (d < bd) { bd = d; b = j; } }); return b; });
    const moved = prev ? a.filter((x, i) => x !== prev[i]).length : N;
    hist.push({ C: C.map(c => ({ ...c })), a, moved });
    if (prev && moved === 0) break;
    prev = a;
    for (let j = 0; j < k; j++) { const m = PTS.filter((_, i) => a[i] === j); if (m.length) { C[j].x = m.reduce((s, p) => s + p.x, 0) / m.length; C[j].y = m.reduce((s, p) => s + p.y, 0) / m.length; } }
  }
  return hist;
}
const KH = kmeans2d(KC);
const FIN = KH[KH.length - 1];
// ===== vẽ =====
function base(id, onClick) {
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img' });
  if (onClick) { svg.style.cursor = 'crosshair'; svg.addEventListener('click', e => { const r = svg.getBoundingClientRect(); onClick({ x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }); }); }
  document.getElementById(id).replaceChildren(svg); return svg;
}
function cells(svg, C, active, fade) { // tô vùng Voronoi bằng lưới ô nhỏ
  const g = el('g', { opacity: fade ? 0.10 : 0.14 }); const s = 16;
  for (let y = 0; y < H; y += s) for (let x = 0; x < W; x += s) {
    const p = { x: x + s / 2, y: y + s / 2 }; let b = 0, bd = Infinity; C.forEach((c, j) => { const d = d2(p, c); if (d < bd) { bd = d; b = j; } });
    g.appendChild(el('rect', { x, y, width: s, height: s, fill: CLUSTER_COLORS[b % 12], opacity: active && !active.has(b) ? 0.25 : 1 }));
  }
  svg.appendChild(g);
}
function star(svg, q) {
  const pts = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 6 : 14, a = -Math.PI / 2 + i * Math.PI / 5; pts.push(`${q.x + r * Math.cos(a)},${q.y + r * Math.sin(a)}`); }
  svg.appendChild(el('polygon', { points: pts.join(' '), fill: 'var(--hit)', stroke: 'var(--panel)', 'stroke-width': 2 }));
}
function ring(svg, p, color, dashed) { svg.appendChild(el('circle', { cx: p.x, cy: p.y, r: 9, fill: 'none', stroke: color, 'stroke-width': 2.6, 'stroke-dasharray': dashed ? '4 3' : 'none' })); }
function topicLabels(svg) { TOPICS.forEach(([n, x, y]) => svg.appendChild(el('text', { x, y: y - 58, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 600, fill: 'var(--muted)', 'font-family': 'Be Vietnam Pro, sans-serif' }, n))); }

// ===== Phần 1: pipeline =====
const PIPE = [['Câu hỏi', '“Đội tuyển Việt Nam thắng Thái Lan”'], ['Embedding', '[0,12; −0,03; 0,41; …] 256 số'], ['Tìm k = 5 vector gần nhất', 'theo cosine trong kho n đoạn văn'], ['Đưa cho LLM', 'đọc 5 đoạn văn rồi trả lời']];
document.getElementById('pipe').innerHTML = PIPE.map(([h, b], i) => `<div class="${i === 2 ? 'on' : ''}"><b>${i + 1}. ${h}</b><span class="${i === 1 ? 'vec' : 'note'}">${b}</span></div>`).join('');

// ===== Phần 1b: ví dụ thật =====
let EXI = 0;
function renderEX() {
  const E = window.EXAMPLES; if (!E) return;
  document.getElementById('ex-btns').innerHTML = '<span class="note">Thử câu hỏi:</span>' + E.map((e, i) => `<button type="button" data-ex="${i}" aria-pressed="${i === EXI}">${e.q}</button>`).join('');
  document.querySelectorAll('[data-ex]').forEach(b => b.onclick = () => { EXI = +b.dataset.ex; renderEX(); });
  const e = E[EXI], truth = new Set(e.runs[0].hits.map(h => h.id));
  document.getElementById('ex-grid').innerHTML = e.runs.map(r => `<div class="excol"><h3>${r.name}</h3><div class="meta">${r.ms.toFixed(3).replace('.', ',')} ms · ${fmt(r.ops)} phép tính</div><ol>` +
    r.hits.map(h => `<li class="${truth.has(h.id) ? '' : 'bad'}">${truth.has(h.id) ? '✓' : '✗'} ${h.title} <span class="tp">[${h.topic}]</span></li>`).join('') + '</ol></div>').join('');
}
renderEX();

// ===== Phần 2: vét cạn =====
const BF = { q: { x: 300, y: 175 }, seen: 0, timer: null };
const ORDER = PTS.map((_, i) => i).sort((a, b) => PTS[a].x - PTS[b].x); // quét từ trái sang phải cho dễ nhìn
function renderBF() {
  const svg = base('bf-svg', q => { BF.q = q; BF.seen = 0; renderBF(); }); topicLabels(svg);
  const seen = new Set(ORDER.slice(0, BF.seen));
  const best = [...seen].map(i => [d2(PTS[i], BF.q), i]).sort((a, b) => a[0] - b[0]).slice(0, K5).map(x => x[1]);
  if (BF.seen > 0 && BF.seen < N) { const xl = PTS[ORDER[BF.seen - 1]].x; svg.appendChild(el('line', { x1: xl, x2: xl, y1: 0, y2: H, stroke: 'var(--scan)', 'stroke-width': 2, 'stroke-dasharray': '6 4' })); }
  PTS.forEach((p, i) => svg.appendChild(el('circle', { cx: p.x, cy: p.y, r: 4.2, fill: seen.has(i) ? 'var(--scan)' : 'var(--dot)', opacity: seen.has(i) ? 0.9 : 0.55 })));
  best.forEach(i => { svg.appendChild(el('line', { x1: BF.q.x, y1: BF.q.y, x2: PTS[i].x, y2: PTS[i].y, stroke: 'var(--hit)', 'stroke-width': 1.2, opacity: 0.6 })); ring(svg, PTS[i], 'var(--hit)'); });
  star(svg, BF.q);
  svg.setAttribute('aria-label', `Vét cạn: đã xét ${BF.seen} trên ${N} điểm`);
  document.getElementById('bf-seen').textContent = BF.seen; document.getElementById('bf-n').textContent = N; document.getElementById('bf-ops').textContent = BF.seen;
  document.getElementById('bf-count').textContent = `${BF.seen} / ${N}`;
  document.getElementById('bf-ex').innerHTML = BF.seen === 0 ? '<b class="t">Chưa xét điểm nào</b>Vét cạn sẽ tính khoảng cách từ câu hỏi (★) tới từng điểm, giữ lại 5 điểm gần nhất đến giờ.'
    : BF.seen < N ? `<b class="t">Đã xét ${BF.seen} điểm</b>Vòng tròn chàm là 5 điểm gần nhất trong số đã xét. Chúng còn có thể thay đổi, vì chưa xét hết.`
    : `<b class="t">Xong: ${N} phép tính</b>Kết quả chắc chắn đúng. Kho có n đoạn văn thì cần n phép tính, mỗi phép tính d phép nhân: O(n·d) cho mỗi câu hỏi.`;
}
const bfStep = () => { BF.seen = Math.min(N, BF.seen + 40); renderBF(); };
document.getElementById('bf-step').onclick = () => { stopBF(); bfStep(); };
document.getElementById('bf-reset').onclick = () => { stopBF(); BF.seen = 0; renderBF(); };
function stopBF() { if (BF.timer) clearInterval(BF.timer); BF.timer = null; document.getElementById('bf-play').textContent = 'Tự chạy'; }
document.getElementById('bf-play').onclick = e => { if (BF.timer) return stopBF(); if (BF.seen >= N) BF.seen = 0; e.target.textContent = 'Dừng'; BF.timer = setInterval(() => { if (BF.seen >= N) return stopBF(); bfStep(); }, 450); };

// ===== Phần 3: k-means =====
const KM = { it: 0, timer: null };
function diamond(svg, c, color, size = 9, strong) { svg.appendChild(el('polygon', { points: `${c.x},${c.y - size} ${c.x + size},${c.y} ${c.x},${c.y + size} ${c.x - size},${c.y}`, fill: color, stroke: strong ? 'var(--ink)' : 'var(--panel)', 'stroke-width': strong ? 2.2 : 1.6 })); }
function renderKM() {
  const h = KH[KM.it], svg = base('km-svg'); cells(svg, h.C);
  PTS.forEach((p, i) => svg.appendChild(el('circle', { cx: p.x, cy: p.y, r: 4.2, fill: CLUSTER_COLORS[h.a[i] % 12], opacity: 0.9 })));
  if (KM.it > 0) KH[KM.it - 1].C.forEach((c, j) => svg.appendChild(el('line', { x1: c.x, y1: c.y, x2: h.C[j].x, y2: h.C[j].y, stroke: 'var(--ink)', 'stroke-width': 1.4, 'stroke-dasharray': '3 3', opacity: 0.6 })));
  h.C.forEach((c, j) => diamond(svg, c, CLUSTER_COLORS[j % 12], 9, true));
  svg.setAttribute('aria-label', `K-means vòng ${KM.it + 1}`);
  document.getElementById('km-it').textContent = KM.it + 1; document.getElementById('km-k').textContent = KC;
  document.getElementById('km-moved').textContent = KM.it === 0 ? 'khởi tạo' : h.moved;
  document.getElementById('km-count').textContent = `Vòng ${KM.it + 1} / ${KH.length}`;
  const sizes = Array(KC).fill(0); h.a.forEach(x => sizes[x]++);
  document.getElementById('km-tbl').innerHTML = '<span>Số điểm mỗi cụm:</span>' + sizes.map((s, j) => `<span class="mono"><i style="background:${CLUSTER_COLORS[j]};border-radius:2px"></i>${s}</span>`).join('');
  document.getElementById('km-ex').innerHTML = KM.it === 0 ? `<b class="t">Khởi tạo k-means++</b>Chọn ${KC} tâm (◆) rải đều: tâm sau ưu tiên điểm còn xa các tâm đã chọn. Mỗi điểm thuộc về tâm gần nhất; màu nền là vùng của từng tâm.`
    : KM.it === KH.length - 1 ? `<b class="t">Hội tụ sau ${KH.length} vòng</b>Không còn điểm đổi cụm. Lưu ${KC} tâm cụm và danh sách điểm của mỗi cụm. Chi phí mỗi vòng O(n·nlist·d).`
    : `<b class="t">Vòng ${KM.it + 1}</b>Tâm dời về trung bình các điểm của cụm (nét đứt là đường dời), rồi gán lại điểm: ${h.moved} điểm đổi cụm.`;
}
document.getElementById('km-step').onclick = () => { stopKM(); KM.it = Math.min(KH.length - 1, KM.it + 1); renderKM(); };
document.getElementById('km-reset').onclick = () => { stopKM(); KM.it = 0; renderKM(); };
function stopKM() { if (KM.timer) clearInterval(KM.timer); KM.timer = null; document.getElementById('km-play').textContent = 'Tự chạy'; }
document.getElementById('km-play').onclick = e => { if (KM.timer) return stopKM(); if (KM.it >= KH.length - 1) KM.it = 0; e.target.textContent = 'Dừng'; KM.timer = setInterval(() => { if (KM.it >= KH.length - 1) return stopKM(); KM.it++; renderKM(); }, 700); };

// ===== Phần 4: IVF tìm kiếm =====
const IV = { q: { x: 404, y: 196 }, step: 4, np: 1 };
const STEPS = ['Các cụm đã xây', 'So câu hỏi với các tâm cụm', 'Chọn nprobe cụm gần nhất', 'Tìm trong các cụm đã chọn', 'So với đáp án của vét cạn'];
function ivfState() {
  const C = FIN.C, a = FIN.a;
  const order = C.map((c, j) => [d2(c, IV.q), j]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  const chosen = new Set(order.slice(0, IV.np));
  const cand = PTS.map((_, i) => i).filter(i => chosen.has(a[i]));
  const found = cand.map(i => [d2(PTS[i], IV.q), i]).sort((x, y) => x[0] - y[0]).slice(0, K5).map(x => x[1]);
  const truth = trueTop(IV.q);
  const rec = found.filter(i => truth.includes(i)).length / K5;
  return { C, a, order, chosen, cand, found, truth, rec };
}
function renderIVF() {
  const S = ivfState(), st = IV.step, svg = base('ivf-svg', q => { IV.q = q; renderIVF(); });
  cells(svg, S.C, st >= 2 ? S.chosen : null);
  PTS.forEach((p, i) => { const inC = S.chosen.has(S.a[i]);
    svg.appendChild(el('circle', { cx: p.x, cy: p.y, r: 4.2, fill: st >= 3 && inC ? 'var(--scan)' : CLUSTER_COLORS[S.a[i] % 12], opacity: st >= 2 && !inC ? 0.25 : 0.9 })); });
  if (st >= 1) S.C.forEach((c, j) => svg.appendChild(el('line', { x1: IV.q.x, y1: IV.q.y, x2: c.x, y2: c.y, stroke: st >= 2 && S.chosen.has(j) ? 'var(--hit)' : 'var(--dot)', 'stroke-width': st >= 2 && S.chosen.has(j) ? 2.4 : 1, opacity: st >= 2 && !S.chosen.has(j) ? 0.35 : 0.8 })));
  S.C.forEach((c, j) => diamond(svg, c, CLUSTER_COLORS[j % 12], 8, st >= 2 && S.chosen.has(j)));
  if (st >= 3) S.found.forEach(i => ring(svg, PTS[i], 'var(--hit)'));
  if (st >= 4) S.truth.filter(i => !S.found.includes(i)).forEach(i => ring(svg, PTS[i], 'var(--miss)', true));
  star(svg, IV.q);
  const cOps = st >= 1 ? KC : 0, pOps = st >= 3 ? S.cand.length : 0;
  document.getElementById('ivf-c').textContent = cOps; document.getElementById('ivf-p').textContent = pOps; document.getElementById('ivf-ops').textContent = cOps + pOps;
  document.getElementById('ivf-n').textContent = N; document.getElementById('ivf-rec').textContent = st >= 4 ? `${S.rec * 5}/5` : '–';
  document.getElementById('ivf-np').value = IV.np; document.getElementById('ivf-npv').textContent = IV.np;
  document.getElementById('ivf-count').textContent = `Bước ${st + 1} / 5: ${STEPS[st]}`;
  const miss = S.truth.filter(i => !S.found.includes(i)).length;
  const ex = [
    `<b class="t">Đã có ${KC} cụm từ bước chuẩn bị</b>Câu hỏi ★ vừa tới. IVF chưa nhìn vào điểm nào cả.`,
    `<b class="t">${KC} phép tính với tâm cụm</b>Thay vì so với ${N} điểm, IVF so câu hỏi với ${KC} tâm cụm ◆ trước.`,
    `<b class="t">Mở ${IV.np} cụm gần nhất</b>Chỉ các điểm trong ${IV.np} cụm sáng màu được xét tiếp; ${N - S.cand.length} điểm còn lại bị bỏ qua.`,
    `<b class="t">${S.cand.length} phép tính trong cụm</b>Tổng cộng ${KC + S.cand.length} phép tính, bằng ${Math.round(100 * (KC + S.cand.length) / N)}% của vét cạn.`,
    miss ? `<b class="t">Recall@5 = ${5 - miss}/5</b>${miss} điểm đúng (vòng đỏ nét đứt) nằm ở cụm không được mở. Tăng nprobe để giảm bỏ sót, đổi lại tốn thêm phép tính.`
      : `<b class="t">Recall@5 = 5/5</b>Tìm đủ 5 điểm như vét cạn mà chỉ dùng ${KC + S.cand.length} phép tính thay vì ${N}.`];
  document.getElementById('ivf-ex').innerHTML = ex[st];
  svg.setAttribute('aria-label', `IVF bước ${st + 1}, nprobe ${IV.np}, recall ${S.rec}`);
}
document.getElementById('ivf-step').onclick = () => { IV.step = (IV.step + 1) % 5; renderIVF(); };
document.getElementById('ivf-reset').onclick = () => { IV.step = 0; renderIVF(); };
document.getElementById('ivf-np').oninput = e => { IV.np = +e.target.value; IV.step = 4; renderIVF(); };

// ===== Phần 5: độ phức tạp =====
function renderCX() {
  const n = Math.round(10 ** +document.getElementById('cx-n').value), p = +document.getElementById('cx-p').value, sq = Math.sqrt(n);
  const ivf = sq + Math.min(n, p * sq);
  document.getElementById('cx-nv').textContent = fmt(n); document.getElementById('cx-pv').textContent = p;
  document.getElementById('cx-bf').textContent = fmt(n); document.getElementById('cx-ivf').textContent = fmt(ivf); document.getElementById('cx-x').textContent = (n / ivf).toFixed(1).replace('.', ',') + ' lần';
  const w = 560, h = 320, x0 = 64, x1 = w - 16, y0 = 16, y1 = h - 40, lx = v => x0 + (x1 - x0) * (Math.log10(v) - 3) / 4, ly = v => y1 - (y1 - y0) * (Math.log10(v) - 1) / 6;
  const svg = el('svg', { viewBox: `0 0 ${w} ${h}`, role: 'img', 'aria-label': 'Số phép tính theo n, thang log' });
  for (let e = 1; e <= 7; e++) { svg.appendChild(el('line', { x1: x0, x2: x1, y1: ly(10 ** e), y2: ly(10 ** e), stroke: 'var(--line)' })); svg.appendChild(el('text', { x: x0 - 8, y: ly(10 ** e) + 4, 'text-anchor': 'end', 'font-size': 11, fill: 'var(--muted)', 'font-family': 'JetBrains Mono, monospace' }, `10^${e}`)); }
  for (let e = 3; e <= 7; e++) svg.appendChild(el('text', { x: lx(10 ** e), y: h - 20, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--muted)', 'font-family': 'JetBrains Mono, monospace' }, `10^${e}`));
  svg.appendChild(el('text', { x: x1, y: h - 4, 'text-anchor': 'end', 'font-size': 11, fill: 'var(--muted)', 'font-family': 'Be Vietnam Pro, sans-serif' }, 'n (số đoạn văn)'));
  const line = (f, col, wd) => { const pts = []; for (let e = 3; e <= 7.001; e += 0.05) { const v = 10 ** e; pts.push(`${lx(v)},${ly(f(v))}`); } svg.appendChild(el('polyline', { points: pts.join(' '), fill: 'none', stroke: col, 'stroke-width': wd })); };
  line(v => v, 'var(--scan)', 3); line(v => Math.sqrt(v) + Math.min(v, p * Math.sqrt(v)), 'var(--hit)', 3);
  svg.appendChild(el('circle', { cx: lx(n), cy: ly(n), r: 5, fill: 'var(--scan)' })); svg.appendChild(el('circle', { cx: lx(n), cy: ly(ivf), r: 5, fill: 'var(--hit)' }));
  svg.appendChild(el('line', { x1: lx(n), x2: lx(n), y1: ly(n), y2: ly(ivf), stroke: 'var(--muted)', 'stroke-dasharray': '3 3' }));
  [['Vét cạn: n', 'var(--scan)', 0], [`IVF: √n + ${p}·√n`, 'var(--hit)', 1]].forEach(([t, c, k]) => { svg.appendChild(el('line', { x1: x0 + 12, x2: x0 + 32, y1: y0 + 10 + k * 18, y2: y0 + 10 + k * 18, stroke: c, 'stroke-width': 3 })); svg.appendChild(el('text', { x: x0 + 38, y: y0 + 14 + k * 18, 'font-size': 12, fill: 'var(--ink)', 'font-family': 'Be Vietnam Pro, sans-serif' }, t)); });
  document.getElementById('cx-svg').replaceChildren(svg);
}
document.getElementById('cx-n').oninput = renderCX; document.getElementById('cx-p').oninput = renderCX;

// ===== Phần 6: kết quả thực nghiệm =====
function renderRES() {
  const D = window.RESULTS; if (!D) return;
  document.querySelectorAll('.nCorpus').forEach(e => e.textContent = fmt(D.n_corpus));
  const main = D.tests[0].nprobe, ns = [...new Set(D.rows.map(r => r.n))];
  const bf = ns.map(n => D.rows.find(r => r.n === n && r.algo === 'brute')), iv = ns.map(n => D.rows.find(r => r.n === n && r.algo === 'ivf' && r.nprobe === main));
  document.getElementById('res-sub').textContent = `${D.n_queries} câu hỏi là tiêu đề bài báo không nằm trong kho; vector ${D.dim} chiều (TF-IDF + SVD); k = ${D.k}. IVF dùng nlist = √n cụm, nprobe = ${main} ở biểu đồ trái. Thời gian là trung vị trên các câu hỏi, mỗi câu đo ${5} lần lấy nhỏ nhất, 1 luồng CPU.`;
  // biểu đồ thời gian theo n (log-log)
  const w = 520, h = 320, x0 = 60, x1 = w - 16, y0 = 30, y1 = h - 44;
  const ys = [...bf, ...iv].map(r => r.ms_median), lo = Math.floor(Math.log10(Math.min(...ys))), hi = Math.ceil(Math.log10(Math.max(...ys)));
  const lx = v => x0 + (x1 - x0) * (Math.log10(v) - Math.log10(ns[0])) / (Math.log10(ns.at(-1)) - Math.log10(ns[0])), ly = v => y1 - (y1 - y0) * (Math.log10(v) - lo) / (hi - lo);
  let svg = el('svg', { viewBox: `0 0 ${w} ${h}`, role: 'img', 'aria-label': 'Thời gian mỗi truy vấn theo n' });
  svg.appendChild(el('text', { x: x0, y: 18, 'font-size': 13, 'font-weight': 700, fill: 'var(--ink)', 'font-family': 'Be Vietnam Pro, sans-serif' }, 'Thời gian mỗi truy vấn (ms, thang log)'));
  for (let e = lo; e <= hi; e++) { svg.appendChild(el('line', { x1: x0, x2: x1, y1: ly(10 ** e), y2: ly(10 ** e), stroke: 'var(--line)' })); svg.appendChild(el('text', { x: x0 - 8, y: ly(10 ** e) + 4, 'text-anchor': 'end', 'font-size': 11, fill: 'var(--muted)', 'font-family': 'JetBrains Mono, monospace' }, String(10 ** e).replace('.', ','))); }
  ns.forEach(n => svg.appendChild(el('text', { x: lx(n), y: h - 26, 'text-anchor': 'middle', 'font-size': 10.5, fill: 'var(--muted)', 'font-family': 'JetBrains Mono, monospace' }, n >= 1000 ? (n / 1000).toFixed(n % 1000 ? 1 : 0) + 'k' : n)));
  svg.appendChild(el('text', { x: x1, y: h - 8, 'text-anchor': 'end', 'font-size': 11, fill: 'var(--muted)', 'font-family': 'Be Vietnam Pro, sans-serif' }, 'n (số bài báo)'));
  [[bf, 'var(--scan)', 'Vét cạn'], [iv, 'var(--hit)', `IVF, nprobe = ${main}`]].forEach(([arr, col, name], k) => {
    svg.appendChild(el('polyline', { points: arr.map(r => `${lx(r.n)},${ly(r.ms_median)}`).join(' '), fill: 'none', stroke: col, 'stroke-width': 3 }));
    arr.forEach(r => svg.appendChild(el('circle', { cx: lx(r.n), cy: ly(r.ms_median), r: 4, fill: col })));
    svg.appendChild(el('line', { x1: x0 + 10, x2: x0 + 30, y1: y0 + 8 + k * 18, y2: y0 + 8 + k * 18, stroke: col, 'stroke-width': 3 }));
    svg.appendChild(el('text', { x: x0 + 36, y: y0 + 12 + k * 18, 'font-size': 12, fill: 'var(--ink)', 'font-family': 'Be Vietnam Pro, sans-serif' }, name));
  });
  document.getElementById('res-time').replaceChildren(svg);
  // recall và thời gian theo nprobe ở n lớn nhất
  const nM = ns.at(-1), pr = D.rows.filter(r => r.n === nM && r.algo === 'ivf'), bfM = bf.at(-1);
  const px = p => x0 + 14 + (x1 - 40 - x0) * Math.log2(p) / Math.log2(pr.at(-1).nprobe), pyR = v => y1 - (y1 - y0) * (v - 0.5) / 0.5;
  svg = el('svg', { viewBox: `0 0 ${w} ${h}`, role: 'img', 'aria-label': 'Recall theo nprobe' });
  svg.appendChild(el('text', { x: x0, y: 18, 'font-size': 13, 'font-weight': 700, fill: 'var(--ink)', 'font-family': 'Be Vietnam Pro, sans-serif' }, `Recall@5 theo nprobe (n = ${fmt(nM)}, nlist = ${pr[0].nlist})`));
  for (let v = 0.5; v <= 1.0001; v += 0.1) { svg.appendChild(el('line', { x1: x0, x2: x1, y1: pyR(v), y2: pyR(v), stroke: 'var(--line)' })); svg.appendChild(el('text', { x: x0 - 8, y: pyR(v) + 4, 'text-anchor': 'end', 'font-size': 11, fill: 'var(--muted)', 'font-family': 'JetBrains Mono, monospace' }, v.toFixed(1).replace('.', ','))); }
  svg.appendChild(el('polyline', { points: pr.map(r => `${px(r.nprobe)},${pyR(r.recall)}`).join(' '), fill: 'none', stroke: 'var(--hit)', 'stroke-width': 3 }));
  pr.forEach(r => { svg.appendChild(el('circle', { cx: px(r.nprobe), cy: pyR(r.recall), r: 4.5, fill: 'var(--hit)' }));
    svg.appendChild(el('text', { x: px(r.nprobe), y: h - 26, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--muted)', 'font-family': 'JetBrains Mono, monospace' }, r.nprobe));
    svg.appendChild(el('text', { x: px(r.nprobe), y: pyR(r.recall) - 10, 'text-anchor': 'middle', 'font-size': 10.5, fill: 'var(--muted)', 'font-family': 'JetBrains Mono, monospace' }, `${r.ms_median.toFixed(2).replace('.', ',')} ms`)); });
  svg.appendChild(el('text', { x: x1, y: h - 8, 'text-anchor': 'end', 'font-size': 11, fill: 'var(--muted)', 'font-family': 'Be Vietnam Pro, sans-serif' }, `nprobe (vét cạn: ${bfM.ms_median.toFixed(2).replace('.', ',')} ms, recall 1,0)`));
  document.getElementById('res-rec').replaceChildren(svg);
  // bảng Wilcoxon
  const pf = p => p < 1e-4 ? '< 0,0001' : p.toFixed(4).replace('.', ',');
  document.getElementById('res-tbl').innerHTML = '<thead><tr><th>n</th><th style="text-align:right">nlist</th><th style="text-align:right">Vét cạn (ms)</th><th style="text-align:right">IVF (ms)</th><th style="text-align:right">Nhanh hơn (lần)</th><th style="text-align:right">Recall@5</th><th style="text-align:right">p (Wilcoxon)</th><th>Kết luận (α = 0,05)</th></tr></thead><tbody>' +
    D.tests.map(t => { const rr = D.rows.find(r => r.n === t.n && r.algo === 'ivf' && r.nprobe === t.nprobe); const sig = t.p < 0.05;
      return `<tr><td class="mono">${fmt(t.n)}</td><td class="n">${t.nlist}</td><td class="n">${t.bf_ms.toFixed(3).replace('.', ',')}</td><td class="n">${t.ivf_ms.toFixed(3).replace('.', ',')}</td><td class="n">${t.speedup.toFixed(2).replace('.', ',')}</td><td class="n">${rr.recall.toFixed(3).replace('.', ',')}</td><td class="n">${pf(t.p)}</td><td>${!sig ? 'chưa khác biệt' : t.ivf_ms < t.bf_ms ? 'IVF nhanh hơn' : 'vét cạn nhanh hơn'}</td></tr>`; }).join('') + '</tbody>';
  const s = D.sys; document.getElementById('res-sys').textContent = `Cấu hình máy: ${s.cpu}, ${s.cores} nhân, ${s.ram_gb ?? '?'} GB RAM; ${s.platform}; Python ${s.python}, NumPy ${s.numpy}; giới hạn ${s.threads} luồng.`;
}
(function pickQuery() { // chọn sẵn một câu hỏi gần ranh giới: nprobe = 1 bỏ sót, nprobe = 3 đủ
  const save = IV.np; let best = null;
  for (let y = 60; y < H - 60 && !best; y += 9) for (let x = 120; x < W - 120; x += 9) {
    IV.q = { x, y }; IV.np = 1; const r1 = ivfState().rec; IV.np = 3; const r3 = ivfState().rec;
    if (r1 <= 0.6 && r3 === 1) { best = { x, y }; break; } }
  IV.q = best || { x: 404, y: 196 }; IV.np = save;
})();
renderBF(); renderKM(); renderIVF(); renderCX(); renderRES();
