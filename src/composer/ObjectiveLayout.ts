/** Choose a small objective caption above or between actionable objects. Only the
 * presentation moves: no camera, input or math authority is changed. */
export type OcclusionBounds={minX:number;maxX:number;minY:number;maxY:number};
export function objectiveY(width:number,height:number,textWidth:number,textHeight:number,preferred:number,occupied:OcclusionBounds[]){
 const left=(width-textWidth)/2-8,right=(width+textWidth)/2+8,half=textHeight/2+5;
 const safe=(y:number)=>y-half>=25&&y+half<=height-12&&!occupied.some(b=>b.minX<right&&b.maxX>left&&b.minY<y+half&&b.maxY>y-half);
 const target=Math.max(42,Math.min(height*.38,preferred));
 const candidates=[target,45,...Array.from({length:Math.max(0,Math.floor((height*.75-45)/8))},(_,i)=>45+i*8)];
 return candidates.find(safe)??45;
}
