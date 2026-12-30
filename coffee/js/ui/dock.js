/* The dock at the bottom of every page: the cup in progress, station by
   station. Clicking a station opens the lab that decides it. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { $, html, esc } = U;

  const STATIONS = ['bean', 'roast', 'grind', 'brew'];

  function init() {
    const dock = $('#dock');
    if (!dock) return;
    const cells = Object.fromEntries(STATIONS.map((id) => {
      const a = html('a', { class: 'cell', href: CM.controls.LINKS[id] }, [
        html('span', { class: 'k', text: CM.controls.NAMES[id] }), html('b'), html('span', { class: 'd' }),
      ]);
      dock.append(a);
      return [id, a];
    }));
    const taste = html('a', { class: 'cell cup', href: '#t-cup' });
    dock.append(taste);

    const flash = (el) => {
      el.classList.remove('flash');
      void el.offsetWidth; // restart the animation
      el.classList.add('flash');
    };

    function draw({ out, from } = { out: CM.cup.out }) {
      for (const id of STATIONS) {
        const { title, detail } = CM.cup.summary(id, out);
        const el = cells[id];
        const text = `${title}|${detail}`;
        if (from && el.dataset.text !== undefined && el.dataset.text !== text) flash(el);
        el.dataset.text = text;
        $('b', el).textContent = title;
        $('.d', el).textContent = detail;
      }
      cells.brew.href = CM.controls.brewLink(out.brew.method);
      const { cup } = out;
      const bars = CM.sensory.TASTES.map((t) => `<i title="${t.name} ${cup.taste[t.id].toFixed(1)}" style="height:${Math.max(6, cup.taste[t.id] * 10)}%;background:${t.color}"></i>`).join('');
      taste.innerHTML = `<span class="k">味道</span><b>${esc(CM.cup.summary('taste', out).detail)}</b><span class="d">协调度 ${cup.score}</span><span class="mini">${bars}</span>`;
      if (from) flash(taste);
    }
    U.on('cup', draw);
    draw();
  }

  CM.dock = { init };
})();
