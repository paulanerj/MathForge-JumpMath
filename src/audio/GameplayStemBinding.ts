import {arrangementMix,type ArrangementProfile} from './ArrangementProfile';
import type {GameEngine} from '../engine/GameEngine';
import {adaptiveStemMix,type StemMix,type StemTransport} from './StemTransport';
/** Stable boundary between a gameplay session and optional local recorded stems.
 * It owns no AudioContext and never writes game state. One selected engine and
 * its fixed-step time drive the transport; switching previews resynchronizes. */
export type StemWeights={pressure:number;fluency:number;achievement:number};
export function gameplayStemMix(engine:GameEngine,weights:StemWeights,profile?:ArrangementProfile):StemMix {
 const state=engine.state,z=state.zyx;
 const timerPressure=1-state.timeLeft/engine.config.gameplay.turnTimeLimit;
 const gap=state.wave?state.wave.y-z.y:Infinity;
 const plasmaPressure=Number.isFinite(gap)?1-Math.max(0,Math.min(1,gap/engine.config.wave.warningDistance)):0;
 const support=engine.adventure?.remaining();const supportPressure=support==null?0:1-Math.max(0,Math.min(1,support/5));
 const pressure=Math.max(timerPressure,plasmaPressure,supportPressure);
 const fluency=Math.max(Math.min(1,state.combo/6),engine.adventure?.fluency??0);
 // The same simulation-clock completion cue drives the architectural awakening.
 const age=engine.presentation.eventAge('celebrate');
 const achievement=state.status==='level_complete'?(age===null?1:Math.max(0,Math.min(1,age/280,1.2-age/3500))):0;
 return profile?arrangementMix(profile,pressure*weights.pressure,fluency*weights.fluency,achievement*weights.achievement):adaptiveStemMix(pressure,fluency,achievement,weights);
}
export class GameplayStemBinding {
 private engine:GameEngine|null=null;
 constructor(private readonly transport:Pick<StemTransport,'sync'|'stop'>){}
 sync(engine:GameEngine,seconds:number,playing:boolean,weights:StemWeights,profile?:ArrangementProfile){
  if(this.engine!==engine){this.transport.stop();this.engine=engine;}
  this.transport.sync(seconds,playing&&Number.isFinite(seconds)&&seconds>=0,gameplayStemMix(engine,weights,profile));
 }
 detach(){this.transport.stop();this.engine=null;}
}
