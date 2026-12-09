import type {Platform,Vector2D} from '../types';
import type {GameEngine} from '../engine/GameEngine';
import type {PlatformShape} from './realms';
import type {BlobPose} from '../composer/BlobExpression';
import {terrainTrajectory,terrainPosition,type TerrainMotion} from '../adventure/TerrainMotion';
import {GRAVITY_TERRAIN} from '../adventure/GravityTerrain';
import {tracePlatform} from './worldDraw';

export const ARCHITECTURE_PALETTES={
 jade:{top:'#d0ded1',mid:'#8eafa6',base:'#355c5d',metal:'#b7a77c',edge:'#e5f0dc',ink:'#102f34',light:'#a9f5d3'},
 porcelain:{top:'#f4e8d3',mid:'#b7b7ac',base:'#646f75',metal:'#ae8966',edge:'#fff4df',ink:'#273b43',light:'#f7dba5'},
 obsidian:{top:'#a4bdcb',mid:'#607b8c',base:'#283f50',metal:'#b0c4d2',edge:'#d8e9f0',ink:'#102b3b',light:'#a8dcff'},
} as const;
export type ArchitecturePalette=keyof typeof ARCHITECTURE_PALETTES;
export interface ArchitectureStyle {palette:ArchitecturePalette;detail:number;depth:number;environment:number;reaction:number;plasma:number}
export const ARCHITECTURE_DEFAULT:Readonly<ArchitectureStyle>=Object.freeze({palette:'jade',detail:.85,depth:.8,environment:.85,reaction:1,plasma:1});
const unit=(v:number)=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):0;
export function validateArchitectureStyle(value:Partial<ArchitectureStyle>={}):ArchitectureStyle{
 const c={...ARCHITECTURE_DEFAULT,...value};
 return {palette:Object.hasOwn(ARCHITECTURE_PALETTES,c.palette)?c.palette:'jade',detail:unit(c.detail),depth:unit(c.depth),environment:unit(c.environment),reaction:unit(c.reaction),plasma:unit(c.plasma)};
}
export type ArchitectureFamily=TerrainMotion|'fracture-study';
export const ARCHITECTURE_FAMILIES:readonly {id:ArchitectureFamily;name:string;description:string}[]=[
 {id:'stable',name:'Monolithic stone',description:'Layered carved masonry and a continuous load-bearing foundation.'},
 {id:'horizontal',name:'Rail carriage',description:'Bronze running surfaces, recessed guide groove and a sliding carriage.'},
 {id:'vertical',name:'Lift cradle',description:'Twin guide columns, socketed lifting assembly and segmented cradle.'},
 {id:'circular',name:'Orbital carrier',description:'Circular bearing and suspended stone capsule.'},
 {id:'figure-eight',name:'Crossing carrier',description:'Two interlocking guide loops and a central junction.'},
 {id:'fracture-study',name:'Fracture material study',description:'Segmented cracked stone. Art study only; no live collapse authority.'}
];
const line=(ctx:CanvasRenderingContext2D,points:readonly number[][])=>{ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();};
const poly=(ctx:CanvasRenderingContext2D,points:readonly number[][],color:string)=>{ctx.fillStyle=color;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();};
export function architectureOrigin(p:Platform,time:number):Vector2D{
 const offset=terrainPosition({x:0,y:0},terrainTrajectory(p),time);return {x:p.x-offset.x,y:p.y-offset.y};
}
/** The guide is world scenery, not a new collision surface. Its trajectory
 * comes from the real terrain descriptor. Draw it behind the selectable body. */
export function drawArchitectureGuide(ctx:CanvasRenderingContext2D,p:Platform,family:ArchitectureFamily,origin:Vector2D,style:ArchitectureStyle,amplitudeX=24,amplitudeY=24){
 const c=ARCHITECTURE_PALETTES[style.palette],x=origin.x,y=origin.y;
 ctx.save();ctx.globalAlpha=.65;ctx.lineCap='round';ctx.lineJoin='round';
 if(family==='horizontal'){
  for(const dy of [22,29]){ctx.strokeStyle=c.base;ctx.lineWidth=7;line(ctx,[[x-amplitudeX-52,y+dy],[x+amplitudeX+52,y+dy]]);ctx.strokeStyle=c.metal;ctx.lineWidth=2;line(ctx,[[x-amplitudeX-52,y+dy-2],[x+amplitudeX+52,y+dy-2]]);}
  for(const side of [-1,1]){ctx.fillStyle=c.base;ctx.fillRect(x+side*(amplitudeX+48)-4,y+16,8,19);}
 }else if(family==='vertical'){
  for(const side of [-1,1]){const gx=x+side*53;ctx.strokeStyle=c.base;ctx.lineWidth=9;line(ctx,[[gx,y-amplitudeY-35],[gx,y+amplitudeY+29]]);ctx.strokeStyle=c.metal;ctx.lineWidth=2;line(ctx,[[gx-2,y-amplitudeY-35],[gx-2,y+amplitudeY+29]]);}
  ctx.fillStyle=c.base;ctx.fillRect(x-57,y+amplitudeY+27,114,5);
 }else if(family==='circular'||family==='figure-eight'){
  // Oversized decorative bearing frames trace the actual path centerline.
  ctx.strokeStyle=c.base;ctx.lineWidth=8;ctx.beginPath();
  for(let i=0;i<=48;i++){const a=i*Math.PI*2/48,px=x+amplitudeX*Math.sin(a),py=y+amplitudeY*(family==='circular'?Math.cos(a):Math.sin(2*a));i?ctx.lineTo(px,py):ctx.moveTo(px,py);}ctx.stroke();
  ctx.strokeStyle=c.metal;ctx.lineWidth=2;ctx.stroke();
  ctx.fillStyle=c.base;ctx.beginPath();ctx.arc(x,y,9,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle=c.metal;ctx.lineWidth=2;line(ctx,[[x,y],[p.x,p.y]]);
 }
 ctx.restore();
}
export interface PlatformArtState {active:boolean;occupied:boolean;earned:boolean;future:boolean;warning:number;impact:number;fracture?:number}
/** Every selectable top remains inside the existing shared silhouette.
 * Extra decorative rails and bearings are drawn separately, never pickable. */
export function drawArchitectureBody(ctx:CanvasRenderingContext2D,p:Platform,shape:PlatformShape,family:ArchitectureFamily,style:ArchitectureStyle,state:PlatformArtState){
 const c=ARCHITECTURE_PALETTES[style.palette],x=p.x,y=p.y,d=style.depth,k=style.detail;
 ctx.save();tracePlatform(ctx,x,y,shape);ctx.clip();
 const g=ctx.createLinearGradient(x,y-26,x,y+30);
 g.addColorStop(0,c.top);g.addColorStop(.35,c.mid);g.addColorStop(.48,c.mid);g.addColorStop(1,c.base);
 ctx.fillStyle=g;ctx.fillRect(x-68,y-33,136,66);
 // A beveled upper face and underside are integrated into the body.
 poly(ctx,[[x-66,y-23],[x+66,y-23],[x+48,y-6],[x-48,y-6]],c.top);
 ctx.globalAlpha=.22+.35*d;poly(ctx,[[x-66,y+8],[x+66,y+8],[x+53,y+28],[x-53,y+28]],c.base);ctx.globalAlpha=1;
 ctx.strokeStyle=c.edge;ctx.lineWidth=1.4;line(ctx,[[x-58,y-7],[x+58,y-7]]);
 ctx.strokeStyle=c.base;ctx.lineWidth=1.5;line(ctx,[[x-60,y+11],[x+60,y+11]]);
 ctx.globalAlpha=.6*k;
 if(family==='stable'){
  for(const side of [-1,1]){line(ctx,[[x+side*45,y-24],[x+side*35,y-8],[x+side*35,y+24]]);}
  line(ctx,[[x-64,y+15],[x+64,y+15]]);
 }else if(family==='horizontal'){
  ctx.strokeStyle=c.metal;ctx.lineWidth=4;for(const dy of [-17,15])line(ctx,[[x-64,y+dy],[x+64,y+dy]]);
  ctx.strokeStyle=c.base;ctx.lineWidth=2;for(const side of [-1,1]){line(ctx,[[x+side*52,y-18],[x+side*37,y-11]]);line(ctx,[[x+side*52,y+17],[x+side*37,y+10]]);}
 }else if(family==='vertical'){
  for(const side of [-1,1]){ctx.fillStyle=c.base;ctx.fillRect(x+side*46-6,y-25,12,50);ctx.fillStyle=c.metal;ctx.fillRect(x+side*46-2,y-25,4,50);line(ctx,[[x+side*33,y-15],[x+side*42,y],[x+side*33,y+15]]);}
 }else if(family==='circular'||family==='figure-eight'){
  ctx.strokeStyle=c.metal;ctx.lineWidth=3;
  for(const side of [-1,1]){ctx.beginPath();ctx.ellipse(x+side*44,y,15,22,family==='figure-eight'?side*.32:0,0,Math.PI*2);ctx.stroke();}
  ctx.strokeStyle=c.base;ctx.lineWidth=1.5;line(ctx,[[x-48,y+12],[x-32,y+18],[x+32,y+18],[x+48,y+12]]);
 }else{
  ctx.strokeStyle=c.base;ctx.lineWidth=2.5;
  for(const side of [-1,1]){line(ctx,[[x+side*48,y-23],[x+side*37,y-12],[x+side*42,y-3],[x+side*30,y+8],[x+side*34,y+23]]);}
  const f=unit(state.fracture??0);ctx.strokeStyle='#e6ad76';ctx.lineWidth=1+f*2;ctx.globalAlpha=.2+.7*f;line(ctx,[[x-33,y+14],[x-18,y+19],[x+6,y+14],[x+28,y+21]]);
 }
 ctx.globalAlpha=1;
 // Engraving is cut into the face; all options share the same active-row treatment.
 ctx.fillStyle=state.active?'#e2ead9':'#b4c8c2';ctx.beginPath();ctx.roundRect(x-35,y-15,70,30,5);ctx.fill();
 ctx.strokeStyle=c.base;ctx.lineWidth=1;ctx.stroke();
 const label=p.displayText??String(p.val);ctx.font='750 24px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillStyle=c.ink;ctx.fillText(label,x,y+1,66);
 if(state.earned||state.occupied){ctx.strokeStyle=c.light;ctx.lineWidth=2;line(ctx,[[x-26,y+17],[x+26,y+17]]);}
 if(state.warning>0){ctx.strokeStyle='#ffce8e';ctx.lineWidth=2.5;ctx.globalAlpha=.35+.65*unit(state.warning);line(ctx,[[x-63,y+14],[x-38,y+14]]);line(ctx,[[x+38,y+14],[x+63,y+14]]);}
 ctx.restore();
 ctx.save();ctx.globalAlpha=state.future?.72:.95;tracePlatform(ctx,x,y,shape);ctx.strokeStyle=state.occupied?c.light:state.active?c.edge:c.mid;ctx.lineWidth=state.occupied?2.6:1.5;ctx.stroke();
 if(state.impact>0){ctx.globalAlpha=unit(state.impact)*.55;ctx.strokeStyle=c.light;ctx.lineWidth=4;ctx.stroke();}ctx.restore();
}
/** Actual armed gate. No fake fracture or disappearing platform. The gate is
 * supported by the same architectural rail/cradle as its moving passenger. */
export function drawArchitectureGate(ctx:CanvasRenderingContext2D,e:GameEngine,p:Platform,style:ArchitectureStyle){
 const a=e.adventure,g=a?.gate;if(!a?.gravity||!g||a.support!==p.id)return;
 const c=ARCHITECTURE_PALETTES[style.palette],t=terrainTrajectory(p),left=Math.max(0,g.at-a.time),u=unit(1-left/GRAVITY_TERRAIN.warning);
 ctx.save();ctx.lineJoin='round';
 if(g.kind==='obstruction'){
  const x=g.origin.x+t.amplitudeX*.65+GRAVITY_TERRAIN.bodyHalf,y=g.origin.y-112-36*(1-u);
  // Fixed lintel, telescoping upright and chamfered contact face.
  poly(ctx,[[x-9,y-12],[x+26,y-12],[x+37,y-22],[x+2,y-22]],c.top);
  poly(ctx,[[x-9,y-12],[x+26,y-12],[x+26,y+5],[x-9,y+5]],c.base);
  poly(ctx,[[x,y],[x+20,y],[x+20,y+92+36*u],[x,y+92+36*u]],c.mid);
  poly(ctx,[[x+20,y],[x+29,y-7],[x+29,y+85+36*u],[x+20,y+92+36*u]],c.base);
  ctx.fillStyle=c.metal;ctx.fillRect(x,y+8,4,77+36*u);
  ctx.strokeStyle=u>0?'#f6bf85':c.edge;ctx.lineWidth=2;line(ctx,[[x,y+10],[x,y+92+36*u]]);
 }else{
  // End-stop is part of the lift guide, not a detached countdown bar.
  const x=g.origin.x,y=g.origin.y+t.amplitudeY+12;
  for(const side of [-1,1]){const gx=x+side*46;poly(ctx,[[gx-9,y-10],[gx+9,y-10],[gx+9,y+18],[gx-9,y+18]],c.base);ctx.fillStyle=u>0?'#edb478':c.metal;ctx.fillRect(gx-6,y-9,12,6+9*u);}
 }
 ctx.restore();
}
export function architecturePlatformState(e:GameEngine,p:Platform,earned:ReadonlySet<string>):PlatformArtState{
 const a=e.adventure,z=e.state.zyx,remaining=a?.support===p.id?a.remaining():null;
 return {active:p.rowIdx===z.currentRow+1,occupied:a?.carrier(e)?.id===p.id&&!z.falling&&!z.jumping,earned:earned.has(p.id),future:p.rowIdx>z.currentRow+1,warning:remaining===null||remaining===undefined?0:unit(1-remaining/GRAVITY_TERRAIN.warning),impact:unit((p.impactTimer??0)/Math.max(.01,e.config.platform.impactDuration))};
}
/** Pure local-pose extension; no event, physics, scoring or input mutation. */
export function architectureCharacter(e:GameEngine,pose:BlobPose,style:ArchitectureStyle){
 const z=e.state.zyx,a=e.adventure,fall=a?.fall,r=style.reaction,age=e.presentation.eventAge('recover');
 const w=a?.remaining(),brace=w==null||z.jumping||z.bouncing||z.falling?0:unit(1-w/GRAVITY_TERRAIN.warning)*r;
 const velocity=fall?unit(fall.vy/GRAVITY_TERRAIN.maxFallSpeed)*r:0;
 const catchAge=age===null||z.falling||z.jumping||z.bouncing?Infinity:age;
 const catchPulse=catchAge<500&&a?.failures?Math.sin(Math.PI*unit(catchAge/500))*r:0;
 const side=a?.gate?.kind==='obstruction'?-1:0;
 const visual={...z,sx:z.sx*(1+.18*brace-.18*velocity+.29*catchPulse),sy:z.sy*(1-.16*brace+.28*velocity-.25*catchPulse),rot:z.rot+side*.14*brace+(fall?Math.sign(fall.vx)*.18*velocity:0)};
 const body={...pose,sway:pose.sway+side*9*brace+(fall?Math.sign(fall.vx)*-7*velocity:0),top:pose.top+8*brace-12*velocity+7*catchPulse,base:pose.base+5*brace+6*catchPulse,eyeLeft:Math.min(1.5,pose.eyeLeft+.2*velocity),eyeRight:Math.min(1.5,pose.eyeRight+.2*velocity),mouthOpen:Math.max(pose.mouthOpen,.55*velocity),antennaFlex:pose.antennaFlex+side*.45*brace+(fall?.vx?-.4*velocity*Math.sign(fall.vx):0)};
 return {visual,pose:body};
}
