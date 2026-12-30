/* Grinder story: the scroll steps follow one bean. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { $ } = U;

  function typeSwitch() {
    const { TYPES, ORDER } = CM.grinders;
    return CM.scrolly.variantSwitch({
      label: '磨豆机类型',
      items: ORDER.map((id) => ({ id, name: TYPES[id].name, title: TYPES[id].short })),
      current: () => U.state.grinder,
      event: 'grinder',
      select: U.setGrinder,
    });
  }

  function status(director, st) {
    const { params: p, result: r } = st.sim;
    const on = st.run > 0;
    const setting = p.type === 'blade' ? `<span>已打 <b>${on ? p.seconds : 0} s</b></span>` : `<span>间隙 <b>${p.gap.toFixed(0)} μm</b></span>`;
    const output = p.type === 'blade' ? '' : `<span>出粉 <b>${on ? r.rate.toFixed(1) : '0.0'} g/s</b></span>`;
    return `<span>状态 <b>${CM.grinderDirector.phaseName(director.phase, on)}</b></span>
      <span>转速 <b>${on ? p.rpm : 0} 转/分</b></span>
      ${setting}
      <span>中位粒径 <b>${r.d50} μm</b></span>
      ${output}`;
  }

  function init() {
    const root = $('#g-story');
    if (!root) return;
    const { namesFor, part, storySteps } = CM.grinderContent;
    CM.scrolly.mount({
      root,
      variants: typeSwitch(),
      event: 'grinder',
      createStage: (host) => new CM.Grinder(host, { type: U.state.grinder }),
      createDirector: (stage) => new CM.GrinderDirector(stage),
      setVariant: (stage, id) => stage.setType(id),
      steps: (stage) => storySteps(stage.type),
      card: (id, stage) => CM.scrolly.partCard({
        part: part(stage.type, id),
        name: namesFor(stage.type)[id] || id,
        tag: CM.grinders.TYPES[stage.type].name,
      }),
      status,
    });
  }

  CM.grinderStory = { init, typeSwitch };
})();
