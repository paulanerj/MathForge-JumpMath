import {useEffect,useRef,useState} from 'react';
import {FixedStepClock} from '../engine/FixedStepClock';
import {registerCanvas,prepareCanvas,unregisterCanvas} from '../engine/CanvasSurface';
import {TransportSession,preparePressureRide} from './TransportSession';
import {TransportCamera,renderTransport,pickTransport,type TransportProjection} from './TransportArt';
import type {TransportId,TransportProfile} from './TransportLevel';
import type {ArchitecturePalette} from '../visual/LivingArchitecture';
import './transport.css';

const initial=():TransportId=>new URLSearchParams(location.search).get('level')==='tower'?'tower':'ravine';
export default function TransportView(){
 const canvas=useRef<HTMLCanvasElement>(null),session=useRef<TransportSession|null>(null),projection=useRef<TransportProjection|null>(null);
 const [level,setLevel]=useState<TransportId>(initial),[generation,setGeneration]=useState(0),[seed,setSeed]=useState(0),[paused,setPaused]=useState(false),[diagnostics,setDiagnostics]=useState(false),[palette,setPalette]=useState<ArchitecturePalette>('jade'),[snapshot,setSnapshot]=useState<ReturnType<TransportSession['snapshot']>|null>(null),[error,setError]=useState('');
 const [profile,setProfile]=useState<TransportProfile>(new URLSearchParams(location.search).get('profile')==='pressure'?'pressure':'safe'),[direct,setDirect]=useState(new URLSearchParams(location.search).get('start')==='ride');
 const pauseRef=useRef(false),paletteRef=useRef<ArchitecturePalette>('jade'),dirty=useRef(true);
 function restart(){pauseRef.current=false;setPaused(false);setGeneration(n=>n+1);}
 function select(id:TransportId){setLevel(id);restart();}
 function pause(){pauseRef.current=!pauseRef.current;setPaused(pauseRef.current);dirty.current=true;}
 useEffect(()=>{paletteRef.current=palette;dirty.current=true;},[palette]);
 useEffect(()=>{
  const c=canvas.current;if(!c)return;const ctx=c.getContext('2d');if(!ctx){setError('Canvas unavailable');return;}
  let s:TransportSession;setError('');setSnapshot(null);projection.current=null;
  try{s=new TransportSession(level,'transport-review-'+seed,profile);if(direct&&profile==='pressure')preparePressureRide(s);}catch(err){setError(String(err));return;}
  session.current=s;registerCanvas(c,500,800,2);
  const camera=new TransportCamera(),clock=new FixedStepClock();camera.update(s,0);let raf=0,last=performance.now(),refresh=0;
  const publish=()=>{setSnapshot(s.snapshot());};
  function draw(){prepareCanvas(c!,ctx!);renderTransport(ctx!,s,camera,paletteRef.current);projection.current=camera.projection();dirty.current=false;}
  draw();publish();
  const loop=(now:number)=>{
   const dt=Math.max(0,(now-last)/1000);last=now;
   if(!pauseRef.current&&!document.hidden){
    clock.advance(dt,.1,step=>{s.tick(step);camera.update(s,step);});
    draw();if(now-refresh>=100){publish();refresh=now;}
   }else{clock.reset();if(dirty.current)draw();}
   raf=requestAnimationFrame(loop);
  };
  const resize=()=>{dirty.current=true;};window.addEventListener('resize',resize);
  raf=requestAnimationFrame(loop);
  return()=>{cancelAnimationFrame(raf);window.removeEventListener('resize',resize);unregisterCanvas(c);session.current=null;projection.current=null;};
 },[level,generation,seed,profile,direct]);
 function jump(id:string){const s=session.current;if(!s||pauseRef.current)return;if(s.jump(id))setSnapshot(s.snapshot());}
 const s=session.current,active=snapshot&&s?s.desired().filter(id=>s.canJump(id)):[],carrier=s?.carrier;
 const objective=s?.objective;
 return <main className="transport-review">
  <header className="tr-header">
   <div className="tr-top"><strong>ZYRX</strong><select aria-label="Architectural level" value={level} onChange={e=>select(e.target.value as TransportId)}><option value="ravine">The Ravine</option><option value="tower">The Tower</option></select><button onClick={()=>setDiagnostics(v=>!v)} aria-label="Toggle diagnostics">⋯</button></div>
   <div className="tr-toolbar"><select aria-label="Transportation profile" value={profile} onChange={e=>{setProfile(e.target.value as TransportProfile);restart();}}><option value="safe">Safe transport</option><option value="pressure">Decision pressure</option></select>{profile==='pressure'&&<button onClick={()=>{setDirect(v=>!v);restart();}}>{direct?'Full level':'Direct ride test'}</button>}</div>
   <div className="tr-objective">{objective|| (snapshot?.stage==='complete'?'World restored':snapshot?.stage==='ride'?'Travel to the arrival dock':'Architectural traversal')}<span>{snapshot?.score??0}/2</span></div>
   <div className="tr-instruction">{s?.instruction()??'Preparing level'}{carrier&&(snapshot?.stage==='board'||snapshot?.stage==='ride')&&<span> · {carrier.dock?(profile==='pressure'&&snapshot.stage==='ride'&&carrier.dock==='exit'?s!.decisionRemaining.toFixed(1)+'s to choose':Math.max(0,carrier.remaining).toFixed(1)+'s at dock'):Math.ceil(snapshot.stage==='board'?carrier.untilEntry:carrier.untilExit)+'s to dock'}</span>}</div>
   {diagnostics&&snapshot&&<div className="tr-diagnostics">Support {snapshot.support} · {snapshot.stage} · Operand {snapshot.value} · Time {snapshot.time.toFixed(1)}s · Falls {snapshot.falls} · Seed {seed}</div>}
  </header>
  <section className="tr-stage"><canvas ref={canvas} width={500} height={800} aria-label="Interactive architectural world" onPointerDown={e=>{const s=session.current,p=projection.current;if(s&&p&&!pauseRef.current){const id=pickTransport(e.currentTarget,s,p,e.clientX,e.clientY);if(id)jump(id);}}}/>
   {error&&<div className="tr-overlay" role="alert">{error}</div>}
   {paused&&<div className="tr-overlay">Paused</div>}
   {snapshot?.stage==='lost'&&<div className="tr-overlay"><strong>No support reached</strong><button onClick={restart}>Replay</button></div>}
   {snapshot?.stage==='complete'&&<div className="tr-overlay tr-complete"><strong>World restored</strong><span>2 mathematical challenges · 1 complete crossing</span><button onClick={()=>select(level==='ravine'?'tower':'ravine')}>Explore {level==='ravine'?'The Tower':'The Ravine'}</button><button onClick={restart}>Replay</button></div>}
   {s?.feedback&&snapshot?.stage!=='complete'&&<div className="tr-feedback" role="status">{s.feedback}</div>}
  </section>
  <footer>
   <div className="tr-actions" aria-label="Accessible platform controls">{active.map(id=><button key={id} disabled={paused} onClick={()=>jump(id)}>{s?.labels[id]||({entry:'Departure dock',carrier:level==='tower'?'Board lift':'Board ferry',exit:'Disembark',summit:'Exit'} as Record<string,string>)[id]}</button>)}{!active.length&&snapshot?.stage!=='complete'&&snapshot?.stage!=='lost'&&<span>{snapshot?.stage==='falling'?'Falling…':snapshot?.flight?'In flight…':'Waiting for docking window'}</span>}</div>
   <div className="tr-toolbar"><button onClick={pause}>{paused?'Resume':'Pause'}</button><button onClick={restart}>Replay</button><button onClick={()=>{setSeed(v=>v+1);restart();}}>New math</button><select aria-label="Material palette" value={palette} onChange={e=>setPalette(e.target.value as ArchitecturePalette)}><option value="jade">Jade</option><option value="porcelain">Porcelain</option><option value="obsidian">Obsidian</option></select></div>
   <div className="tr-note">{profile==='pressure'?'Forced departure review':'Safe transport review'} · pursuit disabled · no campaign saves</div>
  </footer>
 </main>;
}
