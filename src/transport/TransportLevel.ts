import type {Vector2D} from '../types';

export type TransportId='ravine'|'tower';
export type TransportProfile='safe'|'pressure';
export type StationRole='entry'|'answer'|'carrier'|'exit'|'summit';
export interface Station {id:string;role:StationRole;pos:Vector2D;row?:1|2;lane?:number}
export interface CarrierSpec {from:Vector2D;to:Vector2D;dwell:number;travel:number;family:'horizontal'|'vertical'}
export interface TransportLevel {profile:TransportProfile;id:TransportId;title:string;carrier:CarrierSpec;stations:readonly Station[];edges:Readonly<Record<string,readonly string[]>>}
export const TRANSPORT_VIEWPORT=Object.freeze({width:500,height:800,maxScale:2});
export const TRANSPORT_RULES=Object.freeze({width:120,height:50,halfRider:130,marginX:18,marginY:10,maxDx:340,maxUp:250,maxDown:220,flight:.8,bounce:.62});
const station=(id:string,role:StationRole,x:number,y:number,row?:1|2,lane?:number):Station=>({id,role,pos:{x,y},row,lane});
function makeLevel(id:TransportId):TransportLevel{
 const lift=id==='tower',entryX=lift?-180:-400,exitX=lift?180:400,exitY=lift?-660:0;
 const carrier:CarrierSpec={from:{x:lift?0:-220,y:0},to:{x:lift?0:220,y:exitY},dwell:3,travel:lift?6:5,family:lift?'vertical':'horizontal'};
 const first=[0,1,2].map(i=>station('a'+i,'answer',entryX-280+i*160,-180,1,i));
 // Tower's upper balcony stays outside the occupied shaft.
 const second=[0,1,2].map(i=>station('b'+i,'answer',exitX+i*160,exitY-180,2,i));
 const stations=[station('entry','entry',entryX,0),...first,station('carrier','carrier',carrier.from.x,0),station('exit','exit',exitX,exitY),...second,station('summit','summit',exitX+160,exitY-360)];
 const edges:Record<string,string[]>={entry:first.map(p=>p.id).concat('carrier'),carrier:['entry','exit'],exit:second.map(p=>p.id).concat('carrier'),summit:[]};
 for(const p of first)edges[p.id]=['entry'];for(const p of second)edges[p.id]=['summit'];
 return {profile:'safe',id,title:lift?'The Tower':'The Ravine',carrier,stations,edges};
}
/** Authoring data is immutable at runtime; session state belongs to TransportSession. */
function freezeLevel(level:TransportLevel):TransportLevel{
 for(const station of level.stations){Object.freeze(station.pos);Object.freeze(station);}
 Object.freeze(level.stations);
 Object.freeze(level.carrier.from);Object.freeze(level.carrier.to);Object.freeze(level.carrier);
 for(const edge of Object.values(level.edges))Object.freeze(edge);
 Object.freeze(level.edges);return Object.freeze(level);
}
export const TRANSPORT_LEVELS:Readonly<Record<TransportId,TransportLevel>>=Object.freeze({ravine:freezeLevel(makeLevel('ravine')),tower:freezeLevel(makeLevel('tower'))});
/** Pressure variant has three equal-window mathematical exit choices directly
 * from the carrier. The former exit is a lower retry balcony, not a shortcut. */
export function pressureLevel(id:TransportId):TransportLevel{
 const base=TRANSPORT_LEVELS[id],exit=base.stations.find(s=>s.id==='exit')!.pos;
 const stations=base.stations.map(s=>{
  if(s.id==='exit')return {...s,pos:{x:exit.x,y:exit.y+200}};
  if(s.row===2)return {...s,pos:{x:exit.x+(s.lane===1?160:0),y:exit.y+(s.lane===2?0:-180)}};
  if(s.id==='summit')return {...s,pos:{x:exit.x+260,y:exit.y-100}};
  return s;
 });
 return freezeLevel({...base,profile:'pressure',carrier:{...base.carrier,dwell:6},stations,edges:{...base.edges,carrier:['entry','b0','b1','b2'],exit:['carrier']}});
}
export const PRESSURE_RULES=Object.freeze({sweepDuration:1.4,gateStart:-90,gateEnd:90,gateHalf:5,bodyHalf:16,edgeLimit:44,fallVX:160,gravity:760,maxFallSpeed:680,retryAllowance:.15});
/** Common window reserves time for a wrong-answer return before contact. */
export function decisionWindow(spec:CarrierSpec){return Math.max(0,spec.dwell-PRESSURE_RULES.sweepDuration-TRANSPORT_RULES.flight-TRANSPORT_RULES.bounce-PRESSURE_RULES.retryAllowance);}
export function remainingDecisionTime(spec:CarrierSpec,time:number){
 const c=carrierAt(spec,time);
 return c.dock==='exit'?Math.max(0,c.remaining-PRESSURE_RULES.sweepDuration-TRANSPORT_RULES.flight-TRANSPORT_RULES.bounce-PRESSURE_RULES.retryAllowance):0;
}
/** Gate geometry and the collision solver consume this same pose. No answer
 * correctness or player speed is used to determine the mechanism clock. */
export function pressureGate(spec:CarrierSpec,time:number){
 const c=carrierAt(spec,time),r=PRESSURE_RULES;
 const u=c.dock==='exit'?Math.max(0,Math.min(1,1-c.remaining/r.sweepDuration)):0;
 return {active:c.dock==='exit'&&u>0,x:r.gateStart+(r.gateEnd-r.gateStart)*u,progress:u,untilSweep:c.dock==='exit'?Math.max(0,c.remaining-r.sweepDuration):c.untilExit+spec.dwell-r.sweepDuration};
}
export const smooth=(u:number)=>{const t=Math.max(0,Math.min(1,u));return t*t*(3-2*t);};
export function carrierAt(spec:CarrierSpec,time:number){
 const cycle=2*(spec.dwell+spec.travel),t=((time%cycle)+cycle)%cycle;
 const a=spec.dwell,b=a+spec.travel,c=b+spec.dwell;
 const dock=t<a?'entry':t>=b&&t<c?'exit':null;
 const progress=t<a?0:t<b?smooth((t-a)/spec.travel):t<c?1:1-smooth((t-c)/spec.travel);
 const remaining=dock==='entry'?a-t:dock==='exit'?c-t:0;
 const untilEntry=t<a?0:cycle-t,untilExit=t<b?b-t:t<c?0:cycle+b-t;
 return {x:spec.from.x+(spec.to.x-spec.from.x)*progress,y:spec.from.y+(spec.to.y-spec.from.y)*progress,dock,remaining,untilEntry,untilExit,progress,cycle};
}
export function reachable(a:Vector2D,b:Vector2D){const dy=b.y-a.y;return Math.abs(a.x-b.x)<=TRANSPORT_RULES.maxDx&&dy>=-TRANSPORT_RULES.maxUp&&dy<=TRANSPORT_RULES.maxDown;}
export function corridor(spec:CarrierSpec){
 const r=TRANSPORT_RULES;
 return {minX:Math.min(spec.from.x,spec.to.x)-r.width/2-r.marginX,maxX:Math.max(spec.from.x,spec.to.x)+r.width/2+r.marginX,minY:Math.min(spec.from.y,spec.to.y)-r.halfRider-r.marginY,maxY:Math.max(spec.from.y,spec.to.y)+r.height/2+r.marginY};
}
export function validateLevel(level:TransportLevel):string[]{
 const errors:string[]=[],ids=new Set(level.stations.map(s=>s.id)),c=corridor(level.carrier),r=TRANSPORT_RULES;
 if(ids.size!==level.stations.length)errors.push('duplicate station');
 if(![level.carrier.from.x,level.carrier.from.y,level.carrier.to.x,level.carrier.to.y,level.carrier.dwell,level.carrier.travel].every(Number.isFinite)||level.carrier.travel<=0||level.carrier.dwell<=0)errors.push('invalid carrier timing or geometry');
 if(level.profile==='pressure'&&decisionWindow(level.carrier)<1.5)errors.push('insufficient decision window');
 for(const required of ['entry','carrier','exit','summit'])if(!ids.has(required))errors.push('missing station '+required);
 for(const id of Object.keys(level.edges))if(!ids.has(id))errors.push('unknown edge source '+id);
 if(level.carrier.dwell<r.flight+1.5)errors.push('insufficient dock window');
 for(const s of level.stations){
  if(!Number.isFinite(s.pos.x)||!Number.isFinite(s.pos.y))errors.push('nonfinite '+s.id);
  if(s.role!=='carrier'&&!(s.pos.x+r.width/2<c.minX||s.pos.x-r.width/2>c.maxX||s.pos.y+r.height/2<c.minY||s.pos.y-r.height/2>c.maxY))errors.push('blocked corridor '+s.id);
  for(const to of level.edges[s.id]??[]){const p=level.stations.find(v=>v.id===to);if(!p){errors.push('unknown edge '+to);continue;}
   if(s.role==='carrier'||p.role==='carrier'){const fixed=s.role==='carrier'?p:s,dock=fixed.id==='entry'?level.carrier.from:fixed.id==='exit'||level.profile==='pressure'&&fixed.row===2?level.carrier.to:null;if(!dock||!reachable(fixed.pos,dock)||!reachable(dock,fixed.pos))errors.push('invalid dock '+fixed.id);}
   else if(!reachable(s.pos,p.pos))errors.push('unreachable edge '+s.id+'→'+to);
  }
 }
 // Physical bypass is forbidden, not merely hidden by the graph.
 const start=level.stations.filter(s=>s.id==='entry'||s.row===1),end=level.stations.filter(s=>s.id==='exit'||s.row===2||s.id==='summit');
 for(const a of start)for(const b of end)if(reachable(a.pos,b.pos))errors.push('transport bypass '+a.id+'→'+b.id);
 for(let row=1;row<=2;row++){
  const options=level.stations.filter(s=>s.row===row);
  if(options.length!==3||new Set(options.map(s=>s.lane)).size!==3||options.some(s=>s.role!=='answer'||!Number.isInteger(s.lane)||s.lane!<0||s.lane!>2))errors.push('invalid answer lanes '+row);
 }
 return errors;
}
