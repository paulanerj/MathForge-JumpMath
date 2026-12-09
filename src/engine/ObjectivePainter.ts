import type {GameEngine} from './GameEngine';
import type {WorldConfig} from '../composer/WorldConfig';
import {getVisualCalibration} from '../config';
import {realmForLevel} from '../visual/realms';
import {getPlatformVisualBounds} from './PlatformHitGeometry';
import {objectiveY} from '../composer/ObjectiveLayout';

  /**
   * Layer 1 — Ambient Target: large low-contrast environmental numeral.
   * Bound exclusively to MathChallengeEngine.getAmbientObjectiveForRow (authoritative).
   */
export function drawAmbientTarget(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    width: number,
    height: number,
    t: number,
    skin?:WorldConfig
  ) {
    if (engine.state.status === 'level_complete' || engine.state.status === 'DYING') return;

    const nextRow = engine.state.zyx.currentRow + 1;
    const objective = engine.mathEngine.getAmbientObjectiveForRow(nextRow);
    if (!objective) return;

    const valueStr = String(objective.ambientValue);
    const digits = valueStr.length;
    const cal = skin ? {targetNumberScale:skin.hud.ambientScale,targetNumberOffsetY:skin.hud.ambientOffset,targetNumberOpacity:skin.hud.ambientOpacity} : getVisualCalibration().ambientTarget;

    // Responsive base × calibration scale
    const unit = Math.min(width, height) * (digits <= 1 ? 0.66 : digits === 2 ? 0.58 : 0.46);
    const baseSize = unit * cal.targetNumberScale;
    const cx = width * 0.5;
    const cy = height * 0.42 + cal.targetNumberOffsetY;

    // Calibration opacity with subtle breath (does not override user opacity)
    const breath = 1 + Math.sin(t * 0.0012) * 0.08;
    const alpha = Math.max(0.05, Math.min(1, cal.targetNumberOpacity * breath));

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    let size = baseSize;
    ctx.font = `900 ${size}px 'Orbitron', sans-serif`;
    const limit = width * 0.85;
    const measured = ctx.measureText(valueStr).width;
    if (measured > limit && measured > 0) {
      size *= limit / measured;
      ctx.font = `900 ${size}px 'Orbitron', sans-serif`;
    }

    // Glyphs only. No maxWidth text box and no background rectangle.
    ctx.lineWidth = Math.max(2, size * 0.018);
    ctx.strokeStyle = `rgba(100, 200, 255, ${alpha * 1.6})`;
    ctx.shadowColor = `rgba(0, 180, 255, ${alpha * 0.8})`;
    ctx.shadowBlur = size * 0.06;
    ctx.strokeText(valueStr, cx, cy);

    ctx.shadowBlur = 0;
    ctx.fillStyle = `rgba(140, 210, 255, ${alpha * 0.55})`;
    ctx.fillText(valueStr, cx, cy);

    ctx.restore();
  }

  /**
   * Layer 2 — Operation label plaque (e.g. SUM TO). Smaller, persistent, non-interactive.
   * Same authoritative objective source as the ambient numeral.
   */
export function drawOperationLabel(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    width: number,
    height: number,
    _t: number,
    skin?:WorldConfig,
    projection?:{shakeX:number;shakeY:number}|null
  ) {
    if (engine.state.status === 'level_complete' || engine.state.status === 'DYING') return;

    const nextRow = engine.state.zyx.currentRow + 1;
    const objective = engine.mathEngine.getAmbientObjectiveForRow(nextRow);
    if (!objective) return;

    const label = objective.label;
    if(skin&&skin.material.labelStyle!=='legacy'){
      const text=`${label} ${objective.ambientValue}`,size=Math.max(16,Math.min(24,32*skin.hud.goalScale));
      ctx.save();ctx.font=`700 ${size}px system-ui,sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';
      const dx=width/2-engine.camera.x+(projection?.shakeX??0),dy=height/2-engine.camera.y+(projection?.shakeY??0);
      const shape=realmForLevel(engine.state.schema.theme).platform;
      const occupied=engine.platformManager.platforms.filter(p=>!p.shattered&&p.rowIdx>=engine.state.zyx.currentRow&&p.rowIdx<=nextRow+1).map(p=>{const b=getPlatformVisualBounds(p,shape);return {minX:b.minX+dx,maxX:b.maxX+dx,minY:b.minY+dy,maxY:b.maxY+dy+(p.route?40:0)};});
      const z=engine.state.zyx;occupied.push({minX:z.x+dx-45,maxX:z.x+dx+45,minY:z.y+dy-145,maxY:z.y+dy+8});
      const y=objectiveY(width,height,ctx.measureText(text).width,size,40+skin.hud.goalOffset*.3,occupied);
      ctx.strokeStyle='#102532';ctx.lineWidth=3;ctx.lineJoin='round';ctx.strokeText(text,width/2,y);ctx.fillStyle='#dff8ef';ctx.fillText(text,width/2,y);ctx.restore();return;
    }
    const gCal = skin ? {scale:skin.hud.goalScale,offsetY:skin.hud.goalOffset} : getVisualCalibration().goalIndicator;
    const s = gCal.scale;

    // Responsive base × calibration scale
    const padX = 28 * s;
    const padY = 16 * s;
    const fontSize = Math.max(28, Math.min(42, width * 0.09)) * s;

    ctx.save();
    ctx.font = `700 ${fontSize}px 'Orbitron', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const textW = ctx.measureText(label).width;
    const boxW = textW + padX * 2;
    const boxH = fontSize + padY * 2;
    const bx = width / 2 - boxW / 2;
    // Below top HUD band + calibrated Y offset
    const by = 100 + gCal.offsetY;

    // Translucent holographic plaque
    ctx.fillStyle = 'rgba(6, 20, 40, 0.62)';
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
    ctx.lineWidth = Math.max(1, 2 * Math.min(s, 1.5));
    const r = 14 * Math.min(s, 1.5);
    ctx.beginPath();
    ctx.moveTo(bx + r, by);
    ctx.lineTo(bx + boxW - r, by);
    ctx.quadraticCurveTo(bx + boxW, by, bx + boxW, by + r);
    ctx.lineTo(bx + boxW, by + boxH - r);
    ctx.quadraticCurveTo(bx + boxW, by + boxH, bx + boxW - r, by + boxH);
    ctx.lineTo(bx + r, by + boxH);
    ctx.quadraticCurveTo(bx, by + boxH, bx, by + boxH - r);
    ctx.lineTo(bx, by + r);
    ctx.quadraticCurveTo(bx, by, bx + r, by);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(165, 243, 252, 0.9)';
    ctx.fillText(label, width / 2, by + boxH / 2);

    ctx.restore();
  }
