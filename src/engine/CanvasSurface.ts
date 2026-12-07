/** Logical geometry stays 500×800; physical pixels follow the actual contained CSS rectangle.
 * Registered browser canvases observe size changes instead of forcing a DOM layout read
 * on every draw. Non-browser mocks and older browsers retain the direct fallback. */
interface CanvasRegistration {width:number;height:number;maxScale?:number;rect?:{width:number;height:number};observer?:ResizeObserver}
const registered=new WeakMap<HTMLCanvasElement,CanvasRegistration>();
export function unregisterCanvas(canvas:HTMLCanvasElement){registered.get(canvas)?.observer?.disconnect();registered.delete(canvas);}
export function registerCanvas(canvas:HTMLCanvasElement,width=500,height=800,maxScale=2){
 unregisterCanvas(canvas);const entry:CanvasRegistration={width,height,maxScale};registered.set(canvas,entry);
 if(typeof ResizeObserver==='function'&&typeof Element!=='undefined'&&canvas instanceof Element){
  // Border-box preserves the same displayed rectangle used by the original mapping.
  const measure=()=>{const r=canvas.getBoundingClientRect();entry.rect={width:r.width,height:r.height};};
  measure();try{const observer=new ResizeObserver(()=>{if(registered.get(canvas)===entry)measure();});observer.observe(canvas);entry.observer=observer;}catch{entry.rect=undefined;}
 }
}
export function logicalSize(canvas:HTMLCanvasElement){const value=registered.get(canvas);return value?{width:value.width,height:value.height}:{width:canvas.width,height:canvas.height};}
export function backingSize(width:number,height:number,cssWidth:number,cssHeight:number,dpr:number,maxScale=2){
 const ratio=Math.min(cssWidth/width,cssHeight/height)*Math.min(2,Math.max(1,Number.isFinite(dpr)?dpr:1));
 const unit=Math.max(.25,Math.min(maxScale,Number.isFinite(ratio)&&ratio>0?ratio:1));
 const w=Math.max(5,Math.round(width*unit/5)*5);return {width:w,height:Math.round(w*height/width)};
}
export function prepareCanvas(canvas:HTMLCanvasElement,ctx:CanvasRenderingContext2D){
 const logical=logicalSize(canvas),entry=registered.get(canvas);if(!entry)return logical;
 const r=entry.rect??canvas.getBoundingClientRect();if(r.width>0&&r.height>0){const b=backingSize(logical.width,logical.height,r.width,r.height,typeof window==='undefined'?1:window.devicePixelRatio||1,entry.maxScale??2);if(canvas.width!==b.width)canvas.width=b.width;if(canvas.height!==b.height)canvas.height=b.height;}
 ctx.setTransform(canvas.width/logical.width,0,0,canvas.height/logical.height,0,0);return logical;
}
