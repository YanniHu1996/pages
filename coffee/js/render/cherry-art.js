/* Painting the cut-away coffee cherry: skin, pulp, mucilage, parchment,
   silverskin and two seeds. Every layer has an amount 0…1; below 1 it opens up,
   moves aside and fades. Coordinates are stage units around (cx, cy). */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { clamp, lerp, mixRgb, rgba, hexToRgb } = U;
  const TAU = Math.PI * 2;

  const FRUIT = Object.freeze({ rx: 190, ry: 200, skin: 11 });
  const SEED = Object.freeze({ w: 112, h: 124, gap: 21 });
  /* distance of each layer from the seed surface */
  const LAYER = Object.freeze({ silver: 2.5, parchment: 9, mucilage: 21 });
  const APART = 30; // how far each seed moves out once the fruit is gone

  const C = Object.freeze({
    unripe: hexToRgb('#6f9a3e'), ripe: hexToRgb('#d63a2e'), skinDark: hexToRgb('#8b1420'), skinDry: hexToRgb('#4a2020'),
    pulp: hexToRgb('#f0906a'), pulpIn: hexToRgb('#f9c79c'), pulpDry: hexToRgb('#6b3626'), pulpGreen: hexToRgb('#bcc98a'),
    gel: hexToRgb('#ffe3a8'), gelFerment: hexToRgb('#d9b27a'), gelDry: hexToRgb('#a3602c'),
    shell: hexToRgb('#eeddb4'), shellDry: hexToRgb('#e3c98e'), shellLine: hexToRgb('#b8965a'),
    seedWet: hexToRgb('#d5d8bb'), seedDry: hexToRgb('#93a582'), seedBlue: hexToRgb('#6f9488'), seedTan: hexToRgb('#b0aa77'),
  });

  /** Seed colour for a moisture level (%) and a tint: −1 bluish … 1 yellowish. */
  function seedRgb(moisture, tint = 0) {
    const base = mixRgb(C.seedDry, C.seedWet, clamp((moisture - 11) / 42, 0, 1));
    return tint < 0 ? mixRgb(base, C.seedBlue, -tint * 0.8) : mixRgb(base, C.seedTan, tint * 0.8);
  }

  /** Outline of the whole fruit, `inset` px inside the skin. */
  function fruitPath(cx, cy, dry, inset = 0) {
    const p = new Path2D();
    const rx = FRUIT.rx * (1 - 0.115 * dry) - inset;
    const ry = FRUIT.ry * (1 - 0.185 * dry) - inset;
    for (let i = 0; i <= 120; i++) {
      const a = (i / 120) * TAU;
      const wrinkle = dry * (0.013 * Math.sin(a * 11 + 3 * Math.sin(a * 3)) + 0.012 * Math.sin(a * 6 + 1.3) + 0.009 * Math.sin(a * 27 + 4 * Math.sin(a * 4)));
      const dimple = -0.05 * Math.exp(-(((a - Math.PI * 1.5) / 0.22) ** 2));
      const k = 1 + wrinkle + dimple;
      p.lineTo(cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k);
    }
    p.closePath();
    return p;
  }

  /** D-shaped seed outline, grown by `grow` px. side −1 left, 1 right; origin at the seed. */
  function seedPath(side, grow = 0) {
    const p = new Path2D();
    const w = SEED.w + grow;
    const h = SEED.h + grow;
    const flat = grow * 0.75;
    for (let i = 0; i <= 40; i++) {
      const a = -Math.PI / 2 + (i / 40) * Math.PI;
      p.lineTo(side * w * Math.pow(Math.max(0, Math.cos(a)), 0.72), h * Math.sin(a));
    }
    p.quadraticCurveTo(-side * (flat + 9), h * 0.5, -side * (flat + 5), 0);
    p.quadraticCurveTo(-side * (flat + 9), -h * 0.5, 0, -h);
    p.closePath();
    return p;
  }

  /** Where a seed sits: {x, y, k}. */
  function seedPlace(cx, cy, side, apart) {
    return { x: cx + side * (SEED.gap + APART * apart), y: cy, k: 1 + 0.1 * apart };
  }

  /** Run draw() twice, each time clipped to one half, the halves moved apart. */
  function split(ctx, amount, axis, distance, size, draw) {
    if (amount <= 0.01) return;
    if (amount > 0.995) {
      draw();
      return;
    }
    const off = (1 - amount) * distance;
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.globalAlpha *= Math.pow(amount, 0.75);
      if (axis === 'x') ctx.translate(s * off, off * 0.12);
      else ctx.translate(0, s * off);
      ctx.beginPath();
      if (axis === 'x') ctx.rect(s < 0 ? size.x - size.w : size.x, size.y - size.h, size.w, size.h * 2);
      else ctx.rect(size.x - size.w, s < 0 ? size.y - size.h : size.y, size.w * 2, size.h);
      ctx.clip();
      draw();
      ctx.restore();
    }
  }

  /* ---------- fruit: skin and pulp ---------- */

  function drawFlesh(ctx, cx, cy, s) {
    const dry = s.dry;
    const fresh = mixRgb(C.unripe, C.ripe, s.ripe);
    const skin = mixRgb(fresh, C.skinDry, dry);
    const edge = mixRgb(mixRgb(C.unripe, C.skinDark, s.ripe), [30, 12, 12], dry);
    const outer = fruitPath(cx, cy, dry);
    const g = ctx.createRadialGradient(cx - 70, cy - 90, 20, cx, cy, FRUIT.ry * 1.05);
    g.addColorStop(0, rgba(mixRgb(skin, [255, 220, 190], 0.25 * (1 - dry))));
    g.addColorStop(0.75, rgba(skin));
    g.addColorStop(1, rgba(edge));
    ctx.fillStyle = g;
    ctx.fill(outer);

    const inner = fruitPath(cx, cy, dry, FRUIT.skin);
    const flesh = mixRgb(mixRgb(C.pulpGreen, C.pulp, s.ripe), C.pulpDry, dry);
    const core = mixRgb(mixRgb(C.pulpGreen, C.pulpIn, s.ripe), C.pulpDry, dry * 0.9);
    const f = ctx.createRadialGradient(cx, cy, 60, cx, cy, FRUIT.ry);
    f.addColorStop(0, rgba(core));
    f.addColorStop(0.72, rgba(mixRgb(core, flesh, 0.5)));
    f.addColorStop(1, rgba(flesh));
    ctx.fillStyle = f;
    ctx.fill(inner);

    ctx.save();
    ctx.clip(inner);
    // fibres running out to the skin
    ctx.lineWidth = 1;
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * TAU + Math.sin(i * 7) * 0.03;
      const r0 = 0.7 + 0.08 * Math.sin(i * 3.7);
      ctx.strokeStyle = i % 3 ? 'rgba(255,240,215,0.22)' : `rgba(150,40,20,${0.16 + 0.12 * dry})`;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * FRUIT.rx * r0, cy + Math.sin(a) * FRUIT.ry * r0);
      ctx.lineTo(cx + Math.cos(a + 0.03) * FRUIT.rx * 1.02, cy + Math.sin(a + 0.03) * FRUIT.ry * 1.02);
      ctx.stroke();
    }
    // juice cells
    const rand = U.rng(12);
    for (let i = 0; i < 90; i++) {
      const a = rand() * TAU;
      const q = 0.82 + rand() * 0.12;
      ctx.fillStyle = `rgba(255,245,225,${(0.1 + rand() * 0.14) * (1 - dry)})`;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * FRUIT.rx * q, cy + Math.sin(a) * FRUIT.ry * q, 3 + rand() * 4, 2 + rand() * 2, a, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(255,215,190,0.35)';
    ctx.lineWidth = 1.4;
    ctx.stroke(inner);
    // light on the skin
    ctx.save();
    ctx.clip(outer);
    ctx.strokeStyle = `rgba(255,235,220,${0.5 * (1 - 0.7 * dry)})`;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(cx, cy, FRUIT.rx - 6, FRUIT.ry - 6, 0, Math.PI * 1.08, Math.PI * 1.32);
    ctx.stroke();
    ctx.restore();
  }

  function drawStem(ctx, cx, cy, s) {
    const top = cy - FRUIT.ry * (1 - 0.185 * s.dry) + 14;
    ctx.save();
    ctx.globalAlpha *= clamp(s.skin * 2 - 1, 0, 1);
    ctx.strokeStyle = rgba(mixRgb([92, 122, 52], [86, 60, 38], s.dry));
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, top);
    ctx.quadraticCurveTo(cx + 3, top - 26, cx + 17, top - 42);
    ctx.stroke();
    ctx.restore();
  }

  /* ---------- seed and its wrappings ---------- */

  function drawGel(ctx, side, s, time) {
    if (s.mucilage <= 0.02) return;
    const gel = mixRgb(mixRgb(C.gel, C.gelFerment, s.ferment), C.gelDry, s.sticky);
    const grow = lerp(LAYER.parchment, LAYER.mucilage, Math.min(1, 0.25 + s.mucilage * 0.75) * (1 - 0.35 * s.sticky));
    const path = seedPath(side, grow);
    ctx.save();
    ctx.globalAlpha *= clamp(s.mucilage * 1.6, 0, 1);
    const g = ctx.createRadialGradient(side * 40, -20, 40, side * 40, 0, 150);
    g.addColorStop(0, rgba(gel, 0.55));
    g.addColorStop(1, rgba(gel, 0.9));
    ctx.fillStyle = g;
    ctx.fill(path);
    ctx.strokeStyle = rgba(mixRgb(gel, [255, 255, 255], 0.45), 0.8);
    ctx.lineWidth = 1.4;
    ctx.stroke(path);
    ctx.clip(path);
    if (s.ferment > 0.03) {
      // microbes give off gas while they break the gel down
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4 + side;
        const rise = (time * (0.12 + (i % 5) * 0.03) + i * 0.137) % 1;
        const px = side * (SEED.w * 0.5 + Math.cos(a) * (SEED.w * 0.62));
        const py = lerp(SEED.h + 16, -SEED.h - 16, rise);
        ctx.fillStyle = `rgba(255,255,245,${0.55 * s.ferment * Math.sin(rise * Math.PI)})`;
        ctx.beginPath();
        ctx.arc(px + Math.sin(time * 2 + i) * 3, py, 2 + (i % 4), 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /** Parchment as a ring around the cut seed, or a closed shell on the whole one. */
  function drawShell(ctx, side, s, whole) {
    const size = { x: 0, y: 0, w: 220, h: 220 };
    const color = mixRgb(C.shell, C.shellDry, clamp((55 - s.moisture) / 44, 0, 1));
    split(ctx, s.parchment, 'y', 74, size, () => {
      const outer = seedPath(side, LAYER.parchment);
      if (whole) {
        const g = ctx.createRadialGradient(side * 66, -48, 6, side * 44, 0, 150);
        g.addColorStop(0, rgba(mixRgb(color, [255, 255, 255], 0.5)));
        g.addColorStop(0.6, rgba(color));
        g.addColorStop(1, rgba(mixRgb(color, C.shellLine, 0.7)));
        ctx.fillStyle = g;
        ctx.fill(outer);
        ctx.save();
        ctx.clip(outer);
        ctx.strokeStyle = 'rgba(150,115,60,0.22)';
        ctx.lineWidth = 1;
        for (let k = 1; k < 9; k++) {
          ctx.beginPath();
          ctx.ellipse(0, 0, (k / 9) * (SEED.w + 9), SEED.h + 9, 0, side > 0 ? -Math.PI / 2 : Math.PI / 2, side > 0 ? Math.PI / 2 : Math.PI * 1.5);
          ctx.stroke();
        }
        ctx.restore();
      } else {
        const ring = new Path2D();
        ring.addPath(outer);
        ring.addPath(seedPath(side, LAYER.silver + 1.6));
        ctx.fillStyle = rgba(color);
        ctx.fill(ring, 'evenodd');
      }
      ctx.strokeStyle = rgba(C.shellLine, 0.9);
      ctx.lineWidth = 1.3;
      ctx.stroke(outer);
    });
  }

  function drawCutSeed(ctx, side, s) {
    const color = seedRgb(s.moisture, s.tint);
    if (s.silver > 0.02) {
      ctx.save();
      ctx.globalAlpha *= s.silver;
      ctx.fillStyle = '#dfe2d6';
      ctx.fill(seedPath(side, LAYER.silver));
      ctx.restore();
    }
    const body = seedPath(side);
    const g = ctx.createRadialGradient(side * 40, -34, 8, side * 46, 0, 134);
    g.addColorStop(0, rgba(mixRgb(color, [255, 255, 245], 0.42)));
    g.addColorStop(0.7, rgba(mixRgb(color, [255, 255, 245], 0.12)));
    g.addColorStop(1, rgba(mixRgb(color, [50, 62, 40], 0.3)));
    ctx.fillStyle = g;
    ctx.fill(body);
    ctx.save();
    ctx.clip(body);
    const rand = U.rng(side + 40);
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = rand() < 0.5 ? 'rgba(255,255,240,0.16)' : 'rgba(50,66,40,0.13)';
      ctx.beginPath();
      ctx.arc(side * rand() * SEED.w, (rand() * 2 - 1) * SEED.h, 1 + rand() * 2.4, 0, TAU);
      ctx.fill();
    }
    // the seed is a folded sheet: the crease runs in from the flat side and curls
    for (const [w, style] of [[8, rgba(mixRgb(color, [40, 50, 30], 0.45))], [3.4, 'rgba(236,232,206,0.95)']]) {
      ctx.strokeStyle = style;
      ctx.lineWidth = w;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-side * 8, -8);
      ctx.bezierCurveTo(side * 34, -14, side * 58, -46, side * 62, -4);
      ctx.bezierCurveTo(side * 64, 26, side * 42, 32, side * 36, 14);
      ctx.stroke();
    }
    ctx.restore();
    // embryo near the lower tip
    ctx.save();
    ctx.translate(side * 22, 92);
    ctx.rotate(side * -0.45);
    ctx.fillStyle = '#fbf3d6';
    ctx.strokeStyle = 'rgba(120,110,60,0.75)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 14, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(0, 2);
    ctx.stroke();
    ctx.restore();
  }

  /** The uncut seed seen from outside, in its silverskin. */
  function drawWholeSeed(ctx, side, s) {
    const color = seedRgb(s.moisture, s.tint);
    const body = seedPath(side, 1);
    const g = ctx.createRadialGradient(side * 66, -50, 8, side * 46, 0, 140);
    g.addColorStop(0, rgba(mixRgb(color, [255, 255, 245], 0.4)));
    g.addColorStop(0.6, rgba(color));
    g.addColorStop(1, rgba(mixRgb(color, [36, 48, 30], 0.5)));
    ctx.fillStyle = g;
    ctx.fill(body);
    if (s.silver > 0.02) {
      ctx.save();
      ctx.globalAlpha *= s.silver * 0.5;
      ctx.clip(body);
      const rand = U.rng(77);
      for (let i = 0; i < 46; i++) {
        ctx.fillStyle = 'rgba(240,238,222,0.5)';
        ctx.beginPath();
        ctx.ellipse(side * rand() * SEED.w, (rand() * 2 - 1) * SEED.h, 4 + rand() * 13, 2 + rand() * 4, rand() * 3, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  /** A green bean from its flat side, with the crease down the middle. */
  function drawFace(ctx, x, y, w, h, moisture, tint, silver = 0.4, rot = 0) {
    const color = seedRgb(moisture, tint);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    const g = ctx.createRadialGradient(-w * 0.35, -h * 0.4, w * 0.1, 0, 0, h * 1.15);
    g.addColorStop(0, rgba(mixRgb(color, [255, 255, 245], 0.42)));
    g.addColorStop(0.6, rgba(color));
    g.addColorStop(1, rgba(mixRgb(color, [36, 48, 30], 0.55)));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, w, h, 0, 0, TAU);
    ctx.fill();
    ctx.lineCap = 'round';
    for (const [lw, style] of [[w * 0.17, rgba(mixRgb(color, [30, 38, 24], 0.6))], [w * 0.075, `rgba(238,232,204,${0.35 + 0.6 * silver})`]]) {
      ctx.strokeStyle = style;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(w * 0.05, -h * 0.9);
      ctx.bezierCurveTo(-w * 0.2, -h * 0.35, w * 0.24, h * 0.3, -w * 0.04, h * 0.9);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------- the whole picture ---------- */

  function draw(ctx, cx, cy, s, time) {
    ctx.save();
    ctx.translate(cx, cy + 216);
    ctx.scale(1, 0.11);
    const shade = ctx.createRadialGradient(0, 0, 10, 0, 0, 190);
    shade.addColorStop(0, 'rgba(0,0,0,0.6)');
    shade.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = shade;
    ctx.fillRect(-200, -200, 400, 400);
    ctx.restore();

    drawStem(ctx, cx, cy, s);
    split(ctx, s.skin, 'x', 170, { x: cx, y: cy, w: 260, h: 260 }, () => drawFlesh(ctx, cx, cy, s));
    for (const side of [-1, 1]) {
      const { x, y, k } = seedPlace(cx, cy, side, s.apart);
      const whole = side > 0;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(k, k);
      if (whole) ctx.globalAlpha *= 1 - s.face;
      drawGel(ctx, side, s, time);
      if (whole) drawWholeSeed(ctx, side, s);
      else drawCutSeed(ctx, side, s);
      drawShell(ctx, side, s, whole);
      if (whole && s.mucilage > 0.02) {
        // the gel also lies over the shell
        ctx.globalAlpha *= 0.34 * s.mucilage * s.parchment;
        ctx.fillStyle = rgba(mixRgb(C.gel, C.gelDry, s.sticky));
        ctx.fill(seedPath(side, LAYER.parchment));
      }
      ctx.restore();
    }
    if (s.face > 0.01) {
      ctx.save();
      ctx.globalAlpha *= s.face;
      const { x, y } = seedPlace(cx, cy, 1, s.apart);
      drawFace(ctx, x + 62, y, 86, 134, s.moisture, s.tint, s.silver);
      ctx.restore();
    }
    if (s.migrate > 0.02) drawMigration(ctx, cx, cy, s, time);
  }

  /** Dots drifting from the pulp into the seeds: an illustration, not a measurement. */
  function drawMigration(ctx, cx, cy, s, time) {
    for (const side of [-1, 1]) {
      const { x, y, k } = seedPlace(cx, cy, side, s.apart);
      for (let i = 0; i < 22; i++) {
        const a = -1.2 + (i / 21) * 2.4;
        const f = (time * 0.16 + i * 0.29) % 1;
        const q = lerp(1.13, 0.5, f);
        const px = x + side * k * Math.cos(a) * SEED.w * q;
        const py = y + k * Math.sin(a) * SEED.h * q;
        ctx.fillStyle = i % 2 ? `rgba(176,72,111,${s.migrate * Math.sin(f * Math.PI)})` : `rgba(255,170,70,${s.migrate * Math.sin(f * Math.PI)})`;
        ctx.beginPath();
        ctx.arc(px, py, 3.4 - f * 1.4, 0, TAU);
        ctx.fill();
      }
    }
  }

  CM.cherryArt = { draw, drawFace, seedPlace, seedRgb, FRUIT, SEED, LAYER, COLORS: C };
})();
