/** Recorded music transport. All sources share one Web Audio clock and loop period.
 * The runtime only consumes decoded local recordings; no network or automatic AI music. */
export const STEM_ROLES=['bed','pressure','fluency','achievement'] as const;
export type StemRole=typeof STEM_ROLES[number];
export type StemMix=Record<StemRole,number>;
const bounded=(v:number)=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):0;
export function adaptiveStemMix(pressure:number,fluency:number,achievement:number,weights:{pressure:number;fluency:number;achievement:number}):StemMix{
 return {bed:.32,pressure:.28*bounded(pressure*weights.pressure),fluency:.28*bounded(fluency*weights.fluency),achievement:.23*bounded(achievement*weights.achievement)};
}
export class StemTransport {
 private buffers=new Map<StemRole,AudioBuffer>();private sources:AudioBufferSourceNode[]=[];private gains=new Map<StemRole,GainNode>();
 private master:GainNode;private disposed=false;private loading=false;private startTime:number|null=null;private startOffset=0;private resyncCount=0;private phaseError=0;
 constructor(readonly ctx:AudioContext){this.master=ctx.createGain();this.master.gain.value=.8;this.master.connect(ctx.destination);}
 get roles(){return [...this.buffers.keys()];}get running(){return this.startTime!==null;}
 get diagnostics(){return {running:this.running,resyncs:this.resyncCount,phaseErrorSeconds:this.phaseError,roles:this.roles.length};}
 get duration(){return this.buffers.values().next().value?.duration??0;}
 /** One bounded decode at a time; replacement validates before modifying the transport. */
 async load(role:StemRole,file:Pick<File,'size'|'arrayBuffer'>){
  if(this.disposed||this.loading||!STEM_ROLES.includes(role)||!Number.isFinite(file.size)||file.size<=0||file.size>20_000_000)throw Error('Unsupported or oversized stem; wait for current decode');
  this.loading=true;try{const decoded=await this.ctx.decodeAudioData(await file.arrayBuffer());if(this.disposed)throw Error('Transport closed');
   if(!Number.isFinite(decoded.duration)||decoded.duration<.25||decoded.duration>180||decoded.numberOfChannels<1||decoded.numberOfChannels>2)throw Error('Stem must be .25–180 seconds, mono or stereo');
   const others=[...this.buffers].filter(([id])=>id!==role).map(([,b])=>b);if(others.some(b=>Math.abs(b.duration-decoded.duration)>1/this.ctx.sampleRate))throw Error('Stems must have equal decoded loop duration (within one sample)');
   if([...others,decoded].reduce((s,b)=>s+b.length*b.numberOfChannels,0)>32_000_000)throw Error('Decoded sample budget exceeded');this.stop();this.buffers.set(role,decoded);
  }finally{this.loading=false;}
 }
 remove(role:StemRole){this.stop();this.buffers.delete(role);}
 async unlock(){if(this.disposed)throw Error('Transport closed');if(this.ctx.state==='suspended')await this.ctx.resume();if(this.ctx.state!=='running')throw Error('Audio is not running');}
 /** Align all stems to the exact same scheduled start and loop offset. */
 start(seconds:number){if(this.disposed||!this.duration||this.ctx.state!=='running'||!Number.isFinite(seconds)||seconds<0)return false;this.stop();const period=this.duration;const offset=((seconds%period)+period)%period;const when=this.ctx.currentTime+.04;
  try{for(const [role,buffer] of this.buffers){const source=this.ctx.createBufferSource(),gain=this.ctx.createGain();source.buffer=buffer;source.loop=true;source.loopEnd=period;gain.gain.value=0;source.connect(gain);gain.connect(this.master);this.sources.push(source);this.gains.set(role,gain);source.start(when,offset);}this.startTime=when;this.startOffset=offset;return true;}catch(err){this.stop();throw err;}
 }
 sync(seconds:number,playing:boolean,mix:StemMix){if(!playing||!this.duration||this.ctx.state!=='running'){this.stop();return;}if(!Number.isFinite(seconds)||seconds<0)return;
  if(this.startTime===null)this.start(seconds);else if(this.ctx.currentTime>=this.startTime){const expected=this.startOffset+this.ctx.currentTime-this.startTime,period=this.duration;const drift=((expected-seconds+period/2)%period+period)%period-period/2;this.phaseError=drift;if(Math.abs(drift)>.18){this.resyncCount++;this.start(seconds);}}
  for(const [role,gain] of this.gains)gain.gain.setTargetAtTime(bounded(mix[role]),this.ctx.currentTime,.07);
 }
 stop(){for(const s of this.sources){try{s.stop();}catch{}try{s.disconnect();}catch{}}for(const g of this.gains.values()){try{g.disconnect();}catch{}}this.sources=[];this.gains.clear();this.startTime=null;}
 dispose(){if(this.disposed)return;this.disposed=true;this.stop();this.buffers.clear();try{this.master.disconnect();}catch{}if(this.ctx.state!=='closed')void this.ctx.close().catch(()=>{});}
}
