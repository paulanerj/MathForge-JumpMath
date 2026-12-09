import assert from 'node:assert/strict';
import {awardLanding,emitLandingImpact,type LandingParticle} from '../src/engine/LandingEffects';
import {stepFlight} from '../src/engine/FlightStep';
import {resetRecoveryPose} from '../src/engine/RecoveryPose';
import {VisibilityLifecycle} from '../src/engine/VisibilityLifecycle';
import {DEFAULT_ZYX_CONFIG} from '../src/config/defaults';
import {LEVEL_DATABASE} from '../src/engine/LevelDatabase';
import type {GameState,EntityState,Platform} from '../src/types';

const entity=():EntityState=>({x:0,y:0,currentRow:0,jumping:true,start:{x:0,y:0},target:{x:20,y:-40},t:0,sx:1,sy:1,rot:0,val:7,mood:'content',trail:[]});
const state:GameState={status:'playing',flowState:false,combo:2,score:4,timeLeft:3,kilonovaDist:0,hitstop:0,impactFlash:0,chromaSplit:0,shake:0,timeScale:1,activeLevelId:LEVEL_DATABASE[0].id,schema:LEVEL_DATABASE[0],zyx:entity()};
assert.equal(awardLanding(state,4,true),4);assert.equal(state.score,4);assert.equal(state.combo,2);
assert.equal(awardLanding(state,4,false),5);assert.equal(state.score,5);assert.equal(state.combo,3);
const platform:Platform={id:'p',rowIdx:1,x:20,y:-40,width:120,height:50,val:3,isCorrect:true};
const particles:LandingParticle[]=[];let draws=0;
emitLandingImpact(platform,DEFAULT_ZYX_CONFIG.platform,particles,()=>{draws++;return .5;});
assert.equal(draws,particles.length*4);assert.equal(platform.impactTimer,DEFAULT_ZYX_CONFIG.platform.impactDuration);
for(const p of particles){assert.equal(p.x,20);assert.equal(p.y,-50);assert.equal(p.vx,0);assert.equal(p.vy,-125);assert.equal(p.sz,4);}
for(let i=0;i<500;i++){
 const z=entity(),order:string[]=[];z.t=.99;
 const fail=i%2===0;
 const r=stepFlight(z,.1,DEFAULT_ZYX_CONFIG.jump,()=>({speed:1,apex:80}),()=>{order.push('contact');return fail;},()=>order.push('land'),()=>order.push('timer'));
 assert.deepEqual(order,fail?['contact']:['contact','land']);assert.equal(r.interrupted,fail);
 assert.equal(z.jumping,fail);
 z.val=19;z.currentRow=3;resetRecoveryPose(z);assert.equal(z.val,19);assert.equal(z.currentRow,3);assert.equal(z.jumping,false);assert.equal(z.falling,false);
}
const original=Object.getOwnPropertyDescriptor(globalThis,'document');
const fake=new EventTarget();let count=0;
Object.defineProperty(globalThis,'document',{configurable:true,value:fake});
try{const owner=new VisibilityLifecycle(()=>count++);for(let i=0;i<100;i++){owner.attach();owner.attach();fake.dispatchEvent(new Event('visibilitychange'));owner.detach();owner.detach();fake.dispatchEvent(new Event('visibilitychange'));}assert.equal(count,100);}
finally{if(original)Object.defineProperty(globalThis,'document',original);else Reflect.deleteProperty(globalThis,'document');}
console.log('PASS ZYRX closure: 500 contact-before-landing/recovery checks; 100 idempotent listener lifecycles; reward and particle ownership');
