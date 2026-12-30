/* The whole chain: one recipe from farm to cup.

   A recipe has one part per station. run() passes the result of each station
   to the next: bean → roast → grind → brew → taste. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});

  const STATIONS = Object.freeze([
    { id: 'bean', name: '豆子' },
    { id: 'roast', name: '烘焙' },
    { id: 'grind', name: '研磨' },
    { id: 'water', name: '水' },
    { id: 'brew', name: '冲煮' },
  ]);

  const METHOD_IDS = Object.freeze(['espresso', ...['pourover', 'frenchpress', 'aeropress', 'coldbrew']]);
  const ESPRESSO = Object.freeze({
    id: 'espresso', name: '意式', d50: 285, usual: { under: 25, ideal: 45, over: 28 },
    defaults: { dose: 18, stopYield: 36, temp: 93, pressure: 9, preinfusion: 5, arch: 'dual', milk: 0 },
  });
  const methodInfo = (id) => (id === 'espresso' ? ESPRESSO : CM.filter.METHODS[id]);

  const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

  /** Deep merge into a new object; neither input is changed. */
  function merge(base, patch) {
    const out = { ...base };
    for (const [k, v] of Object.entries(patch || {})) out[k] = isPlain(v) && isPlain(base?.[k]) ? merge(base[k], v) : v;
    return out;
  }

  /** Burr gap (or blade time) that suits a brew method. */
  function grindFor(method, grind) {
    const { d50 } = methodInfo(method);
    if (grind.type !== 'blade') return { ...grind, gap: CM.grind.gapForD50(d50, grind) };
    const runs = Array.from({ length: 57 }, (_, i) => i + 4);
    const miss = (seconds) => Math.abs(CM.grind.simulateGrind({ ...grind, seconds }).result.d50 - d50);
    return { ...grind, seconds: runs.reduce((a, b) => (miss(b) < miss(a) ? b : a)) };
  }

  const DEFAULTS = Object.freeze({
    bean: { ...CM.bean.DEFAULTS, origin: 'yirgacheffe' },
    roast: { degree: 0.3, defects: { scorch: 0, baked: 0, under: 0 }, days: 12, storage: 'valve' },
    grind: { type: 'conical', gap: CM.grind.gapForD50(720, { type: 'conical' }), seconds: 11, wear: 0 },
    water: { ...CM.water.DEFAULTS },
    brew: {
      method: 'pourover',
      espresso: { ...ESPRESSO.defaults },
      ...Object.fromEntries(CM.filter.ORDER.map((id) => [id, { ...CM.filter.METHODS[id].defaults }])),
    },
  });

  /** Same recipe brewed another way, with a grind to match. */
  function withMethod(recipe, method) {
    return merge(recipe, { brew: { method }, grind: grindFor(method, recipe.grind) });
  }

  function brewEspresso(r, grind, fresh, water) {
    const e = r.brew.espresso;
    const shot = CM.extraction.simulateShot({
      ...e, roast: r.roast.degree, grind: grind.result.d50,
      preinfusion: e.preinfusion,
    });
    const ey = shot.result.ey * water.extraction * (1 - 0.1 * Math.max(0, fresh.co2 - 0.55));
    const { mean: _mean, ...shares } = CM.grind.sharesAt(grind.psd, Math.max(2, ey));
    return {
      method: 'espresso', sim: shot, time: shot.result.shotTime, beverage: shot.result.yield,
      tds: shot.result.yield > 0 ? (ey * shot.params.dose) / shot.result.yield : 0, ey, shares,
      target: CM.sensory.ESPRESSO_TARGET, body: CM.sensory.ESPRESSO_BODY, clarity: 0.6, usual: ESPRESSO.usual, temp: e.temp, channel: shot.result.channel,
      dose: shot.params.dose, waterUsed: shot.result.yield + shot.params.dose, milk: e.milk || 0,
    };
  }

  function brewFilter(r, grind, fresh) {
    const { method } = r.brew;
    const sim = CM.filter.simulateBrew({
      ...r.brew[method], method, psd: grind.psd, roast: r.roast.degree, gas: fresh.co2, water: r.water,
    });
    const m = CM.filter.METHODS[method];
    const { result: x } = sim;
    return {
      method, sim, time: x.time, beverage: x.beverage, tds: x.tds, ey: x.ey, shares: x.shares,
      target: m.target, body: m.body, clarity: m.clarity, channel: 0, usual: m.usual, temp: sim.params.temp,
      dose: sim.params.dose, waterUsed: sim.params.dose * sim.params.ratio, milk: 0,
    };
  }

  /** Run a recipe through every station. */
  function run(recipe) {
    const bean = CM.bean.profile(recipe.bean);
    const fresh = CM.roast.freshness({ ...recipe.roast });
    const roast = { ...recipe.roast, level: CM.roast.levelOf(recipe.roast.degree), chemistry: CM.roast.chemistry(recipe.roast.degree) };
    const grind = CM.grind.simulateGrind({ ...recipe.grind, dose: recipe.brew[recipe.brew.method].dose, roast: roast.degree });
    const water = CM.water.effect(recipe.water);
    const brew = recipe.brew.method === 'espresso' ? brewEspresso(recipe, grind, fresh, water) : brewFilter(recipe, grind, fresh);
    const parts = { bean, roast, fresh, water, brew };
    const taste = CM.sensory.taste({ ...parts, milk: brew.beverage > 0 ? brew.milk / brew.beverage : 0 });
    const notes = CM.sensory.aromaNotes(bean, roast.degree, roast.defects, fresh, brew.clarity);
    return {
      recipe, ...parts, grind,
      cup: { taste, notes, score: CM.sensory.harmony(taste, parts), text: CM.sensory.describe(taste, notes, brew) },
    };
  }

  /* ---------- where does the taste come from ---------- */

  /** A plain medium cup of the same method, for comparison. */
  function baseline(method) {
    const plain = merge(DEFAULTS, {
      bean: { variety: 'caturra', altitude: 1400, process: 'washed', origin: null },
      roast: { degree: 0.45 },
    });
    return withMethod(plain, method);
  }

  /** How much each station moves one taste away from the plain cup. */
  function attribute(recipe, tasteId) {
    const ref = baseline(recipe.brew.method);
    const full = run(recipe).cup.taste[tasteId];
    return STATIONS.map(({ id, name }) => ({
      station: id, name, delta: full - run({ ...recipe, [id]: ref[id] }).cup.taste[tasteId],
    })).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  }

  /** Where 100 g of green beans end up. All in grams. */
  function massFlow(out, green = 100) {
    const { degree } = out.roast;
    const water = green * (0.085 + 0.012 * degree); // moisture driven off
    const gas = green * (0.024 + 0.085 * Math.pow(degree, 1.3)); // CO₂, aroma, chaff
    const roasted = green - water - gas;
    const extracted = (roasted * out.brew.ey) / 100;
    return {
      cherry: green * 6, green, water, gas, roasted, extracted, spent: roasted - extracted,
      cups: roasted / out.brew.dose,
      brewWater: (roasted / out.brew.dose) * out.brew.waterUsed,
    };
  }

  /* ---------- presets ---------- */

  const recipe = (method, patch) => {
    const start = withMethod(DEFAULTS, method);
    const next = merge(start, patch);
    return patch.grind ? next : { ...next, grind: grindFor(method, next.grind) };
  };

  const PRESETS = Object.freeze([
    { id: 'yirga', name: '耶加雪菲手冲', text: '花香柑橘，清亮', recipe: recipe('pourover', {}) },
    {
      id: 'classic', name: '经典意式', text: '巧克力坚果，厚实',
      recipe: recipe('espresso', { bean: { origin: 'cerrado', variety: 'bourbon', altitude: 1050, process: 'natural' }, roast: { degree: 0.6 } }),
    },
    {
      id: 'latte', name: '拿铁', text: '深一点的豆子才盖得过牛奶',
      recipe: recipe('espresso', { bean: { origin: 'baoshan', variety: 'catimor', altitude: 1400, process: 'washed' }, roast: { degree: 0.62 }, brew: { espresso: { milk: 160 } } }),
    },
    {
      id: 'gesha', name: '瑰夏手冲', text: '茉莉、佛手柑',
      recipe: recipe('pourover', { bean: { origin: 'boquete', variety: 'gesha', altitude: 1700, process: 'washed' }, roast: { degree: 0.22, days: 18 }, brew: { pourover: { temp: 93, ratio: 16 } }, grind: { type: 'flat', gap: CM.grind.gapForD50(700, { type: 'flat' }) } }),
    },
    {
      id: 'mandheling', name: '曼特宁法压', text: '草本香料，低酸',
      recipe: recipe('frenchpress', { bean: { origin: 'mandheling', variety: 'catimor', altitude: 1250, process: 'wethulled' }, roast: { degree: 0.64 }, brew: { frenchpress: { temp: 90 } } }),
    },
    {
      id: 'summer', name: '日晒冷萃', text: '莓果酒香，顺滑',
      recipe: recipe('coldbrew', { bean: { origin: 'guji', variety: 'heirloom', altitude: 2050, process: 'natural' }, roast: { degree: 0.38 } }),
    },
    { id: 'blade', name: '翻车：桨叶磨', text: '又酸又苦', bad: true, recipe: recipe('pourover', { grind: { type: 'blade', seconds: 11 } }) },
    { id: 'stale', name: '翻车：放了半年', text: '香气全无', bad: true, recipe: recipe('pourover', { roast: { days: 180 } }) },
    { id: 'raw', name: '翻车：夹生豆', text: '青草味、涩', bad: true, recipe: recipe('pourover', { roast: { degree: 0.08, defects: { scorch: 0.4, baked: 0, under: 0.9 } } }) },
    { id: 'hard', name: '翻车：硬水低温', text: '酸不亮、味不出', bad: true, recipe: recipe('pourover', { water: { hardness: 300, alkalinity: 220 }, brew: { pourover: { temp: 80 } } }) },
  ]);

  CM.chain = {
    STATIONS, METHOD_IDS, DEFAULTS, PRESETS, methodInfo, merge, grindFor, withMethod, run, baseline, attribute, massFlow,
  };
  if (typeof module !== 'undefined') module.exports = CM.chain;
})();
