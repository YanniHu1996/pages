/* Charts of the overview: where the mass goes, and the four shared laws. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const { surface, frame, line, dot, label, C } = CM.charts;
  const { clamp, lerp } = CM.util;

  const MONO = '11px "SF Mono", Menlo, monospace';
  const BOLD = '600 13px -apple-system, "PingFang SC", sans-serif';
  const COLORS = Object.freeze({ acid: '#ffd166', sweet: '#f4a261', bitter: '#b0745a' });

  /* ---------- mass flow ---------- */

  function ribbon(ctx, a, b, color) {
    const mid = (a.x + b.x) / 2;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.bezierCurveTo(mid, a.y, mid, b.y, b.x, b.y);
    ctx.lineTo(b.x, b.y + b.h);
    ctx.bezierCurveTo(mid, b.y + b.h, mid, a.y + a.h, a.x, a.y + a.h);
    ctx.fill();
  }

  /** Sankey of cherry → green → roasted → cup, heights to scale. */
  function massChart(canvas, m) {
    const { ctx, W, H } = surface(canvas);
    const narrow = W < 640;
    const top = 34;
    const k = (H - top - 46) / m.cherry; // px per gram
    const xs = narrow ? [8, W * 0.3, W * 0.56, W * 0.8] : [20, W * 0.3, W * 0.56, W * 0.8];
    const bar = 14;
    const base = H - 40;
    const nodes = [
      { x: xs[0], g: m.cherry, name: '咖啡果', color: '#b3202c' },
      { x: xs[1], g: m.green, name: '生豆', color: '#a9b58a' },
      { x: xs[2], g: m.roasted, name: '熟豆', color: '#8a5a34' },
      { x: xs[3], g: m.extracted, name: '溶进杯子', color: '#f4c27e' },
    ].map((n) => ({ ...n, h: Math.max(2, n.g * k) }));
    const out = (i) => ({ x: nodes[i].x + bar, y: base - nodes[i].h, h: nodes[i].h });
    // what is kept flows along the bottom, what is lost peels off the top
    nodes.forEach((n, i) => {
      const next = nodes[i + 1];
      if (!next) return;
      const from = out(i);
      const lost = n.h - next.h;
      ribbon(ctx, { ...from, y: from.y + lost, h: next.h }, { x: next.x, y: base - next.h, h: next.h }, 'rgba(227,154,91,0.36)');
      const rise = narrow ? [26, 74, 22][i] : 34; // stagger the notes on a phone
      const end = { x: n.x + (next.x - n.x) * 0.74, y: Math.max(top - 8, from.y - rise), h: Math.max(1.5, lost * 0.72) };
      ribbon(ctx, { ...from, h: lost }, end, i === 0 ? 'rgba(179,32,44,0.26)' : i === 1 ? 'rgba(180,200,220,0.4)' : 'rgba(120,96,74,0.5)');
      const texts = [
        [`果皮、果肉、水分 ${(m.cherry - m.green).toFixed(0)} g`],
        [`水分 ${m.water.toFixed(1)} g`, `气体与碎屑 ${m.gas.toFixed(1)} g`],
        [`咖啡渣 ${m.spent.toFixed(0)} g`],
      ][i];
      texts.forEach((t, j) => label(ctx, t, end.x + 6, end.y + Math.min(end.h / 2, 26) + 4 + j * 15, C.text, 'left', narrow ? MONO : '12px -apple-system, "PingFang SC", sans-serif'));
    });
    for (const n of nodes) {
      ctx.fillStyle = n.color;
      ctx.fillRect(n.x, base - n.h, bar, n.h);
      label(ctx, n.name, n.x, base + 17, C.text, 'left', BOLD);
      label(ctx, `${n.g >= 100 ? n.g.toFixed(0) : n.g.toFixed(1)} g`, n.x, base + 32, C.gold, 'left', MONO);
    }
  }

  /* ---------- law 1: sour, then sweet, then bitter ---------- */

  function trio(ctx, X, Y, xs, curves, mark) {
    for (const [key, name] of [['acid', '酸'], ['sweet', '甜'], ['bitter', '苦']]) {
      const pts = xs.map((v) => [X(v), Y(curves(v)[key])]);
      line(ctx, pts, COLORS[key], 2.6);
      const peak = pts.reduce((a, b) => (b[1] < a[1] ? b : a));
      label(ctx, name, clamp(peak[0], X(xs[0]) + 12, X(xs[xs.length - 1]) - 12), peak[1] - 7, COLORS[key], 'center', BOLD);
      dot(ctx, X(mark), Y(curves(mark)[key]), 4, COLORS[key]);
    }
    line(ctx, [[X(mark), Y(0)], [X(mark), Y(1.12)]], 'rgba(255,243,226,0.5)', 1, [4, 4]);
  }

  /** The same order twice: as beans roast, and as water extracts them. */
  function orderChart(canvas, f) {
    const { ctx, W, H } = surface(canvas);
    const gap = 26;
    const w = (W - 40 - gap) / 2;
    const steps = Array.from({ length: 51 }, (_, i) => i / 50);
    const roast = (d) => {
      const c = CM.roast.chemistry(d);
      return { acid: c.acid * 0.92, sweet: (c.sweet - 0.45) * 1.5, bitter: c.bitter };
    };
    // how much of what leaves the grounds right now is sour, sweet or bitter
    const brew = (t) => {
      const s = t * 60;
      return { acid: 1.05 * Math.exp(-s / 13), sweet: 0.95 * (s / 21) * Math.exp(1 - s / 21), bitter: 1 - Math.exp(-Math.pow(s / 46, 1.7)) };
    };
    for (const [i, title, axis, fn] of [[0, '烘焙：从浅到深', '烘焙度', roast], [1, '萃取：从头到尾', '时间', brew]]) {
      const box = { x: 20 + i * (w + gap), y: 36, w, h: H - 74 };
      const { X, Y } = frame(ctx, box, [0, 1], [0, 1.18], { xLabel: `${axis} →` });
      label(ctx, title, box.x, 18, C.text, 'left', BOLD);
      trio(ctx, X, Y, steps, fn, f);
    }
  }

  /* ---------- law 2: small is fast ---------- */

  const SIZES = [
    { d: 40, name: '细粉', note: '几秒' }, { d: 285, name: '意式粉', note: '半分钟' }, { d: 720, name: '手冲粉', note: '三分钟' },
    { d: 1050, name: '法压粉', note: '四五分钟' }, { d: 6500, name: '整颗豆', note: '几小时' },
  ];

  /** Rough time for water to work through a grain. Pure diffusion grows with size
   *  squared; brews in practice come out a little below that. */
  function sizeChart(canvas, d) {
    const { ctx, W, H } = surface(canvas);
    const box = { x: 16, y: 22, w: W - 34, h: H - 58 };
    const lg = Math.log10;
    const seconds = (v) => 28 * Math.pow(v / 285, 1.85);
    const { X, Y } = frame(ctx, box, [lg(25), lg(9000)], [-0.6, 4.4], {
      xTicks: [30, 100, 300, 1000, 3000].map(lg), xFmt: (v) => `${Math.round(10 ** v)}`, xLabel: '颗粒大小 μm（对数）',
    });
    const pts = [];
    for (let v = 28; v <= 8000; v *= 1.1) pts.push([X(lg(v)), Y(lg(seconds(v)))]);
    line(ctx, pts, C.accent, 3);
    for (const s of SIZES) {
      const x = X(lg(s.d));
      const y = Y(lg(seconds(s.d)));
      dot(ctx, x, y, clamp(2.5 + lg(s.d) * 2.2, 3, 11), 'rgba(244,194,126,0.9)');
      const left = s.d === 720 || s.d > 2000; // alternate sides so that neighbours do not collide
      label(ctx, `${s.name}：${s.note}`, x + (left ? -14 : 12), y + (left ? -2 : 16), C.text, left ? 'right' : 'left');
    }
    const t = seconds(d);
    dot(ctx, X(lg(d)), Y(lg(t)), 6, '#fff3e2', 14);
    return t;
  }

  /* ---------- law 3: heat is the throttle ---------- */

  const SPEEDS = [
    { name: '陈化', from: -18, to: 35, ref: 22, q: 2, color: '#a99f8d' },
    { name: '发酵', from: 12, to: 38, ref: 22, q: 2.2, color: '#b0486f' },
    { name: '萃取', from: 4, to: 98, ref: 92, q: 1.5, color: '#5fb3ff' },
    { name: '褐变', from: 150, to: 226, ref: 196, q: 2.27, color: '#e39a5b' },
  ];

  /** Speed of four processes against temperature, each relative to its usual point. */
  function heatChart(canvas, shift) {
    const { ctx, W, H } = surface(canvas);
    const box = { x: 44, y: 22, w: W - 66, h: H - 58 };
    const { X, Y } = frame(ctx, box, [-25, 235], [-2, 1.4], {
      xTicks: [0, 50, 100, 150, 200], xFmt: (v) => `${v}°C`, yTicks: [-2, -1, 0, 1], yFmt: (v) => `${10 ** v}×`, yLabel: '速度（平时 = 1）',
    });
    line(ctx, [[X(-25), Y(0)], [X(235), Y(0)]], 'rgba(255,255,255,0.18)', 1, [4, 4]);
    return SPEEDS.map((p) => {
      const speed = (t) => Math.log10(Math.pow(p.q, (t - p.ref) / 10));
      const pts = [];
      for (let t = p.from; t <= p.to; t += 2) pts.push([X(t), clamp(Y(speed(t)), box.y, box.y + box.h)]);
      line(ctx, pts, p.color, 3);
      const t = clamp(p.ref + shift, p.from, p.to);
      dot(ctx, X(t), clamp(Y(speed(t)), box.y, box.y + box.h), 5.5, p.color, 10);
      const [end, dy] = p.name === '陈化' ? [pts[0], 18] : [pts[pts.length - 1], -10];
      label(ctx, p.name, end[0] + (dy > 0 ? 4 : -4), end[1] + dy, p.color, dy > 0 ? 'left' : 'right', BOLD);
      return { name: p.name, temp: t, times: 10 ** speed(t) };
    });
  }

  /* ---------- law 4: even beats perfect ---------- */

  /** Same average, different spread: what lands in the good window. */
  function evenChart(canvas, sigma) {
    const { ctx, W, H } = surface(canvas);
    const box = { x: 16, y: 22, w: W - 34, h: H - 58 };
    const psd = CM.grind.distribution(500, sigma, 0.02);
    const shares = CM.grind.evenness(psd, 500);
    const peak = Math.max(...CM.grind.distribution(500, 0.16, 0.02).map((b) => b.density));
    const lg = Math.log10;
    const { X, Y } = frame(ctx, box, [lg(60), lg(4000)], [0, peak * 1.1], { xLabel: '太过 ←　　　程度　　　→ 不够' });
    for (const b of psd) {
      if (b.lo < 60 || b.hi > 4000) continue;
      const ey = CM.grind.particleEY(b.d, 500);
      const [lo, hi] = CM.grind.EY_IDEAL;
      ctx.fillStyle = ey > hi ? '#ef6a5a' : ey < lo ? '#5fb3ff' : '#5cc98b';
      ctx.globalAlpha = 0.6;
      const y = Y(b.density);
      ctx.fillRect(X(lg(b.lo)), y, Math.max(1, X(lg(b.hi)) - X(lg(b.lo)) - 0.6), Y(0) - y);
    }
    ctx.globalAlpha = 1;
    return shares;
  }

  /* ---------- the taste ledger ---------- */

  /** Bars left and right of zero: how each station moved one taste. */
  function ledger(list) {
    const max = Math.max(1.2, ...list.map((a) => Math.abs(a.delta)));
    return `<div class="ledger">${list.map((a) => {
      const w = lerp(0, 50, Math.abs(a.delta) / max);
      const up = a.delta >= 0;
      const quiet = Math.abs(a.delta) < 0.05;
      return `<div class="entry"><span>${a.name}</span><div class="axis"><i class="${up ? 'up' : 'down'}" style="width:${w}%;${up ? 'left:50%' : `left:${50 - w}%`}"></i></div><span class="${quiet ? 'flat' : up ? 'up' : 'down'}">${quiet ? '–' : `${up ? '+' : '−'}${Math.abs(a.delta).toFixed(1)}`}</span></div>`;
    }).join('')}</div>`;
  }

  CM.homeCharts = { massChart, orderChart, sizeChart, heatChart, evenChart, ledger };
})();
