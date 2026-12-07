'use strict';

(() => {
  const backup=$('#waka-transfer-export');
  const restore=$('#waka-transfer-import');
  const file=$('#waka-transfer-file');
  const status=$('#waka-transfer-status');
  let busy=false;

  const repaint=()=>{
    $('#waka-transfer-title').textContent=T('도감 기록 이전','図鑑データの移行');
    backup.textContent=T('이전 파일 저장','移行ファイルを保存');
    restore.textContent=T('이전 파일 불러오기','移行ファイルを読み込む');
    $('#waka-transfer-note').textContent=T('수집한 카드와 즐겨찾기를 파일로 옮길 수 있어요. 기존 기록과 합쳐집니다.','集めたカードとお気に入りをファイルで移せます。今の記録と統合されます。');
    if(status.dataset.outcome)show(status.dataset.outcome);
  };
  function show(outcome){
    const copy={
      exported:['이전 파일을 저장했어요.','移行ファイルを保存しました。'],
      restored:['카드와 즐겨찾기를 기존 기록에 합쳤어요.','カードとお気に入りを今の記録に統合しました。'],
      invalid:['올바른 도감 이전 파일을 선택해 주세요. 기존 기록은 유지됩니다.','図鑑の移行ファイルを選んでください。今の記録は保持されます。'],
      failed:['브라우저에 기록을 저장할 수 없어요. 저장 공간을 확인하고 다시 시도해 주세요.','記録を保存できません。ブラウザーの保存領域を確認して、もう一度お試しください。']
    };
    status.dataset.outcome=outcome;
    status.textContent=T(...copy[outcome]);
  }
  backup.addEventListener('click',()=>{
    try{
      const data=WakaTransfer.createBackup(loadCollection(),loadWakaFavorites(),byId);
      saveJSON(data,'waka-collection-transfer-v1.json');
      show('exported');
    }catch{show('failed')}
  });
  restore.addEventListener('click',()=>file.click());
  file.addEventListener('change',async()=>{
    const selected=file.files[0];
    file.value='';
    if(!selected||busy)return;
    busy=true;
    restore.disabled=true;
    try{
      let incoming;
      try{
        if(selected.size>WakaTransfer.maxBytes)throw new Error('File too large');
        incoming=WakaTransfer.parse(await selected.text(),byId);
      }catch{
        show('invalid');
        return;
      }
      const readState=()=>({collection:loadCollection(),favorites:loadWakaFavorites()});
      await WakaTransfer.commit(localStorage,{collection:COLLECTION_KEY,favorites:WAKA_FAVORITES_KEY},
        readState,incoming,byId,navigator.locks);
      collection=loadCollection();
      wakaFavorites=loadWakaFavorites();
      updateStats();
      refreshWakaHearts();
      renderArchive();
      show('restored');
    }catch{show('failed')}
    finally{busy=false;restore.disabled=false}
  });
  new MutationObserver(repaint).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  repaint();
})();
