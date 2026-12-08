import type {BehaviorFrame} from './BehaviorDirector';

/** Presentation-only rig. No world coordinates, mathematical answers or game clocks. */
export const PERFORMANCE_CHANNELS=['head','shoulders','waist','base','lean','eyes','antenna','mouth','brow'] as const;
export type PerformanceChannel=typeof PERFORMANCE_CHANNELS[number];
export type PerformanceSequence=BehaviorFrame['sequence'];
export type PerformanceTrack={gain:number;lag:number;authored:boolean;k0:number;k1:number;k2:number;k3:number;k4:number};
export type PerformanceConfig={enabled:boolean;tracks:Record<PerformanceChannel,PerformanceTrack>};
export type PerformanceFrame=Record<PerformanceChannel,number>;
export const PERFORMANCE_SEQUENCES=['idle','curiosity','confusion','hesitation','determination','relief','frustration','excitement','celebration','reformation','flight','danger','impact'] as const satisfies readonly PerformanceSequence[];
export function defaultPerformance():PerformanceConfig{
 return {enabled:true,tracks:Object.fromEntries(PERFORMANCE_CHANNELS.map((id,i)=>[id,{gain:1,lag:[0,.045,.09,.14,.035,0,.075,.025,.025][i],authored:false,k0:0,k1:.75,k2:1,k3:.35,k4:0}])) as PerformanceConfig['tracks']};
}
type Keys=readonly [number,number,number,number,number];
type Clip={body:Keys;lean:Keys;face:Keys;antenna:Keys};
/** Negative body keys stretch; positive keys compress. Head leads the waist and planted base. */
const CLIPS:Record<PerformanceSequence,Clip>={
 idle:{body:[0,-.12,.13,-.08,0],lean:[0,.16,-.16,.1,0],face:[0,.1,-.15,.06,0],antenna:[0,.13,-.1,.06,0]},
 curiosity:{body:[0,-.42,-.72,-.2,0],lean:[0,-.42,.7,.2,0],face:[0,.4,.63,.22,0],antenna:[0,-.5,.8,.25,0]},
 confusion:{body:[0,-.28,.36,-.25,0],lean:[0,-.7,.8,-.38,0],face:[0,.32,-.35,.35,0],antenna:[0,-.7,.72,-.4,0]},
 hesitation:{body:[0,.35,.8,.32,0],lean:[0,-.2,.22,-.15,0],face:[0,-.35,.18,-.22,0],antenna:[0,-.35,-.65,-.22,0]},
 determination:{body:[0,.55,.78,.4,0],lean:[0,.2,.4,.2,0],face:[0,-.42,-.65,-.4,0],antenna:[0,.25,.42,.18,0]},
 relief:{body:[0,.92,-.45,.18,0],lean:[0,-.17,.15,0,0],face:[0,-.7,.35,-.18,0],antenna:[0,-.7,.5,-.18,0]},
 frustration:{body:[0,.85,.54,.76,0],lean:[0,-.65,.42,-.25,0],face:[0,.58,-.75,-.28,0],antenna:[0,.85,-.72,.3,0]},
 excitement:{body:[0,-.7,.48,-.54,0],lean:[0,.5,-.42,.28,0],face:[0,.7,.33,.65,0],antenna:[0,.8,-.4,.65,0]},
 celebration:{body:[0,-1,.6,-.78,0],lean:[0,.76,-.76,.4,0],face:[0,.95,.35,.78,0],antenna:[0,.95,-.75,.6,0]},
 reformation:{body:[0,-.9,.68,-.38,0],lean:[0,.42,-.38,.15,0],face:[0,.6,-.45,.4,0],antenna:[0,-.9,.68,-.25,0]},
 flight:{body:[0,.92,-1,-.42,0],lean:[0,.4,.85,.5,0],face:[0,-.35,.8,.45,0],antenna:[0,-.65,.85,.3,0]},
 danger:{body:[0,.12,.28,.72,.95],lean:[0,.03,.13,.23,.34],face:[0,.12,.37,.75,1],antenna:[0,.1,.36,.67,1]},
 impact:{body:[0,1,-.6,.36,0],lean:[0,-.85,.5,-.23,0],face:[0,1,.52,-.2,0],antenna:[0,-1,.72,-.35,0]}
};
const clamp=(v:number,min=0,max=1)=>Math.max(min,Math.min(max,v));
const smooth=(x:number)=>x*x*(3-2*x);
function sample(keys:Keys,phase:number):number{
 const p=clamp(phase)*4,i=Math.min(3,Math.floor(p)),f=smooth(p-i);
 return keys[i]+(keys[i+1]-keys[i])*f;
}
/** Pure sampling at normalized phase. Lag never changes actual game timing. */
export function samplePerformance(sequence:PerformanceSequence,phase:number,config:PerformanceConfig):PerformanceFrame{
 const clip=CLIPS[sequence],out={} as PerformanceFrame,u=clamp(Number.isFinite(phase)?phase:0);
 for(const id of PERFORMANCE_CHANNELS){
  const t=config.tracks[id],keys=id==='lean'?clip.lean:id==='antenna'?clip.antenna:id==='eyes'||id==='mouth'||id==='brow'?clip.face:clip.body;
  const end=sequence==='danger'?1:smooth(clamp((1-u)/.18));
  const start=smooth(clamp(u/.12));
  const v=sample(t.authored?[t.k0,t.k1,t.k2,t.k3,t.k4]:keys,u-t.lag)*start*end;
  out[id]=config.enabled?clamp(v*t.gain,-1.5,1.5):0;
 }
 return out;
}
