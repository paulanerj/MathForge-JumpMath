import {useEffect,useRef,useState} from 'react';
import {FixedStepClock} from '../engine/FixedStepClock';
import {createGravityFixture,GRAVITY_TESTS,testObservation,type GravityFixture,type GravityTestId} from './GravityTestCourse';
import './gravity-test-course.css';

function initialTest():GravityTestId{
 const id=new URLSearchParams(location.search).get('test');
 return GRAVITY_TESTS.find(t=>t.id===id)?.id??'push';
}
export default function GravityTestCourseView(){
 const canvas=useRef<HTMLCanvasElement>(null),fixture=useRef<GravityFixture|null>(null);
 const [id,setId]=useState<GravityTestId>(initialTest),[generation,reset]=useState(0),[running,setRunning]=useState(false),[muted,setMuted]=useState(true),[error,setError]=useState(''),[obs,setObs]=useState<ReturnType<typeof testObservation>|null>(null),[result,setResult]=useState('');
 const runRef=useRef(false),mutedRef=useRef(true);
 const scenario=GRAVITY_TESTS.find(t=>t.id===id)!;
 function run(value:boolean){runRef.current=value;setRunning(value);}
 function choose(value:GravityTestId){run(false);setId(value);reset(n=>n+1);}
 function restart(){run(false);reset(n=>n+1);}
 useEffect(()=>{
  const c=canvas.current;if(!c)return;let f:GravityFixture;
  setError('');setResult('');setObs(null);runRef.current=false;setRunning(false);
  try{f=createGravityFixture(c,id);fixture.current=f;f.engine.audio.setMuted(mutedRef.current);setObs(testObservation(f));}
  catch(err){setError(err instanceof Error?err.message:String(err));return;}
  const e=f.engine,clock=new FixedStepClock();let frame=0,previous=performance.now(),lastRefresh=0,seenDeath=false,terminal=false;
  function loop(now:number){
   const dt=(now-previous)/1000;previous=now;
   if(runRef.current&&!document.hidden){
    clock.advance(dt,.1,step=>{if(!runRef.current)return;e.update(step);e.frameDecision();});
    const o=testObservation(f);
    if(o.status==='DYING')seenDeath=true;
    let message='';
    if(id==='plasma'&&seenDeath&&o.status==='playing')message='Plasma contact and recovery observed.';
    else if(id==='escape'&&o.row>f.startRow&&!e.state.zyx.jumping)message='Escape completed before release.';
    else if(['push','edge','deep'].includes(id)&&o.falls>0&&!o.falling&&o.status==='playing'&&o.row<f.startRow)message='Caught on row '+o.row+' — '+(f.startRow-o.row)+' row(s) below. Score retained.';
    else if(id!=='plasma'&&seenDeath&&o.status==='playing')message='Plasma caught Zyrx. No safe catch was reached.';
    if(message&&!terminal){terminal=true;setResult(message);run(false);}
    if(now-lastRefresh>100||message){setObs(o);lastRefresh=now;}
    e.draw();
   }else clock.reset();
   frame=requestAnimationFrame(loop);
  }
  frame=requestAnimationFrame(loop);
  return ()=>{cancelAnimationFrame(frame);fixture.current=null;e.cleanup();};
 },[id,generation]);
 function jump(correct:boolean){
  const f=fixture.current;if(!f)return;const e=f.engine,a=e.adventure!,z=e.state.zyx;
  const p=e.platformManager.platforms.find(p=>p.rowIdx===z.currentRow+1&&p.isCorrect===correct&&!p.shattered&&a.gravityReachable(e,p));
  if(p){e.executeJump(p);run(true);setResult('');}
 }
 function sound(){const value=!muted;mutedRef.current=value;setMuted(value);const e=fixture.current?.engine;if(e){e.audio.setMuted(value);if(!value){e.audio.init();e.audio.resume();}}}
 return <main className="gravity-course">
  <header><div className="gc-heading"><strong>ZYRX · Gravity Test Course</strong><a href="?reviewMode=1&reviewUnlock=1&worldPreset=lattice&adventure=8&connected=2&scene=lantern">Full game</a></div>
   <select aria-label="Test scenario" value={id} onChange={e=>choose(e.target.value as GravityTestId)}>{GRAVITY_TESTS.map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select>
   <div className="gc-instruction">{scenario.instruction}</div>
   {obs&&<div className="gc-readout" aria-live="polite">Row <b>{obs.row}</b> · Earned <b>{obs.earned}</b> · Score <b>{obs.score}</b> · Energy <b>{obs.energy}</b> {obs.remaining!==null&&<>· Exit <b>{obs.remaining.toFixed(1)}s</b></>}{obs.falling&&<> · Falling</>}{obs.status==='DYING'&&<> · Plasma contact</>}</div>}
  </header>
  <section className="gc-stage"><canvas ref={canvas} width={500} height={800} aria-label="Playable gravity scenario" onPointerDown={event=>{const e=fixture.current?.engine;if(e){e.handleRenderedInput(event.clientX,event.clientY);run(true);}}}/>{error&&<div role="alert" className="gc-message">{error}</div>}{!error&&!running&&!result&&<div className="gc-message">Ready · press Run</div>}</section>
  <footer>
   <div className="gc-result" role="status">{result||fixture.current?.description||'Preparing test scenario'}</div>
   <div className="gc-buttons"><button disabled={!!error} onClick={()=>run(!running)}>{running?'Pause':'Run'}</button><button onClick={restart}>Replay test</button><button onClick={()=>choose(GRAVITY_TESTS[(GRAVITY_TESTS.findIndex(t=>t.id===id)+1)%GRAVITY_TESTS.length].id)}>Next test</button><button onClick={sound}>{muted?'Sound off':'Sound on'}</button></div>
   {(id==='replay'||id==='escape')&&<div className="gc-buttons"><button onClick={()=>jump(true)}>Answer (test aid)</button><button onClick={()=>jump(false)}>Wrong answer (test aid)</button></div>}
  </footer>
 </main>;
}
