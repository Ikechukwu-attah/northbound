"""Bake portable facade texture sets in Blender from existing CC0 photo maps.
blender -b -t 4 -P scripts/build-facade-pbr.py
Original architectural modules; not building-specific photographic surveys.
"""
import bpy
import numpy as np
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]/'public/toronto'
OUT=ROOT/'facades';OUT.mkdir(exist_ok=True)
N=768
yy,xx=np.mgrid[0:N,0:N].astype(np.float32)
u=(xx+.5)/N;v=(yy+.5)/N
rng=np.random.default_rng(208)
noise=rng.normal(0,.006,(N,N)).astype(np.float32)

def read(name):
    image=bpy.data.images.load(str(ROOT/'materials'/name),check_existing=False)
    image.colorspace_settings.name='Non-Color'
    image.scale(N,N)
    a=np.empty(N*N*4,np.float32);image.pixels.foreach_get(a);bpy.data.images.remove(image)
    return a.reshape(N,N,4)[:,:,:3]

def save(stem,array):
    image=bpy.data.images.new(stem,width=N,height=N,alpha=False)
    image.colorspace_settings.name='Non-Color'
    values=np.ones((N,N,4),np.float32)
    values[:,:,:3]=np.clip(array,0,1)
    image.pixels.foreach_set(values.ravel())
    image.filepath_raw=str(OUT/(stem+'.jpg'));image.file_format='JPEG'
    image.save();bpy.data.images.remove(image)

def rect(x0,x1,y0,y1):
    return (u>=x0)&(u<=x1)&(v>=y0)&(v<=y1)

def set_region(mask,c,h,r,m,base,height,rough,metal):
    base[mask]=c if np.ndim(c)==1 else c[mask]
    height[mask]=h;rough[mask]=r;metal[mask]=m

for name,source in [('masonry','red_brick-diff.jpg'),('limestone','painted_plaster_wall-diff.jpg'),('curtain','concrete_wall_003-diff.jpg')]:
    photo=read(source)
    base=photo.copy();height=noise*.015;rough=np.full((N,N),.84,np.float32);metal=np.zeros((N,N),np.float32)
    def surface(mask,c,h,r,m):set_region(mask,c,h,r,m,base,height,rough,metal)
    if name=='curtain':
        base[:]=(.205,.255,.292);rough[:]=.29;metal[:]=.55
        # Real reflectance comes from the sky environment, not painted highlights.
        # Horizontal spandrel panel hides floor slab; window frames are raised.
        surface(rect(0,1,0,.22),(.30,.34,.36),.012,.43,.38)
        surface(rect(0,1,.205,.237),(.39,.42,.43),.032,.34,.61)
        surface(rect(0,.025,0,1)|rect(.975,1,0,1)|rect(.485,.515,.23,1),(.54,.56,.56),.043,.30,.66)
        surface(rect(.025,.044,.237,.98)|rect(.956,.975,.237,.98),(.065,.085,.09),-.008,.45,.12)
        surface(rect(0,1,.98,1),(.50,.52,.54),.038,.32,.65)
    else:
        brick=name=='masonry'
        if not brick:base=np.clip(base*.8+.14,0,1)
        # Punched windows: dark recess, anodized frame, genuinely reflective glass.
        surface(rect(.212,.788,.16,.85),(.22,.18,.15) if brick else (.39,.38,.34),-.025,.92,0)
        surface(rect(.235,.765,.184,.826),(.128,.146,.15),-.018,.50,.25)
        surface(rect(.252,.748,.20,.81),(.14,.20,.25),-.030,.20,.58)
        surface(rect(.489,.511,.20,.81)|rect(.25,.75,.489,.513),(.71,.70,.64),.028,.39,.49)
        surface(rect(.18,.82,.13,.17),(.63,.59,.52),.048,.71,.05)
        surface(rect(.19,.81,.84,.875),(.50,.44,.37),.023,.75,0)
    # Small relief with seam smoothing. Encode tangent-space GL normal, roughness and metallic separately.
    # Height derivatives are in pixel units; physical width/height follows the runtime metre UV basis.
    base+=noise[:,:,None]
    dx=np.roll(height,-1,axis=1)-np.roll(height,1,axis=1);dy=np.roll(height,-1,axis=0)-np.roll(height,1,axis=0)
    norm=np.stack([-dx*20,-dy*20,np.ones_like(dx)],axis=-1)
    norm/=np.linalg.norm(norm,axis=-1,keepdims=True)
    save(name+'-color',base);save(name+'-normal',norm*.5+.5)
    # Combined ORM-style channels: G roughness and B metallic, R occlusion (unused).
    save(name+'-orm',np.stack([np.ones_like(rough),rough,metal],axis=-1))
    print(name,flush=True)
