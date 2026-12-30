/* SVG artwork of the roaster: everything that does not move. Beans, vanes,
   flames, air, chaff and the two round views are painted on the canvas. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const { svg, pipe } = CM.util;

  const rect = (x, y, w, h, attrs = {}) => svg('rect', { x, y, width: w, height: h, ...attrs });
  const circle = (cx, cy, r, attrs = {}) => svg('circle', { cx, cy, r, ...attrs });
  const path = (d, attrs = {}) => svg('path', { d, ...attrs });
  const line = (x1, y1, x2, y2, attrs = {}) => svg('line', { x1, y1, x2, y2, ...attrs });
  const text = (x, y, str, cls = 'part-tag', anchor = 'middle') => svg('text', { x, y, class: cls, 'text-anchor': anchor, text: str });

  function perforation(u) {
    return svg('defs', {}, [
      svg('pattern', { id: `${u}-holes`, width: 9, height: 9, patternUnits: 'userSpaceOnUse' }, [
        rect(0, 0, 9, 9, { fill: '#4a4f55' }), circle(4.5, 4.5, 2, { fill: '#17130f' }),
      ]),
    ]);
  }

  /** Frames on the right with leader lines to what they show. */
  function frames(L, u, from) {
    const { bean: b, curve: c } = L;
    const leader = (a, x, y) => path(`M${a[0]} ${a[1]} C${a[0] + 90} ${a[1]} ${x - 80} ${y} ${x} ${y}`, {
      fill: 'none', stroke: '#e39a5b', 'stroke-opacity': 0.4, 'stroke-width': 1.4, 'stroke-dasharray': '3 6', 'stroke-linecap': 'round',
    });
    return svg('g', { class: 'panels' }, [
      leader(from.bean, b.cx - b.r - 6, b.cy), leader(from.probe, c.x - 4, c.y + c.h / 2),
      circle(b.cx, b.cy, b.r + 5, { fill: '#0d0806', stroke: `url(#${u}-chromeV)`, 'stroke-width': 4 }),
      rect(c.x - 4, c.y - 4, c.w + 8, c.h + 8, { rx: 16, fill: '#120c08', stroke: `url(#${u}-chromeV)`, 'stroke-width': 3 }),
    ]);
  }

  /** Metal duct: dark outline, steel wall, dark inside. */
  function duct(points, width, radius = 14) {
    const { d } = pipe(points, radius, 2);
    const stroke = (color, w) => path(d, { fill: 'none', stroke: color, 'stroke-width': w, 'stroke-linejoin': 'round' });
    return svg('g', {}, [stroke('#15181b', width + 6), stroke('#8d949c', width + 3), stroke('#1a120d', width - 4)]);
  }

  function controlPanel(L, u) {
    const p = L.panel;
    return svg('g', {}, [
      rect(p.x, p.y, p.w, p.h, { rx: 8, fill: '#23272b', stroke: '#7b838b' }),
      rect(p.x + 8, p.y + 8, p.w - 16, 26, { rx: 4, fill: `url(#${u}-lcd)`, stroke: '#0a0f0d' }),
      ...[[0.28, '火'], [0.72, '风']].map(([f, name]) => svg('g', {}, [
        circle(p.x + p.w * f, p.y + 54, 11, { fill: `url(#${u}-bakelite)`, stroke: '#8f979f' }),
        text(p.x + p.w * f + 19, p.y + 58, name, 'tiny'),
      ])),
    ]);
  }

  const lcdText = (L) => text(L.panel.x + L.panel.w / 2, L.panel.y + 28, '', 'lcd');
  const knobs = (L) => [0.28, 0.72].map((f) => line(0, 0, 0, -9, {
    stroke: '#f4c27e', 'stroke-width': 2.4, 'stroke-linecap': 'round',
    transform: `translate(${L.panel.x + L.panel.w * f} ${L.panel.y + 54})`,
  }));

  /* ---------- drum roaster ---------- */

  function drumBack(L, u) {
    const { body: b, cut: c, pedestal: p, hopper: h, drum: d, burner, cyclone: y, fan, tray: t } = L;
    return [
      svg('ellipse', { cx: 290, cy: 586, rx: 280, ry: 16, fill: `url(#${u}-shadow)` }),
      frames(L, u, { bean: [d.cx + d.r - 8, d.cy - 46], probe: [L.panel.x + L.panel.w + 6, L.panel.y + 20] }),
      // pedestal with the controls
      rect(p.x, p.y, p.w, p.h, { rx: 10, fill: `url(#${u}-steelV)` }),
      rect(p.x - 12, p.y + p.h - 4, p.w + 24, 12, { rx: 5, fill: '#1c1e21' }),
      controlPanel(L, u),
      // housing, cut open
      rect(b.x, b.y, b.w, b.h, { rx: 26, fill: `url(#${u}-steel)` }),
      rect(b.x, b.y, b.w, b.h, { rx: 26, fill: `url(#${u}-brushed)` }),
      rect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1, { rx: 26, fill: 'none', stroke: '#fff', 'stroke-opacity': 0.5 }),
      rect(c.x - 3, c.y - 3, c.w + 6, c.h + 6, { rx: 18, fill: '#8a9097' }),
      rect(c.x, c.y, c.w, c.h, { rx: 16, fill: `url(#${u}-interior)`, filter: `url(#${u}-inset)` }),
      // hopper
      path(`M${h.cx - h.half0} ${h.y0} L${h.cx - h.half1} ${h.y1} L${h.cx - h.half1} ${h.pipe} L${h.cx + h.half1} ${h.pipe} L${h.cx + h.half1} ${h.y1} L${h.cx + h.half0} ${h.y0} Z`,
        { fill: '#1b130d', stroke: `url(#${u}-chrome)`, 'stroke-width': 4, 'stroke-linejoin': 'round' }),
      // burner bar and gas pipe
      rect(burner.cx - burner.half, burner.y, burner.half * 2, 9, { rx: 4, fill: `url(#${u}-brass)` }),
      ...Array.from({ length: 9 }, (_, i) => rect(burner.cx - burner.half + 10 + i * 21.5, burner.y - 5, 6, 6, { fill: '#6c5520' })),
      duct(L.duct, 26),
      cyclone(L, u, y),
      duct([[y.cx, y.y0 + 4], [y.cx, fan.cy + fan.r - 6]], 20),
      circle(fan.cx, fan.cy, fan.r + 5, { fill: '#2f3439', stroke: '#7b838b', 'stroke-width': 1.5 }),
      circle(fan.cx, fan.cy, fan.r, { fill: '#14110e' }),
      duct([[fan.cx + fan.r - 4, fan.cy - 14], [fan.cx + 68, fan.cy - 14]], 20),
      // cooling tray on its own stand
      rect(t.cx - 70, t.y1 + 4, 140, 34, { rx: 8, fill: '#2f3439', stroke: '#7b838b' }),
      rect(t.cx - 8, t.y1 + 36, 16, 14, { fill: '#5b6269' }),
      rect(t.cx - 64, 574, 128, 9, { rx: 4, fill: '#1c1e21' }),
      rect(t.cx - t.half, t.y0, t.half * 2, t.y1 - t.y0, { rx: 6, fill: '#17110d', stroke: `url(#${u}-chromeV)`, 'stroke-width': 4 }),
      rect(t.cx - t.half + 4, t.y1 - 7, t.half * 2 - 8, 6, { fill: `url(#${u}-holes)` }),
    ];
  }

  function cyclone(L, u, y) {
    const body = `M${y.cx - y.half} ${y.y0} L${y.cx - y.half} ${y.y1} L${y.cx - y.neck} ${y.y2} L${y.cx + y.neck} ${y.y2} L${y.cx + y.half} ${y.y1} L${y.cx + y.half} ${y.y0} Z`;
    return svg('g', {}, [
      path(body, { fill: '#1b140f', stroke: `url(#${u}-chrome)`, 'stroke-width': 4, 'stroke-linejoin': 'round' }),
      rect(y.cx - y.half - 3, y.y0 - 5, y.half * 2 + 6, 8, { rx: 3, fill: `url(#${u}-chromeV)` }),
      rect(y.cx - 28, y.y2 + 2, 56, 10, { rx: 3, fill: '#2b2f34' }),
      rect(y.cx - 25, y.y2 + 12, 50, y.jar - y.y2 - 12, { rx: 7, fill: '#130d09', stroke: '#cfd5db', 'stroke-opacity': 0.55, 'stroke-width': 2 }),
    ]);
  }

  function drumFront(L, u) {
    const { drum: d, window: w, probe, trier, chute } = L;
    const { d: chutePath } = pipe(chute.slice(0, 3), 16, 2);
    const shaft = (a, b, color, width) => line(a[0], a[1], b[0], b[1], { stroke: color, 'stroke-width': width, 'stroke-linecap': 'round' });
    return [
      circle(d.cx, d.cy, d.r + 3, { fill: 'none', stroke: `url(#${u}-chrome)`, 'stroke-width': 5 }),
      // drop door and chute
      path(chutePath, { fill: 'none', stroke: '#9aa1a9', 'stroke-width': 34, 'stroke-opacity': 0.32, 'stroke-linejoin': 'round' }),
      path(chutePath, { fill: 'none', stroke: '#eef1f4', 'stroke-width': 1.5, 'stroke-opacity': 0.5, transform: 'translate(-16 -4)' }),
      path(chutePath, { fill: 'none', stroke: '#eef1f4', 'stroke-width': 1.5, 'stroke-opacity': 0.5, transform: 'translate(16 6)' }),
      // probe
      shaft(probe.from, probe.to, '#22262a', 7), shaft(probe.from, probe.to, '#dfe4e9', 4),
      circle(probe.to[0], probe.to[1], 4, { fill: '#ff7a5c' }),
      rect(probe.from[0] - 18, probe.from[1] - 13, 24, 18, { rx: 4, fill: '#2b2f34', stroke: '#7b838b' }),
      // trier
      shaft(trier.from, trier.to, '#22262a', 15), shaft(trier.from, trier.to, '#c3c9cf', 11),
      shaft([trier.from[0] + 4, trier.from[1] + 1], [trier.from[0] + 14, trier.from[1] + 5], '#5b331b', 18),
      // sight window
      circle(w.cx, w.cy, w.r, { fill: '#ffe9cf', 'fill-opacity': 0.1, stroke: `url(#${u}-brass)`, 'stroke-width': 5 }),
      path(`M${w.cx - 13} ${w.cy - 6} Q${w.cx - 7} ${w.cy - 16} ${w.cx + 5} ${w.cy - 16}`, { fill: 'none', stroke: '#fff', 'stroke-opacity': 0.6, 'stroke-width': 3, 'stroke-linecap': 'round' }),
    ];
  }

  /* ---------- hot-air roaster ---------- */

  function chamberPath(c) {
    const { chamberHalf } = CM.roasterLayouts;
    const ys = Array.from({ length: 17 }, (_, i) => c.y0 + ((c.y1 - c.y0) * i) / 16);
    return `M${ys.map((y) => `${c.cx - chamberHalf(c, y)} ${y}`).join(' L')} L${[...ys].reverse().map((y) => `${c.cx + chamberHalf(c, y)} ${y}`).join(' L')} Z`;
  }

  function airBack(L, u) {
    const { chamber: c, collector: k, plate, heater: h, blower: b } = L;
    return [
      svg('ellipse', { cx: c.cx + 40, cy: 586, rx: 220, ry: 15, fill: `url(#${u}-shadow)` }),
      frames(L, u, { bean: [c.cx + c.half0 + 6, 210], probe: [L.panel.x + L.panel.w + 6, L.panel.y + 20] }),
      rect(c.cx - 112, 548, 350, 28, { rx: 10, fill: '#1c1e21' }),
      rect(c.cx - 112, 548, 350, 6, { rx: 3, fill: '#3a3d42' }),
      controlPanel(L, u),
      rect(L.panel.x + 10, L.panel.y + L.panel.h, L.panel.w - 20, 10, { fill: '#3a3d42' }),
      // chaff collector: a cap with a mesh
      rect(c.cx - k.half, k.y0, k.half * 2, k.y1 - k.y0, { rx: 16, fill: '#241a13', stroke: `url(#${u}-chrome)`, 'stroke-width': 4 }),
      rect(c.cx - k.half + 14, k.y0 + 10, k.half * 2 - 28, 12, { rx: 4, fill: `url(#${u}-holes)` }),
      path(chamberPath(c), { fill: '#ffe9cf', 'fill-opacity': 0.05, stroke: '#ffe9cf', 'stroke-opacity': 0.4, 'stroke-width': 3 }),
      rect(c.cx - plate.half - 6, plate.y - 2, plate.half * 2 + 12, 9, { rx: 2, fill: `url(#${u}-holes)`, stroke: '#9aa1a9' }),
      // heater box
      rect(c.cx - h.half, h.y0, h.half * 2, h.y1 - h.y0, { rx: 8, fill: '#17110d', stroke: `url(#${u}-steel)`, 'stroke-width': 5 }),
      // blower
      rect(c.cx - b.half, b.y0, b.half * 2, b.y1 - b.y0, { rx: 18, fill: `url(#${u}-steel)` }),
      rect(c.cx - b.half, b.y0, b.half * 2, b.y1 - b.y0, { rx: 18, fill: `url(#${u}-brushed)` }),
      circle(c.cx, (b.y0 + b.y1) / 2, 36, { fill: '#14110e', stroke: '#5b6269', 'stroke-width': 3 }),
    ];
  }

  function airFront(L, u) {
    const { chamber: c, probe } = L;
    return [
      path(chamberPath(c), { fill: `url(#${u}-glass)`, 'fill-opacity': 0.5 }),
      line(probe.from[0], probe.from[1], probe.to[0], probe.to[1], { stroke: '#22262a', 'stroke-width': 7, 'stroke-linecap': 'round' }),
      line(probe.from[0], probe.from[1], probe.to[0], probe.to[1], { stroke: '#dfe4e9', 'stroke-width': 4, 'stroke-linecap': 'round' }),
      circle(probe.to[0], probe.to[1], 4, { fill: '#ff7a5c' }),
      rect(probe.from[0] - 6, probe.from[1] - 13, 24, 18, { rx: 4, fill: '#2b2f34', stroke: '#7b838b' }),
    ];
  }

  /** All static artwork: { back, front, handles }. */
  function build(L, u) {
    const drum = L.kind === 'drum';
    const lcd = lcdText(L);
    const dials = knobs(L);
    return {
      back: [CM.machineArt.defs(u), perforation(u), ...(drum ? drumBack(L, u) : airBack(L, u))],
      front: [
        ...(drum ? drumFront(L, u) : airFront(L, u)), lcd, ...dials,
        text(L.bean.cx, L.bean.cy - L.bean.r - 12, '放大 · 切开的一颗豆'),
        text(L.curve.x + L.curve.w / 2, L.curve.y - 11, '温度曲线 · 到这一刻'),
      ],
      handles: { lcd, dials },
    };
  }

  CM.roasterArt = { build };
})();
