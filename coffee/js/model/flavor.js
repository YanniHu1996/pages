/* From a simulated shot to taste, crema and advice. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const mix = (a, b, f) => a + (b - a) * f;

  const IDEAL = Object.freeze({ eyLo: 18, eyHi: 22, tdsLo: 8, tdsHi: 12 });

  /** Taste scores 0..10. */
  function taste(params, result) {
    const { ey, tds, channel, tempAvg, peakPressure } = result;
    const roast = params.roast;
    const under = clamp((19 - ey) / 5, 0, 1);
    const over = clamp((ey - 22) / 4, 0, 1);
    const sour = clamp(0.12 + 0.75 * under + 0.32 * (1 - roast) - 0.25 * over
      - 0.02 * (tempAvg - 93) + 0.3 * channel, 0, 1);
    const sweet = clamp(Math.exp(-Math.pow((ey - 20.3) / 2.6, 2)) * (1 - 0.5 * channel)
      * (tds < 6 ? 0.7 : 1), 0, 1);
    const bitter = clamp(0.08 + 0.75 * over + 0.4 * roast + 0.05 * Math.max(0, tempAvg - 95)
      + 0.25 * channel, 0, 1);
    const body = clamp((tds - 5.5) / 8 + 0.12 * roast + 0.08 * (peakPressure - 6) / 3, 0, 1);
    const astringent = clamp(0.03 + 0.7 * channel + 0.5 * over + 0.15 * under * (tds < 7 ? 1 : 0), 0, 1);
    return {
      sour: round1(sour * 10),
      sweet: round1(sweet * 10),
      bitter: round1(bitter * 10),
      body: round1(body * 10),
      astringent: round1(astringent * 10),
    };
  }

  /** Crema look: thickness in mm, base colour, tiger-striping, blonding. */
  function crema(params, result) {
    const pressureTerm = clamp((result.peakPressure - 2.5) / 6, 0, 1.1);
    const roastTerm = 0.75 + 0.35 * params.roast; // darker roasts hold more CO2 when fresh
    const concTerm = clamp(Math.sqrt(Math.max(0, result.tds) / 10), 0.4, 1.3);
    const ratioPenalty = clamp((result.ratio - 2.6) / 2.5, 0, 0.6);
    const thickness = clamp(0.5 + 4.2 * pressureTerm * roastTerm * concTerm * (1 - ratioPenalty)
      - 2 * result.channel, 0.2, 7);
    // 0 pale … 0.5 hazelnut … 1 dark
    const shade = clamp(0.5 + (result.ey - 20) / 9 + 0.28 * (params.roast - 0.5)
      + (result.tempAvg - 93) / 25 - 0.35 * ratioPenalty, 0, 1);
    const tiger = clamp(1 - Math.abs(result.ey - 20) / 4, 0, 1) * (1 - result.channel)
      * clamp(pressureTerm, 0, 1);
    return {
      thickness: round1(thickness),
      shade: Math.round(shade * 100) / 100,
      tiger: Math.round(tiger * 100) / 100,
      color: cremaColor(shade),
      spotty: result.channel > 0.35,
    };
  }

  function cremaColor(shade) {
    const stops = [
      [0, [231, 205, 160]],
      [0.5, [176, 108, 52]],
      [1, [92, 52, 26]],
    ];
    const i = shade <= 0.5 ? 0 : 1;
    const [s0, c0] = stops[i];
    const [s1, c1] = stops[i + 1];
    const f = (shade - s0) / (s1 - s0);
    const c = c0.map((v, k) => Math.round(mix(v, c1[k], f)));
    return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
  }

  /** Ordered list of findings: {level: 'good'|'warn'|'bad', title, text}. */
  function diagnose(params, result) {
    const out = [];
    const r = result;
    const archs = CM.architectures && CM.architectures.ARCHS;
    const byYield = params.stopYield > 0;

    if (r.peakPressure < params.pressure - 1.2) {
      out.push({
        level: 'bad',
        title: `压力只到 ${r.peakPressure} bar，没建立起来`,
        text: r.channel > 0.3
          ? '粉饼里出现了通道，水从裂缝里直接冲走，泵顶不起压力。'
          : '粉饼阻力太小：泵的流量曲线和粉饼阻力线的交点低于过压阀设定。磨细一点或者多放点粉。',
      });
    }
    if (r.avgFlow > 2.6 || (r.firstDrop !== null && r.firstDrop < 4.5)) {
      out.push({
        level: 'bad',
        title: `流速过快（${r.avgFlow} g/s）`,
        text: '水几乎直接穿过粉饼，接触时间太短。磨细或加粉。',
      });
    } else if (r.avgFlow < 0.9) {
      out.push({
        level: 'bad',
        title: `流速过慢（${r.avgFlow} g/s），快要“窒息”`,
        text: `粉饼阻力太大，${params.pressure} bar 也推不动。磨粗或减粉。`,
      });
    }

    if (r.channel > 0.3) {
      out.push({
        level: 'bad',
        title: '出现通道效应',
        text: '高压冲裂了粉饼，水沿着一条缝跑掉：缝壁过萃变苦涩，大部分粉又萃不透，喝起来又酸又苦。加预浸泡、降一点压力、把粉布均匀。',
      });
    } else if (r.channel > 0.05) {
      out.push({
        level: 'warn',
        title: '有轻微通道风险',
        text: '研磨偏细、压力偏高或没有预浸泡，都会让粉饼受力不均。',
      });
    }

    if (r.ey < IDEAL.eyLo) {
      out.push({
        level: r.ey < 16 ? 'bad' : 'warn',
        title: `萃取不足（EY ${r.ey}%）`,
        text: `先溶出的果酸和盐类占了上风，甜味和焦糖味还没出来：发酸、发咸、余味短。${byYield ? '磨细一点（同样出液量要更久），或提高水温。' : '延长萃取时间，或提高水温。'}`,
      });
    } else if (r.ey > IDEAL.eyHi) {
      out.push({
        level: r.ey > 24 ? 'bad' : 'warn',
        title: `萃取过度（EY ${r.ey}%）`,
        text: `大分子的苦味物质和涩感物质也被泡出来了。${byYield ? '磨粗一点，或降低水温。' : '缩短萃取时间，或降低水温。'}`,
      });
    }

    if (r.tds < 7) {
      out.push({ level: 'warn', title: `偏稀（TDS ${r.tds}%）`, text: '粉液比太大，像兑了水的美式。减少出液量或加粉。' });
    } else if (r.tds > 13.5) {
      out.push({ level: 'warn', title: `非常浓（TDS ${r.tds}%）`, text: '接近 Ristretto 的浓度，口感厚重但可能偏咸偏酸。' });
    }

    if (params.roast < 0.3 && r.tempAvg < 91) {
      out.push({ level: 'warn', title: '浅烘豆水温偏低', text: '浅烘豆结构致密、难萃取，一般用 94–97°C。' });
    }
    if (params.roast > 0.7 && r.tempAvg > 95) {
      out.push({ level: 'warn', title: '深烘豆水温偏高', text: '深烘豆易溶，高温会把焦苦味放大，一般用 88–91°C。' });
    }

    if (archs && archs[params.arch] && r.tempMax - r.tempMin > 2.5) {
      out.push({
        level: 'warn',
        title: `${archs[params.arch].name}：水温在 ${r.tempMin}–${r.tempMax}°C 之间波动`,
        text: archs[params.arch].tempNote,
      });
    }

    const good = r.ey >= IDEAL.eyLo && r.ey <= IDEAL.eyHi && r.tds >= IDEAL.tdsLo
      && r.tds <= IDEAL.tdsHi + 1.5 && r.channel <= 0.05;
    if (good) {
      out.unshift({
        level: 'good',
        title: '平衡的一杯',
        text: `EY ${r.ey}%、TDS ${r.tds}% 都落在理想区间，酸甜苦平衡，油脂细密。`,
      });
    }
    return out;
  }

  function analyze(shot) {
    return {
      taste: taste(shot.params, shot.result),
      crema: crema(shot.params, shot.result),
      findings: diagnose(shot.params, shot.result),
    };
  }

  function round1(v) {
    return Math.round(v * 10) / 10;
  }

  CM.flavor = { IDEAL, taste, crema, cremaColor, diagnose, analyze };
  if (typeof module !== 'undefined') module.exports = CM.flavor;
})();
