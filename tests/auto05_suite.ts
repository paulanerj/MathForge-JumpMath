/** AUTO-05 qualification: authored presentation never owns arithmetic or physical Plasma. */
import assert from 'node:assert/strict';
import {setupHeadlessEnv} from './mock_env';
import {GameEngine} from '../src/engine/GameEngine';
import {LEVEL_DATABASE,CAMPAIGN_SECTORS} from '../src/engine/LevelDatabase';
import {MathChallengeEngine} from '../src/math/MathChallengeEngine';
import {SeedableMathRng} from '../src/math/MathRng';
import {makePreset,validateWorld,changeField,FIELDS} from '../src/composer/WorldConfig';
import {sampleMotion,defaultMotionTracks} from '../src/composer/MotionTracks';
import {blobPose} from '../src/composer/BlobExpression';
import {gameplaySnapshot} from '../src/composer/ComparisonSession';
import {SceneHistory,loadScenePresets,saveScenePreset} from '../src/composer/SceneHistory';
import {emptyScene,defaultNode} from '../src/composer/ScenePackage';
import {normalizeProgress} from '../src/session/StoredSettings';
import {adventureVariantFromSearch} from '../src/adventure/AdventureRules';
import {telemetry} from '../src/debug/DevelopmentTelemetry';
telemetry.setEnabled(false);const env=setupHeadlessEnv();
function make(level=LEVEL_DATABASE[0],seed='expedition'){const e=new GameEngine(new env.MockCanvas() as any,level,undefined,new MathChallengeEngine({rng:new SeedableMathRng(seed)}),()=>.5);e.enableAdventure('expedition');e.audio.setMuted(true);e.onLevelComplete=()=>{};return e;}
const step=(e:GameEngine,n:number)=>{for(let i=0;i<n;i++){e.update(1/60);e.frameDecision();}};
const options=(e:GameEngine)=>e.platformManager.platforms.filter(p=>p.rowIdx===e.state.zyx.currentRow+1&&!p.shattered);
const target=(e:GameEngine)=>options(e).find(p=>p.isCorrect)!;
{
 const v=makePreset('lattice'),old=JSON.parse(JSON.stringify(v));delete old.motionTracks;delete old.material.labelStyle;delete old.material.labelOutline;const migrated=validateWorld(old);assert.equal(migrated.material.labelStyle,'legacy');assert.equal(migrated.motionTracks.launchHead.enabled,false);assert.equal(v.material.labelStyle,'engraved');
 const e=make(),before=gameplaySnapshot(e);e.renderer.setWorld(v);for(const event of ['launch','land','wrong','recover'] as const)for(let timeMs=0;timeMs<=600;timeMs+=30){const preview={emotion:'calm' as const,event,timeMs};e.renderer.setExpressionPreview(preview);e.draw();const pose=blobPose(e.state.zyx,.1,e.presentation,v,preview);assert.ok(Object.values(pose).every(x=>typeof x!=='number'||Number.isFinite(x)));}assert.deepEqual(gameplaySnapshot(e),before);
 const c=defaultMotionTracks(true);assert.equal(sampleMotion(c.launchHead,.25),1);assert.equal(sampleMotion(c.launchHead,.5),-.85);assert.throws(()=>changeField(v,'motionTracks.launchHead.k1',2));e.cleanup();
 console.log(`PASS: ${FIELDS.length} fields, legacy migration, 84 clip renders and independent authored channels`);
}
{
 const history=new SceneHistory(emptyScene());const a={...emptyScene(),nodes:[defaultNode('group')]};history.apply(a);history.apply({...a,nodes:[...a.nodes,defaultNode('second')]});assert.equal(history.undo().nodes.length,1);assert.equal(history.redo().nodes.length,2);history.undo();history.apply(emptyScene());assert.equal(history.canRedo,false);assert.throws(()=>history.apply({...a,nodes:[{...a.nodes[0],parent:'group'}]}));assert.equal(history.current.nodes.length,0);
 const memory=new Map<string,string>(),store={getItem:(k:string)=>memory.get(k)??null,setItem:(k:string,v:string)=>memory.set(k,v)};saveScenePreset(store,'Named scene',a);assert.deepEqual(loadScenePresets(store)['Named scene'],a);assert.throws(()=>saveScenePreset(store,'',a));
 const sector=CAMPAIGN_SECTORS[0],progress=normalizeProgress({sectorsCleared:[sector.id],restoredLevels:[LEVEL_DATABASE[7].id,'bad',LEVEL_DATABASE[7].id]});assert.equal(progress.restoredLevels.length,6);assert.equal(normalizeProgress(JSON.parse(JSON.stringify(progress))).restoredLevels.length,6);
 console.log('PASS: scene transaction history, preset reload and migration of campaign restoration');
}
assert.equal(adventureVariantFromSearch('?adventure=4'),undefined);assert.equal(adventureVariantFromSearch('?reviewMode=1&adventure=4'),'expedition');
let levels=0,landings=0,double=0,bonus=0,waitTicks=0,pressureChecks=0;
for(const seed of ['exp-a','exp-b'])for(const level of LEVEL_DATABASE){
 const e=make(level,seed),a=e.adventure!;const initialWave=e.state.wave!.y;
 for(let row=1;row<=e.WIN_CONDITION;row++){
  step(e,1);const p=target(e);assert.ok(p);const routes=a.routeObjects(e);assert.equal(routes.length,options(e).length);assert.equal(new Set(routes.map(g=>g.bonus)).size,1,'bonus cannot reveal correct choice');
  if(a.hazards(e).length>1)double++;
  let waited=0;while(!a.safeJump(e,p)&&waited<230&&e.state.status==='playing'){step(e,1);waited++;}assert.ok(a.safeJump(e,p),`${level.id}/${row} no safe window`);waitTicks+=waited;
  const before=e.state.score,wave=e.state.wave!.y;const previousGems=a.routeGems;e.executeJump(p);
  for(let i=0;i<120&&e.state.zyx.currentRow<row;i++){step(e,1);if(e.state.zyx.currentRow<row)assert.equal(e.state.score,before);assert.equal(e.state.status==='DYING',false,`${level.id}/${row} failure`);}
  assert.equal(e.state.zyx.currentRow,row);assert.equal(e.state.score,before+1);assert.ok(e.state.wave!.y<wave, 'physical crest must advance');if(a.routeGems-previousGems===2)bonus++;landings++;pressureChecks++;
 }
 assert.equal(e.state.status,'level_complete');assert.ok(e.state.wave!.y<initialWave);assert.equal(a.failures,0);levels++;e.cleanup();
}
assert.ok(double>0);console.log(`PASS: ${levels} full levels, ${landings} correct landings, ${double} double hunter rows, ${bonus} bonus route gems, ${waitTicks} waiting ticks, ${pressureChecks} physical Plasma advancement checks; wave initialized normally`);
{
 const e=make(),a=e.adventure!;step(e,1);const p=target(e);e.state.wave!.y=e.state.zyx.y+e.config.wave.proximityCollisionDist+1;assert.equal(a.safeJump(e,p,1),false,'predictor must reject a delayed launch when the crest catches Zyrx');e.cleanup();
}
import {StemTransport,adaptiveStemMix} from '../src/audio/StemTransport';
import {sanctuaryScene} from '../src/composer/SanctuaryScene';
import {validateScene,inspectRaster} from '../src/composer/ScenePackage';
{
 const scene=sanctuaryScene();assert.equal(scene.assets.length,5);assert.equal(scene.nodes.filter(n=>n.revealAt!==undefined).length,3);for(const a of scene.assets)assert.deepEqual([inspectRaster(a.png).width,inspectRaster(a.png).height],[500,800]);assert.throws(()=>validateScene({...scene,nodes:[{...scene.nodes[0],revealAt:1.5}]}));
 const e=make(),before=gameplaySnapshot(e);e.renderer.setScenePackage(scene);e.draw();assert.deepEqual(gameplaySnapshot(e),before);e.cleanup();
}
{
 const starts:{when:number;offset:number}[]=[],stops:number[]=[];let closes=0;const context:any={state:'running',currentTime:10,sampleRate:48000,destination:{},createGain:()=>({gain:{value:0,setTargetAtTime:()=>{}},connect:()=>{},disconnect:()=>{}}),createBufferSource:()=>({connect:()=>{},disconnect:()=>{},start:(when:number,offset:number)=>starts.push({when,offset}),stop:()=>stops.push(1)}),decodeAudioData:async(b:ArrayBuffer)=>({duration:b.byteLength===1?4:5,length:192000,numberOfChannels:1}),close:async()=>{closes++;context.state='closed';}};
 const t=new StemTransport(context);const file=(bytes:number)=>({size:bytes,arrayBuffer:async()=>new ArrayBuffer(bytes)});await t.load('bed',file(1));await t.load('pressure',file(1));await assert.rejects(()=>t.load('fluency',file(2)));assert.deepEqual(t.roles,['bed','pressure']);assert.ok(t.start(5));assert.deepEqual(starts,[{when:10.04,offset:1},{when:10.04,offset:1}]);t.sync(5,false,adaptiveStemMix(1,1,1,{pressure:1,fluency:1,achievement:1}));assert.equal(stops.length,2);t.dispose();assert.equal(closes,1);assert.equal(t.roles.length,0);
 console.log('PASS: five-layer illustrated scene, staged restoration, common-clock recorded stem schedule, mismatch rejection and disposal');
}
import {objectiveY} from '../src/composer/ObjectiveLayout';
import {sameGameplay,ComparisonSession} from '../src/composer/ComparisonSession';
{
 const y=objectiveY(500,800,150,22,160,[{minX:160,maxX:340,minY:140,maxY:180}]);assert.ok(y+16<140||y-16>180);
 const s=new ComparisonSession(LEVEL_DATABASE[0],'diverge',[new env.MockCanvas() as any,new env.MockCanvas() as any],[undefined,makePreset('lattice')]);assert.ok(sameGameplay(s.engines[0],s.engines[1]));s.engines[1].platformManager.platforms[0].val+=1;assert.equal(sameGameplay(s.engines[0],s.engines[1]),false);s.dispose();
 console.log('PASS: objective avoids known occupied rectangle; fast comparison still rejects a peer platform mutation');
}
