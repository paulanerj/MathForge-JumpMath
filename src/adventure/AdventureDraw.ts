import type {GameEngine} from '../engine/GameEngine';
import type {Platform} from '../types';
import {behavior,ADVENTURE_RULES} from './AdventureRules';
/** Semantic markers for every option in a row, never a cue to the correct answer. */
export function drawAdventurePlatform(ctx:CanvasRenderingContext2D,e:GameEngine,p:Platform){const a=e.adventure;if(!a)return;
 const type=behavior(p.rowIdx);ctx.save();ctx.strokeStyle='#ffc98b';ctx.fillStyle='#ffd68f';ctx.lineWidth=2;
 if(type==='breakaway'){const left=a.remaining();if(a.living&&a.support===p.id&&left!==null){ctx.strokeStyle=left<1.5?'#ff7461':'#ffc98b';ctx.lineWidth=2+(1-left/a.supportDuration)*2;}ctx.beginPath();ctx.moveTo(p.x-36,p.y+8);ctx.lineTo(p.x-28,p.y+15);ctx.lineTo(p.x-19,p.y+8);ctx.stroke();if(a.support===p.id){const left=a.remaining()??0;ctx.fillRect(p.x-35,p.y+19,70*(left/a.supportDuration),3);}}
 if(type==='moving'&&p.rowIdx>e.state.zyx.currentRow){ctx.beginPath();ctx.moveTo(p.x-46,p.y+17);ctx.lineTo(p.x-57,p.y+17);ctx.lineTo(p.x-50,p.y+11);ctx.moveTo(p.x+46,p.y+17);ctx.lineTo(p.x+57,p.y+17);ctx.lineTo(p.x+50,p.y+11);ctx.stroke();}
 if(p.rowIdx===e.state.zyx.currentRow+1&&(!a.living||a.hasGem(p,e.state.zyx.currentRow))){ctx.beginPath();ctx.moveTo(p.x,p.y-40);ctx.lineTo(p.x+5,p.y-34);ctx.lineTo(p.x,p.y-28);ctx.lineTo(p.x-5,p.y-34);ctx.closePath();ctx.fill();if(a.living){ctx.strokeStyle='#fff0c2';ctx.stroke();}}
 ctx.restore();
}
export function drawAdventureHazard(ctx:CanvasRenderingContext2D,e:GameEngine){const a=e.adventure,o=a?.orbiter(e);if(!a||!o)return;ctx.save();ctx.translate(o.x,o.y);ctx.fillStyle='#c67a4d';ctx.strokeStyle='#ffdaab';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(0,0,o.r,o.r*.76,0,0,Math.PI*2);ctx.fill();ctx.stroke();
 // fins, eyes, and a thin visible collision perimeter distinguish the hunter from answer objects.
 for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(side*13,0);ctx.quadraticCurveTo(side*27,Math.sin(a.time*12)*8,side*25,-9);ctx.stroke();ctx.fillStyle='#fff5de';ctx.beginPath();ctx.arc(side*7,-3,4,0,Math.PI*2);ctx.fill();ctx.fillStyle='#40252c';ctx.beginPath();ctx.arc(side*7,-3,2,0,Math.PI*2);ctx.fill();}
 ctx.restore();}
export function drawAdventureHud(ctx:CanvasRenderingContext2D,e:GameEngine,w:number){const a=e.adventure;if(!a)return;ctx.save();ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillStyle='#fff0d2';const remaining=a.remaining();ctx.fillText(`ADVENTURE · ENERGY ${a.energy} · ${remaining===null?'':`BREAK ${remaining.toFixed(1)}s · `}FALLS ${a.failures}`,w/2,22);ctx.restore();}

/** Collapse debris exists only during the authoritative recovery, bounded to six pieces. */
export function drawAdventureCollapse(ctx:CanvasRenderingContext2D,e:GameEngine,p:Platform){if(!e.adventure?.living)return;const t=Math.max(0,Math.min(1,e.state.zyx.voidT??0));ctx.save();ctx.globalAlpha=1-t;ctx.fillStyle='#c69d7b';for(let i=0;i<6;i++){ctx.save();ctx.translate(p.x+(i-2.5)*16+(i-2.5)*t*14,p.y+t*t*80);ctx.rotate((i-2.5)*t);ctx.fillRect(-7,-5,14,10);ctx.restore();}ctx.restore();}
