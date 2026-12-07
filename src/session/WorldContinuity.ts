import type {Vector2D} from '../types';
/** Single-use handoff authority for experimental connected traversal. Coordinates are
 * absolute world units. A new level still owns its timer, math and entrance reset. */
export interface WorldLandmark {levelId:string;anchor:Vector2D}
export interface ContinuationTicket extends WorldLandmark {nextId:string;camera:Vector2D;elapsed:number}
const point=(p:Vector2D)=>({x:p.x,y:p.y});
const valid=(p:Vector2D)=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.abs(p.x)<1e7&&Math.abs(p.y)<1e7;
export class WorldContinuity {
 private ticket:ContinuationTicket|null=null;
 private history:WorldLandmark[]=[];
 sameState(other:WorldContinuity){const a=this.ticket,b=other.ticket;if(!!a!==!!b||a&&b&&(a.levelId!==b.levelId||a.nextId!==b.nextId||a.elapsed!==b.elapsed||a.anchor.x!==b.anchor.x||a.anchor.y!==b.anchor.y||a.camera.x!==b.camera.x||a.camera.y!==b.camera.y))return false;return this.history.length===other.history.length&&this.history.every((m,i)=>{const n=other.history[i];return m.levelId===n.levelId&&m.anchor.x===n.anchor.x&&m.anchor.y===n.anchor.y;});}

 get pending(){return this.ticket?{...this.ticket,anchor:point(this.ticket.anchor),camera:point(this.ticket.camera)}:null;}
 get hasLandmarks(){return this.history.length>0;}
 get landmarks(){return this.history.map(l=>({...l,anchor:point(l.anchor)}));}
 begin(from:string,to:string,anchor:Vector2D,camera:Vector2D){
  if(this.ticket||!from||!to||from===to||!valid(anchor)||!valid(camera))return false;
  this.ticket={levelId:from,nextId:to,anchor:point(anchor),camera:point(camera),elapsed:0};return true;
 }
 get ready(){return !!this.ticket&&this.ticket.elapsed>=1.4;}
 /** True exactly once when the fixed simulation clock reaches the handoff boundary. */
 advance(dt:number){const wasReady=this.ready;if(this.ticket&&Number.isFinite(dt)&&dt>0)this.ticket.elapsed=Math.min(1.4,this.ticket.elapsed+dt);return !wasReady&&this.ready;}
 consume(from:string,to:string):ContinuationTicket|null{
  const t=this.ticket;this.ticket=null;
  if(!t||t.levelId!==from||t.nextId!==to||t.elapsed<1.4)return null;
  this.history.push({levelId:t.levelId,anchor:point(t.anchor)});if(this.history.length>12)this.history.shift();return {...t,anchor:point(t.anchor),camera:point(t.camera)};
 }
 cancel(){this.ticket=null;}
 reset(){this.cancel();this.history=[];}
}
