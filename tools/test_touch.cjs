// 指の操作のテスト(ChatGPT作の検査20項目+総合担当の2項目)。 node tools/test_touch.cjs
'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync(require('path').join(__dirname,'../game/ui.js'),'utf8');
const start=src.indexOf("const st = $('stage');"),end=src.indexOf('const KEYS = ');
assert(start>=0&&end>start);
const original=src.slice(start,end);
function harness(code,mode,width=350){
 const listeners={},clk={now:0}; let underDir='right';
 const rect={left:0,top:0,width,height:700};
 const elem=name=>({hidden:false,style:{},classList:{toggle(){}},firstElementChild:{style:{}},getBoundingClientRect(){return rect},clientWidth:width,setPointerCapture(){},addEventListener(k,f){listeners[name+'/'+k]=f;}});
 const st=elem('stage'),pad=elem('pad'),stick=elem('stick'),cv=elem('cv');
 const s={g:{aim:3,p:{x:3,y:0},gauge:0,esc:null},state:'play',held:null,once:null,onceT:0,mv:0,skillCount:0,Draw:{S:50,cam:0},Snd:{init(){}},document:{querySelectorAll:()=>[],elementFromPoint:()=>underDir?{closest:()=>({dataset:{d:underDir}})}:null},performance:{now:()=>clk.now},easy:()=>mode==='easy',skill(){s.g.gauge=0;s.skillCount++},$:id=>({stage:st,pad,stick,cv}[id]),addEventListener:(k,f)=>{listeners['window/'+k]=f}};
 vm.runInNewContext(code,s);
 const event=(x,y,id,pri)=>({pointerId:id,isPrimary:pri??id===1,clientX:x,clientY:y,target:{closest:()=>null},preventDefault(){},stopPropagation(){}});
 function fire(target,type,x,y,id=1,ms=30,pri){clk.now+=ms;listeners[target+'/'+type]?.(event(x,y,id,pri));}
 return {s,fire,dir:x=>underDir=x};
}
function run(code){
 const out=[];
 function ck(name, mode, fn, width){try{const h=harness(code,mode,width);out.push({name,ok:!!fn(h)});}catch(e){out.push({name,ok:false,error:String(e)})}}
 const down=(h,x,y,id)=>h.fire('stage','pointerdown',x,y,id);
 const move=(h,x,y,id,ms)=>h.fire('window','pointermove',x,y,id,ms);
 const up=(h,x,y,id)=>h.fire('window','pointerup',x,y,id);
 const cancel=(h,x,y,id)=>h.fire('window','pointercancel',x,y,id);
 ck('tap left','easy',h=>{down(h,10,500);return h.s.g.aim===0});
 ck('slide right','easy',h=>{down(h,10,500);move(h,340,500);return h.s.g.aim===6});
 ck('small viewport left edge clamp','easy',h=>{down(h,-20,500);return h.s.g.aim===0},320);
 ck('small viewport right edge clamp','easy',h=>{down(h,310,500);move(h,380,500);return h.s.g.aim===6},320);
 ck('up flick uses skill','easy',h=>{h.s.g.gauge=100;down(h,175,500);move(h,175,400);return h.s.skillCount===1});
 ck('side swipe must not use skill','easy',h=>{h.s.g.gauge=100;down(h,175,500);move(h,290,480);return h.s.skillCount===0&&h.s.g.aim===5});
 ck('down swipe must not use skill','easy',h=>{h.s.g.gauge=100;down(h,175,500);move(h,175,610);return h.s.skillCount===0});
 ck('up flick without full gauge','easy',h=>{h.s.g.gauge=99;down(h,175,500);move(h,175,390);return h.s.skillCount===0});
 ck('second finger does not steal first','easy',h=>{down(h,10,500,1);down(h,340,500,2);move(h,175,500,1);return h.s.g.aim===3});
 ck('wrong finger cancel ignored','easy',h=>{down(h,10,500,1);cancel(h,340,500,2);move(h,175,500,1);return h.s.g.aim===3});
 ck('stage capture loss stops old drag','easy',h=>{down(h,10,500,1);h.fire('stage','lostpointercapture',10,500,1);move(h,340,500,1);return h.s.g.aim===0});
 ck('easy cancellation allows fresh finger','easy',h=>{down(h,10,500,1);cancel(h,10,500,1);down(h,340,500,2);return h.s.g.aim===6});
 ck('cancel tap queues no move','pad',h=>{down(h,300,300);cancel(h,300,300);return h.s.once==null});
 ck('cancel drag clears queued direction','pad',h=>{down(h,175,350);move(h,300,350);cancel(h,300,350);return h.s.once==null&&h.s.held==null});
 ck('pad button releases held on normal up','pad',h=>{h.fire('pad','pointerdown',10,500);h.fire('pad','pointerup',10,500);return h.s.held===null&&h.s.once==='right'});
 ck('pad button cancel clears queued direction','pad',h=>{h.fire('pad','pointerdown',10,500);h.fire('pad','pointercancel',10,500);return h.s.held===null&&h.s.once===null});
 ck('pad capture loss clears queued direction','pad',h=>{h.fire('pad','pointerdown',10,500);h.fire('pad','lostpointercapture',10,500);return h.s.held===null&&h.s.once===null});
 ck('second pad finger cannot steal','pad',h=>{h.dir('left');h.fire('pad','pointerdown',10,500,1);h.dir('right');h.fire('pad','pointerdown',340,500,2);return h.s.held==='left'});
 ck('stage touch does not interrupt active pad','pad',h=>{h.fire('pad','pointerdown',10,500,1);down(h,175,350,2);move(h,10,350,2);return h.s.held==='right'});
 ck('pad touch does not interrupt stage drag','pad',h=>{down(h,175,350,1);move(h,10,350,1);h.fire('pad','pointerdown',300,500,2);return h.s.held==='left'});
 // 離した合図が届かなかったあとも、次の1本目の指で操作できる(総合担当が追加)
 ck('lost release: next primary finger works (stage)','easy',h=>{down(h,10,500,1);h.fire('stage','pointerdown',340,500,7,30,true);return h.s.g.aim===6});
 ck('lost release: next primary finger works (pad)','pad',h=>{h.dir('left');h.fire('pad','pointerdown',10,500,1);h.dir('right');h.fire('pad','pointerdown',340,500,7,30,true);return h.s.held==='right'});
 return out;
}
const res=run(original);
for(const r of res)console.log(r.ok?'OK ':'NG ',r.name,r.error||'');
const ng=res.filter(r=>!r.ok).length;console.log(ng?ng+'件が不合格':'すべて合格('+res.length+'件)');process.exit(ng?1:0);
