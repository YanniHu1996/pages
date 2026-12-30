/* Milk steaming model.

   Heat: steam condenses in the milk and gives up its latent heat
   (≈2257 J/g) plus sensible heat; wet steam carries less latent heat and
   adds more water. Air: with the wand tip just under the surface the steam
   jet drags air in ("stretching"). Air drawn in while the milk is still cool
   (< ~40°C) is held by proteins as fine microfoam; air added later, or with
   the tip too shallow, makes big bubbles. Afterwards the tip goes deeper and
   the vortex ("rolling") shears big bubbles into small ones. Above ~70°C
   whey proteins denature: sweetness fades and foam becomes less stable. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  const MILKS = Object.freeze({
    whole: { name: '全脂牛奶', foamability: 1.0, silk: 1.0, stability: 1.0, sweetBase: 1.0 },
    skim: { name: '脱脂牛奶', foamability: 1.18, silk: 0.72, stability: 1.25, sweetBase: 0.85 },
    oat: { name: '燕麦奶（咖啡师版）', foamability: 0.95, silk: 0.93, stability: 0.8, sweetBase: 1.1 },
  });

  const DEFAULTS = Object.freeze({
    steamPressure: 1.5,
    stretch: 5,
    depth: 0.5,
    target: 62,
    milk: 'whole',
    arch: 'dual',
  });

  const LIMITS = Object.freeze({
    steamPressure: [0.6, 2.0],
    stretch: [0, 20],
    depth: [0.1, 2.0],
    target: [45, 80],
  });

  const MILK_G = 200;
  const START_T = 5;
  const PITCHER_HEAT = 75; // J/K, a 350 ml stainless pitcher
  const CUP_AREA = 63; // cm², a 240 ml latte cup
  const DT = 0.05;
  const SAMPLE_EVERY = 0.1;
  const MAX_TIME = 150;

  function normalize(params) {
    const p = { ...DEFAULTS, ...params };
    for (const [key, [lo, hi]] of Object.entries(LIMITS)) {
      const v = Number(p[key]);
      p[key] = Number.isFinite(v) ? clamp(v, lo, hi) : DEFAULTS[key];
    }
    if (!MILKS[p.milk]) p.milk = DEFAULTS.milk;
    return p;
  }

  function archSteam(archId) {
    const a = CM.architectures && CM.architectures.ARCHS[archId];
    return a ? { cap: a.steamCap, dryness: a.steamDryness, wait: a.steamWait, name: a.name }
      : { cap: 2.0, dryness: 0.97, wait: 0, name: '' };
  }

  function simulateSteam(params) {
    const p = normalize(params);
    const milk = MILKS[p.milk];
    const arch = archSteam(p.arch);
    const pressure = Math.min(p.steamPressure, arch.cap);
    const steamFlow = 0.45 * pressure; // g/s
    const steamT = 100 + 18 * pressure;
    const latent = 2257 * arch.dryness;

    const st = { T: START_T, condensed: 0, fine: 0, coarse: 0 };
    const samples = [];
    let nextSample = 0;
    let t = 0;
    let lateAir = 0;

    for (; t <= MAX_TIME; t += DT) {
      const stretching = t < p.stretch;
      const heatPerGram = latent + 4.18 * Math.max(0, steamT - st.T);
      const heatCap = (MILK_G + st.condensed) * 3.93 + PITCHER_HEAT;
      st.T += (steamFlow * heatPerGram / heatCap) * DT;
      st.condensed += steamFlow * DT;

      if (stretching) {
        const depthAir = clamp((1.3 - p.depth) / 0.9, 0, 1.15);
        const airRate = 9 * Math.sqrt(pressure / 1.5) * depthAir * milk.foamability;
        const shallow = clamp((0.42 - p.depth) / 0.27, 0, 1) * 0.95;
        const hot = clamp((st.T - 36) / 14, 0, 1) * 0.7;
        const weak = clamp((1.0 - pressure) / 0.4, 0, 1) * 0.35;
        const bigFrac = clamp(shallow + hot + weak, 0, 0.95);
        const added = airRate * DT;
        st.coarse += added * bigFrac;
        st.fine += added * (1 - bigFrac);
        if (st.T > 38) lateAir += added;
      }

      const roll = 0.026 * pressure * (stretching ? 0.35 : 1) * (p.depth > 1.6 ? 0.6 : 1);
      const sheared = st.coarse * roll * DT;
      const popped = st.coarse * 0.012 * DT;
      st.coarse -= sheared + popped;
      st.fine += sheared * 0.6;

      const denature = Math.max(0, st.T - 72) / 5;
      st.fine -= st.fine * 0.02 * denature * (1 / milk.stability) * DT;

      if (t + 1e-9 >= nextSample) {
        samples.push(sample(t, st, stretching, pressure));
        nextSample += SAMPLE_EVERY;
      }
      if (st.T >= p.target) break;
    }
    samples.push(sample(t, st, false, pressure));

    const result = summarize(p, milk, arch, st, t, pressure, lateAir);
    return { params: p, samples, result };
  }

  function sample(t, st, stretching, pressure) {
    const air = st.fine + st.coarse;
    return {
      t: Math.round(t * 100) / 100,
      temp: Math.round(st.T * 10) / 10,
      air: Math.round(air * 10) / 10,
      fineFrac: air > 0.01 ? Math.round((st.fine / air) * 1000) / 1000 : 1,
      volume: Math.round(MILK_G * 1.03 + st.condensed + air),
      stretching,
      pressure,
    };
  }

  function summarize(p, milk, arch, st, time, pressure, lateAir) {
    const air = st.fine + st.coarse;
    const milkVol = MILK_G * 1.03 + st.condensed;
    const expansion = (air / milkVol) * 100;
    const fineFrac = air > 0.5 ? st.fine / air : 1;
    const quality = air < 2 ? 0 : clamp(10 * fineFrac * milk.silk - Math.min(3.5, lateAir / 7), 0, 10);
    const foamCm = (air * 1.35) / CUP_AREA;
    const sweetPeak = Math.exp(-Math.pow((st.T - 60) / 9, 2));
    const cooked = clamp((st.T - 68) / 8, 0, 1);
    const sweetness = clamp(10 * sweetPeak * milk.sweetBase * (1 - 0.5 * cooked), 0, 10);
    const dilution = (st.condensed / MILK_G) * 100;

    const result = {
      time: Math.round(time * 10) / 10,
      temp: Math.round(st.T * 10) / 10,
      pressure: Math.round(pressure * 100) / 100,
      capped: p.steamPressure > arch.cap + 1e-9,
      waterAdded: Math.round(st.condensed * 10) / 10,
      dilution: Math.round(dilution * 10) / 10,
      expansion: Math.round(expansion),
      foamCm: Math.round(foamCm * 10) / 10,
      fineFrac: Math.round(fineFrac * 100) / 100,
      quality: Math.round(quality * 10) / 10,
      sweetness: Math.round(sweetness * 10) / 10,
      cooked: Math.round(cooked * 100) / 100,
      lateAir: Math.round(lateAir * 10) / 10,
    };
    result.drink = drinkFor(result);
    result.art = artFor(result);
    result.findings = findings(p, milk, arch, result);
    return result;
  }

  function drinkFor(r) {
    if (r.expansion < 6) return { id: 'flat', name: '热牛奶', note: '几乎没有打发' };
    if (r.expansion < 16) return { id: 'flatwhite', name: '馥芮白 Flat White', note: '一层薄薄的丝滑奶泡' };
    if (r.expansion < 32) return { id: 'latte', name: '拿铁 Latte', note: '约 1 cm 奶泡，最适合拉花' };
    if (r.expansion < 58) return { id: 'cappuccino', name: '卡布奇诺 Cappuccino', note: '1.5–2 cm 厚奶泡' };
    return { id: 'dry', name: '干卡布 / 打发过度', note: '奶泡又厚又干' };
  }

  function artFor(r) {
    if (r.expansion < 5) return 'none';
    if (r.quality < 5) return 'bubbly';
    if (r.expansion > 50) return 'cap';
    if (r.quality >= 8 && r.expansion >= 10 && r.expansion <= 30) return 'tulip';
    if (r.quality >= 6.2 && r.expansion <= 42) return 'heart';
    return 'blob';
  }

  function findings(p, milk, arch, r) {
    const out = [];
    if (r.capped) {
      out.push({
        level: 'warn',
        title: `${arch.name}的蒸汽压力上限约 ${arch.cap} bar`,
        text: '滑块设得再高，实际也只有这么多。蒸汽越弱，升温越慢，涡流越无力。',
      });
    }
    if (arch.wait > 0) {
      out.push({
        level: 'warn',
        title: `先等约 ${arch.wait} 秒`,
        text: arch.name === '单锅炉'
          ? '单锅炉要把水从冲煮温度加热到 120°C 以上才有蒸汽，期间不能萃取。'
          : '加热块切到蒸汽模式需要先升温。',
      });
    }
    if (p.depth < 0.3 && p.stretch > 0) {
      out.push({ level: 'bad', title: '喷嘴太浅，发出“尖叫”', text: '蒸汽把大量空气直接吹进奶面，形成肉眼可见的大泡。把喷嘴压到液面下约 0.5 cm，听到细细的“嘶嘶”声。' });
    } else if (p.depth > 1.3 && p.stretch > 0) {
      out.push({ level: 'warn', title: '喷嘴太深，吸不进空气', text: '只加热不打发，最后是一杯热牛奶。' });
    }
    if (r.lateAir > 6) {
      out.push({ level: 'warn', title: '进气太晚', text: '奶温超过 40°C 后还在进气，蛋白质已经来不及包住新气泡，奶泡变粗。进气要在前几秒完成。' });
    }
    if (r.temp > 70) {
      out.push({ level: 'bad', title: `奶温 ${r.temp}°C，烫过头了`, text: '乳清蛋白变性，甜感下降、出现煮熟味，奶泡也更容易塌。' });
    } else if (r.temp < 52) {
      out.push({ level: 'warn', title: `奶温 ${r.temp}°C，偏凉`, text: '乳糖的甜感在 55–65°C 最明显。' });
    }
    if (r.dilution > 11) {
      out.push({ level: 'warn', title: `冷凝水 ${r.waterAdded} g`, text: '蒸汽偏湿或打发太久，牛奶被冲淡了。' });
    }
    if (out.every((f) => f.level !== 'bad') && r.quality >= 7 && r.temp >= 55 && r.temp <= 68) {
      out.unshift({ level: 'good', title: '丝滑的微奶泡', text: `气泡细到看不见，表面像湿油漆一样有光泽，适合做${r.drink.name}。` });
    }
    return out;
  }

  CM.milk = { MILK_G, MILKS, DEFAULTS, LIMITS, simulateSteam };
  if (typeof module !== 'undefined') module.exports = CM.milk;
})();
