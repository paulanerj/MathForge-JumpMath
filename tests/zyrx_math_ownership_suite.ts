import assert from 'node:assert/strict';
import {MathChallengeEngine} from '../src/math/MathChallengeEngine';
import {SeedableMathRng} from '../src/math/MathRng';
import {MathModeRegistry} from '../src/math/MathModeRegistry';
import {ownMathRecord} from '../src/math/OwnedMathRecord';
import {LEVEL_DATABASE} from '../src/engine/LevelDatabase';
import {resolveLandingMath,landingOperand} from '../src/engine/LandingTransaction';
import {jumpArcPhase,linearFlight,bounceArc} from '../src/engine/PhysicalMotion';
import {advancePlasma,plasmaHeat} from '../src/engine/PlasmaSimulation';
import {advanceHostClock} from '../src/engine/HostClock';
import {FixedStepClock} from '../src/engine/FixedStepClock';
import type {Platform} from '../src/types';
const schema=LEVEL_DATABASE[0];
const engine=new MathChallengeEngine({registry:new MathModeRegistry(),rng:new SeedableMathRng('owned-math')});
engine.initializeSession(schema,6);
let commits=0,replays=0;
for(let row=1;row<=500;row++){
 const c=engine.getChallengeForRow(row)??engine.generateChallengeForRow(schema,row);
 assert.ok(Object.isFrozen(c)&&Object.isFrozen(c.options)&&Object.isFrozen(c.options[0])&&Object.isFrozen(c.prompt)&&Object.isFrozen(c.metadata));
 const before=engine.getCommittedState();
 const good=c.options.find(o=>o.isCorrect)!,bad=c.options.find(o=>!o.isCorrect)!;
 const platform=(optionId:string):Platform=>({id:'p'+row,rowIdx:row,x:0,y:0,width:120,height:50,val:0,isCorrect:true,challengeId:c.id,optionId});
 assert.equal(resolveLandingMath(engine,platform(bad.id),false,false).correct,false);
 assert.equal(engine.getCommittedState(),before);
 const decision=resolveLandingMath(engine,platform(good.id),false,false);
 assert.ok(decision.correct&&!decision.replay);
 decision.result!.correct=false;
 const cached=engine.resolveAnswer(c.id,good.id);
 assert.ok(cached.correct&&cached.alreadyResolved);commits++;
 const replay=resolveLandingMath(engine,platform(bad.id),true,false);
 assert.ok(!replay.correct&&replay.replay);
 assert.equal(landingOperand(engine,platform(good.id),true),c.sequenceStateAfter);replays++;
 engine.pruneChallengesBeforeRow(Math.max(1,row-3));
 const counts=engine.retentionCounts();
 assert.ok(counts.active<=9&&counts.active===counts.rows&&counts.rows===counts.rowIndex);
 assert.equal(counts.resolved,row);assert.equal(counts.cached,row);
}
engine.reset();assert.deepEqual(engine.retentionCounts(),{active:0,rows:0,rowIndex:0,resolved:0,cached:0,committedRow:0});
const source={values:[{n:3}]},owned=ownMathRecord(source);source.values[0].n=9;assert.equal(owned.values[0].n,3);assert.ok(Object.isFrozen(owned.values[0]));
for(let i=0;i<=1000;i++){
 const t=i/1000,expected=t<.2?t/.2*.5:t<.7?.5:.5+((t-.7)/(1-.7))*.5;
 assert.equal(jumpArcPhase(t,.2,.7),expected);assert.deepEqual(linearFlight({x:0,y:10},{x:20,y:-10},t),{x:20*t,y:10-20*t});assert.equal(bounceArc(t),Math.sin(t*Math.PI));
}
assert.deepEqual(advancePlasma({y:100,speed:60,hit:false},true,0,1/60,1/60,90,9),{shield:0,advance:true,y:99,hit:true});
assert.equal(advancePlasma({y:100,speed:60,hit:false},true,.1,1/60,1/60,90,9).advance,false);
assert.equal(plasmaHeat(15,0,5,20),.5);
const clock=new FixedStepClock();let ticks=0;advanceHostClock(clock,1/120,.1,true,()=>ticks++);advanceHostClock(clock,100,.1,false,()=>ticks++);advanceHostClock(clock,1/120,.1,true,()=>ticks++);assert.equal(ticks,0);advanceHostClock(clock,1/120,.1,true,()=>ticks++);assert.equal(ticks,1);
console.log('PASS ZYRX math ownership: '+commits+' authoritative commits, '+replays+' incorrect earned-row regrades, 500 pruning/retention checks, 1001 motion samples, snapshot and clock isolation');
