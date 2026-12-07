/** Portable raster scenery separate from compact world settings. Untrusted data only:
 * no URLs, scripts, executable markup or gameplay mutation. */
export const SCENE_KEY='jumpmath-scene-preview-v1';
const MAX_BYTES=2_000_000, MAX_ASSET=1_500_000, MAX_PIXELS=8_388_608;
export const MAX_SCENE_JSON=2_800_000;
export interface SceneAsset {id:string;png:string}
export interface SceneNode {id:string;parent:string|null;asset:string|null;order:number;x:number;y:number;scale:number;rotation:number;opacity:number;parallax:number;reactivity:number;enabled:boolean}
export interface ScenePackage {schema:'jumpmath-scene-package/v1';assets:SceneAsset[];nodes:SceneNode[]}
export const emptyScene=():ScenePackage=>({schema:'jumpmath-scene-package/v1',assets:[],nodes:[]});
const idOk=(x:unknown):x is string=>typeof x==='string'&&/^[a-z][a-z0-9_-]{0,31}$/.test(x);
const plain=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x)&&(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
const finite=(x:unknown,lo:number,hi:number):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=lo&&x<=hi;
/** Preflight before browser decode. Decoded dimensions are checked again by the renderer. */
export function inspectRaster(png:unknown){if(typeof png!=='string'||png.length>MAX_ASSET*4/3+30||!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(png))throw Error('Expected bounded embedded PNG');const b=atob(png.slice(22));if(b.length<33||b.length>MAX_ASSET||b.slice(0,8)!=='\x89PNG\r\n\x1a\n'||b.slice(12,16)!=='IHDR')throw Error('Invalid PNG');const u=(i:number)=>b.charCodeAt(i)*16777216+b.charCodeAt(i+1)*65536+b.charCodeAt(i+2)*256+b.charCodeAt(i+3);const width=u(16),height=u(20);if(u(8)!==13||width<1||height<1||width>2048||height>2048)throw Error('PNG dimensions exceed 2048 × 2048');return {width,height,bytes:b.length};}
export function validateScene(raw:unknown):ScenePackage{
 if(!plain(raw)||raw.schema!=='jumpmath-scene-package/v1'||Object.keys(raw).some(k=>!['schema','assets','nodes'].includes(k))||!Array.isArray(raw.assets)||raw.assets.length>8||!Array.isArray(raw.nodes)||raw.nodes.length>24)throw Error('Invalid scene envelope');
 const assets=new Set<string>(),nodes=new Map<string,SceneNode>();let bytes=0,pixels=0;
 for(const a of raw.assets){if(!plain(a)||!idOk(a.id)||assets.has(a.id)||Object.keys(a).some(k=>!['id','png'].includes(k)))throw Error('Invalid or duplicate asset');const p=inspectRaster(a.png);bytes+=p.bytes;pixels+=p.width*p.height;assets.add(a.id);}
 if(bytes>MAX_BYTES||pixels>MAX_PIXELS)throw Error('Scene image budget exceeded');
 for(const n of raw.nodes){if(!plain(n)||!idOk(n.id)||nodes.has(n.id)||Object.keys(n).some(k=>!['id','parent','asset','order','x','y','scale','rotation','opacity','parallax','reactivity','enabled'].includes(k))||!(n.parent===null||idOk(n.parent))||!(n.asset===null||idOk(n.asset)&&assets.has(n.asset))||!finite(n.order,-100,100)||!finite(n.x,-1600,1600)||!finite(n.y,-1600,1600)||!finite(n.scale,.1,4)||!finite(n.rotation,-180,180)||!finite(n.opacity,0,1)||!finite(n.parallax,0,2)||!finite(n.reactivity,0,1)||typeof n.enabled!=='boolean')throw Error('Invalid scene node');nodes.set(n.id,n as unknown as SceneNode);}
 for(const n of nodes.values()){let p=n.parent;const seen=new Set([n.id]);while(p!==null){const parent=nodes.get(p);if(!parent||seen.has(p)||seen.size>=8||parent.asset!==null)throw Error('Invalid parent, hierarchy cycle or depth');seen.add(p);p=parent.parent;}}
 if(JSON.stringify(raw).length>MAX_SCENE_JSON)throw Error('Scene JSON too large');return JSON.parse(JSON.stringify(raw));
}
export function defaultNode(id:string,asset:string|null=null):SceneNode{return {id,parent:null,asset,order:0,x:250,y:400,scale:1,rotation:0,opacity:.35,parallax:.15,reactivity:.4,enabled:true};}
export function parseScene(raw:string){if(raw.length>MAX_SCENE_JSON)throw Error('Scene JSON too large');return validateScene(JSON.parse(raw));}
export async function readSceneRaster(file:File){if(file.size>MAX_ASSET)throw Error('PNG exceeds 1.5 MB asset budget');const b=new Uint8Array(await file.arrayBuffer());let binary='';for(let i=0;i<b.length;i+=8192)binary+=String.fromCharCode(...b.subarray(i,i+8192));const png='data:image/png;base64,'+btoa(binary);const meta=inspectRaster(png);if(typeof Image!=='undefined'){const im=new Image();im.src=png;await im.decode();if(im.naturalWidth!==meta.width||im.naturalHeight!==meta.height)throw Error('Decoded dimensions mismatch');}return png;}
/** Cached topology and per-renderer decoded images. Group transforms compose recursively. */
export class SceneRenderer {
 private sources=new Map<string,string>();private scene=emptyScene();private images=new Map<string,HTMLImageElement>();private children=new Map<string|null,SceneNode[]>();
 set(value:ScenePackage|undefined){this.scene=value?validateScene(value):emptyScene();const previous=this.images,previousSources=this.sources;this.images=new Map();this.sources=new Map();this.children.clear();for(const n of this.scene.nodes){const list=this.children.get(n.parent)??[];list.push(n);this.children.set(n.parent,list);}for(const list of this.children.values())list.sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id));if(typeof Image!=='undefined')for(const a of this.scene.assets){const image=previousSources.get(a.id)===a.png?previous.get(a.id)??new Image():new Image();if(previousSources.get(a.id)!==a.png)image.src=a.png;this.images.set(a.id,image);this.sources.set(a.id,a.png);}}
 draw(ctx:CanvasRenderingContext2D,camX:number,camY:number,progress:number){const visit=(parent:string|null)=>{for(const n of this.children.get(parent)??[]){if(!n.enabled||n.opacity<=0)continue;ctx.save();ctx.globalAlpha*=n.opacity*(1-n.reactivity+n.reactivity*Math.max(.15,Math.min(1,progress)));ctx.translate(n.x-camX*n.parallax,n.y-camY*n.parallax);ctx.rotate(n.rotation*Math.PI/180);ctx.scale(n.scale,n.scale);if(n.asset){const image=this.images.get(n.asset);if(image?.complete&&image.naturalWidth>0&&image.naturalHeight>0&&image.naturalWidth<=2048&&image.naturalHeight<=2048){const w=Math.min(800,image.naturalWidth),h=w*image.naturalHeight/image.naturalWidth;ctx.drawImage(image,-w/2,-h/2,w,h);}}else visit(n.id);ctx.restore();}};visit(null);}
}
export function scenePreviewFromSearch(search:string,storage?:Pick<Storage,'getItem'>){const q=new URLSearchParams(search);if(q.get('reviewMode')!=='1'||q.get('worldPreview')!=='1')return;try{const raw=storage?.getItem(SCENE_KEY);return raw?parseScene(raw):undefined;}catch{return;}}
