/* SVG artwork of the cut-away grinder: everything that does not move.
   Burrs, gears, rotor, beans and grounds are painted on the canvas. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const { svg } = CM.util;

  const rect = (x, y, w, h, attrs = {}) => svg('rect', { x, y, width: w, height: h, ...attrs });
  const text = (x, y, str, cls = 'part-tag', anchor = 'middle') => svg('text', { x, y, class: cls, 'text-anchor': anchor, text: str });

  /** Hatching that marks a cut metal face. */
  function hatch(u) {
    return svg('defs', {}, [
      svg('pattern', { id: `${u}-hatch`, width: 7, height: 7, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, [
        rect(0, 0, 7, 7, { fill: '#a9b0b8' }),
        svg('line', { x1: 0, y1: 0, x2: 0, y2: 7, stroke: '#5c636b', 'stroke-width': 2.4 }),
      ]),
      svg('pattern', { id: `${u}-knurl`, width: 5, height: 8, patternUnits: 'userSpaceOnUse' }, [
        rect(0, 0, 5, 8, { fill: '#3a3e44' }),
        rect(0.8, 0, 2, 8, { fill: '#7b828a' }),
      ]),
    ]);
  }

  /* ---------- shared pieces ---------- */

  function shell(L, u) {
    const { body: b, cut: c } = L;
    const mid = b.x + b.w / 2;
    return svg('g', { class: 'shell' }, [
      svg('ellipse', { cx: mid, cy: 588, rx: b.w * 0.85, ry: 20, fill: `url(#${u}-shadow)` }),
      rect(b.x - 18, 556, b.w + 36, 24, { rx: 8, fill: '#1c1e21' }),
      rect(b.x - 18, 556, b.w + 36, 5, { rx: 2.5, fill: '#3a3d42' }),
      rect(b.x, b.y, b.w, b.h + 6, { rx: 16, fill: `url(#${u}-steel)` }),
      rect(b.x, b.y, b.w, b.h + 6, { rx: 16, fill: `url(#${u}-brushed)` }),
      rect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h + 5, { rx: 16, fill: 'none', stroke: '#fff', 'stroke-opacity': 0.5 }),
      rect(c.x - 3, c.y - 3, c.w + 6, c.h + 6, { rx: 12, fill: '#8a9097' }),
      rect(c.x, c.y, c.w, c.h, { rx: 10, fill: `url(#${u}-interior)`, filter: `url(#${u}-inset)` }),
    ]);
  }

  const hopperPath = (h, cx, pad = 0) => `M${cx - h.half0 - pad} ${h.y0} L${cx - h.half0 - pad} ${h.y0 + 36}
    L${cx - h.half1 - pad} ${h.y1} L${cx + h.half1 + pad} ${h.y1} L${cx + h.half0 + pad} ${h.y0 + 36} L${cx + h.half0 + pad} ${h.y0} Z`;

  function hopperBack(L, u) {
    const h = L.hopper;
    return svg('g', {}, [
      svg('path', { d: hopperPath(h, L.cx, 3), fill: '#ffe9cf', 'fill-opacity': 0.05, stroke: '#ffe9cf', 'stroke-opacity': 0.3, 'stroke-width': 2, 'stroke-linejoin': 'round' }),
      rect(L.cx - h.half0 - 10, h.y0 - 14, h.half0 * 2 + 20, 14, { rx: 5, fill: '#2b2f34' }),
      rect(L.cx - 24, h.y0 - 21, 48, 8, { rx: 4, fill: '#3d4248' }),
      // collar around the throat
      rect(L.cx - h.half1 - 12, h.y1 - 2, 12, 24, { fill: `url(#${u}-chromeV)` }),
      rect(L.cx + h.half1, h.y1 - 2, 12, 24, { fill: `url(#${u}-chromeV)` }),
    ]);
  }

  function hopperFront(L, u) {
    const h = L.hopper;
    return svg('g', { 'pointer-events': 'none' }, [
      svg('path', { d: hopperPath(h, L.cx), fill: `url(#${u}-glass)`, 'fill-opacity': 0.55 }),
      // gate: a slide pulled open to the right
      rect(L.cx + h.half1 - 6, h.y1 + 3, 58, 7, { rx: 2, fill: `url(#${u}-chromeV)`, stroke: '#4b5158', 'stroke-width': 0.6 }),
      svg('circle', { cx: L.cx + h.half1 + 52, cy: h.y1 + 6.5, r: 6, fill: '#22262a', stroke: '#777f88' }),
    ]);
  }

  /** The two cut faces of the fixed outer ring, and its toothed inner wall. */
  function coneRing(L, u, gap) {
    const { ring, track, cx } = L;
    const N = 14;
    const edge = Array.from({ length: N + 1 }, (_, i) => {
      const p = i / N;
      return [track.inner(p) + track.width(p, gap), ring.y0 + (ring.y1 - ring.y0) * p];
    });
    const side = (s) => {
      const d = `M${cx + s * ring.outer} ${ring.y0} ${edge.map(([r, y]) => `L${cx + s * r} ${y}`).join(' ')} L${cx + s * ring.outer} ${ring.y1} Z`;
      return svg('path', { d, fill: `url(#${u}-hatch)`, stroke: '#e9edf1', 'stroke-width': 1.2 });
    };
    const wall = `M${edge.map(([r, y]) => `${cx - r} ${y}`).join(' L')} L${[...edge].reverse().map(([r, y]) => `${cx + r} ${y}`).join(' L')} Z`;
    const teeth = [];
    for (let i = -8; i <= 8; i++) {
      const a = (i / 8) * 1.35;
      teeth.push(svg('path', {
        d: `M${edge.map(([r, y], k) => `${(cx + r * Math.sin(a + k * 0.012)).toFixed(1)} ${y.toFixed(1)}`).join(' L')}`,
        fill: 'none', stroke: i % 2 ? '#23262a' : '#6a727a', 'stroke-width': i % 2 ? 2.4 : 1.2, 'stroke-opacity': 0.8,
      }));
    }
    return svg('g', { class: 'outer-ring' }, [
      svg('path', { d: wall, fill: '#34383d' }), ...teeth, side(-1), side(1),
    ]);
  }

  /** Cut faces of the fixed upper burr and its carrier. */
  function flatUpper(L, u, gap) {
    const { ring, track, cx, chamber, collar } = L;
    const pts = Array.from({ length: 13 }, (_, i) => {
      const r = track.r0 + ((track.r1 - track.r0) * i) / 12;
      return [r, track.y - track.half(r, gap)];
    });
    const top = Math.min(...pts.map(([, y]) => y)) - 20;
    const side = (s) => svg('g', {}, [
      svg('path', { d: `M${cx + s * 42} ${collar.y + 6} L${cx + s * (chamber.half - 2)} ${collar.y + 6} L${cx + s * (chamber.half - 2)} ${top + 4} L${cx + s * 42} ${top + 4} Z`, fill: '#565c63', stroke: '#8b929a', 'stroke-width': 0.8 }),
      svg('path', { d: `M${cx + s * track.r0} ${top} ${pts.map(([r, y]) => `L${cx + s * r} ${y}`).join(' ')} L${cx + s * ring.outer} ${top} Z`, fill: `url(#${u}-hatch)`, stroke: '#eef1f4', 'stroke-width': 1.2 }),
      // bolt that holds the burr
      rect(cx + s * 76 - 3, top - 8, 6, 16, { fill: '#c9a24a' }),
    ]);
    return svg('g', { class: 'upper-burr' }, [side(-1), side(1)]);
  }

  function collarBlocks(L, u) {
    const { collar: c, cx } = L;
    const block = (s) => {
      const x = s > 0 ? cx + c.half1 - 20 : cx - c.half1;
      return svg('g', {}, [
        rect(x, c.y, 20, c.h, { rx: 4, fill: `url(#${u}-knurl)`, stroke: '#14171a' }),
        rect(x, c.y, 20, 4, { rx: 2, fill: `url(#${u}-brass)` }),
      ]);
    };
    return svg('g', { class: 'collar' }, [block(-1), block(1)]);
  }

  function chamber(L) {
    const { chamber: c, cx } = L;
    const wall = '#4a5057';
    return svg('g', {}, [
      rect(cx - c.half, c.y1, c.half * 2, 6, { fill: wall }),
      rect(cx + c.half - 2, c.y0, 6, c.y1 - c.y0 + 6, { fill: wall }),
      rect(cx - c.half - 4, c.y0, 6, Math.max(4, (c.y1 - c.y0) * (L.type === 'flat' ? 0.45 : 0.1)), { fill: wall }),
    ]);
  }

  function chute(L, geo) {
    const end = L.chute[L.chute.length - 1];
    const stroke = (color, width) => svg('path', { d: geo.d, fill: 'none', stroke: color, 'stroke-width': width, 'stroke-linejoin': 'round' });
    return svg('g', { class: 'chute' }, [
      stroke('#15181b', 38), stroke('#8d949c', 35), stroke('#1a120d', 28),
      rect(end[0] - 20, end[1] - 6, 40, 12, { rx: 4, fill: '#2b2f34', stroke: '#767d85', 'stroke-width': 0.8 }),
    ]);
  }

  function cupBack(L, u) {
    const c = L.cup;
    return svg('g', {}, [
      rect(c.cx - c.half - 26, c.y1 + 8, c.half * 2 + 52, 8, { rx: 3, fill: '#2b2f34' }),
      rect(c.cx + c.half + 6, c.y1 - 6, 30, 7, { rx: 3, fill: `url(#${u}-chromeV)` }),
      rect(c.cx - c.half, c.y0, c.half * 2, c.y1 - c.y0 + 4, { rx: 8, fill: '#17110d', stroke: '#cfd5db', 'stroke-opacity': 0.5, 'stroke-width': 2 }),
    ]);
  }

  function cupFront(L, u) {
    const c = L.cup;
    return rect(c.cx - c.half, c.y0, c.half * 2, c.y1 - c.y0 + 4, { rx: 8, fill: `url(#${u}-glass)`, 'pointer-events': 'none' });
  }

  /** Motor: laminated stator with copper windings; the rotor is on canvas. */
  function motor(L, u) {
    const m = L.motor;
    const h = m.y1 - m.y0;
    const coil = (s) => {
      const x = s < 0 ? m.cx - m.half + 7 : m.cx + m.half - 7 - m.half * 0.36;
      const w = m.half * 0.36;
      const turns = Math.floor((h - 34) / 7);
      return svg('g', {}, [
        rect(x, m.y0 + 16, w, h - 32, { rx: 5, fill: `url(#${u}-copperH)` }),
        ...Array.from({ length: turns }, (_, i) => svg('line', { x1: x + 1, y1: m.y0 + 21 + i * 7, x2: x + w - 1, y2: m.y0 + 23 + i * 7, stroke: '#6e3416', 'stroke-width': 1.4 })),
      ]);
    };
    return svg('g', { class: 'motor' }, [
      rect(m.cx - m.half, m.y0, m.half * 2, h, { rx: 10, fill: '#2f3439', stroke: '#7b838b', 'stroke-width': 1.5 }),
      rect(m.cx - m.half + 4, m.y0 + 10, m.half * 2 - 8, h - 20, { rx: 6, fill: '#16181b' }),
      coil(-1), coil(1),
      rect(m.cx - 12, m.y0 - 5, 24, 9, { rx: 2, fill: `url(#${u}-brass)` }),
      rect(m.cx - 12, m.y1 - 5, 24, 9, { rx: 2, fill: `url(#${u}-brass)` }),
    ]);
  }

  function pcb(L, u) {
    const b = L.pcb;
    return svg('g', {}, [
      rect(b.x, b.y, b.w, b.h, { rx: 4, fill: `url(#${u}-pcb)`, stroke: '#5fae84', 'stroke-opacity': 0.4 }),
      rect(b.x + 10, b.y + 12, 34, 24, { rx: 2, fill: '#101312' }),
      rect(b.x + 54, b.y + 12, 16, 34, { rx: 2, fill: '#b9c0c8' }),
      svg('circle', { cx: b.x + 22, cy: b.y + 62, r: 9, fill: '#1c2a3f', stroke: '#8fa6c4' }),
      svg('circle', { cx: b.x + 46, cy: b.y + 62, r: 9, fill: '#1c2a3f', stroke: '#8fa6c4' }),
      ...[0, 1, 2, 3, 4].map((i) => rect(b.x + 10 + i * 13, b.y + 82, 7, 8, { fill: '#d8b04a' })),
    ]);
  }

  /** Round frames on the right, with leader lines to where they look. */
  function panels(L, u) {
    const { top, loupe } = L;
    const from = L.track.kind === 'blade' ? [L.cx + L.bowl.half + 6, 300]
      : [L.cx + (L.ring.outer || 80) + 6, (L.ring.y0 + L.ring.y1) / 2];
    const powder = L.cup ? [L.cup.cx + L.cup.half + 8, L.cup.y1 - 14] : [L.cx + L.bowl.half + 6, 316];
    const leader = (a, c) => svg('path', {
      d: `M${a[0]} ${a[1]} C${a[0] + 110} ${a[1]} ${c.cx - c.r - 110} ${c.cy} ${c.cx - c.r - 6} ${c.cy}`,
      fill: 'none', stroke: '#e39a5b', 'stroke-opacity': 0.4, 'stroke-width': 1.4, 'stroke-dasharray': '3 6', 'stroke-linecap': 'round',
    });
    const frame = (c) => [
      svg('circle', { cx: c.cx, cy: c.cy, r: c.r + 5, fill: '#0d0806', stroke: `url(#${u}-chromeV)`, 'stroke-width': 4 }),
    ];
    return svg('g', { class: 'panels' }, [leader(from, top), leader(powder, loupe), ...frame(top), ...frame(loupe)]);
  }

  /* ---------- per type ---------- */

  function electric(L, u, gap, chuteGeo) {
    const isCone = L.track.kind === 'cone';
    const back = [
      shell(L, u), panels(L, u), hopperBack(L, u),
      chute(L, chuteGeo), chamber(L),
      isCone ? coneRing(L, u, gap) : flatUpper(L, u, gap),
      collarBlocks(L, u), motor(L, u),
    ];
    if (L.gears) {
      back.push(rect(L.cx - 54, L.gears.y - 14, 132, 30, { rx: 6, fill: '#1b1e21', stroke: '#5b6269' }));
    }
    if (L.pcb) back.push(pcb(L, u));
    back.push(cupBack(L, u));
    const front = [hopperFront(L, u), cupFront(L, u), text(L.motor.cx, L.motor.y1 - 14, '电机', 'part-tag')];
    return { back, front };
  }

  function hand(L, u, gap) {
    const { cx, body: b, cup: c, dial, bearings } = L;
    const back = [
      svg('ellipse', { cx, cy: 600, rx: 120, ry: 14, fill: `url(#${u}-shadow)` }),
      panels(L, u),
      // catch cup
      rect(cx - c.half - 6, c.y0 - 8, c.half * 2 + 12, c.y1 - c.y0 + 8, { rx: 12, fill: `url(#${u}-wood)` }),
      rect(cx - c.half + 6, c.y0 - 4, c.half * 2 - 12, c.y1 - c.y0 - 8, { rx: 8, fill: '#130d09' }),
      // tube, cut open
      rect(b.x, b.y, b.w, b.h, { rx: 10, fill: `url(#${u}-steel)` }),
      rect(b.x, b.y, b.w, b.h, { rx: 10, fill: `url(#${u}-brushed)` }),
      rect(L.cut.x, L.cut.y, L.cut.w, L.cut.h, { rx: 4, fill: `url(#${u}-interior)` }),
      rect(b.x - 4, b.y - 16, b.w + 8, 18, { rx: 6, fill: `url(#${u}-steelV)` }),
      ...bearings.map((y) => svg('g', {}, [
        rect(L.cut.x, y - 4, L.cut.w, 8, { fill: '#7f868e' }),
        rect(cx - 17, y - 8, 34, 16, { rx: 3, fill: `url(#${u}-chromeV)`, stroke: '#3f454b' }),
        svg('circle', { cx: cx - 11, cy: y, r: 4.4, fill: '#f4f6f8', stroke: '#555c64' }),
        svg('circle', { cx: cx + 11, cy: y, r: 4.4, fill: '#f4f6f8', stroke: '#555c64' }),
      ])),
      coneRing(L, u, gap),
      rect(cx - 3, dial.y - 8, 6, 14, { fill: '#c9ced4' }),
      rect(cx - dial.half, dial.y, dial.half * 2, dial.h, { rx: 5, fill: `url(#${u}-knurl)`, stroke: '#14171a' }),
      rect(cx - dial.half, dial.y, dial.half * 2, 4, { rx: 2, fill: `url(#${u}-brass)` }),
      rect(b.x + 10, 454, b.w - 20, 10, { fill: 'none', stroke: '#6b7279', 'stroke-dasharray': '4 3' }),
    ];
    const front = [
      rect(L.cut.x, L.cut.y, L.cut.w, 190, { fill: `url(#${u}-glass)`, 'fill-opacity': 0.5, 'pointer-events': 'none' }),
    ];
    return { back, front };
  }

  function blade(L, u) {
    const { cx, bowl, lid } = L;
    const bowlPath = `M${cx - bowl.half} ${bowl.y0} L${cx - bowl.half} ${bowl.y1 - 34} Q${cx - bowl.half} ${bowl.y1} ${cx - bowl.half + 34} ${bowl.y1} L${cx + bowl.half - 34} ${bowl.y1} Q${cx + bowl.half} ${bowl.y1} ${cx + bowl.half} ${bowl.y1 - 34} L${cx + bowl.half} ${bowl.y0} Z`;
    const domePath = `M${cx - lid.half} ${lid.y1} L${cx - lid.half} ${lid.y0 + 40} Q${cx - lid.half} ${lid.y0} ${cx - lid.half + 44} ${lid.y0} L${cx + lid.half - 44} ${lid.y0} Q${cx + lid.half} ${lid.y0} ${cx + lid.half} ${lid.y0 + 40} L${cx + lid.half} ${lid.y1} Z`;
    const back = [
      shell(L, u), panels(L, u),
      svg('path', { d: domePath, fill: '#ffe9cf', 'fill-opacity': 0.05, stroke: '#ffe9cf', 'stroke-opacity': 0.35, 'stroke-width': 2 }),
      svg('path', { d: bowlPath, fill: '#1a120d', stroke: '#c5cbd2', 'stroke-width': 5 }),
      rect(cx - 13, bowl.y1 - 4, 26, 16, { rx: 3, fill: `url(#${u}-brass)` }),
      motor(L, u),
    ];
    const front = [
      svg('path', { d: domePath, fill: `url(#${u}-glass)`, 'fill-opacity': 0.6, 'pointer-events': 'none' }),
      // push switch: the lid pin presses it, so an open lid cannot run
      rect(cx + lid.half - 6, lid.y1 - 8, 20, 26, { rx: 5, fill: '#2b2f34', stroke: '#7b838b' }),
      svg('circle', { cx: cx + lid.half + 4, cy: lid.y1 + 2, r: 4.5, fill: '#ef6a5a' }),
      text(cx, L.motor.y1 - 14, '电机', 'part-tag'),
    ];
    return { back, front };
  }

  function captions(L) {
    const viewName = L.type === 'flat' ? '俯视 · 下刀盘（移开上刀）' : L.type === 'blade' ? '俯视 · 研磨杯' : '俯视 · 内刀与外刀';
    return svg('g', {}, [
      text(L.top.cx, L.top.cy - L.top.r - 13, viewName, 'part-tag'),
      text(L.loupe.cx, L.loupe.cy - L.loupe.r - 13, '放大 · 磨出来的粉', 'part-tag'),
    ]);
  }

  /** Build all static artwork for a layout at a given burr gap. */
  function build(L, u, gap, chuteGeo) {
    const maker = L.type === 'hand' ? hand : L.type === 'blade' ? blade : electric;
    const { back, front } = maker(L, u, gap, chuteGeo);
    return {
      back: [CM.machineArt.defs(u), hatch(u), ...back],
      front: [...front, captions(L)],
    };
  }

  /** Redraw only the parts whose shape depends on the burr gap. */
  function gapArt(L, u, gap) {
    if (L.track.kind === 'cone') return { selector: '.outer-ring', node: coneRing(L, u, gap) };
    if (L.track.kind === 'flat') return { selector: '.upper-burr', node: flatUpper(L, u, gap) };
    return null;
  }

  CM.grinderArt = { build, gapArt };
})();
