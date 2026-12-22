const { LAYERS } = require('../../game/core.js');
function stats(values) {
  const a = [...values].sort((x, y) => x - y);
  if (!a.length) throw Error('計測値がありません');
  const q = p => a[Math.ceil(p * a.length) - 1];
  return [a.length, (a.reduce((s, x) => s + x, 0) / a.length).toFixed(2),
    ((a[Math.floor((a.length - 1) / 2)] + a[Math.floor(a.length / 2)]) / 2).toFixed(2), q(.95).toFixed(2), q(.99).toFixed(2), a.at(-1).toFixed(2)];
}
function summary({ game, trials, profile }) {
  console.log('|地層|コマ数|平均 ms|中央値 ms|P95 ms|P99 ms|最大 ms|33 ms 超|');
  console.log('|---|---:|---:|---:|---:|---:|---:|---:|');
  game.bins.forEach((a, i) => {
    console.log('|%s|%s|%d|', LAYERS[i].name, stats(a).join('|'), a.filter(x => x > 33).length);
  });
  const ok = game.latency.filter(t => t.frames !== null);
  console.log('\n列変更 %d 回、描画未確認 %d 回\n', game.latency.length, game.latency.length - ok.length);
  console.log('|タッチから描画命令まで|件数|平均|中央値|P95|P99|最大|\n|---|---:|---:|---:|---:|---:|---:|');
  for (const [key, unit] of [['frames', 'コマ'], ['ms', 'ms']]) {
    console.log('|%s|%s|', unit, stats(ok.map(t => t[key])).join('|'));
  }
  const done = trials.filter(t => t.done);
  console.log('\n練習完了 %d / %d 人\n', done.length, trials.length);
  console.log('|番号|待ち ms|タッチ数|第2段階 秒|第3段階 秒|完了 秒|\n|---|---:|---:|---:|---:|---:|');
  for (const t of trials) {
    console.log('|%d|%d|%d|%s|', t.id, t.delay, t.touches,
      [1,2,3].map(i => i === 3 && !t.done ? '未完了' : t.times[i]?.toFixed(2) ?? '—').join('|'));
  }
  if (done.length) console.log('\n完了者の平均 %s 秒、中央値 %s 秒', ...stats(done.map(t => t.times[3])).slice(1,3));
  const total = profile.reduce((s, [, n]) => s + n, 0);
  console.log('\n|処理|自己サンプル数|ゲーム内比率|\n|---|---:|---:|');
  for (const [name, n] of profile.slice(0,3)) console.log('|%s|%d|%s%%|', name, n, (100*n/total).toFixed(1));
}
module.exports = summary;
module.exports.stats = stats;
if (require.main === module) summary(JSON.parse(require('node:fs').readFileSync('results.json')));
