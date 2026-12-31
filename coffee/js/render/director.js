/* Director: turns a named phase ("pump", "shot", "steam" …) into machine
   state over time. Shot phases replay a real model timeline. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const { clamp, lerp } = CM.util;

  const PHASE_NAMES = {
    idle: '待机保温',
    pump: '泵运转',
    opv: '过压阀泄流',
    heat: '加热升温',
    pid: 'PID 调节',
    siphon: '热虹吸循环',
    groupFlow: '注水',
    preinfuse: '预浸泡',
    shot: '萃取',
    stop: '停止泄压',
    steam: '蒸汽打奶',
    fill: '锅炉补水',
  };

  const STEAM_P = { dual: 1.3, hx: 1.2, single: 1.0, thermoblock: 0 };

  /** Machine state for a shot sample at time t (seconds). */
  function shotState(shot, analysis, t) {
    const s = CM.extraction.sampleAt(shot.samples, t);
    const prev = CM.extraction.sampleAt(shot.samples, Math.max(0, t - 0.2));
    const absorb = Math.max(0, (s.saturation - prev.saturation) / 0.2) * shot.params.dose;
    const inflow = s.pumping ? s.flow + absorb : 0;
    const pumpQ = s.preinfusion ? 4 * (1 - s.pressure / 15) : 6 * (1 - s.pressure / 15);
    const atCap = s.pumping && !s.preinfusion && s.pressure >= shot.params.pressure - 0.08;
    const opv = atCap ? clamp((pumpQ - inflow) / 2.5, 0, 1) : 0;
    return {
      pump: s.pumping ? 1 : 0,
      pressure: s.pressure,
      flow: s.flow,
      inflow,
      opv,
      brewTemp: s.temp,
      saturation: s.saturation,
      extracted: s.extracted,
      weight: s.weight,
      channel: shot.result.channel,
      crema: {
        color: analysis.crema.color,
        thickness: analysis.crema.thickness * clamp(s.weight / 8, 0.2, 1),
        tiger: analysis.crema.tiger,
      },
      sample: s,
    };
  }

  class Director {
    constructor(machine) {
      this.m = machine;
      this.phase = 'idle';
      this.t = 0;
      this.arch = machine.arch;
      this.prepare();
    }

    prepare() {
      this.shot = CM.extraction.simulateShot({ arch: this.arch });
      this.analysis = CM.flavor.analyze(this.shot);
      this.shotLen = this.shot.result.shotTime;
    }

    setVariant(id) {
      this.arch = id;
      this.prepare();
      this.setPhase(this.phase, true);
    }

    setPhase(phase, force = false) {
      if (phase === this.phase && !force) return;
      this.phase = phase;
      this.t = 0;
      this.m.snap({ weight: 0, saturation: 0, extracted: 0, flow: 0, inflow: 0, opv: 0, drain: 0, fill: 0, steam: 0 });
    }

    base(time) {
      const steamP = STEAM_P[this.arch] ?? 1.2;
      return {
        pump: 0, pressure: 0, flow: 0, inflow: 0, opv: 0, fill: 0, steam: 0, drain: 0,
        siphon: this.arch === 'hx' ? 0.35 : 0,
        brewTemp: 93 + Math.sin(time * 0.7) * 0.15,
        steamTemp: 124,
        steamPressure: steamP + Math.sin(time * 0.5) * 0.04,
        heat: { brew: 0.25 + 0.15 * Math.max(0, Math.sin(time * 1.3)), steam: 0.3 + 0.2 * Math.max(0, Math.sin(time * 0.9 + 1)) },
        saturation: 0, extracted: 0, weight: 0, pitcher: 0, portafilter: 1,
        milk: { level: 0.45, temp: 5, foam: 0, coarse: 0, swirl: 0 },
      };
    }

    tick(dt) {
      this.t += dt;
      const t = this.t;
      const st = this.base(t);
      const shotLoop = this.shotLen + 6;
      switch (this.phase) {
        case 'idle':
          break;
        case 'pump':
        case 'opv': {
          const tt = 10 + (t % 12);
          Object.assign(st, shotState(this.shot, this.analysis, tt));
          st.weight = 0;
          st.flow = 0;
          st.saturation = 1;
          st.portafilter = 1;
          if (this.phase === 'opv') st.opv = Math.max(st.opv, 0.85);
          break;
        }
        case 'heat': {
          const k = clamp((t % 14) / 9, 0, 1);
          const warm = 1 - Math.pow(1 - k, 2);
          st.brewTemp = lerp(22, 93, warm);
          st.steamTemp = lerp(22, 124, warm);
          st.steamPressure = lerp(0, STEAM_P[this.arch] ?? 1.2, clamp((warm - 0.75) / 0.25, 0, 1));
          st.heat = { brew: k < 1 ? 1 : 0.3, steam: k < 1 ? 1 : 0.3 };
          break;
        }
        case 'pid': {
          const duty = 0.35;
          const on = (t % 1.2) / 1.2 < duty;
          st.heat = { brew: on ? 0.95 : 0.05, steam: (t % 2) < 0.6 ? 0.9 : 0.05 };
          st.brewTemp = 93 + Math.sin(t * 2.2) * 0.25;
          break;
        }
        case 'siphon':
          st.siphon = 1;
          break;
        case 'groupFlow':
        case 'preinfuse': {
          const span = this.phase === 'preinfuse' ? this.shot.params.preinfusion + 4 : 9;
          const speed = this.phase === 'preinfuse' ? 0.55 : 1;
          const tt = (t * speed) % (span + 1.5);
          Object.assign(st, shotState(this.shot, this.analysis, Math.min(tt, span)));
          if (tt > span) Object.assign(st, { pump: 0, flow: 0, inflow: 0, opv: 0, pressure: 0 });
          break;
        }
        case 'shot': {
          const tt = t % shotLoop;
          Object.assign(st, shotState(this.shot, this.analysis, Math.min(tt, this.shotLen + 2.5)));
          if (tt > this.shotLen && tt < this.shotLen + 1.2) st.drain = 1;
          if (tt > shotLoop - 0.8) st.weight = 0;
          break;
        }
        case 'stop': {
          const tt = t % 7;
          const at = this.shotLen - 2.5 + Math.min(tt, 5);
          Object.assign(st, shotState(this.shot, this.analysis, at));
          if (at > this.shotLen && at < this.shotLen + 1.3) st.drain = 1;
          break;
        }
        case 'steam': {
          const tt = t % 14;
          const on = tt > 1 && tt < 12;
          const k = clamp((tt - 1) / 11, 0, 1);
          st.pitcher = 1;
          st.steam = on ? 1 : 0;
          if (this.arch === 'single') st.brewTemp = 125; // its only boiler is now in steam mode
          st.steamPressure = Math.max(0, (STEAM_P[this.arch] ?? 1.2) - (on ? 0.15 : 0));
          st.heat = { ...st.heat, steam: on ? 1 : 0.3, brew: this.arch === 'single' || this.arch === 'thermoblock' ? (on ? 1 : 0.3) : st.heat.brew };
          st.milk = { level: 0.45 + 0.12 * Math.min(1, k * 2.5), temp: lerp(5, 62, k), foam: clamp(k * 2.2, 0, 0.7), coarse: 0.1, swirl: on ? 1 : 0 };
          break;
        }
        case 'fill': {
          const on = (t % 6) < 3.5;
          st.pump = on ? 1 : 0;
          st.fill = on ? 1 : 0;
          break;
        }
        default:
          break;
      }
      this.m.setState(st);
      this.last = st;
      return st;
    }
  }

  CM.Director = Director;
  CM.director = { PHASE_NAMES, shotState };
})();
