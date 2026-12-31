/* Extraction lab: sliders → model → animated machine, puck, charts, verdict. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { html, $, esc, clamp } = U;

  const SLIDERS = [
    { key: 'roast', label: '烘焙度', min: 0, max: 1, step: 0.05, fmt: (v) => `${v < 0.34 ? '浅' : v < 0.67 ? '中' : '深'}烘 ${Math.round(v * 100)}`, scale: ['浅', '中', '深'], hint: '深烘更易溶、更苦、油脂更多；浅烘致密难萃、酸更明亮。' },
    { key: 'dose', label: '粉量', min: 14, max: 22, step: 0.5, fmt: (v) => `${v.toFixed(1)} g`, hint: '粉越多，粉饼越厚、阻力越大，流速越慢。' },
    { key: 'grind', label: '研磨粒径', min: 150, max: 500, step: 5, fmt: (v) => `${v} μm`, scale: ['细', '粗'], hint: '最敏感的参数：阻力约与粒径的 2.6 次方成反比；细粉表面积大、萃取快。' },
    { key: 'temp', label: '水温', min: 85, max: 100, step: 0.5, fmt: (v) => `${v.toFixed(1)} °C`, hint: 'PID 设定点。越热溶得越快越多，水的粘度也越低。' },
    { key: 'pressure', label: '压力（过压阀）', min: 3, max: 12, step: 0.5, fmt: (v) => `${v.toFixed(1)} bar`, hint: '最高萃取压力。阻力不够时泵根本顶不到这个值。' },
    { key: 'preinfusion', label: '预浸泡', min: 0, max: 10, step: 0.5, fmt: (v) => `${v.toFixed(1)} s`, hint: '以约 2.5 bar 低压先浸湿粉饼，减少通道。' },
    { key: 'time', label: '萃取时间', min: 15, max: 45, step: 1, fmt: (v) => `${v} s`, hint: '从按下开关到停泵的总时间（含预浸泡）。', mode: 'time' },
    { key: 'target', label: '目标出液量', min: 18, max: 70, step: 1, fmt: (v) => `${v} g`, hint: '秤上读数到这里就停泵，萃取时间是结果。咖啡师通常这样做。', mode: 'yield' },
  ];

  const PRESETS = [
    { name: '经典 1:2', p: { target: 36 } },
    { name: 'Ristretto', p: { grind: 255, target: 24 } },
    { name: 'Lungo', p: { grind: 310, target: 60 } },
    { name: '浅烘', p: { roast: 0.1, temp: 96, grind: 265, target: 38 } },
    { name: '深烘', p: { roast: 0.9, temp: 90, grind: 300, target: 34 } },
    { name: '翻车：喷射', p: { grind: 430, mode: 'time' }, bad: true },
    { name: '翻车：窒息', p: { grind: 175, mode: 'time' }, bad: true },
    { name: '翻车：通道', p: { grind: 200, pressure: 12, preinfusion: 0, dose: 15 }, bad: true },
    { name: '翻车：水太凉', p: { roast: 0.15, temp: 86 }, bad: true },
  ];
  const LAB_DEFAULTS = { mode: 'yield', target: 36 };

  /** What the shared cup says about an espresso: beans as roasted, grounds as ground. */
  function fromCup() {
    const { recipe } = CM.cup;
    const e = recipe.brew.espresso;
    const grind = CM.cup.forMethod('espresso').grind;
    const [lo, hi] = CM.extraction.LIMITS.grind;
    const { d50 } = CM.grind.simulateGrind({ ...grind, dose: e.dose, roast: recipe.roast.degree }).result;
    return {
      roast: recipe.roast.degree, grind: clamp(Math.round(d50 / 5) * 5, lo, hi), dose: e.dose, temp: e.temp,
      pressure: e.pressure, preinfusion: e.preinfusion, target: e.stopYield || LAB_DEFAULTS.target, arch: e.arch,
      mode: e.stopYield > 0 ? 'yield' : 'time', time: e.time || CM.extraction.DEFAULTS.time,
    };
  }

  /** Hand a finished shot to the shared cup, regrinding if the size was changed here. */
  function toCup(shot, mode) {
    const p = shot.params;
    const base = CM.cup.forMethod('espresso');
    const now = CM.grind.simulateGrind({ ...base.grind, dose: p.dose, roast: p.roast }).result.d50;
    const same = Math.abs(now - p.grind) < 8 || base.grind.type === 'blade';
    CM.cup.set(CM.chain.merge(base, {
      grind: same ? {} : { gap: CM.grind.gapForD50(p.grind, { ...base.grind, dose: p.dose, roast: p.roast }) },
      roast: Math.abs(base.roast.degree - p.roast) < 0.026 ? {} : { degree: p.roast },
      brew: { espresso: { dose: p.dose, temp: p.temp, pressure: p.pressure, preinfusion: p.preinfusion, arch: p.arch, stopYield: mode === 'yield' ? p.stopYield : 0, time: p.time } },
    }), 'shot');
  }

  function init() {
    const controls = $('#lab-controls');
    if (!controls) return;
    const params = { ...CM.extraction.DEFAULTS, ...LAB_DEFAULTS, ...fromCup() };
    const inputs = {};
    let speed = 2;
    let playing = null;
    const history = [];

    // ---- controls ----
    const presetBox = html('div', { class: 'presets' });
    for (const pr of PRESETS) {
      const b = html('button', { class: pr.bad ? 'bad' : '', text: pr.name });
      b.addEventListener('click', () => {
        Object.assign(params, CM.extraction.DEFAULTS, LAB_DEFAULTS, pr.p, { arch: U.state.arch });
        syncInputs();
        syncMode();
        for (const x of presetBox.children) x.setAttribute('aria-pressed', String(x === b));
        brew();
      });
      presetBox.append(b);
    }
    controls.append(CM.controls.upstream(['bean', 'roast', 'grind']), html('h4', { text: '预设' }), presetBox);
    const archRow = html('div', { class: 'ctrl' }, [html('label', { text: '加热架构' }), CM.story.archSwitch()]);
    const modeSeg = html('div', { class: 'seg', role: 'group', 'aria-label': '停止方式' });
    for (const [m, name] of [['yield', '按重量'], ['time', '按时间']]) {
      const b = html('button', { 'data-mode': m, text: name });
      b.addEventListener('click', () => {
        params.mode = m;
        syncMode();
      });
      modeSeg.append(b);
    }
    controls.append(archRow, html('div', { class: 'ctrl' }, [
      html('div', { class: 'row' }, [html('label', { text: '停止方式' }), modeSeg]),
    ]));
    for (const s of SLIDERS) {
      const id = `lab-${s.key}`;
      const out = html('output', { for: id });
      const input = html('input', { type: 'range', id, min: s.min, max: s.max, step: s.step, value: params[s.key] });
      input.addEventListener('input', () => {
        params[s.key] = Number(input.value);
        paint(input, s, out);
        for (const x of presetBox.children) x.setAttribute('aria-pressed', 'false');
      });
      const box = html('div', { class: 'ctrl' }, [
        html('div', { class: 'row' }, [html('label', { for: id, text: s.label }), out]),
        input,
        s.scale ? html('div', { class: 'scale' }, s.scale.map((t) => html('span', { text: t }))) : null,
        html('div', { class: 'hint', text: s.hint }),
      ]);
      inputs[s.key] = { input, out, s, box };
      controls.append(box);
      paint(input, s, out);
    }
    function syncMode() {
      for (const b of modeSeg.children) b.setAttribute('aria-pressed', String(b.dataset.mode === params.mode));
      for (const { s, box: el } of Object.values(inputs)) {
        if (s.mode) el.hidden = s.mode !== params.mode;
      }
    }
    syncMode();
    const speedSeg = html('div', { class: 'seg', role: 'group', 'aria-label': '播放速度' });
    for (const v of [1, 2, 4]) {
      const b = html('button', { 'aria-pressed': String(v === speed), text: `${v}×` });
      b.addEventListener('click', () => {
        speed = v;
        for (const x of speedSeg.children) x.setAttribute('aria-pressed', String(x === b));
      });
      speedSeg.append(b);
    }
    const brewBtn = html('button', { class: 'btn', style: 'width:100%', text: '▶ 萃取' });
    brewBtn.addEventListener('click', () => brew());
    controls.append(
      html('div', { class: 'ctrl' }, [html('div', { class: 'row' }, [html('label', { text: '播放速度' }), speedSeg])]),
      brewBtn,
    );

    function paint(input, s, out) {
      const v = Number(input.value);
      out.textContent = s.fmt(v);
      input.style.setProperty('--fill', `${((v - s.min) / (s.max - s.min)) * 100}%`);
    }

    function syncInputs() {
      for (const { input, out, s } of Object.values(inputs)) {
        input.value = params[s.key];
        paint(input, s, out);
      }
    }

    // ---- machine, puck, chart ----
    const box = $('#lab-machine');
    const machine = new CM.Machine(box, { arch: U.state.arch, interactive: false });
    machine.zoomTo([320, 60, 690, 441.6], 0);
    const puck = new CM.Puck($('#puck-canvas'));
    const chart = $('#shot-chart');
    const badges = $('#lab-badges');
    let ghost = null;
    let idleT = 0;

    U.on('arch', (id) => {
      if (playing) {
        // the running shot was simulated for the old architecture
        finish(true);
        brewBtn.textContent = '▶ 萃取';
        $('#lab-results').classList.remove('busy');
        puck.setSample(null);
        machine.snap({ weight: 0, saturation: 0, extracted: 0, flow: 0, inflow: 0 });
      }
      machine.setArch(id);
      params.arch = id;
    });

    U.animate(box, (dt) => {
      if (playing) {
        playing.t += dt * speed;
        const t = Math.min(playing.t, playing.end);
        const st = CM.director.shotState(playing.shot, playing.analysis, t);
        const stopT = playing.shot.result.shotTime;
        machine.setState({ ...st, heat: { brew: st.pump ? 0.9 : 0.35, steam: 0.3 }, pitcher: 0, steam: 0, fill: 0, drain: t > stopT && t < stopT + 1.2 ? 1 : 0, siphon: machine.arch === 'hx' ? 0.3 : 0 });
        puck.setSample(st.sample);
        CM.charts.shotChart(chart, playing.shot, t, ghost);
        renderBadges(st, t);
        if (CM.audio) CM.audio.pump(st.pump ? 1 : 0, st.pressure, box);
        if (playing.t >= playing.end) finish();
      } else {
        idleT += dt;
        machine.setState({
          pump: 0, pressure: 0, flow: 0, inflow: 0, opv: 0, drain: 0,
          brewTemp: CM.architectures.brewTemp(machine.arch, params.temp, 0) + Math.sin(idleT) * 0.1,
          heat: { brew: 0.25 + 0.2 * Math.max(0, Math.sin(idleT * 1.4)), steam: 0.3 },
          siphon: machine.arch === 'hx' ? 0.35 : 0,
        });
      }
    });

    function renderBadges(st, t) {
      const phase = !st.pump ? '已停止' : st.sample.preinfusion ? '预浸泡' : '萃取中';
      badges.innerHTML = `<span class="badge live">● ${phase}</span><span class="badge">${t.toFixed(1)} s</span><span class="badge">${st.pressure.toFixed(1)} bar</span><span class="badge">${st.weight.toFixed(1)} g</span>`;
    }

    function brew() {
      if (playing) finish(true);
      params.arch = U.state.arch;
      const shot = CM.extraction.simulateShot({ ...params, stopYield: params.mode === 'yield' ? params.target : 0 });
      const analysis = CM.flavor.analyze(shot);
      puck.setRecipe(shot.params, shot.result.channel);
      machine.snap({ weight: 0, saturation: 0, extracted: 0, flow: 0, inflow: 0 });
      playing = { shot, analysis, t: 0, end: shot.result.shotTime + 2.5 };
      brewBtn.disabled = true;
      brewBtn.textContent = '萃取中…';
      $('#lab-results').classList.add('busy');
    }

    function finish(aborted = false) {
      const { shot, analysis } = playing;
      playing = null;
      brewBtn.disabled = false;
      brewBtn.textContent = '▶ 再萃一杯';
      if (CM.audio) CM.audio.pump(0, 0, box);
      if (aborted) return;
      ghost = shot;
      history.push({ ey: shot.result.ey, tds: shot.result.tds });
      if (history.length > 6) history.shift();
      U.state.lastShot = { shot, analysis };
      U.emit('shot', U.state.lastShot);
      toCup(shot, params.mode);
      renderResults(shot, analysis, history);
      $('#lab-results').classList.remove('busy');
    }

    CM.charts.shotChart(chart, null, 0, null);
    // another station changed the cup: start from what it left
    U.on('cup', ({ from }) => {
      if (playing || from === 'shot' || from === 'milk') return;
      Object.assign(params, fromCup());
      syncInputs();
      syncMode();
      for (const x of presetBox.children) x.setAttribute('aria-pressed', 'false');
    });

    CM.lab = { brew, params };
  }

  function renderResults(shot, analysis, history) {
    const r = shot.result;
    const cup = CM.cup.out;
    const el = $('#lab-results');
    const metric = (k, v, unit = '') => `<div class="metric"><div class="k">${k}</div><div class="v">${v}<small>${unit}</small></div></div>`;
    const findings = analysis.findings.map((f) => `<div class="finding ${f.level}"><b>${esc(f.title)}</b><p>${esc(f.text)}</p></div>`).join('');
    const c = analysis.crema;
    const cremaWord = c.thickness < 1.5 ? '稀薄' : c.thickness < 3 ? '偏薄' : c.thickness < 5 ? '细密' : '厚实';
    const shadeWord = c.shade < 0.32 ? '浅黄发白' : c.shade < 0.62 ? '榛果棕' : '深褐';
    el.innerHTML = `
      <div class="metrics">
        ${metric('出液量', r.yield.toFixed(1), ' g')}
        ${metric('粉液比', `1:${r.ratio.toFixed(1)}`)}
        ${metric('萃取时间', r.shotTime.toFixed(1), ' s')}
        ${metric('浓度 TDS', r.tds.toFixed(1), ' %')}
        ${metric('萃取率 EY', r.ey.toFixed(1), ' %')}
        ${metric('第一滴', r.firstDrop === null ? '—' : r.firstDrop.toFixed(1), ' s')}
      </div>
      <h4>萃取控制图（最近 ${history.length} 杯）</h4>
      <canvas id="control-chart" style="width:100%;height:220px;display:block"></canvas>
      <h4>这撮粉萃得匀不匀</h4>
      ${CM.grinderWhy.shareBar(cup.brew.shares)}
      <h4>味道（连同豆子、烘焙和研磨一起算）</h4>
      ${CM.controls.tasteBars(cup.cup.taste)}
      ${CM.controls.noteChips(cup.cup.notes, 4)}
      <h4>油脂</h4>
      <div class="crema-view"><canvas id="crema-canvas"></canvas><p>${shadeWord}、${cremaWord}，约 ${c.thickness.toFixed(1)} mm${c.tiger > 0.5 ? '，带虎斑纹' : ''}${c.spotty ? '，表面有斑点和大气泡' : ''}。压力 ${r.peakPressure} bar，水温 ${r.tempAvg}°C。</p></div>
      <h4>萃取诊断</h4>
      <div class="findings">${findings}</div>
      <a class="btn ghost go" href="#t-cup">看看这一杯的完整味道</a>`;
    CM.charts.controlChart($('#control-chart'), history, history.length - 1);
    drawCrema($('#crema-canvas'), c);
  }

  /** Top-down view of the cup's crema. */
  function drawCrema(canvas, crema) {
    const { ctx, W, H } = CM.charts.surface(canvas);
    const cx = W / 2;
    const cy = H / 2;
    const R = Math.min(W, H) / 2 - 3;
    ctx.fillStyle = '#f4f1ec';
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d9d4cc';
    ctx.beginPath();
    ctx.arc(cx, cy, R - 4, 0, Math.PI * 2);
    ctx.fill();
    const r = R - 9;
    const g = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.2, 2, cx, cy, r);
    g.addColorStop(0, crema.color);
    g.addColorStop(1, 'rgba(70,35,15,1)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    const rnd = U.rng(9);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    for (let i = 0; i < 70 * crema.tiger; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * r;
      ctx.fillStyle = rnd() < 0.5 ? 'rgba(70,30,10,0.45)' : 'rgba(255,215,160,0.35)';
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1 + rnd() * 3, 0.8 + rnd(), a, 0, Math.PI * 2);
      ctx.fill();
    }
    if (crema.spotty || crema.thickness < 1.5) {
      for (let i = 0; i < 14; i++) {
        ctx.strokeStyle = 'rgba(255,240,220,0.5)';
        ctx.beginPath();
        ctx.arc(cx + (rnd() - 0.5) * r * 1.4, cy + (rnd() - 0.5) * r * 1.4, 1.5 + rnd() * 3, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.35, cy - r * 0.45, r * 0.3, r * 0.12, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  CM.labUI = { init, drawCrema };
})();
