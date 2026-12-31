/* SVG artwork of the brewers: everything that holds still, plus the kettle,
   which is moved as one group. Water, coffee and grounds are on the canvas. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const { svg } = CM.util;

  const rect = (x, y, w, h, attrs = {}) => svg('rect', { x, y, width: w, height: h, ...attrs });
  const path = (d, attrs = {}) => svg('path', { d, fill: 'none', ...attrs });
  const text = (x, y, str, cls = 'part-tag') => svg('text', { x, y, class: cls, 'text-anchor': 'middle', text: str });

  function extraDefs(u) {
    const stops = (list) => list.map(([o, c, a = 1]) => svg('stop', { offset: o, 'stop-color': c, 'stop-opacity': a }));
    return svg('defs', {}, [
      svg('linearGradient', { id: `${u}-ceramic`, x1: 0, y1: 0, x2: 1, y2: 0 }, stops([[0, '#d8cfc2'], [0.35, '#fffaf1'], [0.7, '#e2d8c9'], [1, '#b9ad9b']])),
      svg('linearGradient', { id: `${u}-fridge`, x1: 0, y1: 0, x2: 0, y2: 1 }, stops([[0, '#dfeaf2'], [0.5, '#b9cad6'], [1, '#93a7b5']])),
      svg('pattern', { id: `${u}-clay`, width: 7, height: 7, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, [
        rect(0, 0, 7, 7, { fill: '#e7ddcf' }),
        svg('line', { x1: 0, y1: 0, x2: 0, y2: 7, stroke: '#a3937e', 'stroke-width': 2.2 }),
      ]),
      svg('pattern', { id: `${u}-mesh`, width: 5, height: 5, patternUnits: 'userSpaceOnUse' }, [
        rect(0, 0, 5, 5, { fill: '#6d757d' }),
        svg('circle', { cx: 2.5, cy: 2.5, r: 1.25, fill: '#1b120d' }),
      ]),
    ]);
  }

  const shadow = (u, cx, y, rx) => svg('ellipse', { cx, cy: y, rx, ry: 14, fill: `url(#${u}-shadow)` });

  function panels(L, u) {
    const leader = (from, c) => path(`M${from[0]} ${from[1]} C${from[0] + 100} ${from[1]} ${c.cx - c.r - 100} ${c.cy} ${c.cx - c.r - 6} ${c.cy}`, {
      stroke: '#e39a5b', 'stroke-opacity': 0.4, 'stroke-width': 1.4, 'stroke-dasharray': '3 6', 'stroke-linecap': 'round',
    });
    const frame = (c) => svg('circle', { cx: c.cx, cy: c.cy, r: c.r + 5, fill: '#0d0806', stroke: `url(#${u}-chromeV)`, 'stroke-width': 4 });
    return svg('g', {}, [leader(L.leaders.grains, L.grains), leader(L.leaders.side, L.side), frame(L.grains), frame(L.side)]);
  }

  function captions(L) {
    const side = L.method === 'pourover' ? '俯视 · 从上往下看' : '时间与浓度';
    return svg('g', {}, [
      text(L.grains.cx, L.grains.cy - L.grains.r - 13, '放大 · 水从粉里带走味道'),
      text(L.side.cx, L.side.cy - L.side.r - 13, side),
    ]);
  }

  /* ---------- pour-over ---------- */

  /** Kettle drawn with the tip of its spout at the origin. */
  function kettle(u) {
    return svg('g', { class: 'kettle' }, [
      path('M-128 70 C-98 66 -112 -42 -66 -48 C-34 -52 -10 -36 0 0', { stroke: '#3f454b', 'stroke-width': 13, 'stroke-linecap': 'round' }),
      path('M-128 70 C-98 66 -112 -42 -66 -48 C-34 -52 -10 -36 0 0', { stroke: `url(#${u}-chromeV)`, 'stroke-width': 9.5, 'stroke-linecap': 'round' }),
      path('M-242 -18 C-276 -10 -276 62 -238 66', { stroke: '#2a1a10', 'stroke-width': 13, 'stroke-linecap': 'round' }),
      path('M-242 -18 C-276 -10 -276 62 -238 66', { stroke: `url(#${u}-wood)`, 'stroke-width': 8, 'stroke-linecap': 'round' }),
      path('M-232 -22 L-140 -22 L-122 84 Q-120 94 -132 94 L-240 94 Q-252 94 -250 84 Z', { fill: `url(#${u}-steel)`, stroke: '#4b5158', 'stroke-width': 1 }),
      rect(-236, -32, 100, 12, { rx: 5, fill: `url(#${u}-steelV)`, stroke: '#4b5158', 'stroke-width': 0.8 }),
      svg('circle', { cx: -186, cy: -38, r: 7, fill: '#22262a', stroke: '#777f88' }),
    ]);
  }

  function pourover(L, u) {
    const { cx, cone: c, server: s, scale: k } = L;
    const half = (y) => (c.apex - y) * c.slope;
    const wall = (side) => {
      const w = 13;
      return svg('g', {}, [
        path(`M${cx + side * (half(c.top) + 7)} ${c.top - 4} L${cx + side * (half(c.top) + 7 + w)} ${c.top - 4} L${cx + side * (24 + w)} ${c.apex + 4} L${cx + side * 24} ${c.apex + 4} L${cx + side * 13} ${c.apex - 12} Z`,
          { fill: `url(#${u}-clay)`, stroke: '#fffaf1', 'stroke-width': 1.2 }),
        // ribs keep the paper off the wall so that air can escape
        ...[0.18, 0.36, 0.54, 0.72, 0.88].map((f) => {
          const y = c.top + (c.apex - c.top) * f;
          return svg('circle', { cx: cx + side * (half(y) + 5.5), cy: y, r: 3, fill: '#fffaf1', stroke: '#a3937e', 'stroke-width': 0.8 });
        }),
      ]);
    };
    const jug = `M${cx - 50} ${s.y0} L${cx - 54} ${s.y0 + 16} Q${cx - s.half} ${s.y0 + 44} ${cx - s.half} ${s.y0 + 78} L${cx - s.half} ${s.y1 - 14} Q${cx - s.half} ${s.y1} ${cx - s.half + 14} ${s.y1} L${cx + s.half - 14} ${s.y1} Q${cx + s.half} ${s.y1} ${cx + s.half} ${s.y1 - 14} L${cx + s.half} ${s.y0 + 78} Q${cx + s.half} ${s.y0 + 44} ${cx + 54} ${s.y0 + 16} L${cx + 50} ${s.y0} Z`;
    const back = [
      shadow(u, cx, 598, 190), panels(L, u),
      // back half of the dripper, seen through the cut
      path(`M${cx - half(c.top) - 7} ${c.top - 4} L${cx + half(c.top) + 7} ${c.top - 4} L${cx + 16} ${c.apex} L${cx - 16} ${c.apex} Z`, { fill: '#8b7d6b', 'fill-opacity': 0.55 }),
      ...[-0.7, -0.35, 0, 0.35, 0.7].map((f) => path(`M${cx + half(c.top) * f} ${c.top} Q${cx + half(c.top) * f * 0.7 + 14} ${(c.top + c.apex) / 2} ${cx + 8 * f} ${c.apex - 6}`, { stroke: '#cbbfae', 'stroke-opacity': 0.5, 'stroke-width': 2.4 })),
      wall(-1), wall(1),
      path(`M${cx + 128} ${c.top + 34} C${cx + 186} ${c.top + 20} ${cx + 184} ${c.top + 122} ${cx + 82} ${c.top + 118}`, { stroke: '#8f8270', 'stroke-width': 13 }),
      path(`M${cx + 128} ${c.top + 34} C${cx + 186} ${c.top + 20} ${cx + 184} ${c.top + 122} ${cx + 82} ${c.top + 118}`, { stroke: `url(#${u}-ceramic)`, 'stroke-width': 9 }),
      rect(cx - 82, c.apex + 4, 58, 11, { rx: 4, fill: `url(#${u}-ceramic)` }),
      rect(cx + 24, c.apex + 4, 58, 11, { rx: 4, fill: `url(#${u}-ceramic)` }),
      path(jug, { fill: '#cfe8ff', 'fill-opacity': 0.05, stroke: '#cfe8ff', 'stroke-opacity': 0.5, 'stroke-width': 2.5 }),
      path(`M${cx + s.half - 2} ${s.y0 + 74} C${cx + s.half + 44} ${s.y0 + 70} ${cx + s.half + 44} ${s.y1 - 22} ${cx + s.half - 2} ${s.y1 - 26}`, { stroke: '#cfe8ff', 'stroke-opacity': 0.4, 'stroke-width': 6 }),
      // scale
      rect(cx - k.half, k.y, k.half * 2, 26, { rx: 7, fill: '#24282c', stroke: '#5b6269' }),
      rect(cx - k.half, k.y - 3, k.half * 2, 6, { rx: 3, fill: '#8d949b' }),
      rect(cx - 74, k.y + 6, 148, 16, { rx: 3, fill: '#0d1512' }),
    ];
    const weight = svg('text', { x: cx - 38, y: k.y + 18.5, class: 'lcd lcd-s', 'text-anchor': 'middle', text: '0 g' });
    const timer = svg('text', { x: cx + 38, y: k.y + 18.5, class: 'lcd lcd-s', 'text-anchor': 'middle', text: '0:00' });
    const pot = kettle(u);
    const front = [path(jug, { fill: `url(#${u}-glass)`, 'fill-opacity': 0.6, 'pointer-events': 'none' }), weight, timer, pot];
    return { back, front, handles: { weight, timer, kettle: pot } };
  }

  /* ---------- immersion ---------- */

  function frenchpress(L, u) {
    const { cx, pot: p } = L;
    const back = [
      shadow(u, cx, 598, 170), panels(L, u),
      // handle and frame
      path(`M${cx + p.half + 4} ${p.y0 + 46} L${cx + p.half + 52} ${p.y0 + 46} Q${cx + p.half + 66} ${p.y0 + 46} ${cx + p.half + 66} ${p.y0 + 62} L${cx + p.half + 60} ${p.y1 - 90} Q${cx + p.half + 58} ${p.y1 - 74} ${cx + p.half + 4} ${p.y1 - 74}`, { stroke: '#0b0705', 'stroke-width': 19 }),
      path(`M${cx + p.half + 4} ${p.y0 + 46} L${cx + p.half + 52} ${p.y0 + 46} Q${cx + p.half + 66} ${p.y0 + 46} ${cx + p.half + 66} ${p.y0 + 62} L${cx + p.half + 60} ${p.y1 - 90} Q${cx + p.half + 58} ${p.y1 - 74} ${cx + p.half + 4} ${p.y1 - 74}`, { stroke: `url(#${u}-bakelite)`, 'stroke-width': 14 }),
      rect(cx - p.half, p.y0, p.half * 2, p.y1 - p.y0, { rx: 10, fill: '#cfe8ff', 'fill-opacity': 0.05, stroke: '#cfe8ff', 'stroke-opacity': 0.55, 'stroke-width': 3 }),
      path(`M${cx - p.half} ${p.y0 + 6} L${cx - p.half - 20} ${p.y0 - 8} L${cx - p.half + 4} ${p.y0 - 2} Z`, { fill: '#cfe8ff', 'fill-opacity': 0.2, stroke: '#cfe8ff', 'stroke-opacity': 0.55, 'stroke-width': 2 }),
      rect(cx - p.half - 5, p.y1 - 78, p.half * 2 + 10, 8, { rx: 3, fill: `url(#${u}-chromeV)` }),
      rect(cx - p.half - 5, p.y0 + 40, p.half * 2 + 10, 8, { rx: 3, fill: `url(#${u}-chromeV)` }),
      rect(cx - p.half - 8, p.y1, p.half * 2 + 16, 14, { rx: 5, fill: '#1c1e21' }),
      ...[-0.8, 0.8].map((f) => rect(cx + p.half * f - 8, p.y1 + 12, 16, 22, { rx: 4, fill: `url(#${u}-chromeV)` })),
    ];
    const lid = [
      path(`M${cx - p.half - 6} ${p.y0 - 2} Q${cx - p.half} ${p.y0 - 26} ${cx - 40} ${p.y0 - 30} L${cx + 40} ${p.y0 - 30} Q${cx + p.half} ${p.y0 - 26} ${cx + p.half + 6} ${p.y0 - 2} Z`, { fill: `url(#${u}-steel)`, stroke: '#4b5158' }),
      rect(cx - p.half + 3, p.y0 - 3, p.half * 2 - 6, 9, { rx: 3, fill: '#2b2f34' }),
    ];
    const front = [...lid, rect(cx - p.half, p.y0, p.half * 2, p.y1 - p.y0, { rx: 10, fill: `url(#${u}-glass)`, 'fill-opacity': 0.7, 'pointer-events': 'none' })];
    return { back, front, handles: {} };
  }

  function aeropress(L, u) {
    const { cx, tube: t, cap, mug: m } = L;
    const back = [
      shadow(u, cx, 598, 150), panels(L, u),
      rect(cx - m.half - 40, 560, m.half * 2 + 80, 10, { rx: 4, fill: '#2b2f34' }),
      path(`M${cx + m.half} ${m.y0 + 24} C${cx + m.half + 48} ${m.y0 + 20} ${cx + m.half + 48} ${m.y1 - 22} ${cx + m.half} ${m.y1 - 26}`, { stroke: '#8f8270', 'stroke-width': 14 }),
      path(`M${cx + m.half} ${m.y0 + 24} C${cx + m.half + 48} ${m.y0 + 20} ${cx + m.half + 48} ${m.y1 - 22} ${cx + m.half} ${m.y1 - 26}`, { stroke: `url(#${u}-ceramic)`, 'stroke-width': 9 }),
      rect(cx - m.half - 7, m.y0, m.half * 2 + 14, m.y1 - m.y0 + 4, { rx: 12, fill: `url(#${u}-ceramic)` }),
      rect(cx - m.half + 3, m.y0 - 2, m.half * 2 - 6, m.y1 - m.y0 - 6, { rx: 8, fill: '#1a120d' }),
      rect(cx - t.half - 6, t.y0, t.half * 2 + 12, t.y1 - t.y0 + 2, { rx: 4, fill: '#a9b3bd', 'fill-opacity': 0.16, stroke: '#c9d2da', 'stroke-opacity': 0.6, 'stroke-width': 2 }),
      rect(cx - 88, t.y1 - 4, 176, 9, { rx: 4, fill: '#8b939c' }),
      rect(cx - cap.half, cap.y, cap.half * 2, cap.h, { rx: 5, fill: '#2b2f34', stroke: '#6b7279' }),
      ...Array.from({ length: 11 }, (_, i) => rect(cx - 50 + i * 9.6, cap.y + 6, 4.4, cap.h - 6, { fill: '#0d0806' })),
    ];
    const front = [
      ...[1, 2, 3].map((i) => svg('g', { 'pointer-events': 'none' }, [
        svg('circle', { cx: cx - t.half - 18, cy: t.y1 - 26 - i * 42, r: 8, fill: 'none', stroke: '#c9d2da', 'stroke-opacity': 0.5 }),
        text(cx - t.half - 18, t.y1 - 22.5 - i * 42, String(i), 'tiny'),
      ])),
      rect(cx - t.half - 6, t.y0, t.half * 2 + 12, t.y1 - t.y0, { rx: 4, fill: `url(#${u}-glass)`, 'fill-opacity': 0.5, 'pointer-events': 'none' }),
    ];
    return { back, front, handles: {} };
  }

  function coldbrew(L, u) {
    const { cx, jar: j, fridge: f } = L;
    const fridge = svg('g', {}, [
      rect(f.x, f.y, f.w, f.h, { rx: 18, fill: `url(#${u}-fridge)`, stroke: '#6f8492', 'stroke-width': 2 }),
      rect(f.x + 14, f.y + 14, f.w - 28, f.h - 28, { rx: 10, fill: '#16212a' }),
      rect(f.x + 14, f.y + 14, f.w - 28, f.h - 28, { rx: 10, fill: '#9fd4ff', 'fill-opacity': 0.1 }),
      svg('ellipse', { cx, cy: f.y + 24, rx: 90, ry: 40, fill: `url(#${u}-glare)`, 'fill-opacity': 0.35 }),
      rect(cx - 44, f.y + 18, 88, 8, { rx: 4, fill: '#eaf6ff' }),
      rect(f.x + 14, j.y1 + 6, f.w - 28, 6, { fill: '#cfe3f0', 'fill-opacity': 0.5 }),
      rect(f.x + f.w - 4, f.y + 190, 9, 150, { rx: 4, fill: '#7b8f9c' }),
    ]);
    const table = rect(f.x - 10, j.y1 + 6, f.w + 20, 12, { rx: 5, fill: '#5a3b24', stroke: '#8a6040' });
    const back = [
      shadow(u, cx, 604, 200), panels(L, u), fridge, table,
      rect(cx - j.half, j.y0, j.half * 2, j.y1 - j.y0 + 4, { rx: 16, fill: '#cfe8ff', 'fill-opacity': 0.06, stroke: '#cfe8ff', 'stroke-opacity': 0.55, 'stroke-width': 3 }),
    ];
    const lid = svg('g', {}, [
      rect(cx - j.half - 6, j.y0 - 30, j.half * 2 + 12, 32, { rx: 7, fill: '#2b2f34', stroke: '#7b838b' }),
      ...Array.from({ length: 17 }, (_, i) => rect(cx - j.half + 2 + i * 10.2, j.y0 - 24, 2, 20, { fill: '#7b838b', 'fill-opacity': 0.6 })),
    ]);
    const front = [
      lid,
      rect(cx - j.half, j.y0, j.half * 2, j.y1 - j.y0 + 4, { rx: 16, fill: `url(#${u}-glass)`, 'fill-opacity': 0.7, 'pointer-events': 'none' }),
    ];
    return { back, front, handles: { lid, fridge, table } };
  }

  const MAKERS = { pourover, frenchpress, aeropress, coldbrew };

  /** All static artwork for a layout: { back, front, handles }. */
  function build(L, u) {
    const { back, front, handles } = MAKERS[L.method](L, u);
    return { back: [CM.machineArt.defs(u), extraDefs(u), ...back], front: [...front, captions(L)], handles };
  }

  CM.brewerArt = { build };
})();
