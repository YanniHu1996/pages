/* Charts about taste: the radar of one cup against another. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const { surface, label, C } = CM.charts;

  const TAU = Math.PI * 2;

  function shape(ctx, taste, at, fill, stroke, dash = []) {
    ctx.save();
    ctx.beginPath();
    CM.sensory.TASTES.forEach(({ id }, i) => {
      const [x, y] = at(i, Math.max(0.3, taste[id]) / 10);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.setLineDash(dash);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = dash.length ? 1.4 : 2.4;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  }

  /** Radar of taste scores; `ref` is drawn dashed behind it. */
  function radar(canvas, taste, ref = null) {
    const { ctx, W, H } = surface(canvas);
    const cx = W / 2;
    const cy = H / 2 + 2;
    const R = (Math.min(W, H) / 2 - 12) / 1.17; // leave room for the names around it
    const n = CM.sensory.TASTES.length;
    const at = (i, f) => {
      const a = (i / n) * TAU - Math.PI / 2;
      return [cx + Math.cos(a) * R * f, cy + Math.sin(a) * R * f];
    };
    ctx.strokeStyle = C.grid;
    for (const f of [0.25, 0.5, 0.75, 1]) {
      ctx.beginPath();
      for (let i = 0; i <= n; i++) ctx.lineTo(...at(i % n, f));
      ctx.stroke();
    }
    CM.sensory.TASTES.forEach((t, i) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(...at(i, 1));
      ctx.stroke();
      const [x, y] = at(i, 1.17);
      label(ctx, t.name, x, y + 4, t.color, 'center', '600 12.5px -apple-system, "PingFang SC", sans-serif');
    });
    if (ref) shape(ctx, ref, at, null, 'rgba(255,228,196,0.45)', [4, 4]);
    shape(ctx, taste, at, 'rgba(227,154,91,0.28)', C.gold);
    CM.sensory.TASTES.forEach((t, i) => {
      const [x, y] = at(i, Math.max(0.3, taste[t.id]) / 10);
      ctx.fillStyle = t.color;
      ctx.beginPath();
      ctx.arc(x, y, 3.6, 0, TAU);
      ctx.fill();
    });
  }

  CM.tasteCharts = { radar };
})();
