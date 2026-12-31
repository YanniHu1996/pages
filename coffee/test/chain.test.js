const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const CM = require('./helpers.js');

const F = CM.filter;
const C = CM.chain;
const ascending = (xs) => xs.every((x, i) => i === 0 || x > xs[i - 1]);
const descending = (xs) => ascending([...xs].reverse());
const psdFor = (d50, type = 'flat') => CM.grind.simulateGrind({ type, gap: CM.grind.gapForD50(d50, { type }) }).psd;
const brew = (p = {}) => F.simulateBrew({ method: 'pourover', psd: psdFor(p.d50 || 720), ...p }).result;

describe('pour-over', () => {
  const r = brew();

  test('the default recipe lands in the golden cup range', () => {
    assert.ok(r.ey > 18 && r.ey < 22, `ey ${r.ey}`);
    assert.ok(r.tds > 1.15 && r.tds < 1.55, `tds ${r.tds}`);
    assert.ok(r.time > 130 && r.time < 215, `time ${r.time}`);
    assert.ok(r.beverage > 180 && r.beverage < 205, `beverage ${r.beverage}`);
  });

  test('finer coffee drains slower and extracts more', () => {
    const rs = [500, 650, 800, 1000].map((d50) => brew({ d50 }));
    assert.ok(descending(rs.map((x) => x.time)));
    assert.ok(descending(rs.map((x) => x.ey)));
  });

  test('hotter water extracts more; more water gives a weaker, more extracted cup', () => {
    assert.ok(ascending([82, 88, 94].map((temp) => brew({ temp }).ey)));
    const a = brew({ ratio: 13 });
    const b = brew({ ratio: 18 });
    assert.ok(b.tds < a.tds && b.ey > a.ey);
  });

  test('a blade grinder clogs the paper and extracts unevenly', () => {
    const blade = F.simulateBrew({ method: 'pourover', psd: CM.grind.simulateGrind({ type: 'blade', seconds: 11 }).psd }).result;
    assert.ok(blade.time > r.time);
    assert.ok(blade.shares.ideal < r.shares.ideal);
  });

  test('water is conserved', () => {
    const { params, result } = F.simulateBrew({ method: 'pourover', psd: psdFor(720) });
    const solids = (result.ey / 100) * params.dose;
    assert.ok(Math.abs(params.dose * params.ratio + solids - result.beverage - result.retained) < 3);
  });
});

describe('immersion', () => {
  const press = (p) => F.simulateBrew({ method: 'frenchpress', psd: psdFor(1050), ...p }).result;

  test('extraction rises with time but levels off', () => {
    const [a, b, c] = [120, 240, 480].map((steep) => press({ steep }).ey);
    assert.ok(a < b && b < c && c - b < b - a + 2);
  });

  test('every method gives a drinkable default', () => {
    for (const method of F.ORDER) {
      const { d50 } = F.METHODS[method];
      const x = F.simulateBrew({ method, psd: psdFor(d50) }).result;
      assert.ok(x.ey > 16.5 && x.ey < 23, `${method} ey ${x.ey}`);
    }
  });

  test('cold brew needs hours, not minutes', () => {
    const cold = (steep) => F.simulateBrew({ method: 'coldbrew', psd: psdFor(900), steep }).result.ey;
    assert.ok(cold(600) < 10 && cold(12 * 3600) > 16);
  });

  test('cold brew stays at the temperature it is kept at, so a fridge is slower than the kitchen', () => {
    const run = (temp) => F.simulateBrew({ method: 'coldbrew', psd: psdFor(900), temp, steep: 14 * 3600 });
    for (const temp of [4, 18]) assert.ok(run(temp).samples.every((s) => Math.abs(s.temp - temp) < 0.5), `${temp} °C`);
    assert.ok(run(18).result.ey - run(4).result.ey > 1.5);
  });
});

describe('water', () => {
  test('alkalinity mutes acidity, minerals help extraction', () => {
    assert.ok(CM.water.effect({ hardness: 80, alkalinity: 150 }).acid < CM.water.effect({ hardness: 80, alkalinity: 40 }).acid);
    assert.ok(CM.water.effect({ hardness: 0, alkalinity: 0 }).extraction < 1);
  });

  test('the recommended window holds the default water', () => {
    const { TARGET, DEFAULTS } = CM.water;
    for (const [key, [lo, hi]] of Object.entries(TARGET)) assert.ok(DEFAULTS[key] >= lo && DEFAULTS[key] <= hi, key);
    assert.deepEqual(TARGET.alkalinity, [40, 75]);
  });
});

describe('uneven grounds in the espresso cup', () => {
  test('per-size extraction keeps the mean and widens with an uneven grind', () => {
    const flat = CM.grind.simulateGrind({ type: 'flat' }).psd;
    const blade = CM.grind.simulateGrind({ type: 'blade', seconds: 25 }).psd;
    const a = CM.grind.sharesAt(flat, 20);
    const b = CM.grind.sharesAt(blade, 20);
    assert.ok(Math.abs(a.mean - 20) < 0.1 && Math.abs(b.mean - 20) < 0.1);
    assert.ok(a.ideal > b.ideal * 1.8);
  });
});

describe('the whole chain', () => {
  const base = C.run(C.DEFAULTS);

  test('runs end to end and stays within its scales', () => {
    for (const v of Object.values(base.cup.taste)) assert.ok(v >= 0 && v <= 10);
    assert.ok(base.cup.score >= 70, `score ${base.cup.score}`);
    assert.ok(base.cup.notes.length >= 3);
  });

  test('every preset runs; the good ones beat the failures', () => {
    const score = (p) => C.run(p.recipe).cup.score;
    const good = C.PRESETS.filter((p) => !p.bad).map(score);
    const bad = C.PRESETS.filter((p) => p.bad).map(score);
    assert.ok(Math.min(...good) > Math.max(...bad), `${good} vs ${bad}`);
  });

  const taste = (patch) => C.run(C.merge(C.DEFAULTS, patch)).cup.taste;

  test('each station pulls the cup the expected way', () => {
    assert.ok(taste({ roast: { degree: 0.9 } }).bitter > base.cup.taste.bitter);
    assert.ok(taste({ roast: { degree: 0.9 } }).acid < base.cup.taste.acid);
    assert.ok(taste({ bean: { altitude: 900 } }).acid < base.cup.taste.acid);
    assert.ok(taste({ water: { alkalinity: 180 } }).acid < base.cup.taste.acid);
    assert.ok(taste({ roast: { days: 150 } }).aroma < base.cup.taste.aroma);
    assert.ok(taste({ grind: { type: 'blade', seconds: 11 } }).sweet < base.cup.taste.sweet);
  });

  test('attribution is zero for the baseline and finds the station that changed', () => {
    const ref = C.baseline('pourover');
    assert.ok(C.attribute(ref, 'bitter').every((a) => Math.abs(a.delta) < 1e-9));
    const top = C.attribute(C.merge(ref, { roast: { degree: 0.95 } }), 'bitter')[0];
    assert.equal(top.station, 'roast');
    assert.ok(top.delta > 0);
  });

  test('mass flow balances', () => {
    const m = C.massFlow(C.run(C.DEFAULTS));
    assert.ok(Math.abs(m.green - m.water - m.gas - m.roasted) < 1e-6);
    assert.ok(Math.abs(m.roasted - m.extracted - m.spent) < 1e-6);
  });

  test('switching method picks a matching grind', () => {
    const e = C.withMethod(C.DEFAULTS, 'espresso');
    const f = C.withMethod(C.DEFAULTS, 'frenchpress');
    assert.ok(C.run(e).grind.result.d50 < 350 && C.run(f).grind.result.d50 > 900);
    assert.equal(C.run(e).brew.method, 'espresso');
  });

  test('merge does not touch its input', () => {
    const frozen = JSON.stringify(C.DEFAULTS);
    C.merge(C.DEFAULTS, { roast: { degree: 1 } });
    assert.equal(JSON.stringify(C.DEFAULTS), frozen);
  });
});

describe('diagnosis', () => {
  const D = CM.doctor;

  test('each symptom gives ranked advice that improves the cup in the model', () => {
    const sour = C.merge(C.DEFAULTS, { grind: { gap: 1100 }, brew: { pourover: { temp: 84 } } });
    const list = D.advise(sour, 'sour');
    assert.ok(list.length > 0 && list[0].gain > 0);
    assert.ok(list.every((a, i) => i === 0 || a.gain <= list[i - 1].gain));
    assert.ok(list.some((a) => a.station === 'grind' || a.station === 'brew'));
  });

  test('all symptoms return without throwing for all methods', () => {
    for (const method of C.METHOD_IDS) {
      for (const s of D.SYMPTOMS) assert.ok(Array.isArray(D.advise(C.withMethod(C.DEFAULTS, method), s.id)));
    }
  });

  /** Take the same advice again and again, as someone clicking one knob would. */
  const repeat = (recipe, id, times = 12) => {
    const move = D.MOVES.find((m) => m.id === id);
    return Array.from({ length: times }).reduce((r) => {
      const patch = move.make(r);
      return patch ? C.merge(r, patch) : r;
    }, recipe);
  };

  test('no knob ever leaves the range of the brewer', () => {
    for (const method of C.METHOD_IDS) {
      const limits = method === 'espresso' ? CM.extraction.LIMITS : F.METHODS[method].limits;
      for (const id of ['hotter', 'cooler', 'more', 'less', 'longer', 'shorter']) {
        const b = repeat(C.withMethod(C.DEFAULTS, method), id).brew[method];
        const outside = Object.entries(limits).filter(([k, [lo, hi]]) => b[k] !== undefined && (b[k] < lo || b[k] > hi));
        assert.deepEqual(outside, [], `${method} ${id}`);
      }
      if (method === 'espresso') assert.ok(repeat(C.withMethod(C.DEFAULTS, method), 'less').brew.espresso.stopYield > 0);
    }
  });

  test('a shot stopped by the clock gets more water, not a 6 g shot', () => {
    const timed = C.merge(C.withMethod(C.DEFAULTS, 'espresso'), { brew: { espresso: { stopYield: 0, time: 28 } } });
    const before = C.run(timed).brew.beverage;
    assert.ok(C.run(repeat(timed, 'more', 1)).brew.beverage > before + 2);
    assert.ok(C.run(repeat(timed, 'less', 1)).brew.beverage < before - 2);
  });
});

test('an uneven grind is described as both sour and bitter', () => {
  const blade = C.PRESETS.find((p) => p.id === 'blade');
  assert.match(C.run(blade.recipe).cup.text, /又酸又苦/);
  for (const p of C.PRESETS.filter((x) => !x.bad)) assert.doesNotMatch(C.run(p.recipe).cup.text, /又酸又苦/, p.id);
});
