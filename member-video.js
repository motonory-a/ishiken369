(() => {
  'use strict';
  const labels={b:'誕生日',g:'見つめる'};
  window.mountMemberVideos=(app,member,base='./')=>{
    const types=window.MEMBER_VIDEOS?.[member.n];
    const hero=app.querySelector('.hero2');
    if (!hero || !['b','g','bg'].includes(types)) return;
    // Reuse the portrait already on the profile. No poster or media request on mount.
    const section=document.createElement('div');
    section.className='member-movie';
    const trigger=document.createElement('button');
    const first=types.includes('g')?'g':'b';
    trigger.type='button';
    trigger.className='btn';
    trigger.dataset.movie=first;
    trigger.textContent='▶ '+labels[first]+'を再生';
    trigger.setAttribute('aria-label',member.name+'の'+labels[first]+'を再生（音なし・1本1MB以内）');
    const note=document.createElement('p');
    note.setAttribute('role','status');
    const slow=()=>{
      const link=navigator.connection;
      return !!(link?.saveData||['slow-2g','2g'].includes(link?.effectiveType));
    };
    if(slow())note.textContent='通信を節約しています。写真のまま見られます。';
    section.append(trigger,note);
    const portrait=hero.querySelector('.face-top')||hero.querySelector('.hero2-pics');
    if(portrait)portrait.after(section);
    else hero.after(section);

    trigger.onclick=()=>{
      if(!navigator.onLine){note.textContent='通信が戻ったら、もう一度押してください。';return}
      if(document.querySelector('dialog.member-player'))return;
      note.textContent='';
      const openedAt=location.href;
      const buttonTop=trigger.getBoundingClientRect().top;
      const dialog=document.createElement('dialog');
      dialog.className='member-player';
      dialog.innerHTML='<video controls muted playsinline preload="none"></video><div class="movie-options"><button class="btn" type="button">閉じる</button></div>';
      const video=dialog.querySelector('video');
      const menu=dialog.querySelector('.movie-options');
      const alt=document.createElement('button');
      alt.type='button';
      alt.className='btn';
      if(types.length===2)menu.prepend(alt);
      const id=String(member.n).padStart(3,'0');
      let ended=false,timer,serial=0;
      const finish=message=>{
        if(ended)return;
        ended=true;
        clearTimeout(timer);
        window.removeEventListener('hashchange',leave);
        window.removeEventListener('pagehide',leave);
        window.removeEventListener('offline',failed);
        document.removeEventListener('visibilitychange',hide);
        video.pause();video.removeAttribute('src');video.load();
        dialog.close();dialog.remove();
        note.textContent=message||'';
        if(trigger.isConnected && location.href===openedAt){
          trigger.focus({preventScroll:true});
          const shift=trigger.getBoundingClientRect().top-buttonTop;
          if(Math.abs(shift)>0.5)window.scrollBy({top:shift,behavior:'instant'});
        }
      };
      const leave=()=>finish();
      const hide=()=>{if(document.hidden)leave()};
      const failed=()=>finish('動画を開けませんでした。通信を確認してもう一度お試しください。');
      const play=kind=>{
        const seq=++serial;
        const other=kind==='b'?'g':'b';
        alt.textContent='▶ '+labels[other]+'を再生';
        alt.onclick=()=>play(other);
        dialog.setAttribute('aria-label',member.name+'・'+labels[kind]);
        clearTimeout(timer);
        // On a stalled connection close the player and reveal the existing portrait.
        timer=setTimeout(()=>finish('読み込みに時間がかかるため、写真に戻りました。'),slow()?3500:10000);
        video.muted=true;
        video.src=base+'video/'+kind+id+'.mp4';
        video.play().catch(e=>{if(seq===serial&&!ended&&e.name!=='NotAllowedError')failed()});
      };
      window.addEventListener('hashchange',leave);
      window.addEventListener('pagehide',leave);
      window.addEventListener('offline',failed);
      document.addEventListener('visibilitychange',hide);
      menu.lastElementChild.onclick=leave;
      dialog.addEventListener('cancel',leave);
      video.addEventListener('error',failed);
      video.addEventListener('loadeddata',()=>clearTimeout(timer));
      document.body.append(dialog);
      dialog.showModal();
      play(first);
    };
  };
})();
