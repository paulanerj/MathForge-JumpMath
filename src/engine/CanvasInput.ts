/** Shared physical input binding for actual game and Level Studio. A single
 * completed primary pointer gesture dispatches one selection; HUD is outside canvas. */
export function bindCanvasInput(canvas:HTMLCanvasElement, onInput:(x:number,y:number)=>void):()=>void {
  let pointer:number|null=null;
  const down=(event:PointerEvent)=>{
    if(!event.isPrimary || event.button!==0 || pointer!==null)return;
    pointer=event.pointerId;
    try{canvas.setPointerCapture(event.pointerId);}catch{/* browser may have ended gesture */}
  };
  const up=(event:PointerEvent)=>{
    if(event.pointerId!==pointer)return;
    pointer=null;
    onInput(event.clientX,event.clientY);
  };
  const cancel=(event:PointerEvent)=>{if(pointer===event.pointerId)pointer=null;};
  canvas.addEventListener('pointerdown',down);
  canvas.addEventListener('pointerup',up);
  canvas.addEventListener('pointercancel',cancel);
  canvas.addEventListener('lostpointercapture',cancel);
  return ()=>{
    if(pointer!==null)try{canvas.releasePointerCapture(pointer);}catch{/* already released */}
    pointer=null;
    canvas.removeEventListener('pointerdown',down);
    canvas.removeEventListener('pointerup',up);
    canvas.removeEventListener('pointercancel',cancel);
    canvas.removeEventListener('lostpointercapture',cancel);
  };
}
