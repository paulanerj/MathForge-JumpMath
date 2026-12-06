import assert from 'node:assert/strict';
import {setupHeadlessEnv} from './mock_env';
import {GameEngine} from '../src/engine/GameEngine';
import {LEVEL_DATABASE} from '../src/engine/LevelDatabase';
import {MathChallengeEngine} from '../src/math/MathChallengeEngine';
import {SeedableMathRng} from '../src/math/MathRng';
import {makePreset,validateWorld,applyPatch,changeField} from '../src/composer/WorldConfig';
import {blobPose} from '../src/composer/BlobExpression';
import {sampleClip} from '../src/composer/ExpressionTimeline';
import {PresentationTrack} from '../src/composer/PresentationTrack';
import {backingSize,registerCanvas,logicalSize} from '../src/engine/CanvasSurface';
import {clientToCanvasCoords} from '../src/engine/PlatformHitGeometry';
import {ADVENTURE_RULES,adventureFromSearch} from '../src/adventure/AdventureRules';
import {telemetry} from '../src/debug/DevelopmentTelemetry';
telemetry.setEnabled(false);
const env=setupHeadlessEnv();const world=makePreset('lattice');
const makeEngine=(level=LEVEL_DATABASE[0],seed='auto02')=>{const e=new GameEngine(new env.MockCanvas() as any,level,undefined,new MathChallengeEngine({rng:new SeedableMathRng(seed)}),()=>.5);e.audio.setMuted(true);e.onLevelComplete=()=>{};return e;};
const step=(e:GameEngine,n:number)=>{for(let i=0;i<n;i++){e.update(1/60);e.frameDecision();}};
const correct=(e:GameEngine)=>e.platformManager.platforms.find(p=>p.rowIdx===e.state.zyx.currentRow+1&&p.isCorrect)!;
{
 const e=makeEngine();const p=e.state.zyx,track=new PresentationTrack();assert.equal(world.character.asset,'expressive');
 assert.equal(blobPose(p,1,track,world).emotion,'calm');assert.equal(blobPose(p,.6,track,world).emotion,'concerned');assert.equal(blobPose(p,.35,track,world).emotion,'panic');assert.equal(blobPose(p,.2,track,world).emotion,'frantic');
 assert.ok(blobPose(p,.2,track,world).mouthOpen>blobPose(p,.35,track,world).mouthOpen);
 track.signal('wrong');assert.equal(blobPose(p,1,track,world).emotion,'startled');track.advance(1);track.signal('recover');assert.equal(blobPose(p,1,track,world).emotion,'recovering');
 assert.equal(sampleClip({delayMs:100,durationMs:200,amplitude:1,easing:'linear'},99),0);assert.equal(sampleClip({delayMs:100,durationMs:200,amplitude:1,easing:'linear'},200),.5);assert.equal(sampleClip({delayMs:100,durationMs:200,amplitude:1,easing:'linear'},300),0);
 const old=JSON.parse(JSON.stringify(world));delete old.timeline;delete old.scenery;delete old.interface;for(const k of ['worryAt','panicAt','franticAt','blinkMs','mouth','bodyWave','gaze'])delete old.character[k];assert.equal(validateWorld(old).character.franticAt,.2);
 assert.throws(()=>applyPatch(world,{schema:'jumpmath-world-patch/v1',changes:[{op:'set',path:'scenery.far.asset',value:'javascript:bad'}]}));assert.throws(()=>changeField(world,'character.worryAt',.1));
 e.renderer.setWorld(world);for(const ratio of [1,.6,.5,.35,.2,.05]){e.state.timeLeft=ratio*10;e.draw();}e.cleanup();
}
console.log('PASS: expressive original blob stages, clip boundaries, legacy config migration, rendering finite, invalid assets rejected');
{
 const canvas=new env.MockCanvas() as any;registerCanvas(canvas);canvas.setBoundingRect(5,9,390,780);canvas.width=780;canvas.height=1248;
 assert.deepEqual(logicalSize(canvas),{width:500,height:800});const p=clientToCanvasCoords(canvas,200,399);assert.ok(Math.abs(p.lx-250)<1e-9&&Math.abs(p.ly-400)<1e-9);
 for(const [w,h,d] of [[320,640,1],[390,844,3],[768,1024,2],[844,390,3],[500,800,1]]){const b=backingSize(500,800,w,h,d);assert.equal(b.width/b.height,5/8);assert.ok(b.width<=1000);}
}
console.log('PASS: logical/backing store isolation, five viewport/DPR combinations, letterbox center');
assert.equal(adventureFromSearch('?adventure=1'),false);assert.equal(adventureFromSearch('?reviewMode=1&adventure=1'),true);
let safe=0,suppressed=0,moving=0,collapse=0,energy=0;
for(const level of LEVEL_DATABASE){const e=makeEngine(level);e.enableAdventure();e.state.wave!.y=10000;const a=e.adventure!;
 e.executeJump(correct(e));step(e,60);assert.equal(e.state.zyx.currentRow,1);assert.equal(a.energy,1);assert.ok(a.support?.startsWith('r1_'));
 assert.ok(a.remaining()!>4);const next=correct(e),before={x:next.x,y:next.y};step(e,10);assert.ok(Math.hypot(next.x-before.x,next.y-before.y)>.01);moving++;
 const locked={x:next.x,y:next.y};e.executeJump(next);step(e,60);assert.equal(e.state.zyx.currentRow,2);assert.equal(e.state.zyx.x,locked.x);assert.equal(e.state.zyx.y,locked.y);assert.equal(a.energy,2);energy++;
 const third=correct(e);if(!a.orbiter(e)){suppressed++;}else{let found=false;for(let i=0;i<220;i++){if(a.safeJump(e,third)){found=true;break;}step(e,1);}assert.ok(found,level.id);safe++;}
 e.executeJump(third);step(e,60);assert.equal(e.state.zyx.currentRow,3,level.id);assert.equal(a.energy,3);assert.equal(a.failures,0);e.cleanup();
 const b=makeEngine(level,'collapse');b.enableAdventure();b.state.wave!.y=10000;b.executeJump(correct(b));step(b,60);const value=b.mathEngine.getCommittedState(),score=b.state.score;for(let i=0;i<320&&b.adventure!.failures===0;i++)step(b,1);assert.equal(b.adventure!.failures,1);assert.equal(b.adventure!.failure,'collapse');assert.equal(b.state.status,'DYING');step(b,150);assert.equal(b.state.status,'playing');assert.equal(b.state.zyx.currentRow,1);assert.equal(b.mathEngine.getCommittedState(),value);assert.equal(b.state.score,score);assert.equal(b.adventure!.energy,1);collapse++;b.cleanup();
}
console.log(`PASS: ${moving} moving target/locked landing checks; ${safe} reachable hazard windows / ${suppressed} safety suppressions; ${collapse} breakaway recoveries; ${energy} energy ledgers across 30 levels`);
// Force an actual encounter contact at a known collision point, without resolving math.
{
 const e=makeEngine();e.enableAdventure();e.state.wave!.y=10000;for(let j=0;j<2;j++){e.executeJump(correct(e));step(e,60);}const a=e.adventure!;const committed=e.mathEngine.getCommittedState(),score=e.state.score;const p=correct(e);e.executeJump(p);const o=a.orbiter(e)!;assert.ok(o);e.state.zyx.x=o.x;e.state.zyx.y=o.y+44;assert.equal(a.contact(e),true);assert.equal(e.state.status,'DYING');assert.equal(e.mathEngine.getCommittedState(),committed);assert.equal(e.state.score,score);step(e,180);assert.equal(e.state.zyx.currentRow,2);assert.equal(e.state.zyx.val,committed);assert.equal(a.energy,2);e.cleanup();
 const shield=makeEngine();shield.enableAdventure();shield.state.wave!.y=10000;for(let j=0;j<2;j++){shield.executeJump(correct(shield));step(shield,60);}const sa=shield.adventure!;sa.energy=ADVENTURE_RULES.shieldCost;shield.executeJump(correct(shield));const so=sa.orbiter(shield)!;shield.state.zyx.x=so.x;shield.state.zyx.y=so.y+44;assert.equal(sa.contact(shield),false);assert.equal(sa.shieldHits,1);assert.equal(sa.energy,0);assert.equal(sa.contact(shield),false);shield.cleanup();
}
console.log('PASS: collision prevents incorrect math commitment; shield absorbs contact once; checkpoint recovery preserves committed operand');
