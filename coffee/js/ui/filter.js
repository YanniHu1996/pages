/* Filter view: the scroll story, percolation against immersion, water, and
   how to choose. The lab lives in filter-lab.js. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { $, esc, bindRange } = U;

  /* ---------- story ---------- */

  function status(director, st) {
    const { result: r, params: p } = st.sim;
    const dusty = st.clog > 0.02 || st.sim === director.dusty;
    const slow = st.span > 5400;
    return `<span>正在 <b>${CM.brewDirector.phaseName(director.phase, director.method)}${director.phase === 'flow' ? `（${dusty ? '桨叶磨的粉' : '磨得匀的粉'}）` : ''}</b></span>
      <span>时间 <b>${slow ? `${(st.time / 3600).toFixed(1)} 小时` : CM.cup.time(st.time)}</b></span>
      <span>水温 <b>${p.temp}°C</b></span>
      <span>粉周围浓度 <b>${st.conc.toFixed(1)}%</b></span>
      <span>成品 <b>${r.tds.toFixed(2)}%</b></span>`;
  }

  function initStory() {
    const root = $('#f-story');
    if (!root) return;
    const { METHODS, ORDER } = CM.filter;
    const { namesFor, part, storySteps } = CM.filterContent;
    CM.scrolly.mount({
      root,
      variants: CM.scrolly.variantSwitch({
        label: '冲法', event: 'method', current: () => U.state.method, select: (id) => U.setVariant('method', id),
        items: ORDER.map((id) => ({ id, name: METHODS[id].name, title: METHODS[id].kind === 'percolation' ? '过滤式' : '浸泡式' })),
      }),
      event: 'method',
      createStage: (host) => new CM.Brewer(host, { method: U.state.method }),
      createDirector: (stage) => new CM.BrewDirector(stage),
      setVariant: (stage, id) => stage.setMethod(id),
      steps: (stage) => storySteps(stage.method),
      card: (id, stage) => CM.scrolly.partCard({ part: part(stage.method, id), name: namesFor(stage.method)[id] || id, tag: METHODS[stage.method].name }),
      status,
    });
  }

  /* ---------- percolation against immersion ---------- */

  function initWhy() {
    const canvas = $('#f-contrast');
    if (!canvas) return;
    let temp = 92;
    let d50 = 720;
    const read = $('#f-contrast-read');
    const draw = () => {
      const { psd } = CM.grind.simulateGrind({ type: 'flat', gap: CM.grind.gapForD50(d50, { type: 'flat' }) });
      const common = { psd, temp, dose: 15, ratio: 15 };
      const pour = CM.filter.simulateBrew({ ...common, method: 'pourover' });
      const steep = CM.filter.simulateBrew({ ...common, method: 'frenchpress', steep: 240 });
      CM.brewCharts.contrastChart(canvas, pour, steep);
      const last = (s) => s.samples[s.samples.length - 1].drawn;
      const cup = ({ result: r }) => ((r.tds * r.beverage) / 15).toFixed(1); // solids in the cup per gram of coffee
      read.innerHTML = `同样 15 克粉、225 克水：过滤用 <b>${CM.cup.time(pour.result.time)}</b>，粉里 <b>${last(pour).toFixed(1)}%</b> 溶了出来，${cup(pour)}% 进了杯子；浸泡满四分钟，溶出 <b>${last(steep).toFixed(1)}%</b>，${cup(steep)}% 进了杯子。剩下的留在湿粉吸住的水里。${pour.result.time > 270 ? '磨得这么细，水已经流不动了。' : last(steep) < 15 ? '这么粗的粉，浸泡还得再久一点。' : ''}`;
    };
    const t = bindRange('#f-why-temp', '#f-why-temp-o', (v) => `${v} °C`, (v) => { temp = v; draw(); });
    const g = bindRange('#f-why-grind', '#f-why-grind-o', (v) => `${v} μm`, (v) => { d50 = v; draw(); });
    t();
    g();
    window.addEventListener('resize', draw);
  }

  /* ---------- water ---------- */

  const WATER_SLIDERS = [
    { key: 'hardness', label: '硬度', min: 0, max: 350, step: 5, fmt: (v) => `${v} ppm`, scale: ['软', '硬'], hint: '钙和镁，帮水把味道拉出来。' },
    { key: 'alkalinity', label: '碱度', min: 0, max: 250, step: 5, fmt: (v) => `${v} ppm`, scale: ['低', '高'], hint: '主要是碳酸氢根，会把咖啡里的酸中和掉。' },
  ];

  function initWater() {
    const canvas = $('#f-water-map');
    if (!canvas) return;
    let water = { ...CM.cup.recipe.water };
    let map = null;
    const commit = () => CM.cup.update({ water }, 'water');
    const sliders = Object.fromEntries(WATER_SLIDERS.map((s) => [s.key, CM.controls.slider(s, 'f-water', (key, v) => {
      water = { ...water, [key]: v };
      draw();
    })]));
    const box = $('#f-water-controls');
    const presets = CM.controls.presets(CM.water.PRESETS, (p) => {
      water = { hardness: p.hardness, alkalinity: p.alkalinity };
      sync();
      commit();
    });
    box.append(presets.el, ...WATER_SLIDERS.map((s) => sliders[s.key].box));
    box.addEventListener('change', commit); // a slider was let go

    const readout = $('#f-water-read');
    function draw() {
      map = CM.brewCharts.waterMap(canvas, water);
      const { recipe } = CM.cup;
      const now = CM.chain.run({ ...recipe, water });
      const ideal = CM.chain.run({ ...recipe, water: CM.water.DEFAULTS });
      const row = (name, value, best, max, unit, digits) => `<div class="t"><span>${name}</span><div class="bar"><i style="width:${(value / max) * 100}%;background:var(--accent)"></i><b class="tick" style="left:${(best / max) * 100}%"></b></div><span>${value.toFixed(digits)}${unit}</span></div>`;
      const e = now.water;
      const verdict = e.dull > 0.3 ? '碱度太高，酸被中和，整杯发闷。' : e.thin > 0.5 ? '矿物质太少，味道拉不出来，酸又没有东西缓冲，喝着尖。' : e.scale > 0.3 ? '味道还行，但机器会结水垢。' : '这种水适合冲咖啡。';
      readout.innerHTML = `<h4>换成这种水，你的这一杯会怎样</h4>
        <div class="taste f-water-bars">${row('酸', now.cup.taste.acid, ideal.cup.taste.acid, 10, '', 1)}${row('萃取率', now.brew.ey, ideal.brew.ey, 28, '%', 1)}${row('协调度', now.cup.score, ideal.cup.score, 100, '', 0)}</div>
        <p class="note">白线是用“咖啡用水”的结果。${verdict}</p>`;
      presets.press(CM.water.PRESETS.find((p) => p.hardness === water.hardness && p.alkalinity === water.alkalinity));
    }
    function sync() {
      for (const s of WATER_SLIDERS) sliders[s.key].set(water[s.key]);
      draw();
    }

    // drag the point on the map
    const move = (e) => {
      const r = canvas.getBoundingClientRect();
      water = map.toWater(e.clientX - r.left, e.clientY - r.top);
      sync();
    };
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      move(e);
    });
    canvas.addEventListener('pointermove', (e) => { if (canvas.hasPointerCapture(e.pointerId)) move(e); });
    canvas.addEventListener('pointerup', commit);
    U.on('cup', ({ recipe, from }) => {
      if (from !== 'water') water = { ...recipe.water };
      sync();
    });
    window.addEventListener('resize', draw);
    sync();
  }

  /* ---------- how to choose ---------- */

  const level = (v) => `<span class="f-level" title="${Math.round(v * 5)} / 5">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= Math.round(v * 5) ? 'on' : ''}"></i>`).join('')}</span>`;

  function initMethods() {
    const table = $('#f-table');
    if (!table) return;
    const { METHOD_IDS, methodInfo, baseline, run } = CM.chain;
    const outs = METHOD_IDS.map((id) => ({ id, out: run(baseline(id)), text: CM.filterContent.CHOICES[id] }));
    const rows = [
      ['怎么萃取', ({ id }) => (id === 'espresso' ? '加压过滤' : CM.filter.METHODS[id].kind === 'percolation' ? '过滤' : '浸泡')],
      ['压力', ({ text }) => text.press],
      ['用时', ({ out }) => `约 ${CM.cup.time(out.brew.time)}`],
      ['粉多粗', ({ out }) => `中位 ${Math.round(out.grind.result.d50 / 10) * 10} μm`],
      ['粉和成品', ({ id, out }) => `${out.brew.dose} g → ${id === 'espresso' ? Math.round(out.brew.beverage) : Math.round(out.brew.beverage / 5) * 5} g`],
      ['浓度', ({ out }) => `${out.brew.tds.toFixed(1)}%`],
      ['厚度', ({ out }) => level(out.brew.body)],
      ['清晰度', ({ out }) => level(out.brew.clarity)],
      ['拦渣', ({ text }) => text.filter],
      ['喝起来', ({ text }) => text.taste],
      ['适合', ({ text }) => text.suits],
    ];
    table.innerHTML = `<thead><tr><th></th>${outs.map(({ id }) => `<th>${esc(methodInfo(id).name)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(([name, get]) => `<tr><th>${name}</th>${outs.map((o) => `<td>${get(o)}</td>`).join('')}</tr>`).join('')}</tbody>`;
  }

  function init() {
    const { method } = CM.cup.recipe.brew;
    if (CM.filter.METHODS[method]) U.setVariant('method', method);
    U.safe('filter story', initStory);
    U.safe('filter why', initWhy);
    U.safe('filter water', initWater);
    U.safe('filter lab', () => CM.filterLab.init());
    U.safe('filter methods', initMethods);
  }

  CM.filterView = { init };
})();
