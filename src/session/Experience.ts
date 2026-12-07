import {normalizeProgress,type PlayerProgress} from './StoredSettings';
/** Campaign identities are separate from review and visual selection. The legacy
 * Journey key remains readable; Adventure must never overwrite it. */
export type CampaignMode='journey'|'adventure';
export interface Experience {mode:CampaignMode;styled:boolean;review:boolean;experimental:boolean;scene:string|null}
export function resolveExperience(search:string):Experience {
 const q=new URLSearchParams(search),review=q.get('reviewMode')==='1';
 const mode:CampaignMode=!review&&q.get('experience')==='adventure'?'adventure':'journey';
 return {mode,styled:q.get('experience')==='journey'||mode==='adventure',review,experimental:review,scene:q.get('scene')};
}
export const campaignKey=(mode:CampaignMode)=>mode==='adventure'?'jumpmath_adventure_progress_v1':'zyrxmath_progress_v2';
export function readCampaign(storage:Pick<Storage,'getItem'>,mode:CampaignMode):PlayerProgress {try{return normalizeProgress(JSON.parse(storage.getItem(campaignKey(mode))??'null'));}catch{return normalizeProgress(null);}}
export function writeCampaign(storage:Pick<Storage,'setItem'>,mode:CampaignMode,progress:PlayerProgress,review:boolean):boolean {if(review)return false;try{storage.setItem(campaignKey(mode),JSON.stringify(normalizeProgress(progress)));return true;}catch{return false;}}
