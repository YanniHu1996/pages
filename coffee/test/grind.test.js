const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const CM = require('./helpers.js');

const G = CM.grind;
const { ORDER } = CM.grinders;
const run = (params) => G.simulateGrind(params).result;
const ascending = (xs) => xs.every((x, i) => i === 0 || x > xs[i - 1]);
const descending = (xs) => ascending([...xs].reverse());

describe('default grind calibration', () => {
  const r = run({});

  test('lands in the espresso range with a realistic share of fines', () => {
    assert.ok(r.d50 > 230 && r.d50 < 350, `d50 ${r.d50}`);
    assert.ok(r.fines > 12 && r.fines < 25, `fines ${r.fines}`);
  });

  test('grinds 18 g in a realistic time and heats it a little', () => {
    assert.ok(r.time > 9 && r.time < 20, `time ${r.time}`);
    assert.ok(r.tempRise > 5 && r.tempRise < 25, `tempRise ${r.tempRise}`);
  });
});

describe('particle size distribution', () => {
  for (const type of ORDER) {
    test(`${type}: mass adds up to one and percentiles are ordered`, () => {
      const { psd, result } = G.simulateGrind({ type });
      const total = psd.reduce((s, b) => s + b.mass, 0);
      assert.ok(Math.abs(total - 1) < 1e-9, `total ${total}`);
      assert.ok(result.d10 < result.d50 && result.d50 < result.d90);
    });
  }

  test('is bimodal at an espresso setting: a fines peak and a main peak', () => {
    const { psd } = G.simulateGrind({});
    const peaks = psd.filter((b, i) => i > 0 && i < psd.length - 1
      && b.density > psd[i - 1].density && b.density > psd[i + 1].density);
    assert.equal(peaks.length, 2);
    assert.ok(peaks[0].d < 100 && peaks[1].d > 200, peaks.map((p) => p.d).join());
  });

  test('under, ideal and over shares add up to 100 %', () => {
    for (const type of ORDER) {
      const r = run({ type });
      assert.ok(Math.abs(r.under + r.ideal + r.over - 100) < 0.2);
    }
  });
});

describe('burr gap', () => {
  const rs = [150, 300, 500, 800, 1100].map((gap) => run({ gap }));

  test('a wider gap gives coarser coffee with fewer fines', () => {
    assert.ok(ascending(rs.map((r) => r.d50)));
    assert.ok(descending(rs.map((r) => r.fines)));
  });

  test('a wider gap grinds faster and cooler', () => {
    assert.ok(descending(rs.map((r) => r.time)));
    assert.ok(descending(rs.map((r) => r.tempRise)));
  });

  test('gapForD50 inverts the model', () => {
    for (const type of ['conical', 'flat', 'hand']) {
      for (const target of [280, 700]) {
        const gap = G.gapForD50(target, { type });
        const { d50 } = run({ type, gap });
        assert.ok(Math.abs(d50 - target) < 12, `${type} ${target} → ${d50}`);
      }
    }
  });
});

describe('grinder types at the same median size', () => {
  const at = (type) => run({ type, gap: G.gapForD50(400, { type }) });
  const blade = run({ type: 'blade', seconds: 24 });

  test('evenness: flat beats conical, a blade is far worse', () => {
    assert.ok(at('flat').span < at('conical').span);
    assert.ok(at('conical').span < at('hand').span);
    assert.ok(blade.span > at('hand').span * 1.5);
    assert.ok(blade.ideal < at('hand').ideal);
  });

  test('a hand grinder is slowest and coolest', () => {
    assert.ok(at('hand').time > at('conical').time * 2);
    assert.ok(at('conical').time > at('flat').time);
    assert.ok(at('hand').tempRise < at('conical').tempRise);
  });

  test('edge speed follows rpm and burr diameter', () => {
    assert.ok(at('hand').edgeSpeed < 0.5);
    assert.ok(at('flat').edgeSpeed > at('conical').edgeSpeed);
    assert.ok(blade.edgeSpeed > 30);
  });

  test('turning a hand grinder for espresso needs a plausible torque', () => {
    const { torque } = run({ type: 'hand', gap: G.gapForD50(280, { type: 'hand' }) });
    assert.ok(torque > 0.5 && torque < 3, `torque ${torque}`);
  });
});

describe('blade grinder', () => {
  test('only time controls the size', () => {
    const rs = [5, 10, 20, 40].map((seconds) => run({ type: 'blade', seconds }));
    assert.ok(descending(rs.map((r) => r.d50)));
    assert.ok(ascending(rs.map((r) => r.fines)));
    assert.ok(ascending(rs.map((r) => r.tempRise)));
    assert.equal(run({ type: 'blade', gap: 200 }).d50, run({ type: 'blade', gap: 900 }).d50);
    assert.equal(run({ type: 'blade', seconds: 12 }).time, 12);
  });
});

describe('beans and burr condition', () => {
  test('darker beans shatter into more fines', () => {
    assert.ok(run({ roast: 0.9 }).fines > run({ roast: 0.1 }).fines);
  });

  test('worn burrs are slower, hotter and less even', () => {
    const fresh = run({ wear: 0 });
    const worn = run({ wear: 1 });
    assert.ok(worn.span > fresh.span);
    assert.ok(worn.time > fresh.time);
    assert.ok(worn.tempRise > fresh.tempRise);
  });

  test('a spritz of water cuts static and retention', () => {
    const dry = run({ rdt: 0 });
    const wet = run({ rdt: 12 });
    assert.ok(wet.static < dry.static * 0.5);
    assert.ok(wet.retention < dry.retention);
  });
});

describe('geometry helpers', () => {
  test('halving the size doubles the surface and gives eight times the pieces', () => {
    assert.ok(Math.abs(G.surfacePerGram(150) / G.surfacePerGram(300) - 2) < 1e-9);
    assert.ok(Math.abs(G.piecesPerGram(150) / G.piecesPerGram(300) - 8) < 1e-9);
  });

  test('a particle twice the target size is under-extracted, half is over', () => {
    assert.ok(G.particleEY(600, 300) < 16);
    assert.ok(Math.abs(G.particleEY(300, 300) - 20) < 0.5);
    assert.ok(G.particleEY(150, 300) > 24);
  });
});

describe('brew methods', () => {
  test('the best match follows the median size', () => {
    const best = (target) => run({ type: 'flat', gap: G.gapForD50(target, { type: 'flat' }) }).methods[0].id;
    assert.equal(best(285), 'espresso');
    assert.equal(best(740), 'pourover');
    assert.equal(best(1080), 'frenchpress');
  });

  test('a blade grinder never scores as well as burrs', () => {
    const blade = run({ type: 'blade', seconds: 12 });
    const flat = run({ type: 'flat', gap: G.gapForD50(blade.d50, { type: 'flat' }) });
    assert.ok(blade.methods[0].score < flat.methods[0].score);
  });
});

describe('progress over time', () => {
  for (const type of ORDER) {
    test(`${type}: starts empty, only grows, ends with the full dose`, () => {
      const sim = G.simulateGrind({ type });
      const end = sim.result.time;
      const ground = [0, 0.25, 0.5, 0.75, 1].map((f) => G.progressAt(sim, f * end).ground);
      assert.equal(ground[0], 0);
      assert.ok(ascending(ground));
      assert.ok(Math.abs(ground[4] - sim.params.dose) < 1e-6);
      assert.ok(Math.abs(G.progressAt(sim, end).tempRise - sim.result.tempRise) < 0.1);
    });
  }
});

describe('input handling', () => {
  test('bad values fall back or are clamped, and the input is untouched', () => {
    const input = Object.freeze({ type: 'nope', gap: 'x', dose: 999, rpm: NaN, roast: -3 });
    const { params } = G.simulateGrind(input);
    assert.equal(params.type, 'conical');
    assert.equal(params.gap, G.DEFAULTS.gap);
    assert.equal(params.dose, G.LIMITS.dose[1]);
    assert.equal(params.rpm, CM.grinders.TYPES.conical.rpm.def);
    assert.equal(params.roast, 0);
  });

  test('rpm is limited per grinder type', () => {
    assert.equal(G.simulateGrind({ type: 'hand', rpm: 9000 }).params.rpm, CM.grinders.TYPES.hand.rpm.max);
  });
});

describe('advice', () => {
  const ids = (params) => CM.grindAdvice.findings(G.simulateGrind(params)).map((f) => f.id);

  test('names the problem that matters', () => {
    assert.ok(ids({ type: 'blade' }).includes('uneven'));
    assert.ok(ids({ wear: 1 }).includes('worn'));
    assert.ok(ids({ roast: 0.95, gap: 160 }).includes('static'));
    assert.ok(!ids({ rdt: 12 }).includes('static'));
  });

  test('always says something', () => {
    for (const type of ORDER) assert.ok(ids({ type }).length > 0);
  });
});
