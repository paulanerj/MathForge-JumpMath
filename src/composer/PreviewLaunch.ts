import { validateWorld,makePreset,type WorldConfig } from './WorldConfig';
export const PREVIEW_KEY='jumpmath-composer-preview-v1';
/** Explicit experimental entry point. Invalid imports never fall back to executable content. */
export function worldPreviewFromSearch(search:string,storage?:Pick<Storage,'getItem'>):WorldConfig|undefined{
  const q=new URLSearchParams(search);if(q.get('reviewMode')!=='1')return;
  const preset=q.get('worldPreset');if(preset==='lattice'||preset==='crystal'||preset==='storm'||preset==='garden'||preset==='observatory')return makePreset(preset);
  if(q.get('worldPreview')==='1'&&storage){try{const raw=storage.getItem(PREVIEW_KEY);if(raw&&raw.length<=64000)return validateWorld(JSON.parse(raw));}catch{/* invalid/blocked storage */}}
}
