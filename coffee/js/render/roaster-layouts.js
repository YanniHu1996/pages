/* Geometry of the cut-away roaster in the 1000 × 640 stage: a drum roaster
   seen along its axis, and a hot-air (fluid bed) roaster. On the right, one
   bean cut open under a magnifier and the roast curve so far. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});

  const BEAN = Object.freeze({ cx: 806, cy: 192, r: 132 });
  const CURVE = Object.freeze({ x: 668, y: 376, w: 276, h: 214 });
  const PANEL_COMPS = {
    bean: { box: [BEAN.cx - BEAN.r, BEAN.cy - BEAN.r, BEAN.r * 2, BEAN.r * 2], label: [BEAN.cx, BEAN.cy + BEAN.r + 2] },
    curve: { box: [CURVE.x, CURVE.y, CURVE.w, CURVE.h], label: [CURVE.x + CURVE.w / 2, CURVE.y + CURVE.h + 4] },
  };

  const LAYOUTS = {
    drum: {
      body: { x: 150, y: 108, w: 300, h: 344 },
      cut: { x: 162, y: 120, w: 276, h: 320 },
      pedestal: { x: 316, y: 450, w: 134, h: 124 },
      hopper: { cx: 300, y0: 30, y1: 96, half0: 72, half1: 15, pipe: 150 },
      drum: { cx: 300, cy: 262, r: 118 },
      burner: { cx: 300, y: 426, half: 96 },
      duct: [[398, 138], [452, 138], [500, 138]],
      cyclone: { cx: 536, y0: 116, y1: 184, y2: 286, half: 40, neck: 11, jar: 354 },
      fan: { cx: 536, cy: 72, r: 28 },
      probe: { from: [150, 318], to: [226, 336] },
      trier: { from: [474, 356], to: [362, 318] },
      window: { cx: 238, cy: 184, r: 25 },
      chute: [[226, 346], [196, 396], [170, 446], [164, 500]],
      tray: { cx: 164, y0: 494, y1: 528, half: 118 },
      panel: { x: 330, y: 466, w: 106, h: 74 },
      comps: {
        hopper: { box: [226, 26, 148, 82], label: [196, 60] },
        drum: { box: [182, 144, 236, 236], label: [300, 134] },
        window: { box: [212, 158, 52, 52], label: [122, 176] },
        probe: { box: [136, 306, 98, 42], label: [92, 326] },
        trier: { box: [360, 308, 124, 58], label: [486, 392] },
        burner: { box: [200, 386, 200, 54], label: [486, 424] },
        fan: { box: [502, 40, 104, 64], label: [608, 118] },
        cyclone: { box: [488, 114, 96, 244], label: [616, 254] },
        panel: { box: [324, 460, 118, 86], label: [498, 504] },
        tray: { box: [40, 464, 248, 104], label: [84, 456] },
        ...PANEL_COMPS,
      },
    },
    air: {
      chamber: { cx: 300, y0: 128, y1: 384, half0: 92, half1: 56, neck: 250 },
      collector: { y0: 58, y1: 128, half: 100 },
      plate: { y: 386, half: 60 },
      heater: { y0: 398, y1: 458, half: 68 },
      blower: { y0: 462, y1: 546, half: 92 },
      probe: { from: [410, 318], to: [330, 340] },
      panel: { x: 420, y: 466, w: 106, h: 74 },
      comps: {
        chaff: { box: [198, 54, 204, 76], label: [470, 92] },
        chamber: { box: [206, 130, 188, 252], label: [146, 250] },
        probe: { box: [326, 306, 90, 44], label: [470, 322] },
        plate: { box: [236, 380, 128, 16], label: [170, 388] },
        heater: { box: [230, 398, 140, 60], label: [166, 430] },
        fan: { box: [206, 464, 188, 84], label: [152, 508] },
        panel: { box: [414, 460, 118, 86], label: [474, 562] },
        ...PANEL_COMPS,
      },
    },
  };

  const layout = (kind) => ({ kind, bean: BEAN, curve: CURVE, ...LAYOUTS[kind] });

  /** Half width of the hot-air chamber at height y. */
  function chamberHalf(c, y) {
    if (y <= c.neck - 50) return c.half0;
    const f = Math.min(1, (y - c.neck + 50) / (c.y1 - c.neck + 50));
    return c.half0 + (c.half1 - c.half0) * f;
  }

  CM.roasterLayouts = { layout, chamberHalf, KINDS: Object.freeze(['drum', 'air']) };
})();
