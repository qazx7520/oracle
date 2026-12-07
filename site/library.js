'use strict';

(() => {
  const search=document.querySelector('[data-library]');
  if(search){
    const query=search.querySelector('[data-query]');
    const mood=search.querySelector('[data-mood-filter]');
    const works=[...document.querySelectorAll('.works [data-search]')];
    const count=document.querySelector('[data-result-count]');
    const empty=document.querySelector('[data-empty]');
    const prior=history.state?.wakaLibrary;
    if(typeof prior?.query==='string')query.value=prior.query;
    if([...mood.options].some(option=>option.value===prior?.mood))mood.value=prior.mood;
    const remember=()=>{
      // Browser history restores filters without putting them in a URL or request.
      history.replaceState({...history.state,wakaLibrary:{query:query.value,mood:mood.value}},'');
    };
    window.addEventListener('pagehide',remember);
    document.querySelector('.works').addEventListener('click',event=>{
      if(event.target.closest('a'))remember();
    });
    const normalize=text=>text.normalize('NFKC').toLowerCase().trim();
    const refresh=()=>{
      const words=normalize(query.value).split(/\s+/u).filter(Boolean);
      let visible=0;
      for(const work of works){
        work.hidden=Boolean((mood.value&&mood.value!==work.dataset.mood)||
          !words.every(word=>normalize(work.dataset.search).includes(word)));
        if(!work.hidden)visible+=1;
      }
      count.textContent=document.documentElement.lang==='ja'?`${visible}首`:`${visible}수`;
      empty.hidden=visible>0;
    };
    search.addEventListener('submit',event=>event.preventDefault());
    query.addEventListener('input',refresh);
    mood.addEventListener('change',refresh);
    refresh();
  }
  const reading=document.querySelector('[data-reading]');
  reading?.addEventListener('change',()=>reading.closest('section').classList.toggle('readings-hidden',!reading.checked));
  const share=document.querySelector('[data-share]');
  share?.addEventListener('click',async()=>{
    const status=document.querySelector('[data-share-status]');
    try{
      await navigator.clipboard.writeText(document.querySelector('link[rel="canonical"]').href);
      status.textContent=share.dataset.copied;
      window.WakaIntegrations?.record('work_share');
    }catch{status.textContent=share.dataset.error}
  });
})();
