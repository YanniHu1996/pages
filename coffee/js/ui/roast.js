/* Roasting view: the scroll story, how to read the curve, the seven levels
   and what happens to the beans afterwards. The lab has its own file. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { $, html, esc, bindRange } = U;
  const { KINDS } = CM.roastContent;

  const NO_DEFECTS = Object.freeze({ scorch: 0, baked: 0, under: 0 });

  /* ---------- story ---------- */

  function kindSwitch() {
    return CM.scrolly.variantSwitch({
      label: '烘豆机类型',
      items: Object.values(KINDS).map((k) => ({ id: k.id, name: k.name, title: k.short })),
      current: () => U.state.roaster,
      event: 'roaster',
      select: (id) => { if (KINDS[id]) U.setVariant('roaster', id); },
    });
  }

  function look(st) {
    if (st.beat === 'wait' || st.beat === 'load' || st.bean < 120) return '生豆绿';
    if (st.bean < 170) return '淡黄';
    if (st.bean < CM.roast.CRACK_T) return '浅棕';
    return CM.roast.levelOf(st.degree).name;
  }

  function status(director, st) {
    const { PHASES } = CM.roastDirector;
    const name = st.beat === 'drop' ? '冷却' : st.beat === 'load' ? '入豆' : PHASES[director.phase].name;
    const ror = st.beat === 'roast' && st.moment > 110 ? CM.roast.sampleAt(st.sim, st.moment).ror : 0;
    return `<span>状态 <b>${name}</b></span>
      <span>时间 <b>${CM.roastCharts.minutes(st.moment)}</b></span>
      <span>探头 <b>${st.probe.toFixed(0)}°C</b></span>
      <span>升温 <b>${ror > 0 ? ror.toFixed(1) : '—'} °C/分</b></span>
      <span>含水 <b>${st.moisture.toFixed(1)}%</b></span>
      <span>颜色 <b>${look(st)}</b></span>`;
  }

  function initStory() {
    const root = $('#r-story');
    const { namesFor, part, storySteps } = CM.roastContent;
    CM.scrolly.mount({
      root,
      variants: kindSwitch(),
      event: 'roaster',
      createStage: (host) => new CM.Roaster(host, { kind: U.state.roaster }),
      createDirector: (stage) => new CM.RoastDirector(stage),
      setVariant: (stage, id) => stage.setKind(id),
      steps: (stage) => storySteps(stage.kind),
      card: (id, stage) => CM.scrolly.partCard({
        part: part(stage.kind, id), name: namesFor(stage.kind)[id] || id, tag: KINDS[stage.kind].name,
      }),
      status,
    });
  }

  /* ---------- how to read the curve ---------- */

  /** Bars for the moment under the scrubber; flavour only exists once browned. */
  function momentBars(s) {
    const ready = U.clamp((s.bean - 150) / 46, 0, 1);
    const c = CM.roast.chemistry(s.degree);
    const rows = [
      ['水分', (s.moisture / CM.roast.GREEN_MOISTURE) * 100, '#8fc4d8'],
      ['生青味', (1 - ready * 0.7) * 100 * (1 - U.clamp(s.degree / 0.22, 0, 1)), '#8fae5a'],
      ['酸', c.acid * 88 * ready, '#ffd166'],
      ['甜', c.sweet * 88 * ready, '#f4a261'],
      ['苦', c.bitter * 88 * ready, '#9a6248'],
      ['香', c.aroma * 88 * ready, '#e7a7c8'],
    ];
    return `<div class="taste">${rows.map(([name, v, color]) => `<div class="t"><span>${name}</span><div class="bar"><i style="width:${v.toFixed(0)}%;background:${color}"></i></div><span></span></div>`).join('')}</div>`;
  }

  function initCurve() {
    const canvas = $('#r-curve-chart');
    const slider = $('#r-moment');
    const sim = CM.roast.simulateRoast({ development: 170, ease: 14 }); // a medium-dark roast, so every phase gets room
    const beanCanvas = $('#r-moment-bean');
    slider.max = sim.result.time;
    slider.value = 40;
    const draw = (t) => {
      CM.roastCharts.curve(canvas, sim, { t });
      const s = CM.roast.sampleAt(sim, t);
      const { title, text } = CM.roastContent.momentText(sim, t);
      $('#r-moment-text').innerHTML = `<h4>${esc(title)}</h4><p>${esc(text)}</p>
        <div class="roast-facts"><span>探头读数 <b>${s.probe.toFixed(0)}°C</b></span><span>豆子（估算）<b>${s.bean.toFixed(0)}°C</b></span><span>升温 <b>${t > 110 ? `${s.ror.toFixed(1)} °C/分` : '—'}</b></span></div>`;
      $('#r-moment-bars').innerHTML = momentBars(s);
      drawBean(beanCanvas, { temp: s.bean, degree: s.degree, expansion: s.expansion, rot: -0.35, full: 1.62 });
    };
    let now = Number(slider.value);
    bindRange('#r-moment', '#r-moment-o', CM.roastCharts.minutes, (v) => {
      now = v;
      draw(v);
    })();
    window.addEventListener('resize', () => draw(now));

    const chem = $('#r-chem');
    const drawChem = () => CM.roastCharts.taste(chem, CM.cup.recipe.roast.degree);
    U.on('cup', drawChem);
    window.addEventListener('resize', drawChem);
    drawChem();
  }

  /** One bean filling a small canvas. `full` is the expansion that would fill it. */
  function drawBean(canvas, { temp, degree, expansion, rot = -0.4, full = 1.7 }) {
    const { ctx, W, H } = CM.charts.surface(canvas);
    const size = Math.min(W * 0.9, H * 1.32) * Math.cbrt(expansion / full);
    CM.roastBean.whole(ctx, W / 2, H / 2, size, rot, {
      rgb: CM.roastBean.color(temp, degree),
      tone: 0.2,
      shine: CM.roastBean.oil(degree),
      wrinkle: U.clamp(1.1 - degree * 3.2, 0, 1),
    });
  }

  /* ---------- the seven levels ---------- */

  const SHOWN = Object.freeze({ verylight: 0.07, light: 0.22, mediumlight: 0.36, medium: 0.5, mediumdark: 0.66, dark: 0.83, verydark: 0.97 });

  function initLevels() {
    const row = $('#r-level-row');
    const read = $('#r-level-read');
    let before = null;
    const cells = CM.roast.LEVELS.map((l) => {
      const canvas = html('canvas', { 'aria-hidden': 'true' });
      const button = html('button', { type: 'button', class: 'roast-level', 'aria-pressed': 'false' }, [
        canvas, html('b', { text: l.name }), html('span', { class: 'drop', text: l.drop }), html('span', { text: l.taste }),
      ]);
      button.addEventListener('click', () => {
        before = { taste: CM.cup.out.cup.taste, name: CM.cup.out.roast.level.name };
        CM.cup.update({ roast: { degree: SHOWN[l.id], defects: { ...NO_DEFECTS } } }, 'roast');
      });
      row.append(button);
      return { l, canvas, button };
    });
    const paint = () => {
      for (const { l, canvas } of cells) {
        const degree = SHOWN[l.id];
        drawBean(canvas, { temp: 210, degree, expansion: 1.42 + 0.3 * degree });
      }
    };
    const show = () => {
      const { out } = CM.cup;
      const { level } = out.roast;
      for (const c of cells) c.button.setAttribute('aria-pressed', String(c.l.id === level.id));
      const same = before && before.name === level.name;
      read.innerHTML = `<div><h4>你的这一杯：${esc(level.name)}</h4>
          <p>${esc(level.look)}。${esc(out.cup.text)}</p>
          ${CM.controls.noteChips(out.cup.notes)}
          <p class="note">${before && !same ? `白色刻度是换之前（${esc(before.name)}）的味道。` : '点上面任意一档，把这一杯换成那个烘焙度，看味道怎么动。'}</p></div>
        <div>${CM.controls.tasteBars(out.cup.taste, before && !same ? before.taste : null)}</div>`;
    };
    U.on('cup', ({ from }) => {
      if (from !== 'roast') before = null;
      show();
    });
    window.addEventListener('resize', paint);
    paint();
    show();
  }

  /* ---------- rest and storage ---------- */

  function initFresh() {
    const canvas = $('#r-fresh-chart');
    const { STORAGE, STAGES, freshness } = CM.roast;
    const pick = CM.controls.segmented('保存方式', Object.entries(STORAGE).map(([id, s]) => ({ id, name: s.name })),
      CM.cup.recipe.roast.storage, (storage) => CM.cup.update({ roast: { storage } }, 'fresh'));
    $('#r-fresh-storage').append(pick.el);
    const input = $('#r-days');
    const draw = () => {
      const { days, storage, degree } = CM.cup.recipe.roast;
      const f = freshness({ days, storage, degree });
      pick.set(storage);
      CM.roastCharts.fresh(canvas, { days, storage, degree });
      const stage = STAGES[f.stage];
      $('#r-fresh-read').innerHTML = `<h4><i class="stage ${f.stage}"></i>第 ${days} 天：${esc(stage.name)}</h4><p>${esc(stage.text)}</p>
        <div class="roast-facts"><span>剩余气体 <b>${(f.co2 * 100).toFixed(0)}%</b></span><span>剩余香气 <b>${(f.aroma * 100).toFixed(0)}%</b></span><span>这一杯的香 <b>${CM.cup.out.cup.taste.aroma.toFixed(1)}</b></span></div>
        <p class="note">${esc(CM.roastContent.storageNotes[storage])}</p>`;
    };
    // the slider stretches the first weeks, where most of the change happens
    const update = bindRange('#r-days', '#r-days-o', (v) => `${Math.round(v * v)} 天`, (v) => {
      const days = Math.round(v * v);
      if (days !== CM.cup.recipe.roast.days) CM.cup.update({ roast: { days } }, 'fresh');
    });
    const sync = () => {
      const { days } = CM.cup.recipe.roast;
      if (Math.round(Number(input.value) ** 2) !== days) {
        input.value = Math.sqrt(days);
        update();
      }
      draw();
    };
    U.on('cup', sync);
    window.addEventListener('resize', draw);
    input.value = Math.sqrt(CM.cup.recipe.roast.days);
    update();
    draw();
  }

  function init() {
    U.safe('roast story', initStory);
    U.safe('roast curve', initCurve);
    U.safe('roast lab', () => CM.roastLab.init());
    U.safe('roast levels', initLevels);
    U.safe('roast fresh', initFresh);
  }

  CM.roastView = { init };
})();
