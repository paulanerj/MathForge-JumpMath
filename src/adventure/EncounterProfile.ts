/** Encounter authoring is a separate gameplay contract, never part of a skin patch.
 * All peers share one profile and a deterministic path clock. */
export const ENCOUNTER_PATHS=['campaign','ellipse','figure-eight','patrol','sweep'] as const;
export type EncounterPath=typeof ENCOUNTER_PATHS[number];
export interface EncounterProfile {schema:'jumpmath-encounter/v1';primary:EncounterPath;secondary:EncounterPath;pace:number;double:boolean}
export const defaultEncounter=():EncounterProfile=>({schema:'jumpmath-encounter/v1',primary:'campaign',secondary:'campaign',pace:1,double:true});
export function validateEncounter(value:unknown):EncounterProfile {
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid encounter profile');const p=value as EncounterProfile;
 if(p.schema!=='jumpmath-encounter/v1'||Object.keys(p).some(k=>!['schema','primary','secondary','pace','double'].includes(k))||!ENCOUNTER_PATHS.includes(p.primary)||!ENCOUNTER_PATHS.includes(p.secondary)||typeof p.pace!=='number'||!Number.isFinite(p.pace)||p.pace<.85||p.pace>1.15||typeof p.double!=='boolean')throw Error('Invalid encounter path, pace or density');
 return {schema:p.schema,primary:p.primary,secondary:p.secondary,pace:p.pace,double:p.double};
}

export const ENCOUNTER_PREVIEW_KEY='jumpmath-encounter-preview-v1';
export function encounterPreviewFromSearch(search:string,storage?:Pick<Storage,'getItem'>):EncounterProfile|undefined{
 const q=new URLSearchParams(search);if(q.get('reviewMode')!=='1'||q.get('worldPreview')!=='1'||!['5','6'].includes(q.get('adventure')??''))return;
 try{const raw=storage?.getItem(ENCOUNTER_PREVIEW_KEY);return raw&&raw.length<=4096?validateEncounter(JSON.parse(raw)):undefined;}catch{return;}
}
