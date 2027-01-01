(() => {
  'use strict';
  const {Run, active, lanes} = Excavation;
  const mine = document.createElement('main');
  mine.id = 'mine';
  document.body.append(mine);
  const $ = id => document.getElementById(id);
  const esc = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
  const faces = {
    normal:['ふつう','🙂'], smile:['笑う','😊'], joy:['大喜び','😆'], surprise:['驚く','😮'],
    sweat:['汗','😅'], hurt:['痛い','😣'], focus:['決め顔','😎'], regret:['くやしい','😫']
  };
  const art = window.stageFaces || {};
  if (!window.stageOffline) for (const name of Object.keys(faces)) {
    const img = new Image();
    img.onload = () => { art[name] = img.src; if ($('face')?.dataset.mood === name) face(name); };
    img.src = 'img/stage-face/'+name+'.webp';
  }
  function face(name) {
    const slot = $('face');
    slot.dataset.mood = name;
    slot.setAttribute('aria-label',faces[name][0]);
    slot.classList.toggle('art',!!art[name]);
    slot.style.backgroundImage = art[name] ? 'url("'+art[name]+'")' : '';
    slot.textContent = art[name] ? '' : faces[name][1];
  }
  let rows, game, paused = false, sound = false, level = 0, last = 0, phase, beat, rescueStep;
  try {
    const prev = JSON.parse(localStorage.getItem('ishiken-chika-1') || '{}');
    level = Math.max(0,Number(prev.up?.lamp)||0);
  } catch {}
  function toggle() {
    sound = !sound;
    if (sound) Snd.init();
    Snd.set(sound);
    $('sound').textContent = sound ? '音あり' : '音なし';
    $('sound').setAttribute('aria-pressed',String(sound));
    if (sound) Snd.play('tap');
  }
  const soundButton = () => `<button class="switch" id="sound" aria-pressed="${sound}">${sound?'音あり':'音なし'}</button>`;
  function portrait(r) {
    const i=r.mechanics.friend-1;
    return 'background-image:url(img/b'+Math.floor(i/12)+'.webp);background-position:'+
      (i%4*100/3)+'% '+(Math.floor(i%12/4)*50)+'%';
  }
  const scene = r => 'url("'+r.background+'")';
  // Only the ?stage=1 entry loads this adapter.
  let storage;
  try { storage=window.localStorage; } catch {}
  const clock=Season.clock(storage);
  const book=Season.collection('hakkutsu',()=>window.localStorage);
  let seasonal=[], configError=false;
  const available=()=>active(rows,clock.now()).concat(
    seasonal.filter(r=>Season.within(r.event,clock.now())));
  // Resolve art from the current catalogue, including crystals earned with the old sprite.
  // Upgrade only the old New Year artwork. Keep historical item IDs and earned days.
  const sunrise={temporaryArt:false,background:'img/sun-v1.webp',gemArt:'img/sun-gem-v1.webp'};
  const catalogItem=item=>seasonal.find(r=>r.event.item.id===item.id)?.event ??
    (item.id==='newyear-2027-gem' ? sunrise : undefined);
  mine.addEventListener('error',e=>{
    if (e.target.matches?.('img.gem-art')) e.target.hidden=true;
  },true);
  const crystal=item=>{
    const src=catalogItem(item)?.gemArt;
    if (src) return `<i class="ore" style="${ore(item.sprite)}"><img class="gem-art" alt="" width="32" height="32" src="${esc(window.seasonArt?.[src]||src)}"></i>`;
    return `<i class="ore" style="${ore(item.sprite)}"></i>`;
  };
  const badge = item => `<span class="season-item">${crystal(item)}${esc(item.name)}</span>`;
  function shelf() {
    const items=book.list();
    return (configError?'<p>季節の表を読み込めませんでした。</p>':'')+
      (items.length?`<details class="season-book"><summary>集めた季節の結晶　${items.length}個</summary>
        ${items.map(i=>`<div>${badge(i)}<small>${esc(i.earned)}${(catalogItem(i)||i).temporaryArt?' ・ 仮の絵':''}</small></div>`).join('')}</details>`:'');
  }
  function prize(event) {
    if (!event) return '';
    const state=book.award(event,{saved:game.saved,best:game.best,triples:game.triples},clock.now());
    const msg={earned:'手に入れた！',owned:'獲得済み',closed:'開催期間が終了しました',
      short:'条件 ・ '+Season.describe(event),session:'保存できないため、この画面を開いている間のみ有効です'};
    return `<div class="season-prize">${badge(event.item)}<small>${esc(msg[state])}</small></div>`;
  }
  async function readJSON(path) {
    const k='season.v1.data.'+path;
    let data;
    try {
      const response=await fetch(path,{cache:'no-store'});
      if (!response.ok) throw Error(path);
      data=await response.json();
      if (!Array.isArray(data)) throw Error(path);
    } catch (error) {
      data=JSON.parse(storage?.getItem(k) || 'null');
      if (!Array.isArray(data)) throw error;
    }
    if(path==='seasons.json') Season.load(data,'hakkutsu');
    try {storage?.setItem(k,JSON.stringify(data))} catch {}
    return data;
  }
  async function syncClock() {
    if (window.stageOffline) return;
    const abort=new AbortController(), timeout=setTimeout(()=>abort.abort(),2500);
    try {
      const r=await fetch('seasons.json',{method:'HEAD',cache:'no-store',signal:abort.signal});
      if (r.ok) clock.sync(r.headers.get('Date'),r.headers.get('Age'));
    } catch {} finally { clearTimeout(timeout); }
  }
  // Use the site's existing worker, which falls back to caches.match(request).
  // Its image cache alone is insufficient for an offline restart.
  let offlineLabel='通信なしで開く準備', preparing=false;
  // A game cache alone cannot make an offline return to the calendar safe.
  // Check the same two entry URLs and script that the active worker will serve.
  async function homeSaved() {
    const app = 'app.js?v=20261230-1031';
    const root = new URL('../',location.href);
    const get = path => caches.match(new URL(path,root).href);
    const [home,index,js] = await Promise.all(['','index.html',app].map(get));
    if (!home?.ok || !index?.ok || !js?.ok ||
        !/javascript/i.test(js.headers.get('content-type')||'')) return false;
    const ref = 'src="'+app+'"';
    return (await home.text()).includes(ref) && (await index.text()).includes(ref);
  }
  async function ensureHome() {
    const sw = navigator.serviceWorker;
    if (sw.controller && await homeSaved()) return;
    const reg = await sw.register('../sw.js');
    // ready can point to the previous worker. Ask it to update even when a
    // controller already exists, then wait for install + activate + claim.
    if (reg.active && !reg.installing && !reg.waiting) await reg.update();
    const worker = reg.installing || reg.waiting || reg.active;
    if (!worker) throw Error('no worker');
    await new Promise((resolve,reject)=>{
      function check(){
        if (worker.state!=='activated' && worker.state!=='redundant') return;
        clearTimeout(timer);
        worker.removeEventListener('statechange',check);
        if (worker.state==='activated') resolve();
        else reject(Error('update failed'));
      }
      const timer=setTimeout(()=>{
        worker.removeEventListener('statechange',check);
        reject(Error('update pending'));
      },20000);
      worker.addEventListener('statechange',check);
      check();
    });
    if (sw.controller!==worker || !await homeSaved()) throw Error('home not saved');
  }
  async function prepareOffline() {
    if (preparing || window.stageOffline || !navigator.serviceWorker || !window.caches) return;
    preparing=true;
    const label=text=>{
      offlineLabel=text;
      if ($('prepare')) $('prepare').textContent=text;
    };
    label('端末に保存中…');
    try {
      if (!navigator.onLine) throw Error('offline');
      await ensureHome();
      const files=new Set([location.pathname+'?stage=1',...window.stageScripts,
        'stage.css','stages.json','seasons.json',
        ...Object.keys(faces).map(name=>'img/stage-face/'+name+'.webp'),
        'img/parts.webp','img/parts2.webp','img/b0.webp','img/f0.webp',
        ...Array.from({length:7},(_,i)=>'img/lay'+i+'.webp'),...seasonal.map(r=>r.background),
        ...seasonal.map(r=>r.event.gemArt).filter(Boolean),
        ...rows.filter(r=>r.status==='playable').map(r=>r.background)]);
      const cache=await caches.open('hakkutsu-stage-v1');
      // One atomic batch. Do not overwrite a known working copy with a fallback HTML page.
      if (!navigator.onLine) throw Error('offline');
      await cache.addAll([...files].map(src=>new Request(src,{cache:'no-cache'})));
      if (!await homeSaved()) throw Error('home changed during save');
      label('端末に保存済み ・ 更新する');
    } catch { label('通信を確認して保存を再試行'); }
    finally { preparing=false; }
  }
  function guide(row) {
    if(row.goal.hint) return row.goal.hint;
    if(row.goal.type==='triples') return '同じ色が3つ以上つながる道を2回選び、最下層へ。';
    if(row.goal.type==='chain') return '5連鎖の道を選ぼう。油で灯りを補給して最下層へ。';
    if(row.goal.type==='large') return '大結晶の道を選ぼう。油で最後の灯りを確保！';
    if(row.goal.type==='lamp') return '灯りを白い線より上に残そう。油の取りどきが決め手。';
    if(row.goal.type==='crack') return '連鎖の光がとどくと、ひび岩が割れて灯りも回復。';
    return '';
  }
  // 単独の季節見本には369m版の画面が含まれない。季節の面は土台が1でも現行のまま。
  const digRow = row => !row.event && row.id>=1 && row.id<=30 && !!window.stageDig &&
    (row.id===1 ? !!Excavation.rescueGame : !!Excavation.digGame);
  const digHints = {
    rescue:'光る原石の列へ！', chain:'同じ色をまとめて掘ろう。',
    lamp:'油を取り、岩をよけよう。', crack:'3連鎖ごとの光で隣の硬い岩を割ろう。',
    large:'紫の大空洞で3×3の結晶をねらおう。'
  };
  function digGuide(row) {
    return '行きたい列をさわって掘ろう。油で灯りを回復。<br>地下'+Excavation.rescueDepth+'m'+
      (row.id===1?'で':'まで。')+(row.goal.hint || digHints[row.goal.type]);
  }
  function progress(goal,g) {
    const pct=Math.floor(100*g.lamp/g.lampMax);
    const left=' ・ あと'+Math.max(0,Excavation.rescueDepth-g.p.r)+'m';
    if (goal.label) {
      const n=Math.min(g.tally,goal.count);
      if(goal.more){
        const tip=n>=goal.count?'達成':Excavation.moreProgress(g,goal.type);
        return goal.label+' '+n+'／'+goal.count+'　'+tip;
      }
      if (goal.type==='bands' && n<goal.count) {
        const zone=Math.min(5,Math.floor(g.depth/50));
        return '区間 '+n+'／'+goal.count+' ・ '+(g.bands&(1<<zone)?'達成済み':'あと'+((zone+1)*50-g.depth)+'mで20連鎖');
      }
      if(goal.type==='dim')return '技 '+n+'／'+goal.count+'　灯り '+Math.ceil(100*g.lamp/g.lampMax)+'%（80%以下）';
      if(goal.type==='palette')return '3色組 '+n+'／'+goal.count+'　今回 '+g.shades.size+'／3色';
      if(goal.type==='seven'||goal.type==='skillzones'){
        const zone=Math.min(5,Math.floor(g.depth/50));
        const mask=g.section===zone?g.columns:0;
        const extra=g.bands&(1<<zone)?'達成済み':goal.type==='seven'?
          '残り列 '+Array.from('1234567').filter((v,i)=>!(mask&(1<<i))).join(''):'技を使おう';
        return goal.label+' '+n+'／'+goal.count+'　'+extra;
      }
      return goal.label+' '+n+'／'+goal.count+left;
    }
    switch (goal.type) {
      case 'chain': return '最長'+g.best+'連鎖／目標'+goal.count+left;
      case 'lamp': return '灯り'+pct+'%／目標'+goal.lampPercent+'%'+left;
      case 'crack': return 'ひび岩 '+Math.min(g.cracks,goal.count)+'／'+goal.count+left;
      case 'large': return '大結晶 '+Math.min(g.large,goal.count)+'／'+goal.count+' ・ 灯り'+pct+'%／'+goal.lampPercent+'%';
    }
  }
  function digMiss(g) {
    const goal=g.row.goal;
    if (g.lamp<=0) return '地下'+g.depth+'mで灯り切れ。油の列をねらってね';
    if (goal.label) return goal.label+' '+g.tally+'／'+goal.count+'。'+goal.hint;
    if (goal.type==='chain') return '最長'+g.best+'連鎖。あと'+(goal.count-g.best)+'連鎖。'+digHints.chain;
    if (goal.type==='crack') return 'ひび岩があと'+(goal.count-g.cracks)+'個。'+digHints.crack;
    if (goal.type==='large' && g.large<goal.count) return '大結晶があと'+(goal.count-g.large)+'個。'+digHints.large;
    return '灯りがあと'+(goal.lampPercent-Math.floor(100*g.lamp/g.max))+'%。'+digHints.lamp;
  }
  function menu() {
    game = null;
    paused = false;
    const visible = available().sort((a,b)=>Number(!!b.event)-Number(!!a.event));
    mine.style.setProperty('--bg-img',visible.length ? scene(visible[0]) : 'none');
    mine.innerHTML = `<div class="menu">
      <div class="head"><span class="eyebrow">いしけん！ キラキラ発掘</span>${soundButton()}</div>
      ${window.stageOffline?'':'<button id="classic" class="switch">← 369m版に戻る</button>'}
      <div class="menu-title"><div class="eyebrow">STAGE SELECT</div><h1 class="hero-title">どこを掘る？</h1></div>
      ${shelf()}
      ${visible.map(r => r.status==='playable' ? `<section class="panel tile">
        <div class="eyebrow">${r.event ? esc(r.start.slice(5).replace('-','/')+' 〜 '+r.end.slice(5).replace('-','/')+'　日本時間'+(r.event.temporaryArt?' ・ 仮の絵':'')) : 'STAGE '+r.id}</div><h2>${esc(r.name)}</h2>
        <div class="poster"><div class="portrait" style="${portrait(r)}"></div><div class="pod"></div></div>
        <strong>${esc(r.goal.text)}</strong>
        <p>${digRow(r)?digGuide(r):`毎段、中央からスタート。道をタップして選ぼう。<br>${guide(r)||'油で灯りを回復。最後は仲間のところへ！'}`}</p>
        ${r.event?`<div class="season-note">${badge(r.event.item)}<br>無料 ・ ${Season.describe(r.event)}</div>`:''}
        <button data-start="${r.id}" class="primary">掘りにいく</button></section>` :
        `<div class="later"><span>${r.id}　${esc(r.name)}</span><b>準備中</b><small>${esc(r.goal.text)}</small></div>`).join('') || '開催中のステージはありません'}
      </div>`;
    $('sound').onclick = toggle;
    if ($('classic')) $('classic').onclick = () => {
      const url=new URL(location.href);
      url.searchParams.delete('stage');
      location.assign(url.href);
    };
    if (!window.stageOffline && navigator.serviceWorker && window.caches) {
      const button=document.createElement('button');
      button.className='switch';
      button.id='prepare';
      button.textContent=offlineLabel;
      button.onclick=prepareOffline;
      mine.querySelector('.menu').append(button);
    }
    for (const button of mine.querySelectorAll('[data-start]')) {
      const r = visible.find(r=>String(r.id)===button.dataset.start);
      button.closest(".tile").querySelector(".poster").style.setProperty('--scene',scene(r));
      button.onclick = () => start(r);
    }
  }

  function start(row) {
    if (!available().includes(row)) return menu();
    if (digRow(row)) {
      game = null;
      mine.remove();
      const rescue = row.id===1;
      const Game = rescue ? Excavation.rescueGame(Core, row.mechanics.friend) : Excavation.digGame(Core,row.goal);
      const mission = {Game, sound, depth:Excavation.rescueDepth, drain:rescue ? .82 : .78};
      if (!rescue) {
        mission.title = row.goal.type==='large' ? '大結晶2つと灯り30%' : row.goal.text;
        mission.progress = g=>progress(row.goal,g);
      }
      window.stageDig(mission, (run, snd) => {
        sound = snd;
        document.body.append(mine);
        if (!run) return menu();
        // 旧面の星と結果ボタンを共用。通常版の図鑑・報酬や季節の結晶には触れない。
        game = Excavation.digResult(row,run);
        mine.style.setProperty('--bg-img',scene(row));
        mine.innerHTML = '<div class="face-slot"><div id="face" role="img"></div></div><div class="overlay" id="overlay"></div>';
        settle();
      });
      return;
    }
    game = new Run(row,level);
    paused = false;
    last = performance.now();
    mine.style.setProperty('--bg-img',scene(row));
    mine.innerHTML = `<div class="hud">
      <div class="head"><span class="eyebrow">${row.event?"季節":row.id}　${esc(row.name)}</span><button id="pause" class="switch">一時停止</button></div>
      <div class="meter">ランプ<div class="bar"><div id="fuel"></div>${row.goal.lampPercent?`<i class="line" style="left:${Number(row.goal.lampPercent)}%"></i>`:''}</div><strong id="percent"></strong></div>
      </div>
      <div class="face-slot"><div id="face" role="img"></div></div>
      <div class="objective${guide(row)?" challenge":""}"><span>${row.goal.type==='large'?'大結晶2個・灯り30%以上':esc(row.goal.text)}</span><span id="progress"></span><span id="combo"></span></div>
      <div class="pit" id="pit"><div id="field"></div><div class="pod" id="drill"></div></div>
      <div class="controls"><div id="hint" class="hint" aria-live="polite"></div>
      <div class="choices">${['左','中央','右'].map((s,i)=>`<button id="lane${i}">${s}<small id="label${i}"></small></button>`).join('')}</div></div>
      <div class="overlay" id="overlay" hidden></div>`;
    $('pause').onclick = pause;
    $('pit').onpointerdown = e => {
      const rect = $('pit').getBoundingClientRect();
      choose(Math.min(2,Math.floor(3*(e.clientX-rect.left)/rect.width)));
    };
    lanes.forEach((_,i)=>{
      const button=$('lane'+i);
      // 決定は押した段だけ。前の段からの長押しを離しても次の道を変えない。
      if(guide(row)) button.onpointerdown=e=>{if(e.isPrimary && e.button===0) choose(i)};
      button.onclick=e=>{if(!guide(row) || e.detail===0) choose(i)};
    });
    build();
  }
  function ore(n) {
    return 'background-position:'+((n%6)*180/904*100)+'% '+(Math.floor(n/6)*180/724*100)+'%;';
  }
  const pos = x => (x+.5)*100/7+'%';
  const labels = {large:'大結晶',stone:'硬い岩',oil:'油で回復',friend:'仲間',single:'結晶',pair:'結晶',vein:'結晶',crack:'結晶',far:'結晶'};
  function build() {
    phase = 'fall';
    $('drill').classList.remove('digging');
    beat = rescueStep = 0;
    $('overlay').hidden = true;
    $('overlay').className = 'overlay';
    $('overlay').onclick = null;
    $('progress').textContent = game.round+' / '+game.row.terrain.length;
    const pit = $('pit'), size = Math.min(pit.clientWidth/7,pit.clientHeight/6.15);
    const top = pit.clientHeight-4*size;
    const style = (x,y,w=1) => `left:${pos(x)};top:${top+y*size}px;width:${size*w}px;transform:translateX(-50%);`;
    let html = lanes.map((x,i)=>`<div class="shaft" id="path${i}" style="left:${(x-.5)*100/7}%"></div>`).join('');
    for(let y=0;y<4;y++) for(let x=0;x<7;x++) {
      if (!game.cells.some(c=>c.x===x && c.y===y)) html+=`<div class="ore block" style="${style(x,y)}${ore((x+3*y+game.round)%4)}"></div>`;
    }
    game.cells.forEach((c,i)=>{
      const sprite = c.kind==='large'?game.m.largeSprite:c.kind==='gem'?c.color:c.kind==='oil'?29:c.kind==='crack'?27:26;
      html+=`<div id="cell${i}" style="position:absolute;${style(c.x,c.y,c.kind==='large'?1.65:1)}aspect-ratio:1">
        <div class="${c.kind==='friend'?'friend':'ore'}" style="width:100%;${c.kind==='friend'?portrait(game.row):ore(sprite)}"></div></div>`;
    });
    $('field').innerHTML = html;
    $('drill').style.width = Math.min(size*1.5,top*.85)+'px';
    lanes.forEach((_,i)=>{
      const t=game.targets[i];
      $('label'+i).textContent=t.groups.length>1?t.groups.length+'連鎖'+(t.rocks?'＋岩':''):labels[t.kind];
    });
    choose(game.lane);
    draw();
  }
  function choose(i) {
    if (paused || game.phase!=='fall') return;
    game.choose(i);
    lanes.forEach((_,j)=>{
      $('lane'+j).setAttribute('aria-pressed',String(j===game.lane));
      $('path'+j).classList.toggle('on',j===game.lane);
    });
    $('drill').style.left = pos(lanes[game.lane]);
    const preview = game.target.groups.flat();
    game.cells.forEach((c,i)=>{
      $('cell'+i).classList.toggle('hit',preview.includes(c) || c.x===lanes[game.lane] && c.y===0);
    });
    const goal=game.row.goal;
    const rule=game.row.event?.rule;
    $('hint').textContent =
      goal.type==='large' && game.large<goal.count && game.targets.some(t=>t.kind==='large')?'大結晶をくだこう！':
      goal.type==='crack' && game.cracks<goal.count && game.targets.some(t=>t.rocks)?'ひび岩に光がとどく道へ！':
      goal.type==='crack' && game.cracks>=goal.count?'ひび岩を'+goal.count+'つ割った！ 灯りを守って最下層へ':
      goal.type==='lamp' && game.round===1?'スタート！ まず油で、灯りを白い線の上へ':
      goal.type==='lamp' && game.percent<goal.lampPercent && game.targets.some(t=>t.kind==='oil')?'灯りが線の下。油で回復しよう':
      goal.type==='lamp' && game.percent>=goal.lampPercent && game.round>1?'灯りを線より上に保って最下層へ':
      goal.type==='chain' && game.best<goal.count && game.targets.some(t=>t.groups.length>=goal.count)?'今がチャンス！ 5連鎖の道へ':
      goal.type==='large' && game.targets.some(t=>t.kind==='oil')?'油で回復。最後に灯りを30%以上残そう':
      goal.type==='chain' && game.best>=goal.count?'5連鎖達成！ 灯りを守って最下層へ':
      game.targets.some(t=>t.kind==='friend')?'仲間のいる道をタップ！':
      game.percent<40 && game.targets.some(t=>t.kind==='oil')?'油を取ってランプを回復しよう！':
      game.row.event?.rule.course && game.triples<2 && game.targets.some(t=>t.kind==='vein')?
        '同じ色が3つ以上つながる道を選ぼう '+game.triples+' / 2回':
      game.round===1?'毎段、中央からスタート。行きたい道をタップ！':
      rule?.metric==='triples' && game.triples>=rule.min ? '3連鎖の目標を達成！':
      rule?.metric==='triples' ? '3連鎖以上をねらおう　'+game.triples+' / '+rule.min+'回':
      '同じ色の結晶がつながる道を探そう';
    face(game.targets.some(t=>t.kind==='friend')?'surprise':game.percent<40 && !(goal.type==='lamp' && game.round===1)?'sweat':preview.length>=3?'focus':'normal');
  }
  function impact() {
    const t=game.target;
    if (phase!=='break') {
      $('drill').classList.add('digging');
      phase='break';
      if (!t.groups.length) {
        const stone=t.kind==='stone';
        face(stone?'hurt':'smile');
        $('hint').textContent = t.kind==='large'?'大結晶をくだいた！　'+game.large+'個目':stone?'硬い岩でランプ −'+game.m.rockCost:'油を発見！ ランプ回復';
        const i=game.cells.findIndex(c=>c.y===0 && c.x===lanes[game.lane]);
        $('cell'+i).firstElementChild.classList.add('broken');
        if (sound) Snd.play(stone?'clink':'tap');
      }
    }
    while (beat<game.beats) {
      for(const cell of game.effects[beat].group) {
        const el=$('cell'+game.cells.indexOf(cell));
        el.firstElementChild.classList.add('broken');
        el.classList.remove('hit');
        el.classList.add('burst');
      }
      const next=game.target.groups[beat+1] || [];
      for(const cell of next) $('cell'+game.cells.indexOf(cell)).classList.add('next-wave');
      const rock=game.effects[beat].group.some(c=>c.kind==='crack');
      if (sound) Snd.play(rock?'crack':'gem',beat);
      beat++;
      face(beat>=3?'joy':'smile');
      $('hint').textContent=rock?'ひび岩が割れた！ ランプ回復':beat===1?'結晶をくだいた！':beat+'連鎖！　光が次の結晶へ';
    }
  }
  function rescue() {
    const time=game.elapsed;
    const step=time<.22?0:time<.52?1:time<.72?2:3;
    if (phase==='rescue' && step===rescueStep) return;
    phase='rescue';
    rescueStep=step;
    const layer=$('overlay');
    layer.hidden=false;
    layer.classList.toggle('flash',step===2);
    layer.setAttribute('aria-label','救出の演出を飛ばす');
    layer.onclick=()=>{ if(game?.phase==='rescue'){game.after();settle();} };
    if (step===1 && sound) Snd.play('clink');
    if (step===3) face('joy');
    if (step===3 && sound) Snd.play('gem',3);
    layer.innerHTML=step<3?`<div class="split"><div class="ore" style="${ore(22+step)}"></div></div>`:
      `<div class="thanks"><b>${esc(window.CHARS[game.m.friend-1][1])}を助けた！</b><div class="portrait" style="${portrait(game.row)}"></div><p>${esc(game.m.line)}</p><small>タップで進む</small></div>`;
  }
  function settle() {
    if(game.phase==='fall') return build();
    const layer=$('overlay');
    phase='done';
    layer.hidden=false;
    layer.classList.remove('flash');
    layer.classList.add('result');
    layer.removeAttribute('aria-label');
    layer.onclick=null;
    face(game.clear?'joy':'regret');
    const goal=game.row.goal;
    const total=game.row.terrain?.length;
    const got=goal.type==='chain'?'最長'+game.best+'連鎖(目標'+goal.count+')。':
      goal.type==='large'?'大結晶'+game.large+'/'+goal.count+'個。':
      goal.type==='crack'?'ひび岩'+Math.min(game.cracks,goal.count)+'/'+goal.count+'個。':'';
    const why=digRow(game.row)?digMiss(game):game.lamp<=0?'全'+total+'段の'+game.round+'段目で灯り切れ。'+got+'硬い岩をよけて油を取ろう':goal.type==='large' ? (game.large<goal.count ?
      '大結晶があと'+(goal.count-game.large)+'個。大きな紫の結晶をねらおう' :
      '灯りがあと'+(goal.lampPercent-game.percent)+'%。大結晶の後は油の道へ') :
      goal.type==='triples'?'3連鎖以上があと'+(goal.count-game.triples)+'回。長い鉱脈を探そう':
      goal.type==='chain'?'最長'+game.best+'連鎖。あと'+(goal.count-game.best)+'段、同じ色の道へ':
      goal.type==='lamp'?'灯りがあと'+(goal.lampPercent-game.percent)+'%。線の下にいる時は油の道へ':
      goal.type==='crack'?'ひび岩があと'+(goal.count-game.cracks)+'個。連鎖がとどく道を選ぼう':
      '最後は仲間のいる道を選ぼう';
    // 成功した時だけ、次の番号の面へ進める。最後の面・季節の面・失敗の時は「もう一度」が主。
    // 通常の掘る面だけ、残灯の端数を切り捨てる。星は従来どおり実数で判定する。
    const shownLamp = digRow(game.row) ? Math.floor(100 * game.lamp / game.max) : game.percent;
    const order=available().filter(r=>!r.event && r.status==='playable');
    const next=game.clear && !game.row.event ? order[order.indexOf(game.row)+1] : null;
    layer.innerHTML=`<div class="panel">
      <div class="eyebrow">${game.row.event?"季節":"STAGE "+game.row.id}　${esc(game.row.name)}</div>
      <h2 class="hero-title">${game.clear?(guide(game.row)?'発掘成功！':'救出成功！'):'あと少し！'}</h2>
      <div class="stars" aria-label="星${game.stars}つ">${'★'.repeat(game.stars)}${'☆'.repeat(3-game.stars)}</div>
      <p>${game.clear?(goal.label?goal.label+' '+game.tally+'／'+goal.count+'　':goal.type==='large'?'大結晶 '+game.large+'個　':goal.type==='crack'?'ひび岩 '+game.cracks+'個　':digRow(game.row)&&goal.type==='chain'?'3連鎖以上 '+game.triples+'回　':'')+'最長 '+game.best+'連鎖　ランプ '+shownLamp+'%':why}</p>
      ${prize(game.row.event)}
      ${next?'<button class="primary" id="next">次の面へ　'+esc(next.id+' '+next.name)+'</button>':''}
      <button${next?'':' class="primary"'} id="retry">${available().includes(game.row)?'もう一度':'ステージ一覧へ'}</button>
      <button id="backMenu">ステージを選ぶ</button>
      <div class="eyebrow">星の条件</div>
      <small>${goal.type==='chain'?'クリア ・ 3連鎖以上を'+game.row.reward.triples+'回':(goal.type==='rescue'?'救出':'クリア')+' ・ '+game.row.reward.chain+'連鎖'} ・ 灯り${game.row.reward.lampPercent}%以上</small>
      </div>`;
    const retry=$('retry'),back=$('backMenu'),forward=$('next'),row=game.row;
    const buttons=[retry,back,forward].filter(Boolean);
    for(const b of buttons)b.disabled=true;
    // Keep the buttons visible while absorbing taps intended for the last descent.
    setTimeout(()=>{for(const b of buttons)b.disabled=false},700);
    // A press starting on a disabled button can still generate a click after
    // it becomes enabled. Match the whole gesture within this result only.
    let down=null, released=null;
    function resetPress(){down=released=null;}
    layer.onpointerdown=e=>{
      resetPress();
      if (e.isPrimary && e.button===0 && buttons.includes(e.target) && !e.target.disabled)
        down={button:e.target,id:e.pointerId};
    };
    layer.onpointercancel=resetPress;
    layer.onpointerup=e=>{
      const hit=document.elementFromPoint(e.clientX,e.clientY);
      released=down && down.id===e.pointerId && down.button===hit ? hit : null;
      down=null;
    };
    function activate(button,action){
      button.onclick=e=>{
        // Keyboard and assistive activation have no preceding pointer.
        const allowed=e.detail===0 || released===button;
        resetPress();
        if (allowed && !button.disabled && button.isConnected && layer===$('overlay')) action();
      };
    }
    activate(retry,()=>start(row));
    activate(back,menu);
    if(forward)activate(forward,()=>start(next));
  }
  function pause() {
    if (!game || paused || ['done','rescue'].includes(game.phase)) return;
    paused=true;
    const layer=$('overlay');
    layer.hidden=false;
    layer.innerHTML=`<div class="panel"><div class="head">ひと休み${soundButton()}</div>
      <p>油で回復。硬い岩は灯りを消費。<br>${guide(game.row)||'光る結晶をつなぎ、仲間の道へ。'}</p>
      <button id="resume" class="primary">つづける</button><button id="backMenu">ステージを選ぶ</button></div>`;
    $('resume').onclick=()=>{layer.hidden=true;paused=false;last=performance.now();if(game.phase==='fall')build()};
    $('sound').onclick=toggle;
    $('backMenu').onclick=menu;
  }
  function draw() {
    const height=$('pit').clientHeight;
    const top=height-4*Math.min($('pit').clientWidth/7,height/6.15);
    const progress=game.phase==='fall'?game.elapsed/game.m.seconds:1;
    const y=$('drill').clientWidth;
    $('drill').style.top=(y*.92+(top-y*.92+6)*progress)+'px';
    $('percent').textContent=game.percent+'%';
    $('fuel').style.width=game.percent+'%';
    const goal=game.row.goal;
    $('combo').textContent=goal.type==='large'?'大結晶 '+game.large+'/'+goal.count:
      goal.type==='crack'?'ひび岩 '+Math.min(game.cracks,goal.count)+'/'+goal.count:game.chain?game.chain+'連鎖':'最長 '+game.best;
    // The white line on the bar is the goal. Below it the bar turns red.
    $('fuel').closest('.meter').classList.toggle('under',!!goal.lampPercent && game.percent<goal.lampPercent);
    if (game.phase==='break') impact();
    if (game.phase==='rescue') rescue();
  }
  function frame(now) {
    const dt=Math.max(0,Math.min(.05,(now-last)/1000));
    last=now;
    if(game && !paused && game.phase!=='done'){
      game.tick(dt);
      if(game.phase==='done'||game.phase==='fall' && phase!=='fall') settle();
      else draw();
    }
    requestAnimationFrame(frame);
  }
  addEventListener('keydown',e=>{
    if(!game || (e.repeat && guide(game.row)))return;
    if(e.key==='Escape')return paused?$('resume').click():pause();
    if(e.key==='ArrowLeft') choose(game.lane-1);
    if(e.key==='ArrowRight') choose(game.lane+1);
    if(e.key==='ArrowDown') choose(1);
    if(game.phase==='rescue' && e.key==='Enter') $('overlay').click();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  addEventListener('resize',()=>{ if(game && !paused && game.phase==='fall') build() });
  async function boot(){
    const sync=syncClock();
    rows = window.stageOffline || await readJSON('stages.json');
    if (!window.stageOffline && window.stageDig) rows=rows.concat(Excavation.deepStages,Excavation.moreStages||[]);
    try {
      const table=window.stageOffline ? window.seasonOffline || [] : await readJSON('seasons.json');
      // A previous worker or local fallback may still return a multi-event table.
      const release=table.filter(row=>row?.id==='newyear-2027' ||
        (row?.id==='setsubun-2027' && row.start==='2027-01-26' && row.end==='2027-02-03' &&
          row.games?.hakkutsu?.course==='beans' && row.games.hakkutsu.start==null));
      if (table.length && !release.length) throw Error('開催表の版が違います');
      seasonal=Season.load(release,'hakkutsu').map(event=>{
        if(event.id==='newyear-2027' && event.temporaryArt) event={...event,...sunrise};
        const base=rows.find(r=>r.id===event.rule.base && r.status==='playable');
        if (!base) throw Error('季節の土台がありません');
        return Excavation.seasonStage(base,event);
      });
    } catch { configError=true; }
    await sync;
    addEventListener('online',syncClock);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncClock()});
    menu();
    if (!window.stageOffline && navigator.serviceWorker?.controller && navigator.onLine) prepareOffline();
    // Refresh the list across midnight in Japan, including after a background tab wakes.
    let ids=available().map(r=>r.id).join(',');
    setInterval(()=>{
      const current=available().map(r=>r.id).join(',');
      if (mine.isConnected && !game && ids!==current) menu();
      ids=current;
    },1000);
    requestAnimationFrame(frame);
  }
  boot().catch(()=>{mine.textContent='ステージを読み込めません。もう一度開いてください。'});
})();
