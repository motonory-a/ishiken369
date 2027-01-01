/* 絵。地面・結晶・ドリル号・光・火花をその場で描く。人物の絵だけは img/ の画像を使う */
const Draw = (() => {
  const { COLS, GOAL, LAYERS, layerAt } = Core;
  const cv = document.getElementById('cv'), cx = cv.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  let focus = false;
  const COLOR = { '緑': '#5fe39a', '茶': '#d99a5b', 'ピンク': '#ff9ccb', '赤': '#ff5a6a', '黒': '#8f8ba8', '白': '#f4efff', '青': '#4f7dff', '黄': '#ffdf4d', '透明': '#c9efff', '水色': '#6fe0ff', '虹': '#d9a8ff', '紫': '#b27bff', '橙': '#ffa04a', '金銀': '#ffe39a' };
  // 地層の色:土・明るい所・暗い所・掘ったあとの奥の壁
  const PAL = [
    ['#3f6aa8', '#9dbdea', '#1f3560', '#0e1f3e'], ['#4a9fb5', '#a9e6ee', '#1f5666', '#0a3441'],
    ['#4d8a68', '#86c79c', '#2f5d47', '#16332b'], ['#3f78a6', '#7cb9dd', '#27527a', '#112a45'],
    ['#70509f', '#a988d8', '#4a3272', '#271947'], ['#9b463c', '#e08161', '#672a27', '#3a1513'],
    ['#5e58a0', '#a9a2f0', '#3c3773', '#1d1a40']];
  let W = 0, H = 0, S = 50, dpr = 1, spr = {}, bg = [], light, lx, cam = -4, shake = 0, flash = 0, flashC = '#fff', parts = [], pops = [], rings = [], tm = 0, spin = 0, lean = 0, squash = 0, face = null, mates = [], trail = [];

  const mix = (a, b, k) => { const p = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)), x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
  const make = (w, h, f) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); f(c.getContext('2d'), c.width, c.height); return c; };
  const poly = (g, pts, fill) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } };

  function prism(g, x, y, len, w, a, col, rainbow) { // 結晶の柱1本
    g.save(); g.translate(x, y); g.rotate(a);
    const lo = mix(col, '#1a0f33', 0.42), hi = mix(col, '#ffffff', 0.62), md = col;
    let f = md; if (rainbow) { f = g.createLinearGradient(-w, 0, w, -len); ['#ff8fb0', '#ffd873', '#7fe8b0', '#7fc4ff', '#c79bff'].forEach((c, i) => f.addColorStop(i / 4, c)); }
    poly(g, [[-w, 0], [-w, -len * 0.72], [0, -len], [w, -len * 0.72], [w, 0]], f);
    poly(g, [[w * 0.25, 0], [w * 0.25, -len * 0.66], [0, -len], [w, -len * 0.72], [w, 0]], rainbow ? '#4a2a8855' : lo);
    poly(g, [[-w, 0], [-w, -len * 0.72], [-w * 0.45, -len * 0.66], [-w * 0.45, 0]], hi);
    poly(g, [[-w, -len * 0.72], [0, -len], [w * 0.25, -len * 0.66], [-w * 0.45, -len * 0.66]], mix(col, '#ffffff', 0.82));
    g.restore();
  }
  // GPT作の部品(img/parts.webp:6列、1マス176px・間4px)と背景2枚。読みこめるまでは手描きの絵で動く
  const pic = { parts: new Image(), p2: new Image(), ...Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(i => ['b' + i, new Image()])) }, GEMS = ['茶', '橙', '黄', '透明', '白', 'ピンク', '緑', '金銀', '水色', '青', '紫', '黒', '赤', '虹'], SW = 460; let scene = [], opens = [], chests = [], turn = 0;
  const ok = i => i.complete && i.naturalWidth > 0, cell = (g, i, x, y, w) => g.drawImage(pic.parts, i % 6 * 180, (i / 6 | 0) * 180, 176, 176, x, y, w, w);
  const tint = (g, col, a, w) => { g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 1; const t = make(w, w, h => { h.drawImage(g.canvas, 0, 0); h.globalCompositeOperation = 'color'; h.fillStyle = col; h.fillRect(0, 0, w, w); }); g.globalAlpha = a; g.drawImage(t, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; };
  // 届いた絵で上書きする。絵が1枚届くたびに全部を作り直すと始めに引っかかるので、届いた分だけ作る
  const dress = () => { gems(); PAL.forEach((p, L) => back(L)); };
  function gems() {
    const s = S * dpr;
    if (ok(pic.parts)) {
      PAL.forEach((p, L) => {
        spr['D' + L] = [0, 1, 2, 3].map(v => make(s, s, (g, w) => { g.fillStyle = p[2]; g.fillRect(0, 0, w, w); cell(g, (L % 2 ? 4 : 0) + v, 0, 0, w); if (L > 1) { tint(g, p[0], .85, w); if (L === 5) { g.globalCompositeOperation = 'multiply'; g.globalAlpha = .6; g.fillStyle = '#ff6a50'; g.fillRect(0, 0, w, w); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; } } }));
        spr['S' + L] = [0, 1, 2, 3].map(v => make(s, s, (g, w) => { g.fillStyle = '#23202f'; g.fillRect(0, 0, w, w); if (v % 2) { g.translate(w, 0); g.scale(-1, 1); } cell(g, 25, 0, 0, w); }));
      });
      GEMS.forEach((k, i) => { spr['G' + k] = [0, 1, 2, 3].map(v => make(s, s, (g, w) => { g.fillStyle = mix(COLOR[k], '#140b2b', .72); g.fillRect(0, 0, w, w); if (v % 2) { g.translate(w, 0); g.scale(-1, 1); } cell(g, 8 + i, w * .01, w * .01, w * .98); })); });
      spr.K = make(s, s, (g, w) => { g.fillStyle = '#0c0a14'; g.fillRect(0, 0, w, w); cell(g, 26, 0, 0, w); });
      spr.X = make(s, s, (g, w) => cell(g, 27, 0, 0, w)); spr.B = make(s, s, (g, w) => cell(g, 28, 0, 0, w)); spr.O = make(s, s, (g, w) => cell(g, 29, 0, 0, w));
      spr.N = make(s * 1.5, s * 1.5, (g, w) => cell(g, 22, 0, 0, w)); spr.N2 = make(s * 1.5, s * 1.5, (g, w) => cell(g, 23, 0, 0, w)); spr.N3 = make(s * 2, s * 2, (g, w) => cell(g, 24, 0, 0, w));
    }
  }
  function back(L) { // 地層ごとの背景7枚。石のマスを見やすくするため、うすく暗くする
    scene[L] = ok(pic['b' + L]) ? make(SW, SW * H / W, (g, w, h) => {
      const i = pic['b' + L], k = Math.max(w / i.naturalWidth, h / i.naturalHeight), iw = i.naturalWidth * k; g.drawImage(i, (w - iw) / 2, 0, iw, i.naturalHeight * k); g.globalAlpha = .12; g.fillStyle = '#060312'; g.fillRect(0, 0, w, h);
    }) : null;
  }
  function build() {
    spr = {}; bg = []; const R = Core.rng(42), s = S * dpr;
    PAL.forEach((p, L) => {
      spr['D' + L] = [0, 1, 2, 3].map(() => make(s, s, (g, w) => {
        g.fillStyle = p[0]; g.fillRect(0, 0, w, w);
        for (let i = 0; i < 7; i++) { const x = R() * w, y = R() * w, r = w * (0.05 + R() * 0.13); g.fillStyle = R() < 0.5 ? p[2] : mix(p[0], p[1], 0.45); g.globalAlpha = 0.55; g.beginPath(); g.ellipse(x, y, r * 1.4, r, R() * 3, 0, 7); g.fill(); }
        g.globalAlpha = 1;
        for (let i = 0; i < 4; i++) { const x = w * (0.15 + R() * 0.7), y = w * (0.15 + R() * 0.7), r = w * (0.035 + R() * 0.045); g.fillStyle = p[2]; g.beginPath(); g.arc(x, y + r * 0.5, r, 0, 7); g.fill(); g.fillStyle = p[1]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
      }));
      spr['S' + L] = [0, 1, 2, 3].map(() => make(s, s, (g, w) => { // かたい岩
        const b = mix(p[0], '#777286', 0.72); g.fillStyle = mix(b, '#000000', 0.35); g.fillRect(0, 0, w, w); const j = () => (R() - 0.5) * w * 0.1;
        const o = [[w * .06, w * .2 + j()], [w * .3 + j(), w * .05], [w * .74 + j(), w * .06], [w * .95, w * .3 + j()], [w * .94, w * .74 + j()], [w * .68 + j(), w * .95], [w * .24 + j(), w * .94], [w * .05, w * .7 + j()]], m = [w * .46 + j(), w * .44 + j()];
        o.forEach((q, i) => { const n = o[(i + 1) % 8]; poly(g, [q, n, m], mix(b, i < 3 || i === 7 ? '#ffffff' : '#120c20', i < 2 ? 0.34 : i < 3 || i === 7 ? 0.16 : 0.12 + (i % 3) * 0.1)); });
      }));
      bg.push(make(s * COLS, s * 7, (g, w, h) => {
        g.fillStyle = p[3]; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 46; i++) { const x = R() * w, y = R() * h, r = s * (0.2 + R() * 0.6); g.fillStyle = i % 2 ? mix(p[3], '#000000', 0.25) : mix(p[3], p[0], 0.22); g.globalAlpha = 0.6; for (const oy of [-h, 0, h]) { g.beginPath(); g.ellipse(x, y + oy, r * 1.5, r * 0.7, 0.2, 0, 7); g.fill(); } }
      }));
    });
    spr.K = make(s, s, (g, w) => { g.fillStyle = '#231d33'; g.fillRect(0, 0, w, w); g.lineWidth = w * 0.05; for (let i = -1; i < 3; i++) { g.strokeStyle = '#3d3454'; g.beginPath(); g.moveTo(w * i * 0.5, w); g.lineTo(w * (i * 0.5 + 1), 0); g.stroke(); } g.fillStyle = '#57497a'; g.fillRect(0, 0, w, w * 0.09); g.fillStyle = '#120c20'; g.fillRect(0, w * 0.92, w, w * 0.08); });
    for (const k in COLOR) {
      const col = COLOR[k], rb = k === '虹';
      spr['G' + k] = [0, 1, 2, 3].map(v => make(s, s, (g, w) => {
        g.fillStyle = mix(col, '#1a1033', 0.7); g.fillRect(0, 0, w, w);
        const base = [[.26, .98, .74, .13, -.32], [.76, .98, .7, .12, .34], [.5, 1.0, .92, .16, .03], [.12, .62, .36, .08, -.9], [.9, .58, .34, .07, .95]];
        base.forEach(([x, y, l, q, a], i) => prism(g, x * w, y * w, l * w * (0.92 + R() * 0.16), q * w, a + (R() - 0.5) * 0.18, i % 2 ? mix(col, '#ffffff', 0.12) : col, rb));
        g.fillStyle = '#fff'; const x = w * (.3 + R() * .4), y = w * (.22 + R() * .2), r = w * .07; poly(g, [[x, y - r * 1.6], [x + r * .35, y - r * .35], [x + r * 1.6, y], [x + r * .35, y + r * .35], [x, y + r * 1.6], [x - r * .35, y + r * .35], [x - r * 1.6, y], [x - r * .35, y - r * .35]], '#ffffffdd');
      }));
      spr['g' + k] = make(s * 2.4, s * 2.4, (g, w) => { const q = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); q.addColorStop(0, col + '66'); q.addColorStop(0.45, col + '22'); q.addColorStop(1, col + '00'); g.fillStyle = q; g.fillRect(0, 0, w, w); });
    }
    spr.B = make(s, s, (g, w) => { const q = g.createRadialGradient(w * .36, w * .32, w * .05, w / 2, w / 2, w * .5); q.addColorStop(0, '#d8cbb8'); q.addColorStop(.55, '#94867c'); q.addColorStop(1, '#4b4048'); g.fillStyle = q; g.beginPath(); g.arc(w / 2, w / 2, w * .46, 0, 7); g.fill(); g.strokeStyle = '#4b4048'; g.lineWidth = w * .035; g.beginPath(); g.moveTo(w * .3, w * .2); g.lineTo(w * .45, w * .42); g.lineTo(w * .36, w * .6); g.moveTo(w * .45, w * .42); g.lineTo(w * .7, w * .5); g.stroke(); });
    spr.X = make(s, s, (g, w) => { g.fillStyle = '#3a1720'; g.beginPath(); g.roundRect(w * .05, w * .05, w * .9, w * .9, w * .2); g.fill(); g.fillStyle = '#ff5a3c'; g.beginPath(); g.roundRect(w * .1, w * .08, w * .8, w * .78, w * .18); g.fill(); g.strokeStyle = '#ffe08a'; g.lineWidth = w * .07; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(w * .56, w * .2); g.lineTo(w * .36, w * .5); g.lineTo(w * .6, w * .48); g.lineTo(w * .42, w * .76); g.stroke(); });
    spr.O = make(s, s, (g, w) => { g.fillStyle = '#7a4a1c'; g.beginPath(); g.roundRect(w * .38, w * .08, w * .24, w * .2, w * .05); g.fill(); const q = g.createLinearGradient(0, w * .25, 0, w * .95); q.addColorStop(0, '#fff6c4'); q.addColorStop(.35, '#ffd34d'); q.addColorStop(1, '#ff8a1f'); g.fillStyle = q; g.beginPath(); g.roundRect(w * .18, w * .25, w * .64, w * .68, w * .2); g.fill(); g.fillStyle = '#ffffffb0'; g.beginPath(); g.roundRect(w * .27, w * .36, w * .1, w * .38, w * .05); g.fill(); g.fillStyle = '#ff5a3c'; g.beginPath(); g.moveTo(w * .54, w * .42); g.quadraticCurveTo(w * .78, w * .68, w * .54, w * .8); g.quadraticCurveTo(w * .36, w * .68, w * .54, w * .42); g.fill(); });
    spr.N = make(s * 1.5, s * 1.5, (g, w) => { const m = w / 2; for (let i = 0; i < 9; i++) prism(g, m, m * 1.08, w * (.36 + (i % 3) * .055), w * .062, i / 9 * Math.PI * 2, ['#ff9ccb', '#8fd8ff', '#ffe27a'][i % 3]); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(m, m * 1.08, w * .12, 0, 7); g.fill(); });
    spr.hole = make(128, 128, (g, w) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, '#000'); q.addColorStop(.5, '#000000bf'); q.addColorStop(1, '#0000'); g.fillStyle = q; g.fillRect(0, 0, w, w); });
    spr.gw = make(s * 6, s * 6, (g, w) => { const q = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); q.addColorStop(0, '#fff1c0aa'); q.addColorStop(.3, '#ffc86a44'); q.addColorStop(1, '#ffc86a00'); g.fillStyle = q; g.fillRect(0, 0, w, w); });
    dress();
  }
  function resize() {
    const r = cv.getBoundingClientRect(), was = S * dpr; if (!r.width) return; dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; S = W / COLS;
    cv.width = W * dpr; cv.height = H * dpr; light = document.createElement('canvas'); light.width = Math.ceil(W / 5); light.height = Math.ceil(H / 5); lx = light.getContext('2d');
    if (bg.length && was === S * dpr) PAL.forEach((p, L) => back(L)); else build(); // 高さだけ変わったとき(アドレス欄の出入り)は背景だけ作る
  }
  pic.parts.onload = () => { if (W) gems(); }; for (let L = 0; L < 7; L++) pic['b' + L].onload = () => { if (W) back(L); };
  pic.parts.src = 'img/parts.webp'; pic.p2.src = 'img/parts2.webp'; // Preload only the current and next visible strata, including demo runs.
  function warm(L) {
    const tile = pic['b' + L];
    if (tile && !tile.src) tile.src = `img/lay${L}.webp`;
  }
  warm(0); warm(1);
  new ResizeObserver(resize).observe(cv);

  /* ---- 火花など ---- */
  const rnd = (a, b) => a + Math.random() * (b - a);
  function burst(x, y, col, n, sp, size) { for (let i = 0; i < n && parts.length < 420; i++) { const a = rnd(0, 6.28), v = rnd(0.3, 1) * sp; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.3, l: 0, m: rnd(0.3, 0.75), s: rnd(0.5, 1) * size, col, rot: rnd(0, 6) }); } }
  function home(x, y, col) { if (parts.length < 420) parts.push({ x, y, vx: rnd(-5, 5), vy: rnd(-7, 1), l: 0, m: 0.6, s: 0.15, col, home: 1 }); }
  function pop(x, y, text, col, size) { if (pops.length > 7) pops.shift(); pops.push({ x, y, text, col, size: size || 20, l: 0 }); }
  function on(e, g) {
    const x = e.c + 0.5, y = e.r + 0.5;
    switch (e.k) {
      case 'dig': { const p = PAL[layerAt(Math.max(0, e.r))]; burst(x, y, e.t === 'D' ? p[1] : '#b9adbb', 6, 5, 0.13); squash = 1; break; }
      case 'crack': burst(x, y, '#d8cfe0', 5, 4, 0.09); shake = Math.max(shake, 0.05); break;
      case 'clink': burst(x, y - 0.3, '#ffe9a0', 4, 5, 0.06); break;
      case 'gem': burst(x, y, COLOR[e.col], 4, 6, 0.14); home(x, y, COLOR[e.col]); break;
      case 'cluster': pop(x, y - 0.4, e.n + '個！' + (e.n >= 20 ? 'さいこう！！' : e.n >= 13 ? 'すごい！' : e.n >= 8 ? 'いいね！' : ''), COLOR[e.col], 18 + Math.min(16, e.n)); shake = Math.max(shake, Math.min(0.16, e.n * 0.012)); break;
      case 'echo': for (let i = 0; i < 3; i++) rings.push({ x, y: y + i * 1.6, r: 4.5, l: -i * .18, col: COLOR[e.col] }); pop(x, y - 1.6, '共鳴！', '#ffffff', 28); break;
      case 'blast': rings.push({ x, y, r: e.rad + 0.9, l: 0, col: '#ffd890' }); burst(x, y, '#ff9a4a', 22, 12, 0.2); burst(x, y, '#fff3b0', 10, 8, 0.14); shake = Math.max(shake, 0.12 + e.rad * 0.08); break;
      case 'bonus': chests.push({ x, y, l: 0 }); rings.push({ x, y, r: 5, l: 0, col: Core.BONUS[e.b].col }); for (let i = 0; i < 3; i++) burst(x, y, ['#ffffff', '#ffd35c', Core.BONUS[e.b].col][i], 16, 11, 0.2); flash = .35; flashC = Core.BONUS[e.b].col; break;
      case 'oil': pop(x, y - 0.4, 'ランプ回復', '#ffd34d', 18); rings.push({ x, y, r: 1.6, l: 0, col: '#ffd34d' }); break;
      case 'hurt': flash = 0.5; flashC = '#ff3b3b'; shake = 0.3; pop(x, y - 0.8, 'いたっ！', '#ff8a7a', 24); break;
      case 'girl': opens.push({ x, y, l: 0 }); rings.push({ x, y, r: 4, l: 0, col: '#ffffff' }); flash = 0.4; flashC = '#ffffff'; for (const c of ['#ff9ccb', '#8fd8ff', '#ffe27a']) burst(x, y, c, 14, 10, 0.18); break;
      case 'skill': flash = 0.45; flashC = '#ffe9b0'; rings.push({ x, y, r: 5, l: 0, col: '#ffd35c' }); if (e.id === 'pull' || e.id === 'miroku') rings.push({ x, y, r: 8, l: 0, col: '#d9a8ff' }); break;
      case 'fever': flash = 0.6; flashC = '#ffd35c'; break;
      case 'land': squash = 1.6; burst(g.p.c + 0.5, g.p.r + 0.95, '#d8cfe0', Math.min(14, e.h * 2), 4, 0.1); shake = Math.max(shake, Math.min(0.14, e.h * 0.02)); break;
    }
  }

  /* ---- 1コマ描く ---- */
  function box(x, y, w, b) { // 宝箱と、中身の名前
    const m = x + w / 2, k = S * (.94 + Math.sin(tm * 5 + x) * .03), X = m - k / 2, Y = y + S - k; cx.save();
    cx.fillStyle = b.col; cx.globalAlpha = .28; cx.fillRect(x, y, w, S); cx.globalAlpha = 1;
    if (ok(pic.p2)) { const z = Math.min(w * 1.02, S * 1.45) * (1 + Math.sin(tm * 5 + x) * .025); cx.drawImage(pic.p2, 0, 262, 352, 246, m - z / 2, y + S - z * .7, z, z * .7); } else {
    cx.fillStyle = '#6b3514'; cx.beginPath(); cx.roundRect(X, Y + k * .12, k, k * .88, k * .12); cx.fill(); cx.fillStyle = b.col; cx.beginPath(); cx.roundRect(X + k * .07, Y + k * .18, k * .86, k * .3, k * .1); cx.fill(); cx.fillStyle = '#c8752e'; cx.fillRect(X + k * .07, Y + k * .54, k * .86, k * .38);
    cx.fillStyle = '#ffe08a'; cx.beginPath(); cx.arc(m, Y + k * .55, k * .14, 0, 7); cx.fill(); cx.fillStyle = '#6b3514'; cx.fillRect(m - k * .03, Y + k * .5, k * .06, k * .12); }
    cx.font = '800 14px "M PLUS Rounded 1c",sans-serif'; cx.textAlign = 'center'; const t = cx.measureText(b.name).width / 2 + 8, tx = Math.max(t + 3, Math.min(W - t - 14, m)); cx.fillStyle = '#fff6e6'; cx.beginPath(); cx.roundRect(tx - t, y - 29, t * 2, 25, 9); cx.fill(); cx.fillStyle = '#2a1a3e'; cx.fillText(b.name, tx, y - 11); cx.restore();
  }
  function lane(g) { // 行きたい列を、下へのびる光で見せる
    const c = g.aim == null ? g.p.c : g.aim, x = c * S, y0 = (g.p.y + 1) * S, h = H + cam * S - y0; if (h < 1) return;
    cx.globalAlpha = .2; cx.fillStyle = '#fff3b8'; cx.fillRect(x, y0, S, h); cx.globalAlpha = .8; cx.fillRect(x, y0, 3, h); cx.fillRect(x + S - 3, y0, 3, h);
    cx.strokeStyle = '#fff'; cx.lineWidth = S * .09; cx.lineCap = cx.lineJoin = 'round'; cx.beginPath();
    for (let i = 0; i < 9; i++) { const y = y0 + ((i + tm * 1.6 % 1) * 1.5 + .2) * S; cx.moveTo(x + S * .32, y); cx.lineTo(x + S * .5, y + S * .16); cx.lineTo(x + S * .68, y); } cx.globalAlpha = .55; cx.stroke(); cx.globalAlpha = 1;
  }
  function ahead(g) { // さわった列を掘ると、まとめてくだける結晶を光らせる
    const m = g.preview(); if (!m.size) return; const b = .5 + .5 * Math.sin(tm * 6), t = Math.max(2, S * .055);
    cx.fillStyle = '#fff'; cx.globalAlpha = .05 + .13 * b; for (const k of m.keys()) cx.fillRect((k % 7) * S, (k / 7 | 0) * S, S, S);
    cx.globalAlpha = .75 + .25 * b; cx.beginPath();
    for (const [k, col] of m) { const c = k % 7, r = k / 7 | 0, x = c * S, y = r * S, o = (rr, cc) => cc < 0 || cc > 6 || m.get(rr * 7 + cc) !== col;
      if (o(r - 1, c)) cx.rect(x, y, S, t); if (o(r + 1, c)) cx.rect(x, y + S - t, S, t); if (o(r, c - 1)) cx.rect(x, y, t, S); if (o(r, c + 1)) cx.rect(x + S - t, y, t, S); }
    cx.fill(); cx.globalAlpha = 1;
    if (m.size > 4) { const x = Math.max(S * .75, Math.min(W - S * .75, (g.p.x + .5) * S)), y = (g.p.y - .42) * S, f = `800 ${m.size > 12 ? 20 : 17}px "M PLUS Rounded 1c",sans-serif`; cx.font = f; cx.textAlign = 'center'; const T = m.size + '個', w = cx.measureText(T).width / 2 + 9; cx.fillStyle = m.size > 12 ? '#ffd34d' : '#fff6e6'; cx.beginPath(); cx.roundRect(x - w, y - 27, w * 2, 26, 13); cx.fill(); cx.fillStyle = '#2a1a3e'; cx.fillText(T, x, y - 8); }
  }
  function aim(g) { // これから掘るマスを、わくと矢印で見せる
    const p = g.p; if (p.d > 0 && p.falling) return; const c = p.c + (p.face === 'left' ? -1 : p.face === 'right' ? 1 : 0), r = p.r + (p.face === 'down' ? 1 : 0); if (c < 0 || c >= COLS) return;
    const m = S * (.06 + .025 * Math.sin(tm * 8)), x = c * S + m, y = r * S + m, w = S - m * 2, k = w * .3; cx.strokeStyle = g.at(r, c).t === 'K' ? '#ff6b6b' : '#fff'; cx.lineWidth = S * .07; cx.lineCap = cx.lineJoin = 'round'; cx.beginPath();
    for (const [a, b, u, v] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + w, 1, -1], [x + w, y + w, -1, -1]]) { cx.moveTo(a + k * u, b); cx.lineTo(a, b); cx.lineTo(a, b + k * v); } cx.stroke();
  }
  const SKIN = [['#7e2430', '#ff9a83', '#ff6f59', '#d9453f'], ['#6b4a10', '#fff3b0', '#ffc83d', '#c98a14'], ['#2f5a80', '#ffffff', '#a8e4ff', '#5aa6dc'], ['#4a2f5e']];
  function friends(g) { // おとも:もぐりん号のあとをついてくる
    const p = g.p; if (trail.length && Math.abs(trail[0][1] - p.y) > 4) trail = []; trail.unshift([p.x, p.y]); if (trail.length > 60) trail.length = 60;
    mates.forEach((m, i) => {
      const q = trail[Math.min(trail.length - 1, 9 + i * 9)], a = tm * 2.4 + i * 2.1, x = (q[0] + .5 + Math.cos(a) * .2 + (i - (mates.length - 1) / 2) * .5) * S, y = (Math.min(q[1], p.y - .55) + .1 + Math.sin(a) * .1) * S, r = S * .26;
      cx.fillStyle = m.col; cx.beginPath(); cx.arc(x, y, r * 1.16, 0, 7); cx.fill(); cx.save(); cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.clip();
      if (m.img.complete && m.img.naturalWidth) { const k = (m.n - 1) % 123; cx.drawImage(m.img, (k % 11) * 144, (k / 11 | 0) * 144, 144, 144, x - r, y - r, r * 2, r * 2); } cx.restore();
    });
  }
  function pod(g, x, y) { // もぐりん号
    const p = g.p, s = S, cxp = x * s, cyp = y * s, dirA = p.face === 'left' ? Math.PI : p.face === 'right' ? 0 : Math.PI / 2, dig = p.d > 0 || p.cd > 0;
    cx.save(); cx.translate(cxp, cyp + Math.sin(tm * 9) * s * 0.012); const q = 1 + squash * 0.09; cx.scale(q, 2 - q);
    if (ok(pic.p2)) { // GPT作の掘削機。窓の中に相棒の顔。掘る向きへ車体ごと向きを変える(顔はまっすぐのまま)
      const to = p.face === 'left' ? Math.PI / 2 : p.face === 'right' ? -Math.PI / 2 : 0, z = s * 1.34, jig = dig ? Math.sin(tm * 60) * s * .012 : 0; turn += (to - turn) * .3;
      cx.fillStyle = '#ffe9d6'; cx.save(); cx.beginPath(); cx.arc(0, 0, z * .262, 0, 7); cx.clip(); cx.fillRect(-s, -s, s * 2, s * 2); cx.rotate(lean * .12);
      if (face && face.img.complete && face.img.naturalWidth) { const i = (face.n - 1) % 123, h = z * .285; cx.drawImage(face.img, (i % 11) * 144, (i / 11 | 0) * 144, 144, 144, -h, -h, h * 2, h * 2); } cx.restore();
      cx.rotate(turn);
      cx.drawImage(pic.p2, (g.skin || 0) * 256, 0, 256, 256, -z * .5 + jig, -z * .43, z, z);
      if (dig) { cx.strokeStyle = '#ffffffb0'; cx.lineWidth = s * .03; cx.beginPath(); for (let i = 0; i < 3; i++) { const u = (i / 3 + spin * .5) % 1, y = z * (.36 + u * .18), w = z * .075 * (1 - u); cx.moveTo(-w, y); cx.lineTo(w, y + z * .03); } cx.stroke(); }
      cx.restore(); return;
    }
    // ドリル
    cx.save(); cx.rotate(dirA); const L = s * (dig ? 0.5 : 0.4), w = s * 0.28, o = s * 0.27; cx.beginPath(); cx.moveTo(o, -w); cx.lineTo(o + L, 0); cx.lineTo(o, w); cx.closePath(); cx.fillStyle = g.fever ? '#ffd35c' : '#d7dbea'; cx.fill(); cx.clip(); cx.strokeStyle = g.fever ? '#ff8a3c' : '#767b98'; cx.lineWidth = s * 0.05; for (let i = -2; i < 5; i++) { const k = o + ((i + spin % 1) * L * 0.3); cx.beginPath(); cx.moveTo(k, -w); cx.lineTo(k + s * 0.09, w); cx.stroke(); } cx.restore();
    // 本体
    const sk = SKIN[g.skin || 0]; cx.fillStyle = sk[0]; cx.beginPath(); cx.arc(0, s * 0.03, s * 0.43, 0, 7); cx.fill();
    const b = cx.createLinearGradient(0, -s * .4, 0, s * .4); if (g.skin === 3) for (let i = 0; i < 7; i++) b.addColorStop(i / 6, `hsl(${(i * 55 + tm * 90) % 360} 95% 68%)`); else { b.addColorStop(0, sk[1]); b.addColorStop(.5, sk[2]); b.addColorStop(1, sk[3]); } cx.fillStyle = b; cx.beginPath(); cx.arc(0, 0, s * 0.42, 0, 7); cx.fill();
    cx.fillStyle = '#ffd35c'; cx.beginPath(); cx.arc(0, 0, s * 0.355, 0, 7); cx.fill();
    cx.save(); cx.beginPath(); cx.arc(0, 0, s * 0.32, 0, 7); cx.clip(); cx.rotate(lean * 0.12);
    if (face && face.img.complete && face.img.naturalWidth) { const i = (face.n - 1) % 123; cx.drawImage(face.img, (i % 11) * 144, (i / 11 | 0) * 144, 144, 144, -s * .34, -s * .34, s * .68, s * .68); } else { cx.fillStyle = '#ffe9d6'; cx.fillRect(-s, -s, s * 2, s * 2); }
    cx.restore();
    cx.strokeStyle = '#ffffffb0'; cx.lineWidth = s * 0.045; cx.lineCap = 'round'; cx.beginPath(); cx.arc(0, 0, s * 0.275, 3.5, 4.4); cx.stroke();
    // 頭のランプ
    cx.fillStyle = '#5a3b2a'; cx.fillRect(-s * .07, -s * .5, s * .14, s * .1); cx.fillStyle = '#fff3b8'; cx.beginPath(); cx.arc(0, -s * .5, s * .085, 0, 7); cx.fill();
    cx.restore();
  }
  function frame(g, dt, demo) {
    if (!W) return; tm += dt; spin += dt * (g.p.d > 0 || g.p.cd > 0 ? 7 : 1.5); squash = Math.max(0, squash - dt * 9); const p = g.p;
    lean += ((p.c - p.fx) * (p.d > 0 ? 1 : 0) - lean) * Math.min(1, dt * 12);
    const want = p.y + 0.5 - H / S * (demo ? 0.5 : 0.34); cam += (want - cam) * Math.min(1, dt * (Math.abs(want - cam) > 3 ? 14 : 8));
    shake = Math.max(0, shake - dt * 0.9); const calm = focus || reduced.matches; const sh = calm ? 0 : shake;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); const ox = Math.sin(tm * 71) * sh * S * 0.5, oy = -cam * S + Math.cos(tm * 83) * sh * S * 0.5;
    cx.fillStyle = '#ffb46a'; cx.fillRect(0, 0, W, H);
    if (cam < 1) { const q = cx.createLinearGradient(0, oy - S * 7, 0, oy); q.addColorStop(0, '#33306e'); q.addColorStop(.6, '#e0708a'); q.addColorStop(1, '#ffc27a'); cx.fillStyle = q; cx.fillRect(0, 0, W, Math.max(0, oy)); cx.fillStyle = '#4a2f5e'; const b = oy; cx.fillRect(W * .08, b - S * 1.9, W * .84, S * 1.9); poly(cx, [[W * .4, b - S * 1.9], [W * .5, b - S * 2.9], [W * .6, b - S * 1.9]], '#4a2f5e'); cx.fillStyle = '#ffdf9a'; for (let i = 0; i < 9; i++) if (i !== 4) cx.fillRect(W * (.13 + i * .0855), b - S * 1.4, S * .28, S * .42); cx.beginPath(); cx.arc(W / 2, b - S * 2.15, S * .19, 0, 7); cx.fill(); }
    const r0 = Math.max(0, Math.floor(cam) - 1), r1 = Math.min(g.rows.length - 1, Math.ceil(cam + H / S) + 1); g.gen(r1 + 3);
    cx.save(); cx.translate(ox, oy);
    const solid = q => q && q.t && q.t !== 'O' && q.t !== 'N' && q.t !== 'B' && q.t !== 'P', gl = [];
    for (let r = r0; r <= r1; r++) {
      const L = layerAt(r), y = r * S, row = g.rows[r];
      // The demo can span two layers on the first frame. Avoid fetching a third
      // until it approaches the viewport. In play keep prefetching the next one.
      warm(L);
      if (!demo || r+8 >= LAYERS[L].to) warm(L+1);
      const sc = scene[L], sk = SW / W, sy = (y - .5 + oy) * sk;
      if (!sc || sy < 0 || sy + (S + 1) * sk > sc.height) cx.drawImage(bg[L], 0, (r % 7) * S * dpr, W * dpr, S * dpr, -1, y - .5, W + 2, S + 1); if (sc) { const a = Math.max(0, sy), z = Math.min(sc.height, sy + (S + 1) * sk); if (z > a) cx.drawImage(sc, 0, a, SW, z - a, -1, a / sk - oy, W + 2, (z - a) / sk); }
      for (let c = 0; c < COLS; c++) {
        const q = row[c], x = c * S; if (q.w && !q.t) { cx.fillStyle = '#7fdcff'; cx.globalAlpha = .26; cx.fillRect(x, y - .5, S, S + 1); cx.fillStyle = '#ffffff'; cx.globalAlpha = .5; for (let i = 0; i < 4; i++) { const u = (tm * 2.6 + i * .37 + c * .2) % 1; cx.fillRect(x + S * (.12 + i * .23), y + S * u * .7, S * .05, S * .32); } cx.globalAlpha = 1; } if (!q.t) continue;
        if (q.t === 'D' || q.t === 'S') cx.drawImage(spr[q.t + L][q.v], x - .5, y - .5, S + 1, S + 1);
        else if (q.t === 'G') { cx.drawImage(spr['G' + q.c][q.v], x - .5, y - .5, S + 1, S + 1); gl.push(q.c, x + S / 2, y + S / 2); }
        else if (q.t === 'K') cx.drawImage(spr.K, x - .5, y - .5, S + 1, S + 1);
        else if (q.t === 'X') { const k = 1 + Math.sin(tm * 7 + c) * .03; cx.drawImage(spr.X, x + S * (1 - k) / 2, y + S * (1 - k) / 2, S * k, S * k); }
        else if (q.t === 'B') cx.drawImage(spr.B, x + (q.w ? Math.sin(tm * 60) * S * .05 : 0), y, S, S);
        else if (q.t === 'O') { const k = Math.sin(tm * 3 + c) * S * .04; cx.drawImage(spr.O, x + S * .08, y + S * .08 + k, S * .84, S * .84); }
        else if (q.t === 'N') { const k = 1.35 + Math.sin(tm * 4) * .09; cx.save(); cx.translate(x + S / 2, y + S / 2); cx.rotate(Math.sin(tm * 1.7) * .16); cx.drawImage(spr.N, -S * k / 2, -S * k / 2, S * k, S * k); if (spr.N2) { cx.globalAlpha = .5 + .5 * Math.sin(tm * 5); cx.drawImage(spr.N2, -S * k / 2, -S * k / 2, S * k, S * k); } cx.restore(); }
        if (solid(q)) { // 掘った面のふち
          const p4 = PAL[L], t = S * .1; if (!solid(r ? g.rows[r - 1][c] : null)) { cx.fillStyle = r === 0 ? '#7fd06a' : q.t === 'G' ? '#ffffff77' : p4[1]; cx.globalAlpha = r === 0 || !sc ? 1 : .35; cx.fillRect(x, y, S, r === 0 ? S * .2 : t * .6); cx.globalAlpha = 1; }
          cx.fillStyle = '#0005'; if (g.rows[r + 1] && !solid(g.rows[r + 1][c])) cx.fillRect(x, y + S - t, S, t); if (c && !solid(row[c - 1])) cx.fillRect(x, y, t * .6, S); if (c < COLS - 1 && !solid(row[c + 1])) cx.fillRect(x + S - t * .6, y, t * .6, S);
        }
        if (q.hp && q.hp < (q.t === 'S' ? 2 : q.t === 'B' ? 1.5 : 1)) { cx.strokeStyle = '#1a1033cc'; cx.lineWidth = S * .05; cx.beginPath(); cx.moveTo(x + S * .5, y + S * .1); cx.lineTo(x + S * .4, y + S * .4); cx.lineTo(x + S * .65, y + S * .55); cx.lineTo(x + S * .45, y + S * .9); cx.moveTo(x + S * .4, y + S * .4); cx.lineTo(x + S * .12, y + S * .5); cx.stroke(); }
      }
    }
    for (const k of g.rocks) { cx.save(); cx.translate((k.c + .5) * S, (k.y + .5) * S); cx.rotate(k.y * 1.4); cx.drawImage(spr.B, -S / 2, -S / 2, S, S); cx.restore(); }
    for (const b of g.bombs) { cx.fillStyle = Math.sin(tm * 50) > 0 ? '#fff' : '#ff5a3c'; cx.beginPath(); cx.arc((b.c + .5) * S, (b.r + .5) * S, S * (.45 - b.t), 0, 7); cx.fill(); }
    cx.restore();

    // 暗やみと明かり
    const lw = light.width, k = lw / W, R = (g.bright > 0 ? 9 : 2.7 + 3.0 * (g.lamp / g.lampMax)) * S * (1 + Math.sin(tm * 11) * .012) * (g.fever ? 1.4 : 1);
    lx.globalCompositeOperation = 'source-over'; lx.clearRect(0, 0, lw, light.height); const sky = Math.max(0, oy) * k, dark = demo ? .62 : Math.min(.88, .5 + Math.max(0, p.y) * .012);
    lx.fillStyle = `rgba(9,5,22,${dark})`; lx.fillRect(0, sky, lw, light.height);
    lx.globalCompositeOperation = 'destination-out'; const hole = (x, y, r, a) => { lx.globalAlpha = a; lx.drawImage(spr.hole, x - r, y - r, r * 2, r * 2); };
    hole((p.x + .5) * S * k, ((p.y + .5) * S + oy) * k, R * k, 1);
    for (let r = r0; r <= r1; r++) for (let c = 0; c < COLS; c++) { const t = g.rows[r][c].t; if (t === 'G') hole((c + .5) * S * k, ((r + .5) * S + oy) * k, S * .95 * k, .42); else if (t === 'N' || t === 'O') hole((c + .5) * S * k, ((r + .5) * S + oy) * k, S * (t === 'N' ? 2.6 : 1.5) * k, .95); else if (t === 'X') hole((c + .5) * S * k, ((r + .5) * S + oy) * k, S * .9 * k, .5); }
    for (const q of rings) if (q.l >= 0) hole((q.x) * S * k, (q.y * S + oy) * k, q.r * S * 1.5 * k, 1 - q.l);
    lx.globalAlpha = 1; cx.imageSmoothingEnabled = true; cx.drawImage(light, 0, 0, W, H);

    // 光るもの
    cx.save(); cx.translate(ox, oy); cx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < gl.length; i += 3) { cx.globalAlpha = .5 + .25 * Math.sin(tm * 2.2 + gl[i + 1] * .05 + gl[i + 2] * .03); cx.drawImage(spr['g' + gl[i]], gl[i + 1] - S * 1.2, gl[i + 2] - S * 1.2, S * 2.4, S * 2.4); }
    cx.globalAlpha = g.fever ? .9 : .5; cx.drawImage(spr.gw, (p.x + .5) * S - S * 3, (p.y + .5) * S - S * 3, S * 6, S * 6);
    for (let r = r0; r <= r1; r++) for (let c = 0; c < COLS; c++) if (g.rows[r][c].t === 'N') { cx.save(); cx.translate((c + .5) * S, (r + .5) * S); cx.rotate(tm * .6); cx.globalAlpha = .34; for (let i = 0; i < 6; i++) { cx.rotate(Math.PI / 3); poly(cx, [[0, 0], [S * 2.1, -S * .22], [S * 2.1, S * .22]], ['#ff9ccb', '#8fd8ff', '#ffe27a'][i % 3]); } cx.restore(); }
    cx.globalAlpha = 1;
    rings = rings.filter(q => (q.l += dt * 2.4) < 1); for (const q of rings) { if (q.l < 0) continue; cx.strokeStyle = q.col; cx.globalAlpha = 1 - q.l; cx.lineWidth = S * .35 * (1 - q.l) + 1; cx.beginPath(); cx.arc(q.x * S, q.y * S, q.r * S * (1 - Math.pow(1 - q.l, 3)), 0, 7); cx.stroke(); }
    cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over';
    for (let r = r0; r <= r1; r++) if (g.rows[r][0].t === 'P') for (const [c, w, q] of [[0, 2, g.rows[r][0]], [3, 1, g.rows[r][3]], [5, 2, g.rows[r][5]]]) if (q.t === 'P') box(c * S, r * S, w * S, Core.BONUS[q.b]);
    chests = chests.filter(q => (q.l += dt) < .9); if (ok(pic.p2)) for (const q of chests) { const z = S * (1.7 + Math.min(1, q.l * 5) * .5); cx.globalAlpha = Math.min(1, (.9 - q.l) * 4); cx.drawImage(pic.p2, 360, 262, 352, 246, q.x * S - z / 2, (q.y + .5) * S - z * .7 - q.l * S * .5, z, z * .7); cx.globalAlpha = 1; }
    opens = opens.filter(q => (q.l += dt) < .8); if (spr.N3) for (const q of opens) { const z = S * (1.7 + q.l * 2.2); cx.globalAlpha = Math.min(1, (.8 - q.l) * 3); cx.drawImage(spr.N3, q.x * S - z / 2, q.y * S - z / 2, z, z); cx.globalAlpha = 1; }
    if (!demo) (g.easy ? lane : aim)(g); if (!demo) friends(g); pod(g, p.x + .5, p.y + .5); if (!demo && g.easy) ahead(g);
    parts = parts.filter(q => (q.l += dt) < q.m);
    for (const q of parts) { const u = q.l / q.m; if (q.home) { const h = Math.min(1, u * 1.3); q.vx += (p.x + .5 - q.x) * 260 * dt * h; q.vy += (p.y + .5 - q.y) * 260 * dt * h; q.vx *= 1 - 7 * dt; q.vy *= 1 - 7 * dt; } else q.vy += 22 * dt; q.x += q.vx * dt; q.y += q.vy * dt; const z = q.s * S * (1 - u * .7); cx.save(); cx.translate(q.x * S, q.y * S); cx.rotate(q.rot + q.l * 7); cx.fillStyle = q.col; cx.beginPath(); cx.moveTo(0, -z); cx.lineTo(z * .6, 0); cx.lineTo(0, z); cx.lineTo(-z * .6, 0); cx.fill(); cx.restore(); }
    pops = pops.filter(q => (q.l += dt) < .95); cx.textAlign = 'center'; cx.lineJoin = 'round';
    // 上の端で止まった文字が同じ高さに重ならないよう、上から順にすき間をあけて並べる
    for (const q of pops) { q.s = Math.min(1, q.l * 9) * (1 + Math.max(0, .15 - q.l) * 3); cx.font = `400 ${q.size}px "Dela Gothic One",sans-serif`; q.w = cx.measureText(q.text).width / 2 + 6; q.X = Math.max(q.w, Math.min(W - q.w, q.x * S)); q.Y = Math.max(-oy + 225, (q.y - q.l * .9) * S); }
    const put = []; for (const q of [...pops].sort((a, b) => a.Y - b.Y)) { for (const o of put) if (Math.abs(o.X - q.X) < o.w + q.w && q.Y - o.Y < q.size * 1.15 + 4) q.Y = o.Y + q.size * 1.15 + 4; put.push(q); put.sort((a, b) => a.Y - b.Y); }
    for (const q of pops) { cx.font = `400 ${q.size * q.s}px "Dela Gothic One",sans-serif`; cx.globalAlpha = Math.min(1, (0.95 - q.l) * 4); cx.lineWidth = 6; cx.strokeStyle = '#1a0f2e'; cx.strokeText(q.text, q.X, q.Y); cx.fillStyle = q.col; cx.fillText(q.text, q.X, q.Y); }
    cx.globalAlpha = 1; cx.restore();

    // 画面の外の原石の方角
    if (!demo) { let near = null; for (let r = r1; r <= Math.min(g.rows.length - 1, p.r + 15); r++) for (let c = 0; c < COLS; c++) if (g.rows[r][c].t === 'N') near = near || c; if (near !== null) { const X = (near + .5) * S, Y = H - (g.easy ? 130 : 250) + Math.sin(tm * 8) * 5; poly(cx, [[X - 13, Y], [X + 13, Y], [X, Y + 17]], '#fff'); cx.fillStyle = '#ff9ccb'; cx.beginPath(); cx.arc(X, Y - 9, 6, 0, 7); cx.fill(); } }
    if (g.fever) { cx.strokeStyle = `hsl(${tm * 300 % 360} 100% 70%)`; cx.lineWidth = 8; cx.strokeRect(0, 0, W, H); }
    if (flash > 0) { cx.globalAlpha = Math.min(1, flash) * (calm ? .25 : .8); cx.fillStyle = flashC; cx.fillRect(0, 0, W, H); cx.globalAlpha = 1; flash -= dt * 3.2; }
  }
  return {
    frame, on, pop, COLOR, get S() { return S; }, get cam() { return cam; },
    setFocus(value) { focus = value; },
    pops: () => pops, reset(y) { cam = y - H / S * .34; parts = []; pops = []; rings = []; opens = []; chests = []; shake = flash = 0; },
    mates(l) { trail = []; mates = l.map(([n, c]) => { const img = new Image(); img.src = `img/f${(n - 1) / 123 | 0}.webp`; return { n, img, col: COLOR[c] }; }); },
    face(n) { const img = new Image(); img.src = `img/f${(n - 1) / 123 | 0}.webp`; face = { n, img }; },
  };
})();
