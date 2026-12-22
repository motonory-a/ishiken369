const { chromium } = require('playwright');
const { writeFileSync, existsSync } = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const origin = 'http://127.0.0.1';
const blocked = {};
const errors = [];

async function open(browser) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2,
    hasTouch: true, isMobile: true, serviceWorkers: 'block'
  });
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin || !/^\/game\/[\w./-]+$/.test(url.pathname)) {
      blocked[url.hostname] = (blocked[url.hostname] || 0) + 1;
      return route.abort();
    }
    const file = path.join(__dirname, '../..', url.pathname);
    if (!existsSync(file)) {
      errors.push(url.pathname);
      return route.fulfill({ status: 404 });
    }
    return route.fulfill({ path: file });
  });
  await page.goto(origin + '/game/index.html');
  await page.waitForFunction(() => window.__t);
  return page;
}

async function touch(page, col) {
  const b = await page.locator('#stage').boundingBox();
  await page.touchscreen.tap(b.x + (col + .5) * b.width / 7, b.y + b.height * .58);
}

function measure() {
  const bins = Core.LAYERS.map(() => []), latency = [];
  window.data = { bins, latency };
  let frame = 0, prev, lastLayer, drawn, pending;
  function tick(t) {
    const { g, state } = window.__t;
    if (state === 'play' && !g.over) {
      if (prev !== undefined) bins[lastLayer].push(t - prev);
      lastLayer = Core.layerAt(Math.max(0, g.p.r));
      prev = t;
      if (g.lamp < g.lampMax * .3) g.lamp = g.lampMax;
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  const stage = document.querySelector('#stage');
  stage.addEventListener('pointerdown', e => {
    if (!e.isTrusted || e.pointerType !== 'touch' || e.target.closest('button')) return;
    const r = stage.getBoundingClientRect();
    const col = Math.floor((e.clientX - r.left) * 7 / r.width);
    pending = null;
    if (drawn !== undefined && col !== drawn) {
      pending = { col, frame, time: performance.now(), frames: null };
      latency.push(pending);
    }
  }, true);
  // draw.js lane() の帯を、列の状態更新とは独立に検出する。
  const render = Draw.frame;
  Draw.frame = function(...args) {
    frame++;
    return render.apply(this, args);
  };
  const ctx = document.querySelector('#cv').getContext('2d');
  const fill = ctx.fillRect;
  ctx.fillRect = function(x, y, w, h) {
    fill.call(this, x, y, w, h);
    if (w !== Draw.S || h < 1 || this.fillStyle !== '#fff3b8') return;
    drawn = Math.round(x / w);
    if (pending && drawn === pending.col) {
      pending.frames = frame - pending.frame;
      pending.ms = performance.now() - pending.time;
      pending = null;
    }
  };
  __t.S.tips.tut = 1;
}

async function play(browser) {
  const page = await open(browser);
  await page.evaluate(measure);
  await page.locator('#bgo').tap();
  const start = Date.now();
  let last = -1, i = 0;
  while (Date.now() - start < 300000) {
    const { depth, over, c } = await page.evaluate(() => {
      const { p, over } = __t.g;
      return { depth: p.r, over, c: p.c };
    });
    if (over) break;
    if (Math.floor(depth / 40) !== Math.floor(last / 40)) console.log('m', depth);
    last = depth;
    await touch(page, Math.max(0, Math.min(6, c + [1, 1, -1, -1][i++ % 4])));
    await page.waitForTimeout(650);
  }
  const result = await page.evaluate(() => ({ ...data, depth: __t.g.depth, clear: __t.g.clear }));
  await page.close();
  return result;
}

async function tutorial(browser, id) {
  const page = await open(browser);
  const delay = 230 + 45 * id;
  await page.evaluate(() => {
    const tip = document.querySelector('#tip');
    const steps = ['掘るのは自動', 'いいね！指', '光る原石', '練習はおしまい'];
    window.trial = { times: [], touches: 0 };
    new MutationObserver(() => {
      if (!tip.hidden && tip.textContent.startsWith(steps[trial.times.length])) {
        trial.times.push(performance.now());
      }
    }).observe(tip, { childList: true });
    addEventListener('pointerdown', e => {
      if (e.isTrusted && e.pointerType === 'touch' && __t.state === 'play') trial.touches++;
    }, true);
  });
  await page.locator('#bgo').tap();
  for (let i = 0; i < 140; i++) {
    await page.waitForTimeout(delay);
    const col = await page.evaluate(({ id, i }) => {
      const { g } = __t;
      if (trial.times.length === 4 || performance.now() - trial.times[0] >= 30000 || g.over) return null;
      const row = Math.max(0, g.p.r);
      // 見えている範囲で仲間を優先し、なければ近くの結晶を探す。
      if (trial.times.length > 1) {
        for (const cells of g.rows.slice(row, row + 7)) {
          const target = cells.findIndex(q => q.t === 'N');
          if (target >= 0) return target;
        }
      }
      const dir = (id + i) % 2 ? 1 : -1;
      for (const cells of g.rows.slice(row, row + 3)) {
        for (const offset of [dir, -dir, dir * 2, -dir * 2]) {
          const c = g.p.c + offset;
          if (cells[c]?.t === 'G' && c !== g.aim) return c;
        }
      }
      return (g.aim + 7 + dir) % 7;
    }, { id, i });
    if (col === null) break;
    await touch(page, col);
  }
  const result = await page.evaluate(() => ({
    times: trial.times.map(t => (t - trial.times[0]) / 1000),
    touches: trial.touches, saved: __t.S.tips.tut === 1,
    rescued: __t.g.got.length, skipHidden: document.querySelector('#skip').hidden
  }));
  await page.close();
  assert(result.times.length && result.touches > 0);
  result.done = result.times.length === 4 && result.saved && result.rescued > 0 && result.times[3] <= 30;
  return { id, delay, ...result };
}

async function profile(browser) {
  const page = await open(browser);
  await page.evaluate(() => { __t.S.tips.tut = 1; });
  await page.locator('#bgo').tap();
  const client = await page.context().newCDPSession(page);
  await client.send('Profiler.enable');
  await client.send('Profiler.setSamplingInterval', { interval: 500 });
  await client.send('Profiler.start');
  for (let i = 0; i < 24; i++) {
    await touch(page, [2, 3, 4, 3][i % 4]);
    await page.waitForTimeout(450);
  }
  const { profile } = await client.send('Profiler.stop');
  await page.close();
  const hits = {};
  for (const { callFrame: f, hitCount } of profile.nodes) {
    if (!f.url.startsWith(origin + '/game/') || !hitCount) continue;
    const key = f.url.split('/').pop().split('?')[0] + ':' + (f.lineNumber + 1) + ' ' + f.functionName;
    hits[key] = (hits[key] || 0) + hitCount;
  }
  return Object.entries(hits).sort((a,b) => b[1] - a[1]);
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND'] });
  try {
    const result = { version: browser.version(), blocked, errors, trials: [] };
    result.game = await play(browser);
    console.log(result.game.depth, result.game.bins.map(a => a.length), result.game.latency.slice(0, 2), errors);
    for (let id = 1; id <= 10; id++) {
      const trial = await tutorial(browser, id);
      console.log(id, trial.times, trial.done);
      result.trials.push(trial);
    }
    result.profile = await profile(browser);
    console.log(result.profile.slice(0, 5), blocked, errors);
    writeFileSync('results.json', JSON.stringify(result));
    assert.equal(errors.length, 0);
    assert(result.game.bins.length === 7 && result.game.bins.every(a => a.length >= 100));
    assert(result.game.latency.some(t => t.frames > 0));
    assert(result.profile.length >= 3);
    require('./summary.cjs')(result);
  } finally { await browser.close(); }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
