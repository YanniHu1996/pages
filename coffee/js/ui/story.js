/* Espresso machine story: the scroll steps follow the water. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { $ } = U;

  function archSwitch() {
    const { ARCHS, ORDER } = CM.architectures;
    return CM.scrolly.variantSwitch({
      label: '加热架构',
      items: ORDER.map((id) => ({ id, name: ARCHS[id].name, title: ARCHS[id].short })),
      current: () => U.state.arch,
      event: 'arch',
      select: U.setArch,
    });
  }

  function status(director, st) {
    const name = CM.director.PHASE_NAMES[director.phase] || director.phase;
    return `<span>状态 <b>${name}</b></span>
      <span>压力 <b>${st.pressure.toFixed(1)} bar</b></span>
      <span>水温 <b>${st.brewTemp.toFixed(1)}°C</b></span>
      <span>流速 <b>${(st.flow || 0).toFixed(1)} g/s</b></span>
      <span>重量 <b>${(st.weight || 0).toFixed(1)} g</b></span>`;
  }

  function init() {
    const root = $('#story');
    if (!root) return;
    const { partNames, parts, storySteps } = CM.content;
    CM.scrolly.mount({
      root,
      variants: archSwitch(),
      event: 'arch',
      createStage: (host) => new CM.Machine(host, { arch: U.state.arch }),
      createDirector: (stage) => new CM.Director(stage),
      setVariant: (stage, id) => stage.setArch(id),
      steps: (stage) => storySteps(stage.arch),
      card: (id, stage) => CM.scrolly.partCard({
        part: parts[id],
        name: partNames[id] || id,
        tag: CM.architectures.ARCHS[stage.arch].name,
      }),
      status,
    });
  }

  CM.story = { init, archSwitch };
})();
