import {useEffect,useRef,useState} from 'react';
import {ARCHITECTURE_DEFAULT,ARCHITECTURE_FAMILIES,drawArchitectureBody,drawArchitectureGuide,validateArchitectureStyle,type ArchitectureFamily,type ArchitectureStyle,type ArchitecturePalette} from '../visual/LivingArchitecture';
import type {Platform} from '../types';
import {terrainPosition,type TerrainTrajectory} from '../adventure/TerrainMotion';
import './architecture-lab.css';

const VARIANTS:readonly {name:string;palette:ArchitecturePalette;detail:number;depth:number}[]=[
 {name:'A · Jade stone',palette:'jade',detail:.85,depth:.8},
 {name:'B · Warm porcelain',palette:'porcelain',detail:.85,depth:.8},
 {name:'C · Blue obsidian',palette:'obsidian',detail:.85,depth:.8},
 {name:'D · Quiet monolith',palette:'jade',detail:.25,depth:1}
];
/** Uses exactly the live platform painter, with a shared specimen phase.
 * These are art specimens, not alternate gameplay/physics engines. */
export default function ArchitectureLab(){
 const [family,setFamily]=useState<ArchitectureFamily>('horizontal'),[phase,setPhase]=useState(.2),[warning,setWarning]=useState(0),[detail,setDetail]=useState(.85),[depth,setDepth]=useState(.8),[active,setActive]=useState(true),[playing,setPlaying]=useState(false);
 const canvases=useRef<(HTMLCanvasElement|null)[]>([]);
 useEffect(()=>{
  if(!playing)return;
  let raf=0,last:number|null=null;
  const visibility=()=>{last=null;};
  const animate=(now:number)=>{
   if(document.hidden){last=null;}
   else {const dt=last===null?0:Math.max(0,Math.min(.1,(now-last)/1000));last=now;if(dt>0)setPhase(v=>(v+dt/5)%1);}
   raf=requestAnimationFrame(animate);
  };
  document.addEventListener('visibilitychange',visibility);
  raf=requestAnimationFrame(animate);
  return()=>{cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',visibility);};
 },[playing]);
 useEffect(()=>{
 const kind=family==='fracture-study'?'stable':family;
 const trajectory:TerrainTrajectory={kind,amplitudeX:kind==='stable'||kind==='vertical'?0:24,amplitudeY:kind==='stable'||kind==='horizontal'?0:24,period:5,phase:0};
 const origin={x:150,y:82},position=terrainPosition(origin,trajectory,phase*5);
 const p:Platform={id:'specimen',rowIdx:3,x:position.x,y:position.y,width:120,height:50,val:7,displayText:'7',isCorrect:false};
 canvases.current.forEach((canvas,i)=>{const ctx=canvas?.getContext('2d');if(!ctx)return;ctx.setTransform(2,0,0,2,0,0);
 const v=VARIANTS[i],style:ArchitectureStyle=validateArchitectureStyle({...ARCHITECTURE_DEFAULT,palette:v.palette,detail:i===3?detail*.3:detail,depth:i===3?Math.min(1,depth+.2):depth});
 ctx.clearRect(0,0,300,165);const bg=ctx.createLinearGradient(0,0,0,165);bg.addColorStop(0,'#263e46');bg.addColorStop(1,'#11252e');ctx.fillStyle=bg;ctx.fillRect(0,0,300,165);
 drawArchitectureGuide(ctx,p,family,origin,style,trajectory.amplitudeX,trajectory.amplitudeY);
 drawArchitectureBody(ctx,p,'bar',family,style,{active,occupied:false,earned:false,future:false,warning,impact:0,fracture:warning});
 });
 },[family,phase,warning,detail,depth,active]);
 const f=ARCHITECTURE_FAMILIES.find(x=>x.id===family)!;
 return <main className="architecture-lab">
 <header><h1>Living Architecture · Material Lab</h1><a href="?reviewMode=1&gravityCourse=1">Live scenario review</a></header>
 <p>Four simultaneous treatments of the same platform. Same number, phase and geometry; only the materials change.</p>
 <select aria-label="Platform family" value={family} onChange={e=>setFamily(e.target.value as ArchitectureFamily)}>{ARCHITECTURE_FAMILIES.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select>
 <p>{f.description}</p>
 <section className="al-grid">{VARIANTS.map((v,i)=><article key={v.name}><h2>{v.name}</h2><canvas ref={c=>{canvases.current[i]=c;}} width={600} height={330} aria-label={v.name+' '+f.name}/></article>)}</section>
 <section className="al-controls">
 <button onClick={()=>setPlaying(v=>!v)}>{playing?'Pause motion':'Play motion'}</button>
 <label>Motion phase <output>{Math.round(phase*100)}%</output><input type="range" min="0" max="1" step=".01" value={phase} onChange={e=>{setPlaying(false);setPhase(Number(e.target.value));}}/></label>
 <label>Warning / fracture study <output>{Math.round(warning*100)}%</output><input type="range" min="0" max="1" step=".01" value={warning} onChange={e=>setWarning(Number(e.target.value))}/></label>
 <label>Surface detail <output>{Math.round(detail*100)}%</output><input type="range" min="0" max="1" step=".05" value={detail} onChange={e=>setDetail(Number(e.target.value))}/></label>
 <label>Material depth <output>{Math.round(depth*100)}%</output><input type="range" min="0" max="1" step=".05" value={depth} onChange={e=>setDepth(Number(e.target.value))}/></label>
 <label><input type="checkbox" checked={active} onChange={e=>setActive(e.target.checked)}/> Active row treatment</label>
 <button onClick={()=>{setPlaying(false);setPhase(.2);setWarning(0);setDetail(.85);setDepth(.8);setActive(true);}}>Reset</button>
 </section>
 <p className="al-note">The fracture specimen is an art study only. Physical breakaway, tilt and retraction need separate collision qualification.</p>
 </main>;
}
