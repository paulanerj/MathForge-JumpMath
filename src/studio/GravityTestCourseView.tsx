import {useEffect,useRef,useState} from 'react';
import {FixedStepClock} from '../engine/FixedStepClock';
import {createGravityFixture,GRAVITY_TESTS,testObservation,type GravityFixture,type GravityTestId} from './GravityTestCourse';
import {ARCHITECTURE_DEFAULT,type ArchitecturePalette,type ArchitectureStyle} from '../visual/LivingArchitecture';
import './gravity-test-course.css';

const q=()=>new URLSearchParams(location.search);
function initialTest():GravityTestId{return GRAVITY_TESTS.find(t=>t.id===q().get('test'))?.id??'push';}
type Look='original'|ArchitecturePalette;
export default function GravityTestCourseView(){
 const canvas=useRef<HTMLCanvasElement>(null),fixture=useRef<GravityFixture|null>(null);
 const [id,setId]=useState<GravityTestId>(initialTest),[generation,reset]=useState(0),[running,setRunning]=useState(false),[muted,setMuted]=useState(true),[error,setError]=useState(''),[obs,setObs]=useState<ReturnType<typeof testObservation>|null>(null),[result,setResult]=useState('');
 const [look,setLook]=useState<Look>(q().get('architecture')==='0'?'original':'jade'),[speed,setSpeed]=useState(1),[diagnostics,setDiagnostics]=useState(false),[details,setDetails]=useState(false),[style,setStyle]=useState<ArchitectureStyle>({...ARCHITECTURE_DEFAULT});
 const settlingRef=useRef(false),clockRef=useRef<FixedStepClock|null>(null),runRef=useRef(false),mutedRef=useRef(true),speedRef=useRef(1),doneRef=useRef(false);
 const artRef=useRef<ArchitectureStyle|undefined>(look==='original'?undefined:{...style,palette:look});
 const scenario=GRAVITY_TESTS.find(t=>t.id===id)!;
 const interactive=id==='replay'||id==='escape';
 function run(value:boolean){if(value&&doneRef.current)return;if(value!==runRef.current)clockRef.current?.reset();runRef.current=value;setRunning(value);}
 function choose(value:GravityTestId){run(false);setId(value);reset(n=>n+1);}
 function restart(){run(false);reset(n=>n+1);}
 useEffect(()=>{artRef.current=look==='original'?undefined:{...style,palette:look};const e=fixture.current?.engine;if(e){e.renderer.setArchitecture(artRef.current);e.draw();}},[look,style]);
 useEffect(()=>{
  const c=canvas.current;if(!c)return;let f:GravityFixture;
  setError('');setResult('');setObs(null);runRef.current=false;doneRef.current=false;settlingRef.current=false;setRunning(false);
  try{f=createGravityFixture(c,id);fixture.current=f;f.engine.audio.setMuted(mutedRef.current);f.engine.renderer.setArchitecture(artRef.current);f.engine.renderer.setStudioSeed('architecture-review');f.engine.draw();setObs(testObservation(f));}
  catch(err){setError(err instanceof Error?err.message:String(err));return;}
  const e=f.engine,clock=new FixedStepClock();clockRef.current=clock;let frame=0,previous:number|null=null,lastRefresh=0,seenDeath=false,pending='',settleUntil=0;
  const startingEarned=e.mathEngine.getCommittedRow(),startingScore=e.state.score,startingEnergy=e.adventure!.energy;
  function loop(now:number){
   const dt=previous===null?0:Math.max(0,(now-previous)/1000);previous=now;
   if(runRef.current&&!document.hidden&&!doneRef.current){
    clock.advance(dt*speedRef.current,.1,step=>{if(!runRef.current)return;e.update(step);e.frameDecision();});
    const o=testObservation(f);
    if(o.status==='DYING')seenDeath=true;
    if(!pending){
     if(id==='plasma'&&seenDeath&&o.status==='playing')pending='Plasma contact and recovery observed.';
     else if(id==='escape'&&o.row>f.startRow&&!e.state.zyx.jumping)pending='Escape completed before release.';
     else if(id==='replay'&&o.row>=startingEarned&&!e.state.zyx.jumping)pending='Earned frontier recovered.';
     else if(['push','edge','deep'].includes(id)&&o.falls>0&&!o.falling&&o.status==='playing'&&o.row<f.startRow)pending='Caught '+(f.startRow-o.row)+' row(s) below.';
     else if(id!=='plasma'&&seenDeath&&o.status==='playing')pending='Plasma caught Zyrx. No safe catch was reached.';
     if(pending){settleUntil=e.presentation.timeMs+650;settlingRef.current=true;}
    }
    if(pending&&e.presentation.timeMs>=settleUntil){doneRef.current=true;const preserved=o.score===startingScore&&o.energy===startingEnergy;
     setResult(pending+(['push','edge','deep','replay'].includes(id)?(preserved?' Score and energy unchanged.':' Score or energy changed — inspect diagnostics.'):''));run(false);}
    if(now-lastRefresh>100||doneRef.current){setObs(o);lastRefresh=now;}
    e.draw();
   }else{clock.reset();previous=null;}
   frame=requestAnimationFrame(loop);
  }
  const visibility=()=>{clock.reset();previous=null;};document.addEventListener('visibilitychange',visibility);
  frame=requestAnimationFrame(loop);
  return ()=>{cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',visibility);clockRef.current=null;fixture.current=null;e.cleanup();};
 },[id,generation]);
 function jump(correct:boolean){
  const f=fixture.current;if(!f||doneRef.current||settlingRef.current||!interactive)return;const e=f.engine,a=e.adventure!,z=e.state.zyx;
  const p=e.platformManager.platforms.find(p=>p.rowIdx===z.currentRow+1&&p.isCorrect===correct&&!p.shattered&&a.gravityReachable(e,p));
  if(p){e.executeJump(p);if(z.jumping)run(true);}
 }
 function sound(){const value=!muted;mutedRef.current=value;setMuted(value);const e=fixture.current?.engine;if(e){e.audio.setMuted(value);if(!value){e.audio.init();e.audio.resume();}}}
 return <main className="gravity-course architecture-course">
  <header><div className="gc-heading"><strong>ZYRX · Architecture review</strong><a href="?reviewMode=1&architectureLab=1">Material lab</a><a href="?reviewMode=1&reviewUnlock=1&worldPreset=lattice&adventure=8&connected=2&scene=lantern&architecture=1">Full game</a></div>
   <div className="gc-selects"><select aria-label="Test scenario" value={id} onChange={e=>choose(e.target.value as GravityTestId)}>{GRAVITY_TESTS.map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select>
   <select aria-label="Visual treatment" value={look} onChange={e=>setLook(e.target.value as Look)}><option value="original">A · Original</option><option value="jade">B · Jade</option><option value="porcelain">C · Porcelain</option><option value="obsidian">D · Obsidian</option></select></div>
   <div className="gc-instruction">{scenario.instruction}</div>
   {diagnostics&&obs&&<div className="gc-readout">Row <b>{obs.row}</b> · Earned <b>{obs.earned}</b> · Score <b>{obs.score}</b> · Energy <b>{obs.energy}</b> {obs.remaining!==null&&<>· Exit <b>{obs.remaining.toFixed(1)}s</b></>}{obs.falling&&<> · Falling</>}{obs.status==='DYING'&&<> · Plasma contact</>}</div>}
  </header>
  <section className="gc-stage"><canvas ref={canvas} width={500} height={800} aria-label="Playable architectural scenario" onPointerDown={event=>{const e=fixture.current?.engine;if(event.isPrimary&&event.button===0&&e&&interactive&&!doneRef.current&&!settlingRef.current){e.handleRenderedInput(event.clientX,event.clientY);if(e.state.zyx.jumping)run(true);}}}/>{error&&<div role="alert" className="gc-message">{error}</div>}{!error&&!running&&!result&&<div className="gc-message">Ready · press Run</div>}</section>
  <footer>
   <div className="gc-result" role="status">{result||(!interactive?'Observation only · jump input disabled.':'Select a platform or use test aids.')}</div>
   <div className="gc-buttons"><button disabled={!!error||!!result} onClick={()=>run(!running)}>{running?'Pause':'Run'}</button><button onClick={restart}>Replay</button><button onClick={()=>choose(GRAVITY_TESTS[(GRAVITY_TESTS.findIndex(t=>t.id===id)+1)%GRAVITY_TESTS.length].id)}>Next</button><button onClick={sound}>{muted?'Sound off':'Sound on'}</button></div>
   <div className="gc-buttons"><button onClick={()=>{const s=speed===1?.5:speed===.5?.25:1;setSpeed(s);speedRef.current=s;}}>{speed}× speed</button><button onClick={()=>setDiagnostics(v=>!v)}>Diagnostics {diagnostics?'on':'off'}</button><button onClick={()=>setDetails(v=>!v)}>{details?'Hide':'Art controls'}</button></div>
   {details&&<div className="gc-art-controls">{(['detail','depth','environment','reaction','plasma'] as const).map(key=><label key={key}>{key}<input type="range" min="0" max="1" step=".05" value={style[key]} onChange={e=>setStyle(s=>({...s,[key]:Number(e.target.value)}))}/></label>)}<button onClick={()=>setStyle({...ARCHITECTURE_DEFAULT})}>Reset art</button></div>}
   {interactive&&<div className="gc-buttons"><button disabled={!!result} onClick={()=>jump(true)}>Answer (test aid)</button><button disabled={!!result} onClick={()=>jump(false)}>Wrong answer (test aid)</button></div>}
  </footer>
 </main>;
}
