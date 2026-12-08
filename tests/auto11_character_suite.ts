/** CHAR-33–38: deterministic curves, additive settings, and rendering isolation. */
import assert from 'node:assert/strict';
import {defaultPerformance,PERFORMANCE_CHANNELS,PERFORMANCE_SEQUENCES,samplePerformance} from '../src/composer/CharacterPerformance';
import {makePreset,validateWorld,changeField,WorldHistory} from '../src/composer/WorldConfig';
import {GameEngine} from '../src/engine/GameEngine';
import {LEVEL_DATABASE} from '../src/engine/LevelDatabase';
import {setupHeadlessEnv} from './mock_env';
import {gameplaySnapshot} from '../src/composer/ComparisonSession';
import {BEHAVIOR_SEQUENCES} from '../src/composer/BehaviorDirector';
const config=defaultPerformance();let samples=0;
for(const seq of PERFORMANCE_SEQUENCES){
 let last=samplePerformance(seq,0,config);
 for(let i=0;i<=100;i++){
  const frame=samplePerformance(seq,i/100,config);
  assert.deepEqual(frame,samplePerformance(seq,i/100,config));
  for(const key of PERFORMANCE_CHANNELS){assert.ok(Number.isFinite(frame[key]));assert.ok(Math.abs(frame[key])<=1.5);assert.ok(Math.abs(last[key]-frame[key])<.25);}
  last=frame;samples++;
 }
 if(seq!=='danger')assert.ok(Object.values(last).every(v=>v===0));
}
const disabled=defaultPerformance();disabled.enabled=false;assert.ok(Object.values(samplePerformance('celebration',.5,disabled)).every(v=>v===0));
assert.notEqual(samplePerformance('flight',.25,config).head,samplePerformance('flight',.25,config).base);
assert.ok(samplePerformance('flight',.25,config).head>0&&samplePerformance('flight',.6,config).head<0);
const world=makePreset('lattice'),old=structuredClone(world);delete (old.character as any).performance;
assert.deepEqual(validateWorld(old).character.performance,config);
assert.throws(()=>changeField(world,'character.performance.tracks.head.gain',2));
assert.throws(()=>changeField(world,'character.performance.tracks.head.lag',-.1));
assert.throws(()=>changeField(world,'character.performance.tracks.head.k3',Infinity));
const history=new WorldHistory(world),edited=changeField(world,'character.performance.tracks.head.gain',0);
history.apply(edited);assert.equal(history.current.character.performance.tracks.head.gain,0);assert.equal(history.undo().character.performance.tracks.head.gain,1);assert.equal(history.redo().character.performance.tracks.head.gain,0);
const env=setupHeadlessEnv(),e=new GameEngine(new env.MockCanvas() as any,LEVEL_DATABASE[0]);e.audio.setMuted(true);e.renderer.setWorld(world);
const before=gameplaySnapshot(e);
for(const seq of BEHAVIOR_SEQUENCES)for(const timeMs of [0,100,250,500,750,1000,1500]){
 e.renderer.setExpressionPreview({emotion:'calm',behavior:seq,timeMs});e.draw();
}
for(const event of ['launch','land','wrong','recover'] as const)for(const timeMs of [0,100,250,500,750,1000]){
 e.renderer.setExpressionPreview({emotion:'calm',event,timeMs});e.draw();
}
assert.deepEqual(gameplaySnapshot(e),before);e.renderer.setExpressionPreview(undefined);e.cleanup();
console.log(`PASS AUTO-11 character performance: ${samples} deterministic samples, bounded continuous channels, neutral endpoints, regional lag, migration/undo/validation, 94 isolated renderer rehearsals and gameplay invariance`);
