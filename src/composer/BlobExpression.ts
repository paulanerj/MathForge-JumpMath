import type {EntityState} from '../types';
import type {WorldConfig} from './WorldConfig';
import {sampleClip} from './ExpressionTimeline';
import type {PresentationTrack} from './PresentationTrack';
export type BlobEmotion='calm'|'concerned'|'panic'|'frantic'|'delighted'|'startled'|'recovering';
const clamp=(x:number,min=0,max=1)=>Math.max(min,Math.min(max,x));
/** No movement, timer, hints or math mutation. The original face/filaments remain the visual authority. */
export function blobPose(z:EntityState,remainingRatio:number,track:PresentationTrack,c:WorldConfig){
 const k=c.character;const t=track.timeMs;const ratio=clamp(remainingRatio);
 const land=sampleClip(c.timeline.land,track.eventAge('land')),launch=sampleClip(c.timeline.launch,track.eventAge('launch'));
 const wrong=sampleClip(c.timeline.wrong,track.eventAge('wrong')),recover=sampleClip(c.timeline.recover,track.eventAge('recover'));
 const urgency=clamp((k.worryAt-ratio)/k.worryAt),frantic=ratio<=k.franticAt,panic=ratio<=k.panicAt,worry=ratio<=k.worryAt;
 const emotion:BlobEmotion=z.falling||z.bouncing||wrong>.12?'startled':recover>.12?'recovering':frantic?'frantic':panic?'panic':worry?'concerned':z.mood==='thrilled'||land>.2?'delighted':'calm';
 const flying=z.jumping?Math.sin(clamp(z.t)*Math.PI):0;
 const blinkPhase=t%k.blinkMs;const blink=frantic?1:blinkPhase<130&&t>150?Math.max(.15,Math.abs(blinkPhase-65)/65):1;
 // Gaze moves independently of the torso and never reveals an answer before the original hint activates.
 const gazeAngle=z.targetAngle??(-Math.PI/2+Math.sin(t*.002)*.85);
 const gazeX=Math.cos(gazeAngle)*k.gaze*(frantic?4:2.4),gazeY=Math.sin(gazeAngle)*k.gaze*2;
 const wave=k.bodyWave*k.motion;const sway=(Math.sin(t*(frantic?.026:panic?.012:.003))* (1+urgency*4)+flying*4)*wave;
 const top=clamp((land*10-launch*6+wrong*5-recover*4-flying*6)*wave,-13,15);
 const cheek=clamp((land*7+wrong*4-flying*4+Math.sin(t*.004)*1.4)*wave,-8,10);
 const eyeOpen=clamp((1+urgency*.23+wrong*.18+land*.06)*blink,.12,1.3);
 const mouthOpen=clamp((frantic?.95:panic?.48:worry?.12:0)+wrong*.8+recover*.1+flying*.18,0,1)*k.mouth;
 return {tint:k.color,emotion,urgency,frantic,panic,worry,sway,top,cheek,eyeOpen,gazeX,gazeY,mouthOpen,land,wrong,recover,launch};
}
export type BlobPose=ReturnType<typeof blobPose>;
/** Four separately shaped regions; planted base, breathing shoulders, leaning head, elastic cheeks. */
export function traceBlob(ctx:CanvasRenderingContext2D,p:BlobPose){
 const top=-100+p.top,lean=p.sway,w=31+p.cheek;
 ctx.beginPath();ctx.moveTo(-18,0);ctx.bezierCurveTo(-31,0,-w,-20,-w,-44);ctx.bezierCurveTo(-w-2,-75,lean-30,top+7,lean-16,top);ctx.bezierCurveTo(lean-7,top-2,lean+7,top-2,lean+16,top);ctx.bezierCurveTo(lean+30,top+7,w+2,-75,w,-44);ctx.bezierCurveTo(w,-20,31,0,18,0);ctx.quadraticCurveTo(0,2,-18,0);ctx.closePath();
}
