import {ZYX} from './CharacterPainter';
import {drawPlatform} from './PlatformPainter';
import {architectureOrigin,architecturePlatformState,drawArchitectureBody,drawArchitectureGuide,drawArchitectureGate,architectureCharacter,validateArchitectureStyle,type ArchitectureStyle} from '../visual/LivingArchitecture';
import {paintArchitectureEnvironment,paintArchitecturePlasma} from '../visual/ArchitectureEnvironment';
import {terrainTrajectory} from '../adventure/TerrainMotion';
import {paintPlatformMaterial} from '../visual/MaterialArt';
import {threatAwareness,expressiveMood,navigationAngle} from '../composer/ThreatAwareness';
import {objectiveY} from '../composer/ObjectiveLayout';
import {getPlatformVisualBounds} from './PlatformHitGeometry';
import {SceneRenderer,type ScenePackage} from '../composer/ScenePackage';
import {drawAdventurePlatform,drawAdventureHazard,drawAdventureHud,drawAdventureCollapse,drawSupportReformation} from '../adventure/AdventureDraw';
import {blobPose,traceBlob,type BlobPose,type ExpressionPreview} from '../composer/BlobExpression';
import { validateWorld, type WorldConfig } from '../composer/WorldConfig';
import { drawArticulated } from '../composer/CharacterRig';
import { SeedableMathRng } from '../math/MathRng';
import { GameEngine } from './GameEngine';
import { ZyxConfig, DEFAULT_ZYX_CONFIG, getVisualCalibration } from '../config';
import { realmForLevel, type RealmSpec } from '../visual/realms';
import { drawSignature, drawWorldPlanes, drawExtraLayers, releaseWorldRasterCache, tracePlatform } from '../visual/worldDraw';
import { PLATFORM_HALF_WIDTH, PLATFORM_LABEL_BACKING, PLATFORM_OUTLINE_WIDTH, PLATFORM_RING_CENTER } from './PlatformShape';
import { derivePlasmaPresentation, PLASMA_PRESENTATION, PlasmaPresentation } from './plasmaPresentation';

export interface PlasmaFogPass {
  executed: boolean;
  knY: number;
  outerRadius: number;
  intersectsViewport: boolean;
  stops: string[];
}

export interface PlasmaShockPass {
  executed: boolean;
  screenY: number;
  inWindow: boolean;
  haze: boolean;
  crestFill: boolean;
  whiteEdge: boolean;
  orangeGlow: boolean;
}

export interface PlasmaPresentationFrame {
  realm: string;
  order: string[];
  fog: PlasmaFogPass | null;
  shock: PlasmaShockPass;
  laterOpaqueCover: boolean;
  camera: { x: number; y: number };
  presentation: PlasmaPresentation | null;
}

class CelestialBackground {
  starsLayer: any[] = [];
  nebulaGas: any[] = [];
  foregroundDebris: any[] = [];
  lastFog: PlasmaFogPass | null = null;
  private skyCache=new WeakMap<CanvasRenderingContext2D,{key:string;gradient:CanvasGradient}>();
  private skyGradient(ctx:CanvasRenderingContext2D,width:number,height:number,theme:any,inFlow:boolean){
    const colors=[inFlow?'#020b14':theme?.skyColors?.top||'#080820',theme?.skyColors?.mid||'#040412',theme?.skyColors?.base||'#010108'];
    const matrix=typeof ctx.getTransform==='function'?ctx.getTransform():undefined;
    const key=matrix&&[matrix.a,matrix.b,matrix.c,matrix.d,matrix.e,matrix.f].every(Number.isFinite)?[width,height,matrix.a,matrix.b,matrix.c,matrix.d,matrix.e,matrix.f,...colors].join('|'):null;
    const cached=key?this.skyCache.get(ctx):undefined;if(cached&&cached.key===key)return cached.gradient;
    const gradient=ctx.createRadialGradient(width/2,height/2,0,width/2,height/2,Math.max(width,height));gradient.addColorStop(0,colors[0]);gradient.addColorStop(.5,colors[1]);gradient.addColorStop(1,colors[2]);if(key)this.skyCache.set(ctx,{key,gradient});return gradient;
  }
  
  accumX: number = 0;
  accumY: number = 0;
  lastCamX: number | null = null;
  lastCamY: number | null = null;

  init(random:()=>number = Math.random) {
    // Layer 2: Midground Stars and Nebulae
    const P_COLORS = ['#fff', '#aaddff', '#ffaadd', '#aaffdd', '#ddaaff'];
    this.starsLayer = Array.from({ length: 150 }, () => ({
      x: random() * 2000 - 500,
      y: random() * 800 * 5, 
      sz: random() * 2.5 + 0.3,
      b: random() * 0.8 + 0.2, 
      ph: random() * Math.PI * 2, 
      c: P_COLORS[Math.floor(random() * P_COLORS.length)],
    }));

    this.nebulaGas = Array.from({ length: 8 }, () => ({
      x: random() * 2000 - 500,
      y: random() * 800 * 5,
      r: random() * 300 + 200,
      color: `hsla(${Math.floor(random() * 60) + 240}, 60%, 40%, 0.15)`
    }));

    // Layer 3: Foreground Energy Debris
    this.foregroundDebris = Array.from({ length: 12 }, () => ({
      x: random() * 800 - 200,
      y: random() * 1600 - 400,
      vx: (random() - 0.5) * 20, 
      sz: random() * 120 + 40,
      rot: random() * Math.PI * 2,
      vrot: (random() - 0.5) * 0.005,
      pts: Array.from({length: 6}, (_, i) => {
        const a = (i / 6) * Math.PI * 2 + (random() * 0.2 - 0.1);
        const r = 1.0 - random() * 0.3;
        return { a, r };
      })
    }));
  }

  draw(ctx: CanvasRenderingContext2D, width: number, height: number, camX: number, camY: number, t: number, theme: any, inFlow: boolean, kilonovaDist: number = 1000, flowSpeedMult: number = 1.8, skin?:WorldConfig) {
    if (this.lastCamX === null) {
      this.lastCamX = camX;
      this.lastCamY = camY;
    }
    
    const dx = camX - this.lastCamX;
    const dy = camY - this.lastCamY;
    this.lastCamX = camX;
    this.lastCamY = camY;
    
    const speedMult = inFlow ? flowSpeedMult : 1.0;
    this.accumX += dx * speedMult;
    this.accumY += dy * speedMult;

    const bgGrad = this.skyGradient(ctx,width,height,theme,inFlow);
    ctx.fillStyle = bgGrad; ctx.fillRect(0, 0, width, height);
    const base = realmForLevel(theme);
    const world=skin?{...base,structure:skin.material.structure,accent:skin.material.accent}:base;
    drawWorldPlanes(ctx, world, this.accumX, this.accumY, t, width, height, skin?.layers,skin?.scenery);
    if(skin)drawExtraLayers(ctx,skin,this.accumX,this.accumY,t,width,height);

    // The plasma wall is not painted here. derivePlasmaPresentation owns it. 

    // Layer 2: Medium Nebulae/Gas (0.05x)
    ctx.globalAlpha = skin?.layers.nebula.opacity ?? 1;
    (skin?.layers.nebula.enabled===false?[]:this.nebulaGas).forEach(n => {
      let ny = (n.y + this.accumY * (skin?.layers.nebula.parallax ?? .05)) % (800 * 5);
      if (ny < -n.r) ny += 800 * 5;
      let nx = (n.x + this.accumX * (skin?.layers.nebula.parallax ?? .05)) % 2000;
      if (nx < -n.r) nx += 2000;

      if(nx+n.r<0 || nx-n.r>width || ny+n.r<0 || ny-n.r>height)return;
      const ngrad = ctx.createRadialGradient(nx, ny, 0, nx, ny, n.r);
      ngrad.addColorStop(0, n.color);
      ngrad.addColorStop(1, 'transparent');
      ctx.fillStyle = ngrad;
      ctx.beginPath(); ctx.arc(nx, ny, n.r, 0, Math.PI * 2); ctx.fill();
    });

    // Layer 2: Starfield (0.05x)
    (skin?.layers.stars.enabled===false?[]:this.starsLayer).forEach(star => {
      let sy = (star.y + this.accumY * (skin?.layers.stars.parallax ?? .05)) % (800 * 5); 
      if (sy < 0) sy += 800 * 5; 
      let sx = (star.x + this.accumX * (skin?.layers.stars.parallax ?? .05)) % 2000;
      if (sx < 0) sx += 2000;
      if (sy > height || sx > width || sx < 0) return;
      
      const tw = 0.3 + Math.sin(t * 0.003 + star.ph) * 0.35 * (inFlow ? 0.3 : 1.0); 
      ctx.globalAlpha = Math.max(0,star.b * tw) * (skin?.layers.stars.opacity ?? 1); 
      ctx.fillStyle = star.c;
      const baseStretchX = star.sz * (inFlow ? 2.5 : 0.6);
      const stretchY = star.sz * 0.6;
      ctx.beginPath(); ctx.ellipse(sx, sy, baseStretchX, stretchY, 0, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
  }
  
  drawForegroundDebris(ctx: CanvasRenderingContext2D, width: number, height: number, t: number, skin?:WorldConfig, protectedAreas:readonly {minX:number;maxX:number;minY:number;maxY:number}[]=[]) {
      if(skin?.layers.foreground.enabled===false)return;
      // Layer 3: Foreground Energy Debris (1.5x)
      ctx.fillStyle = 'rgba(10, 15, 30, 0.4)';
      ctx.strokeStyle = 'rgba(0, 210, 255, 0.08)';
      ctx.lineWidth = 2;
      
      this.foregroundDebris.forEach(deb => {
          // Absolute phase avoids accumulating motion once per rendered frame.
          const dxMotion=deb.vx*t*.0001;
          const rotation=deb.rot+deb.vrot*t*.01;
          
          let dx = (deb.x + dxMotion + this.accumX * (skin?.layers.foreground.parallax ?? 1.5)) % 1500;
          let dy = (deb.y + this.accumY * (skin?.layers.foreground.parallax ?? 1.5)) % 2500;
          
          if (dx < -300) dx += 1500;
          if (dy < -400) dy += 2500;

          if (dy > height + 200 || dx > width + 200 || dx < -200) return;
          const radius=deb.sz*1.6+14;if(protectedAreas.some(b=>dx+radius>=b.minX&&dx-radius<=b.maxX&&dy+radius>=b.minY&&dy-radius<=b.maxY))return;
          if (dx > width * 0.22 && dx < width * 0.78 && dy > height * 0.2 && dy < height * 0.8) return;

          ctx.save();
          ctx.globalAlpha = skin?.layers.foreground.opacity ?? 0.22;
          ctx.translate(dx, dy);
          ctx.rotate(rotation);
          ctx.beginPath();
          
          deb.pts.forEach((pt: any, i: number) => {
             const px = Math.cos(pt.a) * deb.sz * pt.r;
             const py = Math.sin(pt.a) * deb.sz * pt.r;
             if (i === 0) ctx.moveTo(px, py);
             else ctx.lineTo(px, py);
          });
          
          ctx.closePath();
          ctx.filter = 'blur(6px)';
          ctx.fill();
          ctx.stroke();
          ctx.restore();
      });
      ctx.filter = 'none';
  }
}

export class Renderer {
  background: CelestialBackground;
  config: ZyxConfig;
  lastPlasma: PlasmaPresentationFrame | null = null;
  private skin?:WorldConfig;
  private architecture?:ArchitectureStyle;
  setArchitecture(style?:Partial<ArchitectureStyle>){this.architecture=style?validateArchitectureStyle(style):undefined;}
  private sceneRenderer=new SceneRenderer();
  sceneResourceCounts(){return this.sceneRenderer.resourceCounts();}
  dispose(ctx:CanvasRenderingContext2D){this.sceneRenderer.set(undefined);releaseWorldRasterCache(ctx);this.expressionPreview=undefined;this.lastWorldProjection=null;}
  setScenePackage(scene?:ScenePackage){this.sceneRenderer.set(scene);}
  private expressionPreview?:ExpressionPreview;
  setExpressionPreview(value?:ExpressionPreview){this.expressionPreview=value;}
  private studioTime=false;
  setWorld(world?:WorldConfig){this.skin=world?validateWorld(world):undefined;}
  setStudioSeed(seed:string){const rng=new SeedableMathRng(seed+':visual');this.background.init(()=>rng.random());this.studioTime=true;}


  constructor(config: ZyxConfig = DEFAULT_ZYX_CONFIG) {
    this.config = config;
    this.background = new CelestialBackground();
    this.background.init();
  }

  lastWorldProjection: { x: number; y: number; shakeX: number; shakeY: number; width: number; height: number } | null = null;

  draw(ctx: CanvasRenderingContext2D, engine: GameEngine, width: number, height: number) {
    ctx.filter = 'none'; // Fix Mortician state leak
    const t = this.studioTime ? engine.presentation.timeMs : performance.now();
    const camX = engine.camera.x;
    const camY = engine.camera.y;
    
    const isDying = engine.state.status === 'DYING';
    const inFlow = engine.state.flowState;
    const shakeX = engine.state.shake > 0 ? (this.studioTime ? Math.sin(t*.17)*.5 : Math.random()-.5) * engine.state.shake : 0;
    const shakeY = engine.state.shake > 0 ? (this.studioTime ? Math.cos(t*.13)*.5 : Math.random()-.5) * engine.state.shake : 0;

    this.lastWorldProjection = {x:camX,y:camY,shakeX,shakeY,width,height};
    ctx.save();
    ctx.translate(shakeX, shakeY);

    // 1. Celestial background (Layer 0)
    const skin=this.skin,architecture=engine.adventure?.terrain?this.architecture:undefined;
    const theme=skin?{...engine.state.schema.theme,skyColors:skin.sky}:engine.state.schema.theme;
    this.background.draw(ctx, width, height, camX, camY, t, theme, inFlow, engine.state.kilonovaDist, this.config.flow.bgSpeedMultiplier,skin);

    const baseWorld = realmForLevel(engine.state.schema.theme);
    const world=skin?{...baseWorld,structure:skin.material.structure,accent:skin.material.accent}:baseWorld;
    const gap = engine.state.wave ? engine.state.wave.y - engine.state.zyx.y : 9999;
    if(architecture)paintArchitectureEnvironment(ctx,width,height,camX,camY,architecture,engine.mathEngine.getCommittedRow()/engine.WIN_CONDITION);
    else drawSignature(ctx, world, t, width, height, gap < this.config.wave.warningDistance);
    const sceneOrigin=engine.sceneOrigin();
    const sceneProgress=engine.sceneProgress(),landAge=engine.presentation.latestAge;
    const scenePhase=landAge===null?1:Math.min(1,landAge/480);
    // Ease the new committed segment only; retained completed scenery never dims.
    const localProgress=engine.state.zyx.currentRow/engine.WIN_CONDITION;
    const retained=sceneProgress>localProgress+1e-8||(engine.adventure?.variant==='universe'&&engine.spatialContinuity&&engine.continuity.hasLandmarks);
    const illumination=skin&&!retained&&landAge!==null?Math.max(0,sceneProgress-(1-scenePhase*scenePhase*(3-2*scenePhase))/engine.WIN_CONDITION):sceneProgress;
    this.sceneRenderer.draw(ctx,camX-sceneOrigin.x,camY-sceneOrigin.y,illumination,t);

    // Restored levels illuminate the next environment without changing world geometry.
    if(engine.connectedJourney){
      const progress=Math.min(1,(engine.restoredWorlds.size+engine.state.zyx.currentRow/engine.WIN_CONDITION)/30);
      const local=Math.min(1,engine.state.zyx.currentRow/engine.WIN_CONDITION);
      ctx.save();ctx.fillStyle=skin?.reaction.energyColor??'#80e8ed';
      for(let i=0;i<10;i++){ctx.globalAlpha=.04+.18*progress+(i<Math.floor(local*10)?.48:.0);ctx.beginPath();ctx.arc(width*.05,height*.2+i*height*.06,2.5,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(width*.95,height*.2+i*height*.06,2.5,0,Math.PI*2);ctx.fill();}
      if(engine.state.status==='level_complete'){ctx.globalAlpha=.9;ctx.font='bold 15px sans-serif';ctx.textAlign='center';ctx.fillText('WORLD RESTORED · '+engine.restoredWorlds.size+'/30',width/2,height*.15);}
      ctx.restore();
    }

    // 1b. Ambient Target Layer (Layer 1) — environmental number from authoritative math state
    // Drawn in screen space so it sits behind world gameplay but above deep background.
    if(!architecture)this.drawAmbientTarget(ctx, engine, width, height, t);
    if(skin&&skin.material.labelStyle!=='legacy')this.drawOperationLabel(ctx,engine,width,height,t);

    // 2. Setup World Matrix relative to camera (Layer 3 gameplay)
    ctx.save();
    ctx.translate(width / 2 - camX, height / 2 - camY);

    if(!architecture&&skin?.reaction.path && skin.reaction.activation){
      const path=engine.presentation.path();ctx.save();ctx.strokeStyle=skin.reaction.energyColor;ctx.globalAlpha=.65;ctx.lineWidth=skin.reaction.pathWidth;ctx.shadowColor=skin.reaction.energyColor;ctx.shadowBlur=skin.reaction.glow*.5;ctx.beginPath();path.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();ctx.restore();
    }
    // A fixed world-space landmark survives the completed-level handoff. Its
    // animation is presentation-only; the accepted Plasma still occludes it.
    if(engine.spatialContinuity){
      const pending=engine.continuity.pending;const marks=engine.continuity.landmarks;
      if(pending)marks.push({levelId:pending.levelId,anchor:pending.anchor});
      for(const m of marks){if(Math.abs(m.anchor.y-camY)>height||Math.abs(m.anchor.x-camX)>width)continue;
        const phase=pending?.levelId===m.levelId?Math.min(1,pending.elapsed/1.1):1;
        ctx.save();ctx.translate(m.anchor.x,m.anchor.y);ctx.strokeStyle=skin?.reaction.energyColor??'#91dfda';ctx.globalAlpha=.22+.5*phase;ctx.lineWidth=2;
        for(let side of [-1,1]){ctx.beginPath();ctx.moveTo(side*56,12);ctx.lineTo(side*56,-60*phase);ctx.quadraticCurveTo(side*52,-91*phase,side*27,-105*phase);ctx.stroke();ctx.beginPath();ctx.arc(side*56,-60*phase,4+4*phase,0,Math.PI*2);ctx.stroke();}
        // A single illumination color flows outward from the committed support.
        // Architecture is behind platforms and never changes collision geometry.
        if(skin&&pending?.levelId===m.levelId){
          const u=Math.min(1,pending.elapsed/1.4),bloom=Math.sin(Math.PI*u);
          ctx.globalAlpha=.45*bloom;ctx.shadowColor=skin.reaction.energyColor;ctx.shadowBlur=16*bloom;ctx.lineWidth=2;
          for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(side*48,0);ctx.bezierCurveTo(side*75,-20,side*85,-65*u,side*65,-150*u);ctx.stroke();}
          for(let i=0;i<3;i++){const v=Math.max(0,Math.min(1,(u-i*.13)/(1-i*.13)));const r=26+v*(36+i*24);ctx.globalAlpha=.48*Math.sin(Math.PI*v);ctx.beginPath();ctx.ellipse(0,-10-v*60,r,r*.24,0,0,Math.PI*2);ctx.stroke();}ctx.shadowBlur=0;
        }
        if(engine.adventure?.variant==='universe'&&pending?.levelId===m.levelId&&engine.presentation.eventAge('sectorAwakening')!==null){
          ctx.globalAlpha=.35*phase;ctx.lineWidth=1.5;
          for(let ring=1;ring<=3;ring++){ctx.beginPath();ctx.ellipse(0,-100*phase,25+ring*35*phase,14+ring*18*phase,0,0,Math.PI*2);ctx.stroke();}
        }
        ctx.restore();}
    }
    // 3. Render High-Fidelity Platforms
    const earned=architecture?new Set(engine.presentation.path().map(p=>p.id)):undefined;
    if(architecture)for(const p of engine.platformManager.platforms){
      if(p.shattered||Math.abs(p.y-camY)>height||Math.abs(p.x-camX)>width)continue;
      const trajectory=terrainTrajectory(p),origin=architectureOrigin(p,engine.adventure!.time);
      drawArchitectureGuide(ctx,p,trajectory.kind,origin,architecture,trajectory.amplitudeX,trajectory.amplitudeY);
    }
    engine.platformManager.platforms.forEach(p => {
      if (Math.abs(p.y - camY) > height || Math.abs(p.x - camX) > width) return;
      if(engine.adventure?.isCollapsed(p)){drawAdventureCollapse(ctx,engine,p);return;}

      if(architecture&&!p.shattered){
        drawArchitectureBody(ctx,p,world.platform,terrainTrajectory(p).kind,architecture,architecturePlatformState(engine,p,earned!));
        drawArchitectureGate(ctx,engine,p,architecture);
        return;
      }
      const isMorticianMode = engine.state.status === 'DYING';
      if (engine.state.zyx.currentRow > p.rowIdx && !(skin && engine.presentation.activation(p,skin)>0)) {
        ctx.globalAlpha = 0.2;
      }
      
      ctx.globalAlpha*=engine.adventure?.supportOpacity(p)??1;
      // In the divergent mode, answers beyond a pending choice are speculative.
      const activeRow=engine.state.zyx.currentRow+1;
      const pendingBranch=engine.adventure?.variant==='universe'&&engine.mathEngine.getChallengeForRow(activeRow)?.modeId==='SUM_TO'&&activeRow%3===2;
      const labelAlpha=engine.adventure?.terrain?1:pendingBranch&&p.rowIdx>activeRow?0:skin?engine.presentation.labelAlpha(p.rowIdx,skin):1;
      drawPlatform(ctx,p,t,isMorticianMode,engine.targetPlatform,world,skin,labelAlpha,skin?engine.presentation.activation(p,skin):0);
      ctx.globalAlpha = 1.0;
      drawAdventurePlatform(ctx,engine,p);
      drawSupportReformation(ctx,engine,p);
    });
    drawAdventureHazard(ctx,engine);

    // 4. Draw Zyx Trail Rings
    engine.state.zyx.trail.forEach(tr => {
       ctx.save();
       ctx.globalAlpha = tr.life * (tr.isFlow ? 0.28 : 0.14);
       ctx.fillStyle = world.accent;
       ctx.beginPath();
       ctx.arc(tr.x, tr.y - 20, 22 * tr.life, 0, Math.PI * 2);
       ctx.fill();
       ctx.restore();
    });
    
    // Draw Particles
    engine.particles.forEach(pt => {
        ctx.fillStyle = pt.color;
        ctx.globalAlpha = Math.max(0, Math.min(0.45, pt.life));
        ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.sz, 0, Math.PI*2); ctx.fill();
    });
    ctx.globalAlpha = 1.0;

    const zyxNow = engine.state.zyx;
    if (engine.heat > 0.04 && engine.state.status === 'playing') {
      ctx.save();
      ctx.translate(zyxNow.x, zyxNow.y - 40);
      ctx.globalAlpha = 0.45 * engine.heat;
      const glow = ctx.createRadialGradient(0, 30, 4, 0, 30, 48);
      glow.addColorStop(0, 'rgba(255,176,64,0.95)');
      glow.addColorStop(1, 'rgba(255,70,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(0, 30, 36, 16 + engine.heat * 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const forming = engine.reformT < 1 && !isDying;
    if (forming) {
      ctx.save();
      ctx.translate(zyxNow.x, zyxNow.y);
      ctx.globalAlpha = Math.min(1, engine.reformT * 2.4);
      ctx.fillStyle = '#fff6d0';
      ctx.shadowColor = '#ffb703';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(0, -48, 3 + engine.reformT * 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      if (engine.reformT > 0.18) {
        ctx.globalAlpha = Math.min(1, (engine.reformT - 0.18) / 0.45);
        ctx.strokeStyle = 'rgba(255,196,90,0.95)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-31, -100, 62, 100, 28);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 5. Render High-Fidelity Zyx
    const showBody = !forming || engine.reformT >= 0.62;
    const reformAlpha = forming ? Math.max(0, (engine.reformT - 0.62) / 0.38) : 1;
    if (showBody && engine.state.zyx.voidAlpha !== 0 && engine.state.zyx.voidAlpha !== undefined) {
        ctx.globalAlpha = (forming ? reformAlpha : 1) * engine.state.zyx.voidAlpha;
        this.drawCharacter(ctx,engine,t);
        ctx.globalAlpha = 1.0;
    } else if (showBody && engine.state.zyx.voidAlpha === undefined && !isDying) {
        ctx.globalAlpha = reformAlpha;
        this.drawCharacter(ctx,engine,t);
        ctx.globalAlpha = 1.0;
    }

    ctx.restore(); // Restores camera matrix translation and global filters
    ctx.restore(); // Restores shake matrix translation
    if(!architecture)drawAdventureHud(ctx,engine,width);

    const plasma = engine.state.wave
      ? derivePlasmaPresentation({
          waveY: engine.state.wave.y,
          playerY: engine.state.zyx.y,
          cameraY: camY,
          viewportHeight: height,
          spawnDistance: this.config.wave.plasmaStartDistance ?? this.config.wave.spawnDistanceBehind,
          collisionDistance: this.config.wave.proximityCollisionDist,
          warningDistance: this.config.wave.warningDistance,
        })
      : null;
    if (plasma) this.paintPlasmaWall(ctx, plasma, width, height, t);

    // IMPACT SCREEN FLASH
    if (engine.state.impactFlash > 0) {
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // CHROMATIC SPLIT
    if (engine.state.chromaSplit > 0.3) {
      const cs = engine.state.chromaSplit;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.30;
      ctx.fillStyle = '#ff0000';
      ctx.fillRect(-cs, 0, width, height);
      ctx.fillStyle = '#00ffff';
      ctx.fillRect(cs, 0, width, height);
      ctx.restore();
    }
    
    // Foreground Debris (Draws above the world space but responds to parallax)
    const protectedAreas=skin&&skin.material.labelStyle!=='legacy'?engine.platformManager.platforms.filter(p=>!p.shattered&&p.rowIdx===engine.state.zyx.currentRow+1).map(p=>{const b=getPlatformVisualBounds(p,world.platform),dx=width/2-camX,dy=height/2-camY;return {minX:b.minX+dx-12,maxX:b.maxX+dx+12,minY:b.minY+dy-12,maxY:b.maxY+dy+(p.route?44:12)};}):[];
    if(skin&&skin.material.labelStyle!=='legacy'){const z=engine.state.zyx;protectedAreas.push({minX:z.x+width/2-camX-48,maxX:z.x+width/2-camX+48,minY:z.y+height/2-camY-155,maxY:z.y+height/2-camY+12});}
    if(!architecture)this.background.drawForegroundDebris(ctx, width, height, t,skin,protectedAreas);
    if(architecture&&plasma&&engine.state.impactFlash<=0&&architecture.plasma>0)paintArchitecturePlasma(ctx,plasma,width,height,engine.presentation.timeMs,architecture);
    else if(skin?.plasma.opaque && plasma && plasma.physical.screenY<height && engine.state.impactFlash<=0) this.paintOpaqueBody(ctx,plasma.physical.screenY,width,height,t,skin.plasma.bodyColor);

    // 5b. Operation label (Layer 2) — compact plaque; not competing with ambient number
    if(!skin||skin.material.labelStyle==='legacy')this.drawOperationLabel(ctx, engine, width, height, t);

    // 6. Score, combo, and time live in the page top row.
    // Level clear and menus are React screens. The canvas does not draw a second modal.

    const waveDeath = isDying && engine.state.deathType === 'wave';
    const recalibrating = waveDeath && (engine.state.zyx.waveT || 0) > 0.7 || (!isDying && engine.reformT < 0.92);
    if (recalibrating) {
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,214,140,0.95)';
      ctx.font = "bold 22px 'Orbitron', sans-serif";
      ctx.fillText('PLASMA CONTACT', width / 2, height / 2 - 8, 420);
      ctx.fillStyle = 'rgba(248,250,252,0.88)';
      ctx.font = "16px 'Orbitron', sans-serif";
      ctx.fillText('RECALIBRATING...', width / 2, height / 2 + 22, 420);
      if (engine.plasmaProbe && engine.thermalLabel) {
        ctx.fillStyle = 'rgba(148,163,184,0.9)';
        ctx.font = "12px 'Orbitron', sans-serif";
        ctx.fillText(engine.thermalLabel, width / 2, height / 2 + 48, 420);
      }
    } else if (isDying && engine.mortician.deathComplete) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#ef4444';
      ctx.textAlign = 'center';
      ctx.font = "bold 44px 'Orbitron', sans-serif";
      ctx.fillText('MORTICIAN ACTIVE', width / 2, height / 2 - 20, 450);
      ctx.font = "20px 'Orbitron', sans-serif";
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(
        engine.plasmaProbe
          ? `YOU DIED (${String(engine.state.deathType || 'unknown')}). Tap anywhere to resurrect.`
          : 'YOU DIED. Tap anywhere to resurrect.',
        width / 2,
        height / 2 + 30,
        450
      );
    }

    const laterOpaqueCover = engine.state.impactFlash > 0 || (isDying && engine.mortician.deathComplete);
    const look = PLASMA_PRESENTATION;
    const crestDrawn = plasma?.physical.visible === true;
    this.background.lastFog = plasma
      ? {
          executed: true,
          knY: plasma.physical.screenY,
          outerRadius: look.crest.body,
          intersectsViewport: plasma.atmosphere.viewportCoverage > 0,
          stops: [look.heat.white, look.heat.orange, look.heat.red, look.heat.purple, look.heat.clear],
        }
      : null;
    this.lastPlasma = {
      realm: world.id,
      order: ['atmosphere', crestDrawn ? 'crest' : 'crest-offscreen', laterOpaqueCover ? 'opaque-cover' : 'clear'],
      fog: this.background.lastFog,
      shock: {
        executed: crestDrawn,
        screenY: plasma?.physical.screenY ?? 0,
        inWindow: crestDrawn,
        haze: crestDrawn,
        crestFill: crestDrawn,
        whiteEdge: crestDrawn,
        orangeGlow: crestDrawn,
      },
      laterOpaqueCover,
      camera: { x: camX, y: camY },
      presentation: plasma,
    };
  }

  private drawCharacter(ctx:CanvasRenderingContext2D,engine:GameEngine,t:number){
    if(this.skin?.character.asset==='articulated')drawArticulated(ctx,engine.state.zyx,engine.presentation.latestAge,t,this.skin.character);
    else if(this.skin?.character.asset==='expressive'){
      const z=engine.state.zyx,hunter=engine.adventure?.orbiter(engine);
      const threat=threatAwareness(engine,this.skin.character.plasmaUrgencySeconds);
      const awareness=threat.source==='plasma'||threat.source==='support'&&threat.ratio>.75?Math.PI/2:hunter&&Math.hypot(hunter.x-z.x,hunter.y-z.y+55)<120?Math.atan2(hunter.y-(z.y-55),hunter.x-z.x):threat.direction;
      const pose=blobPose(z,threat.ratio,engine.presentation,this.skin,this.expressionPreview,awareness,this.expressionPreview?undefined:threat);
      const mood=expressiveMood(pose);
      // Never allow a legacy timer-derived target angle or bark to leak into the expressive rig.
      // The visual copy is not a modification of authoritative state or replay.
      const point=pose.frantic&&(!this.expressionPreview||this.expressionPreview.threat)?navigationAngle(this.expressionPreview?.threat??threat,true):undefined;
      // Facial expression and gesture convey hesitation without a speech bubble covering answers.
      const bark=undefined;
      const rehearsal=this.expressionPreview?.behavior!==undefined;
      const art=this.architecture&&engine.adventure?.terrain&&!this.expressionPreview?architectureCharacter(engine,pose,this.architecture):{visual:z,pose};
      ZYX.draw(ctx,{...art.visual,...(rehearsal?{sx:1,sy:1,rot:0}:{}),targetAngle:point,bark},mood,this.expressionPreview?.timeMs??engine.presentation.timeMs,!rehearsal&&engine.heat>.35?0:100,art.pose);
    }
    else ZYX.draw(ctx,engine.state.zyx,engine.state.zyx.mood,t,engine.state.kilonovaDist);
  }
  /** Opaque body follows the exact projected physical crest, including when it is above view. */
  private paintOpaqueBody(ctx:CanvasRenderingContext2D,y:number,w:number,h:number,t:number,color:string){
    ctx.save();ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.beginPath();
    const edge=(x:number)=>y+Math.sin(x*.021+t*.004*2.2)*PLASMA_PRESENTATION.crest.rollA+Math.sin(x*.047-t*.004*3.1)*PLASMA_PRESENTATION.crest.rollB;
    ctx.moveTo(-20,edge(-20));for(let x=-6;x<=w+20;x+=14)ctx.lineTo(x,edge(x));ctx.lineTo(w+20,h+20);ctx.lineTo(-20,h+20);ctx.closePath();
    const g=ctx.createLinearGradient(0,y,0,y+160);g.addColorStop(0,'#ffc85a');g.addColorStop(.22,'#e84718');g.addColorStop(1,color);ctx.fillStyle=g;ctx.fill();
    if(y>=-20){ctx.beginPath();ctx.moveTo(-20,edge(-20));for(let x=-6;x<=w+20;x+=14)ctx.lineTo(x,edge(x));ctx.strokeStyle='#fff4db';ctx.lineWidth=3;ctx.shadowColor='#ff7300';ctx.shadowBlur=18;ctx.stroke();}ctx.restore();
  }
  /**
   * Atmosphere is a viewport tint. The crest is drawn only at the wave's
   * projected screen position, and only when that position meets the view.
   */
  private paintPlasmaWall(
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

  /**
   * Layer 1 — Ambient Target: large low-contrast environmental numeral.
   * Bound exclusively to MathChallengeEngine.getAmbientObjectiveForRow (authoritative).
   */
  private drawAmbientTarget(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    width: number,
    height: number,
    t: number
  ) {
    if (engine.state.status === 'level_complete' || engine.state.status === 'DYING') return;

    const nextRow = engine.state.zyx.currentRow + 1;
    const objective = engine.mathEngine.getAmbientObjectiveForRow(nextRow);
    if (!objective) return;

    const valueStr = String(objective.ambientValue);
    const digits = valueStr.length;
    const cal = this.skin ? {targetNumberScale:this.skin.hud.ambientScale,targetNumberOffsetY:this.skin.hud.ambientOffset,targetNumberOpacity:this.skin.hud.ambientOpacity} : getVisualCalibration().ambientTarget;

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
  private drawOperationLabel(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    width: number,
    height: number,
    _t: number
  ) {
    if (engine.state.status === 'level_complete' || engine.state.status === 'DYING') return;

    const nextRow = engine.state.zyx.currentRow + 1;
    const objective = engine.mathEngine.getAmbientObjectiveForRow(nextRow);
    if (!objective) return;

    const label = objective.label;
    if(this.skin&&this.skin.material.labelStyle!=='legacy'){
      const text=`${label} ${objective.ambientValue}`,size=Math.max(16,Math.min(24,32*this.skin.hud.goalScale));
      ctx.save();ctx.font=`700 ${size}px system-ui,sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';
      const projection=this.lastWorldProjection,dx=width/2-engine.camera.x+(projection?.shakeX??0),dy=height/2-engine.camera.y+(projection?.shakeY??0);
      const shape=realmForLevel(engine.state.schema.theme).platform;
      const occupied=engine.platformManager.platforms.filter(p=>!p.shattered&&p.rowIdx>=engine.state.zyx.currentRow&&p.rowIdx<=nextRow+1).map(p=>{const b=getPlatformVisualBounds(p,shape);return {minX:b.minX+dx,maxX:b.maxX+dx,minY:b.minY+dy,maxY:b.maxY+dy+(p.route?40:0)};});
      const z=engine.state.zyx;occupied.push({minX:z.x+dx-45,maxX:z.x+dx+45,minY:z.y+dy-145,maxY:z.y+dy+8});
      const y=objectiveY(width,height,ctx.measureText(text).width,size,40+this.skin.hud.goalOffset*.3,occupied);
      ctx.strokeStyle='#102532';ctx.lineWidth=3;ctx.lineJoin='round';ctx.strokeText(text,width/2,y);ctx.fillStyle='#dff8ef';ctx.fillText(text,width/2,y);ctx.restore();return;
    }
    const gCal = this.skin ? {scale:this.skin.hud.goalScale,offsetY:this.skin.hud.goalOffset} : getVisualCalibration().goalIndicator;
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
}
