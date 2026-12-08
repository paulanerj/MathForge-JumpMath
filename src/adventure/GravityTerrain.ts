import type {Platform,Vector2D} from '../types';
import {terrainPosition,terrainTrajectory} from './TerrainMotion';

/** World units and seconds. Independent of answer, Flow and render time. */
export const GRAVITY_TERRAIN=Object.freeze({gravity:760,maxFallSpeed:680,minDecision:3,warning:1.2,reachX:460,reachUp:280,reachDown:75,bodyHalf:16});
export interface ReleaseGate {kind:'obstruction'|'edge';at:number;origin:Vector2D;side:number}
export interface FallMotion {vx:number;vy:number;row:number}
export function positionAt(p:Platform,origin:Vector2D,time:number){return terrainPosition(origin,terrainTrajectory(p),time);}
/** Retractable architecture arms only after the minimum decision allowance.
 * Then release occurs at a trajectory phase, not an arbitrary answer timer. */
export function releaseGate(p:Platform,origin:Vector2D,now:number):ReleaseGate|null{
 const t=terrainTrajectory(p);if(p.rowIdx<3||t.kind==='stable')return null;
 const kind=t.kind==='vertical'?'edge':'obstruction';
 const phase=kind==='edge'?Math.PI/2:Math.asin(.65);
 const first=(phase-t.phase)*t.period/(2*Math.PI);
 const at=first+Math.ceil((now+GRAVITY_TERRAIN.minDecision-first)/t.period)*t.period;
 return {kind,at,origin:{...origin},side:kind==='edge'?0:1};
}
export function canReach(from:Vector2D,to:Vector2D){const dx=Math.abs(to.x-from.x),dy=to.y-from.y;return dx<=GRAVITY_TERRAIN.reachX&&dy>=-GRAVITY_TERRAIN.reachUp&&dy<=GRAVITY_TERRAIN.reachDown;}
/** One tick of downward motion against moving tops. Earliest relative crossing wins. */
export function sweptCatch(from:Vector2D,to:Vector2D,platforms:readonly Platform[],previous:ReadonlyMap<string,Vector2D>,sourceRow:number){
 let hit:Platform|undefined,first=Infinity;
 for(const p of platforms){if(p.shattered||p.rowIdx>=sourceRow)continue;
  const old=previous.get(p.id)??p,lo=from.y-old.y,hi=to.y-p.y;
  if(lo>0||hi<0||hi<=lo)continue;
  const u=-lo/(hi-lo),x=from.x+(to.x-from.x)*u,px=old.x+(p.x-old.x)*u;
  if(Math.abs(x-px)>Math.max(4,p.width/2-GRAVITY_TERRAIN.bodyHalf))continue;
  if(u<first){first=u;hit=p;}
 }return hit;
}
/** Reachable launch intervals sampled against the same trajectory and departure deadline.
 * Caller supplies actual pursuit predicate, not a synthetic alternate clock. */
export function transferWindows(from:(t:number)=>Vector2D,to:(t:number)=>Vector2D,now:number,deadline:number,duration:number,safe:(wait:number)=>boolean,step=.1){
 const windows:{start:number;end:number}[]=[];let open:number|null=null,last=now;
 for(let t=now;t<deadline-1e-8;t+=step){const ok=canReach(from(t),to(t+duration))&&safe(t-now);
  if(ok){if(open===null)open=t;last=t;}else if(open!==null){windows.push({start:open,end:last});open=null;}
 }if(open!==null)windows.push({start:open,end:last});return windows;
}
