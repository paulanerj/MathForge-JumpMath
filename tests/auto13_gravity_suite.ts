import assert from 'node:assert/strict';
import {setupHeadlessEnv} from './mock_env';
import {GameEngine} from '../src/engine/GameEngine';
import {LEVEL_DATABASE} from '../src/engine/LevelDatabase';
import {MathChallengeEngine} from '../src/math/MathChallengeEngine';
import {SeedableMathRng} from '../src/math/MathRng';
import {makePreset} from '../src/composer/WorldConfig';
import {GRAVITY_TERRAIN,releaseGate,sweptCatch,transferWindows} from '../src/adventure/GravityTerrain';
import {terrainTrajectory,terrainPosition} from '../src/adventure/TerrainMotion';
import {adventureVariantFromSearch} from '../src/adventure/AdventureRules';
import {telemetry} from '../src/debug/DevelopmentTelemetry';
import type {Platform} from '../src/types';
telemetry.setEnabled(false);const env=setupHeadlessEnv();
const make=(i:number,seed:string)=>{const e=new GameEngine(new env.MockCanvas() as any,LEVEL_DATABASE[i],undefined,new MathChallengeEngine({rng:new SeedableMathRng(seed)}),()=>.5);e.audio.setMuted(true);e.onLevelComplete=()=>{};e.renderer.setWorld(makePreset('lattice'));e.enableAdventure('gravity');return e;};
const manifest=(e:GameEngine)=>JSON.stringify(e.platformManager.platforms.map(p=>[p.id,p.val,p.displayText,p.optionId,p.challengeId,p.isCorrect,p.route]));
let ticks=0,falls=0,catches=0,replays=0,wrongReplays=0,windows=0,deep=0,completed=0;const kinds=new Set<string>();
function step(e:GameEngine){const x=e.camera.x,y=e.camera.y;e.update(1/60);e.frameDecision();assert.ok(Math.hypot(e.camera.x-x,e.camera.y-y)<=12.000001);assert.equal(e.adventure!.hazards(e).length,0);ticks++;}
function jump(e:GameEngine,p:Platform){assert.ok(e.adventure!.gravityReachable(e,p));e.executeJump(p);assert.ok(e.state.zyx.jumping);for(let i=0;i<180&&(e.state.zyx.jumping||e.state.zyx.bouncing);i++)step(e);}
const choose=(e:GameEngine,row:number)=>e.platformManager.platforms.find(p=>p.rowIdx===row&&p.isCorrect&&!p.shattered&&e.adventure!.gravityReachable(e,p))!;
assert.equal(adventureVariantFromSearch('?reviewMode=1&adventure=8'),'gravity');
for(let row=3;row<=10;row++)for(let lane=0;lane<3;lane++){
 const p={id:'r'+row+'_p'+lane,rowIdx:row} as Platform,t=terrainTrajectory(p);
 for(let i=0;i<20;i++){const now=i*.27,g=releaseGate(p,{x:0,y:0},now);if(!g){assert.equal(t.kind,'stable');continue;}kinds.add(g.kind);assert.ok(g.at-now>=GRAVITY_TERRAIN.minDecision-1e-8);assert.ok(g.at-now<GRAVITY_TERRAIN.minDecision+t.period+1e-8);const at=terrainPosition(g.origin,t,g.at);assert.ok(Math.abs(g.kind==='edge'?at.y-t.amplitudeY:at.x-t.amplitudeX*.65)<1e-7);}
}
assert.equal(kinds.size,2);
// Swept intersection cannot tunnel through a moving support; choose the first physical hit, not row order.
const p=(id:string,rowIdx:number,x:number,y:number)=>({id,rowIdx,x,y,width:120,height:20,val:rowIdx,isCorrect:true} as Platform);
const low=p('low',1,0,210),high=p('high',2,100,100),mid=p('mid',0,0,160);
assert.equal(sweptCatch({x:0,y:0},{x:0,y:250},[low,high,mid],new Map(),3),mid);
assert.equal(sweptCatch({x:0,y:0},{x:0,y:250},[low,high],new Map([['high',{x:0,y:100}]]),3),high);
assert.equal(transferWindows(()=>({x:0,y:0}),t=>({x:t*100,y:-100}),0,6,.8,()=>true).length,1);
// Full-level isolated timing/number stability, one actual scheduled departure per applicable fixture.
for(let i=0;i<LEVEL_DATABASE.length;i++){
 const e=make(i,'gravity-'+i),a=e.adventure!,z=e.state.zyx; e.state.wave!.y=100000;const original=manifest(e);step(e);
 for(let row=1;row<=e.WIN_CONDITION;row++){
  const target=choose(e,row);assert.ok(target,'unreachable next correct row '+i+'/'+row);
  assert.ok(a.windows(e,target).length>0);windows++;
  jump(e,target);assert.equal(z.currentRow,row);assert.equal(e.state.score,row);assert.equal(manifest(e),original);
  if(e.state.status==='level_complete'){completed++;break;}
  if(!a.gate||row<3||row>6||i%2!==0)continue;
  const gate=a.gate,score=e.state.score,energy=a.energy,earned=e.mathEngine.getCommittedRow(),value=e.mathEngine.getCommittedState(),wave=e.state.wave!.y;
  assert.ok(gate.at-a.time>=GRAVITY_TERRAIN.minDecision-1e-8);e.draw();
  // Natural departure, no test hook, no physical-clock reset.
  for(let n=0;n<600&&!z.falling;n++)step(e);
  assert.ok(z.falling);falls++;
  for(let n=0;n<240&&z.falling;n++)step(e);
  assert.ok(e.state.wave!.y<wave);assert.equal(e.state.score,score);assert.equal(a.energy,energy);assert.equal(e.mathEngine.getCommittedRow(),earned);assert.equal(e.mathEngine.getCommittedState(),value);assert.equal(manifest(e),original);
  if(z.falling)break; // no physical support beneath that actual trajectory
  catches++;assert.ok(z.currentRow<row);if(row-z.currentRow>1)deep++;
  const local=z.currentRow===0?e.platformManager.platforms.find(p=>p.rowIdx===0)!.val:e.mathEngine.getChallengeForRow(z.currentRow)!.sequenceStateAfter;assert.equal(z.val,local);
  const next=z.currentRow+1,wrong=e.platformManager.platforms.find(p=>p.rowIdx===next&&!p.isCorrect&&a.gravityReachable(e,p));
  if(wrong){const old=z.currentRow;jump(e,wrong);assert.equal(z.currentRow,old);assert.equal(e.state.score,score);assert.equal(a.energy,energy);assert.equal(e.challengeTrace.attempts().at(-1)?.correct,false);wrongReplays++;}
  while(z.currentRow<row){const again=choose(e,z.currentRow+1);assert.ok(again);jump(e,again);assert.equal(e.state.score,score);assert.equal(a.energy,energy);assert.equal(e.mathEngine.getCommittedRow(),earned);assert.equal(manifest(e),original);replays++;}
  break; // dedicated re-ascent qualification; no repeated gate trapping the fixture
 }
 e.cleanup();
}
assert.ok(falls>0&&catches>0&&replays>0&&wrongReplays>0&&completed>0);
// The actual front is the destructive event, including during a fall.
{
 const e=make(0,'plasma-fall');step(e);e.state.wave!.y=e.state.zyx.y+e.config.wave.proximityCollisionDist+3;e.adventure!.beginFall(e,0);
 for(let i=0;i<120&&e.state.status==='playing';i++)step(e);
 assert.equal(e.state.status,'DYING');assert.equal(e.state.deathType,'wave');e.cleanup();
}
console.log(`PASS AUTO-13: ${completed} complete isolated levels, ${windows} sampled reachable transfers, ${falls} scheduled falls, ${catches} catches (${deep} multi-row), ${replays} replay landings, ${wrongReplays} wrong replay checks, ${ticks} bounded camera ticks; no duplicated rewards or regenerated numbers, Plasma death while falling`);
