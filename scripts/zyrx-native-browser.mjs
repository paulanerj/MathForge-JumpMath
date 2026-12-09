/**
 * Run against a locally served production build. Playwright is installed into
 * a separate qualification directory, never into the game dependency graph.
 * Output is evidence for review, not a physical-device certification.
 */
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const modulePath=process.env.ZYRX_PLAYWRIGHT_MODULE;
if(!modulePath)throw Error('Set ZYRX_PLAYWRIGHT_MODULE to the installed playwright/index.mjs');
const pw=await import(pathToFileURL(path.resolve(modulePath)).href);
const base=process.env.ZYRX_TEST_URL||'http://127.0.0.1:3000';
const output=process.env.ZYRX_BROWSER_OUTPUT||'artifacts/zyrx-browser';
mkdirSync(output,{recursive:true});
const report=[];
const routes={
 safe:'/?reviewMode=1&transport=1&level=ravine&profile=safe',
 pressure:'/?reviewMode=1&transport=1&level=tower&profile=pressure&start=ride',
 material:'/?reviewMode=1&architectureLab=1',
 gravity:'/?reviewMode=1&gravityCourse=1&test=push'
};
const percentiles=values=>{
 const a=[...values].sort((x,y)=>x-y);
 const p=q=>a[Math.min(a.length-1,Math.ceil(a.length*q)-1)];
 return {samples:a.length,median:p(.5),p95:p(.95),p99:p(.99),max:a.at(-1)};
};
async function waitText(locator,pattern,ms=20000){
 const deadline=Date.now()+ms;
 while(Date.now()<deadline){const t=await locator.textContent({timeout:2000});if(pattern.test(t||''))return t;await new Promise(r=>setTimeout(r,40));}
 throw Error('Text not reached: '+pattern);
}
async function canvasCheck(page){
 const result=await page.locator('canvas').first().evaluate(c=>{
  const ctx=c.getContext('2d'),r=c.getBoundingClientRect();
  const d=ctx.getImageData(0,0,c.width,c.height).data,colors=new Set();
  for(let i=0;i<d.length;i+=4*113){colors.add(d[i]+','+d[i+1]+','+d[i+2]+','+d[i+3]);}
  return {width:c.width,height:c.height,cssWidth:r.width,cssHeight:r.height,colors:colors.size};
 });
 assert.ok(result.width>0&&result.height>0&&result.cssWidth>0&&result.cssHeight>0&&result.colors>8,JSON.stringify(result));
 return result;
}
async function answer(page,correct){
 // Read equation and enabled numeric controls atomically in the live DOM.
 // A previous boarding/exit button is not evidence that math is ready.
 const deadline=Date.now()+22000;
 while(Date.now()<deadline){
  const frame=await page.evaluate(()=>({text:document.querySelector('.tr-objective')?.firstChild?.textContent||'',choices:[...document.querySelectorAll('.tr-actions button:not(:disabled)')].map(b=>b.textContent.trim()).filter(t=>/^-?\d+$/.test(t))}));
  const sum=frame.text.match(/(-?\d+)\s*\+\s*\?\s*=\s*(-?\d+)/);
  const skip=frame.text.match(/(-?\d+)\s*([+−-])\s*(\d+)\s*=\s*\?/);
  const value=sum?Number(sum[2])-Number(sum[1]):skip?Number(skip[1])+(skip[2]==='+'?1:-1)*Number(skip[3]):NaN;
  if(Number.isFinite(value)&&frame.choices.length===3){
   const target=frame.choices.find(t=>(Number(t)===value)===correct);
   assert.ok(target!==undefined,'No matching numeric choice');
   await page.locator('.tr-actions').getByRole('button',{name:target,exact:true}).tap({timeout:1500});return;
  }
  await page.waitForTimeout(40);
 }
 throw Error('Actionable numerical equation and three choices never appeared');
}
const cycles=Number(process.env.ZYRX_ENDURANCE_CYCLES||100);
assert.ok([30,100,500].includes(cycles));
for(const browserName of ['chromium','webkit']){
 const browser=await pw[browserName].launch({headless:true});
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const item={browser:browserName,version:browser.version(),checks:[],screenshots:[],frames:null};
 const shot=async name=>{const filename=browserName+'-'+name+'.png';await page.screenshot({path:path.join(output,filename)});item.screenshots.push(filename);};
 try{
  await page.goto(base+routes.safe);await page.locator('.tr-actions button').first().waitFor();
  await page.getByRole('button',{name:'Toggle diagnostics'}).click();
  await page.getByRole('button',{name:'Pause',exact:true}).click();
  const diag=page.locator('.tr-diagnostics'),before=await diag.textContent();
  await page.waitForTimeout(350);assert.equal(await diag.textContent(),before);
  item.checks.push('pause preserves time');
  await shot('safe-portrait');item.checks.push(await canvasCheck(page));
  await page.setViewportSize({width:844,height:390});await page.waitForTimeout(150);item.checks.push(await canvasCheck(page));await shot('safe-landscape');
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'Resume',exact:true}).click();
  await answer(page,false);await waitText(page.locator('.tr-feedback'),/Try another number/);
  await page.locator('.tr-actions button').first().waitFor();
  await answer(page,true);await page.getByRole('button',{name:'Departure dock',exact:true}).waitFor();
  await page.getByRole('button',{name:'Departure dock',exact:true}).click();
  await page.getByRole('button',{name:'Board ferry',exact:true}).click({timeout:22000});
  await page.getByRole('button',{name:'Disembark',exact:true}).click({timeout:22000});
  await page.locator('.tr-actions button').first().waitFor();await answer(page,true);
  await page.locator('.tr-actions').getByRole('button',{name:'Exit',exact:true}).click({timeout:4000});
  await page.locator('.tr-complete').waitFor();await shot('safe-complete');item.checks.push('full safe route, wrong and correct answers');
  await page.goto(base+routes.pressure);await page.getByRole('button',{name:'Toggle diagnostics'}).click();
  await waitText(page.locator('.tr-diagnostics'),/recover/,22000);await shot('pressure-recovery');
  // A recovery boarding window is deliberately narrow. Use a real touch
  // action and retry a missed opportunity on a later carrier cycle, as a
  // human can. Never force a click or modify simulation/decision time.
  let boarded=false;const boardingAttempts=[];
  for(let attempt=0;attempt<4&&!boarded;attempt++){
   try{
    const lift=page.getByRole('button',{name:'Board lift',exact:true});
    await lift.waitFor({state:'visible',timeout:30000});
    const hit=await lift.evaluate(el=>{const r=el.getBoundingClientRect();const target=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {width:r.width,height:r.height,x:r.x,y:r.y,hit:target?.tagName,own:target===el||el.contains(target)};});
    boardingAttempts.push(hit);
    await lift.tap({timeout:900});
    await waitText(page.locator('.tr-diagnostics'),/ride/,4000);
    boarded=true;
   }catch(e){boardingAttempts.push({retry:String(e).slice(0,350)});}
  }
  item.boardingAttempts=boardingAttempts;assert.ok(boarded,'Recovery boarding never accepted a real touch');
  await page.locator('.tr-actions button').first().waitFor({timeout:22000});await answer(page,true);
  await page.locator('.tr-actions').getByRole('button',{name:'Exit',exact:true}).click({timeout:4000});await page.locator('.tr-complete').waitFor();
  item.checks.push('forced departure, lower catch, reboard and completion');
  await page.goto(base+routes.material);await page.locator('canvas').first().waitFor();
  await page.getByRole('button',{name:'Play motion'}).click();
  const intervals=await page.evaluate(()=>new Promise(resolve=>{let last=null;const values=[];function f(t){if(last!==null)values.push(t-last);last=t;if(values.length>=120)resolve(values);else requestAnimationFrame(f);}requestAnimationFrame(f);}));
  item.frames=percentiles(intervals);await page.getByRole('button',{name:'Pause motion'}).click();await shot('materials');item.checks.push(await canvasCheck(page));
  await page.goto(base+routes.gravity);await page.getByRole('button',{name:'Sound off'}).click();await page.getByRole('button',{name:'Sound on'}).click();
  await page.getByRole('button',{name:'Run',exact:true}).click();
  await waitText(page.locator('.gc-result'),/Caught|Plasma caught/,15000);await shot('gravity-result');item.checks.push('gravity run and audio toggle smoke');
  // Real browser resource endurance: repeated React session reconstruction
  // and actual correct selections. Chromium additionally exposes CDP heap
  // and DOM counters; WebKit has no comparable CDP metric.
  await page.goto(base+routes.safe);await page.locator('.tr-actions button').first().waitFor();
  const cdp=browserName==='chromium'?await context.newCDPSession(page):null;
  const samples=[];
  const measure=async cycle=>{
   const dom=await page.evaluate(()=>({elements:document.querySelectorAll('*').length,canvases:document.querySelectorAll('canvas').length}));
   if(cdp){await cdp.send('HeapProfiler.collectGarbage');const heap=await cdp.send('Runtime.getHeapUsage');const counters=await cdp.send('Memory.getDOMCounters');samples.push({cycle,...dom,heapBytes:heap.usedSize,...counters});}
   else samples.push({cycle,...dom});
  };
  for(let i=0;i<cycles;i++){
   await answer(page,true);
   await page.getByRole('button',{name:'Departure dock',exact:true}).waitFor({timeout:5000});
   await page.getByRole('button',{name:'Replay',exact:true}).click();
   await page.locator('.tr-actions button').first().waitFor({timeout:5000});
   if(i===4||(i+1)%25===0||i===cycles-1)await measure(i+1);
  }
  assert.ok(samples.every(s=>s.canvases===1));
  assert.ok(Math.max(...samples.map(s=>s.elements))-Math.min(...samples.map(s=>s.elements))<=12,'DOM accumulation');
  if(cdp){
   const delta=samples.at(-1).heapBytes-samples[0].heapBytes;
   assert.ok(delta<8*1024*1024,'post-GC heap growth >8 MiB');
   assert.ok(samples.at(-1).jsEventListeners-samples[0].jsEventListeners<=30,'listener accumulation');
   await cdp.detach();
  }
  item.endurance={cycles,samples,scope:'real correct jump + session replay; Chromium post-GC heap, DOM and listener counters; WebKit DOM only'};
  item.checks.push(cycles+' native session rebuilds');
  assert.deepEqual(errors,[]);item.status='PASS';
 }catch(error){item.status='FAIL';item.error=String(error);await shot('failure').catch(()=>{});}
 finally{item.errors=errors;report.push(item);await context.close();await browser.close();writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2));}
}
console.log('ZYRX_NATIVE_BROWSER '+JSON.stringify(report));
if(report.some(r=>r.status!=='PASS'))process.exitCode=1;
