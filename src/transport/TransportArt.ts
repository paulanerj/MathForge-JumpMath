import type {Platform} from '../types';
import {drawArchitectureBody,ARCHITECTURE_DEFAULT,validateArchitectureStyle,type ArchitecturePalette} from '../visual/LivingArchitecture';
import {paintArchitectureEnvironment} from '../visual/ArchitectureEnvironment';
import {clientToCanvasCoords,testPlatformHit,resolvePlatformSelection} from '../engine/PlatformHitGeometry';
import {TRANSPORT_RULES,PRESSURE_RULES,TRANSPORT_VIEWPORT,decisionWindow} from './TransportLevel';
import type {TransportSession} from './TransportSession';

const {width:W,height:H}=TRANSPORT_VIEWPORT;
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
const poly=(ctx:CanvasRenderingContext2D,points:number[][],color:string)=>{ctx.fillStyle=color;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();};
function beam(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number){
 poly(ctx,[[x,y],[x+w,y],[x+w+18,y-12],[x+18,y-12]],'#9ab3a6');
 ctx.fillStyle='#476965';ctx.fillRect(x,y,w,h);
 poly(ctx,[[x+w,y],[x+w+18,y-12],[x+w+18,y+h-12],[x+w,y+h]],'#304e51');
 ctx.fillStyle='#698d84';ctx.fillRect(x+8,y+14,Math.max(4,w-16),3);
}
export interface TransportProjection {x:number;y:number;scale:number}
export class TransportCamera{
 x=0;y=0;scale=1;initialized=false;
 update(s:TransportSession,dt:number){
  const p=s.position;const points=[p];
  if(!s.flight&&s.stage!=='ride'&&s.stage!=='board'&&s.stage!=='recover')for(const id of s.desired())points.push(s.positionOf(id));
  if(!s.flight&&s.stage==='board'&&s.carrier.dock==='entry')points.push(s.positionOf('carrier'));
  if(s.stage==='ride'&&(s.carrier.dock==='exit'||s.profile==='pressure'&&s.carrier.untilExit<1.8))for(const id of s.desired())points.push(s.positionOf(id));
  if(s.stage==='recover'&&s.carrier.dock==='exit')points.push(s.positionOf('carrier'));
  if(s.flight)points.push(s.positionOf(s.flight.to));
  const lo=Math.min(...points.map(p=>p.x)),hi=Math.max(...points.map(p=>p.x));
  const minY=Math.min(...points.map(p=>p.y)),maxY=Math.max(...points.map(p=>p.y));
  const tx=(lo+hi)/2,ty=(minY+maxY)/2-75;
  const zoom=clamp(Math.min(400/(hi-lo+140),660/(maxY-minY+160)),.66,1);
  if(!this.initialized){this.x=tx;this.y=ty;this.scale=zoom;this.initialized=true;return;}
  const a=1-Math.exp(-6*Math.max(0,dt)),dx=(tx-this.x)*a,dy=(ty-this.y)*a,len=Math.hypot(dx,dy),limit=Math.min(1,720*Math.max(0,dt)/Math.max(.001,len));
  this.x+=dx*limit;this.y+=dy*limit;this.scale+=(zoom-this.scale)*a;
 }
 projection():TransportProjection{return {x:this.x,y:this.y,scale:this.scale};}
}
function visualPlatform(s:TransportSession,id:string):Platform{
 const p=s.positionOf(id),station=s.station(id),label=s.labels[id]||({entry:'DOCK',carrier:s.level.id==='tower'?'LIFT':'FERRY',exit:s.profile==='pressure'?'RETRY':'DOCK',summit:'EXIT'} as Record<string,string>)[id]||'';
 return {id,rowIdx:station.row??0,x:p.x,y:p.y,width:TRANSPORT_RULES.width,height:TRANSPORT_RULES.height,val:0,isCorrect:false,displayText:label};
}
/** The camera used for picking is exactly the last rendered projection. Only
 * authoritative active targets are selectable. Decorative guideways are not. */
export function pickTransport(canvas:HTMLCanvasElement,s:TransportSession,projection:TransportProjection,clientX:number,clientY:number){
 const {lx,ly,inBounds}=clientToCanvasCoords(canvas,clientX,clientY);if(!inBounds)return null;
 const x=(lx-W/2)/projection.scale+projection.x,y=(ly-H/2)/projection.scale+projection.y;
 const candidates=s.desired().filter(id=>s.canJump(id)).map(id=>{const platform=visualPlatform(s,id);return {platform,hit:testPlatformHit(x,y,platform,'bar',8)};});
 return resolvePlatformSelection(candidates)?.platform.id??null;
}
function drawCharacter(ctx:CanvasRenderingContext2D,s:TransportSession){
 const p=s.position,f=s.flight,t=s.time,land=Math.max(0,1-(t-s.landAt)/.3),flight=f?Math.sin(Math.PI*Math.min(1,f.elapsed/f.duration)):0;
 const fall=s.fall?Math.min(1,s.fall.vy/600):0,brace=Math.min(1,s.riderOffset/PRESSURE_RULES.edgeLimit);
 ctx.save();ctx.translate(p.x,p.y-22);ctx.rotate(fall*.17+brace*.12);ctx.scale(1+.15*land-.1*flight-.2*fall+.15*brace,1-.15*land+.16*flight+.33*fall-.12*brace);
 const fill=ctx.createLinearGradient(0,-100,0,0);fill.addColorStop(0,'#c2f7dc');fill.addColorStop(.45,'#6bceb4');fill.addColorStop(1,'#287b75');
 ctx.fillStyle=fill;ctx.strokeStyle='#d5f5e0';ctx.lineWidth=1.8;
 const lean=f?Math.sign(s.positionOf(f.to).x-f.from.x)*8*flight:Math.sin(t*2.3)*1.7+brace*9+fall*8;
 ctx.beginPath();ctx.moveTo(-22,0);ctx.bezierCurveTo(-35,-30,-31,-83,lean-12,-96);ctx.bezierCurveTo(lean-2,-102,lean+9,-100,lean+19,-89);ctx.bezierCurveTo(35,-65,35,-22,22,0);ctx.quadraticCurveTo(0,5,-22,0);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.strokeStyle='#b6ead2';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(lean,-96);ctx.quadraticCurveTo(lean+6,-109,lean+2,-120);ctx.stroke();
 ctx.fillStyle='#f0f6bf';ctx.beginPath();ctx.arc(lean+2,-120,5,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#153b43';for(const side of [-1,1]){ctx.beginPath();ctx.ellipse(lean+side*10,-69,5,8,0,0,Math.PI*2);ctx.fill();}
 ctx.strokeStyle='#24544f';ctx.lineWidth=2;ctx.beginPath();ctx.arc(lean,-54,6,.15,Math.PI-.15);ctx.stroke();
 ctx.fillStyle='#143d41';ctx.font='800 29px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(s.value),0,-27);ctx.restore();
}
export function renderTransport(ctx:CanvasRenderingContext2D,s:TransportSession,camera:TransportCamera,palette:ArchitecturePalette='jade'){
 const style=validateArchitectureStyle({...ARCHITECTURE_DEFAULT,palette});
 const proj=camera.projection(),lift=s.level.id==='tower',spec=s.level.carrier,c=s.carrier;
 ctx.save();ctx.fillStyle=lift?'#213847':'#273c40';ctx.fillRect(0,0,W,H);
 paintArchitectureEnvironment(ctx,W,H,proj.x,proj.y,style,s.score/2);
 ctx.translate(W/2,H/2);ctx.scale(proj.scale,proj.scale);ctx.translate(-proj.x,-proj.y);
 // Vast, clearly different monumental structures frame the empty travel corridor.
 if(lift){
  for(const side of [-1,1]){
   const x=side<0?-128:100;
   beam(ctx,x,-800,23,865);ctx.strokeStyle='#c1af82';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+11,-790);ctx.lineTo(x+11,53);ctx.stroke();
   for(let y=-660;y<=0;y+=165){ctx.fillStyle='#345455';ctx.fillRect(x-5,y+26,33,12);}
  }
  beam(ctx,-590,32,445,400);beam(ctx,145,-625,470,24);
  ctx.strokeStyle='#94b5a8';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(0,-805);ctx.lineTo(0,c.y+18);ctx.stroke();
 }else{
  beam(ctx,-810,32,445,680);beam(ctx,365,32,445,680);
  for(const y of [26,43]){
   ctx.strokeStyle='#354f50';ctx.lineWidth=12;ctx.beginPath();ctx.moveTo(spec.from.x-66,y);ctx.lineTo(spec.to.x+66,y);ctx.stroke();
   ctx.strokeStyle='#baaa80';ctx.lineWidth=2;ctx.stroke();
  }
  // Under-deck suspension, no intermediate playable support.
  ctx.strokeStyle='#567775';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-286,48);ctx.quadraticCurveTo(0,230,286,48);ctx.stroke();
 }
 const active=new Set(s.desired().filter(id=>s.canJump(id)));
 for(const st of s.level.stations){
  const p=visualPlatform(s,st.id),family=st.role==='carrier'?spec.family:'stable';
  if(Math.abs(p.x-proj.x)>W/proj.scale||Math.abs(p.y-proj.y)>H/proj.scale)continue;
  if(st.role!=='carrier'){// Attached corbel communicates a solid architectural station, not a floating button.
   beam(ctx,p.x-44,p.y+16,88,st.role==='answer'?21:35);
  }else if(lift){
   for(const side of [-1,1]){ctx.fillStyle='#a49670';ctx.fillRect(p.x+side*49-5,p.y-24,10,47);}
  }else{
   for(const side of [-1,1]){ctx.fillStyle='#9e8b67';ctx.beginPath();ctx.arc(p.x+side*40,p.y+21,9,0,Math.PI*2);ctx.fill();}
  }
  drawArchitectureBody(ctx,p,'bar',family,style,{active:active.has(st.id),occupied:s.support===st.id&&!s.flight,earned:st.role==='answer'&&s.isEarnedOption(s.math.getChallengeForRow(st.row!)!.options[st.lane!].id),future:!active.has(st.id),warning:0,impact:s.support===st.id?Math.max(0,1-(s.time-s.landAt)/.3):0});
  if(st.role==='carrier'&&c.dock){ctx.fillStyle='#d7f1c5';ctx.fillRect(p.x-29,p.y+23,58*Math.min(1,c.remaining/spec.dwell),3);}
 }
 // Sweeper is a mechanical part of the carrier, its location is the exact
 // collision face used by the runtime. Retracted before its armed stroke.
 if(s.profile==='pressure'){
  const gate=s.gate,gx=c.x+gate.x,gy=c.y;
  ctx.strokeStyle='#bba47b';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(c.x-92,gy+19);ctx.lineTo(c.x+92,gy+19);ctx.stroke();
  if(gate.active){
   const half=PRESSURE_RULES.gateHalf;
   beam(ctx,gx-half,gy-112,half*2,102);
   ctx.fillStyle='#f2b47c';ctx.fillRect(gx+half-2,gy-108,3,98);
  }else{
   ctx.fillStyle='#967f60';ctx.fillRect(gx-10,gy+12,20,11);
  }
  if(s.stage==='ride'&&c.dock==='exit'){
   ctx.strokeStyle=s.decisionRemaining>0?'#b8d8a9':'#efad72';ctx.lineWidth=3;
   ctx.beginPath();ctx.moveTo(c.x-48,gy+26);ctx.lineTo(c.x-48+96*Math.min(1,s.decisionRemaining/Math.max(.001,decisionWindow(spec))),gy+26);ctx.stroke();
  }
 }
 drawCharacter(ctx,s);
 ctx.restore();
}
