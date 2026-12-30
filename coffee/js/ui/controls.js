/* Building blocks shared by the labs: sliders, button groups, metric tiles,
   taste bars, and the strip that shows what earlier stations handed over. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { html, esc } = U;

  /**
   * One labelled slider.
   * @param {object} s { key, label, min, max, step, fmt, scale?, hint? }
   * @param {string} prefix makes the id unique on the page
   * @param {(key, value) => void} onInput
   * @returns {{ box, set(value), configure({min,max,step}) }}
   */
  function slider(s, prefix, onInput) {
    const id = `${prefix}-${s.key}`;
    const out = html('output', { for: id });
    const input = html('input', { type: 'range', id, min: s.min ?? 0, max: s.max ?? 1, step: s.step ?? 1 });
    const paint = () => {
      const v = Number(input.value);
      out.textContent = s.fmt(v);
      input.style.setProperty('--fill', `${((v - input.min) / (input.max - input.min)) * 100}%`);
    };
    input.addEventListener('input', () => {
      paint();
      onInput(s.key, Number(input.value));
    });
    const box = html('div', { class: 'ctrl' }, [
      html('div', { class: 'row' }, [html('label', { for: id, text: s.label }), out]),
      input,
      s.scale ? html('div', { class: 'scale' }, s.scale.map((t) => html('span', { text: t }))) : null,
      s.hint ? html('div', { class: 'hint', text: s.hint }) : null,
    ]);
    return {
      box,
      configure(range) { Object.assign(input, range); },
      set(v) {
        input.value = v;
        paint();
      },
    };
  }

  /** Joined buttons; `items` are { id, name } . Returns { el, set(id) }. */
  function segmented(label, items, current, onPick) {
    const el = html('div', { class: 'seg', role: 'group', 'aria-label': label });
    const set = (id) => {
      for (const b of el.children) b.setAttribute('aria-pressed', String(b.dataset.id === String(id)));
    };
    for (const { id, name } of items) {
      const b = html('button', { type: 'button', 'data-id': id, text: name });
      b.addEventListener('click', () => {
        set(id);
        onPick(id);
      });
      el.append(b);
    }
    set(current);
    return { el, set };
  }

  const speeds = (current, onPick) => segmented('播放速度', [1, 2, 4].map((v) => ({ id: v, name: `${v}×` })), current, onPick).el;

  /** Preset buttons; `items` are { name, bad? }. Returns { el, press(item) }. */
  function presets(items, onPick) {
    const el = html('div', { class: 'presets' });
    const buttons = items.map((item) => {
      const b = html('button', { type: 'button', class: item.bad ? 'bad' : '', text: item.name, title: item.text });
      b.addEventListener('click', () => {
        press(item);
        onPick(item);
      });
      el.append(b);
      return b;
    });
    const press = (item) => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(items[i] === item)));
    return { el, press };
  }

  const metric = (k, v, unit = '') => `<div class="metric"><div class="k">${k}</div><div class="v">${v}<small>${unit}</small></div></div>`;

  /** Horizontal bars for taste scores; `ref` adds a tick to compare with. */
  function tasteBars(taste, ref = null) {
    return `<div class="taste">${CM.sensory.TASTES.map(({ id, name, color }) => `<div class="t"><span>${name}</span><div class="bar"><i style="width:${taste[id] * 10}%;background:${color}"></i>${ref ? `<b class="tick" style="left:${ref[id] * 10}%"></b>` : ''}</div><span>${taste[id].toFixed(1)}</span></div>`).join('')}</div>`;
  }

  /** Coloured chips for aroma notes. */
  function noteChips(notes, max = 5) {
    return `<div class="chips notes">${notes.slice(0, max).map(({ id }) => {
      const n = CM.sensory.NOTES[id];
      return `<span class="chip note-chip${n.bad ? ' bad' : ''}" title="${esc(n.eg)}"><i style="background:${n.color}"></i>${esc(n.name)}</span>`;
    }).join('')}</div>`;
  }

  const findings = (list) => `<div class="findings">${list.map((f) => `<div class="finding ${f.level}"><b>${esc(f.title)}</b><p>${esc(f.text)}</p></div>`).join('')}</div>`;

  const LINKS = Object.freeze({ bean: '#b-lab', roast: '#r-lab', grind: '#g-lab', water: '#f-water', brew: '#f-lab' });
  const brewLink = (method) => (method === 'espresso' ? '#lab' : '#f-lab');
  const NAMES = Object.freeze({ bean: '豆子', roast: '烘焙', grind: '研磨', water: '水', brew: '冲煮' });

  /** Strip with what the listed stations handed over; follows the cup. */
  function upstream(stations) {
    const el = html('div', { class: 'upstream' });
    const draw = () => {
      el.innerHTML = `<span class="lead">上游带来</span>${stations.map((id) => {
        const { title, detail } = CM.cup.summary(id);
        return `<a href="${id === 'brew' ? brewLink(CM.cup.recipe.brew.method) : LINKS[id]}"><b>${esc(title)}</b><span>${esc(detail)}</span></a>`;
      }).join('')}`;
    };
    U.on('cup', draw);
    draw();
    return el;
  }

  CM.controls = {
    slider, segmented, speeds, presets, metric, tasteBars, noteChips, findings, upstream, LINKS, NAMES, brewLink,
  };
})();
