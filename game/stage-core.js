/* No DOM or storage. The browser and the 300-run checks use this same simulation. */
(function(root) {
  'use strict';
  const lanes = [1, 3, 5];
  function active(rows, now = Date.now()) {
    const day = new Date(now + 9 * 3600000).toISOString().slice(0, 10);
    return rows.filter(r => (!r.start || day >= r.start) && (!r.end || day <= r.end));
  }

  // Breadth first: each wave can only hit still-intact neighbours of the previous wave.
  // A fork is one beat even if several crystals break together.
  function waves(cells, x) {
    const first = cells.find(c => c.x === x && c.y === 0);
    if (!first || first.kind !== 'gem') return [];
    const seen = new Set([first]), groups = [[first]];
    for (;;) {
      const next = [];
      for (const from of groups[groups.length - 1]) {
        for (const c of cells) {
          if (seen.has(c) || c.kind !== 'gem' || c.color !== from.color && !c.wild && !from.wild) continue;
          if (Math.abs(from.x-c.x) + Math.abs(from.y-c.y) !== 1) continue;
          seen.add(c);
          next.push(c);
        }
      }
      if (!next.length) return groups;
      groups.push(next);
    }
  }

  // A wave of light also splits any cracked rock beside it, one beat later.
  function spread(cells, groups) {
    const rocks = cells.filter(c => c.kind === 'crack' || c.kind === 'cage');
    if (!rocks.length || !groups.length) return groups;
    const out = groups.map(g => g.slice()), seen = new Set();
    for (let k=0; k<out.length; k++) {
      const hit = rocks.filter(r => !seen.has(r) && out[k].some(c => c.kind === 'gem' &&
        Math.abs(r.x-c.x) + Math.abs(r.y-c.y) === 1));
      if (!hit.length) continue;
      hit.forEach(r => seen.add(r));
      (out[k+1] ||= []).push(...hit);
    }
    return out;
  }

  function seasonStage(base,event) {
    const {name,start,end,background}=event;
    const row={...base,id:'season-'+event.id,name,start,end,background,event};
    const course=event.rule.course;
    if (!course) return row;
    if (course==='beans') {
      row.mechanics={...base.mechanics,drain:4.2};
      row.goal={type:'triples',count:2,text:'3連鎖以上を2回'};
      // Three opportunities, one in every lane. Two matches require moving.
      row.terrain=[['pair','single','oil'],['vein','single','stone'],['oil','single','pair'],
        ['single','vein','pair'],['oil','single','pair'],['stone','single','vein'],
        ['pair','single','oil'],['oil','single','pair']];
      return row;
    }
    if (!['easy','normal'].includes(course)) throw Error('季節の地形を確認してください');
    const rest=course==='easy'?['pair','single','oil']:['stone','single','pair'];
    // One long vein on each wall. The descent picks the order and depths.
    row.terrain=[rest,['vein','single','stone'],['oil','pair','single'],rest,
      ['single','pair','oil'],['stone','single','vein'],['oil','single','pair'],['friend','single','stone']];
    return row;
  }

  class Run {
    constructor(row, level, rand = Math.random) {
      this.row = row;
      this.m = row.mechanics;
      this.rand = rand;
      this.max = this.m.lamp + Math.min(Math.max(0,level),this.m.upgradeCap)*this.m.extraPerLevel;
      this.lamp = this.max*(this.m.startLamp ?? 100)/100;
      this.triples = this.large = this.cracks = 0;
      this.sets = this.rainbows = this.darks = this.longs = 0;
      this.tray = [];
      this.best = this.saved = this.time = this.round = 0;
      if (row.event?.rule.course) {
        this.course=row.terrain.slice();
        const swap=(a,b)=>{[this.course[a],this.course[b]]=[this.course[b],this.course[a]]};
        swap(1,Math.floor(rand()*3));
        if (row.event.rule.course==='beans') {
          swap(5,4+Math.floor(rand()*2));
          if (rand()<.5) swap(3,5);
        } else swap(5,3+Math.floor(rand()*3));
        this.reverseVeins=rand()<.5;
      }
      this.next();
    }
    next() {
      // A choice applies to exactly one descent, even after a mirrored row.
      this.lane = 1;
      this.phase = 'fall';
      this.elapsed = this.chain = this.beats = 0;
      this.freed = 0;
      this.filled = false;
      this.cells = [];
      this.effects = [];
      this.round++;
      const kinds = (this.course || this.row.terrain)[this.round-1].slice();
      // The central shaft crosses short seams. Long veins run along the walls.
      if (this.course && kinds.includes('vein')) {
        if (this.reverseVeins) kinds.reverse();
      } else if (this.m.shuffle === 'mirror') {
        if (this.rand()<.5) kinds.reverse();
      } else if (this.m.shuffle) {
        for (let i=kinds.length-1; i>0; --i) {
          const j = Math.floor(this.rand()*(i+1));
          [kinds[i],kinds[j]] = [kinds[j],kinds[i]];
        }
      }
      kinds.forEach((kind,i) => {
        const x = lanes[i], color = this.m.colors[(i+this.round)%this.m.colors.length];
        const shapes = this.m.shapes?.[kind];
        if (shapes) {
          // Side lanes point the shape at the middle. The middle lane picks a side.
          const shape = shapes[Math.floor(this.rand()*shapes.length)];
          const side = i === 0 ? 1 : i === 2 ? -1 : this.rand()<.5 ? 1 : -1;
          // 3つ目の印: 'r' 虹(どの色ともつながる)、'k' 黒水晶(灯りを吸う)、数字はとなりの道の色。
          const n = this.m.colors.length;
          for (const [dx,y,tag] of shape.gems) this.cells.push(
            tag === 'r' ? {kind:'gem',color:21,wild:true,x:x+side*dx,y} :
            tag === 'k' ? {kind:'gem',color:19,dark:true,x:x+side*dx,y} :
            {kind:'gem',color:tag ? this.m.colors[((i+this.round+side*tag)%n+n)%n] : color,x:x+side*dx,y});
          if (shape.rock) this.cells.push({kind:shape.cage?'cage':'crack',x:x+side*shape.rock[0],y:shape.rock[1]});
        } else if (kind === 'long' || kind === 'vein' || kind === 'single' || kind === 'pair') {
          const patterns = this.m.veins;
          const pattern = kind === 'long' ? this.m.long : kind === 'single' ? [[0,0]] : kind === 'pair' ? [[0,0],[0,1]] : patterns[Math.floor(this.rand()*patterns.length)];
          for (const [dx,y] of pattern) this.cells.push({kind:'gem',color,x:x+dx,y});
        } else this.cells.push({kind,x,y:0});
      });
      // Colours differ per lane, so waiting for every lane changes no gem wave.
      this.targets = kinds.map((kind,i) => {
        const groups = spread(this.cells,waves(this.cells,lanes[i]));
        const all = groups.flat(), count = f => all.filter(f).length;
        return {kind,groups,rocks:count(c => c.kind === 'crack'),cages:count(c => c.kind === 'cage'),
          wilds:count(c => c.wild),darks:count(c => c.dark),
          color:groups.length && !groups[0][0].wild && !groups[0][0].dark ? groups[0][0].color : null};
      });
    }
    get percent() {
      const value=100*this.lamp/this.max;
      return this.row.goal.lampPercent ? Math.floor(value+1e-9) : Math.ceil(value);
    }
    get target() { return this.targets[this.lane]; }
    // 灯りが線より下の間は、左右の道が暗くて見えない(選ぶ事はできる)。
    get blind() { return !!this.m.dimBelow && this.percent < this.m.dimBelow; }
    get stars() {
      if (!this.clear) return 0;
      return 1 + Number(this.row.goal.type==='chain' ? this.triples>=this.row.reward.triples : this.best >= this.row.reward.chain) +
        Number(100*this.lamp >= this.row.reward.lampPercent*this.max);
    }
    choose(i) {
      if (this.phase === 'fall' && Number.isInteger(i) && i>=0 && i<lanes.length) this.lane = Number(i);
    }
    finish() {
      this.phase = 'done';
      const goal=this.row.goal;
      const met=goal.type==='triples' ? this.triples>=goal.count :
        goal.type==='chain' ? (goal.times ? this.longs>=goal.times && (!goal.lampPercent || this.percent>=goal.lampPercent) : this.best>=goal.count) :
        goal.type==='colors' ? this.sets>=goal.count :
        goal.type==='rainbow' ? this.rainbows>=goal.count :
        goal.type==='dark' ? this.darks>=goal.count :
        goal.type==='large' ? this.large>=goal.count && this.percent>=goal.lampPercent :
        goal.type==='lamp' ? this.percent>=goal.lampPercent :
        goal.type==='crack' ? this.cracks>=goal.count :
        this.saved>=goal.count;
      this.clear = this.lamp>0 && met && this.round===this.row.terrain.length;
    }
    tick(dt) {
      if (this.phase === "done") return;
      this.time += dt;
      this.elapsed += dt;
      const m = this.m;
      if (this.phase === 'rescue') {
        if (this.elapsed >= 1.85) this.after();
        return;
      }
      if (this.phase === 'fall') {
        this.lamp = Math.max(0,this.lamp - Math.min(dt,m.seconds-this.elapsed+dt)*m.drain);
        if (!this.lamp) return this.finish();
        if (this.elapsed < m.seconds) return;
        this.elapsed = 0;
        if (this.target.kind === 'friend') {
          this.saved++;
          this.phase = 'rescue';
          return;
        }
        this.phase = 'break';
        if (this.target.kind==='large') this.large++;
        const delta = this.target.kind === 'oil' ? m.oil : this.target.kind === 'stone' ? -m.rockCost : 0;
        this.lamp = Math.max(0,Math.min(this.max,this.lamp+delta));
      }
      while (this.beats < this.target.groups.length && this.elapsed >= this.beats*m.beat) {
        const group = this.target.groups[this.beats++];
        this.effects.push({group, at:this.elapsed});
        const count = f => group.filter(f).length;
        const rocks = count(c => c.kind === 'crack'), cages = count(c => c.kind === 'cage'), darks = count(c => c.dark);
        this.cracks += rocks;
        this.saved += cages;
        this.freed += cages;
        this.darks += darks;
        this.rainbows += count(c => c.wild);
        this.lamp = Math.max(0,Math.min(this.max,this.lamp+(group.length-rocks-cages-darks)*m.crystal+
          rocks*(m.crackLamp||0)-darks*(m.darkCost||0)));
        this.chain = this.beats;
        if (this.beats === 3) this.triples++;
        const goal = this.row.goal;
        if (goal.type === 'chain' && goal.times && this.beats === goal.count) this.longs++;
        // 3連鎖に届いた時、その色がまだ箱に無ければ入る。3色そろうと1セット。
        if (goal.type === 'colors' && this.beats === 3 && this.target.color !== null && !this.tray.includes(this.target.color)) {
          this.tray.push(this.target.color);
          this.filled = true;
          if (this.tray.length === m.colors.length) {
            this.sets++;
            this.tray = [];
            this.lamp = Math.min(this.max,this.lamp+(m.setLamp||0));
          }
        }
        this.best = Math.max(this.best,this.chain);
      }
      if (this.elapsed >= Math.max(m.settle,this.target.groups.length*m.beat)) {
        // ひび岩の中の仲間に光が届いたら、救出の場面をはさむ。
        if (this.freed && this.phase === 'break' && this.lamp) {
          this.phase = 'rescue';
          this.elapsed = this.freed = 0;
        } else this.after();
      }
    }
    after() {
      if (this.round >= this.row.terrain.length || !this.lamp) this.finish();
      else this.next();
    }
  }
  // クリアと星の控え。保存できない端末ではこの画面の間だけ覚える。読むたびに端末の中身と合わせ、
  // 面ごとに星の多いほうを残す(別のタブや古い版が書いた分を消さない・足し算もしない)。
  function progress(store, key = 'season.v1.hakkutsu.stages') {
    const db = () => typeof store === 'function' ? store() : store;
    const memory = {};
    let locked = false;
    const better = (a,b) => !a || b.stars > a.stars || b.stars === a.stars && b.rev > a.rev ? b : a;
    function clean(s) {
      const out = {};
      if (s && typeof s === 'object') for (const [id,r] of Object.entries(s)) {
        if (Number.isInteger(r?.stars) && r.stars >= 1 && r.stars <= 3)
          out[id] = {rev:Number.isInteger(r.rev) ? r.rev : 1, stars:r.stars};
      }
      return out;
    }
    // {s, ok}: ok=false は端末が読めない時。
    function stored() {
      let raw;
      try { raw = db().getItem(key); } catch { return {s:{}, ok:false}; }
      if (raw == null) return {s:{}, ok:true};
      try {
        const data = JSON.parse(raw);
        if (!Number.isInteger(data?.v) || data.v < 1) throw Error('形がちがう');
        // 先の版が書いた控えは読むだけ。こちらの形で上書きしない。
        locked = data.v > 1;
        return {s:clean(data.s), ok:true};
      } catch {
        // こわれた控えは別の鍵へ1回だけ写してから、新しく書けるようにする。
        try { if (db().getItem(key+'.bad') == null) db().setItem(key+'.bad',raw); } catch {}
        return {s:{}, ok:true};
      }
    }
    function merged(s) {
      const out = {...s};
      for (const [id,r] of Object.entries(memory)) out[id] = better(out[id],r);
      return out;
    }
    const all = () => merged(stored().s);
    function save(id, rev, stars) {
      if (!Number.isInteger(stars) || stars < 1 || stars > 3) return 'ignored';
      memory[id] = better(memory[id],{rev:Number.isInteger(rev) ? rev : 1, stars});
      const now = stored();
      if (!now.ok || locked) return 'session';
      try { db().setItem(key,JSON.stringify({v:1, s:merged(now.s)})); return 'saved'; }
      catch { return 'session'; }
    }
    return {all, save};
  }
  const api = {active, waves, spread, Run, lanes, seasonStage, progress};
  if (typeof module !== 'undefined') module.exports = api;
  else root.Excavation = api;
})(globalThis);
