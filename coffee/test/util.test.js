const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

require(path.join(__dirname, '..', 'js', 'util.js'));
const { clock, duration } = globalThis.CM.util;

test('clock never shows sixty seconds', () => {
  assert.equal(clock(0), '0:00');
  assert.equal(clock(119.7), '2:00');
  assert.equal(clock(186), '3:06');
});

test('duration picks a unit someone would say', () => {
  assert.equal(duration(27.8), '28 秒');
  assert.equal(duration(119.7), '2:00');
  assert.equal(duration(5400), '1.5 小时');
  assert.equal(duration(14 * 3600), '14 小时');
});
