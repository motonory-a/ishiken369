(() => {
  'use strict';
  const labels={b:'誕生日',g:'見つめる'};
  window.mountMemberVideos=(app,member)=>{
    const types=window.MEMBER_VIDEOS?.[member.n];
    const hero=app.querySelector('.hero2');
    if (!hero || !['b','g','bg'].includes(types)) return;
    const section=document.createElement('section');
    section.className='card member-movie';
    section.innerHTML=`<h2></h2><div class="movie-options"></div><p role="status"></p>`;
    section.querySelector('h2').textContent=member.name+'の動画';
    const note=section.querySelector('p');
    const menu=section.querySelector('.movie-options');
    const hint='押すと再生します（音なし・1本1MB以内）';
    note.textContent=hint;
    function play(kind,trigger){
      if(!navigator.onLine){note.textContent='通信が戻ったら、もう一度押してください。';return}
      if(document.querySelector('dialog.member-player'))return;
      const openedAt=location.href;
      const buttonTop=trigger.getBoundingClientRect().top;
      const dialog=document.createElement('dialog');
      dialog.className='member-player';
      dialog.setAttribute('aria-label',member.name+'・'+labels[kind]);
      dialog.innerHTML='<video controls muted playsinline preload="none"></video><button class="btn wide" type="button">閉じる</button>';
      const video=dialog.querySelector('video');
      const id=String(member.n).padStart(3,'0');
      let ended=false;
      const finish=message=>{
        if(ended)return;
        ended=true;
        clearTimeout(timer);
        window.removeEventListener('hashchange',leave);
        window.removeEventListener('pagehide',leave);
        window.removeEventListener('offline',failed);
        video.pause();video.removeAttribute('src');video.load();
        dialog.close();dialog.remove();
        note.textContent=message||hint;
        // Avoid scrolling a different profile when navigation closed the player.
        if(trigger.isConnected && location.href===openedAt){
          trigger.focus({preventScroll:true});
          const shift=trigger.getBoundingClientRect().top-buttonTop;
          if(Math.abs(shift)>0.5)window.scrollBy({top:shift,behavior:'instant'});
        }
      };
      const leave=()=>finish();
      const failed=()=>finish('動画を開けませんでした。通信を確認してもう一度お試しください。');
      const timer=setTimeout(failed,15000);
      window.addEventListener('hashchange',leave);
      window.addEventListener('pagehide',leave);
      window.addEventListener('offline',failed);
      dialog.querySelector('button').onclick=leave;
      dialog.addEventListener('cancel',leave);
      video.addEventListener('error',failed,{once:true});
      video.addEventListener('loadeddata',()=>clearTimeout(timer),{once:true});
      video.muted=true;
      document.body.append(dialog);
      dialog.showModal();
      video.src='video/'+kind+id+'.mp4';
      video.play().catch(e=>{if(e.name!=='NotAllowedError')failed()});
    }
    for(const k of types){
      const btn=document.createElement('button');
      btn.className='btn';btn.type='button';btn.dataset.movie=k;
      btn.textContent='▶ '+labels[k];btn.onclick=()=>play(k,btn);
      menu.append(btn);
    }
    hero.after(section);
  };
})();
