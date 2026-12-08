'use strict';

const {createHash} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root,file),'utf8');
const destination = path.join(root,'dist','mobile');
const marker = path.join(destination,'.waka-mobile');
const packageFiles = ['index.html','recommend-local.js','recommend-ui.js','waka-legacy.css','waka-v21.css','background.webp','tokyo-background.jpg'];
const packageFolders = ['cards','waka_assets','bgm','site','guide','ja/guide'];

function swap(text, before, after) {
  if(text.split(before).length!==2) throw new Error('App build source entry changed: '+before.slice(0,90));
  return text.replace(before,after);
}

function appHtml(html) {
  html=html.replace(/^.*<link[^>]*https:\/\/(?:fonts\.googleapis\.com|fonts\.gstatic\.com)[^>]*>.*$/gm,'');
  html=html.replace(/^\s*<link rel="canonical"[^>]*>.*$/m,'');
  html=html.replace('content="index,follow"','content="noindex,nofollow"');
  html=html.replace('<body','<body data-waka-app data-app-version="'+require('../package.json').version+'"');
  html=swap(html,'</head>','<link rel="stylesheet" href="mobile.css"></head>');
  html=swap(html,'id="view-presentation" class="view active"','id="view-presentation" class="view"');
  html=swap(html,'id="view-demo" class="view"','id="view-demo" class="view active"');
  html=swap(html,'<div class="draw-intro">','<img class="app-landscape" src="waka_assets/home-landscape-600.webp" alt="" width="600" height="326" decoding="async"><div class="draw-intro">');
  const guideStart=html.indexOf('id="waka-guide-layer"');
  const guideEnd=html.indexOf('<header class="site-header">',guideStart);
  if(guideStart<0||guideEnd<0)throw new Error('App guide source changed');
  const guideCopy=new Map([
    ['8가지 감정 중 지금 마음과 가까운 것을 선택하고 확인하세요.','오늘의 이야기를 적거나, 8가지 감정 중 하나를 고르고 확정해 주세요.'],
    ['8つの感情から今の気分を選び、確認ボタンを押します。','今日の出来事を書くか、8つの気持ちからひとつ選んで確定してください。'],
    ['나의 도감 · 사진 AR','나의 도감과 카드 저장'],['MY図鑑・写真AR','MY図鑑とカードの保存'],
    ['수집한 와카를 도감에서 다시 읽고 사진 위에 글귀도 올릴 수 있어요.','수집한 와카를 도감에서 다시 읽고 카드 이미지도 저장할 수 있어요.'],
    ['集めた和歌を図鑑で読み返し、写真に歌を重ねて保存できます。','集めた和歌を図鑑で読み返し、カード画像も保存できます。'],
    ['마음 광장에 한마디 남기기','나의 마음에 기록 남기기'],['心の広場に思いを残す','「わたしの心」に記録を残す'],
    ['WAKA ORACLE','和歌みくじ']
  ]);
  let guide=html.slice(guideStart,guideEnd);
  for(const [before,after] of guideCopy)guide=guide.replaceAll(before,after);
  html=html.slice(0,guideStart)+guide+html.slice(guideEnd);
  const diary=html.match(/        <section class="diary-section"[\s\S]*?\n        <\/section>/);
  if(!diary)throw new Error('No compatible diary section');
  let editor=diary[0];
  editor=editor.replace(/<div class="diary-header">[\s\S]*?(?=\n          <div class="diary-layout">)/,
    '<header class="app-page-heading"><h1 data-app-copy="mind">나의 마음</h1><p data-app-copy="privacy">기록은 이 앱에만 저장됩니다.</p><button type="button" class="btn btn-outline" id="export-diary" data-app-copy="exportMind">기록 내보내기</button></header>');
  editor=swap(editor,'id="diary-title" name="title" maxlength="70" placeholder="예: 다시 떠오른 그리움" required','id="diary-title" name="title" maxlength="70"');
  editor=editor.replace('오늘의 일기 제목','제목 (선택)').replace('id="diary-body" name="body" maxlength="1500"','id="diary-body" name="body" rows="6" maxlength="1500"');
  editor=swap(editor,'<form class="panel diary-editor" id="diary-form">','<form class="panel diary-editor" id="diary-form"><label for="app-diary-type" data-app-copy="type">기록 형식</label><select id="app-diary-type"><option value="poem" data-app-copy="poem">시</option><option value="diary" data-app-copy="diary">일기</option><option value="short" data-app-copy="short">짧은 문장</option><option value="reflection" data-app-copy="reflection">와카 감상</option><option value="free" data-app-copy="free">자유 기록</option></select>');
  editor=swap(editor,'<div class="editor-bottom">','<label class="app-checkbox"><input type="checkbox" id="app-diary-attach"><span data-app-copy="attach">마지막으로 읽은 와카를 함께 담기</span></label><div class="editor-bottom">');
  editor=editor.replace('<p class="storage-note">일기는 이 브라우저에 저장돼요.</p>','');
  html=html.replace(diary[0],'');
  html=swap(html,'  </main>',read('mobile/shell.html').replace('<!-- diary -->',editor));
  html=html.replace(/<a id="launch-plaza-shortcut" class="fantasy-shortcut" href="\/oracle\/plaza\/">([\s\S]*?)<\/a>/,
    (_,body)=>'<button type="button" data-goto="mind" class="fantasy-shortcut">'+body.replace(/<strong[^>]*>.*?<\/strong><small[^>]*>.*?<\/small>/,'<strong data-app-copy="mind">나의 마음</strong><small data-app-copy="mindHint">나만의 기록</small>')+'</button>');
  html=swap(html,"['presentation','demo','community','collection','study'].includes(tab)","['presentation','demo','collection','study','mind','settings'].includes(tab)");
  html=swap(html,"const resetFurigana=()=>{furiganaVisible=false;","const resetFurigana=()=>{furiganaVisible=window.WakaApp?.furiganaDefault()??false;");
  html=swap(html,"closeRitual();switchTab('demo');\n      $('#diary-section')","closeRitual();switchTab('mind');\n      $('#diary-section')");
  html=swap(html,"        const url=URL.createObjectURL(await response.blob());\n        const link=document.createElement('a');\n        link.href=url;\n        link.download=`WAKA_ORACLE_${number}.webp`;\n        document.body.append(link);\n        link.click();\n        link.remove();\n        setTimeout(()=>URL.revokeObjectURL(url),1500);",
    "        if(await window.WakaApp.save(await response.blob(),`WAKA_ORACLE_${number}.webp`,'image/webp')) notify(T('카드 이미지를 저장했어요.','カード画像を保存しました。'));");
  html=html.replace(/function saveJSON\(obj,filename\)\{[\s\S]*?\n    \}/,
    "function saveJSON(obj,filename){return window.WakaApp.save(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}),filename,'application/json')}");
  html=swap(html,"const title=$('#diary-title').value.trim(),body=$('#diary-body').value.trim();","const type=$('#app-diary-type').value,title=$('#diary-title').value.trim(),body=$('#diary-body').value;");
  html=html.replace("if(!title||!body){notify(T('제목과 일기 내용을 모두 작성해 주세요.','タイトルと本文を入力してください。'));return}",
    "if(!body.trim()){notify(T('기록 내용을 써 주세요.','記録の本文を入力してください。'));return}");
  html=swap(html,"entries.unshift({id,title,body,createdAt:new Date().toISOString(),waka:currentWaka?", "entries.unshift({id,title,body,type,createdAt:new Date().toISOString(),waka:currentWaka&&$('#app-diary-attach').checked?");
  html=swap(html,"const title=document.createElement('h4');title.textContent=entry.title;",
    "const title=document.createElement('h4');title.textContent=entry.type&&window.WakaApp?[window.WakaApp.label(entry.type),entry.title].filter(Boolean).join(' · '):entry.title;");
  html=html.replace(/    \$\('#export-diary'\)\.addEventListener[^\n]+/,
    "    $('#export-diary').addEventListener('click',async()=>{try{const entries=getEntries();if(!entries.length){notify(T('내보낼 기록이 없습니다.','書き出せる記録はありません。'));return}if(await saveJSON({entries},'waka-private-notes.json'))notify(T('마음 기록을 저장했어요.','心の記録を保存しました。'))}catch{notify(T('파일을 저장하지 못했어요.','ファイルを保存できませんでした。'))}});");
  html=swap(html,'</body>','<script defer src="mobile.js"></script></body>');
  const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)].filter(([,attrs,code])=>code&&!/\bsrc\s*=/i.test(attrs));
  const hashes=scripts.map(([, ,code])=>`&#39;sha256-${createHash('sha256').update(code).digest('base64')}&#39;`).join(' ');
  return html.replace(/<meta http-equiv="Content-Security-Policy"[^>]+>/,`<meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; script-src &#39;self&#39; ${hashes}; style-src &#39;self&#39; &#39;unsafe-inline&#39;; img-src &#39;self&#39; data: blob:; media-src &#39;self&#39; blob:; connect-src &#39;self&#39;; font-src &#39;self&#39;; base-uri &#39;self&#39;; form-action &#39;self&#39;">`);
}

function build(){
  if(fs.existsSync(destination)&&!fs.existsSync(marker))throw new Error('Output directory is not a generated Waka bundle');
  fs.rmSync(destination,{recursive:true,force:true});
  const assets=path.join(destination,'oracle');
  fs.mkdirSync(assets,{recursive:true});
  fs.writeFileSync(marker,'generated\n');
  for(const file of packageFiles)fs.copyFileSync(path.join(root,file),path.join(assets,file));
  for(const folder of packageFolders)fs.cpSync(path.join(root,folder),path.join(assets,folder),{recursive:true});
  fs.writeFileSync(path.join(assets,'index.html'),appHtml(read('index.html')));
  fs.writeFileSync(path.join(assets,'waka-legacy.css'),read('waka-legacy.css').replace(/@font-face\{[^}]*https:\/\/[^}]*\}\s*/g,''));
  const recommendationUi=swap(read('recommend-ui.js'),
    "입력한 문장은 브라우저 안에서만 사용해요.','入力した文章はブラウザー内だけで使います。",
    "입력한 문장은 앱 안에서만 사용하고 저장하지 않아요.','入力した文章はアプリ内だけで使い、保存しません。");
  fs.writeFileSync(path.join(assets,'recommend-ui.js'),recommendationUi);
  let transfer=read('site/transfer-ui.js');
  transfer=swap(transfer,"backup.addEventListener('click',()=>{","backup.addEventListener('click',async()=>{");
  transfer=swap(transfer,"      saveJSON(data,'waka-collection-transfer-v1.json');\n      show('exported');","      if(await saveJSON(data,'waka-collection-transfer-v1.json'))show('exported');");
  fs.writeFileSync(path.join(assets,'site','transfer-ui.js'),transfer);
  for (const file of ['mobile.css','mobile.js'])fs.copyFileSync(path.join(__dirname,file),path.join(assets,file));
  fs.writeFileSync(path.join(destination,'index.html'),'<!doctype html><html lang="ko"><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=oracle/index.html"><title>和歌みくじ</title><a href="oracle/index.html">和歌みくじ</a></html>\n');
}
if(require.main===module)build();
