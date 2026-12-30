/* Roaster: a cut-away coffee roaster driven by a simulated roast. The drum
   version turns and tumbles the beans; the hot-air version lifts them on a
   column of air. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { clamp, lerp, rgba, mixRgb } = U;
  const TAU = Math.PI * 2;

  const HOME = Object.freeze({ x: 14, y: 14, w: 976, h: 624.64 });
  const DEFAULT_STATE = Object.freeze({
    power: 0, // % burner
    air: 50, // % airflow
    spin: 1, // drum or fan turning, 0 … 1
    warm: 1, // how hot the machine is, 0 … 1
    bean: 22, // °C, hottest the beans have been
    probe: 22,
    degree: 0,
    moisture: 11,
    expansion: 1,
    drying: 0, // steam leaving, 0 … 1
    heat: 0, // how much hotter the outside of a bean is than its core, 0 … 1
    crack: 0, // first crack going on, 0 … 1
    crack2: 0,
    chaff: 0, // silver skin coming off, 0 … 1
    charge: 0, // share of the batch that is in the drum
    drop: 0, // share that has left for the cooling tray
    cooling: 0,
  });

  const BEANS = 130;
  const BEAN_SIZE = 15;
  const TRANSIT = 0.55; // s, from one place to the next
  const FIRE = ['rgba(60,120,255,0.75)', 'rgba(255,150,50,0.8)', 'rgba(255,225,140,0.9)'];

  class Roaster extends CM.Stage {
    constructor(host, opts = {}) {
      super(host, { home: HOME, defaults: DEFAULT_STATE, fast: ['probe', 'bean', 'degree', 'moisture', 'expansion'], ...opts });
      this.kind = opts.kind || U.state.roaster;
      this.sim = CM.roast.simulateRoast({});
      this.moment = 0;
      this.start();
    }

    /* ---------- public API ---------- */

    setKind(kind) {
      if (kind === this.kind) return;
      this.kind = kind; // this.L follows once the artwork has been rebuilt
      this.swap();
    }

    /** The roast shown on the small curve, and the second it has reached. */
    setMoment(sim, t) {
      this.sim = sim;
      this.moment = t;
    }

    /** Put every bean where the current state wants it, without travelling. */
    settle() {
      for (const b of this.beans) {
        b.place = this.placeOf(b);
        b.trip = null;
      }
    }

    /* ---------- construction ---------- */

    build() {
      this.L = CM.roasterLayouts.layout(this.kind);
      this.opts.names = CM.roastContent.namesFor(this.kind);
      const art = CM.roasterArt.build(this.L, this.uid);
      this.handles = art.handles;
      this.backSvg.replaceChildren(...art.back.filter(Boolean));
      this.frontSvg.replaceChildren(...art.front.filter(Boolean));
      this.frontSvg.setAttribute('aria-label', `${CM.roastContent.KINDS[this.kind].name}烘豆机剖面图`);
      this.buildOverlay();
      this.angle = 0;
      this.flakes = [];
      this.chaffPile = 0;
      this.beans = this.makeBeans();
      if (this.L.kind === 'drum') {
        this.ductGeo = U.pipe(this.L.duct, 14, 2);
        this.chuteGeo = U.pipe(this.L.chute, 16, 2);
      }
      this.settle();
    }

    makeBeans() {
      const rand = U.rng(14);
      return Array.from({ length: BEANS }, (_, i) => ({
        i,
        rank: (i + 0.5) / BEANS, // order of leaving
        layer: Math.sqrt(rand()), // 1 = against the wall
        phase: rand(),
        pace: 0.85 + rand() * 0.3,
        side: rand() < 0.5 ? -1 : 1,
        rot: rand() * TAU,
        spin: (rand() - 0.5) * 7,
        tone: rand(),
        crease: rand() < 0.5,
        u: rand(),
        v: rand(),
        place: 'hopper',
        trip: null,
      }));
    }

    /* ---------- where the beans are ---------- */

    placeOf(b) {
      const s = this.target;
      if (this.L.kind === 'air') return s.charge > b.rank ? 'drum' : 'hopper';
      if (s.drop > b.rank) return 'tray';
      return s.charge > b.rank ? 'drum' : 'hopper';
    }

    /** Position of a bean once it has settled into a place. */
    spot(b, place) {
      const { L } = this;
      if (this.L.kind === 'air') return place === 'hopper' ? { x: L.chamber.cx + (b.u - 0.5) * 90, y: L.collector.y1 + 6 } : this.fountain(b);
      if (place === 'drum') return this.tumble(b);
      if (place === 'tray') return this.trayed(b);
      // packed into the funnel: wide rows on top, narrow ones below
      const { cx, y0, y1, half0, half1 } = L.hopper;
      const f = Math.sqrt(b.rank); // the narrow end empties first
      const depth = 1 - f * 0.86;
      return { x: cx + (b.u * 2 - 1) * (lerp(half0, half1, depth) - 8) * 0.92, y: lerp(y0 + 4, y1, depth) };
    }

    /** Carried up the rising wall by the vanes, then cascading back down. */
    tumble(b) {
      const { cx, cy, r } = this.L.drum;
      const rad = r * lerp(0.5, 0.9, b.layer);
      const from = -0.62;
      const to = lerp(0.75, 1.62, b.layer * 0.6 + b.u * 0.4);
      const f = b.phase;
      const CLIMB = 0.62;
      const at = (a, q) => [cx + Math.sin(a) * q, cy + Math.cos(a) * q];
      if (f < CLIMB) {
        const [x, y] = at(lerp(from, to, f / CLIMB), rad);
        return { x, y };
      }
      const k = (f - CLIMB) / (1 - CLIMB);
      const a = at(to, rad);
      const z = at(from, rad);
      // an arc that first carries on upward, then falls
      const mid = [lerp(a[0], z[0], 0.42), Math.min(a[1], z[1]) - r * 0.2 * b.layer];
      const q = 1 - k;
      return { x: q * q * a[0] + 2 * q * k * mid[0] + k * k * z[0], y: q * q * a[1] + 2 * q * k * mid[1] + k * k * z[1] };
    }

    trayed(b) {
      const { cx, y0, y1, half } = this.L.tray;
      const stir = this.angle * 0.35 * (this.state.cooling > 0.1 ? 1 : 0);
      const a = b.u * TAU + stir;
      return { x: cx + Math.sin(a) * (half - 14) * lerp(0.25, 1, b.layer), y: y1 - 14 - b.v * (y1 - y0 - 18) * 0.75 };
    }

    /** Up the middle on the air, over the top, down along the glass. */
    fountain(b) {
      const { chamber: c, plate } = this.L;
      const half = (y) => CM.roasterLayouts.chamberHalf(c, y);
      const rest = { x: c.cx + (b.u * 2 - 1) * (plate.half - 6), y: plate.y - 8 - b.v * 58 };
      const lift = clamp(this.state.spin * lerp(0.75, 1.15, this.state.air / 100), 0, 1.2);
      const top = lerp(plate.y - 70, 196 + b.v * 60, Math.min(1, lift));
      const f = b.phase;
      const wall = b.side * (half(top + 60) * lerp(0.55, 0.9, b.layer));
      let x;
      let y;
      if (f < 0.34) {
        const k = f / 0.34;
        x = c.cx + b.side * 14 * b.u;
        y = lerp(plate.y - 12, top, 1 - (1 - k) * (1 - k));
      } else if (f < 0.55) {
        const k = (f - 0.34) / 0.21;
        x = c.cx + lerp(b.side * 14 * b.u, wall, U.smooth(k));
        y = top + 60 * k * k;
      } else {
        const k = (f - 0.55) / 0.45;
        y = lerp(top + 60, plate.y - 12, k);
        x = c.cx + lerp(wall, b.side * 16 * b.u, k * k * k);
        x = clamp(x, c.cx - half(y) + 9, c.cx + half(y) - 9);
      }
      const on = clamp(lift * 1.6, 0, 1);
      return { x: lerp(rest.x, x, on), y: lerp(rest.y, y, on) };
    }

    /** Way points between two places. */
    route(from, to) {
      if (this.L.kind === 'air') return [];
      if (to === 'drum') return [[this.L.hopper.cx, this.L.hopper.y1], [this.L.hopper.cx, this.L.hopper.pipe + 8]];
      return this.L.chute.slice(0, 3);
    }

    /* ---------- per-frame update ---------- */

    updateFront(dt) {
      const s = this.state;
      this.angle = (this.angle + 2.6 * s.spin * dt) % (TAU * 100);
      for (const b of this.beans) this.moveBean(b, dt);
      this.moveChaff(dt);
      const { lcd, dials } = this.handles;
      lcd.textContent = `${Math.round(s.probe)}°C`;
      const turn = (v) => -130 + 2.6 * v;
      [s.power, s.air].forEach((v, i) => {
        const base = dials[i].getAttribute('transform').replace(/ rotate\(.*\)$/, '');
        dials[i].setAttribute('transform', `${base} rotate(${turn(v).toFixed(1)})`);
      });
    }

    moveBean(b, dt) {
      const s = this.state;
      const moving = b.place === 'drum' ? s.spin : b.place === 'tray' ? 0.25 * s.cooling : 0;
      b.phase = (b.phase + (dt * moving * b.pace) / (this.L.kind === 'air' ? 1.5 : 1.9)) % 1;
      b.rot += b.spin * dt * moving;
      const want = this.placeOf(b);
      if (want !== b.place && !b.trip) {
        const here = this.spot(b, b.place);
        const forward = (b.place === 'hopper' && want === 'drum') || (b.place === 'drum' && want === 'tray');
        if (forward) b.trip = { from: here, via: this.route(b.place, want), t: 0 };
        b.place = want;
      }
      const home = this.spot(b, b.place);
      if (b.trip) {
        b.trip.t += dt / TRANSIT;
        if (b.trip.t < 1) {
          const pts = [[b.trip.from.x, b.trip.from.y], ...b.trip.via, [home.x, home.y]];
          const f = b.trip.t * (pts.length - 1);
          const i = Math.floor(f);
          b.x = lerp(pts[i][0], pts[i + 1][0], f - i) + (b.u - 0.5) * 12 * Math.sin(b.trip.t * Math.PI);
          b.y = lerp(pts[i][1], pts[i + 1][1], f - i);
          return;
        }
        b.trip = null;
      }
      b.x = home.x;
      b.y = home.y;
    }

    /** Silver skin: drawn off with the air, spun out in the cyclone. */
    moveChaff(dt) {
      const s = this.state;
      if (s.chaff > 0.02 && this.flakes.length < 70 && Math.random() < s.chaff * dt * 40) {
        this.flakes.push({ f: 0, a: Math.random() * TAU, r: Math.random(), rot: Math.random() * TAU });
      }
      const speed = 0.16 + 0.3 * (s.air / 100);
      this.flakes = this.flakes.filter((q) => {
        q.f += dt * speed * (q.f < 0.45 ? 1.3 : 0.8);
        q.a += dt * 9;
        q.rot += dt * 6;
        if (q.f < 1) return true;
        this.chaffPile = Math.min(1, this.chaffPile + 0.012);
        return false;
      });
      if (s.charge < 0.01) this.chaffPile = 0;
    }

    /* ---------- canvas painting ---------- */

    draw() {
      const ctx = this.beginCanvas();
      if (this.L.kind === 'drum') this.drawDrum(ctx);
      else this.drawAir(ctx);
      CM.roastBean.section(ctx, this.L.bean, this.state, this.time);
      CM.roastCharts.mini(ctx, this.L.curve, this.sim, this.moment);
    }

    drawBeans(ctx, filter = () => true) {
      const s = this.state;
      const size = BEAN_SIZE * Math.cbrt(s.expansion);
      const roasted = CM.roastBean.color(s.bean, s.degree);
      const raw = CM.roastBean.color(22, 0);
      const shine = CM.roastBean.oil(s.degree);
      for (const b of this.beans) {
        if (!filter(b)) continue;
        const inHopper = b.place === 'hopper' && !b.trip;
        CM.roastBean.whole(ctx, b.x, b.y, inHopper ? BEAN_SIZE : size, b.rot, {
          rgb: inHopper ? raw : roasted, tone: b.tone, crease: b.crease, shine: inHopper ? 0 : shine,
        });
        // a bean that pops lights up for a moment
        const pop = Math.max(s.crack, s.crack2);
        if (pop > 0.05 && b.place === 'drum' && Math.sin(this.time * 6 + b.i * 12.9) > 1 - pop * 0.09) {
          ctx.strokeStyle = 'rgba(255,226,160,0.9)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(b.x, b.y, size * 0.75, 0, TAU);
          ctx.stroke();
        }
      }
    }

    drawDrum(ctx) {
      const { L, state: s } = this;
      const { cx, cy, r } = L.drum;
      this.drawFlames(ctx);
      this.drawHotAir(ctx);
      // back plate with vent holes, glowing when hot
      const plate = ctx.createRadialGradient(cx, cy + r * 0.5, r * 0.1, cx, cy, r);
      plate.addColorStop(0, rgba(mixRgb([44, 36, 32], [120, 52, 24], s.warm * 0.55)));
      plate.addColorStop(1, '#241d19');
      ctx.fillStyle = plate;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(8,5,3,0.7)';
      for (let ring = 1; ring <= 3; ring++) {
        for (let i = 0; i < ring * 8; i++) {
          const a = (i / (ring * 8)) * TAU + this.angle;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * ring * 25, cy + Math.sin(a) * ring * 25, 2.6, 0, TAU);
          ctx.fill();
        }
      }
      this.drawVanes(ctx);
      this.drawBeans(ctx, (b) => b.place === 'drum' && !b.trip);
      this.drawTray(ctx);
      this.drawBeans(ctx, (b) => b.place !== 'drum' || b.trip);
      this.drawCyclone(ctx);
    }

    /** Vanes welded inside the drum; they turn counter-clockwise on screen. */
    drawVanes(ctx) {
      const { cx, cy, r } = this.L.drum;
      for (let i = 0; i < 6; i++) {
        const a = -this.angle + (i / 6) * TAU;
        ctx.strokeStyle = '#15181b';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        const p = [[r - 2, 0], [r * 0.8, 0.12]].map(([q, lean]) => [cx + Math.cos(a - lean) * q, cy + Math.sin(a - lean) * q]);
        ctx.beginPath();
        ctx.moveTo(...p[0]);
        ctx.lineTo(...p[1]);
        ctx.stroke();
        ctx.strokeStyle = '#aab1b8';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      ctx.fillStyle = '#8d949c';
      ctx.beginPath();
      ctx.arc(cx, cy, 9, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#3a3e44';
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, TAU);
      ctx.fill();
    }

    drawFlames(ctx) {
      const { cx, y, half } = this.L.burner;
      const p = this.state.power / 100;
      if (p < 0.03) return;
      const n = 9;
      for (let i = 0; i < n; i++) {
        const x = cx - half + 13 + i * 21.5;
        const flick = 0.8 + 0.2 * Math.sin(this.time * 13 + i * 2.1) + 0.12 * Math.sin(this.time * 23 + i);
        [1, 0.68, 0.36].forEach((k, layer) => {
          const h = (8 + 34 * p) * k * flick;
          const w = 8.5 * k;
          ctx.fillStyle = FIRE[layer];
          ctx.beginPath();
          ctx.moveTo(x - w, y - 4);
          ctx.quadraticCurveTo(x - w * 0.9, y - h * 0.5, x + Math.sin(this.time * 9 + i) * 2, y - 4 - h);
          ctx.quadraticCurveTo(x + w * 0.9, y - h * 0.5, x + w, y - 4);
          ctx.fill();
        });
      }
    }

    /** Hot air: around and through the drum, then out through the duct. */
    drawHotAir(ctx) {
      const { L, state: s } = this;
      const { cx, cy, r } = L.drum;
      const strength = clamp((s.air / 100) * s.warm * s.spin, 0, 1);
      if (strength < 0.04) return;
      for (let i = 0; i < 34; i++) {
        const f = (this.time * (0.18 + 0.4 * (s.air / 100)) + i * 0.381966) % 1;
        const side = i % 2 ? 1 : -1;
        const a = lerp(0.35, Math.PI - (side > 0 ? 0.75 : 0.05), f);
        const q = r + 10 + 5 * Math.sin(i * 7);
        ctx.fillStyle = `rgba(255,170,90,${0.5 * strength * Math.sin(f * Math.PI)})`;
        ctx.beginPath();
        ctx.arc(cx + side * Math.sin(a) * q, cy + Math.cos(a) * q, 2.2, 0, TAU);
        ctx.fill();
      }
      for (let i = 0; i < 9; i++) {
        const f = (this.time * (0.4 + 0.8 * (s.air / 100)) + i / 9) % 1;
        const [x, y] = U.pointAt(this.ductGeo, f * this.ductGeo.length);
        ctx.fillStyle = `rgba(255,190,130,${0.45 * strength})`;
        ctx.beginPath();
        ctx.arc(x, y + Math.sin(i * 5) * 7, 2, 0, TAU);
        ctx.fill();
      }
    }

    drawTray(ctx) {
      const { tray: t } = this.L;
      const s = this.state;
      // stirring arm
      const reach = Math.cos(this.angle * 0.7) * (t.half - 12);
      const turning = s.cooling > 0.05 ? reach : t.half * 0.5;
      ctx.strokeStyle = '#8d949c';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(t.cx, t.y0 - 24);
      ctx.lineTo(t.cx, t.y0 + 4);
      ctx.moveTo(t.cx - turning, t.y0 + 4);
      ctx.lineTo(t.cx + turning, t.y0 + 4);
      ctx.stroke();
      ctx.lineWidth = 4;
      for (const k of [-1, -0.5, 0.5, 1]) {
        ctx.beginPath();
        ctx.moveTo(t.cx + turning * k, t.y0 + 4);
        ctx.lineTo(t.cx + turning * k, t.y1 - 9);
        ctx.stroke();
      }
      if (s.cooling < 0.05) return;
      for (let i = 0; i < 16; i++) {
        const f = (this.time * 1.1 + i * 0.381966) % 1;
        const x = t.cx + Math.sin(i * 4.1) * (t.half - 16);
        ctx.fillStyle = `rgba(120,190,255,${0.6 * s.cooling * Math.sin(f * Math.PI)})`;
        ctx.beginPath();
        ctx.arc(lerp(x, t.cx + (x - t.cx) * 0.55, f), lerp(t.y0 - 26, t.y1 + 22, f), 2.2, 0, TAU);
        ctx.fill();
      }
    }

    drawCyclone(ctx) {
      const { cyclone: y, fan } = this.L;
      const s = this.state;
      for (const q of this.flakes) {
        if (q.f < 0.3) {
          const [x, py] = U.pointAt(this.ductGeo, (q.f / 0.3) * this.ductGeo.length);
          this.flake(ctx, x, py + (q.r - 0.5) * 14, q.rot);
          continue;
        }
        const k = (q.f - 0.3) / 0.7;
        const py = lerp(y.y0 + 16, y.jar - 12, k);
        const wide = py < y.y1 ? y.half : py < y.y2 ? lerp(y.half, y.neck, (py - y.y1) / (y.y2 - y.y1)) : 14;
        this.flake(ctx, y.cx + Math.sin(q.a) * (wide - 6), py, q.rot);
      }
      if (this.chaffPile > 0) {
        const h = 6 + 34 * this.chaffPile;
        ctx.fillStyle = '#c9ab78';
        ctx.beginPath();
        ctx.moveTo(y.cx - 23, y.jar - 2);
        ctx.quadraticCurveTo(y.cx, y.jar - 2 - h * 1.6, y.cx + 23, y.jar - 2);
        ctx.fill();
      }
      this.drawFan(ctx, fan.cx, fan.cy, fan.r - 3, s.spin * (0.4 + s.air / 100));
    }

    flake(ctx, x, y, rot) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = 'rgba(226,198,146,0.95)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.6, 1.5, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    drawFan(ctx, x, y, r, speed) {
      this.fanAngle = ((this.fanAngle || 0) + speed * 0.28) % TAU;
      ctx.fillStyle = '#9aa1a9';
      for (let i = 0; i < 6; i++) {
        const a = this.fanAngle + (i / 6) * TAU;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + Math.cos(a - 0.4) * r * 0.7, y + Math.sin(a - 0.4) * r * 0.7, x + Math.cos(a) * r, y + Math.sin(a) * r);
        ctx.lineTo(x + Math.cos(a + 0.35) * r, y + Math.sin(a + 0.35) * r);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#d8b04a';
      ctx.beginPath();
      ctx.arc(x, y, r * 0.2, 0, TAU);
      ctx.fill();
    }

    drawAir(ctx) {
      const { L, state: s } = this;
      const { chamber: c, heater: h, blower: b, collector: k } = L;
      this.drawFan(ctx, c.cx, (b.y0 + b.y1) / 2, 32, s.spin * (0.5 + s.air / 80));
      // heating wire
      const glow = clamp(s.power / 100, 0, 1);
      ctx.strokeStyle = rgba(mixRgb([92, 74, 66], [255, 120, 50], glow));
      ctx.shadowColor = 'rgba(255,110,40,0.9)';
      ctx.shadowBlur = 14 * glow;
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i <= 12; i++) ctx.lineTo(c.cx - h.half + 14 + (i * (h.half * 2 - 28)) / 12, i % 2 ? h.y0 + 13 : h.y1 - 13);
      ctx.stroke();
      ctx.shadowBlur = 0;
      // the column of air: warm while roasting, cool at the end
      const tint = s.cooling > 0.4 ? '120,190,255' : '255,170,90';
      const strength = clamp(s.spin * 0.8, 0, 1);
      for (let i = 0; i < 46; i++) {
        const f = (this.time * (0.5 + 0.5 * (s.air / 100)) + i * 0.381966) % 1;
        const y = lerp(b.y0 - 4, k.y0 + 14, f);
        const half = y > c.y1 ? h.half - 14 : CM.roasterLayouts.chamberHalf(c, y) - 10;
        ctx.fillStyle = `rgba(${tint},${0.5 * strength * Math.sin(f * Math.PI)})`;
        ctx.beginPath();
        ctx.arc(c.cx + Math.sin(i * 3.7) * half * 0.9, y, 2.1, 0, TAU);
        ctx.fill();
      }
      this.drawBeans(ctx);
      for (const q of this.flakes) {
        const y = lerp(300, k.y0 + 30, Math.min(1, q.f * 1.3));
        this.flake(ctx, c.cx + Math.sin(q.a * 0.4) * 60 * (0.4 + q.r * 0.6), y, q.rot);
      }
      if (this.chaffPile > 0) {
        ctx.fillStyle = 'rgba(201,171,120,0.95)';
        const rand = U.rng(6);
        for (let i = 0; i < 120 * this.chaffPile; i++) this.flake(ctx, c.cx + (rand() - 0.5) * 166, k.y0 + 26 + rand() * 9, rand() * TAU);
      }
    }
  }

  CM.Roaster = Roaster;
})();
