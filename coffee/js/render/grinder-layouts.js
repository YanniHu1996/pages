/* Geometry of the cut-away grinder for each type, in the 1000 × 640 stage.
   The machine stands on the left around a vertical axis; on the right are a
   top view of the burrs and a magnifier showing the grounds. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const { clamp, lerp } = CM.util;

  const CX = 330;
  const TOP = Object.freeze({ cx: 806, cy: 196, r: 132 });
  const LOUPE = Object.freeze({ cx: 806, cy: 488, r: 110 });

  /** Burr gap in stage pixels, exaggerated so it can be seen. */
  const gapPx = (gap) => 2 + (gap / 1000) * 9;

  /* A conical burr set between y0 and y1. p runs 0 (top) … 1 (exit). */
  function coneTrack({ y0, y1, r0, r1, mouth }) {
    const inner = (p) => r0 + (r1 - r0) * Math.pow(p, 1.15);
    const width = (p, gap) => gapPx(gap) + (mouth - gapPx(gap)) * Math.pow(1 - p, 1.7);
    return {
      kind: 'cone', y0, y1, inner, width,
      at(p, gap) {
        const w = width(p, gap);
        return { r: inner(p) + w / 2, y: lerp(y0, y1, p), clearance: w };
      },
    };
  }

  /* A pair of flat burrs meeting at height y. p runs 0 (centre) … 1 (rim). */
  function flatTrack({ y, r0, r1, mouth }) {
    const half = (r, gap) => {
      const f = clamp((r - r0) / (r1 - r0), 0, 1);
      return (gapPx(gap) + (mouth - gapPx(gap)) * Math.pow(1 - f, 2.1)) / 2;
    };
    return {
      kind: 'flat', y, r0, r1, half,
      at(p, gap) {
        const r = lerp(r0 - 14, r1, p);
        return { r, y, clearance: half(r, gap) * 2 };
      },
    };
  }

  const HOPPER = { y0: 48, y1: 178, half0: 124, half1: 38 };
  const PANEL_COMPS = {
    top: { box: [TOP.cx - TOP.r, TOP.cy - TOP.r, TOP.r * 2, TOP.r * 2], label: [TOP.cx, TOP.cy + TOP.r + 2] },
    loupe: { box: [LOUPE.cx - LOUPE.r, LOUPE.cy - LOUPE.r, LOUPE.r * 2, LOUPE.r * 2], label: [LOUPE.cx, LOUPE.cy + LOUPE.r + 2] },
  };

  const LAYOUTS = {
    conical: {
      body: { x: 206, y: 192, w: 262, h: 360 },
      cut: { x: 218, y: 202, w: 238, h: 338 },
      hopper: HOPPER,
      throat: { y0: 178, y1: 214, half: 38 },
      track: coneTrack({ y0: 216, y1: 322, r0: 11, r1: 62, mouth: 34 }),
      ring: { outer: 90, y0: 216, y1: 322 },
      collar: { y: 204, h: 34, half0: 92, half1: 116 },
      chamber: { y0: 322, y1: 350, half: 92 },
      chute: [[244, 340], [206, 352], [166, 382], [160, 420]],
      cup: { cx: 160, y0: 446, y1: 528, half: 44 },
      shaft: { y0: 322, y1: 388 },
      gears: { y: 370, big: { cx: CX, r: 48 }, small: { cx: 392, r: 13 } },
      motor: { cx: 392, y0: 416, y1: 526, half: 54 },
      pcb: { x: 230, y: 420, w: 80, h: 98 },
      spin: 5.2, // rad/s on screen; the real thing is too fast to see
      feedRate: 7,
      topScale: TOP.r / 96,
      comps: {
        hopper: { box: [204, 34, 252, 144], label: [330, 58] },
        gate: { box: [276, 176, 108, 20], label: [430, 184] },
        outerBurr: { box: [238, 214, 184, 110], label: [500, 262] },
        innerBurr: { box: [270, 214, 120, 108], label: [330, 206] },
        gap: { box: [382, 294, 26, 32], label: [446, 332] },
        adjust: { box: [420, 200, 32, 42], label: [500, 222] },
        sweeper: { box: [238, 328, 184, 22], label: [480, 352] },
        chute: { box: [142, 334, 98, 92], label: [128, 330] },
        cup: { box: [104, 436, 112, 104], label: [160, 566] },
        gearbox: { box: [278, 356, 132, 34], label: [500, 380] },
        motor: { box: [334, 410, 116, 122], label: [510, 470] },
        pcb: { box: [226, 416, 88, 106], label: [270, 408] },
        ...PANEL_COMPS,
      },
    },
    flat: {
      body: { x: 188, y: 192, w: 284, h: 360 },
      cut: { x: 200, y: 202, w: 260, h: 338 },
      hopper: HOPPER,
      throat: { y0: 178, y1: 236, half: 38 },
      track: flatTrack({ y: 270, r0: 44, r1: 104, mouth: 30 }),
      ring: { outer: 104, y0: 232, y1: 306 },
      collar: { y: 204, h: 28, half0: 60, half1: 126 },
      chamber: { y0: 236, y1: 316, half: 122 },
      chute: [[210, 288], [182, 300], [162, 338], [160, 420]],
      cup: { cx: 160, y0: 446, y1: 528, half: 44 },
      shaft: { y0: 306, y1: 352 },
      motor: { cx: CX, y0: 352, y1: 524, half: 84 },
      pcb: null,
      spin: 9,
      feedRate: 9,
      topScale: TOP.r / 128,
      comps: {
        hopper: { box: [204, 34, 252, 144], label: [330, 58] },
        gate: { box: [276, 176, 108, 20], label: [430, 184] },
        adjust: { box: [396, 200, 64, 34], label: [520, 214] },
        upperBurr: { box: [222, 232, 216, 34], label: [510, 246] },
        lowerBurr: { box: [222, 274, 216, 34], label: [510, 296] },
        gap: { box: [396, 258, 44, 24], label: [510, 270] },
        sweeper: { box: [206, 278, 20, 38], label: [270, 330] },
        chute: { box: [142, 282, 66, 142], label: [120, 330] },
        cup: { box: [104, 436, 112, 104], label: [160, 566] },
        motor: { box: [240, 346, 180, 184], label: [330, 540] },
        ...PANEL_COMPS,
      },
    },
    hand: {
      body: { x: CX - 70, y: 132, w: 140, h: 330 },
      cut: { x: CX - 58, y: 142, w: 116, h: 318 },
      chamberBeans: { y0: 176, y1: 330, half: 54 },
      throat: { y0: 330, y1: 344, half: 40 },
      track: coneTrack({ y0: 346, y1: 428, r0: 9, r1: 42, mouth: 28 }),
      ring: { outer: 58, y0: 346, y1: 428 },
      chute: null,
      cup: { cx: CX, y0: 468, y1: 592, half: 64 },
      shaft: { y0: 92, y1: 446 },
      crank: { y: 96, length: 168, knobTop: 42 },
      bearings: [158, 334],
      dial: { y: 436, h: 18, half: 26 },
      motor: null,
      pcb: null,
      spin: 3.4,
      feedRate: 4,
      topScale: TOP.r / 62,
      comps: {
        crank: { box: [150, 30, 360, 78], label: [470, 128] },
        chamber: { box: [268, 180, 124, 142], label: [196, 250] },
        bearings: { box: [268, 150, 124, 18], label: [196, 160] },
        outerBurr: { box: [268, 344, 124, 86], label: [450, 372] },
        innerBurr: { box: [288, 344, 84, 84], label: [200, 372] },
        gap: { box: [364, 404, 22, 28], label: [440, 416] },
        adjust: { box: [298, 432, 64, 26], label: [440, 446] },
        cup: { box: [262, 464, 136, 132], label: [196, 530] },
        ...PANEL_COMPS,
      },
    },
    blade: {
      body: { x: CX - 104, y: 326, w: 208, h: 234 },
      cut: { x: CX - 92, y: 352, w: 184, h: 196 },
      bowl: { y0: 196, y1: 332, half: 86 },
      lid: { y0: 104, y1: 196, half: 94 },
      track: { kind: 'blade', y: 314, r: 64 },
      cup: null,
      chute: null,
      shaft: { y0: 316, y1: 378 },
      motor: { cx: CX, y0: 378, y1: 532, half: 66 },
      pcb: null,
      spin: 31,
      feedRate: 0,
      topScale: TOP.r / 90,
      comps: {
        lid: { box: [236, 100, 188, 92], label: [470, 130] },
        chamber: { box: [240, 196, 180, 104], label: [480, 240] },
        blade: { box: [262, 302, 136, 26], label: [470, 316] },
        motor: { box: [258, 372, 144, 166], label: [330, 548] },
        ...PANEL_COMPS,
      },
    },
  };

  const layout = (type) => ({ type, cx: CX, top: TOP, loupe: LOUPE, ...LAYOUTS[type] });

  CM.grinderLayouts = { layout, gapPx };
})();
