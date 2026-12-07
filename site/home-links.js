'use strict';

(() => {
  const approved=new Set(document.currentScript.dataset.workNumbers.split(',').filter(Boolean).map(Number));
  const link=(id,route,ko,ja)=>{
    const node=document.getElementById(id);
    if(!node)return;
    const japanese=document.documentElement.lang==='ja';
    node.href=new URL((japanese?'ja/':'')+route,document.baseURI);
    node.textContent=japanese?ja:ko;
  };
  const shortcutLabels=document.querySelectorAll('[data-shortcut-ja]');
  document.getElementById('launch-read-works')?.addEventListener('click',()=>{
    const filter=document.getElementById('archive-filter');
    if(!filter)return;
    const search=document.getElementById('archive-search');
    if(search)search.value='';
    filter.value='작품순';
    filter.dispatchEvent(new Event('change',{bubbles:true}));
  });
  const localeLinks=()=>{
    link('launch-library','waka/','전체 작품','作品一覧');
    link('launch-guide','guide/','서비스 안내','サービス情報');
    const japanese=document.documentElement.lang==='ja';
    const beta=document.body.hasAttribute('data-plaza-beta');
    const plazaUrl=new URL(japanese?(beta?'plaza/?lang=ja':'ja/plaza/'):'plaza/',document.baseURI);
    const nav=document.getElementById('launch-plaza');
    if(nav){
      nav.href=plazaUrl;
      nav.textContent=japanese?'こころの広場':'마음광장';
    }
    const shortcut=document.getElementById('launch-plaza-shortcut');
    if(shortcut)shortcut.href=plazaUrl;
    for(const node of shortcutLabels){
      const label=japanese?node.dataset.shortcutJa:node.dataset.shortcutKo;
      if(node.textContent!==label)node.textContent=label;
    }
    link('launch-home-library','waka/','전체 작품 읽기','作品一覧を読む');
  };
  function workLink({target,number}){
    const node=document.querySelector(`[data-launch-work="${target}"]`);
    if(!node)return;
    node.hidden=!approved.has(number);
    if(node.hidden)return;
    node.dataset.number=number;
    const japanese=document.documentElement.lang==='ja';
    node.href=new URL(`${japanese?'ja/':''}waka/hyakunin-isshu/${String(number).padStart(3,'0')}/`,document.baseURI);
    node.textContent=japanese?'作品ページを読む':'작품 페이지로 읽기';
  }
  document.addEventListener('waka:work',event=>workLink(event.detail));
  const localize=()=>{
    localeLinks();
    for(const node of document.querySelectorAll('[data-launch-work][data-number]')){
      workLink({target:node.dataset.launchWork,number:Number(node.dataset.number)});
    }
  };
  localeLinks();
  const card=new URL(location.href).searchParams.get('view-card');
  if(card&&/^[0-9]{1,3}$/.test(card)&&byId.has(Number(card))){
    switchTab('collection');
    openArchiveCard(byId.get(Number(card)));
  }
  new MutationObserver(localize).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();
