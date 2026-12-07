'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {execFileSync,spawn}=require('node:child_process');
const {once}=require('node:events');
const kind=process.env.WAKA_BROWSER||'chromium';
const engine=require(process.env.WAKA_PLAYWRIGHT_PATH||'playwright')[kind];
const root=path.resolve(__dirname,'..');
const evidence=process.env.WAKA_EVIDENCE_DIR;
const py=process.env.WAKA_PYTHON||'python3';
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'waka-rebuild-'));
const db=path.join(temp,'qa.sqlite');
const invite=(role='member')=>execFileSync(py,['plaza/server.py','invite','--role',role,'--db',db],{cwd:root,encoding:'utf8'}).trim();

async function run() {
  const server=spawn(py,['plaza/server.py','serve','--port','0','--db',db],
    {cwd:root,env:{...process.env,WAKA_PLAZA:'1',WAKA_APPROVED_CARDS:''},stdio:['ignore','pipe','inherit']});
  let browser;
  try {
    const [out]=await once(server.stdout,'data');
    const base=out.toString().trim();
    const plaza=base+'plaza/';
    browser=await engine.launch({executablePath:process.env.WAKA_BROWSER_PATH,args:kind==='chromium'?['--no-sandbox']:[]});
    const errors=[],requests=[];
    async function page(width=390) {
      const result=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce',hasTouch:width<500});
      result.setDefaultTimeout(7000);
      result.on('pageerror',e=>errors.push(e.message));
      result.on('dialog',dialog=>dialog.accept());
      result.on('request',r=>requests.push(r.url()));
      await result.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
      await result.addInitScript(()=>{
        localStorage.setItem('waka-oracle-music-enabled','false');
        if(sessionStorage.getItem('waka-v26-fixture'))return;
        sessionStorage.setItem('waka-v26-fixture','1');
        localStorage.setItem('waka-oracle-collection-v4',JSON.stringify({owned:[1],records:[]}));
        localStorage.setItem('waka-mikuji-favorite-cards-v1','[1]');
      });
      return result;
    }
    async function snapshot(page,name) {
      if(!evidence)return;
      fs.mkdirSync(evidence,{recursive:true});
      await page.screenshot({path:path.join(evidence,name+'.jpg'),type:'jpeg',quality:87,fullPage:true});
    }
    async function login(page,role) {
      await page.locator('#gate').waitFor();
      await page.locator('#login input').fill(invite(role));
      await page.locator('#login button').click();
      await page.locator('#plaza').waitFor();
    }
    const a=await page(),b=await page(1440),m=await page(1024);
    await a.goto(base);
    await a.locator('#view-presentation h1').waitFor();
    assert(requests.every(url=>!url.includes('plaza-api')&&!url.endsWith('plaza.js')));
    const shortcuts=a.locator('.fantasy-shortcuts-grid .fantasy-shortcut');
    assert.equal(await shortcuts.count(),3);
    await shortcuts.nth(1).click();
    assert.equal(await a.locator('#archive-filter').inputValue(),'작품순');
    assert.equal(await a.locator('#collection-grid .archive-card').count(),100);
    const search=a.locator('#archive-search');
    await search.fill('０１１');
    assert.equal(await a.locator('#collection-grid .archive-card').count(),1);
    assert.match(await a.locator('#collection-grid .archive-card').innerText(),/제11수/);
    await search.fill('☺no-match');
    assert.match(await a.locator('.waka-favorite-empty').innerText(),/검색 결과가 없습니다/);
    await search.fill('');
    assert.equal(await a.locator('#collection-grid .archive-card').count(),100);
    await a.locator('#tab-btn-presentation').click();
    await shortcuts.first().click();
    assert.equal(await a.locator('#recommend-input-title').innerText(),'오늘 무슨 일이 있었나요?');
    assert(await a.locator('#mood-confirm').isDisabled());
    assert.equal(await a.locator('#recommend-recovery .mood-btn').count(),8);
    await a.locator('#tab-btn-collection').click();
    await a.locator('#archive-filter').selectOption('작품순');
    assert.equal(await a.locator('#collection-grid .archive-card').count(),100);
    await a.locator('#waka-transfer-title').click();
    const [backup]=await Promise.all([a.waitForEvent('download'),a.locator('#waka-transfer-export').click()]);
    assert.deepEqual(JSON.parse(fs.readFileSync(await backup.path(),'utf8')).favorites,[1]);
    await a.locator('#tab-btn-demo').click();
    await a.locator('[data-mood="설렘"]').click();
    assert.equal(await a.locator('#ritual-page').isVisible(),false);
    await a.locator('#mood-confirm').click();
    await a.locator('#card-scene').waitFor();
    await a.locator('#ritual-back').click();
    await a.locator('#recommend-input').fill('유학은 기대되는데 가족이 보고 싶어');
    await a.locator('#recommend-submit').click();
    await a.locator('#card-scene').click();
    await a.locator('#interpretation.visible').waitFor();
    if(await a.locator('#unlock-continue').isVisible())await a.locator('#unlock-continue').click();
    assert.equal(await a.locator('.recommend-grid .recommend-card:visible').count(),4);
    const ruby=a.locator('#ritual-page [data-furigana-toggle]');
    await ruby.click();
    assert(await a.locator('#poem-original rt').count()>0);
    await ruby.click();
    const [image]=await Promise.all([a.waitForEvent('download'),a.locator('#download-current-card').click()]);
    assert.equal(image.suggestedFilename(),'WAKA_ORACLE_012.webp');
    assert.deepEqual(fs.readFileSync(await image.path()),fs.readFileSync(path.join(root,'cards/card_012.webp')));
    await a.locator('[data-plaza-link=result]').click();
    assert.equal(new URL(a.url()).searchParams.get('card'),'12');
    await snapshot(a,'invite-ko-mobile');
    await login(a);
    const form=a.locator('#post-form');
    assert.equal(await form.locator('[name=body]').inputValue(),'');
    assert.equal(await form.locator('[name=attach]').isChecked(),false);
    await form.locator('[name=attach]').check();
    await form.locator('[name=title]').fill('나만의 와카 감상');
    await form.locator('[name=body]').fill('바람이 부는 밤의 기록입니다.');
    await snapshot(a,'composer-ko-mobile');
    await form.locator('button[type=submit], .primary').click();
    await a.locator('#feed').getByText('나만의 와카 감상').waitFor();
    const card=a.locator('#feed .card a');
    assert.match(await card.getAttribute('href'),/view-card=12/);
    await card.click();
    await a.locator('#card-detail-dialog[open]').waitFor();
    await a.goBack();
    await a.locator('[data-mode=private]').click();
    await a.locator('#feed').getByText('나만의 와카 감상').waitFor();

    await b.goto(plaza+'?lang=ja');
    await login(b);
    assert.equal(await b.locator('h1').textContent(),'こころの広場');
    assert.equal(await b.locator('#feed').getByText('나만의 와카 감상').count(),0);
    await a.locator('#compose').click();
    await form.locator('[name=title]').fill('달빛 아래에서');
    const message='달빛이 내려앉은 밤\n  오늘을 천천히 적어 봅니다.';
    await form.locator('[name=body]').fill(message);
    await form.locator('[name=visibility]').selectOption('public');
    const pattern='**/plaza-api/posts';
    const fail=route=>route.request().method()==='POST'?route.abort():route.continue();
    await a.route(pattern,fail);
    await form.locator('.primary').click();
    await a.locator('#notice').getByText(/연결이 원활하지/).waitFor();
    assert.equal(await form.locator('[name=body]').inputValue(),message);
    await a.unroute(pattern,fail);
    await a.reload();
    await form.locator('[name=body]').waitFor();
    assert.equal(await form.locator('[name=body]').inputValue(),message);
    await form.locator('.primary').click();
    await a.locator('#feed').getByText('달빛 아래에서').waitFor();
    await b.locator('#refresh').click();
    const letter=b.locator('#feed article').filter({hasText:'달빛 아래에서'});
    await letter.waitFor();
    await letter.getByRole('button',{name:'共感 0',exact:true}).click();
    await letter.getByRole('button',{name:'共感 1',exact:true}).waitFor();
    await b.reload();
    await letter.getByRole('button',{name:'共感 1',exact:true}).click();
    await letter.getByRole('button',{name:/応援のひとこと/}).click();
    await letter.locator('textarea').fill('あたたかい言葉をありがとうございます。');
    await letter.getByRole('button',{name:'応援を送る',exact:true}).click();
    await letter.getByText('あたたかい言葉をありがとうございます。',{exact:true}).waitFor();
    await snapshot(b,'feed-ja-desktop');
    await a.locator('#refresh').click();
    const own=a.locator('#feed article').filter({hasText:'달빛 아래에서'});
    await own.getByText(/새 응원 1/).waitFor();
    await own.getByRole('button',{name:/응원의 한마디/}).click();
    await own.getByRole('button',{name:'읽음으로 표시'}).click();
    await own.getByText(/새 응원 1/).waitFor({state:'detached'});

    await letter.locator('.row details summary').first().click();
    await letter.locator('.row details select').first().selectOption('other');
    await letter.locator('.row details button').first().click();
    await b.locator('#notice').getByText('送信しました。').waitFor();
    await m.goto(plaza);
    await login(m,'moderator');
    await m.locator('[data-mode=moderation]').click();
    const report=m.locator('#feed article').filter({hasText:'달빛이 내려앉은 밤'});
    await report.waitFor();
    await snapshot(m,'moderation-ko-desktop');
    await report.getByRole('button',{name:'숨김 처리'}).click();
    await m.locator('#feed').getByText('운영 조치 이력').waitFor();
    await b.locator('#refresh').click();
    await letter.waitFor({state:'detached'});

    await b.locator('[data-t=account]').click();
    await b.locator('#delete-account').click();
    await b.locator('#gate').waitFor();
    for(const width of [320,390,768,1440]){
      const p=await page(width);
      await p.goto(base+'?lang=ja');
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
      const plazaLink=p.locator('#launch-plaza-shortcut');
      assert.equal(await plazaLink.locator('strong').textContent(),'こころの広場');
      await plazaLink.click();
      assert.equal(new URL(p.url()).searchParams.get('lang'),'ja');
      await p.getByRole('heading',{name:'こころの広場',exact:true}).waitFor();
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
      await p.close();
    }
    assert.deepEqual(errors,[]);
    console.log('PASS shared plaza, network draft recovery, attachments, private posts, account deletion, moderation, KO/JA and 320–1440px');
    console.log('PASS existing Waka moods, confirmation, recommendation, furigana, four slots, and exact WebP download');
  } finally {
    if(browser)await browser.close();
    if(server.exitCode===null){server.kill();await once(server,'exit');}
    fs.rmSync(temp,{recursive:true,force:true});
  }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
