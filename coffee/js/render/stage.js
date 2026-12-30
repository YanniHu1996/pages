/* Stage: what every cut-away machine shares. Three layers (back SVG for the
   structure → canvas for whatever moves → front SVG for glass, labels,
   spotlight and hit boxes), a camera, and state that eases toward a target.

   A subclass sets up its own fields, then calls start(). It provides:
   build()          sets this.L ({ comps: { id: { box, label } } }) and fills both SVGs
   updateFront(dt)  moves SVG parts every frame
   draw(dt)         paints the canvas every frame */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { svg, lerp } = U;

  const VIEW = Object.freeze({ w: 1000, h: 640 });
  const LABEL_VIEW_W = 560; // stage units across at which labels stop growing
  let instances = 0;

  class Stage {
    /**
     * @param {Element} host
     * @param {object} opts { home, defaults, names, fast, labels, interactive }
     */
    constructor(host, opts) {
      this.host = host;
      this.uid = `s${++instances}`;
      this.opts = { labels: false, interactive: true, names: {}, fast: [], ...opts };
      this.home = opts.home;
      this.view = { ...opts.home };
      this.viewTween = null;
      this.state = structuredClone(opts.defaults);
      this.target = structuredClone(opts.defaults);
      this.listeners = {};
      this.time = 0;
      this.highlightId = null;
      this.hoverId = null;

      this.stage = U.html('div', { class: 'stage' });
      this.backSvg = svg('svg', { class: 'layer back', viewBox: this.viewBoxAttr(), 'aria-hidden': 'true' });
      this.canvas = U.html('canvas', { class: 'layer fluid', 'aria-hidden': 'true' });
      this.frontSvg = svg('svg', { class: 'layer front', viewBox: this.viewBoxAttr(), role: 'img' });
      this.stage.append(this.backSvg, this.canvas, this.frontSvg);
      host.appendChild(this.stage);
      if (this.opts.labels) this.stage.classList.add('show-labels');
    }

    start() {
      this.build();
      this.stopAnim = U.animate(this.stage, (dt) => this.tick(dt));
    }

    /* ---------- public API ---------- */

    on(evt, fn) {
      (this.listeners[evt] = this.listeners[evt] || []).push(fn);
    }

    emit(evt, data) {
      for (const fn of this.listeners[evt] || []) fn(data);
    }

    /** Rebuild the artwork behind a short fade. */
    swap() {
      this.stage.classList.add('swapping');
      setTimeout(() => {
        this.build();
        if (this.highlightId) this.highlight(this.highlightId, true);
        this.stage.classList.remove('swapping');
      }, 180);
    }

    setState(partial) {
      for (const [k, v] of Object.entries(partial)) {
        if (v && typeof v === 'object' && !Array.isArray(v) && this.target[k] && typeof this.target[k] === 'object') {
          this.target[k] = { ...this.target[k], ...v };
        } else {
          this.target[k] = v;
        }
      }
    }

    /** Jump to a state without easing (used when a new shot starts). */
    snap(partial) {
      this.setState(partial);
      for (const k of Object.keys(partial)) this.state[k] = structuredClone(this.target[k]);
    }

    setLabels(on) {
      this.stage.classList.toggle('show-labels', on);
    }

    /** Show the labels of a few parts without dimming the rest. */
    mark(ids) {
      for (const el of this.frontSvg.querySelectorAll('.label')) {
        if (ids.includes(el.dataset.id)) el.classList.add('on');
      }
    }

    has(id) {
      return Boolean(this.L.comps[id]);
    }

    highlight(id, instant = false) {
      this.highlightId = id && this.L.comps[id] ? id : null;
      const box = this.highlightId ? this.L.comps[this.highlightId].box : null;
      this.spotlight(box, instant);
      for (const el of this.frontSvg.querySelectorAll('.label')) {
        el.classList.toggle('on', el.dataset.id === this.highlightId);
      }
    }

    zoomTo(target, duration = 800) {
      let rect;
      if (!target || target === 'all') rect = { ...this.home };
      else if (Array.isArray(target)) rect = { x: target[0], y: target[1], w: target[2], h: target[3] };
      else if (this.L.comps[target]) {
        const [x, y, w, h] = this.L.comps[target].box;
        const pad = Math.max(w, h) * 0.9 + 60;
        rect = { x: x - pad / 2, y: y - pad / 2, w: w + pad, h: h + pad };
      } else return;
      rect = this.fitAspect(rect);
      if (duration <= 0) {
        this.view = rect;
        this.applyView();
        return;
      }
      this.viewTween = { from: { ...this.view }, to: rect, t: 0, d: duration / 1000 };
    }

    destroy() {
      this.stopAnim();
      this.stage.remove();
    }

    /* ---------- overlay: labels, spotlight, hit boxes ---------- */

    buildOverlay() {
      const front = this.frontSvg;
      const u = this.uid;
      const names = this.opts.names || {};
      // labels
      const labels = svg('g', { class: 'labels' });
      for (const [id, c] of Object.entries(this.L.comps)) {
        const name = names[id] || id;
        const [lx, ly] = c.label;
        const w = name.length * 13 + 16;
        labels.append(svg('g', { class: 'label', 'data-id': id, transform: `translate(${lx} ${ly})` }, [
          svg('g', { class: 'label-body' }, [
            svg('rect', { x: -w / 2, y: -13, width: w, height: 22, rx: 11 }),
            svg('text', { x: 0, y: 3, 'text-anchor': 'middle', text: name }),
          ]),
        ]));
      }
      // spotlight
      const mask = svg('mask', { id: `${u}-spot` }, [
        svg('rect', { x: -2000, y: -2000, width: 5000, height: 5000, fill: '#fff' }),
        svg('rect', { class: 'hole', x: 0, y: 0, width: 0, height: 0, rx: 14, fill: '#000' }),
      ]);
      const spot = svg('g', { class: 'spot' }, [
        svg('defs', {}, [mask]),
        svg('rect', { class: 'dim', x: -2000, y: -2000, width: 5000, height: 5000, mask: `url(#${u}-spot)` }),
        svg('rect', { class: 'ring', x: 0, y: 0, width: 0, height: 0, rx: 14 }),
      ]);
      // hit boxes
      const hits = svg('g', { class: 'hits' });
      if (this.opts.interactive) {
        for (const [id, c] of Object.entries(this.L.comps)) {
          const [x, y, w, h] = c.box;
          const r = svg('rect', { x, y, width: w, height: h, rx: 8, 'data-id': id, tabindex: 0, role: 'button', 'aria-label': names[id] || id });
          r.addEventListener('mouseenter', () => this.hover(id));
          r.addEventListener('mouseleave', () => this.hover(null));
          r.addEventListener('click', () => this.emit('pick', id));
          r.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              this.emit('pick', id);
            }
          });
          hits.append(r);
        }
      }
      front.append(spot, labels, hits);
      this.spotEls = { group: spot, hole: mask.querySelector('.hole'), ring: spot.querySelector('.ring') };
      this.spotRect = null;
      this.scaleLabels();
    }

    /** Labels grow with the zoom only up to a point, then keep their size. */
    scaleLabels() {
      const k = Math.min(1, this.view.w / LABEL_VIEW_W);
      for (const el of this.frontSvg.querySelectorAll('.label-body')) el.setAttribute('transform', `scale(${k.toFixed(3)})`);
    }

    hover(id) {
      this.hoverId = id;
      for (const el of this.frontSvg.querySelectorAll('.label')) {
        el.classList.toggle('hover', el.dataset.id === id);
      }
      this.stage.classList.toggle('hovering', Boolean(id));
    }

    spotlight(box, instant) {
      const { group, hole, ring } = this.spotEls;
      if (!box) {
        group.classList.remove('active');
        return;
      }
      const [x, y, w, h] = box;
      const target = { x: x - 6, y: y - 6, w: w + 12, h: h + 12 };
      const from = this.spotRect && !instant && group.classList.contains('active') ? this.spotRect : target;
      group.classList.add('active');
      this.spotTween = { from, to: target, t: 0, d: instant ? 0 : 0.5 };
      const apply = (r) => {
        for (const el of [hole, ring]) {
          el.setAttribute('x', r.x);
          el.setAttribute('y', r.y);
          el.setAttribute('width', r.w);
          el.setAttribute('height', r.h);
        }
        this.spotRect = r;
      };
      this.applySpot = apply;
      apply(from);
    }

    /* ---------- camera ---------- */

    viewBoxAttr() {
      const v = this.view;
      return `${v.x} ${v.y} ${v.w} ${v.h}`;
    }

    fitAspect(r) {
      const aspect = VIEW.w / VIEW.h;
      let { x, y, w, h } = r;
      if (w / h > aspect) {
        const nh = w / aspect;
        y -= (nh - h) / 2;
        h = nh;
      } else {
        const nw = h * aspect;
        x -= (nw - w) / 2;
        w = nw;
      }
      return { x, y, w, h };
    }

    applyView() {
      const vb = this.viewBoxAttr();
      this.backSvg.setAttribute('viewBox', vb);
      this.frontSvg.setAttribute('viewBox', vb);
      this.scaleLabels();
    }

    /** Clear the canvas and map it to stage coordinates. */
    beginCanvas() {
      const { ctx, w, h } = U.fitCanvas(this.canvas);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const sc = w / this.view.w;
      ctx.setTransform(sc, 0, 0, sc, -this.view.x * sc, -this.view.y * sc);
      return ctx;
    }

    /* ---------- per-frame update ---------- */

    tick(dt) {
      this.time += dt;
      this.ease(dt);
      if (this.viewTween) {
        const tw = this.viewTween;
        tw.t = Math.min(tw.d, tw.t + dt);
        const f = U.easeInOut(tw.d ? tw.t / tw.d : 1);
        this.view = {
          x: lerp(tw.from.x, tw.to.x, f), y: lerp(tw.from.y, tw.to.y, f),
          w: lerp(tw.from.w, tw.to.w, f), h: lerp(tw.from.h, tw.to.h, f),
        };
        this.applyView();
        if (tw.t >= tw.d) this.viewTween = null;
      }
      if (this.spotTween) {
        const tw = this.spotTween;
        tw.t = Math.min(tw.d, tw.t + dt);
        const f = U.easeInOut(tw.d ? tw.t / tw.d : 1);
        this.applySpot({
          x: lerp(tw.from.x, tw.to.x, f), y: lerp(tw.from.y, tw.to.y, f),
          w: lerp(tw.from.w, tw.to.w, f), h: lerp(tw.from.h, tw.to.h, f),
        });
        if (tw.t >= tw.d) this.spotTween = null;
      }
      this.updateFront(dt);
      this.draw(dt);
    }

    ease(dt) {
      const s = this.state;
      const t = this.target;
      const k = 1 - Math.exp(-dt * 6);
      for (const key of Object.keys(t)) {
        const tv = t[key];
        if (typeof tv === 'number') {
          s[key] = typeof s[key] === 'number' ? lerp(s[key], tv, this.opts.fast.includes(key) ? 1 - Math.exp(-dt * 14) : k) : tv;
        } else if (tv && typeof tv === 'object') {
          s[key] = s[key] || {};
          for (const [kk, vv] of Object.entries(tv)) {
            s[key][kk] = typeof vv === 'number' && typeof s[key][kk] === 'number' ? lerp(s[key][kk], vv, k) : vv;
          }
        } else {
          s[key] = tv;
        }
      }
    }
  }

  CM.Stage = Stage;
  CM.stageView = VIEW;
})();
