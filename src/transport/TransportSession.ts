import {MathChallengeEngine} from '../math/MathChallengeEngine';
import {SeedableMathRng} from '../math/MathRng';
import {LEVEL_DATABASE} from '../engine/LevelDatabase';
import type {Vector2D} from '../types';
import {TRANSPORT_LEVELS,TRANSPORT_RULES,carrierAt,reachable,smooth,validateLevel,pressureLevel,pressureGate,remainingDecisionTime,PRESSURE_RULES,type TransportId,type TransportProfile,type Station} from './TransportLevel';

export type TravelStage='first'|'return'|'board'|'ride'|'second'|'summit'|'complete'|'falling'|'recover'|'lost';
interface Flight {from:Vector2D;to:string;source:string;elapsed:number;duration:number;returning:boolean}
export interface TravelAttempt {row:number;optionId:string;correct:boolean}
export class TransportSession {
 readonly level;readonly math;readonly initialValue:number;
 readonly labels:Readonly<Record<string,string>>;
 readonly attempts:TravelAttempt[]=[];
 /** Full attempt history is retained for the finite review session; presentation only
  * needs the two committed choices, not repeated scans of the attempt history. */
 private readonly earnedOptions=new Set<string>();
 isEarnedOption(id:string){return this.earnedOptions.has(id);}
 time=0;stage:TravelStage='first';support='entry';position:Vector2D;
 flight:Flight|null=null;feedback='';feedbackUntil=0;landAt=-10;boardedAt=-1;departedAt=-1;
 riderOffset=0;fall:{vx:number;vy:number}|null=null;falls=0;
 constructor(id:TransportId,readonly seed='transport-r1',readonly profile:TransportProfile='safe'){
  this.level=profile==='pressure'?pressureLevel(id):TRANSPORT_LEVELS[id];
  const errors=validateLevel(this.level);if(errors.length)throw Error(errors.join('; '));
  this.math=new MathChallengeEngine({rng:new SeedableMathRng(seed+':'+id)});
  const schema=LEVEL_DATABASE[id==='ravine'?0:1];
  const session=this.math.initializeSession(schema,2);
  this.initialValue=session.initialZyxVal;this.position={...this.station('entry').pos};
  const labels:Record<string,string>={entry:'',carrier:'',exit:'',summit:''};
  for(const s of this.level.stations)if(s.row)labels[s.id]=String(this.math.getChallengeForRow(s.row)!.options[s.lane!].value);
  this.labels=Object.freeze(labels);
 }
 get score(){return this.math.getCommittedRow();}
 get value(){return Number(this.math.getCommittedState());}
 get carrier(){return carrierAt(this.level.carrier,this.time);}
 get gate(){return pressureGate(this.level.carrier,this.time);}
 get decisionRemaining(){return this.profile==='pressure'?remainingDecisionTime(this.level.carrier,this.time):0;}
 get objective(){const row=this.stage==='first'?1:this.stage==='second'||this.profile==='pressure'&&['ride','recover'].includes(this.stage)?2:0;return row?this.math.getChallengeForRow(row)?.prompt.equation??'':null;}
 station(id:string):Station{const p=this.level.stations.find(p=>p.id===id);if(!p)throw Error('Unknown station '+id);return p;}
 positionOf(id:string,at=this.time):Vector2D{if(id==='carrier'){const c=carrierAt(this.level.carrier,at);return {x:c.x,y:c.y};}return this.station(id).pos;}
 /** Semantic route and physical availability are separate. A closed dock cannot
  * be boarded by tapping a moving carrier, even if it is within jump distance. */
 desired():readonly string[]{
  switch(this.stage){case 'first':return this.level.edges.entry.filter(id=>id.startsWith('a'));case 'return':return ['entry'];case 'board':return ['carrier'];case 'ride':return this.profile==='pressure'?['b0','b1','b2']:['exit'];case 'recover':return ['carrier'];case 'second':return this.level.edges.exit.filter(id=>id.startsWith('b'));case 'summit':return ['summit'];default:return [];}
 }
 canJump(id:string){
  if(this.flight||!this.desired().includes(id)||!this.level.edges[this.support]?.includes(id))return false;
  if(id==='carrier'){
   if(this.stage==='recover'){if(this.carrier.dock!=='exit'||this.decisionRemaining<TRANSPORT_RULES.flight+1.5)return false;}
   else if(this.carrier.dock!=='entry'||this.carrier.remaining<TRANSPORT_RULES.flight+1e-6)return false;
  }
  if(this.support==='carrier'){
   if(this.carrier.dock!=='exit')return false;
   if(this.profile==='pressure'?this.decisionRemaining<1e-6:this.carrier.remaining<TRANSPORT_RULES.flight+1e-6)return false;
  }
  return reachable(this.position,this.positionOf(id,this.time+TRANSPORT_RULES.flight));
 }
 jump(id:string){
  if(!this.canJump(id))return false;
  this.flight={from:{...this.position},to:id,source:this.support,elapsed:0,duration:TRANSPORT_RULES.flight,returning:false};
  this.feedback='';return true;
 }
 private land(f:Flight){
  this.position={...this.positionOf(f.to)};this.landAt=this.time;this.flight=null;
  if(f.returning){this.support=f.to;this.riderOffset=0;return;}
  const target=this.station(f.to);
  if(target.row){
   const challenge=this.math.getChallengeForRow(target.row)!,option=challenge.options[target.lane!];
   const result=this.math.resolveAnswer(challenge.id,option.id);
   this.attempts.push({row:target.row,optionId:option.id,correct:result.correct});
   if(!result.correct){
    this.feedback='Try another number';this.feedbackUntil=this.time+2;
    this.flight={from:{...this.position},to:f.source,source:f.to,elapsed:0,duration:TRANSPORT_RULES.bounce,returning:true};return;
   }
   this.earnedOptions.add(option.id);
   this.feedback='Correct';this.feedbackUntil=this.time+1.3;
   this.support=f.to;this.stage=target.row===1?'return':'summit';if(target.row===2&&f.source==='carrier')this.departedAt=this.time;return;
  }
  this.support=f.to;
  if(f.to==='entry')this.stage='board';
  else if(f.to==='carrier'){this.stage='ride';this.riderOffset=0;this.boardedAt=this.time;}
  else if(f.to==='exit'){this.stage='second';this.departedAt=this.time;}
  else if(f.to==='summit')this.stage='complete';
 }
 /** Fixed simulation clock; no external time, no answer-dependent motion. */
 tick(dt:number){
  if(!Number.isFinite(dt)||dt<=0||dt>.1||this.stage==='complete'||this.stage==='lost')return;
  this.time+=dt;
  if(this.feedbackUntil<=this.time)this.feedback='';
  if(this.fall){this.advanceFall(dt);return;}
  const f=this.flight;
  if(f){f.elapsed+=dt;const u=Math.min(1,f.elapsed/f.duration),v=smooth(u),target=this.positionOf(f.to);
   this.position={x:f.from.x+(target.x-f.from.x)*v,y:f.from.y+(target.y-f.from.y)*v-82*4*u*(1-u)};
   if(u>=1-1e-9)this.land(f);
  }else if(this.support==='carrier'){
   const p=this.positionOf('carrier');
   if(this.profile==='pressure'&&this.gate.active){
    // Sweeper's right face meets the rider's left edge, then displaces the
    // rider relative to the deck. Release follows actual loss of support.
    this.riderOffset=Math.max(this.riderOffset,this.gate.x+PRESSURE_RULES.gateHalf+PRESSURE_RULES.bodyHalf);
    if(this.riderOffset>PRESSURE_RULES.edgeLimit){
     this.position={x:p.x+PRESSURE_RULES.edgeLimit,y:p.y};this.fall={vx:PRESSURE_RULES.fallVX,vy:0};this.support='';this.stage='falling';this.falls++;return;
    }
   }
   this.position={x:p.x+this.riderOffset,y:p.y};
  }
 }
 private advanceFall(dt:number){
  const f=this.fall!,old={...this.position};f.vy=Math.min(PRESSURE_RULES.maxFallSpeed,f.vy+PRESSURE_RULES.gravity*dt);
  const next={x:old.x+f.vx*dt,y:old.y+f.vy*dt},catcher=this.station('exit').pos;
  // Downward swept crossing against the actual lower recovery surface.
  if(old.y<=catcher.y&&next.y>=catcher.y&&next.y>old.y){const u=(catcher.y-old.y)/(next.y-old.y),x=old.x+(next.x-old.x)*u;
   if(Math.abs(x-catcher.x)<=TRANSPORT_RULES.width/2-PRESSURE_RULES.bodyHalf){this.position={...catcher};this.support='exit';this.stage='recover';this.fall=null;this.riderOffset=0;this.landAt=this.time;this.feedback='Caught below. Try the next arrival.';this.feedbackUntil=this.time+2;return;}
  }
  this.position=next;if(next.y>catcher.y+450){this.fall=null;this.stage='lost';}
 }
 instruction(){
  switch(this.stage){
   case 'first':case 'second':return 'Choose the number that completes the equation.';
   case 'return':return 'Return to the departure dock.';
   case 'board':return this.carrier.dock==='entry'&&this.carrier.remaining>=TRANSPORT_RULES.flight?'Tap the docked '+(this.level.id==='tower'?'lift':'ferry')+' to board.':'Wait for the carrier to dock.';
   case 'ride':return this.profile==='pressure'?(this.carrier.dock==='exit'?(this.decisionRemaining>0?'Choose the correct exit now.':'Exit closed — sweeper approaching.'):'Solve while travelling. Jump at arrival.'):(this.carrier.dock==='exit'&&this.carrier.remaining>=TRANSPORT_RULES.flight?'Tap the arrival station to disembark.':'Ride to the far station.');
   case 'falling':return 'Falling toward the lower balcony.';
   case 'recover':return 'Wait for the lift or ferry to return. Board at the arrival dock.';
   case 'lost':return 'No support reached. Replay to try again.';
   case 'summit':return 'Jump to the illuminated exit.';
   default:return 'Architecture restored. Both challenges completed.';
  }
 }
 /** Small, constant-size view model for React. Full evidence is exported only on demand. */
 viewSnapshot(){return {stage:this.stage,support:this.support,position:{...this.position},fall:this.fall?{...this.fall}:null,time:this.time,score:this.score,value:this.value,falls:this.falls,riderOffset:this.riderOffset,labels:this.labels,attemptCount:this.attempts.length,flight:this.flight?{...this.flight,from:{...this.flight.from}}:null};}
 snapshot(){const {attemptCount,...view}=this.viewSnapshot();return {...view,attempts:this.attempts.map(a=>({...a}))};}
}

/** Review-only direct entry: performs real first answer, return and boarding
 * offscreen; leaves the complete second challenge and physical clock intact. */
export function preparePressureRide(s:TransportSession){
 if(s.profile!=='pressure'||s.stage!=='first')return;
 const advance=(until:()=>boolean,limit=3000)=>{for(let n=0;n<limit&&!until();n++)s.tick(1/60);if(!until())throw Error('Direct review setup failed');};
 const jump=(id:string)=>{if(!s.jump(id))throw Error('Direct review jump rejected '+id);advance(()=>!s.flight,180);};
 const correct=s.level.stations.find(st=>st.row===1&&s.math.getChallengeForRow(1)!.options[st.lane!].isCorrect)!;
 jump(correct.id);jump('entry');advance(()=>s.canJump('carrier'));jump('carrier');
 if(s.snapshot().stage!=='ride')throw Error('Direct review not aboard');
}
