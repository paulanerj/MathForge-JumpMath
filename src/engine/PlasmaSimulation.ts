import type {GameState} from '../types';
/** Pure physical contact boundary. The host owns death, events and recovery. */
export function plasmaContact(waveY:number,playerY:number,collisionDistance:number){
 return waveY<=playerY+collisionDistance;
}
export function advancePlasma(wave:GameState['wave'],playing:boolean,shield:number,dt:number,effectiveDt:number,playerY:number,collisionDistance:number){
 if(shield>0)return {shield:Math.max(0,shield-dt),advance:false,y:wave?.y,hit:false};
 if(!wave||wave.hit||!playing)return {shield,advance:false,y:wave?.y,hit:false};
 const y=wave.y-wave.speed*effectiveDt;
 return {shield,advance:true,y,hit:plasmaContact(y,playerY,collisionDistance)};
}
export function plasmaHeat(gap:number|null,shield:number,contact:number,heatWindow:number){
 if(gap===null||shield>0)return 0;
 const remain=gap-contact;
 return remain<=0?1:remain>=heatWindow?0:1-remain/heatWindow;
}
