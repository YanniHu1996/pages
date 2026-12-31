/* Brew director: plays windows of a simulated brew, one per story phase, and
   turns a moment of any brew into the state the stage draws. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const { clamp } = CM.util;

  const PHASE_NAMES = {
    idle: '冲煮全程', paper: '放滤纸', bed: '装粉', bloom: '闷蒸', pour: '注水', flow: '水往下渗', channel: '注水偏了', drain: '滴滤结束',
    fill: '倒水', steep: '浸泡', level: '浓度追平', press: '下压', all: '冲煮全程',
  };

  const { RETAIN } = CM.filter;

  /* The story shows the jar in a fridge, so it brews colder and longer than the default. */
  const STORY = Object.freeze({ coldbrew: { temp: 5, steep: 18 * 3600 } });

  /** Highest free water level reached up to time t. */
  function highWater(sim, t) {
    let high = 0;
    for (const s of sim.samples) {
      if (s.t > t) break;
      high = Math.max(high, s.pool);
    }
    return high;
  }

  /**
   * Stage state at time t of a brew.
   * @param {object} sim from CM.filter.simulateBrew
   * @param {number} press immersion only: how far the plunger is down, 0 … 1
   */
  function stateAt(sim, t, press = 0) {
    const { params: p, plan, result: r } = sim;
    const s = CM.filter.sampleAt(sim, t);
    const last = sim.samples[sim.samples.length - 1];
    const base = {
      time: t, conc: s.conc, done: last.drawn > 0 ? s.drawn / last.drawn : 0,
      press, channel: 0, clog: 0, grounds: 1, paper: 1, flow: s.flow,
    };
    if (p.method === 'pourover') {
      const pouring = plan.some((q) => t >= q.start && t < q.start + q.amount / p.pourRate);
      const wet = clamp(s.wet / (RETAIN * p.dose), 0, 1);
      const freshGas = 0.35 + 0.65 * clamp(p.gas / 0.7, 0, 1);
      return {
        ...base, span: r.time, pour: pouring ? 1 : 0, pool: s.pool, soaked: wet, out: s.out, strength: s.tds, poured: s.poured,
        gas: wet * freshGas * Math.exp(-t / 22), high: highWater(sim, t), crust: 0,
      };
    }
    const slow = p.steep / 270; // the same picture, stretched to the length of the steep
    const total = p.dose * p.ratio;
    // pressing empties the AeroPress; the other two keep their coffee in the pot
    const drained = p.method === 'aeropress' ? press : 0;
    const lifted = p.method === 'coldbrew' ? (total - r.beverage) * press : 0;
    return {
      ...base, span: p.steep, pour: 0, pool: total * (1 - drained) - lifted, poured: total,
      soaked: 1 - Math.exp(-t / (7 * slow)), out: r.beverage * drained, strength: r.tds, flow: press > 0.01 && press < 0.99 && p.method === 'aeropress' ? 5 : 0,
      gas: 0, high: 0, crust: Math.exp(-t / (42 * slow)),
    };
  }

  /* Windows of the story phases: brew seconds [from, to], playback speed and a pause. */
  const wholeBrew = (sim) => ({ from: 0, to: sim.result.time, speed: sim.result.time / 17, hold: 2.5 });
  const POUR_WINDOWS = {
    bloom: (sim) => ({ from: 0, to: sim.params.bloomTime, speed: 3, hold: 0.6 }),
    pour: (sim) => ({ from: sim.plan[1].start - 2, to: sim.plan[sim.plan.length - 1].start - 2, speed: 3.2, hold: 0.4 }),
    flow: (sim) => ({ from: sim.plan[1].start, to: sim.result.time, speed: sim.result.time / 15, hold: 1.2 }),
    channel: (sim) => ({ from: sim.plan[1].start, to: sim.plan[1].start + 40, speed: 3, hold: 0.4 }),
    drain: (sim) => ({ from: sim.plan[sim.plan.length - 1].start + 4, to: sim.result.time, speed: 9, hold: 3 }),
  };

  class BrewDirector {
    constructor(stage) {
      this.m = stage;
      this.phase = 'idle';
      this.setVariant(stage.method);
    }

    setVariant(method) {
      this.method = method;
      const conical = CM.grind.simulateGrind({ type: 'conical', gap: CM.grind.gapForD50(CM.filter.METHODS[method].d50, {}) }).psd;
      this.sim = CM.filter.simulateBrew({ method, psd: conical, ...STORY[method] });
      // the same coffee chopped by a blade: more dust, slower water
      this.dusty = method === 'pourover'
        ? CM.filter.simulateBrew({ method, psd: CM.grind.simulateGrind({ type: 'blade', seconds: 14 }).psd }) : null;
      this.playing = this.sim;
      this.t = 0;
      this.lap = -1;
      this.m.setBrew(this.sim);
    }

    setPhase(phase) {
      if (phase === this.phase) return;
      this.phase = phase;
      this.t = 0;
      this.lap = -1;
    }

    /** Swap in the brew to play; the stage redraws its grains only when it changes. */
    play(sim) {
      if (this.playing === sim) return;
      this.playing = sim;
      this.m.setBrew(sim);
    }

    tick(dt) {
      this.t += dt;
      const st = this.method === 'pourover' ? this.pourState() : this.steepState();
      this.m.setState(st);
      return { ...st, sim: this.playing };
    }

    /** Position in a repeating window; jumps are not eased. */
    at({ from, to, speed, hold }) {
      const length = (to - from) / speed + hold;
      const lap = Math.floor(this.t / length);
      const time = Math.min(to, from + (this.t % length) * speed);
      const jumped = lap !== this.lap;
      this.lap = lap;
      return { time, jumped, lap };
    }

    show(state, jumped) {
      if (jumped) this.m.snap(state);
      return state;
    }

    pourState() {
      const { phase } = this;
      if (phase === 'paper' || phase === 'bed') {
        this.play(this.sim);
        const dry = { ...stateAt(this.sim, 0), pool: 0, soaked: 0, gas: 0, high: 0, pour: 0, poured: 0 };
        return phase === 'bed' ? dry : { ...dry, grounds: 0, paper: clamp((this.t % 5) / 1.2, 0, 1) };
      }
      const windowOf = POUR_WINDOWS[phase] || wholeBrew;
      if (phase === 'flow') {
        // first an even grind, then a dusty one that seals the paper
        const a = windowOf(this.sim);
        const b = { ...windowOf(this.dusty), speed: a.speed };
        const lenA = (a.to - a.from) / a.speed + a.hold;
        const lenB = (b.to - b.from) / b.speed + b.hold;
        const u = this.t % (lenA + lenB);
        const dusty = u >= lenA;
        this.play(dusty ? this.dusty : this.sim);
        const w = dusty ? b : a;
        const time = Math.min(w.to, w.from + (dusty ? u - lenA : u) * w.speed);
        const key = `${Math.floor(this.t / (lenA + lenB))}${dusty}`;
        const jumped = key !== this.lap;
        this.lap = key;
        return this.show({ ...stateAt(this.playing, time), clog: dusty ? clamp((time - w.from) / 60, 0, 1) : 0 }, jumped);
      }
      this.play(this.sim);
      const { time, jumped } = this.at(windowOf(this.sim));
      const st = stateAt(this.sim, time);
      return this.show(phase === 'channel' ? { ...st, channel: 1 } : st, jumped);
    }

    steepState() {
      const { steep } = this.sim.params;
      const { phase } = this;
      if (phase === 'bed') return { ...stateAt(this.sim, 0), pool: 0, soaked: 0, crust: 0 };
      if (phase === 'fill') {
        const { time, jumped } = this.at({ from: 0, to: steep * 0.12, speed: (steep * 0.12) / 6, hold: 0.8 });
        const st = stateAt(this.sim, time);
        const fill = clamp((this.t % 6.8) / 2.2, 0, 1);
        return this.show({ ...st, pool: st.pool * fill, soaked: st.soaked * fill }, jumped);
      }
      if (phase === 'press') {
        const u = this.t % 8;
        const press = clamp((u - 1) / 3, 0, 1);
        return this.show(stateAt(this.sim, steep, press), u < 0.1);
      }
      if (phase === 'steep' || phase === 'level') {
        const { time, jumped } = this.at({ from: 0, to: steep, speed: steep / 13, hold: 2 });
        return this.show(stateAt(this.sim, time), jumped);
      }
      // the whole brew: steep, press, rest
      const u = this.t % 17;
      const time = Math.min(steep, (u / 10) * steep);
      return this.show(stateAt(this.sim, time, clamp((u - 10.5) / 2.5, 0, 1)), u < 0.1);
    }
  }

  CM.BrewDirector = BrewDirector;
  /** What the status line calls the current moment. */
  const phaseName = (phase, method) => (phase === 'press' && method === 'coldbrew' ? '提出滤芯' : PHASE_NAMES[phase] || '冲煮');

  CM.brewDirector = { phaseName, stateAt };
})();
