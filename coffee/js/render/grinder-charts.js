/* Canvas charts of the grinder: surface area, size distribution, comparison. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const { surface, frame, line, dot, label, C } = CM.charts;
  const { clamp } = CM.util;

  const MONO = '11px "SF Mono", Menlo, monospace';
  const ZONES = Object.freeze({
    over: { name: '过萃', color: '#ef6a5a' },
    ideal: { name: '刚好', color: '#5cc98b' },
    under: { name: '欠萃', color: '#5fb3ff' },
  });
  const TYPE_COLORS = Object.freeze({ conical: '#e39a5b', flat: '#5cc98b', hand: '#5fb3ff', blade: '#ef6a5a' });
  const SIZE_TICKS = [20, 50, 100, 200, 500, 1000, 2000];
  const SIZE_RANGE = [Math.log10(12), Math.log10(3600)];
  const sizeText = (v) => (v >= 1000 ? `${v / 1000}mm` : `${v}`);

  /** Frame with a logarithmic size axis. */
  function sizeFrame(ctx, box, yMax, opts = {}) {
    const { X, Y } = frame(ctx, box, SIZE_RANGE, [0, yMax], {
      xTicks: SIZE_TICKS.map(Math.log10), xFmt: (v) => sizeText(Math.round(10 ** v)),
      yTicks: [], xLabel: '粒径 μm（对数）', yLabel: '占比', ...opts,
    });
    return { X: (d) => X(Math.log10(clamp(d, 12, 3600))), Y };
  }

  const zoneOf = (d, target) => {
    const ey = CM.grind.particleEY(d, target);
    const [lo, hi] = CM.grind.EY_IDEAL;
    return ey < lo ? 'under' : ey > hi ? 'over' : 'ideal';
  };

  const curve = (psd, X, Y) => psd.filter((b) => b.d >= 12 && b.d <= 3600).map((b) => [X(b.d), Y(b.density)]);

  /** Size distribution coloured by how each size extracts. */
  function psdChart(canvas, sim, ghost = null) {
    const { ctx, W, H } = surface(canvas);
    const box = { x: 40, y: 24, w: W - 58, h: H - 64 };
    const { psd, result } = sim;
    const peak = Math.max(1.0, ...psd.map((b) => b.density), ...(ghost ? ghost.psd.map((b) => b.density) : []));
    const { X, Y } = sizeFrame(ctx, box, peak * 1.12);
    for (const b of psd) {
      if (b.hi < 12 || b.lo > 3600) continue;
      ctx.fillStyle = ZONES[zoneOf(b.d, result.d50)].color;
      ctx.globalAlpha = 0.5;
      ctx.fillRect(X(b.lo), Y(b.density), Math.max(1, X(b.hi) - X(b.lo) - 0.6), Y(0) - Y(b.density));
    }
    ctx.globalAlpha = 1;
    if (ghost) line(ctx, curve(ghost.psd, X, Y), 'rgba(255,228,196,0.45)', 1.5, [4, 4]);
    line(ctx, curve(psd, X, Y), '#fff3e2', 2);
    const x50 = X(result.d50);
    line(ctx, [[x50, box.y], [x50, box.y + box.h]], C.gold, 1.5, [5, 4]);
    const right = x50 < box.x + box.w * 0.7;
    label(ctx, `中位 ${result.d50} μm`, x50 + (right ? 6 : -6), box.y + 10, C.gold, right ? 'left' : 'right', MONO);
    line(ctx, [[X(100), box.y + box.h * 0.45], [X(100), box.y + box.h]], 'rgba(255,207,135,0.5)', 1, [2, 3]);
    label(ctx, `细粉 ${result.fines.toFixed(0)}%`, X(100) - 6, box.y + box.h * 0.45 + 8, 'rgba(255,207,135,0.9)', 'right', MONO);
  }

  /** The four types on one chart. */
  function compareChart(canvas, sims, active) {
    const { ctx, W, H } = surface(canvas);
    const box = { x: 40, y: 24, w: W - 58, h: H - 64 };
    const peak = Math.max(...Object.values(sims).flatMap((s) => s.psd.map((b) => b.density)));
    const { X, Y } = sizeFrame(ctx, box, peak * 1.12);
    const order = Object.keys(sims).sort((a, b) => (a === active) - (b === active));
    for (const id of order) {
      const on = id === active;
      const pts = curve(sims[id].psd, X, Y);
      if (on) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(pts[0][0], Y(0));
        for (const p of pts) ctx.lineTo(p[0], p[1]);
        ctx.lineTo(pts[pts.length - 1][0], Y(0));
        ctx.fillStyle = TYPE_COLORS[id];
        ctx.globalAlpha = 0.16;
        ctx.fill();
        ctx.restore();
      }
      line(ctx, pts, TYPE_COLORS[id], on ? 3.2 : 1.6, null, on ? 1 : 0.5);
    }
  }

  /** Surface of one gram against particle size, both logarithmic. */
  function surfaceChart(canvas, d) {
    const { ctx, W, H } = surface(canvas);
    const box = { x: 46, y: 24, w: W - 66, h: H - 64 };
    const S = CM.grind.surfacePerGram;
    const whole = S(CM.grind.BEAN_D);
    const times = (v) => S(v) / whole;
    const lx = Math.log10;
    const { X, Y } = frame(ctx, box, [lx(80), lx(7000)], [0, 2], {
      xTicks: [100, 300, 1000, 3000].map(lx), xFmt: (v) => sizeText(Math.round(10 ** v)),
      yTicks: [1, 3, 10, 30, 100].map(lx), yFmt: (v) => `${Math.round(10 ** v)}×`,
      xLabel: '粒径 μm（对数）', yLabel: '表面积（整豆 = 1）',
    });
    const [lo, hi] = CM.grind.METHODS.find((m) => m.id === 'espresso').range;
    ctx.fillStyle = 'rgba(92,201,139,0.08)';
    ctx.fillRect(X(lx(lo)), box.y, X(lx(hi)) - X(lx(lo)), box.h);
    label(ctx, '意式', (X(lx(lo)) + X(lx(hi))) / 2, box.y + 12, 'rgba(92,201,139,0.8)', 'center', MONO);
    const pts = [];
    for (let v = 80; v <= 6500; v *= 1.06) pts.push([X(lx(v)), Y(lx(times(v)))]);
    line(ctx, pts, C.accent, 3);
    dot(ctx, X(lx(CM.grind.BEAN_D)), Y(0), 5, '#8a5a44');
    label(ctx, '整豆', X(lx(CM.grind.BEAN_D)) - 8, Y(0) - 10, C.faint, 'right', MONO);
    const px = X(lx(d));
    const py = Y(lx(times(d)));
    line(ctx, [[px, py], [px, box.y + box.h]], C.gold, 1, [3, 4]);
    dot(ctx, px, py, 7, '#fff3e2', 16);
    dot(ctx, px, py, 4, C.accent);
    label(ctx, `${times(d).toFixed(times(d) < 10 ? 1 : 0)} 倍`, px + 12, py - 8, '#fff3e2');
  }

  CM.grinderCharts = { psdChart, compareChart, surfaceChart, ZONES, TYPE_COLORS };
})();
