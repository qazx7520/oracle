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
  const localeLinks=()=>{
    link('launch-library','waka/','전체 작품','作品一覧');
    link('launch-guide','guide/','서비스 안내','サービス情報');
    const plaza=document.getElementById('launch-plaza');
    if(plaza&&document.body.hasAttribute('data-plaza-beta')){
      const japanese=document.documentElement.lang==='ja';
      plaza.href=new URL(japanese?'plaza/?lang=ja':'plaza/',document.baseURI);
      plaza.textContent=japanese?'こころの広場':'마음광장';
    }else link('launch-plaza','plaza/','마음광장','こころの広場');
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
  new MutationObserver(localize).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();
