import type { WorldConfig, WorldMotif, SceneryId } from '../composer/WorldConfig';
import { platformParts, tracePart } from '../engine/PlatformShape';
import type { CrestStyle, MotifId, RealmSpec } from './realms';

function motif(ctx: CanvasRenderingContext2D, id: MotifId | WorldMotif, x: number, y: number, s: number, t: number): void {
  ctx.beginPath();
  if(id==='mountains'){ctx.moveTo(x-s*1.6,y+s*.8);ctx.lineTo(x-s*.7,y-s*.7);ctx.lineTo(x-s*.1,y+s*.1);ctx.lineTo(x+s*.55,y-s*1.15);ctx.lineTo(x+s*1.6,y+s*.8);ctx.closePath();ctx.fill();ctx.stroke();}
  else if(id==='crystals'){ctx.moveTo(x,y-s);ctx.lineTo(x+s*.45,y-s*.2);ctx.lineTo(x+s*.3,y+s);ctx.lineTo(x-s*.35,y+s*.55);ctx.lineTo(x-s*.48,y-s*.25);ctx.closePath();ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(x,y-s);ctx.lineTo(x+s*.08,y+s*.85);ctx.stroke();}
  else if(id==='clouds'){ctx.ellipse(x,y,s*1.6,s*.35,0,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.ellipse(x-s*.5,y-s*.15,s*.8,s*.27,0,0,Math.PI*2);ctx.fill();}
  else if (id === 'lattice') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = x + Math.cos(a) * s;
      const py = y + Math.sin(a) * s * 0.86;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  } else if (id === 'shell') {
    const rot = t * 0.00015;
    ctx.arc(x, y, s, rot, rot + Math.PI * 1.3);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, s * 0.62, rot + 1, rot + 1 + Math.PI);
    ctx.stroke();
  } else if (id === 'field') {
    ctx.moveTo(x - s, y);
    ctx.bezierCurveTo(x - s * 0.3, y - s * 0.8, x + s * 0.3, y + s * 0.8, x + s, y);
    ctx.stroke();
  } else if (id === 'grid') {
    ctx.strokeRect(x - s, y - s * 0.6, s * 2, s * 1.2);
    ctx.moveTo(x, y - s * 0.6);
    ctx.lineTo(x, y + s * 0.6);
    ctx.moveTo(x - s, y);
    ctx.lineTo(x + s, y);
    ctx.stroke();
  } else if (id === 'scan') {
    ctx.setLineDash([8, 10]);
    ctx.moveTo(0, y);
    ctx.lineTo(900, y);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (id === 'filament') {
    ctx.moveTo(x - s, y);
    for (let i = 1; i <= 6; i++) {
      const px = x - s + (i / 6) * s * 2;
      const py = y + Math.sin(i + t * 0.002) * s * 0.35;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  } else if (id === 'fringe') {
    ctx.moveTo(x - s, y);
    for (let i = 0; i <= 8; i++) {
      const px = x - s + (i / 8) * s * 2;
      const py = y + Math.sin(i * 0.9 + t * 0.001) * 8;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  } else {
    ctx.arc(x, y, s * 0.7, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** Planes 0–2. Screen space. Never the play plane. */
export function drawWorldPlanes(
  ctx: CanvasRenderingContext2D,
  realm: RealmSpec,
  ax: number,
  ay: number,
  t: number,
  w: number,
  h: number,
  layers?: WorldConfig['layers'],
  scenery?: WorldConfig['scenery'],
): void {
  ctx.save();
  ctx.lineWidth = 1;
  if(scenery){
    const wrap=(value:number,range:number)=>((value%range)+range)%range;
    for(const id of ['far','mid','near'] as SceneryId[]){const layer=layers?.[id],spec=scenery[id];if(layer?.enabled===false)continue;ctx.globalAlpha=layer?.opacity??.2;ctx.strokeStyle=spec.color;ctx.fillStyle=spec.color;
      for(let i=0;i<spec.density;i++){const x=wrap(i*173+ax*(layer?.parallax??.05)+t*.012*spec.drift,w+180)-90;const y=wrap(i*233+ay*(layer?.parallax??.05),h+180)-90;const size=(id==='far'?65:id==='mid'?28:4)*spec.size;const asset=spec.asset==='original'?realm.far[i%2]:spec.asset;motif(ctx,asset,x,y,size,t);}
    }ctx.restore();return;
  }
  ctx.strokeStyle = realm.structure;
  ctx.globalAlpha = layers?.far.opacity ?? 0.16;
  for (let i = 0; i < (layers?.far.enabled===false?0:3); i++) {
    const x = ((i * 240 + ax * (layers?.far.parallax ?? 0.02)) % (w + 180)) - 20;
    const y = ((i * 200 + ay * (layers?.far.parallax ?? 0.02)) % (h + 160)) - 10;
    motif(ctx, realm.far[i % 2], x, y, 70 + i * 16, t);
  }
  ctx.globalAlpha = layers?.mid.opacity ?? 0.22;
  for (let i = 0; i < (layers?.mid.enabled===false?0:6); i++) {
    const x = ((i * 130 + ax * (layers?.mid.parallax ?? 0.08)) % (w + 40));
    const y = ((i * 110 + ay * (layers?.mid.parallax ?? 0.08)) % (h + 30));
    if (x > w * 0.3 && x < w * 0.7 && y > h * 0.25 && y < h * 0.75) continue;
    motif(ctx, realm.far[0], x, y, 28, t);
  }
  ctx.globalAlpha = layers?.near.opacity ?? 0.4;
  ctx.fillStyle = realm.accent;
  for (let i = 0; i < (layers?.near.enabled===false?0:14); i++) {
    const x = ((i * 97 + ax * (layers?.near.parallax ?? 0.25)) % w);
    const y = ((i * 71 + ay * (layers?.near.parallax ?? 0.25) + t * 0.012) % h);
    ctx.beginPath();
    ctx.arc(x, y, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** One signature per realm. Only the quantum fringe answers the front. */
export function drawSignature(
  ctx: CanvasRenderingContext2D,
  realm: RealmSpec,
  t: number,
  w: number,
  h: number,
  waveWarning: boolean,
): void {
  ctx.save();
  ctx.strokeStyle = realm.structure;
  ctx.fillStyle = realm.accent;
  ctx.lineWidth = 1;
  if (realm.id === 'lattice') {
    const breathe = 0.7 + Math.sin(t * 0.0015) * 0.3;
    ctx.globalAlpha = 0.2 * breathe;
    ctx.beginPath();
    ctx.arc(w * 0.12, h * 0.18, 5 * breathe, 0, Math.PI * 2);
    ctx.arc(w * 0.88, h * 0.82, 4 * breathe, 0, Math.PI * 2);
    ctx.fill();
  } else if (realm.id === 'orbital') {
    ctx.globalAlpha = 0.28;
    const rot = t * 0.0002;
    ctx.beginPath();
    ctx.arc(w * 0.86, h * 0.14, 34, rot, rot + Math.PI * 1.4);
    ctx.stroke();
  } else if (realm.id === 'field') {
    ctx.globalAlpha = 0.14;
    for (const y of [h * 0.08, h * 0.92]) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * 0.3, y - 10, w * 0.7, y + 10, w, y);
      ctx.stroke();
    }
  } else if (realm.id === 'signal') {
    ctx.globalAlpha = 0.32;
    ctx.setLineDash([6, 8]);
    const y = (t * 0.03) % (h * 0.12);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (realm.id === 'plasma') {
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.moveTo(w * 0.08, h * 0.94);
    ctx.lineTo(w * 0.18, h * 0.74);
    ctx.moveTo(w * 0.92, h * 0.94);
    ctx.lineTo(w * 0.8, h * 0.74);
    ctx.stroke();
  } else if (waveWarning) {
    ctx.globalAlpha = 0.4;
    ctx.beginPath();
    for (let i = 0; i <= 18; i++) {
      const x = (i / 18) * w;
      const y = h * 0.08 + Math.sin(i * 0.7 + t * 0.004) * 6;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

export function crestOffset(x: number, t2: number, crest: CrestStyle): number {
  const roll = Math.sin(x * 0.021 + t2 * 2.2) * 9 + Math.sin(x * 0.047 - t2 * 3.1) * 5;
  if (crest === 'smooth') return Math.sin(x * 0.012 + t2) * 4;
  if (crest === 'filament') return Math.sin(x * 0.07 + t2 * 3) * 14;
  if (crest === 'scan') return (Math.floor(x / 26) % 2 === 0 ? 7 : -3);
  if (crest === 'fringed') return roll * 0.4 + Math.sin(x * 0.15 + t2) * 4;
  if (crest === 'doubled') return roll * 0.55;
  return roll;
}

export function tracePlatform(ctx: CanvasRenderingContext2D, x: number, y: number, shape: RealmSpec['platform']): void {
  ctx.beginPath();
  for (const part of platformParts(shape)) tracePart(ctx,x,y,part);
}

// Custom authoring slots are background-only; no configuration can obscure actionable answers.
import {orderedLayers} from '../composer/LayerAssets';
const rasterCache=new WeakMap<CanvasRenderingContext2D,{world:WorldConfig;images:Map<string,HTMLImageElement>}>();
const layerPlans=new WeakMap<WorldConfig,{layers:ReturnType<typeof orderedLayers>;used:Set<string>}>();
export function releaseWorldRasterCache(ctx:CanvasRenderingContext2D){rasterCache.delete(ctx);}
export function drawExtraLayers(ctx:CanvasRenderingContext2D,world:WorldConfig,ax:number,ay:number,t:number,w:number,h:number){
 let plan=layerPlans.get(world);if(!plan){const layers=orderedLayers(world.extraLayers);plan={layers,used:new Set(layers.filter(l=>l.asset==='png'&&l.png).map(l=>l.png))};layerPlans.set(world,plan);}
 const {layers,used}=plan;if(!layers.length)return;
 let entry=rasterCache.get(ctx);if(!entry||entry.world!==world){const images=entry?.images??new Map<string,HTMLImageElement>();for(const id of images.keys())if(!used.has(id))images.delete(id);entry={world,images};rasterCache.set(ctx,entry);}const cache=entry.images;
 const wrap=(v:number,r:number)=>((v%r)+r)%r;
 for(const layer of layers){if(layer.opacity<=0)continue;ctx.save();ctx.globalAlpha=layer.opacity;ctx.fillStyle=layer.color;ctx.strokeStyle=layer.color;ctx.lineWidth=1.1;
  for(let i=0;i<layer.density;i++){const x=wrap(i*193+ax*layer.parallax+t*.012*layer.drift,w+240)-120,y=wrap(i*239+ay*layer.parallax,h+240)-120,s=48*layer.scale;if(x+s*2<0||x-s*2>w||y+s*2<0||y-s*2>h)continue;
   if(layer.asset==='png'){if(!layer.png||typeof Image==='undefined')continue;let img=cache.get(layer.png);if(!img){img=new Image();img.src=layer.png;cache.set(layer.png,img);}if(img.complete&&img.naturalWidth>0&&img.naturalHeight>0){const ratio=img.naturalWidth/img.naturalHeight;ctx.drawImage(img,x-s,y-s/ratio,s*2,s*2/ratio);}continue;}
   ctx.beginPath();
   if(layer.asset==='arch'){ctx.moveTo(x-s,y+s);ctx.lineTo(x-s,y);ctx.quadraticCurveTo(x,y-s*1.8,x+s,y);ctx.lineTo(x+s,y+s);ctx.stroke();ctx.beginPath();ctx.moveTo(x-s*1.2,y+s);ctx.lineTo(x+s*1.2,y+s);ctx.stroke();}
   else if(layer.asset==='grove'){ctx.moveTo(x,y+s);ctx.quadraticCurveTo(x+s*.2,y,x-s*.15,y-s);for(const side of [-1,1]){ctx.moveTo(x,y+s*.2);ctx.quadraticCurveTo(x+side*s*.9,y-s*.9,x+side*s*.7,y-s*1.2);ctx.moveTo(x,y-s*.2);ctx.quadraticCurveTo(x+side*s*.5,y-s*.4,x+side*s*.9,y-s*.7);}ctx.stroke();}
   else if(layer.asset==='observatory'){ctx.arc(x,y,s*.75,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.ellipse(x,y,s*1.1,s*.34,t*.00012,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.moveTo(x,y+s*.75);ctx.lineTo(x,y+s*1.1);ctx.lineTo(x-s*.8,y+s*1.1);ctx.stroke();}
   else if(layer.asset==='ribbons'){ctx.moveTo(x-s*1.5,y);ctx.bezierCurveTo(x-s*.6,y-s*.5,x+s*.6,y+s*.5,x+s*1.5,y);ctx.stroke();}
   else motif(ctx,layer.asset,x,y,s,t);
  }ctx.restore();
 }
}
