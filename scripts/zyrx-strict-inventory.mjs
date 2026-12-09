/** Keep raw strict output and group genuine compiler diagnostic headers. */
import {readFileSync,writeFileSync} from 'node:fs';
const [input,output]=process.argv.slice(2);
if(!input||!output)throw Error('Usage: node scripts/zyrx-strict-inventory.mjs input output');
const lines=readFileSync(input,'utf8').split(/\r?\n/);
const byCode={},byFile={};let diagnostics=0;
for(const line of lines){
 const m=line.match(/^(?:(.+)\(\d+,\d+\):\s*)?error TS(\d+):/);
 if(!m)continue;
 diagnostics++;
 const file=m[1]||'<compiler>';const code='TS'+m[2];
 byCode[code]=(byCode[code]||0)+1;
 byFile[file]=(byFile[file]||0)+1;
}
const report={diagnostics,byCode,byFile,nonemptyLines:lines.filter(x=>x.trim()).length};
writeFileSync(output,JSON.stringify(report,null,2)+'\n');
console.log('ZYRX_STRICT_INVENTORY '+JSON.stringify(report));
