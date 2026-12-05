import {spawnSync} from 'node:child_process';
for(const script of ['lint','test','test:plasma','test:behavioral-freeze','build']){
  console.log(`\n=== npm run ${script} ===`);
  const result=spawnSync(process.platform==='win32'?'npm.cmd':'npm',['run',script],{stdio:'inherit',shell:process.platform==='win32'});
  if(result.status!==0)process.exit(result.status??1);
}
console.log('Release A automated gates passed; browser/device acceptance is still required.');
