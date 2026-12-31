/* Diagnosis: start from what tastes wrong, try each possible change on this
   very recipe in the model, and rank the changes by how much they help. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const strength = (o) => o.brew.tds / o.brew.target;

  /* badness(out): higher is worse. */
  const SYMPTOMS = Object.freeze([
    { id: 'sour', name: '太酸', hint: '尖、像柠檬水，后面没有甜', badness: ({ cup: { taste: t } }) => t.acid - 0.6 * t.sweet },
    { id: 'bitter', name: '太苦', hint: '苦味留在舌根', badness: ({ cup: { taste: t } }) => t.bitter - 0.3 * t.sweet },
    { id: 'dry', name: '发涩', hint: '像喝浓茶，嘴巴发干', badness: ({ cup: { taste: t } }) => t.astringent },
    { id: 'both', name: '又酸又苦', hint: '两种毛病一起来', badness: ({ brew }) => (100 - brew.shares.ideal) / 10 },
    { id: 'weak', name: '太淡', hint: '像水', badness: (o) => 10 * Math.max(0, 1 - strength(o)) },
    { id: 'strong', name: '太浓', hint: '冲得喉咙发紧', badness: (o) => 10 * Math.max(0, strength(o) - 1) },
    { id: 'flat', name: '没香气', hint: '喝起来平，像纸', badness: ({ cup: { taste: t } }) => 10 - t.aroma },
  ]);

  const gapBy = (r, f) => {
    const [lo, hi] = CM.grind.LIMITS.gap;
    return r.grind.type === 'blade'
      ? { grind: { seconds: clamp(r.grind.seconds / f, 4, 45) } }
      : { grind: { gap: Math.round(clamp(r.grind.gap * f, lo, hi)) } };
  };
  /** What the brewer allows for a setting. A shot below 1:1 is not a real option. */
  const limitsOf = ({ brew }, key) => {
    if (brew.method !== 'espresso') return CM.filter.METHODS[brew.method].limits[key];
    const [lo, hi] = CM.extraction.LIMITS[key];
    return key === 'stopYield' ? [brew.espresso.dose, hi] : [lo, hi];
  };
  /** Patch that sets one brew setting within its limits; null when nothing changes. */
  const brewTo = (r, key, value) => {
    const { method } = r.brew;
    const next = clamp(value, ...limitsOf(r, key));
    return next === r.brew[method][key] ? null : { brew: { [method]: { [key]: next } } };
  };
  const brewBy = (r, key, delta) => brewTo(r, key, r.brew[r.brew.method][key] + delta);
  /** A shot stopped by the clock has no target weight: start from what it gave. */
  const shotYield = (r) => r.brew.espresso.stopYield || Math.round(CM.chain.run(r).brew.beverage);
  const waterPerDose = (r, steps) => (r.brew.method === 'espresso' ? brewTo(r, 'stopYield', shotYield(r) + 4 * steps) : brewBy(r, 'ratio', steps));

  /* Each move: a small change someone could really make next time. */
  const MOVES = Object.freeze([
    { id: 'finer', station: 'grind', text: '磨细一点', why: '表面积变大、水流变慢，溶出更多。', make: (r) => gapBy(r, 0.88) },
    { id: 'coarser', station: 'grind', text: '磨粗一点', why: '表面积变小、水流变快，溶出更少。', make: (r) => gapBy(r, 1.14) },
    { id: 'hotter', station: 'brew', text: '水温升高 3°C', why: '温度高，溶解和扩散都更快。', make: (r) => (r.brew.method === 'coldbrew' ? null : brewBy(r, 'temp', 3)) },
    { id: 'cooler', station: 'brew', text: '水温降低 3°C', why: '温度低，后段的苦味出来得少。', make: (r) => (r.brew.method === 'coldbrew' ? null : brewBy(r, 'temp', -3)) },
    { id: 'more', station: 'brew', text: '同样的粉，多用一点水', why: '更多水把更多味道带出来，但杯子会变淡。', make: (r) => waterPerDose(r, 1.5) },
    { id: 'less', station: 'brew', text: '同样的粉，少用一点水', why: '杯子变浓，萃取率略降。', make: (r) => waterPerDose(r, -1.5) },
    { id: 'longer', station: 'brew', text: '多泡一会儿', why: '接触时间越长，溶出越多。', make: (r) => scaleSteep(r, 1.3) },
    { id: 'shorter', station: 'brew', text: '少泡一会儿', why: '提前结束，少出苦涩。', make: (r) => scaleSteep(r, 0.75) },
    { id: 'burrs', station: 'grind', text: '换成刀盘式磨豆机', why: '粗细变匀，过萃和欠萃同时减少。', make: (r) => (r.grind.type === 'blade' ? { grind: CM.chain.grindFor(r.brew.method, { ...r.grind, type: 'conical', wear: 0 }) } : null) },
    { id: 'sharp', station: 'grind', text: '换新刀盘', why: '钝刀压碎豆子，细粉多、粗细乱。', make: (r) => (r.grind.type !== 'blade' && r.grind.wear > 0.3 ? { grind: { wear: 0 } } : null) },
    { id: 'water', station: 'water', text: '换成软硬适中的水', why: '碱度太高会中和酸，矿物质太少则萃取无力。', make: () => ({ water: { ...CM.water.DEFAULTS } }) },
    { id: 'fresh', station: 'roast', text: '换新鲜的豆子', why: '香气散了、油脂氧化了，怎么冲都救不回来。', make: (r) => (r.roast.days > 30 ? { roast: { days: 12 } } : null) },
    { id: 'rest', station: 'roast', text: '再养几天', why: '气太多，水进不去，萃取不稳。', make: (r) => (r.roast.days < 5 && r.roast.storage !== 'freezer' ? { roast: { days: 10 } } : null) },
    { id: 'darker', station: 'roast', text: '下次买烘得深一点的', why: '烘得越深，酸越少，越容易萃取。', make: (r) => (r.roast.degree < 0.8 ? { roast: { degree: r.roast.degree + 0.14 } } : null) },
    { id: 'lighter', station: 'roast', text: '下次买烘得浅一点的', why: '苦味主要是烘出来的。', make: (r) => (r.roast.degree > 0.25 ? { roast: { degree: r.roast.degree - 0.14 } } : null) },
    { id: 'clean', station: 'roast', text: '换一支烘得好的豆子', why: '夹生、烧焦、烘闷的味道，冲煮改不掉。', make: (r) => (Math.max(...Object.values(r.roast.defects)) > 0.2 ? { roast: { degree: Math.max(0.3, r.roast.degree), defects: { scorch: 0, baked: 0, under: 0 } } } : null) },
  ]);

  function scaleSteep(r, f) {
    const { method } = r.brew;
    const { steep } = r.brew[method];
    return steep ? brewTo(r, 'steep', Math.round(steep * f)) : null;
  }

  const MIN_GAIN = 0.08;
  const MAX_ADVICE = 5;

  /**
   * Ranked changes for a symptom.
   * @returns {{id, station, now, text, why, gain, score, patch}[]} best first; `score` is the new
   *   harmony, `now` says whether it can be done with the beans at hand
   */
  function advise(recipe, symptomId) {
    const symptom = SYMPTOMS.find((s) => s.id === symptomId) || SYMPTOMS[0];
    const before = CM.chain.run(recipe);
    const bad = symptom.badness(before);
    return MOVES.map((m) => {
      const patch = m.make(recipe);
      if (!patch) return null;
      const after = CM.chain.run(CM.chain.merge(recipe, patch));
      const gain = bad - symptom.badness(after);
      return { id: m.id, station: m.station, now: m.station !== 'roast', text: m.text, why: m.why, gain, score: after.cup.score, patch };
    })
      // a cure that ruins the rest of the cup is no cure
      .filter((a) => a && a.gain > MIN_GAIN && a.score > before.cup.score - 12)
      .sort((a, b) => b.gain - a.gain)
      .slice(0, MAX_ADVICE);
  }

  CM.doctor = { SYMPTOMS, MOVES, advise };
  if (typeof module !== 'undefined') module.exports = CM.doctor;
})();
