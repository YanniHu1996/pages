/* Canvas charts: pump curve, extraction order, architecture temperature,
   live shot chart, brew control chart, milk chart. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { clamp, lerp } = U;

  const C = {
    grid: 'rgba(255,228,196,0.08)',
    axis: 'rgba(255,228,196,0.35)',
    text: 'rgba(243,233,220,0.75)',
    faint: 'rgba(243,233,220,0.45)',
    pressure: '#5cc98b',
    flow: '#5fb3ff',
    weight: '#e9b37a',
    temp: '#ff7a5c',
    accent: '#e39a5b',
    gold: '#f4c27e',
  };
  const FONT = '12px -apple-system, "PingFang SC", sans-serif';
  const MONO = '11px "SF Mono", Menlo, monospace';

  /** Prepare a canvas in CSS pixels. */
  function surface(canvas) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = canvas.clientWidth || 600;
    const H = canvas.clientHeight || Number(canvas.getAttribute('height')) || 260;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    return { ctx, W, H };
  }

  /** Plot frame with axes; returns mapping functions. */
  function frame(ctx, box, xr, yr, opts = {}) {
    const { x, y, w, h } = box;
    const X = (v) => x + ((v - xr[0]) / (xr[1] - xr[0])) * w;
    const Y = (v) => y + h - ((v - yr[0]) / (yr[1] - yr[0])) * h;
    ctx.save();
    ctx.font = MONO;
    ctx.lineWidth = 1;
    for (const v of opts.yTicks || []) {
      ctx.strokeStyle = C.grid;
      ctx.beginPath();
      ctx.moveTo(x, Y(v));
      ctx.lineTo(x + w, Y(v));
      ctx.stroke();
      ctx.fillStyle = C.faint;
      ctx.textAlign = 'right';
      ctx.fillText(opts.yFmt ? opts.yFmt(v) : v, x - 6, Y(v) + 4);
    }
    for (const v of opts.xTicks || []) {
      ctx.strokeStyle = C.grid;
      ctx.beginPath();
      ctx.moveTo(X(v), y);
      ctx.lineTo(X(v), y + h);
      ctx.stroke();
      ctx.fillStyle = C.faint;
      ctx.textAlign = 'center';
      ctx.fillText(opts.xFmt ? opts.xFmt(v) : v, X(v), y + h + 16);
    }
    ctx.strokeStyle = C.axis;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x + w, y + h);
    ctx.stroke();
    ctx.font = FONT;
    ctx.fillStyle = C.text;
    if (opts.xLabel) {
      ctx.textAlign = 'right';
      ctx.fillText(opts.xLabel, x + w, y + h + 32);
    }
    if (opts.yLabel) {
      ctx.textAlign = 'left';
      ctx.fillText(opts.yLabel, x - 30, y - 10);
    }
    ctx.restore();
    return { X, Y };
  }

  function line(ctx, pts, color, width = 2, dash = null, alpha = 1) {
    if (pts.length < 2) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
    ctx.restore();
  }

  function dot(ctx, x, y, r, color, glow = 0) {
    ctx.save();
    if (glow) {
      ctx.shadowColor = color;
      ctx.shadowBlur = glow;
    }
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function label(ctx, text, x, y, color = C.text, align = 'left', font = FONT) {
    ctx.save();
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  /* ---------- pump curve vs puck line ---------- */
  function pumpChart(canvas, grind, opv) {
    const { ctx, W, H } = surface(canvas);
    const box = { x: 46, y: 22, w: W - 66, h: H - 64 };
    const { PUMP } = CM.extraction;
    const { X, Y } = frame(ctx, box, [0, 7], [0, 16], {
      xTicks: [0, 1, 2, 3, 4, 5, 6, 7], yTicks: [0, 3, 6, 9, 12, 15],
      xLabel: '流量 ml/s', yLabel: '压力 bar',
    });
    // espresso band
    ctx.fillStyle = 'rgba(92,201,139,0.07)';
    ctx.fillRect(box.x, Y(10), box.w, Y(8) - Y(10));
    label(ctx, 'espresso 区间', box.x + 6, Y(10) - 4, 'rgba(92,201,139,0.7)', 'left', MONO);
    // reference puck lines
    for (const [g, name] of [[200, '细 200μm'], [300, '中 300μm'], [420, '粗 420μm']]) {
      const op = CM.extraction.operatingPoint(g, 99);
      const pEnd = Math.min(16, 7 / op.conductance);
      line(ctx, [[X(0), Y(0)], [X(op.conductance * pEnd), Y(pEnd)]], 'rgba(255,228,196,0.18)', 1, [3, 4]);
      if (pEnd >= 16) label(ctx, name, X(op.conductance * pEnd) + 4, Y(pEnd) + 12, C.faint, 'left', MONO);
      else label(ctx, name, X(7) - 4, Y(pEnd) - 6, C.faint, 'right', MONO);
    }
    // pump curve
    line(ctx, [[X(0), Y(PUMP.pMax)], [X(PUMP.qMax), Y(0)]], C.flow, 2.5);
    label(ctx, '振动泵曲线', X(PUMP.qMax * 0.86) + 8, Y(PUMP.pMax * 0.14), C.flow);
    // OPV cap
    line(ctx, [[X(0), Y(opv)], [X(7), Y(opv)]], C.gold, 1.5, [6, 4]);
    label(ctx, `过压阀 ${opv} bar`, X(7) - 4, Y(opv) + 15, C.gold, 'right');
    // current puck line
    const op = CM.extraction.operatingPoint(grind, opv);
    const pTop = Math.min(16, 7 / op.conductance);
    line(ctx, [[X(0), Y(0)], [X(op.conductance * pTop), Y(pTop)]], C.accent, 3);
    const pl = Math.min(13.5, Math.max(opv + 2.2, pTop * 0.62));
    label(ctx, `粉饼阻力线 ${grind}μm`, X(op.conductance * pl) - 8, Y(pl) - 4, C.accent, 'right');
    // pump flow available at the operating pressure, and what returns via OPV
    const pumpQ = PUMP.qMax * (1 - op.pressure / PUMP.pMax);
    if (!op.pumpLimited && pumpQ > op.flow + 0.05) {
      ctx.save();
      ctx.strokeStyle = 'rgba(244,194,126,0.8)';
      ctx.fillStyle = 'rgba(244,194,126,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(X(op.flow) + 8, Y(op.pressure) + 14);
      ctx.lineTo(X(pumpQ) - 4, Y(op.pressure) + 14);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(X(pumpQ) - 4, Y(op.pressure) + 10);
      ctx.lineTo(X(pumpQ) + 2, Y(op.pressure) + 14);
      ctx.lineTo(X(pumpQ) - 4, Y(op.pressure) + 18);
      ctx.fill();
      ctx.restore();
      label(ctx, '多余流量经过压阀回水箱', (X(op.flow) + X(pumpQ)) / 2, Y(op.pressure) + 30, C.gold, 'center', MONO);
    }
    dot(ctx, X(op.flow), Y(op.pressure), 7, '#fff3e2', 18);
    dot(ctx, X(op.flow), Y(op.pressure), 4, C.accent);
    label(ctx, `${op.pressure.toFixed(1)} bar · ${op.flow.toFixed(1)} ml/s`, X(op.flow) + 12, Y(op.pressure) - 10, '#fff3e2');
    return op;
  }

  /* ---------- extraction order ---------- */
  const GROUPS = [
    { name: '酸与盐', k: 0.2, color: '#ffd166' },
    { name: '糖与焦糖', k: 0.075, color: '#e39a5b' },
    { name: '苦味大分子', k: 0.022, color: '#8a5a44' },
  ];

  function orderChart(canvas, temp) {
    const { ctx, W, H } = surface(canvas);
    const box = { x: 46, y: 22, w: W - 120, h: H - 60 };
    const { X, Y } = frame(ctx, box, [0, 50], [0, 100], {
      xTicks: [0, 10, 20, 30, 40, 50], yTicks: [0, 25, 50, 75, 100],
      xLabel: '时间 s', yLabel: '已溶出 %', yFmt: (v) => `${v}`,
    });
    const heat = Math.exp(0.05 * (temp - 93));
    const stopT = 28;
    ctx.fillStyle = 'rgba(244,194,126,0.06)';
    ctx.fillRect(X(22), box.y, X(32) - X(22), box.h);
    line(ctx, [[X(stopT), box.y], [X(stopT), box.y + box.h]], C.gold, 1.5, [5, 4]);
    label(ctx, '停止', X(stopT) + 4, box.y + 12, C.gold, 'left', MONO);
    let lastLabelY = -Infinity;
    for (const g of GROUPS) {
      const pts = [];
      for (let t = 0; t <= 50; t += 0.5) pts.push([X(t), Y(100 * (1 - Math.exp(-g.k * heat * t)))]);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(X(0), Y(0));
      for (const p of pts) ctx.lineTo(p[0], p[1]);
      ctx.lineTo(X(50), Y(0));
      ctx.closePath();
      ctx.fillStyle = g.color;
      ctx.globalAlpha = 0.08;
      ctx.fill();
      ctx.restore();
      line(ctx, pts, g.color, 2.5);
      const end = pts[pts.length - 1];
      const ly = Math.max(end[1] + 4, lastLabelY + 16);
      lastLabelY = ly;
      label(ctx, g.name, end[0] + 8, ly, g.color);
      const atStop = 100 * (1 - Math.exp(-g.k * heat * stopT));
      dot(ctx, X(stopT), Y(atStop), 3.5, g.color);
      label(ctx, `${atStop.toFixed(0)}%`, X(stopT) - 6, Y(atStop) - 6, g.color, 'right', MONO);
    }
  }

  /* ---------- architecture temperature curves ---------- */
  function archTempChart(canvas, active) {
    const { ctx, W, H } = surface(canvas);
    const box = { x: 46, y: 22, w: W - 130, h: H - 60 };
    const { X, Y } = frame(ctx, box, [0, 30], [86, 99], {
      xTicks: [0, 5, 10, 15, 20, 25, 30], yTicks: [86, 88, 90, 92, 94, 96, 98],
      xLabel: '萃取时间 s', yLabel: '°C',
    });
    line(ctx, [[X(0), Y(93)], [X(30), Y(93)]], 'rgba(255,255,255,0.25)', 1, [4, 4]);
    const { ARCHS, ORDER, brewTemp } = CM.architectures;
    const colors = { single: '#ef6a5a', hx: '#f0b44c', dual: '#5cc98b', thermoblock: '#5fb3ff' };
    const ends = [];
    for (const id of ORDER) {
      const pts = [];
      for (let t = 0; t <= 30; t += 0.25) pts.push([X(t), Y(brewTemp(id, 93, t))]);
      const on = id === active;
      line(ctx, pts, colors[id], on ? 3.5 : 1.5, null, on ? 1 : 0.35);
      ends.push({ id, on, x: pts[pts.length - 1][0], y: pts[pts.length - 1][1] + 4 });
    }
    ends.sort((p, q) => p.y - q.y);
    for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 15);
    for (const e of ends) label(ctx, ARCHS[e.id].name, e.x + 8, e.y, colors[e.id], 'left', e.on ? `600 ${FONT}` : FONT);
  }

  /* ---------- live shot chart ---------- */
  function shotChart(canvas, shot, t, ghost) {
    const { ctx, W, H } = surface(canvas);
    const box = { x: 34, y: 14, w: W - 78, h: H - 40 };
    const tMax = Math.ceil(Math.max(32, shot ? shot.result.shotTime + 3 : 32, ghost ? ghost.result.shotTime + 3 : 0) / 5) * 5;
    const { X, Y } = frame(ctx, box, [0, tMax], [0, 12], {
      xTicks: Array.from({ length: Math.floor(tMax / 5) + 1 }, (_, i) => i * 5), yTicks: [0, 3, 6, 9, 12],
      xFmt: (v) => `${v}s`,
    });
    const wMax = 60;
    const YW = (v) => box.y + box.h - (v / wMax) * box.h;
    const YT = (v) => box.y + box.h - ((v - 80) / 20) * box.h;
    ctx.save();
    ctx.font = MONO;
    ctx.fillStyle = C.faint;
    ctx.textAlign = 'left';
    for (const v of [0, 15, 30, 45, 60]) ctx.fillText(`${v}g`, box.x + box.w + 6, YW(v) + 4);
    ctx.restore();
    const plot = (s, upto, alpha, width) => {
      const pre = s.samples.filter((p) => p.t <= upto);
      if (!pre.length) return null;
      const preEnd = s.params.preinfusion;
      if (alpha === 1 && preEnd > 0) {
        ctx.fillStyle = 'rgba(95,179,255,0.06)';
        ctx.fillRect(X(0), box.y, X(Math.min(preEnd, upto)) - X(0), box.h);
        label(ctx, '预浸泡', X(0) + 4, box.y + 12, 'rgba(95,179,255,0.6)', 'left', MONO);
      }
      line(ctx, pre.map((p) => [X(p.t), YT(p.temp)]), C.temp, width * 0.7, null, alpha * 0.85);
      line(ctx, pre.map((p) => [X(p.t), Y(p.flow * 4)]), C.flow, width, null, alpha);
      line(ctx, pre.map((p) => [X(p.t), YW(p.weight)]), C.weight, width, null, alpha);
      line(ctx, pre.map((p) => [X(p.t), Y(p.pressure)]), C.pressure, width, null, alpha);
      return pre[pre.length - 1];
    };
    if (ghost) plot(ghost, Infinity, 0.22, 1.5);
    if (shot) {
      const last = plot(shot, t, 1, 2.4);
      if (last) {
        dot(ctx, X(last.t), Y(last.pressure), 3.5, C.pressure, 10);
        dot(ctx, X(last.t), YW(last.weight), 3.5, C.weight, 10);
        label(ctx, `${last.temp.toFixed(1)}°C`, X(last.t) + 6, YT(last.temp) - 6, C.temp, 'left', MONO);
      }
    }
  }

  /* ---------- brew control chart ---------- */
  function controlChart(canvas, history, currentIdx) {
    const { ctx, W, H } = surface(canvas);
    const box = { x: 40, y: 26, w: W - 56, h: H - 60 };
    const { X, Y } = frame(ctx, box, [12, 28], [4, 18], {
      xTicks: [12, 16, 20, 24, 28], yTicks: [4, 8, 12, 16],
      xLabel: '萃取率 EY %', yLabel: 'TDS %',
    });
    const I = CM.flavor.IDEAL;
    ctx.fillStyle = 'rgba(92,201,139,0.12)';
    ctx.strokeStyle = 'rgba(92,201,139,0.6)';
    ctx.fillRect(X(I.eyLo), Y(I.tdsHi), X(I.eyHi) - X(I.eyLo), Y(I.tdsLo) - Y(I.tdsHi));
    ctx.strokeRect(X(I.eyLo), Y(I.tdsHi), X(I.eyHi) - X(I.eyLo), Y(I.tdsLo) - Y(I.tdsHi));
    label(ctx, '理想区', X(I.eyLo) + 4, Y(I.tdsHi) + 13, 'rgba(92,201,139,0.85)', 'left', MONO);
    label(ctx, '浓·萃取不足', X(12.4), Y(17), C.faint, 'left', MONO);
    label(ctx, '浓·过萃', X(27.6), Y(17), C.faint, 'right', MONO);
    label(ctx, '淡·萃取不足', X(12.4), Y(4.6), C.faint, 'left', MONO);
    label(ctx, '淡·过萃', X(27.6), Y(4.6), C.faint, 'right', MONO);
    for (const R of [1.5, 2, 2.5, 3]) {
      const pts = [];
      for (let ey = 12; ey <= 28; ey += 0.5) {
        const tds = ey / R / (1 + 0); // TDS ≈ EY × dose / beverage
        if (tds >= 4 && tds <= 18) pts.push([X(ey), Y(tds)]);
      }
      line(ctx, pts, 'rgba(255,228,196,0.18)', 1, [3, 4]);
      if (pts.length) {
        const e = pts[pts.length - 1];
        label(ctx, `1:${R}`, e[0] - 2, e[1] - 4, C.faint, 'right', MONO);
      }
    }
    history.forEach((h, i) => {
      const on = i === currentIdx;
      const x = X(clamp(h.ey, 12, 28));
      const y = Y(clamp(h.tds, 4, 18));
      dot(ctx, x, y, on ? 7 : 5, on ? C.gold : 'rgba(227,154,91,0.55)', on ? 16 : 0);
      label(ctx, String(i + 1), x, y + 3.5, '#1a0f08', 'center', `700 ${MONO}`);
    });
  }

  /* ---------- milk chart ---------- */
  function milkChart(canvas, sim, t) {
    const { ctx, W, H } = surface(canvas);
    const box = { x: 36, y: 12, w: W - 84, h: H - 38 };
    const tMax = Math.max(30, sim ? Math.ceil(sim.result.time / 5) * 5 + 5 : 30);
    const { X, Y } = frame(ctx, box, [0, tMax], [0, 80], {
      xTicks: Array.from({ length: Math.floor(tMax / 10) + 1 }, (_, i) => i * 10), yTicks: [0, 20, 40, 60, 80],
    });
    const YV = (v) => box.y + box.h - ((v - 180) / 160) * box.h;
    ctx.save();
    ctx.font = MONO;
    ctx.fillStyle = C.faint;
    for (const v of [180, 220, 260, 300, 340]) ctx.fillText(`${v}`, box.x + box.w + 6, YV(v) + 4);
    ctx.restore();
    if (!sim) return;
    const stretch = Math.min(sim.params.stretch, sim.result.time);
    ctx.fillStyle = 'rgba(227,154,91,0.12)';
    ctx.fillRect(X(0), box.y, X(Math.min(stretch, t)) - X(0), box.h);
    const pre = sim.samples.filter((s) => s.t <= t);
    for (const [lo, hi, c] of [[55, 65, 'rgba(92,201,139,0.08)']]) {
      ctx.fillStyle = c;
      ctx.fillRect(box.x, Y(hi), box.w, Y(lo) - Y(hi));
    }
    label(ctx, '55–65°C 甜感最佳', box.x + 4, Y(65) - 4, 'rgba(92,201,139,0.7)', 'left', MONO);
    line(ctx, pre.map((s) => [X(s.t), YV(s.volume)]), '#f2ead8', 2);
    line(ctx, pre.map((s) => [X(s.t), Y(s.temp)]), C.temp, 2.4);
    const last = pre[pre.length - 1];
    if (last) {
      dot(ctx, X(last.t), Y(last.temp), 3.5, C.temp, 10);
      label(ctx, `${last.temp.toFixed(0)}°C`, X(last.t) + 6, Y(last.temp) - 6, C.temp, 'left', MONO);
    }
  }

  CM.charts = { surface, frame, line, dot, label, pumpChart, orderChart, archTempChart, shotChart, controlChart, milkChart, C };
})();
