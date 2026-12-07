/** Presentation-only authored tracks. All time units are milliseconds. */
export const EVENT_IDS=['launch','land','wrong','recover'] as const;
export type ExpressionEvent=typeof EVENT_IDS[number];
export const EASINGS=['linear','smooth','ease-out','spring'] as const;
export type Ease=typeof EASINGS[number];
export interface AuthoredCurve { enabled:boolean;k0:number;k1:number;k2:number;k3:number;k4:number }
export const DEFAULT_CURVE:AuthoredCurve={enabled:false,k0:1,k1:.75,k2:.5,k3:.25,k4:0};
export interface ReactionClip { delayMs:number; durationMs:number; amplitude:number; easing:Ease; curve?:AuthoredCurve }
export type ExpressionTracks=Record<ExpressionEvent,ReactionClip>;
export const DEFAULT_TRACKS:ExpressionTracks={launch:{delayMs:0,durationMs:220,amplitude:1,easing:'ease-out'},land:{delayMs:0,durationMs:420,amplitude:1,easing:'spring'},wrong:{delayMs:0,durationMs:750,amplitude:1,easing:'smooth'},recover:{delayMs:0,durationMs:600,amplitude:1,easing:'ease-out'}};
/** Decaying animation envelope, with a signed settling overshoot for spring. */
export function sampleClip(clip:ReactionClip,ageMs:number|null):number {
 if(ageMs===null||ageMs<clip.delayMs||ageMs>=clip.delayMs+clip.durationMs)return 0;
 const u=(ageMs-clip.delayMs)/Math.max(1,clip.durationMs);
 if(clip.curve?.enabled){const keys=[clip.curve.k0,clip.curve.k1,clip.curve.k2,clip.curve.k3,clip.curve.k4];const x=u*4,i=Math.min(3,Math.floor(x)),f=x-i;return clip.amplitude*(keys[i]+(keys[i+1]-keys[i])*f);}
 const envelope=clip.easing==='linear'?1-u:clip.easing==='smooth'?1-u*u*(3-2*u):clip.easing==='ease-out'?(1-u)**2:Math.cos(u*Math.PI*2.5)*(1-u)**2;
 return clip.amplitude*envelope;
}
