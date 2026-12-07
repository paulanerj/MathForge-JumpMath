/** Living World: actual runtime gates, separate from frozen Journey goldens. */
import assert from 'node:assert/strict';
import {setupHeadlessEnv} from './mock_env';
import {GameEngine} from '../src/engine/GameEngine';
import {LEVEL_DATABASE} from '../src/engine/LevelDatabase';
import {MathChallengeEngine} from '../src/math/MathChallengeEngine';
import {SeedableMathRng} from '../src/math/MathRng';
import {BLOB_EMOTIONS,blobPose,pressureFace,flightMotion} from '../src/composer/BlobExpression';
import {makePreset} from '../src/composer/WorldConfig';
import {gameplaySnapshot} from '../src/composer/ComparisonSession';
import {adventureVariantFromSearch} from '../src/adventure/AdventureRules';
import {drawAdventurePlatform} from '../src/adventure/AdventureDraw';
import {telemetry} from '../src/debug/DevelopmentTelemetry';
telemetry.setEnabled(false);const env=setupHeadlessEnv();
const engine=(level=LEVEL_DATABASE[0],seed='world')=>{const e=new GameEngine(new env.MockCanvas() as any,level,undefined,new MathChallengeEngine({rng:new SeedableMathRng(seed)}),()=>.5);e.enableAdventure('world');e.audio.setMuted(true);e.onLevelComplete=()=>{};e.state.wave!.y=1e6;return e;};
const step=(e:GameEngine,n:number)=>{for(let i=0;i<n;i++){e.update(1/60);e.frameDecision();}};
const options=(e:GameEngine)=>e.platformManager.platforms.filter(p=>p.rowIdx===e.state.zyx.currentRow+1&&!p.shattered);
const target=(e:GameEngine)=>options(e).find(p=>p.isCorrect)!;
assert.equal(adventureVariantFromSearch('?adventure=3'),undefined);assert.equal(adventureVariantFromSearch('?reviewMode=1&adventure=3'),'world');
const config=makePreset('lattice');
{
 const e=engine(),initial=gameplaySnapshot(e);e.renderer.setWorld(config);assert.equal(BLOB_EMOTIONS.length,16);
 for(const ratio of [config.character.worryAt,config.character.panicAt,config.character.franticAt]){const a=pressureFace(ratio-1e-7,config.character),b=pressureFace(ratio+1e-7,config.character);for(const key of Object.keys(a) as (keyof typeof a)[])assert.ok(Math.abs(a[key]-b[key])<.0001,`face discontinuity ${key}`);}
 assert.ok(flightMotion(.11).compress>.9);assert.ok(flightMotion(.47).extend>.9);assert.equal(flightMotion(1).settle,1);
 for(const event of ['launch','land','wrong','recover'] as const)for(const timeMs of [0,60,120,220,420,900]){e.renderer.setExpressionPreview({emotion:'calm',event,timeMs});e.draw();const pose=blobPose(e.state.zyx,1,e.presentation,config,{emotion:'calm',event,timeMs});assert.ok(Object.values(pose).every(v=>typeof v!=='number'||Number.isFinite(v)));}
 assert.deepEqual(gameplaySnapshot(e),initial);e.cleanup();
}
console.log('PASS: continuous pressure-face transitions, phased motor motion and 24 isolated clip renders with no gameplay mutation');
// Verify the reported dropdown-like markers cannot recur: breakaway and moving material cues contain no V or arrow line sequence.
{
 const e=engine();let paths:number[][][]=[];let current:number[][]=[];
 const ctx=new Proxy({beginPath:()=>{current=[];},moveTo:(x:number,y:number)=>current.push([x,y]),lineTo:(x:number,y:number)=>current.push([x,y]),stroke:()=>paths.push(current.slice())},{get:(o:any,k)=>o[k]??(()=>{}),set:(o:any,k,v)=>{o[k]=v;return true;}});
 for(const p of e.platformManager.platforms.filter(p=>p.rowIdx===1||p.rowIdx===2))drawAdventurePlatform(ctx as any,e,p);
 for(const path of paths){for(let i=1;i+1<path.length;i++){const [a,b,c]=path.slice(i-1,i+2);assert.ok(!(b[1]>a[1]+2&&b[1]>c[1]+2&&Math.abs(a[1]-c[1])<2),'dropdown V');}}
 e.cleanup();
}
let complete=0,jumps=0,gems=0,chains=0,multiple=0,spring=0,fading=0,temp=0;
for(const seed of ['world-a','world-b'])for(const level of LEVEL_DATABASE){
 const e=engine(level,seed),a=e.adventure!;
 for(let row=1;row<=e.WIN_CONDITION;row++){
  step(e,1);const p=target(e);assert.ok(p,`${level.id}/${row}`);const gs=a.routeObjects(e);assert.equal(gs.length,options(e).length);assert.ok(gs.every(g=>Number.isFinite(g.x)&&Number.isFinite(g.y)));assert.ok(gs.every(g=>g.y<options(e).find(p=>p.id===g.id)!.y-10),'gems are flight-space objects');
  if(a.hazards(e).length>1)multiple++;
  const before=e.state.score,energy=a.energy;let waited=0;while(a.hazards(e).length&&!a.safeJump(e,p)&&waited<230){step(e,1);waited++;}assert.ok(a.safeJump(e,p),`${level.id}/${row} safe sampled launch`);
  const flight=a.flightProfile(e);if(row===7){assert.ok(flight.speed>e.config.jump.jumpSpeed);spring++;}
  e.executeJump(p);assert.equal(e.state.score,before);assert.equal(a.energy,energy);for(let i=0;i<120&&e.state.zyx.currentRow<row;i++){step(e,1);if(e.state.zyx.currentRow<row)assert.equal(e.state.score,before);}assert.equal(e.state.zyx.currentRow,row,`${level.id}/${row} failed`);assert.equal(e.state.score,before+1);assert.ok(a.energy>=energy+1);jumps++;
  if(row===4){assert.equal(a.supportDuration,4);temp++;}
  if(row===7){assert.equal(a.platformBehavior(row),'fading');step(e,12);assert.ok(a.supportOpacity(p)<1);fading++;}
 }
 assert.equal(e.state.status,'level_complete');assert.equal(e.state.score,e.WIN_CONDITION);assert.equal(a.collected,e.WIN_CONDITION);assert.equal(a.chain,e.WIN_CONDITION);assert.equal(a.chainRewards,Math.floor(e.WIN_CONDITION/3));assert.equal(a.energy,a.collected+a.routeGems+a.chainRewards);assert.equal(a.failures,0);
 complete++;gems+=a.routeGems;chains+=a.chainRewards;e.cleanup();
}
assert.ok(gems>0);assert.ok(multiple>0);console.log(`PASS: ${complete} complete levels, ${jumps} actual commitments, ${gems} collision-collected gems, ${chains} chain rewards, ${multiple} double-hunter windows, ${spring} spring, ${temp} temporary and ${fading} fading supports`);
{
 const e=engine(),a=e.adventure!;e.executeJump(options(e).find(p=>!p.isCorrect)!);step(e,100);assert.equal(a.energy,0);assert.equal(a.routeGems,0);assert.equal(a.chain,0);assert.equal(e.state.score,0);e.cleanup();
 const f=engine(),b=f.adventure!;f.executeJump(target(f));step(f,60);f.executeJump(target(f));step(f,60);assert.ok(b.energy>=3);f.state.timeLeft=5;const wave=f.state.wave!.y,before=b.energy;assert.ok(b.usePower(f,'time'));assert.equal(f.state.timeLeft,7);assert.equal(b.energy,before-2);assert.equal(f.state.wave!.y,wave);assert.equal(b.usePower(f,'time'),false);f.cleanup();
 const g=engine(),c=g.adventure!;g.executeJump(target(g));step(g,60);g.executeJump(target(g));step(g,60);assert.ok(c.energy>=3);assert.ok(c.usePower(g,'shield'));assert.ok(c.shieldActive);assert.equal(c.usePower(g,'shield'),false);g.cleanup();
}
console.log('PASS: wrong answers cannot earn route resources; time and shield purchases debit once, timer power does not move physical Plasma');

// Validate imported raster hierarchy and protect gameplay from scene changes.
import {validateScene,defaultNode,emptyScene} from '../src/composer/ScenePackage';
import {validateWorld,changeField} from '../src/composer/WorldConfig';
{
 const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZ9sAAAAASUVORK5CYII=';
 const scene={...emptyScene(),assets:[{id:'test',png}],nodes:[defaultNode('group'),{...defaultNode('layer','test'),parent:'group'}]};
 assert.deepEqual(validateScene(scene),scene);
 assert.throws(()=>validateScene({...scene,nodes:[{...scene.nodes[0],parent:'group'},scene.nodes[1]]}));
 assert.throws(()=>validateScene({...scene,nodes:[{...scene.nodes[0],asset:'missing'},scene.nodes[1]]}));
 assert.throws(()=>validateScene({...scene,assets:[{id:'test',png:'https://example.com/image.png'}]}));
 const e=engine(),before=gameplaySnapshot(e);e.renderer.setScenePackage(scene);e.draw();assert.deepEqual(gameplaySnapshot(e),before);e.cleanup();
 const legacy=JSON.parse(JSON.stringify(config));delete legacy.music;assert.equal(validateWorld(legacy).music.pressure,1);assert.equal(changeField(config,'music.pressure',0).music.pressure,0);assert.throws(()=>changeField(config,'music.pressure',4));
}
{
 const e=engine();e.connectedJourney=true;for(let i=0;i<2;i++){e.state.wave!.y=1e6;for(let row=1;row<=e.WIN_CONDITION;row++){step(e,1);const p=target(e);let waits=0;while(!e.adventure!.safeJump(e,p)&&waits++<230)step(e,1);e.executeJump(p);for(let j=0;j<120&&e.state.zyx.currentRow<row;j++)step(e,1);assert.equal(e.state.zyx.currentRow,row);}assert.equal(e.restoredWorlds.size,i+1);if(!i)e.loadSchema(LEVEL_DATABASE[1]);}e.cleanup();
}
console.log('PASS: scene hierarchy safety, presentation invariance, music defaults and two-level restoration ledger');
