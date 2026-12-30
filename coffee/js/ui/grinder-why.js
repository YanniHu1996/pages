/* "Why grind" section: surface area, and why evenness matters. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { $, bindRange } = U;

  /** Round a size to something a person would say. */
  const nice = (v) => (v < 200 ? Math.round(v / 5) * 5 : v < 1000 ? Math.round(v / 10) * 10 : Math.round(v / 100) * 100);
  const big = (n) => (n >= 1e4 ? `${(n / 1e4).toFixed(n >= 1e5 ? 0 : 1)} 万` : String(Math.round(n)));

  function initSurface() {
    const canvas = $('#g-surface');
    if (!canvas) return;
    const { surfacePerGram, piecesPerGram, BEAN_D, BEAN_MASS } = CM.grind;
    let d = 300;
    const draw = () => {
      CM.grinderCharts.surfaceChart(canvas, d);
      const pieces = piecesPerGram(d) * BEAN_MASS;
      $('#g-surface-read').innerHTML = `一颗豆子磨到 <b>${d} μm</b>，大约变成 <b>${big(Math.max(1, pieces))} 粒</b>，和水接触的外表面积是整颗豆子的 <b>${(surfacePerGram(d) / surfacePerGram(BEAN_D)).toFixed(1)} 倍</b>。`;
    };
    // the slider is logarithmic so that fine sizes get as much travel as coarse ones
    bindRange('#g-size', '#g-size-o', (v) => `${nice(10 ** v)} μm`, (v) => {
      d = nice(10 ** v);
      draw();
    })();
    window.addEventListener('resize', draw);
  }

  function initEvenness() {
    const canvas = $('#g-psd');
    if (!canvas) return;
    $('#g-psd-type').append(CM.grinderStory.typeSwitch());
    const setting = $('#g-psd-gap').closest('.ctrl');
    let gap = 250;
    const draw = () => {
      const type = U.state.grinder;
      const sim = CM.grind.simulateGrind({ type, gap });
      const r = sim.result;
      setting.hidden = type === 'blade';
      CM.grinderCharts.psdChart(canvas, sim);
      $('#g-psd-share').innerHTML = CM.grinderWhy.shareBar(r);
      $('#g-psd-read').innerHTML = type === 'blade'
        ? `桨叶打 ${sim.params.seconds} 秒：中位粒径 ${r.d50} μm，但只有 <b>${r.ideal.toFixed(0)}%</b> 的粉能萃取得刚好。`
        : `假设冲煮时间是按中位粒径调好的：<b>${r.ideal.toFixed(0)}%</b> 的粉刚好，${r.over.toFixed(0)}% 太细被萃过头，${r.under.toFixed(0)}% 太粗没萃够。`;
    };
    bindRange('#g-psd-gap', '#g-psd-gap-o', (v) => `${v} μm`, (v) => {
      gap = v;
      draw();
    })();
    U.on('grinder', draw);
    window.addEventListener('resize', draw);
  }

  /** Stacked bar: over-, well and under-extracted shares. */
  function shareBar(r) {
    const { ZONES } = CM.grinderCharts;
    const seg = (key) => `<i style="flex:${r[key]};background:${ZONES[key].color}" title="${ZONES[key].name} ${r[key].toFixed(0)}%"><span>${r[key] >= 18 ? `${ZONES[key].name} ${r[key].toFixed(0)}%` : ''}</span></i>`;
    return `<div class="share">${seg('over')}${seg('ideal')}${seg('under')}</div>`;
  }

  function init() {
    initSurface();
    initEvenness();
  }

  CM.grinderWhy = { init, shareBar };
})();
