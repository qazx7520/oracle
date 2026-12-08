'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const web = path.join(root, 'dist/mobile');
execFileSync(process.execPath, [path.join(__dirname, 'build.cjs')]);

const config = require('../capacitor.config.json');
assert.equal(config.server.appStartPath, '/oracle/index.html');
assert.equal(config.server.url, undefined);
const appHtml = fs.readFileSync(path.join(web, 'oracle/index.html'), 'utf8');
assert.match(appHtml, /Content-Security-Policy/);
assert.doesNotMatch(appHtml, /<script[^>]+src="https?:|<link[^>]+href="https?:/i);
assert.equal(fs.existsSync(path.join(web, 'oracle/plaza')), false);
for (let id = 1; id <= 100; id++) {
  const card = 'cards/card_' + String(id).padStart(3, '0') + '.webp';
  assert.ok(fs.readFileSync(path.join(root, card)).equals(fs.readFileSync(path.join(web, 'oracle', card))), card);
}
console.log('PASS: local entry, offline policy, and 100 byte-identical card images');

async function acceptance() {
  if (!process.env.WAKA_PLAYWRIGHT_PATH) {
    console.log('SKIP: set WAKA_PLAYWRIGHT_PATH to run the browser acceptance tests');
    return;
  }
  const { chromium } = require(process.env.WAKA_PLAYWRIGHT_PATH);
  const mime = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css',
    '.svg':'image/svg+xml', '.webp':'image/webp', '.png':'image/png', '.mp3':'audio/mpeg' };
  const server = http.createServer((req, res) => {
    const file = path.join(web, new URL(req.url, 'http://localhost').pathname);
    if (!file.startsWith(web + '/') || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, {'Content-Type':mime[path.extname(file)] || 'application/octet-stream'});
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  let browser;
  try {
    browser = await chromium.launch({
      executablePath: process.env.WAKA_CHROMIUM || undefined,
      args: ['--no-sandbox']
    });
    const page = await browser.newPage({viewport:{width:390,height:844}, isMobile:true, hasTouch:true, reducedMotion:'reduce'});
    page.setDefaultTimeout(5000);
    const errors = [];
    const remote = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      const url = route.request().url();
      if (url.startsWith(origin + '/')) return route.continue();
      remote.push(url);
      return route.abort();
    });
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'onLine', { get: () => false });
      if (!localStorage.getItem('waka-oracle-collection-v4')) {
        localStorage.setItem('waka-oracle-collection-v4', JSON.stringify({owned:[12],records:[]}));
      }
    });
    await page.goto(origin + '/oracle/index.html');
    const $ = selector => page.locator(selector);
    const tab = name => $('.app-tabs [data-goto="' + name + '"]').click();
    await $('#recommend-input-title').waitFor();
    assert.match(await $('#recommend-input-title').innerText(), /오늘 무슨 일이 있었나요/);
    assert.equal(await $('.app-tabs button').count(), 4);
    const screenshots = process.env.WAKA_APP_SCREENSHOTS;
    if (screenshots) {
      fs.mkdirSync(screenshots, {recursive:true});
      await page.screenshot({path:path.join(screenshots,'android-waka.jpg'),quality:90});
    }
    assert.deepEqual(await page.evaluate(() => {
      const sorted = values => [...new Set(values)].sort((a,b) => a-b);
      return [sorted(wakaDatabase.map(w => w.deckId)), sorted(wakaDatabase.map(w => Number(w.number)))];
    }), Array(2).fill(Array.from({length:100}, (_, index) => index + 1)));
    assert.equal(await $('[data-mood]').count(), 8);
    await $('[data-mood="설렘"]').click();
    assert.equal(await $('#ritual-page').isVisible(), false);
    await $('#mood-confirm').click();
    await $('#ritual-page').waitFor();
    await $('#ritual-back').click();

    const sentence = '유학은 기대되는데 가족이 보고 싶어';
    await $('#recommend-input').fill(sentence);
    await $('#recommend-submit').click();
    await $('#card-scene').click();
    await $('#recommend-reason').waitFor();
    assert.equal(await page.evaluate(() => currentWaka.deckId), 12);
    assert.match(await $('#recommend-reason-copy').innerText(), /가족|그리움|보고 싶/);
    assert.equal(await $('.recommend-grid > *').count(), 4);
    const ruby = $('#ritual-result [data-furigana-toggle]');
    if (await ruby.getAttribute('aria-pressed') === 'false') await ruby.click();
    assert.ok(await $('#poem-original rt').count() > 0, 'furigana rendered');
    const [image] = await Promise.all([
      page.waitForEvent('download'), $('#download-current-card').click()
    ]);
    assert.match(image.suggestedFilename(), /012\.webp$/);
    assert.ok(fs.readFileSync(await image.path()).equals(fs.readFileSync(path.join(root,'cards/card_012.webp'))));
    await $('#ritual-back').click();

    await tab('mind');
    if (screenshots) {
      await page.waitForFunction(() => scrollY === 0);
      await page.addStyleTag({content:'.toast { display:none !important }'});
      await page.screenshot({path:path.join(screenshots,'android-mind.jpg'),quality:90,animations:'disabled'});
    }
    const formats = await $('#app-diary-type option').evaluateAll(items => items.map(item => item.value));
    assert.deepEqual(formats, ['poem','diary','short','reflection','free']);
    for (const format of formats) {
      await $('#app-diary-type').selectOption(format);
      await $('#diary-body').fill('나만의 기록 ' + format + '\n두 번째 줄');
      await $('#diary-form [type=submit]').click();
    }
    await page.reload();
    await tab('mind');
    assert.deepEqual(await page.evaluate(() => getEntries().map(row => row.type)), formats.slice().reverse());
    assert.match(await $('#diary-section').innerText(), /나만의 기록 poem/);
    assert.equal(await page.evaluate(input => Object.values(localStorage).join('').includes(input), sentence), false);

    await $('.app-settings').click();
    await $('#app-guide').click();
    await $('#waka-guide-layer').waitFor();
    assert.match(await $('#waka-guide-layer').innerText(), /나의 마음에 기록 남기기/);
    await $('#waka-guide-close').click();
    await $('#app-go-transfer').click();
    const backup = {format:'waka-oracle-collection',version:1,owned:[97],records:[],favorites:[97]};
    await $('#waka-transfer-file').setInputFiles({
      name:'transfer.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(backup))
    });
    await page.waitForFunction(() => document.querySelector('#waka-transfer-status').dataset.outcome === 'restored');
    assert.equal(await page.evaluate(() => loadCollection().owned.includes(97)), true);
    const [transfer] = await Promise.all([page.waitForEvent('download'), $('#waka-transfer-export').click()]);
    const exported = JSON.parse(fs.readFileSync(await transfer.path(), 'utf8'));
    assert.ok(exported.owned.includes(97) && exported.favorites.includes(97));

    await $('.app-settings').click();
    await $('#view-settings [data-select-lang=ja]').click();
    await tab('demo');
    assert.match(await $('#recommend-input-title').innerText(), /今日はどんなことがありましたか/);
    for (const text of ['留学が楽しみだけど、家族に会いたい', '새 생활은 기대되지만、家族に会いたい']) {
      await $('#recommend-input').fill(text);
      await $('#recommend-submit').click();
      await $('#card-scene').click();
      await $('#recommend-reason').waitFor();
      if (await $('#new-card-unlock').isVisible()) await $('#unlock-continue').click();
      assert.match(await $('#recommend-reason-copy').innerText(), /[\p{Script=Hiragana}]/u);
      await $('#ritual-back').click();
    }
    for (const width of [320,390,768,1440]) {
      await page.setViewportSize({width,height:844});
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'draw layout at ' + width);
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(remote, []);
    console.log('PASS: offline Korean, Japanese and mixed recommendations, mood confirmation, card flip, four suggestions, image export, journal persistence, and collection/favorite transfer');
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
}
acceptance().catch(error => { console.error(error); process.exitCode = 1; });
