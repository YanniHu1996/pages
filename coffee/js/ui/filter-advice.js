/* Turn a finished brew into plain-language findings, most important first. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});

  const isPour = (o) => o.brew.method === 'pourover';
  const strength = (o) => o.brew.tds / o.brew.target;

  const RULES = [
    { id: 'clogged', level: 'bad', title: '堵住了', when: (o) => isPour(o) && o.brew.time >= 300,
      text: (o) => `水用了 ${CM.cup.time(o.brew.time)} 才流完。细粉太多或磨得太细，把滤纸糊住了。磨粗一点，注水轻一点，次数少一点。` },
    { id: 'fast', level: 'warn', title: '流得太快', when: (o) => isPour(o) && o.brew.time < 135,
      text: (o) => `只用了 ${CM.cup.time(o.brew.time)}，水没来得及把味道带走。磨细一点，或者分更多次倒。` },
    { id: 'nobloom', level: 'warn', title: '没有闷蒸', when: (o) => isPour(o) && o.brew.sim.params.bloomTime < 12 && o.fresh.co2 > 0.25,
      text: () => '豆子里还有不少气，直接大水冲，气泡会把水顶开。先倒两三倍粉重的水，等半分钟。' },
    { id: 'under', level: 'bad', title: '萃取不足', when: (o) => o.brew.ey < 17,
      text: (o) => `只带走了粉里 ${o.brew.ey.toFixed(1)}% 的东西，喝起来酸而单薄。${o.brew.method === 'coldbrew' ? '多泡几个小时。' : '磨细一点、水热一点，或者时间长一点。'}` },
    { id: 'over', level: 'bad', title: '萃取过度', when: (o) => o.brew.ey > 22.8,
      text: (o) => `带走了 ${o.brew.ey.toFixed(1)}%，后面出来的多是苦和涩。磨粗一点、水凉一点，或者早点结束。` },
    { id: 'uneven', level: 'warn', title: '粗细不匀', when: (o) => o.brew.shares.ideal < o.brew.usual.ideal - 11 && o.brew.ey >= 17 && o.brew.ey <= 22.8,
      text: (o) => `只有 ${o.brew.shares.ideal.toFixed(0)}% 的粉萃得刚好。平均值看着正常，其实是过头的和不够的混在一起。` },
    { id: 'weak', level: 'warn', title: '偏淡', when: (o) => strength(o) < 0.82,
      text: (o) => `浓度 ${o.brew.tds.toFixed(2)}%，水多了或者没萃够。少倒点水最直接。` },
    { id: 'strong', level: 'warn', title: '偏浓', when: (o) => strength(o) > 1.25,
      text: (o) => `浓度 ${o.brew.tds.toFixed(2)}%。喝之前兑一点热水就行，不算失败。` },
    { id: 'hard', level: 'warn', title: '水的碱度太高', when: (o) => o.water.dull > 0.3,
      text: () => '水里的碱度把酸中和掉了，喝起来发闷。换一种水，比改别的都管用。' },
    { id: 'pure', level: 'warn', title: '水太纯', when: (o) => o.water.thin > 0.5,
      text: () => '几乎没有矿物质，味道带不出来，口感也薄。' },
    { id: 'stale', level: 'bad', title: '豆子放陈了', when: (o) => o.fresh.stage === 'stale',
      text: () => '香气已经散了，怎么冲都平。换新鲜的豆子。' },
  ];

  const GOOD_SCORE = 80;

  /** What to say when no rule fires. */
  function verdict({ brew, cup }) {
    const numbers = `浓度 ${brew.tds.toFixed(2)}%，萃取率 ${brew.ey.toFixed(1)}%`;
    if (cup.score >= GOOD_SCORE) return { id: 'good', level: 'good', title: '这一杯不错', text: `${numbers}，都在常说的好喝区间里。${cup.text}` };
    return {
      id: 'close', level: 'warn', title: '还差一点',
      text: `${numbers}。${brew.ey < 19 ? '萃取略低，磨细一点，或者多分一两次倒。' : '萃取略高，磨粗一点，或者水凉两三度。'}`,
    };
  }

  /** Findings for a chain result brewed with a filter or immersion method, worst first. Never empty. */
  function findings(out) {
    const found = RULES.filter((r) => r.when(out)).map((r) => ({ id: r.id, level: r.level, title: r.title, text: r.text(out) }));
    if (!found.length) return [verdict(out)];
    return [...found.filter((f) => f.level === 'bad'), ...found.filter((f) => f.level !== 'bad')].slice(0, 4);
  }

  CM.filterAdvice = { findings };
})();
