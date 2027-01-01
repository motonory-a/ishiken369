// Preview UI only. Use the Japanese edition's seven-column engine and result rules.
(() => {
  'use strict';
  const {words:w,images,bonus} = preview, E = Excavation;
  const rows = preview.deep ? preview.rows.concat(E.deepStages) : preview.rows;
  if (rows.length !== w.names.length) throw Error('Check stage translations');
  if (bonus) for (const [key,item] of Object.entries(Core.BONUS)) {
    if (!bonus[key]) throw Error('Missing bonus '+key);
    item.name = bonus[key];
  }
  const $ = id => document.getElementById(id);
  const panel = $('overlay'), field = $('field'), cv = $('cv'), skill = $('skill');
  const scores = new Map(), keepsakes = new Set();
  let state, index, row, name, g, pointer, last, slow, elapsed;
  const library=preview.library;
  const regularCount=rows.filter(r=>!r.season).length;
  const original=Object.fromEntries(Object.entries(Core.BONUS).map(([k,v])=>[k,v.name]));
  const key='kira.preview.1212.v1';
  let seasons=false, durable=true;
  function language(lang) {
    Object.assign(w,library[lang]);
    document.documentElement.lang=lang;
    document.title=w.title;
    for (const [k,item] of Object.entries(Core.BONUS)) item.name=lang==='en'?library.bonus[k]:original[k];
    $('bpau').textContent=w.pause;
    cv.setAttribute('aria-label',w.intro);
    $('fuel').setAttribute('aria-label',w.oil);
  }
  function read() {
    const s=JSON.parse(localStorage.getItem(key)||'null');
    if(s===null)return;
    if(s.v!==1||!s.best||!Array.isArray(s.found))throw Error('record');
    rows.forEach((r,i)=>{
      const n=s.best[r.id];
      if(Number.isInteger(n)&&n>0&&n<=3)scores.set(i,Math.max(n,scores.get(i)||0));
      if(r.season&&s.found.includes(r.id))keepsakes.add(i);
    });
  }
  function write() {
    if(!library||!durable)return;
    try {
      read();
      localStorage.setItem(key,JSON.stringify({v:1,
        best:Object.fromEntries(Array.from(scores,([i,n])=>[rows[i].id,n])),
        found:Array.from(keepsakes,i=>rows[i].id)}));
    } catch {durable=false}
  }
  if(library)try{read()}catch{durable=false}
  function controls(){
    const en=w.lang==='en';
    const tabs=add('div','','tabs');
    const tab=(id,title,fn,active)=>{
      const b=button(id,title,fn,active?'primary':'');
      tabs.append(b);
      if(active!=null)b.setAttribute('aria-pressed',String(active));
    };
    tab('regular',en?regularCount+' stages':'全'+regularCount+'面',()=>{seasons=false;menu()},!seasons);
    tab('events',en?'Seasons':'季節6面',()=>{seasons=true;menu()},seasons);
    tab('language',en?'日本語':'English',()=>{language(en?'ja':'en');menu()});
    if(!durable)add('small',en?'Saving is unavailable. Progress lasts until you close this page.':'保存できません。このページを閉じるまでの記録です。');
  }

  function screen(mode) {
    state = mode;
    pointer = null;
    panel.replaceChildren();
    panel.hidden = mode === 'play';
    field.hidden = !panel.hidden;
    field.inert = field.hidden;
    scrollTo(0,0);
  }
  function add(tag,value,style='',parent=panel) {
    const el = document.createElement(tag);
    el.className = style;
    el.textContent = value;
    parent.append(el);
    return el;
  }
  function button(id,label,action,cls='') {
    const el = add('button',label,cls);
    el.id = id;
    el.onclick = action;
    return el;
  }
  function picture(el,r) {
    el.style.backgroundImage = 'url('+images[r.background]+')';
  }
  function menu() {
    screen('menu');
    add('div',library&&seasons?(w.lang==='en'?'SEASONAL DIGS':'季節の宝さがし'):w.series,'eyebrow');
    add('h1',w.title);
    if(library&&state==='menu')controls();
    add('p',w.intro);
    add('small',w.reach);
    rows.forEach((r,i)=>{
      if(library&&Boolean(r.season)!==seasons)return;
      const [title,goal] = w.names[i];
      const card = button('stage'+i,'',()=>brief(i),'card');
      card.dataset.start = r.id;
      picture(add('span',String(library&&r.season?i+1-regularCount:i+1).padStart(2,'0'),'badge',card),r);
      const copy = add('span',title,'',card);
      add('small',goal,'',copy);
      if (keepsakes.has(i)) add('small',w.lang==='en'?w.gems[i-regularCount]+' · Found':r.season.gem+'　獲得済み','',copy);
      if (scores.has(i)) add('small',w.stars+' '+scores.get(i)+'/3','',copy);
    });
    add('small',w.note);
  }
  function heading() {
    picture(add('div','','hero'),row);
    add('div',library&&seasons?(w.lang==='en'?'SEASONAL DIGS':'季節の宝さがし'):w.series,'eyebrow');
    add('h2',name[0]);
  }
  function seasonInfo(result) {
    if (!row.season) return;
    const {gem,min,earn}=row.season;
    const byGoal=earn==='target';
    const found=result && (byGoal ? result.tally>=row.goal.count : result.triples>=min);
    if (found) keepsakes.add(index);
    if(w.lang==='en'&&library){
      const gift=w.gems[index-regularCount],{chain,lampPercent}=row.reward;
      add('small',found?'Found: '+gift:(byGoal?'Meet the goal':'Make '+min+' chains of 3 or more')+' to earn the '+gift+'.');
      add('small','Stars: clear the stage, chain '+chain+' gems, keep '+lampPercent+'% light.');
      return;
    }
    const condition=byGoal ? '目標達成で' : '3連鎖以上を'+min+'回で';
    const status=found ? gem+' を見つけた！' : condition+'「'+gem+'」';
    add('small',status+(result ? '（試遊）' : ''));
    const {chain,lampPercent}=row.reward;
    add('small','星の条件　クリア ・ '+chain+'連鎖以上 ・ 灯り'+lampPercent+'%以上');
  }
  function brief(i) {
    index=i; row=rows[i]; name=w.names[i];
    screen('brief');
    heading();
    add('p',name[1],'target');
    add('p',w.intro);
    add('small',w.reach+' '+name[2]);
    seasonInfo();
    button('start',w.start,start,'primary');
    button('backMenu',w.menu,menu);
  }
  function play() {
    screen('play');
    last = performance.now();
    hud();
    requestAnimationFrame(()=>{
      if (state==='play' && Draw.S) Draw.frame(g,0);
    });
  }
  function start() {
    const rescue = row.goal.type==='rescue';
    const Dig = rescue ? E.rescueGame(Core,row.mechanics.friend) : E.digGame(Core,row.goal);
    g = new Dig({seed:Date.now(),color:'透明',found:new Set([1])});
    g.easy=true; g.drain=rescue ? .82 : .78; g.aim=3;
    slow=elapsed=0;
    $('banner').style.borderBottom='';
    if (row.season?.line) $('banner').style.borderBottom='3px solid '+row.season.line;
    $('lay').textContent=name[0];
    Draw.face(1);
    if (Draw.S) Draw.reset(g.p.y);
    play();
    // The menu has no canvas size until ResizeObserver sees the play field.
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if (state==='play' && Draw.S) Draw.reset(g.p.y);
    }));
  }
  // The low-light challenge must not show 80% while 80.9% is still too high.
  const light = () => (row.goal.type==='dim' ? Math.ceil : Math.floor)(100*g.lamp/g.lampMax);
  function progress() {
    const {type,count,lampPercent} = row.goal;
    const n = {rescue:g.got.length,chain:g.best,crack:g.cracks,large:g.large}[type] ?? g.tally;
    if(row.goal.more){
      const done=w.lang==='en'?'Done':'達成';
      return name[3]+' '+Math.min(n,count)+'/'+count+' · '+(n>=count?done:E.moreProgress(g,type,w.lang==='en'));
    }
    if(type==='palette')return name[3]+' '+n+'/'+count+(w.lang==='ja'?' ・ 今回 ':' · Colors ')+g.shades.size+'/3';
    if(type==='seven'||type==='skillzones'){
      const zone=Math.min(5,Math.floor(g.depth/50));
      const mask=g.section===zone?g.columns:0;
      if(n>=count)return name[3]+' '+count+'/'+count+(w.lang==='ja'?' 達成':' Done');
      const text=g.bands&(1<<zone)?(w.lang==='ja'?'達成':'Done'):type==='seven'?
        (w.lang==='ja'?'残り列 ':'Need ')+Array.from('1234567').filter((v,i)=>!(mask&(1<<i))).join(''):(w.lang==='ja'?'技を使おう':'Use skill');
      return name[3]+' '+n+'/'+count+' · '+text;
    }
    return name[3]+' '+(count ? n+'/'+count : light()+'% / '+lampPercent+'%') +
      (type==='large' ? ' · '+w.oil+' ≥ '+lampPercent+'%' : '');
  }
  function hud() {
    const write = (el,v)=>{ if(el.textContent!==v) el.textContent=v; };
    write($('banner'),g.aimed ? progress() : w.tap+' · '+progress());
    write($('depth'),g.depth+' / '+E.rescueDepth+' m');
    write($('light'),w.oil+' '+light()+'%');
    $('fuel').value=light();
    const ready=g.gauge>=100;
    skill.disabled=!ready;
    skill.classList.toggle('ready',ready);
    write(skill,ready ? w.ready : w.skill+' '+Math.floor(g.gauge)+'%');
  }
  function pause() {
    if (state!=='play') return;
    screen('pause');
    add('h2',w.paused);
    add('p',name[1],'target');
    add('p',name[2]);
    add('small',w.tip);
    button('bres',w.resume,play,'primary');
    button('bend',w.end,menu);
  }
  function finish() {
    const result=E.digResult(row,g);
    screen('done');
    if (result.clear) scores.set(index,Math.max(scores.get(index)||0,result.stars));
    add('div',name[0],'eyebrow');
    add('h2',result.clear ? w.win : !g.lamp ? w.empty : w.miss);
    add('p',progress(),'target');
    add('p',g.depth+' m · '+w.oil+' '+light()+'% · '+w.best+' '+g.best);
    if (result.clear) add('p',w.stars+' '+result.stars+'/3');
    else add('small',name[2]);
    const more=result.clear && index+1<rows.length && (!library || !!rows[index+1].season===seasons);
    if (more) button('next',w.next,()=>brief(index+1),'primary');
    seasonInfo(result);
    write();
    button('retry',w.retry,start,more?'':'primary');
    button('backMenu',w.menu,menu);
    for (const btn of panel.querySelectorAll('button')) {
      btn.disabled=true;
      setTimeout(()=>{btn.disabled=false},700);
    }
  }
  function step(dt) {
    if (state!=='play') return;
    elapsed+=dt;
    const tick=dt*(slow>0 ? .18 : 1)/2;
    slow-=dt;
    g.update(tick,g.steer());
    g.update(tick,g.steer());
    for (const ev of g.ev) Draw.on(ev,g);
    g.ev.length=0;
    hud();
    if (Draw.S) Draw.frame(g,dt);
    if (g.over) finish();
  }
  function loop(now) {
    if (state==='play' && !window.__hold) step(Math.max(0,Math.min((now-last)/1000,1/24)));
    last=now;
    requestAnimationFrame(loop);
  }
  function aim(column) {
    g.aim=Math.max(0,Math.min(6,column));
    g.aimed=true;
    hud();
  }
  function steer(e) {
    if (state!=='play'||pointer!==e.pointerId) return;
    const rect=cv.getBoundingClientRect();
    aim(Math.floor(7*(e.clientX-rect.left)/rect.width));
  }
  cv.onpointerdown=e=>{
    if (state!=='play'||pointer!==null||!e.isPrimary||e.button!==0) return;
    pointer=e.pointerId;
    if (e.isTrusted) cv.setPointerCapture(pointer);
    steer(e);
  };
  cv.onpointermove=steer;
  cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=e=>{
    if (pointer===e.pointerId) pointer=null;
  };
  window.addEventListener('keydown',e=>{
    if (state!=='play') return;
    if (e.key==='Escape') pause();
    if (/^Arrow(Left|Right|Down)$/.test(e.key)){
      e.preventDefault();
      aim(g.aim+(e.key==='ArrowLeft' ? -1 : e.key==='ArrowRight' ? 1 : 0));
    }
  });
  skill.onclick=()=>{if (state==='play'&&g.useSkill()) {slow=.1; hud()}};
  $('bpau').textContent=w.pause;
  $('bpau').onclick=pause;
  cv.setAttribute('aria-label',w.intro);
  $('fuel').setAttribute('aria-label',w.oil);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pause()});
  window.addEventListener('pagehide',pause);
  if (window.__hold) window.__t={get g(){return g},get state(){return state},step,get elapsed(){return elapsed}};
  menu();
  requestAnimationFrame(loop);
})();
