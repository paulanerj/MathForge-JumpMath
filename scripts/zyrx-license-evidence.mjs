/** Evidence collection, not a representation of legal approval. */
import {readFileSync,readdirSync,realpathSync,mkdirSync,writeFileSync,copyFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {createRequire} from 'node:module';
import {root} from './project-toolchain.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const packages=new Map(),visited=new Set();
function scan(dir){
 let names=[];try{names=readdirSync(dir)}catch{return;}
 for(const name of names){
  if(name.startsWith('.'))continue;
  const p=path.join(dir,name);
  if(name.startsWith('@')){scan(p);continue;}
  let real,info;try{real=realpathSync(p);if(visited.has(real))continue;visited.add(real);info=JSON.parse(readFileSync(path.join(real,'package.json'),'utf8'));}catch{continue;}
  if(info.name&&info.version){
   const files=[];
   for(const file of readdirSync(real).filter(n=>/^(licen[cs]e|copying|notice|copyright)([._-].*)?$/i.test(n))){
    try{const bytes=readFileSync(path.join(real,file));files.push({file,sha256:sha(bytes),text:bytes.toString('utf8')});}catch{}
   }
   packages.set(info.name+'@'+info.version,{name:info.name,version:info.version,license:info.license??null,root:real,files});
  }
  scan(path.join(real,'node_modules'));
 }
}
scan(path.join(root,'node_modules'));
const manifest=JSON.parse(readFileSync(path.join(root,'package.json'),'utf8'));
const runtime=new Set();
function visit(name,from){
 const req=createRequire(path.join(from,'package.json'));
 let entry;try{entry=req.resolve(name+'/package.json')}catch{try{entry=req.resolve(name)}catch{return;}}
 let dir=path.dirname(entry),pkg;
 for(;;){try{const x=JSON.parse(readFileSync(path.join(dir,'package.json'),'utf8'));if(x.name===name){pkg=x;break;}}catch{}const parent=path.dirname(dir);if(parent===dir)return;dir=parent;}
 const key=pkg.name+'@'+pkg.version;if(runtime.has(key))return;runtime.add(key);
 for(const dep of Object.keys(pkg.dependencies??{}))visit(dep,dir);
}
for(const name of Object.keys(manifest.dependencies??{}))visit(name,root);
const all=[...packages.entries()].sort(([a],[b])=>a.localeCompare(b,'en')).map(([key,{root:_,...p}])=>({...p,scope:runtime.has(key)?'runtime':'development/build'}));
const missing=all.filter(p=>p.scope==='runtime'&&!p.files.length);
const unresolved=[...runtime].filter(k=>!packages.has(k));
const out=process.env.ZYRX_LICENSE_OUTPUT||path.join(root,'artifacts','zyrx-license');
mkdirSync(out,{recursive:true});
writeFileSync(path.join(out,'inventory.json'),JSON.stringify(all,null,2)+'\n');
const notices=all.filter(p=>p.scope==='runtime').map(p=>'=== '+p.name+'@'+p.version+' ('+p.license+') ===\n'+p.files.map(f=>f.file+'\n'+f.text).join('\n')).join('\n\n');
writeFileSync(path.join(out,'THIRD_PARTY_NOTICES.txt'),notices+'\n');
console.log('ZYRX_LICENSE_EVIDENCE '+JSON.stringify({packages:all.length,runtime:[...runtime],missingRuntimeNotices:missing.map(p=>p.name+'@'+p.version),unresolvedRuntime:unresolved,declaredLicenses:[...new Set(all.map(p=>p.license))],missingAllNotices:all.filter(p=>!p.files.length).map(p=>p.name+'@'+p.version),noticeSha256:sha(notices+'\n')}));
// Build-only packages without local notices are not silently cleared. Record
// their exact identifiers separately; node_modules is not distributed by Vite.
writeFileSync(path.join(out,'build-only-notice-gaps.json'),JSON.stringify(all.filter(p=>p.scope==='development/build'&&!p.files.length).map(p=>({name:p.name,version:p.version,declaredLicense:p.license,disposition:'build-only; upstream notice evidence outstanding; not bundled in dist'})),null,2)+'\n');
if(missing.length||unresolved.length||!runtime.size)process.exitCode=1;
else if(process.argv.includes('--ship')){
 const dist=path.join(root,'dist');
 // Vite must have produced a distribution before notices can be packaged.
 readFileSync(path.join(dist,'index.html'));
 copyFileSync(path.join(out,'THIRD_PARTY_NOTICES.txt'),path.join(dist,'THIRD_PARTY_NOTICES.txt'));
}
