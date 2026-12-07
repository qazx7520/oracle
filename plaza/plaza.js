'use strict';

const copy = {
  title:['마음광장','こころの広場'],
  intro:['천 년 전 누군가가 남긴 와카가 오늘의 우리에게 위로를 전하듯, 오늘 우리가 남긴 한 문장도 누군가에게 작은 위로가 될 수 있습니다.','千年前に誰かが詠んだ和歌が今の私たちに寄り添うように、今日綴った一文も、誰かの小さな支えになるかもしれません。'],
  inviteTitle:['초대 코드로 들어가기','招待コードで入る'], inviteHint:['운영자에게 받은 일회용 코드로 참여해 주세요.','運営者から受け取った一度限りのコードでご参加ください。'],
  inviteLabel:['초대 코드','招待コード'], enter:['들어가기','入る'], write:['마음 남기기','気持ちを綴る'], refresh:['새 글 확인','新しい投稿を確認'],
  prompt:['오늘 무슨 일이 있었나요?','今日はどんなことがありましたか？'], editing:['글 수정하기','投稿を編集する'],
  nickname:['닉네임','ニックネーム'], anonymous:['이름 없는 시인','名前のない詩人'], optionalTitle:['제목 (선택)','題名（任意）'], body:['본문','本文'],
  kind:['글 유형','投稿の種類'], mood:['감정 (선택)','気持ち（任意）'], scope:['공개 범위','公開範囲'], language:['글의 언어','投稿の言語'],
  scopeHint:['공개를 선택하면 초대받은 이용자에게 글이 보입니다. 나만 보기는 작성자만 열 수 있습니다.','公開を選ぶと招待された利用者に表示されます。「自分だけ」は投稿者だけが閲覧できます。'],
  allow:['응원의 한마디 허용','応援のひとことを受け付ける'], attach:['이 와카를 함께 담기','この和歌を添える'],
  cardUnavailable:['이 와카는 공개 글에 첨부할 수 없습니다.','この和歌は公開投稿に添えられません。'],
  privateChange:['나만 보기로 바꾸면 이 글에 달린 공감과 응원이 삭제됩니다.','「自分だけ」に変更すると、この投稿に寄せられた共感と応援が削除されます。'],
  save:['저장하기','保存する'], cancel:['닫기','閉じる'], feed:['광장','広場'], mine:['나의 마음','わたしの心'], private:['나만 보기','自分だけ'],
  public:['공개','公開'], liked:['공감한 글','共感した投稿'], moderation:['신고 관리','通報管理'], more:['더 보기','もっと見る'],
  all:['전체','すべて'], optional:['선택 안 함','指定しない'], poem:['시','詩'], diary:['일기','日記'], short:['짧은 문장','短い言葉'], reflection:['와카 감상','和歌の感想'], free:['자유로운 글','自由な投稿'],
  '설렘':['설렘','ときめき'],'그리움':['그리움','恋しさ'],'슬픔':['슬픔','悲しみ'],'희망':['희망','希望'],'외로움':['외로움','寂しさ'],'행복':['행복','喜び'],'불안':['불안','不安'],'평온':['평온','安らぎ'],
  date:['기록 날짜','記録の日付'],
  account:['계정 및 기록 관리','アカウントと記録の管理'], accountHint:['로그아웃하거나 브라우저 데이터를 지우면 같은 익명 계정으로 다시 접속할 수 없습니다.','ログアウトやブラウザーのデータ削除をすると、同じ匿名アカウントには戻れません。'],
  logout:['로그아웃','ログアウト'], deleteAccount:['계정 및 기록 삭제','アカウントと記録を削除'], confirmAccount:['계정과 모든 광장 기록을 삭제할까요?','アカウントと広場の記録を削除しますか？'],
  guidelines:['마음광장을 이용하기 전에','広場をご利用になる前に'], privacy:['개인정보를 올리지 말아 주세요. 신고 사유에는 괴롭힘, 위협, 개인정보 노출 등이 있습니다.','個人情報の投稿はお控えください。嫌がらせ、脅し、個人情報の公開などは通報できます。'],
  policy:['게시글의 권리는 작성자에게 있습니다. 공개를 선택하면 베타 참여자에게 표시되며, 광고 개인화와 AI 학습에 쓰이지 않습니다. 이 탭에 보관한 초안은 저장에 성공하거나 로그아웃하면 지워집니다.','投稿の権利は投稿者にあります。公開を選ぶとベータ参加者に表示され、広告の個人最適化やAIの学習には使いません。このタブの下書きは保存に成功したときやログアウト時に消えます。'],
  help:['긴급한 위험이 있다면 가까운 응급실이나 현지 응급 서비스에 연락해 주세요.','差し迫った危険がある場合は、お近くの救急外来や地域の救急サービスに連絡してください。'],
  empty:['아직 글이 없어요. 오늘의 마음을 한 문장으로 남겨 보세요.','まだ投稿はありません。今日の気持ちを一文から綴ってみてください。'],
  none:['아직 표시할 글이 없습니다.','表示できる投稿はまだありません。'], noneReports:['표시할 신고가 없습니다.','表示できる通報はありません。'],
  empathy:['공감','共感'], replies:['응원의 한마디','応援のひとこと'], replyHint:['따뜻한 한마디를 남겨 보세요.','あたたかい一言を残してみませんか。'],
  send:['응원 남기기','応援を送る'], unread:['새 응원','新しい応援'], read:['읽음으로 표시','既読にする'], edit:['수정','編集'], delete:['삭제','削除'],
  confirmDelete:['이 글을 삭제할까요?','この文章を削除しますか？'], hidden:['숨김 처리된 글','非表示の投稿'], dismiss:['글 숨기기','投稿を非表示にする'],
  block:['작성자 차단','投稿者をブロック'], confirmBlock:['서로의 글과 응원을 숨길까요?','お互いの投稿と応援を非表示にしますか？'],
  report:['신고','通報'], reason:['신고 사유','通報の理由'], abuse:['욕설·비방','暴言・中傷'], harassment:['괴롭힘','嫌がらせ'], privacyReport:['개인정보 노출','個人情報の公開'],
  spam:['광고·도배','広告・スパム'], threat:['위협','脅し'], safety:['안전 문제','安全上の問題'], copyright:['저작권 침해','著作権侵害'], other:['기타','その他'],
  open:['처리 대기','対応待ち'], hide:['숨김 처리','非表示にする'], restrict:['이용 제한','利用を制限する'], resolve:['처리 완료','対応済みにする'],
  history:['운영 조치 이력','対応履歴'], missingTarget:['공개된 대상이 없습니다.','公開されている対象はありません。'],
  saved:['저장했습니다.','保存しました。'], sent:['보냈습니다.','送信しました。'], retry:['다시 불러오기','もう一度読み込む'],
  invalid:['입력 내용과 글자 수를 확인해 주세요.','入力内容と文字数をご確認ください。'], session:['초대 코드가 필요합니다.','招待コードが必要です。'],
  invite:['유효하지 않거나 이미 사용한 초대 코드입니다.','無効または使用済みの招待コードです。'], active:['이미 접속 중입니다.','すでに接続しています。'],
  unavailable:['연결이 원활하지 않습니다. 잠시 후 다시 시도해 주세요.','接続できませんでした。少し待ってからお試しください。'],
  rate:['요청이 많습니다. 잠시 기다려 주세요.','操作が続いています。少しお待ちください。'], duplicate:['같은 내용이 최근 등록되었습니다.','同じ内容が最近投稿されました。'],
  personal:['공개 글에는 연락처와 외부 링크를 넣지 말아 주세요.','公開投稿に連絡先や外部リンクを含めないでください。'],
  abuseText:['위협하거나 비방하는 표현은 올릴 수 없습니다.','脅迫や中傷に当たる表現は投稿できません。'],
  spamText:['반복되는 문자를 줄여 주세요.','繰り返しの文字を減らしてください。'], forbidden:['이 작업을 할 권한이 없습니다.','この操作を行う権限がありません。'],
  restricted:['현재 광장 이용이 제한된 계정입니다. 계정 및 기록은 삭제할 수 있습니다.','広場の利用が制限されています。アカウントと記録は削除できます。'],
  missing:['이 글은 볼 수 없습니다.','この投稿は表示できません。'], card:['공개가 승인된 와카만 공개 글에 담을 수 있습니다.','公開が承認された和歌のみ公開投稿に添えられます。']
};
const $ = selector => document.querySelector(selector);
const modeButtons = [...document.querySelectorAll('[data-mode]')];
const types = ['poem','diary','short','reflection','free'];
const moods = ['설렘','그리움','슬픔','희망','외로움','행복','불안','평온'];
const reasons = ['abuse','harassment','privacy','spam','threat','safety','copyright','other'];
const apiRoot = new URL('../plaza-api/', location.href);
const wakaHome = new URL($('#home').getAttribute('href'), location.href);
const draftKey = 'waka-kokoro-draft-v26';
const form = $('#post-form');
const editor = $('#editor');
const state = {lang:new URL(location.href).searchParams.get('lang') === 'ja' ? 'ja':'ko',mode:'feed',next:null,notice:'',generation:0};
let account, editId, attachment, formNonce, feedRequest;
const t = name => copy[name]?.[state.lang === 'ja' ? 1:0] || name;
const stamp = time => new Intl.DateTimeFormat(state.lang,{dateStyle:'medium',timeStyle:'short'}).format(time);
const nonce = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2,'0')).join('');
const draft = {
  get(){try{return JSON.parse(sessionStorage.getItem(draftKey));}catch{return null;}},
  put(value){try{value?sessionStorage.setItem(draftKey,JSON.stringify(value)):sessionStorage.removeItem(draftKey);}catch{}}
};

function node(tag,text='',style='') {
  const result=document.createElement(tag);
  result.textContent=text;
  result.className=style;
  return result;
}
function say(key) {
  state.notice=key;
  $('#notice').textContent=key?t(key):'';
}
function error(code) { return Object.assign(new Error(code),{code}); }
async function api(path,method='GET',data,signal) {
  const init={method,signal,cache:'no-store',credentials:'same-origin'};
  if (method!=='GET') {
    init.headers={'Content-Type':'application/json'};
    init.body=JSON.stringify(data??{});
  }
  const response=await fetch(new URL(path,apiRoot),init);
  const json=await response.json();
  if (!response.ok) throw error(json.error||'unavailable');
  return json;
}
async function busy(button, action) {
  if (button.disabled) return;
  button.disabled=true;
  try { await action(); }
  catch (err) { if(err.name!=='AbortError')say(err.code||'unavailable'); }
  finally { button.disabled=false; }
}
function action(key,fn) {
  const button=node('button',t(key));
  button.type='button';
  button.addEventListener('click',()=>busy(button,fn));
  return button;
}
function options(select,keys,prompt,labels=t) {
  const old=select.value;
  select.replaceChildren();
  if (prompt) select.add(new Option(t(prompt),''));
  for (const key of keys) select.add(new Option(labels(key),key));
  if ([...select.options].some(option=>option.value===old)) select.value=old;
}
function translate() {
  const ja=state.lang==='ja';
  document.documentElement.lang=state.lang;
  document.title=t('title')+' · 和歌みくじ';
  document.querySelectorAll('[data-t]').forEach(item=>item.textContent=t(item.dataset.t));
  document.querySelectorAll('[data-lang]').forEach(item=>item.setAttribute('aria-pressed',String(item.dataset.lang===state.lang)));
  const home=new URL(wakaHome);
  if(ja)home.searchParams.set('lang','ja');
  $('#home').href=home;
  const support=$('#official-help');
  support.href=ja?'https://www.mhlw.go.jp/mamorouyokokoro/':'https://www.mentalhealth.go.kr/portal/main/index.do';
  support.textContent=ja?'厚生労働省「まもろうよ こころ」':'국가정신건강정보포털';
  options(form.elements.kind,types,'optional');
  options(form.elements.mood,moods,'optional');
  options(form.elements.visibility,['private','public']);
  options($('#kind-filter'),types,'all');
  $('#editor-heading').textContent=t(editId?'editing':'prompt');
  say(state.notice);
}
function formData() {
  const inputs=form.elements;
  return {nickname:inputs.nickname.value,body:inputs.body.value,title:inputs.title.value,
    kind:inputs.kind.value,mood:inputs.mood.value,lang:inputs.lang.value,visibility:inputs.visibility.value,
    allowReplies:inputs.allowReplies.checked,card:inputs.attach.checked?attachment?.deckId??null:null};
}
function showEditor(post=null,fromCard=null) {
  form.reset();
  const saved=post?null:draft.get();
  const values=post||saved||{nickname:account.nickname,lang:state.lang,visibility:'private',allowReplies:true};
  editId=post?.id;
  attachment=post?.card||fromCard||saved?.attachment;
  formNonce=saved?.nonce||nonce();
  for (const [key,value] of Object.entries(values)) {
    const input=form.elements.namedItem(key);
    if (input && key!=='nickname') {
      if (input.type==='checkbox') input.checked=Boolean(value);
      else input.value=value;
    }
  }
  form.elements.nickname.value=post?account.nickname:(values.nickname??account.nickname);
  form.elements.attach.checked=Boolean(post?.card||saved?.card);
  $('#attachment').hidden=!attachment;
  $('#card-name').textContent=attachment?attachment.number+' · '+attachment.author:'';
  $('#private-warning').hidden=post?.visibility!=='public';
  $('#editor-heading').textContent=t(post?'editing':'prompt');
  editor.hidden=false;
  updateEditor();
  form.elements.body.focus();
}
function updateEditor() {
  $('#count').textContent=[...form.elements.body.value].length+' / '+account.bodyLimit;
  $('#card-warning').hidden=!(attachment&&!attachment.public&&form.elements.attach.checked&&form.elements.visibility.value==='public');
}
function closeEditor(clear) {
  if (clear) {
    if (!editId) draft.put(null);
    const url=new URL(location.href);
    url.searchParams.delete('card');
    history.replaceState(null,'',url);
  }
  editor.hidden=true;
  editId=null;
  attachment=null;
}
function addReport(parent,route) {
  const details=node('details');
  const select=node('select');
  select.setAttribute('aria-label',t('reason'));
  options(select,reasons,'optional',key=>t(key==='privacy'?'privacyReport':key));
  details.append(node('summary',t('report')),select,action('report',async()=>{
    if (!select.value) throw error('invalid');
    await api(route,'POST',{reason:select.value});
    say('sent');
    details.open=false;
  }));
  parent.append(details);
}
function replyForm(route,refresh,reply) {
  const form=node('form');
  const input=node('textarea');
  input.setAttribute('aria-label',t('replyHint'));
  input.rows=3;
  input.required=true;
  input.maxLength=account.replyLimit*2;
  input.placeholder=t('replyHint');
  input.value=reply?.body||'';
  const submit=node('button',t(reply?'save':'send'),'primary');
  form.append(input,submit);
  let key=nonce();
  form.addEventListener('submit',event=>{
    event.preventDefault();
    busy(submit,async()=>{
      if ([...input.value].length>account.replyLimit) throw error('invalid');
      await api(route,reply?'PUT':'POST',{body:input.value,nonce:key});
      input.value='';
      key=nonce();
      if (reply) form.remove();
      await refresh();
    });
  });
  return form;
}
function thread(post,path) {
  const area=node('section','','thread');
  area.hidden=true;
  const list=node('div');
  const route=path+'/comments';
  let cursor;
  const more=action('more',()=>refresh(true));
  more.hidden=true;
  const show=action('replies',async()=>{
    area.hidden=!area.hidden;
    show.setAttribute('aria-expanded',String(!area.hidden));
    if(!area.hidden) await refresh();
  });
  show.textContent=t('replies')+' '+post.replies;
  show.setAttribute('aria-expanded','false');
  async function refresh(append=false) {
    const result=await api(route+(append&&cursor?'?before='+encodeURIComponent(cursor):''));
    if (!append) list.replaceChildren();
    for (const reply of result.items) {
      const item=node('article','','reply');
      item.append(node('p',(reply.nickname||t('anonymous'))+' · '+stamp(reply.created),'meta'),node('p',reply.body,'writing'));
      const ownPath=route+'/'+reply.id;
      if (reply.own) {
        if(post.allowReplies) item.append(action('edit',()=>{if(!item.querySelector('form'))item.append(replyForm(ownPath,refresh,reply));}));
        item.append(action('delete',async()=>{
          if (!confirm(t('confirmDelete'))) return;
          await api(ownPath,'DELETE');
          await refresh();
        }));
      } else addReport(item,ownPath+'/report');
      list.append(item);
    }
    cursor=result.next;
    more.hidden=!cursor;
  }
  area.append(list,more);
  if (!post.own&&post.allowReplies) area.append(replyForm(route,refresh));
  if (post.own&&post.unread) area.append(action('read',async()=>{await api(path+'/read','POST');await load();}));
  return {area,show};
}
function attachedCard(card) {
  const box=node('div','','card');
  const image=node('img');
  image.src='../'+card.image;
  image.alt='';
  image.loading='lazy';
  const label=node('div');
  const title=node('a','百人一首 '+card.number+' · '+card.author);
  const href=new URL(wakaHome);
  href.searchParams.set('view-card',card.deckId);
  href.searchParams.set('lang',state.lang);
  title.href=href;
  const quote=node('p',card.original);
  quote.lang='ja';
  label.append(title,quote);
  box.append(image,label);
  return box;
}
function letter(post) {
  const item=node('article','','paper');
  const path='posts/'+post.id;
  const meta=[post.nickname||t('anonymous'),stamp(post.created),post.kind&&t(post.kind),post.mood&&t(post.mood),
    post.own&&t(post.visibility),post.hidden&&t('hidden'),post.unread&&t('unread')+' '+post.unread];
  item.append(node('p',meta.filter(Boolean).join(' · '),'meta'));
  if (post.title) item.append(node('h3',post.title));
  const body=node('p',post.body,'writing');
  body.lang=post.lang;
  item.append(body);
  if(post.card) item.append(attachedCard(post.card));
  const row=node('div','','row');
  item.append(row);
  const visible=post.visibility==='public'&&!post.hidden;
  if (visible) {
    if(post.own) row.append(node('span',t('empathy')+' '+post.empathy,'meta'));
    else {
      const empathy=action('empathy',async()=>{
        const active=empathy.getAttribute('aria-pressed')!=='true';
        const result=await api(path+'/empathy','PUT',{active});
        empathy.setAttribute('aria-pressed',String(active));
        empathy.textContent=t('empathy')+' '+result.count;
        if (!active&&state.mode==='liked') await load();
      });
      empathy.setAttribute('aria-pressed',String(post.liked));
      empathy.textContent=t('empathy')+' '+post.empathy;
      row.append(empathy);
    }
    if(post.allowReplies||post.replies) {
      const discussion=thread(post,path);
      row.append(discussion.show);
      item.append(discussion.area);
    }
  }
  if(post.own) row.append(action('edit',()=>showEditor(post)),action('delete',async()=>{
    if (!confirm(t('confirmDelete'))) return;
    await api(path,'DELETE');
    await load();
  }));
  else {
    row.append(action('dismiss',async()=>{await api(path+'/dismiss','POST');await load();}),
      action('block',async()=>{if(confirm(t('confirmBlock'))){await api(path+'/block','POST');await load();}}));
    addReport(row,path+'/report');
  }
  return item;
}
function reportItem(report) {
  const item=node('article','','paper');
  item.append(node('p',t(report.reason==='privacy'?'privacyReport':report.reason)+' · '+stamp(report.created)+' · '+t(report.state),'meta'),
    node('p',report.excerpt??t('missingTarget'),'writing'));
  if (report.state!=='open') return item;
  const row=node('div','','row');
  for(const option of ['hide','delete','restrict','resolve']) {
    if(report.excerpt===null&&option!=='resolve') continue;
    row.append(action(option,async()=>{
      if(option==='delete'&&!confirm(t('confirmDelete'))) return;
      await api('moderation/'+report.id,'POST',{action:option});
      await load();
    }));
  }
  item.append(row);
  return item;
}
async function load(append=false) {
  if (!account) return;
  feedRequest?.abort();
  feedRequest=new AbortController();
  const generation=++state.generation;
  const mod=state.mode==='moderation';
  $('#feed-title').textContent=t(state.mode);
  $('#filters').hidden=mod;
  const mine=state.mode==='mine'||state.mode==='private';
  $('#date-label').hidden=!mine;
  for (const button of modeButtons) button.setAttribute('aria-pressed',String(button.dataset.mode===state.mode));
  const filters=new URLSearchParams({mode:state.mode,kind:$('#kind-filter').value,lang:$('#lang-filter').value});
  const date=$('#date-filter').value;
  if(mine&&date){
    const day=new Date(date+'T00:00:00');
    filters.set('from',day.valueOf());
    day.setDate(day.getDate()+1);
    filters.set('to',day.valueOf());
  }
  if (append&&state.next) filters.set('before',state.next);
  try {
    const result=await api(mod?'moderation':'posts?'+filters,'GET',undefined,feedRequest.signal);
    if(generation!==state.generation) return;
    const feed=$('#feed');
    if(!append)feed.replaceChildren();
    if(!append&&!result.items.length)feed.append(node('p',t(mod?'noneReports':state.mode==='feed'?'empty':'none'),'paper'));
    for(const item of result.items)feed.append(mod?reportItem(item):letter(item));
    if(mod&&result.history.length){
      const history=node('section','','paper');
      history.append(node('h3',t('history')));
      for(const item of result.history)history.append(node('p',stamp(item.created)+' · '+t(item.action),'meta'));
      feed.append(history);
    }
    state.next=result.next;
    $('#more').hidden=!state.next;
  }catch(err){
    if(err.name==='AbortError'||state.generation!==generation)return;
    say(err.code||'unavailable');
    if(!append) $('#feed').replaceChildren(action('retry',()=>load()));
  }
}
function clearSession() {
  account=null;
  draft.put(null);
  closeEditor(true);
  feedRequest?.abort();
  $('#feed').replaceChildren();
  $('#plaza').hidden=true;
  $('#gate').hidden=false;
}
async function boot() {
  try {
    account=await api('me');
    $('#gate').hidden=true;
    $('#plaza').hidden=false;
    for(const element of $('#plaza').children) if(element.tagName!=='DETAILS')element.hidden=false;
    editor.hidden=true;
    modeButtons.find(button=>button.dataset.mode==='moderation').hidden=!account.moderator;
    form.elements.body.maxLength=account.bodyLimit*2;
    const card=new URL(location.href).searchParams.get('card');
    say('');
    if(card&&/^[0-9]{1,3}$/.test(card)) showEditor(null,await api('card?id='+card));
    else if(draft.get()) showEditor();
    await load();
  }catch(err){
    if (err.code==='restricted') {
      $('#gate').hidden=true;
      $('#plaza').hidden=false;
      for(const element of $('#plaza').children) if(element.tagName!=='DETAILS')element.hidden=true;
    } else {
      $('#gate').hidden=false;
      $('#plaza').hidden=true;
    }
    say(err.code==='session'?'':err.code||'unavailable');
  }
}
$('#login').addEventListener('submit',event=>{
  event.preventDefault();
  const login=event.currentTarget;
  busy(login.querySelector('button'),async()=>{
    await api('session','POST',{invite:login.elements.invite.value});
    login.reset();
    await boot();
  });
});
form.addEventListener('input',()=>{
  updateEditor();
  if(!editId) draft.put({...formData(),attachment,nonce:formNonce});
});
form.addEventListener('submit',event=>{
  event.preventDefault();
  busy(form.querySelector('.primary'),async()=>{
    const {nickname,...post}=formData();
    if ([...post.body].length>account.bodyLimit) throw error('invalid');
    if (nickname!==account.nickname) {
      await api('profile','PUT',{nickname});
      account.nickname=nickname;
    }
    await api(editId?'posts/'+editId:'posts',editId?'PUT':'POST',{...post,nonce:formNonce});
    closeEditor(true);
    state.mode=post.visibility==='private'?'private':'mine';
    say('saved');
    await load();
  });
});
$('#compose').addEventListener('click',()=>editor.hidden?showEditor():form.elements.body.focus());
$('#cancel').addEventListener('click',()=>closeEditor(false));
$('#refresh').addEventListener('click',()=>load());
$('#more').addEventListener('click',event=>busy(event.currentTarget,()=>load(true)));
$('#logout').addEventListener('click',event=>busy(event.currentTarget,async()=>{await api('logout','POST');clearSession();say('');}));
$('#delete-account').addEventListener('click',event=>busy(event.currentTarget,async()=>{
  if(!confirm(t('confirmAccount')))return;
  await api('me','DELETE',{confirm:true});
  clearSession();
  say('saved');
}));
for(const selector of ['#kind-filter','#lang-filter','#date-filter']) $(selector).addEventListener('change',()=>load());
for(const button of modeButtons) button.addEventListener('click',()=>{state.mode=button.dataset.mode;load();});
document.querySelectorAll('[data-lang]').forEach(button=>button.addEventListener('click',()=>{
  state.lang=button.dataset.lang;
  const url=new URL(location.href);
  url.searchParams.set('lang',state.lang);
  history.replaceState(null,'',url);
  translate();
  load();
}));
addEventListener('pagehide',()=>feedRequest?.abort());
translate();
boot();
