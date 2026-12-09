import assert from 'node:assert/strict';
import {SoundEngine} from '../src/audio/SoundEngine';
class Param {value=1;setValueAtTime(){}exponentialRampToValueAtTime(){}setTargetAtTime(){}}
class Node {gain=new Param();frequency=new Param();type='';onended:(()=>void)|null=null;disconnected=false;stopped=false;connect(){}disconnect(){this.disconnected=true;}start(){}stop(){this.stopped=true;}}
class Context {
 state='running';currentTime=0;destination=new Node();nodes:Node[]=[];suspends:(()=>void)[]=[];resumes=0;closed=false;
 node(){const n=new Node();this.nodes.push(n);return n;}
 createGain(){return this.node();}createOscillator(){return this.node();}createBiquadFilter(){return this.node();}
 suspend(){return new Promise<void>(resolve=>{this.suspends.push(()=>{this.state='suspended';resolve();});});}
 resume(){this.resumes++;this.state='running';return Promise.resolve();}
 close(){this.closed=true;this.state='closed';return Promise.resolve();}
}
Object.defineProperty(globalThis,'window',{value:{AudioContext:Context},configurable:true});
const audio=new SoundEngine();audio.init();const c=audio.ctx as unknown as Context;
assert.equal(audio.resourceCounts().bedOscillators,3);
let checks=0;
for(let i=0;i<300;i++){
 audio.play('motion.depart');audio.play('math.resolve');audio.play('pressure.tick');
 const active=c.nodes.filter(n=>n.onended);
 assert.ok(active.length>=3);
 for(const n of active)n.onended?.();
 assert.equal(audio.resourceCounts().voices,0);checks++;
}
audio.play('motion.depart');assert.equal(audio.resourceCounts().voices,1);
audio.suspend();const before=c.nodes.length;audio.play('motion.depart');assert.equal(c.nodes.length,before);
audio.resume();assert.ok(c.resumes>0);c.suspends.shift()!();await Promise.resolve();await Promise.resolve();await Promise.resolve();
assert.equal(c.state,'running');checks++;
audio.suspend();audio.dispose();c.suspends.shift()!();await Promise.resolve();await Promise.resolve();
assert.deepEqual(audio.resourceCounts(),{voices:0,bedOscillators:0,bedNodes:0,buses:0,hasContext:false});
assert.ok(c.closed);assert.ok(c.nodes.every(n=>n.disconnected));checks++;
audio.init();assert.equal(audio.resourceCounts().bedOscillators,3);audio.dispose();checks++;
console.log('PASS ZYRX audio ownership: '+checks+' cycles/invariants; finite voice cleanup, hidden input suppression, suspend/resume race and disposal');
