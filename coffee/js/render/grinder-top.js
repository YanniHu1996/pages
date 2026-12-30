/* Top view of the grinder: the burrs (or the blade) seen from above, with the
   same particles as the side view. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const { lerp } = CM.util;
  const TAU = Math.PI * 2;

  function draw(ctx, g) {
    const { top: t, topScale: k, track } = g.L;
    ctx.save();
    ctx.beginPath();
    ctx.arc(t.cx, t.cy, t.r, 0, TAU);
    ctx.clip();
    ctx.fillStyle = '#17110d';
    ctx.fillRect(t.cx - t.r, t.cy - t.r, t.r * 2, t.r * 2);
    ctx.translate(t.cx, t.cy);
    ctx.scale(k, k);
    if (track.kind === 'cone') cone(ctx, g);
    if (track.kind === 'flat') flat(ctx, g);
    if (track.kind === 'blade') blade(ctx, g);
    if (track.kind !== 'blade') {
      for (const q of g.particles) {
        if (q.stage !== 'burr') continue;
        const { r } = track.at(q.p, g.state.gap);
        g.drawParticle(ctx, q, r * Math.sin(q.phi), r * Math.cos(q.phi), track.kind === 'cone' ? 0.85 : 0.95);
      }
    }
    ctx.restore();
  }

  function disc(ctx, r, inner, outer) {
    const shade = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    shade.addColorStop(0, inner);
    shade.addColorStop(1, outer);
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
  }

  /** Teeth from radius r0 to r1, leaning by `lean` radians. */
  function teeth(ctx, n, r0, r1, lean, width, angle, color, light) {
    for (let i = 0; i < n; i++) {
      const a = angle + (i / n) * TAU;
      for (const [shift, style, w] of [[0, color, width], [width / r1 * 0.8, light, width * 0.45]]) {
        ctx.strokeStyle = style;
        ctx.lineWidth = w;
        ctx.beginPath();
        for (let j = 0; j <= 5; j++) {
          const r = lerp(r0, r1, j / 5);
          const b = a + shift + (lean * j) / 5;
          ctx.lineTo(Math.sin(b) * r, Math.cos(b) * r);
        }
        ctx.stroke();
      }
    }
  }

  function cone(ctx, g) {
    const { track, ring } = g.L;
    const rOut = track.inner(1);
    const mouth = rOut + track.width(1, g.state.gap);
    disc(ctx, ring.outer + 10, '#6b727a', '#2c3035');
    disc(ctx, ring.outer, '#c6ccd2', '#7b838b');
    teeth(ctx, 44, mouth - 1, mouth + 13, -0.12, 1.8, 0, '#33383e', '#f4f6f8');
    disc(ctx, mouth, '#120c08', '#120c08');
    disc(ctx, rOut, '#e3e7eb', '#8b939b');
    teeth(ctx, 36, rOut * 0.68, rOut, 0.24, 1.3, g.angle, '#3a4047', '#ffffff');
    teeth(ctx, 6, track.inner(0), rOut * 0.74, 1.3, 4, g.angle, '#343a41', '#ffffff');
    disc(ctx, track.inner(0) + 1, '#f4d98a', '#a07a22');
    ctx.fillStyle = '#3b2c0c';
    ctx.save();
    ctx.rotate(-g.angle);
    ctx.fillRect(-1.2, -track.inner(0) * 0.7, 2.4, track.inner(0) * 1.4);
    ctx.restore();
  }

  function flat(ctx, g) {
    const { track, chamber } = g.L;
    const { r0, r1 } = track;
    disc(ctx, chamber.half + 6, '#5a6169', '#2c3035');
    disc(ctx, chamber.half, '#241a13', '#1a120d');
    // outlet on the left, where the chute begins
    ctx.fillStyle = '#0d0806';
    ctx.fillRect(-chamber.half - 6, -14, 16, 28);
    for (let i = 0; i < 3; i++) {
      const a = g.angle + (i / 3) * TAU;
      ctx.strokeStyle = '#c3c9cf';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(Math.sin(a) * r1, Math.cos(a) * r1);
      ctx.lineTo(Math.sin(a - 0.08) * (chamber.half - 4), Math.cos(a - 0.08) * (chamber.half - 4));
      ctx.stroke();
    }
    disc(ctx, r1, '#e6eaee', '#929aa2');
    teeth(ctx, 66, r1 * 0.8, r1, 0.12, 1.5, g.angle, '#3a4047', '#ffffff');
    teeth(ctx, 24, r1 * 0.6, r1 * 0.81, 0.2, 2.4, g.angle, '#3a4047', '#ffffff');
    teeth(ctx, 9, r0, r1 * 0.62, 0.34, 4.4, g.angle, '#30353b', '#ffffff');
    disc(ctx, r0 - 2, '#4b5158', '#23272b');
    disc(ctx, 14, '#f4d98a', '#a07a22');
    for (let i = 0; i < 4; i++) {
      const a = g.angle + (i / 4) * TAU;
      ctx.strokeStyle = '#aab1b8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(Math.sin(a) * 13, Math.cos(a) * 13);
      ctx.lineTo(Math.sin(a) * 38, Math.cos(a) * 38);
      ctx.stroke();
    }
    for (let i = 0; i < 3; i++) {
      const a = g.angle + (i / 3) * TAU + 0.5;
      ctx.save();
      ctx.translate(Math.sin(a) * 72, Math.cos(a) * 72);
      disc(ctx, 5, '#f4d98a', '#8a6a1e');
      ctx.restore();
    }
  }

  function blade(ctx, g) {
    const { bowl, track } = g.L;
    disc(ctx, bowl.half + 6, '#e3e7eb', '#8b939b');
    disc(ctx, bowl.half, '#2a1d14', '#17100b');
    const run = g.state.run;
    g.eachFragment((f, r, phi) => {
      const x = Math.sin(phi) * r;
      const y = Math.cos(phi) * r;
      if (f.born < 0) g.drawBean(ctx, x, y, f.size, f.rot + g.angle * 0.05, f.tone);
      else g.drawChip(ctx, x, y, f.size, f.rot, f.tone);
    });
    const ghosts = run > 0.3 ? 9 : 1;
    for (let i = ghosts - 1; i >= 0; i--) {
      ctx.save();
      ctx.globalAlpha = i === 0 ? 1 : 0.16 * (1 - i / ghosts);
      ctx.rotate(-g.angle + i * 0.13);
      ctx.fillStyle = '#dfe4e9';
      ctx.strokeStyle = '#4b5158';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(-track.r, -3);
      ctx.quadraticCurveTo(-20, -8, 0, -7);
      ctx.lineTo(track.r, 3);
      ctx.quadraticCurveTo(20, 8, 0, 7);
      ctx.closePath();
      ctx.fill();
      if (i === 0) ctx.stroke();
      ctx.restore();
    }
    disc(ctx, 7, '#f4d98a', '#a07a22');
  }

  CM.grinderTop = { draw };
})();
