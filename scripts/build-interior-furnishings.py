"""Original modular furniture for Northbound. Run: blender -b -t 4 -P scripts/build-interior-furnishings.py.
Dimensions are local game units; runtime scales X/Z to the collision footprint."""
import bpy, math, random
from pathlib import Path
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
def mat(name,color,rough=.65,metal=0):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF'); p.inputs['Base Color'].default_value=(*color,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
    return m
oak=mat('Natural oak',(.43,.24,.12),.52); walnut=mat('Walnut',(.19,.09,.045),.48); textile=mat('Woven teal',(.075,.20,.21),.91);linen=mat('Warm linen',(.78,.73,.62),.91);white=mat('Ivory cotton',(.89,.86,.78),.9); steel=mat('Powder coated steel',(.035,.04,.045),.4,.35);glass=mat('Screen glass',(.055,.11,.15),.22,.2); ceramic=mat('Terracotta',(.44,.19,.09),.82);green=mat('Leaf green',(.08,.25,.09),.7)
def root(name):
    global r
    r=bpy.data.objects.new('furn-'+name,None);bpy.context.collection.objects.link(r)
def box(name,xyz,size,m,bevel=.035):
    x,y,z=xyz;w,h,d=size
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,-z,y));o=bpy.context.object;o.name=name;o.dimensions=(w,d,h);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if bevel:
        b=o.modifiers.new('Rounded edges','BEVEL');b.width=min(bevel,min(size)*.45);b.segments=3;bpy.ops.object.modifier_apply(modifier=b.name)
    o.data.materials.append(m);o.parent=r
    return o
def legs(w,d,h=.54):
    for x in (-w/2+.14,w/2-.14):
        for z in (-d/2+.14,d/2-.14):box('Leg',(x,h/2,z),(.10,h,.10),steel,.012)
def worktop(w,d):
    legs(w,d,1.07);box('Solid wood top',(0,1.12,0),(w,.12,d),oak,.025)
root('bed');box('Platform',(0,.30,0),(2,.35,3.1),walnut);legs(2,3.1,.13);box('Upholstered headboard',(0,1,-1.45),(2,1.8,.20),textile,.08);box('Mattress',(0,.60,.04),(1.90,.28,2.88),white,.12);box('Duvet',(0,.79,.37),(1.92,.18,2.25),linen,.08)
for x in (-.47,.47):box('Pillow',(x,.85,-.98),(.82,.24,.61),white,.11)
box('Folded throw',(0,.90,1.02),(1.91,.08,.65),textile,.03)
root('sofa');legs(3,1.35,.17);box('Upholstered frame',(0,.43,0),(3,.48,1.35),textile,.12);box('Back frame',(0,1,.51),(2.98,.86,.30),textile,.09)
for x in (-1.36,1.36):box('Rounded arm',(x,.85,0),(.27,.73,1.33),textile,.10)
for x in (-.60,.60):
    box('Seat cushion',(x,.76,-.1),(1.16,.22,.93),textile,.10);box('Back cushion',(x,1.10,.34),(1.17,.58,.28),textile,.10)
box('Accent pillow',(-1.04,1.04,.02),(.37,.44,.25),linen,.10)
root('desk');worktop(2.8,1.25)
box('Monitor base',(0,1.20,-.27),(.58,.045,.35),steel,.012);box('Monitor stand',(0,1.48,-.34),(.12,.55,.10),steel,.02);box('Monitor',(0,1.78,-.37),(1.14,.65,.09),steel,.03);box('Display',(0,1.78,-.316),(1.04,.56,.018),glass,.008);box('Keyboard',(0,1.21,.26),(.77,.045,.26),steel,.012);box('Mouse',(.58,1.23,.25),(.13,.08,.22),steel,.04)
for z in (-.5,.5):box('Drawer unit',(-.91,.56,z*.4),(.63,.98,.42),walnut,.025)
root('table');worktop(3,1.8)
root('chair');legs(.9,.9,.50);box('Seat',(0,.59,0),(.88,.19,.85),textile,.09);box('Backrest',(0,1.21,-.34),(.84,.83,.17),textile,.08)
for x in (-.36,.36):box('Back support',(x,.91,-.36),(.07,.80,.07),steel,.015)
root('wardrobe');box('Cabinet',(0,1.28,0),(1.1,2.56,1.7),oak,.025)
for z in (-.41,.41):
    box('Cabinet door',(.53,1.30,z),(.04,2.37,.78),walnut,.012);box('Brushed metal handle',(.57,1.30,z*.28),(.05,.35,.05),steel,.013)
root('plant')
bpy.ops.mesh.primitive_cone_add(vertices=32,radius1=.26,radius2=.38,depth=.54,location=(0,0,.27));o=bpy.context.object;o.name='Terra cotta planter';o.data.materials.append(ceramic);o.parent=r
box('Soil',(0,.53,0),(.55,.04,.55),walnut,.02)
rng=random.Random(29)
for k in range(15):
    a=k*2.39996;height=.7+rng.random()*.82;rad=.18+rng.random()*.14
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,location=(math.cos(a)*rad,math.sin(a)*rad,height));o=bpy.context.object;o.name='Leaf';o.scale=(.12,.055,.27);o.rotation_euler=(.55*math.sin(a),.55*math.cos(a),a);o.data.materials.append(green);o.parent=r
out=Path(__file__).resolve().parents[1]/'public/toronto/furnishings.glb'
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',export_apply=True)
