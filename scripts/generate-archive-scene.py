"""Original 2D artwork for the Aurora Archive. Deterministic, editable raster layers.
Run from repository root with Pillow installed. No remote assets or generated code execution.
"""
from PIL import Image, ImageDraw
import math, random, io, base64, json
from pathlib import Path
W,H=500,800
rng=random.Random(707)
def canvas(): return Image.new('RGBA',(W,H))
def encode(im):
    buf=io.BytesIO();im.quantize(colors=128,method=Image.Quantize.FASTOCTREE).save(buf,format='PNG',optimize=True)
    return 'data:image/png;base64,'+base64.b64encode(buf.getvalue()).decode()
# Distant aurora: light remains diffuse and low-contrast through the playable corridor.
far=canvas();d=ImageDraw.Draw(far)
for j in range(42):
    y=85+j*5
    points=[(x,y+55*math.sin(x/154+j*.03)+18*math.sin(x/62)) for x in range(-20,521,5)]
    d.line(points, fill=(88,155,163,max(3,23-j//2)),width=7)
for i in range(120):
    x=rng.randrange(W);y=rng.randrange(H);a=rng.randint(25,85);d.ellipse((x,y,x+1+(i%8==0),y+1+(i%8==0)),fill=(189,220,211,a))
# Far silhouettes, rhythmic vertical walls with etched joints.
mid=canvas();m=ImageDraw.Draw(mid)
for side in [0,1]:
    x=12 if side==0 else 488;sign=1 if side==0 else -1
    for k in range(5):
        px=x+sign*(k*13);top=130+k*38
        m.polygon([(px-sign*16,H),(px+sign*11,H),(px+sign*11,top+26),(px,top),(px-sign*16,top+24)],fill=(31+5*k,66+4*k,80+4*k,142-k*8))
        m.line([(px+sign*11,H),(px+sign*11,top+26),(px,top)],fill=(91,146,149,105),width=2)
# Foreground architecture is edge-only, with distinct layers of ink, stone and metal.
structure=canvas();s=ImageDraw.Draw(structure)
for x in [36,464]:
    for y in [145,372,620]:
        s.rounded_rectangle((x-17,y-70,x+17,y+68),radius=13,fill=(47,84,96,207),outline=(122,173,166,190),width=2)
        s.rounded_rectangle((x-10,y-64,x+10,y+62),radius=8,outline=(177,163,119,185),width=1)
        s.arc((x-31,y-103,x+31,y-41),180,360,fill=(158,170,140,165),width=3)
        for j in range(7):s.line((x-12,y-48+j*15,x+12,y-48+j*15),fill=(93,140,145,130),width=1)
        s.ellipse((x-8,y-8,x+8,y+8),fill=(25,48,65,220),outline=(195,179,135,170),width=2)
# Success progressively re-energizes three visually different sets of conduits.
restores=[]
for stage,y in enumerate([620,372,145]):
    layer=canvas();l=ImageDraw.Draw(layer)
    for x in [36,464]:
        for r,a in [(18,18),(12,45),(8,125)]:l.ellipse((x-r,y-r,x+r,y+r),fill=(119,238,211,a))
        l.ellipse((x-5,y-5,x+5,y+5),fill=(227,255,225,245))
        l.line((x,y+62,x,y-56),fill=(156,246,215,200),width=2)
        l.arc((x-31,y-103,x+31,y-41),190,350,fill=(244,218,155,238),width=3)
        for n in range(5):
            yy=y-48+24*n;l.line((x-10,yy,x+10,yy),fill=(199,255,232,155),width=2)
    restores.append(layer)
# Near atmospheric flecks restricted to the edges; no obstruction of numbers.
near=canvas();n=ImageDraw.Draw(near)
for i in range(38):
    x=rng.choice([rng.randint(0,35),rng.randint(465,499)]);y=rng.randrange(H);r=rng.randint(1,3)
    n.ellipse((x-r,y-r,x+r,y+r),fill=(193,222,196,rng.randrange(30,90)))
names=['aurora','silhouette','archive','conduit-low','conduit-mid','conduit-high','edge-motes']
assets=[{'id':name,'png':encode(im)} for name,im in zip(names,[far,mid,structure,*restores,near])]
nodes=[]
for i,name in enumerate(names):
    node=dict(id=name,parent=None,asset=name,order=i,x=250,y=400,scale=1,rotation=0,opacity=[.75,.7,.85,.9,.9,.9,.5][i],parallax=[.006,.014,.022,.022,.022,.022,.08][i],reactivity=0,enabled=True)
    if i in [3,4,5]:node['revealAt']=[.1,.4,.7][i-3]
    if i==6:node.update(driftX=4,driftY=8)
    nodes.append(node)
data=dict(schema='jumpmath-scene-package/v1',assets=assets,nodes=nodes)
path=Path('src/composer/scenes/ArchiveScene.ts');path.write_text('// Aurora Archive: original deterministic raster layers.\nimport {validateScene,type ScenePackage} from "../ScenePackage";\nconst SOURCE='+json.dumps(data,separators=(',',':'))+';\nexport const createScene=():ScenePackage=>validateScene(SOURCE);\n')
print(path,path.stat().st_size)
