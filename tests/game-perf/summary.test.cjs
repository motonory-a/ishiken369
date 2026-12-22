const test = require('node:test');
const assert = require('node:assert/strict');
const { stats } = require('./summary.cjs');

test('逆順の100件から平均、中央値、P95、P99、最大を計算', () => {
  const values = Array.from({ length: 100 }, (_, i) => 100 - i);
  assert.deepEqual(stats(values), [100, '50.50', '50.50', '95.00', '99.00', '100.00']);
  assert.equal(values[0], 100);
});

test('順位の端数は切り上げ、空の地層は失敗', () => {
  assert.deepEqual(stats([1, 1, 4]), [3, '2.00', '1.00', '4.00', '4.00', '4.00']);
  assert.throws(() => stats([]), /計測値/);
});
