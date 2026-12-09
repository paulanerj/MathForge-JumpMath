import {traceBlob,type BlobPose} from '../composer/BlobExpression';

/** Legacy character paint implementation; retained without changes to drawing or timing. */
export const ZYX = (() => {
  const BODY = {
    torso: { x:-31, y:-100, w:62, h:100, radius:28 },
    outlineWidth: 2.5, numZoneCY: -27, numFontSize: 34,
  };
  const PALETTES: Record<string, any> = {
    content: { aura:'rgba(0,210,255,0.25)', bodyTop:'rgba(0,255,255,0.8)', bodyMid:'rgba(0,180,255,0.6)', bodyBase:'rgba(0,100,255,0.3)', outline:'rgba(0,255,255,0.8)', filamentCore:'#fff', filamentGlow:'rgba(0,210,255,0.8)', bulb:'#00d2ff', bulbGlow:'rgba(0,210,255,0.5)', sat:'#fff', satGlow:'#00d2ff', numFill:'#f0f8ff', numStroke:'rgba(0,15,50,0.90)', numGlow:'rgba(0,180,255,0.6)', numZoneBg:'rgba(0,140,255,0.10)' },
    danger: { aura:'rgba(255,160,50,0.30)', bodyTop:'rgba(255,180,50,0.8)', bodyMid:'rgba(255,120,50,0.6)', bodyBase:'rgba(180,50,20,0.3)', outline:'rgba(255,160,50,0.8)', filamentCore:'#fff', filamentGlow:'rgba(255,160,50,0.8)', bulb:'#ffa032', bulbGlow:'rgba(255,160,50,0.5)', sat:'#fff', satGlow:'#ffa032', numFill:'#fff0aa', numStroke:'rgba(40,15,0,0.90)', numGlow:'rgba(255,200,60,0.70)', numZoneBg:'rgba(255,180,40,0.14)' },
    critical: { aura:'rgba(255,50,50,0.35)', bodyTop:'rgba(255,100,50,0.9)', bodyMid:'rgba(255,50,50,0.7)', bodyBase:'rgba(200,0,0,0.4)', outline:'rgba(255,50,50,0.8)', filamentCore:'#fff', filamentGlow:'rgba(255,50,50,0.8)', bulb:'#ff3232', bulbGlow:'rgba(255,50,50,0.5)', sat:'#fff', satGlow:'#ff3232', numFill:'#ffdddd', numStroke:'rgba(60,0,0,0.95)', numGlow:'rgba(255,100,100,0.85)', numZoneBg:'rgba(255,50,50,0.20)' },
    heatSickness: {
        aura:'rgba(255,60,20,0.40)', bodyTop:'rgba(255,100,20,0.85)', bodyMid:'rgba(255,50,10,0.75)', bodyBase:'rgba(200,20,0,0.5)', outline:'rgba(255,100,20,0.9)', filamentCore:'#ffdddd', filamentGlow:'rgba(255,50,10,0.8)', bulb:'#ff3300', bulbGlow:'rgba(255,50,10,0.6)', sat:'#fff', satGlow:'#ff3300', numFill:'#fee2e2', numStroke:'rgba(80,0,0,0.90)', numGlow:'rgba(255,50,50,0.80)', numZoneBg:'rgba(255,50,20,0.20)'
    },
    thrilled: { aura:'rgba(50,255,100,0.3)', bodyTop:'rgba(50,255,150,0.9)', bodyMid:'rgba(20,200,100,0.7)', bodyBase:'rgba(0,150,50,0.4)', outline:'rgba(50,255,100,0.8)', filamentCore:'#fff', filamentGlow:'rgba(50,255,100,0.8)', bulb:'#32ff64', bulbGlow:'rgba(50,255,100,0.5)', sat:'#fff', satGlow:'#32ff64', numFill:'#e0ffe0', numStroke:'rgba(0,50,15,0.9)', numGlow:'rgba(50,255,100,0.7)', numZoneBg:'rgba(50,255,100,0.15)' },
    shocked: { aura:'rgba(200,200,255,0.3)', bodyTop:'rgba(220,220,255,0.8)', bodyMid:'rgba(150,150,200,0.6)', bodyBase:'rgba(100,100,150,0.3)', outline:'rgba(200,200,255,0.8)', filamentCore:'#fff', filamentGlow:'rgba(200,200,255,0.8)', bulb:'#ccccff', bulbGlow:'rgba(200,200,255,0.5)', sat:'#fff', satGlow:'#ccccff', numFill:'#ffffff', numStroke:'rgba(20,20,40,0.9)', numGlow:'rgba(200,200,255,0.7)', numZoneBg:'rgba(200,200,255,0.1)' },
    bored: { aura:'rgba(150,150,150,0.2)', bodyTop:'rgba(180,180,180,0.7)', bodyMid:'rgba(120,120,120,0.5)', bodyBase:'rgba(80,80,80,0.3)', outline:'rgba(180,180,180,0.6)', filamentCore:'#ccc', filamentGlow:'rgba(150,150,150,0.6)', bulb:'#999', bulbGlow:'rgba(150,150,150,0.4)', sat:'#ddd', satGlow:'#999', numFill:'#f0f0f0', numStroke:'rgba(30,30,30,0.9)', numGlow:'rgba(150,150,150,0.5)', numZoneBg:'rgba(150,150,150,0.1)' }
  };
  const EXPRESSIONS: Record<string, any> = {
    content: { eye: { yOff:-74, rX:8.5, rY:8.5, pupilR:3.0, glow:'rgba(0,210,255,0.28)', pupilCol:'#00d2ff' }, mouth:{ type:'smile', y:-53, r:7, a0:1.22, a1:1.78, col:'rgba(70,100,145,0.65)', lw:2.4 } },
    danger: { eye: { yOff:-74, rX:10.0, rY:10.0, pupilR:3.5, glow:'rgba(255,195,70,0.40)', pupilCol:'#ffdd88' }, mouth:{ type:'frown', y:-53, r:7, a0:0.22, a1:0.78, col:'rgba(170,130,70,0.78)', lw:2.4 } },
    critical: { eye: { yOff:-74, rX:12.0, rY:12.0, pupilR:4.5, glow:'rgba(255,100,100,0.50)', pupilCol:'#ffbbbb' }, mouth:{ type:'howl', y:-51, r:8, a0:0.1, a1:0.9, col:'rgba(200,50,50,0.85)', lw:3.0 } },
    thrilled: { eye: { yOff:-74, rX:9.0, rY:11.0, pupilR:4.0, glow:'rgba(50,255,100,0.4)', pupilCol:'#aaffaa' }, mouth:{ type:'smile', y:-50, r:9, a0:1.1, a1:1.9, col:'rgba(20,100,50,0.8)', lw:3.0 } },
    shocked: { eye: { yOff:-75, rX:11.0, rY:11.0, pupilR:1.5, glow:'rgba(200,200,255,0.4)', pupilCol:'#ffffff' }, mouth:{ type:'howl', y:-52, r:4, a0:0, a1:2, col:'rgba(50,50,80,0.8)', lw:2.0 } },
    bored: { eye: { yOff:-74, rX:8.0, rY:5.0, pupilR:2.5, glow:'rgba(150,150,150,0.2)', pupilCol:'#cccccc' }, mouth:{ type:'flat', y:-53, r:7, a0:0, a1:0, col:'rgba(80,80,80,0.6)', lw:2.4 } },
  };

  function draw(ctx: CanvasRenderingContext2D, g: any, mood: string, t: number, kilonovaDist: number = 100, pose?:BlobPose) {
    const isOverheating = kilonovaDist < 50;
    let pal = PALETTES[isOverheating ? 'heatSickness' : pose?.frantic?'critical':pose?.panic?'danger':mood] || PALETTES.content;
    if(pose && !isOverheating && !pose.panic && mood==='content' && pose.tint!=='#9ce9f5'){pal={...pal,bodyTop:pose.tint+'cc',bodyMid:pose.tint+'99',bodyBase:pose.tint+'4d',outline:pose.tint+'cc',bulb:pose.tint};}
    const expr = EXPRESSIONS[mood] || EXPRESSIONS.content;

    ctx.save();
    let renderX = g.x;
    let renderY = g.y - 20;

    // Mood / Cognitive Panic Jitter
    if (mood === 'danger' && (!pose || pose.panic)) {
       renderY += Math.sin(t * 0.05) * 4; // Faster wobble
    } else if (mood === 'critical') {
       // Panic Dance jitter using high-frequency sine waves
       renderX += Math.sin(t * 0.25) * 3;
       renderY += Math.cos(t * 0.3) * 3;
    }

    ctx.translate(renderX, renderY);
    ctx.rotate(g.rot);
    
    // Base scale + slow heat melting stretch
    let heatStretchY = 1.0;
    if (isOverheating) {
       heatStretchY = 1.0 + Math.sin(t * 0.005) * 0.15; // Slow, melty stretch
    }
    ctx.scale(g.sx, g.sy * heatStretchY);

    // Continuous Aura glow
    const pulseScore = Math.sin(t * 0.005) * 15;
    const ag = ctx.createRadialGradient(0, -50, 12, 0, -50, 75 + pulseScore);
    ag.addColorStop(0, pal.aura); ag.addColorStop(1, 'transparent');
    ctx.fillStyle = ag; ctx.beginPath(); ctx.arc(0, -50, 75 + pulseScore, 0, Math.PI * 2); ctx.fill();

    // Dimensional Energy Filaments and Bulb
    let filamentRot = 0;
    if (g.targetAngle !== undefined) {
       filamentRot = g.targetAngle + Math.PI / 2;
    } else {
       filamentRot = Math.sin(t * 0.002) * 0.15;
    }

    if (mood === 'critical') {
        filamentRot += pose?Math.sin(t*.13)*.3:(Math.random() - 0.5) * 0.6; // Furious zig-zag glitch
    }

    ctx.save();
    ctx.translate(pose?.sway??0, -100+(pose?.top??0));
    // Secondary motion must never bend an explicitly authorized directional hint.
    ctx.rotate(filamentRot+(g.targetAngle===undefined?(pose?.antennaFlex??0):0));

    // Filaments (Arc lines)
    ctx.strokeStyle = pal.filamentCore;
    ctx.lineWidth = 3;
    ctx.shadowColor = pal.filamentGlow;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    if (mood === 'critical' || pose?.frantic) {
       const jitter=(phase:number)=>pose?Math.sin(t*.21+phase)*2+2:Math.random()*4;
       // Glitched filament path
       ctx.moveTo(-10, 0); ctx.lineTo(-15 + jitter(1), -15); ctx.lineTo(-5 + jitter(2), -30);
       ctx.moveTo(10, 0);  ctx.lineTo(15 + jitter(3), -15);  ctx.lineTo(5 + jitter(4), -30);
    } else {
       ctx.moveTo(-10, 0); ctx.quadraticCurveTo(-15, -15, -5, -30);
       ctx.moveTo(10, 0);  ctx.quadraticCurveTo(15, -15, 5, -30);
    }
    ctx.stroke();
    // Re-stroke for solid core
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Central Plasma Bulb
    const bg = ctx.createRadialGradient(0, -35, 0, 0, -35, 15);
    bg.addColorStop(0, '#fff'); bg.addColorStop(0.4, pal.bulb); bg.addColorStop(1, 'transparent');
    ctx.fillStyle = bg;
    ctx.shadowColor = pal.bulbGlow; ctx.shadowBlur = 15;
    ctx.beginPath(); ctx.arc(0, -35, 12, 0, Math.PI*2); ctx.fill();
    ctx.shadowBlur = 0;

    // Orbiting Satellite Orb
    let satSpeedMult = 0.005;
    if (mood === 'danger') satSpeedMult = 0.015;
    else if (mood === 'critical') satSpeedMult = 0.045; // Max velocity

    const satX = Math.cos(t * satSpeedMult) * 22;
    const satY = -35 + Math.sin(t * satSpeedMult) * 8; // Slightly elliptical
    
    ctx.fillStyle = pal.sat;
    ctx.shadowColor = pal.satGlow; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.arc(satX, satY, 4, 0, Math.PI*2); ctx.fill();
    ctx.shadowBlur = 0;

    ctx.restore();

    // Main body jelly fill
    const { x: bx, y: by, w: bw, h: bh, radius: br } = BODY.torso;
    const bd = ctx.createLinearGradient(0, by, 0, 0);
    bd.addColorStop(0, pal.bodyTop); bd.addColorStop(0.5, pal.bodyMid); bd.addColorStop(1, pal.bodyBase);
    ctx.fillStyle = bd;
    
    ctx.shadowColor = pal.aura;
    ctx.shadowBlur = 20 + pulseScore * 0.5;
    if(pose)traceBlob(ctx,pose);else {ctx.beginPath();ctx.roundRect(bx, by, bw, bh, br);} ctx.fill();
    ctx.shadowBlur = 0;
    
    // Zyx Reflection (Pre-Shockwave Visuals)
    if (kilonovaDist < 50) {
       ctx.save();
       if(pose)traceBlob(ctx,pose);else {ctx.beginPath();ctx.roundRect(bx, by, bw, bh, br);}
       ctx.clip(); // Clip precisely to Zyx's boundary

       const intensity = Math.min(1.0, (50 - kilonovaDist) / 50);
       const reflectGrad = ctx.createRadialGradient(bx + bw, by + bh, 10, bx + bw/2, by + bh/2, bw * 1.5);
       reflectGrad.addColorStop(0, `rgba(255, 200, 100, ${intensity * 0.8})`);
       reflectGrad.addColorStop(0.5, `rgba(255, 100, 0, ${intensity * 0.5})`);
       reflectGrad.addColorStop(1, 'transparent');
       
       ctx.fillStyle = reflectGrad;
       ctx.fillRect(bx, by, bw, bh);
       ctx.restore();
    }
    
    // Dark outline 
    ctx.strokeStyle = pal.outline; ctx.lineWidth = BODY.outlineWidth;
    if(pose)traceBlob(ctx,pose);else {ctx.beginPath();ctx.roundRect(bx, by, bw, bh, br);} ctx.stroke();

    // Number zone glow patch
    const ncy = BODY.numZoneCY, ncx = 0;
    const nzg = ctx.createRadialGradient(ncx, ncy, 0, ncx, ncy, 30);
    nzg.addColorStop(0, pal.numZoneBg); nzg.addColorStop(1, 'transparent');
    ctx.fillStyle = nzg; ctx.beginPath(); ctx.roundRect(-28, -44, 56, 40, 10); ctx.fill();

    // NUMBER (Holographic layers)
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `bold ${BODY.numFontSize}px 'Orbitron',sans-serif`;
    ctx.strokeStyle = pal.numStroke; ctx.lineWidth = 4; ctx.lineJoin = 'round';
    ctx.strokeText(g.val, ncx, ncy);
    ctx.fillStyle = pal.numFill; ctx.fillText(g.val, ncx, ncy);
    ctx.shadowColor = pal.numGlow; ctx.shadowBlur = 18; ctx.fillStyle = pal.numFill;
    ctx.fillText(g.val, ncx, ncy); ctx.shadowBlur = 0;

    // Eyes
    const e = {...expr.eye};
    if(pose){e.rY*=pose.eyeOpen;e.yOff=Math.min(-71,-74+pose.top*.3);e.pupilR=Math.min(e.pupilR,Math.max(.6,e.rY*.65));}
    let pXoff = 0;
    let pYoff = 0;
    if (g.targetAngle !== undefined) {
       const scalar = e.rX - e.pupilR - Math.max(0.5, 2.0 - (e.pupilR * 0.5));
       pXoff = Math.cos(g.targetAngle) * scalar;
       pYoff = Math.sin(g.targetAngle) * scalar;
    } else {
       pXoff = 0;
       pYoff = 0;
    }

    if(pose){pXoff=Math.max(-3,Math.min(3,pose.gazeX));pYoff=Math.max(-Math.max(0,e.rY-e.pupilR),Math.min(Math.max(0,e.rY-e.pupilR),pose.gazeY));}
    [-12, 12].forEach(rawEx => {
      const eyeOpen=pose?(rawEx<0?pose.eyeLeft:pose.eyeRight):1;
      const ry=pose?Math.max(.5,e.rY*eyeOpen/Math.max(.12,pose.eyeOpen)):e.rY;
      const ex=rawEx+(pose?.sway??0)*.65;
      ctx.fillStyle = isOverheating ? 'rgba(255,255,0,0.5)' : e.glow; ctx.beginPath(); ctx.ellipse(ex, e.yOff, e.rX + 4, ry + 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(240,248,255,0.92)'; ctx.beginPath(); ctx.ellipse(ex, e.yOff, e.rX + 1, ry + 1, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0a1628'; ctx.beginPath(); ctx.ellipse(ex, e.yOff, e.rX, ry, 0, 0, Math.PI * 2); ctx.fill();
      if(!pose || eyeOpen>.3){ctx.fillStyle = isOverheating ? '#ffff00' : e.pupilCol; ctx.beginPath(); ctx.arc(ex + pXoff, e.yOff + Math.max(-ry*.45,Math.min(ry*.45,pYoff)), Math.min(e.pupilR,ry*.65), 0, Math.PI * 2); ctx.fill();}
      else {ctx.strokeStyle=pal.outline;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(ex-5,e.yOff);ctx.lineTo(ex+5,e.yOff);ctx.stroke();}
      if(pose){ctx.strokeStyle=pal.outline;ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(ex-6,e.yOff-ry-4);ctx.quadraticCurveTo(ex,e.yOff-ry-5+pose.brow,ex+6,e.yOff-ry-4);ctx.stroke();}
    });

    // Mouth
    const m = expr.mouth; ctx.strokeStyle = m.col; ctx.lineWidth = m.lw || 2.4; ctx.lineCap = 'round';
    if(pose){
      const mx=pose.sway*.4,my=-53;
      if(pose.mouthOpen>.18){const open=Math.min(8,2+pose.mouthOpen*5);ctx.fillStyle='#10121c';ctx.strokeStyle=pal.outline;ctx.lineWidth=1.3;ctx.beginPath();ctx.ellipse(mx,my,5+pose.mouthOpen*4,open,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='rgba(255,135,128,.8)';ctx.beginPath();ctx.ellipse(mx,my+open*.53,Math.min(5,open*.7),Math.max(1,open*.2),0,0,Math.PI*2);ctx.fill();}
      else {ctx.strokeStyle=pal.outline;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(mx-7,my);ctx.quadraticCurveTo(mx,my+pose.smile,mx+7,my);ctx.stroke();}
    } else if (m.type === 'smile' || m.type === 'frown') {
        ctx.beginPath(); ctx.arc(0, m.y, m.r, m.a0 * Math.PI, m.a1 * Math.PI); ctx.stroke(); 
    } else if (m.type === 'flat') {
        ctx.beginPath();
        ctx.moveTo(-m.r, m.y);
        ctx.lineTo(m.r, m.y);
        ctx.stroke();
    } else if (m.type === 'howl') {
        const wave = Math.sin(t * 0.05) * 3;
        ctx.beginPath();
        for (let ix = -10; ix <= 10; ix += 2) {
           if (ix === -10) ctx.moveTo(ix, m.y + Math.sin(ix * 0.5 + t * 0.05) * 3);
           else ctx.lineTo(ix, m.y + Math.sin(ix * 0.5 + t * 0.05) * 3);
        }
        ctx.stroke();
    }
    
    // Draw Bark Bubble
    if (g.bark) {
       ctx.save();
       ctx.translate(0, -145 + Math.sin(t * 0.05) * 3);
       
       ctx.font = "bold 16px 'Orbitron',sans-serif";
       const metrics = ctx.measureText(g.bark);
       const textW = Math.max(80, metrics.width + 30);
       const textH = 36;
       
       // Tail
       ctx.fillStyle = 'rgba(255,255,255,0.95)';
       ctx.beginPath();
       ctx.moveTo(0, textH/2 + 8);
       ctx.lineTo(-8, textH/2);
       ctx.lineTo(8, textH/2);
       ctx.fill();

       // Bubble
       ctx.beginPath();
       ctx.roundRect(-textW/2, -textH/2, textW, textH, 12);
       ctx.fill();
       
       ctx.fillStyle = '#0a1628';
       ctx.textAlign = 'center';
       ctx.textBaseline = 'middle';
       ctx.fillText(g.bark, 0, 0);
       
       ctx.restore();
    }

    ctx.restore();
  }
  return { draw };
})();

