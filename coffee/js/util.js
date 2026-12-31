/* Shared helpers: DOM, maths, colour, pipes, ticker, event bus. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const lerp = (a, b, f) => a + (b - a) * f;
  const smooth = (f) => f * f * (3 - 2 * f);
  const easeInOut = (f) => (f < 0.5 ? 4 * f * f * f : 1 - Math.pow(-2 * f + 2, 3) / 2);

  /** Create an SVG element with attributes and optional children. */
  function svg(tag, attrs = {}, children = []) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'text') node.textContent = v;
      else node.setAttribute(k, v);
    }
    for (const c of [].concat(children)) if (c) node.appendChild(c);
    return node;
  }

  /** Create an HTML element. */
  function html(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'text') node.textContent = v;
      else if (k === 'html') node.innerHTML = v;
      else if (k === 'class') node.className = v;
      else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v);
    }
    for (const c of [].concat(children)) {
      if (c === null || c === undefined || c === false) continue;
      node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return node;
  }

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c]);

  /* ---------- colour ---------- */

  function hexToRgb(hex) {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function mixRgb(a, b, f) {
    return [0, 1, 2].map((i) => Math.round(lerp(a[i], b[i], f)));
  }

  const rgba = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

  const TEMP_STOPS = [
    [5, hexToRgb('#3d7dff')],
    [30, hexToRgb('#47b4ff')],
    [60, hexToRgb('#b48cff')],
    [85, hexToRgb('#ff8a4c')],
    [96, hexToRgb('#ff5a2e')],
    [130, hexToRgb('#ffd2b8')],
  ];

  /** Water colour for a temperature in °C (cold blue → hot orange → steam). */
  function tempRgb(t) {
    if (t <= TEMP_STOPS[0][0]) return TEMP_STOPS[0][1];
    for (let i = 1; i < TEMP_STOPS.length; i++) {
      const [t1, c1] = TEMP_STOPS[i];
      const [t0, c0] = TEMP_STOPS[i - 1];
      if (t <= t1) return mixRgb(c0, c1, (t - t0) / (t1 - t0));
    }
    return TEMP_STOPS[TEMP_STOPS.length - 1][1];
  }

  /* ---------- pipes ---------- */

  /**
   * Build an orthogonal pipe with rounded corners from a list of points.
   * Returns the SVG path and evenly spaced samples for animating flow.
   */
  function pipe(points, radius = 10, spacing = 2) {
    const segs = [];
    let d = `M${points[0][0]} ${points[0][1]}`;
    const pts = [[...points[0]]];
    for (let i = 1; i < points.length; i++) {
      const p0 = points[i - 1];
      const p1 = points[i];
      const p2 = points[i + 1];
      if (!p2) {
        d += ` L${p1[0]} ${p1[1]}`;
        pts.push([...p1]);
        break;
      }
      const l1 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      const l2 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
      const r = Math.min(radius, l1 / 2, l2 / 2);
      const a = [p1[0] - ((p1[0] - p0[0]) / l1) * r, p1[1] - ((p1[1] - p0[1]) / l1) * r];
      const b = [p1[0] + ((p2[0] - p1[0]) / l2) * r, p1[1] + ((p2[1] - p1[1]) / l2) * r];
      d += ` L${a[0]} ${a[1]} Q${p1[0]} ${p1[1]} ${b[0]} ${b[1]}`;
      pts.push(a);
      for (let k = 1; k <= 6; k++) {
        const f = k / 6;
        pts.push([
          (1 - f) * (1 - f) * a[0] + 2 * (1 - f) * f * p1[0] + f * f * b[0],
          (1 - f) * (1 - f) * a[1] + 2 * (1 - f) * f * p1[1] + f * f * b[1],
        ]);
      }
    }
    // Resample the polyline at a fixed spacing.
    const samples = [];
    let carry = 0;
    let length = 0;
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      const l = Math.hypot(x1 - x0, y1 - y0);
      if (l === 0) continue;
      let s = carry;
      while (s <= l) {
        const f = s / l;
        samples.push([x0 + (x1 - x0) * f, y0 + (y1 - y0) * f]);
        s += spacing;
      }
      carry = s - l;
      length += l;
      segs.push(l);
    }
    samples.push([...pts[pts.length - 1]]);
    return { d, samples, length, spacing };
  }

  /** Point at distance s along a sampled pipe. */
  function pointAt(p, s) {
    const i = clamp(Math.floor(s / p.spacing), 0, p.samples.length - 1);
    return p.samples[i];
  }

  /* ---------- ticker: one rAF loop for every visible animation ---------- */

  const tasks = new Set();
  let last = 0;
  let running = false;

  function frame(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000 || 0.016));
    last = now;
    for (const task of tasks) {
      if (task.visible) {
        try {
          task.fn(dt, now / 1000);
        } catch (err) {
          console.error('[ticker]', err);
          tasks.delete(task);
        }
      }
    }
    if (tasks.size) requestAnimationFrame(frame);
    else running = false;
  }

  /** Run fn(dt, time) every frame while `element` is on screen. */
  function animate(element, fn) {
    const task = { fn, visible: !element };
    tasks.add(task);
    if (element && 'IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        for (const e of entries) task.visible = e.isIntersecting;
      }, { rootMargin: '120px' });
      io.observe(element);
      task.io = io;
    } else {
      task.visible = true;
    }
    if (!running) {
      running = true;
      last = performance.now();
      requestAnimationFrame(frame);
    }
    return () => {
      tasks.delete(task);
      if (task.io) task.io.disconnect();
    };
  }

  /* ---------- event bus + global state ---------- */

  const listeners = {};
  function on(evt, fn) {
    (listeners[evt] = listeners[evt] || []).push(fn);
    return () => { listeners[evt] = listeners[evt].filter((f) => f !== fn); };
  }
  function emit(evt, data) {
    for (const fn of listeners[evt] || []) {
      try {
        fn(data);
      } catch (err) {
        console.error(`[${evt}]`, err);
      }
    }
  }

  /* What is shown right now (as opposed to CM.cup, which is what is being made). */
  const state = { arch: 'dual', grinder: 'conical', process: 'washed', roaster: 'drum', method: 'pourover', muted: true, lastShot: null };

  /** Change one of the machine variants; listeners hear an event of the same name. */
  function setVariant(key, id) {
    if (state[key] === id) return;
    state[key] = id;
    emit(key, id);
  }
  const setArch = (id) => { if (CM.architectures.ARCHS[id]) setVariant('arch', id); };
  const setGrinder = (id) => { if (CM.grinders.TYPES[id]) setVariant('grinder', id); };

  /** Run fn safely so one broken section does not take down the page. */
  function safe(name, fn) {
    try {
      fn();
    } catch (err) {
      console.error(`[${name}]`, err);
    }
  }

  /** Seeded pseudo-random generator (mulberry32) for stable textures. */
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Seconds as m:ss. Rounded first, so that 119.7 s is 2:00 and not 1:60. */
  function clock(seconds) {
    const s = Math.round(seconds);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  /** Seconds the way someone would say them: 28 秒, 3:06 or 14 小时. */
  function duration(seconds) {
    if (seconds >= 5400) return `${Math.round(seconds / 360) / 10} 小时`;
    const s = Math.round(seconds);
    return s >= 100 ? clock(s) : `${s} 秒`;
  }

  const fmt = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d) : '–');

  /** Size a canvas to its CSS box at device pixel ratio; returns the 2D context. */
  function fitCanvas(canvas) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    return { ctx, dpr, w, h, cssW: canvas.clientWidth, cssH: canvas.clientHeight };
  }

  /** Keep a range input, its output and its filled track in sync; returns the updater. */
  function bindRange(id, outId, format, onChange) {
    const input = $(id);
    const out = $(outId);
    const update = () => {
      const v = Number(input.value);
      out.textContent = format(v);
      input.style.setProperty('--fill', `${((v - input.min) / (input.max - input.min)) * 100}%`);
      onChange(v);
    };
    input.addEventListener('input', update);
    return update;
  }

  CM.util = {
    SVG_NS, $, $$, clamp, lerp, smooth, easeInOut, svg, html, esc,
    hexToRgb, mixRgb, rgba, tempRgb, pipe, pointAt, animate, on, emit,
    state, setVariant, setArch, setGrinder, safe, rng, fmt, clock, duration, fitCanvas, bindRange,
  };
})();
