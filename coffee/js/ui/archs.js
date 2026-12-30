/* Architecture comparison table + temperature curves, and the cheat sheet. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { $, esc } = U;

  const ROWS = [
    ['stability', '冲煮水温稳定性'],
    ['simultaneous', '能否同时萃取和打奶'],
    ['warmup', '预热时间'],
    ['steam', '蒸汽'],
    ['cost', '价格'],
  ];

  function renderTable(active) {
    const { ARCHS, ORDER } = CM.architectures;
    const head = `<thead><tr><th></th>${ORDER.map((id) => `<th class="${id === active ? 'on' : ''}">${esc(ARCHS[id].name)}</th>`).join('')}</tr></thead>`;
    const desc = `<tr><th>原理</th>${ORDER.map((id) => `<td class="${id === active ? 'on' : ''}">${esc(ARCHS[id].short)}</td>`).join('')}</tr>`;
    const body = ROWS.map(([key, name]) => `<tr><th>${name}</th>${ORDER.map((id) => `<td class="${id === active ? 'on' : ''}">${esc(ARCHS[id].rows[key])}</td>`).join('')}</tr>`).join('');
    $('#arch-table').innerHTML = `${head}<tbody>${desc}${body}</tbody>`;
  }

  /* Parameter → effect matrix, computed from the model so it stays honest. */
  function renderMatrix() {
    const X = CM.extraction;
    const F = CM.flavor;
    const Y = 36; // every shot stops at 36 g on the scale, as a barista would
    const arch = U.state.arch;
    const base = X.simulateShot({ stopYield: Y, arch });
    const baseA = F.analyze(base);
    const tweaks = [
      ['水温 ↑', { temp: 97 }],
      ['压力 ↑', { pressure: 11 }],
      ['预浸泡 ↑', { preinfusion: 9 }],
      ['出液量 ↑（粉液比变大）', { stopYield: 45 }],
      ['研磨变细', { grind: 250 }],
      ['粉量 ↑', { dose: 20.5 }],
      ['烘焙更深', { roast: 0.9 }],
    ];
    const cols = [
      ['萃取时间', (s) => s.result.shotTime, 1],
      ['流速', (s) => s.result.avgFlow, 0.12],
      ['TDS', (s) => s.result.tds, 0.3],
      ['EY', (s) => s.result.ey, 0.4],
      ['酸', (s, a) => a.taste.sour, 0.4],
      ['甜', (s, a) => a.taste.sweet, 0.4],
      ['苦', (s, a) => a.taste.bitter, 0.4],
      ['油脂', (s, a) => a.crema.thickness, 0.25],
    ];
    const cell = (d, eps) => {
      if (Math.abs(d) < eps) return '<td class="flat">–</td>';
      const strong = Math.abs(d) > eps * 4;
      return d > 0 ? `<td class="up">${strong ? '↑↑' : '↑'}</td>` : `<td class="down">${strong ? '↓↓' : '↓'}</td>`;
    };
    const rows = tweaks.map(([name, p]) => {
      const s = X.simulateShot({ stopYield: Y, arch, ...p });
      const a = F.analyze(s);
      return `<tr><td>${name}</td>${cols.map(([, fn, eps]) => cell(fn(s, a) - fn(base, baseA), eps)).join('')}</tr>`;
    }).join('');
    $('#matrix').innerHTML = `<thead><tr><th>调整（其他不变）</th>${cols.map(([n]) => `<th>${n}</th>`).join('')}</tr></thead><tbody>${rows}</tbody>`;
  }

  function init() {
    const sw = $('#arch-switch-2');
    if (sw) sw.append(CM.story.archSwitch());
    const canvas = $('#arch-temp');
    const note = $('#arch-note');
    const draw = () => {
      const id = U.state.arch;
      renderTable(id);
      if (canvas) CM.charts.archTempChart(canvas, id);
      if (note) note.textContent = CM.architectures.ARCHS[id].tempNote;
      const nm = $('#arch-name');
      if (nm) nm.textContent = `${CM.architectures.ARCHS[id].name}的水温为什么是这样`;
    };
    U.on('arch', () => {
      draw();
      if ($('#matrix')) renderMatrix();
    });
    window.addEventListener('resize', draw);
    draw();
    if ($('#matrix')) renderMatrix();
  }

  CM.archs = { init };
})();
