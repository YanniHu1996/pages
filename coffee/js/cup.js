/* The cup in progress: one recipe shared by every page. Each lab reads what
   earlier stations decided and writes back its own part. The recipe is
   remembered in this browser only. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;

  const KEY = 'coffee-cup-v1';
  const GRIND_SLACK = 0.35; // how far the grind may sit from the method's usual size (log ratio)

  let recipe = load();
  let out = CM.chain.run(recipe);

  /** Saved recipe, or the default when there is none or it no longer fits. */
  function load() {
    try {
      const saved = JSON.parse(window.localStorage.getItem(KEY));
      if (!saved) return CM.chain.DEFAULTS;
      const merged = CM.chain.merge(CM.chain.DEFAULTS, saved);
      const { score } = CM.chain.run(merged).cup;
      return Number.isFinite(score) ? merged : CM.chain.DEFAULTS;
    } catch {
      return CM.chain.DEFAULTS; // private window, blocked storage or an old format
    }
  }

  function save() {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(recipe));
    } catch {
      // the page works without it; the cup just starts over next time
    }
  }

  function set(next, from) {
    recipe = next;
    out = CM.chain.run(recipe);
    save();
    U.emit('cup', { recipe, out, from });
    return out;
  }

  /** Change part of the recipe. `from` names who did it. */
  const update = (patch, from = '') => set(CM.chain.merge(recipe, patch), from);

  /** The recipe for another method, regrinding only when the grind is far off. */
  function forMethod(method, base = recipe) {
    const next = CM.chain.merge(base, { brew: { method } });
    const { d50 } = CM.grind.simulateGrind(base.grind).result;
    const off = Math.abs(Math.log(d50 / CM.chain.methodInfo(method).d50));
    return off > GRIND_SLACK ? CM.chain.withMethod(next, method) : next;
  }
  const setMethod = (method, from = '') => set(forMethod(method), from);

  /* ---------- short texts about each station ---------- */

  const time = (s) => (s >= 5400 ? `${(s / 3600).toFixed(0)} 小时` : s >= 100 ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : `${Math.round(s)} 秒`);

  /** { title, detail } for a station of the current cup. */
  function summary(station, o = out) {
    const r = o.recipe;
    if (station === 'bean') {
      const origin = CM.bean.ORIGINS.find((x) => x.id === r.bean.origin);
      return {
        title: origin ? origin.name : CM.bean.VARIETIES[o.bean.variety].name,
        detail: `${CM.bean.PROCESSES[o.bean.process].name} · ${o.bean.altitude} m`,
      };
    }
    if (station === 'roast') return { title: o.roast.level.name, detail: `烘后 ${r.roast.days} 天 · ${CM.roast.STAGES[o.fresh.stage].name}` };
    if (station === 'grind') return { title: CM.grinders.TYPES[r.grind.type].name, detail: `中位 ${o.grind.result.d50} μm` };
    if (station === 'water') return { title: '水', detail: `硬度 ${r.water.hardness} · 碱度 ${r.water.alkalinity}` };
    if (station === 'brew') {
      const { name } = CM.chain.methodInfo(o.brew.method);
      return { title: o.brew.milk ? `${name} + 奶` : name, detail: `${o.brew.temp}°C · ${time(o.brew.time)} · ${o.brew.beverage.toFixed(0)} g` };
    }
    return { title: `协调度 ${o.cup.score}`, detail: o.cup.notes.slice(0, 2).map((n) => CM.sensory.NOTES[n.id].name).join('、') || '—' };
  }

  // the cut-away machines start out as the ones this cup was made with
  Object.assign(U.state, {
    process: out.bean.process,
    grinder: recipe.grind.type,
    arch: recipe.brew.espresso.arch,
    method: recipe.brew.method === 'espresso' ? U.state.method : recipe.brew.method,
  });

  CM.cup = {
    get recipe() { return recipe; },
    get out() { return out; },
    set, update, forMethod, setMethod, summary, time,
    reset: () => set(CM.chain.DEFAULTS, 'reset'),
  };
})();
