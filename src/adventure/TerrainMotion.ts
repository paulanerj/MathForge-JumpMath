import type {Platform,Vector2D} from '../types';

/** Terrain motion depends on stable row/lane identity, never on answer correctness or Flow. */
export const TERRAIN_MOTIONS=['stable','horizontal','vertical','circular','figure-eight'] as const;
export type TerrainMotion=typeof TERRAIN_MOTIONS[number];
export interface TerrainTrajectory {kind:TerrainMotion;amplitudeX:number;amplitudeY:number;period:number;phase:number}
export function terrainTrajectory(p:Pick<Platform,'rowIdx'|'id'>):TerrainTrajectory{
 const lane=Number(p.id.match(/_p(\d+)$/)?.[1]??0);
 const kind=p.rowIdx<=0?'stable':TERRAIN_MOTIONS[(p.rowIdx+lane)%TERRAIN_MOTIONS.length];
 return {kind,amplitudeX:kind==='stable'||kind==='vertical'?0:24,amplitudeY:kind==='stable'||kind==='horizontal'?0:kind==='circular'?24:20,period:4.8+(p.rowIdx%3)*.6,phase:lane*.4};
}
/** Fixed origin; no integration drift. Circle is an ellipse at unequal radii. */
export function terrainPosition(origin:Vector2D,trajectory:TerrainTrajectory,seconds:number):Vector2D{
 const {kind,amplitudeX:x,amplitudeY:y,period,phase}=trajectory;
 const a=seconds/period*Math.PI*2+phase;
 if(kind==='stable')return {...origin};
 return {x:origin.x+x*Math.sin(a),y:origin.y+y*(kind==='circular'?Math.cos(a):kind==='figure-eight'?Math.sin(2*a):Math.sin(a))};
}
