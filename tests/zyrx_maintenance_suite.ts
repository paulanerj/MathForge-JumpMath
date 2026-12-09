import assert from 'node:assert/strict';
import {TRANSPORT_LEVELS,pressureLevel,validateLevel,decisionWindow,remainingDecisionTime,carrierAt} from '../src/transport/TransportLevel';
import {TransportSession,preparePressureRide} from '../src/transport/TransportSession';
import {TransportFrameDriver} from '../src/transport/TransportFrameDriver';
import {setupHeadlessEnv} from './mock_env';
setupHeadlessEnv();
let checks=0,ticks=0;
const check=(value:unknown,message?:string)=>{assert.ok(value,message);checks++;};
for(const id of ['ravine','tower'] as const){
 for(const level of [TRANSPORT_LEVELS[id],pressureLevel(id)]){
  assert.deepEqual(validateLevel(level),[]);
  check(Object.isFrozen(level)&&Object.isFrozen(level.carrier)&&Object.isFrozen(level.carrier.from)&&Object.isFrozen(level.stations)&&Object.isFrozen(level.edges));
  for(const st of level.stations)check(Object.isFrozen(st)&&Object.isFrozen(st.pos));
  for(const edge of Object.values(level.edges))check(Object.isFrozen(edge));
  check(validateLevel({...level,carrier:{...level.carrier,travel:0}}).includes('invalid carrier timing or geometry'));
  check(validateLevel({...level,stations:level.stations.filter(s=>s.id!=='summit')}).includes('missing station summit'));
  check(validateLevel({...level,edges:{...level.edges,ghost:['entry']}}).includes('unknown edge source ghost'));
  check(validateLevel({...level,stations:level.stations.map(s=>s.id==='a0'?{...s,lane:1}:s)}).includes('invalid answer lanes 1'));
 }
 const level=pressureLevel(id),spec=level.carrier;
 check(Math.abs(decisionWindow(spec)-3.03)<1e-10);
 check(Math.abs(remainingDecisionTime(spec,spec.dwell+spec.travel)-decisionWindow(spec))<1e-10);
 check(remainingDecisionTime(spec,0)===0);
 const s=new TransportSession(id,'maintenance','pressure');preparePressureRide(s);
 for(let i=0;i<2400&&!s.canJump('b0');i++){s.tick(1/60);ticks++;}
 check(s.canJump('b0'));
 const before=s.snapshot(),correct=s.level.stations.find(p=>p.row===2&&s.math.getChallengeForRow(2)!.options[p.lane!].isCorrect)!;
 check(s.jump(correct.id));const flight=s.snapshot();flight.flight!.from.x+=999;flight.position.x+=999;flight.attempts[0].correct=false;
 check(s.flight!.from.x===before.position.x&&s.position.x===before.position.x&&s.attempts[0].correct);
 for(let i=0;i<180&&s.flight;i++){s.tick(1/60);ticks++;}
 check(s.score===2&&s.isEarnedOption(s.math.getChallengeForRow(2)!.options[correct.lane!].id));
 check(s.stage==='summit');
 const fall=new TransportSession(id,'maintenance-fall','pressure');preparePressureRide(fall);
 for(let i=0;i<2400&&!fall.fall;i++){fall.tick(1/60);ticks++;}
 check(!!fall.fall);const fallSnap=fall.snapshot(),vx=fall.fall!.vx;fallSnap.fall!.vx=999;check(fall.fall!.vx===vx);
 // Same deterministic carrier location at each cycle boundary.
 const c=carrierAt(spec,0),d=carrierAt(spec,2*(spec.travel+spec.dwell));check(c.x===d.x&&c.y===d.y);
}
for(const hz of [30,60,90,120]){
 const driver=new TransportFrameDriver();let count=0;const step=()=>count++;
 driver.frame(0,true,step);
 for(let i=1;i<=hz*2;i++)driver.frame(i*1000/hz,true,step);
 check(count===120,'refresh-independent count '+hz+': '+count);
 driver.suspend();driver.frame(602000,true,step);check(count===120,'no background catch-up');
 driver.frame(602100,true,step);check(count===126,'bounded catch-up');
 driver.frame(602200,false,step);driver.frame(700000,true,step);check(count===126,'no paused catch-up');
 driver.frame(NaN,true,step);driver.frame(800000,true,step);check(count===126,'invalid time reset');
}
console.log(`PASS ZYRX maintenance: ${checks} invariant checks, ${ticks} additional deterministic ticks; four refresh rates, immutable topology, isolated snapshots and zero hidden-time catch-up`);
