'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {chromium}=require(process.env.WAKA_PLAYWRIGHT_PATH||'playwright');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'waka-performance-'));
const children=[];
const root=path.resolve(__dirname,'..');

async function start(flag){
  const child=spawn(process.env.WAKA_PYTHON||'python3',['plaza/server.py','--port','0','--db',path.join(temp,'plaza.sqlite')],
    {cwd:root,env:{...process.env,WAKA_PLAZA:flag},stdio:['ignore','pipe','inherit']});
  children.push(child);
  const [data]=await once(child.stdout,'data');
  return data.toString().trim();
}

async function measure(browser,url){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  try{
    const cdp=await page.context().newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
    await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:93750});
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
    await page.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
    await page.addInitScript(()=>{
      localStorage.setItem('waka-oracle-music-enabled','false');
      window.wakaPaint={lcp:0,cls:0};
      new PerformanceObserver(list=>{
        for(const item of list.getEntries())window.wakaPaint.lcp=item.startTime;
      }).observe({type:'largest-contentful-paint',buffered:true});
      new PerformanceObserver(list=>{
        for(const item of list.getEntries())if(!item.hadRecentInput)window.wakaPaint.cls+=item.value;
      }).observe({type:'layout-shift',buffered:true});
    });
    await page.goto(url,{waitUntil:'load'});
    await page.locator('#view-presentation').waitFor();
    await page.waitForTimeout(1000);
    const stats=await page.evaluate(()=>{
      const resources=performance.getEntriesByType('resource');
      const navigation=performance.getEntriesByType('navigation')[0];
      return {fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime,lcp:wakaPaint.lcp,
        cls:wakaPaint.cls,bytes:resources.reduce((value,entry)=>value+entry.transferSize,navigation.transferSize),
        plazaRequests:resources.filter(entry=>entry.name.includes('plaza-api')||entry.name.endsWith('/plaza.js')).length};
    });
    assert(stats.fcp&&stats.lcp);
    assert.equal(stats.plazaRequests,0);
    return stats;
  }finally{await page.close();}
}

(async()=>{
  let browser;
  try{
    const off=await start('0'),on=await start('1');
    browser=await chromium.launch({executablePath:process.env.WAKA_BROWSER_PATH,args:['--no-sandbox']});
    const samples={off:[],on:[]};
    for(let round=0;round<3;round++){
      for(const [key,url] of (round%2?[['on',on],['off',off]]:[['off',off],['on',on]])){
        const sample=await measure(browser,url);
        samples[key].push(sample);
        console.log(key,JSON.stringify(sample));
      }
    }
    const median=rows=>Object.fromEntries(Object.keys(rows[0]).map(key=>[key,rows.map(row=>row[key]).sort((a,b)=>a-b)[1]]));
    console.log(JSON.stringify({median:{off:median(samples.off),on:median(samples.on)},samples}));
  }finally{
    if(browser)await browser.close();
    for(const child of children)if(child.exitCode===null){child.kill();await once(child,'exit');}
    fs.rmSync(temp,{recursive:true,force:true});
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
