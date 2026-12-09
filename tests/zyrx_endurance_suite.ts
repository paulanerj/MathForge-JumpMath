import assert from 'node:assert/strict';
import {TransportSession,preparePressureRide} from '../src/transport/TransportSession';
import {TransportCamera,renderTransport} from '../src/transport/TransportArt';
import {setupHeadlessEnv} from './mock_env';
const env=setupHeadlessEnv();
let routes=0,steps=0,wrong=0,falls=0,draws=0;
const wait=(s:TransportSession,fn:()=>boolean,max=3000)=>{
 for(let i=0;i<max&&!fn();i++){s.tick(1/60);steps++;}
 assert.ok(fn(),'endurance timeout '+s.stage);
};
const jump=(s:TransportSession,id:string)=>{assert.ok(s.jump(id));wait(s,()=>!s.flight,180);};
const choice=(s:TransportSession,row:1|2,correct:boolean)=>s.level.stations.find(p=>p.row===row&&s.math.getChallengeForRow(row)!.options[p.lane!].isCorrect===correct)!.id;
for(const id of ['ravine','tower'] as const){
 for(const profile of ['safe','pressure'] as const){
  for(let n=0;n<25;n++){
   const s=new TransportSession(id,'endurance-'+n,profile),labels=JSON.stringify(s.labels);
   jump(s,choice(s,1,false));wrong++;assert.equal(s.score,0);
   jump(s,choice(s,1,true));jump(s,'entry');wait(s,()=>s.canJump('carrier'));jump(s,'carrier');
   const operand=s.value,answer=choice(s,2,true);
   if(profile==='safe'){
    wait(s,()=>s.canJump('exit'));jump(s,'exit');
   }else{
    wait(s,()=>s.stage==='recover');falls++;assert.equal(s.score,1);assert.equal(s.value,operand);
    wait(s,()=>s.canJump('carrier'));jump(s,'carrier');wait(s,()=>s.canJump(answer));
   }
   jump(s,choice(s,2,false));wrong++;assert.equal(s.score,1);assert.equal(s.value,operand);
   wait(s,()=>s.canJump(answer));jump(s,answer);jump(s,'summit');
   assert.equal(s.score,2);assert.equal(s.stage,'complete');assert.equal(JSON.stringify(s.labels),labels);
   assert.equal(s.attempts.filter(a=>a.correct).length,2);assert.equal(s.viewSnapshot().attemptCount,4);
   const cam=new TransportCamera();cam.update(s,0);const ctx=new env.MockCanvas().getContext('2d');
   const before=s.snapshot();renderTransport(ctx as any,s,cam);assert.deepEqual(s.snapshot(),before);draws++;
   const terminal=s.snapshot();for(let i=0;i<60;i++)s.tick(1/60);assert.deepEqual(s.snapshot(),terminal);
   routes++;
  }
 }
 // Retain full evidence but never copy it for periodic UI publication.
 const s=new TransportSession(id,'long-retry','safe'),bad=choice(s,1,false),initial=s.value;
 const baselineSize=JSON.stringify(s.viewSnapshot()).length;
 for(let n=0;n<200;n++){
  jump(s,bad);wrong++;assert.equal(s.score,0);assert.equal(s.value,initial);
  assert.equal(s.support,'entry');assert.equal(s.viewSnapshot().attemptCount,n+1);
  assert.ok(!('attempts' in s.viewSnapshot()));
 }
 assert.equal(s.snapshot().attempts.length,200);assert.ok(JSON.stringify(s.viewSnapshot()).length<=baselineSize+60);
 const detached=s.snapshot();detached.attempts[0].correct=true;assert.equal(s.attempts[0].correct,false);
 jump(s,choice(s,1,true));assert.equal(s.score,1);
}
assert.equal(routes,100);
console.log(`PASS ZYRX endurance: ${routes} complete sessions, ${wrong} wrong answers including 400 prolonged retries, ${falls} physical falls, ${steps} fixed ticks, ${draws} terminal render invariance checks; full evidence retained, constant-size view snapshots`);
