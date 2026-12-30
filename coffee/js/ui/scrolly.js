/* Scroll-driven story around one sticky cut-away stage. Used by both the
   grinder and the espresso machine. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { html, $, $$, esc } = U;

  /** Pill switch between variants of a machine; stays in sync via the event bus. */
  function variantSwitch({ label, items, current, event, select }) {
    const box = html('div', { class: 'archs', role: 'group', 'aria-label': label });
    for (const { id, name, title } of items) {
      const b = html('button', { 'data-variant': id, 'aria-pressed': String(current() === id), title, text: name });
      b.addEventListener('click', () => select(id));
      box.append(b);
    }
    U.on(event, (id) => {
      for (const b of box.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.variant === id));
    });
    return box;
  }

  /** HTML of a part's detail card. */
  function partCard({ part, name, tag }) {
    if (!part) return `<div class="tag">部件</div><h3>${esc(name)}</h3>`;
    const chips = (part.params || []).map((c) => `<span class="chip param">${esc(c)}</span>`).join('');
    return `<button class="close" aria-label="关闭">×</button>
      <div class="tag">${esc(tag)} · 部件</div>
      <h3>${esc(name)}</h3>
      <p class="role">${part.role}</p>
      ${part.how}
      ${chips ? `<div class="chips">${chips}</div>` : ''}
      ${part.tip ? `<p class="note">${part.tip}</p>` : ''}`;
  }

  /**
   * Build the viewer and the scroll steps inside `root`.
   * @param {object} cfg
   *   root          section element with .rail (.hero-text inside) and .viewer
   *   variants      switch element for the toolbar
   *   event         bus event fired when the variant changes
   *   createStage   (host) => Stage
   *   createDirector(stage) => { tick(dt), setPhase(name), setVariant(id) }
   *   setVariant    (stage, id) => void
   *   steps         (stage) => [{ id, num, title, html, chips, focus, marks, zoom, phase, labels }]
   *   card          (id, stage) => html
   *   status        (director, state) => html
   */
  function mount(cfg) {
    const { root } = cfg;
    const rail = $('.rail', root);
    const viewer = $('.viewer', root);
    const hero = $('.hero-text', rail);

    // viewer: toolbar, stage, part card, live status
    const labelBtn = html('button', { class: 'icon-btn', 'aria-pressed': 'false', text: '显示标注' });
    const toolbar = html('div', { class: 'toolbar' }, [cfg.variants, labelBtn]);
    const wrap = html('div', { class: 'stage-wrap' });
    const card = html('div', { class: 'part-pop card', hidden: true, 'aria-live': 'polite' });
    const status = html('div', { class: 'status' });
    viewer.append(toolbar, wrap, status);
    wrap.append(card);

    const stage = cfg.createStage(wrap);
    const director = cfg.createDirector(stage);
    let current = null;
    let labelsOn = false;
    let lastStatus = '';

    U.animate(wrap, (dt) => {
      const text = cfg.status(director, director.tick(dt));
      if (text !== lastStatus) {
        status.innerHTML = text;
        lastStatus = text;
      }
    });

    labelBtn.addEventListener('click', () => {
      labelsOn = !labelsOn;
      labelBtn.setAttribute('aria-pressed', String(labelsOn));
      labelBtn.textContent = labelsOn ? '隐藏标注' : '显示标注';
      stage.setLabels(labelsOn || Boolean(current && current.labels));
    });

    stage.on('pick', (id) => {
      card.innerHTML = cfg.card(id, stage);
      card.hidden = false;
      const close = $('.close', card);
      if (close) {
        close.addEventListener('click', () => {
          card.hidden = true;
          stage.highlight(current ? current.focus : null);
        });
      }
      stage.highlight(id);
    });

    function buildSteps() {
      for (const el of $$('.step', rail)) {
        io.unobserve(el);
        el.remove();
      }
      for (const s of cfg.steps(stage)) {
        const chips = (s.chips || []).map((c) => `<span class="chip param">${esc(c)}</span>`).join('');
        const el = html('div', { class: 'step', 'data-id': s.id }, [
          html('div', { class: 'card', html: `<h3><span class="num">${s.num}</span>${esc(s.title)}</h3>${s.html}${chips ? `<div class="chips">${chips}</div>` : ''}` }),
        ]);
        el._step = s;
        rail.append(el);
        io.observe(el);
      }
    }

    function activate(step) {
      if (current === step) return;
      current = step;
      for (const el of $$('.step', rail)) el.classList.toggle('active', el._step === step);
      card.hidden = true;
      if (!step) {
        stage.highlight(null);
        stage.zoomTo('all');
        director.setPhase('idle');
        stage.setLabels(labelsOn);
        return;
      }
      const focus = step.focus && stage.has(step.focus) ? step.focus : null;
      stage.highlight(focus);
      stage.mark(step.marks || []);
      stage.zoomTo(step.zoom || (focus ? zoomRect(stage, focus) : 'all'));
      director.setPhase(step.phase);
      stage.setLabels(labelsOn || Boolean(step.labels));
    }

    // The activation band sits mid-screen on desktop, lower on mobile where
    // the sticky stage covers the top half.
    const narrow = window.matchMedia('(max-width: 900px)');
    let rebuilding = false;
    const onIntersect = (entries) => {
      if (rebuilding) return;
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        if (e.target === hero) activate(null);
        else if (e.target.isConnected) activate(e.target._step);
      }
    };
    const makeObserver = () => new IntersectionObserver(onIntersect, {
      rootMargin: narrow.matches ? '-72% 0px -18% 0px' : '-45% 0px -45% 0px',
    });
    let io = makeObserver();
    io.observe(hero);
    buildSteps();
    narrow.addEventListener('change', () => {
      io.disconnect();
      io = makeObserver();
      io.observe(hero);
      for (const el of $$('.step', rail)) io.observe(el);
    });

    /** Activate whatever is under the activation line right now. */
    function activateVisible() {
      const line = window.innerHeight * (narrow.matches ? 0.75 : 0.5);
      if (hero.getBoundingClientRect().bottom > line) {
        activate(null);
        return;
      }
      const els = $$('.step', rail);
      const hit = els.find((el) => {
        const r = el.getBoundingClientRect();
        return r.top <= line && r.bottom >= line;
      }) || els.filter((el) => el.getBoundingClientRect().top <= line).pop();
      activate(hit ? hit._step : null);
    }

    U.on(cfg.event, (id) => {
      rebuilding = true;
      cfg.setVariant(stage, id);
      director.setVariant(id);
      current = null;
      setTimeout(() => {
        buildSteps();
        rebuilding = false;
        activateVisible();
      }, 200);
    });

    return { stage, director };
  }

  /** Zoom moderately: keep enough context around the part. */
  function zoomRect(stage, id) {
    const [x, y, w, h] = stage.L.comps[id].box;
    const { w: VW, h: VH } = CM.stageView;
    const aspect = VW / VH;
    const vw = Math.min(Math.max(560, w * 2.2, h * 2.2 * aspect), VW);
    const vh = vw / aspect;
    // never pan far below the lowest part
    const bottom = Math.max(585, ...Object.values(stage.L.comps).map((c) => c.box[1] + c.box[3] + 14));
    return [
      U.clamp(x + w / 2 - vw / 2, -20, VW + 20 - vw),
      U.clamp(y + h / 2 - vh / 2, 0, Math.max(0, bottom - vh)),
      vw, vh,
    ];
  }

  CM.scrolly = { mount, variantSwitch, partCard, zoomRect };
})();
