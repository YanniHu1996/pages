/* The story, the artwork and the part cards refer to each other by id. */
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const CM = require('./helpers.js');

for (const file of ['util.js', 'render/grinder-layouts.js', 'ui/grinder-content.js']) {
  require(path.join(__dirname, '..', 'js', file));
}

const { ORDER, TYPES } = CM.grinders;
const { layout } = CM.grinderLayouts;
const { storySteps, namesFor, part, methodNotes } = CM.grinderContent;

for (const type of ORDER) {
  describe(`${type} content`, () => {
    const { comps } = layout(type);

    test('every part on the drawing has a name and a card', () => {
      for (const id of Object.keys(comps)) {
        assert.ok(namesFor(type)[id], `name of ${id}`);
        assert.ok(part(type, id)?.role && part(type, id)?.how, `card of ${id}`);
      }
    });

    test('every story step points at parts that exist', () => {
      for (const step of storySteps(type)) {
        const ids = [step.focus, ...(step.marks || [])].filter(Boolean);
        assert.deepEqual(ids.filter((id) => !comps[id]), [], `step ${step.id}`);
        assert.ok(step.title && step.html && step.num, `step ${step.id}`);
      }
    });

    test('the comparison table has the same rows as the other types', () => {
      assert.deepEqual(Object.keys(TYPES[type].rows), Object.keys(TYPES.conical.rows));
    });
  });
}

describe('burr tracks', () => {
  for (const type of ['conical', 'flat', 'hand']) {
    test(`${type}: the gap narrows toward the exit and follows the setting`, () => {
      const { track } = layout(type);
      const widths = [0.1, 0.4, 0.7, 1].map((p) => track.at(p, 250).clearance);
      assert.deepEqual(widths, [...widths].sort((a, b) => b - a));
      assert.ok(track.at(1, 900).clearance > track.at(1, 250).clearance);
    });
  }
});

test('every brew method has a note', () => {
  for (const { id } of CM.grind.METHODS) assert.ok(methodNotes[id]?.why && methodNotes[id]?.time, id);
});
