import assert from 'node:assert/strict';
import {setupHeadlessEnv} from './mock_env';
import {GameEngine} from '../src/engine/GameEngine';
import {LEVEL_DATABASE} from '../src/engine/LevelDatabase';
import {MathChallengeEngine} from '../src/math/MathChallengeEngine';
import {SeedableMathRng} from '../src/math/MathRng';
import {makePreset} from '../src/composer/WorldConfig';
import {terrainTrajectory,terrainPosition,TERRAIN_MOTIONS} from '../src/adventure/TerrainMotion';
import {adventureVariantFromSearch} from '../src/adventure/AdventureRules';
import {telemetry} from '../src/debug/DevelopmentTelemetry';
telemetry.setEnabled(false);
const env=setupHeadlessEnv(),world=makePreset('lattice');
const make=(i:number,seed:string)=>{const e=new GameEngine(new env.MockCanvas() as any,LEVEL_DATABASE[i],undefined,new MathChallengeEngine({rng:new SeedableMathRng(seed)}),()=>.5);e.audio.setMuted(true);e.onLevelComplete=()=>{};e.renderer.setWorld(world);e.enableAdventure('terrain');return e;};
const manifest=(e:GameEngine)=>e.platformManager.platforms.map(p=>[p.id,p.rowIdx,p.val,p.displayText,p.optionId,p.challengeId,p.isCorrect,p.route]);
let ticks=0,landings=0,carried=0,maxCamera=0,wrongReturns=0;const kinds=new Set<string>();
function step(e:GameEngine){
 const prev={x:e.camera.x,y:e.camera.y};
 e.update(1/60);const next={x:e.camera.x,y:e.camera.y};e.frameDecision();
 assert.deepEqual({x:e.camera.x,y:e.camera.y},next);
 const delta=Math.hypot(next.x-prev.x,next.y-prev.y);maxCamera=Math.max(maxCamera,delta);assert.ok(delta<=12.0000001,'camera exceeded bounded tick');
 assert.equal(e.adventure!.hazards(e).length,0);assert.equal(e.adventure!.routeObjects(e).length,0);
 ticks++;
}
assert.equal(adventureVariantFromSearch('?reviewMode=1&adventure=7'),'terrain');
assert.equal(adventureVariantFromSearch('?adventure=7'),undefined);
// Sample every trajectory over its complete cycle; position is deterministic and bounded.
for(let row=1;row<=10;row++)for(let lane=0;lane<3;lane++){
 const t=terrainTrajectory({id:'r'+row+'_p'+lane,rowIdx:row});kinds.add(t.kind);
 for(let i=0;i<=100;i++){const u=i*t.period/100,p=terrainPosition({x:10,y:-20},t,u);assert.deepEqual(p,terrainPosition({x:10,y:-20},t,u));assert.ok(Math.abs(p.x-10)<=t.amplitudeX+1e-8&&Math.abs(p.y+20)<=t.amplitudeY+1e-8);}
}
assert.deepEqual([...kinds].sort(),[...TERRAIN_MOTIONS].sort());
// Separate the arithmetic and support invariants from pursuit pressure in this fixture.
for(let i=0;i<LEVEL_DATABASE.length;i++){
 const e=make(i,'terrain-sector-'+i),a=e.adventure!,z=e.state.zyx;
 if(e.state.wave)e.state.wave.y=z.y+100000;
 const original=manifest(e),refs=[...e.platformManager.platforms];assert.ok(original.length>0);
 step(e);
 for(let row=1;row<=e.WIN_CONDITION;row++){
  const candidates=e.platformManager.platforms.filter(p=>p.rowIdx===row&&p.isCorrect&&!p.shattered);
  assert.ok(candidates.length,'missing math at '+i+'/'+row);
  const p=candidates[(i+row)%candidates.length];
  assert.ok(a.safeJump(e,p));e.executeJump(p);
  for(let n=0;n<180&&z.jumping;n++){step(e);assert.deepEqual(manifest(e),original);}
  assert.equal(z.currentRow,row);assert.equal(z.x,p.x);assert.equal(z.y,p.y);assert.equal(e.state.score,row);
  assert.deepEqual(manifest(e),original);assert.ok(refs.every((ref,j)=>ref===e.platformManager.platforms[j]));
  landings++;
  if(e.state.status==='level_complete')break;
  assert.equal(a.carrier(e),p);const old={x:p.x,y:p.y};
  for(let n=0;n<12;n++){step(e);assert.equal(z.x,p.x);assert.equal(z.y,p.y);}
  if(terrainTrajectory(p).kind!=='stable'){assert.ok(Math.hypot(old.x-p.x,old.y-p.y)>.00001);carried++;}
  if(row===1){
   const wrong=e.platformManager.platforms.find(q=>q.rowIdx===2&&!q.isCorrect)!;
   const state=e.mathEngine.getCommittedState(),score=e.state.score;
   e.executeJump(wrong);for(let n=0;n<240&&(z.jumping||z.bouncing);n++)step(e);
   assert.equal(z.currentRow,1);assert.equal(z.x,p.x);assert.equal(z.y,p.y);assert.equal(e.mathEngine.getCommittedState(),state);assert.equal(e.state.score,score);assert.deepEqual(manifest(e),original);wrongReturns++;
  }
 }
 assert.equal(e.state.status,'level_complete');e.draw();e.cleanup();
}
// Divergent physical lanes must converge mathematically and never replace a published row.
{
 const left=make(0,'both-branches'),right=make(0,'both-branches');
 for(const e of [left,right]){if(e.state.wave)e.state.wave.y=100000;step(e);e.executeJump(e.platformManager.platforms.find(p=>p.rowIdx===1&&p.isCorrect)!);while(e.state.zyx.jumping)step(e);}
 const before=manifest(left);assert.deepEqual(manifest(right),before);
 const choices=left.platformManager.platforms.filter(p=>p.rowIdx===2&&p.isCorrect);assert.equal(choices.length,2);
 for(const [i,e] of [left,right].entries()){e.executeJump(e.platformManager.platforms.find(p=>p.id===choices[i].id)!);while(e.state.zyx.jumping)step(e);assert.deepEqual(manifest(e),before);}
 assert.equal(left.mathEngine.getCommittedState(),right.mathEngine.getCommittedState());left.cleanup();right.cleanup();
}
// Real wave advances; arithmetic expiration by itself cannot destroy the character.
{
 const e=make(0,'natural-pursuit'),initial=e.state.wave!.y;e.state.timeLeft=.001;step(e);
 assert.equal(e.state.status,'playing');assert.equal(e.state.timeLeft,0);assert.ok(e.state.wave!.y<initial);
 for(let i=0;i<6000&&e.state.status==='playing';i++)step(e);
 assert.equal(e.state.status,'DYING');assert.equal(e.state.deathType,'wave');e.cleanup();
}
console.log(`PASS AUTO-12 terrain: ${landings} exact landings, ${carried} moving carriers, ${wrongReturns} wrong returns, ${ticks} ticks; permanent manifest, 5 motion types, no hunters, max camera step ${maxCamera.toFixed(3)}, convergent branches, active Plasma and nonlethal arithmetic timeout`);
