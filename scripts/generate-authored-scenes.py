from PIL import Image,ImageDraw,ImageFilter
from pathlib import Path
import random, math, io, base64, json
W,H=500,800
out=Path('src/composer/scenes')
def png(im):
    # Palette PNG keeps lazy asset modules compact while preserving transparency.
    f=io.BytesIO();im.quantize(colors=96,method=Image.Quantize.FASTOCTREE).save(f,format='PNG',optimize=True);return 'data:image/png;base64,'+base64.b64encode(f.getvalue()).decode()
def canvas():return Image.new('RGBA',(W,H),(0,0,0,0))
def scene(kind):
    rng=random.Random({'tidal':61,'canopy':72,'observatory':83}[kind]);back=canvas();d=ImageDraw.Draw(back)
    mid=canvas();m=ImageDraw.Draw(mid);light=canvas();l=ImageDraw.Draw(light);crown=canvas();c=ImageDraw.Draw(crown);near=canvas();n=ImageDraw.Draw(near)
    if kind=='tidal':
        # Submerged terraces, abstract wave contours and a restored ring gate.
        for j in range(12):
            y=220+j*49; pts=[(x,y+math.sin(x/90+j*.6)*26+math.sin(x/39)*7) for x in range(-30,531,8)];d.line(pts,fill=(62,137,155,42+j*4),width=2)
        for x,y,r in [(22,290,90),(460,430,110),(45,680,75)]:
            m.arc((x-r,y-r,x+r,y+r),200,340,fill=(93,164,166,175),width=5);m.arc((x-r-9,y-r-9,x+r+9,y+r+9),200,340,fill=(116,184,179,90),width=2)
            for i in range(4):m.rectangle((x-30+i*14,y-10,x-23+i*14,y+48),fill=(43,94,108,190))
            l.arc((x-r,y-r,x+r,y+r),202,338,fill=(139,246,217,225),width=3)
        for x,y in [(45,250),(455,380)]:c.ellipse((x-25,y-25,x+25,y+25),outline=(198,249,224,220),width=3);c.ellipse((x-5,y-5,x+5,y+5),fill=(222,255,227,230))
        for j in range(18):
            x=rng.choice([rng.randint(0,43),rng.randint(457,499)]);y=rng.randrange(H);n.ellipse((x-5,y-5,x+5,y+5),outline=(97,174,181,120),width=2)
    elif kind=='canopy':
        for x in [-20,62,135,370,450,520]:
            height=rng.randint(270,520);y=H-height;d.line([(x,H),(x+15,y+90),(x,y)],fill=(54,102,89,120),width=10);d.ellipse((x-75,y-30,x+75,y+100),fill=(46,93,83,77))
        for side in [0,1]:
            x=40 if side==0 else 460;sign=1 if side==0 else -1
            for j in range(5):
                y=140+j*130;m.line([(x,y+100),(x+sign*20,y+35),(x,y)],fill=(91,135,105,210),width=6)
                m.ellipse((x-12,y-20,x+12,y+4),fill=(138,169,116,185));l.line([(x,y+94),(x+sign*20,y+35),(x,y)],fill=(178,238,153,210),width=2)
            c.arc((x-40,80,x+40,160),180,360,fill=(226,248,170,230),width=4)
            for j in range(9):
                y=60+j*87;n.line([(x-sign*42,y+40),(x-sign*7,y),(x-sign*34,y-24)],fill=(93,143,109,145),width=3)
        for j in range(25):
            x=rng.randrange(W);y=rng.randrange(H);d.ellipse((x,y,x+2,y+2),fill=(184,214,143,125))
    else:
        for x,y,r in [(40,170,150),(470,380,190),(12,660,130)]:
            d.ellipse((x-r,y-r,x+r,y+r),outline=(145,144,174,83),width=2);d.ellipse((x-r-13,y-r-13,x+r+13,y+r+13),outline=(145,144,174,45),width=1)
            m.arc((x-r*.65,y-r*.65,x+r*.65,y+r*.65),30,300,fill=(175,155,118,180),width=4)
            for j in range(12):
                a=j*math.pi/6;xx=x+math.cos(a)*r*.65;yy=y+math.sin(a)*r*.65;m.line([(xx,yy),(x+math.cos(a)*(r*.65-12),y+math.sin(a)*(r*.65-12))],fill=(182,158,122,170),width=2)
            l.arc((x-r*.65,y-r*.65,x+r*.65,y+r*.65),30,300,fill=(255,216,145,220),width=3)
            c.ellipse((x-14,y-14,x+14,y+14),outline=(254,233,184,230),width=2);c.line([(x-22,y),(x+22,y)],fill=(254,233,184,230),width=2)
        for j in range(25):
            x=rng.choice([rng.randrange(42),rng.randrange(458,500)]);y=rng.randrange(H);n.line([(x-4,y),(x+4,y)],fill=(190,167,127,140),width=1)
    ims=[back,mid,light,crown,near]; names=['far','structure','restore','crown','near']; assets=[{'id':a,'png':png(im)} for a,im in zip(names,ims)];nodes=[]
    for i,a in enumerate(names):
        node=dict(id=a,parent=None,asset=a,order=i,x=250,y=400,scale=1,rotation=0,opacity=[.65,.8,.9,.95,.55][i],parallax=[.009,.025,.025,.025,.12][i],reactivity=0,enabled=True)
        if i in (2,3):node['revealAt']=[.15,.65][i-2]
        if i==4:node.update(driftX=5,driftY=10)
        nodes.append(node)
    return dict(schema='jumpmath-scene-package/v1',assets=assets,nodes=nodes)
for name in ['tidal','canopy','observatory']:
    data=scene(name); path=out/(name.title()+'Scene.ts');path.write_text('// Original deterministic raster art; independently lazy-loaded.\nimport {validateScene,type ScenePackage} from "../ScenePackage";\nconst SOURCE='+json.dumps(data,separators=(',',':'))+';\nexport const createScene=():ScenePackage=>validateScene(SOURCE);\n');print(name,path.stat().st_size)
