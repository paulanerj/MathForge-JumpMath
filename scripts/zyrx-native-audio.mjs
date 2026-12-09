/**
 * Isolated native audio probe. Vite dev serves the actual SoundEngine module;
 * no game state or production route is altered. Explicit API suspend/resume
 * is not a simulation of iOS calls or hardware audio-session interruptions.
 */
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
const pw=await import(pathToFileURL(path.resolve(process.env.ZYRX_PLAYWRIGHT_MODULE)).href);
const base='http://127.0.0.1:3001';
const report=[];
for(const name of ['chromium','webkit']){
 const browser=await pw[name].launch({headless:true});
 const page=await browser.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const item={browser:name,cycles:0,errors};
 try{
  await page.route(base+'/__audio_qualification',route=>route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><button id="action">Run native audio test</button>'}));
  await page.goto(base+'/__audio_qualification');
  await page.evaluate(async()=>{
   const {SoundEngine}=await import('/src/audio/SoundEngine.ts');
   window.probe={result:null,engine:null,contexts:[]};
   document.querySelector('#action').addEventListener('click',()=>{
    const engine=new SoundEngine();window.probe.engine=engine;engine.init();engine.resume();window.probe.contexts.push(engine.ctx);
   });
  });
  for(let cycle=0;cycle<Number(process.env.ZYRX_AUDIO_CYCLES||25);cycle++){
   await page.click('#action');
   await page.waitForFunction(()=>window.probe.engine.ctx?.state==='running',{},{timeout:8000});
   const initial=await page.evaluate(()=>window.probe.engine.resourceCounts());
   assert.equal(initial.bedOscillators,3);
   await page.evaluate(()=>{const a=window.probe.engine;for(let i=0;i<20;i++){a.play('motion.depart');a.play('math.resolve');a.play('pressure.tick');}});
   const live=await page.evaluate(()=>window.probe.engine.resourceCounts());assert.ok(live.voices>0);
   await page.waitForFunction(()=>window.probe.engine.resourceCounts().voices===0,{},{timeout:8000});
   await page.evaluate(()=>window.probe.engine.suspend());
   await page.waitForFunction(()=>window.probe.engine.ctx.state==='suspended',{},{timeout:8000});
   await page.evaluate(()=>{const a=window.probe.engine;a.play('motion.depart');});
   assert.equal(await page.evaluate(()=>window.probe.engine.resourceCounts().voices),0);
   await page.evaluate(()=>window.probe.engine.resume());
   await page.waitForFunction(()=>window.probe.engine.ctx.state==='running',{},{timeout:8000});
   await page.evaluate(()=>{const a=window.probe.engine;a.suspend();a.resume();});
   await page.waitForTimeout(150);
   await page.waitForFunction(()=>window.probe.engine.ctx.state==='running',{},{timeout:8000});
   await page.evaluate(()=>{const a=window.probe.engine;a.play('motion.depart');a.dispose();});
   await page.waitForFunction(()=>window.probe.contexts.at(-1).state==='closed',{},{timeout:8000});
   assert.deepEqual(await page.evaluate(()=>window.probe.engine.resourceCounts()),{voices:0,bedOscillators:0,bedNodes:0,buses:0,hasContext:false});
   item.cycles++;
  }
  assert.deepEqual(errors,[]);item.status='PASS';
 }catch(e){item.status='FAIL';item.error=String(e);}
 finally{report.push(item);await browser.close();}
}
console.log('ZYRX_NATIVE_AUDIO '+JSON.stringify(report));
if(report.some(x=>x.status!=='PASS'))process.exitCode=1;
