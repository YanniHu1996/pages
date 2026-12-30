/* "Why heat & pressure" section: pump-curve chart and extraction order. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { $, bindRange } = U;

  function init() {
    const pc = $('#pump-chart');
    if (pc) {
      const read = $('#pc-read');
      let grind = 280;
      let opv = 9;
      const draw = () => {
        const op = CM.charts.pumpChart(pc, grind, opv);
        read.innerHTML = op.pumpLimited
          ? `粉饼太“松”：阻力线和泵曲线在 <b>${op.pressure.toFixed(1)} bar</b> 就相交了，压力表根本冲不到过压阀设定的 ${opv} bar。流量 ${op.flow.toFixed(1)} ml/s，咖啡会“喷”出来。`
          : `交点高于过压阀设定，压力被封顶在 <b>${opv} bar</b>，流量 ${op.flow.toFixed(1)} ml/s。${op.flow < 0.9 ? '流量太小，粉饼几乎被“憋死”。' : op.flow > 2.6 ? '流量偏大。' : '这正是 espresso 想要的工作点。'}`;
      };
      const g = bindRange('#pc-grind', '#pc-grind-o', (v) => `${v} μm`, (v) => { grind = v; draw(); });
      const o = bindRange('#pc-opv', '#pc-opv-o', (v) => `${v} bar`, (v) => { opv = v; draw(); });
      g();
      o();
      window.addEventListener('resize', draw);
    }
    const oc = $('#order-chart');
    if (oc) {
      let temp = 93;
      const draw = () => CM.charts.orderChart(oc, temp);
      const t = bindRange('#oc-temp', '#oc-temp-o', (v) => `${v} °C`, (v) => { temp = v; draw(); });
      t();
      window.addEventListener('resize', draw);
    }
  }

  CM.why = { init };
})();
