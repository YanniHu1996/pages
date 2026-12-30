/* Bean director: plays each processing step as a short take that runs from
   one state of the fruit to the next, holds, and starts over. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const { clamp, lerp, smooth } = CM.util;

  const HOLD = 5; // s to look at the result before the take repeats

  const FRUIT = Object.freeze({
    skin: 1, mucilage: 1, parchment: 1, silver: 1, apart: 0, dry: 0, sticky: 0, ferment: 0, migrate: 0, ripe: 1, face: 0, moisture: 60, tint: 0, days: 0,
  });
  const PULPED = { ...FRUIT, skin: 0, apart: 1, moisture: 55, days: 0.5 };
  const days = (id) => CM.bean.PROCESSES[id].days.reduce((a, b) => a + b, 0) / 2;

  const take = (scene, flow, seconds, from, to, opts = {}) => ({ scene, flow, seconds, from, to, opts });

  /* Shared openings: the fruit ripens, then we look inside. */
  const START = {
    idle: take('pick', 0, 1, FRUIT, FRUIT),
    ripen: take('pick', 0, 5, { ...FRUIT, ripe: 0 }, FRUIT),
    inside: take('pick', 0, 1, FRUIT, FRUIT),
    pulp: take('pulp', 1, 3.5, FRUIT, PULPED),
  };

  const washedClean = { ...PULPED, mucilage: 0, moisture: 54, days: 2 };
  const washedDry = { ...washedClean, moisture: 11, days: days('washed'), tint: -0.1 };
  const naked = (s, tint) => ({ ...s, skin: 0, mucilage: 0, parchment: 0, silver: 0.35, apart: 1, sticky: 0, migrate: 0, tint });
  const honeyDry = { ...PULPED, mucilage: 0.75, sticky: 1, moisture: 11, days: days('honey'), tint: 0.35, migrate: 1 };
  const naturalDry = { ...FRUIT, dry: 1, sticky: 1, moisture: 11, days: days('natural'), tint: 0.6, migrate: 0 };
  const wetClean = { ...PULPED, mucilage: 0, moisture: 52, days: 1.2 };
  const wetHalf = { ...wetClean, moisture: 35, days: 3 };
  const wetNaked = { ...naked(wetHalf, -1), days: 3.2 };

  const TAKES = Object.freeze({
    washed: {
      ...START,
      ferment: take('tank', 2, 6, { ...PULPED, ferment: 0.4 }, { ...PULPED, ferment: 1, mucilage: 0.35, days: 1.5 }),
      wash: take('wash', 3, 4, { ...PULPED, mucilage: 0.35, ferment: 0.5, days: 1.5 }, washedClean),
      dry: take('bed', 4, 7, washedClean, washedDry, { kind: 'parchment' }),
      hull: take('hull', 5, 3.5, washedDry, naked(washedDry, -0.1), { kind: 'parchment', out: 'green' }),
      done: take('bag', 6, 2, naked(washedDry, -0.1), { ...naked(washedDry, -0.1), face: 1 }, { out: 'green' }),
    },
    honey: {
      ...START,
      dry: take('bed', 2, 7, PULPED, { ...honeyDry, migrate: 0 }, { kind: 'honey' }),
      inside2: take('bed', 2, 3, { ...honeyDry, migrate: 0 }, honeyDry, { kind: 'honey' }),
      hull: take('hull', 3, 3.5, { ...honeyDry, migrate: 0 }, naked(honeyDry, 0.35), { kind: 'honey', out: 'green' }),
      done: take('bag', 4, 2, naked(honeyDry, 0.35), { ...naked(honeyDry, 0.35), face: 1 }, { out: 'green' }),
    },
    natural: {
      ...START,
      dry: take('bed', 1, 8, FRUIT, naturalDry, { kind: 'cherry' }),
      inside2: take('bed', 1, 3, naturalDry, { ...naturalDry, migrate: 1 }, { kind: 'cherry' }),
      hull: take('hull', 2, 4, naturalDry, naked(naturalDry, 0.6), { kind: 'cherry', out: 'green' }),
      done: take('bag', 3, 2, naked(naturalDry, 0.6), { ...naked(naturalDry, 0.6), face: 1 }, { out: 'green' }),
    },
    wethulled: {
      ...START,
      ferment: take('tank', 2, 5, { ...PULPED, ferment: 0.6 }, wetClean),
      half: take('bed', 3, 5, wetClean, wetHalf, { kind: 'parchment' }),
      hull: take('hull', 4, 3.5, wetHalf, wetNaked, { kind: 'parchment', out: 'wetgreen' }),
      dry: take('bed', 5, 6, wetNaked, { ...wetNaked, moisture: 12, days: days('wethulled') }, { kind: 'wetgreen' }),
      done: take('bag', 6, 2, { ...wetNaked, moisture: 12, days: days('wethulled') }, { ...wetNaked, moisture: 12, days: days('wethulled'), face: 1 }, { out: 'wetgreen' }),
    },
  });

  class BeanDirector {
    constructor(stage) {
      this.stage = stage;
      this.process = stage.process;
      this.phase = 'idle';
      this.t = 0;
      this.lap = -1;
    }

    setVariant(process) {
      this.process = process;
      this.restart();
    }

    setPhase(phase) {
      if (phase === this.phase) return;
      this.phase = phase;
      this.restart();
    }

    restart() {
      this.t = 0;
      this.lap = -1;
    }

    tick(dt) {
      const take_ = TAKES[this.process][this.phase] || TAKES[this.process].idle;
      this.t += dt;
      const lap = Math.floor(this.t / (take_.seconds + HOLD));
      const f = smooth(clamp((this.t % (take_.seconds + HOLD)) / take_.seconds, 0, 1));
      if (lap !== this.lap) {
        // start the take from its first frame, not from where the last one ended
        this.lap = lap;
        this.stage.snap(take_.from);
        this.stage.setScene(take_.scene, take_.opts);
        this.stage.setFlow(take_.flow);
      }
      const state = Object.fromEntries(Object.keys(take_.from).map((k) => [k, lerp(take_.from[k], take_.to[k], f)]));
      this.stage.setState(state);
      return { ...state, flow: take_.flow };
    }
  }

  CM.BeanDirector = BeanDirector;
  CM.beanDirector = { TAKES };
})();
