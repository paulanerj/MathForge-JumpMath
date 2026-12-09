import {MathChallengeEngine} from '../math/MathChallengeEngine';
import {SeedableMathRng} from '../math/MathRng';
import {LEVEL_DATABASE} from '../engine/LevelDatabase';
import type {Vector2D} from '../types';
import {TRANSPORT_LEVELS,TRANSPORT_RULES,carrierAt,reachable,smooth,validateLevel,type TransportId,type Station} from './TransportLevel';

export type TravelStage='first'|'return'|'board'|'ride'|'second'|'summit'|'complete';
interface Flight {from:Vector2D;to:string;source:string;elapsed:number;duration:number;returning:boolean}
export interface TravelAttempt {row:number;optionId:string;correct:boolean}
export class TransportSession {
 readonly level;readonly math;readonly initialValue:number;
 readonly labels:Readonly<Record<string,string>>;
 readonly attempts:TravelAttempt[]=[];
 time=0;stage:TravelStage='first';support='entry';position:Vector2D;
 flight:Flight|null=null;feedback='';feedbackUntil=0;landAt=-10;boardedAt=-1;departedAt=-1;
 constructor(id:TransportId,readonly seed='transport-r1'){
  this.level=TRANSPORT_LEVELS[id];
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
 get objective(){const row=this.stage==='first'?1:this.stage==='second'?2:0;return row?this.math.getChallengeForRow(row)?.prompt.equation??'':null;}
 station(id:string):Station{const p=this.level.stations.find(p=>p.id===id);if(!p)throw Error('Unknown station '+id);return p;}
 positionOf(id:string,at=this.time):Vector2D{if(id==='carrier'){const c=carrierAt(this.level.carrier,at);return {x:c.x,y:c.y};}return this.station(id).pos;}
 /** Semantic route and physical availability are separate. A closed dock cannot
  * be boarded by tapping a moving carrier, even if it is within jump distance. */
 desired():readonly string[]{
  switch(this.stage){case 'first':return this.level.edges.entry.filter(id=>id.startsWith('a'));case 'return':return ['entry'];case 'board':return ['carrier'];case 'ride':return ['exit'];case 'second':return this.level.edges.exit.filter(id=>id.startsWith('b'));case 'summit':return ['summit'];default:return [];}
 }
 canJump(id:string){
  if(this.flight||!this.desired().includes(id)||!this.level.edges[this.support]?.includes(id))return false;
  if(id==='carrier'&&(this.carrier.dock!=='entry'||this.carrier.remaining<TRANSPORT_RULES.flight+1e-6))return false;
  if(this.support==='carrier'&&(this.carrier.dock!=='exit'||this.carrier.remaining<TRANSPORT_RULES.flight+1e-6))return false;
  return reachable(this.position,this.positionOf(id,this.time+TRANSPORT_RULES.flight));
 }
 jump(id:string){
  if(!this.canJump(id))return false;
  this.flight={from:{...this.position},to:id,source:this.support,elapsed:0,duration:TRANSPORT_RULES.flight,returning:false};
  this.feedback='';return true;
 }
 private land(f:Flight){
  this.position={...this.positionOf(f.to)};this.landAt=this.time;this.flight=null;
  if(f.returning){this.support=f.to;return;}
  const target=this.station(f.to);
  if(target.row){
   const challenge=this.math.getChallengeForRow(target.row)!,option=challenge.options[target.lane!];
   const result=this.math.resolveAnswer(challenge.id,option.id);
   this.attempts.push({row:target.row,optionId:option.id,correct:result.correct});
   if(!result.correct){
    this.feedback='Try another number';this.feedbackUntil=this.time+2;
    this.flight={from:{...this.position},to:f.source,source:f.to,elapsed:0,duration:TRANSPORT_RULES.bounce,returning:true};return;
   }
   this.feedback='Correct';this.feedbackUntil=this.time+1.3;
   this.support=f.to;this.stage=target.row===1?'return':'summit';return;
  }
  this.support=f.to;
  if(f.to==='entry')this.stage='board';
  else if(f.to==='carrier'){this.stage='ride';this.boardedAt=this.time;}
  else if(f.to==='exit'){this.stage='second';this.departedAt=this.time;}
  else if(f.to==='summit')this.stage='complete';
 }
 /** Fixed simulation clock; no external time, no answer-dependent motion. */
 tick(dt:number){
  if(!Number.isFinite(dt)||dt<=0||dt>.1||this.stage==='complete')return;
  this.time+=dt;
  if(this.feedbackUntil<=this.time)this.feedback='';
  const f=this.flight;
  if(f){f.elapsed+=dt;const u=Math.min(1,f.elapsed/f.duration),v=smooth(u),target=this.positionOf(f.to);
   this.position={x:f.from.x+(target.x-f.from.x)*v,y:f.from.y+(target.y-f.from.y)*v-82*4*u*(1-u)};
   if(u>=1-1e-9)this.land(f);
  }else if(this.support==='carrier')this.position=this.positionOf('carrier');
 }
 instruction(){
  switch(this.stage){
   case 'first':case 'second':return 'Choose the number that completes the equation.';
   case 'return':return 'Return to the departure dock.';
   case 'board':return this.carrier.dock==='entry'&&this.carrier.remaining>=TRANSPORT_RULES.flight?'Tap the docked '+(this.level.id==='tower'?'lift':'ferry')+' to board.':'Wait for the carrier to dock.';
   case 'ride':return this.carrier.dock==='exit'&&this.carrier.remaining>=TRANSPORT_RULES.flight?'Tap the arrival station to disembark.':'Ride to the far station.';
   case 'summit':return 'Jump to the illuminated exit.';
   default:return 'Architecture restored. Both challenges completed.';
  }
 }
 snapshot(){return {stage:this.stage,support:this.support,position:{...this.position},time:this.time,score:this.score,value:this.value,labels:this.labels,attempts:this.attempts.map(a=>({...a})),flight:this.flight?{...this.flight}:null};}
}
