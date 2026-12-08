'use strict';

(() => {
  const copy={
    home:['홈','ホーム'],draw:['와카','和歌'],archive:['도감','図鑑'],mindNav:['마음','心'],
    mind:['나의 마음','わたしの心'],mindHint:['나만의 기록','自分だけの記録'],
    exportMind:['기록 내보내기','記録を書き出す'],settings:['설정','設定'],type:['기록 형식','記録の種類'],
    poem:['시','詩'],diary:['일기','日記'],short:['짧은 문장','短い言葉'],
    reflection:['와카 감상','和歌の感想'],free:['자유 기록','自由な記録'],
    attach:['마지막으로 읽은 와카를 함께 담기','最後に読んだ和歌を添える'],
    privacy:['기록은 이 앱에만 저장됩니다.','記録はこのアプリ内だけに保存されます。'],
    language:['언어','言語'],reading:['읽기와 배경음악','読み方とBGM'],
    ruby:['카드를 열 때 후리가나 표시','カードを開くときにふりがなを表示'],
    transfer:['도감 백업 및 복원','図鑑のバックアップと復元'],
    transferHint:['웹에서 저장한 도감 이전 파일을 앱에서 열어 수집과 즐겨찾기를 합칠 수 있습니다.','ウェブで保存した移行ファイルから、カードとお気に入りをこのアプリへ取り込めます。'],
    transferOpen:['도감 이전 열기','図鑑データの移行を開く'],
    service:['서비스 안내','サービス情報'],guide:['이용 방법','使い方'],
    privacyDetail:['개인 기록과 도감은 이 앱에 저장됩니다. 추천에 입력한 문장은 저장하거나 전송하지 않습니다. 음악·영화·책의 외부 페이지를 열려면 인터넷 연결이 필요합니다.','個人の記録と図鑑はアプリに保存されます。和歌を選ぶために入力した文章は保存・送信しません。音楽、映画、本の外部ページにはインターネット接続が必要です。'],
    version:['앱 버전','アプリのバージョン'],offline:['오프라인에서는 외부 링크를 열 수 없습니다.','オフラインでは外部リンクを開けません。'],
    onlineInfo:['외부 링크는 인터넷에 연결되어 있을 때 열 수 있습니다.','外部リンクはインターネットに接続しているときに開けます。']
  };
  const label=key=>T(...copy[key]);
  const rubyKey='waka-app-furigana-v1';
  const ruby=$('#app-ruby-default');
  const attachment=$('#app-diary-attach');
  const settings=document.createElement('button');
  settings.type='button';
  settings.className='app-settings';
  settings.dataset.appCopy='settings';
  settings.addEventListener('click',()=>switchTab('settings'));
  $('.site-header .header-inner').append(settings);
  $('#app-version').textContent=document.body.dataset.appVersion;

  function furiganaDefault(){
    try{return localStorage.getItem(rubyKey)==='true';}catch{return false;}
  }
  ruby.checked=furiganaDefault();
  ruby.addEventListener('change',()=>{
    try{localStorage.setItem(rubyKey,String(ruby.checked));}
    catch{ruby.checked=furiganaDefault();}
  });

  async function save(blob,name,mimeType){
    if(window.Capacitor?.isNativePlatform?.()){
      const data=await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(String(reader.result).split(',')[1]);
        reader.onerror=reject;
        reader.readAsDataURL(blob);
      });
      return (await window.Capacitor.Plugins.WakaDevice.save({name,mimeType,data})).saved;
    }
    const url=URL.createObjectURL(blob);
    const link=document.createElement('a');
    link.href=url;
    link.download=name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1500);
    return true;
  }

  function repaint(){
    document.querySelectorAll('[data-app-copy]').forEach(node=>{node.textContent=label(node.dataset.appCopy);});
    $('#diary-title').labels[0].textContent=T('제목 (선택)','題名（任意）');
    $('#diary-body').placeholder=T('오늘의 마음을 자유롭게 적어 보세요.','今日の気持ちを自由に書いてみましょう。');
    $('#diary-form button[type=submit]').textContent=T('기록 저장하기 ✎','記録を保存する ✎');
    $('.diary-list-head h3').textContent=T('나의 기록','わたしの記録');
    const hint=$('#app-online-info');
    if(hint)hint.textContent=label(navigator.onLine?'onlineInfo':'offline');
  }
  window.WakaApp={label,save,furiganaDefault};
  document.addEventListener('waka:view',event=>{
    document.querySelectorAll('.app-tabs button').forEach(button=>{
      if(button.dataset.goto===event.detail)button.setAttribute('aria-current','page');
      else button.removeAttribute('aria-current');
    });
    if(event.detail==='mind'){
      attachment.disabled=!currentWaka;
      if(!currentWaka)attachment.checked=false;
      renderEntries();
    }
  });
  $('#app-go-transfer').addEventListener('click',()=>{
    switchTab('collection');
    $('#waka-transfer').open=true;
    $('#waka-transfer-title').scrollIntoView({block:'center'});
    $('#waka-transfer-title').focus({preventScroll:true});
  });
  $('#app-guide').addEventListener('click',()=>window.wakaWelcomeOpen?.());
  document.addEventListener('click',event=>{
    const link=event.target.closest('a[href]');
    if(!link||navigator.onLine)return;
    const url=new URL(link.href,location.href);
    if(url.origin!==location.origin&&['https:','http:'].includes(url.protocol)){
      event.preventDefault();
      notify(label('offline'));
    }
  });

  const hint=document.createElement('p');
  hint.id='app-online-info';
  $('#interpretation .fortune-panel').append(hint);
  new MutationObserver(repaint).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  addEventListener('online',repaint);
  addEventListener('offline',repaint);
  repaint();
  switchTab('demo');

  function back(){
    const guide=$('#waka-guide-close');
    if(guide?.getClientRects().length){guide.click();return;}
    if(!$('#new-card-unlock').hidden){hideNewCardUnlock();return;}
    const dialog=document.querySelector('dialog[open]');
    if(dialog){dialog.close();return;}
    if(!$('#ritual-page').hidden){$('#ritual-back').click();return;}
    if(!$('#view-presentation').classList.contains('active')){switchTab('presentation');return;}
    window.Capacitor?.Plugins.App?.minimizeApp();
  }
  if(window.Capacitor?.isNativePlatform?.())window.Capacitor.Plugins.App.addListener('backButton',back);
})();
