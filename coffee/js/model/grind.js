/* Grind model.

   A small deterministic model, tuned so that trends are right and numbers
   land in realistic ranges; it is not a laboratory model.

   - Size: the volume distribution is two log-normal peaks. The main peak
     follows the burr gap (or, for a blade, the time); the fines peak sits
     near 45 μm because brittle beans always shatter into some dust.
   - Work: Bond's law, W = K·(1/√d − 1/√D). Finer coffee costs more energy,
     which sets the torque and, with friction, the temperature rise.
   - Extraction: a particle's extraction depends on its size relative to the
     size the brew was dialled in for; big ones lag, small ones overshoot. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});

  const DEFAULTS = Object.freeze({
    type: 'conical',
    gap: 250, // μm between the burrs at the narrowest point
    seconds: 15, // blade grinder only
    rpm: null, // null: the type's usual speed
    dose: 18,
    roast: 0.5, // 0 light … 1 dark, same scale as the extraction model
    wear: 0, // 0 fresh … 1 worn out
    rdt: 0, // μl water per gram of beans (Ross droplet technique)
  });

  const LIMITS = Object.freeze({
    gap: [80, 1300],
    seconds: [3, 60],
    dose: [7, 40],
    roast: [0, 1],
    wear: [0, 1],
    rdt: [0, 20],
  });

  const BIN_LO = 8; // μm
  const BIN_HI = 5000;
  const BINS = 84;
  const FINES_D = 45; // μm, median of the fines peak
  const FINES_SIGMA = 0.5;
  const FINES_LIMIT = 100; // μm, below this counts as fines
  const BEAN_D = 6500; // μm, equivalent size of a whole bean
  const BEAN_MASS = 0.14; // g
  const DENSITY = 0.7; // g/cm³, apparent density of roasted beans
  const BOND_K = 890; // J/g·√μm
  const HEAT_CAPACITY = 1.7; // J/(g·K)
  const REF_D = 300; // μm
  const TAIL = 0.15; // share of the grinding time spent on the last few beans

  const MAX_EY = 30; // % soluble mass
  const EY_IDEAL = Object.freeze([16, 24]); // % window for a single particle

  /* Median sizes are rough community ranges, not a standard. */
  const METHODS = Object.freeze([
    { id: 'turkish', name: '土耳其', range: [70, 180], fines: 1, like: '面粉' },
    { id: 'espresso', name: '意式', range: [230, 350], fines: 0.4, like: '比细盐还细一点' },
    { id: 'moka', name: '摩卡壶', range: [350, 500], fines: 0.4, like: '细盐' },
    { id: 'aeropress', name: '爱乐压', range: [450, 680], fines: 0.3, like: '白砂糖' },
    { id: 'pourover', name: '手冲', range: [600, 900], fines: 0.15, like: '粗砂糖' },
    { id: 'frenchpress', name: '法压', range: [900, 1300], fines: 0.1, like: '粗海盐' },
  ]);

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const round = (v, digits) => Math.round(v * 10 ** digits) / 10 ** digits;

  /* ---------- input ---------- */

  function toNumber(v, fallback) {
    if (v === null || v === undefined || v === '') return fallback;
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }

  function normalize(params = {}) {
    const { TYPES } = CM.grinders;
    const type = Object.hasOwn(TYPES, params.type) ? params.type : DEFAULTS.type;
    const p = { type };
    for (const [key, [lo, hi]] of Object.entries(LIMITS)) {
      p[key] = clamp(toNumber(params[key], DEFAULTS[key]), lo, hi);
    }
    const { min, max, def } = TYPES[type].rpm;
    p.rpm = clamp(toNumber(params.rpm, def), min, max);
    return p;
  }

  /* ---------- size distribution ---------- */

  /** Median of the main peak in μm. */
  function mainPeak(p, seconds = p.seconds) {
    if (p.type === 'blade') {
      const load = Math.pow(p.dose / 18, 0.4) * Math.pow(20000 / p.rpm, 0.5);
      return Math.min(BEAN_D, 6200 * Math.pow(Math.max(seconds, 0.5), -0.84) * load);
    }
    return 45 + 1.05 * p.gap;
  }

  function finesShare(p, main) {
    const t = CM.grinders.TYPES[p.type];
    const roast = 0.8 + 0.4 * p.roast; // dark beans are brittle
    const speed = 1 + 0.12 * Math.log2(p.rpm / t.rpm.def);
    const wear = 1 + 0.35 * p.wear;
    const size = p.type === 'blade' ? 1 + p.seconds / 14 : Math.pow(REF_D / main, 0.75);
    return clamp(t.fines * roast * speed * wear * size, 0.01, 0.55);
  }

  const gauss = (x, mu, s) => Math.exp(-0.5 * ((x - mu) / s) ** 2) / (s * Math.sqrt(2 * Math.PI));

  /** Volume distribution as log-spaced bins {lo, hi, d, mass, density}. */
  function distribution(main, sigma, fines) {
    const step = Math.log(BIN_HI / BIN_LO) / BINS;
    const raw = Array.from({ length: BINS }, (_, i) => {
      const x = Math.log(BIN_LO) + (i + 0.5) * step;
      const density = fines * gauss(x, Math.log(FINES_D), FINES_SIGMA)
        + (1 - fines) * gauss(x, Math.log(main), sigma);
      return { lo: Math.exp(x - step / 2), hi: Math.exp(x + step / 2), d: Math.exp(x), density };
    });
    const total = raw.reduce((s, b) => s + b.density, 0);
    return raw.map((b) => ({ ...b, density: b.density / (total * step), mass: b.density / total }));
  }

  /** Size below which the given fraction of the mass lies. */
  function percentile(psd, f) {
    let acc = 0;
    for (const b of psd) {
      if (acc + b.mass >= f) return b.lo * Math.pow(b.hi / b.lo, (f - acc) / b.mass);
      acc += b.mass;
    }
    return psd[psd.length - 1].hi;
  }

  /** Mass fraction finer than d. */
  function massBelow(psd, d) {
    return psd.reduce((s, b) => {
      if (b.hi <= d) return s + b.mass;
      if (b.lo >= d) return s;
      return s + b.mass * (Math.log(d / b.lo) / Math.log(b.hi / b.lo));
    }, 0);
  }

  /* ---------- geometry and extraction of single particles ---------- */

  /** Outer surface in cm²/g for spheres of d μm. */
  const surfacePerGram = (d) => 6 / (DENSITY * d * 1e-4);
  /** How many spheres of d μm make one gram. */
  const piecesPerGram = (d) => 1 / (DENSITY * (Math.PI / 6) * Math.pow(d * 1e-4, 3));

  /** Extraction (%) of a particle of size d in a brew dialled in for `target`. */
  function particleEY(d, target) {
    return MAX_EY * (1 - Math.exp(-1.1 * Math.pow(target / d, 1.2)));
  }

  /** Shares (%) of the mass that end up under-, well and over-extracted. */
  function evenness(psd, target) {
    const sum = { under: 0, ideal: 0, over: 0 };
    for (const b of psd) {
      const ey = particleEY(b.d, target);
      const key = ey < EY_IDEAL[0] ? 'under' : ey > EY_IDEAL[1] ? 'over' : 'ideal';
      sum[key] += b.mass * 100;
    }
    return sum;
  }

  /** Shares when the brew as a whole reached a mean extraction of `ey` %. */
  function sharesAt(psd, ey) {
    let lo = 1;
    let hi = 5000;
    const mean = (target) => psd.reduce((s, b) => s + b.mass * particleEY(b.d, target), 0);
    for (let i = 0; i < 40; i++) {
      const mid = Math.sqrt(lo * hi);
      if (mean(mid) < ey) lo = mid;
      else hi = mid;
    }
    const target = Math.sqrt(lo * hi);
    return { ...evenness(psd, target), mean: mean(target) };
  }

  /* ---------- machine ---------- */

  /** Grinding work in J/g (Bond's law). */
  function grindingWork(d, p) {
    const work = BOND_K * (1 / Math.sqrt(d) - 1 / Math.sqrt(BEAN_D));
    return Math.max(0, work) * (1.12 - 0.24 * p.roast) * (1 + 0.3 * p.wear);
  }

  function throughput(p, main) {
    const t = CM.grinders.TYPES[p.type];
    return t.rate * Math.pow(main / REF_D, 0.7) * (p.rpm / t.rpm.def)
      * (0.88 + 0.24 * p.roast) * (1 - 0.35 * p.wear);
  }

  function temperatureRise(p, work, seconds) {
    const t = CM.grinders.TYPES[p.type];
    if (p.type === 'blade') return 0.75 * seconds * Math.pow(p.rpm / t.rpm.def, 1.5) * Math.pow(18 / p.dose, 0.5);
    const friction = 1 + 0.3 * (p.rpm / t.rpm.def - 1) + 0.25 * p.wear;
    const warmBurrs = 1 + p.dose / 120;
    return (work * t.heatShare / HEAT_CAPACITY) * friction * warmBurrs;
  }

  /** Static 0..10: finer, darker coffee and faster grinders charge more; water discharges. */
  function staticCharge(p, d50) {
    const speed = p.type === 'hand' ? 0.6 : p.type === 'conical' ? 0.85 : 1;
    const dry = 10 * (0.45 + 0.5 * p.roast) * Math.pow(REF_D / d50, 0.35) * speed;
    return clamp(dry * Math.exp(-p.rdt / 6), 0, 10);
  }

  function retained(p, d50, charge) {
    const t = CM.grinders.TYPES[p.type];
    return t.retention * Math.pow(REF_D / d50, 0.4) * (0.6 + 0.1 * charge);
  }

  /* ---------- brew methods ---------- */

  /** How well this grind suits each brew method, best first (score 0–100). */
  function rankMethods(d50, even, fines) {
    return METHODS.map((m) => {
      const [lo, hi] = m.range;
      const miss = d50 < lo ? Math.log(lo / d50) : d50 > hi ? Math.log(d50 / hi) : 0;
      const centre = Math.abs(Math.log(d50 / Math.sqrt(lo * hi))) * 4;
      const tooFine = Math.max(0, fines / 100 - m.fines) * 60;
      const uneven = Math.max(0, 50 - even.ideal) * 2;
      return { id: m.id, name: m.name, score: Math.round(clamp(100 - miss * 170 - centre - tooFine - uneven, 0, 100)) };
    }).sort((a, b) => b.score - a.score);
  }

  /* ---------- main entry ---------- */

  /**
   * Grind one dose.
   * @param {object} params see DEFAULTS and LIMITS
   * @returns {{params, psd, result}}
   */
  function simulateGrind(params) {
    const p = normalize(params);
    const t = CM.grinders.TYPES[p.type];
    const main = mainPeak(p);
    const psd = distribution(main, t.sigma * (1 + 0.45 * p.wear), finesShare(p, main));
    const [d10, d50, d90] = [0.1, 0.5, 0.9].map((f) => percentile(psd, f));

    const work = grindingWork(main, p);
    const time = p.type === 'blade' ? p.seconds : p.dose / throughput(p, main) / (1 - TAIL);
    const omega = (p.rpm * 2 * Math.PI) / 60;
    const power = (work * p.dose) / time;
    const even = evenness(psd, d50);
    const fines = massBelow(psd, FINES_LIMIT) * 100;
    const charge = staticCharge(p, d50);
    const surface = psd.reduce((s, b) => s + b.mass * surfacePerGram(b.d), 0);

    return {
      params: p,
      psd,
      result: {
        d10: round(d10, 0),
        d50: round(d50, 0),
        d90: round(d90, 0),
        span: round((d90 - d10) / d50, 2),
        fines: round(fines, 1),
        boulders: round((1 - massBelow(psd, d50 * 2)) * 100, 1),
        under: round(even.under, 1),
        ideal: round(even.ideal, 1),
        over: round(even.over, 1),
        time: round(time, 1),
        rate: round(p.dose / time, 2),
        work: round(work, 1),
        power: round(power, 1),
        torque: round(power / omega, 2),
        tempRise: round(temperatureRise(p, work, p.seconds), 1),
        retention: round(retained(p, d50, charge), 2),
        static: round(charge, 1),
        surface: round(surface, 0),
        edgeSpeed: round((Math.PI * t.diameter / 1000) * (p.rpm / 60), 2),
        methods: rankMethods(d50, even, fines),
      },
    };
  }

  /** State of a grind after t seconds: grams ground, warmth, current size. */
  function progressAt(sim, t) {
    const { params: p, result: r } = sim;
    const f = clamp(t / r.time, 0, 1);
    const tempRise = r.tempRise * f;
    if (p.type === 'blade') {
      return { f, ground: p.dose * f, tempRise, size: mainPeak(p, Math.max(0.5, t)) };
    }
    // steady feed first, then the last beans bounce around on top of the burrs
    const steady = 1 - TAIL;
    const x = f / steady;
    const ground = x < 0.85 ? x : 0.85 + 0.15 * (1 - Math.pow(1 - (x - 0.85) / (1 / steady - 0.85), 2));
    return { f, ground: p.dose * Math.min(1, ground), tempRise, size: r.d50 };
  }

  /** Burr gap that gives a median size of d50 μm with otherwise equal settings. */
  function gapForD50(d50, params = {}) {
    let [lo, hi] = LIMITS.gap;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (simulateGrind({ ...params, gap: mid }).result.d50 < d50) lo = mid;
      else hi = mid;
    }
    return Math.round((lo + hi) / 2);
  }

  CM.grind = {
    DEFAULTS, LIMITS, METHODS, EY_IDEAL, FINES_LIMIT, BEAN_D, BEAN_MASS,
    simulateGrind, progressAt, gapForD50, distribution, evenness, sharesAt,
    surfacePerGram, piecesPerGram, particleEY,
  };
  if (typeof module !== 'undefined') module.exports = CM.grind;
})();
