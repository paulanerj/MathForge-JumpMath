import { worldPreviewFromSearch,PREVIEW_KEY } from '../src/composer/PreviewLaunch';
import assert from 'node:assert/strict';
import { setupHeadlessEnv } from './mock_env';
import { LEVEL_DATABASE } from '../src/engine/LevelDatabase';
import { GameEngine } from '../src/engine/GameEngine';
import { ComparisonSession,gameplaySnapshot } from '../src/composer/ComparisonSession';
import { FIELDS,makePreset,validateWorld,changeField,applyPatch,diffWorld,WorldHistory,cloneWorld,getField } from '../src/composer/WorldConfig';
import { PresentationTrack } from '../src/composer/PresentationTrack';
import { characterPose } from '../src/composer/CharacterRig';
import { telemetry } from '../src/debug/DevelopmentTelemetry';
telemetry.setEnabled(false);
const a=makePreset('lattice'),b=makePreset('crystal'),c=makePreset('storm');
assert.equal(worldPreviewFromSearch('?worldPreset=lattice'),undefined);assert.deepEqual(worldPreviewFromSearch('?reviewMode=1&worldPreset=lattice'),a);assert.deepEqual(worldPreviewFromSearch('?reviewMode=1&worldPreview=1',{getItem:k=>k===PREVIEW_KEY?JSON.stringify(b):null}),b);assert.equal(worldPreviewFromSearch('?reviewMode=1&worldPreview=1',{getItem:()=>'{"wave":1}'}),undefined);
assert.notDeepEqual(a,b);assert.notDeepEqual(b,c);
assert.deepEqual(validateWorld(JSON.parse(JSON.stringify(a))),a);
for(const f of FIELDS)assert.notEqual(getField(a,f.path),undefined);
for(const patch of [
  {schema:'jumpmath-world-patch/v1',changes:[{op:'set',path:'wave.speed',value:1}]},
  {schema:'jumpmath-world-patch/v1',changes:[{op:'set',path:'__proto__.polluted',value:true}]},
  {schema:'jumpmath-world-patch/v1',changes:[{op:'set',path:'reaction.glow',value:Infinity}]},
  {schema:'jumpmath-world-patch/v1',changes:[{op:'set',path:'material.asset',value:'javascript:evil'}]},
  {schema:'jumpmath-world-patch/v1',changes:[{op:'set',path:'reaction.glow',value:10},{op:'set',path:'reaction.glow',value:11}]},
])assert.throws(()=>applyPatch(a,patch));
assert.throws(()=>validateWorld({...a,wave:{y:10}}));assert.throws(()=>validateWorld({...a,layers:{}}));
const patched=applyPatch(a,{schema:'jumpmath-world-patch/v1',changes:[{op:'set',path:'reaction.glow',value:30},{op:'set',path:'layers.mid.parallax',value:.33}]});
assert.equal(a.reaction.glow,16);assert.equal(patched.reaction.glow,30);assert.equal(diffWorld(a,patched).length,2);
const history=new WorldHistory(a);history.apply(patched);assert.deepEqual(history.undo(),a);assert.deepEqual(history.redo(),patched);history.undo();history.apply(b);assert.equal(history.canRedo,false);assert.deepEqual(history.current,b);
const exported=history.current;exported.name='mutated';assert.notEqual(history.current.name,'mutated');
console.log(`PASS: ${FIELDS.length} schema fields, strict validation, protected-field rejection, atomic patching, history and roundtrip.`);
const env=setupHeadlessEnv();
const canvases=()=>Array.from({length:4},()=>new env.MockCanvas() as unknown as HTMLCanvasElement);
let sessions=0,steps=0;
for(const level of LEVEL_DATABASE){
 const session=new ComparisonSession(level,'same-seed',canvases(),[undefined,a,b,c]);sessions++;
 const first=session.engines[0];const initial=gameplaySnapshot(first);
 const candidate=first.platformManager.platforms.find(p=>p.rowIdx===1&&p.isCorrect)!;
 const v=session.engines[2].renderer.lastWorldProjection!;
 // actual pointer on C, not a fake hit-test
 assert.ok(session.pointer(2,candidate.x+v.width/2-v.x+v.shakeX,candidate.y+v.height/2-v.y+v.shakeY));
 for(let i=0;i<120;i++){session.step();steps++;if(i%20===0)session.draw();}
 assert.equal(session.divergence,null,level.id);assert.equal(first.state.zyx.currentRow,1);
 for(const e of session.engines){assert.equal(e.presentation.path().length,1);assert.equal(e.presentation.labelAlpha(1,a),0);assert.equal(e.presentation.labelAlpha(2,a),1);assert.equal(e.presentation.activation(candidate,a),1);}
 const before=gameplaySnapshot(first);session.setWorld(1,changeField(a,'reaction.glow',30));assert.deepEqual(gameplaySnapshot(first),before);assert.throws(()=>session.setWorld(0,b));
 assert.ok(session.trigger(false));for(let i=0;i<160;i++){session.step();steps++;if(i%20===0)session.draw();}assert.equal(session.divergence,null);assert.equal(first.state.zyx.currentRow,1);assert.equal(first.presentation.path().length,1);
 // natural physical Plasma contact/recovery or timer recovery is included on selected levels by waiting, not forcing fake events
 if(sessions===1||sessions===30){for(let i=0;i<900;i++){session.step();steps++;if(i%60===0)session.draw();}assert.equal(session.divergence,null);}
 const replay=session.exportReplay(),final=gameplaySnapshot(first);session.dispose();
 const replaySession=new ComparisonSession(level,'same-seed',canvases(),[undefined,c,b,a]);replaySession.loadReplay(replay);for(let i=0;i<=replay.ticks;i++)replaySession.step();assert.equal(replaySession.divergence,null);assert.deepEqual(gameplaySnapshot(replaySession.engines[0]),final);replaySession.dispose();
 assert.equal(initial.row,0);
}
console.log(`PASS: ${sessions} real four-engine campaign sessions, ${steps} synchronized recording ticks and exact replay under changed skins; correct and wrong paths, selected natural recovery waits.`);
{
 const e=new GameEngine(new env.MockCanvas() as any,LEVEL_DATABASE[0]);const track=new PresentationTrack();const p=e.platformManager.platforms.find(p=>p.rowIdx===1&&p.isCorrect)!;
 track.commit(p);assert.equal(track.labelAlpha(1,a),1);track.advance(.125);assert.equal(track.labelAlpha(1,a),.5);track.advance(.2);assert.equal(track.labelAlpha(1,a),0);assert.equal(track.activation(p,a),1);
 const alt=e.platformManager.platforms.find(q=>q.rowIdx===1&&!q.isCorrect)!;assert.equal(track.activation(alt,a),0);track.reset();assert.equal(track.path().length,0);assert.equal(track.labelAlpha(1,a),1);
 const z=e.state.zyx;assert.equal(characterPose(z,null,0,a.character).phase,'idle');z.jumping=true;z.t=.3;assert.equal(characterPose(z,null,0,a.character).phase,'ascend');z.jumping=false;assert.equal(characterPose(z,50,0,a.character).phase,'land');
 e.renderer.setWorld(a);e.state.wave!.y=e.camera.y-1000;e.draw();e.cleanup();
}
console.log('PASS: confirmed landing timeline, no wrong activation, reset, articulated states, offscreen opaque-body draw.');
