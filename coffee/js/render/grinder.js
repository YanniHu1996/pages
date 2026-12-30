/* Grinder: a cut-away coffee grinder. Beans fall from the hopper, crack
   between turning burrs, and leave as grounds. The side view and the top view
   on the right are two projections of the same particles. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { clamp, lerp, rgba, mixRgb } = U;
  const TAU = Math.PI * 2;

  const HOME = Object.freeze({ x: 14, y: 14, w: 976, h: 624.64 });
  const DEFAULT_STATE = Object.freeze({
    run: 0, // 0 stopped … 1 at speed
    feed: 0, // 0 gate shut or empty … 1 beans flowing
    gap: 250, // μm
    beans: 1, // how full the hopper is
    cup: 0, // how full the cup is
    cling: 0, // static: grounds stuck around the spout
    crush: 0, // blade grinder: 0 whole beans … 1 powder
    roast: 0.5,
  });

  const BEAN = { w: 20, h: 13 };
  const MAX_PARTICLES = 700;
  const GRAVITY = 900; // px/s²
  const WARM_STEP = 0.04; // s
  const INSIDE = U.hexToRgb('#c79257');

  class Grinder extends CM.Stage {
    constructor(host, opts = {}) {
      super(host, {
        home: HOME,
        defaults: DEFAULT_STATE,
        fast: ['cup'],
        ...opts,
      });
      this.type = opts.type || U.state.grinder;
      this.sim = CM.grind.simulateGrind({ type: this.type });
      this.rand = U.rng(21);
      this.pace = 1; // whole number: how many times faster than real time beans move
      this.start();
    }

    /* ---------- public API ---------- */

    setType(id) {
      if (id === this.type) return;
      this.type = id;
      this.swap();
    }

    /** Show the grounds of this simulated grind in the magnifier. */
    setGrind(sim) {
      this.sim = sim;
      this.setState({ roast: sim.params.roast });
      this.scatterGrounds();
    }

    /** Remove every loose particle (a new dose starts). */
    clear() {
      this.particles = [];
      this.feedDebt = 0;
    }

    /** Fill the burrs with beans already on their way, so nothing starts empty. */
    warm(seconds = 1.8) {
      if (this.type === 'blade' || this.particles.length > 60) return;
      const kept = this.state;
      this.state = { ...kept, run: 1, feed: 1 };
      for (let t = 0; t < seconds; t += WARM_STEP) this.stepParticles(WARM_STEP);
      this.state = kept;
    }

    /* ---------- construction ---------- */

    build() {
      this.L = CM.grinderLayouts.layout(this.type);
      this.opts.names = CM.grinderContent.namesFor(this.type);
      this.chuteGeo = this.L.chute ? U.pipe(this.L.chute, 18, 2) : null;
      this.drawnGap = this.state.gap;
      const art = CM.grinderArt.build(this.L, this.uid, this.drawnGap, this.chuteGeo);
      this.backSvg.replaceChildren(...art.back.filter(Boolean));
      this.frontSvg.replaceChildren(...art.front.filter(Boolean));
      this.frontSvg.setAttribute('aria-label', `${CM.grinders.TYPES[this.type].name}磨豆机剖面图`);
      this.buildOverlay();
      this.angle = 0;
      this.clear();
      this.hopperShift = 0;
      this.store = this.packBeans();
      this.fragments = this.type === 'blade' ? this.shatterTree() : [];
      this.scatterGrounds();
    }

    scatterGrounds() {
      const { psd, result } = this.sim;
      this.grounds = CM.grains.scatter(psd, { radius: this.L.loupe.r, fov: CM.grains.fovFor(result.d50) });
    }

    /** Beans resting in the hopper, indexed by the volume above them. */
    packBeans() {
      const { hopper, chamberBeans } = this.L;
      if (!hopper && !chamberBeans) return null;
      const h = hopper || { ...chamberBeans, half0: chamberBeans.half, half1: chamberBeans.half };
      const half = (y) => (hopper
        ? (y < h.y0 + 36 ? h.half0 : lerp(h.half0, h.half1, (y - h.y0 - 36) / (h.y1 - h.y0 - 36)))
        : h.half0);
      // cumulative area from the top, so that beans keep their spacing as they sink
      const steps = 80;
      const table = [0];
      for (let i = 1; i <= steps; i++) {
        const y = lerp(h.y0, h.y1, (i - 0.5) / steps);
        table.push(table[i - 1] + half(y) * 2 * ((h.y1 - h.y0) / steps));
      }
      const total = table[steps];
      const count = Math.round(total / (BEAN.w * BEAN.h * 0.62));
      const rand = U.rng(3);
      const beans = Array.from({ length: count }, (_, i) => ({
        a: ((i + rand() * 0.8) / count) * total,
        u: ((i * 0.618034) % 1) * 2 - 1,
        rot: rand() * Math.PI, tone: rand(), flip: rand() < 0.45,
      }));
      const yAt = (a) => {
        let lo = 0;
        let hi = steps;
        while (hi - lo > 1) {
          const mid = (lo + hi) >> 1;
          if (table[mid] <= a) lo = mid;
          else hi = mid;
        }
        return lerp(h.y0, h.y1, (lo + (a - table[lo]) / (table[hi] - table[lo])) / steps);
      };
      return { beans, total, yAt, half, perBean: total / count };
    }

    /** Blade grinder: each bean breaks into ever smaller pieces at set moments. */
    shatterTree() {
      const rand = U.rng(17);
      const out = [];
      const split = (size, born, level, home) => {
        // some pieces dodge the blade for a long time: that is the uneven part
        const lucky = level > 0 && rand() < 0.13 ? 0.8 : 0;
        const dies = level >= 5 ? 9 : born + 0.04 + rand() * 0.2 + lucky;
        out.push({
          size, born, dies, tone: rand(), rot: rand() * TAU,
          r: clamp(home.r + (rand() - 0.5) * 0.5, 0.05, 1), phi: home.phi + (rand() - 0.5) * 1.6,
          hop: rand(), pile: rand(), speed: 0.6 + rand() * 0.8,
        });
        if (dies > 1) return;
        const kids = level < 2 ? 3 : 2;
        for (let k = 0; k < kids; k++) split(size * (0.5 + rand() * 0.16), dies, level + 1, home);
      };
      for (let i = 0; i < 34; i++) split(BEAN.w, -1, 0, { r: Math.sqrt(rand()), phi: rand() * TAU });
      return out.map((f) => (f.born < 0 ? { ...f, dies: 0.02 + rand() * 0.22 } : f));
    }

    /* ---------- per-frame update ---------- */

    updateFront(dt) {
      const s = this.state;
      this.angle = (this.angle + this.L.spin * s.run * dt) % (TAU * 60);
      if (Math.abs(s.gap - this.drawnGap) > 6) {
        this.drawnGap = s.gap;
        const part = CM.grinderArt.gapArt(this.L, this.uid, s.gap);
        const old = part && this.backSvg.querySelector(part.selector);
        if (old) old.replaceWith(part.node);
      }
      if (this.type === 'blade') return;
      for (let i = 0; i < this.pace; i++) this.stepParticles(dt);
    }

    /** Release beans, then move every particle through its current stage. */
    stepParticles(dt) {
      const { L, state: s } = this;
      const flow = s.run * s.feed * L.feedRate;
      if (this.store) this.hopperShift += flow * dt * this.store.perBean;
      this.feedDebt += flow * dt;
      while (this.feedDebt >= 1) {
        this.feedDebt -= 1;
        if (this.particles.length < MAX_PARTICLES) this.particles.push(this.newBean());
      }
      const next = [];
      for (const q of this.particles) this.move(q, dt, next);
      this.particles = next;
    }

    newBean() {
      const { L } = this;
      return {
        stage: 'fall', x: L.cx + (this.rand() - 0.5) * L.throat.half * 1.1, y: L.throat.y0 - 4, vy: 40,
        size: BEAN.w, rot: this.rand() * TAU, vr: (this.rand() - 0.5) * 6, tone: this.rand(), whole: true,
        phi: this.rand() * TAU, p: 0,
      };
    }

    /** Advance one particle by dt and push what is left of it to `out`. */
    move(q, dt, out) {
      const { L, state: s } = this;
      q.rot += (q.vr || 0) * dt;
      if (q.stage === 'fall') {
        q.vy += GRAVITY * dt;
        q.y += q.vy * dt;
        const entry = L.track.at(0, s.gap);
        if (q.y >= entry.y) {
          q.stage = 'burr';
          q.phi = (q.x > L.cx ? 1 : -1) * (Math.PI / 2) * (0.4 + this.rand() * 0.9);
        }
        out.push(q);
        return;
      }
      if (q.stage === 'burr') {
        this.moveInBurr(q, dt, out);
        return;
      }
      if (q.stage === 'sweep') {
        // paddles push the grounds around the chamber to the outlet on the left
        const target = L.chute[0][0];
        q.x += (target - q.x > 0 ? 1 : -1) * Math.min(Math.abs(target - q.x), 190 * dt * Math.max(0.2, s.run));
        q.y = Math.min(L.chamber.y1 - 2 - q.lane * 5, q.y + 120 * dt);
        if (Math.abs(q.x - target) < 2) {
          q.stage = 'chute';
          q.s = 0;
        }
        out.push(q);
        return;
      }
      if (q.stage === 'chute') {
        q.s += (90 + q.s * 1.1) * dt;
        if (q.s >= this.chuteGeo.length) {
          q.stage = 'drop';
          q.vy = 150;
        } else {
          const [x, y] = U.pointAt(this.chuteGeo, q.s);
          q.x = x + q.side * 9;
          q.y = y + q.lane * 6;
        }
        out.push(q);
        return;
      }
      // free fall into the cup; gone once it joins the pile
      q.vy += GRAVITY * dt;
      q.y += q.vy * dt;
      if (q.y < this.pileTop(q.x)) out.push(q);
    }

    moveInBurr(q, dt, out) {
      const { L, state: s } = this;
      const { track } = L;
      const flat = track.kind === 'flat';
      // flat burrs fling grounds outward ever faster; a cone relies on gravity
      const speed = flat ? 0.55 + 0.9 * q.p : 0.95 - 0.35 * q.p;
      q.p += speed * s.run * dt * (0.8 + q.tone * 0.4) * (L.spin / (flat ? 9 : 5.2));
      q.phi += L.spin * s.run * dt * (flat ? 0.45 : 0.35);
      const pos = track.at(Math.min(1, q.p), s.gap);
      const room = Math.max(1.3, pos.clearance * 0.86);
      if (q.p >= 1) {
        this.leaveBurr(q, pos, out);
        return;
      }
      if (q.size > room * 1.05 && s.run > 0.1) {
        const kids = q.whole ? 4 : q.size > 6 ? 3 : 2;
        const size = Math.min(room, q.size * 0.66);
        const n = this.particles.length + out.length > MAX_PARTICLES * 1.6 ? 1 : kids;
        for (let k = 0; k < n; k++) {
          out.push({
            ...q, whole: false, size: size * (0.62 + this.rand() * 0.38), tone: this.rand(),
            phi: q.phi + (this.rand() - 0.5) * (q.whole ? 0.5 : 0.8), p: q.p - this.rand() * 0.05, vr: (this.rand() - 0.5) * 12,
          });
        }
        return;
      }
      out.push(q);
    }

    leaveBurr(q, pos, out) {
      const { L } = this;
      if (this.rand() < 0.35) return; // thin out: enough remain to read as a stream
      q.x = L.cx + pos.r * Math.sin(q.phi);
      q.y = pos.y;
      q.side = this.rand() * 2 - 1;
      q.lane = this.rand();
      q.stage = L.chute ? 'sweep' : 'drop';
      q.vy = 60;
      out.push(q);
    }

    /** Height of the pile in the cup at x. */
    pileTop(x) {
      const c = this.L.cup;
      const depth = c.y1 - c.y0;
      const f = clamp(this.state.cup, 0, 1);
      const level = c.y1 - 4 - f * depth * 0.62;
      const mound = Math.min(16, f * 40);
      const u = clamp((x - c.cx) / c.half, -1, 1);
      return level - mound * Math.pow(Math.cos((u * Math.PI) / 2), 2);
    }

    /* ---------- canvas painting ---------- */

    draw() {
      const ctx = this.beginCanvas();
      const kind = this.L.track.kind;
      this.drawHopper(ctx);
      this.drawShafts(ctx);
      if (kind === 'cone') this.drawCone(ctx);
      if (kind === 'flat') this.drawFlat(ctx);
      if (kind === 'blade') this.drawBowl(ctx);
      this.drawLoose(ctx);
      if (this.L.cup) this.drawCup(ctx);
      if (this.L.motor) this.drawRotor(ctx);
      if (this.L.crank) this.drawCrank(ctx);
      CM.grinderTop.draw(ctx, this);
      this.drawLoupe(ctx);
    }

    beanColor(tone) {
      return mixRgb(CM.grains.roastRgb(this.state.roast), [20, 8, 2], 0.12 + tone * 0.3);
    }

    drawBean(ctx, x, y, size, rot, tone, flip = true) {
      const c = this.beanColor(tone);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(0.8, 1.4, size / 2, size * 0.33, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba(c);
      ctx.beginPath();
      ctx.ellipse(0, 0, size / 2, size * 0.33, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,220,175,0.2)';
      ctx.beginPath();
      ctx.ellipse(-size * 0.08, -size * 0.13, size * 0.3, size * 0.1, 0, 0, TAU);
      ctx.fill();
      if (flip) {
        ctx.strokeStyle = 'rgba(15,6,2,0.75)';
        ctx.lineWidth = Math.max(0.7, size * 0.06);
        ctx.beginPath();
        ctx.moveTo(-size * 0.42, 0);
        ctx.quadraticCurveTo(-size * 0.1, size * 0.12, 0, 0);
        ctx.quadraticCurveTo(size * 0.1, -size * 0.12, size * 0.42, 0);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawChip(ctx, x, y, size, rot, tone) {
      const fresh = size > 3 ? 0.45 : 0.3;
      ctx.fillStyle = rgba(mixRgb(this.beanColor(tone), INSIDE, fresh * (0.5 + tone * 0.7)));
      if (size < 2.6) {
        ctx.fillRect(x - size / 2, y - size / 2, size, size);
        return;
      }
      const h = size / 2;
      const c = Math.cos(rot) * h;
      const s = Math.sin(rot) * h;
      ctx.beginPath();
      ctx.moveTo(x + c, y + s);
      ctx.lineTo(x - s * 0.8, y + c * 0.8);
      ctx.lineTo(x - c * 0.9, y - s * 0.7);
      ctx.lineTo(x + s * 0.7, y - c * 0.95);
      ctx.closePath();
      ctx.fill();
    }

    drawParticle(ctx, q, x, y, scale = 1) {
      if (q.whole) this.drawBean(ctx, x, y, q.size * scale, q.rot, q.tone);
      else this.drawChip(ctx, x, y, q.size * scale, q.rot, q.tone);
    }

    drawHopper(ctx) {
      const { store, state: s, L } = this;
      if (!store || s.beans < 0.004) return;
      const surface = (1 - clamp(s.beans, 0, 1)) * store.total * 0.98 + (L.hopper ? store.total * 0.12 : 0);
      const { half0, half1, y0, y1 } = L.hopper || { ...L.chamberBeans, half0: L.chamberBeans.half, half1: L.chamberBeans.half };
      ctx.save();
      ctx.beginPath();
      if (L.hopper) {
        ctx.moveTo(L.cx - half0, y0);
        ctx.lineTo(L.cx - half0, y0 + 36);
        ctx.lineTo(L.cx - half1, y1);
        ctx.lineTo(L.cx - half1, L.throat.y1);
        ctx.lineTo(L.cx + half1, L.throat.y1);
        ctx.lineTo(L.cx + half1, y1);
        ctx.lineTo(L.cx + half0, y0 + 36);
        ctx.lineTo(L.cx + half0, y0);
      } else {
        ctx.rect(L.cx - half0, y0 - 4, half0 * 2, y1 - y0 + 8);
      }
      ctx.clip();
      for (const b of store.beans) {
        const a = (b.a + this.hopperShift) % store.total;
        if (a < surface) continue;
        const y = store.yAt(a);
        const room = Math.max(0, store.half(y) - 9);
        const wave = Math.sin(b.u * 5) * 4;
        this.drawBean(ctx, L.cx + b.u * room, y + wave * (a - surface < store.total * 0.1 ? 1 : 0.3), BEAN.w, b.rot, b.tone, b.flip);
      }
      ctx.restore();
    }

    steel(ctx, x0, x1, dark = 0) {
      const g = ctx.createLinearGradient(x0, 0, x1, 0);
      const c = (hex) => rgba(mixRgb(U.hexToRgb(hex), [0, 0, 0], dark));
      g.addColorStop(0, c('#4b5158'));
      g.addColorStop(0.25, c('#eef1f4'));
      g.addColorStop(0.45, c('#9aa1a9'));
      g.addColorStop(0.7, c('#d4d9de'));
      g.addColorStop(1, c('#4b5158'));
      return g;
    }

    /** A vertical shaft with a flat that shows it turning. */
    drawRod(ctx, cx, y0, y1, r, angle = this.angle) {
      ctx.fillStyle = this.steel(ctx, cx - r, cx + r);
      ctx.fillRect(cx - r, y0, r * 2, y1 - y0);
      for (const k of [0, Math.PI]) {
        if (Math.cos(angle + k) <= 0) continue;
        ctx.fillStyle = `rgba(20,22,25,${0.55 * Math.cos(angle + k)})`;
        ctx.fillRect(cx + Math.sin(angle + k) * r * 0.8 - 1, y0, 2, y1 - y0);
      }
    }

    drawShafts(ctx) {
      const { L } = this;
      if (L.crank) {
        this.drawRod(ctx, L.cx, L.shaft.y0, L.shaft.y1, 5);
        for (const y of L.bearings) {
          ctx.fillStyle = '#d9dee3';
          ctx.fillRect(L.cx - 7, y - 8, 14, 16);
        }
        return;
      }
      this.drawRod(ctx, L.cx, L.shaft.y0, L.shaft.y1, 8);
      if (L.gears) {
        const { y, big, small } = L.gears;
        this.drawGear(ctx, big.cx, y - 9, big.r, 18, 30, this.angle);
        this.drawRod(ctx, small.cx, y, L.motor.y0, 5, -this.angle * (big.r / small.r));
        this.drawGear(ctx, small.cx, y - 11, small.r, 22, 10, -this.angle * (big.r / small.r));
      }
      // paddles that sweep the grounds to the outlet
      if (L.track.kind === 'cone') this.drawPaddles(ctx, L.chamber.y1 - 18, 82, 16, 5);
      if (L.track.kind === 'flat') this.drawPaddles(ctx, L.chamber.y1 - 34, 118, 30, 3, 103);
    }

    drawPaddles(ctx, y, r, h, n, from = 14) {
      for (let i = 0; i < n; i++) {
        const a = this.angle + (i / n) * TAU;
        const x0 = this.L.cx + Math.sin(a) * from;
        const x1 = this.L.cx + Math.sin(a) * r;
        const lit = 0.5 + 0.5 * Math.cos(a);
        ctx.fillStyle = rgba(mixRgb([58, 62, 68], [190, 197, 204], lit));
        ctx.fillRect(Math.min(x0, x1) - 1.5, y, Math.abs(x1 - x0) + 3, h);
      }
    }

    /** A gear seen edge-on: teeth crowd together toward the sides. */
    drawGear(ctx, cx, y, r, h, teeth, angle) {
      ctx.fillStyle = this.steel(ctx, cx - r, cx + r, 0.15);
      ctx.fillRect(cx - r, y, r * 2, h);
      for (let i = 0; i < teeth; i++) {
        const a = angle + (i / teeth) * TAU;
        if (Math.cos(a) < 0) continue;
        ctx.fillStyle = `rgba(18,20,23,${0.25 + 0.6 * Math.cos(a)})`;
        ctx.fillRect(cx + Math.sin(a) * r - 1.2 * Math.cos(a), y, 0.8 + 2 * Math.cos(a), h);
      }
    }

    /** Side view: the turning inner cone with its helical teeth. */
    drawCone(ctx) {
      const { L, state: s } = this;
      const { track, cx } = L;
      this.drawBurrParticles(ctx, (q) => Math.cos(q.phi) < 0);
      const N = 18;
      const r = (p) => track.inner(p);
      const y = (p) => lerp(track.y0, track.y1, p);
      ctx.beginPath();
      for (let i = 0; i <= N; i++) ctx.lineTo(cx - r(i / N), y(i / N));
      for (let i = N; i >= 0; i--) ctx.lineTo(cx + r(i / N), y(i / N));
      ctx.closePath();
      ctx.fillStyle = this.steel(ctx, cx - r(1), cx + r(1));
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,22,25,0.6)';
      ctx.lineWidth = 1;
      ctx.stroke();
      const ridge = (n, p0, p1, twist, width) => {
        for (let i = 0; i < n; i++) {
          const base = this.angle + (i / n) * TAU;
          for (const [shift, dark] of [[0, true], [0.07, false]]) {
            ctx.beginPath();
            let on = false;
            let glow = 0;
            for (let k = 0; k <= 10; k++) {
              const p = lerp(p0, p1, k / 10);
              const a = base + shift + twist * p;
              const c = Math.cos(a);
              if (c < 0.02) {
                on = false;
                continue;
              }
              glow = Math.max(glow, c);
              const px = cx + Math.sin(a) * r(p);
              if (on) ctx.lineTo(px, y(p));
              else ctx.moveTo(px, y(p));
              on = true;
            }
            ctx.strokeStyle = dark ? `rgba(22,25,29,${0.25 + 0.6 * glow})` : `rgba(255,255,255,${0.55 * glow})`;
            ctx.lineWidth = dark ? width : width * 0.45;
            ctx.stroke();
          }
        }
      };
      ridge(6, 0, 0.66, 2.1, L.crank ? 2.4 : 3.6); // coarse helical teeth: grab and crack
      ridge(30, 0.6, 1, 0.55, 1.3); // fine teeth: set the size
      this.drawBurrParticles(ctx, (q) => Math.cos(q.phi) >= 0);
      ctx.fillStyle = 'rgba(255,190,90,0.10)';
      if (s.run > 0.05) ctx.fillRect(cx - r(1) - 14, track.y1 - 12, r(1) * 2 + 28, 12);
    }

    drawBurrParticles(ctx, filter) {
      const { L, state: s } = this;
      for (const q of this.particles) {
        if (q.stage !== 'burr' || !filter(q)) continue;
        const pos = L.track.at(q.p, s.gap);
        this.drawParticle(ctx, q, L.cx + pos.r * Math.sin(q.phi), pos.y);
      }
    }

    /** Side view: the lower burr is cut, so only its rim teeth show the spin. */
    drawFlat(ctx) {
      const { L, state: s } = this;
      const { track, cx, ring } = L;
      const pts = Array.from({ length: 13 }, (_, i) => {
        const r = lerp(track.r0, track.r1, i / 12);
        return [r, track.y + track.half(r, s.gap)];
      });
      const bottom = ring.y1 - 14;
      // carrier disc and centre nut
      ctx.fillStyle = this.steel(ctx, cx - 108, cx + 108, 0.35);
      ctx.fillRect(cx - 108, bottom, 216, 14);
      ctx.fillStyle = this.steel(ctx, cx - 40, cx + 40, 0.1);
      ctx.beginPath();
      ctx.moveTo(cx - 42, bottom);
      ctx.lineTo(cx - 34, track.y + 12);
      ctx.lineTo(cx - 9, track.y - 12);
      ctx.lineTo(cx + 9, track.y - 12);
      ctx.lineTo(cx + 34, track.y + 12);
      ctx.lineTo(cx + 42, bottom);
      ctx.fill();
      for (let i = 0; i < 4; i++) {
        const a = this.angle + (i / 4) * TAU;
        if (Math.cos(a) < 0) continue;
        ctx.strokeStyle = `rgba(25,28,32,${0.7 * Math.cos(a)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.sin(a) * 9, track.y - 12);
        ctx.lineTo(cx + Math.sin(a) * 34, track.y + 12);
        ctx.stroke();
      }
      for (const side of [-1, 1]) {
        const face = new Path2D();
        face.moveTo(cx + side * track.r0, bottom);
        for (const [r, y] of pts) face.lineTo(cx + side * r, y);
        face.lineTo(cx + side * track.r1, bottom);
        face.closePath();
        ctx.fillStyle = '#8f979f';
        ctx.fill(face);
        ctx.save();
        ctx.clip(face);
        // hatching that slides with the rotation
        ctx.strokeStyle = 'rgba(40,45,51,0.75)';
        ctx.lineWidth = 2;
        const shift = (((this.angle * 9 * side) % 9) + 9) % 9;
        for (let x = -30; x < 90; x += 9) {
          const px = cx + side * track.r0 - (side < 0 ? 80 : 0) + x + shift;
          ctx.beginPath();
          ctx.moveTo(px, bottom + 2);
          ctx.lineTo(px + 26, track.y - 8);
          ctx.stroke();
        }
        ctx.restore();
        ctx.strokeStyle = '#eef1f4';
        ctx.lineWidth = 1.2;
        ctx.stroke(face);
      }
      this.drawBurrParticles(ctx, (q) => q.p < 0.18 || Math.abs(Math.sin(q.phi)) > 0.62);
    }

    drawLoose(ctx) {
      const { L, state: s } = this;
      for (const q of this.particles) {
        if (q.stage === 'burr') continue;
        this.drawParticle(ctx, q, q.x, q.y);
      }
      if (s.cling < 0.02 || !L.chute) return;
      // grounds held by static around the spout and the rim of the cup
      const rand = U.rng(31);
      const [ex, ey] = L.chute[L.chute.length - 1];
      for (let i = 0; i < 170 * s.cling; i++) {
        const onChute = rand() < 0.55;
        const drift = Math.sin(this.time * 1.4 + i) * 1.2;
        const size = 1.2 + rand() * 1.6;
        const tone = rand();
        if (onChute) {
          const [x, y] = U.pointAt(this.chuteGeo, (0.35 + rand() * 0.65) * this.chuteGeo.length);
          this.drawChip(ctx, x + (rand() < 0.5 ? -1 : 1) * (10 + rand() * 4), y + rand() * 6, size, 0, tone);
        } else {
          const a = rand() * TAU;
          const d = 22 + rand() * 38;
          this.drawChip(ctx, ex + Math.cos(a) * d + drift, ey + 14 + Math.sin(a) * d * 0.55 + drift, size, 0, tone);
        }
      }
    }

    drawCup(ctx) {
      const { cup: c } = this.L;
      const f = clamp(this.state.cup, 0, 1);
      if (f < 0.004) return;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(c.cx - c.half + 2, c.y0 + 2, c.half * 2 - 4, c.y1 - c.y0, 7);
      ctx.clip();
      const base = mixRgb(CM.grains.roastRgb(this.state.roast), INSIDE, 0.18);
      ctx.beginPath();
      ctx.moveTo(c.cx - c.half, c.y1 + 6);
      for (let x = c.cx - c.half; x <= c.cx + c.half; x += 3) ctx.lineTo(x, this.pileTop(x));
      ctx.lineTo(c.cx + c.half, c.y1 + 6);
      ctx.closePath();
      ctx.fillStyle = rgba(base);
      ctx.fill();
      ctx.clip();
      const rand = U.rng(8);
      for (let i = 0; i < 260; i++) {
        const x = c.cx + (rand() * 2 - 1) * c.half;
        const y = c.y0 + rand() * (c.y1 - c.y0 + 4);
        ctx.fillStyle = rand() < 0.5 ? 'rgba(255,215,165,0.22)' : 'rgba(20,8,2,0.35)';
        ctx.fillRect(x, y, 1.6, 1.6);
      }
      ctx.restore();
    }

    drawRotor(ctx) {
      const m = this.L.motor;
      const geared = Boolean(this.L.gears);
      const speed = geared ? -(this.L.gears.big.r / this.L.gears.small.r) : 1;
      const r = m.half * 0.46;
      const y0 = m.y0 + 18;
      const h = m.y1 - m.y0 - 50;
      ctx.fillStyle = this.steel(ctx, m.cx - r, m.cx + r, 0.2);
      ctx.fillRect(m.cx - r, y0, r * 2, h);
      for (let i = 0; i < 8; i++) {
        const a = this.angle * speed + (i / 8) * TAU;
        const c = Math.cos(a);
        if (c < 0) continue;
        ctx.fillStyle = i % 2 ? `rgba(200,120,60,${0.75 * c})` : `rgba(20,22,25,${0.7 * c})`;
        ctx.fillRect(m.cx + Math.sin(a) * r - 3 * c, y0, 6 * c + 0.5, h);
      }
      if (this.state.run > 0.05) {
        ctx.strokeStyle = `rgba(255,190,110,${0.35 * this.state.run})`;
        ctx.lineWidth = 2;
        ctx.strokeRect(m.cx - r - 2, y0 - 2, r * 2 + 4, h + 4);
      }
    }

    /** The crank swings around the axis, so its arm shortens and lengthens. */
    drawCrank(ctx) {
      const { crank: k, cx } = this.L;
      const x = cx + Math.cos(this.angle) * k.length;
      const near = Math.sin(this.angle); // toward the viewer
      const drop = near * 9;
      const scale = 1 + near * 0.12;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#2a2e33';
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(cx, k.y);
      ctx.lineTo(x, k.y + drop);
      ctx.stroke();
      ctx.strokeStyle = '#c3c9cf';
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.fillStyle = '#d8b04a';
      ctx.beginPath();
      ctx.arc(cx, k.y, 9, 0, TAU);
      ctx.fill();
      const w = 22 * scale;
      const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
      g.addColorStop(0, '#4a2a15');
      g.addColorStop(0.4, '#a86c42');
      g.addColorStop(1, '#3a1e0e');
      ctx.fillStyle = g;
      ctx.beginPath();
      const h = (k.y - k.knobTop) * scale;
      ctx.roundRect(x - w / 2, k.y + drop - h, w, h, 9);
      ctx.fill();
    }

    /* ---------- blade grinder ---------- */

    /** Alive fragments with their position; the blade throws them around. */
    eachFragment(fn) {
      const { state: s, L } = this;
      const { bowl } = L;
      const crush = clamp(s.crush, 0, 1);
      const pile = 58 - 26 * crush;
      for (const f of this.fragments) {
        if (crush < f.born || crush >= f.dies) continue;
        const phi = f.phi + this.angle * 0.12 * f.speed;
        const spread = lerp(f.r, Math.min(1, 0.45 + f.r * 0.55), s.run);
        const r = spread * (bowl.half - 8);
        const rest = bowl.y1 - 8 - f.pile * pile * (1 - 0.35 * f.r);
        const hop = Math.abs(Math.sin(this.time * (3.5 + f.speed * 3) + f.hop * TAU));
        const y = rest - s.run * hop * (30 + 78 * f.hop);
        fn(f, r, phi, y);
      }
    }

    drawBowl(ctx) {
      const { cx, bowl, track } = this.L;
      const s = this.state;
      this.drawRod(ctx, cx, this.L.shaft.y0, this.L.shaft.y1, 6);
      const paint = (front) => this.eachFragment((f, r, phi, y) => {
        if (Math.cos(phi) >= 0 !== front) return;
        const x = cx + r * Math.sin(phi);
        const low = y > bowl.y1 - 34 ? bowl.half - 8 - (y - bowl.y1 + 34) * 0.5 : bowl.half - 8;
        const px = cx + clamp(x - cx, -low, low);
        if (f.born < 0) this.drawBean(ctx, px, y, f.size, f.rot, f.tone);
        else this.drawChip(ctx, px, y, f.size, f.rot + this.angle * 0.1, f.tone);
      });
      paint(false);
      // two-armed blade: a solid bar at rest, a blurred disc at speed
      const len = Math.cos(this.angle) * track.r;
      if (s.run > 0.3) {
        const g = ctx.createLinearGradient(cx - track.r, 0, cx + track.r, 0);
        g.addColorStop(0, 'rgba(225,232,238,0.15)');
        g.addColorStop(0.5, 'rgba(225,232,238,0.5)');
        g.addColorStop(1, 'rgba(225,232,238,0.15)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(cx, track.y, track.r, 6, 0, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = '#dfe4e9';
      ctx.strokeStyle = '#4b5158';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(cx - len, track.y - 6);
      ctx.lineTo(cx, track.y - 1);
      ctx.lineTo(cx + len, track.y - 6);
      ctx.lineTo(cx + len * 0.95, track.y - 1);
      ctx.lineTo(cx, track.y + 5);
      ctx.lineTo(cx - len * 0.95, track.y - 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d8b04a';
      ctx.fillRect(cx - 7, track.y - 6, 14, 11);
      paint(true);
    }

    /* ---------- magnifier ---------- */

    drawLoupe(ctx) {
      const { loupe: l } = this.L;
      const { result } = this.sim;
      CM.grains.paint(ctx, this.grounds, l.cx, l.cy, {
        roast: this.state.roast, time: this.time,
        mark: { fines: CM.grind.FINES_LIMIT, boulders: result.d50 * 2 },
      });
      ctx.save();
      ctx.fillStyle = 'rgba(233,220,198,0.88)';
      ctx.beginPath();
      ctx.roundRect(l.cx - 48, l.cy + l.r - 44, 96, 30, 8);
      ctx.fill();
      ctx.restore();
      CM.grains.scaleBar(ctx, this.grounds, l.cx, l.cy + l.r - 21);
    }
  }

  CM.Grinder = Grinder;
})();
