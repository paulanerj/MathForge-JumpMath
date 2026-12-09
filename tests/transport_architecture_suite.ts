import assert from 'node:assert/strict';
import {setupHeadlessEnv} from './mock_env';
import {TransportSession} from '../src/transport/TransportSession';
import {TRANSPORT_LEVELS,TRANSPORT_RULES,carrierAt,corridor,validateLevel,type TransportId} from '../src/transport/TransportLevel';
import {TransportCamera,renderTransport} from '../src/transport/TransportArt';
import {telemetry} from '../src/debug/DevelopmentTelemetry';
telemetry.setEnabled(false);const env=setupHeadlessEnv();
let completed=0,ticks=0,wrong=0,rides=0,closed=0,draws=0,missed=0;
const ids=['ravine','tower'] as const;
for(const id of ids){
 const level=TRANSPORT_LEVELS[id],spec=level.carrier;
 assert.deepEqual(validateLevel(level),[]);
 assert.ok(Math.hypot(spec.to.x-spec.from.x,spec.to.y-spec.from.y)===(id==='ravine'?440:660));
 const c=corridor(spec);
 const blocked={...level,stations:[...level.stations,{id:'block',role:'answer' as const,pos:{x:(c.minX+c.maxX)/2,y:(c.minY+c.maxY)/2}}]};
 assert.ok(validateLevel(blocked).some(x=>x==='blocked corridor block'));
 for(let i=0;i<1200;i++){const time=i/60,a=carrierAt(spec,time),b=carrierAt(spec,time+2*(spec.dwell+spec.travel));assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<1e-7);}
 for(let seed=0;seed<24;seed++){
  const s=new TransportSession(id,'test-'+seed),repeat=new TransportSession(id,'test-'+seed),camera=new TransportCamera();
  assert.deepEqual(s.labels,repeat.labels);const manifest=JSON.stringify(s.labels);camera.update(s,0);
  const cv=new env.MockCanvas() as any,ctx=cv.getContext('2d');
  const tick=()=>{const x=camera.x,y=camera.y;s.tick(1/60);camera.update(s,1/60);ticks++;assert.ok(Math.hypot(camera.x-x,camera.y-y)<=12.000001);
   assert.equal(JSON.stringify(s.labels),manifest);
   if(s.support==='carrier'&&!s.flight)assert.deepEqual(s.position,s.positionOf('carrier'));
   if(seed===0&&ticks%30===0){const before=s.snapshot();renderTransport(ctx,s,camera);assert.deepEqual(s.snapshot(),before);draws++;}
  };
  const wait=(f:()=>boolean,limit=2500)=>{for(let i=0;i<limit&&!f();i++)tick();assert.ok(f(),'timed out '+id+'/'+s.stage);};
  const jump=(id:string)=>{assert.ok(s.jump(id),id+' rejected '+s.stage);assert.ok(!s.jump(id),'duplicate launch');wait(()=>!s.flight,150);};
  const answer=(row:1|2,correct:boolean)=>s.level.stations.find(p=>p.row===row&&s.math.getChallengeForRow(row)!.options[p.lane!].isCorrect===correct)!.id;
  assert.ok(!s.jump('carrier'));assert.ok(!s.jump('exit'));assert.ok(!s.jump('summit'));
  const initial=s.value;
  jump(answer(1,false));wrong++;assert.equal(s.stage,'first');assert.equal(s.score,0);assert.equal(s.value,initial);assert.equal(s.support,'entry');
  jump(answer(1,true));assert.equal(s.score,1);assert.equal(s.stage,'return');const value=s.value;
  assert.ok(!s.jump(answer(1,true)));jump('entry');assert.equal(s.stage,'board');assert.equal(s.score,1);
  if(seed%2===0){wait(()=>s.carrier.dock!=='entry');assert.ok(!s.jump('carrier'));closed++;}
  wait(()=>s.canJump('carrier'));jump('carrier');assert.equal(s.stage,'ride');assert.equal(s.score,1);assert.equal(s.value,value);
  assert.ok(!s.jump('exit'));closed++;const board={...s.position};
  if(seed%3===0){wait(()=>s.carrier.dock==='exit');wait(()=>s.carrier.dock!=='exit');assert.ok(!s.jump('exit'));missed++;}
  wait(()=>s.canJump('exit'));const displacement=Math.hypot(s.position.x-board.x,s.position.y-board.y);
  assert.ok(Math.abs(displacement-(id==='ravine'?440:660))<1e-7);rides++;
  jump('exit');assert.equal(s.stage,'second');assert.equal(s.score,1);assert.equal(s.value,value);assert.ok(!s.jump('entry'));
  jump(answer(2,false));wrong++;assert.equal(s.stage,'second');assert.equal(s.score,1);assert.equal(s.value,value);assert.equal(s.support,'exit');
  jump(answer(2,true));assert.equal(s.score,2);assert.equal(s.stage,'summit');jump('summit');assert.equal(s.stage,'complete');assert.equal(s.score,2);
  assert.equal(s.attempts.length,4);assert.equal(s.attempts.filter(a=>a.correct).length,2);assert.ok(!s.jump('entry'));
  assert.ok(s.departedAt>s.boardedAt);completed++;
 }
}
assert.ok(draws>0);
console.log(`PASS transportation: ${completed} complete levels, ${rides} full carrier journeys, ${wrong} wrong-answer returns, ${closed} closed-dock rejections, ${missed} missed-dock recovery cycles, ${ticks} fixed ticks, ${draws} non-mutating renders; immutable labels, exact rider attachment, no bypass or duplicate math`);
