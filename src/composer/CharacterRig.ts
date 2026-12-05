import type { EntityState } from '../types';
import type { WorldConfig } from './WorldConfig';
/** A 2D articulated prototype with independently animated limbs, antenna and pupils. */
export function characterPose(z:EntityState,age:number|null,ms:number,c:WorldConfig['character']){
  const phase=z.falling||z.bouncing?'recover':z.jumping?(z.t<.15?'launch':z.t<.55?'ascend':'descend'):age!==null&&age<c.landingDurationMs?'land':'idle';
  const motion=c.motion;const u=phase==='land'?1-Math.max(0,Math.min(1,age!/c.landingDurationMs)):0;
  const arm=phase==='launch'?-1.1:phase==='ascend'?-1.5:phase==='descend'?.9:phase==='recover'?1.4:phase==='land'?u*.9:Math.sin(ms/430)*.12;
  return {phase,arm:arm*motion,knee:(phase==='ascend'?.8:phase==='descend'?-.5:u*.9)*motion,antenna:Math.sin(ms/260)*.18*motion,eye:Math.max(-3,Math.min(3,(z.targetAngle===undefined?0:Math.cos(z.targetAngle)*3)))};
}
export function drawArticulated(ctx:CanvasRenderingContext2D,z:EntityState,age:number|null,ms:number,c:WorldConfig['character']){
  const p=characterPose(z,age,ms,c);ctx.save();ctx.translate(z.x,z.y-24);ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=c.color;
  // Articulated legs have two joints; their end effectors move independently of the torso.
  for(const side of [-1,1]){ctx.save();ctx.translate(side*12,-14);ctx.rotate(side*p.knee*.55);ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(side*4,13);ctx.stroke();ctx.translate(side*4,13);ctx.rotate(-side*p.knee);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(side*7,8);ctx.lineTo(side*11,8);ctx.stroke();ctx.restore();}
  for(const side of [-1,1]){ctx.save();ctx.translate(side*25,-48);ctx.rotate(side*p.arm);ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(side*13,9);ctx.stroke();ctx.translate(side*13,9);ctx.rotate(-side*.45);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(side*8,8);ctx.stroke();ctx.fillStyle=c.color;ctx.beginPath();ctx.arc(side*8,8,4,0,Math.PI*2);ctx.fill();ctx.restore();}
  const g=ctx.createLinearGradient(0,-78,0,-10);g.addColorStop(0,c.color);g.addColorStop(1,'#22465d');ctx.fillStyle=g;ctx.strokeStyle=c.color;ctx.lineWidth=2;ctx.beginPath();ctx.roundRect(-29,-78,58,64,24);ctx.fill();ctx.stroke();
  ctx.save();ctx.translate(0,-78);ctx.rotate(p.antenna);ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(4,-14,0,-20);ctx.stroke();ctx.fillStyle=c.color;ctx.beginPath();ctx.arc(0,-20,5,0,Math.PI*2);ctx.fill();ctx.restore();
  for(const side of [-1,1]){ctx.fillStyle='#12283b';ctx.beginPath();ctx.ellipse(side*11,-59,7,8,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#effbff';ctx.beginPath();ctx.arc(side*11+p.eye,-59,2.5,0,Math.PI*2);ctx.fill();}
  ctx.fillStyle='#ffffff';ctx.font='bold 25px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(z.val),0,-32,48);ctx.restore();
}
