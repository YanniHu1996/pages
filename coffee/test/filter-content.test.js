/* The filter story, the artwork and the part cards refer to each other by id. */
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const CM = require('./helpers.js');

for (const file of ['util.js', 'render/brewer-layouts.js', 'render/brew-director.js', 'ui/filter-content.js', 'ui/filter-advice.js']) {
  require(path.join(__dirname, '..', 'js', file));
}
CM.cup = { time: (s) => `${s} s` };

const { layout, surfaceHeight, bedHeight } = CM.brewerLayouts;
const { namesFor, part, storySteps, CHOICES } = CM.filterContent;
const { stateAt } = CM.brewDirector;

for (const method of CM.filter.ORDER) {
  describe(`${method} content`, () => {
    const { comps } = layout(method);

    test('every part on the drawing has a name and a card', () => {
      for (const id of Object.keys(comps)) {
        assert.ok(namesFor(method)[id], `name of ${id}`);
        assert.ok(part(method, id)?.role && part(method, id)?.how, `card of ${id}`);
      }
    });

    test('every story step points at parts that exist', () => {
      for (const step of storySteps(method)) {
        const ids = [step.focus, ...(step.marks || [])].filter(Boolean);
        assert.deepEqual(ids.filter((id) => !comps[id]), [], `step ${step.id}`);
        assert.ok(step.title && step.html && step.num);
      }
    });

    test('the stage state stays finite from start to end', () => {
      const sim = CM.filter.simulateBrew({ method });
      for (const f of [0, 0.01, 0.3, 0.7, 1]) {
        for (const press of [0, 1]) {
          const bad = Object.entries(stateAt(sim, f * sim.result.time, press)).filter(([, v]) => !Number.isFinite(v));
          assert.deepEqual(bad, []);
        }
      }
    });
  });
}

test('water rises above the bed with the amount poured and never leaves the paper', () => {
  const { cone } = layout('pourover');
  const heights = [0, 20, 60, 130, 500].map((pool) => surfaceHeight(15, pool, cone));
  assert.equal(Math.round(heights[0]), Math.round(bedHeight(15)));
  assert.deepEqual(heights, [...heights].sort((a, b) => a - b));
  assert.ok(heights[4] < cone.apex - cone.top);
});

test('there is a line of advice for choosing every method', () => {
  for (const id of CM.chain.METHOD_IDS) assert.ok(CHOICES[id]?.suits, id);
});

describe('findings', () => {
  const { DEFAULTS, merge, withMethod, run } = CM.chain;
  const ids = (patch, method = 'pourover') => CM.filterAdvice.findings(run(merge(withMethod(DEFAULTS, method), patch))).map((f) => f.id);

  test('a normal brew is praised, mistakes are named', () => {
    assert.deepEqual(ids({}), ['good']);
    assert.ok(ids({ brew: { pourover: { temp: 79 } } }).includes('under'));
    assert.ok(ids({ grind: { gap: 280 } }).includes('clogged'));
    assert.ok(ids({ roast: { days: 180 } }).includes('stale'));
    assert.ok(ids({ water: { hardness: 300, alkalinity: 220 } }).includes('hard'));
  });

  test('always says something, serious problems first', () => {
    for (const method of CM.filter.ORDER) assert.ok(ids({}, method).length > 0);
    const list = CM.filterAdvice.findings(run(merge(DEFAULTS, { roast: { days: 1 }, brew: { pourover: { bloomTime: 0, pours: 1, pourRate: 10 } } })));
    assert.equal(list[0].level, 'bad');
  });
});
