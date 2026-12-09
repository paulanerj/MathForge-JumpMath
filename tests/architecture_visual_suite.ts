import assert from 'node:assert/strict';
import {setupHeadlessEnv} from './mock_env';
import {createGravityFixture,GRAVITY_TESTS} from '../src/studio/GravityTestCourse';
import {ARCHITECTURE_DEFAULT,ARCHITECTURE_FAMILIES,validateArchitectureStyle,drawArchitectureBody,drawArchitectureGuide} from '../src/visual/LivingArchitecture';
import {gameplaySnapshot,sameGameplay} from '../src/composer/ComparisonSession';
import {telemetry} from '../src/debug/DevelopmentTelemetry';
import type {Platform} from '../src/types';
telemetry.setEnabled(false);const env=setupHeadlessEnv();
const palettes=['jade','porcelain','obsidian'] as const;
assert.equal(validateArchitectureStyle({palette:'invalid' as any,detail:9,depth:-3,environment:NaN}).palette,'jade');
assert.equal(validateArchitectureStyle({detail:9}).detail,1);
assert.equal(validateArchitectureStyle({depth:-3}).depth,0);
let specimens=0,frames=0,ticks=0;
const c=new env.MockCanvas() as any,ctx=c.getContext('2d');
const p:Platform={id:'specimen',rowIdx:3,x:150,y:85,width:120,height:50,val:7,displayText:'7',isCorrect:false};
for(const family of ARCHITECTURE_FAMILIES)for(const palette of palettes)for(const shape of ['bar','disc','narrow','split','ring','hex'] as const)for(const warning of [0,.5,1]){
 const style=validateArchitectureStyle({...ARCHITECTURE_DEFAULT,palette});
 drawArchitectureGuide(ctx,p,family.id,{x:150,y:85},style);
 drawArchitectureBody(ctx,p,shape,family.id,style,{active:true,occupied:false,earned:false,future:false,warning,impact:warning,fracture:warning});specimens++;
}
for(const {id} of GRAVITY_TESTS){
 const a=createGravityFixture(new env.MockCanvas() as any,id).engine,b=createGravityFixture(new env.MockCanvas() as any,id).engine;
 try{
 a.renderer.setStudioSeed('visual-invariance');b.renderer.setStudioSeed('visual-invariance');assert.ok(sameGameplay(a,b));
 for(let i=0;i<650;i++){
  a.update(1/60);b.update(1/60);ticks++;
  if(i%9===0){
   const before=gameplaySnapshot(b);
   for(const palette of palettes){b.renderer.setArchitecture({palette});b.draw();frames++;assert.deepEqual(gameplaySnapshot(b),before);}
   a.draw();assert.ok(sameGameplay(a,b),'visual rendering mutated gameplay: '+id+'/'+i);
  }
 }
 }finally{a.cleanup();b.cleanup();}
}
console.log(`PASS LA visual: ${specimens} family/palette/shape/warning specimens; ${frames} isolated live renders; ${ticks} paired real-engine ticks; original/new gameplay parity`);
