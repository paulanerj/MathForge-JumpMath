"""Build the original Lantern Gates raster layers from editable 2D vector paths.
Requires cairosvg and Pillow; the generated TS module has no runtime dependency.
"""
import base64, io, json, math
from pathlib import Path
import cairosvg
from PIL import Image
W,H=500,800
assets=[];nodes=[]
def layer(id,body,order,opacity,parallax,reveal=None,drift=0):
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="500" height="800" viewBox="0 0 500 800">{body}</svg>'
    image=Image.open(io.BytesIO(cairosvg.svg2png(bytestring=svg.encode()))).convert('RGBA')
    out=io.BytesIO();image.save(out,format='PNG',optimize=True)
    assets.append(dict(id=id,png='data:image/png;base64,'+base64.b64encode(out.getvalue()).decode()))
    n=dict(id=id,parent=None,asset=id,order=order,x=250,y=400,scale=1,rotation=0,opacity=opacity,parallax=parallax,reactivity=0,enabled=True)
    if reveal is not None:n['revealAt']=reveal
    if drift:n['driftY']=drift
    nodes.append(n)
layer('mist','''<defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#203d4c"/><stop offset=".45" stop-color="#142b38"/><stop offset="1" stop-color="#091a2b"/></linearGradient><radialGradient id="h"><stop stop-color="#7baea5" stop-opacity=".35"/><stop offset="1" stop-color="#253c4c" stop-opacity="0"/></radialGradient></defs><rect width="500" height="800" fill="url(#g)"/><ellipse cx="245" cy="270" rx="230" ry="280" fill="url(#h)"/><path d="M0 550L90 380 145 447 210 340 290 510 380 390 500 540V800H0Z" fill="#263e4b"/><path d="M0 610L70 460 155 570 240 445 330 600 412 480 500 580V800H0Z" fill="#1b3440"/>''',0,.9,.004)
body=''
for x in (38,462):
    body+=f'<path d="M{x-21} 800V220Q{x} 154 {x+21} 220V800Z" fill="#274851" stroke="#618078" stroke-width="1.5"/><path d="M{x-12} 800V241Q{x} 201 {x+12} 241V800" fill="none" stroke="#182e3a" stroke-width="5"/>'
    for y in (210,390,570,750):body+=f'<path d="M{x-28} {y}h56l-6 12h-44Z" fill="#526d67"/><path d="M{x} {y-25}l8 10-8 10-8-10Z" fill="#9a9271"/>'
for y in (110,300,490,680):
    body+=f'<path d="M0 {y+65}Q75 {y-32} 142 {y+25}M500 {y+65}Q425 {y-32} 358 {y+25}" fill="none" stroke="#56796e" stroke-width="3" opacity=".5"/>'
layer('gate-stone',body,1,.82,.014)
body=''
for x,side in [(3,1),(497,-1)]:
    for y in (120,340,580,760):
        body+=f'<path d="M{x} {y+80}Q{x+side*44} {y+22} {x+side*17} {y-36}" fill="none" stroke="#607f70" stroke-width="3"/>'
        for i in range(4):
            yy=y+40-i*19;xx=x+side*(20+i*4)
            body+=f'<path d="M{xx} {yy}q{side*24} -25 {side*33} -6q{-side*13} 16 {-side*33} 6Z" fill="#426b60"/>'
layer('garden-edge',body,2,.68,.055,drift=5)
for i,(y,threshold) in enumerate([(635,.05),(435,.36),(235,.69)]):
    body='<defs><radialGradient id="a"><stop stop-color="#ffe5a4" stop-opacity=".7"/><stop offset="1" stop-color="#ffe5a4" stop-opacity="0"/></radialGradient></defs>'
    for x,side in [(38,1),(462,-1)]:
        body+=f'<circle cx="{x}" cy="{y}" r="44" fill="url(#a)"/><path d="M{x} {y+86}V{y-73}" stroke="#f4dca0" stroke-width="2" opacity=".65"/><path d="M{x} {y-13}l11 13-11 13-11-13Z" fill="#ffedb0" stroke="#fff8d8" stroke-width="2"/><path d="M{x} {y-45}Q{x+side*30} {y-70} {x+side*75} {y-52}" fill="none" stroke="#9de3d3" stroke-width="2" opacity=".7"/>'
    layer(f'lantern-{i+1}',body,3+i,.95,.014,threshold)
# Restrained peripheral particles; leave the action corridor quiet.
body=''.join(f'<circle cx="{12+(i*17)%68 if i%2 else 420+(i*23)%68}" cy="{(i*89+23)%800}" r="{1+(i%3)*.4}" fill="#e7d6ac" opacity="{.3+(i%4)*.1}"/>' for i in range(26))
layer('drifting-motes',body,6,.6,.1,drift=12)
scene=dict(schema='jumpmath-scene-package/v1',assets=assets,nodes=nodes)
p=Path(__file__).resolve().parents[1]/'src/composer/scenes/LanternScene.ts'
p.write_text('// The Lantern Gates: authored original layered 2D vector artwork.\nimport {validateScene,type ScenePackage} from "../ScenePackage";\nconst SOURCE='+json.dumps(scene,separators=(',',':'))+';\nexport const createScene=():ScenePackage=>validateScene(SOURCE);\n')
print(p, p.stat().st_size)
