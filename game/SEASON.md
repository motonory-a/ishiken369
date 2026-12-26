## お正月単独版（#27との選択用）
配布用の表はお正月の1行だけ。旧表の端末対策で stage.js の boot でも同じIDだけを読みます。下記の一般的な表追加手順はこの版には適用しません。次の開催時には別途、表・許可ID・下記の検査を一緒に更新します。_checks は試験専用で実行時の読み込みもキャッシュもありません。
正式絵で出す場合は通常の検査に加え python3 newyear-art.py --require-final も必須。仮版では停止します。
game 内で node --test *-check.cjs と python3 ny-release-browser.py を実施。後者は旧表の応答・端末保存も再現します。節分を含む版と重ねて公開せず、採用する一方だけを選びます。

# 季節ステージの追加と接続

対象は発掘の `game/?stage=1`。Webの369m版は「もぐる」の下に一覧への入口を追加。アプリ内の369m版、ころりん本編は対象外。

お正月の発掘だけは日本時間2026年12月31日0時から2027年1月7日いっぱい。ゲーム別の `games.hakkutsu.start` があるときは共通の開始日より優先する。ころりん見本は従来の1月1日から。別の行に複製するときは個別の開始日も削除または変更する。

## 1行追加する

`seasons.json` の配列に1行（1オブジェクト）追加する。既存の地形、画像、条件を組み合わせる場合は、この表だけでよい。次は構造の例。配布中の表には含めていない。

```json
{
  "id":"spring-2027","name":"春の宝さがし",
  "start":"2027-03-01","end":"2027-03-07",
  "background":"img/lay0.webp","temporaryArt":true,
  "item":{"id":"spring-2027-gem","name":"春の結晶","sprite":13,"free":true},
  "games":{"hakkutsu":{"base":1,"metric":"saved","min":1},"kororin":{"metric":"best","min":3}}
}
```

- 期間は年入り、日本時間で初日0時以上、最終日の翌日0時未満。年をまたぐ場合は終了日に翌年を書く。毎年の自動繰り返しはしない。開始時と終了時に確認し、期間内に終了した季節ステージだけで獲得する。
- 開催IDとアイテムIDはそれぞれ重複しない半角英小文字・数字・ハイフン。異なる品物に同じIDを使い回さない。名前を後で変えても、以前受け取った名前と絵の位置が残る。
- `background` は game/img の既存WebP。仮素材なら `temporaryArt:true`。spriteは既存の parts.webp の結晶番号8〜21（左上0、横6列）。旧アイテム表示のため既存番号の絵を入れ替えない。付与は無料・各ゲーム1品1回。itemのfreeはtrueのみ。価格や支払いの項目は使えない。
- `games` には対象のゲームだけを指定。発掘のbaseはstages.jsonの遊べるステージ番号。発掘の条件はsaved（救出人数）、best（最長連鎖）、triples（同じ局で3連鎖以上になった段の数。4連鎖以上や枝分かれもその段では1回）。節分の発掘は3連鎖以上を2回で獲得。ころりんはbest、merges（合体数）、score（点数）。1プレイでmin以上なら獲得。ステージクリアや星とは別に判定する。表を変えたら発掘の画面を再読込する。

## ころりんジュエルへの接続例

motonory-a/ishikano-app の 1a292bb、games/kororin/core.js の make と合体処理、ui.js の end(time) を確認した。本件では他リポジトリに書き込まない。

同梱時に共通の season.js、seasons.json、背景と parts.webp を同じ配布元からコピーする。表をゲーム別に手で複製しない。season.js を先に読み込み、Web版は同一オリジンの表を使う。アプリ同梱版はビルド時にJSONを埋め込めば通信不要。

```js
const events = Season.load(table, 'kororin');
const clock = Season.clock(localStorage);
const bag = Season.collection('kororin', localStorage);
// 通信時は新鮮な同一配信元のHEAD応答だけを使う。game/stage.js の syncClock 参照。
const visible = events.filter(e => Season.within(e, clock.now()));
// 季節ステージを選ぶとき、該当する1行をその局の selected に保持する。
// 選択時にも within を確認し、通常局では selected を空にする。
function onSeasonEnd(selected, g) {
  if (!selected) return;
  return bag.award(selected, {best:g.best, merges:g.merges, score:g.score}, clock.now());
}
```

結果確定時、end(time) 内で次の局の g を作る前に一度だけ呼ぶ。表示は Season.describe(selected) を使う。earned は新規、owned は既得、short は未達、closed は期間外、session は一時保存。所持一覧は開催中の行と結合せず bag.list() だけを使う。端末やゲームをまたぐ同期はしない。

## 時計と保存

オンライン時は同一配信元のHTTP Dateを優先し、端末の時計変更の影響を抑えるため経過時間には performance.now() を使用。復帰、再接続時にも再取得する。Ageが0〜600秒の整数ならDateにその秒数を加えて同期。Ageがなければ0秒とする。範囲外や不正なAgeの応答は採用せず、直前の同期を維持する。オフライン再起動時は最後の同期時刻と端末との差から推定し、初回は端末時刻を使う。端末時計も誤っていて通信がない場合、正確な日本時間の保証や時計変更の完全な防止はできない。

発掘はオンラインで一度開き、一覧下の「通信なしで開く準備」を押し、保存済みの表示を確認。サイト側のサービスワーカーが有効なら自動準備する。HTTPSまたはlocalhostで、同じブラウザ・同じ `game/?stage=1` から再度開く。初回から圏外なら下記の単体見本を使う。ブラウザによるサイトデータの消去、別端末、プライベート閲覧終了後の復元は対象外。

## 再現

- Node.js 22以上で `node --test game/season-check.cjs` を実行。
- 出力したいフォルダで `node /リポジトリの場所/game/season-sample.cjs` を実行。season-hakkutsu.html と season-kororin.html ができる。発掘では試験日を変えて季節のステージを遊ぶ。ころりんではボタンで最大連鎖を渡して取得を試す。どちらも見本専用の保存先。終了翌日に切り替え、一覧に品物が残ることを確認する。

## 2027年の画像更新
- お正月は game/img/ に新しい版番号つきの WebP を置く。seasons.json の newyear-2027 直下の background を img/sun-v1.webp に変え、同じ深さに "gemArt":"img/sun-gem-v1.webp" を追加。両方を確認したら temporaryArt を false にする。
- item.id、sprite、保存キー、開催日を変更しない。旧記録も今の絵で表示。保存済み端末で同名画像が残らないよう、変更時は別名にする。season-sample.cjs は見本用で、公開フォルダの外で実行する。
- 節分だけ games.hakkutsu.course で easy または normal を指定。どちらも鉱脈は左右各1回で、段と順番が変わる。中央と左右固定で結晶の条件を満たさないことを node setsubun-check.cjs で確認。
