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

  // A wave of light also splits any cracked rock beside it, one beat later.
  function spread(cells, groups) {
    const rocks = cells.filter(c => c.kind === 'crack');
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
          for (const [dx,y] of shape.gems) this.cells.push({kind:'gem',color,x:x+side*dx,y});
          this.cells.push({kind:'crack',x:x+side*shape.rock[0],y:shape.rock[1]});
        } else if (kind === 'long' || kind === 'vein' || kind === 'single' || kind === 'pair') {
          const patterns = this.m.veins;
          const pattern = kind === 'long' ? this.m.long : kind === 'single' ? [[0,0]] : kind === 'pair' ? [[0,0],[0,1]] : patterns[Math.floor(this.rand()*patterns.length)];
          for (const [dx,y] of pattern) this.cells.push({kind:'gem',color,x:x+dx,y});
        } else this.cells.push({kind,x,y:0});
      });
      // Colours differ per lane, so waiting for every lane changes no gem wave.
      this.targets = kinds.map((kind,i) => {
        const groups = spread(this.cells,waves(this.cells,lanes[i]));
        return {kind,groups,rocks:groups.flat().filter(c => c.kind === 'crack').length};
      });
    }
    get percent() {
      const value=100*this.lamp/this.max;
      return this.row.goal.lampPercent ? Math.floor(value+1e-9) : Math.ceil(value);
    }
    get target() { return this.targets[this.lane]; }
    get stars() { return stars(this); }
    choose(i) {
      if (this.phase === 'fall' && Number.isInteger(i) && i>=0 && i<lanes.length) this.lane = Number(i);
    }
    finish() {
      this.phase = 'done';
      const goal=this.row.goal;
      const met=goal.type==='triples' ? this.triples>=goal.count :
        goal.type==='chain' ? this.best>=goal.count :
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
        const rocks = group.filter(c => c.kind === 'crack').length;
        this.cracks += rocks;
        this.lamp = Math.min(this.max,this.lamp+(group.length-rocks)*m.crystal+rocks*(m.crackLamp||0));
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
  // 地下300mの空洞を短い面のゴールにする。盤、移動、破壊、技は369m版のまま。
  const rescueDepth = 300;
  function rescueGame(Core, friend) {
    return class Rescue extends Core.Game {
      gen(to) {
        const before = this.rows.length;
        if (before >= to) return;
        this.nextN = Infinity;
        super.gen(to);
        for (let r=before; r<this.rows.length; ++r) {
          const row=this.rows[r];
          if (r===rescueDepth+1) {
            for (let c=0;c<row.length;c++) row[c]={t:'K'};
          } else if (r===rescueDepth) {
            for (let c=0;c<row.length;c++) row[c]={t:0};
            if (friend != null) {
              row[1+Math.floor(this.rand()*5)]={t:'N',n:friend,hp:1};
              this.used.add(friend);
            }
          } else if (Core.SPECIAL[r]) {
            const c=row.findIndex(q=>q.t==='N');
            if (c>=0) row[c]={t:0};
          }
        }
      }
      steer() {
        // 直進先に偶然原石があっても、放置では救出しない。灯りは通常通り減る。
        if (this.p.r >= rescueDepth-1 && !this.aimed) return null;
        return super.steer();
      }
      breakCell(r,c) {
        super.breakCell(r,c);
        if (this.got.length) { this.clear=true; this.depth=rescueDepth; }
      }
    };
  }

  // Only the seven-column adapter offers these rows. No legacy lanes or terrain.
  const deepStages = [
    [6,'灯りの水路','oil',18,'油を18個取る','油','油の列をねらおう。',1],
    [7,'こだまの洞窟','triples',9,'3連鎖以上を9回','3連鎖','1本の連鎖で数えるのは1回だけ。',2],
    [8,'結晶の広間','clusters',29,'5粒以上の塊を29組','5粒以上','同じ色が上下左右につながった所を掘ろう。',3],
    [9,'技の鉱脈','skills',7,'必殺技を7回使う','必殺技','技のボタンが光ったら押そう。',4],
    [10,'六つの光の地底湖','bands',5,'6区間のうち5区間で20連鎖','達成区間','50mごとに20連鎖以上を1回。続いた連鎖も有効。',5],
    [11,"両端の原石","rim",78,"両端で結晶を78個","両端","一番左と一番右の列の結晶。塊で集めても有効。",1],
    [12,"中央の晶洞","heart",5,"中央で塊を5組","中央の塊","中央の列から、5粒以上の塊を掘り始めよう。",2],
    [13,"三色の坑道","palette",18,"3色を18組そろえる","3色組","違う色を3色集めると1組。次の組は新しく数えるよ。",3],
    [14,"灯りの救援","dim",2,"灯り8割以下で技を2回","暗い時の技","灯りが80%以下になってから技を使おう。",4],
    [15,"油の合図","oilstreak",11,"10連鎖中に油を11個","連鎖中の油","連鎖が10以上の間に油を取ろう。",5],
    [16,"大粒の谷","wide",16,"8粒以上の塊を16組","8粒の塊","つながった大きな結晶の塊をねらおう。",2],
    [17,"岩の回廊","stone",38,"硬い岩を38個割る","硬い岩","硬い岩を掘ろう。爆発で割っても有効。",4],
    [18,"深層のひかり","deepchain",3,"150m以深で15連鎖を3回","深層15連鎖","地下150mから先で連鎖が15に届くたびに1回。",5],
    [19,"技の道しるべ","skillzones",6,"6区間で技を使う","技の区間","50mごとに1回ずつ。使い終わったら次の区間へ。",3],
    [20,"七列の地底湖","seven",5,"5区間で全7列の結晶","全列の区間","50mごとに全7列から結晶を集めよう。塊でも有効。",6]
  ].map(([id,name,type,count,text,label,hint,layer])=>({
    id,name,status:'playable',background:'img/lay'+layer+'.webp',
    mechanics:{friend:id},goal:{type,count,text,label,hint},
    reward:{chain:12,lampPercent:60}
  }));

  const moreStages = [
    [21,"行き来の鉱脈","ferry",13,"左右の端を交互に13回","端の交代","左右どちらかの端で結晶を取ったら、反対の端をねらおう。",1,["The Crossing","Switch edges 13 times","Collect a gem on one edge, then one on the other. Middle columns do not reset the count.","Switches"]],
    [22,"油の目印","oilrock",15,"油のあと硬い岩を15回","油と岩","油を取ったら硬い岩を1つ掘ろう。次はまた油から。",2,["Lantern Quarry","Break rock after oil 15 times","Pick up oil, then break one hard rock. Get more oil for the next pair.","Pairs"]],
    [23,"小川の合流点","twin",5,"左右で塊を5組","左右の組","中央を除く左右で5粒以上の塊を1つずつ掘ると1組。",3,["Two Streams","Pair 5 left and right groups","Start a group of at least 5 gems on each side. The middle column does not count.","Pairs"]],
    [24,"地底の七色橋","rainbow",4,"4色集める区間を4つ","4色の区間","50mごとに違う色の結晶を4色集めよう。",4,["Rainbow Bridge","Find 4 colors in 4 sections","Gather four different gem colors within each 50 m section.","Sections"]],
    [25,"灯りのリレー","refill",7,"油を取って技を7回","油から技","油を取ったら技を1回。次の技の前に、また油を取ろう。",5,["Lamp Relay","Use a skill after oil 7 times","Get oil before each skill. Oil cannot be saved for extra uses.","Skills"]],
    [26,"中央の鼓動","midchain",40,"10連鎖から中央で40粒","中央の粒","10連鎖以上の間に中央の列の結晶を集めよう。",6,["Center Beat","Collect 40 center gems at chain 10+","Gems in the center column count from the tenth gem in a chain.","Center gems"]],
    [27,"深層の水路","deepoil",9,"地下150mから油を9個","深層の油","地下150m以深で油をねらおう。手前の油も灯りは回復するよ。",1,["Deep Springs","Collect 9 oil drops from 150 m","Oil before 150 m still restores light. Only oil from 150 m onward counts.","Deep oil"]],
    [28,"岩の門","rockzone",5,"岩と油の区間を5つ","岩と油","同じ50m区間で硬い岩を3個掘り、油も1つ取ろう。順番は自由。",2,["Stone Gates","Clear 5 rock and oil sections","Break 3 hard rocks and collect oil in the same 50 m section, in either order.","Sections"]],
    [29,"きらめく階段","stepchain",30,"10粒ごとに1段、計30段","階段","連鎖が10、20、30…に届くたびに1段。途切れても段は残るよ。",4,["Crystal Steps","Climb 30 steps in runs of 10 gems","Every chain of 10, 20, 30 and so on adds a step. You keep the steps when a chain ends.","Steps"]],
    [30,"六つの灯台","lighthouse",5,"全7列と技の区間を5つ","灯台","50mごとに全7列の結晶と技1回で点灯。どちらが先でもいいよ。",6,["Six Beacons","Light 5 beacons","In each 50 m section, collect gems in all 7 columns and use a skill. Either order works.","Beacons"]]
  ].map(([id,name,type,count,text,label,hint,layer,en])=>({
    id,name,status:"playable",background:"img/lay"+layer+".webp",en,
    mechanics:{friend:id},goal:{type,count,text,label,hint,more:true},reward:{chain:12,lampPercent:60}
  }));

  // 進捗はその局の実際の発掘イベントで更新。50m境界では未達の分だけ捨てる。
  function moreProgress(g,type,en=false) {
    const text=(ja,english)=>en?english:ja;
    const m=g.pair||0;
    if(type==='ferry')return m===0?text('端へ','Edge'):m===1?text('次は右','Right'):text('次は左','Left');
    if(type==='oilrock')return m?text('岩へ','Rock'):text('油へ','Oil');
    if(type==='refill')return m?text('技へ','Skill'):text('油へ','Oil');
    if(type==='twin')return m===0?text('両側','Both'):m===1?text('右の塊','Right'):text('左の塊','Left');
    if(type==='midchain'||type==='stepchain')return text('連鎖 ','Chain ')+g.combo;
    if(type==='deepoil')return g.depth<150?text('あと','In ')+(150-g.depth)+'m':text('油へ','Oil');
    const zone=Math.min(5,Math.floor(g.depth/50)), z=g.section===zone;
    if(g.bands&(1<<zone))return text('達成済み','Done');
    if(type==='rainbow')return text('色 ','Colors ')+(z?g.shades.size:0)+'/4';
    if(type==='rockzone')return !z||!g.hasOil?text('油へ','Oil'):text('岩 ','Rocks ')+Math.min(3,g.rocksHere)+'/3';
    if(type==='lighthouse')return !z||!g.hasSkill?text('技へ','Skill'):text('残り列 ','Need ')+
      Array.from('1234567').filter((_,i)=>!(g.columns&(1<<i))).join('');
    return '';
  }
  function updateMore(g,type,k,e) {
    if(type==='ferry' && k==='gem' && (e.c===0||e.c===6)){
      const end=e.c===0?1:2;
      if(g.pair && end!==g.pair)g.tally++;
      g.pair=end;
    } else if(type==='oilrock'||type==='refill'){
      if(k==='oil')g.pair=1;
      if(g.pair && (type==='oilrock'?k==='dig'&&e.t==='S':k==='skill')){g.tally++;g.pair=0}
    } else if(type==='twin'&&k==='cluster'&&e.n>=5&&e.c!==3){
      g.pair|=e.c<3?1:2;
      if(g.pair===3){g.tally++;g.pair=0}
    } else if(type==='midchain'&&k==='gem'&&e.c===3&&e.combo>=10)g.tally++;
    else if(type==='deepoil'&&k==='oil'&&g.depth>=150)g.tally++;
    else if(type==='stepchain'&&k==='gem'&&e.combo>0&&e.combo%10===0)g.tally++;
    else if((type==='rainbow'||type==='rockzone'||type==='lighthouse')&&g.depth<rescueDepth){
      const zone=Math.floor(g.depth/50);
      if(g.section!==zone){
        g.section=zone;g.shades.clear();g.rocksHere=0;g.columns=0;g.hasSkill=g.hasOil=false;
      }
      if(g.bands&(1<<zone))return;
      if(type==='rainbow'){
        if(k==='gem')g.shades.add(e.col);
        if(g.shades.size>=4)g.countZone();
      }else if(type==='rockzone'){
        if(k==='oil')g.hasOil=true;
        if(k==='dig'&&e.t==='S')g.rocksHere++;
        if(g.hasOil&&g.rocksHere>=3)g.countZone();
      }else{
        if(k==='skill')g.hasSkill=true;
        if(k==='gem')g.columns|=1<<e.c;
        if(g.columns===127&&g.hasSkill)g.countZone();
      }
    }
  }

  function stars(g) {
    if (!g.clear) return 0;
    return 1 + Number(g.row.goal.type==='chain' ? g.triples>=g.row.reward.triples : g.best>=g.row.reward.chain) +
      Number(100*g.lamp >= g.row.reward.lampPercent*g.max);
  }
  function digResult(row,run) {
    const result={row,phase:'done',clear:run.clear,best:run.best,lamp:run.lamp,
      max:run.lampMax,saved:run.got.length,depth:run.depth,tally:run.tally||0,
      triples:run.triples||0,cracks:run.cracks||0,large:run.large||0};
    result.stars=stars(result);
    return result;
  }

  // 2〜30面。落下・連鎖・油・宝箱は Core.Game に任せ、到達時にだけ目標を判定。
  function digGame(Core, goal) {
    return class Dig extends rescueGame(Core, null) {
      triples = 0;
      cracks = 0;
      large = 0;
      tally = 0;
      bands = 0;
      shades = new Set();
      columns = 0;
      section = -1;
      countZone() {
        if (this.depth>=rescueDepth) return;
        const bit=1<<Math.floor(this.depth/50);
        if (!(this.bands&bit)) { this.bands|=bit; this.tally++; }
      }
      emit(k,e) {
        super.emit(k,e);
        // Use actual effects, not taps. A failed skill or a spent oil cell gives no credit.
        if (this.over) return;
        if(goal.more)return updateMore(this,goal.type,k,e);
        switch (goal.type) {
          case 'oil': if (k==='oil') this.tally++; break;
          case 'triples': if (k==='gem' && e.combo===3) this.tally++; break;
          case 'clusters': if (k==='cluster' && e.n>=5) this.tally++; break;
          case 'skills': if (k==='skill') this.tally++; break;
          case 'rim': if(k==='gem'&&(e.c===0||e.c===6))this.tally++; break;
          case 'heart': if(k==='cluster'&&e.c===3&&e.n>=5)this.tally++; break;
          case 'palette':
            if(k==='gem'){
              this.shades.add(e.col);
              if(this.shades.size===3){this.tally++;this.shades.clear()}
            }
            break;
          case 'dim': if(k==='skill'&&this.lamp*5<=this.lampMax*4)this.tally++; break;
          case 'oilstreak': if(k==='oil'&&this.combo>=10)this.tally++; break;
          case 'wide': if(k==='cluster'&&e.n>=8)this.tally++; break;
          case 'stone': if(k==='dig'&&e.t==='S')this.tally++; break;
          case 'deepchain': if(k==='gem'&&this.depth>=150&&e.combo===15)this.tally++; break;
          case 'skillzones': if(k==='skill')this.countZone(); break;
          case 'seven':
            if(k==='gem'&&this.depth<rescueDepth){
              const zone=Math.floor(this.depth/50);
              if(this.section!==zone){this.section=zone;this.columns=0}
              this.columns|=1<<e.c;
              if(this.columns===127)this.countZone();
            }
            break;
          case 'bands':
            if (k==='gem' && e.combo>=20 && this.depth<rescueDepth) {
              const bit=1<<Math.floor(this.depth/50);
              if (!(this.bands&bit)) { this.bands|=bit; this.tally++; }
            }
            break;
        }
      }
      gen(to) {
        if (goal.type !== 'large') return super.gen(to);
        // 369m版が作った3×3の位置を最初の行で覚える。9粒すべてで1個。
        // Coreのコンストラクタからも呼ばれるので、ここで初期化する。
        this.blocks ??= new Map();
        while (this.rows.length < to) {
          const r = this.rows.length;
          super.gen(r + 1);
          if (this.big?.n === 2) {
            const block = {left:9, c:this.big.c, col:this.big.col};
            for (let i=0;i<3;i++) this.blocks.set(r+i,block);
          }
          const block = this.blocks.get(r);
          if (!block) continue;
          // 油が重なる行だけ油を隣へ移し、結晶も油も欠けさせない。
          const row = this.rows[r], x = row.findIndex(q=>q.t==='O');
          if (x>=block.c && x<block.c+3) {
            row[block.c ? block.c-1 : 3] = row[x];
            row[x] = {t:'G',c:block.col,hp:1,v:(r+x-block.c)&3};
          }
        }
      }
      gem(r,c,col) {
        super.gem(r,c,col);
        if (this.combo===3) this.triples++;
        if (this.combo%3===0 && goal.type==='crack') {
          // 4面だけ、3連鎖ごとの光が上下左右の硬い岩に届く。直掘りや爆発は数えない。
          for (const [y,x] of [[r-1,c],[r+1,c],[r,c-1],[r,c+1]]) {
            if (this.rows[y]?.[x]?.t!=='S') continue;
            this.breakCell(y,x);
            this.cracks++;
            this.emit('crack',{r:y,c:x,t:'S'});
          }
        }
        const block=this.blocks?.get(r);
        if (block && c>=block.c && c<block.c+3 && --block.left===0) this.large++;
      }
      update(dt,dir) {
        super.update(dt,dir);
        if (this.over || this.depth<rescueDepth) return;
        const lit=100*this.lamp >= (goal.lampPercent || 0)*this.lampMax;
        this.clear=goal.type==='chain' ? this.best>=goal.count :
          goal.type==='lamp' ? lit :
          goal.type==='crack' ? this.cracks>=goal.count :
          goal.type==='large' ? this.large>=goal.count && lit :
          this.tally>=goal.count;
        this.over=true;
        this.emit('over',{clear:this.clear});
      }
    };
  }
  const api = {moreStages,moreProgress,deepStages, digResult, digGame, rescueGame, rescueDepth, active, waves, spread, Run, lanes, seasonStage};
  if (typeof module !== 'undefined') module.exports = api;
  else root.Excavation = api;
})(globalThis);
