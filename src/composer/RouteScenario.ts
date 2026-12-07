import type {GameEngine} from '../engine/GameEngine';
import type {Platform} from '../types';
/** Explicitly independent route policies. This is NOT the linked parity oracle.
 * Each lane receives only its own safe mathematical intent; the same simulation
 * tick, seed, and encounter profile remain the experimental controls. */
export type RoutePolicy='stable'|'reward';
export function choosePolicyTarget(e:GameEngine,policy:RoutePolicy):Platform|undefined {
 const s=e.state,z=s.zyx,a=e.adventure;
 if(!a||s.status!=='playing'||z.jumping||z.bouncing||z.falling||s.hitstop>0)return;
 const options=e.platformManager.platforms.filter(p=>p.rowIdx===z.currentRow+1&&p.isCorrect&&!p.shattered);
 options.sort((p,q)=>(policy==='stable'?1:-1)*((p.route?.reward??0)-(q.route?.reward??0)));
 const target=options[0];return target&&a.safeJump(e,target)?target:undefined;
}
export function routeOutcome(e:GameEngine,policy:RoutePolicy){return {policy,status:e.state.status,row:e.state.zyx.currentRow,score:e.state.score,value:e.mathEngine.getCommittedState(),energy:e.adventure?.energy??0,failures:e.adventure?.failures??0};}
