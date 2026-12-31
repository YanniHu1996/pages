/* Brewer: a cut-away dripper, French press, AeroPress or cold-brew jar.
   Liquid levels, colour and drips come from a simulated brew; the two round
   frames on the right show single grains, and the bed from above or a clock. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { clamp, lerp, rgba, mixRgb, hexToRgb } = U;
  const TAU = Math.PI * 2;

  const HOME = Object.freeze({ x: 14, y: 14, w: 976, h: 624.64 });
  const DEFAULT_STATE = Object.freeze({
    time: 0, // s into the brew
    span: 180, // s the whole brew takes
    pour: 0, // 0 kettle away … 1 pouring
    pool: 0, // g of free water above the bed (or in the vessel)
    soaked: 0, // 0 dry grounds … 1 wet through
    out: 0, // g in the server or mug
    flow: 0, // g/s leaving the bed
    conc: 0, // % solids around the grounds
    strength: 0, // % solids in the finished coffee
    done: 0, // 0 … 1 share of what this brew will extract
    poured: 0, // g on the scale
    gas: 0, // bloom activity
    crust: 0, // immersion: grounds still floating
    press: 0, // plunger, 0 up … 1 down
    high: 0, // g, highest water level so far (leaves grounds on the paper)
    channel: 0, // water running down the wall
    clog: 0, // dust sealing the paper
    grounds: 1, // 0 no coffee in the brewer yet
    paper: 1,
    roast: 0.35,
  });

  const WEAK = hexToRgb('#c98a3a');
  const MIDDLE = hexToRgb('#7a3d16');
  const STRONG = hexToRgb('#2a130a');
  const WATER = [206, 226, 240];
  const PAPER = [246, 238, 224];
  const FLAVOURS = Object.freeze([hexToRgb('#ffd166'), hexToRgb('#f4a261'), hexToRgb('#8a5a44')]);
  const MAX_MOTES = 170;
  const LIFT = 128; // how far the cold-brew core is pulled out
  const FRIDGE_MAX = 10; // °C, a cold brew above this stands on the table

  /** Colour and opacity of coffee at a strength in % solids. */
  function brewColor(conc) {
    const f = clamp(conc / 2.2, 0, 1);
    const base = f < 0.45 ? mixRgb(WEAK, MIDDLE, f / 0.45) : mixRgb(MIDDLE, STRONG, (f - 0.45) / 0.55);
    const thin = clamp(conc / 0.25, 0, 1);
    return { rgb: mixRgb(WATER, base, thin), alpha: lerp(0.3, 0.93, clamp(conc / 1.3, 0, 1)) };
  }
  const brewFill = (conc) => {
    const { rgb, alpha } = brewColor(conc);
    return rgba(rgb, alpha);
  };

  class Brewer extends CM.Stage {
    constructor(host, opts = {}) {
      super(host, { home: HOME, defaults: DEFAULT_STATE, fast: ['pool', 'out', 'poured', 'time'], ...opts });
      this.method = opts.method || 'pourover';
      this.rand = U.rng(5);
      this.sim = CM.filter.simulateBrew({ method: this.method });
      this.start();
    }

    setMethod(id) {
      if (id === this.method) return;
      this.method = id;
      this.sim = CM.filter.simulateBrew({ method: id });
      this.swap();
    }

    /** Use the dose, grain sizes and roast of this simulated brew. */
    setBrew(sim) {
      this.sim = sim;
      this.setState({ roast: sim.params.roast });
      this.grainSet = this.pickGrains();
    }

    /* ---------- construction ---------- */

    build() {
      this.L = CM.brewerLayouts.layout(this.method);
      this.opts.names = CM.filterContent.namesFor(this.method);
      const art = CM.brewerArt.build(this.L, this.uid);
      this.handles = art.handles;
      this.backSvg.replaceChildren(...art.back);
      this.frontSvg.replaceChildren(...art.front);
      this.frontSvg.setAttribute('aria-label', `${CM.filter.METHODS[this.method].name}剖面图`);
      this.buildOverlay();
      this.kettle = 0;
      this.motes = [];
      this.drops = [];
      this.dripDebt = 0;
      this.speckles = this.makeSpeckles();
      this.grainSet = this.pickGrains();
    }

    makeSpeckles() {
      const r = U.rng(12);
      return Array.from({ length: 520 }, () => ({ u: r() * 2 - 1, v: r(), tone: r(), size: 1.3 + r() * 2.4, drift: r() }));
    }

    /** Six grains for the close-up, from dust to boulder, with their final yield. */
    pickGrains() {
      const { classes } = this.sim.result;
      const total = classes.reduce((s, c) => s + c.mass, 0);
      let acc = 0;
      const at = (f) => {
        acc = 0;
        return classes.find((c) => (acc += c.mass) >= f * total) || classes[classes.length - 1];
      };
      const middle = at(0.5);
      const spots = [
        { c: at(0.93), x: -52, y: -34 }, { c: middle, x: 66, y: -64 }, { c: at(0.62), x: 58, y: 54 },
        { c: at(0.3), x: -44, y: 74 }, { c: at(0.18), x: 8, y: 112 }, { c: at(0.4), x: -8, y: 24 },
      ];
      const dust = classes.find((c) => c.d >= 45) || classes[0];
      const r = U.rng(3);
      const shape = (n) => Array.from({ length: n }, (_, i) => {
        const a = (i / n) * TAU;
        const q = 0.82 + r() * 0.3;
        return [Math.cos(a) * q, Math.sin(a) * q * 0.9];
      });
      const grains = spots.map(({ c, x, y }) => ({
        x, y, ey: c.ey, r: clamp(36 * Math.pow(c.d / middle.d, 0.9), 9, 62), shape: shape(11), tone: r(),
      }));
      const fines = Array.from({ length: 13 }, () => {
        const a = r() * TAU;
        const d = 40 + r() * 96;
        return { x: Math.cos(a) * d, y: Math.sin(a) * d, ey: dust.ey, r: 2.6 + r() * 2, shape: shape(6), tone: r(), dust: true };
      });
      return [...fines, ...grains];
    }

    /* ---------- per-frame update ---------- */

    updateFront(dt) {
      const s = this.state;
      const { kettle, weight, timer, lid, fridge, table } = this.handles;
      if (lid) lid.setAttribute('transform', `translate(0 ${(-LIFT * s.press).toFixed(1)})`);
      if (fridge) {
        const chilled = this.sim.params.temp <= FRIDGE_MAX;
        fridge.setAttribute('display', chilled ? 'inline' : 'none');
        table.setAttribute('display', chilled ? 'none' : 'inline');
      }
      if (!kettle) return;
      this.kettle += (s.pour - this.kettle) * (1 - Math.exp(-dt * 7));
      const { x } = this.pourPoint();
      const away = 1 - this.kettle;
      kettle.setAttribute('transform', `translate(${(x - away * 46).toFixed(1)} ${(this.L.kettle.tipY - away * 16).toFixed(1)}) rotate(${(-6 * away).toFixed(1)}) scale(0.92)`);
      kettle.setAttribute('opacity', (0.35 + 0.65 * this.kettle).toFixed(2));
      weight.textContent = `${Math.round(s.poured)} g`;
      timer.textContent = `${Math.floor(s.time / 60)}:${String(Math.floor(s.time % 60)).padStart(2, '0')}`;
    }

    /** Where the stream lands: slow circles, or stuck near the wall. */
    pourPoint() {
      const { channel } = this.state;
      const spiral = 12 + 34 * (0.5 - 0.5 * Math.cos(this.time * 0.8));
      const r = lerp(spiral, 62, channel);
      const a = lerp(1, 0, channel) * this.time * 3.6 + channel * Math.PI;
      return { x: this.L.cx + Math.cos(a) * r, r, a };
    }

    draw(dt) {
      const ctx = this.beginCanvas();
      const { method } = this.L; // the drawn brewer; this.method may already be the next one
      if (method === 'pourover') this.drawDripper(ctx, dt);
      if (method === 'frenchpress') this.drawPress(ctx);
      if (method === 'aeropress') this.drawAeropress(ctx, dt);
      if (method === 'coldbrew') this.drawJar(ctx);
      this.drawGrains(ctx, dt);
      if (method === 'pourover') this.drawTopView(ctx);
      else this.drawClock(ctx);
    }

    groundRgb(wet) {
      const dry = CM.grains.roastRgb(this.state.roast);
      return mixRgb(dry, [30, 15, 8], 0.6 * wet);
    }

    /** Fill the clipped area with a grain texture. */
    texture(ctx, box, wet, count = 260) {
      const base = this.groundRgb(wet);
      ctx.fillStyle = rgba(base);
      ctx.fillRect(box.x, box.y, box.w, box.h);
      for (let i = 0; i < count; i++) {
        const p = this.speckles[i];
        ctx.fillStyle = p.tone < 0.5 ? rgba(mixRgb(base, [255, 214, 160], 0.22)) : rgba(mixRgb(base, [0, 0, 0], 0.3));
        ctx.fillRect(box.x + ((p.u + 1) / 2) * box.w, box.y + p.v * box.h, p.size, p.size);
      }
    }

    /* ---------- pour-over ---------- */

    drawDripper(ctx, dt) {
      const { cx, cone: c } = this.L;
      const s = this.state;
      const { dose } = this.sim.params;
      const half = (h) => h * c.slope;
      const full = c.apex - c.top;
      const swell = 1 + 0.16 * s.soaked + 0.1 * s.gas;
      const bed = CM.brewerLayouts.bedHeight(dose) * s.grounds;
      const surface = CM.brewerLayouts.surfaceHeight(dose, s.pool, c) * (s.grounds > 0.5 ? 1 : 0);
      const high = CM.brewerLayouts.surfaceHeight(dose, s.high, c);
      const triangle = (h) => {
        ctx.beginPath();
        ctx.moveTo(cx, c.apex);
        ctx.lineTo(cx - half(h), c.apex - h);
        ctx.lineTo(cx + half(h), c.apex - h);
        ctx.closePath();
      };
      if (s.paper > 0.05) {
        ctx.globalAlpha = s.paper;
        triangle(full + 10);
        ctx.fillStyle = rgba(mixRgb(PAPER, [186, 150, 108], 0.3 * s.soaked), 0.2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      // grounds left on the paper by the highest water level
      if (s.grounds > 0.5 && high > bed + 6) {
        ctx.fillStyle = rgba(this.groundRgb(1), 0.85);
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(cx + side * half(bed * 0.8), c.apex - bed * 0.8);
          ctx.lineTo(cx + side * half(high), c.apex - high);
          ctx.lineTo(cx + side * (half(high) - 4), c.apex - high + 1);
          ctx.lineTo(cx + side * (half(bed) - 13), c.apex - bed + 4);
          ctx.fill();
        }
      }
      if (surface > bed + 0.5) {
        ctx.save();
        triangle(surface);
        ctx.clip();
        ctx.fillStyle = brewFill(Math.max(s.conc, s.soaked * 0.2));
        ctx.fillRect(cx - 130, c.apex - surface, 260, surface);
        // grounds stirred up by the stream
        if (s.pour > 0.3) this.drawStirred(ctx, bed, surface);
        ctx.restore();
        ctx.strokeStyle = 'rgba(255,236,210,0.55)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let x = -half(surface); x <= half(surface); x += 5) ctx.lineTo(cx + x, c.apex - surface + Math.sin(x * 0.16 + this.time * 6) * (0.4 + s.pour * 1.3));
        ctx.stroke();
      }
      if (s.grounds > 0.02) this.drawBed(ctx, bed * Math.min(1.2, swell), half);
      if (s.channel > 0.05) this.drawChannel(ctx, bed, surface, half);
      // paper on top of everything it holds
      if (s.paper > 0.05) {
        ctx.globalAlpha = s.paper;
        ctx.strokeStyle = rgba(mixRgb(PAPER, [168, 122, 78], 0.55 * s.soaked));
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx - half(full + 12), c.top - 12);
        ctx.lineTo(cx, c.apex);
        ctx.lineTo(cx + half(full + 12), c.top - 12);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      if (s.clog > 0.05) this.drawClog(ctx, half);
      this.drawServer(ctx);
      this.drawDrips(ctx, dt, c.apex + 6, this.serverLevel());
      this.drawPour(ctx, c.apex - Math.max(surface, bed), 'rgba(214,233,246,0.92)');
      if (s.gas > 0.03 && s.grounds > 0.5) this.drawBloom(ctx, Math.max(surface, bed), half);
    }

    drawBed(ctx, h, half) {
      const { cx, cone: c } = this.L;
      const s = this.state;
      const dome = 9 * s.gas;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, c.apex);
      ctx.lineTo(cx - half(h), c.apex - h);
      ctx.quadraticCurveTo(cx, c.apex - h - dome * 2 + (1 - s.gas) * 3 * s.soaked, cx + half(h), c.apex - h);
      ctx.closePath();
      ctx.clip();
      const box = { x: cx - half(h), y: c.apex - h - dome, w: half(h) * 2, h: h + dome };
      this.texture(ctx, box, s.soaked > 0.98 ? 1 : 0, 330);
      if (s.soaked > 0.01 && s.soaked <= 0.98) {
        // the wetting front sinks from the top
        const front = c.apex - h - dome + (h + dome) * s.soaked;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx - 90, box.y);
        for (let x = -90; x <= 90; x += 6) ctx.lineTo(cx + x, front + Math.sin(x * 0.19) * 6 + Math.sin(x * 0.07 + 1) * 5);
        ctx.lineTo(cx + 90, box.y);
        ctx.clip();
        this.texture(ctx, box, 1, 330);
        ctx.restore();
      }
      // coffee threading down between the grains
      if (s.flow > 0.03) {
        ctx.strokeStyle = 'rgba(214,148,84,0.35)';
        ctx.lineWidth = 1.1;
        for (let i = 0; i < 9; i++) {
          const u = (i - 4) / 4.5;
          const y0 = ((this.time * (24 + s.flow * 26) + i * 37) % 60) - 30;
          ctx.beginPath();
          for (let k = 0; k <= 5; k++) {
            const f = clamp(1 - (k / 5) * 0.5 - (y0 + 30) / 120, 0.05, 1);
            ctx.lineTo(cx + u * half(h * f) + Math.sin(k + i) * 3, c.apex - h * f);
          }
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    drawStirred(ctx, bed, surface) {
      const { cx, cone: c } = this.L;
      const { x } = this.pourPoint();
      ctx.fillStyle = rgba(this.groundRgb(1), 0.8);
      for (let i = 0; i < 90; i++) {
        const p = this.speckles[i + 330];
        const a = this.time * (2 + p.drift * 3) + p.tone * TAU;
        const y = c.apex - lerp(bed, surface, (p.v * 0.8 + 0.1 * Math.sin(a)) * this.state.pour);
        const reach = 14 + 60 * p.drift;
        ctx.fillRect(clamp(x + Math.cos(a) * reach, cx - 112, cx + 112), y, p.size, p.size);
      }
    }

    drawBloom(ctx, h, half) {
      const { cx, cone: c } = this.L;
      const { gas } = this.state;
      const n = Math.round(44 * gas);
      for (let i = 0; i < n; i++) {
        const p = this.speckles[i];
        const life = (this.time * (0.5 + p.drift * 0.7) + p.tone) % 1;
        const r = (1.5 + p.size * 1.7) * Math.min(1, life * 1.7);
        const x = cx + p.u * half(h) * 0.86;
        const y = c.apex - h - 5 * gas - life * 3;
        ctx.globalAlpha = life > 0.86 ? (1 - life) / 0.14 : 1;
        ctx.fillStyle = 'rgba(190,130,76,0.5)';
        ctx.strokeStyle = 'rgba(255,226,186,0.85)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
        ctx.stroke();
        // escaped gas drifts up
        ctx.fillStyle = 'rgba(255,240,220,0.3)';
        ctx.beginPath();
        ctx.arc(x + Math.sin(this.time * 2 + i) * 5, y - 14 - life * 46, 1.4 + 1.6 * (1 - life), 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    drawChannel(ctx, bed, surface, half) {
      const { cx, cone: c } = this.L;
      const { channel } = this.state;
      ctx.save();
      ctx.globalAlpha = channel;
      ctx.strokeStyle = 'rgba(206,226,240,0.85)';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - half(surface) + 7, c.apex - surface + 4);
      ctx.lineTo(cx - half(26) + 4, c.apex - 26);
      ctx.lineTo(cx, c.apex - 4);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (let i = 0; i < 6; i++) {
        const f = (this.time * 0.9 + i / 6) % 1;
        const h = lerp(surface, 8, f);
        ctx.beginPath();
        ctx.arc(cx - half(h) + 6, c.apex - h, 1.8, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    drawClog(ctx, half) {
      const { cx, cone: c } = this.L;
      const { clog } = this.state;
      ctx.fillStyle = 'rgba(255,190,110,0.95)';
      for (let i = 0; i < 130 * clog; i++) {
        const p = this.speckles[i + 200];
        const h = 6 + p.v * 60;
        const side = p.u < 0 ? -1 : 1;
        ctx.fillRect(cx + side * (half(h) - 3 - p.drift * 5), c.apex - h, 1.9, 1.9);
      }
    }

    drawPour(ctx, y, color) {
      if (this.kettle < 0.25 || this.state.pour < 0.2) return;
      const { x } = this.pourPoint();
      const y0 = this.L.kettle.tipY + 5;
      ctx.strokeStyle = color;
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let k = 0; k <= 8; k++) ctx.lineTo(x + Math.sin(k * 0.9 + this.time * 14) * 0.5 * (k / 8), lerp(y0, y, k / 8));
      ctx.stroke();
      ctx.strokeStyle = 'rgba(235,246,255,0.7)';
      ctx.lineWidth = 1.2;
      const ring = (this.time * 2) % 1;
      ctx.globalAlpha = 1 - ring;
      ctx.beginPath();
      ctx.ellipse(x, y, 4 + ring * 20, 1.5 + ring * 4, 0, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
      this.steam(ctx, x, y - 8, 0.5);
    }

    steam(ctx, x, y, level) {
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const f = (this.time * 0.35 + i / 3) % 1;
        ctx.strokeStyle = `rgba(255,255,255,${0.16 * level * Math.sin(f * Math.PI)})`;
        ctx.lineWidth = 5;
        ctx.beginPath();
        for (let k = 0; k <= 5; k++) ctx.lineTo(x - 26 + i * 26 + Math.sin(k * 0.9 + this.time * 1.4 + i) * 6, y - f * 50 - k * 7);
        ctx.stroke();
      }
    }

    serverLevel() {
      const s = this.L.server;
      return s.y1 - 5 - (s.y1 - s.y0 - 46) * clamp(this.state.out / s.full, 0, 1);
    }

    drawServer(ctx) {
      const { cx, server: s } = this.L;
      const { out, strength } = this.state;
      if (out < 0.5) return;
      this.liquid(ctx, { x: cx - s.half + 3, y: this.serverLevel(), w: s.half * 2 - 6, y1: s.y1 - 3, r: 12 }, strength, 0.6);
    }

    /** A body of coffee with a softly moving surface. */
    liquid(ctx, { x, y, w, y1, r = 6 }, conc, waves = 0.5) {
      if (y1 - y < 0.5) return;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y - 3, w, y1 - y + 3, [0, 0, r, r]);
      ctx.clip();
      ctx.fillStyle = brewFill(conc);
      ctx.beginPath();
      ctx.moveTo(x, y1);
      for (let k = 0; k <= 24; k++) ctx.lineTo(x + (w * k) / 24, y + Math.sin(k * 0.8 + this.time * 3) * waves);
      ctx.lineTo(x + w, y1);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,232,200,0.4)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let k = 0; k <= 24; k++) ctx.lineTo(x + (w * k) / 24, y + Math.sin(k * 0.8 + this.time * 3) * waves);
      ctx.stroke();
      ctx.restore();
    }

    /** A thin stream when it runs, single drops when it slows. */
    drawDrips(ctx, dt, y0, y1) {
      const { flow, conc } = this.state;
      const { cx } = this.L;
      const color = rgba(brewColor(Math.max(0.5, conc)).rgb, 0.95);
      if (flow > 0.9) {
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.min(5.5, 1.6 + flow * 1.1);
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let k = 0; k <= 7; k++) ctx.lineTo(cx + Math.sin(k + this.time * 10) * 0.6, lerp(y0, y1, k / 7));
        ctx.stroke();
      } else if (flow > 0.015) {
        this.dripDebt += dt * (1.2 + flow * 9);
        if (this.dripDebt > 1) {
          this.dripDebt %= 1;
          this.drops.push({ y: y0, v: 0 });
        }
      }
      ctx.fillStyle = color;
      this.drops = this.drops.map((d) => ({ y: d.y + d.v * dt, v: d.v + 900 * dt })).filter((d) => d.y < y1);
      for (const d of this.drops) {
        ctx.beginPath();
        ctx.ellipse(cx, d.y, 2.4, 3.6, 0, 0, TAU);
        ctx.fill();
      }
    }

    /* ---------- immersion ---------- */

    /** Grounds hanging in the liquid: float at first, then sink. */
    drawSuspended(ctx, box, count, wet = 1) {
      const { crust } = this.state;
      const base = this.groundRgb(wet);
      for (let i = 0; i < count; i++) {
        const p = this.speckles[i];
        const floating = p.v < crust;
        const depth = floating ? p.drift * 0.1 : lerp(0.96 - p.drift * 0.13, p.v, crust * 0.8);
        const y = box.y + box.h * depth + Math.sin(this.time * (0.6 + p.drift) + i) * 2.4;
        const x = box.x + ((p.u + 1) / 2) * box.w + Math.cos(this.time * (0.3 + p.tone * 0.4) + i) * 2;
        ctx.fillStyle = rgba(p.tone < 0.4 ? mixRgb(base, [255, 214, 160], 0.2) : base);
        ctx.fillRect(x, y, p.size + 0.8, p.size + 0.8);
      }
    }

    drawPress(ctx) {
      const { cx, pot: p, full, mesh } = this.L;
      const s = this.state;
      const inner = { x: cx - p.half + 3, w: p.half * 2 - 6 };
      const y1 = p.y1 - 4;
      const top = y1 - clamp((s.pool / full.grams) * full.height, 0, 240);
      const plate = lerp(Math.min(mesh.up, top - 14), mesh.down, s.press);
      if (s.pool > 1) {
        this.liquid(ctx, { ...inner, y: top, y1, r: 8 }, s.conc, 0.7);
        ctx.save();
        ctx.beginPath();
        ctx.rect(inner.x, top - 10, inner.w, y1 - top + 10);
        ctx.clip();
        // grounds: a raft on top that sinks; the mesh sweeps the rest down
        const floor = Math.max(top, s.press > 0.02 ? plate + 8 : top);
        this.drawSuspended(ctx, { x: inner.x + 2, y: floor, w: inner.w - 8, h: y1 - floor }, 420);
        if (s.crust > 0.05) {
          ctx.globalAlpha = Math.min(1, s.crust * 1.4);
          ctx.beginPath();
          ctx.rect(inner.x, top - 7, inner.w, 20 * s.crust + 6);
          ctx.clip();
          this.texture(ctx, { x: inner.x, y: top - 7, w: inner.w, h: 28 }, 0.8, 150);
          ctx.globalAlpha = 1;
        }
        ctx.restore();
        // dust that slips past the mesh keeps floating
        ctx.fillStyle = 'rgba(255,196,120,0.55)';
        for (let i = 0; i < 46 * s.press; i++) {
          const q = this.speckles[i + 420];
          ctx.fillRect(inner.x + ((q.u + 1) / 2) * inner.w, top + 8 + q.v * Math.max(0, plate - top - 12) + Math.sin(this.time + i) * 3, 1.7, 1.7);
        }
        this.steam(ctx, cx, p.y0 - 44, 0.7);
      } else if (s.grounds > 0.5) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(inner.x, y1 - 46, inner.w, 46, [4, 4, 8, 8]);
        ctx.clip();
        this.texture(ctx, { x: inner.x, y: y1 - 46, w: inner.w, h: 46 }, 0);
        ctx.restore();
      }
      this.drawPlunger(ctx, plate);
    }

    drawPlunger(ctx, y) {
      const { cx, pot: p, rod } = this.L;
      const knob = y - rod;
      ctx.fillStyle = '#c9ced4';
      ctx.fillRect(cx - 3, knob, 6, y - knob);
      const g = ctx.createRadialGradient(cx - 5, knob - 5, 2, cx, knob, 17);
      g.addColorStop(0, '#6a4a36');
      g.addColorStop(1, '#130b07');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, knob, 15, 0, TAU);
      ctx.fill();
      const w = p.half - 5;
      ctx.fillStyle = '#d8dde2';
      ctx.fillRect(cx - w, y - 3, w * 2, 4);
      ctx.fillStyle = '#8b939c';
      ctx.fillRect(cx - w, y + 1, w * 2, 6);
      ctx.fillStyle = '#1b120d';
      for (let x = -w + 3; x < w - 2; x += 5) ctx.fillRect(cx + x, y + 2.5, 2.4, 3);
      ctx.strokeStyle = '#e9edf1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = -w; x <= w; x += 4) ctx.lineTo(cx + x, y + 10 + (Math.round((x + w) / 4) % 2 ? -2 : 2));
      ctx.stroke();
    }

    drawAeropress(ctx, dt) {
      const { cx, tube: t, seal, full, mug: m } = this.L;
      const s = this.state;
      const inner = { x: cx - t.half + 2, w: t.half * 2 - 4 };
      const floor = t.y1 - 2;
      const top = floor - clamp((s.pool / full.grams) * full.height, 0, 178);
      const y = lerp(seal.up, seal.down, s.press);
      const surface = Math.max(top, y + 6);
      if (s.pool > 1) {
        this.liquid(ctx, { ...inner, y: surface, y1: floor, r: 2 }, s.conc, 0.5);
        this.drawSuspended(ctx, { x: inner.x + 2, y: surface, w: inner.w - 8, h: floor - surface }, 260);
      }
      if (s.grounds > 0.5) {
        const h = lerp(s.pool > 1 ? 8 : 34, 26, s.press);
        ctx.save();
        ctx.beginPath();
        ctx.rect(inner.x, floor - h, inner.w, h);
        ctx.clip();
        this.texture(ctx, { x: inner.x, y: floor - h, w: inner.w, h }, s.soaked > 0.3 ? 1 : 0, 200);
        ctx.restore();
      }
      ctx.fillStyle = 'rgba(246,238,224,0.95)';
      ctx.fillRect(cx - t.half + 2, floor, t.half * 2 - 4, 3);
      // plunger: a tube with a rubber seal
      ctx.fillStyle = 'rgba(190,200,210,0.24)';
      ctx.strokeStyle = 'rgba(220,228,235,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.rect(cx - t.half + 9, y - 168, t.half * 2 - 18, 160);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#8b939c';
      ctx.fillRect(cx - 62, y - 174, 124, 8);
      ctx.fillStyle = '#23272b';
      ctx.beginPath();
      ctx.moveTo(inner.x, y - 10);
      ctx.lineTo(inner.x + inner.w, y - 10);
      ctx.lineTo(inner.x + inner.w - 2, y);
      ctx.quadraticCurveTo(cx, y + 10, inner.x + 2, y);
      ctx.fill();
      const level = m.y1 - 8 - (m.y1 - m.y0 - 26) * clamp(s.out / m.full, 0, 1);
      if (s.out > 1) this.liquid(ctx, { x: cx - m.half + 4, y: level, w: m.half * 2 - 8, y1: m.y1 - 9, r: 7 }, s.strength, 0.5);
      if (s.flow > 0.02) {
        ctx.strokeStyle = rgba(brewColor(Math.max(0.6, s.conc)).rgb, 0.9);
        ctx.lineWidth = s.press > 0.02 && s.press < 0.98 ? 2.6 : 1;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.moveTo(cx + i * 18, 425);
          ctx.lineTo(cx + i * 17 + Math.sin(this.time * 9 + i) * 0.8, level);
          ctx.stroke();
        }
      }
      if (s.press > 0.02 && s.press < 0.98) {
        ctx.fillStyle = 'rgba(244,194,126,0.9)';
        for (const side of [-1, 1]) {
          const bob = Math.sin(this.time * 5) * 3;
          ctx.beginPath();
          ctx.moveTo(cx + side * 78, y - 150 + bob);
          ctx.lineTo(cx + side * 78 - 8, y - 164 + bob);
          ctx.lineTo(cx + side * 78 + 8, y - 164 + bob);
          ctx.fill();
        }
      }
    }

    drawJar(ctx) {
      const { cx, jar: j, core, full } = this.L;
      const s = this.state;
      const y1 = j.y1 - 2;
      const top = y1 - clamp((s.pool / full.grams) * full.height, 0, 330);
      const inner = { x: cx - j.half + 3, w: j.half * 2 - 6 };
      if (s.pool > 1) {
        this.liquid(ctx, { ...inner, y: top, y1, r: 13 }, Math.max(0.02, s.conc * (0.35 + 0.65 * s.done)), 0.3);
        // the drink darkens from the core outwards
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(inner.x, top, inner.w, y1 - top, [0, 0, 13, 13]);
        ctx.clip();
        const { rgb } = brewColor(Math.max(0.4, s.conc));
        const haze = ctx.createLinearGradient(cx - j.half, 0, cx + j.half, 0);
        const a = clamp(s.conc / 0.9, 0, 1) * (1 - 0.6 * s.done) * (1 - s.press);
        haze.addColorStop(0, rgba(rgb, 0));
        haze.addColorStop(0.3, rgba(rgb, 0.8 * a));
        haze.addColorStop(0.7, rgba(rgb, 0.8 * a));
        haze.addColorStop(1, rgba(rgb, 0));
        ctx.fillStyle = haze;
        ctx.fillRect(inner.x, top, inner.w, y1 - top);
        for (let i = 0; i < 18; i++) {
          const p = this.speckles[i];
          const f = (this.time * 0.09 * (0.6 + p.drift) + p.tone) % 1;
          const side = p.u < 0 ? -1 : 1;
          ctx.strokeStyle = rgba(rgb, 0.35 * Math.sin(f * Math.PI) * (1 - s.press));
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(cx + side * core.half, core.y0 + 50 + p.v * 200);
          ctx.quadraticCurveTo(cx + side * (core.half + 22), core.y0 + 60 + p.v * 200 + f * 40, cx + side * (core.half + 20 + 22 * f), core.y0 + 66 + p.v * 200 + f * 90);
          ctx.stroke();
        }
        ctx.restore();
      }
      if (s.grounds < 0.5) return;
      const y0 = core.y0 - LIFT * s.press; // the core hangs from the lid
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(cx - core.half, y0, core.half * 2, core.y1 - core.y0, 8);
      ctx.clip();
      ctx.fillStyle = 'rgba(20,14,10,0.55)';
      ctx.fillRect(cx - core.half, y0, core.half * 2, core.y1 - core.y0);
      const fill = (core.y1 - core.y0) * 0.72;
      this.texture(ctx, { x: cx - core.half, y: y0 + (core.y1 - core.y0) - fill, w: core.half * 2, h: fill }, s.soaked, 420);
      ctx.restore();
      ctx.strokeStyle = 'rgba(214,221,228,0.75)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (let y = y0 + 6; y < y0 + (core.y1 - core.y0); y += 6) {
        ctx.moveTo(cx - core.half, y);
        ctx.lineTo(cx + core.half, y);
      }
      for (let x = -core.half; x <= core.half; x += 6) {
        ctx.moveTo(cx + x, y0);
        ctx.lineTo(cx + x, y0 + (core.y1 - core.y0));
      }
      ctx.globalAlpha = 0.35;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2.4;
      ctx.strokeRect(cx - core.half, y0, core.half * 2, core.y1 - core.y0);
    }

    /* ---------- round frames ---------- */

    drawGrains(ctx, dt) {
      CM.brewerViews.grains(ctx, this, dt, { FLAVOURS, MAX_MOTES, brewColor });
    }

    drawTopView(ctx) {
      CM.brewerViews.top(ctx, this, { brewFill, PAPER });
    }

    drawClock(ctx) {
      CM.brewerViews.clock(ctx, this, { brewColor });
    }
  }

  Brewer.brewColor = brewColor;
  CM.Brewer = Brewer;
})();
