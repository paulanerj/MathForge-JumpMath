import {defaultPerformance,PERFORMANCE_CHANNELS,type PerformanceConfig} from './CharacterPerformance';
import {DEFAULT_BEHAVIOR,type BehaviorConfig} from './BehaviorDirector';
import {MOTION_CHANNELS,defaultMotionTracks,type MotionTracks} from './MotionTracks';
import {EXTRA_LAYER_IDS,EXTRA_MOTIFS,defaultExtraLayers,validPng,type ExtraLayer,type ExtraLayerId} from './LayerAssets';
import {DEFAULT_TRACKS,DEFAULT_CURVE,EVENT_IDS,EASINGS,type ExpressionTracks} from './ExpressionTimeline';
/** Versioned, presentation-only authority. No executable strings or gameplay fields. */
export const LAYER_IDS = ['far','mid','near','nebula','stars','foreground'] as const;
export type LayerId = typeof LAYER_IDS[number];
export const WORLD_MOTIFS=['original','lattice','shell','field','grid','scan','filament','fringe','ring','mountains','crystals','clouds'] as const;
export type WorldMotif=typeof WORLD_MOTIFS[number];
export interface LayerConfig { enabled:boolean; parallax:number; opacity:number; }
export interface SceneryConfig {asset:WorldMotif;size:number;density:number;drift:number;color:string;}
export const SCENERY_IDS=['far','mid','near'] as const;
export type SceneryId=typeof SCENERY_IDS[number];
export interface WorldConfig {
  schema:'jumpmath-world/v1'; name:string;
  sky:{top:string;mid:string;base:string};
  material:{labelStyle:'legacy'|'engraved'|'ink';labelOutline:number;structure:string;accent:string;labelColor:string;labelSize:number;fillOpacity:number;asset:'original'|'porcelain'|'crystal'|'metal'};
  layers:Record<LayerId,LayerConfig>;
  reaction:{dissolve:boolean;dissolveDelayMs:number;dissolveDurationMs:number;activation:boolean;activationDelayMs:number;activationDurationMs:number;glow:number;path:boolean;pathWidth:number;energyColor:string};
  plasma:{opaque:boolean;bodyColor:string};
  character:{asset:'original'|'articulated'|'expressive';color:string;motion:number;landingDurationMs:number;worryAt:number;panicAt:number;franticAt:number;blinkMs:number;mouth:number;bodyWave:number;gaze:number;plasmaUrgencySeconds:number;behavior:BehaviorConfig;performance:PerformanceConfig};
  motionTracks:MotionTracks;
  timeline:ExpressionTracks;
  scenery:Record<SceneryId,SceneryConfig>;
  extraLayers:Record<ExtraLayerId,ExtraLayer>;
  interface:{accent:string;panel:string;text:string;hudOpacity:number;};
  music:{adaptive:boolean;pressure:number;fluency:number;achievement:number};
  hud:{ambientScale:number;ambientOpacity:number;ambientOffset:number;goalScale:number;goalOffset:number};
}
export const ASSETS={platform:['original','porcelain','crystal','metal'],character:['original','articulated','expressive']} as const;
export const ORIGINAL_WORLD:WorldConfig={schema:'jumpmath-world/v1',name:'Reference look',sky:{top:'#101628',mid:'#070814',base:'#04040c'},material:{labelStyle:'legacy',labelOutline:2,structure:'#8fd0ff',accent:'#d7e6ff',labelColor:'#f4f7ff',labelSize:33,fillOpacity:.14,asset:'original'},layers:{far:{enabled:true,parallax:.02,opacity:.16},mid:{enabled:true,parallax:.08,opacity:.22},near:{enabled:true,parallax:.25,opacity:.4},nebula:{enabled:true,parallax:.05,opacity:1},stars:{enabled:true,parallax:.05,opacity:1},foreground:{enabled:true,parallax:1.5,opacity:.22}},reaction:{dissolve:false,dissolveDelayMs:0,dissolveDurationMs:250,activation:false,activationDelayMs:0,activationDurationMs:300,glow:16,path:false,pathWidth:2,energyColor:'#80e8ed'},plasma:{opaque:false,bodyColor:'#48152e'},character:{asset:'original',color:'#9ce9f5',motion:1,landingDurationMs:350,worryAt:.6,panicAt:.35,franticAt:.2,blinkMs:2800,mouth:1,bodyWave:1,gaze:1,plasmaUrgencySeconds:5,behavior:{...DEFAULT_BEHAVIOR},performance:defaultPerformance()},extraLayers:defaultExtraLayers(),motionTracks:defaultMotionTracks(),timeline:Object.fromEntries(EVENT_IDS.map(id=>[id,{...DEFAULT_TRACKS[id],curve:{...DEFAULT_CURVE}}])) as ExpressionTracks,scenery:{far:{asset:'original',size:1,density:3,drift:0,color:'#8fd0ff'},mid:{asset:'original',size:1,density:6,drift:0,color:'#8fd0ff'},near:{asset:'original',size:1,density:14,drift:1,color:'#d7e6ff'}},interface:{accent:'#a2f4dc',panel:'#132536',text:'#e8eef8',hudOpacity:1},music:{adaptive:false,pressure:1,fluency:1,achievement:1},hud:{ambientScale:1.2,ambientOpacity:.1,ambientOffset:0,goalScale:.6,goalOffset:54}};
export type FieldSpec={path:string; label:string; kind:'number'|'boolean'|'color'|'enum'|'text'|'png'; min?:number;max?:number;step?:number;options?:readonly string[]};
const n=(path:string,label:string,min:number,max:number,step=.01):FieldSpec=>({path,label,kind:'number',min,max,step});
const b=(path:string,label:string):FieldSpec=>({path,label,kind:'boolean'});
const c=(path:string,label:string):FieldSpec=>({path,label,kind:'color'});
const e=(path:string,label:string,options:readonly string[]):FieldSpec=>({path,label,kind:'enum',options});
/** Inspector, patch engine, schema export and validator share this list. */
export const FIELDS:FieldSpec[]=[{path:'name',label:'World name',kind:'text'},c('sky.top','Sky center'),c('sky.mid','Sky middle'),c('sky.base','Sky edge'),c('material.structure','Platform outline'),c('material.accent','Atmospheric accent'),c('material.labelColor','Numeral color'),n('material.labelSize','Numeral size',22,36,1),n('material.fillOpacity','Material opacity',.05,1),e('material.asset','Platform material',ASSETS.platform),...LAYER_IDS.flatMap(id=>[b(`layers.${id}.enabled`,`${id}: visible`),n(`layers.${id}.parallax`,`${id}: parallax`,0,2),n(`layers.${id}.opacity`,`${id}: opacity`,0,1)]),b('reaction.dissolve','Dissolve solved row'),n('reaction.dissolveDelayMs','Dissolve delay',0,1000,10),n('reaction.dissolveDurationMs','Dissolve duration',0,1500,10),b('reaction.activation','Activate solved path'),n('reaction.activationDelayMs','Activation delay',0,1000,10),n('reaction.activationDurationMs','Activation ramp',0,1500,10),n('reaction.glow','Activation glow',0,32,1),b('reaction.path','Connect activated platforms'),n('reaction.pathWidth','Path width',1,6,1),c('reaction.energyColor','Energy color'),b('plasma.opaque','Opaque Plasma body'),c('plasma.bodyColor','Plasma depth color'),e('character.asset','Character rig',ASSETS.character),c('character.color','Character material'),n('character.motion','Joint motion',0,1.5),n('character.landingDurationMs','Legacy rig landing settle',100,1000,10),n('character.worryAt','Concern begins (remaining ratio)',.45,.85),n('character.panicAt','Panic begins (remaining ratio)',.21,.44),n('character.franticAt','Frantic begins (remaining ratio)',.05,.20),n('character.blinkMs','Blink interval (ms)',800,6000,100),n('character.mouth','Mouth expressiveness',0,1.5),n('character.bodyWave','Body articulation',0,1.5),n('character.gaze','Eye movement',0,1.5),n('character.plasmaUrgencySeconds','Physical Plasma warning horizon (seconds)',2,8,.25),...EVENT_IDS.flatMap(id=>[n(`timeline.${id}.delayMs`,`${id} delay (ms)`,0,1000,10),n(`timeline.${id}.durationMs`,`${id} duration (ms)`,100,2000,10),n(`timeline.${id}.amplitude`,`${id} intensity`,0,1.5),e(`timeline.${id}.easing`,`${id} curve`,EASINGS),b(`timeline.${id}.curve.enabled`,`${id}: authored keys`),...([0,1,2,3,4] as const).map(i=>n(`timeline.${id}.curve.k${i}`,`${id}: key ${i*25}%`,-1,1.5,.05))]),...SCENERY_IDS.flatMap(id=>[e(`scenery.${id}.asset`,`${id}: scenery asset`,WORLD_MOTIFS),n(`scenery.${id}.size`,`${id}: size`,.4,2.5),n(`scenery.${id}.density`,`${id}: count`,0,24,1),n(`scenery.${id}.drift`,`${id}: ambient drift`,-2,2),c(`scenery.${id}.color`,`${id}: tint`)]),...EXTRA_LAYER_IDS.flatMap(id=>[b(`extraLayers.${id}.enabled`,`${id}: enabled`),n(`extraLayers.${id}.order`,`${id}: layer order`,0,5,1),e(`extraLayers.${id}.asset`,`${id}: asset`,EXTRA_MOTIFS),{path:`extraLayers.${id}.png`,label:`${id}: embedded PNG`,kind:'png' as const},n(`extraLayers.${id}.opacity`,`${id}: opacity`,0,1),n(`extraLayers.${id}.parallax`,`${id}: parallax`,0,2),n(`extraLayers.${id}.scale`,`${id}: scale`,.2,3),n(`extraLayers.${id}.density`,`${id}: count`,1,12,1),c(`extraLayers.${id}.color`,`${id}: tint`),n(`extraLayers.${id}.drift`,`${id}: drift`,-2,2)]),b('music.adaptive','Adaptive decision pressure'),n('music.pressure','Pressure mix',0,1.5),n('music.fluency','Fluency mix',0,1.5),n('music.achievement','Achievement mix',0,1.5),c('interface.accent','UI accent'),c('interface.panel','UI panel'),c('interface.text','UI text'),n('interface.hudOpacity','HUD background opacity',.55,1),n('hud.ambientScale','Ambient numeral scale',.5,2),n('hud.ambientOpacity','Ambient numeral opacity',.05,.5),n('hud.ambientOffset','Ambient numeral offset',-100,100,1),n('hud.goalScale','Objective size',.4,1.2),n('hud.goalOffset','Objective offset',24,100,1)];
FIELDS.push(e('material.labelStyle','Numeral treatment',['legacy','engraved','ink']),n('material.labelOutline','Numeral outline',0,4,.25),...MOTION_CHANNELS.flatMap(channel=>[b(`motionTracks.${channel}.enabled`,`${channel}: authored track`),...([0,1,2,3,4] as const).map(i=>n(`motionTracks.${channel}.k${i}`,`${channel}: ${i*25}%`,-1,1.5,.05))]));
FIELDS.push(b('character.behavior.enabled','Behavior director enabled'),n('character.behavior.curiosityDelayMs','Curiosity delay (ms)',300,5000,100),n('character.behavior.idleCycleMs','Idle acting cycle (ms)',2800,12000,100),n('character.behavior.transitionMs','Expression blend (ms)',60,500,10),n('character.behavior.memoryMs','Emotional memory (ms)',3000,30000,500),n('character.behavior.motionGain','Regional movement intensity',0,1.5,.05),n('character.behavior.reactionMs','Behavior reaction (ms)',600,2500,50));
FIELDS.push(b('character.performance.enabled','Whole-body performance enabled'),...PERFORMANCE_CHANNELS.flatMap(id=>[n(`character.performance.tracks.${id}.gain`,`${id}: performance strength`,0,1.5,.05),n(`character.performance.tracks.${id}.lag`,`${id}: regional delay`,0,.25,.01),b(`character.performance.tracks.${id}.authored`,`${id}: custom curve`),...([0,1,2,3,4] as const).map(i=>n(`character.performance.tracks.${id}.k${i}`,`${id}: key ${i*25}%`,-1,1,.05))]));
const byPath=new Map(FIELDS.map(f=>[f.path,f]));
export function cloneWorld(value:WorldConfig):WorldConfig {return JSON.parse(JSON.stringify(value));}
export function getField(world:WorldConfig,path:string):unknown {return path.split('.').reduce<any>((v,k)=>v?.[k],world);}
function putField(world:WorldConfig,path:string,value:unknown){const parts=path.split('.');const key=parts.pop()!;const parent=parts.reduce<any>((v,k)=>v[k],world);parent[key]=value;}
function checked(field:FieldSpec,value:unknown):boolean {
  switch(field.kind){case 'number':return typeof value==='number'&&Number.isFinite(value)&&value>=field.min!&&value<=field.max!;case 'boolean':return typeof value==='boolean';case 'color':return typeof value==='string'&&/^#[0-9a-fA-F]{6}$/.test(value);case 'enum':return typeof value==='string'&&field.options!.includes(value);case 'png':return validPng(value);case 'text':return typeof value==='string'&&value.trim().length>0&&value.length<=80;}
}
function plain(v:unknown):v is Record<string,unknown>{return !!v&&typeof v==='object'&&!Array.isArray(v)&&(Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null);}
export function validateWorld(raw:unknown):WorldConfig{
  if(!plain(raw)||raw.schema!=='jumpmath-world/v1')throw Error('Unsupported world schema');
  const walk=(obj:unknown,base:string)=>{if(!plain(obj))throw Error(`Invalid object: ${base}`);for(const [k,v] of Object.entries(obj)){const p=base?`${base}.${k}`:k;if(p==='schema')continue;if(byPath.has(p)){if(!checked(byPath.get(p)!,v))throw Error(`Invalid value: ${p}`);}else if(FIELDS.some(f=>f.path.startsWith(p+'.')))walk(v,p);else throw Error(`Unknown or protected path: ${p}`);}};
  // Additive migration: R1 exports remain valid, with only new fields defaulted.
  walk(raw,'');
  const expanded=JSON.parse(JSON.stringify(raw));
  if(expanded.motionTracks===undefined)expanded.motionTracks=defaultMotionTracks();
  if(plain(expanded.material)){if(expanded.material.labelStyle===undefined)expanded.material.labelStyle='legacy';if(expanded.material.labelOutline===undefined)expanded.material.labelOutline=2;}
  for(const group of ['timeline','scenery','interface','extraLayers','music'] as const)if(expanded[group]===undefined)expanded[group]=JSON.parse(JSON.stringify(ORIGINAL_WORLD[group]));
  if(plain(expanded.timeline))for(const id of EVENT_IDS){if(plain(expanded.timeline[id])&&expanded.timeline[id].curve===undefined)expanded.timeline[id].curve={...DEFAULT_CURVE};}
  if(plain(expanded.character))for(const k of ['worryAt','panicAt','franticAt','blinkMs','mouth','bodyWave','gaze','plasmaUrgencySeconds'] as const)if(expanded.character[k]===undefined)expanded.character[k]=ORIGINAL_WORLD.character[k];
  if(plain(expanded.character)&&expanded.character.behavior===undefined)expanded.character.behavior={...DEFAULT_BEHAVIOR};
  if(plain(expanded.character)&&expanded.character.performance===undefined)expanded.character.performance=defaultPerformance();
  for(const field of FIELDS){if(!checked(field,getField(expanded as WorldConfig,field.path)))throw Error(`Missing/invalid field: ${field.path}`);}
  if(JSON.stringify(expanded).length>64000)throw Error('World exceeds 64 KB authoring budget');
  return cloneWorld(expanded as WorldConfig);
}
export interface WorldPatch {schema:'jumpmath-world-patch/v1';changes:{op:'set';path:string;value:unknown}[]}
export function applyPatch(base:WorldConfig,raw:unknown):WorldConfig{
  if(!plain(raw)||raw.schema!=='jumpmath-world-patch/v1'||!Array.isArray(raw.changes)||raw.changes.length>FIELDS.length||Object.keys(raw).some(k=>!['schema','changes'].includes(k)))throw Error('Invalid patch envelope');
  const next=validateWorld(base);const seen=new Set<string>();
  for(const item of raw.changes){if(!plain(item)||item.op!=='set'||typeof item.path!=='string'||Object.keys(item).some(k=>!['op','path','value'].includes(k)))throw Error('Invalid patch operation');const field=byPath.get(item.path);if(!field||!checked(field,item.value)||seen.has(item.path))throw Error(`Invalid, duplicate or protected path: ${item.path}`);seen.add(item.path);putField(next,item.path,item.value);}
  return validateWorld(next);
}
export function changeField(base:WorldConfig,path:string,value:unknown){return applyPatch(base,{schema:'jumpmath-world-patch/v1',changes:[{op:'set',path,value}]});}
export function diffWorld(a:WorldConfig,b:WorldConfig){return FIELDS.filter(f=>getField(a,f.path)!==getField(b,f.path)).map(f=>({path:f.path,before:getField(a,f.path),after:getField(b,f.path)}));}
export class WorldHistory {
  private past:WorldConfig[]=[];private future:WorldConfig[]=[];private value:WorldConfig;
  constructor(initial:WorldConfig){this.value=validateWorld(initial);}
  get current(){return cloneWorld(this.value);}
  get canUndo(){return this.past.length>0;}get canRedo(){return this.future.length>0;}
  apply(next:WorldConfig){const valid=validateWorld(next);if(!diffWorld(this.value,valid).length)return;this.past.push(this.value);if(this.past.length>80)this.past.shift();this.value=valid;this.future=[];}
  undo(){if(this.canUndo){this.future.push(this.value);this.value=this.past.pop()!;}return this.current;}
  redo(){if(this.canRedo){this.past.push(this.value);this.value=this.future.pop()!;}return this.current;}
}
export function makePreset(id:'lattice'|'crystal'|'storm'|'garden'|'observatory'):WorldConfig{
  const v=cloneWorld(ORIGINAL_WORLD);v.reaction={...v.reaction,dissolve:true,activation:true,path:true};v.plasma.opaque=true;v.character.asset='expressive';v.material.fillOpacity=.9;v.material.labelStyle='engraved';v.material.labelOutline=2.5;v.material.labelSize=30;v.motionTracks=defaultMotionTracks(true);
  if(id==='lattice'){v.name='Celestial Lattice';v.material.asset='porcelain';v.sky={top:'#283d52',mid:'#142538',base:'#07111f'};v.material.structure='#a9d9d7';v.material.accent='#e5ead9';v.reaction.energyColor='#a2f4dc';v.layers.nebula.opacity=.25;v.layers.foreground.enabled=false;v.scenery.far={asset:'lattice',size:1.8,density:3,drift:.08,color:'#a9d9d7'};v.scenery.mid={asset:'shell',size:1.4,density:5,drift:.15,color:'#e5ead9'};}
  if(id==='crystal'){v.name='Frozen Observatory';v.material.asset='crystal';v.sky={top:'#403565',mid:'#1b2348',base:'#0d1028'};v.material.structure='#c6bbff';v.material.accent='#dfd4ff';v.character.color='#e6daff';v.reaction.energyColor='#c5b9ff';v.layers.far.opacity=.38;v.layers.mid.parallax=.045;v.layers.near.opacity=.7;v.scenery.far={asset:'mountains',size:2,density:4,drift:0,color:'#514a86'};v.scenery.mid={asset:'crystals',size:1.8,density:6,drift:.08,color:'#c6bbff'};v.scenery.near={asset:'crystals',size:.4,density:7,drift:.2,color:'#dfd4ff'};v.interface.accent='#c5b9ff';}
  if(id==='storm'){v.name='Storm Array';v.material.asset='metal';v.sky={top:'#573a41',mid:'#2c2139',base:'#151022'};v.material.structure='#ffbd83';v.material.accent='#ffddb7';v.character.color='#ffd39e';v.reaction.energyColor='#ffca80';v.layers.nebula.opacity=.65;v.layers.near.parallax=.45;v.layers.foreground.opacity=.15;v.scenery.far={asset:'clouds',size:2.4,density:4,drift:.4,color:'#804d5e'};v.scenery.mid={asset:'filament',size:2,density:6,drift:.6,color:'#ffbd83'};v.scenery.near={asset:'clouds',size:1,density:5,drift:1.3,color:'#d88475'};v.interface.accent='#ffca80';}
  if(id==='garden'){v.name='Verdant Numerix';v.sky={top:'#294b43',mid:'#183b37',base:'#091e27'};v.material.asset='porcelain';v.material.structure='#b5d7b0';v.material.accent='#c9db9e';v.character.color='#b5efe1';v.reaction.energyColor='#b1e7b7';v.layers.foreground.enabled=false;v.scenery.far.asset='mountains';v.scenery.far.color='#42655a';v.extraLayers.a={...v.extraLayers.a,enabled:true,asset:'grove',color:'#86b5a0',opacity:.25,scale:2.4,parallax:.12,density:5};v.extraLayers.b={...v.extraLayers.b,enabled:true,asset:'arch',color:'#c6d1ab',opacity:.22,scale:1.6,parallax:.27,density:3};}
  if(id==='observatory'){v.name='Amber Observatory';v.sky={top:'#51423d',mid:'#272c3b',base:'#141a26'};v.material.asset='metal';v.material.structure='#e1bd88';v.material.accent='#f1d8a8';v.character.color='#e1d4aa';v.reaction.energyColor='#ffe2a6';v.layers.nebula.opacity=.3;v.extraLayers.a={...v.extraLayers.a,enabled:true,asset:'observatory',color:'#e2bf8e',opacity:.22,scale:2.6,density:3,drift:.15};v.extraLayers.b={...v.extraLayers.b,enabled:true,asset:'ribbons',color:'#a1bbc9',opacity:.16,scale:2,density:5,parallax:.28};}
  return validateWorld(v);
}
