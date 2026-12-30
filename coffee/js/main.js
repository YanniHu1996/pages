/* Entry point: initialise each view independently, then route between them by
   the URL hash. */
(() => {
  const CM = globalThis.CM;
  const U = CM.util;
  const { $, $$ } = U;

  const SITE = '从豆到杯';
  const views = $$('[data-view]');

  /** The view that owns the element a hash points to; the first by default. */
  function resolve(hash) {
    const target = hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
    const view = target && target.closest('[data-view]');
    return { view: view || views[0], target: view ? target : null };
  }

  function show(view) {
    const changed = view.hidden;
    for (const v of views) v.hidden = v !== view;
    for (const el of $$('[data-links]')) el.hidden = el.dataset.links !== view.dataset.view;
    for (const a of $$('[data-view-link]')) {
      if (a.dataset.viewLink === view.dataset.view) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    const tab = $(`[data-view-link="${view.dataset.view}"]`);
    if (tab) tab.scrollIntoView({ behavior: 'instant', block: 'nearest', inline: 'center' });
    document.title = `${view.dataset.title} · ${SITE}`;
    // charts drawn while hidden had no size to draw into
    if (changed) window.dispatchEvent(new Event('resize'));
    return changed;
  }

  function route() {
    const { view, target } = resolve(window.location.hash);
    const changed = show(view);
    // the browser could not scroll to a target that was still hidden
    if (!changed) return;
    if (target && target !== view) target.scrollIntoView({ behavior: 'instant' });
    else window.scrollTo({ top: 0, behavior: 'instant' });
  }

  show(resolve(window.location.hash).view);

  U.safe('dock', () => CM.dock.init());
  U.safe('home', () => CM.homeView?.init());
  U.safe('bean', () => CM.beanView?.init());
  U.safe('roast', () => CM.roastView?.init());
  U.safe('filter', () => CM.filterView?.init());
  U.safe('taste', () => CM.tasteView?.init());
  U.safe('grinder story', () => CM.grinderStory.init());
  U.safe('grinder why', () => CM.grinderWhy.init());
  U.safe('grinder types', () => CM.grinderTypes.init());
  U.safe('grinder lab', () => CM.grinderLab.init());
  U.safe('story', () => CM.story.init());
  U.safe('why', () => CM.why.init());
  U.safe('archs', () => CM.archs.init());
  U.safe('lab', () => CM.labUI.init());
  U.safe('milk', () => CM.milkLab.init());

  window.addEventListener('hashchange', route);
  // sections grew while they were filled in, so aim at the target again
  const first = resolve(window.location.hash);
  if (first.target) first.target.scrollIntoView({ behavior: 'instant' });

  // a click on the current view's tab goes back to its top
  for (const a of $$('[data-view-link]')) {
    a.addEventListener('click', () => {
      if (a.hasAttribute('aria-current')) window.scrollTo({ top: 0 });
    });
  }

  // sound toggle
  const btn = $('#sound-btn');
  if (btn) {
    btn.addEventListener('click', () => {
      const muted = !U.state.muted;
      CM.audio.setMuted(muted);
      btn.setAttribute('aria-pressed', String(!muted));
      btn.textContent = muted ? '🔇 声音' : '🔊 声音';
    });
  }

  // highlight the current section in the nav
  const links = $$('.nav .links a');
  const sections = links.map((a) => $(a.getAttribute('href'))).filter(Boolean);
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      for (const a of links) {
        const on = a.getAttribute('href') === `#${e.target.id}`;
        a.classList.toggle('on', on);
        // keep the current section in sight when the row scrolls sideways
        if (on) a.parentElement.scrollTo({ left: a.offsetLeft - a.parentElement.clientWidth / 2 + a.offsetWidth / 2 });
      }
    }
  }, { rootMargin: '-40% 0px -55% 0px' });
  for (const s of sections) io.observe(s);
})();
