/* Grinding lab: sliders → model → animated grinder, distribution, verdict. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { html, $, esc, clamp } = U;

  const roastName = (v) => (v < 0.34 ? '浅' : v < 0.67 ? '中' : '深');
  const isBlade = (type) => type === 'blade';

  const SLIDERS = [
    { key: 'gap', label: '刀盘间隙', min: 100, max: 1200, step: 10, fmt: (v) => `${v} μm`, scale: ['细', '粗'], hint: '最重要的旋钮：缝多宽，粉多粗。', show: (t) => !isBlade(t) },
    { key: 'seconds', label: '研磨时间', min: 4, max: 45, step: 1, fmt: (v) => `${v} s`, scale: ['粗', '细'], hint: '桨叶没有间隙，只能靠时间控制粗细。', show: isBlade },
    { key: 'rpm', label: '转速', fmt: (v) => `${v} 转/分`, hint: '越快出粉越快，也越热、细粉略多。' },
    { key: 'dose', label: '豆量', min: 7, max: 40, step: 0.5, fmt: (v) => `${v.toFixed(1)} g`, hint: '磨得越多，刀盘越热。桨叶放太多会打不匀。' },
    { key: 'roast', label: '烘焙度', min: 0, max: 1, step: 0.05, fmt: (v) => `${roastName(v)}烘 ${Math.round(v * 100)}`, scale: ['浅', '中', '深'], hint: '跟着上游的豆子走。浅烘硬、费力；深烘脆、细粉和静电更多。' },
    { key: 'wear', label: '刀盘磨损', min: 0, max: 1, step: 0.05, fmt: (v) => (v < 0.05 ? '全新' : `${Math.round(v * 100)}%`), scale: ['锋利', '钝'], hint: '钝了就从“切”变成“压”，又慢又热又不匀。', show: (t) => !isBlade(t) },
    { key: 'rdt', label: '喷水', min: 0, max: 20, step: 1, fmt: (v) => (v === 0 ? '不喷' : `${v} μl/g`), hint: '磨前给豆子喷一点水，减少静电和残粉。' },
  ];

  /* `d50` presets are turned into a gap for the current grinder type. */
  const PRESETS = [
    { name: '意式', d50: 285 },
    { name: '摩卡壶', d50: 420 },
    { name: '手冲', d50: 740 },
    { name: '法压', d50: 1080 },
    { name: '翻车：钝刀', d50: 285, p: { wear: 1 }, bad: true },
    { name: '翻车：静电飞粉', d50: 240, p: { roast: 0.95 }, bad: true },
    { name: '翻车：桨叶打意式', type: 'blade', p: { seconds: 25 }, bad: true },
  ];

  const CUP_FULL = 24; // g of grounds that fill the cup on screen
  const BLADE_FINE = 32; // s after which the picture shows mostly powder

  /** Seconds a blade needs to reach a median size. */
  function secondsFor(d50, dose) {
    for (let s = 4; s <= 45; s++) {
      if (CM.grind.simulateGrind({ type: 'blade', seconds: s, dose }).result.d50 <= d50) return s;
    }
    return 45;
  }

  /** Build one slider; returns { set(value), configure({min,max,step}), box }. */
  function slider(s, onInput) {
    const id = `g-lab-${s.key}`;
    const out = html('output', { for: id });
    const input = html('input', { type: 'range', id, min: s.min ?? 0, max: s.max ?? 1, step: s.step ?? 1 });
    const paint = () => {
      const v = Number(input.value);
      out.textContent = s.fmt(v);
      input.style.setProperty('--fill', `${((v - input.min) / (input.max - input.min)) * 100}%`);
    };
    input.addEventListener('input', () => {
      paint();
      onInput(s.key, Number(input.value));
    });
    const box = html('div', { class: 'ctrl' }, [
      html('div', { class: 'row' }, [html('label', { for: id, text: s.label }), out]),
      input,
      s.scale ? html('div', { class: 'scale' }, s.scale.map((t) => html('span', { text: t }))) : null,
      html('div', { class: 'hint', text: s.hint }),
    ]);
    return {
      box,
      configure(range) { Object.assign(input, range); },
      set(v) {
        input.value = v;
        paint();
      },
    };
  }

  function segmented(label, values, current, onPick) {
    const seg = html('div', { class: 'seg', role: 'group', 'aria-label': label });
    for (const v of values) {
      const b = html('button', { 'aria-pressed': String(v === current), text: `${v}×` });
      b.addEventListener('click', () => {
        for (const x of seg.children) x.setAttribute('aria-pressed', String(x === b));
        onPick(v);
      });
      seg.append(b);
    }
    return seg;
  }

  /** Grinder settings and beans of the shared cup. */
  function fromCup() {
    const { grind, roast, brew } = CM.cup.recipe;
    return {
      type: grind.type, gap: Math.round(grind.gap / 10) * 10, seconds: grind.seconds, wear: grind.wear, rdt: grind.rdt || 0,
      rpm: grind.rpm || CM.grinders.TYPES[grind.type].rpm.def, roast: roast.degree, dose: clamp(brew[brew.method].dose, 7, 40),
    };
  }

  function init() {
    const controls = $('#g-lab-controls');
    if (!controls) return;
    const { TYPES } = CM.grinders;
    const { rpm: _speed, ...rest } = CM.grind.DEFAULTS;
    let params = { ...rest, ...fromCup() };
    let speed = 2;
    let playing = null;
    let last = null;
    let cupType = params.type; // the cup's grinder; the one on screen may be another being looked at
    const resultsEl = $('#g-lab-results');
    const badges = $('#g-lab-badges');
    const chart = $('#g-lab-chart');

    // ---- controls ----
    const presetBox = html('div', { class: 'presets' });
    const pressPreset = (b) => {
      for (const x of presetBox.children) x.setAttribute('aria-pressed', String(x === b));
    };
    const sliders = Object.fromEntries(SLIDERS.map((s) => [s.key, slider(s, (key, v) => {
      params = { ...params, [key]: v };
      pressPreset(null);
      preview();
    })]));
    const grindBtn = html('button', { class: 'btn', style: 'width:100%', text: '▶ 研磨' });
    for (const pr of PRESETS) {
      const b = html('button', { class: pr.bad ? 'bad' : '', text: pr.name });
      b.addEventListener('click', () => {
        applyPreset(pr);
        pressPreset(b);
        grind();
      });
      presetBox.append(b);
    }
    grindBtn.addEventListener('click', () => grind());
    controls.append(
      CM.controls.upstream(['bean', 'roast']), html('h4', { text: '预设' }), presetBox,
      html('div', { class: 'ctrl' }, [html('label', { text: '磨豆机类型' }), CM.grinderStory.typeSwitch()]),
      ...SLIDERS.map((s) => sliders[s.key].box),
      html('div', { class: 'ctrl' }, [html('div', { class: 'row' }, [
        html('label', { text: '播放速度' }), segmented('播放速度', [1, 2, 4], speed, (v) => { speed = v; }),
      ])]),
      grindBtn,
    );

    /** Show params on the sliders; hide the ones this type does not have. */
    function syncInputs() {
      const { min, max, step } = TYPES[params.type].rpm;
      sliders.rpm.configure({ min, max, step });
      for (const s of SLIDERS) {
        sliders[s.key].set(params[s.key]);
        sliders[s.key].box.hidden = Boolean(s.show && !s.show(params.type));
      }
    }

    function applyPreset(pr) {
      if (pr.type) U.setGrinder(pr.type);
      else if (isBlade(params.type) && pr.bad) U.setGrinder('conical');
      const { type } = params;
      params = { ...rest, type, rpm: TYPES[type].rpm.def, ...pr.p };
      if (pr.d50) {
        params = isBlade(type)
          ? { ...params, seconds: secondsFor(pr.d50, params.dose) }
          : { ...params, gap: Math.round(CM.grind.gapForD50(pr.d50, params) / 10) * 10 };
      }
      syncInputs();
      preview();
    }

    // ---- stage ----
    const box = $('#g-lab-machine');
    const grinder = new CM.Grinder(box, { type: params.type, interactive: false });
    const atRest = (sim) => ({
      run: 0, feed: 0, crush: 0, cup: 0, cling: 0, gap: sim.params.gap, beans: hopperLevel(sim.params.dose),
    });
    const hopperLevel = (grams) => clamp(0.2 + grams / 60, 0, 0.9);

    /** Show what the current settings would give, before grinding. */
    function preview() {
      if (playing) return;
      const sim = CM.grind.simulateGrind(params);
      grinder.setGrind(sim);
      grinder.setState(atRest(sim));
      CM.grinderCharts.psdChart(chart, sim, last);
    }

    function frameState(sim, t) {
      const { params: p, result: r } = sim;
      const now = CM.grind.progressAt(sim, t);
      const left = p.dose - now.ground;
      const on = t < r.time;
      return {
        now,
        state: {
          run: on ? 1 : 0,
          feed: on && left > p.dose * 0.02 ? clamp(left / (p.dose * 0.2), 0.25, 1) : 0,
          gap: p.gap,
          beans: left < 0.05 ? 0 : hopperLevel(p.dose) * (left / p.dose),
          cup: clamp(now.ground / CUP_FULL, 0, 1),
          crush: clamp(p.seconds / BLADE_FINE, 0, 1) * now.f,
          cling: on ? 0 : clamp((r.static - 3.5) / 4, 0, 1),
        },
      };
    }

    U.animate(box, (dt) => {
      if (!playing) return;
      playing.t += dt * speed;
      grinder.pace = speed;
      const { sim } = playing;
      const { now, state } = frameState(sim, playing.t);
      grinder.setState(state);
      badges.innerHTML = `<span class="badge live">● ${state.run ? '研磨中' : '已停机'}</span><span class="badge">${Math.min(playing.t, sim.result.time).toFixed(1)} s</span><span class="badge">${now.ground.toFixed(1)} g</span><span class="badge">粉温 +${now.tempRise.toFixed(1)}°C</span>`;
      CM.audio.grinder(state.run, sim.params.type, state.feed);
      if (playing.t >= sim.result.time + 1.2 * speed) finish();
    });

    function grind() {
      if (playing) stop();
      const sim = CM.grind.simulateGrind(params);
      grinder.clear();
      grinder.setGrind(sim);
      grinder.snap({ ...atRest(sim) });
      CM.grinderCharts.psdChart(chart, sim, last);
      playing = { sim, t: 0 };
      grindBtn.disabled = true;
      grindBtn.textContent = '研磨中…';
      resultsEl.classList.add('busy');
    }

    function stop() {
      playing = null;
      grinder.pace = 1;
      grindBtn.disabled = false;
      grindBtn.textContent = '▶ 再磨一份';
      resultsEl.classList.remove('busy');
      CM.audio.grinder(0);
    }

    function finish() {
      const { sim } = playing;
      stop();
      last = sim;
      const { type, gap, seconds, wear, rpm, rdt } = sim.params;
      CM.cup.update({ grind: { type, gap, seconds, wear, rpm, rdt } }, 'grind');
      renderResults(resultsEl, sim);
      // sliders may have moved while it ran
      if (JSON.stringify(CM.grind.simulateGrind(params).params) !== JSON.stringify(sim.params)) preview();
    }

    // another station changed the beans or the grind
    U.on('cup', ({ from }) => {
      const { type } = CM.cup.recipe.grind;
      const swapped = type !== cupType;
      cupType = type;
      if (playing || from === 'grind') return;
      const next = fromCup();
      params = { ...params, ...next, type: params.type, rpm: type === params.type ? next.rpm : params.rpm };
      if (type !== params.type && (swapped || from.startsWith('home'))) U.setGrinder(type);
      syncInputs();
      pressPreset(null);
      preview();
    });
    U.on('grinder', (type) => {
      if (playing) stop();
      params = { ...params, type, rpm: TYPES[type].rpm.def };
      last = null;
      badges.innerHTML = '';
      grinder.setType(type);
      syncInputs();
      pressPreset(null);
      preview();
    });
    window.addEventListener('resize', () => {
      CM.grinderCharts.psdChart(chart, playing ? playing.sim : CM.grind.simulateGrind(params), last);
    });
    syncInputs();
    preview();
  }

  /* ---------- results ---------- */

  function renderResults(el, sim) {
    const { params: p, result: r } = sim;
    const metric = (k, v, unit = '') => `<div class="metric"><div class="k">${k}</div><div class="v">${v}<small>${unit}</small></div></div>`;
    const effort = p.type === 'hand' ? metric('手上扭矩', r.torque.toFixed(1), ' N·m') : metric('刀刃线速', r.edgeSpeed.toFixed(1), ' m/s');
    const methods = r.methods.map((m) => `<div class="t"><span>${esc(m.name)}</span><div class="bar"><i style="width:${m.score}%;background:${m.score >= 70 ? 'var(--good)' : m.score >= 40 ? 'var(--warn)' : 'var(--faint)'}"></i></div><span>${m.score}</span></div>`).join('');
    const findings = CM.grindAdvice.findings(sim)
      .map((f) => `<div class="finding ${f.level}"><b>${esc(f.title)}</b><p>${esc(f.text)}</p></div>`).join('');
    // offer the brewing pages this size suits
    const best = r.methods[0].id;
    const espresso = r.d50 >= CM.extraction.LIMITS.grind[0] && r.d50 < 430;
    const go = (href, text, main) => `<a class="btn${main ? '' : ' ghost'} go" href="${href}">${text}</a>`;
    const next = `${espresso ? go('#lab', '用这份粉做意式', best === 'espresso') : ''}${r.d50 > 340 ? go('#f-lab', '用这份粉手冲或浸泡', best !== 'espresso') : ''}`;
    el.innerHTML = `
      <div class="metrics">
        ${metric('中位粒径', r.d50, ' μm')}
        ${metric('细粉', r.fines.toFixed(0), ' %')}
        ${metric('用时', r.time.toFixed(0), ' s')}
        ${metric('粉温升高', r.tempRise.toFixed(0), ' °C')}
        ${metric('残粉', r.retention.toFixed(1), ' g')}
        ${effort}
      </div>
      <h4>按中位粒径冲煮时，粉萃得怎么样</h4>
      ${CM.grinderWhy.shareBar(r)}
      <h4>适合哪种冲法</h4>
      <div class="taste methods">${methods}</div>
      <h4>诊断</h4>
      <div class="findings">${findings}</div>
      ${next}`;
    for (const a of el.querySelectorAll('.go')) a.addEventListener('click', () => CM.cup.setMethod(a.hash === '#lab' ? 'espresso' : brewMethod(best), 'grind'));
  }

  /** The immersion or filter method to open for a best match of the size guide. */
  const brewMethod = (id) => (CM.filter.METHODS[id] ? id : 'pourover');

  CM.grinderLab = { init };
})();
