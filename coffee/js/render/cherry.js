/* Cherry: a cut-away coffee fruit whose layers come off as it is processed.
   On the right: the scene where it happens, the moisture left in the seed and
   the order of the steps for the chosen process. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { svg, clamp, lerp, mixRgb, rgba } = U;
  const TAU = Math.PI * 2;

  const HOME = Object.freeze({ x: 6, y: 6, w: 988, h: 632.32 });
  const FRUIT_AT = Object.freeze({ cx: 334, cy: 300 });
  const SCENE = Object.freeze({ cx: 800, cy: 196, r: 150 });
  const GAUGE = Object.freeze({ x: 652, y: 432, w: 296, h: 22, min: 5, max: 65 });
  const FLOW = Object.freeze({ x0: 646, x1: 954, y: 546 });
  const TAG_X = 52;
  const FONT = '600 12px -apple-system, "PingFang SC", sans-serif';

  const DEFAULT_STATE = Object.freeze({
    skin: 1, // 1 whole … 0 gone; the pulp comes off with it
    mucilage: 1,
    parchment: 1,
    silver: 1,
    apart: 0, // seeds move apart once nothing holds them together
    dry: 0, // the fruit shrivels
    sticky: 0, // mucilage dries to a dark, sticky coat
    ferment: 0,
    migrate: 0,
    ripe: 1,
    face: 0, // the right seed turns its flat side to us
    moisture: 60,
    tint: 0,
    days: 0,
  });

  /* Tags in the left margin: where each leader line ends, as fractions of the
     seed or the fruit. `on(s)` says how visible the layer is. */
  const TAGS = Object.freeze([
    { id: 'skin', y: 112, on: (s) => s.skin },
    { id: 'pulp', y: 166, on: (s) => s.skin },
    { id: 'mucilage', y: 220, on: (s) => clamp(s.mucilage * 1.5, 0, 1) },
    { id: 'parchment', y: 276, on: (s) => s.parchment },
    { id: 'silver', y: 334, on: (s) => clamp(s.silver * 1.4, 0, 1) },
    { id: 'seed', y: 392, on: () => 1 },
    { id: 'embryo', y: 450, on: () => 1 },
  ]);

  class Cherry extends CM.Stage {
    constructor(host, opts = {}) {
      super(host, { home: HOME, defaults: DEFAULT_STATE, names: CM.beanContent.partNames, ...opts });
      this.process = opts.process || U.state.process;
      this.scene = { id: 'pick', opts: {} };
      this.oldScene = null;
      this.sceneFade = 1;
      this.flowAt = 0;
      this.apartDrawn = 0;
      this.start();
    }

    /* ---------- public API ---------- */

    setProcess(id) {
      if (id === this.process) return;
      this.process = id;
      this.swap();
    }

    /** Change what the round frame shows, with a short cross-fade. */
    setScene(id, opts = {}) {
      const same = this.scene.id === id && JSON.stringify(this.scene.opts) === JSON.stringify(opts);
      if (same) return;
      this.oldScene = this.scene;
      this.scene = { id, opts };
      this.sceneFade = 0;
    }

    setFlow(index) {
      this.flowAt = index;
    }

    /* ---------- construction ---------- */

    build() {
      this.L = { comps: this.parts(this.target.apart) };
      const u = this.uid;
      const ring = (c) => svg('circle', { cx: c.cx, cy: c.cy, r: c.r + 5, fill: '#0d0806', stroke: `url(#${u}-chromeV)`, 'stroke-width': 4 });
      this.backSvg.replaceChildren(
        CM.machineArt.defs(u),
        svg('path', {
          d: `M${FRUIT_AT.cx + 214} ${FRUIT_AT.cy - 30} C${FRUIT_AT.cx + 270} ${FRUIT_AT.cy - 30} ${SCENE.cx - SCENE.r - 62} ${SCENE.cy} ${SCENE.cx - SCENE.r - 8} ${SCENE.cy}`,
          fill: 'none', stroke: '#e39a5b', 'stroke-opacity': 0.4, 'stroke-width': 1.4, 'stroke-dasharray': '3 6', 'stroke-linecap': 'round',
        }),
        ring(SCENE),
        svg('rect', { x: GAUGE.x - 5, y: GAUGE.y - 5, width: GAUGE.w + 10, height: GAUGE.h + 10, rx: 16, fill: '#0d0806', stroke: '#8d949c', 'stroke-width': 2 }),
      );
      this.frontSvg.replaceChildren(
        svg('path', { d: `M${SCENE.cx - 110} ${SCENE.cy - 74} A132 132 0 0 1 ${SCENE.cx - 34} ${SCENE.cy - 128}`, fill: 'none', stroke: '#fff', 'stroke-opacity': 0.28, 'stroke-width': 5, 'stroke-linecap': 'round', 'pointer-events': 'none' }),
      );
      this.frontSvg.setAttribute('aria-label', `咖啡果剖面图，${CM.bean.PROCESSES[this.process].name}`);
      this.buildOverlay();
      this.apartDrawn = this.target.apart;
    }

    /** Hit boxes and labels; those on the left seed follow it as it moves. */
    parts(apart) {
      const { cx, cy } = FRUIT_AT;
      const { SEED } = CM.cherryArt;
      const { x, k } = CM.cherryArt.seedPlace(cx, cy, -1, apart);
      const left = x - SEED.w * k;
      const at = (id, box) => [id, { box, label: [TAG_X, TAGS.find((t) => t.id === id).y] }];
      return Object.fromEntries([
        at('skin', [cx - 186, cy - 152, 78, 86]),
        at('pulp', [cx - 52, cy - 186, 104, 44]),
        at('mucilage', [left - 24 * k, cy - 62, 20 * k, 124]),
        at('parchment', [left - 11 * k, cy - 48, 15 * k, 96]),
        at('silver', [left - 3, cy - 34, 12, 68]),
        at('seed', [left + 14, cy - 58, SEED.w * k - 20, 128]),
        at('embryo', [x - 22 * k - 20, cy + 92 * k - 20, 40, 40]),
        ['whole', { box: [cx + SEED.gap + 10, cy - 136, 172, 272], label: [cx + 118, cy + 156] }],
        ['scene', { box: [SCENE.cx - SCENE.r, SCENE.cy - SCENE.r, SCENE.r * 2, SCENE.r * 2], label: [SCENE.cx, SCENE.cy + SCENE.r + 4] }],
        ['gauge', { box: [GAUGE.x - 8, GAUGE.y - 42, GAUGE.w + 16, 114], label: [GAUGE.x + GAUGE.w - 26, GAUGE.y + 60] }],
      ]);
    }

    /* ---------- per-frame update ---------- */

    updateFront(dt) {
      if (Math.abs(this.state.apart - this.apartDrawn) > 0.04) {
        this.apartDrawn = this.state.apart;
        this.L.comps = this.parts(this.apartDrawn);
        for (const el of this.frontSvg.querySelectorAll('.hits rect')) {
          const [x, y, w, h] = this.L.comps[el.dataset.id].box;
          Object.entries({ x, y, width: w, height: h }).forEach(([key, v]) => el.setAttribute(key, v));
        }
        if (this.highlightId) this.spotlight(this.L.comps[this.highlightId].box, false);
      }
      this.sceneFade = Math.min(1, this.sceneFade + dt * 1.8);
      if (this.sceneFade >= 1) this.oldScene = null;
    }

    draw() {
      const ctx = this.beginCanvas();
      CM.cherryArt.draw(ctx, FRUIT_AT.cx, FRUIT_AT.cy, this.state, this.time);
      this.drawTags(ctx);
      this.drawScene(ctx);
      this.drawGauge(ctx);
      this.drawFlow(ctx);
      if (this.state.migrate > 0.3) this.note(ctx, '示意：香气物质留在豆子里的一种说法', FRUIT_AT.cx, 560);
    }

    note(ctx, text, x, y) {
      ctx.font = FONT;
      ctx.textAlign = 'center';
      ctx.fillStyle = `rgba(243,233,220,${0.75 * this.state.migrate})`;
      ctx.fillText(text, x, y);
    }

    /** End point of a tag's leader line. */
    tagPoint(id) {
      const { cx, cy } = FRUIT_AT;
      const { SEED, LAYER, FRUIT } = CM.cherryArt;
      const s = this.state;
      const { x, k } = CM.cherryArt.seedPlace(cx, cy, -1, s.apart);
      const edge = (grow, a) => [x - (SEED.w + grow) * k * Math.pow(Math.cos(a), 0.72), cy + (SEED.h + grow) * k * Math.sin(a)];
      switch (id) {
        case 'skin': return [cx - (FRUIT.rx * (1 - 0.115 * s.dry) - 5) * 0.8, cy - (FRUIT.ry * (1 - 0.185 * s.dry) - 5) * 0.6];
        case 'pulp': return [cx - FRUIT.rx * (0.86 - 0.08 * s.dry), cy - 62];
        case 'mucilage': return edge(LAYER.mucilage - 6, -0.28);
        case 'parchment': return edge(LAYER.parchment - 2.5, -0.08);
        case 'silver': return edge(LAYER.silver - 0.5, 0.16);
        case 'seed': return [x - SEED.w * k * 0.72, cy + 52];
        default: return [x - 22 * k, cy + 96 * k];
      }
    }

    drawTags(ctx) {
      const { partNames } = CM.beanContent;
      ctx.font = FONT;
      ctx.textAlign = 'center';
      for (const t of TAGS) {
        const on = clamp(t.on(this.state), 0, 1);
        if (on < 0.03) continue;
        const [x, y] = this.tagPoint(t.id);
        const from = TAG_X + partNames[t.id].length * 6.5 + 6;
        ctx.globalAlpha = on;
        ctx.strokeStyle = 'rgba(255,236,214,0.42)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(from, t.y - 1);
        ctx.lineTo(Math.min(from + 26, x - 12), t.y - 1);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.fillStyle = '#fff3e2';
        ctx.beginPath();
        ctx.arc(x, y, 2.6, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,236,214,0.72)';
        ctx.fillText(partNames[t.id], TAG_X, t.y + 3);
      }
      ctx.globalAlpha = 1;
    }

    drawScene(ctx) {
      const paint = ({ id, opts }, alpha) => {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(SCENE.cx, SCENE.cy);
        CM.cherryScenes.SCENES[id](ctx, this.time, { ...opts, dry: this.state.dry });
        ctx.restore();
      };
      ctx.save();
      ctx.beginPath();
      ctx.arc(SCENE.cx, SCENE.cy, SCENE.r, 0, TAU);
      ctx.clip();
      if (this.oldScene) paint(this.oldScene, 1);
      paint(this.scene, this.sceneFade);
      ctx.restore();
    }

    drawGauge(ctx) {
      const { moisture, days } = this.state;
      const { x, y, w, h, min, max } = GAUGE;
      const X = (v) => x + ((clamp(v, min, max) - min) / (max - min)) * w;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 11);
      ctx.clip();
      ctx.fillStyle = 'rgba(255,228,196,0.07)';
      ctx.fillRect(x, y, w, h);
      const wet = clamp((moisture - 11) / 45, 0, 1);
      const g = ctx.createLinearGradient(x, 0, X(moisture), 0);
      g.addColorStop(0, '#c9a56a');
      g.addColorStop(1, rgba(mixRgb([201, 165, 106], [95, 179, 255], wet)));
      ctx.fillStyle = g;
      ctx.fillRect(x, y, X(moisture) - x, h);
      ctx.restore();
      // the level at which beans keep
      ctx.fillStyle = 'rgba(92,201,139,0.35)';
      ctx.fillRect(X(10), y, X(12) - X(10), h);
      ctx.font = FONT;
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(243,233,220,0.75)';
      ctx.fillText('豆子含水', x, y - 14);
      ctx.fillStyle = '#fff3e2';
      ctx.font = '700 17px "SF Mono", Menlo, monospace';
      ctx.fillText(`${moisture.toFixed(0)}%`, x + 58, y - 13);
      ctx.textAlign = 'right';
      ctx.font = FONT;
      ctx.fillStyle = 'rgba(243,233,220,0.75)';
      ctx.fillText(days >= 0.6 ? `采下后约 ${Math.round(days)} 天` : '刚采下', x + w, y - 14);
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(243,233,220,0.45)';
      ctx.font = '11px "SF Mono", Menlo, monospace';
      for (const v of [20, 30, 40, 50, 60]) ctx.fillText(v, X(v), y + h + 20);
      ctx.fillStyle = 'rgba(92,201,139,0.95)';
      ctx.font = FONT;
      ctx.textAlign = 'left';
      ctx.fillText('↑ 10–12%：可以存放', X(11) - 4, y + h + 38);
    }

    /** The steps of this process in order, with the current one lit. */
    drawFlow(ctx) {
      const steps = CM.beanContent.FLOWS[this.process];
      const { x0, x1, y } = FLOW;
      const X = (i) => lerp(x0 + 12, x1 - 12, i / (steps.length - 1));
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255,228,196,0.18)';
      ctx.beginPath();
      ctx.moveTo(X(0), y);
      ctx.lineTo(X(steps.length - 1), y);
      ctx.stroke();
      ctx.strokeStyle = '#e39a5b';
      ctx.beginPath();
      ctx.moveTo(X(0), y);
      ctx.lineTo(X(this.flowAt), y);
      ctx.stroke();
      ctx.textAlign = 'center';
      steps.forEach((name, i) => {
        const now = i === this.flowAt;
        const pulse = now ? 1 + 0.18 * Math.sin(this.time * 4) : 1;
        ctx.fillStyle = i <= this.flowAt ? '#e39a5b' : '#3a2a1e';
        ctx.beginPath();
        ctx.arc(X(i), y, (now ? 8 : 5) * pulse, 0, TAU);
        ctx.fill();
        ctx.font = now ? '700 13px -apple-system, "PingFang SC", sans-serif' : FONT;
        ctx.fillStyle = now ? '#fff3e2' : i < this.flowAt ? 'rgba(243,233,220,0.7)' : 'rgba(243,233,220,0.45)';
        ctx.fillText(name, X(i), y + 27);
      });
    }
  }

  CM.Cherry = Cherry;
})();
