import { CAMPAIGN_SECTORS } from '../engine/LevelDatabase';

export interface SessionEvidence { cleanCorrects:number; hintedCorrects:number; mathMisses:number; waveDeaths:number; timerDeaths:number }
export interface PlayerProgress {
  restoredLevels:string[];sectorsCleared:string[];highScore:number;bestCombo:number;totalCorrect:number;totalGames:number;lastPlayed:number;
  resumeSectorId:string|null;resumeLevelIndex:number;lastSession:SessionEvidence|null;
}
const count=(v:unknown):number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0?v:0;
const object=(v:unknown):Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
/** Preserve legitimate v2 saves while rejecting malformed values and invalid campaign IDs. */
export function normalizeProgress(value:unknown):PlayerProgress {
  const p=object(value), ids=new Set(CAMPAIGN_SECTORS.map(s=>s.id));
  const cleared=Array.isArray(p.sectorsCleared)?[...new Set(p.sectorsCleared.filter((id):id is string=>typeof id==='string'&&ids.has(id)))]:[];
  const sector=CAMPAIGN_SECTORS.find(s=>s.id===p.resumeSectorId);
  const levelIds=new Set(CAMPAIGN_SECTORS.flatMap(s=>s.levels.map(l=>l.id)));
  const restoredLevels=[...new Set([...(Array.isArray(p.restoredLevels)?p.restoredLevels.filter((id):id is string=>typeof id==='string'&&levelIds.has(id)):[]),...CAMPAIGN_SECTORS.filter(s=>cleared.includes(s.id)).flatMap(s=>s.levels.map(l=>l.id))])];
  const e=object(p.lastSession);
  return {restoredLevels,sectorsCleared:cleared,highScore:count(p.highScore),bestCombo:count(p.bestCombo),totalCorrect:count(p.totalCorrect),totalGames:count(p.totalGames),lastPlayed:count(p.lastPlayed),resumeSectorId:sector?.id??null,resumeLevelIndex:sector?Math.min(sector.levels.length-1,count(p.resumeLevelIndex)):0,lastSession:p.lastSession&&typeof p.lastSession==='object'&&!Array.isArray(p.lastSession)?{cleanCorrects:count(e.cleanCorrects),hintedCorrects:count(e.hintedCorrects),mathMisses:count(e.mathMisses),waveDeaths:count(e.waveDeaths),timerDeaths:count(e.timerDeaths)}:null};
}
export interface PlasmaTuning {entranceDelaySeconds:number;verticalSpeed:number}
const bounded=(value:unknown,min:number,max:number,fallback:number)=>typeof value==='number'&&Number.isFinite(value)?Math.max(min,Math.min(max,value)):fallback;
export function normalizePlasmaTuning(value:unknown):PlasmaTuning {
  const v=object(value);
  return {entranceDelaySeconds:bounded(v.entranceDelaySeconds,.5,5,2.5),verticalSpeed:bounded(v.verticalSpeed,10,80,28)};
}
/** sessionScore already includes the just-completed level; do not add it again. */
export function updateCompletionCounters(progress:PlayerProgress,sessionScore:number,sessionCombo:number,levelStats:{score:number;combo:number;correct:number},now:number):PlayerProgress {
  return {...progress,totalGames:progress.totalGames+1,totalCorrect:progress.totalCorrect+levelStats.correct,highScore:Math.max(progress.highScore,sessionScore),bestCombo:Math.max(progress.bestCombo,sessionCombo,levelStats.combo),lastPlayed:now};
}
