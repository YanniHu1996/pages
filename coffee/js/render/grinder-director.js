/* Grinder director: turns a named phase into grinder state over time. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const { clamp, lerp } = CM.util;

  const PHASE_NAMES = {
    idle: '待机',
    run: '研磨中',
    slow: '慢放',
    adjust: '调节间隙',
    dose: '定量出粉',
    static: '停机 · 残粉',
  };
  const RUNNING = Object.freeze(['run', 'slow', 'adjust', 'dose']);
  const GAP_STEPS = Object.freeze([150, 250, 400, 600, 850]);
  const GAP_HOLD = 2.4; // s per step
  const DOSE_TIME = 9;
  const DOSE_LOOP = 13;
  const BLADE_LOOP = 15;
  const BLADE_SECONDS = Object.freeze([4, 7, 11, 16, 23, 32]); // looks into the bowl

  class GrinderDirector {
    constructor(grinder) {
      this.g = grinder;
      this.phase = 'idle';
      this.t = 0;
      this.setVariant(grinder.type);
    }

    setVariant(type) {
      this.type = type;
      this.t = 0;
      this.setGrind({ type });
    }

    setGrind(params) {
      this.sim = CM.grind.simulateGrind(params);
      this.g.setGrind(this.sim);
    }

    setPhase(phase) {
      if (phase === this.phase) return;
      this.phase = phase;
      this.t = 0;
      this.setGrind({ type: this.type }); // undo what the last phase dialled in
      this.g.snap({ cup: 0, cling: 0, crush: 0 });
      if (RUNNING.includes(phase)) this.g.warm();
    }

    tick(dt) {
      this.t += dt;
      const st = this.type === 'blade' ? this.bladeState() : this.burrState();
      this.g.setState(st);
      return { ...st, sim: this.sim };
    }

    burrState() {
      const { t } = this;
      const base = { run: 1, feed: 1, gap: this.sim.params.gap, beans: 0.86, cup: 0.35, cling: 0, crush: 0 };
      switch (this.phase) {
        case 'idle':
          return { ...base, run: 0, feed: 0, cup: 0 };
        case 'slow':
          return { ...base, run: 0.32 };
        case 'adjust': {
          // walk up and down the steps so both directions are seen
          const n = GAP_STEPS.length;
          const k = Math.floor(t / GAP_HOLD) % (2 * n - 2);
          const gap = GAP_STEPS[k < n ? k : 2 * n - 2 - k];
          if (gap !== this.sim.params.gap) this.setGrind({ type: this.type, gap });
          return { ...base, gap };
        }
        case 'dose': {
          const f = clamp((t % DOSE_LOOP) / DOSE_TIME, 0, 1);
          const on = f < 1;
          return { ...base, run: on ? 1 : 0, feed: on ? 1 : 0, cup: f * 0.9, beans: lerp(0.92, 0.62, f) };
        }
        case 'static':
          return { ...base, run: 0, feed: 0, cup: 0.85, cling: 1 };
        default:
          return base;
      }
    }

    bladeState() {
      const base = { run: 0, feed: 0, beans: 0, cup: 0, cling: 0, gap: 250, crush: 0 };
      if (this.phase === 'idle') return base;
      if (this.phase === 'static') return { ...base, crush: 1 };
      const f = clamp((this.t % BLADE_LOOP) / (BLADE_LOOP - 3), 0, 1);
      const seconds = BLADE_SECONDS[Math.min(BLADE_SECONDS.length - 1, Math.floor(f * BLADE_SECONDS.length))];
      if (seconds !== this.sim.params.seconds) this.setGrind({ type: this.type, seconds });
      return { ...base, run: f < 1 ? 1 : 0, crush: f };
    }
  }

  CM.GrinderDirector = GrinderDirector;
  /** What the status line should call the current moment. */
  function phaseName(phase, running) {
    return PHASE_NAMES[running || phase === 'static' ? phase : 'idle'];
  }

  CM.grinderDirector = { phaseName };
})();
