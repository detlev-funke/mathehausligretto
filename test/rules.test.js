const test = require('node:test'), assert = require('node:assert');
const R = require('../js/rules.js');

test('Rechenaufgaben ergeben die gesuchte Größe', () => {
  for (let n = 1; n <= 6; n++) for (const easy of [true, false]) for (let i = 0; i < 300; i++) {
    const e = R.expression(n, easy);
    assert.equal(R.evaluate(e), n, e);
  }
});
test('Ein Wunsch passt immer zu dem Gegenstand, aus dem er entstand', () => {
  for (let i = 0; i < 2000; i++) {
    const it = R.item(R.pick(R.TYPES));
    for (const math of [true, false]) for (const anyKid of [true, false]) {
      const q = R.request(it, { math, anyKid, tricks: true });
      assert.ok(R.match(false, it, q)); assert.ok(R.match(true, it, q));
    }
  }
});
test('Kinder brauchen nur die Größe, Erwachsene auch die Farbe', () => {
  const q = { type: 'schuhe', size: 0, color: 'rot' };
  const blue = R.item('schuhe', 0, 'blau');
  assert.ok(R.match(true, blue, q)); assert.ok(!R.match(false, blue, q));
  assert.ok(R.match(false, blue, { ...q, not: 'rot' }));
  assert.ok(!R.match(true, R.item('schuhe', 2, 'rot'), q));
});
test('Schnapp: genau eine richtige Antwort', () => {
  for (let i = 0; i < 2000; i++) for (const math of [true, false]) for (const kid of [true, false]) {
    const q = R.request(R.item(), { math, tricks: true });
    const o = R.options(kid, q);
    assert.equal(o.filter(x => R.match(kid, x, q)).length, 1);
    assert.equal(o.length, math ? (kid ? 4 : 6) : kid ? 3 : 6);
  }
});
test('Deutsche Sätze', () => {
  assert.equal(R.sentence(0, { type: 'schuhe', size: 0, color: 'rot' }, false), 'Ich bin klein, ich brauche kleine Schuhe!');
  assert.equal(R.sentence(2, { type: 'schuhe', size: 0, color: 'rot' }, true), 'Ich bin groß, aber ich will kleine rote Schuhe!');
  assert.equal(R.sentence(1, { type: 'schal', size: 1, color: 'gruen' }, true), 'Ich bin mittelgroß, ich brauche einen mittelgroßen grünen Schal!');
  assert.equal(R.want({ type: 'schuhe', size: 2, color: 'rot', not: 'blau' }, true), 'große Schuhe, bloß keine blauen');
});
