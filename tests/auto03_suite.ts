import assert from 'node:assert/strict';
import {setupHeadlessEnv} from './mock_env';
import {GameEngine} from '../src/engine/GameEngine';
import {LEVEL_DATABASE} from '../src/engine/LevelDatabase';
import {MathChallengeEngine} from '../src/math/MathChallengeEngine';
import {SeedableMathRng} from '../src/math/MathRng';
import {BLOB_EMOTIONS,blobPose,EXPRESSION_LIBRARY} from '../src/composer/BlobExpression';
import {PresentationTrack} from '../src/composer/PresentationTrack';
import {sampleClip} from '../src/composer/ExpressionTimeline';
import {makePreset,validateWorld,applyPatch,changeField,FIELDS,WorldHistory} from '../src/composer/WorldConfig';
import {validPng,orderedLayers} from '../src/composer/LayerAssets';
import {adventureVariantFromSearch,hunterPosition} from '../src/adventure/AdventureRules';
import {gameplaySnapshot} from '../src/composer/ComparisonSession';
import {backingSize} from '../src/engine/CanvasSurface';
import {telemetry} from '../src/debug/DevelopmentTelemetry';
telemetry.setEnabled(false);
const env=setupHeadlessEnv();
const engine=(level=LEVEL_DATABASE[0],seed='auto03')=>{const e=new GameEngine(new env.MockCanvas() as any,level,undefined,new MathChallengeEngine({rng:new SeedableMathRng(seed)}),()=>.5);e.audio.setMuted(true);e.onLevelComplete=()=>{};return e;};
const step=(e:GameEngine,n:number)=>{for(let i=0;i<n;i++){e.update(1/60);e.frameDecision();}};
const correct=(e:GameEngine)=>e.platformManager.platforms.find(p=>p.rowIdx===e.state.zyx.currentRow+1&&p.isCorrect&&!p.shattered)!;
const world=makePreset('lattice');
{
 const e=engine();e.renderer.setWorld(world);const initial=gameplaySnapshot(e);const track=new PresentationTrack();
 assert.equal(BLOB_EMOTIONS.length,12);assert.equal(new Set(Object.values(EXPRESSION_LIBRARY).map(v=>JSON.stringify(v))).size,12);
 for(const emotion of BLOB_EMOTIONS){for(const timeMs of [0,250,2720,2800,5100]){const p=blobPose(e.state.zyx,1,track,world,{emotion,timeMs});assert.equal(p.emotion,emotion);for(const value of Object.values(p))if(typeof value==='number')assert.ok(Number.isFinite(value));e.renderer.setExpressionPreview({emotion,timeMs});e.draw();}}
 assert.deepEqual(gameplaySnapshot(e),initial,'Studio expression preview must not mutate simulation');
 const p=blobPose(e.state.zyx,1,track,world,{emotion:'calm',timeMs:2800+75});assert.notEqual(p.eyeLeft,p.eyeRight);
 const patch={schema:'jumpmath-world-patch/v1',changes:[{op:'set',path:'timeline.land.curve.enabled',value:true},{op:'set',path:'timeline.land.curve.k2',value:-.5}]};
 const edit=applyPatch(world,patch);assert.equal(sampleClip(edit.timeline.land,210),-.5);assert.equal(sampleClip(edit.timeline.land,420),0);assert.equal(world.timeline.land.curve?.enabled,false);
 const legacy=JSON.parse(JSON.stringify(world));delete legacy.extraLayers;for(const clip of Object.values(legacy.timeline) as any[])delete clip.curve;assert.equal(validateWorld(legacy).timeline.land.curve?.enabled,false);
 e.cleanup();
}
console.log('PASS: 12 distinct expressions, 60 real renderer poses, independent blink, no gameplay mutation, editable authored curves and old-world migration');
{
 const a=makePreset('garden'),b=makePreset('observatory');assert.notDeepEqual(a.extraLayers,b.extraLayers);assert.equal(orderedLayers(a.extraLayers).length,2);
 const edit=changeField(a,'extraLayers.b.order',0);const edit2=changeField(edit,'extraLayers.a.order',5);assert.equal(orderedLayers(edit2.extraLayers)[0].id,'b');
 const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+W83sAAAAASUVORK5CYII=';
 assert.ok(validPng(png));assert.ok(!validPng('https://example.com/a.png'));assert.ok(!validPng('data:image/svg+xml;base64,AAAA'));assert.ok(!validPng(png+'x'.repeat(10000)));
 const raw=atob(png.slice(22));const oversized='data:image/png;base64,'+btoa(raw.slice(0,16)+'\x00\x01\x00\x00'+raw.slice(20));assert.ok(!validPng(oversized));
 const asset=changeField(a,'extraLayers.a.png',png);assert.deepEqual(validateWorld(JSON.parse(JSON.stringify(asset))),asset);const h=new WorldHistory(a);h.apply(asset);assert.deepEqual(h.undo(),a);assert.deepEqual(h.redo(),asset);
 assert.throws(()=>changeField(a,'extraLayers.a.png','javascript:bad'));assert.throws(()=>changeField(a,'wave.speed',1));
 const e=engine();e.renderer.setWorld(a);e.draw();e.renderer.setWorld(b);e.draw();e.cleanup();
 assert.ok(backingSize(500,800,1000,1600,2,.85).width<=425);assert.equal(backingSize(500,800,1000,1600,2).width,1000);
 console.log(`PASS: ${FIELDS.length} fields; new worlds, deterministic layer order, bounded PNG validation, undo/redo and preview scale budget`);
}
assert.equal(adventureVariantFromSearch('?adventure=2'),undefined);assert.equal(adventureVariantFromSearch('?reviewMode=1&adventure=2'),'living');assert.equal(adventureVariantFromSearch('?reviewMode=1&adventure=1'),'classic');
for(const path of ['ellipse','figure-eight','patrol'] as const){assert.deepEqual(hunterPosition(path,0),hunterPosition(path,0));assert.notDeepEqual(hunterPosition(path,0),hunterPosition(path,1));}
let tracking=0,commits=0,powers=0,encounters=0,suppressed=0;
for(const level of LEVEL_DATABASE){const e=engine(level);e.enableAdventure('living');e.state.wave!.y=10000;const a=e.adventure!;
 const first=correct(e);assert.ok(a.hasGem(first,0));const options=e.platformManager.platforms.filter(p=>p.rowIdx===1);assert.equal(options.filter(p=>a.hasGem(p,0)).length,3);
 e.executeJump(first);step(e,60);assert.equal(e.state.zyx.currentRow,1);assert.equal(a.energy,1);assert.equal(a.collected,1);assert.equal(a.hasGem(first,1),false);assert.equal(a.stabilize(e),false);
 const next=correct(e),start={x:next.x,y:next.y};e.executeJump(next);step(e,8);assert.ok(e.state.zyx.jumping);assert.ok(Math.hypot(next.x-start.x,next.y-start.y)>.01);assert.deepEqual(e.state.zyx.target,{x:next.x,y:next.y});step(e,52);assert.equal(e.state.zyx.currentRow,2);assert.equal(e.state.zyx.x,next.x);assert.equal(e.state.zyx.y,next.y);assert.equal(a.energy,2);tracking++;
 const third=correct(e);if(!a.orbiter(e))suppressed++;else{let found=false;for(let i=0;i<220;i++){if(a.safeJump(e,third)){found=true;break;}step(e,1);}assert.ok(found,level.id);encounters++;}
 e.executeJump(third);step(e,60);assert.equal(e.state.zyx.currentRow,3,level.id);assert.equal(a.collected,3);assert.equal(a.failures,0);
 e.executeJump(correct(e));step(e,60);assert.equal(e.state.zyx.currentRow,4);assert.equal(a.collected,4);assert.ok(a.support);const old=a.remaining()!;const energy=a.energy;assert.ok(a.stabilize(e));assert.equal(a.energy,energy-2);assert.equal(a.remaining(),old+2);assert.equal(a.stabilizerUses,1);assert.equal(a.stabilize(e),false);powers++;
 assert.equal(e.state.score,4);commits++;e.draw();e.cleanup();
}
console.log(`PASS: ${tracking} actual moving-target flights and landings, ${commits} four-row math progressions, ${powers} one-use power purchases, ${encounters} safe hunter windows / ${suppressed} suppressions`);
// Complete the remaining encounter patterns on representative levels with no artificial math changes.
let fullRoutes=0;const seenPaths=new Set<string>();
for(const level of [LEVEL_DATABASE[0],LEVEL_DATABASE[5],LEVEL_DATABASE[12],LEVEL_DATABASE[26],LEVEL_DATABASE[29]]){
 const e=engine(level,'full-route');e.enableAdventure('living');e.state.wave!.y=10000;const a=e.adventure!;
 for(let row=1;row<=e.WIN_CONDITION;row++){
  const p=correct(e);assert.ok(p,`${level.id} row ${row}`);if(a.orbiter(e)){seenPaths.add(a.hunterPath(row));let found=false;for(let i=0;i<220;i++){if(a.safeJump(e,p)){found=true;break;}step(e,1);}assert.ok(found,`${level.id} row ${row}`);}
  e.executeJump(p);for(let i=0;i<120&&e.state.zyx.currentRow<row;i++)step(e,1);assert.equal(e.state.zyx.currentRow,row,`${level.id} row ${row}`);step(e,15);
 }
 assert.equal(e.state.score,e.WIN_CONDITION);assert.equal(a.collected,e.WIN_CONDITION);assert.equal(a.failures,0);e.cleanup();fullRoutes++;
}
assert.deepEqual([...seenPaths].sort(),['ellipse','figure-eight','patrol']);console.log(`PASS: ${fullRoutes} complete levels through all three actual hunter trajectories`);
