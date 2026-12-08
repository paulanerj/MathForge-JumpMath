import {GRAVITY_TERRAIN,releaseGate,sweptCatch,canReach,transferWindows,type ReleaseGate,type FallMotion} from './GravityTerrain';
import {terrainPosition,terrainTrajectory} from './TerrainMotion';
import {physicalUrgency} from '../composer/ThreatAwareness';
import {defaultEncounter,validateEncounter,type EncounterProfile} from './EncounterProfile';
import type {GameEngine} from '../engine/GameEngine';
import type {Platform} from '../types';
/** Explicit opt-in gameplay authority, separate from the visual configuration. */
export const ADVENTURE_RULES=Object.freeze({breakawaySeconds:5,moveAmplitude:12,movePeriod:3.2,orbiterPeriod:3.6,orbiterRadius:19,shieldCost:3});
export type AdventureFailure='collapse'|'orbiter';
export type PlatformBehavior='stable'|'breakaway'|'moving'|'temporary'|'fading'|'spring';
export type AdventureVariant='classic'|'living'|'world'|'expedition'|'branching'|'universe'|'terrain'|'gravity';
export type HunterPath='ellipse'|'figure-eight'|'patrol'|'sweep';
export function behavior(row:number):PlatformBehavior{return row<=0?'stable':row%3===1?'breakaway':row%3===2?'moving':'stable';}
export function adventureVariantFromSearch(search:string):AdventureVariant|undefined{const q=new URLSearchParams(search);if(q.get('reviewMode')!=='1')return;return q.get('adventure')==='1'?'classic':q.get('adventure')==='2'?'living':q.get('adventure')==='3'?'world':q.get('adventure')==='4'?'expedition':q.get('adventure')==='5'?'branching':q.get('adventure')==='6'?'universe':q.get('adventure')==='7'?'terrain':q.get('adventure')==='8'?'gravity':undefined;}
export function adventureFromSearch(search:string){return adventureVariantFromSearch(search)!==undefined;}
/** All positions and clocks are in world units, not presentation units. */
export function hunterPosition(path:HunterPath,phase:number){
 if(path==='sweep')return {x:Math.sin(phase)*140,y:Math.sin(phase*3)*44+48};
 if(path==='figure-eight')return {x:Math.sin(phase)*155,y:Math.sin(phase*2)*65+35};
 if(path==='patrol')return {x:Math.sin(phase)*155,y:Math.cos(phase)*36+35};
 return {x:Math.sin(phase)*155,y:Math.cos(phase)*95+35};
}
/** Deterministic gameplay. Old lock-on-launch mode is still available. The new mode
 * tracks the selected moving destination until actual commitment; no math is resolved early. */
export class AdventureRuntime {
 time=0;energy=0;chain=0;chainRewards=0;routeGems=0;fluency=.5;manualShieldUses=0;timeBoostUses=0;shieldHits=0;failures=0;failure:AdventureFailure|null=null;stabilizerUses=0;collected=0;
 private standingSince=0;private supportId:string|null=null;private origins=new Map<string,{x:number;y:number}>();private locked=new Set<string>();private earned=new Set<string>();private rowStart=0;private hazardDisabled=false;private checkedRow=-1;private shieldUntil=0;
 private supportBonus=0;private supportBase:number=ADVENTURE_RULES.breakawaySeconds;private springSupport=false;private flightSpring=false;private secondaryDisabled=false;private flightGem=false;private flightBonus=false;private boostUsed=false;private launchRatio=1;private stabilized=false;private warningSent=false;private lastCue:number|null=null;
 private gravityCarrier:string|null=null;
 gate:ReleaseGate|null=null;fall:FallMotion|null=null;private gateStart=0;
 readonly encounter:EncounterProfile;
 constructor(readonly variant:AdventureVariant='classic',profile:EncounterProfile=defaultEncounter()){this.encounter=Object.freeze(validateEncounter(profile));}
 get gravity(){return this.variant==='gravity';}
 get terrain(){return this.variant==='terrain'||this.gravity;}
 get living(){return this.variant!=='classic';}
 get world(){return this.variant==='world'||this.expedition;}
 get expedition(){return this.variant==='expedition'||this.branching;}
 get branching(){return this.variant==='branching'||this.variant==='universe'||this.terrain;}
 supportKind(p:Platform):PlatformBehavior{if(this.terrain)return terrainTrajectory(p).kind==='stable'?'stable':'moving';return this.branching&&p.route?.supportSeconds?'temporary':this.platformBehavior(p.rowIdx);}
 platformBehavior(row:number):PlatformBehavior{return this.world&&row>0?(row%9===6?'spring':row%9===7?'fading':row%6===4?'temporary':behavior(row)):behavior(row);}
 reset(){this.gravityCarrier=null;this.gate=null;this.fall=null;this.gateStart=0;this.time=0;this.energy=0;this.chain=0;this.chainRewards=0;this.routeGems=0;this.fluency=.5;this.manualShieldUses=0;this.timeBoostUses=0;this.flightGem=false;this.flightBonus=false;this.springSupport=false;this.flightSpring=false;this.secondaryDisabled=false;this.boostUsed=false;this.launchRatio=1;this.supportBase=ADVENTURE_RULES.breakawaySeconds;this.shieldHits=0;this.failures=0;this.failure=null;this.stabilizerUses=0;this.collected=0;this.standingSince=0;this.supportId=null;this.origins.clear();this.locked.clear();this.earned.clear();this.rowStart=0;this.hazardDisabled=false;this.checkedRow=-1;this.shieldUntil=0;this.supportBonus=0;this.stabilized=false;this.warningSent=false;this.lastCue=null;}
 get support(){return this.supportId;}
 get shieldActive(){return this.time<this.shieldUntil;}
 get supportDuration(){return this.gravity&&this.gate?this.gate.at-this.gateStart:this.supportBase+this.supportBonus;}
 remaining(){if(this.gravity)return this.gate?Math.max(0,this.gate.at-this.time):null;return this.supportId?Math.max(0,this.supportDuration-(this.time-this.standingSince)):null;}
 isCollapsed(p:Platform){return this.failure==='collapse'&&p.id===this.supportId;}
 onLaunch(p:Platform,e?:GameEngine){if(!this.living)this.locked.add(p.id);this.flightGem=false;this.flightBonus=false;this.flightSpring=this.springSupport;this.launchRatio=e?Math.max(0,Math.min(1,e.state.timeLeft/e.config.gameplay.turnTimeLimit)):1;}
 onWrong(p:Platform){this.locked.delete(p.id);this.checkedRow=-1;this.flightGem=false;this.flightBonus=false;if(this.world){this.chain=0;this.fluency*=.75;}}
 /** Every option gets the same visible gem; only confirmed correct commitment can collect it. */
 hasGem(p:Platform,currentRow:number){return this.living&&!this.world&&p.rowIdx===currentRow+1&&!p.shattered&&!this.earned.has(p.id);}
 onLand(p:Platform,e?:GameEngine,award=true){this.locked.add(p.id);if(award&&!this.earned.has(p.id)){this.earned.add(p.id);this.energy++;if(this.branching&&p.route){this.energy+=p.route.reward;e?.presentation.signal('branch');}if(this.living){this.collected++;e?.presentation.signal('collect');e?.audio.play('adventure.collect');}if(this.world){this.chain++;this.fluency=this.fluency*.75+this.launchRatio*.25;if(this.flightGem){this.routeGems++;this.energy++;if(this.flightBonus){this.routeGems++;this.energy++;}}if(this.chain%3===0){this.chainRewards++;this.energy++;}}}this.flightGem=false;this.flightBonus=false;this.boostUsed=false;const kind=this.supportKind(p);this.supportId=kind==='breakaway'||kind==='temporary'||kind==='fading'?p.id:null;this.springSupport=kind==='spring';this.flightSpring=false;this.supportBase=this.branching&&!this.terrain&&p.route?.supportSeconds?p.route.supportSeconds:kind==='temporary'?4:kind==='fading'?4.5:ADVENTURE_RULES.breakawaySeconds;this.standingSince=this.time;this.rowStart=this.time;this.hazardDisabled=false;this.secondaryDisabled=false;this.checkedRow=-1;this.supportBonus=0;this.stabilized=false;this.warningSent=false;this.lastCue=null;if(this.gravity&&e)this.attachGravity(e,p);}
 recover(){this.fall=null;this.gate=null;this.failure=null;this.flightSpring=false;this.flightGem=false;this.flightBonus=false;this.boostUsed=false;if(this.world){this.chain=0;this.fluency*=.75;}this.standingSince=this.time;this.rowStart=this.time;this.hazardDisabled=true;this.shieldUntil=0;this.supportBonus=0;this.stabilized=false;this.warningSent=false;this.lastCue=null;}
 /** Explicit power choice: spend earned energy only while standing on breakaway support. */
 stabilize(e:GameEngine){if(this.gravity||!this.living||!this.supportId||this.stabilized||this.energy<2||e.state.status!=='playing'||e.state.zyx.jumping||e.state.zyx.bouncing||e.state.zyx.falling||this.remaining()===0)return false;this.energy-=2;this.supportBonus=2;this.stabilized=true;this.stabilizerUses++;e.presentation.signal('shield');e.audio.play('adventure.shield');return true;}
 /** The same spring flight profile is used by prediction, simulation and route gems. */
 flightProfile(e:GameEngine,launched=false){const boosted=this.world&&(launched?this.flightSpring:this.springSupport);return {speed:e.config.jump.jumpSpeed*(boosted?1.15:1),apex:e.config.jump.apexHeight*(boosted?1.15:1)};}
 supportOpacity(p:Platform){return !this.gravity&&this.world&&this.supportId===p.id&&this.platformBehavior(p.rowIdx)==='fading'?Math.max(.22,(this.remaining()??0)/this.supportDuration):1;}
 /** UI and actual spending use the same availability rule. */
 canUsePower(e:GameEngine,power:'shield'|'time'|'stabilize'){
  const z=e.state.zyx;if(this.gravity||e.state.status!=='playing'||z.jumping||z.bouncing||z.falling)return false;
  if(power==='stabilize')return this.living&&!!this.supportId&&!this.stabilized&&this.energy>=2&&this.remaining()!==0;
  if(!this.world)return false;
  return power==='shield'?this.energy>=3&&!this.shieldActive:this.energy>=2&&!this.boostUsed&&e.state.timeLeft<e.config.gameplay.turnTimeLimit-.5;
 }
 /** A separate timer power never extends physical Plasma or platform lifetime. */
 usePower(e:GameEngine,power:'shield'|'time'|'stabilize'){
  if(!this.canUsePower(e,power))return false;
  if(power==='stabilize')return this.stabilize(e);
  const z=e.state.zyx;if(!this.world||e.state.status!=='playing'||z.jumping||z.bouncing||z.falling)return false;
  if(power==='shield'){if(this.energy<3||this.shieldActive)return false;this.energy-=3;this.shieldUntil=this.time+2.5;this.manualShieldUses++;}
  else{if(this.energy<2||this.boostUsed||e.state.timeLeft>=e.config.gameplay.turnTimeLimit-.5)return false;this.energy-=2;this.boostUsed=true;this.timeBoostUses++;e.state.timeLeft=Math.min(e.config.gameplay.turnTimeLimit,e.state.timeLeft+2);}
  e.presentation.signal('shield');e.audio.play('adventure.shield');return true;
 }
 /** Route gems are world objects on the launch-to-destination arc, not answer labels.
  * All lanes use the same recipe; a touched gem is only paid after a correct landing. */
 routeGem(e:GameEngine,p:Platform){const z=e.state.zyx,start=z.jumping?z.start:z,flight=this.flightProfile(e,z.jumping);const drift=Math.sin(this.time*2.1+p.rowIdx)*25;return {id:p.id,x:(start.x+p.x)/2+drift,y:(start.y+p.y)/2-flight.apex-44,r:9,bonus:this.expedition&&Math.cos((this.time-this.rowStart)*Math.PI/1.4)<-.72};}
 routeObjects(e:GameEngine){if(!this.world||this.terrain)return [];const z=e.state.zyx;return e.platformManager.platforms.filter(p=>p.rowIdx===z.currentRow+1&&!p.shattered&&!(z.jumping&&this.flightGem&&p.id===e.targetPlatform?.id)).map(p=>this.routeGem(e,p));}
 hunterPath(row:number):HunterPath{return this.branching&&this.encounter.primary!=='campaign'?this.encounter.primary:!this.living?'ellipse':this.world&&row>=9?'sweep':(['ellipse','figure-eight','patrol'] as const)[Math.max(0,Math.floor(row/3)-1)%3];}
 hunterPeriod(row:number){return !this.living?ADVENTURE_RULES.orbiterPeriod:Math.max(2.6,ADVENTURE_RULES.orbiterPeriod-Math.floor(row/3)*.15+(this.world?(.5-this.fluency)*.8:0))/(this.branching?this.encounter.pace:1);}
 orbiter(e:GameEngine,at=this.time,path?:HunterPath){const next=e.state.zyx.currentRow+1;if(this.terrain||next%3!==0||this.hazardDisabled)return null;
  const row=e.platformManager.platforms.filter(p=>p.rowIdx===next);if(row.length!==3)return null;
  const cx=row.reduce((s,p)=>s+p.x,0)/3,cy=row.reduce((s,p)=>s+p.y,0)/3;
  const phase=(at-this.rowStart)/this.hunterPeriod(next)*Math.PI*2,kind=path??this.hunterPath(next),offset=hunterPosition(kind,phase);
  // Living Universe sweepers expand and contract on the shared path clock.
  // The renderer, contact check and predictor consume the identical radius.
  const r=this.variant==='universe'&&kind==='sweep'?15+4*Math.sin(phase*2):ADVENTURE_RULES.orbiterRadius;
  return {x:cx+offset.x,y:cy+offset.y,r,path:kind};
 }
 /** Second late-route hunter uses the same authoritative clock. Fairness and contact
  * both consume this list, not a separate visual-only approximation. */
 hazards(e:GameEngine,at=this.time){const first=this.orbiter(e,at);if(!first)return [];const row=e.state.zyx.currentRow+1;if(!this.world||this.secondaryDisabled||row<6||this.fluency<.55||(this.branching&&!this.encounter.double))return [first];
  const second=this.orbiter(e,at+this.hunterPeriod(row)*.5,this.branching&&this.encounter.secondary!=='campaign'?this.encounter.secondary:undefined);return second?[first,{...second,r:this.variant==='universe'?second.r*14/ADVENTURE_RULES.orbiterRadius:14}]:[first];}
 /** Authoritative comparison observation, including latent state that can affect later flight. */
 observation(){return { ...(this.gravity?{gravityCarrier:this.gravityCarrier,gate:this.gate,fall:this.fall,gateStart:this.gateStart}:{}),variant:this.variant,encounter:this.encounter,time:this.time,energy:this.energy,chain:this.chain,chainRewards:this.chainRewards,routeGems:this.routeGems,fluency:this.fluency,manualShieldUses:this.manualShieldUses,timeBoostUses:this.timeBoostUses,shieldHits:this.shieldHits,failures:this.failures,failure:this.failure,stabilizerUses:this.stabilizerUses,collected:this.collected,standingSince:this.standingSince,supportId:this.supportId,origins:[...this.origins],locked:[...this.locked],earned:[...this.earned],rowStart:this.rowStart,hazardDisabled:this.hazardDisabled,checkedRow:this.checkedRow,shieldUntil:this.shieldUntil,supportBonus:this.supportBonus,supportBase:this.supportBase,springSupport:this.springSupport,flightSpring:this.flightSpring,secondaryDisabled:this.secondaryDisabled,flightGem:this.flightGem,flightBonus:this.flightBonus,boostUsed:this.boostUsed,launchRatio:this.launchRatio,stabilized:this.stabilized,warningSent:this.warningSent,lastCue:this.lastCue};}
 /** Allocation-free comparison of the same latent fields as observation(). */
 sameState(other:AdventureRuntime):boolean {
   if(this.gravity&&(this.gravityCarrier!==other.gravityCarrier||this.gateStart!==other.gateStart||JSON.stringify(this.gate)!==JSON.stringify(other.gate)||JSON.stringify(this.fall)!==JSON.stringify(other.fall)))return false;
  if(this.variant!==other.variant||
   this.time!==other.time||
   this.energy!==other.energy||
   this.chain!==other.chain||
   this.chainRewards!==other.chainRewards||
   this.routeGems!==other.routeGems||
   this.fluency!==other.fluency||
   this.manualShieldUses!==other.manualShieldUses||
   this.timeBoostUses!==other.timeBoostUses||
   this.shieldHits!==other.shieldHits||
   this.failures!==other.failures||
   this.failure!==other.failure||
   this.stabilizerUses!==other.stabilizerUses||
   this.collected!==other.collected||
   this.standingSince!==other.standingSince||
   this.supportId!==other.supportId||
   this.rowStart!==other.rowStart||
   this.hazardDisabled!==other.hazardDisabled||
   this.checkedRow!==other.checkedRow||
   this.shieldUntil!==other.shieldUntil||
   this.supportBonus!==other.supportBonus||
   this.supportBase!==other.supportBase||
   this.springSupport!==other.springSupport||
   this.flightSpring!==other.flightSpring||
   this.secondaryDisabled!==other.secondaryDisabled||
   this.flightGem!==other.flightGem||
   this.flightBonus!==other.flightBonus||
   this.boostUsed!==other.boostUsed||
   this.launchRatio!==other.launchRatio||
   this.stabilized!==other.stabilized||
   this.warningSent!==other.warningSent||
   this.lastCue!==other.lastCue)return false;
  const a=this.encounter,b=other.encounter;if(a.schema!==b.schema||a.primary!==b.primary||a.secondary!==b.secondary||a.pace!==b.pace||a.double!==b.double)return false;
  if(this.origins.size!==other.origins.size||this.locked.size!==other.locked.size||this.earned.size!==other.earned.size)return false;
  const origins=other.origins.entries();for(const [id,v] of this.origins){const q=origins.next().value;if(!q||q[0]!==id||q[1].x!==v.x||q[1].y!==v.y)return false;}
  const locked=other.locked.values();for(const id of this.locked)if(locked.next().value!==id)return false;
  const earned=other.earned.values();for(const id of this.earned)if(earned.next().value!==id)return false;
  return true;
 }
 /** Exact same movement formula for rendered platforms and predictor. */
 /** The committed carrier is identified by the earned/locked landing, never by guessed correctness. */
 carrier(e:GameEngine){if(this.gravity)return e.platformManager.platforms.find(p=>p.id===this.gravityCarrier);return this.terrain?e.platformManager.platforms.find(p=>p.rowIdx===e.state.zyx.currentRow&&this.locked.has(p.id)):undefined;}
 /** Initialize or reattach to a physical support without awarding anything. */
 attachGravity(e:GameEngine,p:Platform){
  if(!this.gravity)return;
  this.gravityCarrier=p.id;this.fall=null;this.gateStart=this.time;
  if(!this.origins.has(p.id))this.origins.set(p.id,{x:p.x,y:p.y});
  this.gate=releaseGate(p,this.origins.get(p.id)!,this.time);
  this.supportId=this.gate?p.id:null;this.warningSent=false;
 }
 beginFall(e:GameEngine,vx:number){
  if(!this.gravity||this.fall)return;
  this.fall={vx,vy:0,row:e.state.zyx.currentRow};this.gate=null;this.supportId=null;this.failures++;
  this.chain=0;this.fluency*=.75;e.startGravityFall();
 }
 /** Predict the very same destination coordinates used in live motion. */
 private gravityPosition(e:GameEngine,p:Platform,at:number){return this.origins.has(p.id)?this.position(e,p,at):this.terrain?terrainPosition(p,terrainTrajectory(p),at):p;}
 gravityReachable(e:GameEngine,p:Platform,wait=0){
  const carrier=this.carrier(e),from=carrier?this.gravityPosition(e,carrier,this.time+wait):e.state.zyx;
  return canReach(from,this.gravityPosition(e,p,this.time+wait+1/this.flightProfile(e).speed));
 }
 windows(e:GameEngine,p:Platform,horizon=8){
  if(!this.gravity)return [];
  const carrier=this.carrier(e),from=(t:number)=>carrier?this.gravityPosition(e,carrier,t):e.state.zyx;
  return transferWindows(from,t=>this.gravityPosition(e,p,t),this.time,Math.min(this.gate?.at??Infinity,this.time+horizon),1/this.flightProfile(e).speed,w=>this.safeJump(e,p,w));
 }
 private position(e:GameEngine,p:Platform,at:number){if(this.terrain)return terrainPosition(this.origins.get(p.id)??p,terrainTrajectory(p),at);const pv=e.state.schema.progressionVector,mag=Math.hypot(pv.x,pv.y)||1;const base=this.origins.get(p.id)??p;
  const offset=Math.sin(at*Math.PI*2/ADVENTURE_RULES.movePeriod)*ADVENTURE_RULES.moveAmplitude;
  return {x:base.x-pv.y/mag*offset,y:base.y+pv.x/mag*offset};}
 safeJump(e:GameEngine,p:Platform,wait=0){const z=e.state.zyx,k=e.config.jump,flight=this.flightProfile(e),duration=1/flight.speed;
  if(!Number.isFinite(wait)||wait<0)return false;
  if(this.gravity&&!this.gravityReachable(e,p,wait))return false;
  if(this.expedition&&(wait>= (this.remaining()??Infinity)||(!this.terrain&&wait+duration+1/60>=e.state.timeLeft)))return false;
  const wave=e.state.wave,collision=e.config.wave.proximityCollisionDist;const carrier=this.carrier(e),start=carrier&&this.origins.has(carrier.id)?this.position(e,carrier,this.time+wait):z;let previousY=start.y;
  const waveAt=(elapsed:number)=>wave?wave.y-wave.speed*Math.max(0,elapsed-e.plasmaShield):Infinity;
  if(this.expedition&&wave&&!wave.hit&&waveAt(wait)<=start.y+collision)return false;
  for(let i=0;i<=Math.ceil(duration*60);i++){const seconds=Math.min(duration,i/60),u=seconds/duration;
   const arc=u<k.arcKeyframe1?u/k.arcKeyframe1*.5:u<k.arcKeyframe2?.5:.5+(u-k.arcKeyframe2)/(1-k.arcKeyframe2)*.5;
   const target=(this.terrain||this.living&&this.platformBehavior(p.rowIdx)==='moving'&&!this.locked.has(p.id))&&this.origins.has(p.id)?this.position(e,p,this.time+wait+seconds):p;
   const x=start.x+(target.x-start.x)*u,y=start.y+(target.y-start.y)*u-Math.sin(arc*Math.PI)*flight.apex-44;
   if(this.expedition&&wave&&!wave.hit&&waveAt(wait+seconds)<=previousY+collision)return false;previousY=y+44;
   if(this.hazards(e,this.time+wait+seconds).some(o=>Math.hypot(x-o.x,y-o.y)<o.r+23))return false;
  }return true;
 }
 /** Suppress the encounter if it removes all sampled safe windows. */
 ensureFair(e:GameEngine){if(!this.orbiter(e)||e.state.zyx.jumping||e.state.zyx.bouncing)return true;
  const choices=e.platformManager.platforms.filter(p=>p.rowIdx===e.state.zyx.currentRow+1&&p.isCorrect&&!p.shattered);const p=choices[0];if(!p){this.hazardDisabled=true;return false;}
  const wave=e.state.wave,z=e.state.zyx;const pressureBudget=this.expedition&&wave&&!wave.hit?Math.max(0,(wave.y-z.y-e.config.wave.proximityCollisionDist)/Math.max(.001,wave.speed)+e.plasmaShield):Infinity;
  const budget=Math.min(e.state.timeLeft,this.remaining()??Infinity,pressureBudget)-1/this.flightProfile(e).speed-.15;
  const hasWindow=()=>{if(budget<0&&this.expedition)return choices.some(c=>this.safeJump(e,c,0));for(let w=0;w<=Math.min(this.hunterPeriod(p.rowIdx),Math.max(0,budget));w+=.1)if(choices.some(c=>this.safeJump(e,c,w)))return true;return false;};
  if(hasWindow())return true;
  if(this.world&&this.hazards(e).length>1){this.secondaryDisabled=true;if(hasWindow())return true;}
  this.hazardDisabled=true;return false;
 }
 advance(e:GameEngine,dt:number){if(e.state.status!=='playing')return;this.time+=dt;const z=e.state.zyx;
  const previous=this.gravity?new Map(e.platformManager.platforms.map(p=>[p.id,{x:p.x,y:p.y}])):undefined;
  const live=new Set(e.platformManager.platforms.map(p=>p.id));for(const id of this.origins.keys())if(!live.has(id))this.origins.delete(id);for(const id of this.locked)if(!live.has(id))this.locked.delete(id);
  for(const p of e.platformManager.platforms){if(p.shattered||(!this.terrain&&(p.rowIdx!==z.currentRow+1||this.platformBehavior(p.rowIdx)!=='moving'||this.locked.has(p.id))))continue;
   if(!this.origins.has(p.id))this.origins.set(p.id,{x:p.x,y:p.y});Object.assign(p,this.position(e,p,this.time));
   if(this.living&&z.jumping&&e.targetPlatform?.id===p.id)z.target={x:p.x,y:p.y};
  }
  if(this.terrain){const carrier=this.carrier(e);if(carrier){if(z.bouncing){z.target={x:carrier.x,y:carrier.y};}else if(!z.jumping&&!z.falling){z.x=carrier.x;z.y=carrier.y;}}}
  if(this.gravity){
   if(!z.jumping&&!z.bouncing&&!z.falling&&this.gate&&this.time>=this.gate.at){this.beginFall(e,this.gate.kind==='obstruction'?-55:0);}
   if(this.fall&&z.falling){const from={x:z.x,y:z.y};const f=this.fall;f.vy=Math.min(GRAVITY_TERRAIN.maxFallSpeed,f.vy+GRAVITY_TERRAIN.gravity*dt);const to={x:z.x+f.vx*dt,y:z.y+f.vy*dt};const hit=sweptCatch(from,to,e.platformManager.platforms,previous!,f.row);z.x=hit?.x??to.x;z.y=hit?.y??to.y;if(e.checkGravityPlasma())return;if(hit){this.attachGravity(e,hit);e.catchGravitySupport(hit);}}
  }
  const remaining=this.remaining();
  if(!this.gravity&&!z.jumping&&!z.bouncing&&!z.falling&&remaining===0){this.fail(e,'collapse');return;}
  if(this.living&&!z.jumping&&!z.bouncing&&!z.falling&&remaining!==null&&remaining<=1.5&&!this.warningSent){this.warningSent=true;e.presentation.signal('warning');e.audio.play('adventure.warning');}
  if(this.living&&!z.jumping&&!z.bouncing&&!z.falling){const ratio=physicalUrgency(e).ratio;const cue=ratio<=.2?2:ratio<=.35?1:ratio<=.6?0:null;if(cue!==this.lastCue){this.lastCue=cue;if(cue!==null)e.audio.play('adventure.expression');}}
  if(!z.jumping&&!z.bouncing&&!z.falling&&this.checkedRow!==z.currentRow){this.checkedRow=z.currentRow;this.ensureFair(e);}
 }
 contact(e:GameEngine){if(e.state.status!=='playing'||!e.state.zyx.jumping)return false;
  const z=e.state.zyx;if(this.world&&!this.terrain&&e.targetPlatform&&!this.flightGem){const g=this.routeGem(e,e.targetPlatform);if(Math.hypot(z.x-g.x,z.y-44-g.y)<g.r+18){this.flightGem=true;this.flightBonus=g.bonus;}}
  if(this.shieldActive||!this.hazards(e).some(o=>Math.hypot(z.x-o.x,z.y-44-o.y)<o.r+23))return false;
  if(this.energy>=ADVENTURE_RULES.shieldCost){this.energy-=ADVENTURE_RULES.shieldCost;this.shieldHits++;this.shieldUntil=this.time+1.1;e.presentation.signal('shield');if(this.living)e.audio.play('adventure.shield');return false;}
  this.fail(e,'orbiter');return true;
 }
 private fail(e:GameEngine,reason:AdventureFailure){this.failure=reason;e.presentation.signal(reason==='collapse'?'collapse':'warning');this.flightGem=false;if(this.world)this.chain=0;this.failures++;e.triggerDeath('void');}
}
