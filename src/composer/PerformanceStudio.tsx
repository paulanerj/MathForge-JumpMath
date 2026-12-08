import {useState} from 'react';
import {PERFORMANCE_CHANNELS,samplePerformance,type PerformanceChannel,type PerformanceConfig,type PerformanceSequence} from './CharacterPerformance';

/** Editor samples the same curves as the expressive renderer, using existing preset/history authority. */
export function PerformanceStudio({config,sequence,phase,onChange}:{config:PerformanceConfig;sequence:PerformanceSequence;phase:number;onChange:(path:string,value:unknown)=>void}){
 const [selected,setSelected]=useState<PerformanceChannel>('head');
 const track=config.tracks[selected],prefix='character.performance.tracks.'+selected+'.';
 const samples=Array.from({length:41},(_,i)=>samplePerformance(sequence,i/40,config));
 const current=samplePerformance(sequence,phase,config);
 return <section className="wc-timeline">
  <h3>Whole-body performance tracks</h3>
  <p>Choose a behavior rehearsal, or Launch / Land / Wrong / Recover in the expression timeline. Curves are normalized, not physics delays.</p>
  <label><input type="checkbox" checked={config.enabled} onChange={e=>onChange('character.performance.enabled',e.target.checked)}/> Whole-body performance</label>
  <p>Selected rehearsal: {sequence} · {Math.round(phase*100)}%</p>
  {PERFORMANCE_CHANNELS.map(id=><button key={id} type="button" aria-pressed={selected===id} onClick={()=>setSelected(id)} style={{display:'block',width:'100%',textAlign:'left'}}>
   {id} · {current[id].toFixed(2)}
   <svg viewBox="0 0 200 38" width="100%" height="38" aria-label={id+' performance curve'}>
    <path d="M0 19 H200" stroke="currentColor" opacity=".3" fill="none"/>
    <polyline points={samples.map((frame,i)=>[i*5,19-frame[id]*11].join(',')).join(' ')} stroke="currentColor" fill="none" strokeWidth="1.5"/>
    <path d={`M${phase*200} 0 V38`} stroke="#eab76c" strokeWidth="1.5"/>
   </svg>
  </button>)}
  <label>{selected} intensity {track.gain.toFixed(2)} <input type="range" min={0} max={1.5} step={.05} value={track.gain} onChange={e=>onChange(prefix+'gain',Number(e.target.value))}/></label>
  <label>Follow-through lag {Math.round(track.lag*100)}% <input type="range" min={0} max={.25} step={.01} value={track.lag} onChange={e=>onChange(prefix+'lag',Number(e.target.value))}/></label>
  <label><input type="checkbox" checked={track.authored} onChange={e=>onChange(prefix+'authored',e.target.checked)}/> Override this channel across all sequences</label>
  {([0,1,2,3,4] as const).map(i=><label key={i}>Key {i*25}% · {track[`k${i}`].toFixed(2)} <input disabled={!track.authored} type="range" min={-1} max={1} step={.05} value={track[`k${i}`]} onChange={e=>onChange(prefix+'k'+i,Number(e.target.value))}/></label>)}
  <p>Custom curves are shared across sequences. Per-sequence editing is subsequent Studio work.</p>
 </section>;
}
