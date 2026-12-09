import type {GameState,Platform} from '../types';
import type {PlatformConfig} from '../config/configTypes';
/** Preserve the host's existing reward order. Replay is physical only. */
export function awardLanding(state:GameState,correctInRow:number,replay:boolean){
 if(replay)return correctInRow;
 state.score++;state.combo++;return correctInRow+1;
}
export interface LandingParticle {x:number;y:number;vx:number;vy:number;life:number;color:string;sz:number}
/** Exact existing random consumption and particle creation order. */
export function emitLandingImpact(platform:Platform,config:PlatformConfig,particles:LandingParticle[],random:()=>number){
      platform.impactTimer = config.impactDuration;
      for (let i = 0; i < config.impactParticleCount; i++) {
        particles.push({
          x: platform.x + (random() - 0.5) * 80,
          y: platform.y - 10,
          vx: (random() - 0.5) * 200,
          vy: random() * -150 - 50,
          life: 0.5,
          color: '#00ffff',
          sz: random() * 4 + 2,
        });
      }
}
