/* Brewing lab for the pour-over and the immersion brewers. It starts from the
   cup in progress, plays the brew, and hands the result on to tasting. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { html, $, clamp } = U;

  const FROM = 'filter-lab';
  const LAP = 20; // s of animation for a brew at 1×
  const PRESS_TIME = 2.6; // s, at 1×
  const REST = 0.9; // s to look at the finished brew

  const SLIDERS = [
    { key: 'd50', label: '研磨（中位粒径）', min: 250, max: 1400, step: 10, fmt: (v) => `${v} μm`, scale: ['细', '粗'], hint: '会换算成磨豆机的间隙，存进这一杯。' },
    { key: 'dose', label: '粉量', step: 0.5, fmt: (v) => `${v.toFixed(1)} g` },
    { key: 'ratio', label: '粉水比', step: 0.5, fmt: (v) => `1 : ${v}`, scale: ['浓', '淡'], hint: '1 克粉配多少克水。' },
    { key: 'temp', label: '水温', step: 1, fmt: (v) => `${v} °C`, hint: '越热溶得越快；深烘豆可以低一些。' },
    { key: 'bloomTime', label: '闷蒸', step: 5, fmt: (v) => (v === 0 ? '不闷蒸' : `${v} s`), hint: '先倒两三倍粉重的水，等气跑掉。' },
    { key: 'pours', label: '分几次倒', step: 1, fmt: (v) => `${v} 次`, hint: '次数多，水位平稳，总时间也更长。' },
    { key: 'pourRate', label: '注水速度', step: 0.5, fmt: (v) => `${v} g/s`, scale: ['细流', '大水'] },
    { key: 'steep', label: '浸泡时间', step: 10, fmt: (v) => CM.cup.time(v) },
    { key: 'hours', label: '浸泡时间', min: 1, max: 24, step: 0.5, fmt: (v) => `${v} 小时` },
  ];
  const SLIDERS_FOR = {
    pourover: ['d50', 'dose', 'ratio', 'temp', 'bloomTime', 'pours', 'pourRate'],
    frenchpress: ['d50', 'dose', 'ratio', 'temp', 'steep'],
    aeropress: ['d50', 'dose', 'ratio', 'temp', 'steep'],
    coldbrew: ['d50', 'dose', 'ratio', 'temp', 'hours'],
  };

  /* `brew` overrides the method's defaults, `d50` the grind, `days` the rest after roasting. */
  const PRESETS = {
    pourover: [
      { name: '标准 1:15', brew: {} },
      { name: '一次倒完', brew: { pours: 1 } },
      { name: '浓一点', brew: { ratio: 13 } },
      { name: '翻车：水太凉', brew: { temp: 79 }, bad: true },
      { name: '翻车：没闷蒸', brew: { bloomTime: 0, pours: 1, pourRate: 10 }, days: 1, bad: true, text: '昨天刚烘好的豆子，一次大水冲完' },
      { name: '翻车：磨太细', d50: 330, brew: {}, bad: true },
      { name: '翻车：磨太粗', d50: 1200, brew: {}, bad: true },
    ],
    frenchpress: [
      { name: '标准四分半', brew: {} },
      { name: '浓厚 1:12', brew: { ratio: 12 } },
      { name: '翻车：用意式的粉', d50: 290, brew: {}, bad: true },
      { name: '忘了时间，泡 15 分钟', brew: { steep: 900 }, text: '看看浸泡自己会不会刹车' },
    ],
    aeropress: [
      { name: '标准一分半', brew: {} },
      { name: '浓缩，喝时兑水', brew: { ratio: 7, temp: 92 } },
      { name: '翻车：泡 20 秒', brew: { steep: 20 }, bad: true },
    ],
    coldbrew: [
      { name: '室温过夜', brew: {} },
      { name: '冰箱 20 小时', brew: { temp: 5, steep: 20 * 3600 } },
      { name: '翻车：只泡 1 小时', brew: { steep: 3600 }, bad: true },
    ],
  };

  const isBlade = (recipe) => recipe.grind.type === 'blade';
  const d50Of = (recipe) => CM.grind.simulateGrind({ ...recipe.grind, roast: recipe.roast.degree }).result.d50;

  /** The recipe reground to a median size. */
  const regrind = (recipe, d50) => (isBlade(recipe) ? recipe
    : CM.chain.merge(recipe, { grind: { gap: CM.grind.gapForD50(d50, { ...recipe.grind, roast: recipe.roast.degree }) } }));

  function init() {
    const controls = $('#f-lab-controls');
    if (!controls) return;
    const { METHODS, ORDER } = CM.filter;
    const { controls: K } = CM;
    let method = METHODS[CM.cup.recipe.brew.method] ? CM.cup.recipe.brew.method : 'pourover';
    let recipe = CM.cup.forMethod(method);
    let speed = 2;
    let playing = null;
    let ghost = null;
    const chart = $('#f-lab-chart');
    const badges = $('#f-lab-badges');
    const resultsEl = $('#f-lab-results');

    // ---- controls ----
    const methods = K.segmented('冲法', ORDER.map((id) => ({ id, name: METHODS[id].name })), method, (id) => {
      stop();
      method = id;
      ghost = null;
      recipe = CM.cup.forMethod(method);
      stage.setMethod(method);
      badges.innerHTML = '';
      rebuild();
    });
    const sliders = Object.fromEntries(SLIDERS.map((s) => [s.key, K.slider(s, 'f-lab', change)]));
    const presetHost = html('div');
    let presets = null;
    const grindNote = html('p', { class: 'note f-grind-note', hidden: true });
    const brewBtn = html('button', { class: 'btn', style: 'width:100%', text: '▶ 开始冲' });
    brewBtn.addEventListener('click', brew);
    controls.append(
      K.upstream(['bean', 'roast', 'grind', 'water']),
      html('div', { class: 'ctrl' }, [html('label', { text: '冲法' }), methods.el]),
      html('h4', { text: '预设' }), presetHost, grindNote,
      ...SLIDERS.map((s) => sliders[s.key].box),
      html('div', { class: 'ctrl' }, [html('div', { class: 'row' }, [html('label', { text: '播放速度' }), K.speeds(speed, (v) => { speed = Number(v); })])]),
      brewBtn,
    );

    function change(key, v) {
      if (key === 'd50') recipe = regrind(recipe, v);
      else recipe = CM.chain.merge(recipe, { brew: { [method]: key === 'hours' ? { steep: v * 3600 } : { [key]: v } } });
      presets.press(null);
      preview();
    }

    function applyPreset(p) {
      stop();
      let next = CM.chain.merge(CM.cup.forMethod(method), { brew: { [method]: { ...METHODS[method].defaults, ...p.brew } } });
      if (p.days !== undefined) next = CM.chain.merge(next, { roast: { days: p.days } });
      recipe = regrind(next, p.d50 || METHODS[method].d50);
      syncInputs();
      brew();
    }

    /** New method: other presets, other sliders. */
    function rebuild() {
      presets = K.presets(PRESETS[method], applyPreset);
      presetHost.replaceChildren(presets.el);
      legend();
      syncInputs();
      preview();
    }

    function syncInputs() {
      const { limits } = METHODS[method];
      const values = { ...recipe.brew[method], d50: Math.round(d50Of(recipe) / 10) * 10, hours: (recipe.brew[method].steep || 0) / 3600 };
      for (const s of SLIDERS) {
        const used = SLIDERS_FOR[method].includes(s.key) && !(s.key === 'd50' && isBlade(recipe));
        sliders[s.key].box.hidden = !used;
        if (!used) continue;
        if (limits[s.key]) sliders[s.key].configure({ min: limits[s.key][0], max: limits[s.key][1] });
        sliders[s.key].set(values[s.key]);
      }
      const had = d50Of(CM.cup.recipe);
      const has = d50Of(CM.cup.forMethod(method));
      grindNote.hidden = Math.abs(had - has) < 20;
      grindNote.textContent = `上一站的粉中位 ${had} μm，不适合${METHODS[method].name}，这里先按 ${has} μm 重新磨。`;
    }

    // ---- stage ----
    const box = $('#f-lab-machine');
    const stage = new CM.Brewer(box, { method, interactive: false });
    const simOf = (out) => out.brew.sim;

    /** Dry brewer with the chosen coffee, and an empty chart. */
    function preview() {
      if (playing) return;
      const sim = simOf(CM.chain.run(recipe));
      stage.setBrew(sim);
      stage.setState({ ...CM.brewDirector.stateAt(sim, 0), pool: 0, soaked: 0, crust: 0, gas: 0, pour: 0, high: 0, poured: 0, out: 0 });
      CM.brewCharts.liveChart(chart, sim, 0, ghost);
    }

    function legend() {
      const item = (color, name) => `<span><i style="background:${color}"></i>${name}</span>`;
      $('#f-lab-legend').innerHTML = method === 'pourover'
        ? item('#5fb3ff', '倒进去的水 g') + item('#f4c27e', '杯里的咖啡 g') + item('#5cc98b', '流速') + item('#c98b5a', '粉周围的浓度')
        : item('#f4c27e', '萃取率') + item('#c98b5a', '浓度') + item('#ff7a5c', '水温（满格 100°C）');
    }

    U.animate(box, (dt) => {
      if (!playing) return;
      const { sim, end } = playing;
      const step = dt * speed;
      if (playing.t < end) playing.t = Math.min(end, playing.t + step * playing.scale);
      else if (sim.params.method !== 'pourover' && playing.press < 1) playing.press = Math.min(1, playing.press + step / PRESS_TIME);
      else playing.rest += step;
      const st = CM.brewDirector.stateAt(sim, playing.t, playing.press);
      stage.setState(st);
      CM.brewCharts.liveChart(chart, sim, playing.t, ghost);
      const phase = playing.press > 0 ? (method === 'coldbrew' ? '提出滤芯' : '下压') : st.pour ? '注水' : method === 'pourover' ? (playing.t < sim.params.bloomTime ? '闷蒸' : '滴滤') : '浸泡';
      badges.innerHTML = `<span class="badge live">● ${playing.rest ? '完成' : phase}</span><span class="badge">${CM.cup.time(playing.t)}</span><span class="badge">浓度 ${st.conc.toFixed(1)}%</span>${method === 'pourover' ? `<span class="badge">${st.out.toFixed(0)} g</span>` : ''}`;
      CM.audio.pour(st.pour ? 0.8 : st.flow > 1 ? 0.25 : 0);
      if (playing.rest > REST) finish();
    });

    function brew() {
      if (playing) stop();
      const out = CM.chain.run(recipe);
      const sim = simOf(out);
      stage.setBrew(sim);
      stage.snap(CM.brewDirector.stateAt(sim, 0));
      playing = { out, sim, t: 0, press: 0, rest: 0, end: sim.result.time, scale: sim.result.time / LAP };
      brewBtn.disabled = true;
      brewBtn.textContent = '冲煮中…';
      resultsEl.classList.add('busy');
    }

    function stop() {
      playing = null;
      brewBtn.disabled = false;
      brewBtn.textContent = '▶ 再冲一杯';
      resultsEl.classList.remove('busy');
      CM.audio.pour(0);
    }

    function finish() {
      const { out, sim } = playing;
      const before = CM.cup.out;
      stop();
      ghost = sim;
      const { roast, grind, brew: b } = out.recipe;
      CM.cup.update({ roast: { days: roast.days }, grind, brew: { method: b.method, [b.method]: b[b.method] } }, FROM);
      renderResults(resultsEl, out, before);
    }

    // another station changed the cup: keep the brew settings, take the rest
    U.on('cup', ({ recipe: next, from }) => {
      if (from === FROM) {
        syncInputs();
        return;
      }
      const same = next.brew.method === method;
      recipe = CM.chain.merge(CM.cup.forMethod(method, next), same ? {} : { brew: { [method]: recipe.brew[method] } });
      syncInputs();
      preview();
    });
    window.addEventListener('resize', () => {
      CM.brewCharts.liveChart(chart, playing ? playing.sim : simOf(CM.chain.run(recipe)), playing ? playing.t : 0, ghost);
    });
    rebuild();
  }

  /* ---------- results ---------- */

  function renderResults(el, out, before) {
    const { metric } = CM.controls;
    const { brew } = out;
    const water = brew.waterUsed;
    el.innerHTML = `
      <div class="metrics">
        ${metric('用时', CM.cup.time(brew.time))}
        ${metric('水', water.toFixed(0), ' g')}
        ${metric('咖啡', brew.beverage.toFixed(0), ' g')}
        ${metric('浓度 TDS', brew.tds.toFixed(2), ' %')}
        ${metric('萃取率 EY', brew.ey.toFixed(1), ' %')}
        ${metric('协调度', out.cup.score)}
      </div>
      <h4>大小不同的颗粒，各萃出多少</h4>
      <canvas id="f-size-chart" style="width:100%;height:190px;display:block"></canvas>
      ${CM.grinderWhy.shareBar(brew.shares)}
      <h4>味道${before.brew ? '（白线是上一杯）' : ''}</h4>
      ${CM.controls.tasteBars(out.cup.taste, before.cup.taste)}
      ${CM.controls.noteChips(out.cup.notes)}
      <h4>诊断</h4>
      ${CM.controls.findings(CM.filterAdvice.findings(out))}
      <a class="btn go" href="#t-cup">去品尝这一杯 →</a>`;
    CM.brewCharts.sizeChart($('#f-size-chart', el), brew.sim.result);
  }

  CM.filterLab = { init };
})();
