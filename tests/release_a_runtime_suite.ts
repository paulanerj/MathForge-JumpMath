/** Executable tests for the new interactive paths, not the historical direct-step oracle. */
import assert from 'node:assert/strict';
import { setupHeadlessEnv } from './mock_env';
import { GameEngine } from '../src/engine/GameEngine';
import { LEVEL_DATABASE } from '../src/engine/LevelDatabase';
import { MathChallengeEngine } from '../src/math/MathChallengeEngine';
import { SeedableMathRng } from '../src/math/MathRng';
import { getPlatformVisualBounds,clientToCanvasCoords,testPlatformHit } from '../src/engine/PlatformHitGeometry';
import { frameAction } from '../src/engine/ActionFraming';
import { realmForLevel } from '../src/visual/realms';
import { FrameProfiler } from '../src/debug/FrameProfiler';
import { bindCanvasInput } from '../src/engine/CanvasInput';
import { telemetry } from '../src/debug/DevelopmentTelemetry';
import { SoundEngine } from '../src/audio/SoundEngine';
import { normalizeProgress, normalizePlasmaTuning, updateCompletionCounters } from '../src/session/StoredSettings';
import { CAMPAIGN_SECTORS } from '../src/engine/LevelDatabase';

telemetry.setEnabled(false);
const rates=[30,60,90,120];
function runAt(hz:number,wrong=false){
  const env=setupHeadlessEnv();
  const canvas=new env.MockCanvas() as unknown as HTMLCanvasElement;
  const engine=new GameEngine(canvas,LEVEL_DATABASE[0],undefined,new MathChallengeEngine({rng:new SeedableMathRng(9921)}));
  engine.start();
  const base=engine.lastTime;
  let frame=0;
  const advance=(seconds:number)=>{const n=Math.round(seconds*hz);for(let i=0;i<n;i++)env.stepRaf(base+(++frame)*1000/hz);};
  advance(.5);
  const target=engine.platformManager.platforms.find(p=>p.rowIdx===1&&p.isCorrect!==wrong)!;
  const view=engine.renderer.lastWorldProjection!;
  engine.handleRenderedInput(target.x+250-view.x+view.shakeX,target.y+400-view.y+view.shakeY);
  assert.equal(engine.targetPlatform,target);
  advance(2);
  // Exercise a real hitstop on the live loop, not manually decrementing a counter.
  engine.fireImpact(4,1,2,0);
  advance(.5);
  const result={row:engine.state.zyx.currentRow,score:engine.state.score,val:engine.state.zyx.val,committed:engine.mathEngine.getCommittedState(),x:engine.state.zyx.x,y:engine.state.zyx.y,time:engine.state.timeLeft,wave:engine.state.wave!.y,cameraX:engine.camera.x,cameraY:engine.camera.y,hitstop:engine.state.hitstop};
  assert.equal(result.row,wrong?0:1);
  engine.cleanup();assert.equal(env.getActiveRafCount(),0);
  return result;
}
for(const wrong of [false,true]) {
  const reference=runAt(60,wrong);
  for(const hz of rates) assert.deepEqual(runAt(hz,wrong),reference,`live loop differs at ${hz}Hz, wrong=${wrong}`);
}
console.log('PASS: actual live-loop correct/wrong/hitstop state identical at 30/60/90/120Hz.');

let framed=0, selected=0;
for(const schema of LEVEL_DATABASE){
  const env=setupHeadlessEnv();const c=new env.MockCanvas();c.setBoundingRect(20,40,390,844);
  const engine=new GameEngine(c as unknown as HTMLCanvasElement,schema,undefined,new MathChallengeEngine({rng:new SeedableMathRng(778)}));
  engine.start();const base=engine.lastTime;let tick=0;
  const step=()=>env.stepRaf(base+(++tick)*1000/60);
  for(let row=1;row<=8;row++){
    step();const z=engine.state.zyx;
    assert.equal(z.currentRow,row-1);
    const view=engine.renderer.lastWorldProjection!;const shape=realmForLevel(schema.theme).platform;
    const candidates=engine.platformManager.platforms.filter(p=>p.rowIdx===row&&!p.shattered);
    assert.equal(candidates.length,3);
    const wave=engine.state.wave!.y;
    const result=frameAction(engine.camera,c,engine.platformManager.platforms,shape,z);
    assert.equal(result.fits,true);assert.equal(engine.state.wave!.y,wave);
    for(const p of candidates){
      const b=getPlatformVisualBounds(p,shape);
      assert.ok(b.minX+250-view.x>=0 && b.maxX+250-view.x<=500,`${schema.id} ${row} horizontal clipping`);
      assert.ok(b.minY+400-view.y>=0 && b.maxY+400-view.y<=800,`${schema.id} ${row} vertical clipping`);
      framed++;
    }
    const p=candidates.find(p=>p.isCorrect)!;
    // The rendered transform includes actual shake. Tap a visible side of the body, not its numeral.
    const b=getPlatformVisualBounds(p,shape);
    const side=p.x+(b.maxX-p.x)*.65;
    assert.ok(testPlatformHit(side,p.y,p,shape,0).isInsideVisualBody);
    const sx=side+250-view.x+view.shakeX,sy=p.y+400-view.y+view.shakeY;
    const scale=390/500;
    engine.handleRenderedInput(20+sx*scale,40+(844-800*scale)/2+sy*scale);
    assert.equal(engine.targetPlatform,p);assert.equal(z.jumping,true);
    selected++;
    for(let i=0;i<100&&z.jumping;i++)step();
    assert.equal(z.currentRow,row,`${schema.id} row ${row} failed commit`);
  }
  engine.cleanup();assert.equal(env.getActiveRafCount(),0);
}
assert.equal(framed,720);assert.equal(selected,240);
console.log(`PASS: ${framed} complete actionable bodies and ${selected} real rendered edge selections across all 30 levels.`);

{
  const env=setupHeadlessEnv();const c=new env.MockCanvas();c.setBoundingRect(0,0,390,844);
  assert.equal(clientToCanvasCoords(c as any,100,20).inBounds,false);
  const engine=new GameEngine(c as any,LEVEL_DATABASE[0]);
  engine.start();engine.profiler.enabled=true;
  const base=engine.lastTime;env.stepRaf(base+1000/60);
  const row=engine.state.zyx.currentRow,wave=engine.state.wave!.y;
  engine.handleRenderedInput(100,20);assert.equal(engine.state.zyx.jumping,false);
  engine.setCalibrationFrozen(true);env.stepRaf(base+1000);assert.equal(engine.state.wave!.y,wave);assert.equal(engine.state.zyx.currentRow,row);
  engine.setCalibrationFrozen(false);const resumed=engine.lastTime;env.stepRaf(resumed+1000/60);
  assert.ok(Math.abs(wave-engine.state.wave!.y-engine.state.wave!.speed/60)<1e-8);
  const snapshot=engine.profiler.snapshot();assert.ok(snapshot.samples>=1);
  engine.audio.init();const context=engine.audio.ctx!;
  engine.cleanup();engine.cleanup();assert.equal(engine.audio.ctx,null);assert.equal(context.state,'closed');assert.equal(env.getActiveRafCount(),0);
  engine.start();assert.equal(env.getActiveRafCount(),1);engine.cleanup();
}
console.log('PASS: letterbox rejection, freeze/resume without catch-up, repeatable RAF and audio cleanup.');
{
  const env=setupHeadlessEnv();const audio=new SoundEngine();audio.setMuted(true);audio.init();
  assert.equal((audio as any).master.gain.value,0);const first=audio.ctx;audio.dispose();audio.init();assert.notEqual(audio.ctx,first);audio.dispose();
  const p=new FrameProfiler();p.enabled=true;for(let i=0;i<450;i++)p.record({intervalMs:1000/60,updateMs:2,renderMs:3,steps:1,droppedSeconds:0});
  assert.equal(p.snapshot().samples,300);assert.ok(Math.abs(p.snapshot().fps-60)<1e-9);assert.equal(p.snapshot().renderP95Ms,3);
  p.enabled=false;p.record({intervalMs:1000,updateMs:0,renderMs:0,steps:0,droppedSeconds:0});assert.equal(p.snapshot().longFrames,0);
}
console.log('PASS: muted graph initialization, disposal/recreation, bounded opt-in profiler.');
{
  const surface=new EventTarget() as any;
  surface.setPointerCapture=()=>{};surface.releasePointerCapture=()=>{};
  const observed:number[][]=[];const stop=bindCanvasInput(surface,(x,y)=>observed.push([x,y]));
  const fire=(type:string,id:number,primary=true)=>{const e=new Event(type);Object.assign(e,{pointerId:id,isPrimary:primary,button:0,clientX:11,clientY:22});surface.dispatchEvent(e);};
  fire('pointerdown',1);fire('pointerup',1);fire('pointerup',1);assert.deepEqual(observed,[[11,22]]);
  fire('pointerdown',2);fire('pointercancel',2);fire('pointerup',2);fire('pointerdown',3,false);fire('pointerup',3,false);assert.equal(observed.length,1);
  stop();fire('pointerdown',4);fire('pointerup',4);assert.equal(observed.length,1);
}
console.log('PASS: single pointer activation, cancellation, secondary pointer rejection, listener removal.');
{
  const p=normalizeProgress({sectorsCleared:'bad',highScore:-99,totalGames:NaN,resumeSectorId:'bogus',resumeLevelIndex:1000,lastSession:[]});
  assert.deepEqual(p.sectorsCleared,[]);assert.equal(p.highScore,0);assert.equal(p.totalGames,0);assert.equal(p.resumeLevelIndex,0);assert.equal(p.lastSession,null);
  const id=CAMPAIGN_SECTORS[0].id;
  const valid=normalizeProgress({sectorsCleared:[id,id,'bad'],resumeSectorId:id,resumeLevelIndex:2,highScore:10});
  assert.deepEqual(valid.sectorsCleared,[id]);assert.equal(valid.resumeLevelIndex,2);assert.equal(valid.highScore,10);
  assert.deepEqual(normalizePlasmaTuning({entranceDelaySeconds:-1,verticalSpeed:999}),{entranceDelaySeconds:.5,verticalSpeed:80});
  assert.deepEqual(normalizePlasmaTuning({entranceDelaySeconds:NaN,verticalSpeed:'80'}),{entranceDelaySeconds:2.5,verticalSpeed:28});
  const next=updateCompletionCounters(valid,20,5,{score:10,combo:3,correct:10},123);
  assert.equal(next.highScore,20);assert.equal(next.totalGames,1);assert.equal(next.totalCorrect,10);assert.equal(next.bestCombo,5);
}
console.log('PASS: storage corruption guards, saved tuning bounds, completion score not counted twice.');
console.log('RELEASE A LIVE RUNTIME SUITE PASSED');
