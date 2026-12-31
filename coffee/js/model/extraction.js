/* Espresso shot model.

   A small, deterministic lumped-parameter simulation. It is tuned so that
   trends are right and numbers land in realistic ranges; it is not a
   laboratory model.

   - Hydraulics: the vibratory pump curve Q = Qmax·(1 − p/pMax) meets the puck
     line Q = C·p; the over-pressure valve (OPV) caps the result. C grows with
     particle size (to the power 2.6: Darcy's square, plus fines that clog),
     falls with dose and with water viscosity μ(T).
   - Puck: a dry puck lets water rush in; it must soak up about its own weight
     of water before much drips out; as solubles leave, resistance falls.
   - Extraction: solubles dissolve into the puck water at a rate k·(Emax − E),
     faster when hotter, finer and darker; flowing water carries the dissolved
     solids out, so the first drops are the most concentrated.
   - Channelling: fine grind, high pressure, no pre-infusion and an odd dose
     raise the risk; a channel lets water bypass the bed. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});

  const DEFAULTS = Object.freeze({
    roast: 0.5,
    dose: 18,
    grind: 280,
    temp: 93,
    pressure: 9,
    preinfusion: 5,
    time: 28,
    stopYield: 0, // > 0: stop the pump at this beverage weight (g), like a scale
    arch: 'dual',
  });

  const LIMITS = Object.freeze({
    roast: [0, 1],
    dose: [14, 22],
    grind: [150, 500],
    temp: [85, 100],
    pressure: [3, 12],
    preinfusion: [0, 10],
    time: [15, 45],
    stopYield: [0, 80],
  });

  const PUMP = Object.freeze({ qMax: 6, pMax: 15 }); // ml/s at 0 bar, bar at zero flow
  const PRE = Object.freeze({ qMax: 4, pCap: 2.5 }); // reduced pump power during pre-infusion
  const HEADSPACE_ML = 6;
  const TAU_P = 0.7; // s, how fast pressure follows its equilibrium
  const TAU_RELEASE = 0.25; // s, 3-way valve dumps pressure when the pump stops
  const AFTER_STOP = 2.5; // s of dripping simulated after the pump stops
  const MAX_SHOT = 60; // s, safety cap when stopping by weight
  const DRIP_LEAD = 0.3; // s of current flow expected to drip after the stop
  const DT = 0.02;
  const SAMPLE_EVERY = 0.1;

  const REF = Object.freeze({ grind: 280, dose: 18, temp: 93 });
  const C0 = 0.13; // ml/s/bar, wet puck conductance at REF
  const K0 = 0.2; // 1/s, dissolution rate at REF
  const SAT_CONC = 0.42; // g solids per g liquid where dissolution stalls

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  /** Water viscosity in Pa·s (Vogel equation). */
  function viscosity(tempC) {
    return 2.414e-5 * Math.pow(10, 247.8 / (tempC + 273.15 - 140));
  }

  function normalize(params) {
    const p = { ...DEFAULTS, ...params };
    for (const [key, [lo, hi]] of Object.entries(LIMITS)) {
      const v = Number(p[key]);
      p[key] = Number.isFinite(v) ? clamp(v, lo, hi) : DEFAULTS[key];
    }
    return p;
  }

  /** Soluble mass fraction available, by roast (0 light … 1 dark). */
  function maxSolubles(roast) {
    return 0.255 + 0.045 * roast;
  }

  /** Coarse particles keep part of their solubles out of reach of the water
   *  in a 30-second shot: the diffusion path to the particle core is long. */
  function accessibleFraction(grind) {
    return clamp(1 - 0.4 * (grind - REF.grind) / 220, 0.68, 1.04);
  }

  /** Channelling severity 0..1 from the recipe. Deterministic. */
  function channelRisk(p) {
    const fine = clamp((240 - p.grind) / 90, 0, 1);
    const press = clamp((p.pressure - 9.5) / 2.5, 0, 1);
    const noPre = clamp((2 - p.preinfusion) / 2, 0, 1);
    const lowDose = clamp((16 - p.dose) / 2, 0, 1); // too much headspace, puck shifts
    const overDose = clamp((p.dose - 20.5) / 1.5, 0, 1); // puck touches the shower screen
    const preBonus = clamp(p.preinfusion / 8, 0, 1);
    const risk = 0.05 + 0.4 * fine + 0.45 * press + 0.2 * noPre + 0.3 * lowDose + 0.25 * overDose
      + 0.25 * fine * press - 0.12 * preBonus;
    return clamp(risk, 0, 1);
  }

  /** Map risk to how much of the bed is bypassed (0 below a threshold). */
  function channelSeverity(risk) {
    return clamp((risk - 0.22) / 0.6, 0, 1);
  }

  function wetConductance(p, tempC) {
    const sizeTerm = Math.pow(p.grind / REF.grind, 2.6);
    const doseTerm = REF.dose / p.dose;
    const viscTerm = viscosity(REF.temp) / viscosity(tempC);
    const roastTerm = 1.08 - 0.16 * p.roast; // darker beans shatter into more fines
    return C0 * sizeTerm * doseTerm * viscTerm * roastTerm;
  }

  function dissolutionRate(p, tempC) {
    const surface = Math.pow(REF.grind / p.grind, 1.4);
    const heat = Math.exp(0.05 * (tempC - REF.temp));
    const roastTerm = 0.85 + 0.3 * p.roast;
    return K0 * surface * heat * roastTerm;
  }

  function pumpEquilibrium(conductance, qMax, cap) {
    const pStar = qMax / (conductance + qMax / PUMP.pMax);
    return Math.min(cap, pStar);
  }

  /**
   * Simulate one shot.
   * @param {object} params recipe; see DEFAULTS and LIMITS
   * @returns {{params, samples, result}}
   */
  function simulateShot(params) {
    const p = normalize(params);
    const brewTemp = CM.architectures
      ? (t) => CM.architectures.brewTemp(p.arch, p.temp, t)
      : () => p.temp;

    const doseSolubles = maxSolubles(p.roast) * accessibleFraction(p.grind) * p.dose;
    const risk = channelRisk(p);
    const channel = channelSeverity(risk);
    const absorbCap = 1.0 * p.dose;

    const state = {
      head: 0, // ml in headspace
      pressure: 0,
      puckWater: 0,
      dissolved: 0,
      waterOut: 0,
      solidsOut: 0,
    };
    const samples = [];
    const byYield = p.stopYield > 0;
    const pumpCap = byYield ? MAX_SHOT : p.time;
    let stopAt = byYield ? null : p.time;
    let nextSample = 0;
    let firstDrop = null;
    let peakP = 0;
    let tempSum = 0;
    let tempN = 0;
    let tempMin = Infinity;
    let tempMax = -Infinity;
    let flow = 0;

    for (let t = 0; ; t += DT) {
      if (stopAt !== null && t > stopAt + AFTER_STOP + 1e-9) break;
      const pumping = stopAt === null ? t < pumpCap : t < stopAt;
      const pre = pumping && t < p.preinfusion;
      const temp = brewTemp(t);
      if (pumping) {
        tempSum += temp;
        tempN += 1;
        tempMin = Math.min(tempMin, temp);
        tempMax = Math.max(tempMax, temp);
      }

      const sat = clamp(state.puckWater / absorbCap, 0, 1);
      const extracted = (state.dissolved + state.solidsOut) / doseSolubles;
      const dryBoost = 1 + 5 * Math.pow(1 - sat, 2);
      const erosion = 1 + 0.75 * extracted;
      const conductance = wetConductance(p, temp) * dryBoost * erosion * (1 + 1.2 * channel);

      let qPuck = 0;
      if (pumping) {
        const qMax = pre ? PRE.qMax : PUMP.qMax;
        const cap = pre ? PRE.pCap : p.pressure;
        if (state.head < HEADSPACE_ML) {
          state.head += qMax * DT;
          state.pressure += (0.3 - state.pressure) * (DT / TAU_P);
        } else {
          const pEq = pumpEquilibrium(conductance, qMax, cap);
          state.pressure += (pEq - state.pressure) * (DT / TAU_P);
        }
      } else {
        state.pressure += (0 - state.pressure) * (DT / TAU_RELEASE);
      }
      if (state.head >= HEADSPACE_ML || !pumping) {
        qPuck = conductance * Math.max(0, state.pressure);
      }

      const passFraction = Math.pow(sat, 4);
      const qOut = qPuck * passFraction;
      state.puckWater = Math.min(absorbCap * 1.02, state.puckWater + (qPuck - qOut) * DT);

      const liquid = state.puckWater + state.dissolved;
      const conc = liquid > 1e-6 ? state.dissolved / liquid : 0;
      const available = Math.max(0, doseSolubles - state.dissolved - state.solidsOut);
      const k = dissolutionRate(p, temp);
      state.dissolved += k * available * sat * Math.max(0, 1 - conc / SAT_CONC) * DT;

      const flushEff = 1 - 0.55 * channel;
      const solidsFlux = Math.min(state.dissolved / DT, qOut * conc / Math.max(1e-6, 1 - conc) * flushEff);
      state.dissolved -= solidsFlux * DT;
      state.solidsOut += solidsFlux * DT;
      state.waterOut += qOut * DT;
      flow = qOut + solidsFlux;

      const beverage = state.waterOut + state.solidsOut;
      if (firstDrop === null && beverage > 0.3) firstDrop = t;
      peakP = Math.max(peakP, state.pressure);
      if (stopAt === null && byYield && beverage + flow * DRIP_LEAD >= p.stopYield) stopAt = t + DT;
      if (stopAt === null && t + DT >= pumpCap) stopAt = pumpCap;

      if (t + 1e-9 >= nextSample) {
        samples.push({
          t: round(t, 2),
          pressure: round(state.pressure, 3),
          flow: round(flow, 3),
          weight: round(beverage, 2),
          temp: round(temp, 2),
          saturation: round(sat, 3),
          extracted: round(clamp(extracted, 0, 1), 4),
          ey: round((state.solidsOut / p.dose) * 100, 2),
          pumping,
          preinfusion: pre,
        });
        nextSample += SAMPLE_EVERY;
      }
    }

    const beverage = state.waterOut + state.solidsOut;
    const shotTime = round(stopAt, 1);
    const flowWindow = Math.max(1, shotTime - (firstDrop ?? shotTime));
    const result = {
      shotTime,
      stoppedBy: byYield && shotTime < MAX_SHOT - 1e-6 ? 'yield' : 'time',
      yield: round(beverage, 1),
      ratio: round(beverage / p.dose, 2),
      ey: round((state.solidsOut / p.dose) * 100, 1),
      tds: round(beverage > 0 ? (state.solidsOut / beverage) * 100 : 0, 1),
      firstDrop: firstDrop === null ? null : round(firstDrop, 1),
      peakPressure: round(peakP, 1),
      avgFlow: round(beverage / flowWindow, 2),
      tempAvg: round(tempN ? tempSum / tempN : p.temp, 1),
      tempMin: round(tempMin, 1),
      tempMax: round(tempMax, 1),
      channelRisk: round(risk, 2),
      channel: round(channel, 2),
    };
    return { params: p, samples, result };
  }

  function round(v, digits) {
    const f = Math.pow(10, digits);
    return Math.round(v * f) / f;
  }

  /** Linear interpolation of a sample timeline at time t. */
  function sampleAt(samples, t) {
    if (!samples.length) return null;
    if (t <= samples[0].t) return samples[0];
    const last = samples[samples.length - 1];
    if (t >= last.t) return last;
    let lo = 0;
    let hi = samples.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (samples[mid].t <= t) lo = mid;
      else hi = mid;
    }
    const a = samples[lo];
    const b = samples[hi];
    const f = (t - a.t) / (b.t - a.t);
    const out = {};
    for (const key of Object.keys(a)) {
      out[key] = typeof a[key] === 'number' ? a[key] + (b[key] - a[key]) * f : a[key];
    }
    return out;
  }

  /** The pump/puck operating point, for the "why pressure" chart. */
  function operatingPoint(grind, opv, dose = REF.dose, temp = REF.temp) {
    const c = wetConductance({ ...DEFAULTS, grind, dose }, temp) * 1.35; // mid-shot erosion
    const p = pumpEquilibrium(c, PUMP.qMax, opv);
    return { conductance: c, pressure: p, flow: c * p, pumpLimited: p < opv - 0.05 };
  }

  CM.extraction = {
    DEFAULTS,
    LIMITS,
    PUMP,
    viscosity,
    maxSolubles,
    channelRisk,
    channelSeverity,
    simulateShot,
    sampleAt,
    operatingPoint,
  };
  if (typeof module !== 'undefined') module.exports = CM.extraction;
})();
