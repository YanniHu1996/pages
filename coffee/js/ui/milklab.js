/* Steaming lab: sliders → milk model → animated pitcher, chart, latte art. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { html, $, esc } = U;

  const SLIDERS = [
    { key: 'steamPressure', label: '蒸汽压力', min: 0.6, max: 2.0, step: 0.05, fmt: (v) => `${v.toFixed(2)} bar`, hint: '越高蒸汽越多：升温越快、涡流越强。受锅炉架构上限限制。' },
    { key: 'stretch', label: '进气时长', min: 0, max: 20, step: 0.5, fmt: (v) => `${v.toFixed(1)} s`, hint: '喷嘴贴近液面卷入空气的时间。越长奶泡越多；奶温过 40°C 后再进气，泡会变粗。' },
    { key: 'depth', label: '进气深度', min: 0.1, max: 2.0, step: 0.05, fmt: (v) => `${v.toFixed(2)} cm`, scale: ['贴着液面', '埋深'], hint: '约 0.5 cm 最好：发出细细的“嘶嘶”声。太浅会尖叫、出大泡；太深吸不进空气。' },
    { key: 'target', label: '目标奶温', min: 45, max: 80, step: 1, fmt: (v) => `${v} °C`, hint: '到这个温度就关蒸汽。55–65°C 甜感最好，超过 70°C 蛋白质变性。' },
  ];

  const PRESETS = [
    { name: '拿铁', p: { stretch: 5, depth: 0.5, target: 62 } },
    { name: '卡布奇诺', p: { stretch: 9, depth: 0.45, target: 63 } },
    { name: '馥芮白', p: { stretch: 2.5, depth: 0.55, target: 60 } },
    { name: '翻车：尖叫', p: { stretch: 6, depth: 0.15 }, bad: true },
    { name: '翻车：太深', p: { stretch: 6, depth: 1.7 }, bad: true },
    { name: '翻车：烫奶', p: { target: 78 }, bad: true },
    { name: '翻车：进气太久', p: { stretch: 20 }, bad: true },
  ];

  function init() {
    const controls = $('#milk-controls');
    if (!controls) return;
    const params = { ...CM.milk.DEFAULTS };
    const inputs = {};
    let speed = 2;
    let playing = null;

    const presetBox = html('div', { class: 'presets' });
    for (const pr of PRESETS) {
      const b = html('button', { class: pr.bad ? 'bad' : '', text: pr.name });
      b.addEventListener('click', () => {
        Object.assign(params, CM.milk.DEFAULTS, { milk: params.milk }, pr.p);
        sync();
        for (const x of presetBox.children) x.setAttribute('aria-pressed', String(x === b));
        steam();
      });
      presetBox.append(b);
    }
    controls.append(html('h4', { text: '预设' }), presetBox);
    controls.append(html('div', { class: 'ctrl' }, [html('label', { text: '加热架构' }), CM.story.archSwitch()]));

    const milkSeg = html('div', { class: 'seg', role: 'group', 'aria-label': '奶的种类' });
    for (const [id, m] of Object.entries(CM.milk.MILKS)) {
      const b = html('button', { 'aria-pressed': String(id === params.milk), text: m.name.replace('（咖啡师版）', '') });
      b.addEventListener('click', () => {
        params.milk = id;
        for (const x of milkSeg.children) x.setAttribute('aria-pressed', String(x === b));
      });
      milkSeg.append(b);
    }
    controls.append(html('div', { class: 'ctrl' }, [
      html('label', { text: '奶的种类' }), milkSeg,
      html('div', { class: 'hint', text: '脱脂奶起泡多但干硬；全脂奶丝滑；燕麦奶（咖啡师版）细腻但稳定性稍差。' }),
    ]));

    for (const s of SLIDERS) {
      const id = `milk-${s.key}`;
      const out = html('output', { for: id });
      const input = html('input', { type: 'range', id, min: s.min, max: s.max, step: s.step, value: params[s.key] });
      input.addEventListener('input', () => {
        params[s.key] = Number(input.value);
        paint(input, s, out);
        for (const x of presetBox.children) x.setAttribute('aria-pressed', 'false');
      });
      inputs[s.key] = { input, out, s };
      controls.append(html('div', { class: 'ctrl' }, [
        html('div', { class: 'row' }, [html('label', { for: id, text: s.label }), out]),
        input,
        s.scale ? html('div', { class: 'scale' }, s.scale.map((t) => html('span', { text: t }))) : null,
        html('div', { class: 'hint', text: s.hint }),
      ]));
      paint(input, s, out);
    }
    const speedSeg = html('div', { class: 'seg', role: 'group', 'aria-label': '播放速度' });
    for (const v of [1, 2, 4]) {
      const b = html('button', { 'aria-pressed': String(v === speed), text: `${v}×` });
      b.addEventListener('click', () => {
        speed = v;
        for (const x of speedSeg.children) x.setAttribute('aria-pressed', String(x === b));
      });
      speedSeg.append(b);
    }
    const btn = html('button', { class: 'btn', style: 'width:100%', text: '▶ 打奶' });
    btn.addEventListener('click', () => steam());
    controls.append(html('div', { class: 'ctrl' }, [html('div', { class: 'row' }, [html('label', { text: '播放速度' }), speedSeg])]), btn);

    function paint(input, s, out) {
      const v = Number(input.value);
      out.textContent = s.fmt(v);
      input.style.setProperty('--fill', `${((v - s.min) / (s.max - s.min)) * 100}%`);
    }
    function sync() {
      for (const { input, out, s } of Object.values(inputs)) {
        input.value = params[s.key];
        paint(input, s, out);
      }
      for (const b of milkSeg.children) b.setAttribute('aria-pressed', String(b.textContent === CM.milk.MILKS[params.milk].name.replace('（咖啡师版）', '')));
    }

    const canvas = $('#pitcher-canvas');
    const pitcher = new CM.Pitcher(canvas);
    const chart = $('#milk-chart');
    CM.charts.milkChart(chart, null, 0);

    U.animate(canvas, (dt) => {
      if (!playing) return;
      playing.t += dt * speed;
      const sim = playing.sim;
      const t = Math.min(playing.t, sim.result.time);
      const s = sampleAt(sim.samples, t);
      const steaming = playing.t < sim.result.time;
      pitcher.set({ volume: s.volume, air: s.air, fineFrac: s.fineFrac, temp: s.temp, steaming, stretching: steaming && s.stretching, pressure: sim.result.pressure, depth: sim.params.depth });
      CM.charts.milkChart(chart, sim, t);
      if (CM.audio) CM.audio.steam(steaming ? sim.result.pressure / 1.5 : 0, steaming && s.stretching ? sim.params.depth : 9, canvas);
      if (playing.t >= sim.result.time + 0.4) finish();
    });

    U.on('arch', () => {
      if (!playing) return;
      // abort: the running simulation used the old architecture's steam
      playing = null;
      btn.disabled = false;
      btn.textContent = '▶ 打奶';
      pitcher.set({ steaming: false, stretching: false });
      if (CM.audio) CM.audio.steam(0, 9, canvas);
    });

    function steam() {
      params.arch = U.state.arch;
      const sim = CM.milk.simulateSteam(params);
      playing = { sim, t: 0 };
      pitcher.set({ volume: 206, air: 0, fineFrac: 1, temp: 5 });
      btn.disabled = true;
      btn.textContent = '打奶中…';
    }

    function finish() {
      const sim = playing.sim;
      playing = null;
      btn.disabled = false;
      btn.textContent = '▶ 再打一杯';
      if (CM.audio) CM.audio.steam(0, 9, canvas);
      renderResults(sim);
      if (CM.cup.recipe.brew.method === 'espresso') CM.cup.update({ brew: { espresso: { milk: CM.milk.MILK_G } } }, 'milk');
    }
  }

  function sampleAt(samples, t) {
    let lo = 0;
    while (lo < samples.length - 1 && samples[lo + 1].t <= t) lo++;
    const a = samples[lo];
    const b = samples[Math.min(samples.length - 1, lo + 1)];
    const f = b.t > a.t ? Math.min(1, (t - a.t) / (b.t - a.t)) : 0;
    return {
      volume: a.volume + (b.volume - a.volume) * f,
      air: a.air + (b.air - a.air) * f,
      fineFrac: a.fineFrac + (b.fineFrac - a.fineFrac) * f,
      temp: a.temp + (b.temp - a.temp) * f,
      stretching: a.stretching,
    };
  }

  let stopArt = null;

  const ART_TEXT = {
    tulip: '微泡细腻、厚度适中，拉出了一朵三层郁金香。',
    heart: '奶泡能流动，拉出了一颗心。',
    blob: '奶泡偏厚或不够细，只能倒出一团白。',
    cap: '奶泡太厚太干，像一顶白帽子，拉不出图案。',
    bubbly: '大气泡太多，表面坑坑洼洼。',
    none: '几乎没有奶泡，牛奶直接和咖啡混成了浅棕色。',
  };

  function renderResults(sim) {
    const r = sim.result;
    const el = $('#milk-results');
    const metric = (k, v, unit = '') => `<div class="metric"><div class="k">${k}</div><div class="v">${v}<small>${unit}</small></div></div>`;
    const bar = (name, v, color) => `<div class="t"><span>${name}</span><div class="bar"><i style="width:${v * 10}%;background:${color}"></i></div><span>${v.toFixed(1)}</span></div>`;
    const findings = r.findings.map((f) => `<div class="finding ${f.level}"><b>${esc(f.title)}</b><p>${esc(f.text)}</p></div>`).join('');
    const shot = U.state.lastShot;
    el.innerHTML = `
      <div class="metrics">
        ${metric('用时', r.time.toFixed(0), ' s')}
        ${metric('奶温', r.temp.toFixed(0), ' °C')}
        ${metric('体积增加', r.expansion, ' %')}
        ${metric('奶泡厚度', r.foamCm.toFixed(1), ' cm')}
        ${metric('冷凝水', r.waterAdded.toFixed(0), ' g')}
        ${metric('蒸汽', r.pressure.toFixed(2), ' bar')}
      </div>
      <div class="taste">
        ${bar('细腻', r.quality, '#f2ead8')}
        ${bar('甜感', r.sweetness, '#f4a261')}
      </div>
      <h4>适合：${esc(r.drink.name)}</h4>
      <p class="muted" style="font-size:13px;margin-top:-4px">${esc(r.drink.note)}</p>
      <h4>倒进${shot ? '实验台那杯' : '一杯'} espresso</h4>
      <div class="art-box"><canvas id="art-canvas"></canvas><p style="font-size:13px;margin:0;color:#dccdb9">${ART_TEXT[r.art]}${shot ? '' : '（先在萃取实验台做一杯，油脂颜色会用那杯的。）'}</p></div>
      <h4>诊断</h4>
      <div class="findings">${findings}</div>`;
    const canvas = $('#art-canvas');
    const color = shot ? shot.analysis.crema.color : null;
    if (stopArt) stopArt();
    let start = null;
    const stop = U.animate(canvas, () => {
      start = start ?? performance.now();
      const p = Math.min(1, (performance.now() - start) / 2600);
      CM.latteArt(canvas, r.art, p, color);
      if (p >= 1) end();
    });
    // end on completion, or after a while even if it was never on screen
    const timer = setTimeout(() => {
      CM.latteArt(canvas, r.art, 1, color);
      end();
    }, 8000);
    function end() {
      stop();
      clearTimeout(timer);
      if (stopArt === end) stopArt = null;
    }
    stopArt = end;
  }

  CM.milkLab = { init };
})();
