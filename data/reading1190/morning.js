(() => {
  const box=document.getElementById('greeting');
  const base=new URL('.',document.currentScript.src);
  const lang=document.documentElement.lang.toLowerCase();
  const col=lang==='en'?2:lang.startsWith('zh')?3:1;
  fetch(new URL('greetings.json',base)).then(r=>r.json()).then(rows=>{
    const link=document.createElement('a');
    function refresh(){
      const date=new Date(Date.now()+9*3600000).toISOString().slice(5,10);
      const row=rows[date];
      if(!row)return;
      link.textContent=row[col];
      link.href=String(row[0]).padStart(3,'0')+'/';
      box.replaceChildren(link);
    }
    refresh();
    setInterval(refresh,60000);
    document.addEventListener('visibilitychange',refresh);
  }).catch(()=>{box.hidden=true;});
})();
