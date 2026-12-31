/* Filter and immersion brewing.

   Grounds are split into size classes that extract at their own pace, so an
   uneven grind shows up as an uneven cup. Two layouts share the same kinetics:
   - percolation: water is poured in stages and drains through the bed, slower
     when the grounds are fine or full of dust;
   - immersion: all the water sits with the coffee until it is strained. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});

  /* `usual`: shares (%) of grounds on and off target with a decent burr grinder;
     `target`: usual strength in % TDS; `stir`: how briskly water moves past the grounds. */
  const METHODS = Object.freeze({
    pourover: {
      id: 'pourover', name: '手冲', kind: 'percolation', d50: 720, stir: 1, usual: { under: 17, ideal: 73, over: 9 }, body: 0.42, clarity: 1, target: 1.35,
      defaults: { dose: 15, ratio: 15, temp: 92, bloomTime: 35, pours: 3, pourRate: 6 },
      limits: { dose: [10, 30], ratio: [11, 20], temp: [78, 100], bloomTime: [0, 60], pours: [1, 5], pourRate: [3, 12] },
    },
    frenchpress: {
      id: 'frenchpress', name: '法压壶', kind: 'immersion', d50: 1050, stir: 0.54, usual: { under: 32, ideal: 53, over: 15 }, body: 0.82, clarity: 0.55, target: 1.4,
      defaults: { dose: 20, ratio: 14, temp: 94, steep: 270 },
      limits: { dose: [10, 40], ratio: [10, 20], temp: [78, 100], steep: [30, 900] },
    },
    aeropress: {
      id: 'aeropress', name: '爱乐压', kind: 'immersion', d50: 560, stir: 0.76, usual: { under: 26, ideal: 58, over: 17 }, body: 0.6, clarity: 0.8, target: 1.5,
      defaults: { dose: 15, ratio: 13, temp: 88, steep: 90 },
      limits: { dose: [10, 25], ratio: [6, 18], temp: [70, 100], steep: [20, 300] },
    },
    coldbrew: {
      id: 'coldbrew', name: '冷萃', kind: 'immersion', d50: 900, stir: 0.12, usual: { under: 10, ideal: 84, over: 6 }, body: 0.62, clarity: 0.75, target: 1.6,
      defaults: { dose: 50, ratio: 11, temp: 18, steep: 14 * 3600 },
      limits: { dose: [20, 100], ratio: [6, 16], temp: [2, 25], steep: [600, 24 * 3600] },
    },
  });
  const ORDER = Object.freeze(['pourover', 'frenchpress', 'aeropress', 'coldbrew']);

  const RETAIN = 2.1; // g of water one gram of grounds holds back
  const BLOOM_RATIO = 2.5; // bloom water per gram of coffee
  const K_REF = 0.021; // 1/s at 700 μm, 92 °C, medium roast
  const SAT = 0.2; // g/g, concentration at which extraction stalls
  const FLOW_REF = 0.062; // drainage constant
  const MAX_BREW = 480; // s, give up on a clogged pour-over
  const CLASSES = 28;
  const EDGE = 0.7; // % extraction over which a share fades in
  const SAMPLES = 240;
  const ROOM = 22; // °C
  const WARM = 40; // °C, above this the brewer takes some heat and the brew cools

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const round = (v, digits) => Math.round(v * 10 ** digits) / 10 ** digits;

  function normalize(params = {}) {
    const method = Object.hasOwn(METHODS, params.method) ? params.method : 'pourover';
    const { defaults, limits } = METHODS[method];
    const p = { method };
    for (const [key, [lo, hi]] of Object.entries(limits)) {
      const v = Number(params[key] ?? NaN);
      p[key] = Number.isFinite(v) ? clamp(v, lo, hi) : defaults[key];
    }
    const roast = Number(params.roast ?? NaN);
    p.roast = Number.isFinite(roast) ? clamp(roast, 0, 1) : 0.35;
    p.gas = clamp(Number(params.gas ?? 0.3) || 0, 0, 1);
    p.water = CM.water.normalize(params.water);
    return p;
  }

  /** Merge fine histogram bins into a few classes, keeping mass and mean size. */
  function sizeClasses(psd) {
    const per = Math.ceil(psd.length / CLASSES);
    const out = [];
    for (let i = 0; i < psd.length; i += per) {
      const part = psd.slice(i, i + per);
      const mass = part.reduce((s, b) => s + b.mass, 0);
      if (mass < 1e-5) continue;
      out.push({ d: Math.exp(part.reduce((s, b) => s + b.mass * Math.log(b.d), 0) / mass), mass });
    }
    return out;
  }

  /** Surface-mean diameter: the size that governs how easily water passes. */
  const sauter = (psd) => 1 / psd.reduce((s, b) => s + b.mass / b.d, 0);

  /** Solubles within reach: less in cold water and in the cores of big grains,
   *  more from dust, whose broken cells give up even the slow bitter part. */
  function reachable(d, temp, roast) {
    const cold = 0.74 + 0.26 * clamp((temp - 5) / 85, 0, 1);
    const core = 1 - 0.22 * clamp((d - 700) / 1100, 0, 1) + 0.16 * clamp((420 - d) / 340, 0, 1);
    return CM.extraction.maxSolubles(roast) * 100 * cold * core;
  }

  function rate(d, temp, p, stir) {
    return K_REF * Math.pow(700 / Math.max(d, 60), 1.15) * Math.exp(0.041 * (temp - 92))
      * (0.86 + 0.4 * p.roast) * stir * CM.water.effect(p.water).extraction;
  }

  /** Pouring plan: [{ start, amount }] with the bloom first. */
  function schedule(p) {
    const total = p.dose * p.ratio;
    const bloom = p.bloomTime > 0 ? Math.min(total * 0.4, p.dose * BLOOM_RATIO) : 0;
    const plan = bloom ? [{ start: 0, amount: bloom, bloom: true }] : [];
    const each = (total - bloom) / p.pours;
    let start = bloom ? p.bloomTime : 0;
    for (let i = 0; i < p.pours; i++) {
      plan.push({ start, amount: each });
      start += each / p.pourRate + 12; // pause between pours
    }
    return plan;
  }

  /** Water arriving at time t in g/s. */
  function pourAt(plan, pourRate, t) {
    const now = plan.find((q) => t >= q.start && t < q.start + q.amount / pourRate);
    return now ? pourRate : 0;
  }

  /**
   * Brew one cup.
   * @param {object} params { method, psd, …METHODS[method].limits, roast, water, gas }
   * @returns {{params, samples, plan, result}}
   */
  function simulateBrew(params) {
    const p = normalize(params);
    const m = METHODS[p.method];
    const psd = params.psd || CM.grind.simulateGrind({ type: 'flat', gap: CM.grind.gapForD50(m.d50, { type: 'flat' }) }).psd;
    const classes = sizeClasses(psd).map((c) => ({ ...c, ey: 0 }));
    const percolate = m.kind === 'percolation';
    const plan = percolate ? schedule(p) : [{ start: 0, amount: p.dose * p.ratio }];
    const lastPour = percolate ? Math.max(...plan.map((q) => q.start + q.amount / p.pourRate)) : 0;
    const end = percolate ? MAX_BREW : p.steep;
    const dt = percolate ? 0.25 : p.steep / 1200;
    const every = percolate ? 1 : p.steep / SAMPLES;
    const ds = sauter(psd);
    const s = { pool: percolate ? 0 : p.dose * p.ratio, wet: 0, solids: 0, out: 0, outSolids: 0, poured: percolate ? 0 : p.dose * p.ratio };
    s.temp = percolate ? ROOM : p.temp - (p.temp > WARM ? 3 : 0);
    const around = p.temp > WARM ? ROOM : p.temp; // a cold brew is kept where it is that cold
    const samples = [];
    let next = 0;
    let t = 0;
    let flow = 0;
    // gas streaming out of very fresh coffee keeps water away; a bloom lets it escape
    const gasBlock = 1 - 0.28 * clamp((p.gas - 0.45) / 0.5, 0, 1) * (percolate ? 1 - clamp(p.bloomTime / 60, 0, 0.7) : 0.5);
    for (; t <= end; t += dt) {
      if (percolate) {
        const pour = pourAt(plan, p.pourRate, t);
        const total = s.pool + s.wet;
        s.temp = (s.temp * total + (p.temp - 1) * pour * dt) / Math.max(1e-6, total + pour * dt);
        s.poured += pour * dt;
        s.pool += pour * dt;
        const soak = Math.min(s.pool, Math.max(0, RETAIN * p.dose - s.wet) * 0.25 * dt);
        s.pool -= soak;
        s.wet += soak;
        const depth = Math.pow(p.dose / 15, 0.35);
        flow = s.wet > RETAIN * p.dose * 0.7
          ? FLOW_REF * Math.pow(ds / 330, 1.5) * Math.pow(Math.max(0, s.pool), 0.95) / depth : 0;
        flow = Math.min(flow, s.pool / dt);
      }
      s.temp += (around - s.temp) * (dt / (percolate ? 520 : 1500));
      const liquid = Math.max(1, s.pool + s.wet);
      const conc = s.solids / liquid;
      const soaked = percolate ? clamp(s.wet / (RETAIN * p.dose), 0, 1) : 1;
      const stir = m.stir * gasBlock;
      for (const c of classes) {
        const room = Math.max(0, reachable(c.d, s.temp, p.roast) - c.ey);
        const gain = room * (1 - Math.exp(-rate(c.d, s.temp, p, stir) * Math.max(0, 1 - conc / SAT) * soaked * dt));
        c.ey += gain;
        s.solids += (gain / 100) * c.mass * p.dose;
      }
      if (percolate) {
        const carried = Math.min(s.solids, conc * flow * dt);
        s.pool -= flow * dt;
        s.out += flow * dt;
        s.solids -= carried;
        s.outSolids += carried;
      }
      if (t + 1e-9 >= next) {
        samples.push(snapshot(t, s, classes, p, percolate, flow, conc));
        next += every;
      }
      if (percolate && t > lastPour && s.pool < 0.8) break;
    }
    if (!percolate) strain(s, p);
    const beverage = s.out + s.outSolids;
    // in an immersion brew the grounds keep some finished coffee: count it as extracted
    const ey = ((percolate ? s.outSolids : s.solids) / p.dose) * 100;
    // what stays behind in the wet bed never reaches the cup
    const passed = percolate ? s.outSolids / Math.max(1e-9, s.outSolids + s.solids) : 1;
    const finished = classes.map((c) => ({ ...c, ey: c.ey * passed }));
    const shares = sharesOf(finished);
    return {
      params: p,
      plan,
      samples,
      result: {
        method: p.method,
        time: round(Math.min(t, end), 0),
        beverage: round(beverage, 1),
        retained: round(s.wet + s.pool, 1),
        tds: round(beverage > 0 ? (s.outSolids / beverage) * 100 : 0, 2),
        ey: round(ey, 1),
        shares: Object.fromEntries(Object.entries(shares).map(([k, v]) => [k, round(v, 1)])),
        classes: finished.map((c) => ({ d: round(c.d, 0), mass: round(c.mass, 4), ey: round(c.ey, 1) })),
        clogged: percolate && t >= MAX_BREW,
        peakTemp: round(Math.max(...samples.map((x) => x.temp)), 1),
      },
    };
  }

  /** Shares (%) of under-, well and over-extracted grounds, with soft edges so
   *  that a size class never jumps from one side to the other. */
  function sharesOf(classes) {
    const [lo, hi] = CM.grind.EY_IDEAL;
    const edge = (x) => 1 / (1 + Math.exp(-x / EDGE));
    const under = classes.reduce((sum, c) => sum + c.mass * edge(lo - c.ey), 0);
    const over = classes.reduce((sum, c) => sum + c.mass * edge(c.ey - hi), 0);
    return { under: under * 100, ideal: (1 - under - over) * 100, over: over * 100 };
  }

  /** Separate the drink from the grounds, which keep their share of liquid. */
  function strain(s, p) {
    const keep = Math.min(0.9, (RETAIN * p.dose) / s.pool);
    s.wet = s.pool * keep;
    s.out = s.pool * (1 - keep);
    s.outSolids = s.solids * (1 - keep);
    s.pool = 0;
  }

  function snapshot(t, s, classes, p, percolate, flow, conc) {
    const drawn = classes.reduce((sum, c) => sum + c.ey * c.mass, 0);
    const out = s.out + s.outSolids;
    return {
      t, poured: s.poured, pool: s.pool, wet: s.wet, out, flow, temp: s.temp, conc: conc * 100,
      drawn, ey: percolate ? (s.outSolids / p.dose) * 100 : drawn,
      tds: percolate ? (out > 0.5 ? (s.outSolids / out) * 100 : 0) : conc * 100,
    };
  }

  function sampleAt(sim, t) {
    const { samples } = sim;
    const step = samples.length > 1 ? samples[1].t - samples[0].t : 1;
    const i = clamp(t / step, 0, samples.length - 1);
    const a = samples[Math.floor(i)];
    const b = samples[Math.min(samples.length - 1, Math.floor(i) + 1)];
    const f = i - Math.floor(i);
    return Object.fromEntries(Object.keys(a).map((k) => [k, a[k] + (b[k] - a[k]) * f]));
  }

  CM.filter = { METHODS, ORDER, RETAIN, normalize, simulateBrew, sampleAt, sauter, schedule };
  if (typeof module !== 'undefined') module.exports = CM.filter;
})();
