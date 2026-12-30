/* Canvas charts of the roast: the curve (full and miniature), taste against
   degree, and freshness over the days. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const { surface, frame, line, dot, label, C } = CM.charts;
  const { clamp } = CM.util;

  const MONO = '11px "SF Mono", Menlo, monospace';
  const ROR = '#5fb3ff';
  const TRUE = '#f4c27e';
  const PHASES = Object.freeze([
    { id: 'dry', name: '脱水', color: '143,170,110' },
    { id: 'brown', name: '美拉德', color: '214,170,80' },
    { id: 'develop', name: '发展', color: '200,96,48' },
  ]);
  const minutes = (t) => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`;

  /** Phase boundaries as [start, end] seconds in PHASES order. */
  function phaseSpans(sim) {
    const { yellow, crack } = sim.events;
    const end = sim.result.time;
    const a = yellow ? yellow.t : end;
    const b = crack ? crack.t : end;
    return [[0, a], [a, b], [b, end]];
  }

  /**
   * The whole curve.
   * @param {object} opts { t, ghost, notes } – t dims what is still to come,
   *   ghost is an earlier roast for comparison, notes adds the event labels
   */
  function curve(canvas, sim, { t = Infinity, ghost = null, notes = true } = {}) {
    const { ctx, W, H } = surface(canvas);
    const small = W < 460;
    const box = { x: 40, y: 26, w: W - 78, h: H - 66 };
    const tMax = Math.max(600, Math.ceil(Math.max(sim.result.time, ghost ? ghost.result.time : 0) / 60) * 60);
    const every = tMax > 780 ? 180 : 120;
    const { X, Y } = frame(ctx, box, [0, tMax], [0, 250], {
      xTicks: Array.from({ length: Math.floor(tMax / every) + 1 }, (_, i) => i * every), xFmt: (v) => v / 60,
      yTicks: [0, 50, 100, 150, 200, 250], xLabel: '时间 分钟', yLabel: '温度 °C',
    });
    const YR = (v) => box.y + box.h - (clamp(v, 0, 32) / 64) * box.h; // the rate uses the lower half
    ctx.save();
    ctx.font = MONO;
    ctx.fillStyle = 'rgba(95,179,255,0.7)';
    for (const v of [0, 10, 20, 30]) ctx.fillText(v, box.x + box.w + 6, YR(v) + 4);
    ctx.restore();
    label(ctx, '°C/分', box.x + box.w + 34, box.y + box.h * 0.5 - 6, 'rgba(95,179,255,0.8)', 'right', MONO);

    phaseSpans(sim).forEach(([a, b], i) => {
      if (b - a < 1) return;
      const p = PHASES[i];
      ctx.fillStyle = `rgba(${p.color},0.13)`;
      ctx.fillRect(X(a), box.y, X(b) - X(a), box.h);
      const share = Math.round(((b - a) / sim.result.time) * 100);
      if (X(b) - X(a) > 34) label(ctx, small || X(b) - X(a) < 74 ? p.name : `${p.name} ${share}%`, (X(a) + X(b)) / 2, box.y + box.h - 8, `rgba(${p.color},1)`, 'center', MONO);
    });

    const pts = (s, key, fy) => s.samples.filter((q) => key !== 'ror' || q.t > 110).map((q) => [X(q.t), fy(q[key]), q.t]);
    const plot = (s, key, fy, color, width, dash) => {
      const all = pts(s, key, fy);
      const done = all.filter((q) => q[2] <= t);
      if (done.length < all.length) line(ctx, all, color, width * 0.7, dash, 0.22);
      line(ctx, done, color, width, dash);
    };
    if (ghost) line(ctx, pts(ghost, 'probe', Y), 'rgba(255,228,196,0.35)', 1.5, [4, 4]);
    plot(sim, 'bean', Y, TRUE, 1.6, [5, 4]);
    plot(sim, 'ror', YR, ROR, 2);
    plot(sim, 'probe', Y, C.temp, 3);
    if (notes) events(ctx, sim, X, Y, small);
    if (Number.isFinite(t)) {
      const s = CM.roast.sampleAt(sim, clamp(t, 0, sim.result.time));
      line(ctx, [[X(s.t), box.y], [X(s.t), box.y + box.h]], 'rgba(255,243,226,0.5)', 1);
      dot(ctx, X(s.t), Y(s.probe), 6, '#fff3e2', 14);
      dot(ctx, X(s.t), Y(s.probe), 3.6, C.temp);
      dot(ctx, X(s.t), Y(s.bean), 3.6, TRUE);
    }
  }

  function events(ctx, sim, X, Y, small) {
    const e = sim.events;
    const mark = (ev, name, dx, dy, align) => {
      if (!ev) return;
      const probe = CM.roast.sampleAt(sim, ev.t).probe;
      const x = X(ev.t);
      const y = Y(probe);
      dot(ctx, x, y, 4, '#fff3e2');
      line(ctx, [[x, y], [x + dx * 0.7, y + dy * 0.7]], 'rgba(255,243,226,0.4)', 1);
      label(ctx, small ? name : `${name} ${minutes(ev.t)}`, x + dx, y + dy + (dy > 0 ? 10 : 0), '#fff3e2', align, '12px -apple-system, "PingFang SC", sans-serif');
    };
    mark(e.turning, '回温点', 8, 20, 'left');
    mark(e.yellow, '转黄', -8, -16, 'right');
    mark(e.crack, '一爆', -10, -18, 'right');
    mark(e.crack2, '二爆', -12, -20, 'right');
    mark(e.drop, '下豆', 4, 22, 'center');
  }

  /** Small curve inside the stage frame, drawn in stage units. */
  function mini(ctx, r, sim, t) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 12);
    ctx.clip();
    ctx.fillStyle = '#150e0a';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    const end = sim.result.time;
    const X = (v) => r.x + 14 + (v / end) * (r.w - 28);
    const Y = (v) => r.y + r.h - 26 - (v / 250) * (r.h - 52);
    phaseSpans(sim).forEach(([a, b], i) => {
      ctx.fillStyle = `rgba(${PHASES[i].color},0.16)`;
      ctx.fillRect(X(a), r.y, X(b) - X(a), r.h - 20);
      if (X(b) - X(a) > 30) label(ctx, PHASES[i].name, (X(a) + X(b)) / 2, r.y + 15, `rgba(${PHASES[i].color},1)`, 'center', '600 10px -apple-system, "PingFang SC", sans-serif');
    });
    const pts = sim.samples.filter((_, i) => i % 3 === 0).map((s) => [X(s.t), Y(s.probe), s.t]);
    line(ctx, pts, C.temp, 1.4, [3, 4], 0.4);
    line(ctx, pts.filter((p) => p[2] <= t + 1), C.temp, 2.6);
    const s = CM.roast.sampleAt(sim, clamp(t, 0, end));
    dot(ctx, X(s.t), Y(s.probe), 5, '#fff3e2', 10);
    dot(ctx, X(s.t), Y(s.probe), 3, C.temp);
    label(ctx, minutes(s.t), r.x + 14, r.y + r.h - 8, '#fff3e2', 'left', '600 12px "SF Mono", Menlo, monospace');
    label(ctx, `探头 ${s.probe.toFixed(0)}°C`, r.x + r.w - 14, r.y + r.h - 8, C.temp, 'right', '600 12px -apple-system, "PingFang SC", sans-serif');
    ctx.restore();
  }

  /** Taste potential against roast degree, with the level names below. */
  function taste(canvas, degree) {
    const { ctx, W, H } = surface(canvas);
    const box = { x: 16, y: 18, w: W - 62, h: H - 60 };
    const { X, Y } = frame(ctx, box, [0, 1], [0, 1.15], {});
    let from = 0;
    CM.roast.LEVELS.forEach((l, i) => {
      const to = Math.min(1, l.max);
      ctx.fillStyle = CM.util.rgba(CM.grains.roastRgb((from + to) / 2), 0.42);
      ctx.fillRect(X(from), box.y + box.h + 1, X(to) - X(from) - 1, 9);
      if (X(to) - X(from) > 30) label(ctx, l.name, (X(from) + X(to)) / 2, box.y + box.h + 26 + (W < 460 && i % 2 ? 12 : 0), C.text, 'center', '11.5px -apple-system, "PingFang SC", sans-serif');
      from = to;
    });
    const series = CM.sensory.TASTES.filter((s) => s.id !== 'astringent');
    const ends = series.map((s) => {
      const pts = [];
      for (let d = 0; d <= 1.001; d += 0.02) pts.push([X(d), Y(CM.roast.chemistry(d)[s.id])]);
      line(ctx, pts, s.color, 2.6);
      return { ...s, y: pts[pts.length - 1][1] + 4 };
    }).sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 15);
    for (const e of ends) label(ctx, e.name, box.x + box.w + 8, e.y, e.color, 'left', '600 12px -apple-system, "PingFang SC", sans-serif');
    const d = clamp(degree, 0, 1);
    line(ctx, [[X(d), box.y], [X(d), box.y + box.h]], C.gold, 1.5, [5, 4]);
    const near = X(d) > box.x + box.w * 0.7;
    label(ctx, '这一杯', X(d) + (near ? -6 : 6), box.y + 10, C.gold, near ? 'right' : 'left', MONO);
    for (const s of series) dot(ctx, X(d), Y(CM.roast.chemistry(d)[s.id]), 3.6, s.color);
  }

  /** Gas and aroma over the days after roasting; the axis is stretched early on. */
  function fresh(canvas, { days, storage, degree }) {
    const { ctx, W, H } = surface(canvas);
    const small = W < 460;
    const box = { x: 40, y: 42, w: W - 58, h: H - 86 };
    const LAST = 180;
    const q = Math.sqrt;
    const { X, Y } = frame(ctx, box, [0, q(LAST)], [0, 100], {
      xTicks: (small ? [1, 7, 30, 90, 180] : [1, 3, 7, 14, 30, 60, 90, 180]).map(q), xFmt: (v) => Math.round(v * v),
      yTicks: [0, 25, 50, 75, 100], xLabel: '烘焙后的天数', yLabel: '剩余 %',
    });
    const at = (d) => CM.roast.freshness({ days: d, storage, degree });
    const TINT = { gassy: '95,179,255', peak: '92,201,139', fading: '240,180,76', stale: '239,106,90' };
    let start = 0;
    let stage = at(0).stage;
    const close = (d) => {
      const x0 = X(q(start));
      const x1 = X(q(d));
      ctx.fillStyle = `rgba(${TINT[stage]},0.1)`;
      ctx.fillRect(x0, box.y, x1 - x0, box.h);
      if (x1 - x0 > 42) label(ctx, CM.roast.STAGES[stage].name, (x0 + x1) / 2, box.y + box.h - 9, `rgba(${TINT[stage]},0.95)`, 'center', '600 12px -apple-system, "PingFang SC", sans-serif');
    };
    for (let d = 0.5; d <= LAST; d += 0.5) {
      const next = at(d).stage;
      if (next === stage) continue;
      close(d);
      start = d;
      stage = next;
    }
    close(LAST);
    const series = (key) => Array.from({ length: 91 }, (_, i) => {
      const d = (i / 90) ** 2 * LAST;
      return [X(q(d)), Y(at(d)[key] * 100)];
    });
    line(ctx, series('co2'), C.flow, 2.6);
    line(ctx, series('aroma'), '#e7a7c8', 2.6);
    const now = at(days);
    const x = X(q(days));
    line(ctx, [[x, box.y], [x, box.y + box.h]], C.gold, 1.5, [5, 4]);
    dot(ctx, x, Y(now.co2 * 100), 4.5, C.flow, 10);
    dot(ctx, x, Y(now.aroma * 100), 4.5, '#e7a7c8', 10);
    label(ctx, `第 ${days} 天`, clamp(x, box.x + 24, box.x + box.w - 24), box.y - 8, C.gold, 'center', MONO);
  }

  CM.roastCharts = { curve, mini, taste, fresh, minutes, phaseSpans, COLORS: { probe: C.temp, bean: TRUE, ror: ROR } };
})();
