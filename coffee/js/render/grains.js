/* Coffee grounds under a magnifier: irregular grains whose sizes follow a
   particle size distribution, scattered inside a circle. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { lerp, rgba, hexToRgb, mixRgb } = U;

  const LIGHT = hexToRgb('#b98249');
  const DARK = hexToRgb('#3b2114');
  const FINE = hexToRgb('#ffcf87');
  const BIG = hexToRgb('#e0705a');
  const MAX_GRAINS = 900;

  /** Colour of ground coffee for a roast level 0 (light) … 1 (dark). */
  const roastRgb = (roast) => mixRgb(LIGHT, DARK, Math.pow(roast, 0.8));

  function outline(rand, points) {
    const phase = rand() * Math.PI * 2;
    return Array.from({ length: points }, (_, i) => {
      const a = phase + (i / points) * Math.PI * 2;
      const r = 0.78 + rand() * 0.42;
      return [Math.cos(a) * r, Math.sin(a) * r * 0.86];
    });
  }

  /**
   * Scatter grains in a circle of `radius` px that shows `fov` μm across.
   * Each size takes up area in proportion to its share of the mass.
   */
  function scatter(psd, { radius, fov, seed = 5, cover = 0.5 }) {
    const rand = U.rng(seed);
    const scale = (radius * 2) / fov;
    const area = Math.PI * radius * radius * cover;
    const grains = [];
    const place = (d) => {
      const r = (d * scale) / 2;
      // try a few spots and keep the one with the most room
      let best = null;
      for (let k = 0; k < (r > 3 ? 40 : 4); k++) {
        const a = rand() * Math.PI * 2;
        const q = Math.sqrt(rand()) * Math.max(0, radius - r * 0.4);
        const x = Math.cos(a) * q;
        const y = Math.sin(a) * q;
        let room = Infinity;
        for (const g of grains) {
          if (g.r < 3) break; // sorted large to small: the rest is dust
          room = Math.min(room, Math.hypot(g.x - x, g.y - y) - g.r - r);
          if (best && room < best.room) break;
        }
        if (!best || room > best.room) best = { x, y, room };
        if (room > 0 && r <= 3) break;
      }
      grains.push({ x: best.x, y: best.y, r, d, shape: r > 1.6 ? outline(rand, r > 8 ? 10 : 7) : null, tone: rand(), spin: rand() - 0.5 });
    };
    let carry = 0;
    for (const bin of [...psd].reverse()) {
      const one = Math.PI * ((bin.d * scale) / 2) ** 2;
      carry += (bin.mass * area) / one;
      while (carry >= 1 && grains.length < MAX_GRAINS) {
        place(bin.lo + rand() * (bin.hi - bin.lo));
        carry -= 1;
      }
    }
    return { grains, radius, fov, scale };
  }

  /** Paint a scatter centred at (cx, cy). `mark` colours fines and boulders. */
  function paint(ctx, set, cx, cy, { roast = 0.5, mark = null, time = 0 } = {}) {
    const base = roastRgb(roast);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, set.radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#e9dcc6';
    ctx.fillRect(cx - set.radius, cy - set.radius, set.radius * 2, set.radius * 2);
    for (const g of set.grains) {
      const fine = mark && g.d < mark.fines;
      const big = mark && g.d > mark.boulders;
      const x = cx + g.x;
      const y = cy + g.y;
      const body = mixRgb(base, [0, 0, 0], g.tone * 0.3);
      const color = fine ? mixRgb(hexToRgb('#d98324'), FINE, g.tone * 0.4) : big ? mixRgb(body, BIG, 0.55) : body;
      if (!g.shape) {
        ctx.fillStyle = rgba(color, 0.95);
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0.55, g.r), 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      const a = g.spin * Math.sin(time * 0.3 + g.tone * 6) * 0.12;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      const path = new Path2D();
      g.shape.forEach(([px, py], i) => (i ? path.lineTo(px * g.r, py * g.r) : path.moveTo(px * g.r, py * g.r)));
      path.closePath();
      ctx.fillStyle = 'rgba(60,35,15,0.28)';
      ctx.translate(g.r * 0.08 + 0.6, g.r * 0.1 + 0.8);
      ctx.fill(path);
      ctx.translate(-g.r * 0.08 - 0.6, -g.r * 0.1 - 0.8);
      ctx.fillStyle = rgba(color, 1);
      ctx.fill(path);
      if (g.r > 5) {
        ctx.clip(path);
        ctx.fillStyle = 'rgba(255,225,185,0.16)';
        ctx.beginPath();
        ctx.ellipse(-g.r * 0.3, -g.r * 0.35, g.r * 0.6, g.r * 0.42, 0.5, 0, Math.PI * 2);
        ctx.fill();
        // broken cell walls
        ctx.fillStyle = 'rgba(25,12,5,0.28)';
        for (let k = 0; k < 6; k++) {
          const t = g.tone * 40 + k * 2.4;
          ctx.beginPath();
          ctx.arc(Math.cos(t) * g.r * 0.55, Math.sin(t * 1.7) * g.r * 0.5, lerp(0.7, g.r * 0.1, 0.5), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
    ctx.restore();
  }

  /** Scale bar of a round number of μm. */
  function scaleBar(ctx, set, x, y, color = '#2a190e') {
    const um = [100, 200, 500, 1000, 2000].find((v) => v * set.scale > set.radius * 0.3) || 2000;
    const w = um * set.scale;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y);
    ctx.lineTo(x + w / 2, y);
    ctx.moveTo(x - w / 2, y - 4);
    ctx.lineTo(x - w / 2, y + 4);
    ctx.moveTo(x + w / 2, y - 4);
    ctx.lineTo(x + w / 2, y + 4);
    ctx.stroke();
    ctx.font = '600 11px -apple-system, "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(um >= 1000 ? `${um / 1000} mm` : `${um} μm`, x, y - 7);
    ctx.restore();
  }

  /** A field of view that suits a median size. */
  const fovFor = (d50) => [1200, 2000, 3500, 6000].find((f) => f > d50 * 5) || 6000;

  CM.grains = { scatter, paint, scaleBar, fovFor, roastRgb };
})();
