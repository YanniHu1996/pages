/* Roast model.

   - Heat: the bean follows the drum temperature with a lag that grows with
     density and load; drying soaks up heat, first crack gives a little back.
   - Probe: what the roaster reads. It starts hot and lags, which is why every
     curve dips to a "turning point" although the beans only ever warm up.
   - Colour: browning reactions speed up exponentially with temperature.
     Degree 0 (very light) … 1 (very dark) is the scale the brewing models use. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});

  const DEFAULTS = Object.freeze({
    charge: 195, // °C, drum when the beans go in
    heat: 76, // % burner power until the beans turn yellow
    ease: 24, // % by which power is cut after that
    airflow: 50, // %
    load: 80, // % of the drum's rated batch
    development: 110, // s from first crack to drop
  });

  const LIMITS = Object.freeze({
    charge: [150, 230], heat: [40, 100], ease: [0, 60], airflow: [10, 100], load: [40, 120], development: [10, 300],
  });

  const DT = 0.5; // s
  const SAMPLE_EVERY = 2; // s
  const MAX_TIME = 1200; // s
  const GREEN_MOISTURE = 11; // %
  const REF_DENSITY = 700; // g/l
  const YELLOW_T = 150;
  const CRACK_T = 196;
  const CRACK2_T = 224;

  const LEVELS = Object.freeze([
    { id: 'verylight', name: '极浅', max: 0.12, drop: '约 200°C', look: '浅肉桂色，表面皱', taste: '尖锐的酸，像谷物和青柠' },
    { id: 'light', name: '浅烘', max: 0.3, drop: '约 205°C', look: '浅棕，干燥无油', taste: '花香、果酸明亮，最能喝出产地' },
    { id: 'mediumlight', name: '中浅', max: 0.42, drop: '约 209°C', look: '棕色，褶皱舒展', taste: '果酸柔和，甜感上来' },
    { id: 'medium', name: '中烘', max: 0.58, drop: '约 213°C', look: '栗棕色，光滑', taste: '酸甜平衡，焦糖和坚果' },
    { id: 'mediumdark', name: '中深', max: 0.75, drop: '约 219°C', look: '深棕，微微反光', taste: '巧克力、厚实，酸很少' },
    { id: 'dark', name: '深烘', max: 0.9, drop: '约 225°C，进入二爆', look: '近黑，表面冒油', taste: '苦甜、烟熏，产地味被盖住' },
    { id: 'verydark', name: '极深', max: Infinity, drop: '230°C 以上', look: '乌黑油亮', taste: '焦苦、炭味' },
  ]);

  const STORAGE = Object.freeze({
    open: { name: '敞口', gas: 0.45, aroma: 0.28 },
    valve: { name: '单向阀袋', gas: 1, aroma: 1 },
    freezer: { name: '密封冷冻', gas: 9, aroma: 8 },
  });

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const round = (v, digits) => Math.round(v * 10 ** digits) / 10 ** digits;
  const bell = (x, centre, width) => Math.exp(-(((x - centre) / width) ** 2));

  function normalize(params = {}) {
    return Object.fromEntries(Object.entries(LIMITS).map(([key, [lo, hi]]) => {
      const v = Number(params[key] ?? NaN);
      return [key, Number.isFinite(v) ? clamp(v, lo, hi) : DEFAULTS[key]];
    }));
  }

  const levelOf = (degree) => LEVELS.find((l) => degree <= l.max);

  /** Taste potential of beans roasted to a degree, each 0 … about 1. */
  function chemistry(degree) {
    const d = clamp(degree, 0, 1.1);
    return {
      acid: 1.12 * Math.exp(-2 * Math.pow(d, 1.25)),
      sweet: 0.5 + 0.55 * bell(d, 0.42, 0.3),
      bitter: 0.12 + 0.88 * Math.pow(d, 1.6),
      body: 0.5 + 0.55 * bell(d, 0.68, 0.36),
      aroma: 0.5 + 0.55 * bell(d, 0.34, 0.34),
    };
  }

  /** Colour index from accumulated browning. Calibrated on usual drop temperatures. */
  const degreeOf = (browning) => clamp((Math.log(browning + 1e-9) - 0.52) / 3.41, 0, 1.1);

  /** Power (%) in force at a moment of the roast. */
  const powerAt = (p, yellow) => (yellow ? p.heat * (1 - p.ease / 100) : p.heat);

  /**
   * Roast one batch.
   * @param {object} params see DEFAULTS and LIMITS
   * @param {{density:number}} [bean] a bean profile; dense beans heat more slowly
   */
  function simulateRoast(params, bean = {}) {
    const p = normalize(params);
    const density = clamp(Number(bean.density) || REF_DENSITY, 600, 800);
    const lag = 300 * Math.pow(density / REF_DENSITY, 1.2) * (0.72 + 0.35 * (p.load / 80) - 0.07 * (p.airflow / 50));
    const s = { drum: p.charge, bean: 22, probe: p.charge, moisture: GREEN_MOISTURE, browning: 0 };
    const events = { charge: { t: 0, temp: p.charge } };
    const samples = [];
    let lowest = Infinity;
    let dropAt = MAX_TIME;
    let crackRise = null;
    let nextSample = 0;
    let t = 0;
    let history = [];
    for (; t <= dropAt + 1e-9; t += DT) {
      const power = powerAt(p, Boolean(events.yellow));
      const goal = 160 + 1.4 * power - 0.12 * (p.airflow - 50);
      s.drum += ((goal - s.drum) / 80) * DT;
      const drying = 0.0052 * Math.exp(0.017 * (s.bean - 100)) * Math.max(0, s.moisture - 1) * DT;
      s.moisture -= Math.min(drying, 0.03);
      const crackling = events.crack && t - events.crack.t < 60 ? 0.012 : 0;
      const before = s.bean;
      s.bean += ((s.drum - s.bean) / lag + crackling) * DT - drying * 2.6;
      s.browning += Math.exp(0.082 * (s.bean - 206)) * (DT / 20);
      const seen = s.bean * 0.92 + s.drum * 0.08;
      s.probe += ((seen - s.probe) / 32) * DT;
      if (s.probe < lowest) lowest = s.probe;
      else if (!events.turning && s.probe > lowest + 0.3) events.turning = { t: round(t, 0), temp: round(lowest, 0) };
      if (!events.yellow && s.bean >= YELLOW_T) events.yellow = { t: round(t, 0), temp: YELLOW_T };
      if (!events.crack && s.bean >= CRACK_T) {
        events.crack = { t: round(t, 0), temp: CRACK_T };
        crackRise = ((s.bean - before) / DT) * 60;
        dropAt = Math.min(MAX_TIME, t + p.development);
      }
      if (!events.crack2 && s.bean >= CRACK2_T) events.crack2 = { t: round(t, 0), temp: CRACK2_T };
      history = [...history.slice(-60), s.probe];
      if (t + 1e-9 >= nextSample) {
        const ror = history.length > 30 ? ((s.probe - history[0]) / ((history.length - 1) * DT)) * 60 : 0;
        samples.push({
          t, bean: s.bean, probe: s.probe, drum: s.drum, ror, power,
          moisture: s.moisture, degree: degreeOf(s.browning), expansion: expansionAt(s, events, t),
        });
        nextSample += SAMPLE_EVERY;
      }
    }
    const time = Math.min(MAX_TIME, dropAt);
    const degree = degreeOf(s.browning);
    events.drop = { t: round(time, 0), temp: round(s.bean, 0) };
    if (!events.turning) events.turning = { t: 0, temp: round(lowest, 0) };
    const dtr = events.crack ? ((time - events.crack.t) / time) * 100 : 0;
    return {
      params: p,
      samples,
      events,
      result: {
        time: round(time, 0),
        degree: round(degree, 3),
        level: levelOf(degree).id,
        levelName: levelOf(degree).name,
        dropTemp: round(s.bean, 0),
        dtr: round(dtr, 1),
        crackRise: crackRise === null ? 0 : round(crackRise, 1),
        moisture: round(s.moisture, 1),
        weightLoss: round(GREEN_MOISTURE - s.moisture + 2.4 + 8.5 * Math.pow(degree, 1.3), 1),
        agtron: Math.round(clamp(92 - 62 * degree, 22, 95)),
        defects: defectsOf(p, { degree, time, dtr, crackRise, cracked: Boolean(events.crack) }),
      },
    };
  }

  /** Volume of the bean relative to green. */
  function expansionAt(s, events, t) {
    const warm = 1 + 0.18 * clamp((s.bean - 120) / 76, 0, 1);
    return warm + (events.crack ? 0.42 * clamp((t - events.crack.t) / 90, 0, 1) : 0);
  }

  /** Roasting mistakes, each 0 (none) … 1 (severe). */
  function defectsOf(p, { degree, time, dtr, crackRise, cracked }) {
    const scorch = clamp((p.charge - 208) / 26, 0, 1) * clamp((p.heat - 70) / 26, 0, 1) * 1.1;
    const slow = clamp((time - 780) / 300, 0, 1);
    const flat = cracked ? clamp((6.4 - crackRise) / 3.5, 0, 1) : 1;
    const short = clamp((9 - dtr) / 7, 0, 1);
    const raw = clamp((0.1 - degree) / 0.1, 0, 1);
    return {
      scorch: round(clamp(scorch, 0, 1), 2),
      baked: round(clamp(0.6 * slow + 0.6 * flat, 0, 1), 2),
      under: round(cracked ? clamp(Math.max(short, raw), 0, 1) : 1, 2),
    };
  }

  function sampleAt(sim, t) {
    const { samples } = sim;
    const i = clamp(t / SAMPLE_EVERY, 0, samples.length - 1);
    const a = samples[Math.floor(i)];
    const b = samples[Math.min(samples.length - 1, Math.floor(i) + 1)];
    const f = i - Math.floor(i);
    return Object.fromEntries(Object.keys(a).map((k) => [k, a[k] + (b[k] - a[k]) * f]));
  }

  /** Settings that reach a wanted degree with the default heat plan. */
  function paramsFor(degree, bean) {
    let [lo, hi] = LIMITS.development;
    const plan = degree > 0.7 ? { ease: 8 } : degree < 0.25 ? { ease: 30 } : {};
    for (let i = 0; i < 14; i++) {
      const mid = (lo + hi) / 2;
      if (simulateRoast({ ...DEFAULTS, ...plan, development: mid }, bean).result.degree < degree) lo = mid;
      else hi = mid;
    }
    return { ...DEFAULTS, ...plan, development: Math.round((lo + hi) / 2) };
  }

  /* ---------- after the roast ---------- */

  /** Gas and aroma left after some days of rest. */
  function freshness({ days = 10, storage = 'valve', degree = 0.4 } = {}) {
    const s = STORAGE[storage] || STORAGE.valve;
    const d = clamp(Number(days) || 0, 0, 720);
    const co2 = Math.exp(-d / (9.5 * (1.3 - 0.6 * degree) * s.gas));
    const aroma = Math.exp(-Math.pow(d / (75 * (1.2 - 0.45 * degree) * s.aroma), 1.15));
    const stage = aroma < 0.5 ? 'stale' : co2 > 0.62 ? 'gassy' : aroma < 0.74 ? 'fading' : 'peak';
    return { co2: round(co2, 4), aroma: round(aroma, 4), stage };
  }

  const STAGES = Object.freeze({
    gassy: { name: '太新鲜', text: '二氧化碳还很多，冲煮时猛冒泡，水进不去，萃取不稳。' },
    peak: { name: '赏味期', text: '气排得差不多，香气还足。' },
    fading: { name: '开始走味', text: '香气明显变淡，抓紧喝完。' },
    stale: { name: '陈了', text: '油脂氧化，喝起来像纸板。' },
  });

  CM.roast = {
    DEFAULTS, LIMITS, LEVELS, STORAGE, STAGES, MAX_TIME, YELLOW_T, CRACK_T, CRACK2_T, GREEN_MOISTURE,
    normalize, simulateRoast, sampleAt, paramsFor, chemistry, levelOf, freshness,
  };
  if (typeof module !== 'undefined') module.exports = CM.roast;
})();
