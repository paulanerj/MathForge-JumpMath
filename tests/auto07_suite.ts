/** Qualification of opt-in convergent mathematical routes and anchored level handoffs.
 * Historical scenarios remain on their original single-answer and local-coordinate rules. */
import assert from 'node:assert/strict';
import {setupHeadlessEnv} from './mock_env';
import {GameEngine} from '../src/engine/GameEngine';
import {LEVEL_DATABASE} from '../src/engine/LevelDatabase';
import {MathChallengeEngine} from '../src/math/MathChallengeEngine';
import {SeedableMathRng} from '../src/math/MathRng';
import {evaluateExpression,expressionText,validateRouteOption,isBranchRow} from '../src/math/RouteChallenge';
import {telemetry} from '../src/debug/DevelopmentTelemetry';
import {WorldContinuity} from '../src/session/WorldContinuity';
import {makePreset} from '../src/composer/WorldConfig';
telemetry.setEnabled(false);const env=setupHeadlessEnv();
function make(i:number,seed:string){const e=new GameEngine(new env.MockCanvas() as any,LEVEL_DATABASE[i],undefined,new MathChallengeEngine({rng:new SeedableMathRng(seed)}),()=>.5);e.enableAdventure('branching');e.audio.setMuted(true);e.onLevelComplete=()=>{};e.renderer.setWorld(makePreset('lattice'));return e;}
function tick(e:GameEngine,n=1){for(let k=0;k<n;k++){e.update(1/60);e.frameDecision();}}
let commits=0,branches=0,alternate=0,rich=0,hunters=0,waits=0,runs=0;
function complete(e:GameEngine,policy:'low'|'high'){
 const a=e.adventure!;
 for(let row=1;row<=e.WIN_CONDITION;row++){
  tick(e);const ch=e.mathEngine.getChallengeForRow(row)!;assert.ok(ch);const ps=e.platformManager.platforms.filter(p=>p.rowIdx===row&&!p.shattered);const correct=ps.filter(p=>p.isCorrect).sort((x,y)=>(x.route?.reward??0)-(y.route?.reward??0));
  if(isBranchRow(row)){
   assert.equal(correct.length,2);assert.equal(ch.options.filter(o=>o.isCorrect).length,2);assert.equal(new Set(ps.map(p=>p.displayText)).size,3);assert.equal(new Set(ps.map(p=>p.route?.reward)).size,3);
   for(const o of ch.options){assert.ok(o.route);assert.equal(evaluateExpression(o.route!.expression),o.value);assert.equal(validateRouteOption(o,ch.correctAnswer),o.isCorrect);assert.ok(expressionText(o.route!.expression).length>2);}
   branches++;
  }else{assert.equal(correct.length,1);assert.equal(ps.some(p=>p.route),false);}
  // Bounded delay strategy. Both reward extremes are exercised on each seed.
  tick(e,12);assert.equal(e.state.status,'playing');if(a.hazards(e).length>1)hunters++;
  const p=policy==='high'?correct.at(-1)!:correct[0];let wait=0;
  while(!a.safeJump(e,p)&&wait<120&&e.state.status==='playing'){tick(e);wait++;}
  assert.ok(a.safeJump(e,p),`No safe route ${e.state.schema.id} ${row} ${policy}`);waits+=wait;
  const score=e.state.score,crest=e.state.wave!.y,energy=a.energy,committed=e.mathEngine.getCommittedRow();
  e.executeJump(p);for(let j=0;j<120&&e.state.zyx.currentRow<row;j++){tick(e);assert.notEqual(e.state.status,'DYING',`Predicted flight failed ${row}`);if(e.state.zyx.currentRow<row){assert.equal(e.state.score,score);assert.equal(e.mathEngine.getCommittedRow(),committed);}}
  assert.equal(e.state.zyx.currentRow,row);assert.equal(e.state.score,score+1);assert.equal(e.mathEngine.getCommittedRow(),row);assert.ok(e.state.wave!.y<crest);
  if(p.route){assert.ok(a.energy>=energy+1+p.route.reward);assert.equal(a.remaining(),p.route.supportSeconds);if(p.optionId?.endsWith('_route_alt'))alternate++;if(p.route.reward===2)rich++;}
  commits++;
 }
 assert.equal(e.state.status,'level_complete');runs++;
}
for(const seed of ['branch-a','branch-b','branch-c'])for(let i=0;i<LEVEL_DATABASE.length;i++)for(const policy of ['low','high'] as const){const e=make(i,seed);complete(e,policy);e.cleanup();}
assert.ok(alternate>0&&rich>0);console.log(`PASS: ${runs} full levels, ${commits} commitments, ${branches} branching rows, ${alternate} alternate expressions, ${rich} high-risk choices, ${hunters} double-hunter rows, ${waits} safe waiting ticks, normal physical Plasma`);
// Route metadata cannot manufacture an answer, and a second resolution cannot commit again.
{
 const e=make(0,'wrong-branch');tick(e);let p=e.platformManager.platforms.find(p=>p.rowIdx===1&&p.isCorrect)!;e.executeJump(p);for(let i=0;i<100&&e.state.zyx.currentRow<1;i++)tick(e);assert.equal(e.state.zyx.currentRow,1);
 const ch=e.mathEngine.getChallengeForRow(2)!;const wrong=ch.options.find(o=>!o.isCorrect)!;assert.equal(e.mathEngine.resolveAnswer(ch.id,wrong.id).correct,false);assert.equal(e.mathEngine.getCommittedRow(),1);
 const good=ch.options.find(o=>o.isCorrect)!;assert.equal(validateRouteOption({...good,route:{...good.route!,expression:{left:0,right:0,op:'*' as '+'}}},ch.correctAnswer),false);
 const result=e.mathEngine.resolveAnswer(ch.id,good.id);assert.equal(result.correct,true);assert.equal(e.mathEngine.resolveAnswer(ch.id,ch.options.find(o=>o.isCorrect&&o!==good)!.id).alreadyResolved,true);assert.equal(e.mathEngine.getCommittedRow(),2);e.cleanup();
}
{
 const c=new WorldContinuity();assert.equal(c.begin('a','a',{x:0,y:0},{x:0,y:0}),false);assert.equal(c.begin('a','b',{x:NaN,y:0},{x:0,y:0}),false);assert.ok(c.begin('a','b',{x:20,y:-400},{x:10,y:-500}));assert.equal(c.begin('a','c',{x:0,y:0},{x:0,y:0}),false);c.advance(10);assert.equal(c.pending!.elapsed,1.4);assert.equal(c.consume('a','c'),null);assert.equal(c.consume('a','b'),null);
 const e=make(0,'continuity');e.spatialContinuity=true;e.connectedJourney=true;const distance=e.calculateNewLevelEntranceY();assert.equal(e.prepareContinuation(LEVEL_DATABASE[1].id),false);
 for(let i=0;i<4;i++){complete(e,'low');const {x,y}=e.state.zyx;const next=LEVEL_DATABASE[i+1];assert.ok(e.prepareContinuation(next.id));assert.equal(e.prepareContinuation(next.id),false);let ready=0;e.onContinuationReady=()=>ready++;tick(e,20);e.loadSchema(next);assert.equal(e.state.status,'level_complete');tick(e,80);assert.equal(ready,1);e.draw();e.loadSchema(next);assert.equal(e.state.zyx.x,x);assert.equal(e.state.zyx.y,y);assert.equal(e.state.zyx.currentRow,0);assert.equal(e.state.wave!.y-y,distance);assert.equal(e.mathEngine.getCommittedRow(),0);assert.equal(e.continuity.landmarks.length,i+1);assert.equal(e.platformManager.platforms.filter(p=>p.id==='r0_bridge').length,1);assert.equal(e.presentation.path()[0].y,y);assert.equal(e.continuity.pending,null);e.draw();}
 const anchor={...e.worldOrigin};e.restart();assert.equal(e.state.zyx.x,anchor.x);assert.equal(e.state.zyx.y,anchor.y);assert.equal(e.platformManager.platforms.filter(p=>p.id==='r0_bridge').length,1);e.cleanup();
 console.log('PASS: four real consecutive level handoffs, preserved anchor and landmarks, fresh math, relative physical Plasma entrance, single-use transition, restart continuity');
}

// Shared encounter authoring and recorded arrangement boundary.
{
 const {defaultEncounter,validateEncounter,encounterPreviewFromSearch,ENCOUNTER_PREVIEW_KEY}=await import('../src/adventure/EncounterProfile');
 const {ComparisonSession,sameGameplay}=await import('../src/composer/ComparisonSession');
 const {GameplayStemBinding,gameplayStemMix}=await import('../src/audio/GameplayStemBinding');
 const {loadAuthoredScene}=await import('../src/composer/SceneCatalog');
 const profile=validateEncounter({...defaultEncounter(),primary:'figure-eight',secondary:'patrol',pace:1.05});assert.throws(()=>validateEncounter({...profile,pace:2}));assert.throws(()=>validateEncounter({...profile,extra:true}));
 const storage={getItem:(k:string)=>k===ENCOUNTER_PREVIEW_KEY?JSON.stringify(profile):null};assert.deepEqual(encounterPreviewFromSearch('?reviewMode=1&worldPreview=1&adventure=5',storage),profile);assert.equal(encounterPreviewFromSearch('?worldPreview=1&adventure=5',storage),undefined);
 const scene=await loadAuthoredScene('archive');assert.equal(scene.assets.length,7);assert.equal(scene.nodes.filter(n=>n.revealAt!==undefined).length,3);
 const canvases=()=>Array.from({length:4},()=>new env.MockCanvas() as any),skins=[undefined,makePreset('lattice'),makePreset('crystal'),makePreset('storm')];
 const s=new ComparisonSession(LEVEL_DATABASE[0],'profile-replay',canvases(),skins,profile);s.engines[1].renderer.setScenePackage(scene);
 for(let row=1;row<=7;row++){s.step();const e=s.engines[0];const p=e.platformManager.platforms.find(p=>p.rowIdx===row&&p.isCorrect)!;let wait=0;while(!e.adventure!.safeJump(e,p)&&wait++<180)s.step();assert.ok(e.adventure!.safeJump(e,p));assert.ok(s.trigger(true));for(let n=0;n<120&&e.state.zyx.currentRow<row;n++)s.step();assert.equal(e.state.zyx.currentRow,row);assert.equal(s.divergence,null);}
 const replay=s.exportReplay();assert.deepEqual(replay.encounter,profile);const peer=new ComparisonSession(LEVEL_DATABASE[0],'profile-replay',canvases(),skins,profile);peer.loadReplay(replay);for(let i=0;i<=replay.ticks;i++)peer.step();assert.equal(peer.divergence,null);assert.ok(sameGameplay(s.engines[0],peer.engines[0]));peer.engines[1].adventure!.energy++;assert.ok(!sameGameplay(peer.engines[0],peer.engines[1]));
 const wrongProfile=new ComparisonSession(LEVEL_DATABASE[0],'profile-replay',canvases(),skins,defaultEncounter());assert.throws(()=>wrongProfile.loadReplay(replay));wrongProfile.dispose();
 const calls:any[]=[];const binding=new GameplayStemBinding({stop:()=>calls.push('stop'),sync:(...x:any[])=>calls.push(x)});const e=s.engines[0],weights={pressure:1,fluency:1,achievement:1};const mix=gameplayStemMix(e,weights);assert.ok(mix.bed>0&&mix.fluency>0);binding.sync(e,1,true,weights);binding.sync(e,2,false,weights);binding.sync(s.engines[1],2,true,weights);binding.detach();assert.equal(calls.filter(x=>x==='stop').length,3);assert.equal(calls[2][1],false);s.dispose();peer.dispose();
 console.log('PASS: seven-layer Archive, validated encounter profile transfer, four-engine branching replay, latent resource divergence detection, recorded stem host binding');
}
