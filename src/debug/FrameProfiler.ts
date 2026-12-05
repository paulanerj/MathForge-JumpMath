/** Bounded, opt-in, per-session frame measurements. Never drives gameplay. */
export interface FrameSample { intervalMs:number; updateMs:number; renderMs:number; steps:number; droppedSeconds:number }
export class FrameProfiler {
  private samples:FrameSample[]=[];
  private cursor=0;
  private capacity=300;
  enabled=false;
  reset():void { this.samples=[];this.cursor=0; }
  record(sample:FrameSample):void {
    if(!this.enabled || !Object.values(sample).every(Number.isFinite)) return;
    this.samples[this.cursor]=sample;
    this.cursor=(this.cursor+1)%this.capacity;
  }
  snapshot(){
    const s=this.samples;
    const percentile=(key:'intervalMs'|'updateMs'|'renderMs',q:number)=>{
      const v=s.map(x=>x[key]).sort((a,b)=>a-b);
      return v.length?v[Math.max(0,Math.ceil(q*v.length)-1)]:0;
    };
    const sum=s.reduce((a,b)=>a+b.intervalMs,0);
    return {samples:s.length,fps:sum>0?s.length*1000/sum:0,frameP95Ms:percentile('intervalMs',.95),updateP95Ms:percentile('updateMs',.95),renderP95Ms:percentile('renderMs',.95),longFrames:s.filter(x=>x.intervalMs>50).length,droppedSeconds:s.reduce((a,b)=>a+b.droppedSeconds,0)};
  }
}
