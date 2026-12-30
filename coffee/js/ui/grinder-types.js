/* Comparison of the four grinder types, the size guide and the cheat sheet. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { $, esc, html } = U;

  const ROWS = [
    ['cut', '怎么碎'],
    ['speed', '转速'],
    ['even', '均匀度'],
    ['heat', '发热'],
    ['retention', '残粉'],
    ['noise', '声音'],
    ['use', '适合'],
  ];
  const SAME_D50 = 400; // μm, so that only evenness differs in the comparison
  const GUIDE_FOV = 3600; // μm across each circle of the size guide

  /** Settings that bring each type to the same median size. */
  function sameSize() {
    const { gapForD50, simulateGrind } = CM.grind;
    return Object.fromEntries(CM.grinders.ORDER.map((type) => {
      if (type !== 'blade') return [type, simulateGrind({ type, gap: gapForD50(SAME_D50, { type }) })];
      const runs = Array.from({ length: 58 }, (_, i) => simulateGrind({ type, seconds: i + 3 }));
      return [type, runs.reduce((a, b) => (Math.abs(b.result.d50 - SAME_D50) < Math.abs(a.result.d50 - SAME_D50) ? b : a))];
    }));
  }

  function renderTable(active) {
    const { TYPES, ORDER } = CM.grinders;
    const on = (id) => (id === active ? 'on' : '');
    const head = `<thead><tr><th></th>${ORDER.map((id) => `<th class="${on(id)}">${esc(TYPES[id].name)}</th>`).join('')}</tr></thead>`;
    const row = (name, value) => `<tr><th>${name}</th>${ORDER.map((id) => `<td class="${on(id)}">${esc(value(TYPES[id]))}</td>`).join('')}</tr>`;
    $('#g-table').innerHTML = `${head}<tbody>${row('原理', (t) => t.short)}${ROWS.map(([key, name]) => row(name, (t) => t.rows[key])).join('')}</tbody>`;
  }

  function initTypes() {
    if (!$('#g-table')) return;
    $('#g-type-switch').append(CM.grinderStory.typeSwitch());
    const sims = sameSize();
    const { TYPES, ORDER } = CM.grinders;
    $('#g-compare-legend').innerHTML = ORDER
      .map((id) => `<span><i style="background:${CM.grinderCharts.TYPE_COLORS[id]}"></i>${TYPES[id].name}</span>`).join('');
    const draw = () => {
      const id = U.state.grinder;
      renderTable(id);
      CM.grinderCharts.compareChart($('#g-compare'), sims, id);
      const r = sims[id].result;
      $('#g-type-name').textContent = `${TYPES[id].name}的曲线为什么是这样`;
      $('#g-type-note').textContent = TYPES[id].psdNote;
      $('#g-type-share').innerHTML = `${CM.grinderWhy.shareBar(r)}<p class="note">同样磨到中位 ${SAME_D50} μm：细粉 ${r.fines.toFixed(0)}%，80% 的粉落在 ${r.d10}–${r.d90} μm 之间。</p>`;
    };
    U.on('grinder', draw);
    window.addEventListener('resize', draw);
    draw();
  }

  /* ---------- size guide ---------- */

  function initSizes() {
    const box = $('#g-size-row');
    if (!box) return;
    const cells = CM.grind.METHODS.map((m) => {
      const canvas = html('canvas', { role: 'img', 'aria-label': `${m.name}的粉粒，放大` });
      const setting = html('dd');
      const note = CM.grinderContent.methodNotes[m.id];
      box.append(html('div', { class: 'panel size-card' }, [
        canvas,
        html('h4', { text: m.name }),
        html('div', { class: 'size-range', text: `${m.range[0]}–${m.range[1]} μm` }),
        html('dl', {}, [
          html('dt', { text: '像' }), html('dd', { text: m.like }),
          html('dt', { text: '接触' }), html('dd', { text: note.time }),
          html('dt', { text: '间隙' }), setting,
        ]),
        html('p', { text: note.why }),
      ]));
      return { m, canvas, setting, target: Math.sqrt(m.range[0] * m.range[1]) };
    });

    const paint = () => {
      for (const { canvas, target } of cells) {
        const { ctx, W, H } = CM.charts.surface(canvas);
        const radius = Math.min(W, H) / 2 - 4;
        // drawn with the evenness of a good flat burr, so only the size differs
        const { sigma } = CM.grinders.TYPES.flat;
        const psd = CM.grind.distribution(target, sigma, 0.02);
        const set = CM.grains.scatter(psd, { radius, fov: GUIDE_FOV, cover: 0.45 });
        CM.grains.paint(ctx, set, W / 2, H / 2, { roast: 0.5 });
        ctx.strokeStyle = 'rgba(255,228,196,0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(W / 2, H / 2, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
    };
    const settings = () => {
      const type = U.state.grinder;
      for (const { setting, target } of cells) {
        setting.textContent = type === 'blade' ? '桨叶没有间隙' : `约 ${Math.round(CM.grind.gapForD50(target, { type }) / 10) * 10} μm`;
      }
    };
    U.on('grinder', settings);
    window.addEventListener('resize', paint);
    paint();
    settings();
  }

  /* ---------- cheat sheet ---------- */

  const TWEAKS = [
    ['刀盘间隙 ↑', { gap: 330 }],
    ['转速 ↑', { rpm: 600 }],
    ['豆量 ↑', { dose: 27 }],
    ['烘焙更深', { roast: 0.9 }],
    ['刀盘变钝', { wear: 0.8 }],
    ['喷水（10 μl/g）', { rdt: 10 }],
  ];
  /* column name, value, relative change that counts as noticeable */
  const COLUMNS = [
    ['中位粒径', (r) => r.d50, 0.03],
    ['细粉', (r) => r.fines, 0.03],
    ['均匀度', (r) => r.ideal, 0.03],
    ['用时', (r) => r.time, 0.03],
    ['温升', (r) => r.tempRise, 0.03],
    ['静电', (r) => r.static, 0.04],
    ['残粉', (r) => r.retention, 0.04],
  ];

  function cell(change, eps) {
    if (Math.abs(change) < eps) return '<td class="flat">–</td>';
    const strong = Math.abs(change) > 0.25;
    return change > 0 ? `<td class="up">${strong ? '↑↑' : '↑'}</td>` : `<td class="down">${strong ? '↓↓' : '↓'}</td>`;
  }

  function initMatrix() {
    const table = $('#g-matrix');
    if (!table) return;
    const base = CM.grind.simulateGrind({}).result;
    const rows = TWEAKS.map(([name, tweak]) => {
      const r = CM.grind.simulateGrind(tweak).result;
      return `<tr><td>${name}</td>${COLUMNS.map(([, get, eps]) => cell(get(r) / get(base) - 1, eps)).join('')}</tr>`;
    }).join('');
    table.innerHTML = `<thead><tr><th>调整（其他不变）</th>${COLUMNS.map(([n]) => `<th>${n}</th>`).join('')}</tr></thead><tbody>${rows}</tbody>`;
  }

  function init() {
    U.safe('grinder table', initTypes);
    U.safe('grinder sizes', initSizes);
    U.safe('grinder matrix', initMatrix);
  }

  CM.grinderTypes = { init };
})();
