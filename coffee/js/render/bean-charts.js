/* Charts of the bean page: the mountain, the coffee belt and what is inside
   a green bean. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const { surface, label, line, dot, C } = CM.charts;
  const { clamp, lerp, mixRgb, rgba, rng } = CM.util;

  const MONO = '11px "SF Mono", Menlo, monospace';
  const SMALL = '600 12px -apple-system, "PingFang SC", sans-serif';
  const TAU = Math.PI * 2;

  /* ---------- mountain ---------- */

  const ALT = Object.freeze([200, 2500]);
  const PROCESS_COLORS = Object.freeze({ washed: '#5fb3ff', honey: '#f0b44c', natural: '#d8587f', wethulled: '#7fb59a' });

  const ridge = (f) => Math.pow(f, 0.86) + 0.035 * Math.sin(f * 15) + 0.018 * Math.sin(f * 37 + 1);

  function tree(ctx, x, y, s, tone) {
    ctx.fillStyle = '#4a321e';
    ctx.fillRect(x - s * 0.06, y - s * 0.4, s * 0.12, s * 0.4);
    ctx.fillStyle = rgba(mixRgb([40, 82, 44], [104, 142, 70], tone));
    for (const [dx, dy, r] of [[0, -0.78, 0.36], [-0.26, -0.54, 0.3], [0.26, -0.54, 0.3]]) {
      ctx.beginPath();
      ctx.arc(x + dx * s, y + dy * s, r * s, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#d63a2e';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(x + Math.cos(i * 2.2) * s * 0.34, y - s * 0.6 + Math.sin(i * 2.9) * s * 0.26, Math.max(1, s * 0.055), 0, TAU);
      ctx.fill();
    }
  }

  /** Mountain side with a farm at `altitude`; the origins hang at their heights. */
  function mountain(canvas, altitude) {
    const { ctx, W, H } = surface(canvas);
    const top = 26;
    const base = H - 20;
    const Y = (alt) => base - ((alt - ALT[0]) / (ALT[1] - ALT[0])) * (base - top);
    const left = 62;
    const right = W - 8;
    const peakX = left + (right - left) * 0.8;
    const X = (alt) => {
      // invert the ridge: how far along the slope this height is reached
      const want = (alt - ALT[0]) / (ALT[1] - ALT[0]);
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 22; i++) {
        const mid = (lo + hi) / 2;
        if (ridge(mid) < want) lo = mid;
        else hi = mid;
      }
      return left + (peakX - left) * ((lo + hi) / 2);
    };
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#22344f');
    sky.addColorStop(0.55, '#5f6f78');
    sky.addColorStop(1, '#c98a55');
    ctx.fillStyle = sky;
    ctx.beginPath();
    ctx.roundRect(0, 0, W, H, 12);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(40,46,54,0.55)';
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W + 8; x += 8) ctx.lineTo(x, lerp(H * 0.55, H * 0.3, x / W) + Math.sin(x * 0.02) * 16 + Math.sin(x * 0.053) * 7);
    ctx.lineTo(W, H);
    ctx.fill();
    // slope
    const g = ctx.createLinearGradient(0, top, 0, base);
    g.addColorStop(0, '#5a6a5c');
    g.addColorStop(0.45, '#3f5c3a');
    g.addColorStop(1, '#5b5a2e');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(left, H);
    for (let i = 0; i <= 60; i++) ctx.lineTo(left + (peakX - left) * (i / 60), Y(ALT[0] + ridge(i / 60) * (ALT[1] - ALT[0])));
    for (let i = 0; i <= 20; i++) ctx.lineTo(peakX + (W - peakX + 20) * (i / 20), Y(ALT[1]) + (i / 20) * (base - top) * 0.42 + Math.sin(i) * 5);
    ctx.lineTo(W + 20, H);
    ctx.fill();
    const rand = rng(4);
    for (let i = 0; i < 46; i++) {
      const alt = lerp(420, 2150, rand());
      const x = X(alt) + 14 + rand() * 90;
      tree(ctx, x, Y(alt) + 18 + rand() * 50, 12 + rand() * 8, rand());
    }
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = 'rgba(235,240,245,0.13)';
      ctx.beginPath();
      ctx.ellipse(W * (0.2 + i * 0.17), Y(2050) + Math.sin(i * 3) * 18, 70, 9, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    // height scale
    for (const alt of [500, 1000, 1500, 2000]) {
      line(ctx, [[left - 8, Y(alt)], [W, Y(alt)]], 'rgba(255,240,220,0.13)', 1, [2, 5]);
      label(ctx, `${alt} m`, left - 12, Y(alt) + 4, 'rgba(255,240,220,0.75)', 'right', MONO);
    }
    const x = X(altitude);
    const y = Y(altitude);
    line(ctx, [[left - 8, y], [x, y]], C.gold, 1.5, [5, 4]);
    tree(ctx, x, y + 6, 46, 0.6);
    dot(ctx, x, y + 6, 4, '#fff3e2', 12);
    const { temp } = CM.bean.climate(altitude);
    const text = `${altitude} m · 年均约 ${temp.toFixed(0)}°C`;
    ctx.font = SMALL;
    const w = ctx.measureText(text).width + 22;
    const bx = clamp(x - w / 2, 6, W - w - 6);
    const by = Math.max(6, y - 74);
    ctx.fillStyle = 'rgba(18,12,8,0.86)';
    ctx.beginPath();
    ctx.roundRect(bx, by, w, 24, 12);
    ctx.fill();
    label(ctx, text, bx + w / 2, by + 16, '#fff3e2', 'center', SMALL);
  }

  /* ---------- coffee belt ---------- */

  const LON = Object.freeze({ yirgacheffe: 38.2, guji: 39.3, nyeri: 37, boquete: -82.4, huila: -75.6, tarrazu: -84, cerrado: -47, baoshan: 99.2, mandheling: 98.9, daklak: 108.1 });
  /* Label offsets in px, so that neighbours do not collide. */
  const NUDGE = Object.freeze({ yirgacheffe: [-10, -9, 'right'], guji: [10, 2, 'left'], nyeri: [8, 16, 'left'], boquete: [10, 13, 'left'], tarrazu: [-8, -9, 'right'], huila: [10, 8, 'left'], baoshan: [0, -11, 'center'], mandheling: [-9, 15, 'right'], daklak: [10, 4, 'left'], cerrado: [10, 5, 'left'] });
  const MAP = Object.freeze({ lon: [-122, 158], lat: [-38, 42] });

  /* Very rough outlines, [longitude, latitude]. */
  const LAND = Object.freeze([
    [[-122, 42], [-124, 38], [-117, 32], [-110, 23], [-105, 20], [-95, 16], [-87, 13], [-83, 8.5], [-77.5, 8], [-81, 9.4], [-83.5, 11], [-83.5, 15], [-88, 16], [-87.5, 21.4], [-90.5, 21], [-94.5, 18.3], [-97.5, 22], [-97, 28], [-90, 29.5], [-84, 30], [-81.5, 25.2], [-80, 27], [-81, 31.5], [-75.5, 36], [-71, 42]],
    [[-77.5, 8], [-72, 12], [-62, 10.6], [-52, 5], [-50, 0], [-40, -3], [-35, -6], [-38, -13], [-40, -21], [-48, -26], [-53, -33.5], [-57, -38], [-73, -38], [-71, -30], [-70, -18.5], [-76, -14], [-81, -5], [-80, 1]],
    [[-17, 15], [-16, 21], [-9.5, 30], [-6, 35.5], [10, 37], [20, 32], [32, 31], [35, 28], [37.5, 20], [43, 12], [51, 11.8], [47, 4], [40, -3], [39.5, -9], [40.5, -15], [35, -21], [32.5, -28], [26, -34], [18.5, -34], [13, -20], [12, -6], [9, 1], [9, 4.4], [-7.5, 4.6], [-13, 8.5]],
    [[43.5, -12.5], [50, -15.5], [47, -25], [44, -24]],
    [[35, 28], [36, 34], [36, 37], [27, 37], [26, 40], [28, 42], [122, 42], [122, 39], [119, 35], [122, 31], [120, 26], [113, 22], [108, 21.6], [106, 18.5], [109.3, 13], [107, 10.4], [105, 9], [102.5, 12], [100, 13.4], [99.5, 10], [103, 4.5], [103.8, 1.4], [100.5, 5], [98.3, 9], [98, 15.5], [94.5, 16], [91, 22.5], [86.5, 20.2], [80.3, 15], [79.8, 10.4], [77.5, 8.1], [73, 17], [72.6, 21.2], [67, 25], [57, 26], [50, 30], [51.5, 25], [56, 26], [59.5, 22.5], [52, 16], [43.5, 12.8], [39, 21]],
    [[95.3, 5.6], [104, -2.5], [105.8, -5.8], [101, -3]],
    [[105.2, -6.6], [114.5, -7.6], [114.4, -8.6], [106.5, -7.4]],
    [[109, 1.5], [117, 6.8], [119, 1], [116, -3.8], [110.3, -2.9]],
    [[119, -5.5], [120.5, 1], [125, 1.5], [121, -1], [122.5, -5]],
    [[131, -1], [141, -2.7], [150.5, -10.3], [138, -8.2]],
    [[120.5, 18.4], [122.2, 18.4], [124, 12.8], [126, 7], [122, 7.2], [120.3, 14.5]],
    [[114, -22], [122, -17.8], [130, -11.8], [136.8, -12], [141, -17.4], [142.4, -10.9], [146, -19], [153, -26], [150, -37], [140, -38], [131, -31.6], [116, -34.8]],
    [[80, 9.4], [81.8, 7], [80.5, 6]],
    [[130.5, 31.4], [135.5, 33.6], [140.8, 35.6], [141.4, 41.3], [136.5, 37], [131, 34.2]],
  ]);

  function mapFrame(W, H) {
    const pad = 8;
    return {
      X: (lon) => pad + ((lon - MAP.lon[0]) / (MAP.lon[1] - MAP.lon[0])) * (W - pad * 2),
      Y: (lat) => pad + ((MAP.lat[1] - lat) / (MAP.lat[1] - MAP.lat[0])) * (H - pad * 2),
    };
  }

  /** World between ±40°, the coffee belt, and one dot per origin. */
  function belt(canvas, activeId) {
    const { ctx, W, H } = surface(canvas);
    const { X, Y } = mapFrame(W, H);
    ctx.fillStyle = 'rgba(95,179,255,0.06)';
    ctx.beginPath();
    ctx.roundRect(0, 0, W, H, 12);
    ctx.fill();
    ctx.save();
    ctx.clip();
    const band = ctx.createLinearGradient(0, Y(25), 0, Y(-25));
    band.addColorStop(0, 'rgba(227,154,91,0.05)');
    band.addColorStop(0.5, 'rgba(227,154,91,0.24)');
    band.addColorStop(1, 'rgba(227,154,91,0.05)');
    ctx.fillStyle = band;
    ctx.fillRect(0, Y(25), W, Y(-25) - Y(25));
    ctx.fillStyle = 'rgba(243,233,220,0.17)';
    ctx.strokeStyle = 'rgba(243,233,220,0.24)';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 1;
    for (const shape of LAND) {
      ctx.beginPath();
      for (const [lon, lat] of shape) ctx.lineTo(X(lon), Y(lat));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    for (const [lat, name] of [[23.4, '北回归线'], [0, '赤道'], [-23.4, '南回归线']]) {
      line(ctx, [[0, Y(lat)], [W, Y(lat)]], lat ? 'rgba(244,194,126,0.35)' : 'rgba(244,194,126,0.6)', 1, [4, 5]);
      label(ctx, name, 8, Y(lat) - 5, 'rgba(244,194,126,0.8)', 'left', MONO);
    }
    const narrow = W < 560;
    for (const o of CM.bean.ORIGINS) {
      const x = X(LON[o.id]);
      const y = Y(o.lat);
      const on = o.id === activeId;
      const color = PROCESS_COLORS[o.process];
      dot(ctx, x, y, on ? 7.5 : 4.5, on ? '#fff3e2' : color, on ? 16 : 0);
      if (on) dot(ctx, x, y, 5, color);
      if (narrow && !on) continue;
      const [dx, dy, align] = NUDGE[o.id];
      label(ctx, o.name.replace(/日晒|蜜处理/, ''), x + dx, y + dy, on ? '#fff3e2' : 'rgba(243,233,220,0.72)', align, on ? `700 13px -apple-system, "PingFang SC", sans-serif` : '11.5px -apple-system, "PingFang SC", sans-serif');
    }
  }

  /** The origin nearest to a point in CSS pixels, if it is close enough. */
  function originAt(canvas, px, py) {
    const { X, Y } = mapFrame(canvas.clientWidth, canvas.clientHeight);
    const near = CM.bean.ORIGINS
      .map((o) => ({ id: o.id, miss: Math.hypot(X(LON[o.id]) - px, Y(o.lat) - py) }))
      .sort((a, b) => a.miss - b.miss)[0];
    return near.miss < 26 ? near.id : null;
  }

  /* ---------- composition ---------- */

  const PARTS = Object.freeze([
    { id: 'polysaccharide', name: '多糖（细胞壁）', color: '#8a7a68' },
    { id: 'lipid', name: '脂肪', color: '#e9c46a' },
    { id: 'protein', name: '蛋白质', color: '#c98b5a' },
    { id: 'sucrose', name: '蔗糖', color: '#f4a261' },
    { id: 'cga', name: '绿原酸', color: '#7fb59a' },
    { id: 'acid', name: '有机酸', color: '#ffe08a' },
    { id: 'caffeine', name: '咖啡因', color: '#5fb3ff' },
    { id: 'other', name: '其他（矿物质等）', color: '#5a4c40' },
  ]);

  /** Two stacked bars: what 100 g of dry green beans consist of. */
  function composition(canvas) {
    const { ctx, W, H } = surface(canvas);
    const x0 = 78;
    const w = W - x0 - 10;
    const bar = Math.min(58, (H - 60) / 2);
    [['arabica', '阿拉比卡'], ['robusta', '罗布斯塔']].forEach(([id, name], row) => {
      const y = 12 + row * (bar + 30);
      label(ctx, name, x0 - 12, y + bar / 2 + 4, C.text, 'right', SMALL);
      let x = x0;
      for (const p of PARTS) {
        const v = CM.bean.COMPOSITION[id][p.id];
        const seg = (v / 100) * w;
        ctx.fillStyle = p.color;
        ctx.fillRect(x, y, Math.max(1, seg - 1.5), bar);
        if (seg > 26) label(ctx, v % 1 ? v.toFixed(1) : String(v), x + seg / 2, y + bar / 2 + 4, '#1a0f08', 'center', `700 ${MONO}`);
        else if (p.id === 'caffeine') label(ctx, `咖啡因 ${v.toFixed(1)}`, Math.min(x + seg / 2, W - 38), y + bar + 14, p.color, 'center', MONO);
        x += seg;
      }
    });
    label(ctx, '占干重的 %', x0 + w, H - 6, C.faint, 'right', MONO);
  }

  /* ---------- a handful of green beans ---------- */

  const TINTS = Object.freeze({ washed: [-0.12, 0.3], honey: [0.35, 0.45], natural: [0.65, 0.75], wethulled: [-1, 0.15] });

  /** Green beans as this process leaves them. */
  function handful(canvas, process) {
    const { ctx, W, H } = surface(canvas);
    const [tint, silver] = TINTS[process];
    const rand = rng(23);
    const size = 19;
    const n = Math.round(W / (size * 1.15));
    const rows = 5;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(0, 0, W, H, 12);
    ctx.clip();
    ctx.fillStyle = '#1b130d';
    ctx.fillRect(0, 0, W, H);
    for (let row = 0; row < rows; row++) {
      for (let i = 0; i <= n; i++) {
        const x = ((i + (row % 2) * 0.5 + (rand() - 0.5) * 0.6) / n) * W;
        const y = (row / (rows - 1)) * H + (rand() - 0.5) * 12;
        CM.cherryArt.drawFace(ctx, x, y, size * 0.62, size * (0.88 + rand() * 0.2), 11, tint + (rand() - 0.5) * 0.3, silver, rand() * Math.PI);
      }
    }
    ctx.restore();
  }

  CM.beanCharts = { mountain, belt, originAt, composition, handful, PARTS, PROCESS_COLORS };
})();
