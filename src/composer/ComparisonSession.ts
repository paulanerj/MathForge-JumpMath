import {choosePolicyTarget,routeOutcome,type RoutePolicy} from './RouteScenario';
import {validateEncounter,type EncounterProfile} from '../adventure/EncounterProfile';
import { GameEngine } from '../engine/GameEngine';
import {installPresentation} from '../session/PresentationBinding';
import { FixedStepClock } from '../engine/FixedStepClock';
import { MathChallengeEngine } from '../math/MathChallengeEngine';
import { SeedableMathRng } from '../math/MathRng';
import type { LevelSchema } from '../types';
import type { WorldConfig } from './WorldConfig';

export interface ReplayInput { tick:number; platformId:string }
export interface StudioReplay { schema:'jumpmath-studio-replay/v1'; levelId:string; seed:string; ticks:number; inputs:ReplayInput[]; encounter?:EncounterProfile; variant?:'universe' }
/** Selects the actual authoritative gameplay fields; no cosmetic state or timestamps. */
export function gameplaySnapshot(e:GameEngine){const s=e.state,z=s.zyx;return {status:s.status,deathType:s.deathType,row:z.currentRow,x:z.x,y:z.y,val:z.val,score:s.score,time:s.timeLeft,wave:s.wave?.y,combo:s.combo,hitstop:s.hitstop,jumping:z.jumping,bouncing:z.bouncing,falling:z.falling,committed:e.mathEngine.getCommittedState(),platforms:e.platformManager.platforms.map(p=>[p.id,p.val,p.isCorrect,p.x,p.y,!!p.shattered,p.displayText,p.route]),...(e.adventure?{adventure:e.adventure.observation()}:{} )};}
/** Compare the same observables as gameplaySnapshot without serializing every platform
 * into a large temporary string on every tick. Committed math state remains serialized. */
function sameRoute(a:import('../math/RouteChallenge').RouteChoice|undefined,b:import('../math/RouteChallenge').RouteChoice|undefined){return a===b||!!a&&!!b&&a.schema===b.schema&&a.reward===b.reward&&a.supportSeconds===b.supportSeconds&&a.expression.left===b.expression.left&&a.expression.right===b.expression.right&&a.expression.op===b.expression.op;}
export function sameGameplay(a:GameEngine,b:GameEngine){const x=a.state,y=b.state,u=x.zyx,v=y.zyx;
 if(x.activeLevelId!==y.activeLevelId||a.targetPlatform?.id!==b.targetPlatform?.id||a.plasmaShield!==b.plasmaShield||x.wave?.speed!==y.wave?.speed||x.wave?.hit!==y.wave?.hit||u.t!==v.t||u.start.x!==v.start.x||u.start.y!==v.start.y||u.target.x!==v.target.x||u.target.y!==v.target.y||x.status!==y.status||x.deathType!==y.deathType||u.currentRow!==v.currentRow||u.x!==v.x||u.y!==v.y||u.val!==v.val||x.score!==y.score||x.timeLeft!==y.timeLeft||x.wave?.y!==y.wave?.y||x.combo!==y.combo||x.hitstop!==y.hitstop||u.jumping!==v.jumping||u.bouncing!==v.bouncing||u.falling!==v.falling)return false;
 const am=a.mathEngine.getCommittedState(),bm=b.mathEngine.getCommittedState();
 if(am!==bm&&(typeof am!=='object'||typeof bm!=='object'||JSON.stringify(am)!==JSON.stringify(bm)))return false;
 if(a.mathEngine.getCommittedRow()!==b.mathEngine.getCommittedRow()||!a.continuity.sameState(b.continuity)||a.worldOrigin.x!==b.worldOrigin.x||a.worldOrigin.y!==b.worldOrigin.y)return false;
 if(!!a.adventure!==!!b.adventure||a.adventure&&b.adventure&&!a.adventure.sameState(b.adventure))return false;
 const ap=a.platformManager.platforms,bp=b.platformManager.platforms;if(ap.length!==bp.length)return false;
 for(let i=0;i<ap.length;i++){const p=ap[i],q=bp[i];if(p.id!==q.id||p.optionId!==q.optionId||p.challengeId!==q.challengeId||p.nextZyxVal!==q.nextZyxVal||p.rowIdx!==q.rowIdx||p.width!==q.width||p.height!==q.height||p.val!==q.val||p.isCorrect!==q.isCorrect||p.displayText!==q.displayText||!sameRoute(p.route,q.route)||p.x!==q.x||p.y!==q.y||!!p.shattered!==!!q.shattered)return false;}return true;
}
/** Each preview owns a real engine, RNGs and renderer. A single fixed-step clock
 * broadcasts accepted platform intents; comparison never changes campaign saves. */
export class ComparisonSession {
  readonly engines:GameEngine[]; readonly clock=new FixedStepClock();
  private tickCount=0;private tape:ReplayInput[]=[];private playback:StudioReplay|null=null;private playbackIndex=0;
  private stopped=false;private lastTime:number|null=null;private frame=0;private unbinds:(()=>void)[]=[];
  playing=false; divergence:string|null=null;
  readonly encounter?:EncounterProfile;
  constructor(readonly level:LevelSchema,readonly seed:string,canvases:HTMLCanvasElement[],worlds:(WorldConfig|undefined)[],encounter?:EncounterProfile,readonly variant?:'universe',readonly independentRoutes=false){
    this.encounter=encounter?validateEncounter(encounter):undefined;
    if(independentRoutes&&(!this.encounter||variant!=='universe'||![2,4].includes(canvases.length)))throw Error('Independent routes require two or four Universe previews');
    if(canvases.length<1||canvases.length>4||worlds.length!==canvases.length)throw Error('Expected 1–4 matching preview surfaces');
    this.engines=canvases.map((canvas,i)=>{const random=new SeedableMathRng(seed+':simulation');const e=new GameEngine(canvas,level,undefined,new MathChallengeEngine({rng:new SeedableMathRng(seed)}),()=>random.random());if(this.encounter)e.enableAdventure(this.variant??'branching',this.encounter);installPresentation(e,worlds[i]);e.renderer.setStudioSeed(seed);e.audio.setMuted(true);e.onLevelComplete=()=>{};e.profiler.enabled=true;e.frameDecision();e.draw();return e;});
  }
  get tick(){return this.tickCount;}
  setPlaying(value:boolean){this.playing=value&&!this.divergence;this.lastTime=null;this.clock.reset();}
  setWorld(index:number,world:WorldConfig|undefined){if(index===0)throw Error('Original presentation A is locked');this.engines[index]?.renderer.setWorld(world);this.engines[index]?.draw();}
  /** Uses the real renderer projection and production hit-test on the touched preview. */
  pointer(index:number,x:number,y:number){
    if(this.independentRoutes||this.playback||this.divergence||this.stopped)return false;
    const e=this.engines[index];if(!e)return false;
    const before=e.state.zyx.jumping;e.handleRenderedInput(x,y);
    if(before||!e.state.zyx.jumping||!e.targetPlatform)return false;
    const id=e.targetPlatform.id;
    for(const other of this.engines){if(other===e)continue;const target=other.platformManager.platforms.find(p=>p.id===id&&!p.shattered);if(!target){this.fail('Missing peer target '+id);return false;}other.executeJump(target);if(!other.state.zyx.jumping||other.targetPlatform?.id!==id){this.fail('Peer rejected '+id);return false;}}
    this.tape.push({tick:this.tickCount,platformId:id});this.check();this.draw();return true;
  }
  /** Controlled lab trigger goes through the real engine, not fake particles. */
  trigger(correct:boolean,rewardPreference?:'low'|'high'){if(this.independentRoutes||this.playback||this.divergence||this.stopped)return false;const e=this.engines[0],z=e.state.zyx;
    if(e.state.status!=='playing'||z.jumping||z.bouncing||z.falling)return false;
    const candidates=e.platformManager.platforms.filter(p=>p.rowIdx===z.currentRow+1&&!p.shattered&&p.isCorrect===correct);if(rewardPreference)candidates.sort((a,b)=>(rewardPreference==='low'?1:-1)*((a.route?.reward??0)-(b.route?.reward??0)));const target=candidates[0];if(!target)return false;
    if(!this.dispatch(target.id))return false;this.tape.push({tick:this.tickCount,platformId:target.id});this.draw();return true;
  }
  private dispatch(id:string){for(const e of this.engines){const p=e.platformManager.platforms.find(p=>p.id===id&&!p.shattered&&p.rowIdx===e.state.zyx.currentRow+1);if(!p||e.state.zyx.jumping||e.state.zyx.bouncing||e.state.zyx.falling||e.state.status!=='playing'){this.fail('Replay target unavailable: '+id);return false;}e.executeJump(p);if(!e.state.zyx.jumping||e.targetPlatform?.id!==id){this.fail('Replay target rejected: '+id);return false;}}return true;}
  private fail(reason:string){this.divergence=reason;this.playing=false;}
  private check(){if(this.engines.length===1)return true;for(let i=this.independentRoutes?2:1;i<this.engines.length;i++)if(!sameGameplay(this.engines[this.independentRoutes?i%2:0],this.engines[i])){this.fail(`Gameplay divergence at tick ${this.tickCount}, preview ${i+1}`);return false;}return true;}
  step(){if(this.stopped||this.divergence)return;
    if(this.independentRoutes){
      if(this.tickCount>=3600||this.engines.every(e=>e.state.status==='level_complete')){this.check();this.playing=false;return;}
      for(let lane=0;lane<2;lane++){
        const policy:RoutePolicy=lane===0?'stable':'reward',target=choosePolicyTarget(this.engines[lane],policy);
        if(!target)continue;
        for(let i=lane;i<this.engines.length;i+=2){const e=this.engines[i],p=e.platformManager.platforms.find(x=>x.id===target.id);if(!p){this.fail('Missing matched policy target');return;}e.executeJump(p);}
      }
    }while(this.playback&&this.playbackIndex<this.playback.inputs.length&&this.playback.inputs[this.playbackIndex].tick===this.tickCount){if(!this.dispatch(this.playback.inputs[this.playbackIndex++].platformId))return;}
    if(this.playback&&this.tickCount>=this.playback.ticks){this.playing=false;this.playback=null;return;}
    for(const e of this.engines){e.update(FixedStepClock.STEP_SECONDS);e.frameDecision();}this.tickCount++;this.check();
  }
  draw(){for(const e of this.engines)e.draw();}
  exportScenario(){if(!this.independentRoutes)throw Error('Not an independent scenario');return {schema:'jumpmath-route-scenario/v1',levelId:this.level.id,seed:this.seed,ticks:this.tickCount,encounter:this.encounter,outcomes:this.engines.map((e,i)=>routeOutcome(e,i%2===0?'stable':'reward'))};}
  exportReplay():StudioReplay{if(this.independentRoutes)throw Error('Independent scenario is not a linked replay');return {schema:'jumpmath-studio-replay/v1',levelId:this.level.id,seed:this.seed,ticks:this.tickCount,inputs:this.tape.filter(v=>v.tick<=this.tickCount).map(v=>({...v})),...(this.encounter?{encounter:{...this.encounter}}:{}),...(this.variant?{variant:this.variant}:{})};}
  loadReplay(replay:StudioReplay){if(this.independentRoutes)throw Error('Independent scenario is not a linked replay');if(this.tickCount!==0||this.tape.length)throw Error('Replay requires a fresh session');if(replay.variant!==this.variant)throw Error('Replay route variant differs');if(JSON.stringify(replay.encounter?validateEncounter(replay.encounter):null)!==JSON.stringify(this.encounter??null))throw Error('Replay encounter profile differs');if(replay.schema!=='jumpmath-studio-replay/v1'||replay.levelId!==this.level.id||replay.seed!==this.seed||!Number.isInteger(replay.ticks)||replay.ticks<0||replay.ticks>108000||!Array.isArray(replay.inputs)||replay.inputs.length>2000)throw Error('Invalid replay header');let prior=-1;for(const input of replay.inputs){if(!Number.isInteger(input.tick)||input.tick<=prior||input.tick>replay.ticks||!/^r\d+_p\d+$/.test(input.platformId))throw Error('Invalid replay input');prior=input.tick;}this.playback=JSON.parse(JSON.stringify(replay));this.tape=replay.inputs.map(x=>({...x}));this.playbackIndex=0;}
  /** Browser RAF is a host clock, not a second simulation or duplicated math engine. */
  start(onReport:()=>void){if(this.frame||this.stopped)return;let lastReport=0;const loop=(now:number)=>{if(this.stopped)return;const elapsed=this.lastTime===null?0:Math.max(0,now-this.lastTime);this.lastTime=now;
    if(typeof document!=='undefined'&&document.visibilityState==='hidden'){this.clock.reset();this.lastTime=null;this.frame=requestAnimationFrame(loop);return;}
    const start=performance.now();let steps=0,droppedSeconds=0;if(this.playing){const result=this.clock.advance(elapsed/1000,.1,()=>{if(this.playing)this.step();});steps=result.steps;droppedSeconds=result.droppedSeconds;}
    const update=(performance.now()-start)/this.engines.length;
    if(steps>0){for(const e of this.engines){const t=performance.now();e.draw();if(elapsed>0)e.profiler.record({intervalMs:elapsed,updateMs:update,renderMs:performance.now()-t,steps,droppedSeconds});}}
    if(now-lastReport>=250){lastReport=now;onReport();}this.frame=requestAnimationFrame(loop);};this.frame=requestAnimationFrame(loop);}
  addCleanup(fn:()=>void){this.unbinds.push(fn);}
  dispose(){this.stopped=true;this.playing=false;cancelAnimationFrame(this.frame);this.frame=0;this.unbinds.forEach(fn=>fn());this.unbinds=[];this.engines.forEach(e=>e.cleanup());}
}
