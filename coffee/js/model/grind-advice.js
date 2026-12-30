/* Turn a grind result into plain-language findings, most important first. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});

  const RULES = [
    {
      id: 'uneven',
      level: 'bad',
      when: ({ result: r }) => r.ideal < 45,
      title: '粗细差太多',
      text: ({ params: p, result: r }) => `只有 ${r.ideal.toFixed(0)}% 的粉能萃取得刚好，其余不是过萃就是欠萃，杯子里会又苦又酸。${p.type === 'blade' ? '桨叶没有间隙来限制大小，改用短促点按、边打边摇能改善一点，根本办法是换刀盘式磨豆机。' : '检查刀盘是否磨损、松动或没有对齐。'}`,
    },
    {
      id: 'worn',
      level: 'bad',
      when: ({ params: p }) => p.wear > 0.55,
      title: '刀盘钝了',
      text: () => '钝齿靠挤压而不是切割：出粉慢、发热多、细粉多。家用钢刀大约能磨几百公斤豆子，明显变慢、需要越调越细时就该换。',
    },
    {
      id: 'hot',
      level: 'warn',
      when: ({ result: r }) => r.tempRise > 16,
      title: '升温偏高',
      text: ({ params: p, result: r }) => `粉温大约升高 ${r.tempRise.toFixed(0)}°C，香气挥发更快。${p.type === 'blade' ? '分几次短打，中间停一停。' : '可以降低转速、减少连续研磨，或者磨粗一点。'}`,
    },
    {
      id: 'static',
      level: 'warn',
      when: ({ result: r }) => r.static > 6,
      title: '静电明显',
      text: () => '粉会粘在出粉口和杯壁，还会结团飞粉。磨之前给豆子喷一点水（每克约 5–15 微升，也就是一两下喷雾）就能大幅缓解。',
    },
    {
      id: 'heavy',
      level: 'warn',
      when: ({ params: p, result: r }) => p.type === 'hand' && r.torque > 1.4,
      title: '摇起来很费劲',
      text: ({ result: r }) => `手柄上大约要 ${r.torque.toFixed(1)} N·m 的扭矩，要摇 ${r.time.toFixed(0)} 秒。浅烘豆硬、磨得细时最累，磨粗一点就轻松了。`,
    },
    {
      id: 'choke',
      level: 'warn',
      when: ({ result: r }) => r.d50 < 220 && r.d50 > 180,
      title: '对意式来说太细',
      text: () => '粉饼阻力会非常大，水可能推不动（窒息）。只有土耳其咖啡才需要接近面粉的细度。',
    },
    {
      id: 'finesPourover',
      level: 'warn',
      when: ({ result: r }) => r.d50 > 550 && r.fines > 14,
      title: '粗粉里细粉太多',
      text: () => '细粉会堵住滤纸，手冲越流越慢；法压则会喝到泥。可以用筛粉器去掉一部分。',
    },
  ];

  /** Findings for a grind: {id, level, title, text}. Never empty. */
  function findings(sim) {
    const found = RULES.filter((rule) => rule.when(sim))
      .map((rule) => ({ id: rule.id, level: rule.level, title: rule.title, text: rule.text(sim) }));
    const best = sim.result.methods[0];
    if (best.score >= 70 && !found.some((f) => f.level === 'bad')) {
      return [{
        id: 'fit', level: 'good', title: `适合${best.name}`,
        text: `中位粒径 ${sim.result.d50} μm，落在${best.name}的常用区间，${sim.result.ideal.toFixed(0)}% 的粉能萃取得刚好。`,
      }, ...found];
    }
    if (found.length) return found;
    return [{
      id: 'between', level: 'warn', title: '不上不下的粗细',
      text: `中位粒径 ${sim.result.d50} μm，最接近${best.name}，但还差一点。看下面的研磨度对照再调。`,
    }];
  }

  CM.grindAdvice = { findings };
  if (typeof module !== 'undefined') module.exports = CM.grindAdvice;
})();
