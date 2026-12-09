import type {ArchitectureStyle} from './LivingArchitecture';
import type {PlasmaPresentation} from '../engine/plasmaPresentation';
const mod=(n:number,m:number)=>((n%m)+m)%m;
const polygon=(ctx:CanvasRenderingContext2D,points:number[][],color:string)=>{ctx.fillStyle=color;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();};
/** Screen-space parallax based on absolute world position. No accumulated drift.
 * Architectural silhouettes remain low contrast, behind all playable geometry. */
export function paintArchitectureEnvironment(ctx:CanvasRenderingContext2D,w:number,h:number,camX:number,camY:number,style:ArchitectureStyle,progress:number){
 const amount=style.environment;if(amount<=0)return;ctx.save();
 const sky=ctx.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#263b49');sky.addColorStop(.55,'#182d34');sky.addColorStop(1,'#101e28');ctx.globalAlpha=amount;ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
 ctx.globalAlpha=amount*.35;ctx.fillStyle='#92b9b7';ctx.beginPath();ctx.arc(w*.77-mod(camX*.035,100),h*.17,Math.min(w,h)*.12,0,Math.PI*2);ctx.fill();
 for(let layer=0;layer<3;layer++){
  const spacing=layer===0?190:layer===1?148:116,parallax=.07+layer*.09;
  const offset=mod(camX*parallax,spacing),ascent=mod(-camY*parallax,250);
  ctx.globalAlpha=amount*(.26+layer*.09);
  for(let i=-1;i<=Math.ceil(w/spacing)+1;i++){
   const x=i*spacing-offset,y=h*.62-ascent+(i%3)*30+layer*85;
   const top=y-100-((i+4+layer)%4)*42,b=spacing*(layer===0?.72:.46);
   polygon(ctx,[[x,top],[x+b,top],[x+b+16,top-12],[x+16,top-12]],'#78918e');
   polygon(ctx,[[x,top],[x+b,top],[x+b,h+30],[x,h+30]],layer===0?'#405b65':'#426366');
   polygon(ctx,[[x+b,top],[x+b+16,top-12],[x+b+16,h+30],[x+b,h+30]],'#263e48');
   if(layer===2){ctx.fillStyle='#728f89';ctx.fillRect(x+b*.24,top+25,b*.14,Math.max(0,h-top));}
  }
 }
 // Light changes with earned achievement rather than losing altitude.
 ctx.globalAlpha=amount*.16*Math.max(0,Math.min(1,progress));ctx.fillStyle='#cce4ba';ctx.fillRect(0,0,w,h*.12);ctx.restore();
}
/** A turbulent volume behind the real front; the bright reference crest
 * stays at its projected collision coordinate. Bounded vector work, no buffers. */
export function paintArchitecturePlasma(ctx:CanvasRenderingContext2D,p:PlasmaPresentation,w:number,h:number,time:number,style:ArchitectureStyle){
 const strength=style.plasma;if(strength<=0)return;const y=p.physical.screenY;
 if(!Number.isFinite(y)||y>=h+50)return;
 ctx.save();const reflection=ctx.createLinearGradient(0,Math.max(-h,y-210),0,y+30);
 reflection.addColorStop(0,'rgba(226,128,70,0)');reflection.addColorStop(.65,'rgba(226,128,70,.13)');reflection.addColorStop(1,'rgba(255,190,104,.34)');
 ctx.globalAlpha=strength;ctx.fillStyle=reflection;ctx.fillRect(0,y-210,w,240);
 if(y<h){
 const volume=ctx.createLinearGradient(0,y,0,y+200);volume.addColorStop(0,'#fff0b6');volume.addColorStop(.09,'#e6a05c');volume.addColorStop(.32,'#a84f45');volume.addColorStop(.68,'#513d50');volume.addColorStop(1,'#1e2537');
 ctx.fillStyle=volume;ctx.fillRect(0,y,w,Math.max(0,h-y));
 for(let band=0;band<4;band++){
  ctx.beginPath();const base=y+12+band*32;
  for(let x=-12;x<=w+12;x+=12){const yy=Math.max(y,base+Math.sin(x*.025+time*.0016+band*1.3)*10+Math.sin(x*.057-time*.0021)*5);x===-12?ctx.moveTo(x,yy):ctx.lineTo(x,yy);}
  ctx.strokeStyle=band%2?'#f7ba82':'#ffdca1';ctx.lineWidth=band===0?4:2;ctx.globalAlpha=strength*(.32-band*.05);ctx.stroke();
 }
 // Short bounded eddies, entirely behind the physical front.
 for(let i=0;i<10;i++){const x=mod(i*83+time*.025,w+70)-35,cy=y+30+mod(i*37+time*.018,135);if(cy>h+35)continue;ctx.globalAlpha=strength*.12;ctx.strokeStyle='#fff0b5';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x,cy,17+(i%3)*9,7+i%4,Math.sin(i+time*.0008)*.25,0,Math.PI*1.7);ctx.stroke();}
 ctx.globalAlpha=strength*.9;ctx.strokeStyle='#fff0c1';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();
 }
 ctx.restore();
}
