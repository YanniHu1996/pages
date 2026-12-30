/* Heating architectures: data shared by the model (temperature behaviour,
   steam capacity) and the UI (names, comparison table). */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});

  const ARCHS = {
    single: {
      id: 'single',
      name: '单锅炉',
      en: 'Single boiler',
      short: '一个锅炉轮流负责冲煮和蒸汽',
      steamCap: 1.0, // bar, after switching to steam mode
      steamDryness: 0.88,
      steamWait: 45, // s to go from brew temperature to steam temperature
      tempNote: '温控器有回差，锅炉里的水被抽走后冷水补进来，萃取过程中水温一路下滑。',
      // Brew water temperature offset (°C) at time t after the pump starts.
      tempOffset: (t) => 1.2 - 0.16 * t,
      rows: {
        stability: '差：±3–5°C，需“温度冲浪”',
        simultaneous: '不能，冲煮后要等 30–60 秒升温到蒸汽档',
        warmup: '约 5–10 分钟',
        steam: '弱且会衰减',
        cost: '低',
      },
    },
    hx: {
      id: 'hx',
      name: '热交换 HX',
      en: 'Heat exchanger',
      short: '一个大蒸汽锅炉，冲煮水走穿过锅炉的铜管被“隔水加热”',
      steamCap: 1.4,
      steamDryness: 0.95,
      steamWait: 0,
      tempNote: '换热管里的水闲置时会被 120°C 以上的锅炉加热过头，所以先冲一点水“冷却冲洗”。这里假设已经冲洗过：开头略高，随后被新水拉回。',
      tempOffset: (t) => 4.5 * Math.exp(-t / 5) - 1.2 * (1 - Math.exp(-t / 12)),
      rows: {
        stability: '中：开头偏高，靠冷却冲洗和经验',
        simultaneous: '能',
        warmup: '约 20–30 分钟（E61 冲煮头要热透）',
        steam: '强',
        cost: '中',
      },
    },
    dual: {
      id: 'dual',
      name: '双锅炉',
      en: 'Dual boiler',
      short: '冲煮锅炉和蒸汽锅炉各管各的，各自 PID 控温',
      steamCap: 2.0,
      steamDryness: 0.97,
      steamWait: 0,
      tempNote: 'PID 不停微调加热功率，冲煮锅炉的温度几乎是一条直线。',
      tempOffset: (t) => 0.25 * Math.sin(t * 0.9) - 0.15 * Math.min(1, t / 20),
      rows: {
        stability: '好：±0.5°C',
        simultaneous: '能',
        warmup: '约 15–25 分钟',
        steam: '强且稳定',
        cost: '高',
      },
    },
    thermoblock: {
      id: 'thermoblock',
      name: '快速加热块',
      en: 'Thermoblock',
      short: '没有锅炉，水流过一块内嵌电热丝的金属块，边流边加热',
      steamCap: 0.9,
      steamDryness: 0.72,
      steamWait: 15,
      tempNote: '加热块热容小，刚开始出水时温度会掉一截，控制器加大功率后再慢慢追回来。',
      tempOffset: (t) => -4.2 * (t / 4) * Math.exp(1 - t / 4) - 0.8 * Math.min(1, t / 15),
      rows: {
        stability: '一般：起步掉温，随后回升',
        simultaneous: '通常不能',
        warmup: '约 1 分钟',
        steam: '湿、弱',
        cost: '低',
      },
    },
  };

  const ORDER = ['single', 'hx', 'dual', 'thermoblock'];

  /** Brew water temperature at the puck for an architecture. */
  function brewTemp(archId, setTemp, t) {
    const arch = ARCHS[archId] || ARCHS.dual;
    return setTemp + arch.tempOffset(Math.max(0, t));
  }

  CM.architectures = { ARCHS, ORDER, brewTemp };
  if (typeof module !== 'undefined') module.exports = CM.architectures;
})();
