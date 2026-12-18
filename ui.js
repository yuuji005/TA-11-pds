const $ = id => document.getElementById(id);
let ref = null;
const COL = { ref: '#6b7280', euler: '#2563eb', rk4: '#ea580c', be: '#16a34a' };
const NAME = { euler: 'Euler eksplisit', rk4: 'RK4 eksplisit', be: 'Backward Euler (implisit)' };
const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const fmt = (x, d = 3) => {
  if (x === 0) return '0';
  if (Math.abs(x) < 1e3 && Math.abs(x) >= 1e-3) return String(+x.toPrecision(d));
  const [m, e] = x.toExponential(d - 1).split('e');
  return m + '×10' + String(+e).split('').map(c => SUP[c]).join('');
};
const hFromSlider = () => Math.pow(10, +$('h').value);

function stiffPanel(h) {
  const rows = [0.01, 1, 10, 40].map(t => {
    const y = ['y1', 'y2', 'y3'].map(k => interp(ref, t, k)), e = eig(y);
    return `<tr><td>${t}</td><td>${fmt(e.max)}</td><td>${fmt(e.min)}</td><td>${fmt(e.S)}</td><td>${fmt(e.hMax)}</td></tr>`;
  }).join('');
  const hm = eig(['y1', 'y2', 'y3'].map(k => interp(ref, 1, k))).hMax;
  $('stiff').innerHTML = `<table><tr><th>t</th><th>|λ| maks</th><th>|λ| min (≠0)</th><th>Rasio S</th><th>h maks Euler (2/|λ|)</th></tr>${rows}</table>` +
    `<p class="${h > hm ? 'warn' : 'ok'}">h kamu = ${fmt(h)} ${h > hm ? '&gt;' : '≤'} batas stabilitas Euler sekitar ${fmt(hm)} (t = 1): metode eksplisit ${h > hm ? '<b>diprediksi tidak stabil</b>' : 'diprediksi stabil'}.</p>`;
}

function update() {
  if (!ref) return;
  const h = hFromSlider(), key = $('var').value, T = 40;
  $('hv').textContent = fmt(h);
  stiffPanel(h);
  const runs = {};
  for (const [id, step] of [['euler', euler], ['rk4', rk4], ['be', backwardEuler]]) if ($(id).checked) runs[id] = run(step, h, T);
  const rows = Object.entries(runs).map(([id, r]) => {
    const ok = r.blowT === null, err = ok ? Math.abs(r.yEnd[0] - ref.y1[ref.y1.length - 1]) : null;
    return `<tr><td><i style="background:${COL[id]}"></i>${NAME[id]}</td><td>${r.steps}</td><td>${r.nfev}</td><td>${r.ms.toFixed(1)}</td>` +
      `<td class="${ok ? 'ok' : 'warn'}">${ok ? 'Berhasil' : 'Gagal: meledak pada t = ' + fmt(r.blowT)}</td><td>${ok ? fmt(err) : '—'}</td></tr>`;
  }).join('');
  $('perf').innerHTML = `<table><tr><th>Metode</th><th>Langkah</th><th>nfev</th><th>Waktu (ms)</th><th>Status</th><th>|Δy₁(40)| vs referensi</th></tr>${rows || '<tr><td colspan=6>Pilih minimal satu metode.</td></tr>'}</table>`;
  draw(runs, key);
}

function draw(runs, key) {
  const c = $('chart'), dpr = window.devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight;
  c.width = W * dpr; c.height = H * dpr;
  const g = c.getContext('2d'); g.scale(dpr, dpr);
  const idx = { y1: 0, y2: 1, y3: 2 }[key], sc = key === 'y2' ? 1e4 : 1, m = { l: 52, r: 14, t: 14, b: 38 };
  const rv = ref.t.map((_, i) => ref[key][i] * sc);
  const lo = Math.min(0, ...rv) - 0.05 * Math.max(...rv), hi = Math.max(...rv) * 1.15 + 1e-9;
  const X = t => m.l + t / 40 * (W - m.l - m.r), Y = v => H - m.b - (v - lo) / (hi - lo) * (H - m.t - m.b);
  const css = getComputedStyle(document.documentElement), ink = css.getPropertyValue('--ink'), mute = css.getPropertyValue('--mute');
  g.font = '12px system-ui'; g.fillStyle = mute; g.strokeStyle = mute; g.lineWidth = 1;
  for (let i = 0; i <= 5; i++) {
    const v = lo + (hi - lo) * i / 5, t = 40 * i / 5;
    g.globalAlpha = .25; g.beginPath(); g.moveTo(m.l, Y(v)); g.lineTo(W - m.r, Y(v)); g.stroke(); g.globalAlpha = 1;
    g.textAlign = 'right'; g.fillText(v.toPrecision(2), m.l - 6, Y(v) + 4); g.textAlign = 'center'; g.fillText(t, X(t), H - m.b + 16);
  }
  g.fillStyle = ink; g.textAlign = 'center'; g.fillText('t', (W + m.l) / 2, H - 6);
  g.save(); g.beginPath(); g.rect(m.l, m.t, W - m.l - m.r, H - m.t - m.b); g.clip();
  const line = (ts, vs, col, dash, lw = 2) => {
    g.strokeStyle = col; g.lineWidth = lw; g.setLineDash(dash); g.beginPath();
    ts.forEach((t, i) => i ? g.lineTo(X(t), Y(vs[i])) : g.moveTo(X(t), Y(vs[i]))); g.stroke(); g.setLineDash([]);
  };
  line(ref.t, rv, COL.ref, [6, 4], 2.5);
  for (const [id, r] of Object.entries(runs)) {
    line(r.ts, r.ys.map(y => y[idx] * sc), COL[id], []);
    if (r.blowT !== null) { g.fillStyle = COL[id]; g.beginPath(); g.arc(X(r.blowT), Y(r.ys[r.ys.length - 2 >= 0 ? r.ys.length - 2 : 0][idx] * sc), 5, 0, 7); g.fill(); }
  }
  g.restore();
  let yy = m.t + 14; g.textAlign = 'right'; g.font = 'bold 12px system-ui';
  for (const [id, r] of Object.entries(runs)) if (r.blowT !== null) { g.fillStyle = COL[id]; g.fillText('● ' + NAME[id] + ' meledak pada t = ' + fmt(r.blowT), W - m.r - 8, yy); yy += 16; }
}

['h', 'var', 'euler', 'rk4', 'be'].forEach(id => $(id).addEventListener('input', update));
window.addEventListener('resize', update);
fetch('data/ref.json').then(r => r.json()).then(d => { ref = d; update(); });
