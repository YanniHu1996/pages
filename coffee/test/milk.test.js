const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const CM = require('./helpers.js');

const steam = (params) => CM.milk.simulateSteam(params).result;

describe('heating', () => {
  test('200 g of milk reaches 62°C in about half a minute', () => {
    const r = steam({});
    assert.ok(r.time > 22 && r.time < 40, `time ${r.time}`);
    assert.ok(Math.abs(r.temp - 62) < 1.5);
  });

  test('weaker steam takes longer', () => {
    assert.ok(steam({ steamPressure: 0.8 }).time > steam({ steamPressure: 1.8 }).time);
  });

  test('condensed steam adds roughly 10% water', () => {
    const r = steam({});
    assert.ok(r.dilution > 7 && r.dilution < 13, `dilution ${r.dilution}`);
  });
});

describe('foam', () => {
  test('longer stretching makes more foam', () => {
    assert.ok(steam({ stretch: 9 }).expansion > steam({ stretch: 3 }).expansion);
  });

  test('a shallow tip makes big bubbles', () => {
    assert.ok(steam({ depth: 0.15 }).quality < steam({}).quality - 2);
  });

  test('a deep tip draws in no air', () => {
    assert.ok(steam({ depth: 1.7 }).expansion < 3);
  });

  test('stretching while hot coarsens the foam', () => {
    assert.ok(steam({ stretch: 20 }).quality < steam({ stretch: 9 }).quality);
  });

  test('the default recipe makes latte-art-ready microfoam', () => {
    const r = steam({});
    assert.ok(['heart', 'tulip'].includes(r.art), r.art);
    assert.equal(r.findings[0].level, 'good');
  });
});

describe('temperature and architecture', () => {
  test('scalded milk loses sweetness', () => {
    assert.ok(steam({ target: 78 }).sweetness < steam({ target: 62 }).sweetness - 4);
  });

  test('a single boiler caps the steam pressure', () => {
    const r = steam({ arch: 'single', steamPressure: 1.8 });
    assert.equal(r.capped, true);
    assert.ok(r.pressure <= 1.0);
  });
});
