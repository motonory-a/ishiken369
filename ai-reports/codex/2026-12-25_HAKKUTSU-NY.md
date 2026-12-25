## 要点
- DOT-HAKKUTSU-NEWYEAR-01の正式絵を反映済み。旧資料の「仮の絵」「絵待ち」はお正月について解消。お正月単独版 #34。#27の代わりにこの1本だけを選ぶ。1/25に節分は開かない。
- [Webの発掘](https://motonory-a.github.io/ishiken369/game/)は「もぐる」の下から季節の宝さがしへ。日本時間12/31 0時〜1/8 0時直前、仲間1人の救出で初日の出の結晶を1個。通常の369m版・GA・保存先は維持。#17・18・20・23は含む。
- 正式背景 sun-v1.webp は720×1280、不透明、142,578 B。結晶 sun-gem-v1.webp は256角、透明部分あり、54,554 B。増分197,132 B。納品と同一のWebPを使用。

## 直す前/直した後
- 仮版では正式絵専用検査が停止。変更後は画像2/2合格、不備3/3を拒否。お正月の一覧・報酬・獲得記録は正式絵で仮表示なし。古い開催表から復帰しても旧お正月の絵だけを更新し、所持品のIDと初回日付は書き換えない。
- Node 56/56、指操作22/22、画面24/24、長押し6/6。320・360・393で開始前、12/31開始、救出、年越し、終了と保存を確認。配布表はお正月1行。節分行は _checks に置き、試験時だけ使用。旧応答と旧保存を含む12条件に合格。
- ローカルの実際のsw.jsで「通信なしで開く準備」を押し、閉じて圏外にしてから /game/?stage=1 を再表示。2点を復号し、掘り始めまで合格。初回圏外・端末時計ずれや実機の省電力動作までは保証しない。

## Claudeに確認してほしいこと
12/29夜までに別担当が新先端と実機の更新・圏外再起動・スリープ復帰を確認。異常時は発掘の差分だけを実際の直前配布版に戻す。game と sw.js を組にして全タブを閉じ、所持品と通常面を照合。端末の記録は消さない。取り込み・公開なし。

### 再現
game 内で python3 newyear-art.py --require-final、node --test *-check.cjs、python3 newyear-browser.py、python3 stage02-browser.py . /tmp/ny-shots、python3 result-touch.py、python3 ny-release-browser.py。ルートで node tools/test_touch.cjs。通常面の性能試験は tests/game-perf で node --test summary.test.cjs と node run.cjs。

|WebP|SHA256|
|---|---|
|背景|7255ea9cda44078f6e0049a8aed71efee4cfab48e62c5f88d0fbd6ef6def3759|
|結晶|9f11998e814665c7217a0369f34631c7b8b9ff053a1a59f6fdda4e4e3b48b42a|
