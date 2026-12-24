// No game globals. Both adapters pass the result of a single seasonal run.
(function (root) {
  'use strict';
  const day = ms => new Date(ms + 9*3600000).toISOString().slice(0,10);
  const validDay = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) && day(Date.parse(s)) === s;
  const key = s => typeof s === 'string' && /^[a-z0-9-]+$/.test(s);
  const metrics = {hakkutsu:['saved','best','triples'],kororin:['best','merges','score']};
  const within = (event,ms) => day(ms)>=event.start && day(ms)<=event.end;
  function load(table,game) {
    if (!Array.isArray(table) || !Object.hasOwn(metrics,game)) throw Error('季節表の形式を確認してください');
    const ids=new Set(), items=new Set();
    const events=[];
    for (const row of table) {
      const rule=row?.games?.[game];
      if (!rule) continue;
      const item=row.item;
      if (!key(row.id) || ids.has(row.id) || typeof row.name!=='string' || !row.name.trim() ||
          !validDay(row.start) || !validDay(row.end) || row.end<row.start ||
          !/^img\/[a-zA-Z0-9_-]+\.webp$/.test(row.background) ||
          !key(item?.id) || items.has(item.id) || typeof item.name!=='string' || !item.name.trim() ||
          !Number.isInteger(item.sprite) || item.sprite<8 || item.sprite>21 || item.free!==true ||
          Object.keys(item).some(k=>!['id','name','sprite','free'].includes(k)) ||
          !metrics[game].includes(rule.metric) || !Number.isSafeInteger(rule.min) || rule.min<1 ||
          (game==='hakkutsu' && !Number.isSafeInteger(rule.base))) throw Error('季節表の内容を確認してください');
      ids.add(row.id);
      items.add(item.id);
      events.push({...row,rule});
    }
    return events;
  }
  function describe({rule:{metric,min}}) {
    return {saved:'仲間を'+min+'人助ける',best:min+'連鎖以上',triples:'3連鎖以上を'+min+'回',merges:min+'回以上合体',score:min+'点以上'}[metric];
  }

  // Use a fresh same-origin HTTP Date when available. Keep elapsed time independent
  // of device clock edits. Offline after a restart, only a wall clock estimate exists.
  function clock(store, wall=Date.now, mono=()=>performance.now()) {
    const slot='season.v1.clock';
    let anchor=wall(), origin=mono(), source='device';
    try {
      const ref=JSON.parse(store.getItem(slot));
      if (Number.isFinite(ref?.server) && Number.isFinite(ref?.wall)) {
        anchor=ref.server+Math.max(0,wall()-ref.wall);
        source='estimate';
      }
    } catch {}
    function sync(date,age) {
      const ms=Date.parse(date);
      const seconds=String(age??0).trim();
      if (!Number.isFinite(ms) || !/^\d+$/.test(seconds) || Number(seconds)>600) return false;
      // A cached response's Date is the origin time. Age is measured in seconds.
      anchor=ms+Number(seconds)*1000;
      origin=mono();
      source='server';
      try { store.setItem(slot,JSON.stringify({server:anchor,wall:wall()})); } catch {}
      return true;
    }
    return {now:()=>anchor+Math.max(0,mono()-origin),sync,get source(){return source}};
  }

  // One key per earned item. A catalog edit or a new season cannot erase old names or art.
  function collection(game,store) {
    const prefix='season.v1.'+game+'.item.';
    const memory=new Map();
    function list() {
      try {
        for (let i=0;i<store.length;i++) {
          const k=store.key(i);
          if (!k?.startsWith(prefix)) continue;
          try {
            const item=JSON.parse(store.getItem(k));
            if (key(item?.id) && k===prefix+item.id && item.free===true && typeof item.name==='string' &&
                Number.isInteger(item.sprite) && item.sprite>=8 && item.sprite<=21) memory.set(item.id,item);
          } catch {}
        }
      } catch {}
      return [...memory.values()];
    }
    function award(event,result,ms) {
      const {rule,item}=event;
      if (!within(event,ms)) return 'closed';
      const count=result?.[rule.metric];
      if (item.free!==true || !Number.isSafeInteger(count) || count<rule.min) return 'short';
      const k=prefix+item.id;
      const snapshot={...item,temporaryArt:event.temporaryArt,earned:day(ms)};
      try {
        if (list().some(i=>i.id===item.id) && store.getItem(k)) return 'owned';
        store.setItem(k,JSON.stringify(snapshot));
        memory.set(item.id,snapshot);
        return 'earned';
      } catch {
        memory.set(item.id,snapshot);
        return 'session';
      }
    }
    return {list,award};
  }
  const api={day,load,within,describe,clock,collection};
  if (typeof module!=='undefined') module.exports=api;
  else root.Season=api;
})(globalThis);
