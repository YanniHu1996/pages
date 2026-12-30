/* Canvas charts of the filter view: percolation against immersion, the water
   map, the live brew and the yield of each grain size. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const { surface, frame, line, dot, label, C } = CM.charts;
  const { clamp, mixRgb, rgba } = CM.util;

  const MONO = '11px "SF Mono", Menlo, monospace';
  const BLUE = '#5fb3ff';
  const BROWN = '#c98b5a';
  const RED = '#ff7a5c';
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

  /** Two stacked plots over one time axis: strength around the grounds, and extraction. */
  function contrastChart(canvas, pour, steep) {
    const { ctx, W, H } = surface(canvas);
    const w = W - 62;
    const h = (H - 92) / 2;
    const tMax = Math.max(240, Math.ceil(pour.result.time / 30) * 30);
    const ticks = Array.from({ length: Math.floor(tMax / 60) + 1 }, (_, i) => i * 60);
    const cMax = Math.max(3, Math.ceil(Math.max(...pour.samples.map((s) => s.conc))));
    const a = frame(ctx, { x: 40, y: 26, w, h }, [0, tMax], [0, cMax], {
      xTicks: ticks, xFmt: () => '', yTicks: Array.from({ length: cMax + 1 }, (_, i) => i), yLabel: '粉周围的水有多浓 %',
    });
    const b = frame(ctx, { x: 40, y: 62 + h, w, h }, [0, tMax], [0, 28], {
      xTicks: ticks, xFmt: clock, yTicks: [0, 10, 20], yLabel: '从粉里溶出来多少 %',
    });
    // moments when fresh water arrives
    pour.plan.slice(1).forEach((q, i) => {
      line(ctx, [[a.X(q.start), 26], [a.X(q.start), 26 + h]], 'rgba(95,179,255,0.35)', 1, [3, 4]);
      if (i === 0) label(ctx, '每条虚线倒一次新水', a.X(q.start) + 5, 38, 'rgba(95,179,255,0.75)', 'left', MONO);
    });
    const draw = (sim, color) => {
      line(ctx, sim.samples.map((s) => [a.X(s.t), a.Y(s.conc)]), color, 2.6);
      const drawn = sim.samples.map((s) => [b.X(s.t), b.Y(s.drawn)]);
      line(ctx, drawn, color, 2.6);
      dot(ctx, ...drawn[drawn.length - 1], 4, color, 10);
    };
    draw(steep, BROWN);
    draw(pour, BLUE);
  }

  /* ---------- water ---------- */

  const WATER_BOX = { left: 46, top: 24, right: 18, bottom: 40 };

  /** Map of hardness × alkalinity; returns converters between pixels and ppm. */
  function waterMap(canvas, water) {
    const { ctx, W, H } = surface(canvas);
    const { LIMITS, TARGET, PRESETS, effect } = CM.water;
    const box = { x: WATER_BOX.left, y: WATER_BOX.top, w: W - WATER_BOX.left - WATER_BOX.right, h: H - WATER_BOX.top - WATER_BOX.bottom };
    const [, xMax] = LIMITS.hardness;
    const [, yMax] = LIMITS.alkalinity;
    const nx = 35;
    const ny = 25;
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < ny; j++) {
        const e = effect({ hardness: ((i + 0.5) / nx) * xMax, alkalinity: ((j + 0.5) / ny) * yMax });
        let color = mixRgb([70, 120, 84], [66, 104, 150], e.thin);
        color = mixRgb(color, [120, 84, 58], e.dull);
        color = mixRgb(color, [150, 66, 54], e.scale * 0.6);
        ctx.fillStyle = rgba(color, 0.42);
        const x0 = Math.round(box.x + (i / nx) * box.w);
        const y0 = Math.round(box.y + box.h - ((j + 1) / ny) * box.h);
        ctx.fillRect(x0, y0, Math.round(box.x + ((i + 1) / nx) * box.w) - x0, Math.round(box.y + box.h - (j / ny) * box.h) - y0);
      }
    }
    const { X, Y } = frame(ctx, box, [0, xMax], [0, yMax], {
      xTicks: [0, 100, 200, 300], yTicks: [0, 50, 100, 150, 200, 250], xLabel: '硬度 ppm（钙和镁）', yLabel: '碱度 ppm（中和酸的本事）',
    });
    const [hx0, hx1] = TARGET.hardness;
    const [ay0, ay1] = TARGET.alkalinity;
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = '#9ff0c4';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(X(hx0), Y(ay1), X(hx1) - X(hx0), Y(ay0) - Y(ay1));
    ctx.restore();
    label(ctx, '推荐范围', X(hx1) + 5, Y(ay0) - 4, '#9ff0c4', 'left', MONO);
    label(ctx, '酸被中和，发闷', X(18), Y(222), 'rgba(255,236,214,0.7)', 'left');
    label(ctx, '容易结水垢', X(xMax) - 8, Y(222), 'rgba(255,200,180,0.85)', 'right');
    for (const p of PRESETS) {
      dot(ctx, X(p.hardness), Y(p.alkalinity), 3.5, 'rgba(255,243,226,0.65)');
      const left = p.hardness > 200;
      label(ctx, p.name, X(p.hardness) + (left ? -8 : 8), Y(p.alkalinity) + (p.id === 'soft' ? 16 : -7), 'rgba(255,243,226,0.7)', left ? 'right' : 'left', MONO);
    }
    dot(ctx, X(water.hardness), Y(water.alkalinity), 10, 'rgba(244,194,126,0.35)');
    dot(ctx, X(water.hardness), Y(water.alkalinity), 6, C.gold, 16);
    return {
      toWater: (px, py) => ({
        hardness: Math.round(clamp((px - box.x) / box.w, 0, 1) * xMax / 5) * 5,
        alkalinity: Math.round(clamp((box.y + box.h - py) / box.h, 0, 1) * yMax / 5) * 5,
      }),
    };
  }

  /* ---------- live brew ---------- */

  function timeTicks(span) {
    const step = [30, 60, 120, 300, 600, 3600, 7200, 14400].find((v) => span / v <= 6) || 21600;
    return Array.from({ length: Math.floor(span / step) + 1 }, (_, i) => i * step);
  }
  const timeText = (span) => (v) => (span > 5400 ? `${v / 3600}h` : clock(v));

  /** Lines grow with time t; `ghost` is the previous brew of the same kind. */
  function liveChart(canvas, sim, t, ghost = null) {
    const { ctx, W, H } = surface(canvas);
    const box = { x: 38, y: 24, w: W - 84, h: H - 52 };
    const span = Math.max(sim.result.time, ghost ? ghost.result.time : 0) * 1.03;
    const percolate = sim.params.method === 'pourover';
    const total = sim.params.dose * sim.params.ratio;
    const yMax = percolate ? Math.ceil(total / 50) * 50 : 30;
    const { X, Y } = frame(ctx, box, [0, span], [0, yMax], {
      xTicks: timeTicks(span), xFmt: timeText(span), yLabel: percolate ? 'g' : '萃取率 %',
      yTicks: percolate ? [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * yMax)) : [0, 10, 20, 30],
    });
    const cMax = Math.max(percolate ? 6 : 3, Math.ceil(Math.max(...sim.samples.map((s) => s.conc))));
    const YC = (v) => box.y + box.h - (v / cMax) * box.h;
    ctx.save();
    ctx.font = MONO;
    ctx.fillStyle = 'rgba(201,139,90,0.85)';
    for (let v = 0; v <= cMax; v += cMax > 6 ? 2 : 1) ctx.fillText(`${v}%`, box.x + box.w + 7, YC(v) + 4);
    ctx.restore();
    const plot = (s, upto, alpha) => {
      const part = s.samples.filter((q) => q.t <= upto);
      if (part.length < 2) return;
      if (percolate) {
        if (alpha === 1) {
          const flow = part.map((q) => [X(q.t), box.y + box.h - (q.flow / 5) * box.h * 0.5]);
          ctx.beginPath();
          ctx.moveTo(flow[0][0], box.y + box.h);
          for (const q of flow) ctx.lineTo(...q);
          ctx.lineTo(flow[flow.length - 1][0], box.y + box.h);
          ctx.fillStyle = 'rgba(92,201,139,0.2)';
          ctx.fill();
        }
        line(ctx, part.map((q) => [X(q.t), Y(Math.min(yMax, q.poured))]), BLUE, 2.2, null, alpha);
        line(ctx, part.map((q) => [X(q.t), Y(Math.min(yMax, q.out))]), C.gold, 2.4, null, alpha);
      } else {
        line(ctx, part.map((q) => [X(q.t), Y(q.drawn)]), C.gold, 2.4, null, alpha);
        line(ctx, part.map((q) => [X(q.t), box.y + box.h - (q.temp / 100) * box.h]), RED, 1.6, null, alpha * 0.7);
      }
      line(ctx, part.map((q) => [X(q.t), YC(q.conc)]), BROWN, 2, null, alpha);
      if (alpha < 1) return;
      const q = part[part.length - 1];
      dot(ctx, X(q.t), percolate ? Y(Math.min(yMax, q.out)) : Y(q.drawn), 3.5, C.gold, 10);
      dot(ctx, X(q.t), YC(q.conc), 3.5, BROWN, 8);
    };
    if (ghost) plot(ghost, Infinity, 0.22);
    plot(sim, t, 1);
  }

  /* ---------- yield per grain size ---------- */

  const LOG = [Math.log10(14), Math.log10(3400)];

  /** One bar per size class: height is its extraction, opacity its share. */
  function sizeChart(canvas, result) {
    const { ctx, W, H } = surface(canvas);
    const box = { x: 34, y: 22, w: W - 46, h: H - 58 };
    const { X, Y } = frame(ctx, box, LOG, [0, 30], {
      xTicks: [50, 100, 200, 500, 1000, 2000].map(Math.log10), xFmt: (v) => { const d = Math.round(10 ** v); return d >= 1000 ? `${d / 1000}mm` : d; },
      yTicks: [0, 10, 20, 30], xLabel: '颗粒大小 μm', yLabel: '萃取率 %',
    });
    const [lo, hi] = CM.grind.EY_IDEAL;
    const { ZONES } = CM.grinderCharts;
    ctx.fillStyle = 'rgba(92,201,139,0.09)';
    ctx.fillRect(box.x, Y(hi), box.w, Y(lo) - Y(hi));
    const seen = result.classes.filter((c) => c.d > 14 && c.d < 3400);
    const most = Math.max(...seen.map((c) => c.mass));
    const bw = seen.length > 1 ? (X(Math.log10(seen[1].d)) - X(Math.log10(seen[0].d))) * 0.82 : 10;
    for (const c of seen) {
      const zone = c.ey < lo ? 'under' : c.ey > hi ? 'over' : 'ideal';
      ctx.globalAlpha = 0.16 + 0.84 * Math.sqrt(c.mass / most);
      ctx.fillStyle = ZONES[zone].color;
      ctx.fillRect(X(Math.log10(c.d)) - bw / 2, Y(c.ey), bw, Y(0) - Y(c.ey));
    }
    ctx.globalAlpha = 1;
  }

  CM.brewCharts = { contrastChart, waterMap, liveChart, sizeChart };
})();
