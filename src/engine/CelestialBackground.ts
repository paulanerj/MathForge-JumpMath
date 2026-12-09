import type {WorldConfig} from '../composer/WorldConfig';
import {realmForLevel} from '../visual/realms';
import {drawWorldPlanes,drawExtraLayers} from '../visual/worldDraw';
import type {PlasmaFogPass} from './Renderer';

/** Existing deterministic background painter. No simulation state is owned here. */
export class CelestialBackground {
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
    // Both camera coordinates are initialized in the same branch above.
    const dy = camY - this.lastCamY!;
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

