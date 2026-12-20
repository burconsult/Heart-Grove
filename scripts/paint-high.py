"""Original Heart Grove plates. Offline only: Python 3, NumPy, SciPy, Pillow with WebP.
Run from the project root. No inputs; the finished plates ship in public/high/.
"""
from pathlib import Path
from random import Random
from math import sin, cos, tau
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image, ImageDraw

OUT = Path('public/high')
OUT.mkdir(exist_ok=True)
# Ground, sunlit sprig, fallen blossom, high air, cloud, far, pine, lamp.
PAINT = {
    'hub': '829354 cbda76 ffafb5 809ac7 fff2d0 a68099 536375 ffd987',
    'sunken_garden': '628e66 b4dd86 ffe8bb 6eb8cd fff9cd 77b1ae 396b70 ffe3a1',
    'cinder_meadow': 'a48150 e8bc6b ff7341 9c8fb2 ffdeb5 c18177 703e50 ffa553',
    'mosslight_hollow': '3c7969 8ec47e 82ffde 38558d b9ebdc 547a96 23465c 9affce',
    'cloudmill_ridge': '809369 d2deab bac1ff 538dcc fff7de 8495ba 4f6286 ffe68f',
}


def save(name, image, quality=89):
    file = OUT / (name + '.webp')
    if not isinstance(image, Image.Image):
        image = Image.fromarray(np.clip(image, 0, 255).astype('uint8'))
    image.save(file, quality=quality, method=5)
    print(name, file.stat().st_size, flush=True)


def mix(a, b, t):
    return tuple(int(v) for v in np.clip(a * (1-t) + b * t, 0, 255))


def field(w, h, pitch, grain=1):
    # Seamless value noise. Interpolation wraps at the tile boundary, not at a gutter.
    values = rng.normal(size=(h//pitch, w//pitch)).astype('f')
    padded = Image.fromarray(np.pad(values, 2, mode='wrap'))
    return np.asarray(padded.resize((w, h), Image.Resampling.BICUBIC,
                      box=(2, 2, values.shape[1]+2, values.shape[0]+2))) * grain


def wash(w, h):
    return sum(field(w, h, pitch, strength) for pitch, strength in
               [(192, 15), (64, 11), (24, 8), (12, 6), (5, 5), (2, 4), (1, 3)])


def tile_points(n, margin):
    x, y = rnd.randrange(n), rnd.randrange(n)
    for a in (x, x+n if x < margin else x-n):
        for b in (y, y+n if y < margin else y-n):
            if -margin <= a <= n+margin and -margin <= b <= n+margin:
                yield a, b


def herbarium(name, base, tip, petal, *_):
    n = 1536
    soil = wash(n, n)
    tile = Image.fromarray(np.clip(base + soil[..., None], 0, 255).astype('uint8'))
    brush = ImageDraw.Draw(tile, 'RGBA')
    # Thousands of little bent blades in fans. Preserve the bend and the
    # cast shadow across edges by duplicating the fan rather than each blade.
    for _ in range(4800):
        anchors = list(tile_points(n, 60))
        x, y = anchors[0]
        flow = .6 + .64*sin(tau*x/n*3 + 1.1*cos(tau*y/n*4))
        size = rnd.uniform(6, 25) * (.65 if name == 'mosslight_hollow' else 1)
        pigment = np.array(mix(base*.58, tip, rnd.random()**1.8))
        for j in range(6):
            a = flow + rnd.uniform(-1, 1)
            length = size*rnd.uniform(.52, 1.34)
            dx, dy = length*sin(a), -length*cos(a)
            tint = mix(pigment, tip, rnd.random()*.47)
            for x, y in anchors:
                if not j:
                    brush.ellipse((x-9,y-4,x+11,y+5), (32,28,40,65))
                mid = x+dx*.43-2, y+dy*.43
                brush.polygon([(x,y), mid, (x+dx+3,y+dy), (mid[0]+4,mid[1])], tint+(158,))
                brush.line([(x,y),mid,(x+dx+3,y+dy)], mix(pigment, tip, .75)+(104,))
    # Fern rosettes, occasional petals with a light rim and an offset occlusion lobe.
    for i in range(670):
        anchors = list(tile_points(n, 60))
        bloom = i % 4 != 0
        leaves = (1 if i % 6 else 5) if bloom else 9
        turn = rnd.random()*tau
        for j in range(leaves):
            a = turn + j*tau/leaves
            radius = rnd.uniform(7, 16) if bloom else rnd.uniform(15, 39)
            breadth = radius*(.27 if bloom else .15)
            hue = (petal if bloom else tip)*rnd.uniform(.74, 1.1)
            for x,y in anchors:
                def leaf(u, v):
                    return x+cos(a)*radius*u-sin(a)*breadth*v, y+sin(a)*radius*u+cos(a)*breadth*v
                points = [leaf(u,v) for u,v in [(0,0),(.45,-1),(.86,-.72),(1,0),(.81,.8),(.47,1)]]
                brush.polygon([(a+2,b+3) for a,b in points], (38,26,28,94))
                brush.polygon(points, mix(base, hue, .94)+(222,))
                brush.polygon(points[:4], mix(base*.58, hue, .65)+(185,))
                brush.line([points[0], points[3]], mix(hue, np.array([255,248,190]), .45)+(177,))
    save(name+'-floor', tile)


def vista(name, _base, _tip, _petal, sky, cloud, distant, pine, lamp):
    w,h = 4096,1024
    y = np.arange(h, dtype='f')[:, None]/h
    vapor = wash(w,h) + field(w,h,128,14)
    t = np.clip(.14 + .92*y + .93*np.maximum(0,vapor/94)*np.sin(y*3.14), 0, 1)
    air = sky + (cloud-sky)*t[...,None]
    image = Image.fromarray(np.clip(air,0,255).astype('uint8'))
    brush = ImageDraw.Draw(image, 'RGBA')
    # Graduated cliff faces, snowfields, foothills and serried evergreens.
    for layer in range(4):
        haze = mix(distant, pine, layer*.265)
        ground = np.array(haze)
        phase = rnd.random()*tau
        x = np.arange(w)*tau/w
        slope = np.abs(np.sin(x*(5+layer)+phase+.36*np.sin(11*x)))
        peaks = (225 if name=='cloudmill_ridge' else 158) * (1-.2*layer)
        base = 539 + layer*104 - peaks*slope + 45*np.sin(x*9+phase) + 20*np.sin(x*23)
        for step, relief in [(128,42),(48,22),(16,9),(5,5),(2,2)]:
            base += np.interp(np.arange(w),np.arange(0,w,step),rng.normal(size=len(range(0,w,step))),period=w)*relief
        for i,b in enumerate(base):
            shade = np.clip(.46+(base[(i+9)%w]-base[i-9])*.012,0,1)
            brush.line((i,b,i,h),mix(ground*.83,ground*1.06,shade))
        for i in range(0,w,3):
            top = base[i]
            sun = base[(i+15)%w] > top
            length = rnd.uniform(15,128)
            color = mix(ground, cloud if sun else pine, rnd.uniform(.06,.32))
            for dx in [0, -w] if i>w-90 else [0]:
                a=i+dx
                brush.polygon([(a,top),(a+2,top),(a+length*.31,top+length*.55),(a+length*.43,top+length)],color+(116,))
                if layer==0 and top < (415 if name=='cloudmill_ridge' else 305):
                    brush.polygon([(a,top),(a+5,top+3),(a+length*.22,top+length*.64)],tuple(map(int, cloud))+(175 if sun else 87,))
        if layer >= 2:
            for i in range(w//2):
                a = i*2
                b = base[a]+rnd.randrange(3,28)
                height = rnd.uniform(14,69) * (1.25 if name=='mosslight_hollow' else .79)
                tint = mix(ground, pine*.68, rnd.uniform(.1,.6))
                for dx in [0, w if a<20 else -w]:
                    if dx and 20<a<w-20: continue
                    for k in range(6):
                        v = b-height + height*k*.135
                        r = height*(.04+k*.018)
                        brush.polygon([(a+dx,v),(a+dx-r,v+height*.32),(a+dx+r,v+height*.3)],tint)
        if layer==1:
            # High bridges of Sunken, wind spindles, the chimneys of Cinder,
            # little temple lights of the Grove and moonlit mushroom caps.
            for i in range(12):
                a = 120+i*335
                b = int(base[a])+16
                for k in range(5):
                    u = a+k*29
                    v = int(base[u])+16
                    tower = rnd.randrange(36,97)
                    if name=='sunken_garden':
                        v=b; tower=65
                        brush.arc((u-3,v-64,u+32,v-17),180,360,haze,6)
                        brush.line((u,v-67,u+29,v-67),haze,6)
                    top = v-tower
                    brush.polygon([(u-7,v+70),(u-4,top),(u+4,top),(u+8,v+70)], haze)
                    brush.line((u+3,top,u+5,v+50),mix(ground,cloud,.33),2)
                    for q in range(3):
                        brush.rectangle((u-2,top+4+q*10,u,top+8+q*10),tuple(map(int, lamp))+(162,))
                    if name=='mosslight_hollow':
                        brush.pieslice((u-26,top-17,u+26,top+18),180,360,haze)
                        brush.line((u-22,top,u+22,top),tuple(map(int, lamp))+(151,),2)
                    elif name=='cloudmill_ridge' and k%2==0:
                        for j in range(4):
                            ang = k+.5+j*tau/4
                            brush.line((u,top,u+32*sin(ang),top+32*cos(ang)),haze,4)
                    elif name=='hub':
                        brush.polygon([(u-11,top),(u,top-28),(u+11,top)],haze)
                        brush.ellipse((u-2,top-31,u+2,top-27),tuple(map(int, lamp)))
        # Air separates the foothills even before the in-game fog is applied.
        alpha = np.clip((np.arange(h)-343-layer*109)*.32,0,90).astype('uint8')
        image.paste(tuple(map(int, cloud)),(0,0,w,h), Image.fromarray(np.repeat(alpha[:,None],w,axis=1)))
    save(name+'-vista',np.asarray(image)+(.22*wash(w,h))[...,None],91)


def relief(name, height, strength, blue):
    dx = np.roll(height,1,1)-np.roll(height,-1,1)
    dy = np.roll(height,-1,0)-np.roll(height,1,0)
    scale = 120/np.sqrt(dx*dx+dy*dy+strength**2)
    save(name,np.stack([128+dx*scale,128+dy*scale,blue],2),94)


def materials():
    n=1536
    # River-polished gravel. Reuse the microrelief in the dry gardens, not the wet colour.
    bed=Image.new('RGB',(n,n),(91,103,88))
    height=Image.new('L',(n,n),53)
    draw, sculpt=ImageDraw.Draw(bed), ImageDraw.Draw(height)
    for i in range(13800):
        r=rnd.uniform(5,16) if i<12300 else rnd.uniform(9,37)
        a=rnd.random()*tau
        tone=rnd.choice([(112,139,123),(147,118,101),(136,152,147),(177,160,125),(97,112,121)])
        aspect=rnd.uniform(.41,.95)
        contour=[]
        for j in range(12):
            t=tau*j/12
            dx,dy=r*cos(t)*rnd.uniform(.88,1.08),r*sin(t)*aspect
            contour.append((dx*cos(a)-dy*sin(a),dx*sin(a)+dy*cos(a)))
        for x,y in tile_points(n,56):
            for size,l in [(1.21,.51),(1,.77),(.81,1),(.47,1.16)]:
                edge=[(x+dx*size,y+dy*size) for dx,dy in contour]
                draw.polygon(edge,tuple(int(c*l) for c in tone))
                sculpt.polygon(edge,int(155*l))
    grain=wash(n,n)
    save('riverbed',np.asarray(bed)+grain[...,None])
    h=gaussian_filter(np.asarray(height,dtype='f'),2.1,mode='wrap')+.43*grain
    relief('shale',h,38,h)
    n=1024
    # Two woven diagonals alternate over/under every four threads. Blue is yarn dye.
    y,x=np.mgrid[0:n,0:n]*tau/n
    u=x*86+.19*field(n,n,21); v=y*106+.16*field(n,n,29)
    over=np.sin(u*.5 + np.abs(np.mod(y*8,tau)-np.pi)*3 + v*.5)
    yarn=np.cos(u)*(.56+.44*over)+np.cos(v)*(.56-.44*over)
    relief('twill',yarn,1.55,128+yarn*52+wash(n,n)*.74)
    breeze=field(n,n,80)+field(n,n,32,.42)+field(n,n,13,.16)+field(n,n,6,.04)
    relief('ripple',breeze,.16,128+58*breeze)
    strands=x*158 + 6*np.sin(y*3+x*4)+3*np.cos(x*8-y*6)+.26*field(n,n,21)
    silk=np.sin(strands)+.7*np.sin(strands*.5+y*4)+.56*np.cos(strands*2-2*y)
    relief('silk',silk,2.1,125+42*silk+29*np.sin(strands/2))
    # Defocused, branching canopy gobo: use the actual silhouettes rather than a stripe pattern.
    shade=Image.new('L',(n,n),250)
    brush=ImageDraw.Draw(shade)
    for _ in range(49):
        roots=list(tile_points(n,260))
        for j in range(9):
            a=tau*j/9+rnd.random()
            for k in range(14):
                b=a+(-1 if k%2 else 1)*.72
                dx,dy=cos(a)*k*11,sin(a)*k*11
                r=rnd.uniform(22,58)
                grey=rnd.randrange(9,117)
                for x,y in roots:
                    u,v=x+dx,y+dy
                    brush.line([x,y,u,v],42,4)
                    brush.polygon([(u,v),(u+cos(b-.6)*r*.58,v+sin(b-.6)*r*.58),
                        (u+cos(b)*r,v+sin(b)*r),(u+cos(b+.6)*r*.58,v+sin(b+.6)*r*.58)],grey)
    mask=np.asarray(shade,dtype='f')
    save('leaves',gaussian_filter(mask,5,mode='wrap')*.69+gaussian_filter(mask,16,mode='wrap')*.31)


if __name__=='__main__':
    rnd, rng = Random(715), np.random.default_rng(981)
    for region, colors in PAINT.items():
        palette=[np.array(list(bytes.fromhex(c)),dtype=int) for c in colors.split()]
        herbarium(region,*palette)
        vista(region,*palette)
    materials()
