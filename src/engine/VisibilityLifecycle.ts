/** Listener ownership is independent of simulation and audio. A host may
 * stop and restart; it must not accumulate listeners or keep a dead host live. */
export class VisibilityLifecycle {
 private owner:Document|null=null;
 constructor(private readonly callback:()=>void){}
 get hidden(){return typeof document!=='undefined'&&document.visibilityState==='hidden';}
 attach(){
  const next=typeof document==='undefined'?null:document;
  if(next===this.owner)return;
  this.detach();this.owner=next;
  this.owner?.addEventListener?.('visibilitychange',this.callback);
 }
 detach(){
  this.owner?.removeEventListener?.('visibilitychange',this.callback);
  this.owner=null;
 }
}
