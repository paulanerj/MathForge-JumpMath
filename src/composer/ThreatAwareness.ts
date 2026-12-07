import type {GameEngine} from '../engine/GameEngine';

/** Presentation authority: the arithmetic clock is intentionally not a physical threat.
 * All distances are world coordinates; no camera or painted crest is involved. */
export interface ThreatAwareness {ratio:number;source:'none'|'plasma'|'support';seconds:number;idleSeconds:number;direction?:number;hintDirection?:number;airborneHazard?:{clearance:number;angle:number}}
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
export function physicalUrgency(e:GameEngine,horizon=5) {
 const z=e.state.zyx,w=e.state.wave,a=e.adventure;
 const stationary=e.state.status==='playing'&&!z.jumping&&!z.bouncing&&!z.falling;
 const plasma=w&&!w.hit&&w.speed>0?Math.max(0,(w.y-z.y-e.config.wave.proximityCollisionDist)/w.speed)+Math.max(0,e.plasmaShield):Infinity;
 const support=stationary?(a?.remaining()??Infinity):Infinity;
 const p=clamp(plasma/Math.max(.1,horizon)),s=clamp(support/Math.max(.1,a?.supportDuration??5));
 const ratio=stationary?Math.min(p,s):1;
 const source:ThreatAwareness['source']=!stationary?'none':p<1&&p<=s?'plasma':Number.isFinite(support)&&s<=p?'support':'none';
 return {ratio,source,seconds:source==='plasma'?plasma:source==='support'?support:Infinity,stationary};
}
export function threatAwareness(e:GameEngine,horizon=5):ThreatAwareness {
 const z=e.state.zyx,{ratio,source,seconds,stationary}=physicalUrgency(e,horizon);
 // Generic navigation gaze is derived from the row's geometry, never correctness.
 let direction:number|undefined;
 if(stationary){let x=0,y=0,n=0;for(const platform of e.platformManager.platforms){if(platform.rowIdx===z.currentRow+1&&!platform.shattered){x+=platform.x;y+=platform.y;n++;}}if(n)direction=Math.atan2(y/n-z.y,x/n-z.x);}
 const idleAge=Math.min(e.presentation.eventAge('land')??e.presentation.timeMs,e.presentation.eventAge('recover')??Infinity,e.presentation.eventAge('launch')??Infinity);
 // Hunters only collide during flight. Nearby stationary hunters must not create false urgency.
 let airborneHazard:ThreatAwareness['airborneHazard'];const a=e.adventure;
 if(e.state.status==='playing'&&z.jumping&&a&&!a.shieldActive&&a.energy<3){for(const h of a.hazards(e)){const dx=h.x-z.x,dy=h.y-(z.y-44),clearance=Math.hypot(dx,dy)-h.r-23;if(clearance<=32&&(!airborneHazard||clearance<airborneHazard.clearance))airborneHazard={clearance,angle:Math.atan2(dy,dx)};}}
 return {ratio,source,seconds,airborneHazard,idleSeconds:stationary?Math.max(0,idleAge/1000):0,direction,
  // Existing hint authorization remains necessary. No early answer disclosure.
  hintDirection:stationary?z.targetAngle:undefined};
}
/** Only the final danger stage may use the old frantic pointing dance. */
export function expressiveMood(pose:{frantic:boolean;panic:boolean;worry:boolean;emotion:string}){
 if(pose.frantic)return 'critical';
 if(pose.panic||pose.worry)return 'danger';
 return ['delighted','excited','celebrating','relieved'].includes(pose.emotion)?'thrilled':'content';
}
export function navigationAngle(a:ThreatAwareness,frantic:boolean){return frantic?(a.hintDirection??a.direction):a.direction;}

/** Studio-only sample; no physical positions or timers are mutated. */
export function previewThreat(source:ThreatAwareness['source'],seconds:number,horizon:number):ThreatAwareness {
 const ratio=source==='none'?1:clamp(seconds/Math.max(.1,source==='support'?5:horizon));
 return {ratio,source:ratio>=1?'none':source,seconds,idleSeconds:4,direction:-Math.PI/2};
}
