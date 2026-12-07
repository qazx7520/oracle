'use strict';

(() => {
  const field=$('#recommend-input');
  const form=$('#recommend-form');
  const support=$('#recommend-support');
  const recovery=$('#recommend-recovery');
  const status=$('#recommend-status');
  const submit=$('#recommend-submit');
  const confirm=$('#mood-confirm');
  const moodButtons=recovery.querySelectorAll('[data-mood]');
  const copies={
    slogan:['오늘의 마음에. 한 수의 와카.','今日の心に、一首の和歌。'],
    intro:['오늘의 이야기나 감정으로 백인일수 한 수를 만나 보세요.','今日の出来事や気持ちから、百人一首の一首に出会いましょう。'],
    title:['오늘 무슨 일이 있었나요?','今日はどんなことがありましたか？'],
    placeholder:['오늘 있었던 일이나 지금 마음을 적어 보세요.','今日あったことや、今の気持ちを書いてみてください。'],
    privacy:['입력한 문장은 브라우저 안에서만 사용해요.','入力した文章はブラウザー内だけで使います。'],
    submit:['나에게 맞는 와카 한 수 ✦','今の私に合う和歌を一首 ✦'],
    mood:['또는 감정으로 뽑기','または、気持ちで引く'],
    moodConfirm:['이 감정으로 와카 뽑기 ✦','この気持ちで和歌を引く ✦'],
    random:['무작위 감상','ランダム鑑賞'],
    supportTitle:['지금은 도움을 받아도 괜찮아요','今は助けを求めていいときです'],
    supportBody:['믿을 만한 사람에게 지금 연락해서 함께 있어 달라고 부탁해 보세요. 당장 위험하거나 이미 다쳤다면 가까운 응급실이나 현지 응급 서비스에 바로 연락하세요.','信頼できる人に今連絡して、そばにいてほしいと伝えてください。今すぐ危険がある場合やすでに負傷している場合は、地域の救急サービスや近くの救急外来にすぐ連絡してください。'],
    invalid:['1~500자로 적어 주세요.','1〜500文字で入力してください。'],
    uncertain:['와카를 고르기에는 문장의 단서가 부족해요. 감정을 직접 고르거나 무작위로 감상할 수 있어요.','和歌を選ぶ手がかりが足りませんでした。気持ちを選ぶか、ランダムに鑑賞できます。']
  };
  let phase='idle';
  let chosenMood=null;
  moodButtons.forEach(button=>{
    button.addEventListener('click',()=>{
      if(phase==='support')return;
      chosenMood=button.dataset.mood;
      for(const option of moodButtons){
        const selected=option===button;
        option.classList.toggle('selected',selected);
        option.setAttribute('aria-pressed',String(selected));
      }
      selectMood(chosenMood);
      render();
    });
  });
  confirm.addEventListener('click',()=>{
    if(!chosenMood||phase==='support')return;
    clear();
    pendingRecommendation=null;
    selectMood(chosenMood);
    trackWaka('mood_draw');
    showRitual();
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
    confirm.disabled=!chosenMood||phase==='support';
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
      trackWaka('sentence_recommend');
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
