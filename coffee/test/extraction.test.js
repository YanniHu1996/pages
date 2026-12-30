const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const CM = require('./helpers.js');

const { simulateShot, sampleAt, operatingPoint, viscosity } = CM.extraction;
const shot = (params) => simulateShot(params).result;

describe('classic recipe calibration', () => {
  const r = shot({});

  test('yields about a 1:2 double shot', () => {
    assert.ok(r.yield > 32 && r.yield < 40, `yield ${r.yield}`);
  });

  test('lands inside the ideal extraction box', () => {
    assert.ok(r.ey >= 18 && r.ey <= 22, `ey ${r.ey}`);
    assert.ok(r.tds >= 8 && r.tds <= 12, `tds ${r.tds}`);
  });

  test('first drops appear a few seconds after pre-infusion starts', () => {
    assert.ok(r.firstDrop > 5 && r.firstDrop < 10, `firstDrop ${r.firstDrop}`);
  });

  test('reaches the OPV pressure and shows no channelling', () => {
    assert.equal(r.peakPressure, 9);
    assert.equal(r.channel, 0);
  });
});

describe('grind size', () => {
  test('finer grind slows the flow', () => {
    const sizes = [200, 250, 280, 320, 380];
    const flows = sizes.map((g) => shot({ grind: g }).avgFlow);
    const sorted = [...flows].sort((a, b) => a - b);
    assert.deepEqual(flows, sorted);
  });

  test('very coarse grind cannot build full pressure (pump-limited)', () => {
    const r = shot({ grind: 430 });
    assert.ok(r.peakPressure < 8, `peak ${r.peakPressure}`);
    assert.ok(r.avgFlow > 2.6, `flow ${r.avgFlow}`);
  });

  test('very fine grind chokes the machine', () => {
    const r = shot({ grind: 170 });
    assert.ok(r.yield < 12, `yield ${r.yield}`);
  });
});

describe('temperature', () => {
  test('hotter water extracts more', () => {
    assert.ok(shot({ temp: 97 }).ey > shot({ temp: 93 }).ey);
    assert.ok(shot({ temp: 93 }).ey > shot({ temp: 88 }).ey);
  });

  test('water viscosity falls as temperature rises', () => {
    assert.ok(viscosity(95) < viscosity(85));
    assert.ok(Math.abs(viscosity(20) - 1.0e-3) < 0.05e-3);
  });
});

describe('time, dose and roast', () => {
  test('longer shots give more liquid and higher EY but lower TDS', () => {
    const a = shot({ time: 22 });
    const b = shot({ time: 36 });
    assert.ok(b.yield > a.yield && b.ey > a.ey && b.tds < a.tds);
  });

  test('a bigger dose slows the shot', () => {
    assert.ok(shot({ dose: 21 }).avgFlow < shot({ dose: 16 }).avgFlow);
  });

  test('dark roasts are easier to extract than light roasts', () => {
    assert.ok(shot({ roast: 1 }).ey > shot({ roast: 0 }).ey);
  });
});

describe('pressure and channelling', () => {
  test('low pressure gives a slow, weak shot', () => {
    const r = shot({ pressure: 4 });
    assert.ok(r.yield < 20, `yield ${r.yield}`);
  });

  test('fine grind + high pressure + no pre-infusion causes channelling', () => {
    const r = shot({ grind: 200, pressure: 12, preinfusion: 0, dose: 15 });
    assert.ok(r.channel > 0.5, `channel ${r.channel}`);
  });

  test('pre-infusion lowers the channelling risk', () => {
    const base = { grind: 220, pressure: 11 };
    const without = CM.extraction.channelRisk({ ...CM.extraction.DEFAULTS, ...base, preinfusion: 0 });
    const withPre = CM.extraction.channelRisk({ ...CM.extraction.DEFAULTS, ...base, preinfusion: 8 });
    assert.ok(withPre < without);
  });
});

describe('architectures', () => {
  test('a single boiler drifts more in temperature than a dual boiler', () => {
    const single = shot({ arch: 'single' });
    const dual = shot({ arch: 'dual' });
    assert.ok(single.tempMax - single.tempMin > dual.tempMax - dual.tempMin + 2);
  });

  test('a thermoblock starts with a temperature dip', () => {
    const r = shot({ arch: 'thermoblock' });
    assert.ok(r.tempMin < 93 - 3, `min ${r.tempMin}`);
  });
});

describe('timeline', () => {
  const { samples, result } = simulateShot({});

  test('weight never decreases and ends at the reported yield', () => {
    const drops = samples.filter((s, i) => i > 0 && s.weight < samples[i - 1].weight - 1e-9);
    assert.deepEqual(drops, []);
    assert.ok(Math.abs(samples[samples.length - 1].weight - result.yield) < 0.2);
  });

  test('sampleAt interpolates between samples', () => {
    const mid = sampleAt(samples, 15.05);
    const a = sampleAt(samples, 15.0);
    const b = sampleAt(samples, 15.1);
    assert.ok(mid.weight >= a.weight && mid.weight <= b.weight);
  });

  test('out-of-range inputs are clamped, not propagated', () => {
    const r = simulateShot({ grind: 9999, temp: 'hot', dose: -3 });
    assert.equal(r.params.grind, 500);
    assert.equal(r.params.temp, 93);
    assert.equal(r.params.dose, 14);
  });
});

describe('operating point', () => {
  test('coarser grind moves the operating point to lower pressure', () => {
    assert.ok(operatingPoint(450, 9).pressure < operatingPoint(280, 9).pressure);
    assert.equal(operatingPoint(450, 9).pumpLimited, true);
    assert.equal(operatingPoint(280, 9).pumpLimited, false);
  });
});

describe('stop by weight', () => {
  test('stops close to the target weight', () => {
    for (const target of [30, 36, 45]) {
      const r = shot({ stopYield: target });
      assert.ok(Math.abs(r.yield - target) < 1.6, `target ${target}, got ${r.yield}`);
      assert.equal(r.stoppedBy, 'yield');
    }
  });

  test('at a fixed weight, finer grind takes longer and extracts more', () => {
    const coarse = shot({ grind: 320, stopYield: 36 });
    const fine = shot({ grind: 250, stopYield: 36 });
    assert.ok(fine.shotTime > coarse.shotTime);
    assert.ok(fine.ey > coarse.ey);
  });

  test('a choked shot hits the time cap instead', () => {
    const r = shot({ grind: 160, stopYield: 36 });
    assert.equal(r.stoppedBy, 'time');
    assert.ok(r.yield < 36);
  });

  test('stopping by time reports the set time', () => {
    const r = shot({ time: 30 });
    assert.equal(r.stoppedBy, 'time');
    assert.equal(r.shotTime, 30);
  });
});
