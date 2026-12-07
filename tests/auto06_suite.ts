/** Commercial consolidation regression: mode isolation, lazy artwork, power availability,
 * timed Expedition decisions, and presentation-only environmental cues. */
import assert from 'node:assert/strict';
import {setupHeadlessEnv} from './mock_env';
import {GameEngine} from '../src/engine/GameEngine';
import {LEVEL_DATABASE} from '../src/engine/LevelDatabase';
import {MathChallengeEngine} from '../src/math/MathChallengeEngine';
import {SeedableMathRng} from '../src/math/MathRng';
import {telemetry} from '../src/debug/DevelopmentTelemetry';
import {resolveExperience,readCampaign,writeCampaign,campaignKey} from '../src/session/Experience';
import {SCENE_IDS,loadAuthoredScene} from '../src/composer/SceneCatalog';
import {validateScene} from '../src/composer/ScenePackage';
import {normalizeProgress} from '../src/session/StoredSettings';
import {installPresentation} from '../src/session/PresentationBinding';
import {makePreset} from '../src/composer/WorldConfig';
import {gameplaySnapshot} from '../src/composer/ComparisonSession';
import {blobPose} from '../src/composer/BlobExpression';
import {HUNTER_ART} from '../src/adventure/AdventureDraw';
telemetry.setEnabled(false);const env=setupHeadlessEnv();
const memory=new Map<string,string>(),storage={getItem:(k:string)=>memory.get(k)??null,setItem:(k:string,v:string)=>{memory.set(k,v);}};
assert.equal(resolveExperience('?experience=adventure').mode,'adventure');assert.equal(resolveExperience('?experience=adventure&reviewMode=1').mode,'journey');
const j=normalizeProgress({totalCorrect:14,restoredLevels:[LEVEL_DATABASE[0].id]}),a=normalizeProgress({totalCorrect:7,restoredLevels:[LEVEL_DATABASE[1].id]});
assert.ok(writeCampaign(storage,'journey',j,false));assert.ok(writeCampaign(storage,'adventure',a,false));assert.equal(readCampaign(storage,'journey').totalCorrect,14);assert.equal(readCampaign(storage,'adventure').totalCorrect,7);assert.ok(!writeCampaign(storage,'journey',a,true));assert.ok(!writeCampaign(storage,'adventure',j,true));assert.equal(readCampaign(storage,'journey').restoredLevels[0],LEVEL_DATABASE[0].id);assert.equal(readCampaign(storage,'adventure').restoredLevels[0],LEVEL_DATABASE[1].id);assert.notEqual(campaignKey('journey'),campaignKey('adventure'));
console.log('PASS: separate campaign stores, migration and explicit review write rejection');
function make(level=LEVEL_DATABASE[0],seed='auto06'){const e=new GameEngine(new env.MockCanvas() as any,level,undefined,new MathChallengeEngine({rng:new SeedableMathRng(seed)}),()=>.5);e.enableAdventure('expedition');e.audio.setMuted(true);e.onLevelComplete=()=>{};return e;}
function step(e:GameEngine,n:number){for(let i=0;i<n;i++){e.update(1/60);e.frameDecision();}}
{
 const e=make(),base=gameplaySnapshot(e),world=makePreset('lattice');let n=0;
 for(const id of SCENE_IDS){const scene=await loadAuthoredScene(id);assert.ok(scene.assets.length>=5);assert.ok(scene.nodes.some(x=>x.revealAt!==undefined));assert.deepEqual(validateScene(scene),scene);installPresentation(e,world,scene);e.draw();assert.deepEqual(gameplaySnapshot(e),base);n++;}
 const scene=await loadAuthoredScene('tidal');assert.throws(()=>validateScene({...scene,nodes:scene.nodes.map((v,i)=>i===0?{...v,driftX:61}:v)}));assert.equal(Object.keys(HUNTER_ART).length,4);
 e.presentation.signal('warning');e.presentation.advance(.2);const pose=blobPose(e.state.zyx,.8,e.presentation,world);assert.ok(pose.mouthOpen>0);assert.deepEqual(gameplaySnapshot(e),base);e.cleanup();console.log(`PASS: ${n} authored scene packages, drift validation and environmental reaction invariant`);
}
{
 const e=make(),a=e.adventure!;assert.equal(a.canUsePower(e,'shield'),false);assert.equal(a.usePower(e,'shield'),false);a.energy=3;assert.equal(a.canUsePower(e,'shield'),true);assert.equal(a.usePower(e,'shield'),true);assert.equal(a.energy,0);assert.equal(a.canUsePower(e,'shield'),false);assert.equal(a.usePower(e,'shield'),false);e.cleanup();console.log('PASS: inventory availability matches actual power transactions');
}
let runs=0,landed=0,double=0,delayed=0,waits=0;
// Deliberate, bounded human-like waits before the safe-window search; never alter the physical wave.
for(const seed of ['slow-a','slow-b','slow-c'])for(const level of LEVEL_DATABASE){
 const e=make(level,seed),a=e.adventure!;
 for(let row=1;row<=e.WIN_CONDITION;row++){
  step(e,1);const p=e.platformManager.platforms.find(v=>v.rowIdx===row&&v.isCorrect&&!v.shattered)!;assert.ok(p);
  const delay=[.25,.65,1.05][(row+seed.charCodeAt(seed.length-1))%3];
  // Deliberate wait, capped by remaining support and a conservative safety margin.
  const n=Math.max(0,Math.min(Math.round(delay*60),Math.floor(((a.remaining()??10)-1.6)*60)));
  if(n>0){step(e,n);delayed++;waits+=n;}
  assert.equal(e.state.status,'playing',`${level.id}/${row} during deliberate wait`);
  if(a.hazards(e).length>1)double++;
  let wait=0;while(!a.safeJump(e,p)&&wait<200&&e.state.status==='playing'){step(e,1);wait++;}
  assert.ok(a.safeJump(e,p),`${seed}/${level.id}/${row}: no safe jump after delay`);waits+=wait;
  const before=e.state.score,crest=e.state.wave!.y;e.executeJump(p);
  for(let i=0;i<120&&e.state.zyx.currentRow<row;i++){step(e,1);assert.notEqual(e.state.status,'DYING',`${seed}/${level.id}/${row}: predicted route failed`);if(e.state.zyx.currentRow<row)assert.equal(e.state.score,before);}
  assert.equal(e.state.zyx.currentRow,row);assert.equal(e.state.score,before+1);assert.ok(e.state.wave!.y<crest);landed++;
 }
 assert.equal(e.state.status,'level_complete');runs++;e.cleanup();
}
console.log(`PASS: ${runs} full Expedition runs, ${landed} actual commitments, ${delayed} deliberate waits, ${waits} total wait ticks, ${double} double-hunter rows, active physical Plasma`);
{
 const e=make(),a=e.adventure!;step(e,1);const p=e.platformManager.platforms.find(v=>v.rowIdx===1&&v.isCorrect)!;assert.equal(a.safeJump(e,p,-1),false);assert.equal(a.safeJump(e,p,NaN),false);assert.equal(a.safeJump(e,p,e.state.timeLeft),false);e.cleanup();
}
