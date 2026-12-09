import type {HunterPath} from './AdventureRules';
import type {EncounterProfile} from './EncounterProfile';
/** World-space trajectory; simulation, rendering and prediction agree. */
export function hunterPosition(path:HunterPath,phase:number){
 if(path==='sweep')return {x:Math.sin(phase)*140,y:Math.sin(phase*3)*44+48};
 if(path==='figure-eight')return {x:Math.sin(phase)*155,y:Math.sin(phase*2)*65+35};
 if(path==='patrol')return {x:Math.sin(phase)*155,y:Math.cos(phase)*36+35};
 return {x:Math.sin(phase)*155,y:Math.cos(phase)*95+35};
}

export function chooseHunterPath(row:number,branching:boolean,living:boolean,world:boolean,primary:EncounterProfile['primary']):HunterPath{
 return branching&&primary!=='campaign'?primary:!living?'ellipse':world&&row>=9?'sweep':(['ellipse','figure-eight','patrol'] as const)[Math.max(0,Math.floor(row/3)-1)%3];
}
export function hunterPeriodFor(row:number,living:boolean,world:boolean,fluency:number,branching:boolean,pace:number,base:number){
 return !living?base:Math.max(2.6,base-Math.floor(row/3)*.15+(world?(.5-fluency)*.8:0))/(branching?pace:1);
}
