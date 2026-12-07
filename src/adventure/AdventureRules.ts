import type {GameEngine} from '../engine/GameEngine';
import type {Platform} from '../types';
/** Explicit opt-in gameplay authority, separate from the visual configuration. */
export const ADVENTURE_RULES=Object.freeze({breakawaySeconds:5,moveAmplitude:12,movePeriod:3.2,orbiterPeriod:3.6,orbiterRadius:19,shieldCost:3});
export type AdventureFailure='collapse'|'orbiter';
export type PlatformBehavior='stable'|'breakaway'|'moving';
export type AdventureVariant='classic'|'living';
export type HunterPath='ellipse'|'figure-eight'|'patrol';
export function behavior(row:number):PlatformBehavior{return row<=0?'stable':row%3===1?'breakaway':row%3===2?'moving':'stable';}
export function adventureVariantFromSearch(search:string):AdventureVariant|undefined{const q=new URLSearchParams(search);if(q.get('reviewMode')!=='1')return;return q.get('adventure')==='1'?'classic':q.get('adventure')==='2'?'living':undefined;}
export function adventureFromSearch(search:string){return adventureVariantFromSearch(search)!==undefined;}
/** All positions and clocks are in world units, not presentation units. */
export function hunterPosition(path:HunterPath,phase:number){
 if(path==='figure-eight')return {x:Math.sin(phase)*155,y:Math.sin(phase*2)*65+35};
 if(path==='patrol')return {x:Math.sin(phase)*155,y:Math.cos(phase)*36+35};
 return {x:Math.sin(phase)*155,y:Math.cos(phase)*95+35};
}
/** Deterministic gameplay. Old lock-on-launch mode is still available. The new mode
 * tracks the selected moving destination until actual commitment; no math is resolved early. */
export class AdventureRuntime {
 time=0;energy=0;shieldHits=0;failures=0;failure:AdventureFailure|null=null;stabilizerUses=0;collected=0;
 private standingSince=0;private supportId:string|null=null;private origins=new Map<string,{x:number;y:number}>();private locked=new Set<string>();private earned=new Set<string>();private rowStart=0;private hazardDisabled=false;private checkedRow=-1;private shieldUntil=0;
 private supportBonus=0;private stabilized=false;private warningSent=false;private lastCue:number|null=null;
 constructor(readonly variant:AdventureVariant='classic'){}
 get living(){return this.variant==='living';}
 reset(){this.time=0;this.energy=0;this.shieldHits=0;this.failures=0;this.failure=null;this.stabilizerUses=0;this.collected=0;this.standingSince=0;this.supportId=null;this.origins.clear();this.locked.clear();this.earned.clear();this.rowStart=0;this.hazardDisabled=false;this.checkedRow=-1;this.shieldUntil=0;this.supportBonus=0;this.stabilized=false;this.warningSent=false;this.lastCue=null;}
 get support(){return this.supportId;}
 get shieldActive(){return this.time<this.shieldUntil;}
 get supportDuration(){return ADVENTURE_RULES.breakawaySeconds+this.supportBonus;}
 remaining(){return this.supportId?Math.max(0,this.supportDuration-(this.time-this.standingSince)):null;}
 isCollapsed(p:Platform){return this.failure==='collapse'&&p.id===this.supportId;}
 onLaunch(p:Platform){if(!this.living)this.locked.add(p.id);}
 onWrong(p:Platform){this.locked.delete(p.id);this.checkedRow=-1;}
 /** Every option gets the same visible gem; only confirmed correct commitment can collect it. */
 hasGem(p:Platform,currentRow:number){return this.living&&p.rowIdx===currentRow+1&&!p.shattered&&!this.earned.has(p.id);}
 onLand(p:Platform,e?:GameEngine){this.locked.add(p.id);if(!this.earned.has(p.id)){this.earned.add(p.id);this.energy++;if(this.living){this.collected++;e?.audio.play('adventure.collect');}}this.supportId=behavior(p.rowIdx)==='breakaway'?p.id:null;this.standingSince=this.time;this.rowStart=this.time;this.hazardDisabled=false;this.checkedRow=-1;this.supportBonus=0;this.stabilized=false;this.warningSent=false;this.lastCue=null;}
 recover(){this.failure=null;this.standingSince=this.time;this.rowStart=this.time;this.hazardDisabled=true;this.shieldUntil=0;this.supportBonus=0;this.stabilized=false;this.warningSent=false;this.lastCue=null;}
 /** Explicit power choice: spend earned energy only while standing on breakaway support. */
 stabilize(e:GameEngine){if(!this.living||!this.supportId||this.stabilized||this.energy<2||e.state.status!=='playing'||e.state.zyx.jumping||e.state.zyx.bouncing||e.state.zyx.falling||this.remaining()===0)return false;this.energy-=2;this.supportBonus=2;this.stabilized=true;this.stabilizerUses++;e.audio.play('adventure.shield');return true;}
 hunterPath(row:number):HunterPath{return !this.living?'ellipse':(['ellipse','figure-eight','patrol'] as const)[Math.max(0,Math.floor(row/3)-1)%3];}
 hunterPeriod(row:number){return !this.living?ADVENTURE_RULES.orbiterPeriod:Math.max(2.6,ADVENTURE_RULES.orbiterPeriod-Math.floor(row/3)*.15);}
 orbiter(e:GameEngine,at=this.time){const next=e.state.zyx.currentRow+1;if(next%3!==0||this.hazardDisabled)return null;
  const row=e.platformManager.platforms.filter(p=>p.rowIdx===next);if(row.length!==3)return null;
  const cx=row.reduce((s,p)=>s+p.x,0)/3,cy=row.reduce((s,p)=>s+p.y,0)/3;
  const phase=(at-this.rowStart)/this.hunterPeriod(next)*Math.PI*2,offset=hunterPosition(this.hunterPath(next),phase);
  return {x:cx+offset.x,y:cy+offset.y,r:ADVENTURE_RULES.orbiterRadius};
 }
 /** Exact same movement formula for rendered platforms and predictor. */
 private position(e:GameEngine,p:Platform,at:number){const pv=e.state.schema.progressionVector,mag=Math.hypot(pv.x,pv.y)||1;const base=this.origins.get(p.id)??p;
  const offset=Math.sin(at*Math.PI*2/ADVENTURE_RULES.movePeriod)*ADVENTURE_RULES.moveAmplitude;
  return {x:base.x-pv.y/mag*offset,y:base.y+pv.x/mag*offset};}
 safeJump(e:GameEngine,p:Platform,wait=0){const z=e.state.zyx,k=e.config.jump,duration=1/k.jumpSpeed;
  for(let i=0;i<=Math.ceil(duration*60);i++){const seconds=Math.min(duration,i/60),u=seconds/duration;
   const arc=u<k.arcKeyframe1?u/k.arcKeyframe1*.5:u<k.arcKeyframe2?.5:.5+(u-k.arcKeyframe2)/(1-k.arcKeyframe2)*.5;
   const target=this.living&&behavior(p.rowIdx)==='moving'&&!this.locked.has(p.id)&&this.origins.has(p.id)?this.position(e,p,this.time+wait+seconds):p;
   const x=z.x+(target.x-z.x)*u,y=z.y+(target.y-z.y)*u-Math.sin(arc*Math.PI)*k.apexHeight-44;
   const o=this.orbiter(e,this.time+wait+seconds);if(o&&Math.hypot(x-o.x,y-o.y)<o.r+23)return false;
  }return true;
 }
 /** Suppress the encounter if it removes all sampled safe windows. */
 ensureFair(e:GameEngine){if(!this.orbiter(e)||e.state.zyx.jumping||e.state.zyx.bouncing)return true;
  const p=e.platformManager.platforms.find(p=>p.rowIdx===e.state.zyx.currentRow+1&&p.isCorrect&&!p.shattered);if(!p){this.hazardDisabled=true;return false;}
  const budget=Math.min(e.state.timeLeft,this.remaining()??Infinity)-1/e.config.jump.jumpSpeed-.15;
  for(let w=0;w<=Math.min(this.hunterPeriod(p.rowIdx),Math.max(0,budget));w+=.1)if(this.safeJump(e,p,w))return true;
  this.hazardDisabled=true;return false;
 }
 advance(e:GameEngine,dt:number){if(e.state.status!=='playing')return;this.time+=dt;const z=e.state.zyx;
  const live=new Set(e.platformManager.platforms.map(p=>p.id));for(const id of this.origins.keys())if(!live.has(id))this.origins.delete(id);for(const id of this.locked)if(!live.has(id))this.locked.delete(id);
  for(const p of e.platformManager.platforms){if(p.shattered||p.rowIdx!==z.currentRow+1||behavior(p.rowIdx)!=='moving'||this.locked.has(p.id))continue;
   if(!this.origins.has(p.id))this.origins.set(p.id,{x:p.x,y:p.y});Object.assign(p,this.position(e,p,this.time));
   if(this.living&&z.jumping&&e.targetPlatform?.id===p.id)z.target={x:p.x,y:p.y};
  }
  const remaining=this.remaining();
  if(!z.jumping&&!z.bouncing&&!z.falling&&remaining===0){this.fail(e,'collapse');return;}
  if(this.living&&!z.jumping&&!z.bouncing&&!z.falling&&remaining!==null&&remaining<=1.5&&!this.warningSent){this.warningSent=true;e.audio.play('adventure.warning');}
  if(this.living&&!z.jumping&&!z.bouncing&&!z.falling){const ratio=e.state.timeLeft/e.config.gameplay.turnTimeLimit;const cue=ratio<=.2?2:ratio<=.35?1:ratio<=.6?0:null;if(cue!==null&&cue!==this.lastCue){this.lastCue=cue;e.audio.play('adventure.expression');}}
  if(!z.jumping&&!z.bouncing&&!z.falling&&this.checkedRow!==z.currentRow){this.checkedRow=z.currentRow;this.ensureFair(e);}
 }
 contact(e:GameEngine){if(e.state.status!=='playing'||!e.state.zyx.jumping||this.shieldActive)return false;
  const z=e.state.zyx,o=this.orbiter(e);if(!o||Math.hypot(z.x-o.x,z.y-44-o.y)>=o.r+23)return false;
  if(this.energy>=ADVENTURE_RULES.shieldCost){this.energy-=ADVENTURE_RULES.shieldCost;this.shieldHits++;this.shieldUntil=this.time+1.1;if(this.living)e.audio.play('adventure.shield');return false;}
  this.fail(e,'orbiter');return true;
 }
 private fail(e:GameEngine,reason:AdventureFailure){this.failure=reason;this.failures++;e.triggerDeath('void');}
}
