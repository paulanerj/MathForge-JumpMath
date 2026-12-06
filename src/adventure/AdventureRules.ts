import type {GameEngine} from '../engine/GameEngine';
import type {Platform} from '../types';
/** Explicit opt-in gameplay authority, separate from the visual configuration. */
export const ADVENTURE_RULES=Object.freeze({breakawaySeconds:5,moveAmplitude:12,movePeriod:3.2,orbiterPeriod:3.6,orbiterRadius:19,shieldCost:3});
export type AdventureFailure='collapse'|'orbiter';
export type PlatformBehavior='stable'|'breakaway'|'moving';
export function behavior(row:number):PlatformBehavior{return row<=0?'stable':row%3===1?'breakaway':row%3===2?'moving':'stable';}
export function adventureFromSearch(search:string){const q=new URLSearchParams(search);return q.get('reviewMode')==='1'&&q.get('adventure')==='1';}
/** Runtime is deterministic and does not generate answers or modify math correctness.
 * Only upcoming platforms move. The selected target locks at launch and stays locked after commitment. */
export class AdventureRuntime {
 time=0;energy=0;shieldHits=0;failures=0;failure:AdventureFailure|null=null;
 private standingSince=0;private supportId:string|null=null;private origins=new Map<string,{x:number;y:number}>();private locked=new Set<string>();private earned=new Set<string>();private rowStart=0;private hazardDisabled=false;private checkedRow=-1;private shieldUntil=0;
 reset(){this.time=0;this.energy=0;this.shieldHits=0;this.failures=0;this.failure=null;this.standingSince=0;this.supportId=null;this.origins.clear();this.locked.clear();this.earned.clear();this.rowStart=0;this.hazardDisabled=false;this.checkedRow=-1;this.shieldUntil=0;}
 get support(){return this.supportId;}
 get shieldActive(){return this.time<this.shieldUntil;}
 remaining(){return this.supportId?Math.max(0,ADVENTURE_RULES.breakawaySeconds-(this.time-this.standingSince)):null;}
 isCollapsed(p:Platform){return this.failure==='collapse'&&p.id===this.supportId;}
 onLaunch(p:Platform){this.locked.add(p.id);}
 onWrong(p:Platform){this.locked.delete(p.id);this.checkedRow=-1;}
 onLand(p:Platform){this.locked.add(p.id);if(!this.earned.has(p.id)){this.earned.add(p.id);this.energy++;}this.supportId=behavior(p.rowIdx)==='breakaway'?p.id:null;this.standingSince=this.time;this.rowStart=this.time;this.hazardDisabled=false;this.checkedRow=-1;}
 recover(){this.failure=null;this.standingSince=this.time;this.rowStart=this.time;this.hazardDisabled=true;this.shieldUntil=0;}
 /** Hazard is anchored to the next row, not to the camera. It traverses the two-row corridor. */
 orbiter(e:GameEngine,at=this.time){const next=e.state.zyx.currentRow+1;if(next%3!==0||this.hazardDisabled)return null;
  const row=e.platformManager.platforms.filter(p=>p.rowIdx===next);if(row.length!==3)return null;
  const cx=row.reduce((s,p)=>s+p.x,0)/3,cy=row.reduce((s,p)=>s+p.y,0)/3;
  const phase=(at-this.rowStart)/ADVENTURE_RULES.orbiterPeriod*Math.PI*2;
  return {x:cx+Math.sin(phase)*155,y:cy+Math.cos(phase)*95+35,r:ADVENTURE_RULES.orbiterRadius};
 }
 /** Actual engine jump geometry, evaluated for temporal reachability. No answer data is altered. */
 safeJump(e:GameEngine,p:Platform,wait=0){const z=e.state.zyx,k=e.config.jump,duration=1/k.jumpSpeed;
  for(let i=0;i<=Math.ceil(duration*60);i++){const seconds=Math.min(duration,i/60),u=seconds/duration;
   const arc=u<k.arcKeyframe1?u/k.arcKeyframe1*.5:u<k.arcKeyframe2?.5:.5+(u-k.arcKeyframe2)/(1-k.arcKeyframe2)*.5;
   const x=z.x+(p.x-z.x)*u,y=z.y+(p.y-z.y)*u-Math.sin(arc*Math.PI)*k.apexHeight-44;
   const o=this.orbiter(e,this.time+wait+seconds);if(o&&Math.hypot(x-o.x,y-o.y)<o.r+23)return false;
  }return true;
 }
 /** Never impose an orbiter if the sole correct answer has no sampled safe window in the initial decision window. */
 ensureFair(e:GameEngine){if(!this.orbiter(e)||e.state.zyx.jumping||e.state.zyx.bouncing)return true;
  const p=e.platformManager.platforms.find(p=>p.rowIdx===e.state.zyx.currentRow+1&&p.isCorrect&&!p.shattered);if(!p){this.hazardDisabled=true;return false;}
  const budget=Math.min(e.state.timeLeft,this.remaining()??Infinity)-1/e.config.jump.jumpSpeed-.15;
  for(let w=0;w<=Math.min(ADVENTURE_RULES.orbiterPeriod,Math.max(0,budget));w+=.1)if(this.safeJump(e,p,w))return true;
  this.hazardDisabled=true;return false;
 }
 advance(e:GameEngine,dt:number){if(e.state.status!=='playing')return;this.time+=dt;const z=e.state.zyx;
  // Prune auxiliary registries to the same live platform set as the engine.
  const live=new Set(e.platformManager.platforms.map(p=>p.id));for(const id of this.origins.keys())if(!live.has(id))this.origins.delete(id);for(const id of this.locked)if(!live.has(id))this.locked.delete(id);
  const pv=e.state.schema.progressionVector,mag=Math.hypot(pv.x,pv.y)||1;
  for(const p of e.platformManager.platforms){if(p.rowIdx!==z.currentRow+1||behavior(p.rowIdx)!=='moving'||this.locked.has(p.id))continue;
   if(!this.origins.has(p.id))this.origins.set(p.id,{x:p.x,y:p.y});const base=this.origins.get(p.id)!;
   const offset=Math.sin(this.time*Math.PI*2/ADVENTURE_RULES.movePeriod)*ADVENTURE_RULES.moveAmplitude;
   p.x=base.x-pv.y/mag*offset;p.y=base.y+pv.x/mag*offset;
  }
  // Support collapse is authoritative, not a decorative effect. A launched player is already safe.
  if(!z.jumping&&!z.bouncing&&!z.falling&&this.remaining()===0){this.fail(e,'collapse');return;}
  if(!z.jumping&&!z.bouncing&&!z.falling&&this.checkedRow!==z.currentRow){this.checkedRow=z.currentRow;this.ensureFair(e);}
 }
 /** Called after position integration, before landing commitment. A shield absorbs one encounter. */
 contact(e:GameEngine){if(e.state.status!=='playing'||!e.state.zyx.jumping||this.shieldActive)return false;
  const z=e.state.zyx,o=this.orbiter(e);if(!o||Math.hypot(z.x-o.x,z.y-44-o.y)>=o.r+23)return false;
  if(this.energy>=ADVENTURE_RULES.shieldCost){this.energy-=ADVENTURE_RULES.shieldCost;this.shieldHits++;this.shieldUntil=this.time+1.1;return false;}
  this.fail(e,'orbiter');return true;
 }
 private fail(e:GameEngine,reason:AdventureFailure){this.failure=reason;this.failures++;e.triggerDeath('void');}
}
