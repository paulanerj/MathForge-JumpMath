import type {Vector2D} from '../types';
/** Exact historical jump phase curve; no camera or mathematical side effects. */
export function jumpArcPhase(t:number,kf1:number,kf2:number){
 if(t<kf1)return (t/kf1)*.5;
 if(t<kf2)return .5;
 return .5+((t-kf2)/(1-kf2))*.5;
}
export function linearFlight(start:Vector2D,target:Vector2D,t:number){
 return {x:start.x+(target.x-start.x)*t,y:start.y+(target.y-start.y)*t};
}
export function bounceArc(t:number){return Math.sin(t*Math.PI);}
