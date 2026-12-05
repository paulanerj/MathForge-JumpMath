import type { Platform } from '../types';
import type { PlatformShape } from '../visual/realms';
import { getPlatformVisualBounds } from './PlatformHitGeometry';

/** Adjust only projection. Keep all actionable platform bodies visible when possible,
 * then prefer a visible support/character. Do not modify platform or Plasma world coordinates. */
export function frameAction(camera:{x:number;y:number}, viewport:{width:number;height:number}, platforms:readonly Platform[], shape:PlatformShape, player:{x:number;y:number;currentRow:number}, margin=12):{x:number;y:number;fits:boolean} {
  const next=platforms.filter(p=>p.rowIdx===player.currentRow+1&&!p.shattered);
  if(!next.length) return {...camera,fits:true};
  const b=next.map(p=>getPlatformVisualBounds(p,shape));
  const axis=(center:number,size:number,lo:number,hi:number,supportLo:number,supportHi:number)=>{
    const half=Math.max(0,size/2-margin);
    const lower=hi-half,upper=lo+half;
    if(lower>upper)return {center:(lo+hi)/2,fits:false};
    const supportLower=Math.max(lower,supportHi-half),supportUpper=Math.min(upper,supportLo+half);
    const min=supportLower<=supportUpper?supportLower:lower;
    const max=supportLower<=supportUpper?supportUpper:upper;
    return {center:Math.max(min,Math.min(max,center)),fits:true};
  };
  const x=axis(camera.x,viewport.width,Math.min(...b.map(v=>v.minX)),Math.max(...b.map(v=>v.maxX)),player.x-36,player.x+36);
  const y=axis(camera.y,viewport.height,Math.min(...b.map(v=>v.minY)),Math.max(...b.map(v=>v.maxY)),player.y-110,player.y+30);
  return {x:x.center,y:y.center,fits:x.fits&&y.fits};
}
