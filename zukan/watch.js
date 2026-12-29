(() => {
  'use strict';
  const script=document.currentScript;
  const n=Number(script.dataset.member);
  const root=document.querySelector('main');
  const name=root?.querySelector('.hero2 h1')?.firstChild?.textContent.trim();
  if(name && Number.isInteger(n)){
    window.mountMemberVideos?.(root,{n,name},new URL('../',script.src).href);
  }
})();
