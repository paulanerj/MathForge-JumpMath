/** Presentation-only authored tracks. All time units are milliseconds. */
export const EVENT_IDS=['launch','land','wrong','recover'] as const;
export type ExpressionEvent=typeof EVENT_IDS[number];
export const EASINGS=['linear','smooth','ease-out','spring'] as const;
export type Ease=typeof EASINGS[number];
export interface ReactionClip { delayMs:number; durationMs:number; amplitude:number; easing:Ease }
export type ExpressionTracks=Record<ExpressionEvent,ReactionClip>;
export const DEFAULT_TRACKS:ExpressionTracks={launch:{delayMs:0,durationMs:220,amplitude:1,easing:'ease-out'},land:{delayMs:0,durationMs:420,amplitude:1,easing:'spring'},wrong:{delayMs:0,durationMs:750,amplitude:1,easing:'smooth'},recover:{delayMs:0,durationMs:600,amplitude:1,easing:'ease-out'}};
/** Decaying animation envelope, with a signed settling overshoot for spring. */
export function sampleClip(clip:ReactionClip,ageMs:number|null):number {
 if(ageMs===null||ageMs<clip.delayMs||ageMs>=clip.delayMs+clip.durationMs)return 0;
 const u=(ageMs-clip.delayMs)/Math.max(1,clip.durationMs);
 const envelope=clip.easing==='linear'?1-u:clip.easing==='smooth'?1-u*u*(3-2*u):clip.easing==='ease-out'?(1-u)**2:Math.cos(u*Math.PI*2.5)*(1-u)**2;
 return clip.amplitude*envelope;
}
