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
      const item=row.item, start=rule.start??row.start;
      if (!key(row.id) || ids.has(row.id) || typeof row.name!=='string' || !row.name.trim() ||
          !validDay(start) || start>row.end || !validDay(row.start) || !validDay(row.end) || row.end<row.start ||
          !/^img\/[a-zA-Z0-9_-]+\.webp$/.test(row.background) ||
          (row.gemArt!=null && !/^img\/[a-zA-Z0-9_-]+\.webp$/.test(row.gemArt)) ||
          (rule.course!=null && !['easy','normal','beans'].includes(rule.course)) ||
          !key(item?.id) || items.has(item.id) || typeof item.name!=='string' || !item.name.trim() ||
          !Number.isInteger(item.sprite) || item.sprite<8 || item.sprite>21 || item.free!==true ||
          Object.keys(item).some(k=>!['id','name','sprite','free'].includes(k)) ||
          !metrics[game].includes(rule.metric) || !Number.isSafeInteger(rule.min) || rule.min<1 ||
          (game==='hakkutsu' && !Number.isSafeInteger(rule.base))) throw Error('季節表の内容を確認してください');
      ids.add(row.id);
      items.add(item.id);
      events.push({...row,start,rule});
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
    const memory=new Map(), pending=new Set();
    // Browsers may deny even the initial window.localStorage getter.
    const storage=()=>typeof store==='function' ? store() : store;
    function read(db,k) {
      const raw=db.getItem(k);
      if (raw==null) return false;
      const item=JSON.parse(raw);
      if (!key(item?.id) || k!==prefix+item.id || item.free!==true || typeof item.name!=='string' ||
          !Number.isInteger(item.sprite) || item.sprite<8 || item.sprite>21) throw Error('Invalid item');
      memory.set(item.id,item);
      pending.delete(item.id);
      return true;
    }
    function persist(id) {
      const db=storage(), k=prefix+id;
      // Another tab or a previously inaccessible store may already own it.
      if (read(db,k)) return 'owned';
      db.setItem(k,JSON.stringify(memory.get(id)));
      pending.delete(id);
      return 'earned';
    }
    function list() {
      for (const id of pending) {
        try { persist(id); } catch {} // Keep the first snapshot until storage returns.
      }
      try {
        const db=storage();
        for (let i=0;i<db.length;i++) {
          const k=db.key(i);
          if (!k?.startsWith(prefix)) continue;
          try { read(db,k); } catch {}
        }
      } catch {}
      return [...memory.values()];
    }
    function award(event,result,ms) {
      const {rule,item}=event;
      if (!within(event,ms)) return 'closed';
      const count=result?.[rule.metric];
      if (item.free!==true || !Number.isSafeInteger(count) || count<rule.min) return 'short';
      const known=memory.has(item.id);
      if (!known) memory.set(item.id,{...item,temporaryArt:event.temporaryArt,earned:day(ms)});
      try {
        const state=persist(item.id);
        return known ? 'owned' : state;
      } catch {
        pending.add(item.id);
        return 'session';
      }
    }
    return {list,award};
  }
  const api={day,load,within,describe,clock,collection};
  if (typeof module!=='undefined') module.exports=api;
  else root.Season=api;
})(globalThis);
