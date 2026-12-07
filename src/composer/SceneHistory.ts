import {validateScene,type ScenePackage} from './ScenePackage';
const KEY='jumpmath-scene-presets-v1';
const LIMIT=5_000_000;
/** Per-preview reversible scene edits. Assets count against history storage budget. */
export class SceneHistory{
 private past:ScenePackage[]=[];private future:ScenePackage[]=[];private value:ScenePackage;private rev=0;
 constructor(initial:ScenePackage){this.value=validateScene(initial);}
 get revision(){return this.rev;}
 get current(){return validateScene(this.value);}
 get canUndo(){return this.past.length>0;}get canRedo(){return this.future.length>0;}
 apply(next:ScenePackage){const v=validateScene(next);if(JSON.stringify(v)===JSON.stringify(this.value))return;this.past.push(this.value);this.value=v;this.rev++;this.future=[];while(this.past.length>40||this.past.length>1&&this.past.reduce((n,s)=>n+JSON.stringify(s).length,0)>LIMIT)this.past.shift();}
 undo(){if(this.canUndo){this.future.push(this.value);this.value=this.past.pop()!;this.rev++;}return this.current;}
 redo(){if(this.canRedo){this.past.push(this.value);this.value=this.future.pop()!;this.rev++;}return this.current;}
}
export function loadScenePresets(storage:Pick<Storage,'getItem'>):Record<string,ScenePackage>{const out:Record<string,ScenePackage>=Object.create(null);try{const raw=storage.getItem(KEY);if(!raw||raw.length>LIMIT)return out;const v=JSON.parse(raw);for(const [name,value] of Object.entries(v).slice(0,20)){if(/^[\w .-]{1,60}$/.test(name))out[name]=validateScene(value);}}catch{}return out;}
export function saveScenePreset(storage:Pick<Storage,'getItem'|'setItem'>,name:string,scene:ScenePackage){if(!/^[\w .-]{1,60}$/.test(name))throw Error('Use a 1–60 character preset name');const next={...loadScenePresets(storage),[name]:validateScene(scene)},raw=JSON.stringify(next);if(Object.keys(next).length>20||raw.length>LIMIT)throw Error('Scene preset storage budget exceeded');storage.setItem(KEY,raw);return next;}
