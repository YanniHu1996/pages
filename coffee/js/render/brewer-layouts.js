/* Geometry of the cut-away brewers in the 1000 × 640 stage. The brewer stands
   on the left around a vertical axis; on the right are a close-up of a few
   grains and, below it, a top view (pour-over) or a clock (immersion). */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});

  const CX = 330;
  const GRAINS = Object.freeze({ cx: 800, cy: 200, r: 148 });
  const SIDE = Object.freeze({ cx: 800, cy: 494, r: 106 });

  const circleComp = (c) => ({ box: [c.cx - c.r, c.cy - c.r, c.r * 2, c.r * 2], label: [c.cx, c.cy + c.r + 2] });
  const PANELS = { grains: circleComp(GRAINS), side: circleComp(SIDE) };

  const LAYOUTS = {
    pourover: {
      /* paper cone; half width grows by `slope` per pixel above the tip */
      cone: { apex: 378, top: 188, slope: 0.62 },
      server: { y0: 404, y1: 556, half: 86, full: 330 }, // `full`: g at the brim
      scale: { y: 562, half: 132 },
      kettle: { tipY: 148 },
      leaders: { grains: [392, 318], side: [440, 206] },
      comps: {
        dripper: { box: [196, 176, 308, 220], label: [520, 330] },
        server: { box: [238, 402, 184, 156], label: [172, 480] },
        kettle: { box: [66, 84, 280, 88], label: [120, 74] },
        paper: { box: [204, 178, 40, 70], label: [150, 262] },
        slurry: { box: [252, 230, 156, 46], label: [520, 252] },
        bed: { box: [270, 284, 120, 92], label: [172, 344] },
        hole: { box: [312, 374, 36, 36], label: [420, 398] },
        scale: { box: [194, 558, 272, 32], label: [520, 576] },
        ...PANELS,
      },
    },
    frenchpress: {
      pot: { y0: 286, y1: 552, half: 84 },
      full: { grams: 280, height: 224 }, // liquid column of the default recipe
      mesh: { up: 308, down: 480 },
      rod: 236, // the knob ends just above the lid when the plunger is down
      leaders: { grains: [418, 340], side: [418, 440] },
      comps: {
        pot: { box: [238, 284, 26, 270], label: [172, 400] },
        brew: { box: [268, 366, 124, 104], label: [530, 400] },
        crust: { box: [250, 316, 160, 36], label: [172, 332] },
        plunger: { box: [286, 50, 88, 206], label: [430, 150] },
        mesh: { box: [248, 466, 164, 30], label: [530, 478] },
        sediment: { box: [250, 498, 160, 52], label: [530, 526] },
        ...PANELS,
      },
    },
    aeropress: {
      tube: { y0: 200, y1: 402, half: 54 },
      full: { grams: 195, height: 168 },
      seal: { up: 216, down: 372 },
      cap: { y: 408, h: 16, half: 62 },
      mug: { y0: 436, y1: 556, half: 70, full: 260 },
      leaders: { grains: [390, 320], side: [406, 500] },
      comps: {
        tube: { box: [268, 226, 26, 174], label: [180, 300] },
        plunger: { box: [262, 30, 136, 168], label: [470, 100] },
        seal: { box: [270, 200, 120, 28], label: [470, 212] },
        brew: { box: [296, 236, 68, 106], label: [470, 280] },
        puck: { box: [274, 346, 112, 54], label: [470, 366] },
        cap: { box: [260, 404, 140, 26], label: [180, 416] },
        mug: { box: [252, 434, 176, 126], label: [180, 520] },
        ...PANELS,
      },
    },
    coldbrew: {
      jar: { y0: 200, y1: 552, half: 86 },
      full: { grams: 550, height: 318 },
      core: { y0: 214, y1: 506, half: 33 },
      fridge: { x: 172, y: 48, w: 316, h: 548 },
      leaders: { grains: [372, 340], side: [488, 460] },
      comps: {
        fridge: { box: [172, 50, 316, 100], label: [330, 100] },
        lid: { box: [236, 166, 188, 34], label: [446, 160] },
        jar: { box: [240, 204, 30, 348], label: [208, 440] },
        brew: { box: [366, 250, 48, 250], label: [448, 380] },
        core: { box: [290, 208, 80, 304], label: [330, 526] },
        ...PANELS,
      },
    },
  };

  /** Height of the dry bed above the paper tip for a dose in grams. */
  const bedHeight = (dose) => 88 * Math.cbrt(dose / 15);
  const POOL_VOLUME = 38000; // px³-ish per gram of free water in the cone

  /** Height of the water surface above the tip; a cone fills with the cube root. */
  function surfaceHeight(dose, pool, cone) {
    const h = Math.cbrt(bedHeight(dose) ** 3 + POOL_VOLUME * Math.max(0, pool));
    return Math.min(cone.apex - cone.top - 6, h);
  }

  const layout = (method) => ({ method, cx: CX, grains: GRAINS, side: SIDE, ...LAYOUTS[method] });

  CM.brewerLayouts = { layout, bedHeight, surfaceHeight };
})();
