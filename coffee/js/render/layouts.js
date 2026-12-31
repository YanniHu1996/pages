/* Geometry of the cut-away machine for each heating architecture.
   Coordinates are in the SVG viewBox (1000 × 640), front view. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});

  const VIEW = Object.freeze({ w: 1000, h: 640 });

  /* Parts every architecture shares. */
  const COMMON = {
    body: { x: 150, y: 64, w: 720, h: 448 },
    band: { x: 150, y: 64, w: 720, h: 86 },
    cut: { x: 168, y: 150, w: 684, h: 346 },
    tank: { x: 186, y: 182, w: 80, h: 258, level: 0.72 },
    flowmeter: { cx: 292, cy: 469, r: 11 },
    pump: { x: 318, y: 446, w: 114, h: 46 },
    opv: { cx: 462, cy: 469 },
    check: { cx: 494, cy: 469 },
    group: { x: 718, y: 150, w: 104, h: 150 },
    threeway: { cx: 704, cy: 236 },
    screen: { x: 740, y: 296, w: 60 },
    basket: { x: 738, y: 304, w: 64, h: 28 },
    portafilter: { x: 728, y: 298, w: 84, h: 40 },
    spouts: [[754, 352], [786, 352]],
    cup: { x: 738, y: 432, w: 64, h: 68 },
    scale: { x: 722, y: 500, w: 96, h: 12 },
    drip: { x: 690, y: 512, w: 178, h: 20 },
    gauge: { cx: 770, cy: 107, r: 36 },
    steamGauge: { cx: 420, cy: 107, r: 30 },
    pid: { x: 538, y: 90, w: 96, h: 34 },
    steamKnob: { cx: 214, cy: 107 },
    pitcher: { x: 40, y: 430, w: 112, h: 130 },
  };

  const COMMON_PIPES = [
    { id: 'intake', pts: [[252, 440], [252, 469], [318, 469]], drive: 'intake', temp: 20 },
    { id: 'pumpOut', pts: [[432, 469], [494, 469]], drive: 'intake', temp: 20 },
    { id: 'opvReturn', pts: [[462, 458], [462, 420], [266, 420]], drive: 'opv', temp: 20 },
    { id: 'drain', pts: [[704, 252], [704, 512]], drive: 'drain', temp: 80, kind: 'drain' },
    { id: 'toScreen', pts: [[712, 236], [742, 236], [742, 262], [770, 262], [770, 294]], drive: 'brew', temp: 'brew', inner: true },
    { id: 'wand', pts: [[150, 166], [124, 166], [108, 180], [102, 214], [100, 470]], drive: 'steam', temp: 125, kind: 'steam', wand: true },
  ];

  /* Hit boxes and label anchors for parts every architecture shares. */
  const COMMON_COMPS = {
    tank: { box: [180, 176, 92, 270], label: [226, 172] },
    flowmeter: { box: [278, 455, 28, 28], label: [292, 512] },
    pump: { box: [312, 440, 126, 58], label: [375, 512] },
    opv: { box: [450, 410, 26, 70], label: [462, 400] },
    check: { box: [484, 458, 22, 22], label: [500, 500] },
    group: { box: [712, 150, 116, 152], label: [770, 200] },
    threeway: { box: [690, 220, 28, 34], label: [668, 250] },
    portafilter: { box: [724, 294, 190, 64], label: [870, 376] },
    cup: { box: [722, 426, 100, 90], label: [840, 470] },
    gauge: { box: [730, 67, 80, 80], label: [770, 160] },
    wand: { box: [36, 150, 124, 412], label: [70, 300] },
    drip: { box: [686, 508, 186, 30], label: [778, 552] },
  };

  const ARCH_LAYOUTS = {
    dual: {
      boilers: [
        {
          id: 'steamBoiler', x: 290, y: 186, w: 230, h: 144, orient: 'h', level: 0.52,
          temp: 125, steam: true, label: '蒸汽锅炉',
          coils: [[[296, 318], [488, 318], [488, 304], [296, 304]]], heater: 'steam',
        },
        {
          id: 'brewBoiler', x: 566, y: 186, w: 86, h: 166, orient: 'v', level: 1,
          temp: 'brew', label: '冲煮锅炉', insulated: true,
          coils: [[[590, 348], [590, 226], [628, 226], [628, 348]]], heater: 'brew',
        },
      ],
      pipes: [
        { id: 'main', pts: [[494, 469], [609, 469], [609, 352]], drive: 'intake', temp: 20 },
        { id: 'fill', pts: [[530, 469], [530, 382], [480, 382], [480, 330]], drive: 'fill', temp: 20 },
        { id: 'brewOut', pts: [[609, 186], [609, 168], [704, 168], [704, 222]], drive: 'brew', temp: 'brew' },
        { id: 'steamOut', pts: [[330, 186], [330, 166], [150, 166]], drive: 'steam', temp: 125, kind: 'steam' },
      ],
      extras: {
        solenoid: { cx: 530, cy: 418 },
        safety: { cx: 468, cy: 182 },
        levelProbe: [[440, 186], [440, 254]],
        tempProbe: [[642, 196], [642, 250]],
        steamGauge: true,
        pid: true,
      },
      comps: {
        steamBoiler: { box: [284, 180, 242, 156], label: [405, 176] },
        brewBoiler: { box: [560, 180, 98, 178], label: [609, 176] },
        heater: { box: [290, 296, 206, 30], label: [392, 345] },
        autofill: { box: [516, 396, 28, 44], label: [552, 440] },
        pid: { box: [532, 84, 108, 46], label: [586, 140] },
        steamGauge: { box: [386, 73, 68, 68], label: [420, 150] },
      },
    },

    single: {
      boilers: [
        {
          id: 'boiler', x: 520, y: 186, w: 140, h: 166, orient: 'v', level: 1, steamLevel: 0.8, // full for brewing, makes room only for steam
          temp: 'brew', steam: true, label: '锅炉',
          coils: [[[548, 348], [548, 236], [632, 236], [632, 348]]], heater: 'brew',
        },
      ],
      pipes: [
        { id: 'main', pts: [[494, 469], [590, 469], [590, 352]], drive: 'intake', temp: 20 },
        { id: 'brewOut', pts: [[642, 186], [642, 168], [704, 168], [704, 222]], drive: 'brew', temp: 'brew' },
        { id: 'steamOut', pts: [[546, 186], [546, 166], [150, 166]], drive: 'steam', temp: 125, kind: 'steam' },
      ],
      extras: {
        thermostats: [{ cx: 512, cy: 236, label: '冲煮 95°C' }, { cx: 512, cy: 280, label: '蒸汽 140°C' }],
        safety: { cx: 600, cy: 182 },
        pcb: { x: 296, y: 236, w: 128, h: 80 },
        steamGauge: false,
        pid: false,
        steamSwitch: true,
      },
      comps: {
        boiler: { box: [514, 180, 152, 178], label: [590, 176] },
        heater: { box: [540, 228, 100, 124], label: [590, 372] },
        thermostat: { box: [440, 222, 84, 72], label: [470, 310] },
        pcb: { box: [290, 230, 140, 92], label: [360, 336] },
      },
    },

    hx: {
      boilers: [
        {
          id: 'steamBoiler', x: 290, y: 186, w: 372, h: 170, orient: 'h', level: 0.6,
          temp: 123, steam: true, label: '蒸汽锅炉（大）',
          coils: [[[298, 344], [640, 344], [640, 330], [298, 330]]], heater: 'steam',
        },
      ],
      hxTube: { x: 360, y: 276, w: 258, h: 24 },
      pipes: [
        { id: 'main', pts: [[494, 469], [500, 469], [500, 380]], drive: 'intake', temp: 20 },
        { id: 'retA', pts: [[718, 282], [678, 282], [678, 380], [500, 380]], drive: 'siphon', temp: 82 },
        { id: 'retB', pts: [[500, 380], [372, 380], [372, 300]], drive: 'siphonMain', temp: 70 },
        { id: 'hxTube', pts: [[372, 288], [606, 288]], drive: 'siphonMain', temp: [70, 95], inner: true },
        { id: 'hxOut', pts: [[606, 282], [612, 282], [612, 168], [740, 168], [740, 188]], drive: 'siphonMain', temp: 95 },
        { id: 'fill', pts: [[548, 469], [548, 356]], drive: 'fill', temp: 20 },
        { id: 'brewOut', pts: [[740, 188], [740, 210], [712, 210], [712, 222]], drive: 'brew', temp: 'brew', inner: true },
        { id: 'steamOut', pts: [[320, 186], [320, 166], [150, 166]], drive: 'steam', temp: 123, kind: 'steam' },
      ],
      extras: {
        solenoid: { cx: 548, cy: 418 },
        safety: { cx: 468, cy: 182 },
        levelProbe: [[420, 186], [420, 266]],
        pressurestat: { x: 570, y: 168, w: 26, h: 18 },
        steamGauge: true,
        pid: false,
        e61: true,
      },
      comps: {
        steamBoiler: { box: [284, 180, 384, 182], label: [470, 176] },
        hx: { box: [354, 270, 270, 36], label: [490, 262] },
        thermosiphon: { box: [604, 160, 140, 230], label: [640, 400] },
        heater: { box: [292, 324, 356, 26], label: [470, 366] },
        autofill: { box: [534, 396, 28, 44], label: [572, 440] },
        pressurestat: { box: [562, 160, 42, 32], label: [583, 140] },
        steamGauge: { box: [386, 73, 68, 68], label: [420, 150] },
      },
    },

    thermoblock: {
      boilers: [],
      block: { x: 520, y: 232, w: 150, h: 104 },
      pipes: [
        { id: 'main', pts: [[494, 469], [532, 469], [532, 334]], drive: 'intake', temp: 20 },
        {
          id: 'serpentine',
          pts: [[532, 334], [532, 322], [656, 322], [656, 302], [534, 302], [534, 282], [656, 282], [656, 262], [534, 262], [534, 246], [662, 246]],
          drive: 'intake', temp: [20, 'brew'], radius: 7, inner: true,
        },
        { id: 'brewOut', pts: [[662, 246], [684, 246], [684, 168], [704, 168], [704, 222]], drive: 'brew', temp: 'brew' },
        { id: 'steamOut', pts: [[684, 198], [306, 198], [306, 166], [150, 166]], drive: 'steam', temp: 115, kind: 'steam' },
      ],
      extras: {
        blockCoils: [[[526, 312], [664, 312]], [[526, 272], [664, 272]]],
        pcb: { x: 318, y: 250, w: 136, h: 80 },
        steamGauge: false,
        pid: true,
      },
      comps: {
        thermoblock: { box: [514, 226, 162, 116], label: [595, 222] },
        heater: { box: [520, 266, 150, 52], label: [595, 356] },
        pcb: { box: [312, 244, 148, 92], label: [386, 350] },
        pid: { box: [532, 84, 108, 46], label: [586, 140] },
      },
    },
  };

  function layout(archId) {
    const a = ARCH_LAYOUTS[archId] || ARCH_LAYOUTS.dual;
    return {
      ...COMMON,
      arch: archId,
      boilers: a.boilers,
      hxTube: a.hxTube || null,
      block: a.block || null,
      pipes: [...COMMON_PIPES, ...a.pipes],
      extras: a.extras,
      comps: { ...COMMON_COMPS, ...a.comps },
    };
  }

  CM.layouts = { VIEW, layout };
})();
