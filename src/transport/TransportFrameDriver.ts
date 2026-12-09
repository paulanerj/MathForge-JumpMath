import {FixedStepClock} from '../engine/FixedStepClock';

/** Lifecycle adapter. Suspension invalidates the timestamp, so the first
 * frame after a hidden tab or a pause never consumes invisible game time. */
export class TransportFrameDriver {
 private readonly clock=new FixedStepClock();
 private last:number|null=null;
 suspend(){this.last=null;this.clock.reset();}
 frame(now:number,active:boolean,tick:(dt:number)=>void){
  if(!active||!Number.isFinite(now)){this.suspend();return 0;}
  if(this.last===null){this.last=now;return 0;}
  const dt=Math.max(0,(now-this.last)/1000);this.last=now;
  return this.clock.advance(dt,.1,tick).steps;
 }
}
