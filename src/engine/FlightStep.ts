import type {EntityState} from '../types';
import type {JumpConfig} from '../config/configTypes';
import {jumpArcPhase,linearFlight,bounceArc} from './PhysicalMotion';
/** One physics tick. Contact always precedes the landing transaction. The host
 * supplies collision authority, timer reset and commit orchestration. */
export function stepFlight(zyx:EntityState,dt:number,config:JumpConfig,flightProfile:()=>{speed:number;apex:number},contact:()=>boolean,land:()=>void,resetTimer:()=>void){
 let logicalY=zyx.y;
      if (zyx.jumping) {
        const flight=flightProfile();
        zyx.t += dt * flight.speed;
        const arcT=jumpArcPhase(zyx.t,config.arcKeyframe1,config.arcKeyframe2);
        zyx.sy = 1 + Math.sin(arcT * Math.PI) * config.squashY;
        zyx.sx = 1 - Math.sin(arcT * Math.PI) * config.stretchX;
        if (zyx.t >= 1) {
          zyx.t = 1;
          zyx.x = zyx.target.x;
          zyx.y = zyx.target.y;
          if(contact())return {logicalY,interrupted:true};
          zyx.jumping = false;
          land();
          logicalY = zyx.y;
          zyx.sx = 1;
          zyx.sy = 1;
        } else {
          const path=linearFlight(zyx.start,zyx.target,zyx.t);
          zyx.x=path.x;logicalY=path.y;
          zyx.y = logicalY - Math.sin(arcT * Math.PI) * flight.apex;
          if(contact())return {logicalY,interrupted:true};
        }
      } else if (zyx.bouncing) {
        // Both fields are initialized by the wrong-landing transition before bouncing.
        const g = zyx as EntityState & Required<Pick<EntityState,'bounceHold'|'bounceT'>>;
        if (g.bounceHold > 0) {
          g.bounceHold--;
          logicalY = zyx.start.y;
        } else {
          g.bounceT += dt / config.bounceDuration;
          if (g.bounceT >= 1) {
            zyx.bouncing = false;
            g.bounceT = 0;
            zyx.x = zyx.target.x;
            zyx.y = zyx.target.y;
            zyx.sy = config.bounceLandSy;
            zyx.sx = config.bounceLandSx;
            zyx.rot = 0;
            resetTimer();
            logicalY = zyx.y;
          } else {
            const t = g.bounceT;
            const ax=bounceArc(t),path=linearFlight(zyx.start,zyx.target,t);
            zyx.x=path.x;logicalY=path.y;
            zyx.y = logicalY - ax * config.bounceApexHeight;
            zyx.rot = Math.sin(t * Math.PI * 2) * config.bounceRotAmplitude;
            zyx.sy = 1 + ax * config.bounceSquashY;
            zyx.sx = 1 - ax * config.bounceStretchX;
          }
        }
      }

 return {logicalY,interrupted:false};
}
