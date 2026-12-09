import type {Vector2D} from '../types';
import {VISUAL_PLATFORM_HW} from './PlatformHitGeometry';

/** Historical diagnostic geometry only. Actual input and camera framing use
 * PlatformHitGeometry and ActionFraming. Keep these 500-unit reference
 * calculations unchanged for the behavioral oracle. */
export function describeRowFraming(rawPv:Vector2D,gapY:number,gapX:number,currentRow:number,cameraX:number){
    const mag = Math.hypot(rawPv.x, rawPv.y) || 1;
    const pv = { x: rawPv.x / mag, y: rawPv.y / mag };
    const rowStepX = pv.x * gapY;
    const ox = -pv.y;
    const hw = VISUAL_PLATFORM_HW;

    const nextRow = currentRow + 1;

    // Current row screen bounds (if currentRow > 0)
    let currentMinX = 250;
    let currentMaxX = 250;
    if (currentRow > 0) {
      const baseX_A = currentRow * rowStepX;
      const c1 = 250 - cameraX + (baseX_A - ox * gapX);
      const c3 = 250 - cameraX + (baseX_A + ox * gapX);
      currentMinX = Math.min(c1, c3) - hw;
      currentMaxX = Math.max(c1, c3) + hw;
    }

    // Next row screen bounds
    const baseX_B = nextRow * rowStepX;
    const n1 = 250 - cameraX + (baseX_B - ox * gapX);
    const n2 = 250 - cameraX + baseX_B;
    const n3 = 250 - cameraX + (baseX_B + ox * gapX);
    const nextMinX = Math.min(n1, n2, n3) - hw;
    const nextMaxX = Math.max(n1, n2, n3) + hw;
    const minCenter = Math.min(n1, n2, n3);
    const maxCenter = Math.max(n1, n2, n3);

    let isFramedCorrectly = true;
    let clippingReason: string | undefined;

    if (minCenter < 20 || maxCenter > 480) {
      isFramedCorrectly = false;
      clippingReason = `Next-row answer center outside readable viewport: minCenter=${minCenter.toFixed(1)}, maxCenter=${maxCenter.toFixed(1)}`;
    }

    return {currentRow,nextRow,currentMinX,currentMaxX,nextMinX,nextMaxX,isFramedCorrectly,clippingReason};
}
