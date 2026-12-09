import {PLASMA_PRESENTATION,type PlasmaPresentation} from './plasmaPresentation';

  /**
   * Atmosphere is a viewport tint. The crest is drawn only at the wave's
   * projected screen position, and only when that position meets the view.
   */
export function paintPlasmaWall(
    ctx: CanvasRenderingContext2D,
    plasma: PlasmaPresentation,
    width: number,
    height: number,
    t: number,
  ): boolean {
    const look = PLASMA_PRESENTATION.crest;
    const air = plasma.atmosphere;
    const cover = Math.max(24, air.viewportCoverage * height);
    const top = height - cover;
    ctx.save();
    const field = ctx.createLinearGradient(0, top, 0, height);
    field.addColorStop(0, PLASMA_PRESENTATION.heat.clear);
    field.addColorStop(0.35, PLASMA_PRESENTATION.heat.purple);
    field.addColorStop(0.7, PLASMA_PRESENTATION.heat.red);
    field.addColorStop(1, PLASMA_PRESENTATION.heat.orange);
    ctx.globalAlpha = air.heatIntensity;
    ctx.fillStyle = field;
    ctx.fillRect(0, top, width, cover);
    if (!plasma.physical.visible) {
      ctx.restore();
      return false;
    }
    const y = plasma.physical.screenY;
    const t2 = t * 0.004;
    ctx.globalAlpha = 1;

    // Ambient heat haze extending behind the leading shock front
    const haze = ctx.createLinearGradient(0, y, 0, y + look.body);
    haze.addColorStop(0, look.haze);
    haze.addColorStop(0.4, look.hazeMid);
    haze.addColorStop(1, look.hazeEnd);
    ctx.fillStyle = haze;
    ctx.fillRect(-20, y, width + 40, look.body);

    ctx.beginPath();
    ctx.moveTo(-20, y + 50);
    for (let x = -20; x <= width + 20; x += 14) {
      const roll = Math.sin(x * 0.021 + t2 * 2.2) * look.rollA + Math.sin(x * 0.047 - t2 * 3.1) * look.rollB;
      ctx.lineTo(x, y + roll);
    }
    ctx.lineTo(width + 20, Math.min(height, y + look.body));
    ctx.lineTo(-20, Math.min(height, y + look.body));
    ctx.closePath();
    const body = ctx.createLinearGradient(0, y - 20, 0, y + 140);
    body.addColorStop(0, look.gold);
    body.addColorStop(0.3, look.red);
    body.addColorStop(1, look.bodyEnd);
    ctx.fillStyle = body;
    ctx.fill();
    ctx.beginPath();
    for (let x = -20; x <= width + 20; x += 14) {
      const roll = Math.sin(x * 0.021 + t2 * 2.2) * look.rollA + Math.sin(x * 0.047 - t2 * 3.1) * look.rollB;
      x === -20 ? ctx.moveTo(x, y + roll) : ctx.lineTo(x, y + roll);
    }
    ctx.strokeStyle = look.edge;
    ctx.lineWidth = look.edgeWidth;
    ctx.shadowColor = look.glow;
    ctx.shadowBlur = look.glowBlur;
    ctx.stroke();
    ctx.restore();
    return true;
  }

