import assert from 'node:assert/strict';
import {setupHeadlessEnv} from './mock_env';
import {createGravityFixture,GRAVITY_TESTS,testObservation} from '../src/studio/GravityTestCourse';
import {telemetry} from '../src/debug/DevelopmentTelemetry';
telemetry.setEnabled(false);const env=setupHeadlessEnv();
const results:string[]=[];
for(const {id} of GRAVITY_TESTS){
 const f=createGravityFixture(new env.MockCanvas() as any,id),e=f.engine,a=e.adventure!,z=e.state.zyx;
 try{
 const initial=testObservation(f);
 const advance=(until:()=>boolean,max=1000)=>{for(let i=0;i<max&&!until();i++){const x=e.camera.x,y=e.camera.y;e.update(1/60);assert.ok(Math.hypot(e.camera.x-x,e.camera.y-y)<=12.00001);}};
 if(id==='plasma'){
  advance(()=>e.state.status==='DYING');assert.equal(e.state.deathType,'wave');
  advance(()=>e.state.status==='playing');assert.equal(e.state.status,'playing');
 }else if(id==='replay'){
  assert.ok(initial.earned>initial.row);const wrong=e.platformManager.platforms.find(p=>p.rowIdx===z.currentRow+1&&!p.isCorrect&&a.gravityReachable(e,p))!;
  assert.ok(wrong);e.executeJump(wrong);advance(()=>!z.jumping&&!z.bouncing);assert.equal(e.challengeTrace.attempts().at(-1)?.correct,false);assert.equal(z.currentRow,initial.row);
  const right=e.platformManager.platforms.find(p=>p.rowIdx===z.currentRow+1&&p.isCorrect&&a.gravityReachable(e,p))!;
  assert.ok(right);e.executeJump(right);advance(()=>!z.jumping&&!z.bouncing);assert.equal(z.currentRow,initial.row+1);assert.equal(e.state.score,initial.score);assert.equal(a.energy,initial.energy);
 }else if(id==='escape'){
  assert.ok(a.gate);const p=e.platformManager.platforms.find(p=>p.rowIdx===z.currentRow+1&&p.isCorrect&&a.gravityReachable(e,p))!;
  assert.ok(p);e.executeJump(p);advance(()=>!z.jumping);assert.equal(z.currentRow,initial.row+1);assert.equal(a.failures,f.initialFalls);
 }else{
  assert.equal(initial.gate,id==='edge'?'edge':'obstruction');advance(()=>z.falling);assert.ok(z.falling,id+' must fall');
  advance(()=>!z.falling,240);assert.ok(!z.falling,id+' must catch');assert.equal(e.state.status,'playing');assert.equal(e.state.score,initial.score);assert.equal(a.energy,initial.energy);
  assert.equal(initial.row-z.currentRow,id==='deep'?2:1,id+' catch depth');
 }
 e.draw();results.push(id+': row '+initial.row+' → '+z.currentRow);
 }finally{e.cleanup();}
}
console.log('PASS gravity owner course: all six direct-entry scenarios; '+results.join('; '));
