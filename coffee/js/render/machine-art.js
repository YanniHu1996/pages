/* SVG artwork of the cut-away machine: static back layer and the front
   layer (glass, gauge needles, displays, labels, hit boxes). Fluids are
   painted on a canvas sandwiched between the two. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const { svg } = CM.util;

  function defs(uid) {
    const id = (n) => `${uid}-${n}`;
    const lin = (name, stops, x2 = 0, y2 = 1, extra = {}) => svg('linearGradient', {
      id: id(name), x1: 0, y1: 0, x2, y2, ...extra,
    }, stops.map(([o, c, a = 1]) => svg('stop', { offset: o, 'stop-color': c, 'stop-opacity': a })));
    const rad = (name, stops, extra = {}) => svg('radialGradient', { id: id(name), ...extra },
      stops.map(([o, c, a = 1]) => svg('stop', { offset: o, 'stop-color': c, 'stop-opacity': a })));

    return svg('defs', {}, [
      lin('steel', [[0, '#f4f6f8'], [0.18, '#c9ced4'], [0.45, '#e9ecef'], [0.7, '#aeb4bb'], [1, '#d9dde1']], 1, 0),
      lin('steelV', [[0, '#eef1f4'], [0.5, '#b8bec5'], [1, '#8e959d']]),
      lin('band', [[0, '#dfe3e7'], [0.55, '#c3c8ce'], [1, '#9ea5ad']]),
      lin('chrome', [[0, '#5b6168'], [0.2, '#f7f9fb'], [0.38, '#9aa1a9'], [0.6, '#ffffff'], [0.8, '#7d848c'], [1, '#c8cdd2']], 1, 0),
      lin('chromeV', [[0, '#ffffff'], [0.3, '#a9b0b8'], [0.55, '#eef1f4'], [1, '#6c737b']]),
      lin('copper', [[0, '#f6c08f'], [0.25, '#d98a4e'], [0.55, '#a8582a'], [0.8, '#d4844a'], [1, '#7a3c1a']]),
      lin('copperH', [[0, '#7a3c1a'], [0.2, '#d4844a'], [0.45, '#f3b47d'], [0.7, '#b0602e'], [1, '#6e3416']], 1, 0),
      lin('brass', [[0, '#fff0b8'], [0.35, '#d8b04a'], [0.7, '#a07a22'], [1, '#e4c46a']], 1, 0),
      lin('alu', [[0, '#e7eaee'], [0.5, '#b9c0c8'], [1, '#8b939c']]),
      lin('interior', [[0, '#16100d'], [0.6, '#21170f'], [1, '#2c1e14']]),
      lin('boilerIn', [[0, '#1b120c'], [1, '#2b1b12']]),
      lin('glass', [[0, '#ffffff', 0.35], [0.12, '#ffffff', 0.06], [0.8, '#ffffff', 0.0], [0.95, '#ffffff', 0.18]], 1, 0),
      lin('bakelite', [[0, '#3b2a20'], [0.4, '#1b120d'], [1, '#0b0705']]),
      lin('wood', [[0, '#8a5532'], [0.5, '#5b331b'], [1, '#3a1e0e']]),
      lin('rubber', [[0, '#2a2a2a'], [1, '#0c0c0c']]),
      lin('dial', [[0, '#fbf6ea'], [1, '#e7dcc4']]),
      lin('lcd', [[0, '#0d1512'], [1, '#132019']]),
      lin('pcb', [[0, '#1f5a3a'], [1, '#123a25']]),
      lin('insul', [[0, '#3a3530'], [0.5, '#5a534b'], [1, '#2c2824']], 1, 0),
      lin('pitcher', [[0, '#9aa1a9'], [0.25, '#f2f4f6'], [0.5, '#b4bac1'], [0.75, '#eef1f4'], [1, '#868d95']], 1, 0),
      rad('shadow', [[0, '#000', 0.55], [1, '#000', 0]]),
      rad('glare', [[0, '#fff', 0.7], [1, '#fff', 0]], { cx: 0.35, cy: 0.3, r: 0.6 }),
      svg('pattern', { id: id('grill'), width: 10, height: 20, patternUnits: 'userSpaceOnUse' }, [
        svg('rect', { width: 10, height: 20, fill: '#2a2d31' }),
        svg('rect', { x: 2, y: 3, width: 6, height: 14, rx: 2, fill: '#0c0d0f' }),
      ]),
      svg('pattern', { id: id('brushed'), width: 300, height: 4, patternUnits: 'userSpaceOnUse' }, [
        svg('rect', { width: 300, height: 4, fill: 'transparent' }),
        svg('line', { x1: 0, y1: 1, x2: 300, y2: 1, stroke: '#fff', 'stroke-opacity': 0.12, 'stroke-width': 0.6 }),
        svg('line', { x1: 0, y1: 3, x2: 300, y2: 3, stroke: '#000', 'stroke-opacity': 0.05, 'stroke-width': 0.6 }),
      ]),
      svg('filter', { id: id('soft'), x: '-20%', y: '-20%', width: '140%', height: '140%' }, [
        svg('feGaussianBlur', { stdDeviation: 6 }),
      ]),
      svg('filter', { id: id('drop'), x: '-10%', y: '-10%', width: '130%', height: '130%' }, [
        svg('feDropShadow', { dx: 0, dy: 3, stdDeviation: 3, 'flood-color': '#000', 'flood-opacity': 0.45 }),
      ]),
      svg('filter', { id: id('inset'), x: '-5%', y: '-5%', width: '110%', height: '110%' }, [
        svg('feFlood', { 'flood-color': '#000', 'flood-opacity': 0.85, result: 'f' }),
        svg('feComposite', { in: 'f', in2: 'SourceAlpha', operator: 'out', result: 'o' }),
        svg('feGaussianBlur', { in: 'o', stdDeviation: 10, result: 'b' }),
        svg('feComposite', { in: 'b', in2: 'SourceAlpha', operator: 'in', result: 's' }),
        svg('feMerge', {}, [svg('feMergeNode', { in: 'SourceGraphic' }), svg('feMergeNode', { in: 's' })]),
      ]),
      svg('filter', { id: id('glow'), x: '-50%', y: '-50%', width: '200%', height: '200%' }, [
        svg('feGaussianBlur', { stdDeviation: 4, result: 'b' }),
        svg('feMerge', {}, [svg('feMergeNode', { in: 'b' }), svg('feMergeNode', { in: 'SourceGraphic' })]),
      ]),
    ]);
  }

  /* ---------- part painters (back layer) ---------- */

  function shell(L, u) {
    const b = L.body;
    const g = svg('g', { class: 'shell' });
    g.append(
      svg('ellipse', { cx: 510, cy: 566, rx: 470, ry: 26, fill: `url(#${u}-shadow)` }),
      // cup-warmer rail
      svg('rect', { x: b.x + 18, y: b.y - 14, width: b.w - 36, height: 8, rx: 4, fill: `url(#${u}-chromeV)` }),
      ...[0.06, 0.5, 0.94].map((f) => svg('rect', {
        x: b.x + 18 + (b.w - 36) * f - 3, y: b.y - 8, width: 6, height: 8, fill: '#8d949b',
      })),
      svg('rect', { x: b.x, y: b.y, width: b.w, height: b.h, rx: 16, fill: `url(#${u}-steel)` }),
      svg('rect', { x: b.x, y: b.y, width: b.w, height: b.h, rx: 16, fill: `url(#${u}-brushed)` }),
      svg('rect', { x: b.x + 0.5, y: b.y + 0.5, width: b.w - 1, height: b.h - 1, rx: 16, fill: 'none', stroke: '#fff', 'stroke-opacity': 0.5 }),
      // front band
      svg('rect', { x: L.band.x + 8, y: L.band.y + 8, width: L.band.w - 16, height: L.band.h - 14, rx: 10, fill: `url(#${u}-band)` }),
      svg('rect', { x: L.band.x + 8, y: L.band.y + 8, width: L.band.w - 16, height: L.band.h - 14, rx: 10, fill: `url(#${u}-brushed)` }),
      svg('line', { x1: L.band.x + 18, y1: L.band.y + L.band.h - 5, x2: L.band.x + L.band.w - 18, y2: L.band.y + L.band.h - 5, stroke: '#7e858d', 'stroke-width': 1 }),
      // plinth and feet
      svg('rect', { x: 140, y: 512, width: 740, height: 36, rx: 8, fill: '#1c1e21' }),
      svg('rect', { x: 140, y: 512, width: 740, height: 6, rx: 3, fill: '#3a3d42' }),
      svg('rect', { x: 170, y: 546, width: 46, height: 14, rx: 4, fill: `url(#${u}-rubber)` }),
      svg('rect', { x: 804, y: 546, width: 46, height: 14, rx: 4, fill: `url(#${u}-rubber)` }),
    );
    // cut-away window
    const c = L.cut;
    g.append(
      svg('rect', { x: c.x - 4, y: c.y - 4, width: c.w + 8, height: c.h + 8, rx: 12, fill: '#8a9097' }),
      svg('rect', { x: c.x, y: c.y, width: c.w, height: c.h, rx: 10, fill: `url(#${u}-interior)`, filter: `url(#${u}-inset)` }),
    );
    // faint rear-panel ribs
    for (let x = c.x + 30; x < c.x + c.w; x += 46) {
      g.append(svg('line', { x1: x, y1: c.y + 12, x2: x, y2: c.y + c.h - 12, stroke: '#ffffff', 'stroke-opacity': 0.025, 'stroke-width': 8 }));
    }
    g.append(svg('text', { x: c.x + 14, y: c.y + 20, class: 'cut-note', text: '剖面视图' }));
    return g;
  }

  function tank(L, u) {
    const t = L.tank;
    return svg('g', { class: 'tank' }, [
      svg('rect', { x: t.x, y: t.y, width: t.w, height: t.h, rx: 8, fill: '#9ad0ff', 'fill-opacity': 0.06, stroke: '#cfe8ff', 'stroke-opacity': 0.35, 'stroke-width': 2 }),
      svg('rect', { x: t.x - 4, y: t.y - 10, width: t.w + 8, height: 12, rx: 4, fill: '#2b2f34' }),
      svg('rect', { x: t.x + t.w / 2 - 14, y: t.y - 16, width: 28, height: 7, rx: 3, fill: '#3d4248' }),
      // softener cartridge
      svg('rect', { x: t.x + 12, y: t.y + 40, width: 16, height: 110, rx: 7, fill: '#e9f3ff', 'fill-opacity': 0.12, stroke: '#e9f3ff', 'stroke-opacity': 0.25 }),
      svg('text', { x: t.x + 20, y: t.y + 162, class: 'tiny', 'text-anchor': 'middle', text: '滤芯' }),
      // float switch
      svg('rect', { x: t.x + t.w - 22, y: t.y + 200, width: 4, height: 50, fill: '#6b7178' }),
      svg('rect', { x: t.x + t.w - 28, y: t.y + 236, width: 16, height: 10, rx: 4, fill: '#f2d36b' }),
    ]);
  }

  function pipeLayer(L, u, pipes) {
    const g = svg('g', { class: 'pipes' });
    for (const p of pipes) {
      if (p.wand) continue;
      const kind = p.kind || 'water';
      if (p.inner) {
        g.append(svg('path', { d: p.geo.d, fill: 'none', stroke: '#0b0806', 'stroke-width': 7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-opacity': 0.9 }));
        continue;
      }
      const metal = kind === 'drain' ? '#6f7680' : kind === 'steam' ? '#c58a5a' : '#c47a45';
      g.append(
        svg('path', { d: p.geo.d, fill: 'none', stroke: '#1a0f0a', 'stroke-width': 12, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
        svg('path', { d: p.geo.d, fill: 'none', stroke: metal, 'stroke-width': 9.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
        svg('path', { d: p.geo.d, fill: 'none', stroke: '#140c08', 'stroke-width': 5.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
      );
    }
    return g;
  }

  function boilerShape(b) {
    const r = b.orient === 'h' ? b.h / 2.6 : b.w / 2.4;
    return { x: b.x, y: b.y, w: b.w, h: b.h, r };
  }

  function boilerBack(b, u) {
    const s = boilerShape(b);
    const g = svg('g', { class: 'boiler' });
    if (b.insulated) {
      g.append(svg('rect', { x: s.x - 7, y: s.y - 7, width: s.w + 14, height: s.h + 14, rx: s.r + 6, fill: `url(#${u}-insul)` }));
    }
    g.append(
      svg('rect', { x: s.x, y: s.y, width: s.w, height: s.h, rx: s.r, fill: `url(#${u}-boilerIn)` }),
    );
    for (const coil of b.coils || []) {
      const d = CM.util.pipe(coil, 7).d;
      g.append(
        svg('path', { d, fill: 'none', stroke: '#2b2522', 'stroke-width': 7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
        svg('path', { d, fill: 'none', stroke: '#7d736c', 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
      );
    }
    return g;
  }

  function boilerFront(b, u) {
    const s = boilerShape(b);
    const grad = b.orient === 'h' ? 'copper' : 'copperH';
    const g = svg('g', { class: 'boiler-front' }, [
      svg('rect', { x: s.x, y: s.y, width: s.w, height: s.h, rx: s.r, fill: 'none', stroke: `url(#${u}-${grad})`, 'stroke-width': 7 }),
      svg('rect', { x: s.x + 5, y: s.y + 5, width: s.w - 10, height: s.h - 10, rx: Math.max(2, s.r - 5), fill: 'none', stroke: '#000', 'stroke-opacity': 0.35, 'stroke-width': 1.5 }),
    ]);
    // weld seams / end caps
    if (b.orient === 'h') {
      for (const x of [s.x + s.r * 0.9, s.x + s.w - s.r * 0.9]) {
        g.append(svg('line', { x1: x, y1: s.y - 2, x2: x, y2: s.y + 5, stroke: '#7a3c1a', 'stroke-width': 2 }));
        g.append(svg('line', { x1: x, y1: s.y + s.h - 5, x2: x, y2: s.y + s.h + 2, stroke: '#7a3c1a', 'stroke-width': 2 }));
      }
    } else {
      for (const y of [s.y + s.r * 0.8, s.y + s.h - s.r * 0.8]) {
        g.append(svg('line', { x1: s.x - 2, y1: y, x2: s.x + 5, y2: y, stroke: '#7a3c1a', 'stroke-width': 2 }));
        g.append(svg('line', { x1: s.x + s.w - 5, y1: y, x2: s.x + s.w + 2, y2: y, stroke: '#7a3c1a', 'stroke-width': 2 }));
      }
    }
    const inside = b.orient === 'v';
    g.append(svg('text', { x: s.x + s.w / 2, y: inside ? s.y + 24 : s.y + s.h + 15, class: 'part-tag', 'text-anchor': 'middle', text: b.label }));
    return g;
  }

  function pump(L, u) {
    const p = L.pump;
    const g = svg('g', { class: 'pump' }, [
      svg('rect', { x: p.x - 4, y: p.y + p.h - 4, width: p.w + 8, height: 8, rx: 3, fill: '#111' }),
      svg('rect', { x: p.x, y: p.y + 8, width: 22, height: p.h - 16, rx: 4, fill: `url(#${u}-chromeV)` }),
      svg('rect', { x: p.x + 22, y: p.y, width: 66, height: p.h, rx: 8, fill: '#1d1f22' }),
    ]);
    for (let i = 0; i < 11; i++) {
      g.append(svg('rect', { x: p.x + 26 + i * 5.6, y: p.y + 4, width: 3.6, height: p.h - 8, rx: 1.5, fill: `url(#${u}-copper)` }));
    }
    g.append(
      svg('rect', { x: p.x + 88, y: p.y + 10, width: 26, height: p.h - 20, rx: 4, fill: `url(#${u}-brass)` }),
      svg('text', { x: p.x + p.w / 2, y: p.y - 6, class: 'part-tag', 'text-anchor': 'middle', text: '振动泵' }),
    );
    return g;
  }

  function flowmeter(L, u) {
    const f = L.flowmeter;
    return svg('g', { class: 'flowmeter' }, [
      svg('circle', { cx: f.cx, cy: f.cy, r: f.r + 3, fill: '#20242a', stroke: '#596069', 'stroke-width': 1.5 }),
      svg('circle', { cx: f.cx, cy: f.cy, r: f.r - 1, fill: '#0f1215' }),
    ]);
  }

  function valves(L, u) {
    const o = L.opv;
    const c = L.check;
    const g = svg('g', { class: 'valves' });
    // over-pressure valve: brass body, spring and adjusting screw
    g.append(
      svg('rect', { x: o.cx - 9, y: o.cy - 9, width: 18, height: 18, rx: 3, fill: `url(#${u}-brass)` }),
      svg('rect', { x: o.cx - 6, y: o.cy - 34, width: 12, height: 26, rx: 2, fill: `url(#${u}-brass)`, 'fill-opacity': 0.55 }),
      svg('path', { d: `M${o.cx - 5} ${o.cy - 12} l10 -3 l-10 -3 l10 -3 l-10 -3 l10 -3 l-10 -3`, fill: 'none', stroke: '#5a4a1a', 'stroke-width': 1.6 }),
      svg('rect', { x: o.cx - 3, y: o.cy - 40, width: 6, height: 7, fill: '#8a6d1f' }),
    );
    // check valve: hex brass fitting with an arrow
    g.append(
      svg('polygon', { points: hex(c.cx, c.cy, 10), fill: `url(#${u}-brass)` }),
      svg('path', { d: `M${c.cx - 5} ${c.cy} h8 m-3 -3 l3 3 l-3 3`, fill: 'none', stroke: '#5a4a1a', 'stroke-width': 1.6 }),
    );
    return g;
  }

  function hex(cx, cy, r) {
    const pts = [];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      pts.push(`${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`);
    }
    return pts.join(' ');
  }

  function solenoid(s, u, label) {
    return svg('g', { class: 'solenoid' }, [
      svg('rect', { x: s.cx - 9, y: s.cy - 8, width: 18, height: 16, rx: 2, fill: `url(#${u}-brass)` }),
      svg('rect', { x: s.cx - 12, y: s.cy - 30, width: 24, height: 24, rx: 3, fill: '#16181b', stroke: '#3c4148' }),
      svg('rect', { x: s.cx - 8, y: s.cy - 26, width: 16, height: 16, rx: 2, fill: `url(#${u}-copper)`, 'fill-opacity': 0.6 }),
      label ? svg('text', { x: s.cx + 16, y: s.cy - 14, class: 'tiny', text: label }) : null,
    ]);
  }

  function wires(L) {
    const ex = L.extras;
    const g = svg('g', { class: 'wires', fill: 'none', stroke: '#e0a24a', 'stroke-opacity': 0.55, 'stroke-width': 1.2, 'stroke-dasharray': '3 3' });
    const pid = [L.pid.x + L.pid.w / 2, L.pid.y + L.pid.h];
    if (ex.tempProbe) {
      const [a] = ex.tempProbe;
      g.append(svg('path', { d: `M${a[0]} ${a[1]} V158 H${pid[0]} V${pid[1]}` }));
    }
    if (ex.levelProbe) {
      const [a] = ex.levelProbe;
      g.append(svg('path', { d: `M${a[0]} ${a[1]} V158 H${pid[0] - 20} V${pid[1]}` }));
    }
    if (ex.pressurestat) {
      const p = ex.pressurestat;
      g.append(svg('path', { d: `M${p.x + p.w / 2} ${p.y} V158 H${pid[0]}` }));
    }
    if (ex.thermostats) {
      ex.thermostats.forEach((t, i) => g.append(svg('path', { d: `M${t.cx - 3 + i * 6} ${t.cy - 9} V158 H286` })));
    }
    return g;
  }

  function probes(L, u) {
    const ex = L.extras;
    const g = svg('g', { class: 'probes' });
    for (const key of ['levelProbe', 'tempProbe']) {
      if (!ex[key]) continue;
      const [a, b] = ex[key];
      g.append(
        svg('line', { x1: a[0], y1: a[1] - 6, x2: b[0], y2: b[1], stroke: '#c9ced4', 'stroke-width': 3, 'stroke-linecap': 'round' }),
        svg('rect', { x: a[0] - 5, y: a[1] - 10, width: 10, height: 8, rx: 2, fill: '#2a2d31' }),
      );
    }
    if (ex.safety) {
      const s = ex.safety;
      g.append(
        svg('rect', { x: s.cx - 6, y: s.cy - 14, width: 12, height: 14, rx: 2, fill: `url(#${u}-brass)` }),
        svg('rect', { x: s.cx - 9, y: s.cy - 18, width: 18, height: 5, rx: 2, fill: `url(#${u}-brass)` }),
      );
    }
    if (ex.pressurestat) {
      const p = ex.pressurestat;
      g.append(
        svg('rect', { x: p.x, y: p.y, width: p.w, height: p.h, rx: 3, fill: '#23262a', stroke: '#4b5058' }),
        svg('circle', { cx: p.x + p.w / 2, cy: p.y + p.h / 2, r: 5, fill: `url(#${u}-chromeV)` }),
      );
    }
    if (ex.thermostats) {
      for (const t of ex.thermostats) {
        g.append(
          svg('circle', { cx: t.cx, cy: t.cy, r: 9, fill: `url(#${u}-chromeV)`, stroke: '#4b5058' }),
          svg('circle', { cx: t.cx, cy: t.cy, r: 3, fill: '#d23' }),
          svg('text', { x: t.cx - 14, y: t.cy + 4, class: 'tiny', 'text-anchor': 'end', text: t.label }),
        );
      }
    }
    if (ex.solenoid) g.append(solenoid(ex.solenoid, u, '补水阀'));
    return g;
  }

  function hxTubeBack(L, u) {
    if (!L.hxTube) return null;
    const h = L.hxTube;
    return svg('g', { class: 'hx' }, [
      svg('rect', { x: h.x, y: h.y, width: h.w, height: h.h, rx: h.h / 2, fill: '#120b07' }),
    ]);
  }

  function hxTubeFront(L, u) {
    if (!L.hxTube) return null;
    const h = L.hxTube;
    return svg('g', { class: 'hx-front' }, [
      svg('rect', { x: h.x, y: h.y, width: h.w, height: h.h, rx: h.h / 2, fill: 'none', stroke: `url(#${u}-copper)`, 'stroke-width': 4 }),
      svg('text', { x: h.x + h.w / 2, y: h.y - 6, class: 'part-tag', 'text-anchor': 'middle', text: '热交换管' }),
    ]);
  }

  function thermoblock(L, u) {
    if (!L.block) return null;
    const b = L.block;
    const g = svg('g', { class: 'block' }, [
      svg('rect', { x: b.x, y: b.y, width: b.w, height: b.h, rx: 8, fill: `url(#${u}-alu)` }),
      svg('rect', { x: b.x + 6, y: b.y + 6, width: b.w - 12, height: b.h - 12, rx: 5, fill: '#5b6168' }),
    ]);
    for (const coil of L.extras.blockCoils || []) {
      const d = CM.util.pipe(coil, 4).d;
      g.append(svg('path', { d, stroke: '#2b2522', 'stroke-width': 6, fill: 'none', 'stroke-linecap': 'round' }));
      g.append(svg('path', { d, stroke: '#7d736c', 'stroke-width': 3, fill: 'none', 'stroke-linecap': 'round' }));
    }
    g.append(svg('text', { x: b.x + b.w / 2, y: b.y + b.h + 15, class: 'part-tag', 'text-anchor': 'middle', text: '快速加热块' }));
    return g;
  }

  function pcb(L, u) {
    const p = L.extras.pcb;
    if (!p) return null;
    const g = svg('g', { class: 'pcb' }, [
      svg('rect', { x: p.x, y: p.y, width: p.w, height: p.h, rx: 4, fill: `url(#${u}-pcb)` }),
      svg('rect', { x: p.x + 10, y: p.y + 12, width: 34, height: 22, rx: 2, fill: '#111' }),
      svg('rect', { x: p.x + 54, y: p.y + 14, width: 18, height: 18, rx: 2, fill: '#222' }),
      svg('rect', { x: p.x + 84, y: p.y + 10, width: 36, height: 26, rx: 3, fill: '#d9d4c5' }),
      svg('text', { x: p.x + p.w / 2, y: p.y + p.h - 10, class: 'tiny', 'text-anchor': 'middle', text: '控制板 / 继电器' }),
    ]);
    for (let i = 0; i < 8; i++) {
      g.append(svg('line', { x1: p.x + 12 + i * 15, y1: p.y + 44, x2: p.x + 12 + i * 15, y2: p.y + 56, stroke: '#c9a24a', 'stroke-opacity': 0.6 }));
    }
    return g;
  }

  function group(L, u) {
    const gr = L.group;
    const e61 = L.extras.e61;
    const g = svg('g', { class: 'grouphead' });
    if (e61) {
      g.append(
        svg('rect', { x: gr.x - 8, y: gr.y, width: gr.w + 16, height: 30, rx: 6, fill: `url(#${u}-chrome)` }),
        svg('path', { d: `M${gr.x + 4} ${gr.y + 30} h${gr.w - 8} l-8 90 h${-(gr.w - 24)} z`, fill: `url(#${u}-chrome)` }),
        svg('rect', { x: gr.x + 6, y: gr.y + 120, width: gr.w - 12, height: 30, rx: 6, fill: `url(#${u}-chrome)` }),
        // E61 lever
        svg('rect', { x: gr.x + gr.w / 2 - 4, y: gr.y - 22, width: 8, height: 24, rx: 3, fill: `url(#${u}-chromeV)` }),
        svg('circle', { cx: gr.x + gr.w / 2, cy: gr.y - 26, r: 7, fill: '#141414' }),
      );
    } else {
      g.append(
        svg('rect', { x: gr.x, y: gr.y, width: gr.w, height: 26, rx: 4, fill: `url(#${u}-chrome)` }),
        svg('rect', { x: gr.x + 8, y: gr.y + 26, width: gr.w - 16, height: 96, rx: 6, fill: `url(#${u}-chrome)` }),
        svg('rect', { x: gr.x + 2, y: gr.y + 120, width: gr.w - 4, height: 30, rx: 6, fill: `url(#${u}-chrome)` }),
      );
    }
    // cut-away channel inside the group
    g.append(
      svg('path', { d: `M${gr.x + 18} ${gr.y + 72} h${gr.w - 36} v76 h${-(gr.w - 36)} z`, fill: '#140d09', opacity: 0.92 }),
      svg('text', { x: gr.x + gr.w / 2, y: gr.y + 17, class: 'panel-tag', 'text-anchor': 'middle', text: e61 ? 'E61 冲煮头' : '冲煮头' }),
    );
    // shower screen
    const s = L.screen;
    g.append(svg('rect', { x: s.x, y: s.y, width: s.w, height: 4, fill: '#c9ced4' }));
    for (let x = s.x + 3; x < s.x + s.w - 2; x += 4) {
      g.append(svg('rect', { x, y: s.y + 1, width: 1.4, height: 2, fill: '#2a2d31' }));
    }
    // three-way solenoid
    const t = L.threeway;
    g.append(
      svg('rect', { x: t.cx - 8, y: t.cy - 10, width: 16, height: 20, rx: 2, fill: `url(#${u}-brass)` }),
      svg('rect', { x: t.cx - 22, y: t.cy - 16, width: 14, height: 30, rx: 3, fill: '#16181b', stroke: '#3c4148' }),
    );
    return g;
  }

  function portafilter(L, u) {
    const p = L.portafilter;
    const b = L.basket;
    const g = svg('g', { class: 'portafilter' }, [
      // handle
      svg('path', { d: `M${p.x + p.w - 6} ${p.y + 12} L${p.x + p.w + 20} ${p.y + 20} L${p.x + p.w + 100} ${p.y + 46} q8 3 4 10 L${p.x + p.w + 96} ${p.y + 58} L${p.x + p.w + 16} ${p.y + 32} L${p.x + p.w - 6} ${p.y + 28} z`, fill: `url(#${u}-wood)` }),
      svg('rect', { x: p.x + p.w - 8, y: p.y + 12, width: 26, height: 16, rx: 3, fill: `url(#${u}-chromeV)` }),
      // basket holder
      svg('path', { d: `M${p.x} ${p.y} h${p.w} v8 l-6 26 h${-(p.w - 12)} l-6 -26 z`, fill: `url(#${u}-chrome)` }),
      svg('path', { d: `M${b.x} ${b.y} h${b.w} l-4 ${b.h} h${-(b.w - 8)} z`, fill: '#0e0907' }),
      // spouts
      ...L.spouts.map(([x, y]) => svg('path', { d: `M${x - 7} ${y - 16} h14 l-3 14 h-8 z`, fill: `url(#${u}-chromeV)` })),
    ]);
    return g;
  }

  function cupBack(L) {
    const c = L.cup;
    return svg('g', { class: 'cup-back' }, [
      svg('path', { d: cupPath(c), fill: '#ffffff', 'fill-opacity': 0.05 }),
    ]);
  }

  function cupPath(c) {
    return `M${c.x} ${c.y} h${c.w} l-5 ${c.h - 8} q-1 8 -9 8 h${-(c.w - 28)} q-8 0 -9 -8 z`;
  }

  function scaleAndTray(L, u) {
    const s = L.scale;
    const d = L.drip;
    return svg('g', { class: 'tray' }, [
      svg('rect', { x: d.x, y: d.y, width: d.w, height: d.h, rx: 4, fill: `url(#${u}-grill)` }),
      svg('rect', { x: d.x, y: d.y, width: d.w, height: d.h, rx: 4, fill: 'none', stroke: '#9aa1a9', 'stroke-width': 1.5 }),
      svg('rect', { x: s.x, y: s.y, width: s.w, height: s.h, rx: 3, fill: '#111316' }),
      svg('rect', { x: s.x + s.w - 40, y: s.y + 2, width: 36, height: s.h - 4, rx: 2, fill: '#0a1410' }),
    ]);
  }

  function gaugeFace(cx, cy, r, max, band, u, label) {
    const g = svg('g', { class: 'gauge' }, [
      svg('circle', { cx, cy, r: r + 4, fill: `url(#${u}-chromeV)`, filter: `url(#${u}-drop)` }),
      svg('circle', { cx, cy, r, fill: `url(#${u}-dial)` }),
    ]);
    const a0 = (-225 * Math.PI) / 180;
    const a1 = (45 * Math.PI) / 180;
    const ang = (v) => a0 + (a1 - a0) * (v / max);
    const arc = (v0, v1, rr) => {
      const p0 = [cx + rr * Math.cos(ang(v0)), cy + rr * Math.sin(ang(v0))];
      const p1 = [cx + rr * Math.cos(ang(v1)), cy + rr * Math.sin(ang(v1))];
      const large = ang(v1) - ang(v0) > Math.PI ? 1 : 0;
      return `M${p0[0]} ${p0[1]} A${rr} ${rr} 0 ${large} 1 ${p1[0]} ${p1[1]}`;
    };
    g.append(svg('path', { d: arc(band[0], band[1], r * 0.8), stroke: '#3aa76d', 'stroke-width': r * 0.12, fill: 'none' }));
    if (band[2]) g.append(svg('path', { d: arc(band[2], max, r * 0.8), stroke: '#d9534f', 'stroke-width': r * 0.12, fill: 'none' }));
    const step = max <= 3 ? 0.5 : 2;
    for (let v = 0; v <= max + 1e-9; v += step / 2) {
      const major = Math.abs(v / step - Math.round(v / step)) < 1e-6;
      const a = ang(v);
      const r0 = r * (major ? 0.68 : 0.74);
      g.append(svg('line', {
        x1: cx + r0 * Math.cos(a), y1: cy + r0 * Math.sin(a),
        x2: cx + r * 0.88 * Math.cos(a), y2: cy + r * 0.88 * Math.sin(a),
        stroke: '#3b3026', 'stroke-width': major ? 1.4 : 0.7,
      }));
      if (major) {
        g.append(svg('text', {
          x: cx + r * 0.5 * Math.cos(a), y: cy + r * 0.5 * Math.sin(a) + 3,
          class: 'gauge-num', 'text-anchor': 'middle', 'font-size': r * 0.2,
          text: Number.isInteger(v) ? v : v.toFixed(1),
        }));
      }
    }
    g.append(svg('text', { x: cx, y: cy + r * 0.66, class: 'gauge-unit', 'text-anchor': 'middle', 'font-size': r * 0.17, text: 'bar' }));
    if (label) g.append(svg('text', { x: cx + r + 10, y: cy + 4, class: 'panel-tag', text: label }));
    return { g, ang };
  }

  function panel(L, u) {
    const g = svg('g', { class: 'panel' });
    const k = L.steamKnob;
    g.append(
      svg('circle', { cx: k.cx, cy: k.cy, r: 20, fill: `url(#${u}-chromeV)`, filter: `url(#${u}-drop)` }),
      svg('circle', { cx: k.cx, cy: k.cy, r: 14, fill: '#1b1b1b' }),
      svg('rect', { x: k.cx - 2, y: k.cy - 13, width: 4, height: 10, rx: 2, fill: '#ddd' }),
      svg('text', { x: k.cx, y: k.cy + 34, class: 'panel-tag', 'text-anchor': 'middle', text: '蒸汽' }),
      // power switch + lamps
      svg('rect', { x: 286, y: 92, width: 22, height: 30, rx: 4, fill: '#1b1b1b' }),
      svg('rect', { x: 290, y: 96, width: 14, height: 12, rx: 2, fill: '#d23' }),
      svg('text', { x: 297, y: 136, class: 'panel-tag', 'text-anchor': 'middle', text: '电源' }),
    );
    if (L.extras.pid) {
      const p = L.pid;
      g.append(
        svg('rect', { x: p.x - 4, y: p.y - 4, width: p.w + 8, height: p.h + 8, rx: 6, fill: '#2a2e33' }),
        svg('rect', { x: p.x, y: p.y, width: p.w, height: p.h, rx: 3, fill: `url(#${u}-lcd)` }),
        svg('text', { x: p.x + p.w / 2, y: p.y + p.h + 18, class: 'panel-tag', 'text-anchor': 'middle', text: 'PID' }),
      );
    }
    if (L.extras.steamSwitch) {
      g.append(
        svg('rect', { x: 570, y: 92, width: 22, height: 30, rx: 4, fill: '#1b1b1b' }),
        svg('rect', { x: 574, y: 108, width: 14, height: 10, rx: 2, fill: '#555' }),
        svg('text', { x: 581, y: 136, class: 'panel-tag', 'text-anchor': 'middle', text: '蒸汽档' }),
      );
    }
    return g;
  }

  function wand(L, u, geo) {
    const d = geo.d;
    return svg('g', { class: 'wand' }, [
      svg('path', { d, fill: 'none', stroke: '#4a5057', 'stroke-width': 11, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
      svg('path', { d, fill: 'none', stroke: '#e9edf1', 'stroke-width': 8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
      svg('path', { d, fill: 'none', stroke: '#9aa1a9', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', transform: 'translate(1.6 0)' }),
      svg('rect', { x: 140, y: 156, width: 18, height: 20, rx: 4, fill: `url(#${u}-chromeV)` }),
      svg('rect', { x: 95, y: 466, width: 10, height: 12, rx: 2, fill: '#c9ced4' }),
    ]);
  }

  function pitcherBack(L, u) {
    const p = L.pitcher;
    return svg('g', { class: 'pitcher', opacity: 0 }, [
      svg('path', { d: pitcherPath(p), fill: '#2b2f34' }),
    ]);
  }

  function pitcherPath(p) {
    return `M${p.x + 6} ${p.y + 14} L${p.x} ${p.y} L${p.x + 22} ${p.y + 8} L${p.x + p.w - 8} ${p.y + 8} L${p.x + p.w - 14} ${p.y + p.h - 8} q-1 8 -9 8 L${p.x + 22} ${p.y + p.h} q-8 0 -9 -8 z`;
  }

  /* ---------- front layer ---------- */

  function tankFront(L, u) {
    const t = L.tank;
    return svg('g', { class: 'tank-front', 'pointer-events': 'none' }, [
      svg('rect', { x: t.x, y: t.y, width: t.w, height: t.h, rx: 8, fill: `url(#${u}-glass)` }),
      svg('rect', { x: t.x + 1, y: t.y + 1, width: t.w - 2, height: t.h - 2, rx: 7, fill: 'none', stroke: '#e8f4ff', 'stroke-opacity': 0.45, 'stroke-width': 1.5 }),
      svg('text', { x: t.x + t.w / 2, y: t.y + t.h + 15, class: 'part-tag', 'text-anchor': 'middle', text: '水箱' }),
    ]);
  }

  function cupFront(L, u) {
    const c = L.cup;
    return svg('g', { class: 'cup-front', 'pointer-events': 'none' }, [
      svg('path', { d: cupPath(c), fill: `url(#${u}-glass)` }),
      svg('path', { d: cupPath(c), fill: 'none', stroke: '#f2f7fb', 'stroke-opacity': 0.7, 'stroke-width': 2 }),
      svg('path', { d: `M${c.x + c.w - 3} ${c.y + 14} q24 2 22 22 q-2 18 -24 18`, fill: 'none', stroke: '#f2f7fb', 'stroke-opacity': 0.6, 'stroke-width': 5 }),
      svg('ellipse', { cx: c.x + c.w / 2, cy: c.y, rx: c.w / 2, ry: 3, fill: 'none', stroke: '#fff', 'stroke-opacity': 0.5 }),
    ]);
  }

  function pitcherFront(L, u) {
    const p = L.pitcher;
    return svg('g', { class: 'pitcher-front', opacity: 0, 'pointer-events': 'none' }, [
      svg('path', { d: pitcherPath(p), fill: 'none', stroke: `url(#${u}-pitcher)`, 'stroke-width': 5 }),
      svg('path', { d: `M${p.x + p.w - 10} ${p.y + 24} q30 4 26 40 q-4 24 -30 30`, fill: 'none', stroke: `url(#${u}-pitcher)`, 'stroke-width': 7 }),
    ]);
  }

  /** Build both SVG layers. Returns handles the Machine uses to animate. */
  function build(L, uid, pipes) {
    const u = uid;
    const back = [];
    back.push(defs(u), shell(L, u), tank(L, u), pipeLayer(L, u, pipes));
    for (const b of L.boilers) back.push(boilerBack(b, u));
    back.push(hxTubeBack(L, u), thermoblock(L, u), pcb(L, u), pump(L, u), flowmeter(L, u), valves(L, u),
      probes(L, u), wires(L), group(L, u), portafilter(L, u), cupBack(L), scaleAndTray(L, u), panel(L, u));
    const brew = gaugeFace(L.gauge.cx, L.gauge.cy, L.gauge.r, 16, [8, 10, 12], u, '冲煮压力');
    back.push(brew.g);
    let steamG = null;
    if (L.extras.steamGauge || L.arch === 'single') {
      const sg = L.steamGauge;
      steamG = gaugeFace(sg.cx, sg.cy, sg.r, 3, [1, 1.5, 2.5], u, L.arch === 'single' ? '锅炉压力' : '蒸汽压力');
      back.push(steamG.g);
    }
    const wandPipe = pipes.find((p) => p.wand);
    back.push(wand(L, u, wandPipe.geo), pitcherBack(L, u));

    const front = [];
    front.push(tankFront(L, u));
    for (const b of L.boilers) front.push(boilerFront(b, u));
    front.push(hxTubeFront(L, u), cupFront(L, u), pitcherFront(L, u));

    // flowmeter rotor
    const f = L.flowmeter;
    const rotor = svg('g', { transform: `translate(${f.cx} ${f.cy})` }, [0, 1, 2, 3].map((i) => svg('rect', {
      x: -1, y: -f.r + 2, width: 2, height: f.r * 2 - 4, fill: '#c9ced4', transform: `rotate(${i * 45})`,
    })));
    front.push(rotor);

    const needle = (cx, cy, r) => {
      const n = svg('g', { transform: `translate(${cx} ${cy})` }, [
        svg('path', { d: `M-2 6 L0 ${-r * 0.82} L2 6 z`, fill: '#b3261e' }),
        svg('circle', { r: r * 0.1, fill: '#222' }),
      ]);
      front.push(n);
      front.push(svg('circle', { cx, cy, r, fill: `url(#${u}-glare)`, 'pointer-events': 'none' }));
      return n;
    };
    const brewNeedle = needle(L.gauge.cx, L.gauge.cy, L.gauge.r);
    const steamNeedle = steamG ? needle(L.steamGauge.cx, L.steamGauge.cy, L.steamGauge.r) : null;

    let pidText = null;
    if (L.extras.pid) {
      pidText = svg('text', { x: L.pid.x + L.pid.w - 8, y: L.pid.y + 25, class: 'lcd', 'text-anchor': 'end', text: '93.0°' });
      front.push(pidText);
    }
    const scaleText = svg('text', { x: L.scale.x + L.scale.w - 7, y: L.scale.y + 9.5, class: 'lcd small', 'text-anchor': 'end', text: '0.0 g' });
    front.push(scaleText);

    return {
      back,
      front,
      handles: {
        rotor,
        brewNeedle,
        steamNeedle,
        brewAng: brew.ang,
        steamAng: steamG ? steamG.ang : null,
        pidText,
        scaleText,
      },
    };
  }

  CM.machineArt = { defs, build, boilerShape, cupPath, pitcherPath };
})();
