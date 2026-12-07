/** React + jsdom campaign lifecycle. Real game engine and production pointer path;
 * mocked canvas/RAF, not a substitute for hosted physical-device testing. */
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
const dom=new JSDOM('<!doctype html><div id="root"></div>',{url:'https://jumpmath.test/?experience=adventure',pretendToBeVisual:true});
const g=globalThis as any;Object.assign(g,{window:dom.window,document:dom.window.document,location:dom.window.location,localStorage:dom.window.localStorage,sessionStorage:dom.window.sessionStorage,HTMLCanvasElement:dom.window.HTMLCanvasElement,Element:dom.window.Element,IS_REACT_ACT_ENVIRONMENT:true});
Object.defineProperty(g,'navigator',{value:dom.window.navigator,configurable:true});
let seq=0;const frames=new Map<number,FrameRequestCallback>();g.requestAnimationFrame=(cb:FrameRequestCallback)=>{frames.set(++seq,cb);return seq;};g.cancelAnimationFrame=(id:number)=>frames.delete(id);
const noop=()=>{};const ctx=new Proxy({measureText:()=>({width:24}),createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop}),createPattern:()=>null,getLineDash:()=>[]},{get:(o:any,k)=>k in o?o[k]:noop,set:(o:any,k,v)=>{o[k]=v;return true;}});
(dom.window.HTMLCanvasElement.prototype as any).getContext=()=>ctx;(dom.window.HTMLCanvasElement.prototype as any).getBoundingClientRect=()=>({left:0,top:0,width:500,height:800});
const {telemetry}=await import('../src/debug/DevelopmentTelemetry');telemetry.setEnabled(false);
const {GameEngine}=await import('../src/engine/GameEngine');const {CAMPAIGN_SECTORS}=await import('../src/engine/LevelDatabase');const {normalizeProgress}=await import('../src/session/StoredSettings');const {campaignKey,readCampaign}=await import('../src/session/Experience');
const {default:App}=await import('../src/App');
let active:InstanceType<typeof GameEngine>|null=null;const originalStart=GameEngine.prototype.start;GameEngine.prototype.start=function(){active=this;return originalStart.call(this);};
const original=JSON.stringify(normalizeProgress({totalCorrect:27,highScore:15,restoredLevels:[CAMPAIGN_SECTORS[0].levels[0].id]}));localStorage.setItem(campaignKey('journey'),original);localStorage.setItem('zyrxmath_audio_muted_v1','1');
const el=document.querySelector('#root')!;let root=createRoot(el);
async function click(selector:string){const b=el.querySelector(selector) as HTMLElement;assert.ok(b,`Missing ${selector}`);await act(async()=>b.click());}
async function button(label:string){const b=Array.from(el.querySelectorAll('button')).find(b=>b.textContent?.trim()===label);assert.ok(b,`Missing ${label}`);await act(async()=>b.click());}
function tick(e:InstanceType<typeof GameEngine>,n=1){for(let i=0;i<n;i++){e.update(1/60);e.frameDecision();}}
try{
 await act(async()=>root.render(React.createElement(App)));assert.ok(el.textContent?.includes('Adventure restoration'));await button('Campaign');await click('.sector-card');await click('.ready-screen');assert.ok(active);const e=active as InstanceType<typeof GameEngine>;assert.equal(e.adventure?.variant,'expedition');
 for(let row=1;row<=e.WIN_CONDITION;row++){
  tick(e);const p=e.platformManager.platforms.find(p=>p.rowIdx===row&&p.isCorrect&&!p.shattered)!;assert.ok(p);let w=0;while(!e.adventure!.safeJump(e,p)&&w++<180)tick(e);assert.ok(e.adventure!.safeJump(e,p));e.draw();const pr=e.renderer.lastWorldProjection!;const canvas=el.querySelector('canvas')!;
  await act(async()=>{canvas.dispatchEvent(new dom.window.MouseEvent('click',{bubbles:true,clientX:p.x+pr.width/2-pr.x+pr.shakeX,clientY:p.y+pr.height/2-pr.y+pr.shakeY}));assert.equal(e.targetPlatform?.id,p.id);for(let i=0;i<120&&e.state.zyx.currentRow<row;i++)tick(e);});assert.equal(e.state.zyx.currentRow,row);
 }
 assert.equal(e.state.status,'level_complete');const after=readCampaign(localStorage,'adventure');assert.equal(after.totalCorrect,e.WIN_CONDITION);assert.equal(after.totalGames,1);assert.equal(after.highScore,e.WIN_CONDITION);assert.equal(after.restoredLevels[0],CAMPAIGN_SECTORS[0].levels[0].id);assert.equal(after.resumeLevelIndex,1);assert.equal(localStorage.getItem(campaignKey('journey')),original);
 // Completion is durable before the player presses Continue. Closing and reopening
 // the app (same origin) must resume the next level, not double-credit the previous one.
 await act(async()=>root.unmount());assert.equal(frames.size,0);root=createRoot(el);await act(async()=>root.render(React.createElement(App)));await button('Continue');assert.ok(el.querySelector('.ready-meta')?.textContent?.includes('L2/'));await click('.ready-screen');assert.equal((active as InstanceType<typeof GameEngine>).state.schema.id,CAMPAIGN_SECTORS[0].levels[1].id);assert.deepEqual(readCampaign(localStorage,'adventure'),after);assert.equal(localStorage.getItem(campaignKey('journey')),original);
 console.log('PASS: actual React Adventure title → campaign → ready → pointer-driven completion → unmount → reopen → Continue L2; atomic save and Journey isolation');
}finally{await act(async()=>root.unmount());GameEngine.prototype.start=originalStart;dom.window.close();assert.equal(frames.size,0);}
