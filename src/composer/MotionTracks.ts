/** Five authored keys per independent visual channel; no physics authority. */
export const MOTION_CHANNELS=['launchHead','launchWaist','landHead','landWaist','pressureEyes','pressureMouth'] as const;
export type MotionChannel=typeof MOTION_CHANNELS[number];
export type MotionCurve={enabled:boolean;k0:number;k1:number;k2:number;k3:number;k4:number};
export type MotionTracks=Record<MotionChannel,MotionCurve>;
const curve=(keys:number[],enabled:boolean):MotionCurve=>({enabled,k0:keys[0],k1:keys[1],k2:keys[2],k3:keys[3],k4:keys[4]});
export function defaultMotionTracks(enabled=false):MotionTracks{return {launchHead:curve([.4,1,-.85,-.2,0],enabled),launchWaist:curve([0,.65,-1,-.35,0],enabled),landHead:curve([0,1,-.4,.2,0],enabled),landWaist:curve([0,.8,.35,-.2,0],enabled),pressureEyes:curve([0,.12,.3,.6,1],enabled),pressureMouth:curve([0,.05,.25,.65,1],enabled)};}
export function sampleMotion(curve:MotionCurve,u:number){if(!curve.enabled)return 0;const x=Math.max(0,Math.min(1,u))*4,i=Math.min(3,Math.floor(x)),f=x-i,s=f*f*(3-2*f),k=[curve.k0,curve.k1,curve.k2,curve.k3,curve.k4];return k[i]+(k[i+1]-k[i])*s;}
