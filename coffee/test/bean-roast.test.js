const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const CM = require('./helpers.js');

const B = CM.bean;
const R = CM.roast;
const ascending = (xs) => xs.every((x, i) => i === 0 || x > xs[i - 1]);
const descending = (xs) => ascending([...xs].reverse());
const roast = (p) => R.simulateRoast(p).result;

describe('bean profile', () => {
  test('higher farms give denser, brighter, sweeter beans', () => {
    const ps = [900, 1400, 1900].map((altitude) => B.profile({ variety: 'caturra', altitude, process: 'washed' }));
    for (const key of ['density', 'acid', 'sweet']) assert.ok(ascending(ps.map((p) => p[key])), key);
  });

  test('natural is fruitier and heavier than washed, washed is brighter', () => {
    const w = B.profile({ variety: 'heirloom', altitude: 1900, process: 'washed' });
    const n = B.profile({ variety: 'heirloom', altitude: 1900, process: 'natural' });
    assert.ok(n.body > w.body && n.notes.berry > w.notes.berry && w.acid > n.acid);
  });

  test('robusta carries about twice the caffeine and little acidity', () => {
    const r = B.profile({ variety: 'robusta', altitude: 600, process: 'natural' });
    const a = B.profile({ variety: 'bourbon', altitude: 1200, process: 'natural' });
    assert.ok(r.caffeine > a.caffeine * 1.6 && r.acid < a.acid / 2);
  });

  test('arabica origins sit in the climate arabica grows in, robusta in a warmer one', () => {
    for (const o of B.ORIGINS) {
      const { temp } = B.climate(o.altitude);
      const [lo, hi] = o.variety === 'robusta' ? [22, 30] : [16, 24];
      assert.ok(temp >= lo && temp <= hi, `${o.id} ${temp} °C`);
    }
  });

  test('every origin preset is valid and bad input falls back', () => {
    for (const o of B.ORIGINS) {
      const p = B.normalize(o);
      assert.deepEqual([p.variety, p.altitude, p.process], [o.variety, o.altitude, o.process], o.id);
    }
    assert.equal(B.normalize({ variety: 'x', altitude: 'y', process: null }).variety, B.DEFAULTS.variety);
  });
});

describe('roast curve', () => {
  const sim = R.simulateRoast({});
  const e = sim.events;

  test('milestones come in order at realistic times', () => {
    assert.ok(e.turning.t > 40 && e.turning.t < 120, `turning ${e.turning.t}`);
    assert.ok(e.yellow.t > 200 && e.yellow.t < 360, `yellow ${e.yellow.t}`);
    assert.ok(e.crack.t > 400 && e.crack.t < 640, `crack ${e.crack.t}`);
    assert.ok(e.drop.t > e.crack.t && sim.result.time < 780);
  });

  test('the default is a medium roast with a normal weight loss', () => {
    const { degree, weightLoss, dtr } = sim.result;
    assert.ok(degree > 0.35 && degree < 0.6, `degree ${degree}`);
    assert.ok(weightLoss > 13 && weightLoss < 17.5, `loss ${weightLoss}`);
    assert.ok(dtr > 12 && dtr < 25, `dtr ${dtr}`);
  });

  test('the probe dips to a turning point, then rises', () => {
    const at = (t) => R.sampleAt(sim, t).probe;
    assert.ok(at(0) > at(e.turning.t) && at(e.turning.t) < at(e.yellow.t));
  });

  test('moisture only falls and colour only darkens', () => {
    const s = sim.samples.filter((_, i) => i % 40 === 0);
    assert.ok(s.every((x, i) => i === 0 || (x.moisture <= s[i - 1].moisture && x.degree >= s[i - 1].degree)));
  });

  test('longer development and more heat roast darker', () => {
    assert.ok(ascending([30, 80, 140, 220].map((development) => roast({ development }).degree)));
    assert.ok(roast({ heat: 88 }).time < roast({ heat: 70 }).time);
  });

  test('dense beans take longer to crack', () => {
    const t = (density) => R.simulateRoast({}, { density }).events.crack.t;
    assert.ok(t(740) > t(660));
  });

  test('paramsFor finds settings for a wanted degree', () => {
    for (const want of [0.15, 0.45, 0.85]) {
      const got = roast(R.paramsFor(want)).degree;
      assert.ok(Math.abs(got - want) < 0.04, `${want} → ${got}`);
    }
  });

  test('mistakes show up as defects', () => {
    assert.ok(roast({ charge: 228, heat: 98 }).defects.scorch > 0.3);
    assert.ok(roast({ heat: 52, ease: 45 }).defects.baked > 0.3);
    assert.ok(roast({ development: 15 }).defects.under > 0.3);
    const good = sim.result.defects;
    assert.ok(Math.max(good.scorch, good.baked, good.under) < 0.1, JSON.stringify(good));
  });

  test('a stalled roast still ends', () => {
    const s = R.simulateRoast({ heat: 40, ease: 60, charge: 150 });
    assert.ok(s.result.time <= R.MAX_TIME && Number.isFinite(s.result.degree));
  });
});

describe('roast chemistry', () => {
  test('acid falls, bitter rises, sweetness peaks in between', () => {
    const at = [0.05, 0.42, 0.95].map(R.chemistry);
    assert.ok(descending(at.map((c) => c.acid)));
    assert.ok(ascending(at.map((c) => c.bitter)));
    assert.ok(at[1].sweet > at[0].sweet && at[1].sweet > at[2].sweet);
  });
});

describe('freshness', () => {
  const f = (days, storage = 'valve', degree = 0.4) => R.freshness({ days, storage, degree });

  test('gas and aroma fade; an open bag fades fastest, a freezer slowest', () => {
    assert.ok(descending([1, 7, 20, 60].map((d) => f(d).co2)));
    assert.ok(descending([1, 7, 20, 60].map((d) => f(d).aroma)));
    assert.ok(f(20, 'open').aroma < f(20).aroma && f(20).aroma < f(20, 'freezer').aroma);
  });

  test('dark beans lose gas faster', () => {
    assert.ok(f(7, 'valve', 0.9).co2 < f(7, 'valve', 0.1).co2);
  });

  test('stages go from too fresh to stale', () => {
    assert.deepEqual([1, 12, 120].map((d) => f(d).stage), ['gassy', 'peak', 'stale']);
  });
});
