/** Logical geometry stays 500×800; physical pixels follow the actual contained CSS rectangle.
 * Registration is explicit so existing non-browser and variable-size test canvases are unaffected. */
const registered=new WeakMap<HTMLCanvasElement,{width:number;height:number;maxScale?:number}>();
export function registerCanvas(canvas:HTMLCanvasElement,width=500,height=800,maxScale=2){registered.set(canvas,{width,height,maxScale});}
export function logicalSize(canvas:HTMLCanvasElement){const value=registered.get(canvas);return value?{width:value.width,height:value.height}:{width:canvas.width,height:canvas.height};}
export function backingSize(width:number,height:number,cssWidth:number,cssHeight:number,dpr:number,maxScale=2){
 const ratio=Math.min(cssWidth/width,cssHeight/height)*Math.min(2,Math.max(1,Number.isFinite(dpr)?dpr:1));
 // Uniform integral ratio of the 5:8 view prevents letterboxing drift and supports fractional CSS sizes.
 const unit=Math.max(.25,Math.min(maxScale,Number.isFinite(ratio)&&ratio>0?ratio:1));
 const w=Math.max(5,Math.round(width*unit/5)*5);return {width:w,height:Math.round(w*height/width)};
}
export function prepareCanvas(canvas:HTMLCanvasElement,ctx:CanvasRenderingContext2D){
 const logical=logicalSize(canvas);if(!registered.has(canvas))return logical;
 const r=canvas.getBoundingClientRect();if(r.width>0&&r.height>0){const b=backingSize(logical.width,logical.height,r.width,r.height,typeof window==='undefined'?1:window.devicePixelRatio||1,registered.get(canvas)?.maxScale??2);if(canvas.width!==b.width)canvas.width=b.width;if(canvas.height!==b.height)canvas.height=b.height;}
 ctx.setTransform(canvas.width/logical.width,0,0,canvas.height/logical.height,0,0);return logical;
}
