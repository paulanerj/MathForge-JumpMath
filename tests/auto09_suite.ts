/** Physical urgency, safe curiosity, repeated support reform, real renderer invariance. */
import assert from 'node:assert/strict';
import {setupHeadlessEnv} from './mock_env';
import {GameEngine} from '../src/engine/GameEngine';
import {LEVEL_DATABASE} from '../src/engine/LevelDatabase';
import {MathChallengeEngine} from '../src/math/MathChallengeEngine';
import {SeedableMathRng} from '../src/math/MathRng';
import {threatAwareness,previewThreat,expressiveMood,navigationAngle} from '../src/composer/ThreatAwareness';
import {blobPose} from '../src/composer/BlobExpression';
import {makePreset,validateWorld,changeField} from '../src/composer/WorldConfig';
import {gameplaySnapshot,ComparisonSession} from '../src/composer/ComparisonSession';
import {telemetry} from '../src/debug/DevelopmentTelemetry';
telemetry.setEnabled(false);const env=setupHeadlessEnv();const config=makePreset('lattice');
const make=(i=0)=>{const e=new GameEngine(new env.MockCanvas() as any,LEVEL_DATABASE[i],undefined,new MathChallengeEngine({rng:new SeedableMathRng('auto09')}),()=>.5);e.audio.setMuted(true);e.onLevelComplete=()=>{};e.renderer.setWorld(config);return e;};
const tick=(e:GameEngine,n=1)=>{for(let i=0;i<n;i++){e.update(1/60);e.frameDecision();}};
const pose=(e:GameEngine)=>{const a=threatAwareness(e,config.character.plasmaUrgencySeconds);return blobPose(e.state.zyx,e.state.timeLeft/10,e.presentation,config,undefined,a.direction,a);};
{
 const e=make();e.state.wave!.y=e.state.zyx.y+5000;e.state.timeLeft=.1;e.state.zyx.mood='critical';e.state.zyx.targetAngle=.75;e.presentation.advance(4);
 const a=threatAwareness(e),p=pose(e);assert.equal(a.source,'none');assert.equal(a.ratio,1);assert.ok(!p.panic&&!p.frantic);assert.equal(expressiveMood(p),'content');assert.notEqual(navigationAngle(a,false),a.hintDirection);
 const before=gameplaySnapshot(e);e.draw();assert.deepEqual(gameplaySnapshot(e),before);
 for(const [s,expected] of [[4,'calm'],[2.5,'concerned'],[1.5,'panic'],[.5,'frantic']] as const){e.state.wave!.y=e.state.zyx.y+e.config.wave.proximityCollisionDist+e.state.wave!.speed*s;const a=threatAwareness(e),p=pose(e);assert.equal(a.source,'plasma');assert.ok(Math.abs(a.seconds-s)<1e-8);if(expected==='calm')assert.ok(!p.panic&&!p.worry);else assert.equal(p.emotion,expected);}
 e.plasmaShield=10;assert.equal(threatAwareness(e).source,'none');assert.ok(!pose(e).frantic);e.cleanup();
 console.log('PASS distant Plasma + exhausted math clock stays calm; four physical threat stages; shielding; no early answer pointing; rendering invariant');
}
let repeats=0,stages=0;
for(let i=0;i<LEVEL_DATABASE.length;i++){
 const e=make(i);e.enableAdventure('universe');e.state.wave!.y=e.state.zyx.y+10000;
 const target=e.platformManager.platforms.find(p=>p.rowIdx===1&&p.isCorrect)!;e.executeJump(target);for(let j=0;j<120&&e.state.zyx.currentRow!==1;j++)tick(e);
 assert.equal(e.state.zyx.currentRow,1);const a=e.adventure!,support=a.support;assert.equal(support,target.id);assert.equal(a.supportDuration,5);
 const val=e.mathEngine.getCommittedState(),score=e.state.score,energy=a.energy,x=e.state.zyx.x,y=e.state.zyx.y;
 for(let cycle=0;cycle<2;cycle++){
  e.state.wave!.y=e.state.zyx.y+10000;e.plasmaShield=0;
  const seen=new Set<string>();for(let n=0;n<400&&e.state.status==='playing';n++){const t=threatAwareness(e);if(t.ratio<.59&&t.ratio>.36){assert.equal(pose(e).emotion,'concerned');seen.add('concerned');}if(t.ratio<.34&&t.ratio>.21){assert.equal(pose(e).emotion,'panic');seen.add('panic');}if(t.ratio<.19&&t.ratio>.02){assert.equal(pose(e).emotion,'frantic');seen.add('frantic');}tick(e);}
  assert.equal(e.state.status,'DYING');assert.equal(a.failure,'collapse');assert.equal(seen.size,3);stages+=seen.size;
  for(let n=0;n<300&&e.state.status==='DYING';n++)tick(e);assert.equal(e.state.status,'playing');assert.equal(e.presentation.eventAge('supportReform'),0);assert.equal(a.support,support);assert.ok(!a.isCollapsed(target));assert.equal(a.remaining(),5);assert.equal(e.state.zyx.x,x);assert.equal(e.state.zyx.y,y);assert.equal(e.state.score,score);assert.equal(a.energy,energy);assert.deepEqual(e.mathEngine.getCommittedState(),val);e.draw();repeats++;
 }
 e.state.wave!.y=e.state.zyx.y+10000;const next=e.platformManager.platforms.find(p=>p.rowIdx===2&&p.isCorrect)!;e.executeJump(next);for(let n=0;n<120&&e.state.zyx.currentRow<2;n++)tick(e);assert.equal(e.state.zyx.currentRow,2);assert.equal(e.state.score,score+1);e.cleanup();
}
console.log(`PASS ${repeats} real collapse/reformation cycles across all 30 levels; ${stages} staged urgency checks; exact support, no duplicate points or energy, next answer commits`);
{
 const e=make();const before=gameplaySnapshot(e);for(const kind of ['none','plasma','support'] as const)for(const sec of [5,3,1.5,.5,0]){const a=previewThreat(kind,sec,5),emotion=a.ratio<=.2?'frantic':a.ratio<=.35?'panic':a.ratio<=.6?'concerned':'curious';e.renderer.setExpressionPreview({emotion,timeMs:400,threat:a});e.draw();}assert.deepEqual(gameplaySnapshot(e),before);
 const old=JSON.parse(JSON.stringify(config));delete old.character.plasmaUrgencySeconds;assert.equal(validateWorld(old).character.plasmaUrgencySeconds,5);assert.throws(()=>changeField(config,'character.plasmaUrgencySeconds',999));
 for(const k of ['lattice','crystal','storm'] as const){e.renderer.setWorld(makePreset(k));e.draw();assert.deepEqual(gameplaySnapshot(e),before);}e.cleanup();console.log('PASS physical-threat rehearsal, migrated presets, validation and three material renders without gameplay mutation');
}
{
 const {defaultEncounter}=await import('../src/adventure/EncounterProfile');const {loadAuthoredScene}=await import('../src/composer/SceneCatalog');const {validateScene}=await import('../src/composer/ScenePackage');
 const scene=await loadAuthoredScene('lantern');assert.equal(scene.assets.length,7);assert.deepEqual(validateScene(scene),scene);
 const canvases=Array.from({length:4},()=>new env.MockCanvas() as any),s=new ComparisonSession(LEVEL_DATABASE[0],'auto09-policy',canvases,[undefined,config,makePreset('crystal'),makePreset('storm')],defaultEncounter(),'universe',true);
 for(let i=0;i<3600&&!s.engines.every(e=>e.state.status==='level_complete')&&!s.divergence;i++)s.step();
 assert.equal(s.divergence,null);const out=s.exportScenario();assert.ok(out.outcomes.every(o=>o.status==='level_complete'));assert.deepEqual(out.outcomes[0],out.outcomes[2]);assert.deepEqual(out.outcomes[1],out.outcomes[3]);assert.notEqual(out.outcomes[0].energy,out.outcomes[1].energy);assert.throws(()=>s.exportReplay());s.engines[2].adventure!.energy++;s.step();assert.ok(s.divergence); // matched-policy corruption remains detectable even at completion.
 const {sameGameplay}=await import('../src/composer/ComparisonSession');assert.ok(!sameGameplay(s.engines[0],s.engines[2]));s.dispose();console.log('PASS authored Lantern scene, independent stable/reward route policies, same-policy pair parity and separate export');
}
