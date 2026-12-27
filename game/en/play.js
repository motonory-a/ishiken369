(() => {
  'use strict';
  const {Run, active, lanes} = Excavation;
  const mine = document.createElement('main');
  mine.id = 'mine';
  document.body.append(mine);
  const $ = id => document.getElementById(id);
  const esc = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
  const faces = {
    normal:['Calm','🙂'], smile:['Smiling','😊'], joy:['Thrilled','😆'], surprise:['Surprised','😮'],
    sweat:['Worried','😅'], hurt:['Hurt','😣'], focus:['Confident','😎'], regret:['Disappointed','😫']
  };
  const art = window.stageFaces;
  function face(name) {
    const slot = $('face');
    slot.dataset.mood = name;
    slot.setAttribute('aria-label',faces[name][0]);
    slot.classList.toggle('art',!!art[name]);
    slot.style.backgroundImage = art[name] ? 'url("'+art[name]+'")' : '';
    slot.textContent = art[name] ? '' : faces[name][1];
  }
  let rows, game, paused = false, sound = false, level = 0, last = 0, phase, beat, rescueStep;
  function toggle() {
    sound = !sound;
    if (sound) Snd.init();
    Snd.set(sound);
    $('sound').textContent = sound ? 'Sound on' : 'Sound off';
    $('sound').setAttribute('aria-pressed',String(sound));
    if (sound) Snd.play('tap');
  }
  const soundButton = () => `<button class="switch" id="sound" aria-pressed="${sound}">${sound?'Sound on':'Sound off'}</button>`;
  function portrait(r) {
    const i=r.mechanics.friend-1;
    return 'background-image:url(img/b'+Math.floor(i/12)+'.webp);background-position:'+
      (i%4*100/3)+'% '+(Math.floor(i%12/4)*50)+'%';
  }
  const scene = r => 'url("'+r.background+'")';
  const available=()=>active(rows);
  function guide(row) {
    if(row.goal.type==='chain') return 'Look for a chain of 5. Collect oil to reach the bottom.';
    if(row.goal.type==='large') return 'Aim for the big purple gems. Save enough oil to finish.';
    if(row.goal.type==='lamp') return 'Use oil to keep the light above the white line.';
    if(row.goal.type==='crack') return 'Chains break cracked rocks and refill your lamp.';
    return '';
  }
  function menu() {
    game = null;
    paused = false;
    const visible = available().sort((a,b)=>Number(!!b.event)-Number(!!a.event));
    mine.style.setProperty('--bg-img',visible.length ? scene(visible[0]) : 'none');
    mine.innerHTML = `<div class="menu">
      <div class="head"><span class="eyebrow">Ishiken! Gem Dig</span>${soundButton()}</div>
      <div class="menu-title"><div class="eyebrow">STAGE SELECT</div><h1 class="hero-title">Where to dig?</h1></div>
      ${visible.map(r => r.status==='playable' ? `<section class="panel tile">
        <div class="eyebrow">STAGE ${r.id}</div><h2>${esc(r.name)}</h2>
        <div class="poster"><div class="portrait" style="${portrait(r)}"></div><div class="pod"></div></div>
        <strong>${esc(r.goal.text)}</strong>
        <p>Start in the middle each row. Tap a lane.<br>${guide(r)||'Collect oil for light. Find Ameria (Amethyst) on the last row!'}</p>
        <button data-start="${r.id}" class="primary">Start digging</button></section>` :
        `<div class="later"><span>${r.id} ${esc(r.name)}</span><b>Coming soon</b><small>${esc(r.goal.text)}</small></div>`).join('') || 'No stages available'}
      </div>`;
    $('sound').onclick = toggle;
    for (const button of mine.querySelectorAll('[data-start]')) {
      const r = visible.find(r=>String(r.id)===button.dataset.start);
      button.closest(".tile").querySelector(".poster").style.setProperty('--scene',scene(r));
      button.onclick = () => start(r);
    }
  }

  function start(row) {
    if (!available().includes(row)) return menu();
    game = new Run(row,level);
    paused = false;
    last = performance.now();
    mine.style.setProperty('--bg-img',scene(row));
    mine.innerHTML = `<div class="hud">
      <div class="head"><span class="eyebrow">${row.event?"Special":row.id} ${esc(row.name)}</span><button id="pause" class="switch">Pause</button></div>
      <div class="meter">Light<div class="bar"><div id="fuel"></div>${row.goal.lampPercent?`<i class="line" style="left:${Number(row.goal.lampPercent)}%"></i>`:''}</div><strong id="percent"></strong></div>
      </div>
      <div class="face-slot"><div id="face" role="img"></div></div>
      <div class="objective${guide(row)?" challenge":""}"><span>${row.goal.type==='large'?'2 giants · 30% light':esc(row.goal.text)}</span><span id="progress"></span><span id="combo"></span></div>
      <div class="pit" id="pit"><div id="field"></div><div class="pod" id="drill"></div></div>
      <div class="controls"><div id="hint" class="hint" aria-live="polite"></div>
      <div class="choices">${['Left','Center','Right'].map((s,i)=>`<button id="lane${i}">${s}<small id="label${i}"></small></button>`).join('')}</div></div>
      <div class="overlay" id="overlay" hidden></div>`;
    $('pause').onclick = pause;
    $('pit').onpointerdown = e => {
      const rect = $('pit').getBoundingClientRect();
      choose(Math.min(2,Math.floor(3*(e.clientX-rect.left)/rect.width)));
    };
    lanes.forEach((_,i)=>{
      const button=$('lane'+i);

      if(guide(row)) button.onpointerdown=e=>{if(e.isPrimary && e.button===0) choose(i)};
      button.onclick=e=>{if(!guide(row) || e.detail===0) choose(i)};
    });
    build();
  }
  function ore(n) {
    return 'background-position:'+((n%6)*180/904*100)+'% '+(Math.floor(n/6)*180/724*100)+'%;';
  }
  const pos = x => (x+.5)*100/7+'%';
  const labels = {large:'Giant',stone:'Rock',oil:'Oil',friend:'Ameria',single:'Gem',pair:'Gem',vein:'Gem',crack:'Gem',far:'Gem'};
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
      $('label'+i).textContent=t.groups.length>1?t.groups.length+' chain'+(t.rocks?'+rock':''):labels[t.kind];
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

    $('hint').textContent =
      goal.type==='large' && game.large<goal.count && game.targets.some(t=>t.kind==='large')?'Break the giant gem!':
      goal.type==='crack' && game.cracks<goal.count && game.targets.some(t=>t.rocks)?'Chain into a cracked rock!':
      goal.type==='crack' && game.cracks>=goal.count?'Rocks cleared! Keep your lamp lit.':
      goal.type==='lamp' && game.round===1?'Pick oil to get above the line.':
      goal.type==='lamp' && game.percent<goal.lampPercent && game.targets.some(t=>t.kind==='oil')?'Below the line! Take oil.':
      goal.type==='lamp' && game.percent>=goal.lampPercent && game.round>1?'Stay above the line to the end.':
      goal.type==='chain' && game.best<goal.count && game.targets.some(t=>t.groups.length>=goal.count)?'Go for the chain of 5!':
      goal.type==='large' && game.targets.some(t=>t.kind==='oil')?'Collect oil. Finish with 30% light.':
      goal.type==='chain' && game.best>=goal.count?'Chain of 5! Keep your lamp lit.':
      game.targets.some(t=>t.kind==='friend')?'Tap the lane with Ameria!':
      game.percent<40 && game.targets.some(t=>t.kind==='oil')?'Collect oil for light!':
      game.round===1?'Start in the middle. Tap a lane!':
      'Look for matching colors.';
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
        $('hint').textContent = t.kind==='large'?'Giant gems: '+game.large+'':stone?'Rock! Light −'+game.m.rockCost:'Oil! Lamp refilled.';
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
      $('hint').textContent=rock?'Rock broken! Light restored.':beat===1?'Gem broken!':beat+' chain! Light spreads.';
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
    layer.setAttribute('aria-label','Skip rescue');
    layer.onclick=()=>{ if(game?.phase==='rescue'){game.after();settle();} };
    if (step===1 && sound) Snd.play('clink');
    if (step===3) face('joy');
    if (step===3 && sound) Snd.play('gem',3);
    layer.innerHTML=step<3?`<div class="split"><div class="ore" style="${ore(22+step)}"></div></div>`:
      `<div class="thanks"><b>You rescued ${esc(window.CHARS[game.m.friend-1][1])}!</b><div class="portrait" style="${portrait(game.row)}"></div><p>${esc(game.m.line)}</p><small>Tap to continue</small></div>`;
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
    const total=game.row.terrain.length;
    const got=goal.type==='chain'?'Best chain: '+game.best+' of '+goal.count+'. ':
      goal.type==='large'?'Giant gems: '+game.large+'/'+goal.count+'. ':
      goal.type==='crack'?'Cracked rocks: '+Math.min(game.cracks,goal.count)+'/'+goal.count+'. ':'';
    const why=game.lamp<=0?'Out of light on row '+game.round+' of '+total+'. '+got+'Avoid rocks and pick up oil.':
      goal.type==='large' ? (game.large<goal.count ?
        got+'Aim for the big purple gems.' : 'Short by '+(goal.lampPercent-game.percent)+'%. Grab oil after a giant gem.') :
      goal.type==='chain'?got+'Follow matching colors for a longer chain.':
      goal.type==='lamp'?'Short by '+(goal.lampPercent-game.percent)+'%. Pick oil when below the line.':
      goal.type==='crack'?got+'Choose a chain that reaches a cracked rock.':
      'On the last row, choose the path to your friend.';
    const order=available().filter(r=>!r.event && r.status==='playable');
    const next=game.clear && !game.row.event ? order[order.indexOf(game.row)+1] : null;
    layer.innerHTML=`<div class="panel">
      <div class="eyebrow">${game.row.event?"Special":"STAGE "+game.row.id} ${esc(game.row.name)}</div>
      <h2 class="hero-title">${game.clear?(guide(game.row)?'Stage clear!':'Rescued!'):'Almost!'}</h2>
      <div class="stars" aria-label="${game.stars} stars">${'★'.repeat(game.stars)}${'☆'.repeat(3-game.stars)}</div>
      <p>${game.clear?(goal.type==='large'?'Giant gems: '+game.large+' · ':goal.type==='crack'?'Rocks: '+game.cracks+' · ':'')+'Best chain: '+game.best+' · Light: '+game.percent+'%':why}</p>
      ${next?'<button class="primary" id="next">Next: '+esc(next.id+' '+next.name)+'</button>':''}
      <button${next?'':' class="primary"'} id="retry">${available().includes(game.row)?'Try again':'Stages'}</button>
      <button id="backMenu">Choose stage</button>
      <div class="eyebrow">How to earn stars</div>
      <small>${goal.type==='chain'?'Clear · Make '+game.row.reward.triples+' chains of 3+':(goal.type==='rescue'?'Rescue':'Clear')+' · Chain of '+game.row.reward.chain+'+'} · Light ≥ ${game.row.reward.lampPercent}%</small>
      </div>`;
    const retry=$('retry'),back=$('backMenu'),forward=$('next'),row=game.row;
    const buttons=[retry,back,forward].filter(Boolean);
    for(const b of buttons)b.disabled=true;

    setTimeout(()=>{for(const b of buttons)b.disabled=false},700);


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
    layer.innerHTML=`<div class="panel"><div class="head">Paused${soundButton()}</div>
      <p>Oil adds light. Rocks cost light.<br>${guide(game.row)||'Chain gems and find Ameria.'}</p>
      <button id="resume" class="primary">Resume</button><button id="backMenu">Choose stage</button></div>`;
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
    $('combo').textContent=goal.type==='large'?'Big '+game.large+'/'+goal.count:
      goal.type==='crack'?'Rocks '+Math.min(game.cracks,goal.count)+'/'+goal.count:game.chain?game.chain+' chain':'Best '+game.best;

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
  rows = window.stageOffline;
  menu();
  requestAnimationFrame(frame);
})();
