/* Bean page: story, mountain and map, varieties, and the lab that picks the
   beans for the cup in progress. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { $, html, esc, bindRange } = U;

  /* ---------- story ---------- */

  const processItems = () => Object.entries(CM.bean.PROCESSES).map(([id, p]) => ({ id, name: p.name, title: p.short }));

  function processSwitch() {
    return CM.scrolly.variantSwitch({
      label: '处理法',
      items: processItems(),
      current: () => U.state.process,
      event: 'process',
      select: (id) => U.setVariant('process', id),
    });
  }

  function status(director, st) {
    const { process } = director;
    return `<span>处理法 <b>${CM.bean.PROCESSES[process].name}</b></span>
      <span>进行到 <b>${CM.beanContent.FLOWS[process][st.flow]}</b></span>
      <span>豆子含水 <b>${st.moisture.toFixed(0)}%</b></span>`;
  }

  function initStory() {
    const root = $('#b-story');
    if (!root) return;
    const { partNames, part, storySteps } = CM.beanContent;
    CM.scrolly.mount({
      root,
      variants: processSwitch(),
      event: 'process',
      createStage: (host) => new CM.Cherry(host, { process: U.state.process }),
      createDirector: (stage) => new CM.BeanDirector(stage),
      setVariant: (stage, id) => stage.setProcess(id),
      steps: (stage) => storySteps(stage.process),
      card: (id, stage) => CM.scrolly.partCard({ part: part(stage.process, id), name: partNames[id], tag: '咖啡果' }),
      status,
    });
  }

  /* ---------- altitude and origin ---------- */

  function initMountain() {
    const canvas = $('#b-mountain');
    if (!canvas) return;
    let altitude = CM.cup.recipe.bean.altitude;
    const draw = () => {
      CM.beanCharts.mountain(canvas, altitude);
      const c = CM.bean.climate(altitude);
      const p = CM.bean.profile({ variety: 'caturra', process: 'washed', altitude });
      const { metric } = CM.controls;
      $('#b-climate').innerHTML = [
        metric('年均气温', c.temp.toFixed(0), ' °C'),
        metric('开花到成熟', c.months.toFixed(0), ' 个月'),
        metric('生豆密度', p.density, ' g/L'),
        metric('蔗糖', p.sucrose.toFixed(1), ' %'),
        metric('酸', p.acid.toFixed(1), ' /10'),
        metric('香气', p.aroma.toFixed(1), ' /10'),
      ].join('');
      $('#b-climate-read').textContent = altitude < 900
        ? '又热又快：果子几个月就熟，豆子疏松，酸和甜都来不及攒。阿拉比卡在这里容易生病，多种罗布斯塔。'
        : altitude < 1400
          ? '温暖：酸比较柔和，坚果、巧克力一类的味道更常见，产量也高。'
          : altitude < 2100
            ? '凉爽：成熟变慢，豆子更密实，酸和甜都更足。很多精品咖啡来自这个高度。'
            : '接近上限：长得很慢，酸亮、香气浓，产量低，还要提防低温和霜冻。';
    };
    bindRange('#b-alt', '#b-alt-o', (v) => `${v} m`, (v) => {
      altitude = v;
      draw();
    })();
    window.addEventListener('resize', draw);
  }

  function initBelt() {
    const canvas = $('#b-belt');
    if (!canvas) return;
    const list = $('#b-origins');
    $('#b-belt-legend').innerHTML = Object.entries(CM.beanCharts.PROCESS_COLORS)
      .map(([id, color]) => `<span><i style="background:${color}"></i>${CM.bean.PROCESSES[id].name}</span>`).join('');
    let active = CM.cup.recipe.bean.origin || 'yirgacheffe';
    const buttons = CM.bean.ORIGINS.map((o) => {
      const b = html('button', { type: 'button', 'data-id': o.id, text: o.name });
      b.addEventListener('click', () => show(o.id));
      list.append(b);
      return b;
    });
    const draw = () => CM.beanCharts.belt(canvas, active);
    function show(id) {
      active = id;
      const o = CM.bean.ORIGINS.find((x) => x.id === id);
      const profile = CM.bean.profile(o);
      const notes = topNotes(profile.notes);
      const lat = `${o.lat < 0 ? '南' : '北'}纬 ${Math.abs(o.lat).toFixed(0)}°`;
      $('#b-origin-card').innerHTML = `
        <h4>${esc(o.country)} · ${esc(o.name)}</h4>
        <p class="facts">${lat} · 约 ${o.altitude} m · ${CM.bean.VARIETIES[o.variety].name} · ${CM.bean.PROCESSES[o.process].name}</p>
        ${CM.controls.noteChips(notes, 4)}`;
      for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.id === id));
      draw();
    }
    canvas.addEventListener('click', (e) => {
      const box = canvas.getBoundingClientRect();
      const id = CM.beanCharts.originAt(canvas, e.clientX - box.left, e.clientY - box.top);
      if (id) show(id);
    });
    $('#b-use-origin').addEventListener('click', () => {
      const o = CM.bean.ORIGINS.find((x) => x.id === active);
      CM.cup.update({ bean: { origin: o.id, variety: o.variety, altitude: o.altitude, process: o.process } }, 'origin');
      window.location.hash = '#b-lab';
    });
    window.addEventListener('resize', draw);
    show(active);
  }

  /** Notes of a raw profile as a sorted list of { id, weight }. */
  const topNotes = (notes) => Object.entries(notes).map(([id, weight]) => ({ id, weight })).sort((a, b) => b.weight - a.weight);

  /* ---------- varieties and composition ---------- */

  function initVarieties() {
    const box = $('#b-varieties');
    if (!box) return;
    const bar = (name, v) => `<div class="t"><span>${name}</span><div class="bar"><i style="width:${v * 10}%"></i></div></div>`;
    for (const v of Object.values(CM.bean.VARIETIES)) {
      box.append(html('div', {
        class: `panel variety ${v.species}`,
        html: `<div class="species">${v.species === 'robusta' ? '罗布斯塔种' : '阿拉比卡种'}</div><h4>${esc(v.name)}</h4><p>${esc(v.story)}</p>
          <div class="traits">${bar('酸', v.acid)}${bar('甜', v.sweet)}${bar('醇厚', v.body)}${bar('香', v.aroma)}</div>
          ${CM.controls.noteChips(topNotes(v.notes), 3)}`,
      }));
    }
  }

  function initComposition() {
    const canvas = $('#b-composition');
    if (!canvas) return;
    const { PARTS, composition } = CM.beanCharts;
    $('#b-composition-legend').innerHTML = PARTS.map((p) => `<span><i style="background:${p.color}"></i>${p.name}</span>`).join('');
    const rows = CM.beanContent.COMPONENTS.map(({ id, now, later, link }) => {
      const p = PARTS.find((x) => x.id === id);
      return `<tr><th><i style="background:${p.color}"></i>${esc(p.name)}</th><td>${esc(now)}</td><td>${esc(later)} <a href="${link[0]}">${esc(link[1])}</a></td></tr>`;
    }).join('');
    $('#b-components').innerHTML = `<thead><tr><th></th><th>生豆里</th><th>后来</th></tr></thead><tbody>${rows}</tbody>`;
    const draw = () => composition(canvas);
    window.addEventListener('resize', draw);
    draw();
  }

  /* ---------- lab ---------- */

  const IDLE_MS = 900; // after this pause the next change is compared with the current cup

  function initLab() {
    const controls = $('#b-lab-controls');
    if (!controls) return;
    const { PROCESSES, VARIETIES, ORIGINS, LIMITS } = CM.bean;
    let bean = { ...CM.cup.recipe.bean };
    let before = null; // taste of the cup we compare with
    let touched = 0;

    /** Write part of the bean to the cup. A manual change has no origin any more. */
    function change(patch) {
      const now = performance.now();
      if (now - touched > IDLE_MS) before = CM.cup.out.cup.taste;
      touched = now;
      bean = { ...bean, origin: null, ...patch };
      CM.cup.update({ bean }, 'bean');
      sync();
      render();
    }

    const presets = CM.controls.presets(
      ORIGINS.map((o) => ({ ...o, text: `${o.country}，${PROCESSES[o.process].name}` })),
      (o) => {
        touched = 0;
        change({ origin: o.id, variety: o.variety, altitude: o.altitude, process: o.process });
      },
    );
    const variety = html('select', { id: 'b-lab-variety' }, Object.entries(VARIETIES).map(([id, v]) => html('option', { value: id, text: v.name })));
    variety.addEventListener('change', () => change({ variety: variety.value }));
    const process = CM.controls.segmented('处理法', processItems(), bean.process, (id) => change({ process: id }));
    const altitude = CM.controls.slider({
      key: 'altitude', label: '海拔', min: LIMITS.altitude[0], max: LIMITS.altitude[1], step: 50, fmt: (v) => `${v} m`,
      scale: ['低', '高'], hint: '越高越凉，熟得越慢，豆子越密实，酸和香气越足。',
    }, 'b-lab', (_key, v) => change({ altitude: v }));
    controls.append(
      html('h4', { text: '从产地挑一支' }), presets.el,
      html('div', { class: 'ctrl' }, [html('label', { for: 'b-lab-variety', text: '品种' }), variety]),
      altitude.box,
      html('div', { class: 'ctrl' }, [html('label', { text: '处理法' }), process.el, html('div', { class: 'hint', id: 'b-lab-process-hint' })]),
    );

    function sync() {
      variety.value = bean.variety;
      altitude.set(bean.altitude);
      process.set(bean.process);
      const origin = ORIGINS.findIndex((o) => o.id === bean.origin);
      for (const [i, b] of [...presets.el.children].entries()) b.setAttribute('aria-pressed', String(i === origin));
      $('#b-lab-process-hint').textContent = PROCESSES[bean.process].short;
    }

    const radar = $('#b-lab-radar');
    const beans = $('#b-lab-beans');
    function draw() {
      CM.tasteCharts.radar(radar, CM.cup.out.cup.taste, before);
      CM.beanCharts.handful(beans, bean.process);
    }

    function render() {
      const { out } = CM.cup;
      const { cup } = out;
      const g = out.bean;
      const { metric, tasteBars, noteChips } = CM.controls;
      const { title } = CM.cup.summary('bean');
      const good = topNotes(g.notes).slice(0, 5);
      const brew = CM.chain.methodInfo(out.brew.method).name;
      $('#b-lab-title').textContent = title;
      $('#b-lab-facts').textContent = `${VARIETIES[g.variety].name} · ${g.altitude} m · ${PROCESSES[g.process].name}`;
      $('#b-lab-notes').innerHTML = good.map(({ id, weight }) => {
        const n = CM.sensory.NOTES[id];
        return `<div class="note-row"><span><i style="background:${n.color}"></i>${esc(n.name)}</span><div class="bar"><i style="width:${Math.min(100, weight * 9)}%;background:${n.color}"></i></div><p>${esc(n.why)}</p></div>`;
      }).join('');
      $('#b-lab-results').innerHTML = `
        <h4>生豆本身</h4>
        <div class="metrics">
          ${metric('密度', g.density, ' g/L')}
          ${metric('蔗糖', g.sucrose.toFixed(1), ' %')}
          ${metric('咖啡因', g.caffeine.toFixed(1), ' %')}
        </div>
        <h4>做成这一杯：${esc(out.roast.level.name)}，${esc(brew)}</h4>
        <p class="say">${esc(cup.text)}</p>
        ${noteChips(cup.notes, 5)}
        <div style="height:12px"></div>
        ${tasteBars(cup.taste, before)}
        ${before ? `<p class="note">${esc(CM.beanContent.compare(cup.taste, before))}白色刻度是刚才那支。</p>` : ''}
        ${g.variety === 'robusta' && g.altitude > 1300 ? '<p class="note">罗布斯塔怕冷，实际很少种到这么高。</p>' : ''}
        ${g.variety !== 'robusta' && g.altitude < 700 ? '<p class="note">阿拉比卡在这么低、这么热的地方很容易得叶锈病，实际很少这样种。</p>' : ''}`;
      draw();
    }

    U.on('cup', ({ recipe, from }) => {
      if (from === 'bean') return;
      bean = { ...recipe.bean };
      before = null;
      sync();
      render();
    });
    window.addEventListener('resize', draw);
    sync();
    render();
  }

  function init() {
    U.safe('bean story', initStory);
    U.safe('bean mountain', initMountain);
    U.safe('bean belt', initBelt);
    U.safe('bean varieties', initVarieties);
    U.safe('bean composition', initComposition);
    U.safe('bean lab', initLab);
  }

  CM.beanView = { init };
})();
