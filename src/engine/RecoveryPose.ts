import type {EntityState} from '../types';
/** Physical reset only; caller preserves the authoritative checkpoint operand. */
export function resetRecoveryPose(z:EntityState){
    z.jumping = false;
    z.bouncing = false;
    z.falling = false;
    z.t = 0;
    z.sx = 1;
    z.sy = 1;
    z.rot = 0;
    z.mood = 'content';
    z.trail = [];
    z.targetAngle = undefined;
    z.bark = undefined;
}
