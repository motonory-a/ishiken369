/* いしけん！キラキラ発掘大作戦 ― ゲームの中身(絵や音はいっさい持たない。node でも動く)
   1マス = 1メートル。よこ7マス、下へ369メートル。 */
(function (root) {
'use strict';
const COLS = 7, GOAL = 369;

// 地層。to = ここまでの深さ、cols = 出てくる結晶の色(この色の石の子が見つかる)
const LAYERS = [
  { to: 40,  name: '校庭の下',       cols: ['茶', '橙', '黄'] },
  { to: 90,  name: '水晶のほら穴',   cols: ['透明', '白', 'ピンク'] },
  { to: 150, name: 'みどりの回廊',   cols: ['緑', '黄', '金銀'] },
  { to: 210, name: '地底のみずうみ', cols: ['水色', '青', '透明'] },
  { to: 270, name: '紫の大空洞',     cols: ['紫', 'ピンク', '黒'] },
  { to: 330, name: '炎の道',         cols: ['赤', '橙', '黒'] },
  { to: 999, name: '虹の間',         cols: ['虹', '青', '赤', '黄'] },
];
// 地層ごとの仕掛け(名前と説明)。はじめて入った時に教える
const GIMMICK = [
  null,
  ['共鳴する水晶', '7個以上まとめてくだくと、下にある同じ色もいっしょにひびいてくだけるよ'],
  ['光る苔', 'ここの結晶は、くだくとランプが多めに回復するよ'],
  ['地底の滝', '水の流れる列に入ると、下まで一気にすべり落ちるよ'],
  ['大きな結晶', '3マス×3マスの大きな結晶がある。ねらってくだこう'],
  ['導火線', 'はぜ石がななめに並んでいる。1つくだくと、つぎつぎに爆発するよ'],
  ['虹のかけ橋', '虹の結晶は、どの色ともつながるよ'],
];
const same = (a, b) => a === b || a === '虹' || b === '虹';
const layerAt = r => { for (let i = 0; i < LAYERS.length; i++) if (r < LAYERS[i].to) return i; return LAYERS.length - 1; };

// 特別な3人がいる深さ
const SPECIAL = { 123: 367, 246: 368, 369: 369 };

const SKILLS = {
  prism:  { name: 'プリズム・ランプ', desc: 'ランプが30回復し、しばらく遠くまで明るくなる', cols: ['透明', '白'] },
  burst:  { name: '紅蓮ばくれつ',     desc: 'まわり2マスをまとめて吹き飛ばす',             cols: ['赤', '橙'] },
  stream: { name: '水脈ドリル',       desc: '真下へ9マス、一気に突き抜ける',               cols: ['青', '水色'] },
  forest: { name: 'いやしの若葉',     desc: 'ランプが45回復する',                           cols: ['緑'] },
  pull:   { name: 'ひきよせの環',     desc: '見えている結晶をぜんぶ集める',                 cols: ['紫', 'ピンク'] },
  gold:   { name: '黄金の手',         desc: 'まわりの土と岩を結晶に変える',                 cols: ['黄', '金銀'] },
  quake:  { name: '大地のひびき',     desc: '下の3段をよこ一列くずす',                     cols: ['茶', '黒'] },
  miroku: { name: 'みろくの光',       desc: 'ランプ20回復、結晶集め、大爆発をいっぺんに',   cols: ['虹'] },
};
const skillOf = color => { for (const k in SKILLS) if (SKILLS[k].cols.includes(color)) return k; return 'miroku'; };

// 強化。lv は 0〜8
const UPGRADES = {
  lamp:  { name: 'ランプ油',     desc: 'もぐれる時間がのびる' },
  drill: { name: 'ドリル',       desc: '掘る速さが上がり、岩に強くなる' },
  sense: { name: '石の声',       desc: '原石が見つかりやすくなる' },
  spark: { name: 'ひらめき',     desc: '必殺技が早くたまる' },
};
// 地層の入り口の宝箱。3つの中から1つ、通った列のものが手に入る(その回だけの力。重ねると強くなる)
const BONUS = {
  drill:  { name: '高速ドリル', desc: '掘る速さが上がった',       col: '#ff9a5c' },
  lamp:   { name: '大ランプ',   desc: 'ランプが大きくなって回復', col: '#ffd34d' },
  magnet: { name: 'じしゃく',   desc: 'となりの結晶も集まる',     col: '#d9a8ff' },
  chain:  { name: '連鎖のばし', desc: '連鎖が切れにくくなった',   col: '#7fe0a0' },
  bomb:   { name: '爆発ドリル', desc: '12段ごとに爆発する',       col: '#ff7f7f' },
  coin:   { name: 'かけら倍',   desc: 'もらえるかけらが増えた',   col: '#ffe9a0' },
  spark:  { name: '必殺チャージ', desc: '必殺技が早くたまる',     col: '#8fd8ff' },
  radar:  { name: '仲間レーダー', desc: '原石が出やすくなった',   col: '#ff9ccb' },
};
// おともの力:必殺技の系統ごとに、宝箱1つ分の力で始まる
const OTOMO = { prism: 'lamp', burst: 'bomb', stream: 'drill', forest: 'radar', pull: 'magnet', gold: 'coin', quake: 'chain', miroku: 'spark' };
const UP_MAX = 8;
const upCost = lv => Math.round(80 * Math.pow(1.62, lv) / 10) * 10;

function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

class Game {
  /* opt: seed, chars:[{n,color}], found:Set, up:{lamp,drill,sense,spark}, color:相棒の石の色 */
  constructor(opt) {
    this.rand = rng(opt.seed || 1);
    this.chars = opt.chars; this.found = opt.found || new Set(); this.used = new Set();
    const u = this.up = Object.assign({ lamp: 0, drill: 0, sense: 0, spark: 0 }, opt.up);
    this.skill = skillOf(opt.color);
    this.lampMax = 100 + u.lamp * 16; this.lamp = this.lampMax;
    this.digTime = 0.205 - u.drill * 0.0095; this.moveTime = 0.105 - u.drill * 0.004;
    this.power = 1 + u.drill * 0.2;
    this.rows = []; this.base = 0; this.nextN = 7; this.nextOil = 13; this.nextG = 0; this.fall = null; this.big = null; this.fuse = null; this.lastK = -9;
    this.p = { c: 3, r: -1, x: 3, y: -1, fx: 3, fy: -1, t: 0, d: 0, cd: 0, face: 'down', falling: 0 };
    this.time = 0; this.depth = 0; this.gems = 0; this.score = 0; this.combo = 0; this.comboT = 0; this.best = 0;
    this.fever = 0; this.gauge = 0; this.bright = 0; this.bombs = []; this.rocks = []; this.streamN = 0;
    this.got = []; this.ev = []; this.over = false; this.clear = false; this.layer = 0;
    this.bn = {}; this.star = opt.star || 0; this.coinMul = opt.coinMul || 1; this.love = opt.love || 0; this.bombN = 0;
    for (const k of opt.gift || []) k === 'gauge' ? this.gauge = 100 : this.takeBonus(k);
    this.gen(18);
  }
  takeBonus(k) {
    this.bn[k] = (this.bn[k] || 0) + 1;
    if (k === 'drill') { this.digTime *= .84; this.moveTime *= .88; this.power += .3; }
    if (k === 'lamp') { this.lampMax += 22; this.lamp = Math.min(this.lampMax, this.lamp + 30); }
  }
  emit(k, o) { this.ev.push(Object.assign({ k }, o)); }

  /* ---- 地形づくり ---- */
  pickGirl(layer) {
    const cols = LAYERS[layer].cols, free = c => c.n < 367 && !this.used.has(c.n);
    let pool = this.chars.filter(c => free(c) && cols.includes(c.color) && !this.found.has(c.n));
    if (!pool.length) pool = this.chars.filter(c => free(c) && !this.found.has(c.n));
    if (!pool.length) pool = this.chars.filter(c => free(c) && cols.includes(c.color));
    // 主要の6人は早めに出会えるように
    const six = pool.filter(c => c.n <= 6);
    const g = six.length && this.rand() < 0.5 ? six[this.rand() * six.length | 0] : pool[this.rand() * pool.length | 0];
    this.used.add(g.n); return g.n;
  }
  gen(to) {
    while (this.rows.length < to) {
      const r = this.rows.length, R = this.rand, L = layerAt(r), cols = LAYERS[L].cols, row = [];
      // 特別な部屋:4段の空洞と、その下のかたい床
      const sp = Object.keys(SPECIAL).map(Number).find(d => r >= d - 3 && r <= d + 1);
      if (sp) {
        for (let c = 0; c < COLS; c++) row.push(r <= sp ? { t: 0 } : (sp === GOAL ? { t: 'K' } : { t: 'D', hp: 1, v: c % 4 }));
        if (r === sp) row[1 + (R() * 5 | 0)] = { t: 'N', n: SPECIAL[sp], hp: 1 };
        this.rows.push(row); this.nextN = Math.max(this.nextN, sp + 10); this.lastK = r; continue;
      }
      // 宝箱の段:左・まん中・右の3つから選ぶ
      if (r > 20 && LAYERS.some(l => l.to + 10 === r)) {
        const ks = Object.keys(BONUS), pick = []; while (pick.length < 3) { const k = ks[R() * ks.length | 0]; if (!pick.includes(k)) pick.push(k); }
        const P = i => ({ t: 'P', b: pick[i], g: i, hp: 1 }); this.rows.push([P(0), P(0), { t: 'K' }, P(1), { t: 'K' }, P(2), P(2)]); this.lastK = r; continue;
      }
      const hard = Math.min(1, r / 340 + this.star * .08), up = this.rows[r - 1];
      for (let c = 0; c < COLS; c++) {
        const x = R(), v = R() * 4 | 0; let cell;
        const pg = 0.30 + 0.05 * Math.sin(r * 0.35), ps = 0.06 + hard * 0.22;
        // 結晶は、となりや上と同じ色になりやすい = かたまりができる
        const near = [up && up[c], row[c - 1]].filter(q => q && q.t === 'G');
        if (near.length && R() < 0.46) cell = { t: 'G', c: near[R() * near.length | 0].c, hp: 1, v };
        else if (x < pg * 0.55) cell = { t: 'G', c: cols[R() * cols.length | 0], hp: 1, v };
        else if (x < pg * 0.55 + ps) cell = { t: 'S', hp: 2 + (r > 200 ? 1 : 0), v };
        else if (r > 14 && x > 0.955 - hard * 0.02) cell = { t: 'B', hp: 1.5, v };
        else if (r > 24 && x > 0.93 - hard * 0.02) cell = { t: 'X', hp: 1, v };
        else if (r > 4 && x > 0.885) cell = { t: 0 };
        else cell = { t: 'D', hp: 1, v };
        row.push(cell);
      }
      // 地層の仕掛け(宝箱の段のすぐ下までは出さない)
      const top = L ? LAYERS[L - 1].to : 0;
      if (r > top + 13 && r < LAYERS[L].to - 7) {
        if (r >= this.nextG && !this.fall && !this.big && !this.fuse) {
          if (L === 3) { this.fall = { c: R() * COLS | 0, n: 6 }; this.nextG = r + 15; }
          else if (L === 4) { this.big = { c: R() * (COLS - 2) | 0, n: 3, col: cols[R() * cols.length | 0] }; this.nextG = r + 11; }
          else if (L === 5) { const d = R() < .5 ? 1 : -1; this.fuse = { c: d > 0 ? R() * 3 | 0 : 6 - (R() * 3 | 0), d, n: 4 }; this.nextG = r + 13; }
        }
      }
      let gim = false;
      if (this.fall) { const f = this.fall; gim = true; row[f.c] = { t: 0, w: 1 }; for (const c of [f.c - 1, f.c + 1]) if (c >= 0 && c < COLS && R() < .45) row[c] = { t: 'G', c: '水色', hp: 1, v: r & 3 }; if (!--f.n) this.fall = null; }
      if (this.big) { const b = this.big; gim = true; for (let i = 0; i < 3; i++) row[b.c + i] = { t: 'G', c: b.col, hp: 1, v: (r + i) & 3 }; if (!--b.n) this.big = null; }
      if (this.fuse) { const f = this.fuse; gim = true; row[f.c] = { t: 'X', hp: 1, v: 0 }; f.c += f.d; if (!--f.n || f.c < 0 || f.c >= COLS) this.fuse = null; }
      // 岩盤:続けて出さない。1段に多くても4マス = 必ずよけられる
      if (!gim && r > 30 && r - this.lastK > 4 && !LAYERS.some(l => l.to + 10 > r && l.to + 10 - r < 5) && R() < 0.16 + hard * 0.14) {
        const w = 2 + (R() * 3 | 0), s = R() * (COLS - w + 1) | 0;
        for (let i = 0; i < w; i++) row[s + i] = { t: 'K' };
        this.lastK = r;
      }
      const spot = () => { let c, i = 0; do c = R() * COLS | 0; while (row[c].t === 'K' && i++ < 30); return c; };
      if (r >= this.nextOil) { row[spot()] = { t: 'O', hp: 1 }; this.nextOil = r + 9 + (R() * 5 | 0); }
      if (r >= this.nextN) {
        let c = spot(), i = 0; while (row[c].t === 'O' && i++ < 30) c = spot();
        if (row[c].t !== 'O') { row[c] = { t: 'N', n: this.pickGirl(L), hp: 1 }; this.nextN = r + Math.round((15 + R() * 9) / (1 + this.up.sense * 0.09 + (this.bn.radar || 0) * .35)); }
      }
      this.rows.push(row);
    }
  }
  at(r, c) { if (c < 0 || c >= COLS) return { t: 'K' }; if (r < 0) return { t: 0 }; if (r >= this.rows.length) this.gen(r + 6); return this.rows[r][c]; }
  set(r, c, cell) { if (r >= 0 && this.rows[r]) this.rows[r][c] = cell; }

  /* ---- こわす ---- */
  gem(r, c, col) {
    this.gems++; this.combo++; this.comboT = 1.25 + (this.bn.chain || 0) * .7; this.best = Math.max(this.best, this.combo);
    this.score += 10 + Math.min(90, this.combo * 2);
    this.lamp = Math.min(this.lampMax, this.lamp + (layerAt(Math.max(0, r)) === 2 ? 0.22 : 0.1)); // みどりの回廊は多めに回復
    if (this.gauge < 100) { this.gauge = Math.min(100, this.gauge + 1.9 * (1 + this.up.spark * 0.14 + this.love * .08 + (this.bn.spark || 0) * .5)); if (this.gauge >= 100) this.emit('ready', {}); }
    this.emit('gem', { r, c, col, combo: this.combo });
    if (this.combo >= 50 && !this.fever) { this.fever = 6; this.lamp = Math.min(this.lampMax, this.lamp + 12); this.emit('fever', {}); }
  }
  breakCell(r, c) {
    const q = this.at(r, c);
    if (!q.t || q.t === 'K') return false;
    if (q.t === 'G') {
      const list = [[r, c, 0]], seen = new Set([r + ',' + c]);
      for (let i = 0; i < list.length && list.length < 60; i++) {
        const [a, b, d] = list[i];
        for (const [y, x] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) {
          if (x < 0 || x >= COLS || y < 0 || y >= this.rows.length || seen.has(y + ',' + x)) continue;
          const n = this.rows[y][x]; if (n.t === 'G' && same(n.c, q.c)) { seen.add(y + ',' + x); list.push([y, x, d + 1]); }
        }
      }
      if (list.length >= 7 && layerAt(r) === 1) { // 共鳴:下の5段の同じ色も
        const n0 = list.length; for (let y = r + 1; y <= r + 5; y++) for (let x = 0; x < COLS; x++) if (!seen.has(y + ',' + x) && this.at(y, x).t === 'G' && this.at(y, x).c === q.c) { seen.add(y + ',' + x); list.push([y, x, 9]); }
        if (list.length > n0) this.emit('echo', { r, c, col: q.c });
      }
      for (const [a, b] of list) { const k = this.rows[a][b].c; this.set(a, b, { t: 0 }); this.gem(a, b, k); }
      if (list.length >= 5) this.emit('cluster', { r, c, n: list.length, col: q.c });
      return true;
    }
    if (q.t === 'P') { const was = this.boxRow === r; this.boxRow = r; for (let x = 0; x < COLS; x++) if (this.rows[r][x].t === 'P' || this.rows[r][x].t === 'K') this.set(r, x, { t: 0 }); if (!was) { this.takeBonus(q.b); this.emit('bonus', { r, c, b: q.b }); } return true; }
    this.set(r, c, { t: 0 });
    if (q.t === 'X') { this.bombs.push({ r, c, t: 0.26 }); this.emit('fuse', { r, c }); }
    else if (q.t === 'O') { this.lamp = Math.min(this.lampMax, this.lamp + 15); this.emit('oil', { r, c }); }
    else if (q.t === 'N') { this.got.push(q.n); this.score += 500; this.lamp = Math.min(this.lampMax, this.lamp + 9); this.emit('girl', { r, c, n: q.n }); if (q.n === 369) { this.clear = true; this.depth = GOAL; } }
    else { this.score += q.t === 'D' ? 1 : 4; this.emit('dig', { r, c, t: q.t }); }
    return true;
  }
  // 先読み:いまの列を掘ると、まとめてくだける結晶(絵だけに使う。ゲームは変えない)
  preview(deep = 7) {
    const p = this.p, to = this.aim == null ? p.c : this.aim, out = new Map(), start = [];
    for (let c = p.c; c !== to; c += to > p.c ? 1 : -1) { const n = c + (to > p.c ? 1 : -1); if (this.at(p.r, n).t === 'K') break; start.push([p.r, n]); }
    for (let r = p.r + 1; r <= p.r + deep; r++) { const t = this.at(r, to).t; if (t === 'K' || t === 'P') break; start.push([r, to]); if (this.bn.magnet) start.push([r, to - 1], [r, to + 1]); }
    for (const [r, c] of start) {
      const q = this.at(r, c); if (q.t !== 'G' || out.has(r * 7 + c)) continue; const list = [[r, c]]; out.set(r * 7 + c, q.c);
      for (let i = 0; i < list.length && list.length < 60; i++) for (const [y, x] of [[list[i][0] + 1, list[i][1]], [list[i][0] - 1, list[i][1]], [list[i][0], list[i][1] + 1], [list[i][0], list[i][1] - 1]]) {
        if (x < 0 || x >= COLS || y < 0 || y >= this.rows.length || out.has(y * 7 + x)) continue; const n = this.rows[y][x]; if (n.t === 'G' && same(n.c, q.c)) { out.set(y * 7 + x, q.c); list.push([y, x]); }
      }
    }
    return out;
  }
  blast(r, c, rad) {
    this.emit('blast', { r, c, rad });
    for (let y = r - rad; y <= r + rad; y++) for (let x = c - rad; x <= c + rad; x++) {
      const q = x >= 0 && x < COLS && y >= 0 ? this.at(y, x) : { t: 0 };
      if (q.t && q.t !== 'K' && q.t !== 'N' && q.t !== 'O' && q.t !== 'P') this.breakCell(y, x); // 原石と油は壊さない
    }
  }

  /* ---- 必殺技 ---- */
  useSkill() {
    if (this.over || this.gauge < 100) return false;
    this.gauge = 0; const { r, c } = this.p, heal = n => this.lamp = Math.min(this.lampMax, this.lamp + n);
    this.emit('skill', { id: this.skill, r, c });
    const pull = () => { for (let y = Math.max(0, r - 4); y <= r + 8; y++) for (let x = 0; x < COLS; x++) if (this.at(y, x).t === 'G') { const g = this.rows[y][x]; this.set(y, x, { t: 0 }); this.gem(y, x, g.c); } };
    switch (this.skill) {
      case 'prism': heal(30); this.bright = 14; break;
      case 'burst': this.blast(r, c, 2); break;
      case 'stream': this.streamN = 9; break;
      case 'forest': heal(45); break;
      case 'pull': pull(); break;
      case 'gold': { const k = LAYERS[layerAt(Math.max(0, r))].cols[0]; for (let y = r; y <= r + 5; y++) for (let x = c - 2; x <= c + 2; x++) { const q = this.at(y, x); if (x >= 0 && x < COLS && ['D', 'S', 'B', 'X'].includes(q.t)) this.set(y, x, { t: 'G', c: k, hp: 1, v: (x + y) & 3 }); } break; }
      case 'quake': for (let y = r + 1; y <= r + 3; y++) for (let x = 0; x < COLS; x++) { const q = this.at(y, x); if (!['N', 'O', 'K', 'P', 0].includes(q.t)) this.breakCell(y, x); } break;
      default: heal(20); pull(); this.blast(r, c, 2);
    }
    return true;
  }

  /* ---- 進める ---- */
  go(r, c, d) { const p = this.p; p.fx = p.x; p.fy = p.y; p.r = r; p.c = c; p.t = 0; p.d = d; }
  update(dt, dir) {
    if (this.over) return;
    const p = this.p; this.time += dt;
    this.lamp -= dt * (this.drain || 1) * (1 + this.star * .14) * (this.fever ? 0.4 : 1) * (3.5 + Math.min(8.1, Math.max(0, p.r) * 0.0238));
    if (this.bright > 0) this.bright -= dt;
    if (this.fever > 0) { this.fever -= dt; if (this.fever <= 0) { this.fever = 0; this.combo = 0; this.emit('feverEnd', {}); } }
    else if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }

    for (const b of this.bombs) b.t -= dt;
    const go = this.bombs.filter(b => b.t <= 0); this.bombs = this.bombs.filter(b => b.t > 0);
    for (const b of go) this.blast(b.r, b.c, 1);

    // 落石:支えがなくなると、ふるえてから落ちる
    const pr = Math.max(0, p.r);
    for (let y = Math.min(this.rows.length - 2, pr + 9); y >= Math.max(0, pr - 9); y--) for (let c = 0; c < COLS; c++) {
      const q = this.rows[y][c]; if (q.t !== 'B') continue;
      if (this.rows[y + 1][c].t === 0 && !(p.r === y + 1 && p.c === c && !q.w)) {
        if (!q.w) this.emit('shake', { r: y, c }); q.w = (q.w || 0) + dt;
        if (q.w > 0.6) { this.set(y, c, { t: 0 }); this.rocks.push({ r: y, c, y, v: 3, hit: false }); }
      } else q.w = 0;
    }
    for (const k of this.rocks) {
      k.v = Math.min(15, k.v + 26 * dt); k.y += k.v * dt;
      if (!k.hit && Math.abs(p.x - k.c) < 0.6 && Math.abs(p.y - k.y) < 0.75) { k.hit = k.dead = true; if (!this.fever) { this.lamp -= 11; this.combo = 0; } this.emit('hurt', { r: p.r, c: p.c }); }
      const below = Math.floor(k.y) + 1;
      if (!k.dead && this.at(below, k.c).t !== 0) { k.dead = true; this.emit('dig', { r: Math.floor(k.y), c: k.c, t: 'B' }); }
      if (k.y > pr + 16) k.dead = true;
    }
    this.rocks = this.rocks.filter(k => !k.dead);

    // 自機
    if (p.d > 0) { p.t += dt; const u = Math.min(1, p.t / p.d); p.x = p.fx + (p.c - p.fx) * u; p.y = p.fy + (p.r - p.fy) * u; if (u >= 1) { p.d = 0; p.x = p.c; p.y = p.r; if (p.r > this.depth) { this.depth = p.r; this.score += 5; this.passed(); } } }
    if (p.cd > 0) p.cd -= dt;
    if (p.d === 0) {
      const L = layerAt(Math.max(0, p.r)); if (L !== this.layer) { this.layer = L; this.emit('layer', { i: L }); }
      const under = this.at(p.r + 1, p.c);
      if (under.t === 0) { p.falling++; this.go(p.r + 1, p.c, Math.max(0.034, 0.075 - p.falling * 0.008)); }
      else {
        if (p.falling > 2) this.emit('land', { h: p.falling }); p.falling = 0;
        if (this.streamN > 0) { this.streamN--; if (under.t === 'K') this.streamN = 0; else { this.breakCell(p.r + 1, p.c); this.go(p.r + 1, p.c, 0.045); } }
        else if (dir && p.cd <= 0) this.act(dir);
      }
    }
    this.gen(p.r + 18);
    if (this.clear) { this.over = true; this.emit('over', { clear: true }); }
    else if (this.lamp <= 0) { this.lamp = 0; this.over = true; this.emit('over', { clear: false }); }
  }
  passed() { // 1段もぐるたびの、宝箱の力
    const { r, c } = this.p, b = this.bn;
    if (b.magnet) for (const [y, x] of [[r, c - 1], [r, c + 1]]) if (x >= 0 && x < COLS && this.at(y, x).t === 'G') this.breakCell(y, x);
    if (b.bomb && r > 0 && ++this.bombN >= 12) { this.bombN = 0; this.blast(r, c, Math.min(3, b.bomb)); }
  }
  // らくらく操作:aim(行きたい列)へ横に動き、着いたら下へ。岩盤は自動でよける
  steer() {
    const p = this.p, aim = this.aim == null ? p.c : this.aim, e = this.esc;
    if (p.d > 0 || p.cd > 0) return null;
    if (p.r === GOAL) { for (let c = 0; c < COLS; c++) if (this.at(p.r, c).t === 'N') return c < p.c ? 'left' : 'right'; }
    if (e && e.r === p.r) return e.c === p.c ? 'down' : e.c < p.c ? 'left' : 'right';
    if (this.at(p.r + 1, p.c).t === 'K' && (aim === p.c || this.at(p.r + 1, aim).t === 'K')) {
      let b = -1; for (let c = 0; c < COLS; c++) if (this.at(p.r + 1, c).t !== 'K' && (b < 0 || Math.abs(c - p.c) + Math.abs(c - aim) * .1 < Math.abs(b - p.c) + Math.abs(b - aim) * .1)) b = c;
      if (b >= 0) { this.esc = { r: p.r, c: b }; return b < p.c ? 'left' : 'right'; }
    }
    if (aim !== p.c) { const d = aim < p.c ? -1 : 1; if (this.at(p.r, p.c + d).t !== 'K') return d < 0 ? 'left' : 'right'; }
    return 'down';
  }
  act(dir) {
    this.acts = (this.acts || 0) + 1;
    const p = this.p, c = p.c + (dir === 'left' ? -1 : dir === 'right' ? 1 : 0), r = p.r + (dir === 'down' ? 1 : 0);
    p.face = dir; if (c < 0 || c >= COLS) return;
    const q = this.at(r, c);
    if (q.t === 0) return this.go(r, c, this.moveTime);
    if (q.t === 'K') { p.cd = 0.16; this.emit('clink', { r, c }); return; }
    q.hp -= this.fever ? 9 : this.power;
    if (q.hp > 0) { p.cd = this.digTime; this.emit('crack', { r, c, t: q.t }); return; }
    this.breakCell(r, c); this.go(r, c, this.fever ? 0.07 : this.digTime);
  }
  coins() { return Math.round((this.gems * 1.0 + this.depth * 0.8 + this.got.length * 30 + (this.clear ? 500 : 0)) * (1 + (this.bn.coin || 0) * .4) * (1 + this.star * .25) * this.coinMul); }

  /* 自動で遊ぶ手(題名の画面の見本と、難しさの検査に使う) */
  bot() {
    const p = this.p; if (this.gauge >= 100) this.useSkill();
    if (this._r !== p.r) { this._r = p.r; this._n = 0; } this._n++;
    if (this.at(p.r + 1, p.c).t === 'K' || p.r === GOAL) {
      let best = null; for (let c = 0; c < COLS; c++) { const q = p.r === GOAL ? this.at(p.r, c) : this.at(p.r + 1, c), ok = p.r === GOAL ? q.t === 'N' : q.t !== 'K'; if (ok && (best === null || Math.abs(c - p.c) < Math.abs(best - p.c))) best = c; }
      if (best !== null && best !== p.c) { this._k = p.r; return best < p.c ? 'left' : 'right'; }
    }
    if (this._k === p.r || this._n > 16) return 'down'; // 岩盤をよけたら、まず下へ(行ったり来たりしない)
    let t = null, bd = 99;
    for (let y = p.r; y <= p.r + 5; y++) for (let c = 0; c < COLS; c++) { const q = this.at(y, c); if (q.t !== 'N' && q.t !== 'O') continue; const dx = Math.abs(c - p.c), dy = y - p.r; if (dx > dy + 3) continue; const d = dx + dy - (q.t === 'N' ? 3 : 0); if (d < bd) { bd = d; t = { y, c }; } }
    if (t && t.c !== p.c && (Math.abs(t.c - p.c) >= t.y - p.r)) { const d = t.c < p.c ? -1 : 1; if (this.at(p.r, p.c + d).t !== 'K') return d < 0 ? 'left' : 'right'; }
    if (!t) for (const d of [-1, 1]) if (this.at(p.r, p.c + d).t === 'G' && this.at(p.r + 1, p.c).t !== 'G') return d < 0 ? 'left' : 'right';
    return 'down';
  }
}
const api = { Game, COLS, GOAL, LAYERS, GIMMICK, SPECIAL, SKILLS, BONUS, OTOMO, UPGRADES, UP_MAX, upCost, layerAt, skillOf, rng };
if (typeof module !== 'undefined') module.exports = api; else root.Core = api;
})(typeof window !== 'undefined' ? window : this);
