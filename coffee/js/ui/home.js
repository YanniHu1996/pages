/* Overview: the panorama, the whole-chain lab, the mass flow and the laws
   that every station shares. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { $, html, esc } = U;
  const K = CM.controls;

  const STOPS = [
    { id: 'bean', href: '#bean', name: '豆子', text: '品种、海拔、处理法决定上限', x: 9 },
    { id: 'bed', href: '#b-story', name: '处理', text: '从果实变成生豆', x: 24 },
    { id: 'roast', href: '#roast', name: '烘焙', text: '把青豆变香', x: 43 },
    { id: 'grind', href: '#grinder', name: '研磨', text: '打开表面积', x: 61 },
    { id: 'brew', href: '#filter', name: '冲煮', text: '水把味道带出来', x: 78 },
    { id: 'taste', href: '#taste', name: '品尝', text: '判断并改进', x: 93 },
  ];

  /* ---------- panorama ---------- */

  function initJourney() {
    const host = $('#h-journey');
    if (!host) return;
    const scene = html('div', { class: 'scene' });
    host.append(scene);
    const journey = new CM.Journey(scene);
    for (const s of STOPS) {
      scene.append(html('a', { class: 'stop', href: s.href, style: `left:${s.x}%` }, [
        html('b', { text: s.name }), html('span', { text: s.text }),
      ]));
    }
    const follow = () => journey.setRoast(CM.cup.recipe.roast.degree);
    U.on('cup', follow);
    follow();
  }

  /* ---------- whole-chain lab ---------- */

  const pct = (v) => `${v}`;
  const days = (v) => (v >= 60 ? `${Math.round(v / 30)} 个月` : `${v} 天`);

  /** One station's group of controls. */
  function group(name, href, children) {
    return html('fieldset', { class: 'station' }, [
      html('legend', {}, [html('a', { href, text: name })]), ...children,
    ]);
  }

  function initLab() {
    const root = $('#h-lab-controls');
    if (!root) return;
    const { chain, cup } = CM;
    const change = (patch) => cup.update(patch, 'home');
    const brewPatch = (key, v) => change({ brew: { [cup.recipe.brew.method]: { [key]: v } } });

    const presets = K.presets(chain.PRESETS, (p) => cup.set(p.recipe, 'home-preset'));
    $('#h-lab-presets').append(presets.el);

    const origin = html('select', { id: 'h-origin', 'aria-label': '产地' }, [
      ...CM.bean.ORIGINS.map((o) => html('option', { value: o.id, text: `${o.country} · ${o.name}` })),
      html('option', { value: '', text: '自己搭配' }),
    ]);
    origin.addEventListener('change', () => {
      const o = CM.bean.ORIGINS.find((x) => x.id === origin.value);
      if (o) change({ bean: { origin: o.id, variety: o.variety, altitude: o.altitude, process: o.process } });
    });
    const process = K.segmented('处理法', Object.entries(CM.bean.PROCESSES).map(([id, p]) => ({ id, name: p.name })), cup.recipe.bean.process,
      (id) => change({ bean: { process: id, origin: null } }));

    const S = {
      degree: K.slider({ key: 'degree', label: '烘焙度', min: 0.05, max: 1, step: 0.01, fmt: (v) => CM.roast.levelOf(v).name, scale: ['浅', '深'] }, 'h',
        (_, v) => change({ roast: { degree: v, defects: { scorch: 0, baked: 0, under: 0 } } })),
      days: K.slider({ key: 'days', label: '烘好之后放了', min: 0, max: 180, step: 1, fmt: days }, 'h', (_, v) => change({ roast: { days: v } })),
      gap: K.slider({ key: 'gap', label: '粗细（刀盘间隙）', min: 100, max: 1250, step: 10, fmt: (v) => `${v} μm`, scale: ['细', '粗'] }, 'h', (_, v) => change({ grind: { gap: v } })),
      seconds: K.slider({ key: 'seconds', label: '打多久', min: 4, max: 45, step: 1, fmt: (v) => `${v} 秒`, scale: ['粗', '细'] }, 'h', (_, v) => change({ grind: { seconds: v } })),
      temp: K.slider({ key: 'temp', label: '水温', fmt: (v) => `${v}°C` }, 'h', (_, v) => brewPatch('temp', v)),
      ratio: K.slider({ key: 'ratio', label: '粉水比', fmt: (v) => `1 : ${pct(v)}`, scale: ['浓', '淡'] }, 'h', (_, v) => brewPatch('ratio', v)),
      yield: K.slider({ key: 'yield', label: '出液量', min: 18, max: 70, step: 1, fmt: (v) => `${v} g`, scale: ['浓', '淡'] }, 'h', (_, v) => brewPatch('stopYield', v)),
      milk: K.slider({ key: 'milk', label: '加牛奶', min: 0, max: 220, step: 10, fmt: (v) => (v ? `${v} g` : '不加') }, 'h', (_, v) => brewPatch('milk', v)),
    };
    const grinder = K.segmented('磨豆机', CM.grinders.ORDER.map((id) => ({ id, name: CM.grinders.TYPES[id].name })), cup.recipe.grind.type,
      (type) => change({ grind: chain.grindFor(cup.recipe.brew.method, { ...cup.recipe.grind, type, rpm: null }) }));
    const water = K.segmented('水', CM.water.PRESETS.map((w) => ({ id: w.id, name: w.name })), '', (id) => {
      const { hardness, alkalinity } = CM.water.PRESETS.find((w) => w.id === id);
      change({ water: { hardness, alkalinity } });
    });
    const method = K.segmented('冲法', chain.METHOD_IDS.map((id) => ({ id, name: chain.methodInfo(id).name })), cup.recipe.brew.method,
      (id) => cup.setMethod(id, 'home'));

    const brewGroup = group('冲煮', '#filter', [method.el, S.temp.box, S.ratio.box, S.yield.box, S.milk.box]);
    root.append(
      group('豆子', '#bean', [origin, process.el]),
      group('烘焙', '#roast', [S.degree.box, S.days.box]),
      group('研磨', '#grinder', [grinder.el, S.gap.box, S.seconds.box]),
      group('水', '#f-water', [water.el]),
      brewGroup,
    );

    /** Put the shared recipe on the controls. */
    function sync() {
      const r = cup.recipe;
      const espresso = r.brew.method === 'espresso';
      const b = r.brew[r.brew.method];
      origin.value = r.bean.origin || '';
      process.set(r.bean.process);
      S.degree.set(r.roast.degree);
      S.days.set(r.roast.days);
      grinder.set(r.grind.type);
      S.gap.set(r.grind.gap);
      S.seconds.set(r.grind.seconds);
      S.gap.box.hidden = r.grind.type === 'blade';
      S.seconds.box.hidden = r.grind.type !== 'blade';
      const w = CM.water.PRESETS.find((x) => x.hardness === r.water.hardness && x.alkalinity === r.water.alkalinity);
      water.set(w ? w.id : '');
      method.set(r.brew.method);
      const [lo, hi] = espresso ? CM.extraction.LIMITS.temp : CM.filter.METHODS[r.brew.method].limits.temp;
      S.temp.configure({ min: lo, max: hi, step: 1 });
      S.temp.set(b.temp);
      S.ratio.box.hidden = espresso;
      S.yield.box.hidden = !espresso;
      S.milk.box.hidden = !espresso;
      if (espresso) {
        S.yield.set(b.stopYield || Math.round(cup.out.brew.beverage));
        S.milk.set(b.milk);
      } else {
        const [a, z] = CM.filter.METHODS[r.brew.method].limits.ratio;
        S.ratio.configure({ min: a, max: z, step: 0.5 });
        S.ratio.set(b.ratio);
      }
      $('a', brewGroup).href = espresso ? '#machine' : '#filter';
      presets.press(chain.PRESETS.find((p) => p.recipe === r));
    }

    // ---- verdict ----
    let axis = 'acid';
    const tabs = K.segmented('看哪种味道', CM.sensory.TASTES.map((t) => ({ id: t.id, name: t.name })), axis, (id) => {
      axis = id;
      drawLedger();
    });
    $('#h-ledger-tabs').append(tabs.el);

    function drawLedger() {
      const name = CM.sensory.TASTES.find((t) => t.id === axis).name;
      const list = chain.attribute(cup.recipe, axis);
      const top = list[0];
      $('#h-ledger').innerHTML = CM.homeCharts.ledger(list);
      $('#h-ledger-read').innerHTML = Math.abs(top.delta) < 0.15
        ? `这杯的“${name}”和一杯普通的中烘咖啡差不多。`
        : `这杯的“${name}”${top.delta > 0 ? '更多' : '更少'}，最主要的原因在<b>${esc(top.name)}</b>。`;
    }

    function drawVerdict() {
      const { out } = cup;
      const ref = chain.run(chain.baseline(out.brew.method)).cup.taste;
      CM.tasteCharts.radar($('#h-radar'), out.cup.taste, ref);
      $('#h-score').innerHTML = `<b>${out.cup.score}</b><span>协调度</span>`;
      $('#h-text').textContent = out.cup.text;
      $('#h-notes').innerHTML = K.noteChips(out.cup.notes);
      const { brew } = out;
      $('#h-metrics').innerHTML = K.metric('浓度', brew.tds.toFixed(brew.tds < 3 ? 2 : 1), ' %')
        + K.metric('萃取率', brew.ey.toFixed(1), ' %') + K.metric('用时', cup.time(brew.time));
      drawLedger();
    }

    const draw = () => {
      sync();
      drawVerdict();
      drawFlow();
    };
    U.on('cup', draw);
    window.addEventListener('resize', () => {
      drawVerdict();
      drawFlow();
    });
    draw();
  }

  /* ---------- mass flow ---------- */

  function drawFlow() {
    const canvas = $('#h-flow-chart');
    if (!canvas) return;
    const { out } = CM.cup;
    const m = CM.chain.massFlow(out);
    CM.homeCharts.massChart(canvas, m);
    const inCup = (out.brew.ey / 100) * out.brew.dose;
    $('#h-flow-read').innerHTML = `按现在这一杯算：100 g 生豆能冲 <b>${m.cups.toFixed(1)} 杯</b>，要用约 ${(m.brewWater / 1000).toFixed(2)} 升水。每杯 ${out.brew.beverage.toFixed(0)} g 里，真正来自咖啡的只有 <b>${inCup.toFixed(1)} g</b>，其余都是水。`;
  }

  /* ---------- the four laws ---------- */

  function initLaws() {
    if (!$('#h-law-order')) return;
    const bind = (id, format, draw) => {
      const run = U.bindRange(`#${id}`, `#${id}-o`, format, draw);
      run();
      window.addEventListener('resize', run);
    };
    bind('h-order', (v) => (v < 0.3 ? '太早停：偏酸' : v < 0.62 ? '刚好：酸甜平衡' : '太晚停：偏苦'), (v) => CM.homeCharts.orderChart($('#h-law-order'), v));
    bind('h-size', (v) => `${Math.round(10 ** v / 10) * 10} μm`, (v) => {
      const s = CM.homeCharts.sizeChart($('#h-law-size'), 10 ** v);
      $('#h-size-read').innerHTML = `水要把这么大的颗粒泡透，大约要 <b>${s < 90 ? `${Math.max(1, Math.round(s))} 秒` : s < 5400 ? `${Math.round(s / 60)} 分钟` : `${(s / 3600).toFixed(1)} 小时`}</b>。`;
    });
    bind('h-heat', (v) => `${v > 0 ? '+' : ''}${v}°C`, (v) => {
      const list = CM.homeCharts.heatChart($('#h-law-heat'), v);
      $('#h-heat-read').innerHTML = list.map((p) => `${p.name} <b>${p.times.toFixed(p.times < 0.095 ? 2 : 1)} 倍</b>`).join('　');
    });
    bind('h-even', (v) => (v < 0.24 ? '很匀' : v < 0.42 ? '一般' : '很乱'), (v) => {
      const s = CM.homeCharts.evenChart($('#h-law-even'), v);
      $('#h-even-read').innerHTML = `平均值没变，但刚好的部分只剩 <b>${s.ideal.toFixed(0)}%</b>。`;
    });
  }

  function init() {
    U.safe('journey', initJourney);
    U.safe('chain lab', initLab);
    U.safe('laws', initLaws);
  }

  CM.homeView = { init };
})();
