import type {FixedStepClock} from './FixedStepClock';
/** Hosts own visibility listeners and timestamps; clock policy owns only
 * fixed-step consumption. No hidden/frozen catch-up can enter simulation. */
export function advanceHostClock(clock:FixedStepClock,elapsed:number,cap:number,active:boolean,tick:(dt:number)=>void){
 if(!active){clock.reset();return {steps:0,droppedSeconds:0};}
 return clock.advance(elapsed,cap,tick);
}
