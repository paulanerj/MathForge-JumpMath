import {samplePerformance,type PerformanceSequence} from './CharacterPerformance';
import {directBehavior,rehearseBehavior,type BehaviorSequence} from './BehaviorDirector';
import type {ThreatAwareness} from './ThreatAwareness';
import {sampleMotion} from './MotionTracks';
import type {EntityState} from '../types';
import type {WorldConfig} from './WorldConfig';
import {sampleClip,type ExpressionEvent} from './ExpressionTimeline';
import type {PresentationTrack} from './PresentationTrack';

/** Presentation-only expression vocabulary. No expression can change a mathematical answer. */
export const BLOB_EMOTIONS=['calm','curious','focused','preparing','ascending','descending','concerned','panic','frantic','delighted','startled','recovering','relieved','frustrated','excited','celebrating'] as const;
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
 recovering:{eye:.68,mouth:.17,smile:2,lean:-1,body:-5,brow:1},
 relieved:{eye:.56,mouth:.06,smile:6,lean:-2,body:5,brow:0},
 frustrated:{eye:.66,mouth:.08,smile:-8,lean:-4,body:7,brow:5},
 excited:{eye:1.23,mouth:.39,smile:10,lean:4,body:-7,brow:-4},
 celebrating:{eye:.93,mouth:.62,smile:12,lean:6,body:-11,brow:-5}
};
const clamp=(x:number,min=0,max=1)=>Math.max(min,Math.min(max,x));
function blinkAt(t:number,interval:number,offset:number){const phase=((t+offset)%interval+interval)%interval;return phase<150&&t>150?Math.max(.12,Math.abs(phase-75)/75):1;}
export interface ExpressionPreview {emotion:BlobEmotion;timeMs:number;event?:ExpressionEvent;threat?:ThreatAwareness;behavior?:BehaviorSequence}
const ease=(x:number)=>{const u=clamp(x);return u*u*(3-2*u);};
function mix(a:Face,b:Face,u:number):Face{const f=ease(u);return {eye:a.eye+(b.eye-a.eye)*f,mouth:a.mouth+(b.mouth-a.mouth)*f,smile:a.smile+(b.smile-a.smile)*f,lean:a.lean+(b.lean-a.lean)*f,body:a.body+(b.body-a.body)*f,brow:a.brow+(b.brow-a.brow)*f};}
/** Continuous pressure morph; exact thresholds still drive the semantic danger stages. */
export function pressureFace(ratio:number,k:WorldConfig['character']):Face{
 const lib=EXPRESSION_LIBRARY;
 if(ratio>=k.worryAt)return mix(lib.calm,lib.focused,(1-ratio)/Math.max(.01,1-k.worryAt));
 if(ratio>=k.panicAt)return mix(lib.focused,lib.concerned,(k.worryAt-ratio)/(k.worryAt-k.panicAt));
 if(ratio>=k.franticAt)return mix(lib.concerned,lib.panic,(k.panicAt-ratio)/(k.panicAt-k.franticAt));
 return mix(lib.panic,lib.frantic,(k.franticAt-ratio)/k.franticAt);
}
/** Independently phased regional movement: compress at take-off, extend head/waist,
 * follow with base, absorb the impact. No physics coordinates are modified. */
export function flightMotion(progress:number){const u=clamp(progress);return {compress:Math.sin(Math.PI*clamp(u/.22))*(u<.22?1:0),extend:Math.sin(Math.PI*clamp((u-.12)/.7))*(u>.12&&u<.82?1:0),settle:ease((u-.72)/.28)};}
/** Lower contour follows the waist rather than being scaled with the head.
 * The rear/base stays planted visually during landing, then recoils and settles. */
export function bodyFollowThrough(flight:number,landing:number|null){const u=clamp(flight);const pulse=(at:number,width:number)=>Math.sin(Math.PI*clamp((u-at)/width));const f=pulse(.12,.30)*7-pulse(.38,.36)*5;const l=landing===null?0:Math.sin(Math.PI*clamp(landing/.5))*8-Math.sin(Math.PI*clamp((landing-.5)/.5))*3;return {base:f+l,tailLean:pulse(.22,.45)*4-l*.15};}

/** Preview is a local rendering override, never an engine mutation. Live expressive rendering supplies physical urgency; the ratio-only adapter remains for legacy pose tests. */
export function blobPose(z:EntityState,remainingRatio:number,track:PresentationTrack,c:WorldConfig,preview?:ExpressionPreview,awarenessAngle?:number,threat?:ThreatAwareness){
 const k=c.character,t=preview?.timeMs??track.timeMs,ratio=clamp(preview?.behavior?1:preview?.threat?.ratio??threat?.ratio??remainingRatio);
 const age=(event:ExpressionEvent)=>preview?.behavior?null:preview?.event?preview.event===event?preview.timeMs:null:track.eventAge(event);
 const land=sampleClip(c.timeline.land,age('land')),launch=sampleClip(c.timeline.launch,age('launch'));
 const wrong=sampleClip(c.timeline.wrong,age('wrong')),recover=sampleClip(c.timeline.recover,age('recover'));
 const urgency=clamp((k.worryAt-ratio)/k.worryAt);
 const lib=EXPRESSION_LIBRARY,landAge=age('land'),wrongAge=age('wrong'),clearAge=track.eventAge('celebrate');
 const eventMotion=preview?.event==='launch',progress=eventMotion?clamp(preview.timeMs/Math.max(1,c.timeline.launch.durationMs)):clamp(z.t);
 const airborne=eventMotion||(!preview&&z.jumping);
 const eventEmotion:BlobEmotion|undefined=preview?.event==='launch'?(progress<.2?'preparing':progress<.72?'ascending':'descending'):preview?.event==='land'?'relieved':preview?.event==='wrong'?'frustrated':preview?.event==='recover'?'recovering':undefined;
 const director=k.behavior?.enabled?(preview?.behavior?rehearseBehavior(preview.behavior,preview.timeMs,k.behavior,2):!preview&&threat?directBehavior(z,threat,track,k):undefined):undefined;
 const emotion:BlobEmotion=director?.emotion??eventEmotion??preview?.emotion??(clearAge!==null&&clearAge<1400?'celebrating':z.falling||z.bouncing||wrong>.12?(wrongAge!==null&&wrongAge>230?'frustrated':'startled'):recover>.12?'recovering':z.jumping?(z.t<.15?'preparing':z.t<.72?'ascending':'descending'):ratio<=k.franticAt?'frantic':ratio<=k.panicAt?'panic':ratio<=k.worryAt?'concerned':landAge!==null&&landAge<520?'relieved':z.mood==='thrilled'?'excited':land>.12?'delighted':(threat?threat.idleSeconds>2&&t%4800>1600:z.mood==='bored'||(awarenessAngle!==undefined&&ratio>.85)||(ratio>.9&&t%4200>2900))?'curious':(threat?threat.idleSeconds>1:ratio<.85)?'focused':'calm');
 const frantic=emotion==='frantic',panic=emotion==='panic'||frantic,worry=emotion==='concerned'||panic;
 let face=lib[emotion];
 if(airborne){face=progress<.2?mix(lib.focused,lib.preparing,progress/.2):progress<.52?mix(lib.preparing,lib.ascending,(progress-.2)/.32):mix(lib.ascending,lib.descending,(progress-.52)/.48);if(director&&threat?.airborneHazard)face=mix(face,lib.startled,clamp(1-threat.airborneHazard.clearance/32));}
 else if(director&&director.sequence!=='danger'&&director.sequence!=='flight'&&director.sequence!=='impact')face=mix(lib[director.from],lib[emotion],director.blend);
 else if(preview?.event==='land'||(!preview&&emotion==='relieved'))face=mix(lib.descending,lib.relieved,(landAge??0)/140);
 else if(preview?.event==='wrong'||(!preview&&(emotion==='startled'||emotion==='frustrated')))face=mix(lib.startled,lib.frustrated,((wrongAge??0)-100)/350);
 else if((!preview||preview.threat)&&worry)face=pressureFace(ratio,k);
 else if(!preview&&emotion==='focused'&&!threat)face=pressureFace(ratio,k);
 else if(!preview&&threat&&emotion==='curious'){const phase=(t%4800)/4800;face=mix(lib.calm,lib.curious,Math.sin(Math.PI*phase));}
 else if(!preview&&emotion==='celebrating')face=mix(lib.relieved,lib.celebrating,(clearAge??0)/260);
 // Environmental signals are transient visual reactions; pressure and flight retain priority.
 if(!director&&!preview&&!airborne&&!z.falling&&!z.bouncing&&ratio>k.franticAt){
  const warning=track.eventAge('warning'),shield=track.eventAge('shield'),collect=track.eventAge('collect'),collapse=track.eventAge('collapse'),branch=track.eventAge('branch'),awakening=track.eventAge('awakening'),sector=track.eventAge('sectorAwakening'),handoff=track.eventAge('handoff');
  const envelope=(age:number|null,duration:number)=>age===null||age>=duration?0:Math.sin(Math.PI*clamp(age/duration));
  const danger=Math.max(envelope(warning,580),envelope(collapse,460));
  if(danger>0)face=mix(face,lib.startled,danger*.72);
  else if(ratio>k.panicAt){const relief=envelope(shield,640),joy=Math.max(envelope(collect,430),envelope(branch,900),envelope(awakening,1400),envelope(sector,1400),envelope(handoff,850));face=mix(face,relief>joy?lib.relieved:lib.delighted,Math.max(relief,joy)*.75);}
 }
 const traveling=airborne&&k.behavior?.enabled?Math.sin(Math.PI*clamp((progress-.1)/.8)):0;
 const flying=airborne?Math.sin(progress*Math.PI):0;const motor=airborne?flightMotion(progress):{compress:0,extend:0,settle:0};
 const baseAngle=!preview&&z.jumping?Math.atan2(z.target.y-z.y,z.target.x-z.x):(preview?.threat?(preview.threat.direction??-Math.PI/2):threat?(frantic?(threat.hintDirection??threat.direction):awarenessAngle??threat.direction):preview?.behavior?-Math.PI/2:z.targetAngle??awarenessAngle)??(-Math.PI/2+Math.sin(t*.0018)*.8);
 // Curious Zyrx surveys the row instead of fixating on a mathematically correct answer.
 const angle=(director&&threat?.airborneHazard?threat.airborneHazard.angle:baseAngle)+(director?.gazeSweep??(emotion==='curious'?Math.sin(t*.0021)*.58:0));
 // Preserve the original hint when already exposed by the engine; no new answer reveal.
 const gazeX=Math.cos(angle)*k.gaze*(frantic?4:2.4),gazeY=Math.sin(angle)*k.gaze*2;
 const wave=k.bodyWave*k.motion,phase=t*.004,breath=Math.sin(phase)+urgency*Math.sin(t*.021)*.45;
 // Head leads, waist follows, base settles; safe idles use slow inquisitive motion.
 const inspect=!airborne&&!worry&&threat&&threat.idleSeconds>2?Math.sin(t*.0017)*2.5:0;
 const sway=(breath*(1+urgency*4)+face.lean+flying*3+inspect+(director?.lean??0))*wave;
 const top=clamp((face.body+land*9-launch*5+wrong*4-recover*4-flying*5+motor.compress*12-motor.extend*13+motor.settle*5-traveling*4)*wave,-14,15);
 const cheek=clamp((land*7+wrong*4-flying*4+Math.sin(phase-.8)*2+motor.compress*7-motor.extend*4)*wave,-8,10);
 const shoulder=clamp((Math.sin(phase-1.1)*2.8+face.body*.25+land*3+motor.compress*5-motor.extend*4)*wave,-7,8);
 const waist=clamp((Math.sin(phase-2.1)*2.4-face.body*.18+motor.compress*4-motor.extend*5+traveling*Math.sin(progress*Math.PI*2)*4)*wave,-7,7);
 const mt=c.motionTracks,landing=landAge===null?1:clamp((landAge-c.timeline.land.delayMs)/Math.max(1,c.timeline.land.durationMs));
 const head=airborne?sampleMotion(mt.launchHead,progress):sampleMotion(mt.landHead,landing);
 const middle=airborne?sampleMotion(mt.launchWaist,progress):sampleMotion(mt.landWaist,landing);
 const follow=bodyFollowThrough(airborne?progress:1,landAge===null||airborne?null:landing);
 const pressureEyes=!airborne&&worry?sampleMotion(mt.pressureEyes,urgency):0;
 const pressureMouth=!airborne&&worry?sampleMotion(mt.pressureMouth,urgency):0;
 const sequence:PerformanceSequence=director?.sequence??(airborne?'flight':preview?.event==='land'?'relief':preview?.event==='wrong'?'frustration':preview?.event==='recover'?'reformation':worry?'danger':'idle');
 const impactAge=Math.min(age('wrong')??Infinity,track.eventAge('collapse')??Infinity);
 const performancePhase=sequence==='impact'?clamp((Number.isFinite(impactAge)?impactAge:0)/450):sequence==='flight'?progress:sequence==='danger'?clamp((k.worryAt-ratio)/k.worryAt):director?.phase??(preview?.event?clamp(preview.timeMs/Math.max(1,c.timeline[preview.event].durationMs)):(t%4800)/4800);
 const performance=samplePerformance(sequence,performancePhase,k.performance);
 const gain=k.behavior?.enabled?1:0, strength=wave*gain,direction=airborne?Math.cos(baseAngle):1;
 const eye=clamp(face.eye+performance.eyes*.18*strength+wrong*.1+pressureEyes*.12,.12,1.5),eyeLeft=eye*(frantic?1:blinkAt(t,k.blinkMs,0)),eyeRight=eye*(frantic?1:blinkAt(t,k.blinkMs,90));
 const mouthOpen=clamp(face.mouth+performance.mouth*.16*strength+wrong*.18+flying*.08+pressureMouth*.24,0,1)*k.mouth;
 return {performance,performancePhase,antennaFlex:performance.antenna*.38*strength,behavior:director?.sequence,behaviorMemory:director?.memory??0,base:clamp((follow.base+performance.base*7*gain+(director?.base??0)+(!airborne&&emotion==='curious'?Math.sin(phase-2.8)*2:0))*wave,-8,10),tailLean:clamp((follow.tailLean+performance.lean*5*direction*gain)*wave,-5,5),tint:k.color,emotion,urgency,frantic,panic,worry,sway:sway+performance.lean*10*direction*strength,top:clamp(top+(head*10+(director?.head??0)+performance.head*12*gain)*wave,-24,25),cheek,shoulder:clamp(shoulder+performance.shoulders*7*strength,-7,8),waist:clamp(waist+(middle*7+(director?.waist??0)+performance.waist*8*gain)*wave,-13,13),eyeOpen:(eyeLeft+eyeRight)/2,eyeLeft,eyeRight,gazeX,gazeY,mouthOpen,smile:face.smile+performance.mouth*2*strength,brow:face.brow-performance.brow*2.5*strength,land,wrong,recover,launch};
}
export type BlobPose=ReturnType<typeof blobPose>;
/** Traveling deformation through base, waist, shoulders and head, rather than whole-object scaling. */
export function traceBlob(ctx:CanvasRenderingContext2D,p:BlobPose){
 const top=-100+p.top,lean=p.sway,w=31+p.cheek,waist=28+p.waist,shoulder=31+p.shoulder;
 const base=18+p.base,tail=p.tailLean;ctx.beginPath();ctx.moveTo(-base+tail,0);ctx.bezierCurveTo(-31+tail-p.base,0,-waist,-20,-w,-44);ctx.bezierCurveTo(-shoulder,-75,lean-30,top+7,lean-16,top);ctx.bezierCurveTo(lean-7,top-2,lean+7,top-2,lean+16,top);ctx.bezierCurveTo(lean+30,top+7,shoulder,-75,w,-44);ctx.bezierCurveTo(waist,-20,31+tail+p.base,0,base+tail,0);ctx.quadraticCurveTo(tail,2,-base+tail,0);ctx.closePath();
}
