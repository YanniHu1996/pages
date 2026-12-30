/* Strength against extraction: where the cup sits, where it has been, and
   where each knob would push it. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const { surface, frame, line, dot, label, C } = CM.charts;
  const { clamp } = CM.util;

  const MONO = '11px "SF Mono", Menlo, monospace';
  const X_RANGE = [11, 28];
  const Y_RANGE = [0.5, 1.62];
  const IDEAL = Object.freeze({ ey: [18, 22], strength: [0.85, 1.1] });

  const point = (out) => ({ ey: out.brew.ey, strength: out.brew.tds / out.brew.target });

  /**
   * @param {object} x { now, trail: point[], moves: [{ text, to: point, on }], unit: '% TDS at strength 1' }
   */
  function draw(canvas, { now, trail, moves, target }) {
    const { ctx, W, H } = surface(canvas);
    const box = { x: 52, y: 26, w: W - 70, h: H - 70 };
    const { X, Y } = frame(ctx, box, X_RANGE, Y_RANGE, {
      xTicks: [12, 14, 16, 18, 20, 22, 24, 26], yTicks: [0.5, 0.75, 1, 1.25, 1.5], yFmt: (v) => (v * target).toFixed(target > 5 ? 0 : 1),
      xLabel: '萃取率 %（从咖啡里带走多少）', yLabel: '浓度 %（水里有多少咖啡）',
    });
    const at = (p) => [X(clamp(p.ey, ...X_RANGE)), Y(clamp(p.strength, ...Y_RANGE))];
    // zones
    const [x0, x1] = IDEAL.ey.map(X);
    const [y1, y0] = IDEAL.strength.map(Y);
    const zones = [
      [box.x, x0, '酸、咸、单薄', 'rgba(95,179,255,0.05)'], [x0, x1, '', 'rgba(92,201,139,0.05)'], [x1, box.x + box.w, '苦、涩、干', 'rgba(239,106,90,0.06)'],
    ];
    for (const [a, b, text, fill] of zones) {
      ctx.fillStyle = fill;
      ctx.fillRect(a, box.y, b - a, box.h);
      if (text) label(ctx, text, (a + b) / 2, box.y + box.h - 10, C.faint, 'center');
    }
    label(ctx, '太浓', (x0 + x1) / 2, box.y + 16, C.faint, 'center');
    label(ctx, '太淡', (x0 + x1) / 2, box.y + box.h - 10, C.faint, 'center');
    ctx.fillStyle = 'rgba(92,201,139,0.16)';
    ctx.strokeStyle = 'rgba(92,201,139,0.65)';
    ctx.beginPath();
    ctx.roundRect(x0, y0, x1 - x0, y1 - y0, 6);
    ctx.fill();
    ctx.stroke();
    label(ctx, '常用区间', x0 + 7, y1 - 8, 'rgba(140,225,175,0.95)', 'left', MONO);
    // where the cup has been
    if (trail.length) line(ctx, [...trail, now].map(at), 'rgba(244,194,126,0.35)', 1.6, [3, 5]);
    for (const p of trail) dot(ctx, ...at(p), 3.4, 'rgba(244,194,126,0.5)');
    // where each knob leads
    const [nx, ny] = at(now);
    for (const m of moves) {
      const [mx, my] = at(m.to);
      const len = Math.hypot(mx - nx, my - ny);
      if (len < 4) continue;
      const color = m.on ? '#fff3e2' : 'rgba(255,228,196,0.36)';
      line(ctx, [[nx, ny], [mx, my]], color, m.on ? 3 : 1.6);
      const a = Math.atan2(my - ny, mx - nx);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(mx + Math.cos(a) * 7, my + Math.sin(a) * 7);
      ctx.lineTo(mx + Math.cos(a + 2.5) * 6, my + Math.sin(a + 2.5) * 6);
      ctx.lineTo(mx + Math.cos(a - 2.5) * 6, my + Math.sin(a - 2.5) * 6);
      ctx.fill();
      if (m.on) label(ctx, m.text, mx + (Math.cos(a) >= 0 ? 12 : -12), my + 4, '#fff3e2', Math.cos(a) >= 0 ? 'left' : 'right');
    }
    dot(ctx, nx, ny, 8, '#fff3e2', 18);
    dot(ctx, nx, ny, 5, C.accent);
  }

  CM.compass = { draw, point };
})();
