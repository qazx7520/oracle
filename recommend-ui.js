'use strict';

(() => {
  const field=$('#recommend-input');
  const form=$('#recommend-form');
  const support=$('#recommend-support');
  const recovery=$('#recommend-recovery');
  const status=$('#recommend-status');
  const submit=$('#recommend-submit');
  const copies={
    title:['오늘 무슨 일이 있었어?','今日はどんなことがあった？'],
    placeholder:['오늘 있었던 일이나 지금 마음을 적어 보세요.','今日あったことや、今の気持ちを書いてみてください。'],
    privacy:['브라우저에서 감정과 상황을 나타내는 표현을 찾아 와카와 연결해요. 입력한 문장은 전송하거나 저장하지 않아요.','ブラウザー内で気持ちや状況を表す言葉を拾い、和歌と照らし合わせます。入力した文は送信も保存もしません。'],
    submit:['나에게 맞는 와카 한 수 ✦','今の私に合う和歌を一首 ✦'],
    mood:['지금 감정으로 빠르게 뽑기','今の気持ちですぐに引く'],
    random:['무작위 감상','ランダム鑑賞'],
    supportTitle:['지금은 도움을 받아도 괜찮아요','今は助けを求めていいときです'],
    supportBody:['믿을 만한 사람에게 지금 연락해서 함께 있어 달라고 부탁해 보세요. 당장 위험하거나 이미 다쳤다면 가까운 응급실이나 현지 응급 서비스에 바로 연락하세요.','信頼できる人に今連絡して、そばにいてほしいと伝えてください。今すぐ危険がある場合やすでに負傷している場合は、地域の救急サービスや近くの救急外来にすぐ連絡してください。'],
    invalid:['1~500자로 적어 주세요.','1〜500文字で入力してください。'],
    uncertain:['와카를 고르기에는 문장의 단서가 부족해요. 감정을 직접 고르거나 무작위로 감상할 수 있어요.','和歌を選ぶ手がかりが足りませんでした。気持ちを選ぶか、ランダムに鑑賞できます。']
  };
  let phase='idle';
  document.querySelectorAll('#recommend-recovery [data-mood]').forEach(button=>{
    button.addEventListener('click',()=>{
      if(phase==='support')return;
      clear();
      pendingRecommendation=null;
      selectMood(button.dataset.mood);
      showRitual();
    });
  });

  function open(card,reasons=null,random=false){
    pendingRecommendation={card,reasons,random};
    selectMood(card.tag);
    showRitual();
  }

  function render(){
    document.querySelectorAll('[data-recommend-copy]').forEach(node=>{
      node.textContent=T(...copies[node.dataset.recommendCopy]);
    });
    field.placeholder=T(...copies.placeholder);
    const length=WakaLocal.length(field.value);
    $('#recommend-count').textContent=`${length} / ${WakaLocal.MAX_INPUT}`;
    field.setAttribute('aria-invalid',String(length>WakaLocal.MAX_INPUT||phase==='invalid'));
    submit.disabled=phase==='support';
    recovery.hidden=phase==='support';
    support.hidden=phase!=='support';
    status.textContent=copies[phase]?T(...copies[phase]):'';
  }

  function clear(){
    field.value='';
    phase='idle';
    render();
  }

  function recommend(event){
    event.preventDefault();
    if(phase==='support')return;
    const result=WakaLocal.recommend(field.value,byId);
    phase=result.status;
    if(phase==='ok'||phase==='support')field.value='';
    render();
    if(phase==='invalid')field.focus();
    if(phase==='support')support.focus();
    if(phase==='ok'){
      const {deckId,reasons}=result.recommendation;
      open(byId.get(deckId),reasons);
    }
  }

  form.addEventListener('submit',recommend);
  field.addEventListener('input',()=>{phase='idle';render()});
  $('#recommend-random').addEventListener('click',()=>{
    if(phase==='support')return;
    clear();
    const cards=wakaDatabase.filter(card=>card.deckId<=80&&card.deckId!==66);
    open(randomChoice(cards),null,true);
  });
  document.addEventListener('waka:view',event=>{
    if(event.detail!=='demo'&&phase!=='support')clear();
  });
  window.addEventListener('pagehide',clear);
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  render();
})();
