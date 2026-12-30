/* Roast director: turns a moment of a simulated roast into the state of the
   machine, and loops the stretch of the roast that a story step talks about. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const { clamp, lerp } = CM.util;

  const LOAD_TIME = 1.1; // s on screen to pour the beans in
  const DROP_TIME = 1.4; // s to empty the drum
  const HOLD = 1.2; // s to rest at the end of a loop

  /* The hot-air machine passes heat faster, so its roast is shorter. */
  const PLANS = Object.freeze({
    drum: { usual: {}, dark: { ease: 8, development: 205 } },
    air: { usual: { charge: 205, heat: 92, ease: 30, airflow: 100, load: 45, development: 95 }, dark: { charge: 205, heat: 92, ease: 16, airflow: 100, load: 45, development: 180 } },
  });

  const bump = (x, width) => Math.exp(-((x / width) ** 2));

  /** Machine state for second `t` of a roast (beans already in the drum). */
  function stateAt(sim, t) {
    const { events: e, result: r } = sim;
    const s = CM.roast.sampleAt(sim, clamp(t, 0, r.time));
    const later = CM.roast.sampleAt(sim, clamp(t + 6, 0, r.time));
    const dried = Math.max(0, s.moisture - later.moisture) / 6;
    return {
      power: s.power,
      air: sim.params.airflow,
      spin: 1,
      warm: 1,
      bean: s.bean,
      probe: s.probe,
      degree: s.degree,
      moisture: s.moisture,
      expansion: s.expansion,
      drying: clamp(dried * 26, 0, 1),
      heat: clamp((s.drum - s.bean - 24) / 150, 0, 1),
      crack: e.crack ? bump(t - e.crack.t - 28, 26) * (t < e.crack.t - 6 ? 0 : 1) : 0,
      crack2: e.crack2 ? clamp((t - e.crack2.t + 4) / 20, 0, 1) * 0.8 : 0,
      chaff: t > 30 ? 0.12 + 0.88 * clamp((s.bean - 145) / 50, 0, 1) : 0,
      charge: 1,
      drop: 0,
      cooling: 0,
    };
  }

  /** Before the beans go in: machine hot, hopper full. */
  function waiting(sim) {
    return {
      ...stateAt(sim, 0), bean: 22, probe: sim.params.charge, degree: 0, moisture: 11, expansion: 1,
      heat: 0, drying: 0, crack: 0, crack2: 0, chaff: 0, charge: 0,
    };
  }

  /** `f` 0 … 1 of emptying the drum; power is off, the tray fan runs. */
  function dropping(sim, f) {
    const { time } = sim.result;
    return { ...stateAt(sim, time), power: 0, crack: 0, crack2: 0, chaff: 0, heat: 0, drying: 0, drop: f, cooling: 1, probe: lerp(sim.events.drop.temp, 60, f) };
  }

  /* What each story phase loops over: [from, to] in roast seconds and how many
     seconds it takes on screen. */
  const PHASES = {
    idle: { name: '预热待机' },
    charge: { name: '入豆', span: (e) => [0, e.turning.t + 45], show: 8, load: true },
    mix: { name: '烘焙中', span: (e) => [e.yellow.t - 60, e.crack.t - 20], show: 12 },
    dry: { name: '脱水', span: (e) => [70, e.yellow.t - 10], show: 9 },
    yellow: { name: '转黄', span: (e) => [e.yellow.t - 45, e.yellow.t + 60], show: 8 },
    maillard: { name: '美拉德反应', span: (e) => [e.yellow.t + 20, e.crack.t - 8], show: 9 },
    crack: { name: '一爆', span: (e) => [e.crack.t - 14, e.crack.t + 62], show: 9 },
    develop: { name: '发展', span: (e, r) => [e.crack.t + 30, r.time], show: 8 },
    second: { name: '二爆', dark: true, span: (e, r) => [(e.crack2 || e.drop).t - 40, r.time], show: 9 },
    cool: { name: '下豆冷却', span: (e, r) => [r.time - 20, r.time], show: 1.6, drop: true, rest: 4 },
    full: { name: '从头到尾', span: (e, r) => [0, r.time], show: 22, load: true, drop: true, rest: 2.5 },
  };

  class RoastDirector {
    constructor(roaster) {
      this.g = roaster;
      this.phase = 'idle';
      this.setVariant(roaster.kind);
    }

    setVariant(kind) {
      const { usual, dark } = PLANS[kind];
      this.kind = kind;
      this.sims = { usual: CM.roast.simulateRoast(usual), dark: CM.roast.simulateRoast(dark) };
      this.t = 0;
      this.lastBeat = null;
    }

    setPhase(phase) {
      if (phase === this.phase) return;
      this.phase = phase;
      this.t = 0;
      this.lastBeat = null;
    }

    /** Where the current loop is: which part, and the machine state for it. */
    frame() {
      const p = PHASES[this.phase];
      const sim = p.dark ? this.sims.dark : this.sims.usual;
      if (!p.span) return { sim, beat: 'wait', moment: 0, state: waiting(sim) };
      const [from, to] = p.span(sim.events, sim.result);
      const load = p.load ? LOAD_TIME + 0.6 : 0;
      const drop = p.drop ? DROP_TIME + (p.rest || 0) : HOLD;
      const t = this.t % (load + p.show + drop);
      if (t < load) {
        const charge = clamp((t - 0.5) / LOAD_TIME, 0, 1);
        return { sim, beat: 'load', moment: 0, state: { ...waiting(sim), charge } };
      }
      const f = (t - load) / p.show;
      if (f < 1 || !p.drop) {
        const moment = lerp(from, to, Math.min(1, f));
        return { sim, beat: 'roast', moment, state: stateAt(sim, moment) };
      }
      const g = clamp((t - load - p.show) / DROP_TIME, 0, 1);
      return { sim, beat: 'drop', moment: sim.result.time, state: dropping(sim, g) };
    }

    tick(dt) {
      this.t += dt;
      const { sim, beat, moment, state } = this.frame();
      // a loop that starts over jumps back; everything else eases
      const restarted = this.lastBeat === null || (beat === 'load' && this.lastBeat === 'drop')
        || (beat === 'roast' && (this.lastBeat === 'drop' || (this.lastBeat === 'roast' && moment < this.lastMoment - 1)));
      if (restarted) {
        this.g.snap(state);
        this.g.settle();
      } else {
        this.g.setState(state);
      }
      this.g.setMoment(sim, moment);
      this.lastBeat = beat;
      this.lastMoment = moment;
      return { ...state, beat, moment, sim };
    }
  }

  CM.RoastDirector = RoastDirector;
  CM.roastDirector = { PHASES, PLANS, stateAt, waiting, dropping, LOAD_TIME, DROP_TIME };
})();
