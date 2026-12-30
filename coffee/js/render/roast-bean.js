/* One coffee bean at any moment of the roast: its colour, how it looks from
   outside, and what it looks like cut open. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { clamp, lerp, mixRgb, rgba, hexToRgb } = U;

  const TAU = Math.PI * 2;
  const GREEN = hexToRgb('#8f9d74');
  const YELLOW = hexToRgb('#d0b068');
  const CREAM = hexToRgb('#ead9b0');
  const WHITE = [255, 255, 255];

  const OIL_FROM = 0.68; // degree at which oil starts to seep out

  /** Surface colour from the highest temperature reached and the roast degree. */
  function color(temp, degree) {
    if (temp <= 90) return GREEN;
    if (temp <= 152) return mixRgb(GREEN, YELLOW, (temp - 90) / 62);
    const brown = CM.grains.roastRgb(clamp(degree, 0, 1));
    if (temp <= 199) return mixRgb(YELLOW, brown, (temp - 152) / 47);
    return brown;
  }

  const oil = (degree) => clamp((degree - OIL_FROM) / 0.24, 0, 1);

  /** A whole bean, flat side up when `crease` is set. */
  function whole(ctx, x, y, size, rot, look) {
    const { rgb, tone = 0.5, crease = true, shine = 0, wrinkle = 0 } = look;
    const w = size / 2;
    const h = size * 0.34;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(size * 0.03, size * 0.06, w, h, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba(mixRgb(rgb, [18, 8, 2], tone * 0.22));
    ctx.beginPath();
    ctx.ellipse(0, 0, w, h, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba(WHITE, 0.1 + 0.3 * shine);
    ctx.beginPath();
    ctx.ellipse(-w * 0.2, -h * 0.42, w * (0.6 - 0.15 * shine), h * (0.28 - 0.08 * shine), -0.08, 0, TAU);
    ctx.fill();
    if (wrinkle > 0.02 && size > 40) wrinkles(ctx, w, h, wrinkle);
    if (crease) {
      ctx.strokeStyle = 'rgba(16,7,2,0.7)';
      ctx.lineWidth = Math.max(0.7, size * 0.05);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-w * 0.86, 0);
      ctx.quadraticCurveTo(-w * 0.2, h * 0.36, 0, 0);
      ctx.quadraticCurveTo(w * 0.2, -h * 0.36, w * 0.86, 0);
      ctx.stroke();
      if (size > 40) {
        // silver skin caught in the fold
        ctx.strokeStyle = rgba(CREAM, 0.5);
        ctx.lineWidth = size * 0.014;
        ctx.stroke();
      }
    }
    if (shine > 0.05 && size > 40) droplets(ctx, w, h, shine);
    ctx.restore();
  }

  /** Light roasts keep the creases of the raw bean; expansion irons them out. */
  function wrinkles(ctx, w, h, amount) {
    const rand = U.rng(4);
    ctx.strokeStyle = `rgba(30,14,4,${0.34 * amount})`;
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 16; i++) {
      const a = rand() * TAU;
      const r = 0.45 + rand() * 0.4;
      const x = Math.cos(a) * w * r;
      const y = Math.sin(a) * h * r;
      ctx.beginPath();
      ctx.moveTo(x - w * 0.12, y);
      ctx.quadraticCurveTo(x, y + h * (rand() - 0.5) * 0.3, x + w * 0.12, y + h * 0.05);
      ctx.stroke();
    }
  }

  function droplets(ctx, w, h, amount) {
    const rand = U.rng(12);
    for (let i = 0; i < 30 * amount; i++) {
      const a = rand() * TAU;
      const r = Math.sqrt(rand()) * 0.88;
      const s = w * (0.02 + rand() * 0.03);
      ctx.fillStyle = 'rgba(255,236,205,0.4)';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * w * r, Math.sin(a) * h * r, s, 0, TAU);
      ctx.fill();
    }
  }

  /* ---------- cut open ---------- */

  const CELL = 0.105; // spacing in units of the half length
  const cells = (() => {
    const rand = U.rng(5);
    const out = [];
    for (let row = -7; row <= 7; row++) {
      for (let col = -11; col <= 11; col++) {
        const x = (col + (row % 2 ? 0.5 : 0)) * CELL + (rand() - 0.5) * 0.025;
        const y = row * CELL * 0.92 + (rand() - 0.5) * 0.025;
        const d = Math.hypot(x, y / 0.66);
        if (d < 0.93) out.push({ x, y, d, tone: rand() });
      }
    }
    return out;
  })();

  const cracks = (() => {
    const rand = U.rng(23);
    return [-2.5, -1.9, -0.9, -0.35, 0.6, 1.5, 2.3].map((a) => ({
      a, bends: Array.from({ length: 4 }, () => (rand() - 0.5) * 0.12), depth: 0.2 + rand() * 0.2, at: rand(),
    }));
  })();

  /**
   * A bean cut in half, inside a round frame.
   * @param {object} s { bean, degree, moisture, expansion, drying, crack, crack2, heat }
   */
  function section(ctx, frame, s, time) {
    const { cx, cy, r } = frame;
    const e = Math.cbrt(s.expansion);
    const w = r * 0.68 * e;
    const h = w * 0.66;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.clip();
    const bg = ctx.createRadialGradient(cx, cy, r * 0.3, cx, cy, r);
    bg.addColorStop(0, '#2b1b12');
    bg.addColorStop(1, `rgb(${Math.round(24 + 70 * s.heat)},${Math.round(15 + 20 * s.heat)},10)`);
    ctx.fillStyle = bg;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.translate(cx, cy);

    vapour(ctx, w, h, s.drying, time, '190,215,235', 1.6);
    vapour(ctx, w, h, Math.max(s.crack, s.crack2) * 0.9, time * 1.7 + 3, '225,215,205', 2.4);

    const skin = color(s.bean, s.degree);
    const flesh = mixRgb(skin, CREAM, s.bean < 150 ? 0.5 : 0.24);
    ctx.fillStyle = rgba(skin);
    ctx.beginPath();
    ctx.ellipse(0, 0, w, h, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba(flesh);
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.95, h * 0.93, 0, 0, TAU);
    ctx.fill();
    drawCells(ctx, w, s, flesh);
    heatFront(ctx, w, h, s.heat);
    fold(ctx, w, h, skin);
    drawCracks(ctx, w, h, s, time);
    const wet = oil(s.degree);
    if (wet > 0.02) beads(ctx, w, h, wet);
    ctx.restore();
  }

  /** Cells hold water at first; heat empties them and gas blows them up. */
  function drawCells(ctx, w, s, flesh) {
    const open = clamp((s.expansion - 1) / 0.6, 0, 1);
    const full = clamp((s.moisture - 1) / 10, 0, 1);
    const hollow = mixRgb(flesh, [22, 10, 4], 0.35 + 0.45 * open);
    const water = [120, 165, 160];
    for (const c of cells) {
      // the outside dries first, the core last
      const wet = clamp(full * 1.5 - c.d * 0.5, 0, 1);
      const size = w * (0.024 + 0.019 * open * (0.7 + 0.6 * c.tone));
      ctx.fillStyle = rgba(mixRgb(hollow, water, wet * 0.75), 0.85);
      ctx.beginPath();
      ctx.arc(c.x * w, c.y * w, size, 0, TAU);
      ctx.fill();
    }
  }

  function heatFront(ctx, w, h, heat) {
    if (heat < 0.03) return;
    ctx.save();
    ctx.scale(1, h / w);
    const g = ctx.createRadialGradient(0, 0, w * 0.45, 0, 0, w);
    g.addColorStop(0, 'rgba(255,120,40,0)');
    g.addColorStop(1, `rgba(255,120,40,${0.36 * heat})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, w, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /** The seed is a folded sheet; the fold shows as an S through the middle. */
  function fold(ctx, w, h, skin) {
    ctx.lineCap = 'round';
    for (const [color_, width] of [[rgba(mixRgb(skin, [10, 5, 2], 0.6)), w * 0.05], [rgba(CREAM, 0.55), w * 0.018]]) {
      ctx.strokeStyle = color_;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(w * 0.02, -h * 0.94);
      ctx.bezierCurveTo(w * 0.02, -h * 0.4, w * 0.42, -h * 0.42, w * 0.34, -h * 0.02);
      ctx.bezierCurveTo(w * 0.26, h * 0.34, -w * 0.12, h * 0.26, -w * 0.2, h * 0.02);
      ctx.stroke();
    }
  }

  function drawCracks(ctx, w, h, s, time) {
    const opened = clamp((s.expansion - 1.19) / 0.36, 0, 1);
    for (const c of cracks) {
      if (opened <= c.at * 0.75) continue;
      const f = clamp((opened - c.at * 0.75) * 4, 0, 1);
      ctx.strokeStyle = 'rgba(14,6,2,0.9)';
      ctx.lineWidth = w * 0.028 * f;
      ctx.beginPath();
      c.bends.forEach((b, i) => {
        const q = 1 - (c.depth * f * i) / (c.bends.length - 1);
        ctx.lineTo(Math.cos(c.a + b) * w * q, Math.sin(c.a + b) * h * q);
      });
      ctx.stroke();
      const pop = Math.max(s.crack, s.crack2);
      if (pop > 0.05) {
        const beat = (time * 1.6 + c.at * 5) % 1;
        ctx.strokeStyle = `rgba(255,214,150,${pop * (1 - beat) * 0.9})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(Math.cos(c.a) * w, Math.sin(c.a) * h, 4 + beat * w * 0.28, 0, TAU);
        ctx.stroke();
      }
    }
  }

  function beads(ctx, w, h, amount) {
    const rand = U.rng(9);
    for (let i = 0; i < 34; i++) {
      const a = rand() * TAU;
      const size = w * (0.02 + rand() * 0.03) * amount;
      ctx.fillStyle = 'rgba(214,150,70,0.9)';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * w, Math.sin(a) * h, size, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,244,220,0.9)';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * w - size * 0.3, Math.sin(a) * h - size * 0.3, size * 0.32, 0, TAU);
      ctx.fill();
    }
  }

  /** Puffs leaving the surface: steam while drying, gas while cracking. */
  function vapour(ctx, w, h, amount, time, rgb, size) {
    if (amount < 0.03) return;
    const n = 30;
    for (let i = 0; i < n; i++) {
      const f = (time * 0.42 + i * 0.381966) % 1;
      const a = i * 2.399963 + Math.sin(time * 0.6 + i) * 0.12;
      const k = 0.98 + f * 0.5;
      ctx.fillStyle = `rgba(${rgb},${amount * (1 - f) * 0.6})`;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * w * k, Math.sin(a) * h * k - f * 14, size + f * size * 2.4, 0, TAU);
      ctx.fill();
    }
  }

  CM.roastBean = { color, oil, whole, section };
})();
