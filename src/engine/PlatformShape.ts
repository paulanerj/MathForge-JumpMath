import type { PlatformShape } from '../visual/realms';

/** Local-space platform silhouettes, shared by drawing and picking. No game rules. */
export type ShapePart =
  | { kind: 'ellipse'; x: number; y: number; rx: number; ry: number }
  | { kind: 'rect'; x: number; y: number; width: number; height: number; radius: number }
  | { kind: 'polygon'; points: readonly { x: number; y: number }[] };

export const PLATFORM_HALF_WIDTH = 64;
const hw = PLATFORM_HALF_WIDTH;
const shapes: Record<PlatformShape, readonly ShapePart[]> = {
  bar: [{ kind: 'rect', x: -hw, y: -22, width: hw * 2, height: 40, radius: 10 }],
  disc: [{ kind: 'ellipse', x: 0, y: 0, rx: hw * 0.72, ry: 28 }],
  ring: [{ kind: 'ellipse', x: 0, y: 0, rx: hw * 0.8, ry: 30 }],
  hex: [{ kind: 'polygon', points: Array.from({length: 6}, (_, i) => {
    const a = -Math.PI / 2 + i * Math.PI / 3;
    return {x: Math.cos(a) * hw * 0.82, y: Math.sin(a) * 26};
  }) }],
  narrow: [{ kind: 'rect', x: -hw * 0.55, y: -18, width: hw * 1.1, height: 36, radius: 8 }],
  split: [
    { kind: 'rect', x: -hw, y: -16, width: hw * 0.62, height: 32, radius: 8 },
    { kind: 'rect', x: hw * 0.38, y: -16, width: hw * 0.62, height: 32, radius: 8 },
  ],
};
/** The numeral backing is visible terrain too, notably between split lobes. */
export const PLATFORM_LABEL_BACKING: ShapePart = {kind: 'rect', x: -30, y: -16, width: 60, height: 32, radius: 0};
export const PLATFORM_RING_CENTER = {rx: hw * 0.42, ry: 16};
export const PLATFORM_OUTLINE_WIDTH = 1.6;
export function platformParts(shape: PlatformShape): readonly ShapePart[] { return shapes[shape] ?? shapes.bar; }

/** Trace one primitive; caller owns fill/stroke/paint order. */
export function tracePart(ctx: CanvasRenderingContext2D, x: number, y: number, part: ShapePart): void {
  if (part.kind === 'ellipse') ctx.ellipse(x + part.x, y + part.y, part.rx, part.ry, 0, 0, Math.PI * 2);
  else if (part.kind === 'rect') ctx.roundRect(x + part.x, y + part.y, part.width, part.height, part.radius);
  else {
    part.points.forEach((p, i) => i ? ctx.lineTo(x + p.x, y + p.y) : ctx.moveTo(x + p.x, y + p.y));
    ctx.closePath();
  }
}

export function partBounds(part: ShapePart): {minX:number;maxX:number;minY:number;maxY:number} {
  if (part.kind === 'ellipse') return {minX:part.x-part.rx,maxX:part.x+part.rx,minY:part.y-part.ry,maxY:part.y+part.ry};
  if (part.kind === 'rect') return {minX:part.x,maxX:part.x+part.width,minY:part.y,maxY:part.y+part.height};
  return {minX:Math.min(...part.points.map(p=>p.x)),maxX:Math.max(...part.points.map(p=>p.x)),minY:Math.min(...part.points.map(p=>p.y)),maxY:Math.max(...part.points.map(p=>p.y))};
}

function segmentDistance(x:number,y:number,a:{x:number;y:number},b:{x:number;y:number}):number {
  const dx=b.x-a.x,dy=b.y-a.y;
  const t=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy || 1)));
  return Math.hypot(x-a.x-t*dx,y-a.y-t*dy);
}
/** Containment includes the outline and an optional accessibility margin. */
export function containsPart(part:ShapePart,x:number,y:number,margin=0):boolean {
  if(part.kind==='ellipse') return ((x-part.x)/(part.rx+margin))**2+((y-part.y)/(part.ry+margin))**2<=1+1e-10;
  if(part.kind==='rect') {
    const dx=Math.abs(x-part.x-part.width/2),dy=Math.abs(y-part.y-part.height/2);
    const hw=part.width/2,hh=part.height/2,r=part.radius;
    const ox=Math.max(0,dx-(hw-r)),oy=Math.max(0,dy-(hh-r));
    return Math.hypot(ox,oy)<=r+margin+1e-10;
  }
  let inside=true;
  for(let i=0;i<part.points.length;i++) {
    const a=part.points[i],b=part.points[(i+1)%part.points.length];
    if((b.x-a.x)*(y-a.y)-(b.y-a.y)*(x-a.x)<-1e-9) inside=false;
    if(margin>0 && segmentDistance(x,y,a,b)<=margin) return true;
  }
  return inside;
}
