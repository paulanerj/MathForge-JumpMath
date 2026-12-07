/** Bounded embedded raster assets. No external URLs, SVG, code, or unbounded image allocations. */
export const EXTRA_LAYER_IDS=['a','b','c','d','e','f'] as const;
export type ExtraLayerId=typeof EXTRA_LAYER_IDS[number];
export const EXTRA_MOTIFS=['arch','grove','observatory','ribbons','crystals','clouds','png'] as const;
export type ExtraMotif=typeof EXTRA_MOTIFS[number];
export type ExtraLayer={enabled:boolean;order:number;asset:ExtraMotif;png:string;opacity:number;parallax:number;scale:number;density:number;color:string;drift:number};
export const MAX_PNG_BYTES=7000;
/** Check the PNG signature and declared IHDR size before asking a browser to decode. */
export function validPng(value:unknown):value is string {
 if(value==='')return true;
 if(typeof value!=='string'||value.length>Math.ceil(MAX_PNG_BYTES/3)*4+22||!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value))return false;
 try{const raw=atob(value.slice(22));if(raw.length<33||raw.length>MAX_PNG_BYTES||raw.slice(0,8)!=='\x89PNG\r\n\x1a\n'||raw.slice(12,16)!=='IHDR')return false;const uint=(i:number)=>raw.charCodeAt(i)*16777216+raw.charCodeAt(i+1)*65536+raw.charCodeAt(i+2)*256+raw.charCodeAt(i+3);const width=uint(16),height=uint(20);return uint(8)===13&&width>=1&&height>=1&&width<=1024&&height<=1024;}catch{return false;}
}
export function defaultExtraLayers():Record<ExtraLayerId,ExtraLayer>{return Object.fromEntries(EXTRA_LAYER_IDS.map((id,i)=>[id,{enabled:false,order:i,asset:'arch',png:'',opacity:.18,parallax:.12,scale:1,density:3,color:'#c5d8e6',drift:0}])) as Record<ExtraLayerId,ExtraLayer>;}
export function orderedLayers(layers:Record<ExtraLayerId,ExtraLayer>){return EXTRA_LAYER_IDS.map(id=>({id,...layers[id]})).filter(l=>l.enabled).sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id));}
export async function readPng(file:File):Promise<string>{if(file.size>MAX_PNG_BYTES)throw Error('PNG exceeds 7,000-byte embedded asset budget');const bytes=new Uint8Array(await file.arrayBuffer());const value='data:image/png;base64,'+btoa(String.fromCharCode(...bytes));if(!validPng(value))throw Error('Invalid PNG or dimensions exceed 1024 × 1024');return value;}
