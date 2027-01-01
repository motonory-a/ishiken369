/* 画面の流れ・指の操作・記録 */
if (new URLSearchParams(location.search).get('stage') === '1') {
  // Remember this version of the game shell before removing the old menu.
  window.stageScripts = Array.from(document.scripts, s=>s.src)
    .filter(src=>src && new URL(src).origin===location.origin);
  // 同じキャンバスを戻して使う。二重の読み込みや、再挑戦ごとのイベント登録はしない。
  const shell = Array.from(document.body.children).filter(el => el.tagName !== 'SCRIPT');
  for (const el of shell) el.remove();
  const waiting=document.createElement('div');
  waiting.id='loadingStage';
  waiting.innerHTML='<p role="status">ステージを読み込んでいます…</p><button>読み込み直す</button>';
  waiting.querySelector('button').onclick=()=>location.reload();
  document.body.append(waiting);
  let play;
  window.stageDig = (mission, onReturn) => {
    css.disabled = true;
    document.body.append(...shell);
    if (!play) play = initDig(mission);
    play(mission, (result, sound) => {
      for (const el of shell) el.remove();
      css.disabled = false;
      onReturn(result, sound);
    });
  };
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = 'stage.css';
  document.head.append(css);
  for (const src of ['stage-core.js?v=17', 'season.js', 'stage.js?v=20270101-14']) {
    const script = document.createElement('script');
    script.async = false;
    script.src = src;
    window.stageScripts.push(script.src);
    script.onerror = () => { waiting.querySelector('p').textContent = '読み込めません。'; };
    document.body.append(script);
  }
} else initDig(null);

function initDig(mission) {
let leave;
const $ = id => document.getElementById(id), { Game, GOAL, LAYERS, GIMMICK, SPECIAL, SKILLS, BONUS, OTOMO, UPGRADES, UP_MAX, upCost, layerAt, skillOf } = Core;
const G = window.CHARS.map(([n, name, stone, color, pers, grade]) => ({ n, name, stone, color, pers, grade })), by = n => G[n - 1];
const KEY = 'ishiken-chika-1';
const S = Object.assign({ found: { 1: 1 }, coins: 0, up: { lamp: 0, drill: 0, sense: 0, spark: 0 }, mate: 1, best: 0, runs: 0, clears: 0, combo: 0, snd: true, notes: {}, tips: {}, mode: 'easy' }, mission ? { tips: { tut: 1 }, snd: mission.sound } : (() => { let a = {}, b = {}; try { a = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {} try { b = window.__ishikenSave || {}; } catch (e) {} return (b.runs || 0) > (a.runs || 0) ? b : a; })()); // アプリから開いた時は、アプリに控えた記録と比べて、多く遊んだほうを使う
if (S.clears) S.best = GOAL;
// いしけん！トーク(アプリ)の中で開いているか。アプリへは「記録の控え」と「この子と話す」だけを伝える
const APP = window.ReactNativeWebView, post = o => { try { APP && APP.postMessage(JSON.stringify(o)); } catch (e) {} };
// The native app and standalone HTML do not ship the web stage assets.
if (!mission && !APP && /^https?:$/.test(location.protocol)) {
  const stages=document.createElement('button');
  stages.className='sec'; stages.id='bStages';
  stages.textContent='ステージ一覧・季節の宝さがし';
  stages.onclick=()=>{const url=new URL(location.href);url.searchParams.set('stage','1');location.assign(url.href)};
  $('bgo').after(stages);
}
const ON_SITE = /github\.io$/.test(location.hostname);
let saveT = 0;
const save = () => { if (mission) return; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} if (APP && !saveT) saveT = setTimeout(() => { saveT = 0; post({ type: 'save', data: S }); }, 400); };
// 遊ばれ方を数える(公開サイトのアクセス解析だけ。名前や会話は送らない)
const day0 = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; };
const ga = (n, o) => { if (mission) return; try { window.gtag && window.gtag('event', n, Object.assign({ in_app: APP ? 1 : 0 }, o)); } catch (e) {} };
if (!mission) { const d = day0(); if (!S.d0) S.d0 = d; if (S.dl !== d) { S.dl = d; const k = d - S.d0; if (k <= 30) ga('game_day' + k); // はじめて遊んだ日から何日目に来たか。7日後の再訪 = game_day7 ÷ game_day0
 } save(); }
// 部員に会いに行く:アプリならトークへ、サイトならその子のページへ
const canMeet = () => !!(APP || ON_SITE), meet = (n, from) => { ga('game_meet', { girl: n, from }); save(); if (APP) post({ type: 'meet', n }); else location.href = `../#/girl/${n}`; };
const meetText = m => APP ? `${m.name}に会いに行く` : `${m.name}のページを見る`;
const cnt = () => Object.keys(S.found).length;
const bust = (el, n) => { const i = (n - 1) % 12; el.style.cssText = `background:#2a1d45 url(img/b${(n - 1) / 12 | 0}.webp) ${(i % 4) / 3 * 100}% ${(i / 4 | 0) / 2 * 100}%/400% 300%`; };
const faceCss = n => { const i = (n - 1) % 123; return `background:#2a1d45 url(img/f${(n - 1) / 123 | 0}.webp) ${(i % 11) / 10 * 100}% ${(i / 11 | 0) / 11 * 100}%/1100% 1200%`; };
const load = n => { const i = new Image(); i.src = `img/b${(n - 1) / 12 | 0}.webp`; };

const NOTES = [
  ['m50', '50メートルまでもぐる', 60, () => S.best >= 50], ['m123', '123メートルでホムラに会う', 150, () => S.found[367]],
  ['m246', '246メートルでミカナに会う', 300, () => S.found[368]], ['m369', '369メートルでミロクに会う', 1000, () => S.found[369]],
  ['c30', '30連鎖をつなげる', 80, () => S.combo >= 30], ['c50', '50連鎖で「きらめきタイム」に入る', 150, () => S.combo >= 50], ['c100', '100連鎖をつなげる', 400, () => S.combo >= 100],
  ['f6', '基本の6人をそろえる', 200, () => [1, 2, 3, 4, 5, 6].every(n => S.found[n])], ['f39', '部員を39人見つける', 200, () => cnt() >= 39], ['f123', '部員を123人見つける', 500, () => cnt() >= 123], ['f246', '部員を246人見つける', 900, () => cnt() >= 246], ['f369', '369人ぜんいんそろえる', 3690, () => cnt() >= 369],
];
function checkNotes() { const got = []; for (const [id, t, c, ok] of NOTES) if (!S.notes[id] && ok()) { S.notes[id] = 1; S.coins += c; got.push([t, c]); } return got; }

/* ---- きょうの目標(毎日3つ)と、つづけてボーナス ---- */
const DAILY = [['gems', '結晶をくだく', '個', [400, 600, 800]], ['girls', '仲間を助ける', '人', [15, 20, 25]], ['meter', '合計でもぐる', 'm', [500, 700, 900]], ['combo', '1回で連鎖をつなげる', '連鎖', [40, 50, 60], 1], ['box', '宝箱を取る', '個', [4, 6, 8]], ['deep', '1回でもぐる', 'm', [150, 200, 250], 1], ['fever', 'きらめきタイムに入る', '回', [2, 3, 4]]];
function today() {
  const n = new Date(), d = n.getFullYear() * 10000 + (n.getMonth() + 1) * 100 + n.getDate(); if (S.day && S.day.d === d) return S.day;
  const R = Core.rng(d), k = DAILY.map((x, i) => i), m = []; while (m.length < 3) { const i = k.splice(R() * k.length | 0, 1)[0]; m.push([i, DAILY[i][3][R() * 3 | 0], 0, 0]); }
  S.day = { d, m, all: 0, gift: 0 }; save(); return S.day;
}
function dailyAdd(st) { // もぐるたびに進む。達成したものを返す
  const D = today(), got = []; for (const q of D.m) { const [k, t, u, , one] = DAILY[q[0]]; q[2] = one ? Math.max(q[2], st[k]) : q[2] + st[k]; if (!q[3] && q[2] >= q[1]) { q[3] = 1; S.coins += 150; got.push([`きょうの目標「${t}${q[1]}${u}」`, 150]); } }
  if (!D.all && D.m.every(q => q[3])) { D.all = 1; S.coins += 300; got.push(['きょうの目標を3つとも達成', 300]); } return got;
}
const dailyHtml = () => `<div class="dy"><b>きょうの目標</b>${today().m.map(q => { const [, t, u] = DAILY[q[0]], v = Math.min(q[1], q[2]); return `<div class="${q[3] ? 'ok' : ''}"><span>${t}</span><em>${q[3] ? '達成！' : `${v} / ${q[1]}${u}`}</em><i><u style="width:${v / q[1] * 100}%"></u></i></div>`; }).join('')}</div>`;
const STREAK = ['大ランプ', '大ランプ＋じしゃく', '大ランプ＋じしゃく＋必殺技まんたん'], gifts = () => ['lamp', 'magnet', 'gauge'].slice(0, S.streak || 0);

/* ---- 図鑑のごほうび ---- */
const PRIZE = [[10, 'かけら 300', 300], [20, 'おともを1人つれていける', 0], [30, 'かけら 800', 800], [50, 'もらえるかけらが、いつも1.2倍', 0], [77, 'かけら 1500', 1500], [100, 'おともが2人になる', 0], [123, '黄金のもぐりん号', 0], [150, 'もらえるかけらが、いつも1.5倍', 0], [200, '水晶のもぐりん号', 0], [246, 'おともが3人になる', 0], [300, 'かけら 5000', 5000], [369, '虹のもぐりん号と、かけらがいつも2倍', 0]];
const TEAM = [[3, 100], [10, 400], [0, 2000]]; // 色チーム:3人・10人・全員
S.prize = S.prize || {}; S.oto = S.oto || []; S.love = S.love || {};
const has = n => !!S.prize['p' + n], slots = () => has(246) ? 3 : has(100) ? 2 : has(20) ? 1 : 0, coinMul = () => has(369) ? 2 : has(150) ? 1.5 : has(50) ? 1.2 : 1;
const skins = () => [0, ...(has(123) ? [1] : []), ...(has(200) ? [2] : []), ...(has(369) ? [3] : [])], SKN = ['いつもの', '黄金', '水晶', '虹'];
const teams = () => Object.keys(Draw.COLOR).map(c => { const all = G.filter(m => m.color === c); return { c, all: all.length, got: all.filter(m => S.found[m.n]).length }; }).filter(t => t.all);
const teamAt = (t, i) => i < 2 ? TEAM[i][0] : t.all;
const waitG = () => PRIZE.filter(p => cnt() >= p[0] && !has(p[0])).length, waitT = () => teams().reduce((s, t) => s + TEAM.filter((x, i) => t.got >= teamAt(t, i) && !S.prize[t.c + i]).length, 0), waiting = () => waitG() + waitT();
const nextPrize = () => PRIZE.find(p => cnt() < p[0]);
const LOVE = [1, 3, 6, 10, 15], love = n => LOVE.filter(x => (S.love[n] || 0) >= x).length;
const hearts = n => '<span class="ht" role="img" aria-label="なかよし度' + love(n) + '">' + '♥'.repeat(love(n)) + '<u>' + '♥'.repeat(5 - love(n)) + '</u></span>';

/* ---- 画面の切りかえ ---- */
const SCR = ['title', 'pau', 'res', 'zuk', 'ups', 'notes', 'det', 'how'];
let state = 'title', g = null, demo = null, seed = 0;
function show(id) { SCR.forEach(s => $(s).hidden = s !== id); $('hud').hidden = !(state === 'play' || state === 'pau'); if (id) $(id).scrollTop = 0; }
const starMax = () => Math.max(S.starMax || 0, S.clears ? 1 : 0);
function newDemo() { demo = new Game({ seed: 7 + Math.random() * 1e6 | 0, chars: G, found: new Set(), up: { lamp: 8, drill: 0, sense: 4, spark: 2 }, color: by(S.mate).color }); demo.bt = 0; for (let i = 0; i < 260; i++) { demo.lamp = demo.lampMax; if (i % 6 === 0) demo.dir = demo.bot(); demo.update(1 / 40, demo.dir); } demo.ev.length = 0; Draw.reset(demo.p.y); }
function title() {
  state = 'title'; g = null; Snd.speed(1); Snd.track(0); newDemo(); const m = by(S.mate), k = SKILLS[skillOf(m.color)]; bust($('bmate').querySelector('i'), m.n); $('title').classList.toggle('art', m.n === 1); /* スイのときは、GPTが描いた一枚絵のTOPにする */
  $('bmate').querySelector('p').innerHTML = `<b>${m.name}</b>(${m.stone})<br>必殺「${k.name}」`;
  $('bzuk').querySelector('small').textContent = waiting() ? `ごほうび ${waiting()}個` : `${cnt()} / 369人`; $('bzuk').classList.toggle('hot', !!waiting()); $('bup').querySelector('small').textContent = `かけら ${S.coins}`; $('bnote').querySelector('small').textContent = `きょう ${today().m.filter(q => q[3]).length} / 3`; $('bstar').hidden = !starMax(); $('bstar').textContent = S.star ? `裏ルート ★${S.star}　かけら${(1 + S.star * .25).toFixed(2)}倍` : '表ルート(押すと裏ルートへ)';
  $('foot').textContent = S.runs ? `いちばん深い記録 ${S.best}m　もぐった回数 ${S.runs}回` : `地下${GOAL}メートルにねむる、仲間の原石をさがしに行こう`;
  Draw.face(S.mate); show('title');
}

/* ---- 遊ぶ ---- */
let held = null, once = null, onceT = 0, acts = 0, slow = 0, tipT = 0, lastL = -1, preload = 0;
function start() {
  if (!mission || S.snd) Snd.init(); Snd.set(S.snd); seed = Date.now() % 2147483647; const m = by(S.mate);
  const Dig = mission ? mission.Game : Game;
  g = new Dig({ seed, chars: G, found: new Set(Object.keys(S.found).map(Number)), up: S.up, color: m.color, star: S.star || 0, gift: gifts().concat(S.oto.map(n => OTOMO[skillOf(by(n).color)])), coinMul: coinMul(), love: love(m.n) }); g.skin = S.skin || 0; Draw.mates(S.oto.map(n => [n, by(n).color])); st0 = { box: 0, fever: 0 }; setMode(); revQ = []; revT = overT = 0; $('got').className = ''; Snd.vload(vno(m.n) + '_5');
  ga('game_start', { run: S.runs + 1 }); state = 'play'; held = once = null; acts = 0; slow = 0; preload = 0; lastL = -1; Draw.reset(-1); Draw.face(m.n); show(null);
  $('skill').querySelector('i').style.cssText = faceCss(m.n); $('skn').textContent = ''; $('tip').hidden = true; tut = S.tips.tut ? -1 : 0; tx = mv = 0; $('skip').hidden = tut < 0; if (!tut) lesson();
  Snd.play('layer'); beat(); Snd.voice(vno(m.n) + '_5'); mission ? banner(mission.title || '仲間を1人助けよう', '地下' + mission.depth + 'm') : S.streak ? banner('つづけてボーナス', STREAK[S.streak - 1] + 'でスタート') : banner(LAYERS[0].name, '地下1階');
}
// 練習:できたら次へ進む。練習中はランプが減らない
let tut = -1, tx = 0, mv = 0;
const easy = () => S.mode !== 'pad';
function setMode() { if (g) { g.easy = easy(); g.drain = mission ? mission.drain : g.easy ? DRAIN : 1; if (g.aim == null) g.aim = g.p.c; } $('hud').classList.toggle('nopad', easy()); $('pad').hidden = easy(); }
const DRAIN = 1.6, RATE = [1, 1, 1.03, 1.06, 1.06, 1.09, 1.12];
// 曲:深い層ほど少し速く、連鎖がつづくと音が重なる
let beatK = ''; function beat() { const r = RATE[layerAt(Math.max(0, g.p.r))] * (g.fever ? 1.08 : 1), t = g.fever || g.combo >= 8 ? 2 : 1, k = r + '_' + t; if (k === beatK && Snd.info.want === t) return; beatK = k; Snd.speed(r); Snd.track(t); }
// 部員ごとの声(ishiken-talk と同じ割り当て)
const vno = n => n <= 6 ? n - 1 : n % 12;
const LESSON_E = [
  ['掘るのは自動だよ。行きたい列をさわってみよう', '', () => mv >= 1 && tx >= 1],
  ['いいね！指を置いたまま、左右にすべらせてもOK。結晶をあつめよう', '', () => mv >= 2 && g.gems >= tg + 3],
  ['光る原石の列をさわって、仲間を助けよう！', '', () => g.got.length > 0],
];
const LESSON_P = [
  ['▼を押しつづけて、下へ掘ろう', 'down', () => g.p.r >= 4],
  ['◀︎か▶︎を押して、横へ動いてみよう', 'side', () => tx >= 2],
  ['いいね！結晶をくだこう。同じ色はまとめてくだけるよ', '', () => g.gems >= tg + 3],
  ['光る原石へ行こう。白い矢印の下にあるよ', '', () => g.got.length > 0],
];
let tg = 0;
const LES = () => easy() ? LESSON_E : LESSON_P;
function lesson() { const l = LES()[tut]; tg = g.gems; tx = 0; tip(l[0], 999); hint(l[1]); }
function hint(k) { document.querySelectorAll('#pad button').forEach(b => b.classList.toggle('hint', k === 'side' ? b.dataset.d !== 'down' : b.dataset.d === k)); }
function endLesson(done) { tut = -1; S.tips.tut = 1; save(); hint(''); $('skip').hidden = true; if (done) tip('練習はおしまい。ここからランプが減るよ。なくなる前に、深くもぐろう！', 5); else $('tip').hidden = true; g.lamp = g.lampMax; }
function tip(t, s) { $('tip').textContent = t; $('tip').hidden = false; tipT = s || 4; }
function tipOnce(k, t) { if (S.tips[k] || tut >= 0) return; S.tips[k] = 1; save(); tip(t, 4.5); }
function banner(t, s) { const b = $('banner'); b.innerHTML = `<small>${s}</small>${t}`; b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); }
function skill() {
  if (state !== 'play' || !g.useSkill()) return; const k = SKILLS[g.skill], c = $('cut'); c.querySelector('i').style.cssText = faceCss(S.mate); c.querySelector('b').textContent = k.name; c.classList.remove('go'); void c.offsetWidth; c.classList.add('go'); slow = 0.1; Snd.play('skill'); Snd.voice(vno(S.mate) + '_5');
}
// 仲間を助けた時:止まらずに、上から小さなカードが出て、本人の声が鳴る
let revQ = [], revT = 0, overT = 0;
function found(n) {
  const isNew = !S.found[n]; S.found[n] = (S.found[n] || 0) + 1; save(); revQ.push([n, isNew, cnt()]); Snd.play('girl'); Snd.voice(vno(n) + '_' + (isNew ? (n + S.runs) % 5 : 6));
  Draw.pop(g.p.x + .5, g.p.y - .9, isNew ? 'たすけた！' : 'また会えた！', '#ff9ccb', 30);
}
function cards(dt) {
  if (revT > 0 && (revT -= dt) > 0 && !(revQ.length && revT < 1)) return; const e = $('got');
  if (!revQ.length) { if (e.className) e.className = ''; return; }
  const [n, isNew, c] = revQ.shift(), m = by(n); revT = 1.9; bust(e.querySelector('i'), n); e.querySelector('small').textContent = n > 366 ? 'みろくの3人！' : isNew ? PRIZE.some(p => p[0] === c) ? `${c}人目！ごほうびがもらえる` : `新しい部員！ ${c}人目` : 'また会えたね'; e.querySelector('b').textContent = m.name; e.querySelector('span').textContent = m.stone;
  if (mission) e.querySelector('small').textContent = '仲間を助けた！';
  e.className = ''; void e.offsetWidth; e.className = 'go';
}
function resume() { state = 'play'; held = once = null; show(null); if (g.over) finish(); }
let st0 = { box: 0, fever: 0 };
function finish(manual = false) {
  if (mission) {
    if (state === 'stageMenu') return;
    state = 'stageMenu';
    pt = bp = held = once = null;
    paint(); stick(null); Snd.track(-1); Snd.speed(1);
    document.documentElement.classList.remove('focus');
    leave(g.over ? g : null, S.snd);
    return;
  }
  if (state === 'res') return; const newBest = g.depth > S.best, c = g.coins(); S.runs++; S.coins += c; S.best = Math.max(S.best, g.depth); S.combo = Math.max(S.combo, g.best); if (g.clear) { S.clears++; S.starMax = Math.min(9, Math.max(S.starMax || 0, (S.star || 0) + 1)); }
  const daily = dailyAdd({ gems: g.gems, girls: g.got.length, meter: g.depth, combo: g.best, deep: g.depth, ...st0 }), s0 = S.streak || 0; S.streak = g.depth >= 100 ? Math.min(3, s0 + 1) : 0;
  if (g.depth >= 100) for (const n of [S.mate, ...S.oto]) S.love[n] = (S.love[n] || 0) + 1; for (const n of g.got) S.love[n] = (S.love[n] || 0) + (S.found[n] > 1 ? 1 : 0);
  ga('game_end', { depth: g.depth, girls: g.got.length, clear: g.clear ? 1 : 0 }); const notes = checkNotes().map(([t, v]) => [`部活ノート「${t}」`, v]).concat(daily); save(); state = 'res'; Snd.speed(1); Snd.track(1); Snd.play(g.clear ? 'clear' : 'over');
  const afford = Object.keys(UPGRADES).some(k => S.up[k] < UP_MAX && S.coins >= upCost(S.up[k])), nl = LAYERS.find(l => l.to > g.depth), goal = [123, 246, 369].find(d => d > S.best);
  const star = g.got.length ? g.got.find(n => S.found[n] === 1) || g.got[g.got.length - 1] : 0; // 今回会えた子から1人(はじめて会えた子を優先)
  $('res').innerHTML = `<h2>${manual ? 'ここまでの記録' : g.clear ? 'みろくの間に到着！' : 'ランプが切れた！'}</h2><div class="dep big">${g.depth}<small>m</small></div><p class="ne">${newBest ? 'いちばん深い記録！' : `記録まで あと${S.best - g.depth}m`}</p>
  ${g.got.length ? `<div class="fs">${g.got.map(n => `<div><i style="${faceCss(n)}"></i>${by(n).name}</div>`).join('')}</div>` : ''}
  <dl class="tb"><dt>くだいた結晶</dt><dd>${g.gems}個</dd><dt>いちばん長い連鎖</dt><dd>${g.best}</dd><dt>基本のかけら</dt><dd>+${c}</dd>${notes.map(([t, v]) => `<dt>${t}</dt><dd>+${v}</dd>`).join('')}<dt>かけら合計</dt><dd id="totalGain">+${notes.reduce((sum, [,v])=>sum+v,c)}</dd><dt>いまの所持数</dt><dd>${S.coins}</dd></dl>
  <div class="sk"><b>つづけてボーナス</b>${[1, 2, 3].map(i => `<i class="${i <= S.streak ? 'f' : ''}"></i>`).join('')}<span>${S.streak ? '次は「' + STREAK[S.streak - 1] + '」でスタート！' : '100mまでもぐると、次の回が有利になるよ'}</span></div>
  ${waiting() ? `<button class="gb" id="rgift">図鑑のごほうびが ${waiting()}個 とどいています</button>` : nextPrize() ? `<p class="ne">次の図鑑のごほうびまで あと${nextPrize()[0] - cnt()}人</p>` : ''}
  ${dailyHtml()}
  <p class="ne">${g.clear ? `裏ルート★${S.starMax}に挑戦できるよ(部室で選べます)` : goal ? `${goal}mで、特別な子が待っているよ` : g.depth < 330 && nl ? `あと${nl.to - g.depth}mで次の地層だったよ` : `部員図鑑 ${cnt()} / 369人`}</p>
  ${canMeet() && star ? `<button class="sec mt1" id="rmeet"><i style="${faceCss(star)}"></i><span>${meetText(by(star))}</span></button>` : ''}
  <button class="pri" id="again">もう一度もぐる</button><div class="row"><button class="sec" id="rup">${afford ? '強化できる' : '強化'}</button><button class="sec" id="rzuk">図鑑</button><button class="sec" id="rhome">部室へ</button></div>`;
  if (manual) $('res').querySelector('h2').after($('rhome'));
  if ($('rmeet')) $('rmeet').onclick = () => meet(star, 'result');
  if ($('rgift')) $('rgift').onclick = () => { tab = waitG() ? 'gift' : 'team'; zuk(); }; $('again').onclick = start; $('rup').onclick = ups; $('rzuk').onclick = () => { tab = 'list'; zuk(); }; $('rhome').onclick = title; show('res');
}
function events() {
  for (const e of g.ev) {
    Draw.on(e, g);
    switch (e.k) {
      case 'gem': Snd.play('gem', e.combo); if (e.combo % 25 === 0) Draw.pop(g.p.x + .5, g.p.y - .9, e.combo + '連鎖！', '#ffd35c', 30); break;
      case 'cluster': tipOnce('cl', '同じ色がつながっていると、まとめてくだけるよ'); break;
      case 'dig': Snd.play('dig'); break;
      case 'fuse': Snd.play('fuse'); tipOnce('x', '赤い「はぜ石」は爆発！まわりの結晶も手に入るよ'); break;
      case 'shake': tipOnce('b', '丸い岩は、下を掘ると落ちてくるよ。気をつけて！'); break;
      case 'clink': Snd.play('clink'); tipOnce('k', 'この岩盤はかたくて掘れない。横へよけよう'); break;
      case 'ready': Snd.play('ready'); tipOnce('sk2', easy() ? '必殺技がたまった！画面のどこでも、指を上へシュッとはらってね' : '必殺技がたまった！右の光る顔を押してね'); break;
      case 'fever': st0.fever++; Snd.play('fever'); banner('きらめきタイム', '50連鎖！'); break;
      case 'feverEnd': break;
      case 'layer': if (g.depth > 1) { Snd.play('layer'); banner(LAYERS[e.i].name, `地下${e.i + 1}階${GIMMICK[e.i] ? '・' + GIMMICK[e.i][0] : ''}`); if (GIMMICK[e.i]) tipOnce('gim' + e.i, `${GIMMICK[e.i][0]}：${GIMMICK[e.i][1]}`); } break;
      case 'echo': Snd.play('ready'); break;
      case 'bonus': st0.box++; Snd.play('oil'); Snd.play('fever'); banner(BONUS[e.b].name, BONUS[e.b].desc); break;
      case 'girl': found(e.n); break;
      case 'crack': case 'blast': case 'oil': case 'hurt': case 'land': Snd.play(e.k); break;
    }
  }
  g.ev.length = 0;
}
let hudK = '';
function hud() {
  const d = Math.max(0, g.p.r), pc = g.lamp / g.lampMax; $('lampv').style.transform = `scaleX(${pc})`; $('hud').classList.toggle('low', pc < .25);
  const progress = mission?.progress?.(g);
  const L = layerAt(d), k = [d, g.combo, Math.round(g.gauge), L].join() + (progress || ''); if (k === hudK) return; hudK = k;
  if (g.rows[d + 7] && g.rows[d + 7][0].t === 'P') tipOnce('box', '宝箱は、どれか1つだけ！ほしい列をさわってね');
  $('dep').firstChild.data = d; $('lay').textContent = progress || (mission ? (d >= mission.depth - 5 ? '光る原石の列へ！' : '仲間まで あと' + (mission.depth - d) + 'm ・ 油で回復') : L < 6 ? `${LAYERS[L].name}　次の地層まで${LAYERS[L].to - d}m` : `虹の間　あと${Math.max(0, GOAL - d)}m`);
  $('combo').style.opacity = g.combo > 2 ? 1 : 0; if (g.combo > 2) $('combo').firstElementChild.textContent = g.combo;
  const b = $('skill'); b.style.setProperty('--g', g.gauge); b.classList.toggle('on', g.gauge >= 100); $('skn').textContent = g.gauge >= 100 ? SKILLS[g.skill].name : ''; $('ruler').firstElementChild.style.top = d / (mission ? mission.depth : GOAL) * 100 + '%';
}

/* ---- 時間 ---- */
let last = 0;
function step(dt) {
  if (state === 'play') {
    const ts = slow > 0 ? .18 : 1; slow -= dt; onceT -= dt; if (onceT <= 0) once = null; if (tipT > 0 && (tipT -= dt) <= 0) $('tip').hidden = true;
    if (tut >= 0) { g.lamp = g.lampMax; if (LES()[tut][2]()) { tut++; tut < LES().length ? (Snd.play('ready'), lesson()) : endLesson(true); } }
    const c0 = g.p.c; for (let i = 0; i < 2; i++) { g.update(dt * ts / 2, easy() ? g.steer() : held || once); if (g.acts > acts) { acts = g.acts; once = null; } }
    if (g.p.c !== c0) tx++;
    if (g.used.size > preload) { preload = g.used.size; const n = [...g.used].pop(); load(n); if (S.found[n]) Snd.vload(vno(n) + '_6'); else Snd.vload(vno(n) + '_' + (n + S.runs) % 5); }
    events(); hud(); Draw.frame(g, dt * (ts < 1 ? .5 : 1)); beat(); cards(dt); if (g.over && (overT += dt) > (g.clear ? 2.4 : .7)) finish();
  } else if (state === 'title') {
    demo.bt -= dt; if (demo.bt <= 0) { demo.dir = demo.bot(); demo.bt = .2; } demo.lamp = demo.lampMax; demo.update(dt * .6, demo.dir); for (const e of demo.ev) if (e.k !== 'girl' && e.k !== 'skill') Draw.on(e, demo); demo.ev.length = 0; Draw.frame(demo, dt, true); if (demo.over || demo.depth > 320) newDemo();
  }
}
function loop(t) { const dt = Math.min(.034, (t - last) / 1000 || .016); last = t; if (!window.__hold) step(dt); requestAnimationFrame(loop); }

/* ---- 指 ---- */
const st = $('stage'); let pt = null;
const setDir = d => { if (mission && d) g.aimed = true; if (d && d !== held) { once = d; onceT = .35; } held = d; paint(); };
function paint() { document.querySelectorAll('#pad button').forEach(b => b.classList.toggle('on', b.dataset.d === held)); }
function stick(e) { const s = $('stick'); s.hidden = !e; if (!e) return; const r = st.getBoundingClientRect(), dx = e.clientX - pt.x, dy = e.clientY - pt.y, k = Math.min(1, 34 / (Math.hypot(dx, dy) || 1)); s.style.left = pt.x - r.left + 'px'; s.style.top = pt.y - r.top + 'px'; s.firstElementChild.style.transform = `translate(${dx * k}px,${dy * k}px)`; }
// 1本目の指が動いている間は、2本目を無視する。離した合図が届かなかったときは、次の1本目(isPrimary)で受け付けなおす
const busy = e => { if (!pt && bp === null) return false; if (!e.isPrimary) return true; pt = null; bp = null; held = once = null; onceT = 0; paint(); stick(null); return false; };
st.addEventListener('pointerdown', e => { if (state !== 'play' || e.target.closest('button') || busy(e)) return; e.preventDefault(); if (!mission || S.snd) Snd.init(); pt = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), mv: false }; if (easy()) { try { st.setPointerCapture(pt.id); } catch (x) {} aimAt(e); } else stick(e); });
// さわった列へ向かう。指をはなしても、その列を掘りつづける
const aimAt = e => { if (mission) g.aimed = true; const r = st.getBoundingClientRect(), c = Math.max(0, Math.min(6, Math.floor((e.clientX - r.left) / r.width * 7))); if (c !== g.aim) mv++; g.aim = c; g.esc = null; };
// 下の3つのボタン。押したまま、となりのボタンへ指をすべらせてもよい
let bp = null; const pad = $('pad'), under = e => { const b = document.elementFromPoint(e.clientX, e.clientY); return b && b.closest && b.closest('#pad button'); };
pad.addEventListener('pointerdown', e => { if (state !== 'play' || busy(e)) return; e.preventDefault(); e.stopPropagation(); if (!mission || S.snd) Snd.init(); const b = under(e); if (!b) return; bp = e.pointerId; try { pad.setPointerCapture(bp); } catch (x) {} setDir(b.dataset.d); });
pad.addEventListener('pointermove', e => { if (e.pointerId !== bp) return; const b = under(e); if (b) setDir(b.dataset.d); });
for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(k, e => { if (e.pointerId === bp) { bp = null; held = null; if (k !== 'pointerup') { once = null; onceT = 0; } paint(); } });
pad.addEventListener('contextmenu', e => e.preventDefault());
// 上へシュッとはらうと必殺技。画面のどこでもよい。はらう間に列がずれないよう、はらい始めの列へ戻す
const flick = e => {
  const t = performance.now(), q = pt.q || (pt.q = [{ x: pt.x, y: pt.y, t: pt.t, a: g.aim }]); if (pt.fx) return t < pt.fx;
  while (q.length > 1 && t - q[0].t > 230) q.shift();
  const o = q.reduce((m, v) => v.y >= m.y ? v : m, q[0]), up = o.y - e.clientY, side = Math.abs(e.clientX - o.x);
  if (g.gauge >= 100 && t - o.t <= 260 && up > 54 && up > side * 1.6) { g.aim = o.a; pt.fx = t + 260; skill(); return true; }
  if (up > 16 && up > side * 1.6 && t - o.t <= 260) return true;
  q.push({ x: e.clientX, y: e.clientY, t, a: Math.max(0, Math.min(6, Math.floor((e.clientX - st.getBoundingClientRect().left) / st.clientWidth * 7))) }); return false;
};
addEventListener('pointermove', e => {
  if (!pt || e.pointerId !== pt.id || state !== 'play') return; if (easy()) { if (!flick(e)) aimAt(e); return; } const dx = e.clientX - pt.x, dy = e.clientY - pt.y, a = Math.abs(dx), b = Math.abs(dy), m = Math.max(a, b); if (m < 11) return; pt.mv = true;
  setDir(a > b * 1.15 ? (dx < 0 ? 'left' : 'right') : dy > 0 ? 'down' : null);
  stick(e); if (m > 30) { const k = 1 - 30 / m; pt.x += dx * k; pt.y += dy * k; } // 指について動く「見えないスティック」
});
const up = e => {
  if (!pt || e.pointerId !== pt.id) return;
  if (easy()) { pt = null; return; }
  if (!pt.mv && state === 'play' && performance.now() - pt.t < 350) { const r = $('cv').getBoundingClientRect(), dx = (e.clientX - r.left) / Draw.S - (g.p.x + .5), dy = (e.clientY - r.top) / Draw.S + Draw.cam - (g.p.y + .5); once = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : 'down'; onceT = .35; }
  pt = null; held = null; paint(); stick(null);
};
const cancelTouch = e => { if (!pt || e.pointerId !== pt.id) return; pt = null; held = once = null; onceT = 0; paint(); stick(null); };
addEventListener('pointerup', up); addEventListener('pointercancel', cancelTouch); st.addEventListener('lostpointercapture', cancelTouch);
const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down', a: 'left', d: 'right', s: 'down' };
addEventListener('keydown', e => {
  if (state !== 'play') return; if (KEYS[e.key] && easy()) { if (mission) g.aimed = true; e.preventDefault(); const d = { left: -1, right: 1 }[KEYS[e.key]] || 0; if (d) { g.aim = Math.max(0, Math.min(6, g.aim + d)); mv++; } } else if (KEYS[e.key]) { e.preventDefault(); if (!e.repeat) setDir(KEYS[e.key]); } else if (e.key === ' ') { e.preventDefault(); skill(); } else if (e.key === 'Escape') pause();
});
addEventListener('keyup', e => { if (KEYS[e.key] === held) { held = null; paint(); } });
$('skill').onclick = skill;
function pause() { if (state !== 'play') return; state = 'pau'; held = once = null; paint(); stick(null); pt = bp = null; padText(); $('bend').textContent = mission ? 'ステージ一覧へ' : '記録を見て部室へ'; $('pbn').textContent = Object.keys(g.bn).length ? 'いまの力：' + Object.keys(g.bn).map(k => BONUS[k].name + (g.bn[k] > 1 ? '×' + g.bn[k] : '')).join('、') : ''; show('pau'); Snd.sleep(true); }
function padText() {
  $('currentMode').textContent = easy() ? 'いま：さわるだけ' : 'いま：ボタン';
  $('bpad').textContent = easy() ? 'ボタンに切り替える' : 'さわるだけに切り替える';
}
$('bpad').onclick = () => { S.mode = easy() ? 'pad' : 'easy'; save(); padText(); setMode(); if (tut >= 0) { tut = 0; mv = 0; lesson(); } };
$('skip').onclick = () => endLesson(false);
$('bpau').onclick = pause; $('bres').onclick = () => { Snd.sleep(false); resume(); }; $('bend').onclick = () => { Snd.sleep(false); if (!mission) g.over = true; finish(true); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); Snd.sleep(true); } else if (state !== 'pau') Snd.sleep(false); });
// はじめて画面にさわった時から、部室の曲を流す
st.addEventListener('pointerup', () => { if (!mission || S.snd) Snd.init(); if (state !== 'play' && state !== 'pau' && state !== 'res') Snd.track(0); }, true);
const sndIcon = () => { $('bmus').textContent = S.snd ? '音の設定' : '音の設定・無音'; $('bsnd').innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 19V5L7.500 9.500z"/>${S.snd ? '<path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>' : '<path d="M16 9.500l5 5M21 9.500l-5 5"/>'}</svg>`; };
const levels = { focus: S.audio?.focus === true };
function applyAudio() {
  Snd.set(S.snd);
  Snd.configure(levels);
  Draw.setFocus(levels.focus);
  document.documentElement.classList.toggle('focus', levels.focus);
  $('music').disabled = levels.focus;
  $('silent').checked = !S.snd;
  sndIcon();
}
function changeAudio() {
  if (mission && S.snd && !Snd.on) { Snd.init(); beatK = ''; beat(); }
  applyAudio(); save();
}
for (const key of ['music', 'effects', 'speech']) {
  const value = S.audio?.[key];
  levels[key] = Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 100;
  $(key).value = levels[key];
  $(key).oninput = () => { levels[key] = $(key).valueAsNumber; changeAudio(); };
}
S.audio = levels;
$('focusMode').checked = levels.focus;
$('focusMode').onchange = () => { levels.focus = $('focusMode').checked; changeAudio(); };
$('silent').onchange = () => { S.snd = !$('silent').checked; changeAudio(); };
$('bsnd').onclick = () => { S.snd = !S.snd; changeAudio(); };
$('bmus').onclick = $('pauseSound').onclick = () => $('soundPanel').showModal();
$('soundClose').onclick = () => $('soundPanel').close();
applyAudio();
$('bhow').onclick = () => { state = 'how'; show('how'); }; $('how').querySelector('[data-back]').onclick = title; $('hgo').onclick = () => { S.tips.tut = 0; start(); };

/* ---- 図鑑・強化・ノート ---- */
let flt = 'all';
const back = '<button class="ib" data-back aria-label="もどる"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>';
const wire = el => el.querySelector('[data-back]').onclick = title;
const where = m => m.n > 366 ? `地下${Object.keys(SPECIAL).find(d => SPECIAL[d] === m.n)}mで待っている` : `「${LAYERS.filter(l => l.cols.includes(m.color)).map(l => l.name)[0]}」で見つかりやすい`;
let tab = 'list';
const meter = (v, m) => `<i class="mt"><u style="width:${Math.min(100, v / m * 100)}%"></u></i>`;
function zuk() {
  state = 'zuk'; const bd = w => w ? `<em>${w}</em>` : '', T = { list: '部員', gift: 'ごほうび' + bd(waitG()), team: '石チーム' + bd(waitT()) }, nx = nextPrize();
  $('zuk').innerHTML = `<div class="hd">${back}<h2>部員図鑑</h2><b>${cnt()} / 369</b></div><div class="tabs">${Object.keys(T).map(k => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${T[k]}</button>`).join('')}</div>
  ${nx && tab !== 'team' ? `<div class="nx"><span>あと<b>${nx[0] - cnt()}人</b>で「${nx[1]}」</span>${meter(cnt(), nx[0])}</div>` : ''}${{ list: listHtml, gift: giftHtml, team: teamHtml }[tab]()}`;
  wire($('zuk')); $('zuk').querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; zuk(); }); $('zuk').querySelectorAll('[data-f]').forEach(b => b.onclick = () => { flt = b.dataset.f; zuk(); });
  if ($('grid')) $('grid').onclick = e => { const b = e.target.closest('[data-n]'); if (b) det(+b.dataset.n); };
  $('zuk').querySelectorAll('[data-p]').forEach(b => b.onclick = () => take(b.dataset.p, +b.dataset.c)); $('zuk').querySelectorAll('[data-k]').forEach(b => b.onclick = () => { S.skin = +b.dataset.k; save(); Snd.play('tap'); zuk(); });
  show('zuk');
}
function listHtml() {
  const F = { all: 'ぜんぶ', got: '見つけた', no: 'まだ', six: '特別な子' }, ok = m => flt === 'all' || (flt === 'got' ? S.found[m.n] : flt === 'no' ? !S.found[m.n] : m.n <= 6 || m.n > 366);
  return `<div class="chips">${Object.keys(F).map(k => `<button data-f="${k}" class="${k === flt ? 'on' : ''}">${F[k]}</button>`).join('')}</div><div class="gr" id="grid">${G.filter(ok).map(m => `<button data-n="${m.n}" class="${S.found[m.n] ? (S.mate === m.n ? 'me' : S.oto.includes(m.n) ? 'ot' : '') : 'no'}"><i style="${faceCss(m.n)}"></i>${S.found[m.n] ? m.name : 'No.' + m.n}</button>`).join('')}</div>`;
}
function giftHtml() {
  return `${skins().length > 1 ? `<div class="nx"><span>もぐりん号の色</span><div class="row">${skins().map(k => `<button class="sec ${k === (S.skin || 0) ? 'on' : ''}" data-k="${k}">${SKN[k]}</button>`).join('')}</div></div>` : ''}${PRIZE.map(([n, t, c]) => `<div class="pz ${has(n) ? 'ok' : ''}"><b>${n}人</b><span>${t}</span>${has(n) ? '<small>もらった</small>' : cnt() >= n ? `<button data-p="p${n}" data-c="${c}">もらう</button>` : `<small>あと${n - cnt()}人</small>`}</div>`).join('')}`;
}
function teamHtml() {
  return `<p class="foot" style="margin:0 0 12px;text-align:left">同じ色の石の子を集めると、3人・10人・全員で、かけらがもらえます。</p>${teams().map(t => { const i = TEAM.findIndex((x, i) => !S.prize[t.c + i]), need = i < 0 ? t.all : teamAt(t, i); return `<div class="tm"><i style="background:${t.c === '虹' ? 'linear-gradient(135deg,#ff9ccb,#ffe27a,#8fd8ff)' : Draw.COLOR[t.c]}"></i><div><b>${t.c}の石</b> <span>${t.got} / ${t.all}人</span>${meter(t.got, need)}</div>${i < 0 ? '<small>全員！</small>' : t.got >= need ? `<button data-p="${t.c + i}" data-c="${TEAM[i][1]}">+${TEAM[i][1]}</button>` : `<small>あと${need - t.got}人で<br>+${TEAM[i][1]}</small>`}</div>`; }).join('')}`;
}
function take(id, c) {
  if (S.prize[id]) return; S.prize[id] = 1; S.coins += c; save(); Snd.init(); Snd.play('clear'); const p = PRIZE.find(x => 'p' + x[0] === id); zuk();
  const d = $('det'), k = { p123: 1, p200: 2, p369: 3 }[id]; if (k) { S.skin = k; save(); }
  if (!p) return; d.innerHTML = `<span class="new">${p[0]}人あつめた！</span><h2>${p[1]}</h2><p>${{ p20: '好きな部員を選んで「おともにする」を押すと、いっしょにもぐって力を貸してくれるよ。', p100: '2人の力を組み合わせよう。', p246: '3人そろって、にぎやかにもぐろう。' }[id] || (k ? 'さっそく乗りかえたよ。色は「ごほうび」の画面で変えられる。' : c ? '「強化」に使おう。' : 'これからずっと続くよ。')}</p><button class="pri" id="dx" style="max-width:320px">${/^p(20|100|246)$/.test(id) ? 'おともを選ぶ' : 'やった！'}</button>`;
  $('dx').onclick = () => { d.hidden = true; if (/^p(20|100|246)$/.test(id)) { tab = 'list'; flt = 'got'; } zuk(); }; d.hidden = false;
}
const LINES = ['ありがとう！やった！', '見つけてくれて、ありがとう！', 'わあ、外だ！やったー！', '待ってたよ！うれしい！', 'やったー！よろしくね！', 'いっくよー！', 'また会えたね！'], LOCK = [0, 0, 1, 2, 3, 4, 5];
function det(n) {
  const m = by(n), f = S.found[n], k = SKILLS[skillOf(m.color)], d = $('det'), o = S.oto.indexOf(n), b = BONUS[OTOMO[skillOf(m.color)]], lv = love(n);
  d.innerHTML = f ? `<i></i><h2>${m.name}</h2><p class="st" style="color:var(--gold);font-weight:800">${m.stone}${m.grade ? '　' + m.grade : ''}</p>${hearts(n)}<p>${m.pers}</p><dl class="pw"><dt>相棒の時</dt><dd>必殺「${k.name}」<br>${k.desc}</dd><dt>おともの時</dt><dd>「${b.name}」の力で始まる</dd></dl>
    <button class="pri" id="dm">${S.mate === n ? 'いまの相棒' : '相棒にする'}</button>${S.mate === n ? '' : `<button class="sec" id="do">${o >= 0 ? 'おともをはずす' : slots() ? 'おともにする' : 'おともは、20人のごほうびで使えるよ'}</button>`}
    ${canMeet() ? `<button class="sec" id="dt">${meetText(m)}</button>` : ''}
    <div class="vo">${LINES.map((t, i) => lv >= LOCK[i] ? `<button data-v="${i}">▶\uFE0E ${t}</button>` : `<span>♥${LOCK[i]}で聞ける声</span>`).join('')}</div><p class="foot">相棒かおともにして100mまでもぐると、なかよし度が上がり、必殺技も早くたまる</p>
    <button class="sec" id="dx">とじる</button>`
    : `<h2>まだ見つかっていない子</h2><p>${m.color === '虹' && n < 367 ? '' : '石の色は「' + m.color + '」。'}${where(m)}よ。</p><button class="sec" id="dx" style="width:200px">とじる</button>`;
  if (f) {
    bust(d.querySelector('i'), n); Snd.init(); Snd.vload(vno(n) + '_0'); d.querySelectorAll('[data-v]').forEach(x => x.onclick = () => { Snd.init(); Snd.voice(vno(n) + '_' + x.dataset.v); });
    if ($('dt')) $('dt').onclick = () => meet(n, 'zukan');
    $('dm').onclick = () => { S.mate = n; S.oto = S.oto.filter(x => x !== n); save(); Snd.play('tap'); title(); };
    if ($('do')) { $('do').disabled = !slots(); $('do').onclick = () => { if (o >= 0) S.oto.splice(o, 1); else { S.oto.push(n); while (S.oto.length > slots()) S.oto.shift(); Snd.voice(vno(n) + '_5'); } save(); d.hidden = true; zuk(); }; }
  }
  $('dx').onclick = () => d.hidden = true; d.hidden = false; d.scrollTop = 0;
}
function ups() {
  state = 'ups'; $('ups').innerHTML = `<div class="hd">${back}<h2>強化</h2><b>かけら ${S.coins}</b></div><div class="ups">${Object.keys(UPGRADES).map(k => { const u = UPGRADES[k], l = S.up[k], c = upCost(l); return `<div class="up"><div><h3>${u.name}</h3><p>${u.desc}</p><div class="dots" aria-label="${l}段階">${Array.from({ length: UP_MAX }, (_, i) => `<i class="${i < l ? 'f' : ''}"></i>`).join('')}</div></div><button data-u="${k}" ${l >= UP_MAX || S.coins < c ? 'disabled' : ''}>${l >= UP_MAX ? '最大' : c}</button></div>`; }).join('')}</div><p class="foot" style="margin:18px 0">石のかけらは、もぐるたびにもらえます。深くもぐるほど、部員を見つけるほど多くなります。</p><button class="pri" id="ugo">もぐる</button>`;
  wire($('ups')); $('ugo').onclick = start; $('ups').querySelectorAll('[data-u]').forEach(b => b.onclick = () => { const k = b.dataset.u, c = upCost(S.up[k]); if (S.coins < c || S.up[k] >= UP_MAX) return; S.coins -= c; S.up[k]++; save(); Snd.init(); Snd.play('oil'); ups(); }); show('ups');
}
function notes() { state = 'notes'; $('notes').innerHTML = `<div class="hd">${back}<h2>部活ノート</h2><b>${Object.keys(S.notes).length} / ${NOTES.length}</b></div>${dailyHtml()}${NOTES.map(([id, t, c]) => `<div class="nt ${S.notes[id] ? 'ok' : ''}"><span>${t}</span><b>${S.notes[id] ? '達成' : '+' + c}</b></div>`).join('')}`; wire($('notes')); show('notes'); }
$('bgo').onclick = start; $('bstar').onclick = () => { S.star = ((S.star || 0) + 1) % (starMax() + 1); save(); title(); }; $('bmate').onclick = () => { flt = 'got'; tab = 'list'; zuk(); }; $('bzuk').onclick = () => { flt = 'all'; tab = waitG() ? 'gift' : waitT() ? 'team' : 'list'; zuk(); }; $('bup').onclick = ups; $('bnote').onclick = notes;
addEventListener('claude:export', e => e.detail.setRows('#grid', G.map(m => ({ 番号: m.n, 名前: S.found[m.n] ? m.name : '?', 石: S.found[m.n] ? m.stone : '?', 発見: S.found[m.n] ? 'はい' : 'まだ' }))));
// アプリの「戻る」ボタン:遊んでいる時は「ひと休み」、ほかの画面からは部室へ。部室にいる時は false を返し、アプリのホームへ戻る
window.__ishikenBack = () => { if (state === 'stageMenu') return false; if ($('soundPanel').open) { $('soundPanel').close(); return true; } if (!$('det').hidden) { $('det').hidden = true; return true; } if (state === 'play') { pause(); return true; } if (state === 'title') return false; if (state === 'pau') { $('bend').click(); return true; } title(); return true; };
window.__t = { step, get g() { return g; }, get state() { return state; }, S, set held(v) { held = v; }, start, finish, skill };
if (mission) {
  $('bend').textContent = 'ステージを選ぶ';
  state = 'stageMenu';
  requestAnimationFrame(loop);
  return (options, callback) => {
    mission = options;
    leave = callback;
    S.snd = mission.sound;
    S.found = { 1: 1 };
    hudK = '';
    applyAudio();
    start();
    last = performance.now();
  };
}
title(); requestAnimationFrame(loop);
}
