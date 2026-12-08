import type {GameEngine} from '../engine/GameEngine';
import type {Platform} from '../types';
import type {HunterPath} from './AdventureRules';
import {GRAVITY_TERRAIN} from './GravityTerrain';
import {terrainTrajectory} from './TerrainMotion';
export const HUNTER_ART:Record<HunterPath,{body:string;edge:string;aspect:number;wing:number}>={ellipse:{body:'#b77b54',edge:'#f3d4ad',aspect:.76,wing:1},'figure-eight':{body:'#827fa9',edge:'#d4ccf1',aspect:.9,wing:1.1},patrol:{body:'#688f89',edge:'#bde4d2',aspect:.63,wing:.8},sweep:{body:'#bd786e',edge:'#f0b9a6',aspect:.72,wing:1.2}};
/** Behavior cues are material details, not dropdown-style UI arrows. Never reveal correctness. */
export function drawAdventurePlatform(ctx:CanvasRenderingContext2D,e:GameEngine,p:Platform){
 const a=e.adventure;if(!a||p.shattered||p.rowIdx<e.state.zyx.currentRow)return;
 const type=a.supportKind(p);ctx.save();
 if(a.gravity&&a.support===p.id&&a.gate){
  const g=a.gate,t=terrainTrajectory(p),left=Math.max(0,g.at-a.time),u=Math.max(0,Math.min(1,1-left/GRAVITY_TERRAIN.warning));
  // Retraction is visible before the collision phase. The number is never hidden.
  ctx.save();ctx.strokeStyle='#e9c9a0';ctx.fillStyle='#826f61';ctx.lineWidth=2;ctx.globalAlpha=.65+.35*u;
  if(g.kind==='obstruction'){
   const x=g.origin.x+t.amplitudeX*.65+GRAVITY_TERRAIN.bodyHalf;
   const y=g.origin.y-102-36*(1-u);
   ctx.fillRect(x,y,13,84+36*u);ctx.strokeRect(x,y,13,84+36*u);
   ctx.beginPath();ctx.moveTo(x-7,y+65);ctx.lineTo(x-17,y+65);ctx.stroke();
  }else{
   const y=g.origin.y+t.amplitudeY+12;
   const inset=(1-u)*22;ctx.fillRect(g.origin.x-49+inset,y,98-inset*2,8);ctx.strokeRect(g.origin.x-49+inset,y,98-inset*2,8);
  }
  ctx.fillStyle=left<=GRAVITY_TERRAIN.warning?'#ffb28c':'#d6bc96';
  ctx.fillRect(p.x-30,p.y+18,60*Math.min(1,left/Math.max(.01,a.supportDuration)),3);ctx.restore();
 }
 if(type==='breakaway'||type==='temporary'||type==='fading'){
  const active=a.support===p.id,left=active?a.remaining():null;
  // Short irregular fissures integrated into the platform's top surface. No V glyphs.
  ctx.strokeStyle=left!==null&&left<1.5?'#ff8a70':'#bb8c72';ctx.lineWidth=1.5;ctx.globalAlpha=.88;
  for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(p.x+side*28,p.y-7);ctx.lineTo(p.x+side*31,p.y-2);ctx.lineTo(p.x+side*29,p.y+3);ctx.lineTo(p.x+side*33,p.y+7);ctx.stroke();}
  if(active&&left!==null){ctx.fillStyle=left<1.5?'#ff8a70':'#e7bc91';ctx.fillRect(p.x-27,p.y+12,54*Math.max(0,Math.min(1,left/a.supportDuration)),2);}
 }
 // Movement is communicated by actual movement; a restrained horizontal seam reads as material, not a menu arrow.
 // Moving supports communicate motion through their authoritative position; no extra glyph.
 if(type==='spring'){ctx.globalAlpha=.8;ctx.strokeStyle='#a5e4cd';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(p.x-31,p.y-8);ctx.quadraticCurveTo(p.x-27,p.y-13,p.x-23,p.y-8);ctx.moveTo(p.x+23,p.y-8);ctx.quadraticCurveTo(p.x+27,p.y-13,p.x+31,p.y-8);ctx.stroke();}
 if(a.branching&&!a.terrain&&p.route&&p.rowIdx===e.state.zyx.currentRow+1){ctx.globalAlpha=.95;ctx.font='600 11px system-ui,sans-serif';ctx.textAlign='center';ctx.fillStyle=p.route.reward?'#f5d29b':'#b7e1d2';ctx.fillText(p.route.reward?`+${p.route.reward} energy · ${p.route.supportSeconds}s`:'Normal support',p.x,p.y+30);}
 if(p.rowIdx===e.state.zyx.currentRow+1&&(!a.living||a.hasGem(p,e.state.zyx.currentRow))){ctx.globalAlpha=1;gem(ctx,p.x,p.y-34,5);}
 ctx.restore();
}
function gem(ctx:CanvasRenderingContext2D,x:number,y:number,r:number,faceted=false){ctx.fillStyle='#ffd68f';ctx.strokeStyle='#fff0c2';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,y-r);ctx.lineTo(x+r*.8,y);ctx.lineTo(x,y+r);ctx.lineTo(x-r*.8,y);ctx.closePath();ctx.fill();ctx.stroke();if(faceted){ctx.strokeStyle='#fff7d9';ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(x,y-r);ctx.lineTo(x-r*.25,y);ctx.lineTo(x,y+r);ctx.moveTo(x-r*.8,y);ctx.lineTo(x+r*.8,y);ctx.stroke();}}
export function drawAdventureHazard(ctx:CanvasRenderingContext2D,e:GameEngine){const a=e.adventure;if(!a)return;
 for(const g of a.routeObjects(e)){ctx.save();ctx.globalAlpha=.9;if(g.bonus){ctx.strokeStyle='#fff0b5';ctx.lineWidth=1.6;ctx.beginPath();ctx.arc(g.x,g.y,g.r+5,0,Math.PI*2);ctx.stroke();}gem(ctx,g.x,g.y,g.r,a.variant==='universe');ctx.restore();}
 for(const o of a.hazards(e)){const art=HUNTER_ART[o.path];const gaze=Math.atan2(e.state.zyx.y-44-o.y,e.state.zyx.x-o.x);ctx.save();ctx.translate(o.x,o.y);ctx.scale(o.r/19,o.r/19);ctx.fillStyle=art.body;ctx.strokeStyle=art.edge;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(0,0,19,19*art.aspect,0,0,Math.PI*2);ctx.fill();ctx.stroke();
 if(a.variant==='universe'){
  // Each inhabitant has a distinct material and silhouette; all are presentation-only.
  ctx.save();ctx.strokeStyle=art.edge;ctx.lineWidth=1.4;const proximity=Math.max(0,1-Math.hypot(e.state.zyx.x-o.x,e.state.zyx.y-44-o.y)/150);const pulse=Math.sin(a.time*(5+proximity*6));
  if(o.path==='ellipse'){ctx.globalAlpha=.65;ctx.beginPath();ctx.ellipse(0,0,14,7+2*pulse,0,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.arc(0,-11,3,0,Math.PI*2);ctx.fillStyle=art.edge;ctx.fill();}
  else if(o.path==='figure-eight'){ctx.fillStyle=art.edge;ctx.globalAlpha=.65;for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(side*13,1);ctx.quadraticCurveTo(side*(24+2*pulse),-19,side*9,-10);ctx.closePath();ctx.fill();}}
  else if(o.path==='patrol'){ctx.globalAlpha=.55;for(let i=-1;i<=1;i++){ctx.beginPath();ctx.moveTo(i*9,-9);ctx.quadraticCurveTo(i*11,0,i*8,9);ctx.stroke();}}
  else{ctx.globalAlpha=.55;for(let i=0;i<6;i++){const phi=i*Math.PI/3;ctx.beginPath();ctx.ellipse(Math.cos(phi)*12,Math.sin(phi)*8,6,3,phi,0,Math.PI*2);ctx.stroke();}}
  ctx.restore();
 }
 for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(side*13,0);ctx.quadraticCurveTo(side*27*art.wing,Math.sin(a.time*12)*8,side*25*art.wing,-9);ctx.stroke();ctx.fillStyle='#fff5de';ctx.beginPath();ctx.arc(side*7,-3,4,0,Math.PI*2);ctx.fill();ctx.fillStyle='#40252c';ctx.beginPath();ctx.arc(side*7+Math.cos(gaze)*1.5,-3+Math.sin(gaze)*1.2,2,0,Math.PI*2);ctx.fill();}ctx.restore();}
}
export function drawAdventureHud(ctx:CanvasRenderingContext2D,e:GameEngine,w:number){const a=e.adventure;if(!a)return;ctx.save();ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillStyle='#fff0d2';const remaining=a.remaining();ctx.fillText(`${a.gravity?'GRAVITY':a.terrain?'TERRAIN':a.branching?'BRANCHING':'ADVENTURE'} · ENERGY ${a.energy} · ${a.world?`CHAIN ${a.chain} · `:''}${remaining===null?'':`${a.gravity?'EXIT':'BREAK'} ${remaining.toFixed(1)}s · `}FALLS ${a.failures}`,w/2,22);ctx.restore();}
/** Collapse debris exists only during the authoritative recovery, bounded to six pieces. */
export function drawAdventureCollapse(ctx:CanvasRenderingContext2D,e:GameEngine,p:Platform){if(!e.adventure?.living)return;const t=Math.max(0,Math.min(1,e.state.zyx.voidT??0));ctx.save();ctx.globalAlpha=1-t;ctx.fillStyle='#c69d7b';for(let i=0;i<6;i++){ctx.save();ctx.translate(p.x+(i-2.5)*16+(i-2.5)*t*14,p.y+t*t*80);ctx.rotate((i-2.5)*t);ctx.fillRect(-7,-5,14,10);ctx.restore();}ctx.restore();}

/** Reassembled support is already authoritative at recovery. The fragments are a
 * cosmetic inward animation; they never delay the next selectable answer. */
export function drawSupportReformation(ctx:CanvasRenderingContext2D,e:GameEngine,p:Platform){
 if(e.adventure?.support!==p.id||e.state.status!=='playing')return;
 const age=e.presentation.eventAge('supportReform');if(age===null||age>=700)return;
 const u=Math.max(0,Math.min(1,age/700));const remaining=(1-u)**2;
 ctx.save();ctx.globalAlpha=Math.sin(Math.PI*u)*.8;ctx.strokeStyle='#d4efe2';ctx.fillStyle='#acd6c7';ctx.lineWidth=1.5;
 for(let i=0;i<6;i++){const x=(i-2.5)*16;const v=Math.max(0,Math.min(1,(u-i*.045)/(1-i*.045)));const lag=(1-v)**2;ctx.save();ctx.translate(p.x+x*(1+lag),p.y+lag*(32+4*i));ctx.rotate((i-2.5)*lag*.35);ctx.fillRect(-6,-3,12,6);ctx.restore();}
 ctx.beginPath();ctx.ellipse(p.x,p.y,42+remaining*32,12+remaining*18,0,0,Math.PI*2);ctx.stroke();ctx.restore();
}
