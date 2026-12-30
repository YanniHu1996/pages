/* The round frames beside the brewer: a few grains close up, the bed from
   above (pour-over) and a clock with the strength so far (immersion). */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { clamp, lerp, rgba, mixRgb } = U;
  const TAU = Math.PI * 2;

  const SOLUBLE_LIMIT = 30; // % of the grain that can ever dissolve
  const FONT = '-apple-system, "PingFang SC", sans-serif';

  function clipCircle(ctx, c) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(c.cx, c.cy, c.r, 0, TAU);
    ctx.clip();
  }

  /** Share of its solubles a grain has given up. Small grains run ahead. */
  function progress(finalEy, done) {
    const end = clamp(finalEy / SOLUBLE_LIMIT, 0.02, 0.97);
    return 1 - Math.pow(1 - end, clamp(done, 0, 1) * 1.15);
  }

  function trace(ctx, g, k) {
    ctx.beginPath();
    g.shape.forEach(([x, y], i) => (i ? ctx.lineTo(g.x + x * g.r * k, g.y + y * g.r * k) : ctx.moveTo(g.x + x * g.r * k, g.y + y * g.r * k)));
    ctx.closePath();
  }

  function grains(ctx, b, dt, { FLAVOURS, MAX_MOTES, brewColor }) {
    const c = b.L.grains;
    const s = b.state;
    const wet = s.soaked;
    clipCircle(ctx, c);
    const around = brewColor(Math.max(0.03, s.conc));
    ctx.fillStyle = wet > 0.05 ? rgba(mixRgb([233, 224, 208], around.rgb, clamp(s.conc / 2.4, 0.05, 0.62))) : '#e9dcc6';
    ctx.fillRect(c.cx - c.r, c.cy - c.r, c.r * 2, c.r * 2);
    ctx.translate(c.cx, c.cy);
    if (wet > 0.05) streams(ctx, b, c);
    const dark = CM.grains.roastRgb(s.roast);
    for (const g of b.grainSet) {
      const f = progress(g.ey, s.done) * clamp(wet * 1.4, 0, 1);
      trace(ctx, g, 1);
      ctx.fillStyle = 'rgba(60,35,15,0.22)';
      ctx.save();
      ctx.translate(2, 3);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = rgba(mixRgb(dark, [214, 182, 140], 0.12 + 0.66 * Math.min(1, f * 1.5)));
      ctx.fill();
      ctx.strokeStyle = 'rgba(70,40,18,0.5)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      if (g.dust) continue;
      // the dark core is what the water has not reached yet
      const core = Math.pow(clamp(1 - f, 0, 1), 0.62);
      if (core > 0.08) {
        trace(ctx, g, core * 0.94);
        ctx.fillStyle = rgba(mixRgb(dark, [24, 10, 4], 0.45));
        ctx.fill();
      }
      emit(b, g, f, dt);
    }
    motes(ctx, b, dt, FLAVOURS, MAX_MOTES);
    ctx.restore();
  }

  /** Fresh water passing by (pour-over) or liquid turning slowly (immersion). */
  function streams(ctx, b, c) {
    const s = b.state;
    const down = b.L.method === 'pourover' ? clamp(s.flow, 0.05, 3) : s.press > 0.02 && s.press < 0.98 ? 1.6 : 0;
    ctx.strokeStyle = 'rgba(96,150,196,0.42)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const p = b.speckles[i];
      const x = p.u * c.r;
      if (down > 0) {
        const y = ((p.v * 300 + b.time * (26 + 48 * down)) % 330) - 165;
        ctx.beginPath();
        ctx.moveTo(x + Math.sin(y * 0.05 + i) * 6, y);
        ctx.lineTo(x + Math.sin((y + 14) * 0.05 + i) * 6, y + 8 + 5 * down);
        ctx.stroke();
      } else {
        const a = b.time * 0.12 * (0.5 + p.drift) + p.tone * TAU;
        const r = 30 + p.v * 110;
        ctx.beginPath();
        ctx.arc(0, 0, r, a, a + 0.1);
        ctx.stroke();
      }
    }
  }

  /** Let flavour leave the surface, faster while the difference is large. */
  function emit(b, g, f, dt) {
    const s = b.state;
    if (s.soaked < 0.2 || s.done > 0.999) return;
    const pull = clamp(1 - s.conc / 6, 0.15, 1) * (1 - f);
    if (b.rand() > dt * g.r * 0.34 * pull || b.motes.length > 165) return;
    const a = b.rand() * TAU;
    b.motes.push({ x: g.x + Math.cos(a) * g.r * 0.95, y: g.y + Math.sin(a) * g.r * 0.85, a, life: 1, kind: f + b.rand() * 0.25 < 0.38 ? 0 : f + b.rand() * 0.3 < 0.78 ? 1 : 2 });
  }

  function motes(ctx, b, dt, colors, max) {
    const down = b.L.method === 'pourover' ? 14 + 26 * Math.min(2, b.state.flow) : 2;
    b.motes = b.motes.slice(-max).map((m) => ({
      ...m, x: m.x + Math.cos(m.a) * 15 * dt, y: m.y + (Math.sin(m.a) * 13 + down * (1 - m.life)) * dt, life: m.life - dt * 0.42,
    })).filter((m) => m.life > 0);
    for (const m of b.motes) {
      ctx.globalAlpha = Math.min(1, m.life * 1.6);
      ctx.fillStyle = rgba(colors[m.kind]);
      ctx.beginPath();
      ctx.arc(m.x, m.y, 2.5, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- the bed from above ---------- */

  function top(ctx, b, { brewFill, PAPER }) {
    const c = b.L.side;
    const s = b.state;
    const { cone } = b.L;
    const k = c.r / ((cone.apex - cone.top + 14) * cone.slope + 12);
    const { dose } = b.sim.params;
    const radius = (h) => h * cone.slope * k;
    const bed = CM.brewerLayouts.bedHeight(dose);
    const surface = CM.brewerLayouts.surfaceHeight(dose, s.pool, cone);
    const high = CM.brewerLayouts.surfaceHeight(dose, s.high, cone);
    clipCircle(ctx, c);
    ctx.fillStyle = '#d8cdbd';
    ctx.fillRect(c.cx - c.r, c.cy - c.r, c.r * 2, c.r * 2);
    ctx.translate(c.cx, c.cy);
    // spiral ribs of the dripper
    ctx.strokeStyle = '#b3a591';
    ctx.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      for (let j = 0; j <= 6; j++) {
        const a = (i / 12) * TAU + j * 0.13;
        const r = lerp(12, c.r, j / 6);
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.stroke();
    }
    if (s.paper > 0.05) {
      ctx.globalAlpha = s.paper;
      const paper = ctx.createRadialGradient(0, 0, 8, 0, 0, c.r - 5);
      paper.addColorStop(0, rgba(mixRgb(PAPER, [120, 90, 60], 0.45)));
      paper.addColorStop(1, rgba(PAPER));
      ctx.fillStyle = paper;
      ctx.beginPath();
      ctx.arc(0, 0, c.r - 6, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = '#120c08';
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, TAU);
      ctx.fill();
    }
    if (s.grounds > 0.5) topBed(ctx, b, { bed, surface, high, radius, brewFill });
    ctx.restore();
  }

  function topBed(ctx, b, { bed, surface, high, radius, brewFill }) {
    const s = b.state;
    const wet = s.soaked;
    const base = b.groundRgb(wet);
    if (high > bed + 6) speckRing(ctx, b, radius(bed), radius(high), rgba(base, 0.9));
    ctx.fillStyle = rgba(base);
    ctx.beginPath();
    ctx.arc(0, 0, radius(bed) * (1 + 0.05 * s.gas), 0, TAU);
    ctx.fill();
    speckRing(ctx, b, 0, radius(bed), rgba(mixRgb(base, [255, 214, 160], 0.25)), 150);
    if (s.channel > 0.05) {
      ctx.fillStyle = `rgba(20,9,4,${0.75 * s.channel})`;
      ctx.beginPath();
      ctx.ellipse(-radius(bed) * 0.8, 0, 12, 22, 0, 0, TAU);
      ctx.fill();
    }
    if (surface > bed + 2) {
      ctx.fillStyle = brewFill(Math.max(0.35, s.conc));
      ctx.beginPath();
      ctx.arc(0, 0, radius(surface), 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,230,196,0.5)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    if (s.gas > 0.03) {
      for (let i = 0; i < 60 * s.gas; i++) {
        const p = b.speckles[i + 60];
        const life = (b.time * (0.5 + p.drift * 0.6) + p.tone) % 1;
        const a = p.u * Math.PI;
        const r = Math.sqrt(p.v) * radius(Math.max(bed, surface)) * 0.92;
        ctx.globalAlpha = 1 - life * 0.7;
        ctx.fillStyle = 'rgba(198,140,84,0.7)';
        ctx.strokeStyle = 'rgba(255,230,196,0.9)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 1 + p.size * 1.6 * life, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    if (s.pour > 0.2) {
      const { a, r } = b.pourPoint();
      const k = radius(1) / b.L.cone.slope;
      // a pale trail behind the stream
      ctx.lineCap = 'round';
      if (s.channel < 0.5) {
        for (let i = 0; i < 14; i++) {
          ctx.strokeStyle = `rgba(214,176,126,${0.5 * (1 - i / 14) * s.pour})`;
          ctx.lineWidth = 9 - i * 0.4;
          ctx.beginPath();
          ctx.arc(0, 0, r * k, a - (i + 1) * 0.16, a - i * 0.16);
          ctx.stroke();
        }
      }
      ctx.fillStyle = '#e9f4fc';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * k, Math.sin(a) * r * k, 5.5, 0, TAU);
      ctx.fill();
    }
  }

  function speckRing(ctx, b, r0, r1, color, count = 260) {
    ctx.fillStyle = color;
    for (let i = 0; i < count; i++) {
      const p = b.speckles[i];
      const a = p.u * Math.PI;
      const r = Math.sqrt(lerp(r0 * r0, r1 * r1, p.v));
      ctx.fillRect(Math.cos(a) * r, Math.sin(a) * r, p.size, p.size);
    }
  }

  /* ---------- clock ---------- */

  function clock(ctx, b, { brewColor }) {
    const c = b.L.side;
    const s = b.state;
    const hours = s.span > 5400;
    clipCircle(ctx, c);
    const day = hours ? 0.5 + 0.5 * Math.cos((s.time / 86400) * TAU - 0.6) : 0;
    const sky = hours ? mixRgb([22, 26, 48], [96, 132, 168], day) : [28, 19, 13];
    ctx.fillStyle = rgba(sky);
    ctx.fillRect(c.cx - c.r, c.cy - c.r, c.r * 2, c.r * 2);
    ctx.translate(c.cx, c.cy);
    if (hours) {
      ctx.fillStyle = `rgba(255,255,255,${0.7 * (1 - day)})`;
      for (let i = 0; i < 22; i++) {
        const p = b.speckles[i];
        ctx.fillRect(p.u * 90, -90 + p.v * 120, 1.6, 1.6);
      }
    }
    const r = c.r - 14;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      ctx.strokeStyle = 'rgba(255,236,214,0.6)';
      ctx.lineWidth = i % 3 ? 1.4 : 3;
      ctx.beginPath();
      ctx.moveTo(Math.sin(a) * r, -Math.cos(a) * r);
      ctx.lineTo(Math.sin(a) * (r - 8), -Math.cos(a) * (r - 8));
      ctx.stroke();
    }
    // one lap: 12 hours for cold brew, one minute otherwise
    const lap = hours ? 43200 : 60;
    const { rgb } = brewColor(Math.max(0.3, s.conc));
    ctx.strokeStyle = 'rgba(255,236,214,0.14)';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(0, 0, r - 18, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = '#e39a5b';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, r - 18, -Math.PI / 2, -Math.PI / 2 + clamp(s.time / s.span, 0.002, 1) * TAU);
    ctx.stroke();
    const hand = (s.time / lap) * TAU;
    ctx.strokeStyle = '#fff3e2';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(Math.sin(hand) * 40, -Math.cos(hand) * 40);
    ctx.lineTo(Math.sin(hand) * (r - 4), -Math.cos(hand) * (r - 4));
    ctx.stroke();
    ctx.fillStyle = rgba(rgb);
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff3e2';
    ctx.textAlign = 'center';
    ctx.font = `700 19px ${FONT}`;
    ctx.fillText(hours ? `${(s.time / 3600).toFixed(0)} 小时` : `${Math.floor(s.time / 60)}:${String(Math.floor(s.time % 60)).padStart(2, '0')}`, 0, 1);
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText(`浓度 ${s.conc.toFixed(1)}%`, 0, 20);
    ctx.restore();
  }

  CM.brewerViews = { grains, top, clock };
})();
