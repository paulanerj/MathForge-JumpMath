import {paintPlatformMaterial} from '../visual/MaterialArt';
import type {RealmSpec} from '../visual/realms';
import type {WorldConfig} from '../composer/WorldConfig';
import {tracePlatform} from '../visual/worldDraw';
import {PLATFORM_HALF_WIDTH,PLATFORM_LABEL_BACKING,PLATFORM_OUTLINE_WIDTH,PLATFORM_RING_CENTER} from './PlatformShape';

/** Existing platform paint pass; geometry and command order are preserved. */
export function drawPlatform(ctx: CanvasRenderingContext2D, p: any, t: number, isMorticianMode: boolean, targetPlatform: any, world: RealmSpec, skin?:WorldConfig, labelAlpha=1, activation=0) {
  if (p.shattered && p.shards) {
    p.shards.forEach((sh: any) => {
      ctx.save();
      ctx.translate(sh.x, sh.y);
      ctx.rotate(sh.rot);
      ctx.fillStyle = '#450a0a';
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sh.pts[0].x, sh.pts[0].y);
      sh.pts.forEach((pt: any) => ctx.lineTo(pt.x, pt.y));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
    return;
  }

  const hw = PLATFORM_HALF_WIDTH;
  const pulse = Math.sin(t * 0.0008 + (p.rowIdx || 0)) * 0.5 + 0.5;
  const isImpact = p.impactTimer !== undefined && p.impactTimer > 0;
  const structure = world.structure;
  const surfaceColor = isImpact ? '#fff' : 'rgba(6, 10, 18, 0.72)';
  const borderColor = isImpact ? '#fff' : structure;

  ctx.fillStyle = isImpact ? 'rgba(255,255,255,0.35)' : skin ? `${structure}${Math.round(skin.material.fillOpacity*255).toString(16).padStart(2,'0')}` : `${structure}22`;
  if(!skin||isImpact||!paintPlatformMaterial(ctx,p.x,p.y,world.platform,skin.material)){tracePlatform(ctx,p.x,p.y,world.platform);ctx.fill();}
  if(skin&&skin.material.labelStyle!=='legacy'&&world.platform==='split'){ctx.fillStyle='#365262';ctx.beginPath();ctx.roundRect(p.x-30,p.y-16,60,32,4);ctx.fill();}
  if (world.platform === 'ring') {
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, PLATFORM_RING_CENTER.rx, PLATFORM_RING_CENTER.ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = surfaceColor;
    ctx.fill();
  }

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = PLATFORM_OUTLINE_WIDTH;
  ctx.globalAlpha = isImpact ? 1 : 0.45 + pulse * 0.4;
  tracePlatform(ctx, p.x, p.y, world.platform);
  ctx.stroke();
  ctx.globalAlpha = 1;

  if(skin && activation>0){ctx.save();ctx.globalAlpha=activation;ctx.strokeStyle=skin.reaction.energyColor;ctx.shadowColor=skin.reaction.energyColor;ctx.shadowBlur=skin.reaction.glow;ctx.lineWidth=3;tracePlatform(ctx,p.x,p.y,world.platform);ctx.stroke();ctx.restore();}
  if(labelAlpha<=0)return;
  ctx.save();ctx.globalAlpha=labelAlpha;
  const labelStyle=skin?.material.labelStyle??'legacy';
  if(labelStyle==='legacy'){ctx.fillStyle='rgba(0,0,0,0.55)';const backing=PLATFORM_LABEL_BACKING;if(backing.kind==='rect')ctx.fillRect(p.x+backing.x,p.y+backing.y,backing.width,backing.height);}
  ctx.fillStyle = isImpact ? '#000' : skin?.material.labelColor ?? '#f4f7ff';
  ctx.font = labelStyle==='legacy'?`bold ${skin?.material.labelSize ?? 33}px 'Orbitron',sans-serif`:`700 ${skin?.material.labelSize??30}px system-ui,sans-serif`;
  if(p.displayText!==undefined)ctx.font='700 24px system-ui,sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if(labelStyle==='engraved'&&!isImpact){ctx.strokeStyle='#102532';ctx.lineWidth=skin?.material.labelOutline??2;ctx.lineJoin='round';if(ctx.lineWidth>0)ctx.strokeText((p.displayText??p.val.toString()),p.x,p.y,hw*1.4);}
  ctx.fillText((p.displayText??p.val.toString()), p.x, p.y, hw * 1.4);
  ctx.textBaseline = 'alphabetic';
  ctx.restore();
}

