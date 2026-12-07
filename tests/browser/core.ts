import {loadAuthoredScene} from '../../src/composer/SceneCatalog';
import {StemTransport,adaptiveStemMix} from '../../src/audio/StemTransport';
import {sanctuaryScene} from '../../src/composer/SanctuaryScene';
import {ComparisonSession,gameplaySnapshot} from '../../src/composer/ComparisonSession';
import {makePreset,changeField} from '../../src/composer/WorldConfig';
import {LEVEL_DATABASE} from '../../src/engine/LevelDatabase';
import {registerCanvas} from '../../src/engine/CanvasSurface';
import {bindCanvasInput} from '../../src/engine/CanvasInput';
import {telemetry} from '../../src/debug/DevelopmentTelemetry';
telemetry.setEnabled(false);
const stage=document.querySelector('.stage')!;const countParam=new URLSearchParams(location.search).get('count');const count=countParam==='4'?4:countParam==='1'?1:2;
const canvases=Array.from({length:count},()=>{const c=document.createElement('canvas');c.width=500;c.height=800;stage.append(c);registerCanvas(c,500,800,count===4?.85:2);return c;});
const s=new ComparisonSession(LEVEL_DATABASE[0],'real-browser',canvases,[undefined,makePreset('lattice'),makePreset('crystal'),makePreset('storm')].slice(0,count));
canvases.forEach((c,i)=>s.addCleanup(bindCanvasInput(c,(x,y)=>s.pointer(i,x,y))));s.start(()=>{});
const btn=(id:string,fn:()=>void)=>document.querySelector('#'+id)!.addEventListener('click',fn);
btn('start',()=>s.setPlaying(true));btn('pause',()=>s.setPlaying(false));btn('correct',()=>{s.trigger(true);s.draw()});btn('wrong',()=>{s.trigger(false);s.draw()});
(window as any).qa={
 authoredScene:async(id:'tidal'|'canopy'|'observatory'|'sanctuary',i=0)=>{s.engines[i].renderer.setScenePackage(await loadAuthoredScene(id));s.engines[i].renderer.setWorld(makePreset('lattice'));s.engines[i].draw();},
 skinAll:()=>{s.engines.forEach(e=>e.renderer.setWorld(makePreset('lattice')));s.draw();},
 audioCheck:async()=>{
  // Test tones, not commissioned music. A real AudioContext and decoded WAVs.
  const AC=window.AudioContext;const ctx=new AC(),t=new StemTransport(ctx);const rate=ctx.sampleRate,frames=rate;
  const wave=new ArrayBuffer(44+frames*2),v=new DataView(wave);const str=(at:number,x:string)=>{for(let i=0;i<x.length;i++)v.setUint8(at+i,x.charCodeAt(i));};str(0,'RIFF');v.setUint32(4,36+frames*2,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,frames*2,true);for(let i=0;i<frames;i++)v.setInt16(44+i*2,Math.round(1000*Math.sin(i/rate*Math.PI*2*220)),true);
  try{const f=new File([wave],'qualification-tone.wav',{type:'audio/wav'});await t.load('bed',f);await t.load('pressure',f);await t.unlock();const start=ctx.currentTime;const mix=adaptiveStemMix(.5,.5,.2,{pressure:1,fluency:1,achievement:1});t.sync(0,true,mix);await new Promise(r=>setTimeout(r,220));t.sync(ctx.currentTime-start,true,mix);const running=t.diagnostics; t.sync(0,false,mix);const stopped=!t.running;t.dispose();await new Promise(r=>setTimeout(r,40));return {duration:1,context:ctx.state,running,stopped};}finally{t.dispose();}
 },sanctuary:(i=1)=>{s.engines[i].renderer.setScenePackage(sanctuaryScene());s.engines[i].draw();},step:(n:number)=>{for(let i=0;i<n;i++)s.step();s.draw();},snap:()=>s.engines.map(gameplaySnapshot),setGlow:(v:number)=>s.setWorld(1,changeField(makePreset('lattice'),'reaction.glow',v)),setWorld:(id:'lattice'|'crystal'|'storm')=>s.setWorld(1,makePreset(id)),replay:()=>s.exportReplay(),stats:()=>s.engines.map(e=>e.profiler.snapshot()),divergence:()=>s.divergence,projection:()=>s.engines[0].renderer.lastWorldProjection,correctPoint:(i=0)=>{const e=s.engines[i],v=e.renderer.lastWorldProjection!,p=e.platformManager.platforms.find(p=>p.rowIdx===e.state.zyx.currentRow+1&&p.isCorrect)!;const r=canvases[i].getBoundingClientRect(),scale=Math.min(r.width/500,r.height/800);return {x:r.left+(r.width-500*scale)/2+(p.x+250-v.x+v.shakeX)*scale,y:r.top+(r.height-800*scale)/2+(p.y+400-v.y+v.shakeY)*scale};},benchmark:(n:number)=>{const start=performance.now();for(let i=0;i<n;i++){s.step();s.draw();}return {ms:performance.now()-start,ticks:n,engines:count,divergence:s.divergence};},dispose:()=>s.dispose()};
