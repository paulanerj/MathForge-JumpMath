import type {WorldConfig} from '../composer/WorldConfig';
import type {RealmSpec} from './realms';
import {tracePlatform} from './worldDraw';
/** Three physically distinct stylized 2D materials, clipped to shared hit geometry.
 * No numeral backing, correctness cues, additional collision shape or per-frame RNG. */
export function paintPlatformMaterial(ctx:CanvasRenderingContext2D,x:number,y:number,shape:RealmSpec['platform'],m:WorldConfig['material']){
 if(m.asset==='original')return false;
 ctx.save();tracePlatform(ctx,x,y,shape);ctx.clip();
 const g=ctx.createLinearGradient(0,y-23,0,y+23);
 if(m.asset==='porcelain'){
  g.addColorStop(0,m.accent);g.addColorStop(.16,m.structure);g.addColorStop(.28,'#668e91');g.addColorStop(.75,'#35565c');g.addColorStop(1,'#213f49');
 }else if(m.asset==='crystal'){
  g.addColorStop(0,'#e6ebf7');g.addColorStop(.19,m.structure);g.addColorStop(.40,'#53658c');g.addColorStop(.76,'#394469');g.addColorStop(1,'#202944');
 }else{
  g.addColorStop(0,m.accent);g.addColorStop(.08,'#9c8064');g.addColorStop(.24,'#62584e');g.addColorStop(.73,'#48413e');g.addColorStop(.88,'#927455');g.addColorStop(1,'#372d2b');
 }
 const alpha=ctx.globalAlpha;ctx.globalAlpha=alpha*m.fillOpacity;ctx.fillStyle=g;ctx.fillRect(x-90,y-30,180,60);
 if(m.asset==='crystal'){
  ctx.globalAlpha=alpha*.32;ctx.fillStyle='#dbe6ff';
  for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(x+side*40,y-25);ctx.lineTo(x+side*74,y-9);ctx.lineTo(x+side*42,y+17);ctx.closePath();ctx.fill();}
 }else if(m.asset==='metal'){
  ctx.globalAlpha=alpha*.48;ctx.strokeStyle=m.accent;ctx.lineWidth=1.2;for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(x+side*53,y-16);ctx.lineTo(x+side*61,y+10);ctx.stroke();}
 }else{
  ctx.globalAlpha=alpha*.35;ctx.strokeStyle='#f4f1dc';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x-72,y-16);ctx.quadraticCurveTo(x,y-23,x+72,y-16);ctx.stroke();
 }
 ctx.restore();return true;
}
