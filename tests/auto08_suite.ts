/** Opt-in divergent curriculum, exact comparison and presentation contracts. */
import assert from 'node:assert/strict';
import {setupHeadlessEnv} from './mock_env';
import {GameEngine} from '../src/engine/GameEngine';
import {LEVEL_DATABASE} from '../src/engine/LevelDatabase';
import {MathChallengeEngine} from '../src/math/MathChallengeEngine';
import {SeedableMathRng} from '../src/math/MathRng';
import {ComparisonSession,sameGameplay} from '../src/composer/ComparisonSession';
import {defaultEncounter} from '../src/adventure/EncounterProfile';
import {makePreset} from '../src/composer/WorldConfig';
import {telemetry} from '../src/debug/DevelopmentTelemetry';
telemetry.setEnabled(false);const env=setupHeadlessEnv();
const tick=(e:GameEngine,n=1)=>{for(let i=0;i<n;i++){e.update(1/60);e.frameDecision();}};
function make(i:number,seed:string){const e=new GameEngine(new env.MockCanvas() as any,LEVEL_DATABASE[i],undefined,new MathChallengeEngine({rng:new SeedableMathRng(seed)}),()=>.5);e.enableAdventure('universe');e.audio.setMuted(true);e.onLevelComplete=()=>{};return e;}
let runs=0,landings=0,regenerations=0,divergentPairs=0,waits=0;
function finish(e:GameEngine,high:boolean){const states:number[]=[];for(let row=1;row<=e.WIN_CONDITION;row++){
 tick(e,12);assert.equal(e.state.status,'playing');const challenge=e.mathEngine.getChallengeForRow(row)!;const ps=e.platformManager.platforms.filter(p=>p.rowIdx===row&&p.isCorrect&&!p.shattered).sort((a,b)=>(a.route?.reward??0)-(b.route?.reward??0));const p=ps[high?ps.length-1:0];assert.ok(p);
 const expected=e.mathEngine.nextStateForOption(challenge,p.optionId!);const old=e.mathEngine.getChallengeForRow(row+1);let w=0;while(!e.adventure!.safeJump(e,p)&&w++<150)tick(e);assert.ok(e.adventure!.safeJump(e,p),`safe ${e.state.schema.id}/${row}`);waits+=w;
 const score=e.state.score,crest=e.state.wave!.y;e.executeJump(p);for(let i=0;i<120&&e.state.zyx.currentRow<row;i++){tick(e);assert.notEqual(e.state.status,'DYING');if(e.state.zyx.currentRow<row)assert.equal(e.state.score,score);}
 assert.equal(e.state.score,score+1);assert.equal(e.mathEngine.getCommittedRow(),row);assert.equal(e.mathEngine.getCommittedState(),expected);assert.ok(e.state.wave!.y<crest);states.push(Number(expected));landings++;
 if(row<e.WIN_CONDITION){assert.equal(e.state.zyx.val,expected);const next=e.mathEngine.getChallengeForRow(row+1)!;if(challenge.modeId==='SUM_TO'){assert.equal(next.sequenceStateBefore,expected);assert.equal(Number(next.correctAnswer)+Number(expected),next.metadata!.target);}
 if(expected!==challenge.sequenceStateAfter){assert.notEqual(next.id,old?.id);assert.equal(e.mathEngine.getChallenge(old!.id),undefined);assert.ok(e.platformManager.platforms.filter(p=>p.rowIdx===row+1).every(p=>p.challengeId===next.id));regenerations++;}}
 }assert.equal(e.state.status,'level_complete');runs++;return states;}
for(const seed of ['universe-a','universe-b'])for(let i=0;i<LEVEL_DATABASE.length;i++){const a=make(i,seed),b=make(i,seed);const x=finish(a,false),y=finish(b,true);if(JSON.stringify(x)!==JSON.stringify(y)&&LEVEL_DATABASE[i].mathConfig.mode==='SUM_TO')divergentPairs++;a.cleanup();b.cleanup();}
assert.ok(regenerations>0&&divergentPairs>0);console.log(`PASS ${runs} full runs, ${landings} landings, ${regenerations} speculative rebuilds, ${divergentPairs} SUM_TO divergent pairs, ${waits} extra wait ticks; active Plasma`);
// Compare exact latent state, including route metadata mutations.
const canvases=()=>Array.from({length:4},()=>new env.MockCanvas() as any);const skins=[undefined,makePreset('lattice'),makePreset('crystal'),makePreset('storm')];const s=new ComparisonSession(LEVEL_DATABASE[0],'universe-replay',canvases(),skins,defaultEncounter(),'universe');
for(let row=1;row<=5;row++){s.step();const e=s.engines[0],p=e.platformManager.platforms.find(p=>p.rowIdx===row&&p.isCorrect)!;let w=0;while(!e.adventure!.safeJump(e,p)&&w++<180)s.step();assert.ok(e.adventure!.safeJump(e,p));assert.ok(s.trigger(true));for(let j=0;j<120&&e.state.zyx.currentRow<row;j++)s.step();assert.equal(e.state.zyx.currentRow,row);assert.equal(s.divergence,null);}
const tape=s.exportReplay(),peer=new ComparisonSession(LEVEL_DATABASE[0],'universe-replay',canvases(),skins,defaultEncounter(),'universe');peer.loadReplay(tape);for(let i=0;i<=tape.ticks;i++)peer.step();assert.equal(peer.divergence,null);assert.ok(sameGameplay(s.engines[0],peer.engines[0]));const a=peer.engines[0],b=peer.engines[1];b.adventure!.energy++;assert.ok(!sameGameplay(a,b));b.adventure!.energy--;const target=b.platformManager.platforms.find(p=>p.route)!;target.route!.reward=(target.route!.reward+1)%3 as 0|1|2;assert.ok(!sameGameplay(a,b));s.dispose();peer.dispose();console.log('PASS four-engine divergent replay and resource/route mutation rejection');
// The unified event journal is bounded, ordered, copied on export, and never modifies math.
{
 const {PresentationTrack}=await import('../src/composer/PresentationTrack');const t=new PresentationTrack();for(let i=0;i<140;i++){t.advance(1/60);t.signal('launch');}const events=t.recentEvents();assert.equal(events.length,128);assert.equal(events[0].sequence,13);assert.ok(events.every((v,i)=>i===0||v.atMs>events[i-1].atMs));events[0].atMs=-1;assert.ok(t.recentEvents()[0].atMs>0);t.reset();assert.equal(t.recentEvents().length,0);
 const {defaultArrangement,validateArrangement,arrangementMix}=await import('../src/audio/ArrangementProfile');const profile=validateArrangement(defaultArrangement());assert.ok(Math.abs(arrangementMix(profile,.5,.5,0).pressure-.14)<1e-9);assert.throws(()=>validateArrangement({...profile,bed:NaN}));assert.throws(()=>validateArrangement({...profile,curves:{...profile.curves,pressure:[0,1]}}));const loud=validateArrangement({...profile,bed:1,curves:{pressure:[1,1,1,1,1],fluency:[1,1,1,1,1],achievement:[1,1,1,1,1]}});assert.ok(Object.values(arrangementMix(loud,1,1,1)).reduce((a,b)=>a+b,0)<=1);console.log('PASS bounded event journal and validated five-point musical curves');
}
// A sector boundary retains the preceding scene origin on the exact handoff frame.
{
 const e=make(4,'sector-awakening');e.spatialContinuity=true;e.connectedJourney=true;finish(e,false);const from=e.sceneOrigin(),next=LEVEL_DATABASE[5];assert.ok(e.prepareContinuation(next.id));assert.notEqual(e.presentation.eventAge('sectorAwakening'),null);tick(e,90);e.loadSchema(next);assert.deepEqual(e.sceneOrigin(),from);assert.equal(e.sceneProgress(),1);assert.equal(e.presentation.eventAge('handoff'),0);tick(e,90);assert.deepEqual(e.sceneOrigin(),e.worldOrigin);assert.equal(e.mathEngine.getCommittedRow(),0);e.cleanup();console.log('PASS sector awakening, exact scene-origin handoff and eased recentering');
}
