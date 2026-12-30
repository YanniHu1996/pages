/* The round scene beside the cherry: where the current step happens. Each
   scene paints around (0, 0) inside a circle of radius R. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { lerp, clamp, mixRgb, rgba } = U;
  const TAU = Math.PI * 2;
  const R = 150;

  const small = '600 12px -apple-system, "PingFang SC", sans-serif';

  /* ---------- small things that recur ---------- */

  function cherry(ctx, x, y, r, { ripe = 1, dry = 0 } = {}) {
    const { COLORS: c } = CM.cherryArt;
    const skin = mixRgb(mixRgb(c.unripe, c.ripe, ripe), c.skinDry, dry);
    ctx.fillStyle = rgba(mixRgb(skin, [20, 5, 5], 0.35));
    ctx.beginPath();
    ctx.arc(x + r * 0.1, y + r * 0.12, r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba(skin);
    ctx.beginPath();
    ctx.arc(x, y, r * 0.95, 0, TAU);
    ctx.fill();
    ctx.fillStyle = `rgba(255,230,215,${0.5 * (1 - 0.8 * dry)})`;
    ctx.beginPath();
    ctx.ellipse(x - r * 0.35, y - r * 0.4, r * 0.28, r * 0.16, -0.6, 0, TAU);
    ctx.fill();
  }

  const KINDS = Object.freeze({
    parchment: { fill: [232, 212, 164], edge: [168, 134, 80] },
    slimy: { fill: [246, 220, 160], edge: [214, 170, 96] },
    honey: { fill: [186, 118, 58], edge: [116, 66, 28] },
    green: { fill: [150, 168, 132], edge: [84, 102, 74] },
    wetgreen: { fill: [116, 150, 138], edge: [62, 92, 84] },
  });

  function bean(ctx, x, y, size, rot, kind) {
    const k = KINDS[kind];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(0.8, 1.4, size, size * 0.68, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba(k.fill);
    ctx.beginPath();
    ctx.ellipse(0, 0, size, size * 0.68, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba(k.edge);
    ctx.lineWidth = Math.max(0.8, size * 0.12);
    ctx.beginPath();
    ctx.moveTo(-size * 0.8, 0);
    ctx.quadraticCurveTo(-size * 0.2, size * 0.2, 0, 0);
    ctx.quadraticCurveTo(size * 0.2, -size * 0.2, size * 0.8, 0);
    ctx.stroke();
    ctx.restore();
  }

  /** Cherry or bean, whatever is being handled. */
  function item(ctx, kind, x, y, size, rot, dry = 0) {
    if (kind === 'cherry') cherry(ctx, x, y, size, { dry });
    else bean(ctx, x, y, size, rot, kind);
  }

  function backdrop(ctx, top, bottom) {
    const g = ctx.createLinearGradient(0, -R, 0, R);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    ctx.fillStyle = g;
    ctx.fillRect(-R, -R, R * 2, R * 2);
  }

  function caption(ctx, text, y = 128) {
    ctx.font = small;
    ctx.textAlign = 'center';
    const w = ctx.measureText(text).width + 20;
    ctx.fillStyle = 'rgba(18,12,8,0.72)';
    ctx.beginPath();
    ctx.roundRect(-w / 2, y - 15, w, 22, 11);
    ctx.fill();
    ctx.fillStyle = '#f3e9dc';
    ctx.fillText(text, 0, y);
  }

  function leaf(ctx, x, y, len, rot, tone) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = rgba(mixRgb([44, 92, 44], [92, 142, 62], tone));
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.3, -len * 0.3, len * 0.75, -len * 0.24, len, 0);
    ctx.bezierCurveTo(len * 0.75, len * 0.24, len * 0.3, len * 0.3, 0, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(215,235,170,0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(len * 0.95, 0);
    ctx.stroke();
    ctx.restore();
  }

  /* ---------- scenes ---------- */

  function pick(ctx, t) {
    backdrop(ctx, '#a9c98b', '#38552f');
    const rand = U.rng(5);
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = `rgba(225,240,180,${0.06 + rand() * 0.12})`;
      ctx.beginPath();
      ctx.arc((rand() * 2 - 1) * R, (rand() * 2 - 1) * R, 14 + rand() * 26, 0, TAU);
      ctx.fill();
    }
    const branch = (x) => -52 + x * 0.12 + Math.sin(x * 0.03) * 6;
    [-110, -58, -4, 50, 104].forEach((x, i) => {
      leaf(ctx, x, branch(x), 84, -1 - 0.15 * (i % 2) + Math.sin(t * 0.8 + i) * 0.03, (i % 3) / 3);
      leaf(ctx, x, branch(x), 78, 2.4 + 0.2 * (i % 2) + Math.sin(t * 0.7 + i) * 0.03, ((i + 1) % 3) / 3);
    });
    ctx.strokeStyle = '#6b4a30';
    ctx.lineWidth = 9;
    ctx.beginPath();
    for (let x = -R; x <= R; x += 10) ctx.lineTo(x, branch(x));
    ctx.stroke();
    const cycle = (t * 0.45) % 1;
    [-84, -30, 26, 78].forEach((x, i) => {
      for (let k = 0; k < 6; k++) {
        const px = x + ((k % 3) - 1) * 17 + (k > 2 ? 8 : 0);
        const py = branch(x) + 15 + Math.floor(k / 3) * 17;
        const picked = i === 1 && k === 4;
        if (!picked) cherry(ctx, px, py, 11.5, { ripe: [1, 0.92, 0.15, 1, 1, 0.55][(k + i * 2) % 6] });
        else if (cycle > 0.08) cherry(ctx, px, py + 120 * cycle * cycle, 11.5);
      }
    });
    // basket
    ctx.fillStyle = '#8a5f36';
    ctx.beginPath();
    ctx.moveTo(-92, 76);
    ctx.lineTo(62, 76);
    ctx.lineTo(44, 150);
    ctx.lineTo(-74, 150);
    ctx.fill();
    for (let i = 0; i < 22; i++) cherry(ctx, -80 + (i % 11) * 13, 74 - Math.floor(i / 11) * 9 + Math.sin(i * 3) * 3, 10.5, { ripe: 0.9 + 0.1 * Math.sin(i) });
    ctx.strokeStyle = 'rgba(50,30,14,0.55)';
    ctx.lineWidth = 2;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.moveTo(-88 + k * 4, 92 + k * 14);
      ctx.lineTo(58 - k * 4, 92 + k * 14);
      ctx.stroke();
    }
    caption(ctx, '采摘');
  }

  function pulp(ctx, t) {
    backdrop(ctx, '#3b4650', '#1b2127');
    // hopper
    ctx.fillStyle = '#9aa4ae';
    ctx.beginPath();
    ctx.moveTo(-74, -132);
    ctx.lineTo(48, -132);
    ctx.lineTo(16, -72);
    ctx.lineTo(-36, -72);
    ctx.fill();
    for (let i = 0; i < 14; i++) cherry(ctx, -56 + (i % 7) * 14, -124 + Math.floor(i / 7) * 15 + Math.sin(i * 5) * 3, 9.5);
    // drum with dimples
    ctx.save();
    ctx.translate(-14, -14);
    ctx.fillStyle = '#c98a4e';
    ctx.beginPath();
    ctx.arc(0, 0, 54, 0, TAU);
    ctx.fill();
    ctx.rotate(t * 1.6);
    for (const [n, r] of [[16, 46], [12, 33], [7, 18]]) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        ctx.fillStyle = 'rgba(90,48,18,0.75)';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 3.6, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
    ctx.strokeStyle = '#e4c49a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(-14, -14, 54, 0, TAU);
    ctx.stroke();
    // the plate that squeezes seeds out of the skin
    ctx.strokeStyle = '#dfe4e9';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(-14, -14, 69, -0.9, 0.9);
    ctx.stroke();
    for (let i = 0; i < 7; i++) {
      const f = (t * 0.55 + i / 7) % 1;
      // slippery seeds slide off to the right …
      const bx = lerp(48, 108, f);
      bean(ctx, bx, 18 + 82 * f * f + (i % 2) * 6, 8.5, f * 6 + i, 'slimy');
      // … skins ride the drum round to the left
      const a = lerp(0.9, 2.7, f);
      ctx.fillStyle = `rgba(190,40,44,${1 - 0.3 * f})`;
      ctx.beginPath();
      ctx.ellipse(-14 + Math.cos(a) * 64, -14 + Math.sin(a) * 64 + 36 * f * f, 9, 4, a, 0, TAU);
      ctx.fill();
    }
    for (let i = 0; i < 26; i++) bean(ctx, 48 + (i % 9) * 10, 108 + Math.floor(i / 9) * 9, 7.5, i, 'slimy');
    for (let i = 0; i < 20; i++) {
      ctx.fillStyle = i % 2 ? '#a8242c' : '#7d1620';
      ctx.beginPath();
      ctx.ellipse(-116 + (i % 8) * 11, 96 + Math.floor(i / 8) * 10, 9, 4, i, 0, TAU);
      ctx.fill();
    }
    caption(ctx, '去皮机');
  }

  function tank(ctx, t) {
    backdrop(ctx, '#4b4540', '#1e1a17');
    ctx.fillStyle = '#8f8a82';
    ctx.fillRect(-124, -56, 248, 180);
    ctx.fillStyle = '#6d6962';
    ctx.fillRect(-110, -44, 220, 156);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-110, -44, 220, 156);
    ctx.clip();
    ctx.fillStyle = '#b99a62';
    ctx.fillRect(-110, -26, 220, 140);
    const rand = U.rng(9);
    for (let i = 0; i < 150; i++) {
      bean(ctx, (rand() * 2 - 1) * 112, -14 + rand() * 128, 8.5, rand() * TAU + Math.sin(t * 0.4 + i) * 0.08, 'slimy');
    }
    ctx.fillStyle = 'rgba(214,180,110,0.3)';
    ctx.fillRect(-110, -26, 220, 140);
    for (let i = 0; i < 30; i++) {
      const f = (t * (0.12 + (i % 5) * 0.03) + i * 0.173) % 1;
      ctx.strokeStyle = `rgba(255,250,230,${0.75 * Math.sin(f * Math.PI)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(-104 + ((i * 47) % 208) + Math.sin(t * 2 + i) * 3, lerp(104, -24, f), 2 + (i % 4), 0, TAU);
      ctx.stroke();
    }
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = 'rgba(255,246,224,0.6)';
      ctx.beginPath();
      ctx.arc(-108 + i * 8.6, -27 + Math.sin(i * 2.3 + t) * 2, 4 + (i % 3), 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    caption(ctx, '发酵池');
  }

  function wash(ctx, t) {
    backdrop(ctx, '#7f9aa3', '#2d3c40');
    ctx.fillStyle = '#a5a097';
    ctx.fillRect(-R, -8, R * 2, 16);
    ctx.fillRect(-R, 84, R * 2, 80);
    const g = ctx.createLinearGradient(0, 6, 0, 84);
    g.addColorStop(0, 'rgba(150,212,235,0.95)');
    g.addColorStop(1, 'rgba(46,120,160,0.95)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-R, 84);
    for (let x = -R; x <= R; x += 6) ctx.lineTo(x, 12 + Math.sin(x * 0.05 - t * 4) * 3 + Math.sin(x * 0.13 - t * 6));
    ctx.lineTo(R, 84);
    ctx.fill();
    for (let i = 0; i < 42; i++) {
      const lane = (i % 7) / 7;
      const x = ((i * 61 + t * (34 + 26 * (1 - lane))) % 330) - 165;
      bean(ctx, x, 74 - lane * 40 + Math.sin(t * 3 + i) * 2, 8, t * 1.4 + i, 'parchment');
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 9; i++) {
      const x = ((i * 53 + t * 90) % 340) - 170;
      ctx.beginPath();
      ctx.moveTo(x, 22 + (i % 4) * 13);
      ctx.lineTo(x + 26, 22 + (i % 4) * 13);
      ctx.stroke();
    }
    // paddle that stirs the beans against the flow
    ctx.save();
    ctx.translate(-20 + Math.sin(t * 1.3) * 34, 0);
    ctx.rotate(-0.35);
    ctx.fillStyle = '#9b6b3f';
    ctx.fillRect(-4, -140, 8, 170);
    ctx.fillRect(-20, 26, 40, 30);
    ctx.restore();
    caption(ctx, '洗豆渠');
  }

  function bed(ctx, t, { kind = 'parchment', dry = 0 } = {}) {
    const day = (t * 0.09) % 1;
    const light = clamp(Math.sin(day * Math.PI) * 1.5, 0.25, 1);
    backdrop(ctx, rgba(mixRgb([44, 52, 84], [142, 190, 226], light)), rgba(mixRgb([60, 44, 44], [240, 214, 160], light)));
    const sx = lerp(-150, 150, day);
    const sy = -52 - 66 * Math.sin(day * Math.PI);
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 60);
    glow.addColorStop(0, 'rgba(255,244,200,0.95)');
    glow.addColorStop(0.3, 'rgba(255,220,130,0.5)');
    glow.addColorStop(1, 'rgba(255,220,130,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-R, -R, R * 2, R * 1.4);
    ctx.fillStyle = rgba(mixRgb([26, 38, 34], [96, 130, 84], light));
    ctx.beginPath();
    ctx.moveTo(-R, 6);
    for (let x = -R; x <= R; x += 10) ctx.lineTo(x, -20 - 18 * Math.sin(x * 0.022 + 1) - 8 * Math.sin(x * 0.06));
    ctx.lineTo(R, 60);
    ctx.lineTo(-R, 60);
    ctx.fill();
    ctx.fillStyle = rgba(mixRgb([46, 34, 24], [170, 126, 78], light));
    ctx.fillRect(-R, 26, R * 2, 130);
    // table in perspective
    ctx.fillStyle = '#5b3c22';
    for (const x of [-96, 96]) ctx.fillRect(x - 4, 60, 8, 70);
    ctx.fillStyle = '#8a6238';
    ctx.beginPath();
    ctx.moveTo(-88, 6);
    ctx.lineTo(88, 6);
    ctx.lineTo(140, 92);
    ctx.lineTo(-140, 92);
    ctx.fill();
    ctx.fillStyle = '#d7cbb0';
    ctx.beginPath();
    ctx.moveTo(-82, 10);
    ctx.lineTo(82, 10);
    ctx.lineTo(130, 86);
    ctx.lineTo(-130, 86);
    ctx.fill();
    const rand = U.rng(14);
    for (let row = 0; row < 8; row++) {
      const f = row / 7;
      const half = lerp(76, 118, f);
      const size = lerp(4.6, 8.4, f) * (kind === 'cherry' ? 1.02 - 0.22 * dry : 1);
      const n = 16;
      for (let i = 0; i < n; i++) {
        const x = lerp(-half, half, i / (n - 1)) + (rand() - 0.5) * 7;
        item(ctx, kind, x, lerp(15, 80, f) + (rand() - 0.5) * 6, size, rand() * TAU, dry);
      }
    }
    // rake turning the layer
    const rx = Math.sin(t * 0.9) * 70;
    ctx.strokeStyle = '#6b4526';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(rx, 48);
    ctx.lineTo(rx + 74, 150);
    ctx.stroke();
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(rx - 26, 52);
    ctx.lineTo(rx + 26, 44);
    ctx.stroke();
    ctx.fillStyle = `rgba(16,18,42,${0.42 * (1 - light)})`;
    ctx.fillRect(-R, -R, R * 2, R * 2);
    caption(ctx, '晒架');
  }

  function hull(ctx, t, { kind = 'parchment', out = 'green' } = {}) {
    backdrop(ctx, '#454a4f', '#1d2023');
    ctx.fillStyle = '#9aa4ae';
    ctx.beginPath();
    ctx.moveTo(-126, -98);
    ctx.lineTo(-42, -98);
    ctx.lineTo(-62, -40);
    ctx.lineTo(-104, -40);
    ctx.fill();
    for (let i = 0; i < 12; i++) item(ctx, kind, -112 + (i % 6) * 12, -98 + Math.floor(i / 6) * 12, 7.6, i, 1);
    ctx.fillStyle = '#c3cad1';
    ctx.beginPath();
    ctx.roundRect(-116, -40, 212, 62, 12);
    ctx.fill();
    ctx.fillStyle = '#23282d';
    ctx.beginPath();
    ctx.roundRect(-106, -31, 192, 44, 8);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-106, -31, 192, 44, 8);
    ctx.clip();
    for (let i = 0; i < 16; i++) {
      const f = (t * 0.22 + i / 16) % 1;
      item(ctx, f < 0.55 ? kind : out, -106 + f * 194, -9 + Math.sin(f * 30 + i) * 13, 7.4, f * 16 + i, 1);
    }
    // the screw rubs the beans against each other and the wall
    for (let i = -1; i < 9; i++) {
      const x = -106 + ((i * 24 + t * 30) % 216);
      ctx.strokeStyle = 'rgba(226,232,238,0.75)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x, -31);
      ctx.quadraticCurveTo(x + 16, -9, x + 4, 13);
      ctx.stroke();
    }
    ctx.restore();
    for (let i = 0; i < 24; i++) {
      const f = (t * 0.4 + i * 0.0417) % 1;
      const shade = kind === 'cherry' ? [96, 48, 40] : [236, 220, 180];
      ctx.fillStyle = rgba(shade, 0.9 * (1 - f));
      ctx.save();
      ctx.translate(38 + f * 74 + Math.sin(i * 3 + t * 2) * 8, -44 - f * 78 + Math.sin(i) * 12);
      ctx.rotate(i + t * 3);
      ctx.fillRect(-5, -1.6, 10, 3.2);
      ctx.restore();
    }
    for (let i = 0; i < 5; i++) {
      const f = (t * 0.9 + i / 5) % 1;
      bean(ctx, 92 + f * 5, 14 + f * f * 72, 7.6, f * 5 + i, out);
    }
    for (let i = 0; i < 34; i++) {
      const row = Math.floor(i / 9);
      bean(ctx, 50 + (i % 9) * 11 - row * 3, 98 - row * 8 + Math.sin(i * 7) * 2, 7.6, i * 1.7, out);
    }
    caption(ctx, kind === 'cherry' ? '一次脱掉干果壳' : '脱壳机');
  }

  function bag(ctx, t, { out = 'green' } = {}) {
    backdrop(ctx, '#5a4634', '#241a12');
    ctx.fillStyle = '#b8935e';
    ctx.beginPath();
    ctx.moveTo(-96, -26);
    ctx.bezierCurveTo(-122, 50, -112, 130, -96, 156);
    ctx.lineTo(96, 156);
    ctx.bezierCurveTo(112, 130, 122, 50, 96, -26);
    ctx.fill();
    ctx.strokeStyle = 'rgba(88,60,28,0.3)';
    ctx.lineWidth = 1.2;
    for (let i = -11; i <= 11; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 9, -20);
      ctx.quadraticCurveTo(i * 11, 70, i * 9.4, 156);
      ctx.stroke();
    }
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      ctx.moveTo(-114, -8 + i * 14);
      ctx.lineTo(114, -8 + i * 14);
      ctx.stroke();
    }
    ctx.fillStyle = '#9c7845';
    ctx.beginPath();
    ctx.ellipse(0, -26, 100, 26, 0, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, -30, 90, 44, 0, 0, TAU);
    ctx.clip();
    const rand = U.rng(6);
    for (let i = 0; i < 150; i++) {
      const a = rand() * TAU;
      const q = Math.sqrt(rand());
      bean(ctx, Math.cos(a) * q * 90, -34 + Math.sin(a) * q * 28 - 12 * (1 - q), 9, rand() * TAU, out);
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(60,36,14,0.8)';
    ctx.font = '700 22px -apple-system, "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('生豆', 0, 62);
    ctx.font = small;
    ctx.fillText('含水约 11%', 0, 84);
    caption(ctx, '装袋');
  }

  CM.cherryScenes = { R, SCENES: { pick, pulp, tank, wash, bed, hull, bag } };
})();
