/**
 * Compare the same deterministic, paused review fixtures in two exact builds.
 * Same browser and viewport only; owner visual approval is a separate gate.
 */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const pw=await import(pathToFileURL(path.resolve(process.env.ZYRX_PLAYWRIGHT_MODULE)).href);
const root=process.env.ZYRX_VISUAL_OUTPUT||'artifacts/zyrx-visual';
mkdirSync(root,{recursive:true});
const routes={
 material:'/?reviewMode=1&architectureLab=1',
 original:'/?reviewMode=1&gravityCourse=1&test=push&architecture=0',
 jade:'/?reviewMode=1&gravityCourse=1&test=push',
 plasma:'/?reviewMode=1&gravityCourse=1&test=plasma&architecture=0'
};
const report=[];
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
for(const browserName of ['chromium','webkit']){
 const browser=await pw[browserName].launch({headless:true});
 try{
  for(const [name,route] of Object.entries(routes)){
   const captures=[];
   for(const [build,base] of [['R3','http://127.0.0.1:3002'],['R4','http://127.0.0.1:3000']]){
    const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
    const page=await context.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    try{
     await page.goto(base+route);
     await page.locator('canvas').first().waitFor();
     await page.evaluate(()=>document.fonts.ready);
     await page.waitForFunction(()=>[...document.querySelectorAll('canvas')].every(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;return d.some(x=>x!==0);}),{},{timeout:10000});
     await page.waitForTimeout(200);
     const pixels=await page.locator('canvas').evaluateAll(cs=>cs.map(c=>({w:c.width,h:c.height,png:c.toDataURL('image/png')})));
     const frames=pixels.map((c,i)=>{
      const data=Buffer.from(c.png.split(',')[1],'base64');
      const file=browserName+'-'+name+'-'+build+'-'+i+'.png';
      writeFileSync(path.join(root,file),data);
      return {file,width:c.w,height:c.h,sha256:sha(data)};
     });
     await page.screenshot({path:path.join(root,browserName+'-'+name+'-'+build+'-screen.png')});
     assert.deepEqual(errors,[]);
     captures.push({build,frames});
    }finally{await context.close();}
   }
   const [old,next]=captures;
   const exact=old.frames.length===next.frames.length&&old.frames.every((f,i)=>f.width===next.frames[i].width&&f.height===next.frames[i].height&&f.sha256===next.frames[i].sha256);
   report.push({browser:browserName,scenario:name,exact,captures});
  }
 }finally{await browser.close();}
}
writeFileSync(path.join(root,'report.json'),JSON.stringify(report,null,2));
console.log('ZYRX_VISUAL_COMPARE '+JSON.stringify(report.map(r=>({browser:r.browser,scenario:r.scenario,exact:r.exact,canvases:r.captures[0].frames.length}))));
if(report.some(r=>!r.exact))process.exitCode=1;
