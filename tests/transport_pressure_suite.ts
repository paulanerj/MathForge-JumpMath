import assert from 'node:assert/strict';
import {TransportSession,preparePressureRide} from '../src/transport/TransportSession';
import {pressureLevel,validateLevel,PRESSURE_RULES,TRANSPORT_RULES} from '../src/transport/TransportLevel';
import {TransportCamera,renderTransport} from '../src/transport/TransportArt';
import {setupHeadlessEnv} from './mock_env';
const env=setupHeadlessEnv();
let successful=0,wrong=0,falls=0,recovered=0,ticks=0,renders=0;
for(const id of ['ravine','tower'] as const){
 assert.deepEqual(validateLevel(pressureLevel(id)),[]);
 for(let seed=0;seed<16;seed++){
  const s=new TransportSession(id,'pressure-'+seed,'pressure');preparePressureRide(s);
  const labels=JSON.stringify(s.labels),value=s.value,cam=new TransportCamera();cam.update(s,0);
  const ctx=(new env.MockCanvas() as any).getContext('2d');
  const tick=()=>{const x=cam.x,y=cam.y;s.tick(1/60);cam.update(s,1/60);ticks++;
   assert.ok(Math.hypot(cam.x-x,cam.y-y)<=12.000001);assert.equal(JSON.stringify(s.labels),labels);
   if(seed===0&&ticks%15===0){const before=s.snapshot();renderTransport(ctx,s,cam);assert.deepEqual(s.snapshot(),before);renders++;}
  };
  const wait=(fn:()=>boolean,limit=4000)=>{for(let i=0;i<limit&&!fn();i++)tick();assert.ok(fn(),'timeout '+id+' '+s.stage);};
  const choice=(correct:boolean)=>s.level.stations.find(st=>st.row===2&&s.math.getChallengeForRow(2)!.options[st.lane!].isCorrect===correct)!.id;
  const jump=(target:string)=>{assert.ok(s.jump(target),'jump rejected '+target);assert.ok(!s.jump(target));wait(()=>!s.flight,180);};
  assert.equal(s.score,1);assert.ok(s.objective);assert.ok(!s.jump('exit'));assert.ok(!s.jump('summit'));assert.ok(!s.jump(choice(true)));
  wait(()=>s.canJump(choice(true)));
  assert.ok(s.decisionRemaining>2.9);assert.ok(['b0','b1','b2'].every(v=>s.canJump(v)));
  if(seed%2===0){
   jump(choice(false));wrong++;assert.equal(s.score,1);assert.equal(s.value,value);assert.equal(s.support,'carrier');assert.equal(s.stage,'ride');
  }
  if(seed%4<2){
   // Wait until the physical mechanism pushes the rider off the deck.
   wait(()=>s.riderOffset>0);assert.ok(s.gate.active);assert.ok(s.position.x>s.carrier.x);
   wait(()=>s.stage==='falling');falls++;assert.equal(s.score,1);assert.ok(s.fall);assert.equal(s.support,'');assert.ok(!s.jump(choice(true)));
   wait(()=>s.stage==='recover',180);recovered++;assert.equal(s.score,1);assert.equal(s.value,value);assert.equal(s.support,'exit');
   assert.ok(!s.jump(choice(true)));wait(()=>s.canJump('carrier'));jump('carrier');assert.equal(s.stage,'ride');
  }
  assert.ok(s.canJump(choice(true)));jump(choice(true));assert.equal(s.score,2);assert.equal(s.stage,'summit');
  jump('summit');assert.equal(s.stage,'complete');assert.equal(s.score,2);assert.equal(s.attempts.filter(a=>a.correct).length,2);successful++;
 }
}
assert.equal(falls,recovered);
console.log(`PASS decision pressure: ${successful} completed routes, ${wrong} wrong-answer returns, ${falls} actual sweeper releases, ${recovered} swept lower catches/retries, ${ticks} fixed ticks, ${renders} non-mutating renders; equal answer windows, no reward duplication`);
