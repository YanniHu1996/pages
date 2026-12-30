/* Story steps, processing takes, scenes and part cards refer to each other by id. */
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const CM = require('./helpers.js');

for (const file of ['util.js', 'ui/bean-content.js', 'render/cherry-scenes.js', 'render/bean-director.js']) {
  require(path.join(__dirname, '..', 'js', file));
}

const { partNames, part, storySteps, FLOWS, COMPONENTS, compare } = CM.beanContent;
const { TAKES } = CM.beanDirector;

for (const process of Object.keys(CM.bean.PROCESSES)) {
  describe(`${process} story`, () => {
    test('every step has a take and points at real parts', () => {
      for (const step of storySteps(process)) {
        assert.ok(TAKES[process][step.phase], `phase ${step.phase}`);
        const ids = [step.focus, ...(step.marks || [])].filter(Boolean);
        assert.deepEqual(ids.filter((id) => !partNames[id]), [], `step ${step.id}`);
        assert.ok(step.title && step.html && step.num, `step ${step.id}`);
      }
    });

    test('takes use existing scenes and stay on the list of steps', () => {
      for (const take of Object.values(TAKES[process])) {
        assert.ok(CM.cherryScenes.SCENES[take.scene], take.scene);
        assert.ok(FLOWS[process][take.flow], `flow ${take.flow}`);
      }
    });

    test('the story moves forward and ends dry enough to store', () => {
      const flows = storySteps(process).map((s) => TAKES[process][s.phase].flow);
      assert.deepEqual(flows, [...flows].sort((a, b) => a - b));
      const { to } = TAKES[process].done;
      assert.ok(to.moisture >= 10 && to.moisture <= 12);
      assert.deepEqual([to.skin, to.mucilage, to.parchment], [0, 0, 0]);
    });
  });
}

test('every part has a card and every component a known name', () => {
  for (const id of Object.keys(partNames)) assert.ok(part('washed', id)?.role && part('washed', id)?.how, id);
  for (const { id } of COMPONENTS) assert.ok(CM.bean.COMPOSITION.arabica[id], id);
});

test('compare names the biggest difference first', () => {
  const base = { acid: 5, sweet: 5, bitter: 3, body: 4, aroma: 5 };
  assert.match(compare({ ...base, acid: 8, body: 5 }, base), /更酸亮，更厚实/);
  assert.match(compare(base, base), /差别不大/);
});
