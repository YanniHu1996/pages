/* Machine: a cut-away espresso machine with animated fluids.
   Layers: back SVG (structure) → canvas (water, steam, coffee) → front SVG
   (glass, needles, displays, labels, spotlight, hit boxes). Drive it with
   setState(); it animates toward the state every frame. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { svg, clamp, lerp, rgba, tempRgb } = U;

  const HOME = Object.freeze({ x: 14, y: 26, w: 976, h: 624.64 });

  const DEFAULT_STATE = Object.freeze({
    pump: 0,
    pressure: 0,
    flow: 0,
    inflow: null,
    opv: 0,
    fill: 0,
    steam: 0,
    drain: 0,
    siphon: 0.25,
    brewTemp: 93,
    steamTemp: 124,
    steamPressure: 1.2,
    heat: { brew: 0.3, steam: 0.3 },
    saturation: 0,
    extracted: 0,
    channel: 0,
    weight: 0,
    crema: { color: 'rgb(176, 108, 52)', thickness: 4, tiger: 0.8 },
    pitcher: 0,
    milk: { level: 0.45, temp: 5, foam: 0, coarse: 0, swirl: 0 },
    tankLevel: 0.72,
    portafilter: 1,
    cupVisible: 1,
  });

  const STREAM_COLORS = [
    [0, U.hexToRgb('#1e0d06')],
    [0.35, U.hexToRgb('#5a2a11')],
    [0.7, U.hexToRgb('#9a5a26')],
    [1, U.hexToRgb('#d6a062')],
  ];

  function streamColor(f) {
    for (let i = 1; i < STREAM_COLORS.length; i++) {
      if (f <= STREAM_COLORS[i][0]) {
        const [f0, c0] = STREAM_COLORS[i - 1];
        const [f1, c1] = STREAM_COLORS[i];
        return U.mixRgb(c0, c1, (f - f0) / (f1 - f0));
      }
    }
    return STREAM_COLORS[STREAM_COLORS.length - 1][1];
  }

  class Machine extends CM.Stage {
    constructor(host, opts = {}) {
      super(host, {
        home: HOME,
        defaults: DEFAULT_STATE,
        names: (CM.content && CM.content.partNames) || {},
        fast: ['weight'],
        ...opts,
      });
      this.arch = opts.arch || U.state.arch;
      this.phase = {};
      this.particles = { bubbles: [], steam: [], drops: [], ripples: [], drain: [], tank: [] };
      this.steamRoom = 0; // 0 … 1: how far a single boiler has emptied for steam
      this.needle = { brew: 0, brewV: 0, steam: 1.2, steamV: 0 };
      this.rotor = 0;
      this.rand = U.rng(7);
      this.start();
    }

    /* ---------- public API ---------- */

    setArch(id) {
      if (id === this.arch) return;
      this.arch = id;
      this.swap();
    }

    /* ---------- construction ---------- */

    build() {
      this.L = CM.layouts.layout(this.arch);
      this.pipes = this.L.pipes.map((p) => ({ ...p, geo: U.pipe(p.pts, p.radius || 10, 2) }));
      const art = CM.machineArt.build(this.L, this.uid, this.pipes);
      this.handles = art.handles;
      this.backSvg.replaceChildren(...art.back.filter(Boolean));
      this.frontSvg.replaceChildren(...art.front.filter(Boolean));
      this.frontSvg.setAttribute('aria-label', `${CM.architectures.ARCHS[this.arch].name}意式咖啡机剖面图`);
      this.pitcherEls = [this.backSvg.querySelector('.pitcher'), this.frontSvg.querySelector('.pitcher-front')];
      this.buildOverlay();
      this.phase = {};
      this.particles.bubbles = [];
      this.boilerClip = this.L.boilers.map((b) => CM.machineArt.boilerShape(b));
      this.cupPath2d = new Path2D(CM.machineArt.cupPath(this.L.cup));
      this.pitcherPath2d = new Path2D(CM.machineArt.pitcherPath(this.L.pitcher));
      this.puckSpeckles = this.makeSpeckles();
    }

    makeSpeckles() {
      const r = U.rng(11);
      const b = this.L.basket;
      const out = [];
      for (let i = 0; i < 140; i++) {
        out.push([b.x + 4 + r() * (b.w - 8), b.y + 3 + r() * (b.h - 6), r()]);
      }
      return out;
    }

    /* ---------- per-frame update ---------- */

    updateFront(dt) {
      const s = this.state;
      const h = this.handles;
      // spring-damped gauge needles; the vibratory pump makes the needle quiver
      const jitter = s.pump > 0.5 ? Math.sin(this.time * 2 * Math.PI * 25) * 0.06 : 0;
      const spring = (pos, vel, target) => {
        const acc = (target - pos) * 90 - vel * 14;
        vel += acc * dt;
        pos += vel * dt;
        return [pos, vel];
      };
      [this.needle.brew, this.needle.brewV] = spring(this.needle.brew, this.needle.brewV, s.pressure + jitter);
      const a = (h.brewAng(clamp(this.needle.brew, 0, 16)) * 180) / Math.PI + 90;
      h.brewNeedle.setAttribute('transform', `translate(${this.L.gauge.cx} ${this.L.gauge.cy}) rotate(${a})`);
      if (h.steamNeedle) {
        [this.needle.steam, this.needle.steamV] = spring(this.needle.steam, this.needle.steamV, s.steamPressure);
        const sa = (h.steamAng(clamp(this.needle.steam, 0, 3)) * 180) / Math.PI + 90;
        h.steamNeedle.setAttribute('transform', `translate(${this.L.steamGauge.cx} ${this.L.steamGauge.cy}) rotate(${sa})`);
      }
      const intake = this.pipeFlow('intake');
      this.rotor += intake * dt * 160;
      h.rotor.setAttribute('transform', `translate(${this.L.flowmeter.cx} ${this.L.flowmeter.cy}) rotate(${this.rotor % 360})`);
      if (h.pidText) h.pidText.textContent = `${s.brewTemp.toFixed(1)}°`;
      h.scaleText.textContent = `${Math.max(0, s.weight).toFixed(1)} g`;
      const pv = clamp(s.pitcher, 0, 1);
      for (const el of this.pitcherEls) if (el) el.setAttribute('opacity', pv.toFixed(2));
      this.stage.classList.toggle('no-pf', s.portafilter < 0.5);
      this.stage.classList.toggle('pumping', s.pump > 0.5);
    }

    /** Volumetric flow (ml/s) that drives each class of pipe. */
    pipeFlow(drive) {
      const s = this.state;
      const brew = Math.max(s.flow, s.inflow ?? s.flow) * (s.pump > 0.05 ? 1 : 0.3);
      switch (drive) {
        case 'intake': return s.pump > 0.05 ? brew + s.opv * 2.5 + s.fill * 3 : 0;
        case 'brew': return brew;
        case 'opv': return s.pump > 0.05 ? s.opv * 2.5 : 0;
        case 'fill': return s.fill * 3;
        case 'steam': return s.steam * 4;
        case 'drain': return s.drain * 6;
        case 'siphon': return s.siphon * 0.8 + (this.arch === 'hx' ? 0 : 0);
        case 'siphonMain': return s.siphon * 0.8 + brew;
        default: return 0;
      }
    }

    pipeTemp(p, f) {
      const s = this.state;
      const resolve = (v) => (v === 'brew' ? s.brewTemp : v);
      if (Array.isArray(p.temp)) return lerp(resolve(p.temp[0]), resolve(p.temp[1]), f);
      return resolve(p.temp);
    }

    /* ---------- canvas painting ---------- */

    draw(dt) {
      const ctx = this.beginCanvas();
      this.drawTank(ctx, dt);
      this.drawBoilers(ctx, dt);
      this.drawBlock(ctx);
      this.drawPipes(ctx, dt);
      this.drawGroup(ctx, dt);
      this.drawStreams(ctx, dt);
      this.drawCup(ctx, dt);
      this.drawDrain(ctx, dt);
      this.drawSteam(ctx, dt);
      this.drawPitcher(ctx, dt);
    }

    drawTank(ctx, dt) {
      const t = this.L.tank;
      const s = this.state;
      const top = t.y + t.h * (1 - s.tankLevel);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(t.x + 2, t.y + 2, t.w - 4, t.h - 4, 7);
      ctx.clip();
      const g = ctx.createLinearGradient(0, top, 0, t.y + t.h);
      g.addColorStop(0, 'rgba(110,180,255,0.42)');
      g.addColorStop(1, 'rgba(40,110,230,0.6)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(t.x, t.y + t.h);
      for (let x = t.x; x <= t.x + t.w; x += 4) {
        ctx.lineTo(x, top + Math.sin(x * 0.12 + this.time * 2.2) * 1.2);
      }
      ctx.lineTo(t.x + t.w, t.y + t.h);
      ctx.fill();
      ctx.strokeStyle = 'rgba(220,240,255,0.7)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = t.x; x <= t.x + t.w; x += 4) {
        const y = top + Math.sin(x * 0.12 + this.time * 2.2) * 1.2;
        if (x === t.x) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      // OPV return stirs the tank
      const opv = this.pipeFlow('opv');
      const P = this.particles.tank;
      if (opv > 0.1 && Math.random() < opv * dt * 30) {
        P.push({ x: t.x + t.w - 4, y: 420 + (Math.random() - 0.5) * 4, vx: -30 - Math.random() * 30, vy: (Math.random() - 0.5) * 20, life: 1 });
      }
      // intake suction swirl near the outlet
      const intake = this.pipeFlow('intake');
      if (intake > 0.2 && Math.random() < intake * dt * 6) {
        P.push({ x: t.x + 20 + Math.random() * 50, y: t.y + t.h - 30 - Math.random() * 40, vx: (252 - (t.x + 40)) * 0.6, vy: 30, life: 0.8 });
      }
      ctx.fillStyle = 'rgba(230,245,255,0.75)';
      for (let i = P.length - 1; i >= 0; i--) {
        const q = P[i];
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        q.life -= dt * 1.2;
        if (q.life <= 0) {
          P.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = q.life;
        ctx.beginPath();
        ctx.arc(q.x, q.y, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    drawBoilers(ctx, dt) {
      const s = this.state;
      this.steamRoom += ((s.steam > 0 ? 1 : 0) - this.steamRoom) * (1 - Math.exp(-dt * 1.5));
      this.L.boilers.forEach((b, i) => {
        const shape = this.boilerClip[i];
        const temp = b.temp === 'brew' ? s.brewTemp : (b.steam ? s.steamTemp : b.temp);
        const heat = b.heater === 'steam' ? s.heat.steam : s.heat.brew;
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(shape.x + 3, shape.y + 3, shape.w - 6, shape.h - 6, Math.max(2, shape.r - 3));
        ctx.clip();
        const level = b.steamLevel ? lerp(b.level, b.steamLevel, this.steamRoom) : b.level;
        const surf = shape.y + shape.h * (1 - level);
        // steam space
        if (b.steam && level < 1) {
          const g = ctx.createLinearGradient(0, shape.y, 0, surf);
          g.addColorStop(0, 'rgba(255,255,255,0.10)');
          g.addColorStop(1, 'rgba(255,235,220,0.22)');
          ctx.fillStyle = g;
          ctx.fillRect(shape.x, shape.y, shape.w, surf - shape.y);
          ctx.fillStyle = 'rgba(255,250,245,0.07)';
          for (let k = 0; k < 6; k++) {
            const x = shape.x + ((k * 53 + this.time * (14 + k * 3)) % shape.w);
            const y = shape.y + 8 + ((k * 17) % Math.max(10, surf - shape.y - 16));
            ctx.beginPath();
            ctx.ellipse(x, y, 24, 7, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        // water
        const c = tempRgb(Math.min(temp, 99));
        const g = ctx.createLinearGradient(0, surf, 0, shape.y + shape.h);
        g.addColorStop(0, rgba(c, 0.55));
        g.addColorStop(1, rgba(U.mixRgb(c, [150, 30, 10], 0.3), 0.7));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(shape.x, shape.y + shape.h);
        const amp = level < 1 ? 1.4 + heat * 1.2 : 0;
        for (let x = shape.x; x <= shape.x + shape.w + 4; x += 4) {
          ctx.lineTo(x, surf + Math.sin(x * 0.09 + this.time * 3) * amp);
        }
        ctx.lineTo(shape.x + shape.w, shape.y + shape.h);
        ctx.fill();
        if (level < 1) {
          ctx.strokeStyle = 'rgba(255,240,220,0.55)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (let x = shape.x; x <= shape.x + shape.w + 4; x += 4) {
            const y = surf + Math.sin(x * 0.09 + this.time * 3) * amp;
            if (x === shape.x) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        // convection shimmer
        ctx.strokeStyle = 'rgba(255,200,160,0.08)';
        ctx.lineWidth = 3;
        for (let k = 0; k < 4; k++) {
          ctx.beginPath();
          const x0 = shape.x + shape.w * (0.2 + k * 0.2);
          for (let y = shape.y + shape.h - 8; y > surf + 6; y -= 6) {
            const x = x0 + Math.sin(y * 0.08 + this.time * 1.5 + k) * 4;
            if (y === shape.y + shape.h - 8) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        // heater glow
        for (const coil of b.coils || []) this.glowCoil(ctx, coil, heat);
        // nucleate boiling bubbles from the element
        this.bubbles(ctx, dt, b, i, heat, surf);
        ctx.restore();
      });
    }

    glowCoil(ctx, coil, heat) {
      if (heat < 0.02) return;
      const d = new Path2D(U.pipe(coil, 7).d);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowColor = `rgba(255,90,20,${0.9 * heat})`;
      ctx.shadowBlur = 14 * heat;
      ctx.strokeStyle = `rgba(255,${Math.round(120 + 80 * heat)},60,${0.85 * heat})`;
      ctx.lineWidth = 3.4;
      ctx.stroke(d);
      ctx.restore();
    }

    bubbles(ctx, dt, b, i, heat, surf) {
      const list = this.particles.bubbles;
      const coil = (b.coils || [])[0];
      if (coil && heat > 0.05) {
        const rate = heat * 26;
        if (Math.random() < rate * dt) {
          const seg = coil[Math.floor(Math.random() * (coil.length - 1))];
          const nxt = coil[coil.indexOf(seg) + 1];
          const f = Math.random();
          list.push({ b: i, x: lerp(seg[0], nxt[0], f), y: lerp(seg[1], nxt[1], f), r: 0.8 + Math.random() * 1.6, vy: -20 - Math.random() * 30, life: 1 });
        }
      }
      ctx.strokeStyle = 'rgba(255,245,235,0.7)';
      ctx.lineWidth = 0.8;
      for (let k = list.length - 1; k >= 0; k--) {
        const q = list[k];
        if (q.b !== i) continue;
        q.y += q.vy * dt;
        q.x += Math.sin(q.y * 0.2) * 0.3;
        q.r += dt * 0.6;
        if (q.y < surf || q.r > 4) {
          list.splice(k, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (list.length > 220) list.splice(0, list.length - 220);
    }

    drawBlock(ctx) {
      if (!this.L.block) return;
      const heat = this.state.heat.brew;
      for (const coil of this.L.extras.blockCoils || []) this.glowCoil(ctx, coil, heat);
    }

    drawPipes(ctx, dt) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const p of this.pipes) {
        const flow = this.pipeFlow(p.drive);
        const isSteam = p.kind === 'steam';
        const isDrain = p.kind === 'drain';
        const g = p.geo;
        const width = p.wand ? 4 : p.inner ? 4.2 : 4.4;
        // resting fluid
        if (isDrain) {
          // drain is empty unless dumping
        } else if (isSteam) {
          ctx.strokeStyle = `rgba(255,255,255,${0.06 + 0.22 * clamp(flow / 3, 0, 1)})`;
          ctx.lineWidth = width;
          ctx.stroke(new Path2D(g.d));
        } else if (Array.isArray(p.temp)) {
          const n = 6;
          for (let k = 0; k < n; k++) {
            const a = Math.floor((k / n) * (g.samples.length - 1));
            const b = Math.floor(((k + 1) / n) * (g.samples.length - 1));
            ctx.strokeStyle = rgba(tempRgb(this.pipeTemp(p, (k + 0.5) / n)), 0.9);
            ctx.lineWidth = width;
            ctx.beginPath();
            ctx.moveTo(g.samples[a][0], g.samples[a][1]);
            for (let m = a + 1; m <= b; m++) ctx.lineTo(g.samples[m][0], g.samples[m][1]);
            ctx.stroke();
          }
        } else {
          ctx.strokeStyle = rgba(tempRgb(this.pipeTemp(p, 0.5)), 0.88);
          ctx.lineWidth = width;
          ctx.stroke(new Path2D(g.d));
        }
        // moving highlights show direction and speed
        if (flow > 0.02) {
          const speed = 18 + flow * 34;
          this.phase[p.id] = ((this.phase[p.id] || 0) + speed * dt) % 14;
          const gap = isSteam ? 10 : 14;
          for (let s0 = this.phase[p.id]; s0 < g.length; s0 += gap) {
            const pt = U.pointAt(g, s0);
            const f = s0 / g.length;
            if (isSteam) {
              ctx.fillStyle = 'rgba(255,255,255,0.75)';
              ctx.beginPath();
              ctx.arc(pt[0] + (Math.random() - 0.5), pt[1] + (Math.random() - 0.5), 1.4, 0, Math.PI * 2);
              ctx.fill();
            } else if (isDrain) {
              ctx.fillStyle = 'rgba(150,95,55,0.9)';
              ctx.beginPath();
              ctx.arc(pt[0], pt[1], 2, 0, Math.PI * 2);
              ctx.fill();
            } else {
              const c = U.mixRgb(tempRgb(this.pipeTemp(p, f)), [255, 255, 255], 0.55);
              ctx.fillStyle = rgba(c, 0.95);
              ctx.beginPath();
              ctx.arc(pt[0], pt[1], 1.5, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }
      ctx.restore();
    }

    drawGroup(ctx, dt) {
      const s = this.state;
      const L = this.L;
      const scr = L.screen;
      const b = L.basket;
      const flowing = s.pump > 0.05 && this.pipeFlow('brew') > 0.05;
      // headspace water between shower screen and puck
      if (s.portafilter > 0.5) {
        const hs = clamp(s.pump > 0.05 ? 1 : s.saturation > 0.05 ? 0.4 : 0, 0, 1);
        if (hs > 0.01) {
          ctx.fillStyle = rgba(tempRgb(s.brewTemp), 0.55 * hs);
          ctx.fillRect(scr.x, scr.y + 4, scr.w, b.y - scr.y - 2);
        }
      }
      // shower jets
      if (flowing) {
        ctx.strokeStyle = rgba(U.mixRgb(tempRgb(s.brewTemp), [255, 255, 255], 0.4), 0.85);
        ctx.lineWidth = 0.9;
        for (let x = scr.x + 4; x < scr.x + scr.w - 3; x += 5) {
          const off = (this.time * 40 + x * 3) % 5;
          ctx.beginPath();
          ctx.moveTo(x, scr.y + 4 + off * 0.2);
          ctx.lineTo(x, scr.y + 6 + off * 0.6);
          ctx.stroke();
        }
      }
      if (s.portafilter < 0.5) return;
      // puck: wet front advancing from the top, lighter as solubles leave
      const top = b.y + 2;
      const bottom = b.y + b.h - 2;
      const depth = bottom - top;
      const wetY = top + depth * clamp(s.saturation, 0, 1);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(b.x + 1, top);
      ctx.lineTo(b.x + b.w - 1, top);
      ctx.lineTo(b.x + b.w - 4, bottom);
      ctx.lineTo(b.x + 4, bottom);
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = '#7a5638';
      ctx.fillRect(b.x, top, b.w, depth);
      const wet = U.mixRgb([40, 22, 12], [92, 62, 40], clamp(s.extracted * 0.6, 0, 1));
      ctx.fillStyle = rgba(wet, 1);
      ctx.fillRect(b.x, top, b.w, wetY - top);
      if (s.saturation > 0.02 && s.saturation < 0.99) {
        ctx.strokeStyle = 'rgba(255,200,150,0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = b.x; x <= b.x + b.w; x += 3) {
          const y = wetY + Math.sin(x * 0.5 + this.time * 2) * 0.8;
          if (x === b.x) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      for (const [x, y, r] of this.puckSpeckles) {
        ctx.fillStyle = y < wetY ? `rgba(0,0,0,${0.25 + r * 0.3})` : `rgba(210,170,120,${0.18 + r * 0.25})`;
        ctx.fillRect(x, y, 1.2, 1.2);
      }
      if (s.channel > 0.15 && flowing) {
        ctx.strokeStyle = `rgba(255,190,120,${0.4 + 0.5 * s.channel})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        let x = b.x + b.w * 0.62;
        ctx.moveTo(x, top);
        for (let y = top; y <= bottom; y += 4) {
          x += Math.sin(y * 1.3) * 2;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    surfaceY() {
      const c = this.L.cup;
      const inner = c.h - 8;
      const lvl = clamp(this.state.weight / 75, 0, 1);
      return c.y + c.h - 4 - inner * lvl;
    }

    drawStreams(ctx, dt) {
      const s = this.state;
      if (s.portafilter < 0.5) return;
      const surf = this.surfaceY();
      const color = streamColor(clamp(s.extracted, 0, 1));
      const f = s.flow;
      const drops = this.particles.drops;
      if (f > 0.45) {
        const w = clamp(0.6 + f * 0.75, 0.8, 3.6);
        this.phase.stream = ((this.phase.stream || 0) + dt * 160) % 12;
        for (const [sx, sy] of this.L.spouts) {
          const x0 = sx;
          const y0 = sy - 2;
          const bend = (this.L.cup.x + this.L.cup.w / 2 - sx) * 0.22;
          ctx.save();
          ctx.lineCap = 'round';
          ctx.strokeStyle = rgba(color, 0.95);
          ctx.lineWidth = w;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          for (let y = y0; y <= surf; y += 3) {
            const k = (y - y0) / (surf - y0);
            const x = x0 + bend * k * k + Math.sin(y * 0.25 + this.time * 30) * 0.25 * k;
            ctx.lineTo(x, y);
          }
          ctx.stroke();
          // tiger stripes: lighter blobs racing down the stream
          const light = U.mixRgb(color, [230, 170, 100], 0.55);
          ctx.strokeStyle = rgba(light, 0.55 * clamp(1 - s.extracted, 0.2, 1));
          ctx.lineWidth = w * 0.55;
          for (let y = y0 + this.phase.stream; y < surf - 3; y += 12) {
            const k = (y - y0) / (surf - y0);
            const x = x0 + bend * k * k;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + bend * 0.02, y + 4);
            ctx.stroke();
          }
          ctx.restore();
          if (Math.random() < dt * 20) this.particles.ripples.push({ x: x0 + bend, y: surf, r: 1, life: 1 });
        }
      } else if (f > 0.03) {
        for (const [sx, sy] of this.L.spouts) {
          if (Math.random() < f * dt * 12) drops.push({ x: sx + (Math.random() - 0.5), y: sy, vy: 10, r: 1.4 + Math.random() * 0.8 });
        }
      }
      ctx.fillStyle = rgba(color, 0.95);
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.vy += 600 * dt;
        d.y += d.vy * dt;
        if (d.y >= surf) {
          this.particles.ripples.push({ x: d.x, y: surf, r: 1, life: 1 });
          drops.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, d.r * 0.8, d.r * 1.3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawCup(ctx, dt) {
      const s = this.state;
      const c = this.L.cup;
      if (s.weight < 0.05) {
        this.particles.ripples.length = 0;
        return;
      }
      const surf = this.surfaceY();
      const bottom = c.y + c.h;
      ctx.save();
      ctx.clip(this.cupPath2d);
      const liquidTop = surf;
      const g = ctx.createLinearGradient(0, liquidTop, 0, bottom);
      g.addColorStop(0, '#3a1c0c');
      g.addColorStop(1, '#170a04');
      ctx.fillStyle = g;
      ctx.fillRect(c.x, liquidTop, c.w, bottom - liquidTop);
      const crema = s.crema || {};
      const liquidH = bottom - 4 - liquidTop;
      const cremaH = Math.min(liquidH * 0.55, 1.6 + (crema.thickness || 3) * 1.2);
      const cg = ctx.createLinearGradient(0, liquidTop, 0, liquidTop + cremaH);
      cg.addColorStop(0, crema.color || '#b06c34');
      cg.addColorStop(1, 'rgba(90,45,20,0.9)');
      ctx.fillStyle = cg;
      ctx.fillRect(c.x, liquidTop - 1, c.w, cremaH + 1);
      // tiger mottling
      const r = U.rng(5);
      const tiger = crema.tiger ?? 0.6;
      for (let i = 0; i < 40; i++) {
        const x = c.x + r() * c.w;
        const y = liquidTop + r() * cremaH;
        ctx.fillStyle = r() < 0.5 ? `rgba(60,25,8,${0.35 * tiger})` : `rgba(255,220,170,${0.25 * tiger})`;
        ctx.beginPath();
        ctx.ellipse(x, y, 2 + r() * 3, 0.8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // surface ripples
      const R = this.particles.ripples;
      ctx.strokeStyle = 'rgba(255,225,190,0.5)';
      ctx.lineWidth = 0.7;
      for (let i = R.length - 1; i >= 0; i--) {
        const q = R[i];
        q.r += dt * 18;
        q.life -= dt * 2;
        if (q.life <= 0) {
          R.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = q.life;
        ctx.beginPath();
        ctx.ellipse(q.x, q.y + 1, q.r, q.r * 0.25, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    drawDrain(ctx, dt) {
      const s = this.state;
      if (s.drain < 0.05) return;
      const d = this.L.drip;
      // a puff of steam and a splash in the drip tray
      const P = this.particles.steam;
      if (Math.random() < s.drain * dt * 30) {
        P.push({ x: 704 + (Math.random() - 0.5) * 8, y: d.y, vx: (Math.random() - 0.5) * 20, vy: -20 - Math.random() * 30, r: 4, life: 1, a: 0.35 });
      }
    }

    drawSteam(ctx, dt) {
      const s = this.state;
      const P = this.particles.steam;
      const tip = [100, 478];
      if (s.steam > 0.05) {
        const inMilk = s.pitcher > 0.5;
        const n = s.steam * dt * (inMilk ? 10 : 70);
        for (let i = 0; i < n || Math.random() < n - i; i++) {
          if (i > 20) break;
          if (inMilk) {
            const p = this.L.pitcher;
            P.push({ x: p.x + 20 + Math.random() * (p.w - 40), y: p.y + 6, vx: (Math.random() - 0.5) * 10, vy: -12 - Math.random() * 15, r: 5, life: 1, a: 0.22 });
          } else {
            P.push({ x: tip[0] + (Math.random() - 0.5) * 3, y: tip[1], vx: (Math.random() - 0.5) * 50, vy: 80 + Math.random() * 90, r: 2.5, life: 1, a: 0.55 });
          }
        }
      }
      for (let i = P.length - 1; i >= 0; i--) {
        const q = P[i];
        q.vy -= 120 * dt; // buoyancy turns the jet upward
        q.vx *= 1 - dt * 1.2;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        q.r += dt * 16;
        q.life -= dt * 0.75;
        if (q.life <= 0) {
          P.splice(i, 1);
          continue;
        }
        const g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.r);
        g.addColorStop(0, `rgba(255,255,255,${q.a * q.life})`);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (P.length > 400) P.splice(0, P.length - 400);
    }

    drawPitcher(ctx) {
      const s = this.state;
      if (s.pitcher < 0.05) return;
      const p = this.L.pitcher;
      const m = s.milk;
      ctx.save();
      ctx.globalAlpha = clamp(s.pitcher, 0, 1);
      ctx.clip(this.pitcherPath2d);
      const level = p.y + p.h - (p.h - 14) * clamp(m.level, 0, 1);
      const warm = clamp((m.temp - 5) / 60, 0, 1);
      const g = ctx.createLinearGradient(0, level, 0, p.y + p.h);
      g.addColorStop(0, `rgb(${Math.round(248 - warm * 6)},${Math.round(244 - warm * 10)},${Math.round(232 - warm * 18)})`);
      g.addColorStop(1, '#d9d2c2');
      ctx.fillStyle = g;
      ctx.fillRect(p.x, level, p.w, p.h);
      // foam layer
      const foamH = clamp(m.foam, 0, 1) * 18;
      if (foamH > 0.5) {
        ctx.fillStyle = 'rgba(255,255,252,0.95)';
        ctx.fillRect(p.x, level - 1, p.w, foamH);
        const r = U.rng(3);
        ctx.strokeStyle = 'rgba(200,190,170,0.6)';
        ctx.lineWidth = 0.6;
        const big = clamp(m.coarse, 0, 1);
        for (let i = 0; i < 26 * big; i++) {
          ctx.beginPath();
          ctx.arc(p.x + 8 + r() * (p.w - 16), level + r() * foamH, 1 + r() * 3 * big, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      // vortex
      if (m.swirl > 0.05) {
        ctx.strokeStyle = `rgba(190,170,140,${0.35 * m.swirl})`;
        ctx.lineWidth = 1;
        const cx = p.x + p.w / 2 + 6;
        const cy = level + (p.y + p.h - level) * 0.45;
        for (let k = 0; k < 4; k++) {
          const a0 = this.time * 6 * m.swirl + (k * Math.PI) / 2;
          ctx.beginPath();
          ctx.ellipse(cx, cy, 30 - k * 5, 8 - k, 0, a0, a0 + 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  CM.Machine = Machine;
})();
