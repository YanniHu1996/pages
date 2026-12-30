/* Roasting lab: heat plan → model → animated roast, curve, verdict. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { html, $, esc } = U;

  const SLIDERS = [
    { key: 'charge', label: '入豆温', step: 1, fmt: (v) => `${v} °C`, hint: '放豆子那一刻滚筒的温度。太高会烫焦表面。' },
    { key: 'heat', label: '前段火力', step: 1, fmt: (v) => `${v}%`, hint: '转黄之前的火。越大，脱水越快。' },
    { key: 'ease', label: '转黄后减火', step: 1, fmt: (v) => (v === 0 ? '不减' : `减 ${v}%`), hint: '减得太多，豆子冲不过一爆，会烘闷。' },
    { key: 'airflow', label: '风门', step: 5, fmt: (v) => `${v}%`, hint: '风大，热空气传热多一点，也会带走一些热。' },
    { key: 'load', label: '装载量', step: 5, fmt: (v) => `${v}%`, hint: '占机器额定量的比例。装得越多，升温越慢。' },
    { key: 'development', label: '发展时间', step: 5, fmt: (v) => `${v} 秒`, scale: ['浅', '深'], hint: '从一爆到下豆。决定最后有多深。' },
  ];

  const PRESETS = [
    { name: '浅烘', degree: 0.2 },
    { name: '中烘', degree: 0.47 },
    { name: '深烘', degree: 0.82 },
    { name: '翻车：外焦里生', p: { charge: 228, heat: 98, ease: 45, development: 25 }, bad: true },
    { name: '翻车：烘闷了', p: { heat: 55, ease: 42, development: 130 }, bad: true },
    { name: '翻车：没烘透', p: { development: 15 }, bad: true },
  ];

  const PACE = 20; // seconds of roasting per second on screen at 1×
  const POPS = 16; // cracks heard per second at the height of first crack

  function init() {
    const controls = $('#r-lab-controls');
    if (!controls) return;
    const { DEFAULTS, LIMITS } = CM.roast;
    const { stateAt, waiting, dropping, LOAD_TIME, DROP_TIME } = CM.roastDirector;
    const chart = $('#r-lab-chart');
    const box = $('#r-lab-machine');
    const badges = $('#r-lab-badges');
    const results = $('#r-lab-results');
    const beans = () => ({ density: CM.cup.out.bean.density });
    let params = { ...DEFAULTS };
    let speed = 2;
    let playing = null;
    let last = null;

    // ---- controls ----
    const sliders = Object.fromEntries(SLIDERS.map((s) => {
      const [min, max] = LIMITS[s.key];
      return [s.key, CM.controls.slider({ ...s, min, max }, 'r-lab', (key, v) => {
        params = { ...params, [key]: v };
        presets.press(null);
        preview();
      })];
    }));
    const presets = CM.controls.presets(PRESETS, (pr) => {
      params = pr.degree ? CM.roast.paramsFor(pr.degree, beans()) : { ...DEFAULTS, ...pr.p };
      sync();
      roast();
    });
    const start = html('button', { type: 'button', class: 'btn', style: 'width:100%', text: '▶ 开始烘' });
    start.addEventListener('click', () => roast());
    controls.append(
      CM.controls.upstream(['bean']),
      html('h4', { text: '预设' }), presets.el,
      ...SLIDERS.map((s) => sliders[s.key].box),
      html('div', { class: 'ctrl' }, [html('div', { class: 'row' }, [html('label', { text: '播放速度' }), CM.controls.speeds(speed, (v) => { speed = v; })])]),
      start,
    );
    const sync = () => { for (const s of SLIDERS) sliders[s.key].set(params[s.key]); };

    // ---- stage and curve ----
    const roaster = new CM.Roaster(box, { kind: 'drum', interactive: false });

    /** Show the plan before anything is roasted. */
    function preview() {
      if (playing) return;
      const sim = CM.roast.simulateRoast(params, beans());
      roaster.setMoment(sim, 0);
      roaster.setState(waiting(sim));
      CM.roastCharts.curve(chart, sim, { ghost: last });
      const r = sim.result;
      badges.innerHTML = `<span class="badge">预计 ${CM.roastCharts.minutes(r.time)}</span><span class="badge">${esc(r.levelName)}</span>`;
    }

    function roast() {
      if (playing) stop();
      const sim = CM.roast.simulateRoast(params, beans());
      roaster.snap(waiting(sim));
      roaster.settle();
      playing = { sim, clock: 0, ref: CM.cup.out.cup.taste };
      start.disabled = true;
      start.textContent = '烘焙中…';
      results.classList.add('busy');
    }

    function stop() {
      playing = null;
      start.disabled = false;
      start.textContent = '▶ 再烘一锅';
      results.classList.remove('busy');
      CM.audio.roaster(0);
    }

    /** What to show `clock` seconds after pressing start. */
    function frame({ sim, clock }) {
      const t = (clock - LOAD_TIME) * PACE * speed;
      if (t < 0) return { t: 0, label: '入豆', state: { ...waiting(sim), charge: U.clamp((clock + 0.1) / LOAD_TIME, 0, 1) } };
      if (t <= sim.result.time) return { t, label: phaseName(sim, t), state: stateAt(sim, t) };
      const over = clock - LOAD_TIME - sim.result.time / (PACE * speed);
      return { t: sim.result.time, label: '冷却', state: dropping(sim, U.clamp(over / DROP_TIME, 0, 1)), over };
    }

    function phaseName(sim, t) {
      const e = sim.events;
      if (e.crack2 && t >= e.crack2.t) return '二爆';
      if (e.crack && t >= e.crack.t) return t < e.crack.t + 50 ? '一爆' : '发展';
      return e.yellow && t >= e.yellow.t ? '美拉德' : '脱水';
    }

    U.animate(box, (dt) => {
      if (!playing) return;
      playing.clock += dt;
      const { sim } = playing;
      const f = frame(playing);
      roaster.setState(f.state);
      roaster.setMoment(sim, f.t);
      CM.roastCharts.curve(chart, sim, { t: f.t, ghost: last });
      badges.innerHTML = `<span class="badge live">● ${f.label}</span><span class="badge">${CM.roastCharts.minutes(f.t)}</span><span class="badge">探头 ${f.state.probe.toFixed(0)}°C</span>`;
      CM.audio.roaster(f.state.spin * 0.8);
      const pops = Math.max(f.state.crack, f.state.crack2 * 1.4) * POPS * dt;
      if (Math.random() < pops) CM.audio.crack(f.state.crack2 > f.state.crack);
      if (f.over !== undefined && f.over > DROP_TIME + 0.9) finish();
    });

    function finish() {
      const { sim, ref } = playing;
      stop();
      last = sim;
      const { degree, defects } = sim.result;
      const out = CM.cup.update({ roast: { degree, defects } }, 'roast');
      renderResults(results, sim, out, ref);
    }

    // new beans have another density: the same plan gives another roast
    U.on('cup', ({ from }) => { if (from !== 'roast') preview(); });
    window.addEventListener('resize', () => {
      if (playing) CM.roastCharts.curve(chart, playing.sim, { ghost: last });
      else preview();
    });
    sync();
    preview();
  }

  function renderResults(el, sim, out, ref) {
    const r = sim.result;
    const { metric, tasteBars, noteChips, findings } = CM.controls;
    el.innerHTML = `
      <div class="roast-head"><canvas aria-hidden="true"></canvas><div><b>${esc(r.levelName)}</b><span>${esc(CM.roast.levelOf(r.degree).look)}</span></div></div>
      <div class="metrics">
        ${metric('总时间', CM.roastCharts.minutes(r.time))}
        ${metric('下豆温', r.dropTemp, ' °C')}
        ${metric('失重', r.weightLoss.toFixed(1), ' %')}
        ${metric('发展占比', r.dtr.toFixed(0), ' %')}
        ${metric('一爆时升温', r.crackRise.toFixed(1), '°/分')}
        ${metric('艾格壮值', r.agtron)}
      </div>
      <p class="roast-hint">艾格壮值是用光测出的颜色，数字越小越深。</p>
      <h4>诊断</h4>
      ${findings(CM.roastContent.findings(sim))}
      <h4>放进你的这一杯（白线是烘之前）</h4>
      ${tasteBars(out.cup.taste, ref)}
      ${noteChips(out.cup.notes)}
      <p class="roast-cup-text">${esc(out.cup.text)}</p>
      <a class="btn ghost go" href="#g-lab">拿这锅豆子去研磨 →</a>`;
    const { ctx, W, H } = CM.charts.surface($('canvas', el));
    CM.roastBean.whole(ctx, W / 2, H / 2, W * 0.86, -0.35, {
      rgb: CM.roastBean.color(r.dropTemp, r.degree), tone: 0.2, shine: CM.roastBean.oil(r.degree), wrinkle: U.clamp(1.1 - r.degree * 3.2, 0, 1),
    });
  }

  CM.roastLab = { init };
})();
