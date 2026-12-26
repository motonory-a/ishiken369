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
          if (seen.has(c) || c.kind !== 'gem' || c.color !== from.color) continue;
          if (Math.abs(from.x-c.x) + Math.abs(from.y-c.y) !== 1) continue;
          seen.add(c);
          next.push(c);
        }
      }
      if (!next.length) return groups;
      groups.push(next);
    }
  }

  function seasonStage(base,event) {
    const {name,start,end,background}=event;
    const row={...base,id:'season-'+event.id,name,start,end,background,event};
    const course=event.rule.course;
    if (!course) return row;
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
      this.lamp = this.max;
      this.triples = this.large = 0;
      this.best = this.saved = this.time = this.round = 0;
      if (row.event?.rule.course) {
        this.course=row.terrain.slice();
        const swap=(a,b)=>{[this.course[a],this.course[b]]=[this.course[b],this.course[a]]};
        swap(1,Math.floor(rand()*3));
        swap(5,3+Math.floor(rand()*3));
        this.reverseVeins=rand()<.5;
      }
      this.next();
    }
    next() {
      // A choice applies to exactly one descent, even after a mirrored row.
      this.lane = 1;
      this.phase = 'fall';
      this.elapsed = this.chain = this.beats = 0;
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
      this.targets = kinds.map((kind,i) => {
        const x = lanes[i], color = this.m.colors[(i+this.round)%this.m.colors.length];
        if (kind === 'long' || kind === 'vein' || kind === 'single' || kind === 'pair') {
          const patterns = this.m.veins;
          const pattern = kind === 'long' ? this.m.long : kind === 'single' ? [[0,0]] : kind === 'pair' ? [[0,0],[0,1]] : patterns[Math.floor(this.rand()*patterns.length)];
          for (const [dx,y] of pattern) this.cells.push({kind:'gem',color,x:x+dx,y});
        } else this.cells.push({kind,x,y:0});
        return {kind,groups:waves(this.cells,x)};
      });
    }
    get percent() {
      const value=100*this.lamp/this.max;
      return this.row.goal.type==='large' ? Math.floor(value+1e-9) : Math.ceil(value);
    }
    get target() { return this.targets[this.lane]; }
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
      const met=goal.type==='chain' ? this.best>=goal.count :
        goal.type==='large' ? this.large>=goal.count && this.percent>=goal.lampPercent :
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
        this.lamp = Math.min(this.max,this.lamp+group.length*m.crystal);
        this.chain = this.beats;
        if (this.beats === 3) this.triples++;
        this.best = Math.max(this.best,this.chain);
      }
      if (this.elapsed >= Math.max(m.settle,this.target.groups.length*m.beat)) this.after();
    }
    after() {
      if (this.round >= this.row.terrain.length || !this.lamp) this.finish();
      else this.next();
    }
  }
  const api = {active, waves, Run, lanes, seasonStage};
  if (typeof module !== 'undefined') module.exports = api;
  else root.Excavation = api;
})(globalThis);
