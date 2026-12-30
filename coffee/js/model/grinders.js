/* Catalogue of the four grinder types: constants the grind model needs, and
   the facts shown in the comparison table. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});

  const TYPES = Object.freeze({
    conical: {
      id: 'conical',
      name: '锥刀',
      short: '圆锥形的内刀在环形外刀里转，豆子靠重力往下走，越走缝越窄。',
      rpm: { min: 200, max: 700, def: 400, step: 10 },
      diameter: 63, // mm, outer burr
      rate: 1.25, // g/s at a 300 μm setting and the default rpm
      sigma: 0.36, // log-normal width of the main peak
      fines: 0.18, // fines share at 300 μm, medium roast
      heatShare: 0.5, // part of the grinding work that stays in the coffee
      retention: 0.5, // g at 300 μm without static
      rows: {
        cut: '先碎后磨：上部螺旋大齿咬碎，下部细齿磨细',
        speed: '300–600 转/分（带减速箱）',
        even: '较好，细粉略多，口感通常更醇厚',
        heat: '低',
        retention: '少，约 0.3–1 g',
        noise: '低沉、较安静',
        use: '家用意式、一机多用、单份研磨',
      },
      psdNote: '主峰集中，但细粉峰明显。慢转、垂直出粉，温升低、残粉少，家用意式磨豆机里最常见。',
    },
    flat: {
      id: 'flat',
      name: '平刀',
      short: '两片环形刀盘面对面，下刀高速旋转，离心力把豆子从中心甩向边缘。',
      rpm: { min: 600, max: 1800, def: 1350, step: 50 },
      diameter: 64,
      rate: 2.1,
      sigma: 0.28,
      fines: 0.155,
      heatShare: 0.55,
      retention: 1.1,
      rows: {
        cut: '由内向外：内圈粗齿破碎，外圈细齿定粒径',
        speed: '900–1500 转/分（电机直驱）',
        even: '最好，主峰更窄，风味通常更清晰',
        heat: '中等，连续出杯时明显',
        retention: '偏多，约 0.5–2 g（水平腔体）',
        noise: '高频、较响',
        use: '咖啡馆、追求清晰风味的意式和手冲',
      },
      psdNote: '主峰最窄，粗细更一致。代价是转速高、发热和噪音更大，水平的磨腔也更容易存粉。',
    },
    hand: {
      id: 'hand',
      name: '手摇',
      short: '缩小版的锥刀，由你的手臂当电机，轴承决定稳不稳。',
      rpm: { min: 40, max: 140, def: 90, step: 5 },
      diameter: 48,
      rate: 0.36,
      sigma: 0.385,
      fines: 0.185,
      heatShare: 0.3,
      retention: 0.15,
      rows: {
        cut: '同锥刀，刀盘更小',
        speed: '60–120 转/分（看你手速）',
        even: '好的手摇接近电动锥刀；轴心晃动的会差很多',
        heat: '最低',
        retention: '极少，约 0.1–0.2 g',
        noise: '几乎无声',
        use: '手冲、旅行、一次一杯',
      },
      psdNote: '刀盘和锥刀同理，但轴更长、更容易晃，主峰略宽。同样的钱，手摇省下电机和外壳，刀盘往往更好。',
    },
    blade: {
      id: 'blade',
      name: '桨叶',
      short: '像搅拌机：刀片高速打碎豆子，没有间隙，粗细只看打多久。',
      rpm: { min: 12000, max: 26000, def: 20000, step: 500 },
      diameter: 62,
      rate: 0,
      sigma: 0.74,
      fines: 0.1,
      heatShare: 1,
      retention: 0.4,
      rows: {
        cut: '随机撞击，被打中几次全凭运气',
        speed: '15000–25000 转/分',
        even: '最差：粉末和大块同时存在',
        heat: '高，打得越久越烫',
        retention: '粘在杯壁和刀下，约 0.3–0.5 g',
        noise: '刺耳',
        use: '磨香料，或对咖啡要求不高时应急',
      },
      psdNote: '没有刀盘间隙来“筛”大小，曲线又矮又宽：同一杯里既有过萃的粉末，也有欠萃的大块。',
    },
  });

  const ORDER = Object.freeze(['conical', 'flat', 'hand', 'blade']);

  CM.grinders = { TYPES, ORDER };
  if (typeof module !== 'undefined') module.exports = CM.grinders;
})();
