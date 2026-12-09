import {useEffect,useRef,useState} from 'react';
import {TransportFrameDriver} from './TransportFrameDriver';
import {registerCanvas,prepareCanvas,unregisterCanvas} from '../engine/CanvasSurface';
import {TransportSession,preparePressureRide} from './TransportSession';
import {TransportCamera,renderTransport,pickTransport,type TransportProjection} from './TransportArt';
import {TRANSPORT_VIEWPORT,type TransportId,type TransportProfile} from './TransportLevel';
import type {ArchitecturePalette} from '../visual/LivingArchitecture';
import './transport.css';

const initial=():TransportId=>new URLSearchParams(location.search).get('level')==='tower'?'tower':'ravine';
/** Publish a single coherent presentation frame; never mix a React snapshot
 * with newer mutable session fields during concurrent rendering. */
function captureView(s:TransportSession){
 return {...s.viewSnapshot(),active:s.desired().filter(id=>s.canJump(id)),objective:s.objective,instruction:s.instruction(),carrier:s.carrier,decisionRemaining:s.decisionRemaining,feedback:s.feedback};
}
export default function TransportView(){
 const canvas=useRef<HTMLCanvasElement>(null),session=useRef<TransportSession|null>(null),projection=useRef<TransportProjection|null>(null);
 const [level,setLevel]=useState<TransportId>(initial),[generation,setGeneration]=useState(0),[seed,setSeed]=useState(0),[paused,setPaused]=useState(false),[diagnostics,setDiagnostics]=useState(false),[palette,setPalette]=useState<ArchitecturePalette>('jade'),[snapshot,setSnapshot]=useState<ReturnType<typeof captureView>|null>(null),[error,setError]=useState('');
 const [profile,setProfile]=useState<TransportProfile>(new URLSearchParams(location.search).get('profile')==='pressure'?'pressure':'safe'),[direct,setDirect]=useState(new URLSearchParams(location.search).get('start')==='ride');
 const driverRef=useRef<TransportFrameDriver|null>(null),pauseRef=useRef(false),paletteRef=useRef<ArchitecturePalette>('jade'),dirty=useRef(true);
 function restart(){pauseRef.current=false;setPaused(false);setGeneration(n=>n+1);}
 function select(id:TransportId){setLevel(id);restart();}
 function pause(){driverRef.current?.suspend();pauseRef.current=!pauseRef.current;setPaused(pauseRef.current);dirty.current=true;}
 useEffect(()=>{paletteRef.current=palette;dirty.current=true;},[palette]);
 useEffect(()=>{
  const c=canvas.current;if(!c)return;const ctx=c.getContext('2d');if(!ctx){setError('Canvas unavailable');return;}
  let s:TransportSession;setError('');setSnapshot(null);projection.current=null;
  try{s=new TransportSession(level,'transport-review-'+seed,profile);if(direct&&profile==='pressure')preparePressureRide(s);}catch(err){setError(String(err));return;}
  session.current=s;registerCanvas(c,TRANSPORT_VIEWPORT.width,TRANSPORT_VIEWPORT.height,TRANSPORT_VIEWPORT.maxScale);
  const camera=new TransportCamera(),driver=new TransportFrameDriver();driverRef.current=driver;camera.update(s,0);let raf=0,refresh=0;
  let controlKey='';
  const controls=()=>s.stage+'|'+s.desired().filter(id=>s.canJump(id)).join(',');
  const publish=()=>{controlKey=controls();setSnapshot(captureView(s));};
  function draw(){prepareCanvas(c!,ctx!);renderTransport(ctx!,s,camera,paletteRef.current);projection.current=camera.projection();dirty.current=false;}
  draw();publish();
  const loop=(now:number)=>{
   const active=!pauseRef.current&&!document.hidden&&s.stage!=='complete'&&s.stage!=='lost';
   const steps=driver.frame(now,active,step=>{s.tick(step);camera.update(s,step);});
   if(active||dirty.current||steps>0)draw();
   if(steps>0&&(controls()!==controlKey||now-refresh>=100||s.stage==='complete'||s.stage==='lost')){publish();refresh=now;}
   raf=requestAnimationFrame(loop);
  };
  const resize=()=>{dirty.current=true;};
  const visibility=()=>{driver.suspend();dirty.current=true;};
  window.addEventListener('resize',resize);document.addEventListener('visibilitychange',visibility);
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;observer?.observe(c);
  raf=requestAnimationFrame(loop);
  return()=>{cancelAnimationFrame(raf);window.removeEventListener('resize',resize);document.removeEventListener('visibilitychange',visibility);observer?.disconnect();driver.suspend();driverRef.current=null;unregisterCanvas(c);session.current=null;projection.current=null;};
 },[level,generation,seed,profile,direct]);
 function jump(id:string){const s=session.current;if(!s||pauseRef.current||document.hidden)return;if(s.jump(id))setSnapshot(captureView(s));}
 const active=snapshot?.active??[],carrier=snapshot?.carrier;
 const objective=snapshot?.objective;
 return <main className="transport-review">
  <header className="tr-header">
   <div className="tr-top"><strong>ZYRX</strong><select aria-label="Architectural level" value={level} onChange={e=>select(e.target.value as TransportId)}><option value="ravine">The Ravine</option><option value="tower">The Tower</option></select><button onClick={()=>setDiagnostics(v=>!v)} aria-label="Toggle diagnostics">⋯</button></div>
   <div className="tr-toolbar"><select aria-label="Transportation profile" value={profile} onChange={e=>{setProfile(e.target.value as TransportProfile);restart();}}><option value="safe">Safe transport</option><option value="pressure">Decision pressure</option></select>{profile==='pressure'&&<button onClick={()=>{setDirect(v=>!v);restart();}}>{direct?'Full level':'Direct ride test'}</button>}</div>
   <div className="tr-objective">{objective|| (snapshot?.stage==='complete'?'World restored':snapshot?.stage==='ride'?'Travel to the arrival dock':'Architectural traversal')}<span>{snapshot?.score??0}/2</span></div>
   <div className="tr-instruction">{snapshot?.instruction??'Preparing level'}{carrier&&(snapshot?.stage==='board'||snapshot?.stage==='ride')&&<span> · {carrier.dock?(profile==='pressure'&&snapshot.stage==='ride'&&carrier.dock==='exit'?snapshot.decisionRemaining.toFixed(1)+'s to choose':Math.max(0,carrier.remaining).toFixed(1)+'s at dock'):Math.ceil(snapshot.stage==='board'?carrier.untilEntry:carrier.untilExit)+'s to dock'}</span>}</div>
   {diagnostics&&snapshot&&<div className="tr-diagnostics">Support {snapshot.support} · {snapshot.stage} · Operand {snapshot.value} · Time {snapshot.time.toFixed(1)}s · Falls {snapshot.falls} · Seed {seed}</div>}
  </header>
  <section className="tr-stage"><canvas ref={canvas} width={TRANSPORT_VIEWPORT.width} height={TRANSPORT_VIEWPORT.height} aria-label="Interactive architectural world" onPointerDown={e=>{if(!e.isPrimary||e.button!==0)return;const s=session.current,p=projection.current;if(s&&p&&!pauseRef.current){const id=pickTransport(e.currentTarget,s,p,e.clientX,e.clientY);if(id)jump(id);}}}/>
   {error&&<div className="tr-overlay" role="alert">{error}</div>}
   {paused&&<div className="tr-overlay">Paused</div>}
   {snapshot?.stage==='lost'&&<div className="tr-overlay"><strong>No support reached</strong><button onClick={restart}>Replay</button></div>}
   {snapshot?.stage==='complete'&&<div className="tr-overlay tr-complete"><strong>World restored</strong><span>2 mathematical challenges · 1 complete crossing</span><button onClick={()=>select(level==='ravine'?'tower':'ravine')}>Explore {level==='ravine'?'The Tower':'The Ravine'}</button><button onClick={restart}>Replay</button></div>}
   {snapshot?.feedback&&snapshot?.stage!=='complete'&&<div className="tr-feedback" role="status">{snapshot.feedback}</div>}
  </section>
  <footer>
   <div className="tr-actions" aria-label="Accessible platform controls">{active.map(id=><button key={id} disabled={paused} onClick={()=>jump(id)}>{snapshot?.labels[id]||({entry:'Departure dock',carrier:level==='tower'?'Board lift':'Board ferry',exit:'Disembark',summit:'Exit'} as Record<string,string>)[id]}</button>)}{!active.length&&snapshot?.stage!=='complete'&&snapshot?.stage!=='lost'&&<span>{snapshot?.stage==='falling'?'Falling…':snapshot?.flight?'In flight…':'Waiting for docking window'}</span>}</div>
   <div className="tr-toolbar"><button onClick={pause}>{paused?'Resume':'Pause'}</button><button onClick={restart}>Replay</button><button onClick={()=>{setSeed(v=>v+1);restart();}}>New math</button><select aria-label="Material palette" value={palette} onChange={e=>setPalette(e.target.value as ArchitecturePalette)}><option value="jade">Jade</option><option value="porcelain">Porcelain</option><option value="obsidian">Obsidian</option></select></div>
   <div className="tr-note">{profile==='pressure'?'Forced departure review':'Safe transport review'} · pursuit disabled · no campaign saves</div>
  </footer>
 </main>;
}
