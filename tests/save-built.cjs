// 自動の作業(絵を取り込む・石の写真を集める)の「変わったものを保存」の点検。ブラウザなし・通信なし。
// リポジトリの一番上で: node tests/save-built.cjs
// 見る事:外国語のページ(en/・zh-hant/)が、ある時は一緒に保存され、無い時も止まらない事。
// 小さな見本のリポジトリを一時フォルダに作って試す(本物のリポジトリには何も保存しない・送らない)。
const fs = require("fs"), os = require("os"), path = require("path"), { execFileSync, spawnSync } = require("child_process");
const root = path.join(__dirname, ".."), script = path.join(root, "tools/save_built.sh");
const env = { ...process.env, GIT_CONFIG_COUNT: "2", GIT_CONFIG_KEY_0: "commit.gpgsign", GIT_CONFIG_VALUE_0: "false", GIT_CONFIG_KEY_1: "init.defaultBranch", GIT_CONFIG_VALUE_1: "main",
  GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@example.invalid", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@example.invalid" };
let n = 0, bad = 0;
const check = (name, ok, detail) => { n++; if (!ok) bad++; console.log((ok ? "OK  " : "NG  ") + name + (ok || detail === undefined ? "" : " → " + JSON.stringify(detail))); };
const git = (cwd, ...a) => execFileSync("git", a, { cwd, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const put = (dir, file, text) => { const f = path.join(dir, file); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "save-built-"));
process.on("exit", () => fs.rmSync(tmp, { recursive: true, force: true }));

// 見本:langs=外国語のフォルダ。送り先(bare)と作業用の複製を作る
function sample(name, langs) {
  const remote = path.join(tmp, name + ".git"), work = path.join(tmp, name);
  git(tmp, "init", "-q", "--bare", remote);
  git(tmp, "clone", "-q", remote, work);
  put(work, "tools/save_built.sh", fs.readFileSync(script, "utf8"));
  for (const f of ["data/images.js", "img/face/001.webp", "zukan/001/index.html", "sitemap.xml", "index.html", ...langs.map(l => l + "/zukan/001/index.html")]) put(work, f, "old " + f + "\n");
  git(work, "add", "-A"); git(work, "commit", "-q", "-m", "first"); git(work, "push", "-q", "origin", "HEAD:main");
  return { remote, work, langs };
}
// 絵を取り込んで図鑑を作り直した後の形(データ・絵・全部の言語のページ・sitemap が変わり、新しい人のページが増える)
function rebuild(s, extra = []) {
  for (const f of ["data/images.js", "img/face/001.webp", "zukan/001/index.html", "sitemap.xml", ...s.langs.map(l => l + "/zukan/001/index.html")]) put(s.work, f, "new " + f + "\n");
  for (const l of ["", ...s.langs.map(l => l + "/")]) put(s.work, l + "zukan/370/index.html", "added\n");
  for (const f of extra) put(s.work, f, "new\n");
}
const run = (s, more = {}) => spawnSync("bash", ["tools/save_built.sh", "ドライブの絵を取り込み"], { cwd: s.work, env: { ...env, ...more }, encoding: "utf8" });
const dirty = s => git(s.work, "status", "--porcelain", "--untracked-files=all");
const sent = s => git(s.remote, "log", "-1", "--format=%s", "main");
const files = s => git(s.remote, "show", "--name-only", "--format=", "main").split("\n").filter(Boolean).sort();

for (const [name, langs] of [["外国語なし(英語版・繁体字版を取り込む前)", []], ["英語だけ(#66 だけ取り込んだ後)", ["en"]], ["英語と繁体字(#66・#67 を取り込んだ後)", ["en", "zh-hant"]]]) {
  const s = sample("s" + langs.length, langs); rebuild(s);
  const r = run(s), want = 4 + langs.length + 1 + langs.length;
  check(`${name}:止まらずに保存して送る。残る物0`, r.status === 0 && dirty(s) === "" && sent(s) === "ドライブの絵を取り込み", { status: r.status, err: r.stderr.slice(-300), dirty: dirty(s) });
  check(`${name}:送った中身は ${want} 個(データ・絵・sitemap・全部の言語のページ)`, files(s).length === want && langs.every(l => files(s).includes(l + "/zukan/001/index.html") && files(s).includes(l + "/zukan/370/index.html")), files(s));
  const again = run(s);
  check(`${name}:もう一度動かしても、変わった物が無ければ何も保存しない`, again.status === 0 && /変わった物はありません/.test(again.stdout) && git(s.work, "rev-list", "--count", "HEAD") === "2", again.stdout);
}
// 一覧に無い新しい言語のページが作られた時:送らずに止まって知らせる
{
  const s = sample("s-new", ["en"]); rebuild(s, ["ko/zukan/001/index.html"]);
  const r = run(s);
  check("一覧に無い言語(ko/)のページが残る時:終了コード1で止まり、何も送らない", r.status === 1 && /保存されない図鑑のページ/.test(r.stderr) && /ko\/zukan/.test(r.stderr) && sent(s) === "first", { status: r.status, err: r.stderr.slice(-200), sent: sent(s) });
}
// 図鑑でない物(作業のくず)が残っていても、止まらない。保存もしない
{
  const s = sample("s-junk", ["en"]); rebuild(s, ["__pycache__/x.pyc", "index.html"]);
  const r = run(s);
  check("図鑑でない物が変わっていても:図鑑は送る。それ以外は保存しない(前と同じ)", r.status === 0 && sent(s) === "ドライブの絵を取り込み" && !files(s).includes("index.html") && !files(s).some(f => f.startsWith("__pycache__")), { status: r.status, files: files(s) });
}
// ほかの作業が先に保存していた時:取り込んでから送り直す
{
  const s = sample("s-race", ["en", "zh-hant"]), other = path.join(tmp, "other");
  git(tmp, "clone", "-q", s.remote, other); put(other, "game/note.txt", "x\n"); git(other, "add", "-A"); git(other, "commit", "-q", "-m", "ほかの作業"); git(other, "push", "-q", "origin", "HEAD:main");
  rebuild(s); const r = run(s);
  const log = git(s.remote, "log", "--format=%s", "main").split("\n");
  check("ほかの作業が先に保存していた時:取り込んでから送り直す(どちらも残る)", r.status === 0 && log[0] === "ドライブの絵を取り込み" && log[1] === "ほかの作業" && dirty(s) === "", { status: r.status, log, err: r.stderr.slice(-200) });
}
// 送らない試験用の形
{
  const s = sample("s-nopush", ["en"]); rebuild(s); const r = run(s, { SAVE_NO_PUSH: "1" });
  check("SAVE_NO_PUSH=1:保存だけして送らない", r.status === 0 && sent(s) === "first" && git(s.work, "log", "-1", "--format=%s") === "ドライブの絵を取り込み", { status: r.status });
}
// 2つの自動の作業が、この手順を使っている事(自分で git add を書いていない事)
for (const [f, msg] of [["images.yml", "ドライブの絵を取り込み"], ["stones.yml", "石の写真を取り込み"]]) {
  const y = fs.readFileSync(path.join(root, ".github/workflows", f), "utf8");
  check(`${f}:図鑑を作り直した後、tools/save_built.sh で保存する。自分では git add しない`,
    y.includes(`run: bash tools/save_built.sh "${msg}"`) && !/git (add|commit|push)/.test(y) && y.indexOf("node tools/build_zukan.cjs") < y.indexOf("tools/save_built.sh"), f);
}
// 図鑑を作る道具が書く言語のフォルダが、保存の一覧に全部ある事(言語を足した時の足し忘れを止める)
{
  const list = (fs.readFileSync(script, "utf8").match(/^SAVE=\(([^)]*)\)/m) || [, ""])[1].split(/\s+/).filter(Boolean);
  const build = fs.readFileSync(path.join(root, "tools/build_zukan.cjs"), "utf8");
  const langs = new Set(); for (const m of build.matchAll(/lang of\s*\[([^\]]*)\]/g)) for (const q of m[1].matchAll(/["']([a-z][a-zA-Z-]*)["']/g)) langs.add(q[1]);
  for (const d of fs.readdirSync(root, { withFileTypes: true })) if (d.isDirectory() && !d.name.startsWith(".") && fs.existsSync(path.join(root, d.name, "zukan"))) langs.add(d.name);
  check(`保存の一覧(${list.join(" ")})に、図鑑の言語のフォルダ(${[...langs].join("・") || "まだ無い"})が全部ある`, ["data", "img", "zukan", "sitemap.xml"].every(k => list.includes(k)) && [...langs].every(l => list.includes(l)), { list, langs: [...langs] });
}
console.log(bad ? `save-built NG: ${bad}/${n}` : `save-built OK: ${n}項目`);
process.exit(bad ? 1 : 0);
