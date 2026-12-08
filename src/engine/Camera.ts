import { CameraConfig } from '../config/configTypes';
import { DEFAULT_ZYX_CONFIG } from '../config/defaults';

export class Camera {
  x: number = 0;
  y: number = 0;
  config: CameraConfig;

  constructor(config: CameraConfig = DEFAULT_ZYX_CONFIG.camera) {
    this.config = config;
  }

  /** Terrain-only continuous projection. Targets already include framing offsets.
   * Exponential damping is timestep-aware; speed bound prevents one-tick jumps. */
  pan(dt:number,targetX:number,targetY:number){
    if(!Number.isFinite(dt)||dt<=0||!Number.isFinite(targetX)||!Number.isFinite(targetY))return;
    const dx=(targetX-this.x)*(1-Math.exp(-Math.max(1,this.config.lerpRateX)*dt));
    const dy=(targetY-this.y)*(1-Math.exp(-Math.max(1,this.config.lerpRateY)*dt));
    const length=Math.hypot(dx,dy),scale=length>0?Math.min(1,720*dt/length):1;
    this.x+=dx*scale;this.y+=dy*scale;
  }

  update(dt: number, targetX: number, targetY: number) {
    // Smooth lerp towards logical target position
    // Offset Y slightly so Zyx remains in the bottom half of the screen
    this.x += (targetX - this.x) * this.config.lerpRateX * dt;
    this.y += (targetY - this.config.targetOffsetY - this.y) * this.config.lerpRateY * dt;
  }
}
