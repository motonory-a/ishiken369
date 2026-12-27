#!/usr/bin/env bash
# 自動の作業(絵を取り込む・石の写真を集める)が作り直した物を、まとめて保存して送る。
#   bash tools/save_built.sh "ドライブの絵を取り込み"
#
# 図鑑を作る道具(tools/build_zukan.cjs)は、日本語のページ(zukan/)と sitemap.xml のほかに、
# 外国語のページ(en/・zh-hant/)も書き直す。前は「data img zukan sitemap.xml」だけを保存していたので、
# 外国語のページが古い絵の住所のまま残り、その後の点検(--check)が止まった。
#
# - 下の一覧のうち、今あるフォルダだけを保存する(英語版・繁体字版を取り込む前でも後でも、同じ手順で動く)。
# - 保存した後に、図鑑のページ(…/zukan/)や sitemap.xml の変わった所が残っていたら、送らずに止まる
#   (新しい言語を足したのに、ここの一覧に足し忘れた時に気づくため)。
# - SAVE_NO_PUSH=1 を付けると、送らずに保存だけする(試験用)。
set -euo pipefail

msg="${1:?保存の一言を渡してください(例: bash tools/save_built.sh \"ドライブの絵を取り込み\")}"
cd "$(git rev-parse --show-toplevel)"

# 保存する場所。新しい言語のページを足す時は、ここに1つ足す。
SAVE=(data img zukan en zh-hant sitemap.xml)

git config user.name "ishiken-bot"
git config user.email "actions@users.noreply.github.com"

for p in "${SAVE[@]}"; do
  if [ -e "$p" ]; then git add -- "$p"; fi
done

# 保存の一覧から漏れた図鑑のページが無いか(作り直したのに保存されない物)
left="$(git status --porcelain --untracked-files=all | grep -E '(^|[ /])zukan/|sitemap\.xml$' | grep -Ev '^[MADRC]  ' || true)"
if [ -n "$left" ]; then
  echo "保存されない図鑑のページが残っています。tools/save_built.sh の SAVE に、そのフォルダを足してください:" >&2
  echo "$left" | head -20 >&2
  exit 1
fi

if git diff --cached --quiet; then
  echo "変わった物はありません。"
  exit 0
fi
git commit -m "$msg"
if [ "${SAVE_NO_PUSH:-}" = "1" ]; then exit 0; fi

# ほかの作業が先に保存していたら、それを取り込んでから保存し直す(3回まで)
for i in 1 2 3; do
  if git push; then exit 0; fi
  git pull --rebase origin main || exit 1
done
exit 1
