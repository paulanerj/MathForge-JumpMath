import type {EntityState} from '../types';
import type {BlobEmotion} from './BlobExpression';
import type {ThreatAwareness} from './ThreatAwareness';
import type {PresentationTrack,PresentationEvent} from './PresentationTrack';
import type {WorldConfig} from './WorldConfig';

/** Only authored parameters are editable; precedence is deliberately not executable JSON.
 * The director samples simulation-time state; drawing never advances a behavior clock. */
export interface BehaviorConfig {enabled:boolean;curiosityDelayMs:number;idleCycleMs:number;transitionMs:number;memoryMs:number;motionGain:number;reactionMs:number}
export const DEFAULT_BEHAVIOR:BehaviorConfig={enabled:true,curiosityDelayMs:1800,idleCycleMs:5600,transitionMs:180,memoryMs:16000,motionGain:1,reactionMs:1050};
export const BEHAVIOR_SEQUENCES=['idle','curiosity','confusion','hesitation','determination','relief','frustration','excitement','celebration','reformation'] as const;
export type BehaviorSequence=typeof BEHAVIOR_SEQUENCES[number];
export interface BehaviorFrame {emotion:BlobEmotion;from:BlobEmotion;blend:number;sequence:BehaviorSequence|'flight'|'danger'|'impact';phase:number;memory:number;gazeSweep:number;head:number;waist:number;base:number;lean:number}
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const smooth=(n:number)=>{const x=clamp(n);return x*x*(3-2*x);};
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
// Head leads the waist and base; these are additive contour offsets, not world motion.
const MOTION:Record<BehaviorSequence,readonly number[]>={idle:[0,0,0,0,0],curiosity:[0,3,7,3,0],confusion:[0,-3,5,-4,0],hesitation:[0,5,8,2,0],determination:[0,6,10,8,0],relief:[0,6,-2,2,0],frustration:[0,8,4,7,0],excitement:[0,-7,3,-5,0],celebration:[0,-9,5,-8,0],reformation:[8,-7,5,-2,0]};
const EMOTION:Record<BehaviorSequence,BlobEmotion>={idle:'calm',curiosity:'curious',confusion:'curious',hesitation:'preparing',determination:'focused',relief:'relieved',frustration:'frustrated',excitement:'excited',celebration:'celebrating',reformation:'recovering'};
function curve(seq:BehaviorSequence,u:number){const x=clamp(u)*4,i=Math.min(3,Math.floor(x));return lerp(MOTION[seq][i],MOTION[seq][i+1],smooth(x-i));}
export function rehearseBehavior(seq:BehaviorSequence,ms:number,k:BehaviorConfig,memory=0):BehaviorFrame{
 const duration=seq==='idle'?k.idleCycleMs:seq==='celebration'?k.reactionMs*1.5:k.reactionMs;
 const u=clamp(ms/Math.max(1,duration)),envelope=Math.min(smooth(ms/k.transitionMs),smooth((duration-ms)/k.transitionMs));
 const gain=k.motionGain*(seq==='frustration'||seq==='reformation'?1+.25*clamp(memory/3):1);
 // Repeat failures color the recovery, but never delay gameplay or amplify panic.
 const recurring=seq==='reformation'&&memory>1.35;
 const emotion=recurring&&u>.45&&u<.8?'frustrated':EMOTION[seq];
 const from:BlobEmotion=recurring&&u>.45&&u<.8?'recovering':'calm';
 const blend=recurring&&u>.45&&u<.8?Math.sin(Math.PI*(u-.45)/.35):envelope;
 return {emotion,from,blend,sequence:seq,phase:u,memory,gazeSweep:(seq==='curiosity'?Math.sin(u*Math.PI*2)*.55:seq==='confusion'?Math.sin(u*Math.PI*4)*.85:seq==='hesitation'?Math.sin(u*Math.PI)*.3:0)*envelope,head:curve(seq,u)*gain*envelope,waist:curve(seq,u-.10)*gain*.7*envelope,base:curve(seq,u-.20)*gain*.4*envelope,lean:Math.sin(u*Math.PI*2)*envelope*gain*(seq==='confusion'?5:2)};
}
const priorityEvents:readonly [PresentationEvent,BehaviorSequence,number][]=[['supportReform','reformation',1],['recover','reformation',1],['sectorAwakening','celebration',1.5],['celebrate','celebration',1.5],['awakening','celebration',1.5],['wrong','frustration',1],['shield','relief',1],['handoff','excitement',1],['branch','excitement',1],['collect','excitement',1],['land','relief',.65]];
export function directBehavior(z:EntityState,a:ThreatAwareness,t:PresentationTrack,k:WorldConfig['character']):BehaviorFrame{
 const b=k.behavior, memory=t.emotionalMemory(b.memoryMs);
 const bare=(emotion:BlobEmotion,sequence:BehaviorFrame['sequence'],phase=0):BehaviorFrame=>({emotion,sequence,from:emotion,blend:1,phase,memory,gazeSweep:0,head:0,waist:0,base:0,lean:0});
 // Actual physics/recovery and imminent physical danger preempt celebration or curiosity.
 if(z.falling||z.bouncing||z.waveState||z.voidState)return bare('startled','impact');
 if(z.jumping)return bare(a.airborneHazard?'startled':z.t<.15?'preparing':z.t<.72?'ascending':'descending','flight',clamp(z.t));
 if(a.ratio<=k.worryAt)return bare(a.ratio<=k.franticAt?'frantic':a.ratio<=k.panicAt?'panic':'concerned','danger',1-a.ratio);
 // A newer confirmed action supersedes a stale reaction; simultaneous cues use the fixed order.
 let chosen:{seq:BehaviorSequence;age:number;scale:number}|undefined;const launch=t.eventAge('launch');
 for(const [event,seq,scale] of priorityEvents){const age=t.eventAge(event);if(age!==null&&age<b.reactionMs*scale&&(launch===null||age<=launch)&&(!chosen||age<chosen.age))chosen={seq,age,scale};}
 if(chosen)return rehearseBehavior(chosen.seq,chosen.age/chosen.scale,b,memory);
 const idle=Math.max(0,a.idleSeconds*1000-b.curiosityDelayMs);if(!idle)return rehearseBehavior('idle',0,b,memory);
 const u=(idle%b.idleCycleMs)/b.idleCycleMs;
 const seq:BehaviorSequence=u<.28?'curiosity':u<.56?'confusion':u<.78?'hesitation':'determination';
 const start=u<.28?0:u<.56?.28:u<.78?.56:.78,end=u<.28?.28:u<.56?.56:u<.78?.78:1;
 return rehearseBehavior(seq,(u-start)/(end-start)*b.reactionMs,b,memory);
}
