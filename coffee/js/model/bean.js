/* Green bean model: variety, altitude and processing → what the bean brings.

   Scores run 0–10 and describe tendencies people commonly report, not
   measurements. Composition figures are typical textbook ranges. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});

  const VARIETIES = Object.freeze({
    heirloom: {
      name: '埃塞俄比亚原生种', species: 'arabica', acid: 7.6, sweet: 7, body: 4.2, bitter: 2.4, aroma: 8.4,
      notes: { floral: 7, citrus: 7, tea: 6, berry: 3 },
      story: '咖啡的老家。森林里成千上万种野生近亲混着长，花香和柑橘香最突出。',
    },
    gesha: {
      name: '瑰夏', species: 'arabica', acid: 7.4, sweet: 8.2, body: 3.8, bitter: 2, aroma: 9.6,
      notes: { floral: 9.5, citrus: 7.5, tea: 6.5, tropical: 4 },
      story: '从埃塞俄比亚传到巴拿马后一鸣惊人。茉莉花、佛手柑香气极强，产量低、价格高。',
    },
    sl28: {
      name: 'SL28', species: 'arabica', acid: 8.8, sweet: 7.2, body: 6, bitter: 2.6, aroma: 7.8,
      notes: { berry: 7, citrus: 7, stone: 4 },
      story: '肯尼亚上世纪选育。酸度高而饱满，常有黑醋栗、番茄般的多汁感。',
    },
    bourbon: {
      name: '波旁', species: 'arabica', acid: 5.8, sweet: 7.8, body: 6, bitter: 2.8, aroma: 6.4,
      notes: { stone: 5, caramel: 3, nut: 3, chocolate: 2 },
      story: '阿拉比卡的两大古老支系之一。甜感好、均衡，是许多现代品种的父母。',
    },
    caturra: {
      name: '卡杜拉', species: 'arabica', acid: 6.2, sweet: 6.6, body: 5.4, bitter: 2.8, aroma: 6,
      notes: { citrus: 4.5, stone: 3, nut: 3.5, caramel: 2 },
      story: '波旁的矮株突变，好种好收，中南美洲的主力。风味干净均衡。',
    },
    catimor: {
      name: '卡蒂姆', species: 'arabica', acid: 4.8, sweet: 5.6, body: 6, bitter: 3.6, aroma: 4.8,
      notes: { nut: 4.5, spice: 2.5, earthy: 2, chocolate: 2 },
      story: '带有罗布斯塔血统，抗叶锈病，云南种得最多。处理得好同样能干净甜美。',
    },
    robusta: {
      name: '罗布斯塔', species: 'robusta', acid: 1.8, sweet: 3.2, body: 8.6, bitter: 7, aroma: 3.4,
      notes: { earthy: 5, nut: 5, rubber: 4.5, chocolate: 2.5 },
      story: '另一个物种。耐热抗病，咖啡因约为阿拉比卡的两倍，苦味重，做意式时表面那层油沫（crema）厚，常用于速溶和意式拼配。',
    },
  });

  /* Green bean composition, % of dry mass, typical mid-range values. */
  const COMPOSITION = Object.freeze({
    arabica: { polysaccharide: 50, lipid: 15, protein: 11, sucrose: 8, cga: 6.5, acid: 2, caffeine: 1.2, other: 6.3 },
    robusta: { polysaccharide: 51, lipid: 10, protein: 12, sucrose: 4.5, cga: 9, acid: 1.8, caffeine: 2.3, other: 9.4 },
  });

  const PROCESSES = Object.freeze({
    washed: {
      name: '水洗', acid: 0.6, sweet: 0, body: -0.5, aroma: 0.3, clarity: 9, days: [8, 15],
      notes: { floral: 1, citrus: 1, tea: 1 },
      short: '去掉果肉，发酵洗净果胶，再带壳晒干。味道最干净，最能喝出品种和产地。',
    },
    honey: {
      name: '蜜处理', acid: -0.2, sweet: 0.8, body: 0.5, aroma: 0.2, clarity: 7, days: [12, 25],
      notes: { stone: 2, caramel: 1.5, berry: 1 },
      short: '去掉果皮，留着黏黏的果胶一起晒。没有蜂蜜，甜感和醇厚介于水洗和日晒之间。',
    },
    natural: {
      name: '日晒', acid: -0.7, sweet: 1, body: 1.2, aroma: 0.5, clarity: 5, days: [20, 35],
      notes: { berry: 4.5, wine: 4, tropical: 3, chocolate: 1 },
      short: '整颗果实直接晒干，果肉一直裹着豆子。莓果、酒香浓郁，管理不好容易有杂味。',
    },
    wethulled: {
      name: '湿刨', acid: -2, sweet: -0.2, body: 2, aroma: 0.4, clarity: 4, days: [6, 12],
      notes: { earthy: 5.5, spice: 4.5, chocolate: 2 },
      short: '印尼多雨，豆子半干时就先脱壳再晒。酸低、厚重，带草本和香料味。',
    },
  });

  const ORIGINS = Object.freeze([
    { id: 'yirgacheffe', name: '耶加雪菲', country: '埃塞俄比亚', variety: 'heirloom', altitude: 1950, process: 'washed', lat: 6.2 },
    { id: 'guji', name: '古吉日晒', country: '埃塞俄比亚', variety: 'heirloom', altitude: 2050, process: 'natural', lat: 5.8 },
    { id: 'nyeri', name: '涅里', country: '肯尼亚', variety: 'sl28', altitude: 1750, process: 'washed', lat: -0.4 },
    { id: 'boquete', name: '波奎特瑰夏', country: '巴拿马', variety: 'gesha', altitude: 1700, process: 'washed', lat: 8.8 },
    { id: 'huila', name: '慧兰', country: '哥伦比亚', variety: 'caturra', altitude: 1650, process: 'washed', lat: 2.5 },
    { id: 'tarrazu', name: '塔拉珠蜜处理', country: '哥斯达黎加', variety: 'caturra', altitude: 1600, process: 'honey', lat: 9.7 },
    { id: 'cerrado', name: '喜拉多', country: '巴西', variety: 'bourbon', altitude: 1050, process: 'natural', lat: -18.9 },
    { id: 'baoshan', name: '保山', country: '中国云南', variety: 'catimor', altitude: 1400, process: 'washed', lat: 25 },
    { id: 'mandheling', name: '曼特宁', country: '印尼苏门答腊', variety: 'catimor', altitude: 1250, process: 'wethulled', lat: 2.5 },
    { id: 'daklak', name: '多乐', country: '越南', variety: 'robusta', altitude: 550, process: 'natural', lat: 12.7 },
  ]);

  const DEFAULTS = Object.freeze({ variety: 'heirloom', altitude: 1950, process: 'washed' });
  const LIMITS = Object.freeze({ altitude: [400, 2300] });
  const REF_ALTITUDE = 1400;

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const score = (v) => Math.round(clamp(v, 0, 10) * 100) / 100;

  function normalize(bean = {}) {
    const altitude = Number(bean.altitude ?? NaN);
    return {
      variety: Object.hasOwn(VARIETIES, bean.variety) ? bean.variety : DEFAULTS.variety,
      altitude: Number.isFinite(altitude) ? clamp(altitude, ...LIMITS.altitude) : DEFAULTS.altitude,
      process: Object.hasOwn(PROCESSES, bean.process) ? bean.process : DEFAULTS.process,
    };
  }

  /** Climate of a farm near the equator at this altitude. The sea-level value is
   *  set so that arabica country (about 1000–2200 m) comes out at 23–16 °C. */
  function climate(altitude) {
    const temp = 29.4 - 0.0061 * altitude; // the air cools about 0.6 °C per 100 m
    return {
      temp: Math.round(temp * 10) / 10,
      months: Math.round((6.2 + 0.0019 * altitude) * 10) / 10, // flower to ripe cherry
    };
  }

  /** What a green bean brings to the cup. */
  function profile(bean) {
    const b = normalize(bean);
    const v = VARIETIES[b.variety];
    const p = PROCESSES[b.process];
    const a = (b.altitude - REF_ALTITUDE) / 600;
    const base = COMPOSITION[v.species];
    const notes = { ...v.notes };
    for (const [id, w] of Object.entries(p.notes)) notes[id] = (notes[id] || 0) + w;
    // thin mountain air slows ripening: more aroma up high, more nut and earth down low
    for (const id of ['floral', 'citrus', 'berry', 'stone', 'tea']) if (notes[id]) notes[id] *= clamp(1 + 0.18 * a, 0.5, 1.4);
    for (const id of ['nut', 'earthy']) if (notes[id]) notes[id] *= clamp(1 - 0.15 * a, 0.6, 1.4);
    return {
      ...b,
      acid: score(v.acid + p.acid + 1.4 * a),
      sweet: score(v.sweet + p.sweet + 0.8 * a),
      body: score(v.body + p.body - 0.4 * a),
      bitter: score(v.bitter - 0.3 * a),
      aroma: score(v.aroma + p.aroma + 0.7 * a),
      clarity: p.clarity,
      density: Math.round(695 + 38 * a + (v.species === 'robusta' ? 25 : 0)), // g/l, bulk
      caffeine: base.caffeine,
      sucrose: Math.round((base.sucrose + 0.9 * a) * 10) / 10,
      cga: base.cga,
      notes,
    };
  }

  CM.bean = { VARIETIES, PROCESSES, ORIGINS, COMPOSITION, DEFAULTS, LIMITS, normalize, profile, climate };
  if (typeof module !== 'undefined') module.exports = CM.bean;
})();
