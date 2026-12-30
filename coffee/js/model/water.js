/* Brewing water: hardness (calcium and magnesium) helps pull flavour out,
   alkalinity (bicarbonate) neutralises acids. Both in ppm as CaCO₃. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});

  const DEFAULTS = Object.freeze({ hardness: 80, alkalinity: 45 });
  const LIMITS = Object.freeze({ hardness: [0, 350], alkalinity: [0, 250] });
  const PRESETS = Object.freeze([
    { id: 'ideal', name: '咖啡用水', hardness: 80, alkalinity: 45, text: '酸甜清楚，萃取正常。' },
    { id: 'pure', name: '纯净水', hardness: 0, alkalinity: 0, text: '几乎没有矿物质，萃取偏弱，酸尖而单薄。' },
    { id: 'soft', name: '偏软自来水', hardness: 45, alkalinity: 30, text: '接近理想，酸更亮一点。' },
    { id: 'hard', name: '偏硬自来水', hardness: 260, alkalinity: 190, text: '酸被中和，味道发闷，还容易结水垢。' },
  ]);
  /* The window of the Specialty Coffee Association's brewing water standard. */
  const TARGET = Object.freeze({ hardness: [50, 175], alkalinity: [40, 75] });

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  function normalize(water = {}) {
    return Object.fromEntries(Object.entries(LIMITS).map(([key, [lo, hi]]) => {
      const v = Number(water[key] ?? NaN);
      return [key, Number.isFinite(v) ? clamp(v, lo, hi) : DEFAULTS[key]];
    }));
  }

  /** Multipliers for extraction and perceived acidity, and how chalky it gets. */
  function effect(water) {
    const { hardness, alkalinity } = normalize(water);
    return {
      extraction: 0.93 + 0.08 * (1 - Math.exp(-hardness / 38)),
      acid: clamp(1.18 - alkalinity / 250, 0.35, 1.2),
      dull: clamp((alkalinity - 90) / 130, 0, 1),
      thin: clamp((25 - hardness) / 25, 0, 1),
      scale: clamp((Math.min(hardness, alkalinity) - 80) / 120, 0, 1),
    };
  }

  CM.water = { DEFAULTS, LIMITS, PRESETS, TARGET, normalize, effect };
  if (typeof module !== 'undefined') module.exports = CM.water;
})();
