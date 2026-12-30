/* The roasting story, its artwork and its part cards refer to each other by id. */
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const CM = require('./helpers.js');

for (const file of ['util.js', 'render/roaster-layouts.js', 'render/roast-director.js', 'ui/roast-content.js']) {
  require(path.join(__dirname, '..', 'js', file));
}

const { KINDS, namesFor, part, storySteps, momentText, findings, storageNotes } = CM.roastContent;
const { layout } = CM.roasterLayouts;
const { PHASES, PLANS, stateAt, waiting, dropping } = CM.roastDirector;

for (const kind of Object.keys(KINDS)) {
  describe(`${kind} roaster`, () => {
    const { comps } = layout(kind);
    const { usual, dark } = PLANS[kind];

    test('every part on the drawing has a name and a card', () => {
      for (const id of Object.keys(comps)) {
        assert.ok(namesFor(kind)[id], `name of ${id}`);
        assert.ok(part(kind, id)?.role && part(kind, id)?.how, `card of ${id}`);
      }
    });

    test('every story step uses parts and phases that exist', () => {
      for (const step of storySteps(kind)) {
        const ids = [step.focus, ...(step.marks || [])].filter(Boolean);
        assert.deepEqual(ids.filter((id) => !comps[id]), [], `step ${step.id}`);
        assert.ok(PHASES[step.phase], `phase of ${step.id}`);
      }
    });

    test('its roast plans are sound, and only the dark one reaches second crack', () => {
      const a = CM.roast.simulateRoast(usual);
      const b = CM.roast.simulateRoast(dark);
      for (const s of [a, b]) assert.equal(Math.max(...Object.values(s.result.defects)), 0);
      assert.ok(!a.events.crack2 && b.events.crack2);
    });
  });
}

describe('machine state', () => {
  const sim = CM.roast.simulateRoast({});

  test('stays finite from charge to cooling', () => {
    const states = [waiting(sim), ...[0, 200, 505, sim.result.time].map((t) => stateAt(sim, t)), dropping(sim, 1)];
    for (const s of states) for (const [k, v] of Object.entries(s)) assert.ok(Number.isFinite(v), k);
  });

  test('cracking is silent before first crack and loud just after', () => {
    assert.equal(stateAt(sim, sim.events.crack.t - 30).crack, 0);
    assert.ok(stateAt(sim, sim.events.crack.t + 25).crack > 0.8);
  });
});

describe('texts', () => {
  test('every moment of a roast has something to say', () => {
    const sim = CM.roast.simulateRoast({ development: 220, ease: 8 });
    const titles = new Set();
    for (let t = 0; t <= sim.result.time; t += 5) titles.add(momentText(sim, t).title);
    assert.ok(titles.size >= 7, [...titles].join());
  });

  test('findings name the mistake, and praise a clean roast', () => {
    const title = (p) => findings(CM.roast.simulateRoast(p)).map((f) => f.title).join();
    assert.match(title({ charge: 228, heat: 98 }), /烫焦/);
    assert.match(title({ heat: 55, ease: 42, development: 130 }), /烘闷/);
    assert.match(title({ development: 15 }), /没烘透/);
    assert.match(title({}), /正常/);
  });

  test('every way of storing has a note', () => {
    for (const id of Object.keys(CM.roast.STORAGE)) assert.ok(storageNotes[id]);
  });
});
