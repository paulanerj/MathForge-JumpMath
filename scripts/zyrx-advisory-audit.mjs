/** Full structured output without log truncation; fail closed on --require-clean. */
import {spawnSync} from 'node:child_process';
let clean=true;
for(const scope of ['all','production']){
 const args=['audit',...(scope==='production'?['--production']:[]),'--json'];
 const r=spawnSync('bun',args,{encoding:'utf8',timeout:30000,maxBuffer:16*1024*1024});
 let data=null;
 try{data=JSON.parse(r.stdout??'');}catch{}
 const valid=!!data&&typeof data==='object'&&!Array.isArray(data)&&Object.values(data).every(Array.isArray);
 let count=0;
 if(valid)for(const [pkg,advisories] of Object.entries(data))for(const item of advisories){
  count++;console.log('ZYRX_ADVISORY_ITEM '+JSON.stringify({scope,pkg,...item}));
 }
 const passed=valid&&r.status===0&&count===0;
 clean&&=passed;
 console.log('ZYRX_ADVISORY_SUMMARY '+JSON.stringify({scope,status:r.status,signal:r.signal,error:r.error?.message??null,valid,count,clean:passed,stderr:r.stderr??''}));
 if(!valid)console.log('ZYRX_ADVISORY_RAW '+JSON.stringify({scope,output:r.stdout??''}));
}
if(process.argv.includes('--require-clean')&&!clean)process.exitCode=1;
