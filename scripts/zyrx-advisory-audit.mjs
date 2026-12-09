/** Audit is observational during maintenance, not a clean-security claim.
 * A nonzero status or timeout is explicitly reported; no auto-fix is allowed. */
import {spawnSync} from 'node:child_process';
const run=spawnSync('bun',['audit','--json'],{encoding:'utf8',timeout:30000,maxBuffer:2*1024*1024});
console.log('ZYRX_ADVISORY_AUDIT '+JSON.stringify({
 status:run.status,signal:run.signal,error:run.error?.message??null,
 output:(run.stdout??'').slice(0,16000),stderr:(run.stderr??'').slice(0,2000),
 truncated:(run.stdout??'').length>16000
}));
