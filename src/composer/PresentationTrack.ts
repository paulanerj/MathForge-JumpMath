import type {ExpressionEvent} from './ExpressionTimeline';
import type { Platform } from '../types';
import type { WorldConfig } from './WorldConfig';
/** A bounded presentation ledger of confirmed landings. It never influences math or collisions. */
export type EnvironmentalReaction='warning'|'collect'|'shield'|'collapse'|'branch'|'awakening'|'sectorAwakening'|'handoff'|'supportReform';
export type PresentationEvent=ExpressionEvent|'celebrate'|EnvironmentalReaction;
export interface TimelineCue {sequence:number;event:PresentationEvent;atMs:number}

export class PresentationTrack {
  timeMs=0;private events=new Map<PresentationEvent,number>();private journal:TimelineCue[]=[];private serial=0;private setbacks:number[]=[];
  /** Bounded chronological event stream for studio inspection; no game authority. */
  recentEvents(){return this.journal.map(e=>({...e}));}private landed=new Map<number,{id:string;x:number;y:number;at:number}>();
  advance(dt:number){if(Number.isFinite(dt)&&dt>0)this.timeMs+=dt*1000;}
  reset(){this.timeMs=0;this.landed.clear();this.events.clear();this.journal=[];this.serial=0;this.setbacks=[];}
  signal(event:PresentationEvent){if(event==='wrong'||event==='collapse'){this.setbacks.push(this.timeMs);if(this.setbacks.length>8)this.setbacks.shift();}this.events.set(event,this.timeMs);this.journal.push({sequence:++this.serial,event,atMs:this.timeMs});if(this.journal.length>128)this.journal.shift();}
  /** Bounded, decaying setback memory, independent of gameplay scoring. */
  emotionalMemory(windowMs:number){let n=0;for(const at of this.setbacks)n+=Math.max(0,1-(this.timeMs-at)/Math.max(1,windowMs));return Math.min(3,n);}
  eventAge(event:PresentationEvent){const at=this.events.get(event);return at===undefined?null:Math.max(0,this.timeMs-at);}
  commit(p:Platform){this.signal('land');this.landed.set(p.rowIdx,{id:p.id,x:p.x,y:p.y,at:this.timeMs});while(this.landed.size>64)this.landed.delete(this.landed.keys().next().value!);}
  restoreAnchor(p:Platform){this.landed.set(p.rowIdx,{id:p.id,x:p.x,y:p.y,at:this.timeMs-10_000});}
  age(row:number){const event=this.landed.get(row);return event?Math.max(0,this.timeMs-event.at):null;}
  labelAlpha(row:number,config:WorldConfig){const age=this.age(row);return !config.reaction.dissolve||age===null?1:1-ramp(age,config.reaction.dissolveDelayMs,config.reaction.dissolveDurationMs);}
  activation(p:Platform,config:WorldConfig){const event=this.landed.get(p.rowIdx);return config.reaction.activation&&event?.id===p.id?ramp(this.timeMs-event.at,config.reaction.activationDelayMs,config.reaction.activationDurationMs):0;}
  path(){return [...this.landed.values()];}
  get latestAge(){const last=[...this.landed.values()].at(-1);return last?this.timeMs-last.at:null;}
}
function ramp(age:number,delay:number,duration:number){if(age<delay)return 0;return duration===0?1:Math.min(1,(age-delay)/duration);}
