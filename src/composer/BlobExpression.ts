import type {EntityState} from '../types';
import type {WorldConfig} from './WorldConfig';
import {sampleClip} from './ExpressionTimeline';
import type {PresentationTrack} from './PresentationTrack';

/** Presentation-only expression vocabulary. No expression can change a mathematical answer. */
export const BLOB_EMOTIONS=['calm','curious','focused','preparing','ascending','descending','concerned','panic','frantic','delighted','startled','recovering'] as const;
export type BlobEmotion=typeof BLOB_EMOTIONS[number];
type Face={eye:number;mouth:number;smile:number;lean:number;body:number;brow:number};
export const EXPRESSION_LIBRARY:Readonly<Record<BlobEmotion,Face>>={
 calm:{eye:1,mouth:0,smile:3,lean:0,body:0,brow:0},
 curious:{eye:1.15,mouth:.13,smile:1,lean:3,body:-2,brow:-3},
 focused:{eye:.76,mouth:0,smile:0,lean:1,body:2,brow:2},
 preparing:{eye:.85,mouth:0,smile:1,lean:3,body:9,brow:2},
 ascending:{eye:1.12,mouth:.32,smile:3,lean:4,body:-9,brow:-2},
 descending:{eye:1.2,mouth:.45,smile:0,lean:-3,body:-3,brow:-3},
 concerned:{eye:1.14,mouth:.12,smile:-5,lean:1,body:3,brow:-3},
 panic:{eye:1.28,mouth:.54,smile:-7,lean:3,body:5,brow:-5},
 frantic:{eye:1.36,mouth:.98,smile:-9,lean:5,body:7,brow:-7},
 delighted:{eye:.78,mouth:.16,smile:9,lean:1,body:4,brow:-1},
 startled:{eye:1.4,mouth:.84,smile:-3,lean:-4,body:8,brow:-6},
 recovering:{eye:.68,mouth:.17,smile:2,lean:-1,body:-5,brow:1}
};
const clamp=(x:number,min=0,max=1)=>Math.max(min,Math.min(max,x));
function blinkAt(t:number,interval:number,offset:number){const phase=((t+offset)%interval+interval)%interval;return phase<150&&t>150?Math.max(.12,Math.abs(phase-75)/75):1;}
export interface ExpressionPreview {emotion:BlobEmotion;timeMs:number}
/** Preview is a local rendering override, never an engine mutation. Actual countdown keeps priority. */
export function blobPose(z:EntityState,remainingRatio:number,track:PresentationTrack,c:WorldConfig,preview?:ExpressionPreview,awarenessAngle?:number){
 const k=c.character,t=preview?.timeMs??track.timeMs,ratio=clamp(remainingRatio);
 const land=sampleClip(c.timeline.land,track.eventAge('land')),launch=sampleClip(c.timeline.launch,track.eventAge('launch'));
 const wrong=sampleClip(c.timeline.wrong,track.eventAge('wrong')),recover=sampleClip(c.timeline.recover,track.eventAge('recover'));
 const urgency=clamp((k.worryAt-ratio)/k.worryAt);
 const emotion:BlobEmotion=preview?.emotion??(z.falling||z.bouncing||wrong>.12?'startled':recover>.12?'recovering':z.jumping?(z.t<.15?'preparing':z.t<.55?'ascending':'descending'):ratio<=k.franticAt?'frantic':ratio<=k.panicAt?'panic':ratio<=k.worryAt?'concerned':z.mood==='thrilled'||land>.2?'delighted':z.mood==='bored'||(awarenessAngle!==undefined&&ratio>.85)||(ratio>.9&&t%4200>2900)?'curious':ratio<.85?'focused':'calm');
 const frantic=emotion==='frantic',panic=emotion==='panic'||frantic,worry=emotion==='concerned'||panic,face=EXPRESSION_LIBRARY[emotion];
 const flying=z.jumping?Math.sin(clamp(z.t)*Math.PI):0;
 const angle=z.jumping?Math.atan2(z.target.y-z.y,z.target.x-z.x):z.targetAngle??awarenessAngle??(-Math.PI/2+Math.sin(t*.0018)*.8);
 // Preserve the original hint when already exposed by the engine; no new answer reveal.
 const gazeX=Math.cos(angle)*k.gaze*(frantic?4:2.4),gazeY=Math.sin(angle)*k.gaze*2;
 const wave=k.bodyWave*k.motion,phase=t*(frantic?.026:panic?.012:.004),breath=Math.sin(phase);
 const sway=(breath*(1+urgency*4)+face.lean+flying*3)*wave;
 const top=clamp((face.body+land*9-launch*5+wrong*4-recover*4-flying*5)*wave,-14,15);
 const cheek=clamp((land*7+wrong*4-flying*4+Math.sin(phase-.8)*2)*wave,-8,10);
 const shoulder=clamp((Math.sin(phase-1.1)*2.8+face.body*.25+land*3)*wave,-7,8);
 const waist=clamp((Math.sin(phase-2.1)*2.4-face.body*.18)*wave,-7,7);
 const eye=clamp(face.eye+wrong*.1,.12,1.4),eyeLeft=eye*(frantic?1:blinkAt(t,k.blinkMs,0)),eyeRight=eye*(frantic?1:blinkAt(t,k.blinkMs,90));
 const mouthOpen=clamp(face.mouth+wrong*.18+flying*.08,0,1)*k.mouth;
 return {tint:k.color,emotion,urgency,frantic,panic,worry,sway,top,cheek,shoulder,waist,eyeOpen:(eyeLeft+eyeRight)/2,eyeLeft,eyeRight,gazeX,gazeY,mouthOpen,smile:face.smile,brow:face.brow,land,wrong,recover,launch};
}
export type BlobPose=ReturnType<typeof blobPose>;
/** Traveling deformation through base, waist, shoulders and head, rather than whole-object scaling. */
export function traceBlob(ctx:CanvasRenderingContext2D,p:BlobPose){
 const top=-100+p.top,lean=p.sway,w=31+p.cheek,waist=28+p.waist,shoulder=31+p.shoulder;
 ctx.beginPath();ctx.moveTo(-18,0);ctx.bezierCurveTo(-31,0,-waist,-20,-w,-44);ctx.bezierCurveTo(-shoulder,-75,lean-30,top+7,lean-16,top);ctx.bezierCurveTo(lean-7,top-2,lean+7,top-2,lean+16,top);ctx.bezierCurveTo(lean+30,top+7,shoulder,-75,w,-44);ctx.bezierCurveTo(waist,-20,31,0,18,0);ctx.quadraticCurveTo(0,2,-18,0);ctx.closePath();
}
