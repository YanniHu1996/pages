/* From chemistry to words: combine what the bean brought, what the roast did
   and how the brew went into taste scores (0–10), aroma notes and a verdict.
   The weights are judgement calls, tuned so that trends match common tasting
   experience. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});

  /* `roast` is the window [centre, width] of roast degree where a note shows. */
  const NOTES = Object.freeze({
    floral: { name: '花香', eg: '茉莉、橙花', group: '花与茶', from: 'bean', roast: [0.12, 0.34], color: '#e7a7c8', why: '来自品种，高海拔更明显。分子轻、怕热，烘深一点就散了。' },
    tea: { name: '茶感', eg: '红茶、佛手柑', group: '花与茶', from: 'bean', roast: [0.15, 0.32], color: '#c98f5a', why: '水洗的埃塞俄比亚和瑰夏常见，口感轻、干净。' },
    citrus: { name: '柑橘', eg: '柠檬、橙子', group: '水果', from: 'bean', roast: [0.18, 0.34], color: '#f2c14e', why: '主要是柠檬酸。海拔高、水洗、浅烘时最亮。' },
    stone: { name: '核果', eg: '桃、杏、李子', group: '水果', from: 'bean', roast: [0.3, 0.32], color: '#f4a261', why: '酸甜都足时的联想，苹果酸是主角。' },
    berry: { name: '莓果', eg: '蓝莓、草莓', group: '水果', from: 'process', roast: [0.25, 0.36], color: '#b0486f', why: '日晒时果肉裹着豆子发酵，留下的酯类香气。' },
    tropical: { name: '热带水果', eg: '菠萝、芒果', group: '水果', from: 'process', roast: [0.25, 0.34], color: '#ef8e3b', why: '酯类香气，来自品种或较重的发酵。' },
    wine: { name: '酒香', eg: '红酒、朗姆', group: '发酵', from: 'process', roast: [0.32, 0.4], color: '#7c2f4a', why: '发酵产生的醇和酯。恰到好处是酒香，过头就成了烂水果。' },
    nut: { name: '坚果', eg: '榛子、杏仁', group: '坚果可可', from: 'roast', roast: [0.48, 0.26], color: '#b98a5a', base: 3.4, why: '美拉德反应生成的吡嗪类香气，中烘时最明显。' },
    caramel: { name: '焦糖', eg: '太妃糖、蜂蜜', group: '甜香', from: 'roast', roast: [0.48, 0.24], color: '#d98a3d', base: 4.6, why: '糖受热脱水变成焦糖，甜香来自这里。' },
    chocolate: { name: '巧克力', eg: '可可、黑巧', group: '坚果可可', from: 'roast', roast: [0.66, 0.26], color: '#6b3f2a', base: 5, why: '烘焙中后段，美拉德产物继续变大变苦，像可可。' },
    toast: { name: '烤面包', eg: '麦芽、饼干', group: '甜香', from: 'roast', roast: [0.55, 0.2], color: '#c79257', base: 2.4, why: '和烤面包皮是同一种反应：氨基酸遇到糖。' },
    spice: { name: '香料', eg: '丁香、雪松', group: '香料草本', from: 'roast', roast: [0.74, 0.32], color: '#a5562f', base: 1.4, why: '深烘时绿原酸分解出的酚类，湿刨豆也常有。' },
    earthy: { name: '泥土草本', eg: '蘑菇、烟草', group: '香料草本', from: 'process', roast: [0.68, 0.5], color: '#7a7348', why: '湿刨、低海拔和罗布斯塔常见，喜欢的人很喜欢。' },
    smoky: { name: '烟熏', eg: '木炭、烤焦', group: '烘烤', from: 'roast', roast: [1.02, 0.22], color: '#4a4542', base: 9, why: '烘到二爆以后，纤维开始炭化。' },
    rubber: { name: '橡胶', eg: '轮胎、药味', group: '瑕疵', from: 'bean', roast: [0.7, 0.6], color: '#5d5a66', why: '低质罗布斯塔的典型杂味。', bad: true },
    grassy: { name: '青草', eg: '生豆、青豌豆', group: '瑕疵', from: 'defect', roast: null, color: '#8fae5a', why: '发展不足，豆芯还是生的。', bad: true },
    cereal: { name: '谷物', eg: '爆米花、麦片', group: '瑕疵', from: 'defect', roast: null, color: '#cdb98a', why: '烘焙拖得太久，香气平淡，像干面包。', bad: true },
    ash: { name: '焦苦', eg: '烟灰、烧焦', group: '瑕疵', from: 'defect', roast: null, color: '#3b3634', why: '入锅太烫，表面烧焦，里面还没熟。', bad: true },
    paper: { name: '纸板', eg: '旧书、潮木', group: '瑕疵', from: 'defect', roast: null, color: '#a99f8d', why: '油脂氧化，豆子放陈了。', bad: true },
  });

  const TASTES = Object.freeze([
    { id: 'acid', name: '酸', color: '#ffd166' },
    { id: 'sweet', name: '甜', color: '#f4a261' },
    { id: 'bitter', name: '苦', color: '#9a6248' },
    { id: 'body', name: '醇厚', color: '#c98b5a' },
    { id: 'astringent', name: '涩', color: '#9a8f86' },
    { id: 'aroma', name: '香', color: '#e7a7c8' },
  ]);

  const ESPRESSO_TARGET = 9.5; // % TDS
  const ESPRESSO_BODY = 1;

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const round = (v, digits) => Math.round(v * 10 ** digits) / 10 ** digits;
  const bell = (x, centre, width) => Math.exp(-(((x - centre) / width) ** 2));

  /** Aroma notes with weights, strongest first. */
  function aromaNotes(bean, degree, defects, fresh, clarity) {
    const out = [];
    for (const [id, n] of Object.entries(NOTES)) {
      let w = 0;
      if (n.roast) w = ((bean.notes[id] || 0) + (n.base || 0)) * bell(degree, ...n.roast) * (0.12 + 0.88 * fresh.aroma);
      if (id === 'grassy') w = 9 * defects.under;
      if (id === 'cereal') w = 8 * defects.baked;
      if (id === 'ash') w = 9 * defects.scorch;
      if (id === 'paper') w = 9 * clamp((0.62 - fresh.aroma) / 0.45, 0, 1);
      // a cloudy brew blurs delicate notes
      if (n.group === '花与茶') w *= 0.55 + 0.45 * clarity;
      if (w > 0.6) out.push({ id, weight: round(w, 2) });
    }
    return out.sort((a, b) => b.weight - a.weight);
  }

  /**
   * Taste of the cup.
   * @param {object} x
   *   bean     profile from CM.bean
   *   roast    { degree, defects }
   *   fresh    from CM.roast.freshness
   *   water    effect from CM.water
   *   brew     { tds, ey, shares, usual, target, body, clarity, channel, temp }
   *   milk     g of milk per g of coffee (0: black)
   */
  function taste({ bean, roast, fresh, water, brew, milk = 0 }) {
    const c = CM.roast.chemistry(roast.degree);
    const strength = clamp(brew.tds / brew.target, 0.3, 1.8);
    const under = clamp((19 - brew.ey) / 6, 0, 1);
    const over = clamp((brew.ey - 21.5) / 5, 0, 1);
    // even a good grinder leaves some grounds off target; only the excess hurts
    const sourPart = clamp((brew.shares.under - brew.usual.under) / 40, 0, 1);
    const burntPart = clamp((brew.shares.over - brew.usual.over) / 40, 0, 1);
    const stale = 1 - fresh.aroma;
    const d = roast.defects;
    const milky = clamp(milk / 5, 0, 1);
    const cold = brew.temp < 40 ? 0.76 : 1; // cold water leaves acids and aroma behind

    const acid = bean.acid * cold * c.acid * water.acid * (0.62 + 0.38 * strength) * (1 + 0.55 * under + 0.35 * sourPart - 0.25 * over) * (1 - 0.6 * milky);
    const sweet = (bean.sweet * c.sweet * bell(brew.ey, 20.3, 6.5) * (1 - 0.45 * Math.max(sourPart, burntPart)) * (0.7 + 0.3 * Math.min(1, strength))
      * (1 - 0.35 * stale) * (1 - 0.5 * Math.max(d.baked, d.under, d.scorch))) + 2.2 * milky;
    const bitter = (7.2 * c.bitter + 0.32 * bean.bitter) * (0.45 + 0.55 * strength) * (1 + 0.5 * over + 0.4 * burntPart - 0.35 * under) * (1 - 0.5 * milky)
      + 2.6 * d.scorch;
    const body = (1.4 + 0.5 * bean.body) * c.body * (0.35 + 0.65 * brew.body) * (0.55 + 0.45 * strength) * 1.7 + 2 * milky - 1.2 * water.thin;
    const astringent = (0.7 + 2.6 * over + 3.4 * burntPart + 2.4 * d.under + 0.12 * Math.max(0, bean.cga - 6) * 4 + 2.4 * (brew.channel || 0)) * (1 - 0.6 * milky);
    const aroma = bean.aroma * cold * c.aroma * fresh.aroma * (1 - 0.5 * water.dull) * (1 - 0.45 * Math.max(d.baked, d.scorch));
    const raw = { acid, sweet, bitter, body, astringent, aroma };
    return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, round(clamp(v, 0, 10), 2)]));
  }

  /** Harmony 0–100: how far the cup is from something most people enjoy. */
  function harmony(t, { roast, fresh, brew, water }) {
    const strength = brew.tds / brew.target;
    const d = roast.defects;
    let s = 88;
    s -= 4.5 * Math.max(0, Math.abs(brew.ey - 20.2) - 1.8);
    s -= 45 * Math.max(0, Math.abs(Math.log(strength)) - 0.16);
    s -= 6 * Math.max(0, t.astringent - 1.8);
    s -= 5 * Math.max(0, t.bitter - 5.2);
    s -= 5 * Math.max(0, t.acid - t.sweet - 1.8);
    s -= 1.3 * Math.max(0, brew.usual.ideal - brew.shares.ideal);
    s -= 34 * Math.max(d.scorch, d.baked, d.under);
    s -= 40 * Math.max(0, 0.72 - fresh.aroma);
    s -= 9 * Math.max(0, fresh.co2 - 0.6) * 2.5;
    s -= 12 * water.dull + 7 * water.thin;
    s += 1.8 * (t.sweet - 5) + 0.9 * (t.aroma - 5) + 0.5 * Math.min(0, t.body - 3);
    return Math.round(clamp(s, 5, 99));
  }

  const UNEVEN = 14; // % fewer grounds on target than usual before both faults show

  /** One sentence for the cup. */
  function describe(t, notes, brew) {
    const strength = brew.tds / brew.target;
    const weight = strength < 0.78 ? '偏淡' : strength > 1.28 ? '偏浓' : t.body > 6 ? '厚实' : t.body < 3.2 ? '轻盈' : '适中';
    const lead = [
      [t.astringent > 3.6, '带涩口'],
      [brew.usual.ideal - brew.shares.ideal > UNEVEN && brew.shares.under > brew.usual.under && brew.shares.over > brew.usual.over, '又酸又苦，两种毛病混在一起'],
      [t.acid > 6.4 && t.acid > t.sweet + 2.2, '酸得明显'],
      [t.bitter > 6, '苦味主导'],
      [t.acid > 4.4 && t.sweet > 4.6, '酸甜明亮'],
      [t.sweet > 5.2, '甜感清楚'],
      [t.bitter > 4.2, '苦甜平衡'],
    ].find(([hit]) => hit);
    const good = notes.filter((n) => !NOTES[n.id].bad).slice(0, 3).map((n) => NOTES[n.id].name);
    const bad = notes.filter((n) => NOTES[n.id].bad && n.weight > 2.5).map((n) => NOTES[n.id].name);
    return `口感${weight}，${lead ? lead[1] : '味道平和'}${good.length ? `，有${good.join('、')}` : ''}${bad.length ? `；夹杂${bad.join('、')}味` : ''}。`;
  }

  CM.sensory = { NOTES, TASTES, ESPRESSO_TARGET, ESPRESSO_BODY, taste, aromaNotes, harmony, describe };
  if (typeof module !== 'undefined') module.exports = CM.sensory;
})();
