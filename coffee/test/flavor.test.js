const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const CM = require('./helpers.js');

const analyze = (params) => CM.flavor.analyze(CM.extraction.simulateShot(params));

describe('taste', () => {
  test('a balanced shot is sweetest', () => {
    const balanced = analyze({}).taste;
    const sour = analyze({ grind: 420 }).taste;
    const bitter = analyze({ time: 44 }).taste;
    assert.ok(balanced.sweet > sour.sweet && balanced.sweet > bitter.sweet);
  });

  test('under-extraction tastes sour, over-extraction tastes bitter', () => {
    assert.ok(analyze({ grind: 420 }).taste.sour > analyze({}).taste.sour);
    assert.ok(analyze({ time: 44 }).taste.bitter > analyze({}).taste.bitter);
  });

  test('channelling adds astringency', () => {
    const ch = analyze({ grind: 200, pressure: 12, preinfusion: 0, dose: 15 }).taste;
    assert.ok(ch.astringent > 5, `astringent ${ch.astringent}`);
  });
});

describe('diagnosis', () => {
  test('the classic recipe is reported as balanced', () => {
    assert.equal(analyze({}).findings[0].level, 'good');
  });

  test('a gusher is called out with the low pressure', () => {
    const titles = analyze({ grind: 430 }).findings.map((f) => f.title).join(' ');
    assert.match(titles, /压力/);
    assert.match(titles, /流速过快/);
  });

  test('a choked shot is called out', () => {
    const titles = analyze({ grind: 175 }).findings.map((f) => f.title).join(' ');
    assert.match(titles, /流速过慢/);
  });
});

describe('crema', () => {
  test('low pressure gives thin crema', () => {
    assert.ok(analyze({ pressure: 4 }).crema.thickness < analyze({}).crema.thickness);
  });

  test('colour is an rgb() string', () => {
    assert.match(analyze({}).crema.color, /^rgb\(\d+, \d+, \d+\)$/);
  });
});
