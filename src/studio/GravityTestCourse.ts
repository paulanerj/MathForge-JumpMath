import {GameEngine} from '../engine/GameEngine';
import {LEVEL_DATABASE} from '../engine/LevelDatabase';
import {MathChallengeEngine} from '../math/MathChallengeEngine';
import {SeedableMathRng} from '../math/MathRng';
import {terrainTrajectory} from '../adventure/TerrainMotion';
import {installPresentation} from '../session/PresentationBinding';
import {makePreset} from '../composer/WorldConfig';
import {registerCanvas} from '../engine/CanvasSurface';
import type {Platform} from '../types';

export const GRAVITY_TESTS=[
 {id:'push',title:'01 · Obstruction push-off',instruction:'Press Run. Do not jump. Watch the gate push Zyrx off and the lower platform catch him.'},
 {id:'edge',title:'02 · Elevator edge release',instruction:'Press Run. Wait for the vertical platform to reach its release point.'},
 {id:'deep',title:'03 · Multi-row fall',instruction:'Press Run. The intermediate row is deliberately offset. Watch Zyrx fall past it to a lower support.'},
 {id:'replay',title:'04 · Mathematical recovery',instruction:'Starts after a real fall. Try a wrong answer, then climb again. Earned score and energy must not increase on replay.'},
 {id:'escape',title:'05 · Timed escape',instruction:'Press Run, then select a correct platform before the obstruction releases. The Answer button is a test aid.'},
 {id:'plasma',title:'06 · Plasma contact',instruction:'Press Run and wait. The real advancing Plasma starts nearby; watch contact, destruction and recovery.'}
] as const;
export type GravityTestId=typeof GRAVITY_TESTS[number]['id'];
const tick=(e:GameEngine)=>e.update(1/60);
function land(e:GameEngine,p:Platform){
 e.executeJump(p);
 if(!e.state.zyx.jumping)throw Error('Test setup: jump rejected');
 for(let n=0;n<180&&e.state.zyx.jumping;n++)tick(e);
 if(e.state.zyx.currentRow!==p.rowIdx)throw Error('Test setup: landing not committed');
}
function centerRow(e:GameEngine,row:number,target:Platform,x:number){
 // Fixture geometry is authored before its first simulation step or published frame.
 const delta=x-target.x;for(const p of e.platformManager.platforms)if(p.rowIdx===row)p.x+=delta;
}
export interface GravityFixture {engine:GameEngine;startRow:number;startScore:number;startEnergy:number;initialFalls:number;description:string;}
/** No campaign host, persistence, or fabricated outcomes. Setup performs real
 * engine jumps offscreen, with deterministic authored terrain and a disclosed
 * pursuit gap. Every subsequent frame uses the production gravity runtime. */
export function createGravityFixture(canvas:HTMLCanvasElement,id:GravityTestId):GravityFixture{
 registerCanvas(canvas,500,800,2);
 // Match the two normal initialization passes without constructing extra canvas engines.
 let seed='owner-gravity-course-v1';
 if(id!=='plasma'){
  let found=false;
  for(let i=0;i<32;i++){
   const candidate='owner-gravity-course-v1:'+i,math=new MathChallengeEngine({rng:new SeedableMathRng(candidate)});
   math.initializeSession(LEVEL_DATABASE[0],10);math.setRouteAware(true);
   const rows=math.initializeSession(LEVEL_DATABASE[0],10).initialChallenges;
   if(rows.some(r=>r.rowIdx>=3&&r.rowIdx<=7&&r.challenge.options.some((o,lane)=>{
    const kind=terrainTrajectory({id:'r'+r.rowIdx+'_p'+lane,rowIdx:r.rowIdx}).kind;
    return o.isCorrect&&(id==='edge'?kind==='vertical':kind!=='stable'&&kind!=='vertical');
   }))){seed=candidate;found=true;break;}
  }
  if(!found){throw Error('No seeded test route');}
 }
 const rng=new SeedableMathRng(seed);
 const e=new GameEngine(canvas,LEVEL_DATABASE[0],undefined,new MathChallengeEngine({rng}),()=>.5);
 try{
 e.audio.setMuted(true);e.onLevelComplete=()=>{};e.enableAdventure('gravity');installPresentation(e,makePreset('lattice'));
 const a=e.adventure!,z=e.state.zyx;
 e.state.wave!.y=100000;
 let target:Platform|undefined;
 if(id==='plasma'){
  e.state.wave!.y=z.y+e.config.wave.proximityCollisionDist+90;
 }else{
  const kind=(p:Platform)=>terrainTrajectory(p).kind;
  target=e.platformManager.platforms.find(p=>p.rowIdx>=3&&p.rowIdx<=7&&p.isCorrect&&(id==='edge'?kind(p)==='vertical':kind(p)!=='stable'&&kind(p)!=='vertical'));
  if(!target)throw Error('No matching seeded support');
  const deep=id==='deep'||id==='replay',catchRow=target.rowIdx-(deep?2:1);
  const path:Platform[]=[];
  for(let row=1;row<target.rowIdx;row++){
   const p=e.platformManager.platforms.find(p=>p.rowIdx===row&&p.isCorrect)!;if(!p)throw Error('Missing setup answer');path.push(p);
   centerRow(e,row,p,row===catchRow?(id==='edge'?0:deep?-50:-22):0);
   if(deep&&row===target.rowIdx-1){
    // Offset the whole intermediate row, not its mathematical values.
    const lane=e.platformManager.platforms.filter(q=>q.rowIdx===row);
    lane.forEach((q,i)=>q.x=[-280,-150,130][i]);
   }
  }
  centerRow(e,target.rowIdx,target,0);
  tick(e);for(const p of path)land(e,p);land(e,target);
  if(!a.gate||a.gate.kind!==(id==='edge'?'edge':'obstruction'))throw Error('Expected release gate missing');
  e.state.wave!.y=z.y+1800;
  if(id==='replay'){
   for(let n=0;n<800&&a.failures===0;n++)tick(e);
   for(let n=0;n<240&&z.falling;n++)tick(e);
   if(z.falling||z.currentRow>=target.rowIdx)throw Error('Recovery fixture did not catch');
  }
 }
 e.camera.x=z.x;e.camera.y=z.y-e.config.camera.targetOffsetY;e.draw();
 return {engine:e,startRow:z.currentRow,startScore:e.state.score,startEnergy:a.energy,initialFalls:a.failures,description:id==='plasma'?'Near Plasma; real pursuit speed.':'Authored test geometry; distant Plasma isolates the platform mechanic.'};
 }catch(err){e.cleanup();throw err;}
}
export function testObservation(f:GravityFixture){
 const e=f.engine,a=e.adventure!,z=e.state.zyx;
 return {row:z.currentRow,earned:e.mathEngine.getCommittedRow(),score:e.state.score,energy:a.energy,falls:a.failures-f.initialFalls,falling:!!z.falling,status:e.state.status,gate:a.gate?.kind??null,remaining:a.remaining(),gap:e.state.wave?Math.max(0,e.state.wave.y-z.y-e.config.wave.proximityCollisionDist):null,attempt:e.challengeTrace.attempts().at(-1)?.correct??null};
}
