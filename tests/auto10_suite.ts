/** Deterministic character director, active pursuit recovery and route workload audit. */
import assert from 'node:assert/strict';
import {setupHeadlessEnv} from './mock_env';
import {GameEngine} from '../src/engine/GameEngine';
import {LEVEL_DATABASE} from '../src/engine/LevelDatabase';
import {MathChallengeEngine} from '../src/math/MathChallengeEngine';
import {SeedableMathRng} from '../src/math/MathRng';
import {threatAwareness,previewThreat,physicalUrgency} from '../src/composer/ThreatAwareness';
import {blobPose} from '../src/composer/BlobExpression';
import {BEHAVIOR_SEQUENCES,directBehavior,rehearseBehavior} from '../src/composer/BehaviorDirector';
import {PresentationTrack} from '../src/composer/PresentationTrack';
import {makePreset,validateWorld,changeField,FIELDS} from '../src/composer/WorldConfig';
import {gameplaySnapshot} from '../src/composer/ComparisonSession';
import {routeWorkload} from '../src/math/RouteDifficulty';
import {telemetry} from '../src/debug/DevelopmentTelemetry';
telemetry.setEnabled(false);const env=setupHeadlessEnv(),config=makePreset('lattice'),k=config.character;
const make=(i=0,seed='auto10')=>{const e=new GameEngine(new env.MockCanvas() as any,LEVEL_DATABASE[i],undefined,new MathChallengeEngine({rng:new SeedableMathRng(seed)}),()=>.5);e.audio.setMuted(true);e.onLevelComplete=()=>{};e.renderer.setWorld(config);return e;};
const tick=(e:GameEngine,n=1)=>{for(let i=0;i<n;i++){e.update(1/60);e.frameDecision();}};
const choose=(e:GameEngine,row:number)=>e.platformManager.platforms.find(p=>p.rowIdx===row&&p.isCorrect&&!p.shattered)!;
function land(e:GameEngine,row:number){const p=choose(e,row);assert.ok(p);let waits=0;while(!e.adventure!.safeJump(e,p)&&waits++<180)tick(e);assert.ok(e.adventure!.safeJump(e,p));e.executeJump(p);for(let i=0;i<120&&e.state.zyx.currentRow<row;i++)tick(e);assert.equal(e.state.zyx.currentRow,row);return p;}
{
 const e=make(),z=e.state.zyx,t=new PresentationTrack(),safe=previewThreat('none',5,5);const b=k.behavior;
 assert.equal(directBehavior(z,{...safe,idleSeconds:0},t,k).sequence,'idle');
 const observed=new Set<string>();for(let i=0;i<=120;i++){const a={...safe,idleSeconds:(b.curiosityDelayMs+b.idleCycleMs*i/120)/1000};const p=directBehavior(z,a,t,k);observed.add(p.sequence);assert.deepEqual(p,directBehavior(z,a,t,k));}
 for(const seq of ['curiosity','confusion','hesitation','determination'])assert.ok(observed.has(seq));
 t.signal('celebrate');t.advance(.3);assert.equal(directBehavior(z,safe,t,k).sequence,'celebration');
 assert.equal(directBehavior(z,previewThreat('support',.3,5),t,k).emotion,'frantic');
 t.signal('wrong');t.advance(.1);assert.equal(directBehavior(z,safe,t,k).sequence,'frustration');
 const memory=t.emotionalMemory(b.memoryMs);t.signal('collapse');assert.ok(t.emotionalMemory(b.memoryMs)>memory);t.advance(b.memoryMs/1000+1);assert.equal(t.emotionalMemory(b.memoryMs),0);t.reset();assert.equal(t.emotionalMemory(b.memoryMs),0);
 const before=gameplaySnapshot(e);let samples=0;
 for(const seq of BEHAVIOR_SEQUENCES){for(const ms of [0,100,300,500,750,1000,1800,5000]){const frame=rehearseBehavior(seq,ms,b,2);assert.ok(Object.values(frame).filter(v=>typeof v==='number').every(Number.isFinite));e.renderer.setExpressionPreview({emotion:'calm',timeMs:ms,behavior:seq});e.draw();samples++;}}
 assert.deepEqual(gameplaySnapshot(e),before);e.renderer.setExpressionPreview(undefined);e.cleanup();
 const old=structuredClone(config);delete (old.character as any).behavior;assert.deepEqual(validateWorld(old).character.behavior,b);assert.throws(()=>changeField(config,'character.behavior.memoryMs',1e9));assert.equal(changeField(config,'character.behavior.motionGain',1.4).character.behavior.motionGain,1.4);
 console.log(`PASS ${samples} isolated renderer samples; idle sequences, deterministic arbitration, threat preemption, decaying setback memory, migration and patch validation (${FIELDS.length} fields)`);
}
// No wave position overrides: natural initialization, advancement and normal death recovery.
let collapses=0,plasmaDeaths=0,reformed=0,completed=0;
for(let i=0;i<LEVEL_DATABASE.length;i++){
 const e=make(i,'auto10-natural-wave');e.enableAdventure('universe');const p=land(e,1),a=e.adventure!;assert.equal(a.support,p.id);const score=e.state.score,energy=a.energy,math=e.mathEngine.getCommittedState(),x=e.state.zyx.x,y=e.state.zyx.y;
 for(let c=0;c<2;c++){
  const waveBefore=e.state.wave!.y;let moved=false;
  for(let n=0;n<420&&e.state.status==='playing';n++){tick(e);if(e.state.wave!.y<waveBefore)moved=true;}
  assert.ok(moved,`Plasma never advanced ${i}/${c}`);assert.equal(e.state.status,'DYING');if(a.failure==='collapse')collapses++;else {assert.equal(e.state.deathType,'wave');plasmaDeaths++;}
  const wasCollapse=a.failure==='collapse';for(let n=0;n<360&&e.state.status==='DYING';n++)tick(e);
  assert.equal(e.state.status,'playing');assert.equal(a.support,p.id);assert.ok(!a.isCollapsed(p));assert.equal(a.remaining(),5);assert.equal(e.state.zyx.x,x);assert.equal(e.state.zyx.y,y);assert.equal(e.state.score,score);assert.equal(a.energy,energy);assert.deepEqual(e.mathEngine.getCommittedState(),math);if(wasCollapse){assert.equal(e.presentation.eventAge('supportReform'),0);reformed++;}e.draw();
 }
 land(e,2);assert.equal(e.state.score,score+1);completed++;e.cleanup();
}
assert.equal(collapses+plasmaDeaths,60);assert.ok(collapses>0);assert.equal(collapses,reformed);
console.log(`PASS natural active Plasma: ${completed} levels, ${collapses} collapses/reformations, ${plasmaDeaths} Plasma-first recoveries; no duplicate energy, math or score; subsequent jump committed`);
// Both actual clocks may compete; a stationary nearby hunter must not create panic.
{
 const e=make();e.enableAdventure('universe');land(e,1);const a=e.adventure!;const z=e.state.zyx;
 e.plasmaShield=0;e.state.wave!.y=z.y+e.config.wave.proximityCollisionDist+e.state.wave!.speed*.4;
 assert.equal(physicalUrgency(e).source,'plasma');assert.equal(directBehavior(z,threatAwareness(e),e.presentation,k).emotion,'frantic');
 e.plasmaShield=4;assert.ok(physicalUrgency(e).ratio>.6);e.state.wave!.y=z.y+5000;land(e,2);
 const h=a.hazards(e)[0];assert.ok(h);const x=z.x,y=z.y;z.x=h.x;z.y=h.y+44;a.energy=0;
 assert.equal(threatAwareness(e).airborneHazard,undefined);z.jumping=true;assert.ok(threatAwareness(e).airborneHazard);assert.equal(directBehavior(z,threatAwareness(e),e.presentation,k).emotion,'startled');
 a.energy=3;assert.equal(threatAwareness(e).airborneHazard,undefined);z.jumping=false;z.x=x;z.y=y;e.cleanup();
 console.log('PASS competing physical clocks, shield delay and airborne-only hunter awareness; no stationary panic from nearby hunter');
}
// Descriptive workload audit across both route policies. No correctness or reward hints enter the workload record.
let profiles=0,negative=0,regroup=0;const ops=new Set<string>();
for(let i=0;i<LEVEL_DATABASE.length;i++)for(const seed of ['profile-a','profile-b']){
 const e=make(i,seed);e.enableAdventure('universe');for(let row=1;row<=e.WIN_CONDITION;row++){
  const c=e.mathEngine.getChallengeForRow(row)!;for(const o of c.options){const w=routeWorkload(o,c,e.mathEngine.nextStateForOption(c,o.id));if(!w)continue;profiles++;if(w.negativeOperand)negative++;if(w.unitsRegrouping)regroup++;ops.add(w.operator);assert.ok(w.placeValueDigits>=1);assert.ok(!('reward' in w)&&!('correct' in w));}
  land(e,row);
 }assert.equal(e.state.status,'level_complete');e.cleanup();
}
assert.ok(profiles>0&&ops.size===2);console.log(`PASS ${profiles} route workload observations: ${negative} negative operands, ${regroup} units regrouping; descriptive audit only, not learner-calibrated`);
